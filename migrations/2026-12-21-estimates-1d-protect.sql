-- 2026-12-21  Estimates, part 1d, Deploy 1: an accepted estimate protected, and
-- staff's decisions with a draft in progress (item 18; the design:
-- SESSION-HANDOFF-2026-11-06.md §6.36, points 6, 7 and 12).
--
-- What this changes -- functions and one trigger; no table, column or row:
--   THE HOLD              while a revision of an estimate is ACCEPTED, no other
--                         revision of it can be sent: refused by Mark as sent
--                         (estimate_mark_sent), by Send (estimate_send_begin),
--                         and by a trigger behind both, whoever writes. Until
--                         phase 2 (the change after acceptance) replaces it.
--                         Drafting, saving and deleting a revision go on; the
--                         accepted revision itself can be emailed again.
--   staff's decisions     estimate_decide acts on the latest SENT revision, a
--                         draft in progress or not (it was refused while any
--                         later revision existed, a draft included). ⚠ The
--                         customer's OWN online acceptance is undone (back to
--                         sent, or declined) only by an Estimates Manager, read
--                         here from team_members -- so the hold cannot be walked
--                         around in two clicks by anyone.
--   archive               works with a draft in progress once something was
--                         sent; Mark as sent refuses an archived estimate (Send
--                         already did).
--   link                  an accepted estimate stays with its custom quote: not
--                         unlinked, nor moved. One whose job is gone (job_id
--                         NULL) can still be linked.
--   ⚠ ONE AT A TIME       every one of them takes the ESTIMATE's row first, as
--                         the customer's Accept and Send do. Mark as sent and the
--                         decisions locked only a revision's, so an Accept and a
--                         Mark as sent at the same moment could both go through.
--
-- NOT changed: the customer's Accept, Send's own order, the freeze, the
-- standing, the follow-up, any grant (each function keeps its signature).
--
-- ⚠ RUN THIS BEFORE THE DEPLOY: it protects from the moment it is run. The live
-- code treats its refusals as "not sent" and changes nothing. Idempotent and
-- DROP-free but for its own trigger, remade; the LAST statement is the check. In
-- Supabase's SQL editor, "Run without RLS": the file touches no table's RLS.

begin;

-- The accepted revision of an estimate, other than p_except; NULL when none.
-- Read under the estimate's row lock by every caller.
create or replace function public.estimate_accepted_other(p_number integer, p_except integer) returns jsonb
language sql stable set search_path to '' as $$
  select jsonb_build_object('revision', r.revision, 'accepted_at', r.decided_at, 'accepted_by', r.decided_by_name, 'online', r.decided_by is null)
    from public.estimate_revisions r
   where r.number = p_number and r.status = 'approved' and r.revision is distinct from p_except
   order by r.revision desc limit 1;
$$;

-- ⚠ THE TRIGGER BEHIND THE HOLD: a revision is not issued while another is
-- accepted, and two are never accepted at once -- whoever writes, by whatever
-- statement. The functions below refuse first, in words.
create or replace function public.estimate_revisions_accepted_hold() returns trigger
language plpgsql set search_path to '' as $$
declare acc jsonb;
begin
  if (tg_op = 'INSERT' and new.status <> 'draft')
     or (tg_op = 'UPDATE' and new.status is distinct from old.status and (old.status = 'draft' or new.status = 'approved')) then
    perform 1 from public.estimates where number = new.number for update;
    acc := public.estimate_accepted_other(new.number, new.revision);
    if acc is not null then
      raise exception 'estimate % revision % is accepted: revision % cannot be %', new.number, acc->>'revision', new.revision,
        case when new.status = 'approved' then 'accepted too' else 'sent' end using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists estimate_revisions_accepted_hold on public.estimate_revisions;
create trigger estimate_revisions_accepted_hold before insert or update of status on public.estimate_revisions
  for each row execute function public.estimate_revisions_accepted_hold();

