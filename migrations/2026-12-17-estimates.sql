-- 2026-12-17  Estimates, part 1a (item 18; the design: SESSION-HANDOFF-2026-11-06.md
-- §6.23, and §6.24, which decides it and supersedes it where they differ).
--
-- What this makes:
--   team_members.estimates_access  NULL (none) | estimates | manager -- read by the
--                                  server on every request, never from the session.
--   estimate_number_seq            JK-EST-1001 upward; never reused.
--   estimates                      one per number: the custom job, the measuring
--                                  booking whose credit it applies, archived, the
--                                  order it became (later), who made it -- and, for
--                                  a deleted draft, who deleted it (the number's
--                                  record stays; its content goes).
--   estimate_revisions             one per revision: its status, the estimate as ONE
--                                  document (`doc`), its totals in whole cents, the
--                                  list's columns (copied from the document by the
--                                  database on every write), the save version and
--                                  the edit lease, who saved / sent / decided.
--   estimate_events                the estimate's own trail.
--   estimate_promotions            the offers -- the first row the website's 5%
--                                  first-order offer, ending 2027-03-31 23:59:59
--                                  Arizona.
--   estimate_tax_rates, estimate_settings   the tax treatment (the mockup's rule),
--                                  the accountant's switch (OFF), the defaults.
-- And the functions every write goes through -- create, save, the lease, link,
-- delete a draft -- service_role's only. Statuses past Draft, the frozen sent
-- revision and the kept PDF are part 1b's; sending, 1c's.
--
-- ⚠ THE DATABASE HOLDS EVERY WRITER: a document must pass estimate_doc_problem()
-- (it says what is wrong and never raises), the totals must add up, a save must
-- name the version it started from and hold the lease, and a booking's measuring
-- credit goes to ONE estimate or ONE Shopify order (item 19's
-- measuring_bookings_one_credit; the webhook already passes over a booking whose
-- credit an estimate holds).
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. Idempotent and DROP-free; the LAST statement is
-- the check. Row level security on every new table with NO policy, anon and
-- authenticated refused outright, service_role granted (the house pattern).

begin;

-- ── Access ──────────────────────────────────────────────────────────────────
alter table public.team_members add column if not exists estimates_access text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'team_members_estimates_access_check') then
    alter table public.team_members add constraint team_members_estimates_access_check
      check (estimates_access is null or estimates_access in ('estimates', 'manager'));
  end if;
end $$;
comment on column public.team_members.estimates_access is
  'Estimates (2026-12-17, item 18): NULL none; estimates -- open, make, edit, print, send, mark, revise, archive, link; manager -- also delete a draft, a discount of its own, a changed catalogue price, the settings. Set by an admin on the Team page.';
-- Garrett Battles (id 1) and Jackie Martin (member-1776815848028) -- by id, as the
-- team list reads on 2026-12-16 (there is also an Alex Martin); only where
-- nothing is set yet, so a rerun never undoes a change made on the Team page.
update public.team_members set estimates_access = 'manager'
 where id in ('1', 'member-1776815848028') and estimates_access is null;

-- ── The number ─────────────────────────────────────────────────────────────
create sequence if not exists public.estimate_number_seq start with 1001 minvalue 1001 no cycle;

