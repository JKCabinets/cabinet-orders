-- Sagewood & Brass, launch day (2026-12-31; SESSION-HANDOFF-2026-12-31.md section 5).
-- BEFORE the deploy. Paste the whole file into Supabase's SQL editor and Run. Safe to run twice.
--
--   estimate_ref_text(number, revision)   "SB-EST-2001-R1", or "JK-EST-1042" for one made before:
--                                         the number alone says which (lib/brand estimatePrefix).
--   four functions                        their one place that wrote 'JK-EST-' asks it instead.
--                                         Nothing else in them changes.
--   estimate_number_seq                   the next estimate is 2001, or the next one free after it.
--
-- NO ESTIMATE, REVISION, EMAIL OR EVENT IS CHANGED: every number given stays as it is.
begin;

create or replace function public.estimate_ref_text(p_number integer, p_revision integer default 0)
 returns text language sql immutable set search_path to '' as $$
  select case when p_number is null then null
         else (case when p_number >= 2001 then 'SB-EST-' else 'JK-EST-' end) || p_number || case when p_revision > 0 then '-R' || p_revision else '' end end
$$;
revoke all on function public.estimate_ref_text(integer, integer) from public, anon, authenticated;
grant execute on function public.estimate_ref_text(integer, integer) to service_role;

CREATE OR REPLACE FUNCTION public.estimate_claim_credit(p_number integer, p_booking bigint)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare ref text := public.estimate_ref_text(p_number); problem text;
begin
  if p_booking is not null then
    problem := public.estimate_credit_problem(p_booking, ref);
    if problem is not null then return problem; end if;
  end if;
  update public.measuring_bookings set credit_estimate_number = null, updated_at = now()
   where credit_estimate_number = ref and (p_booking is null or id <> p_booking);
  if p_booking is not null then
    update public.measuring_bookings set credit_estimate_number = ref, updated_at = now()
     where id = p_booking and credit_estimate_number is null and credit_order_id is null;
  end if;
  update public.estimates set booking_id = p_booking where number = p_number and booking_id is distinct from p_booking;
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION public.estimate_mark_sent(p_number integer, p_revision integer, p_base_version integer, p_by text, p_by_name text, p_pdf_path text, p_pdf_sha256 text, p_how text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; acc jsonb; later integer; booking bigint; problem text;
begin
  select * into e from public.estimates where number = p_number for no key update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'archived'); end if;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  later := public.estimate_later_revision(p_number, p_revision);
  if later is not null then return jsonb_build_object('ok', false, 'reason', 'replaced', 'number', p_number, 'revision', p_revision, 'by', later); end if;
  acc := public.estimate_accepted_other(p_number, p_revision);
  if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_exists', 'number', p_number, 'accepted', acc); end if;
  if rev.lease_holder is not null and rev.lease_holder <> p_by and rev.lease_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'held', 'holder_name', rev.lease_holder_name, 'since', rev.lease_since); end if;
  if rev.version <> p_base_version then
    return jsonb_build_object('ok', false, 'reason', 'conflict', 'version', rev.version, 'saved_by_name', rev.saved_by_name, 'saved_at', rev.saved_at); end if;
  if p_pdf_path is null or length(p_pdf_path) = 0 or p_pdf_sha256 is null or p_pdf_sha256 !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad_pdf'); end if;
  if p_how not in ('marked', 'emailed') then return jsonb_build_object('ok', false, 'reason', 'bad_how'); end if;
  -- ⚠ A draft that is the draft AGAIN (the revision that replaced it was deleted) may have lost its measuring
  -- credit to another estimate meanwhile: one this estimate does not hold is claimed now, or it is not sent.
  booking := public.estimate_doc_booking(rev.doc);
  if booking is not null and not exists (select 1 from public.measuring_bookings where id = booking and credit_estimate_number = public.estimate_ref_text(p_number)) then
    problem := public.estimate_claim_credit(p_number, booking);
    if problem is not null then return jsonb_build_object('ok', false, 'reason', problem); end if;
  end if;
  update public.estimate_revisions set status = 'sent', sent_at = now(), sent_by = p_by, sent_by_name = p_by_name,
    doc = public.estimate_doc_filled(rev.doc), pdf_path = p_pdf_path, pdf_sha256 = p_pdf_sha256,
    lease_holder = null, lease_holder_name = null, lease_since = null, lease_until = null
   where id = rev.id
  returning * into rev;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'sent', p_by, p_by_name,
          jsonb_build_object('how', p_how, 'pdf_sha256', p_pdf_sha256, 'total_cents', rev.total_cents));
  perform public.estimate_sends_stop(p_number);   -- an earlier revision's email that never went
  return jsonb_build_object('ok', true, 'sent_at', rev.sent_at);