-- Mark as sent -- and, called by estimate_send_begin, Send: as 1b's, and: the
-- estimate's row first; an archived estimate refused; the hold.
create or replace function public.estimate_mark_sent(p_number integer, p_revision integer, p_base_version integer, p_by text, p_by_name text,
    p_pdf_path text, p_pdf_sha256 text, p_how text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; acc jsonb;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'archived'); end if;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  acc := public.estimate_accepted_other(p_number, p_revision);
  if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_exists', 'number', p_number, 'accepted', acc); end if;
  if rev.lease_holder is not null and rev.lease_holder <> p_by and rev.lease_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'held', 'holder_name', rev.lease_holder_name, 'since', rev.lease_since); end if;
  if rev.version <> p_base_version then
    return jsonb_build_object('ok', false, 'reason', 'conflict', 'version', rev.version, 'saved_by_name', rev.saved_by_name, 'saved_at', rev.saved_at); end if;
  if p_pdf_path is null or length(p_pdf_path) = 0 or p_pdf_sha256 is null or p_pdf_sha256 !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad_pdf'); end if;
  if p_how not in ('marked', 'emailed') then return jsonb_build_object('ok', false, 'reason', 'bad_how'); end if;
  update public.estimate_revisions set status = 'sent', sent_at = now(), sent_by = p_by, sent_by_name = p_by_name,
    pdf_path = p_pdf_path, pdf_sha256 = p_pdf_sha256,
    lease_holder = null, lease_holder_name = null, lease_since = null, lease_until = null
   where id = rev.id
  returning * into rev;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'sent', p_by, p_by_name,
          jsonb_build_object('how', p_how, 'pdf_sha256', p_pdf_sha256, 'total_cents', rev.total_cents));
  return jsonb_build_object('ok', true, 'sent_at', rev.sent_at);
end $$;

-- Send (1c's, unchanged but for the hold, said before anything else is asked of
-- the revision): the latest revision -- a draft frozen first by Mark as sent --
-- or the latest issued one again.
create or replace function public.estimate_send_begin(p_number integer, p_revision integer, p_base_version integer,
    p_pdf_path text, p_pdf_sha256 text, p_to text, p_cc text[], p_subject text, p_first_name text,
    p_hs_user bigint, p_conversation bigint, p_conversation_url text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; latest_issued integer; latest integer; r jsonb; sid bigint; froze boolean := false; acc jsonb;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'archived'); end if;
  select max(revision) into latest from public.estimate_revisions where number = p_number;
  select max(revision) into latest_issued from public.estimate_revisions where number = p_number and status <> 'draft';
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  acc := public.estimate_accepted_other(p_number, p_revision);
  if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_exists', 'number', p_number, 'accepted', acc); end if;
  if p_to is null or p_to !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(p_to) > 320 then return jsonb_build_object('ok', false, 'reason', 'bad_to'); end if;
  if cardinality(coalesce(p_cc, '{}')) > 10 then return jsonb_build_object('ok', false, 'reason', 'bad_cc'); end if;
  if p_hs_user is null then return jsonb_build_object('ok', false, 'reason', 'no_sender'); end if;
  if rev.status = 'draft' then
    if p_revision <> latest then return jsonb_build_object('ok', false, 'reason', 'not_latest'); end if;
    r := public.estimate_mark_sent(p_number, p_revision, p_base_version, p_by, p_by_name, p_pdf_path, p_pdf_sha256, 'emailed');
    if not (r->>'ok')::boolean then return r; end if;
    froze := true;
  else
    if p_revision <> latest_issued then return jsonb_build_object('ok', false, 'reason', 'not_latest'); end if;
    if rev.pdf_path is null then return jsonb_build_object('ok', false, 'reason', 'bad_pdf'); end if;
  end if;
  insert into public.estimate_sends (number, revision, to_email, cc, subject, first_name, hs_user_id, by_id, by_name,
      conversation_id, conversation_url, new_conversation)
  values (p_number, p_revision, lower(trim(p_to)), coalesce(p_cc, '{}'), left(coalesce(p_subject, ''), 200), left(coalesce(p_first_name, ''), 120),
      p_hs_user, p_by, p_by_name, p_conversation, p_conversation_url, p_conversation is null)
  returning id into sid;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'email_queued', p_by, p_by_name,
          jsonb_build_object('send', sid, 'to', lower(trim(p_to)), 'cc', coalesce(p_cc, '{}'), 'conversation', p_conversation, 'froze', froze));
  return jsonb_build_object('ok', true, 'send_id', sid, 'froze', froze);