-- ── The document's rules ───────────────────────────────────────────────────
-- Small checks of one JSON value each. They never raise: a CHECK calls them
-- (through estimate_doc_problem), and a refusal should name the field.
create or replace function public.estimate_j_whole(j jsonb, lo numeric, hi numeric) returns boolean
language plpgsql immutable set search_path to '' as $$
declare v numeric;
begin
  if j is null or jsonb_typeof(j) <> 'number' then return false; end if;
  v := (j #>> '{}')::numeric;
  return v = trunc(v) and v >= lo and v <= hi;
end $$;

create or replace function public.estimate_j_text(j jsonb, max_len integer) returns boolean
language plpgsql immutable set search_path to '' as $$
begin
  if j is null or jsonb_typeof(j) <> 'string' then return false; end if;
  return length(j #>> '{}') <= max_len;
end $$;

create or replace function public.estimate_j_in(j jsonb, allowed text[]) returns boolean
language plpgsql immutable set search_path to '' as $$
begin
  if j is null or jsonb_typeof(j) <> 'string' then return false; end if;
  return (j #>> '{}') = any (allowed);
end $$;

create or replace function public.estimate_j_bool(j jsonb) returns boolean
language plpgsql immutable set search_path to '' as $$
begin
  return j is not null and jsonb_typeof(j) = 'boolean';
end $$;

-- A calendar date written YYYY-MM-DD that exists (2027-02-30 does not).
create or replace function public.estimate_j_date(j jsonb) returns boolean
language plpgsql immutable set search_path to '' as $$
declare s text; d date;
begin
  if j is null or jsonb_typeof(j) <> 'string' then return false; end if;
  s := j #>> '{}';
  if s !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return false; end if;
  begin
    d := s::date;
  exception when others then
    return false;
  end;
  return to_char(d, 'YYYY-MM-DD') = s;
end $$;

-- A list of short strings.
create or replace function public.estimate_j_strings(j jsonb, max_items integer, max_len integer) returns boolean
language plpgsql immutable set search_path to '' as $$
declare e jsonb;
begin
  if j is null or jsonb_typeof(j) <> 'array' or jsonb_array_length(j) > max_items then return false; end if;
  for e in select x from jsonb_array_elements(j) as t(x) loop
    if not public.estimate_j_text(e, max_len) then return false; end if;
  end loop;
  return true;
end $$;

-- JSON null, present (a missing key is NOT null here -- the key must be there).
create or replace function public.estimate_j_null(j jsonb) returns boolean
language plpgsql immutable set search_path to '' as $$
begin
  return j is not null and jsonb_typeof(j) = 'null';
end $$;

-- A list of names, each one of `allowed`, none twice.
create or replace function public.estimate_j_subset(j jsonb, allowed text[]) returns boolean
language plpgsql immutable set search_path to '' as $$
declare e jsonb; seen text[] := '{}';
begin
  if j is null or jsonb_typeof(j) <> 'array' then return false; end if;
  for e in select x from jsonb_array_elements(j) as t(x) loop
    if not public.estimate_j_in(e, allowed) or (e #>> '{}') = any (seen) then return false; end if;
    seen := seen || (e #>> '{}');
  end loop;
  return true;
end $$;

-- What is wrong with an estimate document (lib/estimateDoc.ts writes it), or NULL.
-- The shape and every amount; the finer rules (ids unique, a line's finish one
-- of its room's, the measuring credit's conditions) are the server's.
-- Caps: 30 rooms, 20 finishes and 12 categories a room, 200 lines a category,
-- 2,000 lines in all, qty to 1,000.00, a unit price to $10,000,000.00, a
-- one-amount category to $1,000,000,000.00 -- so every sum stays an exact
-- integer in JavaScript.
create or replace function public.estimate_doc_problem(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
declare
  r jsonb; f jsonb; c jsonb; l jsonb; s jsonb; k text; i int; lines_total int := 0;
  kinds constant text[] := array['cabinets', 'hardware', 'molding', 'panels', 'accessories', 'other'];
  cab_lines constant text[] := array['select', 'jk', 'hci', 'other'];
  money_max constant numeric := 100000000000;   -- $1,000,000,000.00
  unit_max constant numeric := 1000000000;       -- $10,000,000.00
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') is distinct from '1'::jsonb then return 'v must be 1'; end if;
  if length(d::text) > 1500000 then return 'too large'; end if;
  if not public.estimate_j_date(d->'date') then return 'date'; end if;
  if not public.estimate_j_date(d->'valid_until') then return 'valid_until'; end if;
  if (d->>'valid_until') < (d->>'date') then return 'valid_until is before date'; end if;
  if not (public.estimate_j_null(d->'valid_days') or public.estimate_j_whole(d->'valid_days', 1, 365)) then return 'valid_days'; end if;
  if not public.estimate_j_text(d->'valid_note', 300) then return 'valid_note'; end if;
  if jsonb_typeof(d->'prepared_by') is distinct from 'object' or not public.estimate_j_text(d->'prepared_by'->'name', 120)
     or not (public.estimate_j_null(d->'prepared_by'->'id') or public.estimate_j_text(d->'prepared_by'->'id', 120)) then return 'prepared_by'; end if;
  if jsonb_typeof(d->'customer') is distinct from 'object' then return 'customer'; end if;
  foreach k in array array['name', 'phone', 'email', 'address'] loop
    if not public.estimate_j_text(d->'customer'->k, 500) then return 'customer.' || k; end if;
  end loop;
  foreach k in array array['customer_notes', 'internal_notes', 'next_step'] loop
    if not public.estimate_j_text(d->k, 4000) then return k; end if;
  end loop;
  if not public.estimate_j_strings(d->'included', 30, 300) then return 'included'; end if;
  if not public.estimate_j_strings(d->'not_included', 30, 300) then return 'not_included'; end if;
  if not public.estimate_j_in(d->'view', array['summary', 'rooms', 'itemized']) then return 'view'; end if;

  -- Delivery: Included, Priced (its amount) or Pending.
  if jsonb_typeof(d->'delivery') is distinct from 'object'
     or not public.estimate_j_in(d->'delivery'->'mode', array['included', 'priced', 'pending'])
     or not public.estimate_j_whole(d->'delivery'->'cents', 0, unit_max) then return 'delivery'; end if;

  -- The discount: none, a promotion (its terms as applied), or one of its own.
  s := d->'discount';
  if jsonb_typeof(s) is distinct from 'object' or not public.estimate_j_in(s->'kind', array['none', 'promotion', 'manual']) then
    return 'discount'; end if;
  if (s->>'kind') = 'promotion' and not (
       public.estimate_j_whole(s->'promotion_id', 1, 9223372036854775807) and public.estimate_j_text(s->'name', 120)
       and public.estimate_j_whole(s->'percent_bp', 1, 10000) and public.estimate_j_whole(s->'minimum_cents', 0, money_max)
       and public.estimate_j_subset(s->'eligible_lines', cab_lines) and public.estimate_j_bool(s->'first_time_only')
       and public.estimate_j_bool(s->'first_time_confirmed')
       and (public.estimate_j_null(s->'starts_on') or public.estimate_j_date(s->'starts_on'))
       and (public.estimate_j_null(s->'ends_on') or public.estimate_j_date(s->'ends_on'))) then
    return 'discount (promotion)'; end if;
  if (s->>'kind') = 'manual' and not (public.estimate_j_text(s->'label', 120) and length(trim(s->>'label')) > 0
       and public.estimate_j_whole(s->'percent_bp', 1, 10000)) then
    return 'discount (its own)'; end if;

  -- The tax treatment the totals used (the settings, kept with the revision).
  s := d->'tax';
  if jsonb_typeof(s) is distinct from 'object' or not public.estimate_j_bool(s->'exempt')
     or not public.estimate_j_text(s->'exempt_reason', 300)
     or not (public.estimate_j_null(s->'rate_id') or public.estimate_j_whole(s->'rate_id', 1, 9223372036854775807))
     or not public.estimate_j_text(s->'rate_name', 120) or not public.estimate_j_whole(s->'rate_milli', 0, 30000)
     or not public.estimate_j_subset(s->'taxable_categories', kinds)
     or not public.estimate_j_bool(s->'delivery_taxed') or not public.estimate_j_bool(s->'discount_before_tax')
     or not public.estimate_j_bool(s->'credit_before_tax') then return 'tax'; end if;

  -- Measuring: the four fields kept apart, and the credit.
  s := d->'measuring';
  if jsonb_typeof(s) is distinct from 'object'
     or not public.estimate_j_in(s->'measured_by', array['', 'jk', 'customer'])
     or not public.estimate_j_text(s->'status', 120)
     or not (public.estimate_j_null(s->'fee_paid_cents') or public.estimate_j_whole(s->'fee_paid_cents', 0, unit_max))
     or not (public.estimate_j_null(s->'booking_id') or public.estimate_j_whole(s->'booking_id', 1, 9223372036854775807))
     or not public.estimate_j_bool(s->'apply_credit')
     or not public.estimate_j_whole(s->'credit_cents', 0, unit_max)
     or not public.estimate_j_whole(s->'credit_min_cents', 0, money_max)
     or not (public.estimate_j_null(s->'credit_until') or public.estimate_j_date(s->'credit_until')) then return 'measuring'; end if;
  if (s->'apply_credit') = 'true'::jsonb and public.estimate_j_null(s->'booking_id') then return 'measuring credit without its booking'; end if;
  if (s->'apply_credit') = 'false'::jsonb and (s->'credit_cents') <> '0'::jsonb then return 'measuring credit amount without the credit'; end if;
  if (s->'apply_credit') = 'true'::jsonb and (d->'discount'->>'kind') = 'promotion' then
    return 'the promotion and the measuring credit together'; end if;

  -- The rooms.
  if jsonb_typeof(d->'rooms') is distinct from 'array' or jsonb_array_length(d->'rooms') > 30 then return 'rooms'; end if;
  i := 0;
  for r in select x from jsonb_array_elements(d->'rooms') as t(x) loop
    i := i + 1;
    if jsonb_typeof(r) is distinct from 'object' or not public.estimate_j_text(r->'id', 40) or not public.estimate_j_text(r->'name', 120) then
      return 'room ' || i; end if;
    if jsonb_typeof(r->'finishes') is distinct from 'array' or jsonb_array_length(r->'finishes') > 20 then return 'room ' || i || ' finishes'; end if;
    for f in select x from jsonb_array_elements(r->'finishes') as t(x) loop
      if jsonb_typeof(f) is distinct from 'object' or not public.estimate_j_text(f->'id', 40)
         or not public.estimate_j_in(f->'line', cab_lines)
         or not public.estimate_j_text(f->'name', 120) or not public.estimate_j_text(f->'manufacturer', 120)
         or not public.estimate_j_text(f->'door_style', 120) or not public.estimate_j_text(f->'finish', 120) then
        return 'room ' || i || ' finish'; end if;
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
      end loop;
    end loop;
  end loop;
  if lines_total > 2000 then return 'more than 2,000 lines'; end if;
  return null;
end $$;

-- The totals as the server's lib/estimateMath made them: whole cents, none
-- negative, and adding up. Never raises.
create or replace function public.estimate_totals_problem(t jsonb) returns text
language plpgsql immutable set search_path to '' as $$
declare k text;
begin
  if t is null or jsonb_typeof(t) <> 'object' then return 'totals'; end if;
  foreach k in array array['subtotal', 'discount', 'delivery', 'tax', 'credit', 'total'] loop
    if not public.estimate_j_whole(t->k, 0, 9007199254740991) then
      if k = 'total' and public.estimate_j_whole(t->k, -9007199254740991, -1) then return 'total below zero'; end if;
      return 'totals.' || k;
    end if;
  end loop;
  if (t->>'discount')::numeric > (t->>'subtotal')::numeric then return 'discount over the subtotal'; end if;
  if (t->>'total')::numeric <> (t->>'subtotal')::numeric - (t->>'discount')::numeric + (t->>'delivery')::numeric
                                + (t->>'tax')::numeric - (t->>'credit')::numeric then return 'totals do not add up'; end if;
  return null;
end $$;

-- ── The tables ─────────────────────────────────────────────────────────────
create table if not exists public.estimates (
  number          integer primary key check (number >= 1001),
  -- The custom job it was made for or linked to; kept, unlinked, if the job goes.
  job_id          text references public.orders (id) on delete set null,
  -- The measuring booking whose credit it applies (item 19).
  booking_id      bigint references public.measuring_bookings (id) on delete set null,
  archived_at     timestamptz,
  archived_by     text,
  -- The order it became (Converted to Order -- later).
  order_id        text,
  created_by      text not null,
  created_by_name text not null,
  created_at      timestamptz not null default now(),
  -- A deleted draft: the number's record stays (never reused), its content goes.
  deleted_at      timestamptz,
  deleted_by      text,
  deleted_by_name text,
  constraint estimates_archived check ((archived_at is null) = (archived_by is null)),
  constraint estimates_deleted check ((deleted_at is null) = (deleted_by is null) and (deleted_at is null) = (deleted_by_name is null))
);
create index if not exists estimates_job_idx on public.estimates (job_id) where job_id is not null;

create table if not exists public.estimate_revisions (
  id               bigint generated always as identity primary key,
  number           integer not null references public.estimates (number) on delete cascade,
  revision         integer not null default 0 check (revision between 0 and 99),
  status           text not null default 'draft' check (status in ('draft', 'sent', 'approved', 'declined')),
  doc              jsonb not null,
  -- The totals, by lib/estimateMath on the server -- never the browser's.
  subtotal_cents   bigint not null default 0,
  discount_cents   bigint not null default 0,
  delivery_cents   bigint not null default 0,
  tax_cents        bigint not null default 0,
  credit_cents     bigint not null default 0,
  total_cents      bigint not null default 0,
  -- The list's columns: copied from `doc` by estimate_revisions_list_columns.
  customer_name    text not null default '',
  customer_email   text not null default '',
  customer_phone   text not null default '',
  estimate_date    date,
  valid_until      date,
  prepared_by      text not null default '',
  version          integer not null default 1 check (version >= 1),
  -- One editor at a time: the lease (estimate_lease), judged by the database's clock.
  lease_holder      text,
  lease_holder_name text,
  lease_since       timestamptz,
  lease_until       timestamptz,
  saved_by         text,
  saved_by_name    text,
  saved_at         timestamptz not null default now(),
  sent_at          timestamptz,
  sent_by          text,
  sent_by_name     text,
  decided_at       timestamptz,
  decided_by       text,
  decided_by_name  text,
  pdf_path         text,
  pdf_sha256       text,
  created_at       timestamptz not null default now(),
  constraint estimate_revisions_number_revision unique (number, revision),
  constraint estimate_revisions_doc_valid check (public.estimate_doc_problem(doc) is null),
  constraint estimate_revisions_totals check (
    subtotal_cents >= 0 and discount_cents >= 0 and delivery_cents >= 0 and tax_cents >= 0 and credit_cents >= 0
    and total_cents >= 0 and discount_cents <= subtotal_cents
    and total_cents = subtotal_cents - discount_cents + delivery_cents + tax_cents - credit_cents),
  constraint estimate_revisions_lease check (
    (lease_holder is null) = (lease_until is null) and (lease_holder is null) = (lease_since is null)
    and (lease_holder is null) = (lease_holder_name is null))
);

create or replace function public.estimate_revisions_list_columns() returns trigger
language plpgsql set search_path to '' as $$
begin
  new.customer_name  := coalesce(new.doc->'customer'->>'name', '');
  new.customer_email := lower(coalesce(new.doc->'customer'->>'email', ''));
  new.customer_phone := coalesce(new.doc->'customer'->>'phone', '');
  new.estimate_date  := case when public.estimate_j_date(new.doc->'date') then (new.doc->>'date')::date end;
  new.valid_until    := case when public.estimate_j_date(new.doc->'valid_until') then (new.doc->>'valid_until')::date end;
  new.prepared_by    := coalesce(new.doc->'prepared_by'->>'name', '');
  return new;
end $$;
drop trigger if exists estimate_revisions_list_columns on public.estimate_revisions;
create trigger estimate_revisions_list_columns before insert or update of doc on public.estimate_revisions
  for each row execute function public.estimate_revisions_list_columns();

create table if not exists public.estimate_events (
  id        bigint generated always as identity primary key,
  number    integer not null references public.estimates (number) on delete cascade,
  revision  integer,
  event     text not null,
  by_id     text,
  by_name   text not null default '',
  at        timestamptz not null default now(),
  detail    jsonb not null default '{}'::jsonb
);
create index if not exists estimate_events_number_idx on public.estimate_events (number, id);

create table if not exists public.estimate_promotions (
  id              bigint generated always as identity primary key,
  name            text not null check (length(trim(name)) between 1 and 120),
  percent_bp      integer not null check (percent_bp between 1 and 10000),   -- 500 = 5.00%
  minimum_cents   bigint not null default 0 check (minimum_cents >= 0),
  eligible_lines  text[] not null default '{select,jk,hci}'
                  check (eligible_lines <@ array['select', 'jk', 'hci', 'other']::text[]),
  first_time_only boolean not null default false,
  starts_on       date,
  -- The last moment it runs; an estimate dated on or before that day, in Arizona, gets it.
  ends_at         timestamptz,
  active          boolean not null default true,
  updated_by      text,
  updated_at      timestamptz not null default now()
);
-- The website's first-order offer (the brand guide; §6.24 point 5): 5% of
-- Select, J&K and HCI cabinetry, $5,000 or more of it, first-time customers, to
-- March 31, 2027, 11:59 p.m. Arizona (UTC-7, no daylight saving). Named so the
-- page reads "Valid until March 31, 2027, when the first-order offer ends."
-- Only into an empty table.
insert into public.estimate_promotions (name, percent_bp, minimum_cents, eligible_lines, first_time_only, starts_on, ends_at)
select 'First-order offer', 500, 500000, '{select,jk,hci}', true, null, '2027-03-31 23:59:59-07'
 where not exists (select 1 from public.estimate_promotions);

create table if not exists public.estimate_tax_rates (
  id         bigint generated always as identity primary key,
  name       text not null unique check (length(trim(name)) between 1 and 120),
  rate_milli integer not null check (rate_milli between 0 and 30000),   -- 8950 = 8.950%
  active     boolean not null default true,
  updated_by text,
  updated_at timestamptz not null default now()
);
-- The store's own rate as OPERATIONS records it (the costs table: AZ state 5.60%
-- + county 1.10% + Queen Creek 2.25% = 8.95%). The mockup's 8.7% was its sample.
-- The accountant confirms before live use (the switch below stays off).
insert into public.estimate_tax_rates (name, rate_milli)
select 'Queen Creek, AZ', 8950 where not exists (select 1 from public.estimate_tax_rates);

create table if not exists public.estimate_settings (
  id                    integer primary key default 1 check (id = 1),
  -- The mockup's rule: every category taxed, delivery not, the discount taken
  -- off before tax, the measuring credit after it.
  taxable_categories    text[] not null default '{cabinets,hardware,molding,panels,accessories,other}'
                        check (taxable_categories <@ array['cabinets', 'hardware', 'molding', 'panels', 'accessories', 'other']::text[]),
  delivery_taxed        boolean not null default false,
  discount_before_tax   boolean not null default true,
  credit_before_tax     boolean not null default false,
  default_tax_rate_id   bigint references public.estimate_tax_rates (id) on delete set null,
  -- Until the accountant confirms the taxable parts, nothing is sent or marked
  -- sent (§6.24 point 6; part 1b holds Send and Mark as Sent to it).
  accountant_confirmed  boolean not null default false,
  confirmed_by          text,
  confirmed_at          timestamptz,
  next_step_default     text not null default '' check (length(next_step_default) <= 4000),
  valid_days_default    integer not null default 30 check (valid_days_default between 1 and 365),
  -- The measuring credit, as the store's MEASURE149: $149, $2,500 or more, 60 days.
  measuring_credit_cents     integer not null default 14900 check (measuring_credit_cents >= 0),
  measuring_credit_min_cents bigint not null default 250000 check (measuring_credit_min_cents >= 0),
  measuring_credit_days      integer not null default 60 check (measuring_credit_days between 1 and 365),
  updated_by            text,
  updated_at            timestamptz not null default now(),
  constraint estimate_settings_confirmed check (accountant_confirmed = false or (confirmed_by is not null and confirmed_at is not null))
);
insert into public.estimate_settings (id, default_tax_rate_id, next_step_default)
select 1, (select id from public.estimate_tax_rates order by id limit 1),
  'Reply to this email to approve the estimate or ask for changes. We confirm your final layout and sizes with you, then place your order.'
 where not exists (select 1 from public.estimate_settings);

-- ── The writes ─────────────────────────────────────────────────────────────
-- The lease: free, lapsed, or the caller's own -> the caller's, for two minutes.
-- Another's, live -> refused with who and since when, unless p_take (Take over,
-- recorded). Judged by THIS clock, never the app's (item 7a's lesson).
create or replace function public.estimate_lease(p_number integer, p_revision integer, p_by text, p_by_name text, p_take boolean default false)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype; taken_from text;
begin
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  if rev.lease_holder is not null and rev.lease_holder <> p_by and rev.lease_until > now() then
    if not p_take then
      return jsonb_build_object('ok', false, 'reason', 'held', 'holder', rev.lease_holder, 'holder_name', rev.lease_holder_name,
        'since', rev.lease_since, 'version', rev.version);
    end if;
    taken_from := rev.lease_holder_name;
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (p_number, p_revision, 'taken_over', p_by, p_by_name, jsonb_build_object('from', rev.lease_holder_name, 'from_id', rev.lease_holder));
  end if;
  update public.estimate_revisions set
    lease_holder = p_by, lease_holder_name = p_by_name,
    lease_since = case when lease_holder = p_by and lease_until > now() then lease_since else now() end,
    lease_until = now() + interval '2 minutes'
   where id = rev.id
  returning * into rev;
  return jsonb_build_object('ok', true, 'since', rev.lease_since, 'until', rev.lease_until, 'version', rev.version,
    'taken_from', taken_from);
end $$;

create or replace function public.estimate_release(p_number integer, p_revision integer, p_by text)
returns jsonb language plpgsql set search_path to '' as $$
declare n integer;
begin
  update public.estimate_revisions set lease_holder = null, lease_holder_name = null, lease_since = null, lease_until = null
   where number = p_number and revision = p_revision and lease_holder = p_by;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'released', n > 0);
end $$;

-- What stops booking p_booking's credit going on estimate p_ref ('JK-EST-1042';
-- NULL for one not yet numbered), or NULL. Locks the booking; changes nothing.
create or replace function public.estimate_credit_problem(p_booking bigint, p_ref text)
returns text language plpgsql set search_path to '' as $$
declare b public.measuring_bookings%rowtype;
begin
  select * into b from public.measuring_bookings where id = p_booking for update;
  if not found then return 'credit_no_booking'; end if;
  if b.credit_order_id is not null then return 'credit_used_on_order'; end if;
  if b.credit_estimate_number is not null and b.credit_estimate_number is distinct from p_ref then return 'credit_on_estimate'; end if;
  if b.cancelled_at is not null then return 'credit_booking_cancelled'; end if;
  return null;
end $$;

-- The booking's credit follows the document: claimed for this estimate when it
-- applies one, every other claim of this estimate's let go. Checked first, so a
-- refusal changes nothing.
create or replace function public.estimate_claim_credit(p_number integer, p_booking bigint)
returns text language plpgsql set search_path to '' as $$
declare ref text := 'JK-EST-' || p_number; problem text;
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
end $$;

-- The booking a document applies the credit of, or NULL.
create or replace function public.estimate_doc_booking(p_doc jsonb)
returns bigint language sql immutable set search_path to '' as $$
  select case when (p_doc->'measuring'->'apply_credit') = 'true'::jsonb
              then (p_doc->'measuring'->>'booking_id')::bigint end;
$$;

-- A new estimate: its number, revision 0 a draft, the lease the maker's. A
-- refusal is decided BEFORE the number is taken, so none is spent on it.
create or replace function public.estimate_create(p_doc jsonb, p_totals jsonb, p_by text, p_by_name text, p_job text,
    p_detail jsonb default '{}'::jsonb)
returns jsonb language plpgsql set search_path to '' as $$
declare n integer; problem text; booking bigint;
begin
  problem := public.estimate_doc_problem(p_doc);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_doc', 'problem', problem); end if;
  problem := public.estimate_totals_problem(p_totals);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_totals', 'problem', problem); end if;
  if p_job is not null and not exists (select 1 from public.orders where id = p_job) then
    return jsonb_build_object('ok', false, 'reason', 'no_job'); end if;
  booking := public.estimate_doc_booking(p_doc);
  if booking is not null then
    problem := public.estimate_credit_problem(booking, null);
    if problem is not null then return jsonb_build_object('ok', false, 'reason', problem); end if;
  end if;
  n := nextval('public.estimate_number_seq');
  insert into public.estimates (number, job_id, created_by, created_by_name) values (n, p_job, p_by, p_by_name);
  insert into public.estimate_revisions (number, revision, doc, subtotal_cents, discount_cents, delivery_cents, tax_cents, credit_cents, total_cents,
      saved_by, saved_by_name, lease_holder, lease_holder_name, lease_since, lease_until)
  values (n, 0, p_doc, (p_totals->>'subtotal')::bigint, (p_totals->>'discount')::bigint, (p_totals->>'delivery')::bigint,
      (p_totals->>'tax')::bigint, (p_totals->>'credit')::bigint, (p_totals->>'total')::bigint,
      p_by, p_by_name, p_by, p_by_name, now(), now() + interval '2 minutes');
  if booking is not null then
    problem := public.estimate_claim_credit(n, booking);
    if problem is not null then raise exception 'estimate_create: the credit changed under its lock: %', problem; end if;
  end if;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (n, 0, 'made', p_by, p_by_name, coalesce(p_detail, '{}'::jsonb)
          || case when p_job is null then '{}'::jsonb else jsonb_build_object('job', p_job) end);
  return jsonb_build_object('ok', true, 'number', n, 'version', 1);
end $$;

-- A save: a draft, the caller's live lease, the version it started from.
-- Refused, it changes nothing and says why -- a conflict with the newer save.
create or replace function public.estimate_save(p_number integer, p_revision integer, p_base_version integer, p_doc jsonb, p_totals jsonb,
    p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype; problem text;
begin
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  if rev.lease_holder is distinct from p_by or rev.lease_until <= now() then
    return jsonb_build_object('ok', false, 'reason', 'lease', 'holder', rev.lease_holder, 'holder_name', rev.lease_holder_name,
      'live', coalesce(rev.lease_until > now(), false), 'since', rev.lease_since);
  end if;
  if rev.version <> p_base_version then
    return jsonb_build_object('ok', false, 'reason', 'conflict', 'version', rev.version, 'saved_by_name', rev.saved_by_name,
      'saved_at', rev.saved_at, 'doc', rev.doc);
  end if;
  problem := public.estimate_doc_problem(p_doc);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_doc', 'problem', problem); end if;
  problem := public.estimate_totals_problem(p_totals);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_totals', 'problem', problem); end if;
  problem := public.estimate_claim_credit(p_number, public.estimate_doc_booking(p_doc));
  if problem is not null then return jsonb_build_object('ok', false, 'reason', problem); end if;
  update public.estimate_revisions set doc = p_doc,
    subtotal_cents = (p_totals->>'subtotal')::bigint, discount_cents = (p_totals->>'discount')::bigint,
    delivery_cents = (p_totals->>'delivery')::bigint, tax_cents = (p_totals->>'tax')::bigint,
    credit_cents = (p_totals->>'credit')::bigint, total_cents = (p_totals->>'total')::bigint,
    version = version + 1, saved_by = p_by, saved_by_name = p_by_name, saved_at = now(),
    lease_until = now() + interval '2 minutes'
   where id = rev.id
  returning * into rev;
  return jsonb_build_object('ok', true, 'version', rev.version, 'saved_at', rev.saved_at);
end $$;

-- Link an estimate to a custom job, or unlink it (p_job NULL). Recorded.
create or replace function public.estimate_link(p_number integer, p_job text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_job is not null and not exists (select 1 from public.orders where id = p_job) then
    return jsonb_build_object('ok', false, 'reason', 'no_job'); end if;
  if e.job_id is not distinct from p_job then return jsonb_build_object('ok', true, 'changed', false); end if;
  update public.estimates set job_id = p_job where number = p_number;
  insert into public.estimate_events (number, event, by_id, by_name, detail)
  values (p_number, case when p_job is null then 'unlinked' else 'linked' end, p_by, p_by_name,
          jsonb_build_object('job', p_job, 'was', e.job_id));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- Delete a draft (a Manager's; the route checks): its credit let go. The only
-- revision -> the number's record stays, marked deleted, its content gone; a
-- later revision (part 1b) -> that revision goes, the one before stands.
create or replace function public.estimate_delete_draft(p_number integer, p_revision integer, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype; others integer;
begin
  perform 1 from public.estimates where number = p_number for update;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  if rev.lease_holder is not null and rev.lease_holder <> p_by and rev.lease_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'held', 'holder_name', rev.lease_holder_name, 'since', rev.lease_since);
  end if;
  select count(*) into others from public.estimate_revisions where number = p_number and revision <> p_revision;
  delete from public.estimate_revisions where id = rev.id;
  if others = 0 then
    perform public.estimate_claim_credit(p_number, null);
    update public.estimates set deleted_at = now(), deleted_by = p_by, deleted_by_name = p_by_name where number = p_number;
  end if;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, case when others = 0 then 'deleted' else 'draft_deleted' end, p_by, p_by_name,
          jsonb_build_object('total_cents', rev.total_cents, 'customer', rev.customer_name));
  return jsonb_build_object('ok', true, 'estimate_deleted', others = 0);
end $$;

-- ── Row level security and grants (the house pattern) ─────────────────────
alter table public.estimates enable row level security;
alter table public.estimate_revisions enable row level security;
alter table public.estimate_events enable row level security;
alter table public.estimate_promotions enable row level security;
alter table public.estimate_tax_rates enable row level security;
alter table public.estimate_settings enable row level security;

revoke all on public.estimates, public.estimate_revisions, public.estimate_events,
  public.estimate_promotions, public.estimate_tax_rates, public.estimate_settings from anon, authenticated;
grant select, insert, update, delete on public.estimates, public.estimate_revisions, public.estimate_events,
  public.estimate_promotions, public.estimate_tax_rates, public.estimate_settings to service_role;
revoke all on sequence public.estimate_number_seq from anon, authenticated;
grant usage, select on sequence public.estimate_number_seq to service_role;

revoke all on function
  public.estimate_j_whole(jsonb, numeric, numeric), public.estimate_j_text(jsonb, integer), public.estimate_j_in(jsonb, text[]),
  public.estimate_j_bool(jsonb), public.estimate_j_date(jsonb), public.estimate_j_strings(jsonb, integer, integer),
  public.estimate_j_null(jsonb), public.estimate_j_subset(jsonb, text[]),
  public.estimate_doc_problem(jsonb), public.estimate_totals_problem(jsonb), public.estimate_doc_booking(jsonb),
  public.estimate_revisions_list_columns(),
  public.estimate_lease(integer, integer, text, text, boolean), public.estimate_release(integer, integer, text),
  public.estimate_credit_problem(bigint, text), public.estimate_claim_credit(integer, bigint),
  public.estimate_create(jsonb, jsonb, text, text, text, jsonb),
  public.estimate_save(integer, integer, integer, jsonb, jsonb, text, text),
  public.estimate_link(integer, text, text, text),
  public.estimate_delete_draft(integer, integer, text, text)
  from public, anon, authenticated;
-- ⚠ THE VALIDATORS TOO: a role without EXECUTE on a CHECK's function cannot write
-- ANY row of the table (the specs' lesson, OMS-STATE §3).
grant execute on function
  public.estimate_j_whole(jsonb, numeric, numeric), public.estimate_j_text(jsonb, integer), public.estimate_j_in(jsonb, text[]),
  public.estimate_j_bool(jsonb), public.estimate_j_date(jsonb), public.estimate_j_strings(jsonb, integer, integer),
  public.estimate_j_null(jsonb), public.estimate_j_subset(jsonb, text[]),
  public.estimate_doc_problem(jsonb), public.estimate_totals_problem(jsonb), public.estimate_doc_booking(jsonb),
  public.estimate_lease(integer, integer, text, text, boolean), public.estimate_release(integer, integer, text),
  public.estimate_credit_problem(bigint, text), public.estimate_claim_credit(integer, bigint),
  public.estimate_create(jsonb, jsonb, text, text, text, jsonb),
  public.estimate_save(integer, integer, integer, jsonb, jsonb, text, text),
  public.estimate_link(integer, text, text, text),
  public.estimate_delete_draft(integer, integer, text, text)
  to service_role;

commit;

select json_build_object(
  'access', (select coalesce(json_agg(json_build_object('id', id, 'name', name, 'access', estimates_access) order by name), '[]')
               from public.team_members where estimates_access is not null),
  'next_number', (select case when is_called then last_value + 1 else last_value end from public.estimate_number_seq),
  'tables', (select json_agg(c.relname::text order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'estimate%'),
  'rls', (select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'estimate%'),
  'policies', (select count(*) from pg_policies where schemaname = 'public' and tablename like 'estimate%'),
  'promotions', (select json_agg(json_build_object('name', name, 'percent_bp', percent_bp, 'minimum_cents', minimum_cents,
                   'lines', eligible_lines, 'first_time_only', first_time_only, 'ends_at', ends_at) order by id) from public.estimate_promotions),
  'tax_rates', (select json_agg(json_build_object('name', name, 'rate_milli', rate_milli) order by id) from public.estimate_tax_rates),
  'settings', (select json_build_object('accountant_confirmed', accountant_confirmed, 'taxable', taxable_categories,
                   'delivery_taxed', delivery_taxed, 'discount_before_tax', discount_before_tax, 'credit_before_tax', credit_before_tax,
                   'default_rate', (select name from public.estimate_tax_rates t where t.id = s.default_tax_rate_id))
               from public.estimate_settings s),
  'service_role_can', (select json_build_object(
      'write_revisions', has_table_privilege('service_role', 'public.estimate_revisions', 'INSERT'),
      'save', has_function_privilege('service_role', 'public.estimate_save(integer, integer, integer, jsonb, jsonb, text, text)', 'EXECUTE'),
      'validate', has_function_privilege('service_role', 'public.estimate_j_whole(jsonb, numeric, numeric)', 'EXECUTE'))),
  'browser_can', (select json_build_object(
      'read', has_table_privilege('authenticated', 'public.estimate_revisions', 'SELECT'),
      'save', has_function_privilege('authenticated', 'public.estimate_save(integer, integer, integer, jsonb, jsonb, text, text)', 'EXECUTE'),
      'anon_save', has_function_privilege('anon', 'public.estimate_save(integer, integer, integer, jsonb, jsonb, text, text)', 'EXECUTE')))
) as after_migration;
-- Expect: access -- Garrett Battles (1) and Jackie Martin (member-1776815848028),
-- manager; next_number 1001; the six tables; rls true; policies 0; one promotion
-- (First-order offer, 500, 500000, select/jk/hci, first-time, ends
-- 2027-04-01 06:59:59+00); one tax rate (Queen Creek, AZ, 8950); settings
-- accountant_confirmed false, all six taxable, delivery_taxed false,
-- discount_before_tax true, credit_before_tax false, default_rate Queen Creek, AZ;
-- service_role_can all true; browser_can all false.
