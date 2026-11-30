-- 2026-11-24  Every website quote request becomes a Help Scout conversation
-- (item 7a; the design: SESSION-HANDOFF-2026-11-06.md §6.18).
--
-- The website team asked for it (2026-11-09): a conversation for each quote
-- request, as for claims, tagged `quote-request`. The OMS saves the job first
-- -- its answer to the form unchanged -- and then hands it to Help Scout
-- (lib/quoteHelpScout.ts). These columns say where each request is in that
-- hand-off; quote_helpscout_lease() is the only way a sender gets one to send.
--
-- ⚠ ON `orders`, as claim_submissions has them for claims: the quote route's
-- own insert queues the job (`pending`, its lease held until its files are
-- stored), so there is no moment where a saved request is not queued, and the
-- job's panel reads them live like every other field.
--
-- ⚠ ONLY REQUESTS FROM THE DEPLOY ON (Garrett, 2026-11-30). The state column
-- has no default: every row already here -- quote jobs among them, some of
-- them tests -- stays NULL, which nothing sends. Only the quote route writes a
-- state, and only on the jobs it saves.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The new route writes these columns; without
-- them every quote request would fail to save. The code deployed now never
-- names them, so running this first changes nothing it does.
--
-- ⚠ ONE SENDER PER JOB, as for claims: the route sends a job once its files are
-- stored, and the retry job sweeps every 15 minutes; both take jobs ONLY
-- through quote_helpscout_lease() (FOR UPDATE SKIP LOCKED, then a ten-minute
-- lease). A lease never released -- a restart mid-send -- expires, and the
-- next sweep takes the job again.
--
-- Idempotent and DROP-free. The LAST statement is the check.

begin;

alter table public.orders add column if not exists helpscout_state text;
alter table public.orders add column if not exists helpscout_conversation_id bigint;
alter table public.orders add column if not exists helpscout_url text;
alter table public.orders add column if not exists helpscout_attempts integer not null default 0;
alter table public.orders add column if not exists helpscout_last_error text;
alter table public.orders add column if not exists helpscout_leased_at timestamptz;
alter table public.orders add column if not exists helpscout_sent_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'orders_helpscout_state_check') then
    alter table public.orders
      add constraint orders_helpscout_state_check
      check (helpscout_state in ('pending', 'sent', 'skipped'));
  end if;
  -- Only a custom job -- a quote request is one -- carries a state.
  if not exists (select 1 from pg_constraint where conname = 'orders_helpscout_custom_only') then
    alter table public.orders
      add constraint orders_helpscout_custom_only
      check (helpscout_state is null or type = 'custom');
  end if;
  -- Sent means a conversation, and a conversation means sent. IS NOT DISTINCT
  -- FROM, so a NULL state is "not sent" and cannot slip past as unknown.
  if not exists (select 1 from pg_constraint where conname = 'orders_helpscout_sent_has_id') then
    alter table public.orders
      add constraint orders_helpscout_sent_has_id
      check ((helpscout_state is not distinct from 'sent') = (helpscout_conversation_id is not null));
  end if;
end
$$;

create index if not exists orders_helpscout_pending_idx
  on public.orders (created_at)
  where helpscout_state = 'pending';

comment on column public.orders.helpscout_state is
  'A website quote request''s way into Help Scout (2026-11-24). pending: to be sent. sent: a conversation exists (helpscout_conversation_id). skipped: never to be sent -- the request had no email. NULL: not a quote request, or saved before 2026-11-24.';

-- Hands out up to p_limit pending quote jobs (or the one named by p_id) whose
-- lease is free or expired, oldest first; marks each leased and counts the attempt.
create or replace function public.quote_helpscout_lease(p_id text default null, p_limit integer default 10)
returns setof public.orders
language sql
set search_path = public
as $$
  update public.orders o
     set helpscout_leased_at = now(),
         helpscout_attempts  = o.helpscout_attempts + 1
   where o.id in (
     select s.id from public.orders s
      where s.helpscout_state = 'pending'
        and (p_id is null or s.id = p_id)
        and (s.helpscout_leased_at is null or s.helpscout_leased_at < now() - interval '10 minutes')
      order by s.created_at
      limit greatest(1, least(coalesce(p_limit, 10), 50))
      for update skip locked)
  returning o.*;
$$;

-- service_role only, as claim_helpscout_lease() is.
revoke all on function public.quote_helpscout_lease(text, integer) from public, anon, authenticated;
grant execute on function public.quote_helpscout_lease(text, integer) to service_role;

commit;

select json_build_object(
  'columns', (select json_agg(column_name order by column_name) from information_schema.columns
               where table_schema = 'public' and table_name = 'orders' and column_name like 'helpscout%'),
  'state_default', (select column_default from information_schema.columns
                     where table_schema = 'public' and table_name = 'orders' and column_name = 'helpscout_state'),
  'states', (select coalesce(json_object_agg(coalesce(helpscout_state, '(none)'), n), '{}') from
              (select helpscout_state, count(*) n from public.orders group by 1) t),
  'rules', (select json_agg(conname order by conname) from pg_constraint
             where conrelid = 'public.orders'::regclass and conname like 'orders_helpscout%'),
  'lease_callers', (select json_agg(grantee order by grantee) from information_schema.routine_privileges
                     where routine_schema = 'public' and routine_name = 'quote_helpscout_lease')
) as after_migration;
-- Expect: seven helpscout_ columns; state_default null; every existing row
-- "(none)" (no pending, no sent, no skipped); the three rules; lease_callers
-- [postgres, service_role].
