-- 2026-12-22  Estimates, part 1d, Deploy 2 (item 18; the design:
-- SESSION-HANDOFF-2026-11-06.md §6.36 as amended by §6.38, §6.39 and §6.41 A --
-- the later winning where they differ).
--
-- What this changes:
--   estimate_revisions    the status `canceled` -- reached only from a SENT
--                         revision (sent, accepted, declined), never left -- with
--                         who, when and why. ⚠ Nothing of an acceptance is
--                         erased: who accepted, when and the amount stay beside
--                         it, and the CUSTOMER'S OWN acceptance can become
--                         nothing but canceled, whoever writes.
--   the document          VERSION 4 beside 1, 2 and 3: a room's `quantities`, a
--                         category's `discounts` (a discount on one group), a
--                         line's `mods` and `counts_as` (for the 2020 import),
--                         and a manufacturer checked by its key's SHAPE (Import A
--                         adds manufacturers). Its empty rows are taken out when
--                         it is sent.
--   estimate_cancel       new: anyone with Estimates access, a reason required.
--   estimate_decide       ACCEPTED IS FINAL: no Mark declined over it; Back to
--                         sent only for a team member's own Mark accepted.
--   estimate_revise       refused while a revision is accepted (cancel first).
--   a customer's link     a link is ONE REVISION'S, for 90 days, and can be
--                         revoked. New functions (estimate_link_open, _view,
--                         _accept, _message, _pdf, _revoke); 1c's
--                         (estimate_link_state, estimate_accept...) are left for
--                         the live code until the deploy, and refuse a canceled
--                         or revoked estimate.
--   estimate_responses    the acceptance record: the amount, Valid through, the
--                         kept PDF's sha256, the terms' version and full words,
--                         the line ticked.
--   an unsent email       one Help Scout had not taken when its revision was
--                         canceled, or a newer one sent, is STOPPED: the retry
--                         never sends it (while archived, it waits).
--   append-only           the trail, the views, the answers and an email once
--                         sent: no change and no deletion, whoever writes (only an
--                         answer's way into Help Scout, a hide and a link's
--                         revocation still move).
--   orders                each stage move of a job is written on its accepted
--                         estimate's trail: the revision, the amount and the PDF's
--                         hash AT THAT MOMENT.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The live code goes on as it is, with two things
-- stricter from the moment it is run: an accepted estimate is not declined or
-- revised, and the customer's own acceptance is not put back to sent.
-- Idempotent; no table, column or row is dropped (one CHECK is replaced by a
-- wider one; triggers remade); the LAST statement is the check. In Supabase's SQL
-- editor, "Run without RLS": the file touches no table's RLS.

begin;