end $function$
;

CREATE OR REPLACE FUNCTION public.estimate_replace(p_from integer, p_base_version integer, p_doc jsonb, p_totals jsonb, p_into integer, p_seen text, p_job text, p_reason text, p_by text, p_by_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  a public.estimates%rowtype; b public.estimates%rowtype; rev public.estimate_revisions%rowtype; latest public.estimate_revisions%rowtype;
  moved jsonb; acc jsonb; r jsonb; doc jsonb; totals jsonb; why text := trim(regexp_replace(coalesce(p_reason, ''), '\s+', ' ', 'g'));
  booking bigint; standing bigint; claim bigint; holder text; problem text; n integer; revs integer;
begin
  if p_into is null or p_job is null or p_from is not distinct from p_into then return jsonb_build_object('ok', false, 'reason', 'replace_changed'); end if;
  perform 1 from public.estimates where number in (p_from, p_into) order by number for no key update;

  -- The quote's estimate, as the page showed it.
  select * into b from public.estimates where number = p_into;
  if not found or b.deleted_at is not null or b.job_id is distinct from p_job or public.estimate_seen(p_into) is distinct from p_seen then
    -- Pressed twice, or answered twice: this draft is there already.
    select detail into moved from public.estimate_events where number = p_from and event = 'moved' order by id desc limit 1;
    if moved is not null then return jsonb_build_object('ok', false, 'reason', 'moved', 'number', p_from, 'into', moved->'into', 'revision', moved->'revision'); end if;
    return jsonb_build_object('ok', false, 'reason', 'replace_changed', 'number', p_into);
  end if;
  select * into latest from public.estimate_revisions where number = p_into order by revision desc limit 1 for update;
  if latest.revision >= 99 then return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;
  if latest.lease_holder is not null and latest.lease_holder <> p_by and latest.lease_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'replace_held', 'number', p_into, 'revision', latest.revision, 'holder_name', latest.lease_holder_name, 'since', latest.lease_since);
  end if;
  acc := public.estimate_accepted_other(p_into, null);
  if acc is not null and (length(why) < 1 or length(why) > 500) then return jsonb_build_object('ok', false, 'reason', 'cancel_reason'); end if;

  -- The draft that moves: the Original, never sent, nobody else's to edit, as the page shows it.
  if p_from is not null then
    select * into a from public.estimates where number = p_from;
    if not found or a.deleted_at is not null then
      select detail into moved from public.estimate_events where number = p_from and event = 'moved' order by id desc limit 1;
      if moved is not null then return jsonb_build_object('ok', false, 'reason', 'moved', 'number', p_from, 'into', moved->'into', 'revision', moved->'revision'); end if;
      return jsonb_build_object('ok', false, 'reason', 'not_found');
    end if;
    select count(*) into revs from public.estimate_revisions where number = p_from;
    select * into rev from public.estimate_revisions where number = p_from and revision = 0 for update;
    if revs <> 1 or not found or rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'replace_sent', 'number', p_from, 'into', p_into); end if;
    if rev.lease_holder is not null and rev.lease_holder <> p_by and rev.lease_until > now() then
      return jsonb_build_object('ok', false, 'reason', 'held', 'holder_name', rev.lease_holder_name, 'since', rev.lease_since); end if;
    if rev.version is distinct from p_base_version then
      return jsonb_build_object('ok', false, 'reason', 'conflict', 'version', rev.version, 'saved_by_name', rev.saved_by_name, 'saved_at', rev.saved_at, 'doc', rev.doc); end if;
    doc := rev.doc;
    totals := jsonb_build_object('subtotal', rev.subtotal_cents, 'discount', rev.discount_cents, 'delivery', rev.delivery_cents, 'tax', rev.tax_cents,
                                 'credit', rev.credit_cents, 'total', rev.total_cents);
  end if;
  if p_doc is not null then doc := p_doc; totals := p_totals; end if;
  problem := public.estimate_doc_problem(doc);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_doc', 'problem', problem); end if;
  problem := public.estimate_totals_problem(totals);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_totals', 'problem', problem); end if;

  -- One claim of one measuring credit: the issued revision's stays the estimate's, whatever the draft applies.
  booking := public.estimate_doc_booking(doc);
  standing := public.estimate_standing_booking(p_into);
  if booking is not null and standing is not null and booking <> standing then return jsonb_build_object('ok', false, 'reason', 'credit_on_issued'); end if;
  claim := coalesce(booking, standing);
  if claim is not null then
    select credit_estimate_number into holder from public.measuring_bookings where id = claim for update;
    problem := public.estimate_credit_problem(claim, case when holder = public.estimate_ref_text(p_from) then holder else public.estimate_ref_text(p_into) end);
    if problem is not null then return jsonb_build_object('ok', false, 'reason', problem); end if;
  end if;

  -- ⚠ Every check is made: from here, all of it or none.
  if b.archived_at is not null then
    update public.estimates set archived_at = null, archived_by = null where number = p_into;
    insert into public.estimate_events (number, event, by_id, by_name, detail) values (p_into, 'restored', p_by, p_by_name, '{}'::jsonb);
  end if;
  if acc is not null then
    r := public.estimate_cancel(p_into, (acc->>'revision')::integer, 'approved', why, p_by, p_by_name);
    if not coalesce((r->>'ok')::boolean, false) then
      -- No access, or not the latest issued: nothing is written, and it is said.
      raise exception 'estimate_replace: the accepted revision was not canceled: %', r->>'reason' using errcode = 'P0001', detail = r::text;
    end if;
  end if;
  n := latest.revision + 1;
  if p_from is not null then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (p_from, 0, 'moved', p_by, p_by_name, jsonb_build_object('into', p_into, 'revision', n, 'job', p_job));
    delete from public.estimate_revisions where id = rev.id;
    perform public.estimate_claim_credit(p_from, null);
    update public.estimates set deleted_at = now(), deleted_by = p_by, deleted_by_name = p_by_name where number = p_from;
  end if;
  insert into public.estimate_revisions (number, revision, doc, subtotal_cents, discount_cents, delivery_cents, tax_cents, credit_cents, total_cents,
      saved_by, saved_by_name, lease_holder, lease_holder_name, lease_since, lease_until)
  values (p_into, n, doc, (totals->>'subtotal')::bigint, (totals->>'discount')::bigint, (totals->>'delivery')::bigint,
      (totals->>'tax')::bigint, (totals->>'credit')::bigint, (totals->>'total')::bigint,
      p_by, p_by_name, p_by, p_by_name, now(), now() + interval '2 minutes');
  problem := public.estimate_claim_credit(p_into, claim);
  if problem is not null then raise exception 'estimate_replace: the credit changed under its lock: %', problem; end if;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_into, n, 'replaced', p_by, p_by_name, jsonb_build_object('from', latest.revision, 'from_status', latest.status)
            || case when p_from is null then jsonb_build_object('job', p_job) else jsonb_build_object('estimate', p_from) end);
  return jsonb_build_object('ok', true, 'number', p_into, 'revision', n, 'version', 1, 'replaced', latest.revision, 'replaced_status', latest.status,
    'canceled', acc->'revision');