end $$;

-- Accepted, declined -- by hand, on the latest SENT revision -- or back to sent.
-- A draft in progress changes nothing here.
create or replace function public.estimate_decide(p_number integer, p_revision integer, p_status text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype; acc jsonb;
begin
  if p_status not in ('approved', 'declined', 'sent') then return jsonb_build_object('ok', false, 'reason', 'bad_status'); end if;
  perform 1 from public.estimates where number = p_number for update;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if exists (select 1 from public.estimate_revisions where number = p_number and revision > p_revision and status <> 'draft') then
    return jsonb_build_object('ok', false, 'reason', 'not_latest'); end if;
  if rev.status = 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_issued'); end if;
  if rev.status = p_status then return jsonb_build_object('ok', true, 'changed', false); end if;
  if p_status = 'approved' then
    acc := public.estimate_accepted_other(p_number, p_revision);
    if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_exists', 'number', p_number, 'accepted', acc); end if;
  end if;
  -- ⚠ The customer's own acceptance (no team member decided it): a Manager's to undo.
  if rev.status = 'approved' and rev.decided_by is null
     and not exists (select 1 from public.team_members where id = p_by and active and estimates_access = 'manager') then
    return jsonb_build_object('ok', false, 'reason', 'customer_accepted', 'accepted_by', rev.decided_by_name, 'accepted_at', rev.decided_at);
  end if;
  update public.estimate_revisions set status = p_status,
    decided_at = case when p_status = 'sent' then null else now() end,
    decided_by = case when p_status = 'sent' then null else p_by end,
    decided_by_name = case when p_status = 'sent' then null else p_by_name end
   where id = rev.id;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, case p_status when 'approved' then 'approved' when 'declined' then 'declined' else 'undecided' end,
          p_by, p_by_name, jsonb_build_object('was', rev.status)
            || case when rev.status = 'draft' or rev.decided_at is null then '{}'::jsonb
                    else jsonb_build_object('was_by', rev.decided_by_name, 'was_at', rev.decided_at, 'was_online', rev.status = 'approved' and rev.decided_by is null) end);
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- Archive an estimate once something was sent, or restore it. A draft revision in
-- progress is kept with it (a draft never sent is deleted, not archived).
create or replace function public.estimate_archive(p_number integer, p_archive boolean, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_archive and not exists (select 1 from public.estimate_revisions where number = p_number and status <> 'draft') then
    return jsonb_build_object('ok', false, 'reason', 'draft'); end if;
  if (e.archived_at is not null) = p_archive then return jsonb_build_object('ok', true, 'changed', false); end if;
  update public.estimates set archived_at = case when p_archive then now() end, archived_by = case when p_archive then p_by end
   where number = p_number;
  insert into public.estimate_events (number, event, by_id, by_name, detail)
  values (p_number, case when p_archive then 'archived' else 'restored' end, p_by, p_by_name, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- Link an estimate to a custom job, or unlink it (p_job NULL) -- as 1a's, and: an
-- ACCEPTED one stays with its quote.
create or replace function public.estimate_link(p_number integer, p_job text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; acc jsonb;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_job is not null and not exists (select 1 from public.orders where id = p_job) then
    return jsonb_build_object('ok', false, 'reason', 'no_job'); end if;
  if e.job_id is not distinct from p_job then return jsonb_build_object('ok', true, 'changed', false); end if;
  if e.job_id is not null then
    acc := public.estimate_accepted_other(p_number, null);
    if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_linked', 'number', p_number, 'job', e.job_id, 'accepted', acc); end if;
  end if;
  update public.estimates set job_id = p_job where number = p_number;
  insert into public.estimate_events (number, event, by_id, by_name, detail)
  values (p_number, case when p_job is null then 'unlinked' else 'linked' end, p_by, p_by_name,
          jsonb_build_object('job', p_job, 'was', e.job_id));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- ── Grants (the house pattern) ─────────────────────────────────────────────
-- The functions remade keep theirs. The two new ones: the hold's reader for the
-- server; the trigger's own function for no one (a trigger needs no grant).
revoke all on function public.estimate_accepted_other(integer, integer), public.estimate_revisions_accepted_hold() from public, anon, authenticated;
grant execute on function public.estimate_accepted_other(integer, integer) to service_role;

commit;

-- ⚠ THE CHECK, and Garrett's question (2026-12-21): has either issue touched an
-- estimate already? `accepted_covered`: an accepted revision under a later SENT
-- one -- review each. `draft_over_accepted` / `draft_over_sent`: a draft in
-- progress over one -- what these two fixes are for; nothing to repair.
select json_build_object(
  'accepted_covered', (select coalesce(json_agg(json_build_object('estimate', 'JK-EST-' || a.number, 'accepted', a.revision, 'later_sent',
                         (select json_agg(b.revision order by b.revision) from public.estimate_revisions b
                           where b.number = a.number and b.revision > a.revision and b.status <> 'draft')) order by a.number, a.revision), '[]')
                       from public.estimate_revisions a where a.status = 'approved'
                        and exists (select 1 from public.estimate_revisions b where b.number = a.number and b.revision > a.revision and b.status <> 'draft')),
  'draft_over_accepted', (select coalesce(json_agg('JK-EST-' || d.number || '-R' || d.revision order by d.number), '[]') from public.estimate_revisions d
                       where d.status = 'draft' and exists (select 1 from public.estimate_revisions b where b.number = d.number and b.status = 'approved')),
  'draft_over_sent', (select coalesce(json_agg('JK-EST-' || d.number || '-R' || d.revision order by d.number), '[]') from public.estimate_revisions d
                       where d.status = 'draft' and exists (select 1 from public.estimate_revisions b where b.number = d.number and b.status <> 'draft')
                         and not exists (select 1 from public.estimate_revisions b where b.number = d.number and b.status = 'approved')),
  'estimates', (select json_build_object('live', count(*) filter (where deleted_at is null), 'deleted', count(*) filter (where deleted_at is not null)) from public.estimates),
  'hold_trigger', (select count(*) from pg_trigger where tgname = 'estimate_revisions_accepted_hold' and not tgisinternal),
  'service_role_can', (select json_build_object(
      'mark_sent', has_function_privilege('service_role', 'public.estimate_mark_sent(integer, integer, integer, text, text, text, text, text)', 'EXECUTE'),
      'send_begin', has_function_privilege('service_role', 'public.estimate_send_begin(integer, integer, integer, text, text, text, text[], text, text, bigint, bigint, text, text, text)', 'EXECUTE'),
      'decide', has_function_privilege('service_role', 'public.estimate_decide(integer, integer, text, text, text)', 'EXECUTE'),
      'archive', has_function_privilege('service_role', 'public.estimate_archive(integer, boolean, text, text)', 'EXECUTE'),
      'link', has_function_privilege('service_role', 'public.estimate_link(integer, text, text, text)', 'EXECUTE'))),
  'browser_can', (select json_build_object(
      'mark_sent', has_function_privilege('authenticated', 'public.estimate_mark_sent(integer, integer, integer, text, text, text, text, text)', 'EXECUTE'),
      'decide', has_function_privilege('authenticated', 'public.estimate_decide(integer, integer, text, text, text)', 'EXECUTE'),
      'accepted', has_function_privilege('authenticated', 'public.estimate_accepted_other(integer, integer)', 'EXECUTE'),
      'anon_link', has_function_privilege('anon', 'public.estimate_link(integer, text, text, text)', 'EXECUTE')))
) as after_migration;
-- Expect (production, 2026-12-21): accepted_covered [] ; draft_over_accepted
-- ["JK-EST-1003-R1"] ; draft_over_sent [] ; estimates live 2, deleted 2 ;
-- hold_trigger 1 ; service_role_can all true ; browser_can all false.
