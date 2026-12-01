-- 2026-11-30  Shopify's fraud verdict, kept on the purchase, and the hold it
-- puts on production (item 7b; the design: SESSION-HANDOFF-2026-11-06.md §6.20).
--
-- Shopify rates every order's fraud risk and shows it, but stops nothing.
-- Production starts in the OMS, so the hold is here, beside the refund hold:
-- these columns say what Shopify answered (`Order.risk`), and which verdict
-- staff acknowledged. lib/shopifyRisk reads and writes them; lib/data's
-- riskHoldActive is the one reading of them.
--
-- ⚠ ON `projects`, as the payment status is: a verdict belongs to the Shopify
-- order -- the purchase -- and one acknowledgment covers every group.
--
-- ⚠ NULL ON EVERY PURCHASE ALREADY HERE. No default: a purchase from before the
-- deploy is never checked and never held. The webhook writes `unchecked` on
-- each purchase it saves from the deploy on (Garrett, 2026-11-30: none is held
-- today).
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The new webhook writes `risk_recommendation`
-- on every new purchase; without the column every Shopify order would fail to
-- save. The code deployed now never names these columns.
--
-- ⚠ A LATER ANSWER IS NEVER OVERWRITTEN BY AN EARLIER ONE. Three readers can
-- answer for one order -- the create, the risk webhook, the hourly sweep --
-- and risk_record() writes only an answer read after the stored one.
--
-- Idempotent and DROP-free. The LAST statement is the check.

begin;

alter table public.projects add column if not exists risk_recommendation text;
alter table public.projects add column if not exists risk_level text;
alter table public.projects add column if not exists risk_checked_at timestamptz;
alter table public.projects add column if not exists risk_hold_cleared_for text;
alter table public.projects add column if not exists risk_hold_cleared_at timestamptz;

do $$
begin
  -- The verdict: unchecked (not yet answered), Shopify's four, and pending.
  if not exists (select 1 from pg_constraint where conname = 'projects_risk_recommendation_check') then
    alter table public.projects
      add constraint projects_risk_recommendation_check
      check (risk_recommendation in ('unchecked', 'pending', 'accept', 'investigate', 'cancel', 'none'));
  end if;
  -- The highest assessment Shopify gave.
  if not exists (select 1 from pg_constraint where conname = 'projects_risk_level_check') then
    alter table public.projects
      add constraint projects_risk_level_check
      check (risk_level in ('high', 'medium', 'low', 'none', 'pending'));
  end if;
  -- An answer has a time and a level; no answer (unchecked, or never checked)
  -- has neither.
  if not exists (select 1 from pg_constraint where conname = 'projects_risk_answered') then
    alter table public.projects
      add constraint projects_risk_answered
      check ((risk_recommendation is null or risk_recommendation = 'unchecked') = (risk_checked_at is null)
             and (risk_checked_at is null) = (risk_level is null));
  end if;
  -- An acknowledgment names a verdict that holds, and carries its time.
  if not exists (select 1 from pg_constraint where conname = 'projects_risk_hold_cleared') then
    alter table public.projects
      add constraint projects_risk_hold_cleared
      check ((risk_hold_cleared_for is null) = (risk_hold_cleared_at is null)
             and (risk_hold_cleared_for is null or risk_hold_cleared_for in ('unchecked', 'pending', 'investigate', 'cancel')));
  end if;
end
$$;

create index if not exists projects_risk_waiting_idx
  on public.projects (created_at)
  where risk_recommendation in ('unchecked', 'pending');

comment on column public.projects.risk_recommendation is
  'Shopify''s fraud verdict for this purchase (2026-11-30, item 7b): unchecked (not answered yet), pending (its check still running), accept, investigate, cancel, none. investigate, cancel, unchecked and pending hold production until acknowledged (risk_hold_cleared_for). NULL: a purchase from before the deploy -- never checked, never held.';

-- Records one answer from Shopify, read at p_read_at, for the purchase with
-- that Shopify id -- only if the purchase is checked at all (not NULL) and
-- nothing newer is stored. Returns the purchase and its verdict before and
-- after; no row when nothing was written.
create or replace function public.risk_record(p_shopify_id text, p_verdict text, p_level text, p_read_at timestamptz)
returns table (project_id text, was text, now_is text)
language sql
set search_path = public
as $$
  with old as (
    select p.id, p.risk_recommendation
      from public.projects p
     where p.shopify_id = p_shopify_id
       and p.risk_recommendation is not null
       and (p.risk_checked_at is null or p.risk_checked_at < p_read_at)
     for update
  )
  update public.projects p
     set risk_recommendation = p_verdict,
         risk_level = p_level,
         risk_checked_at = p_read_at
    from old
   where p.id = old.id
  returning p.id, old.risk_recommendation, p.risk_recommendation;
$$;

revoke all on function public.risk_record(text, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.risk_record(text, text, text, timestamptz) to service_role;

commit;

select json_build_object(
  'columns', (select json_agg(column_name order by column_name) from information_schema.columns
               where table_schema = 'public' and table_name = 'projects' and column_name like 'risk%'),
  'defaults', (select json_agg(column_default) from information_schema.columns
                where table_schema = 'public' and table_name = 'projects' and column_name like 'risk%'
                  and column_default is not null),
  'verdicts', (select coalesce(json_object_agg(coalesce(risk_recommendation, '(none)'), n), '{}') from
                (select risk_recommendation, count(*) n from public.projects group by 1) t),
  'rules', (select json_agg(conname order by conname) from pg_constraint
             where conrelid = 'public.projects'::regclass and conname like 'projects_risk%'),
  'record_callers', (select json_agg(grantee order by grantee) from information_schema.routine_privileges
                      where routine_schema = 'public' and routine_name = 'risk_record')
) as after_migration;
-- Expect: five risk_ columns; defaults null; every existing purchase
-- "(none)" -- or {} with no purchases at all; the four rules; record_callers
-- [postgres, service_role].
