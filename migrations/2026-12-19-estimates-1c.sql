-- 2026-12-19  Estimates, part 1c (item 18; the design: SESSION-HANDOFF-2026-11-06.md
-- §6.33, which supersedes §6.24 and §6.28 where they differ).
--
-- What this changes:
--   estimate_promotions   `eligible_makers` -- each of the eight manufacturers its
--                         own choice (select, waypoint, jk, hci, superior,
--                         primary, canyon, other). Filled once from 1b's brand
--                         groups with their meaning kept: "select" was Select AND
--                         Waypoint, "other" was Superior, Primary Kitchens,
--                         Canyon Creek and Other. Kept in step with
--                         `eligible_lines` by a trigger while 1b still runs
--                         (between this file and the deploy); after the deploy
--                         `eligible_lines` is left and no longer read.
--   the document          VERSION 3 accepted beside 1 and 2: an applied offer
--                         carries `eligible_makers` (the new keys), never
--                         `eligible_lines` (the old) -- the two share the names
--                         "select" and "other" with different meanings.
--   estimate_sends        each email of an estimate: the revision, to, cc, the
--                         subject, the sender's Help Scout user, pending / sent,
--                         attempts, the last error, the conversation and thread,
--                         the lease -- and whether its thread is to be hidden
--                         (a later email of the SAME estimate replaced it).
--                         ⚠ The send IS the customer's link: its id, with an
--                         HMAC the server makes from it (lib/estimateLinks);
--                         nothing secret is kept here.
--   estimate_views        each opening of a customer page, counted or not (and why).
--   estimate_responses    the customer's answers: accept, a question, a change
--                         request, a request for updated pricing -- and each
--                         one's way into Help Scout (pending / sent / skipped).
--   orders                `estimate_standing` -- each linked estimate's number,
--                         revision, status and dates, NO amounts -- and
--                         `estimate_followup` -- the accepted estimate to review;
--                         both written ONLY by this file's functions (a guard
--                         refuses any other writer), so the Custom Jobs list,
--                         the job and My work read them live.
--   events                email_queued, emailed, email_failed, email_hidden,
--                         viewed, accepted (by the customer), question,
--                         changes_requested, pricing_requested, followup_done.
--
-- NOT changed: estimate_revisions' statuses and the freeze. Accepted is 1b's
-- `approved`; Viewed, Changes requested, Superseded and Expired are READ from the
-- views, the responses, the later revision and the date -- never stored.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. Idempotent and DROP-free (no table, column or
-- row is dropped); the LAST statement is the check. In Supabase's SQL editor,
-- "Run without RLS": the file keeps RLS on every table itself.

begin;

-- ── Promotions by manufacturer ─────────────────────────────────────────────
alter table public.estimate_promotions add column if not exists eligible_makers text[];
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'estimate_promotions_eligible_makers_check') then
    alter table public.estimate_promotions add constraint estimate_promotions_eligible_makers_check
      check (eligible_makers is not null and cardinality(eligible_makers) >= 1
             and eligible_makers <@ array['select', 'waypoint', 'jk', 'hci', 'superior', 'primary', 'canyon', 'other']::text[]) not valid;
  end if;
end $$;