-- ── Canceled ───────────────────────────────────────────────────────────────
alter table public.estimate_revisions add column if not exists canceled_at timestamptz;
alter table public.estimate_revisions add column if not exists canceled_by text;
alter table public.estimate_revisions add column if not exists canceled_by_name text;
alter table public.estimate_revisions add column if not exists cancel_reason text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'estimate_revisions_status_check'
                  and conrelid = 'public.estimate_revisions'::regclass and pg_get_constraintdef(oid) like '%canceled%') then
    alter table public.estimate_revisions drop constraint if exists estimate_revisions_status_check;
    alter table public.estimate_revisions add constraint estimate_revisions_status_check
      check (status in ('draft', 'sent', 'approved', 'declined', 'canceled'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'estimate_revisions_canceled' and conrelid = 'public.estimate_revisions'::regclass) then
    alter table public.estimate_revisions add constraint estimate_revisions_canceled check (
      (status = 'canceled') = (canceled_at is not null) and (canceled_at is null) = (canceled_by is null)
      and (canceled_at is null) = (canceled_by_name is null) and (canceled_at is null) = (cancel_reason is null)
      and (cancel_reason is null or length(trim(cancel_reason)) between 1 and 500));
  end if;
end $$;
comment on column public.estimate_revisions.cancel_reason is
  'Why it was canceled (2026-12-22, 1d): internal, never shown to the customer. The acceptance it had stays in decided_at, decided_by and decided_by_name.';

-- ⚠ AN ISSUED REVISION IS FROZEN, WHOEVER WRITES (1b's), and from 1d:
--   - a decision is written once: who accepted and when change only with the status;
--   - the CUSTOMER'S OWN acceptance (no team member decided it) becomes only
--     canceled; a team member's Mark accepted may go back to sent, never to declined;
--   - canceled keeps the decision it found, and nothing about it changes again.
create or replace function public.estimate_revisions_freeze() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'estimate % revision % is %: an issued revision is never deleted', old.number, old.revision, old.status using errcode = 'check_violation';
    end if;
    return old;
  end if;
  if old.status = 'draft' then
    if new.status = 'canceled' then
      raise exception 'estimate % revision % is a draft: it is deleted, not canceled', old.number, old.revision using errcode = 'check_violation'; end if;
    return new;
  end if;
  if new.status not in ('sent', 'approved', 'declined', 'canceled')
     or (new.number, new.revision, new.doc, new.subtotal_cents, new.discount_cents, new.delivery_cents, new.tax_cents, new.credit_cents,
         new.total_cents, new.version, new.saved_by, new.saved_at, new.sent_at, new.sent_by, new.sent_by_name, new.pdf_path, new.pdf_sha256)
        is distinct from
        (old.number, old.revision, old.doc, old.subtotal_cents, old.discount_cents, old.delivery_cents, old.tax_cents, old.credit_cents,
         old.total_cents, old.version, old.saved_by, old.saved_at, old.sent_at, old.sent_by, old.sent_by_name, old.pdf_path, old.pdf_sha256) then
    raise exception 'estimate % revision % is %: an issued revision is frozen', old.number, old.revision, old.status using errcode = 'check_violation';
  end if;
  if (new.status = old.status or new.status = 'canceled')
     and (new.decided_at, new.decided_by, new.decided_by_name) is distinct from (old.decided_at, old.decided_by, old.decided_by_name) then
    raise exception 'estimate % revision % is %: who decided it, and when, is kept', old.number, old.revision, old.status using errcode = 'check_violation';
  end if;
  if old.status = 'canceled' and (new.status <> 'canceled'
     or (new.canceled_at, new.canceled_by, new.canceled_by_name, new.cancel_reason) is distinct from (old.canceled_at, old.canceled_by, old.canceled_by_name, old.cancel_reason)) then
    raise exception 'estimate % revision % is canceled: nothing about it changes', old.number, old.revision using errcode = 'check_violation';
  end if;
  if old.status = 'approved' and new.status not in ('approved', 'canceled') and (old.decided_by is null or new.status <> 'sent') then
    raise exception 'estimate % revision % is accepted: it can only be canceled', old.number, old.revision using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- ── The document: version 4 ────────────────────────────────────────────────
-- lib/estimateDoc.ts writes it (§6.38 point 5, §6.39 point 7, §6.41 A). Version
-- 3's shape, and: `quantities` on a room, `discounts` on a category, `mods` and
-- `counts_as` on a line; a manufacturer by its key's shape (the server asks
-- whether it is one of the list's).
create or replace function public.estimate_j_maker(j jsonb, blank boolean) returns boolean
language sql immutable set search_path to '' as $$
  select case when j is null or jsonb_typeof(j) <> 'string' then false
              when (j #>> '{}') = '' then blank
              else (j #>> '{}') ~ '^[a-z][a-z0-9_]{0,39}$' end;
$$;

create or replace function public.estimate_doc_problem_v4(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
declare
  p jsonb; m jsonb; r jsonb; f jsonb; c jsonb; l jsonb; g jsonb; k text; q jsonb; i int; lines_total int := 0; promos jsonb := '[]'::jsonb; seen text[];
  kinds constant text[] := array['cabinets', 'hardware', 'molding', 'panels', 'accessories', 'other'];
  money_max constant numeric := 100000000000;   -- $1,000,000,000.00
  unit_max constant numeric := 1000000000;       -- $10,000,000.00
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') is distinct from '4'::jsonb then return 'v must be 4'; end if;
  if length(d::text) > 1500000 then return 'too large'; end if;
  -- Everything but the rooms is version 3's: checked by it, the manufacturers by shape first.
  if jsonb_typeof(d->'discounts') = 'object' and jsonb_typeof(d->'discounts'->'promotions') = 'array' then
    for p in select x from jsonb_array_elements(d->'discounts'->'promotions') as t(x) loop
      if jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'eligible_makers') is distinct from 'array' then return 'discounts (a promotion)'; end if;
      seen := '{}';
      for m in select x from jsonb_array_elements(p->'eligible_makers') as t(x) loop
        if not public.estimate_j_maker(m, false) or (m #>> '{}') = any (seen) then return 'discounts (a promotion''s manufacturers)'; end if;
        seen := seen || (m #>> '{}');
      end loop;
      promos := promos || jsonb_build_array(jsonb_set(p, '{eligible_makers}', '[]'::jsonb));
    end loop;
  end if;
  if jsonb_typeof(d->'rooms') is distinct from 'array' or jsonb_array_length(d->'rooms') > 30 then return 'rooms'; end if;
  k := public.estimate_doc_problem_v3(jsonb_set(jsonb_set(jsonb_set(d, '{v}', '3'::jsonb), '{rooms}', '[]'::jsonb), '{discounts,promotions}', promos, false));
  if k is not null then return k; end if;

  i := 0;
  for r in select x from jsonb_array_elements(d->'rooms') as t(x) loop
    i := i + 1;
    if jsonb_typeof(r) is distinct from 'object' or not public.estimate_j_text(r->'id', 40) or not public.estimate_j_text(r->'name', 120) then
      return 'room ' || i; end if;
    -- Quantities typed over what is counted, in hundredths: cabinet, panel, filler,
    -- door, trim, hardware, accessory, or an Other category by its id.
    if jsonb_typeof(r->'quantities') is distinct from 'object' then return 'room ' || i || ' quantities'; end if;
    for k, q in select key, value from jsonb_each(r->'quantities') loop
      if k !~ '^(cabinet|panel|filler|door|trim|hardware|accessory|c_[0-9a-f]{6,32})$' or not public.estimate_j_whole(q, 0, 1000000) then
        return 'room ' || i || ' quantities'; end if;
    end loop;
    if jsonb_typeof(r->'finishes') is distinct from 'array' or jsonb_array_length(r->'finishes') > 20 then return 'room ' || i || ' finishes'; end if;
    for f in select x from jsonb_array_elements(r->'finishes') as t(x) loop
      if jsonb_typeof(f) is distinct from 'object' or not public.estimate_j_text(f->'id', 40)
         or not public.estimate_j_text(f->'applies_to', 120) or not public.estimate_j_maker(f->'maker', true)
         or not public.estimate_j_text(f->'maker_other', 120)
         or not public.estimate_j_text(f->'door_style', 120) or not public.estimate_j_text(f->'finish', 120) then
        return 'room ' || i || ' finish'; end if;
      if (f->>'maker') <> 'other' and (f->>'maker_other') <> '' then return 'room ' || i || ' finish: typed words without Other'; end if;
    end loop;
    if jsonb_typeof(r->'categories') is distinct from 'array' or jsonb_array_length(r->'categories') > 12 then return 'room ' || i || ' categories'; end if;
    for c in select x from jsonb_array_elements(r->'categories') as t(x) loop
      if jsonb_typeof(c) is distinct from 'object' or not public.estimate_j_text(c->'id', 40)
         or not public.estimate_j_in(c->'kind', kinds) or not public.estimate_j_text(c->'label', 120)
         or not public.estimate_j_in(c->'method', array['amount', 'lines'])
         or not (public.estimate_j_null(c->'finish_id') or public.estimate_j_text(c->'finish_id', 40))
         or not public.estimate_j_whole(c->'amount_cents', 0, money_max)
         or not (public.estimate_j_null(c->'eligible_cents') or public.estimate_j_whole(c->'eligible_cents', 0, money_max)) then
        return 'room ' || i || ' category'; end if;
      if not public.estimate_j_null(c->'eligible_cents') and (c->>'eligible_cents')::numeric > (c->>'amount_cents')::numeric then
        return 'room ' || i || ' category: its eligible part is more than its amount'; end if;
      -- A discount on this group: one for the whole of it, or one per door style -- never two on a line.
      if jsonb_typeof(c->'discounts') is distinct from 'array' or jsonb_array_length(c->'discounts') > 20 then return 'room ' || i || ' category discounts'; end if;
      seen := '{}';
      for g in select x from jsonb_array_elements(c->'discounts') as t(x) loop
        if jsonb_typeof(g) is distinct from 'object' or not public.estimate_j_text(g->'id', 40) or not public.estimate_j_text(g->'label', 120)
           or not public.estimate_j_in(g->'kind', array['percent', 'amount'])
           or not public.estimate_j_whole(g->'percent_bp', 0, 10000) or not public.estimate_j_whole(g->'cents', 0, money_max)
           or not (public.estimate_j_null(g->'finish_id') or public.estimate_j_text(g->'finish_id', 40)) then
          return 'room ' || i || ' category discount'; end if;
        if (cardinality(seen) > 0 and public.estimate_j_null(g->'finish_id')) or '' = any (seen) or coalesce(g->>'finish_id', '') = any (seen) then
          return 'room ' || i || ' category: two discounts on the same lines'; end if;
        seen := seen || coalesce(g->>'finish_id', '');
      end loop;
      if jsonb_typeof(c->'lines') is distinct from 'array' or jsonb_array_length(c->'lines') > 200 then return 'room ' || i || ' category lines'; end if;
      lines_total := lines_total + jsonb_array_length(c->'lines');
      for l in select x from jsonb_array_elements(c->'lines') as t(x) loop
        if jsonb_typeof(l) is distinct from 'object' or not public.estimate_j_text(l->'id', 40)
           or not (public.estimate_j_null(l->'finish_id') or public.estimate_j_text(l->'finish_id', 40))
           or not public.estimate_j_text(l->'item', 120) or not public.estimate_j_text(l->'description', 500)
           or not public.estimate_j_whole(l->'qty_h', 0, 100000)
           or not public.estimate_j_whole(l->'unit_cents', 0, unit_max)
           or not (public.estimate_j_null(l->'eligible') or public.estimate_j_bool(l->'eligible'))
           or not (public.estimate_j_null(l->'cost_cents') or public.estimate_j_whole(l->'cost_cents', 0, unit_max))
           or not public.estimate_j_bool(l->'optional')
           or jsonb_typeof(l->'source') is distinct from 'object'
           or not public.estimate_j_in(l->'source'->'kind', array['typed', 'job', 'catalogue']) then
          return 'room ' || i || ' line'; end if;
        if (l->'source'->>'kind') = 'catalogue' and not (public.estimate_j_text(l->'source'->'sku', 120)
             and public.estimate_j_whole(l->'source'->'price_cents', 0, unit_max) and public.estimate_j_date(l->'source'->'taken_on')) then
          return 'room ' || i || ' line: its catalogue price'; end if;
        if not (public.estimate_j_null(l->'counts_as')
             or public.estimate_j_in(l->'counts_as', array['cabinet', 'panel', 'filler', 'door', 'trim', 'hardware', 'accessory', 'none'])) then
          return 'room ' || i || ' line: what it counts as'; end if;
        -- Its modifications, every amount INSIDE the unit price.
        if jsonb_typeof(l->'mods') is distinct from 'array' or jsonb_array_length(l->'mods') > 40 then return 'room ' || i || ' line: its modifications'; end if;
        for m in select x from jsonb_array_elements(l->'mods') as t(x) loop
          if jsonb_typeof(m) is distinct from 'object' or not public.estimate_j_text(m->'code', 120) or not public.estimate_j_text(m->'words', 500)
             or not public.estimate_j_whole(m->'cents', 0, unit_max) then return 'room ' || i || ' line: a modification'; end if;
        end loop;
      end loop;
    end loop;
  end loop;
  if lines_total > 2000 then return 'more than 2,000 lines'; end if;
  return null;
end $$;

create or replace function public.estimate_doc_problem(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') = '1'::jsonb then return public.estimate_doc_problem_v1(d); end if;
  if (d->'v') = '2'::jsonb then return public.estimate_doc_problem_v2(d); end if;
  if (d->'v') = '3'::jsonb then return public.estimate_doc_problem_v3(d); end if;
  if (d->'v') = '4'::jsonb then return public.estimate_doc_problem_v4(d); end if;
  return 'v must be 1, 2, 3 or 4';
end $$;

-- A version-4 document without its EMPTY rows (no SKU, no description, no
-- price: lib/estimateDoc's filledLines, the same rule): what is sent. Older
-- versions as they are. No total can change: an empty row's amount is $0.00.
create or replace function public.estimate_doc_filled(d jsonb) returns jsonb
language sql immutable set search_path to '' as $$
  select case when (d->'v') is distinct from '4'::jsonb then d else jsonb_set(d, '{rooms}', coalesce((
    select jsonb_agg(jsonb_set(r.x, '{categories}', coalesce((
             select jsonb_agg(jsonb_set(c.x, '{lines}', coalesce((
                      select jsonb_agg(l.x order by l.n) from jsonb_array_elements(c.x->'lines') with ordinality as l(x, n)
                       where (l.x->>'item') ~ '\S' or (l.x->>'description') ~ '\S' or (l.x->>'unit_cents')::numeric > 0), '[]'::jsonb)) order by c.n)
               from jsonb_array_elements(r.x->'categories') with ordinality as c(x, n)), '[]'::jsonb)) order by r.n)
      from jsonb_array_elements(d->'rooms') with ordinality as r(x, n)), '[]'::jsonb)) end;
$$;

-- ── An email that never went ───────────────────────────────────────────────
-- ⚠ Send freezes the revision, then emails it; Help Scout down, the email waits
-- and is retried every 15 minutes. Its revision canceled meanwhile, or a newer one
-- sent, it must never go: `stopped`. (One going out in that very moment is still
-- recorded as sent -- it was.)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'estimate_sends_state_check'
                  and conrelid = 'public.estimate_sends'::regclass and pg_get_constraintdef(oid) like '%stopped%') then
    alter table public.estimate_sends drop constraint if exists estimate_sends_state_check;
    alter table public.estimate_sends add constraint estimate_sends_state_check check (state in ('pending', 'sent', 'stopped'));
  end if;
end $$;
create or replace function public.estimate_sends_stop(p_number integer) returns integer
language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; why text; n integer := 0;
begin
  for s in select * from public.estimate_sends where number = p_number and state = 'pending' for update loop
    why := case when exists (select 1 from public.estimate_revisions r where r.number = s.number and r.revision = s.revision and r.status = 'canceled') then 'canceled'
                when exists (select 1 from public.estimate_revisions r where r.number = s.number and r.revision > s.revision and r.status <> 'draft') then 'outdated' end;
    continue when why is null;
    update public.estimate_sends set state = 'stopped', lease_until = null where id = s.id;
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (s.number, s.revision, 'email_stopped', null, '', jsonb_build_object('send', s.id, 'to', s.to_email, 'why', why));
    n := n + 1;
  end loop;
  return n;
end $$;

-- The emails to try now (1c's), and: never one of a canceled or replaced
-- revision, nor of an estimate archived or deleted.
create or replace function public.estimate_send_lease(p_id bigint default null, p_limit integer default 10)
returns setof public.estimate_sends language plpgsql set search_path to '' as $$
begin
  return query
  update public.estimate_sends s set lease_until = now() + interval '5 minutes', attempts = s.attempts + 1
   where s.id in (select x.id from public.estimate_sends x
                   where x.state = 'pending' and (x.lease_until is null or x.lease_until <= now())
                     and (p_id is null or x.id = p_id)
                     and exists (select 1 from public.estimates e where e.number = x.number and e.deleted_at is null and e.archived_at is null)
                     and exists (select 1 from public.estimate_revisions r where r.number = x.number and r.revision = x.revision and r.status <> 'canceled')
                     and not exists (select 1 from public.estimate_revisions r where r.number = x.number and r.revision > x.revision and r.status <> 'draft')
                   order by x.created_at limit greatest(1, least(coalesce(p_limit, 10), 50)) for update skip locked)
  returning s.*;
end $$;

-- ── Sending ────────────────────────────────────────────────────────────────
-- Mark as sent (1d Deploy 1's), and: a version-4 document's empty rows taken out
-- as it is frozen.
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
    doc = public.estimate_doc_filled(rev.doc), pdf_path = p_pdf_path, pdf_sha256 = p_pdf_sha256,
    lease_holder = null, lease_holder_name = null, lease_since = null, lease_until = null
   where id = rev.id
  returning * into rev;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'sent', p_by, p_by_name,
          jsonb_build_object('how', p_how, 'pdf_sha256', p_pdf_sha256, 'total_cents', rev.total_cents));
  perform public.estimate_sends_stop(p_number);   -- an earlier revision's email that never went
  return jsonb_build_object('ok', true, 'sent_at', rev.sent_at);
end $$;

-- Send (Deploy 1's), and: a canceled revision is never emailed again.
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
  if rev.status = 'canceled' then return jsonb_build_object('ok', false, 'reason', 'canceled', 'number', p_number, 'revision', p_revision); end if;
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

-- ── The decision ───────────────────────────────────────────────────────────
-- By hand, on the latest SENT revision: accepted, declined, or back to sent.
-- ⚠ ACCEPTED IS FINAL (Garrett, 2026-12-21): the customer's own acceptance is
-- undone by no one, and an accepted estimate is not declined -- cancel it. A team
-- member's own Mark accepted, made by mistake, still goes back to sent.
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
  if rev.status = 'canceled' then return jsonb_build_object('ok', false, 'reason', 'canceled', 'number', p_number, 'revision', p_revision); end if;
  if rev.status = p_status then return jsonb_build_object('ok', true, 'changed', false); end if;
  if rev.status = 'approved' and rev.decided_by is null then
    return jsonb_build_object('ok', false, 'reason', 'customer_accepted', 'number', p_number, 'revision', p_revision, 'accepted_by', rev.decided_by_name, 'accepted_at', rev.decided_at);
  end if;
  if rev.status = 'approved' and p_status = 'declined' then
    return jsonb_build_object('ok', false, 'reason', 'accepted_final', 'number', p_number, 'revision', p_revision); end if;
  if p_status = 'approved' then
    acc := public.estimate_accepted_other(p_number, p_revision);
    if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_exists', 'number', p_number, 'accepted', acc); end if;
  end if;
  update public.estimate_revisions set status = p_status,
    decided_at = case when p_status = 'sent' then null else now() end,
    decided_by = case when p_status = 'sent' then null else p_by end,
    decided_by_name = case when p_status = 'sent' then null else p_by_name end
   where id = rev.id;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, case p_status when 'approved' then 'approved' when 'declined' then 'declined' else 'undecided' end,
          p_by, p_by_name, jsonb_build_object('was', rev.status, 'total_cents', rev.total_cents)
            || case when rev.decided_at is null then '{}'::jsonb
                    else jsonb_build_object('was_by', rev.decided_by_name, 'was_at', rev.decided_at, 'was_online', false) end);
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- ⚠ CANCEL (§6.38 point 2, §6.39 point 1): what the customer has -- the latest
-- SENT revision, whatever was decided on it -- by anyone with Estimates access
-- (read here), with a reason. `p_was`: the status the page showed; changed since,
-- nothing is done. The hold ends with it, so a revised copy can be sent; the
-- follow-up closes and the job's chip turns by their triggers; the customer's
-- link shows only its notice from this moment.
create or replace function public.estimate_cancel(p_number integer, p_revision integer, p_was text, p_reason text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; why text := trim(regexp_replace(coalesce(p_reason, ''), '\s+', ' ', 'g'));
begin
  if not exists (select 1 from public.team_members where id = p_by and active and estimates_access in ('estimates', 'manager')) then
    return jsonb_build_object('ok', false, 'reason', 'no_access'); end if;
  if length(why) < 1 or length(why) > 500 then return jsonb_build_object('ok', false, 'reason', 'cancel_reason'); end if;
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'archived'); end if;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status = 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_issued'); end if;
  if rev.status = 'canceled' then return jsonb_build_object('ok', false, 'reason', 'canceled', 'number', p_number, 'revision', p_revision); end if;
  if exists (select 1 from public.estimate_revisions where number = p_number and revision > p_revision and status <> 'draft') then
    return jsonb_build_object('ok', false, 'reason', 'not_latest'); end if;
  if p_was is not null and p_was <> rev.status then
    return jsonb_build_object('ok', false, 'reason', 'changed', 'status', rev.status, 'by', rev.decided_by_name); end if;
  update public.estimate_revisions set status = 'canceled', canceled_at = now(), canceled_by = p_by, canceled_by_name = p_by_name, cancel_reason = why
   where id = rev.id;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'canceled', p_by, p_by_name,
          jsonb_build_object('was', rev.status, 'reason', why, 'total_cents', rev.total_cents, 'pdf_sha256', rev.pdf_sha256)
            || case when rev.status = 'approved' then jsonb_build_object('accepted_by', rev.decided_by_name, 'accepted_at', rev.decided_at, 'accepted_online', rev.decided_by is null)
                    else '{}'::jsonb end);
  perform public.estimate_sends_stop(p_number);
  return jsonb_build_object('ok', true, 'job_id', e.job_id, 'was', rev.status, 'total_cents', rev.total_cents);
end $$;

-- Revise (1b's), and: not while a revision is accepted -- cancel it first. The
-- next revision of the same number keeps its quote and its credit's one claim.
create or replace function public.estimate_revise(p_number integer, p_doc jsonb, p_totals jsonb, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; latest public.estimate_revisions%rowtype; problem text; booking bigint; standing bigint; n integer; acc jsonb;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into latest from public.estimate_revisions where number = p_number order by revision desc limit 1 for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if latest.status = 'draft' then return jsonb_build_object('ok', false, 'reason', 'draft_exists', 'revision', latest.revision); end if;
  acc := public.estimate_accepted_other(p_number, null);
  if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_exists', 'number', p_number, 'accepted', acc); end if;
  if latest.revision >= 99 then return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;
  problem := public.estimate_doc_problem(p_doc);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_doc', 'problem', problem); end if;
  problem := public.estimate_totals_problem(p_totals);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_totals', 'problem', problem); end if;
  booking := public.estimate_doc_booking(p_doc);
  standing := public.estimate_doc_booking(latest.doc);
  if booking is not null and standing is not null and booking <> standing then
    return jsonb_build_object('ok', false, 'reason', 'credit_on_issued'); end if;
  problem := public.estimate_claim_credit(p_number, coalesce(booking, standing));
  if problem is not null then return jsonb_build_object('ok', false, 'reason', problem); end if;
  n := latest.revision + 1;
  insert into public.estimate_revisions (number, revision, doc, subtotal_cents, discount_cents, delivery_cents, tax_cents, credit_cents, total_cents,
      saved_by, saved_by_name, lease_holder, lease_holder_name, lease_since, lease_until)
  values (p_number, n, p_doc, (p_totals->>'subtotal')::bigint, (p_totals->>'discount')::bigint, (p_totals->>'delivery')::bigint,
      (p_totals->>'tax')::bigint, (p_totals->>'credit')::bigint, (p_totals->>'total')::bigint,
      p_by, p_by_name, p_by, p_by_name, now(), now() + interval '2 minutes');
  update public.estimates set archived_at = null, archived_by = null where number = p_number and archived_at is not null;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, n, 'revised', p_by, p_by_name, jsonb_build_object('from', latest.revision, 'from_status', latest.status));
  return jsonb_build_object('ok', true, 'revision', n, 'version', 1);
end $$;

-- A job's estimates (1c's), and: canceled, until a newer revision is sent.
create or replace function public.estimate_job_standing_of(p_job text) returns jsonb
language sql stable set search_path to '' as $$
  select jsonb_agg(jsonb_build_object(
           'number', e.number, 'revision', r.revision,
           'status', case
             when r.status in ('draft', 'approved', 'declined', 'canceled') then r.status
             when exists (select 1 from public.estimate_responses p where p.number = e.number and p.revision = r.revision and p.kind = 'changes') then 'changes_requested'
             when exists (select 1 from public.estimate_views v where v.number = e.number and v.revision = r.revision and v.counted) then 'viewed'
             else 'sent' end,
           'valid_until', r.valid_until, 'sent_at', r.sent_at, 'decided_at', coalesce(r.canceled_at, r.decided_at)) order by e.number desc)
    from public.estimates e
    cross join lateral (
      select x.revision, x.status, x.valid_until, x.sent_at, x.decided_at, x.canceled_at from public.estimate_revisions x
       where x.number = e.number order by (x.status <> 'draft') desc, x.revision desc limit 1) r
   where e.job_id = p_job and e.deleted_at is null and e.archived_at is null;
$$;

-- ⚠ EVERY STAGE MOVE OF A JOB, on its accepted estimate's trail (§6.36 R5): what
-- was accepted AT THAT MOMENT -- so the move to Ordered says exactly what was
-- ordered from. Stages are never moved, or held, by estimates.
create or replace function public.orders_estimate_stage_event() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.stage is distinct from old.stage and new.type = 'custom' then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    select e.number, r.revision, 'job_stage', null, '',
           jsonb_build_object('job', new.id, 'from', old.stage, 'to', new.stage, 'total_cents', r.total_cents, 'pdf_sha256', r.pdf_sha256,
                              'accepted_at', r.decided_at, 'accepted_by', r.decided_by_name)
      from public.estimates e join public.estimate_revisions r on r.number = e.number and r.status = 'approved'
     where e.job_id = new.id and e.deleted_at is null;
  end if;
  return null;
end $$;
drop trigger if exists orders_estimate_stage_event on public.orders;
create trigger orders_estimate_stage_event after update of stage on public.orders
  for each row execute function public.orders_estimate_stage_event();

-- ── A customer's link ──────────────────────────────────────────────────────
alter table public.estimate_sends add column if not exists revoked_at timestamptz;
alter table public.estimate_sends add column if not exists revoked_by text;
alter table public.estimate_sends add column if not exists revoked_by_name text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'estimate_sends_revoked' and conrelid = 'public.estimate_sends'::regclass) then
    alter table public.estimate_sends add constraint estimate_sends_revoked check (
      (revoked_at is null) = (revoked_by is null) and (revoked_at is null) = (revoked_by_name is null) and (revoked_at is null or state = 'sent'));
  end if;
end $$;
comment on column public.estimate_sends.revoked_at is
  'The link in this email stopped by the team (2026-12-22, 1d): it answers as an unknown link does. Never undone; Send again makes a new link.';

-- The acceptance record: what was accepted, exactly as it was shown.
alter table public.estimate_responses add column if not exists amount_cents bigint;
alter table public.estimate_responses add column if not exists valid_until date;
alter table public.estimate_responses add column if not exists pdf_sha256 text;
alter table public.estimate_responses add column if not exists terms_version integer;
alter table public.estimate_responses add column if not exists terms_text text;
alter table public.estimate_responses add column if not exists accepted_line text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'estimate_responses_record' and conrelid = 'public.estimate_responses'::regclass) then
    alter table public.estimate_responses add constraint estimate_responses_record check (
      (kind = 'accept' or (amount_cents is null and valid_until is null and pdf_sha256 is null and terms_version is null and terms_text is null and accepted_line is null))
      and (terms_version is null) = (terms_text is null) and (terms_version is null) = (accepted_line is null) and (terms_version is null) = (amount_cents is null)
      and (terms_text is null or length(terms_text) between 1 and 20000) and (accepted_line is null or length(accepted_line) between 1 and 300));
  end if;
end $$;
comment on column public.estimate_responses.terms_text is
  'The terms'' full words as the customer was shown them (2026-12-22, 1d): a later version of the terms never changes this. NULL on an acceptance made before.';

-- ⚠ WHAT A LINK IS NOW (§6.38 point 4, §6.39 points 2 and 3): its OWN revision's,
-- never another's. Never raises. `ok` false: not_found -- unknown, revoked,
-- archived, deleted, all alike -- or link_expired (day 91, Arizona's dates).
-- `state`: canceled | outdated (a newer revision was sent; its name and, when it
-- was emailed to the SAME address, that day -- never its amount or its link) |
-- accepted | declined | expired (the pricing) | open. Only the last four carry
-- anything of the estimate.
create or replace function public.estimate_link_open(p_send bigint) returns jsonb
language plpgsql stable set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; r public.estimate_revisions%rowtype; newer integer; newer_status text; mailed timestamptz;
begin
  select * into s from public.estimate_sends where id = p_send;
  if not found or s.state <> 'sent' or s.revoked_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number;
  if not found or e.deleted_at is not null or e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if public.estimate_az_today() > (s.sent_at at time zone 'America/Phoenix')::date + 90 then return jsonb_build_object('ok', false, 'reason', 'link_expired'); end if;
  select * into r from public.estimate_revisions where number = s.number and revision = s.revision and status <> 'draft';
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select x.revision, x.status into newer, newer_status from public.estimate_revisions x
   where x.number = s.number and x.revision > s.revision and x.status <> 'draft' order by x.revision desc limit 1;
  if newer is not null and not (r.status = 'canceled' and newer_status = 'canceled') then
    if newer_status = 'canceled' then newer := null;
    else
      select max(x.sent_at) into mailed from public.estimate_sends x
       where x.number = s.number and x.revision = newer and x.state = 'sent' and x.revoked_at is null and x.to_email = s.to_email;
    end if;
    return jsonb_build_object('ok', true, 'state', 'outdated', 'number', s.number, 'revision', s.revision, 'newer', newer, 'newer_emailed_at', mailed);
  end if;
  if r.status = 'canceled' then return jsonb_build_object('ok', true, 'state', 'canceled', 'number', s.number, 'revision', s.revision); end if;
  return jsonb_build_object('ok', true, 'number', s.number, 'revision', s.revision,
    'state', case when r.status = 'approved' then 'accepted' when r.status = 'declined' then 'declined'
                  when r.valid_until is not null and r.valid_until < public.estimate_az_today() then 'expired' else 'open' end,
    'doc_v', r.doc->'v', 'valid_until', r.valid_until, 'total_cents', r.total_cents,
    'changes_requested', exists (select 1 from public.estimate_responses p where p.number = s.number and p.revision = s.revision and p.kind = 'changes'),
    'accepted_name', case when r.status = 'approved' and r.decided_by is null then r.decided_by_name end, 'decided_at', r.decided_at,
    'has_pdf', r.pdf_path is not null and r.pdf_sha256 is not null);
end $$;

-- An opening of the page (1c's), of the link's own revision. A closed link's
-- opening is kept, never counted.
create or replace function public.estimate_link_view(p_send bigint, p_counted boolean, p_reason text, p_device text)
returns jsonb language plpgsql set search_path to '' as $$
declare st jsonb; n integer; rv integer; real boolean; first boolean;
begin
  st := public.estimate_link_open(p_send);
  if not (st->>'ok')::boolean then return st; end if;
  n := (st->>'number')::int; rv := (st->>'revision')::int;
  if (select count(*) from public.estimate_views v where v.send_id = p_send and v.at > now() - interval '1 day') >= 200 then
    return jsonb_build_object('ok', true, 'first', false, 'kept', false); end if;
  real := coalesce(p_counted, false) and (st->>'state') not in ('canceled', 'outdated');
  -- One first view, two devices at once: the estimate's row holds the second.
  if real then perform 1 from public.estimates where number = n for update; end if;
  first := real and not exists (select 1 from public.estimate_views v where v.number = n and v.revision = rv and v.counted);
  insert into public.estimate_views (send_id, number, revision, counted, reason, device)
  values (p_send, n, rv, real, left(case when coalesce(p_counted, false) and not real then 'a closed link' else coalesce(p_reason, '') end, 120), left(coalesce(p_device, ''), 300));
  if first then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (n, rv, 'viewed', null, 'The customer', jsonb_build_object('send', p_send, 'device', left(coalesce(p_device, ''), 200)));
  end if;
  return jsonb_build_object('ok', true, 'first', first);
end $$;

-- ⚠ ACCEPT (§6.36 point 2, §6.39 point 4), asked of the database as it is
-- pressed, under the estimate's row: this link live, ITS revision sent and the
-- newest one sent, not canceled, its pricing not expired, the revision the page
-- showed. A full name (two words). Recorded: the amount, Valid through, the kept
-- PDF's hash, the terms' version and words, the line ticked. Twice is the same answer.
create or replace function public.estimate_link_accept(p_send bigint, p_revision integer, p_name text, p_terms_version integer, p_terms_text text,
    p_line text, p_device text, p_address text)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; r public.estimate_revisions%rowtype; st jsonb; rid bigint;
  nm text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if length(nm) > 120 or nm !~ '\S\s+\S' then return jsonb_build_object('ok', false, 'reason', 'name'); end if;
  if p_terms_version is null or length(coalesce(p_terms_text, '')) < 1 or length(coalesce(p_line, '')) < 1 then return jsonb_build_object('ok', false, 'reason', 'terms'); end if;
  select * into s from public.estimate_sends where id = p_send;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number for update;
  select * into r from public.estimate_revisions where number = s.number and revision = s.revision for update;
  st := public.estimate_link_open(p_send);
  if not (st->>'ok')::boolean then return st; end if;
  if p_revision is distinct from s.revision then return jsonb_build_object('ok', false, 'reason', 'outdated'); end if;
  if (st->>'state') = 'accepted' then return jsonb_build_object('ok', true, 'changed', false, 'number', s.number, 'job_id', e.job_id); end if;
  if (st->>'state') <> 'open' then return jsonb_build_object('ok', false, 'reason', st->>'state'); end if;
  if r.pdf_sha256 is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  insert into public.estimate_responses (send_id, number, revision, kind, name, device, address, hs_state,
      amount_cents, valid_until, pdf_sha256, terms_version, terms_text, accepted_line)
  values (p_send, s.number, s.revision, 'accept', nm, left(coalesce(p_device, ''), 300), left(coalesce(p_address, ''), 64),
          case when s.conversation_id is null then 'skipped' else 'pending' end,
          r.total_cents, r.valid_until, r.pdf_sha256, p_terms_version, p_terms_text, p_line)
  returning id into rid;
  update public.estimate_revisions set status = 'approved', decided_at = now(), decided_by = null, decided_by_name = nm || ' (customer)' where id = r.id;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (s.number, s.revision, 'accepted', null, nm || ' (customer)',
          jsonb_build_object('via', 'customer page', 'send', p_send, 'response', rid, 'total_cents', r.total_cents, 'pdf_sha256', r.pdf_sha256, 'terms_version', p_terms_version,
                             'device', left(coalesce(p_device, ''), 200), 'address', left(coalesce(p_address, ''), 64)));
  return jsonb_build_object('ok', true, 'changed', true, 'number', s.number, 'response_id', rid, 'job_id', e.job_id);
end $$;

-- A question, a change request or a request for updated pricing (1c's), about the
-- link's own revision; a canceled or outdated one takes none.
create or replace function public.estimate_link_message(p_send bigint, p_kind text, p_name text, p_message text, p_device text, p_address text)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; st jsonb; rid bigint; j text; msg text := trim(coalesce(p_message, ''));
begin
  if p_kind not in ('question', 'changes', 'pricing') then return jsonb_build_object('ok', false, 'reason', 'bad_kind'); end if;
  if length(msg) < 1 or length(msg) > 4000 then return jsonb_build_object('ok', false, 'reason', 'message'); end if;
  st := public.estimate_link_open(p_send);
  if not (st->>'ok')::boolean then return st; end if;
  if (st->>'state') in ('canceled', 'outdated') then return jsonb_build_object('ok', false, 'reason', st->>'state'); end if;
  select * into s from public.estimate_sends where id = p_send;
  if (select count(*) from public.estimate_responses r where r.send_id = p_send and r.kind <> 'accept' and r.at > now() - interval '1 day') >= 20 then
    return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;
  select job_id into j from public.estimates where number = s.number;
  insert into public.estimate_responses (send_id, number, revision, kind, name, message, device, address, hs_state)
  values (p_send, s.number, s.revision, p_kind, left(trim(coalesce(p_name, '')), 120), msg, left(coalesce(p_device, ''), 300), left(coalesce(p_address, ''), 64),
          case when s.conversation_id is null then 'skipped' else 'pending' end)
  returning id into rid;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (s.number, s.revision, case p_kind when 'changes' then 'changes_requested' when 'pricing' then 'pricing_requested' else 'question' end,
          null, coalesce(nullif(left(trim(coalesce(p_name, '')), 120), ''), 'The customer') || ' (customer)',
          jsonb_build_object('send', p_send, 'response', rid, 'message', left(msg, 500)));
  return jsonb_build_object('ok', true, 'number', s.number, 'revision', s.revision, 'response_id', rid, 'job_id', j);
end $$;

-- The link's PDF: the kept file of ITS revision, while the link shows it. The
-- first download through each link is on the trail.
create or replace function public.estimate_link_pdf(p_send bigint, p_device text) returns jsonb
language plpgsql set search_path to '' as $$
declare st jsonb; r public.estimate_revisions%rowtype;
begin
  st := public.estimate_link_open(p_send);
  if not (st->>'ok')::boolean or (st->>'state') in ('canceled', 'outdated') or not (st->>'has_pdf')::boolean then
    return jsonb_build_object('ok', false, 'reason', coalesce(st->>'state', st->>'reason', 'not_found')); end if;
  select * into r from public.estimate_revisions where number = (st->>'number')::int and revision = (st->>'revision')::int;
  if not exists (select 1 from public.estimate_events v where v.number = r.number and v.event = 'downloaded' and v.detail->'send' = to_jsonb(p_send)) then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (r.number, r.revision, 'downloaded', null, 'The customer', jsonb_build_object('send', p_send, 'pdf_sha256', r.pdf_sha256, 'device', left(coalesce(p_device, ''), 200)));
  end if;
  return jsonb_build_object('ok', true, 'number', r.number, 'revision', r.revision, 'pdf_path', r.pdf_path, 'pdf_sha256', r.pdf_sha256);
end $$;

-- ⚠ REVOKE a link (sent to the wrong person): it stops at once, for good.
create or replace function public.estimate_link_revoke(p_send bigint, p_number integer, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype;
begin
  if not exists (select 1 from public.team_members where id = p_by and active and estimates_access in ('estimates', 'manager')) then
    return jsonb_build_object('ok', false, 'reason', 'no_access'); end if;
  perform 1 from public.estimates where number = p_number for update;
  select * into s from public.estimate_sends where id = p_send and number = p_number for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if s.state <> 'sent' then return jsonb_build_object('ok', false, 'reason', 'not_emailed'); end if;
  if s.revoked_at is not null then return jsonb_build_object('ok', true, 'changed', false); end if;
  update public.estimate_sends set revoked_at = now(), revoked_by = p_by, revoked_by_name = p_by_name where id = p_send;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (s.number, s.revision, 'link_revoked', p_by, p_by_name, jsonb_build_object('send', p_send, 'to', s.to_email));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- ── 1c's link functions, until the deploy (and if it is ever rolled back) ───
-- As they were, and: a revoked link, or an estimate whose current revision is
-- canceled, is not available -- the page before this one would offer Accept.
create or replace function public.estimate_link_state(p_send bigint) returns jsonb
language plpgsql stable set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; cur public.estimate_revisions%rowtype;
begin
  select * into s from public.estimate_sends where id = p_send;
  if not found or s.state <> 'sent' or s.revoked_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number;
  if not found or e.deleted_at is not null or e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  select * into cur from public.estimate_revisions where number = s.number and status <> 'draft' order by revision desc limit 1;
  if not found or cur.status = 'canceled' then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  return jsonb_build_object('ok', true, 'number', s.number, 'link_revision', s.revision, 'revision', cur.revision,
    'superseded', cur.revision > s.revision, 'status', cur.status, 'valid_until', cur.valid_until,
    'expired', cur.status = 'sent' and cur.valid_until is not null and cur.valid_until < public.estimate_az_today(),
    'changes_requested', exists (select 1 from public.estimate_responses p where p.number = s.number and p.revision = cur.revision and p.kind = 'changes'),
    'accepted_name', case when cur.status = 'approved' and cur.decided_by is null then cur.decided_by_name end, 'decided_at', cur.decided_at,
    'customer_name', cur.customer_name, 'first_name', s.first_name, 'total_cents', cur.total_cents,
    'pdf_path', cur.pdf_path, 'pdf_sha256', cur.pdf_sha256);
end $$;

create or replace function public.estimate_accept(p_send bigint, p_revision integer, p_name text, p_device text, p_address text)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; cur public.estimate_revisions%rowtype; rid bigint; nm text := trim(coalesce(p_name, ''));
begin
  if length(nm) < 1 or length(nm) > 120 then return jsonb_build_object('ok', false, 'reason', 'name'); end if;
  select * into s from public.estimate_sends where id = p_send;
  if not found or s.state <> 'sent' or s.revoked_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number for update;
  if not found or e.deleted_at is not null or e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  select * into cur from public.estimate_revisions where number = s.number and status <> 'draft' order by revision desc limit 1 for update;
  if not found or cur.status = 'canceled' then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  if cur.revision <> p_revision then return jsonb_build_object('ok', false, 'reason', 'superseded', 'revision', cur.revision); end if;
  if cur.status = 'approved' then return jsonb_build_object('ok', true, 'changed', false, 'job_id', e.job_id); end if;
  if cur.status = 'declined' then return jsonb_build_object('ok', false, 'reason', 'declined'); end if;
  if cur.valid_until is not null and cur.valid_until < public.estimate_az_today() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  insert into public.estimate_responses (send_id, number, revision, kind, name, device, address, hs_state)
  values (p_send, s.number, cur.revision, 'accept', nm, left(coalesce(p_device, ''), 300), left(coalesce(p_address, ''), 64),
          case when s.conversation_id is null then 'skipped' else 'pending' end)
  returning id into rid;
  update public.estimate_revisions set status = 'approved', decided_at = now(), decided_by = null, decided_by_name = nm || ' (customer)'
   where id = cur.id;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (s.number, cur.revision, 'accepted', null, nm || ' (customer)',
          jsonb_build_object('via', 'customer page', 'send', p_send, 'response', rid, 'device', left(coalesce(p_device, ''), 200), 'address', left(coalesce(p_address, ''), 64)));
  return jsonb_build_object('ok', true, 'changed', true, 'response_id', rid, 'job_id', e.job_id);
end $$;

-- ── Append-only records (§6.36 R1) ─────────────────────────────────────────
-- The trail and the views: written once. The answers: only their way into Help
-- Scout moves. An email: to whom, which revision and by whom never move; once
-- sent, only a hide and its link's revocation (once) do. None is ever deleted.
create or replace function public.estimate_records_kept() returns trigger
language plpgsql set search_path to '' as $$
declare o jsonb; n jsonb;
begin
  if tg_op = 'DELETE' then
    raise exception '%: a record of an estimate is never deleted', tg_table_name using errcode = 'check_violation'; end if;
  o := to_jsonb(old); n := to_jsonb(new);
  if tg_table_name = 'estimate_responses' then
    o := o - array['hs_state', 'hs_attempts', 'hs_last_error', 'hs_lease_until', 'hs_thread_id'];
    n := n - array['hs_state', 'hs_attempts', 'hs_last_error', 'hs_lease_until', 'hs_thread_id'];
  elsif tg_table_name = 'estimate_sends' then
    if old.revoked_at is not null and (new.revoked_at, new.revoked_by, new.revoked_by_name) is distinct from (old.revoked_at, old.revoked_by, old.revoked_by_name) then
      raise exception 'estimate_sends: a revoked link stays revoked' using errcode = 'check_violation'; end if;
    o := o - array['hide_state', 'hide_attempts', 'hide_error', 'hide_lease_until', 'hidden_at', 'revoked_at', 'revoked_by', 'revoked_by_name', 'lease_until'];
    n := n - array['hide_state', 'hide_attempts', 'hide_error', 'hide_lease_until', 'hidden_at', 'revoked_at', 'revoked_by', 'revoked_by_name', 'lease_until'];
    if old.state in ('pending', 'stopped') then
      o := o - array['state', 'attempts', 'last_error', 'sent_at', 'conversation_id', 'conversation_url', 'thread_id'];
      n := n - array['state', 'attempts', 'last_error', 'sent_at', 'conversation_id', 'conversation_url', 'thread_id'];
    end if;
  end if;
  if o is distinct from n then
    raise exception '%: a record of an estimate is kept as it was written', tg_table_name using errcode = 'check_violation'; end if;
  return new;
end $$;
drop trigger if exists estimate_events_kept on public.estimate_events;
create trigger estimate_events_kept before update or delete on public.estimate_events for each row execute function public.estimate_records_kept();
drop trigger if exists estimate_views_kept on public.estimate_views;
create trigger estimate_views_kept before update or delete on public.estimate_views for each row execute function public.estimate_records_kept();
drop trigger if exists estimate_responses_kept on public.estimate_responses;
create trigger estimate_responses_kept before update or delete on public.estimate_responses for each row execute function public.estimate_records_kept();
drop trigger if exists estimate_sends_kept on public.estimate_sends;
create trigger estimate_sends_kept before update or delete on public.estimate_sends for each row execute function public.estimate_records_kept();

-- ── Grants (the house pattern) ─────────────────────────────────────────────
-- The functions remade keep theirs. A trigger's own function needs none.
revoke all on function
  public.estimate_j_maker(jsonb, boolean), public.estimate_doc_problem_v4(jsonb), public.estimate_doc_filled(jsonb),
  public.estimate_cancel(integer, integer, text, text, text, text), public.orders_estimate_stage_event(), public.estimate_sends_stop(integer),
  public.estimate_link_open(bigint), public.estimate_link_view(bigint, boolean, text, text),
  public.estimate_link_accept(bigint, integer, text, integer, text, text, text, text),
  public.estimate_link_message(bigint, text, text, text, text, text), public.estimate_link_pdf(bigint, text),
  public.estimate_link_revoke(bigint, integer, text, text), public.estimate_records_kept()
  from public, anon, authenticated;
-- ⚠ The validators too: the CHECK's function calls them (OMS-STATE §3).
grant execute on function
  public.estimate_j_maker(jsonb, boolean), public.estimate_doc_problem_v4(jsonb), public.estimate_doc_filled(jsonb),
  public.estimate_cancel(integer, integer, text, text, text, text), public.estimate_sends_stop(integer),
  public.estimate_link_open(bigint), public.estimate_link_view(bigint, boolean, text, text),
  public.estimate_link_accept(bigint, integer, text, integer, text, text, text, text),
  public.estimate_link_message(bigint, text, text, text, text, text), public.estimate_link_pdf(bigint, text),
  public.estimate_link_revoke(bigint, integer, text, text)
  to service_role;

commit;

select json_build_object(
  'documents', (select json_build_object('v1', count(*) filter (where doc->'v' = '1'), 'v2', count(*) filter (where doc->'v' = '2'),
                   'v3', count(*) filter (where doc->'v' = '3'), 'v4', count(*) filter (where doc->'v' = '4'),
                   'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null)) from public.estimate_revisions),
  'statuses', (select json_object_agg(status, n) from (select status, count(*) n from public.estimate_revisions group by status order by status) x),
  'accepted', (select coalesce(json_agg('JK-EST-' || number || case when revision > 0 then '-R' || revision else '' end order by number, revision), '[]')
                 from public.estimate_revisions where status = 'approved'),
  'columns', (select json_agg(table_name || '.' || column_name order by table_name, column_name) from information_schema.columns where table_schema = 'public'
                and (table_name, column_name) in (('estimate_revisions', 'canceled_at'), ('estimate_revisions', 'cancel_reason'), ('estimate_sends', 'revoked_at'),
                     ('estimate_responses', 'terms_text'), ('estimate_responses', 'amount_cents'))),
  'triggers', (select json_agg(tgname::text order by tgname) from pg_trigger where not tgisinternal and tgname in
                ('estimate_revisions_freeze', 'estimate_revisions_accepted_hold', 'orders_estimate_stage_event',
                 'estimate_events_kept', 'estimate_views_kept', 'estimate_responses_kept', 'estimate_sends_kept')),
  'service_role_can', (select json_build_object(
      'cancel', has_function_privilege('service_role', 'public.estimate_cancel(integer, integer, text, text, text, text)', 'EXECUTE'),
      'open', has_function_privilege('service_role', 'public.estimate_link_open(bigint)', 'EXECUTE'),
      'accept', has_function_privilege('service_role', 'public.estimate_link_accept(bigint, integer, text, integer, text, text, text, text)', 'EXECUTE'),
      'revoke', has_function_privilege('service_role', 'public.estimate_link_revoke(bigint, integer, text, text)', 'EXECUTE'),
      'validate_v4', has_function_privilege('service_role', 'public.estimate_doc_problem_v4(jsonb)', 'EXECUTE'))),
  'browser_can', (select json_build_object(
      'cancel', has_function_privilege('authenticated', 'public.estimate_cancel(integer, integer, text, text, text, text)', 'EXECUTE'),
      'accept', has_function_privilege('authenticated', 'public.estimate_link_accept(bigint, integer, text, integer, text, text, text, text)', 'EXECUTE'),
      'anon_open', has_function_privilege('anon', 'public.estimate_link_open(bigint)', 'EXECUTE')))
) as after_migration;
-- Expect (production, 2026-12-22): documents v4 0, invalid 0; accepted
-- ["JK-EST-1003"]; the five columns; the seven triggers; service_role_can all
-- true; browser_can all false.