end $function$
;

CREATE OR REPLACE FUNCTION public.estimate_revisions_followup()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j text; owner text; assignee text; who text;
begin
  select job_id into j from public.estimates where number = new.number;
  if j is null then return null; end if;
  if new.status = 'approved' and old.status is distinct from 'approved' then
    select claimed_by into owner from public.orders where id = j for update;
    assignee := coalesce(owner,
      (select s.by_id from public.estimate_sends s where s.number = new.number order by s.id desc limit 1),
      new.decided_by, new.sent_by);
    -- The name as typed (the customer) or the member's; 'by' says which, so the
    -- customer's "(customer)" mark is not repeated: "Accepted online by Jordan Ellis".
    who := case when new.decided_by is null
                then coalesce(nullif(regexp_replace(coalesce(new.decided_by_name, ''), ' \(customer\)$', ''), ''), 'the customer')
                else coalesce(nullif(new.decided_by_name, ''), 'a team member') end;
    perform set_config('oms.estimate_writer', 'record', true);
    update public.orders set estimate_followup = jsonb_build_object(
        'number', new.number, 'revision', new.revision, 'accepted_at', now(),
        'by', case when new.decided_by is null then 'customer' else 'staff' end, 'name', who,
        'assignee', assignee, 'done_at', null, 'done_by_name', null),
      claimed_by = coalesce(claimed_by, assignee)
     where id = j;
    perform set_config('oms.estimate_writer', '', true);
    if owner is null and assignee is not null then
      insert into public.order_activity (order_id, text, time)
      values (j, 'Claimed for ' || coalesce((select name from public.team_members where id = assignee), assignee)
                 || ' when estimate ' || public.estimate_ref_text(new.number, new.revision) || ' was accepted',
              to_char(now() at time zone 'America/Phoenix', 'Mon FMDD'));
    end if;
  elsif old.status = 'approved' and new.status <> 'approved' then
    perform set_config('oms.estimate_writer', 'record', true);
    update public.orders set estimate_followup = null
     where id = j and estimate_followup is not null and (estimate_followup->>'number')::int = new.number
       and (estimate_followup->>'done_at') is null;
    perform set_config('oms.estimate_writer', '', true);
  end if;
  return null;