-- 1b's brand groups as manufacturers, their meaning kept, in the builder's
-- list order (lib/estimateMakers' makersOfLines, the same).
create or replace function public.estimate_makers_of_lines(p_lines text[]) returns text[]
language sql immutable set search_path to '' as $$
  select coalesce(array_agg(m order by ord), '{}'::text[])
    from unnest(array['select', 'jk', 'hci', 'waypoint', 'superior', 'primary', 'canyon', 'other']) with ordinality as t(m, ord)
   where (m in ('select', 'waypoint') and 'select' = any (p_lines))
      or (m = 'jk' and 'jk' = any (p_lines))
      or (m = 'hci' and 'hci' = any (p_lines))
      or (m in ('superior', 'primary', 'canyon', 'other') and 'other' = any (p_lines));
$$;

-- ⚠ WHILE 1b STILL RUNS: its Settings write `eligible_lines` only. A new row
-- without manufacturers takes them from its groups; a change to the groups that
-- leaves the manufacturers alone carries over. 1c writes the manufacturers.
create or replace function public.estimate_promotions_makers_sync() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'INSERT' then
    if new.eligible_makers is null then new.eligible_makers := public.estimate_makers_of_lines(new.eligible_lines); end if;
  elsif new.eligible_lines is distinct from old.eligible_lines and new.eligible_makers is not distinct from old.eligible_makers then
    new.eligible_makers := public.estimate_makers_of_lines(new.eligible_lines);
  end if;
  return new;
end $$;
drop trigger if exists estimate_promotions_makers_sync on public.estimate_promotions;
create trigger estimate_promotions_makers_sync before insert or update on public.estimate_promotions
  for each row execute function public.estimate_promotions_makers_sync();

-- Once: every offer as it means today -- both of today's gain Waypoint ticked.
update public.estimate_promotions set eligible_makers = public.estimate_makers_of_lines(eligible_lines) where eligible_makers is null;
alter table public.estimate_promotions validate constraint estimate_promotions_eligible_makers_check;
comment on column public.estimate_promotions.eligible_makers is
  'The manufacturers whose cabinetry counts (2026-12-19, 1c): select, waypoint, jk, hci, superior, primary, canyon, other -- each its own. Replaces eligible_lines (left, no longer read after the 1c deploy).';
comment on column public.estimate_promotions.eligible_lines is
  'RETIRED by 1c (2026-12-19): 1b''s brand groups. Kept in step with eligible_makers only while 1b ran; no longer read.';

-- ── The document: version 3 ────────────────────────────────────────────────
-- Version 2's rules (estimate_doc_problem_v2, 1b's), with each applied offer's
-- `eligible_makers` checked and set aside first -- the rest is the same shape.
create or replace function public.estimate_doc_problem_v3(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
declare
  p jsonb; promos jsonb := '[]'::jsonb;
  makers constant text[] := array['select', 'waypoint', 'jk', 'hci', 'superior', 'primary', 'canyon', 'other'];
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') is distinct from '3'::jsonb then return 'v must be 3'; end if;
  if jsonb_typeof(d->'discounts') = 'object' and jsonb_typeof(d->'discounts'->'promotions') = 'array' then
    for p in select x from jsonb_array_elements(d->'discounts'->'promotions') as t(x) loop
      if jsonb_typeof(p) is distinct from 'object' or (p ? 'eligible_lines')
         or not public.estimate_j_subset(p->'eligible_makers', makers) then
        return 'discounts (a promotion)'; end if;
      promos := promos || jsonb_build_array((p - 'eligible_makers') || jsonb_build_object('eligible_lines', '[]'::jsonb));
    end loop;
    d := jsonb_set(d, '{discounts,promotions}', promos);
  end if;
  return public.estimate_doc_problem_v2(jsonb_set(d, '{v}', '2'::jsonb));
end $$;

create or replace function public.estimate_doc_problem(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') = '1'::jsonb then return public.estimate_doc_problem_v1(d); end if;
  if (d->'v') = '2'::jsonb then return public.estimate_doc_problem_v2(d); end if;
  if (d->'v') = '3'::jsonb then return public.estimate_doc_problem_v3(d); end if;
  return 'v must be 1, 2 or 3';
end $$;

-- Arizona's date (UTC-7 all year).
create or replace function public.estimate_az_today() returns date
language sql stable set search_path to '' as $$ select (now() at time zone 'America/Phoenix')::date $$;

-- ── The emails ─────────────────────────────────────────────────────────────
create table if not exists public.estimate_sends (
  id                bigint generated always as identity primary key,
  number            integer not null references public.estimates (number) on delete cascade,
  revision          integer not null check (revision between 0 and 99),
  to_email          text not null check (length(to_email) between 3 and 320 and to_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  cc                text[] not null default '{}' check (cardinality(cc) <= 10),
  subject           text not null default '' check (length(subject) <= 200),
  first_name        text not null default '' check (length(first_name) <= 120),
  hs_user_id        bigint not null,
  by_id             text not null,
  by_name           text not null,
  -- The conversation it went to: the custom quote's, or NULL until a new one is made.
  conversation_id   bigint,
  conversation_url  text,
  new_conversation  boolean not null default false,
  thread_id         bigint,
  state             text not null default 'pending' check (state in ('pending', 'sent')),
  attempts          integer not null default 0 check (attempts >= 0),
  last_error        text check (last_error is null or length(last_error) <= 600),
  lease_until       timestamptz,
  created_at        timestamptz not null default now(),
  sent_at           timestamptz,
  -- Hidden from the quoted history once a later email of the same estimate is
  -- sent in the same conversation: NULL never asked; pending; done.
  hide_state        text check (hide_state is null or hide_state in ('pending', 'done')),
  hide_attempts     integer not null default 0 check (hide_attempts >= 0),
  hide_error        text check (hide_error is null or length(hide_error) <= 600),
  hide_lease_until  timestamptz,
  hidden_at         timestamptz,
  constraint estimate_sends_sent check ((state = 'sent') = (sent_at is not null)),
  constraint estimate_sends_sent_where check (state <> 'sent' or (conversation_id is not null and thread_id is not null)),
  constraint estimate_sends_hidden check ((hide_state is not distinct from 'done') = (hidden_at is not null)),
  constraint estimate_sends_hide_sent check (hide_state is null or (state = 'sent' and thread_id is not null))
);
create index if not exists estimate_sends_number_idx on public.estimate_sends (number, id);
create index if not exists estimate_sends_pending_idx on public.estimate_sends (created_at) where state = 'pending';
create index if not exists estimate_sends_hide_idx on public.estimate_sends (id) where hide_state = 'pending';

create table if not exists public.estimate_views (
  id        bigint generated always as identity primary key,
  send_id   bigint not null references public.estimate_sends (id) on delete cascade,
  number    integer not null,
  revision  integer not null,
  at        timestamptz not null default now(),
  counted   boolean not null,
  reason    text not null default '' check (length(reason) <= 120),
  device    text not null default '' check (length(device) <= 300)
);
create index if not exists estimate_views_number_idx on public.estimate_views (number, revision) where counted;

create table if not exists public.estimate_responses (
  id             bigint generated always as identity primary key,
  send_id        bigint not null references public.estimate_sends (id) on delete cascade,
  number         integer not null,
  revision       integer not null,
  kind           text not null check (kind in ('accept', 'question', 'changes', 'pricing')),
  name           text not null default '' check (length(name) <= 120),
  message        text not null default '' check (length(message) <= 4000),
  device         text not null default '' check (length(device) <= 300),
  address        text not null default '' check (length(address) <= 64),
  at             timestamptz not null default now(),
  -- Into Help Scout: pending, sent, or skipped (no conversation to write to).
  hs_state       text not null default 'pending' check (hs_state in ('pending', 'sent', 'skipped')),
  hs_attempts    integer not null default 0 check (hs_attempts >= 0),
  hs_last_error  text check (hs_last_error is null or length(hs_last_error) <= 600),
  hs_lease_until timestamptz,
  hs_thread_id   bigint,
  constraint estimate_responses_accept_named check (kind <> 'accept' or length(trim(name)) between 1 and 120),
  constraint estimate_responses_message check (kind = 'accept' or length(trim(message)) between 1 and 4000)
);
create index if not exists estimate_responses_number_idx on public.estimate_responses (number, revision, kind);
create index if not exists estimate_responses_pending_idx on public.estimate_responses (at) where hs_state = 'pending';

-- ── A custom job's estimate standing, kept on its row ──────────────────────
alter table public.orders add column if not exists estimate_standing jsonb;
alter table public.orders add column if not exists estimate_followup jsonb;
comment on column public.orders.estimate_standing is
  'A custom job''s estimates (2026-12-19, 1c): [{number, revision, status, valid_until, sent_at, decided_at}], each estimate by its latest SENT revision (else its draft); no amounts. Written only by the estimates'' functions; lib/estimateStanding decides what shows.';
comment on column public.orders.estimate_followup is
  'An accepted estimate to review (2026-12-19, 1c): {number, revision, accepted_at, by, name, assignee, done_at, done_by_name}. Written only by the estimates'' functions.';

-- ⚠ WRITTEN ONLY HERE: a guard refuses any other writer (the shipped_in_shopify pattern).
create or replace function public.orders_estimate_columns_guard() returns trigger
language plpgsql set search_path to 'pg_catalog' as $$
begin
  if coalesce(current_setting('oms.estimate_writer', true), '') = 'record' then return new; end if;
  if tg_op = 'INSERT' then
    if new.estimate_standing is not null or new.estimate_followup is not null then
      raise exception 'orders.estimate_standing and estimate_followup are written only by the estimates'' functions' using errcode = 'check_violation';
    end if;
  elsif new.estimate_standing is distinct from old.estimate_standing or new.estimate_followup is distinct from old.estimate_followup then
    raise exception 'orders.estimate_standing and estimate_followup are written only by the estimates'' functions' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists orders_estimate_columns_guard on public.orders;
create trigger orders_estimate_columns_guard before insert or update of estimate_standing, estimate_followup on public.orders
  for each row execute function public.orders_estimate_columns_guard();

-- Each estimate of the job, by its latest SENT revision (a draft never covers
-- it), else its draft; archived and deleted ones left out. NULL when none.
create or replace function public.estimate_job_standing_of(p_job text) returns jsonb
language sql stable set search_path to '' as $$
  select jsonb_agg(jsonb_build_object(
           'number', e.number, 'revision', r.revision,
           'status', case
             when r.status in ('draft', 'approved', 'declined') then r.status
             when exists (select 1 from public.estimate_responses p where p.number = e.number and p.revision = r.revision and p.kind = 'changes') then 'changes_requested'
             when exists (select 1 from public.estimate_views v where v.number = e.number and v.revision = r.revision and v.counted) then 'viewed'
             else 'sent' end,
           'valid_until', r.valid_until, 'sent_at', r.sent_at, 'decided_at', r.decided_at) order by e.number desc)
    from public.estimates e
    cross join lateral (
      select x.revision, x.status, x.valid_until, x.sent_at, x.decided_at from public.estimate_revisions x
       where x.number = e.number order by (x.status <> 'draft') desc, x.revision desc limit 1) r
   where e.job_id = p_job and e.deleted_at is null and e.archived_at is null;
$$;

create or replace function public.estimate_refresh_job(p_job text) returns void
language plpgsql set search_path to '' as $$
declare s jsonb;
begin
  if p_job is null then return; end if;
  s := public.estimate_job_standing_of(p_job);
  perform set_config('oms.estimate_writer', 'record', true);
  update public.orders set estimate_standing = s where id = p_job and estimate_standing is distinct from s;
  perform set_config('oms.estimate_writer', '', true);
end $$;

create or replace function public.estimate_revisions_refresh_job() returns trigger
language plpgsql set search_path to '' as $$
declare j text;
begin
  select job_id into j from public.estimates where number = coalesce(new.number, old.number);
  perform public.estimate_refresh_job(j);
  return null;
end $$;
drop trigger if exists estimate_revisions_refresh_job on public.estimate_revisions;
create trigger estimate_revisions_refresh_job after insert or delete or update of status, revision, valid_until, sent_at, decided_at
  on public.estimate_revisions for each row execute function public.estimate_revisions_refresh_job();

create or replace function public.estimates_refresh_job() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'UPDATE' and old.job_id is distinct from new.job_id then perform public.estimate_refresh_job(old.job_id); end if;
  perform public.estimate_refresh_job(new.job_id);
  return null;
end $$;
drop trigger if exists estimates_refresh_job on public.estimates;
create trigger estimates_refresh_job after insert or update of job_id, archived_at, deleted_at on public.estimates
  for each row execute function public.estimates_refresh_job();

create or replace function public.estimate_answers_refresh_job() returns trigger
language plpgsql set search_path to '' as $$
declare j text;
begin
  select job_id into j from public.estimates where number = new.number;
  perform public.estimate_refresh_job(j);
  return null;
end $$;
drop trigger if exists estimate_views_refresh_job on public.estimate_views;
create trigger estimate_views_refresh_job after insert on public.estimate_views
  for each row when (new.counted) execute function public.estimate_answers_refresh_job();
drop trigger if exists estimate_responses_refresh_job on public.estimate_responses;
create trigger estimate_responses_refresh_job after insert on public.estimate_responses
  for each row execute function public.estimate_answers_refresh_job();

-- ⚠ ACCEPTED -> A FOLLOW-UP (§6.33 point 8), whoever accepts (the customer on
-- the page, or staff by hand): on the job's row, for its owner; an unclaimed job
-- is claimed for the estimate's sender (else whoever decided), on its trail.
-- Put back to sent, an open follow-up goes.
create or replace function public.estimate_revisions_followup() returns trigger
language plpgsql set search_path to '' as $$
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
                 || ' when estimate JK-EST-' || new.number || case when new.revision > 0 then '-R' || new.revision else '' end || ' was accepted',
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
end $$;
drop trigger if exists estimate_revisions_followup on public.estimate_revisions;
create trigger estimate_revisions_followup after update of status on public.estimate_revisions
  for each row execute function public.estimate_revisions_followup();

-- ⚠ ANY STAGE MOVE closes it too (§6.33 point 8): the job was looked at and
-- moved on. Its trail line names the stage; the stage's own event says who.
create or replace function public.orders_estimate_followup_close() returns trigger
language plpgsql set search_path to '' as $$
begin
  if new.stage is distinct from old.stage and new.estimate_followup is not null and (new.estimate_followup->>'done_at') is null then
    new.estimate_followup := new.estimate_followup || jsonb_build_object('done_at', now(), 'done_by_name', 'Moved to ' || new.stage);
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values ((new.estimate_followup->>'number')::int, (new.estimate_followup->>'revision')::int, 'followup_done', null, 'Moved to ' || new.stage,
            jsonb_build_object('job', new.id, 'from', old.stage, 'to', new.stage));
  end if;
  return new;
end $$;
drop trigger if exists orders_estimate_followup_close on public.orders;
create trigger orders_estimate_followup_close before update of stage on public.orders
  for each row execute function public.orders_estimate_followup_close();

-- Done (a pill on the job): the follow-up kept, closed, with who.
create or replace function public.estimate_followup_done(p_job text, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path to '' as $$
declare f jsonb;
begin
  select estimate_followup into f from public.orders where id = p_job for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_job'); end if;
  if f is null then return jsonb_build_object('ok', false, 'reason', 'no_followup'); end if;
  if (f->>'done_at') is not null then return jsonb_build_object('ok', true, 'changed', false); end if;
  perform set_config('oms.estimate_writer', 'record', true);
  update public.orders set estimate_followup = f || jsonb_build_object('done_at', now(), 'done_by_name', p_by_name) where id = p_job;
  perform set_config('oms.estimate_writer', '', true);
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values ((f->>'number')::int, (f->>'revision')::int, 'followup_done', p_by, p_by_name, jsonb_build_object('job', p_job));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- ── The writes ─────────────────────────────────────────────────────────────
-- ⚠ SEND (§6.33 point 5): the latest revision -- a draft is frozen FIRST, by
-- 1b's Mark as sent itself (p_how 'emailed'), its PDF kept -- or the latest
-- issued one again; then the email recorded, pending. One transaction: never a
-- frozen revision without its email, nor an email without its revision.
create or replace function public.estimate_send_begin(p_number integer, p_revision integer, p_base_version integer,
    p_pdf_path text, p_pdf_sha256 text, p_to text, p_cc text[], p_subject text, p_first_name text,
    p_hs_user bigint, p_conversation bigint, p_conversation_url text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; latest_issued integer; latest integer; r jsonb; sid bigint; froze boolean := false;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'archived'); end if;
  select max(revision) into latest from public.estimate_revisions where number = p_number;
  select max(revision) into latest_issued from public.estimate_revisions where number = p_number and status <> 'draft';
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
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

-- The sends to try now: p_id's, or up to p_limit pending ones whose lease is
-- free; each leased for five minutes and its attempt counted.
create or replace function public.estimate_send_lease(p_id bigint default null, p_limit integer default 10)
returns setof public.estimate_sends language plpgsql set search_path to '' as $$
begin
  return query
  update public.estimate_sends s set lease_until = now() + interval '5 minutes', attempts = s.attempts + 1
   where s.id in (select x.id from public.estimate_sends x
                   where x.state = 'pending' and (x.lease_until is null or x.lease_until <= now())
                     and (p_id is null or x.id = p_id)
                   order by x.created_at limit greatest(1, least(coalesce(p_limit, 10), 50)) for update skip locked)
  returning s.*;
end $$;

-- A send's outcome. Sent: its conversation and thread; that estimate's earlier
-- emails in the same conversation marked to hide; a new conversation saved on
-- the custom quote when it has none. Failed: the error, the lease let go.
create or replace function public.estimate_send_result(p_id bigint, p_ok boolean, p_error text, p_conversation bigint,
    p_conversation_url text, p_thread bigint)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; j text; marked integer := 0;
begin
  select * into s from public.estimate_sends where id = p_id for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if s.state = 'sent' then return jsonb_build_object('ok', true, 'changed', false, 'state', 'sent'); end if;
  if p_ok then
    if p_conversation is null or p_thread is null then return jsonb_build_object('ok', false, 'reason', 'bad_result'); end if;
    update public.estimate_sends set state = 'sent', sent_at = now(), conversation_id = p_conversation,
      conversation_url = coalesce(p_conversation_url, conversation_url), thread_id = p_thread, lease_until = null, last_error = null
     where id = p_id;
    update public.estimate_sends set hide_state = 'pending'
     where number = s.number and id <> p_id and state = 'sent' and conversation_id = p_conversation
       and thread_id is not null and hide_state is null;
    get diagnostics marked = row_count;
    select job_id into j from public.estimates where number = s.number;
    if j is not null then
      -- ⚠ NEVER A QUOTE'S OWN: only a job with no conversation (none, or
      -- skipped) takes this one; a pending quote request is sent first by the
      -- server (lib/estimateSend), never raced.
      update public.orders set helpscout_state = 'sent', helpscout_conversation_id = p_conversation,
        helpscout_url = coalesce(p_conversation_url, 'https://secure.helpscout.net/conversation/' || p_conversation),
        helpscout_sent_at = now(), helpscout_last_error = null
       where id = j and type = 'custom' and (helpscout_state is null or helpscout_state = 'skipped');
    end if;
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (s.number, s.revision, 'emailed', s.by_id, s.by_name,
            jsonb_build_object('send', p_id, 'to', s.to_email, 'cc', s.cc, 'conversation', p_conversation, 'thread', p_thread,
                               'new_conversation', s.new_conversation, 'to_hide', marked, 'attempts', s.attempts));
    return jsonb_build_object('ok', true, 'changed', true, 'state', 'sent', 'to_hide', marked);
  end if;
  update public.estimate_sends set last_error = left(coalesce(p_error, 'failed'), 600), lease_until = null,
    conversation_id = coalesce(p_conversation, conversation_id), conversation_url = coalesce(p_conversation_url, conversation_url)
   where id = p_id;
  if s.attempts <= 1 then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (s.number, s.revision, 'email_failed', s.by_id, s.by_name, jsonb_build_object('send', p_id, 'error', left(coalesce(p_error, ''), 300)));
  end if;
  return jsonb_build_object('ok', true, 'changed', true, 'state', 'pending', 'attempts', s.attempts);
end $$;

-- The hides to try now, leased; and a hide's outcome.
create or replace function public.estimate_hide_lease(p_limit integer default 10)
returns setof public.estimate_sends language plpgsql set search_path to '' as $$
begin
  return query
  update public.estimate_sends s set hide_lease_until = now() + interval '5 minutes', hide_attempts = s.hide_attempts + 1
   where s.id in (select x.id from public.estimate_sends x
                   where x.hide_state = 'pending' and (x.hide_lease_until is null or x.hide_lease_until <= now())
                   order by x.id limit greatest(1, least(coalesce(p_limit, 10), 50)) for update skip locked)
  returning s.*;
end $$;

create or replace function public.estimate_hide_result(p_id bigint, p_ok boolean, p_error text)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype;
begin
  select * into s from public.estimate_sends where id = p_id for update;
  if not found or s.hide_state is null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if s.hide_state = 'done' then return jsonb_build_object('ok', true, 'changed', false); end if;
  if p_ok then
    update public.estimate_sends set hide_state = 'done', hidden_at = now(), hide_lease_until = null, hide_error = null where id = p_id;
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (s.number, s.revision, 'email_hidden', null, 'Help Scout', jsonb_build_object('send', p_id, 'thread', s.thread_id));
  else
    update public.estimate_sends set hide_error = left(coalesce(p_error, 'failed'), 600), hide_lease_until = null where id = p_id;
  end if;
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- ── The customer's side ────────────────────────────────────────────────────
-- What a link shows: the estimate's CURRENT revision -- its latest issued one
-- (a draft in progress is no one's yet) -- and whether the link's own revision
-- was replaced (the page then says so above the current one). Never raises.
create or replace function public.estimate_link_state(p_send bigint) returns jsonb
language plpgsql stable set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; cur public.estimate_revisions%rowtype;
begin
  select * into s from public.estimate_sends where id = p_send;
  if not found or s.state <> 'sent' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number;
  if not found or e.deleted_at is not null or e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  select * into cur from public.estimate_revisions where number = s.number and status <> 'draft' order by revision desc limit 1;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  return jsonb_build_object('ok', true, 'number', s.number, 'link_revision', s.revision, 'revision', cur.revision,
    'superseded', cur.revision > s.revision, 'status', cur.status, 'valid_until', cur.valid_until,
    'expired', cur.status = 'sent' and cur.valid_until is not null and cur.valid_until < public.estimate_az_today(),
    'changes_requested', exists (select 1 from public.estimate_responses p where p.number = s.number and p.revision = cur.revision and p.kind = 'changes'),
    -- The name the customer typed; a team member's name is not shown to the customer (accepted by phone, marked in the OMS).
    'accepted_name', case when cur.status = 'approved' and cur.decided_by is null then cur.decided_by_name end, 'decided_at', cur.decided_at,
    'customer_name', cur.customer_name, 'first_name', s.first_name, 'total_cents', cur.total_cents,
    'pdf_path', cur.pdf_path, 'pdf_sha256', cur.pdf_sha256);
end $$;

-- An opening of the page: counted (the page's own beacon, a person) or not
-- (the link's fetch, a known scanner), with why. The first counted one of a
-- revision is its Viewed, on the trail.
create or replace function public.estimate_view_record(p_send bigint, p_counted boolean, p_reason text, p_device text)
returns jsonb language plpgsql set search_path to '' as $$
declare st jsonb; first boolean;
begin
  st := public.estimate_link_state(p_send);
  if not (st->>'ok')::boolean then return st; end if;
  -- A link opened over and over (a scanner in a loop): 200 a day are kept.
  if (select count(*) from public.estimate_views v where v.send_id = p_send and v.at > now() - interval '1 day') >= 200 then
    return jsonb_build_object('ok', true, 'first', false, 'kept', false); end if;
  first := p_counted and not exists (select 1 from public.estimate_views v
                                      where v.number = (st->>'number')::int and v.revision = (st->>'revision')::int and v.counted);
  insert into public.estimate_views (send_id, number, revision, counted, reason, device)
  values (p_send, (st->>'number')::int, (st->>'revision')::int, coalesce(p_counted, false), left(coalesce(p_reason, ''), 120), left(coalesce(p_device, ''), 300));
  if first then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values ((st->>'number')::int, (st->>'revision')::int, 'viewed', null, 'The customer', jsonb_build_object('send', p_send, 'device', left(coalesce(p_device, ''), 200)));
  end if;
  return jsonb_build_object('ok', true, 'first', first);
end $$;

-- ⚠ ACCEPT (§6.33 point 6): the revision the page showed must be the current
-- one, sent, within Valid through; then Accepted, with the name typed and the
-- device -- the follow-up and the job's standing follow by their triggers.
-- Twice is the same answer.
create or replace function public.estimate_accept(p_send bigint, p_revision integer, p_name text, p_device text, p_address text)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; cur public.estimate_revisions%rowtype; rid bigint; nm text := trim(coalesce(p_name, ''));
begin
  if length(nm) < 1 or length(nm) > 120 then return jsonb_build_object('ok', false, 'reason', 'name'); end if;
  select * into s from public.estimate_sends where id = p_send;
  if not found or s.state <> 'sent' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number for update;
  if not found or e.deleted_at is not null or e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  select * into cur from public.estimate_revisions where number = s.number and status <> 'draft' order by revision desc limit 1 for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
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

-- A question, a change request or a request for updated pricing: recorded first
-- (then sent into the conversation by the server, retried as sends are). At most
-- 20 a link a day.
create or replace function public.estimate_customer_message(p_send bigint, p_revision integer, p_kind text, p_name text, p_message text,
    p_device text, p_address text)
returns jsonb language plpgsql set search_path to '' as $$
declare s public.estimate_sends%rowtype; e public.estimates%rowtype; cur public.estimate_revisions%rowtype; rid bigint; msg text := trim(coalesce(p_message, ''));
begin
  if p_kind not in ('question', 'changes', 'pricing') then return jsonb_build_object('ok', false, 'reason', 'bad_kind'); end if;
  if length(msg) < 1 or length(msg) > 4000 then return jsonb_build_object('ok', false, 'reason', 'message'); end if;
  select * into s from public.estimate_sends where id = p_send;
  if not found or s.state <> 'sent' then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into e from public.estimates where number = s.number;
  if not found or e.deleted_at is not null or e.archived_at is not null then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  select * into cur from public.estimate_revisions where number = s.number and status <> 'draft' order by revision desc limit 1;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unavailable'); end if;
  if (select count(*) from public.estimate_responses r where r.send_id = p_send and r.kind <> 'accept' and r.at > now() - interval '1 day') >= 20 then
    return jsonb_build_object('ok', false, 'reason', 'too_many'); end if;
  insert into public.estimate_responses (send_id, number, revision, kind, name, message, device, address, hs_state)
  values (p_send, s.number, cur.revision, p_kind, left(trim(coalesce(p_name, '')), 120), msg, left(coalesce(p_device, ''), 300), left(coalesce(p_address, ''), 64),
          case when s.conversation_id is null then 'skipped' else 'pending' end)
  returning id into rid;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (s.number, cur.revision, case p_kind when 'changes' then 'changes_requested' when 'pricing' then 'pricing_requested' else 'question' end,
          null, coalesce(nullif(left(trim(coalesce(p_name, '')), 120), ''), 'The customer') || ' (customer)',
          jsonb_build_object('send', p_send, 'response', rid, 'message', left(msg, 500)));
  return jsonb_build_object('ok', true, 'response_id', rid, 'job_id', e.job_id);
end $$;

-- The answers to write into Help Scout now, leased; and an answer's outcome.
create or replace function public.estimate_response_lease(p_id bigint default null, p_limit integer default 10)
returns setof public.estimate_responses language plpgsql set search_path to '' as $$
begin
  return query
  update public.estimate_responses r set hs_lease_until = now() + interval '5 minutes', hs_attempts = r.hs_attempts + 1
   where r.id in (select x.id from public.estimate_responses x
                   where x.hs_state = 'pending' and (x.hs_lease_until is null or x.hs_lease_until <= now())
                     and (p_id is null or x.id = p_id)
                   order by x.at limit greatest(1, least(coalesce(p_limit, 10), 50)) for update skip locked)
  returning r.*;
end $$;

create or replace function public.estimate_response_result(p_id bigint, p_ok boolean, p_error text, p_thread bigint)
returns jsonb language plpgsql set search_path to '' as $$
begin
  if p_ok then
    update public.estimate_responses set hs_state = 'sent', hs_thread_id = p_thread, hs_lease_until = null, hs_last_error = null
     where id = p_id and hs_state = 'pending';
  else
    update public.estimate_responses set hs_last_error = left(coalesce(p_error, 'failed'), 600), hs_lease_until = null
     where id = p_id and hs_state = 'pending';
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ── Every linked job's standing, once ──────────────────────────────────────
do $$
declare j text;
begin
  for j in select distinct job_id from public.estimates where job_id is not null loop
    perform public.estimate_refresh_job(j);
  end loop;
end $$;

-- ── Row level security and grants (the house pattern) ─────────────────────
alter table public.estimate_sends enable row level security;
alter table public.estimate_views enable row level security;
alter table public.estimate_responses enable row level security;
revoke all on public.estimate_sends, public.estimate_views, public.estimate_responses from anon, authenticated;
grant select, insert, update, delete on public.estimate_sends, public.estimate_views, public.estimate_responses to service_role;

revoke all on function
  public.estimate_makers_of_lines(text[]), public.estimate_promotions_makers_sync(), public.estimate_doc_problem_v3(jsonb),
  public.estimate_az_today(), public.orders_estimate_columns_guard(), public.estimate_job_standing_of(text), public.estimate_refresh_job(text),
  public.estimate_revisions_refresh_job(), public.estimates_refresh_job(), public.estimate_answers_refresh_job(), public.estimate_revisions_followup(),
  public.orders_estimate_followup_close(),
  public.estimate_followup_done(text, text, text),
  public.estimate_send_begin(integer, integer, integer, text, text, text, text[], text, text, bigint, bigint, text, text, text),
  public.estimate_send_lease(bigint, integer), public.estimate_send_result(bigint, boolean, text, bigint, text, bigint),
  public.estimate_hide_lease(integer), public.estimate_hide_result(bigint, boolean, text),
  public.estimate_link_state(bigint), public.estimate_view_record(bigint, boolean, text, text),
  public.estimate_accept(bigint, integer, text, text, text),
  public.estimate_customer_message(bigint, integer, text, text, text, text, text),
  public.estimate_response_lease(bigint, integer), public.estimate_response_result(bigint, boolean, text, bigint)
  from public, anon, authenticated;
-- ⚠ The validators too (estimate_doc_problem's CHECK calls v3), and the
-- functions the triggers call, for every writer of those tables.
grant execute on function
  public.estimate_makers_of_lines(text[]), public.estimate_doc_problem_v3(jsonb), public.estimate_az_today(),
  public.estimate_job_standing_of(text), public.estimate_refresh_job(text),
  public.estimate_followup_done(text, text, text),
  public.estimate_send_begin(integer, integer, integer, text, text, text, text[], text, text, bigint, bigint, text, text, text),
  public.estimate_send_lease(bigint, integer), public.estimate_send_result(bigint, boolean, text, bigint, text, bigint),
  public.estimate_hide_lease(integer), public.estimate_hide_result(bigint, boolean, text),
  public.estimate_link_state(bigint), public.estimate_view_record(bigint, boolean, text, text),
  public.estimate_accept(bigint, integer, text, text, text),
  public.estimate_customer_message(bigint, integer, text, text, text, text, text),
  public.estimate_response_lease(bigint, integer), public.estimate_response_result(bigint, boolean, text, bigint)
  to service_role;

commit;

select json_build_object(
  'promotions', (select json_agg(json_build_object('name', name, 'makers', eligible_makers, 'lines_was', eligible_lines, 'active', active) order by id)
                 from public.estimate_promotions),
  'documents', (select json_build_object('v1', count(*) filter (where doc->'v' = '1'), 'v2', count(*) filter (where doc->'v' = '2'),
                   'v3', count(*) filter (where doc->'v' = '3'), 'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null))
                from public.estimate_revisions),
  'tables', (select json_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relkind = 'r' and c.relname in ('estimate_sends', 'estimate_views', 'estimate_responses')),
  'rls', (select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r' and c.relname in ('estimate_sends', 'estimate_views', 'estimate_responses')),
  'policies', (select count(*) from pg_policies where schemaname = 'public' and tablename in ('estimate_sends', 'estimate_views', 'estimate_responses')),
  'jobs_with_standing', (select count(*) from public.orders where estimate_standing is not null),
  'triggers', (select json_agg(tgname::text order by tgname) from pg_trigger where not tgisinternal and tgname in
                ('estimate_promotions_makers_sync', 'orders_estimate_columns_guard', 'estimate_revisions_refresh_job', 'estimates_refresh_job',
                 'estimate_views_refresh_job', 'estimate_responses_refresh_job', 'estimate_revisions_followup', 'orders_estimate_followup_close')),
  'service_role_can', (select json_build_object(
      'send_begin', has_function_privilege('service_role', 'public.estimate_send_begin(integer, integer, integer, text, text, text, text[], text, text, bigint, bigint, text, text, text)', 'EXECUTE'),
      'accept', has_function_privilege('service_role', 'public.estimate_accept(bigint, integer, text, text, text)', 'EXECUTE'),
      'validate_v3', has_function_privilege('service_role', 'public.estimate_doc_problem_v3(jsonb)', 'EXECUTE'))),
  'browser_can', (select json_build_object(
      'read_sends', has_table_privilege('authenticated', 'public.estimate_sends', 'SELECT'),
      'accept', has_function_privilege('authenticated', 'public.estimate_accept(bigint, integer, text, text, text)', 'EXECUTE'),
      'anon_accept', has_function_privilege('anon', 'public.estimate_accept(bigint, integer, text, text, text)', 'EXECUTE')))
) as after_migration;
-- Expect: promotions -- First-order offer and Trade account discount, each
-- makers {select,jk,hci,waypoint} (lines_was {select,jk,hci}); documents --
-- v1 and v2 as before, v3 0, invalid 0; the three tables; rls true; policies
-- 0; jobs_with_standing -- the custom jobs with an estimate linked; the eight
-- triggers; service_role_can all true; browser_can all false.
