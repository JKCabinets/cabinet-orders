-- 2026-12-16  Measuring bookings, recognised (item 19; the design:
-- SESSION-HANDOFF-2026-11-06.md §6.25).
--
-- An in-home measuring visit is booked and paid in Shopify: ONE order of two
-- lines, the In-Home Measuring Service (product 15487725175084, SKUs MS-2R-M to
-- MS-10R-D) and its Arrival window (product 15487986663724, SKU
-- MA-YYYYMMDD-HHMM). The webhook filed lines by vendor, and both lines carry
-- "JK Cabinets 2 You Services", on no list -- so a booking would have become a
-- Cabinet order at New, with gates it can never meet. From this deploy the
-- webhook recognises a booking (lib/measuring.ts) and keeps it here.
--
-- ⚠ A BOOKING IS STILL A PURCHASE. Its project is saved as every Shopify
-- order's is, so the hourly reconcile, a refund, a cancel and a delete work as
-- they do; `projects.kind = 'measuring'` marks a purchase that is ONLY a
-- booking -- it has no work order, and the Projects page does not list it. A
-- booking bought together with other products keeps kind NULL: its other lines
-- are work as before.
--
-- ⚠ WHERE ITS CREDIT WENT, ONCE. A booking's $149 credit goes to ONE Shopify
-- order that used the code MEASURE149 (credit_order_id, unique) or to ONE
-- estimate (credit_estimate_number, unique; item 18 writes it) -- never both:
-- measuring_bookings_one_credit. That rule is the safeguard against a credit
-- given twice, so it lives here, not in the code.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The new webhook writes these; without them every
-- booking -- and only a booking -- would fail to save, and Shopify would retry
-- it for four hours. The code deployed now never names them.
--
-- Row level security on, with NO policy: nothing but the server (service_role,
-- which bypasses it) reads or writes the bookings; no browser reads them live.
--
-- Idempotent and DROP-free. The LAST statement is the check.

begin;

alter table public.projects add column if not exists kind text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_kind_check') then
    alter table public.projects
      add constraint projects_kind_check check (kind is null or kind = 'measuring');
  end if;
end
$$;

comment on column public.projects.kind is
  'NULL: a purchase with work in it. measuring: a purchase that is ONLY a measuring booking (2026-12-16, item 19) -- no work order; see measuring_bookings.';

create table if not exists public.measuring_bookings (
  id                     bigint generated always as identity primary key,
  shopify_order_id       text not null unique,
  -- The purchase; NULL once Shopify's cancel or delete has removed it.
  project_id             text references public.projects (id) on delete set null,
  -- The purchase's number as staff know it (SHO-1101), kept after it goes.
  order_ref              text not null,
  measuring_line_id      text,
  arrival_line_id        text,
  customer_name          text not null default '',
  -- Lower case: the credit is matched on it.
  customer_email         text not null default '' check (customer_email = lower(customer_email)),
  customer_phone         text not null default '',
  shopify_customer_id    text,
  sku                    text not null default '',
  fee_cents              integer not null default 0 check (fee_cents >= 0),
  rooms                  integer check (rooms is null or rooms between 1 and 99),
  with_design            boolean not null default false,
  appointment_at         timestamptz,
  appointment_label      text not null default '',
  service_address        text not null default '',
  properties             jsonb not null default '[]'::jsonb check (jsonb_typeof(properties) = 'array'),
  payment_status         text,
  booked_at              timestamptz not null,
  measured_at            timestamptz,
  measured_by            text,
  cancelled_at           timestamptz,
  cancelled_how          text check (cancelled_how in ('cancelled', 'deleted')),
  credit_order_id        text,
  credit_order_ref       text,
  credit_used_at         timestamptz,
  credit_estimate_number text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  constraint measuring_bookings_measured check ((measured_at is null) = (measured_by is null)),
  constraint measuring_bookings_cancelled check ((cancelled_at is null) = (cancelled_how is null)),
  constraint measuring_bookings_credit_order check (
    (credit_order_id is null) = (credit_used_at is null) and (credit_order_id is null) = (credit_order_ref is null)),
  constraint measuring_bookings_one_credit check (credit_order_id is null or credit_estimate_number is null)
);

-- One order, or one estimate, takes one booking's credit.
create unique index if not exists measuring_bookings_credit_order_idx
  on public.measuring_bookings (credit_order_id) where credit_order_id is not null;
create unique index if not exists measuring_bookings_credit_estimate_idx
  on public.measuring_bookings (credit_estimate_number) where credit_estimate_number is not null;
create index if not exists measuring_bookings_appointment_idx on public.measuring_bookings (appointment_at);
create index if not exists measuring_bookings_email_idx on public.measuring_bookings (customer_email);
create index if not exists measuring_bookings_customer_idx on public.measuring_bookings (shopify_customer_id);

comment on table public.measuring_bookings is
  'In-home measuring visits booked and paid in Shopify (2026-12-16, item 19), and where each one''s credit went.';

alter table public.measuring_bookings enable row level security;

commit;

select json_build_object(
  'projects_kind', (select json_build_object('type', data_type, 'default', column_default) from information_schema.columns
                     where table_schema = 'public' and table_name = 'projects' and column_name = 'kind'),
  'kinds', (select coalesce(json_object_agg(k, n), '{}') from
             (select coalesce(kind, '(none)') k, count(*) n from public.projects group by 1) t),
  'bookings', (select count(*) from public.measuring_bookings),
  'rules', (select json_agg(conname::text order by conname) from pg_constraint
             where conrelid in ('public.projects'::regclass, 'public.measuring_bookings'::regclass)
               and conname in ('projects_kind_check', 'measuring_bookings_measured', 'measuring_bookings_cancelled',
                               'measuring_bookings_credit_order', 'measuring_bookings_one_credit')),
  'rls', (select relrowsecurity from pg_class where oid = 'public.measuring_bookings'::regclass),
  'policies', (select count(*) from pg_policies where schemaname = 'public' and tablename = 'measuring_bookings'),
  'already_work_orders', (select coalesce(json_agg(distinct o.id), '[]') from public.orders o,
                           jsonb_array_elements(case when jsonb_typeof(o.sku_items) = 'array' then o.sku_items else '[]'::jsonb end) l
                           where l ->> 'sku' ~* '^(MS-[0-9]{1,2}R-[MD]|MA-[0-9]{8}-[0-9]{4})$'),
  'catalogue_lookalikes', (select count(*) from public.shopify_products
                            where sku ~* '^(MS-[0-9]{1,2}R-[MD]|MA-[0-9]{8}-[0-9]{4})$'
                              and coalesce(product_id::text, '') not in ('15487725175084', '15487986663724'))
) as after_migration;
-- Expect: projects_kind text, no default; kinds every purchase "(none)"; bookings 0;
-- the five rules; rls true; policies 0; already_work_orders [] (no booking came
-- before this -- if any is named, stop and say: those need converting first);
-- catalogue_lookalikes 0 (no other product's SKU reads as a booking's).