end $function$
;

-- The next number: 2001, or -- run again, or an estimate past it already -- the next one free. Never back.
select setval('public.estimate_number_seq', greatest(2001, case when is_called then last_value + 1 else last_value end,
                                                     coalesce((select max(number) + 1 from public.estimates), 0)), false)
  from public.estimate_number_seq;

commit;

-- The check: one line to send back.
select jsonb_build_object(
  'next_number', (select case when is_called then last_value + 1 else last_value end from public.estimate_number_seq),
  'refs', jsonb_build_array(public.estimate_ref_text(1042), public.estimate_ref_text(1042, 1), public.estimate_ref_text(2000), public.estimate_ref_text(2001), public.estimate_ref_text(2001, 3)),
  'functions_still_saying_jk', (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prokind = 'f' and p.proname <> 'estimate_ref_text' and p.prosrc like '%JK-EST%'),
  'estimates', (select count(*) from public.estimates),
  'highest', (select max(number) from public.estimates),
  'credits_on_estimates', (select count(*) from public.measuring_bookings where credit_estimate_number is not null),
  -- Words typed before that a customer would still read: to change by hand, if any.
  'old_name_in_words', jsonb_build_object(
    'settings', (select count(*) from public.estimate_settings where next_step_default ~* '(jk cabinets|jkcabinets|480.?219.?9580)'),
    'offers', (select count(*) from public.estimate_promotions o where to_jsonb(o)::text ~* '(jk cabinets|jkcabinets|480.?219.?9580)'),
    'drafts', (select coalesce(jsonb_agg(public.estimate_ref_text(r.number, r.revision) order by r.number, r.revision), '[]'::jsonb) from public.estimate_revisions r
                where r.status = 'draft' and (r.doc - 'internal_notes')::text ~* '(jk cabinets|jkcabinets|480.?219.?9580)'))
) as rebrand_check;
