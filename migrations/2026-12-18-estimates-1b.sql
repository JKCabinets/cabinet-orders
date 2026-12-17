-- 2026-12-18  Estimates, part 1b (item 18; the design: SESSION-HANDOFF-2026-11-06.md
-- §6.28, which revises §6.23 and §6.24 to Garrett's notes and 12-page mockup).
--
-- What this changes:
--   estimate_promotions   the words an offer prints as (`label`), whether its
--                         percent is the customer's trade tier (`tier`), what it
--                         counts (`counts`: the Cabinets, or every category),
--                         who may have it (`customers`: all, retail, trade), and
--                         whether it combines with other offers (`combinable`,
--                         off). The First-order offer becomes RETAIL ONLY
--                         ("Trade customers don't get the 5% off first order
--                         discount"); the Trade discount is added -- the
--                         customer's tier (Trade 5% or Trade 10%, from Shopify)
--                         of qualifying cabinetry, trade accounts only.
--   the document          version 2 accepted beside version 1
--                         (estimate_doc_problem: a v1 document by 1a's rule, a
--                         v2 by its own), so the live 1a works until the deploy;
--                         the promotion and the measuring credit together are no
--                         longer refused ("follow the mockup, so the credit
--                         always stacks with promotions").
--   the credit's claim    held by the estimate NUMBER while any standing
--                         revision applies it: the draft's booking, else the
--                         latest issued revision's -- a sent revision keeps its
--                         claim even if a later draft drops the credit.
--   the statuses          Mark as sent (the revision frozen, its PDF's path and
--                         sha256 kept), approve / decline (and back to sent),
--                         archive / restore, revise (the next revision, a
--                         draft); a TRIGGER freezes an issued revision -- its
--                         document, totals, PDF and dates -- whoever writes, and
--                         refuses its deletion.
--   a blank discarded     an estimate made at New and left untouched by its
--                         maker is discarded -- its number never comes back.
--   events                the credit applied or removed; sent; decided;
--                         archived; restored; revised; discarded.
--   the bucket            `estimate-pdfs`, private: the kept PDFs (⚠ like every
--                         stored file, in no backup -- §4 item 14).
--   the accountant's      columns LEFT and no longer read (1b): dropping them
--   switch                would break the live 1a between this file and the
--                         deploy.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. Idempotent and DROP-free; the LAST statement is
-- the check. In Supabase's SQL editor, "Run without RLS": the file keeps RLS
-- on every table itself.

begin;

-- ── The offers ─────────────────────────────────────────────────────────────
alter table public.estimate_promotions add column if not exists label text not null default '' check (length(label) <= 120);
alter table public.estimate_promotions add column if not exists tier boolean not null default false;
alter table public.estimate_promotions add column if not exists counts text not null default 'cabinets' check (counts in ('cabinets', 'all'));
alter table public.estimate_promotions add column if not exists customers text not null default 'all' check (customers in ('all', 'retail', 'trade'));
alter table public.estimate_promotions add column if not exists combinable boolean not null default false;
comment on column public.estimate_promotions.tier is
  'The percent is the customer''s trade tier (Trade 5% / Trade 10%, from Shopify), not percent_bp (2026-12-17, 1b).';

-- The First-order offer, retail only, printed "First order" -- once: a
-- Manager's later change is never undone by a rerun.
update public.estimate_promotions set customers = 'retail', label = 'First order'
 where name = 'First-order offer' and customers = 'all' and label = '';
-- The Trade discount: the tier, of qualifying cabinetry, trade accounts only
-- (Garrett, 2026-12-17: "Covers cabinets only for now"). Once.
insert into public.estimate_promotions (name, label, percent_bp, tier, minimum_cents, eligible_lines, counts, customers,
    first_time_only, combinable, starts_on, ends_at, active)
select 'Trade account discount', 'Trade account', 1000, true, 0, '{select,jk,hci}', 'cabinets', 'trade', false, false, null, null, true
 where not exists (select 1 from public.estimate_promotions where tier);

comment on column public.estimate_settings.accountant_confirmed is
  'RETIRED 2026-12-17 (item 18 part 1b; Garrett: remove the accountant confirmation entirely): no longer read. Kept so 1a ran until the 1b deploy.';

-- ── The document: version 1 (1a's rule) ────────────────────────────────────
create or replace function public.estimate_doc_problem_v1(d jsonb) returns text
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
  -- (1b, 2026-12-17: the credit stacks with the offers -- "the promotion and the
  -- measuring credit together" is no longer refused.)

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


-- ── The document: version 2 ────────────────────────────────────────────────
-- lib/estimateDoc.ts writes it (§6.28). The same caps as version 1.
create or replace function public.estimate_doc_problem_v2(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
declare
  r jsonb; f jsonb; c jsonb; l jsonb; s jsonb; p jsonb; k text; i int; lines_total int := 0; n_promos int; n_combine int;
  kinds constant text[] := array['cabinets', 'hardware', 'molding', 'panels', 'accessories', 'other'];
  brands constant text[] := array['select', 'jk', 'hci', 'other'];
  makers constant text[] := array['', 'select', 'jk', 'hci', 'waypoint', 'superior', 'primary', 'canyon', 'other'];
  money_max constant numeric := 100000000000;   -- $1,000,000,000.00
  unit_max constant numeric := 1000000000;       -- $10,000,000.00
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') is distinct from '2'::jsonb then return 'v must be 2'; end if;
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
  -- Retail or trade: Shopify's answer, a Manager's, or not known.
  s := d->'customer'->'kind';
  if jsonb_typeof(s) is distinct from 'object' or not public.estimate_j_in(s->'source', array['shopify', 'manager', 'unknown'])
     or not (public.estimate_j_null(s->'trade') or public.estimate_j_bool(s->'trade'))
     or not (public.estimate_j_null(s->'tier_bp') or public.estimate_j_whole(s->'tier_bp', 1, 10000))
     or not public.estimate_j_text(s->'tier_name', 120) or not public.estimate_j_text(s->'company', 500)
     or not (public.estimate_j_null(s->'checked_at') or public.estimate_j_text(s->'checked_at', 40))
     or not public.estimate_j_text(s->'looked_up', 500) or not public.estimate_j_text(s->'reason', 500)
     or not public.estimate_j_text(s->'by', 120) then return 'customer.kind'; end if;
  foreach k in array array['customer_notes', 'internal_notes', 'next_step'] loop
    if not public.estimate_j_text(d->k, 4000) then return k; end if;
  end loop;
  if not public.estimate_j_text(d->'included', 1000) then return 'included'; end if;
  if not public.estimate_j_text(d->'not_included', 1000) then return 'not_included'; end if;
  if not public.estimate_j_in(d->'view', array['summary', 'rooms', 'itemized']) then return 'view'; end if;

  if jsonb_typeof(d->'delivery') is distinct from 'object'
     or not public.estimate_j_in(d->'delivery'->'mode', array['included', 'priced', 'pending'])
     or not public.estimate_j_whole(d->'delivery'->'cents', 0, unit_max) then return 'delivery'; end if;

  -- The offers: promotions (one, or several that all combine), or a Manager's own.
  s := d->'discounts';
  if jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(s->'promotions') is distinct from 'array'
     or jsonb_array_length(s->'promotions') > 5 then return 'discounts'; end if;
  n_promos := jsonb_array_length(s->'promotions'); n_combine := 0;
  for p in select x from jsonb_array_elements(s->'promotions') as t(x) loop
    if jsonb_typeof(p) is distinct from 'object' or not (
         public.estimate_j_whole(p->'promotion_id', 1, 9223372036854775807) and public.estimate_j_text(p->'name', 120)
         and public.estimate_j_text(p->'label', 120) and public.estimate_j_whole(p->'percent_bp', 0, 10000)
         and public.estimate_j_bool(p->'tier') and public.estimate_j_whole(p->'minimum_cents', 0, money_max)
         and public.estimate_j_subset(p->'eligible_lines', brands)
         and public.estimate_j_in(p->'counts', array['cabinets', 'all']) and public.estimate_j_in(p->'customers', array['all', 'retail', 'trade'])
         and public.estimate_j_bool(p->'first_time_only') and public.estimate_j_bool(p->'combinable')
         and public.estimate_j_bool(p->'first_time_confirmed') and public.estimate_j_bool(p->'active')
         and (public.estimate_j_null(p->'starts_on') or public.estimate_j_date(p->'starts_on'))
         and (public.estimate_j_null(p->'ends_on') or public.estimate_j_date(p->'ends_on'))) then
      return 'discounts (a promotion)'; end if;
    if (p->'combinable') = 'true'::jsonb then n_combine := n_combine + 1; end if;
  end loop;
  if n_promos > 1 and n_combine < n_promos then return 'discounts: a promotion that does not combine, with another'; end if;
  if not public.estimate_j_null(s->'manual') then
    if jsonb_typeof(s->'manual') is distinct from 'object' or not public.estimate_j_text(s->'manual'->'label', 120)
       or length(trim(s->'manual'->>'label')) = 0 or not public.estimate_j_whole(s->'manual'->'percent_bp', 1, 10000) then
      return 'discounts (its own)'; end if;
    if n_promos > 0 then return 'discounts: its own with a promotion'; end if;
  end if;

  s := d->'tax';
  if jsonb_typeof(s) is distinct from 'object' or not public.estimate_j_bool(s->'exempt')
     or not public.estimate_j_text(s->'exempt_reason', 300)
     or not (public.estimate_j_null(s->'rate_id') or public.estimate_j_whole(s->'rate_id', 1, 9223372036854775807))
     or not public.estimate_j_text(s->'rate_name', 120) or not public.estimate_j_whole(s->'rate_milli', 0, 30000)
     or not public.estimate_j_subset(s->'taxable_categories', kinds)
     or not public.estimate_j_bool(s->'delivery_taxed') or not public.estimate_j_bool(s->'discount_before_tax')
     or not public.estimate_j_bool(s->'credit_before_tax') then return 'tax'; end if;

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

  if jsonb_typeof(d->'rooms') is distinct from 'array' or jsonb_array_length(d->'rooms') > 30 then return 'rooms'; end if;
  i := 0;
  for r in select x from jsonb_array_elements(d->'rooms') as t(x) loop
    i := i + 1;
    if jsonb_typeof(r) is distinct from 'object' or not public.estimate_j_text(r->'id', 40) or not public.estimate_j_text(r->'name', 120) then
      return 'room ' || i; end if;
    if jsonb_typeof(r->'finishes') is distinct from 'array' or jsonb_array_length(r->'finishes') > 20 then return 'room ' || i || ' finishes'; end if;
    for f in select x from jsonb_array_elements(r->'finishes') as t(x) loop
      if jsonb_typeof(f) is distinct from 'object' or not public.estimate_j_text(f->'id', 40)
         or not public.estimate_j_text(f->'applies_to', 120) or not public.estimate_j_in(f->'maker', makers)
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

-- What is wrong with an estimate document of either version, or NULL. The
-- CHECK on estimate_revisions.doc calls this, so both shapes stay valid.
create or replace function public.estimate_doc_problem(d jsonb) returns text
language plpgsql immutable set search_path to '' as $$
begin
  if d is null or jsonb_typeof(d) <> 'object' then return 'not an object'; end if;
  if (d->'v') = '1'::jsonb then return public.estimate_doc_problem_v1(d); end if;
  if (d->'v') = '2'::jsonb then return public.estimate_doc_problem_v2(d); end if;
  return 'v must be 1 or 2';
end $$;

-- ── The credit's claim, held by the standing revisions ─────────────────────
-- The booking whose credit the latest ISSUED revision applies (sent, approved
-- or declined), or NULL: a sent estimate keeps its claim whatever its next
-- draft does.
create or replace function public.estimate_standing_booking(p_number integer) returns bigint
language sql stable set search_path to '' as $$
  select public.estimate_doc_booking(doc) from public.estimate_revisions
   where number = p_number and status <> 'draft' order by revision desc limit 1;
$$;

-- A save (as 1a's), and: the claim follows the draft's booking, else the
-- standing revision's; a draft that applies ANOTHER booking than the one an
-- issued revision applies is refused; the credit applied or removed recorded.
create or replace function public.estimate_save(p_number integer, p_revision integer, p_base_version integer, p_doc jsonb, p_totals jsonb,
    p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype; problem text; booking bigint; standing bigint; was bigint;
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
  booking := public.estimate_doc_booking(p_doc);
  standing := public.estimate_standing_booking(p_number);
  if booking is not null and standing is not null and booking <> standing then
    return jsonb_build_object('ok', false, 'reason', 'credit_on_issued'); end if;
  was := public.estimate_doc_booking(rev.doc);
  problem := public.estimate_claim_credit(p_number, coalesce(booking, standing));
  if problem is not null then return jsonb_build_object('ok', false, 'reason', problem); end if;
  update public.estimate_revisions set doc = p_doc,
    subtotal_cents = (p_totals->>'subtotal')::bigint, discount_cents = (p_totals->>'discount')::bigint,
    delivery_cents = (p_totals->>'delivery')::bigint, tax_cents = (p_totals->>'tax')::bigint,
    credit_cents = (p_totals->>'credit')::bigint, total_cents = (p_totals->>'total')::bigint,
    version = version + 1, saved_by = p_by, saved_by_name = p_by_name, saved_at = now(),
    lease_until = now() + interval '2 minutes'
   where id = rev.id
  returning * into rev;
  if was is distinct from booking then
    insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
    values (p_number, p_revision, case when booking is null then 'credit_removed' else 'credit_applied' end, p_by, p_by_name,
            jsonb_build_object('booking', booking, 'was', was));
  end if;
  return jsonb_build_object('ok', true, 'version', rev.version, 'saved_at', rev.saved_at);
end $$;

-- Delete a draft (a Manager's; the route checks), as 1a's -- and a revision's
-- draft leaves the claim with the standing revision.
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
  perform public.estimate_claim_credit(p_number, case when others = 0 then null else public.estimate_standing_booking(p_number) end);
  if others = 0 then
    update public.estimates set deleted_at = now(), deleted_by = p_by, deleted_by_name = p_by_name where number = p_number;
  end if;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, case when others = 0 then 'deleted' else 'draft_deleted' end, p_by, p_by_name,
          jsonb_build_object('total_cents', rev.total_cents, 'customer', rev.customer_name));
  return jsonb_build_object('ok', true, 'estimate_deleted', others = 0);
end $$;

-- ⚠ A BLANK LEFT UNTOUCHED (§6.28 point 1): made at New, never saved since
-- (version 1), by its maker, its only revision a draft -> discarded; its number
-- is never used again. Anything else is refused (it is kept).
create or replace function public.estimate_discard(p_number integer, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; n integer;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select count(*) into n from public.estimate_revisions where number = p_number;
  select * into rev from public.estimate_revisions where number = p_number and revision = 0 for update;
  if n <> 1 or not found or rev.status <> 'draft' or rev.version <> 1 or e.created_by <> p_by then
    return jsonb_build_object('ok', false, 'reason', 'not_blank'); end if;
  delete from public.estimate_revisions where id = rev.id;
  perform public.estimate_claim_credit(p_number, null);
  update public.estimates set deleted_at = now(), deleted_by = p_by, deleted_by_name = p_by_name where number = p_number;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, 0, 'discarded', p_by, p_by_name, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $$;

-- ── The statuses ───────────────────────────────────────────────────────────
-- Mark as sent (1b) -- and, in 1c, Send: the draft, the caller's or no live
-- lease, the version it was read at; its PDF already kept (the route made and
-- stored it): the revision is SENT, frozen from now on.
create or replace function public.estimate_mark_sent(p_number integer, p_revision integer, p_base_version integer, p_by text, p_by_name text,
    p_pdf_path text, p_pdf_sha256 text, p_how text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype;
begin
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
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

-- Approved, declined -- by hand, on the latest issued revision -- or back to
-- sent (a wrong click undone).
create or replace function public.estimate_decide(p_number integer, p_revision integer, p_status text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype;
begin
  if p_status not in ('approved', 'declined', 'sent') then return jsonb_build_object('ok', false, 'reason', 'bad_status'); end if;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if exists (select 1 from public.estimate_revisions where number = p_number and revision > p_revision) then
    return jsonb_build_object('ok', false, 'reason', 'not_latest'); end if;
  if rev.status = 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_issued'); end if;
  if rev.status = p_status then return jsonb_build_object('ok', true, 'changed', false); end if;
  update public.estimate_revisions set status = p_status,
    decided_at = case when p_status = 'sent' then null else now() end,
    decided_by = case when p_status = 'sent' then null else p_by end,
    decided_by_name = case when p_status = 'sent' then null else p_by_name end
   where id = rev.id;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, case p_status when 'approved' then 'approved' when 'declined' then 'declined' else 'undecided' end,
          p_by, p_by_name, jsonb_build_object('was', rev.status));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- Archive an issued estimate (hidden from the list until asked for), or restore it.
create or replace function public.estimate_archive(p_number integer, p_archive boolean, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; latest text;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select status into latest from public.estimate_revisions where number = p_number order by revision desc limit 1;
  if p_archive and latest = 'draft' then return jsonb_build_object('ok', false, 'reason', 'draft'); end if;
  if (e.archived_at is not null) = p_archive then return jsonb_build_object('ok', true, 'changed', false); end if;
  update public.estimates set archived_at = case when p_archive then now() end, archived_by = case when p_archive then p_by end
   where number = p_number;
  insert into public.estimate_events (number, event, by_id, by_name, detail)
  values (p_number, case when p_archive then 'archived' else 'restored' end, p_by, p_by_name, '{}'::jsonb);
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- Revise: the next revision, a draft, from the latest issued one (the route
-- prepares its document: today's date, the settings as they are); its
-- credit's claim stays the number's. The lease the caller's. An archived
-- estimate is live again.
create or replace function public.estimate_revise(p_number integer, p_doc jsonb, p_totals jsonb, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; latest public.estimate_revisions%rowtype; problem text; booking bigint; standing bigint; n integer;
begin
  select * into e from public.estimates where number = p_number for update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into latest from public.estimate_revisions where number = p_number order by revision desc limit 1 for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if latest.status = 'draft' then return jsonb_build_object('ok', false, 'reason', 'draft_exists', 'revision', latest.revision); end if;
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

-- ⚠ AN ISSUED REVISION IS FROZEN, WHOEVER WRITES (§6.24 point 3): its document,
-- totals, PDF and sending stay as sent; only the decision moves (sent,
-- approved, declined); it is never deleted.
create or replace function public.estimate_revisions_freeze() returns trigger
language plpgsql set search_path to '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then
      raise exception 'estimate % revision % is %: an issued revision is never deleted', old.number, old.revision, old.status using errcode = 'check_violation';
    end if;
    return old;
  end if;
  if old.status = 'draft' then return new; end if;
  if new.status not in ('sent', 'approved', 'declined')
     or (new.number, new.revision, new.doc, new.subtotal_cents, new.discount_cents, new.delivery_cents, new.tax_cents, new.credit_cents,
         new.total_cents, new.version, new.saved_by, new.saved_at, new.sent_at, new.sent_by, new.sent_by_name, new.pdf_path, new.pdf_sha256)
        is distinct from
        (old.number, old.revision, old.doc, old.subtotal_cents, old.discount_cents, old.delivery_cents, old.tax_cents, old.credit_cents,
         old.total_cents, old.version, old.saved_by, old.saved_at, old.sent_at, old.sent_by, old.sent_by_name, old.pdf_path, old.pdf_sha256) then
    raise exception 'estimate % revision % is %: an issued revision is frozen', old.number, old.revision, old.status using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists estimate_revisions_freeze on public.estimate_revisions;
create trigger estimate_revisions_freeze before update or delete on public.estimate_revisions
  for each row execute function public.estimate_revisions_freeze();

-- ── The kept PDFs ──────────────────────────────────────────────────────────
-- Private: no policy, so only the server reads or writes. Production's
-- storage schema; a database without one (the harness) skips it.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('estimate-pdfs', 'estimate-pdfs', false)
    on conflict (id) do nothing;
  end if;
end $$;

-- ── Grants (the house pattern) ─────────────────────────────────────────────
revoke all on function
  public.estimate_doc_problem_v1(jsonb), public.estimate_doc_problem_v2(jsonb), public.estimate_standing_booking(integer),
  public.estimate_discard(integer, text, text),
  public.estimate_mark_sent(integer, integer, integer, text, text, text, text, text),
  public.estimate_decide(integer, integer, text, text, text), public.estimate_archive(integer, boolean, text, text),
  public.estimate_revise(integer, jsonb, jsonb, text, text), public.estimate_revisions_freeze()
  from public, anon, authenticated;
-- ⚠ The validators too: the CHECK's function calls them (OMS-STATE §3).
grant execute on function
  public.estimate_doc_problem_v1(jsonb), public.estimate_doc_problem_v2(jsonb), public.estimate_standing_booking(integer),
  public.estimate_discard(integer, text, text),
  public.estimate_mark_sent(integer, integer, integer, text, text, text, text, text),
  public.estimate_decide(integer, integer, text, text, text), public.estimate_archive(integer, boolean, text, text),
  public.estimate_revise(integer, jsonb, jsonb, text, text)
  to service_role;

commit;

select json_build_object(
  'promotions', (select json_agg(json_build_object('name', name, 'label', label, 'percent_bp', percent_bp, 'tier', tier, 'counts', counts,
                   'customers', customers, 'combinable', combinable, 'first_time_only', first_time_only, 'active', active) order by id)
                 from public.estimate_promotions),
  'documents', (select json_build_object('v1', count(*) filter (where doc->'v' = '1'), 'v2', count(*) filter (where doc->'v' = '2'),
                   'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null)) from public.estimate_revisions),
  'freeze_trigger', (select count(*) from pg_trigger where tgname = 'estimate_revisions_freeze' and not tgisinternal),
  'bucket', (select case when to_regclass('storage.buckets') is null then null
                 else (select json_build_object('public', public) from storage.buckets where id = 'estimate-pdfs') end),
  'service_role_can', (select json_build_object(
      'mark_sent', has_function_privilege('service_role', 'public.estimate_mark_sent(integer, integer, integer, text, text, text, text, text)', 'EXECUTE'),
      'revise', has_function_privilege('service_role', 'public.estimate_revise(integer, jsonb, jsonb, text, text)', 'EXECUTE'),
      'validate_v2', has_function_privilege('service_role', 'public.estimate_doc_problem_v2(jsonb)', 'EXECUTE'))),
  'browser_can', (select json_build_object(
      'mark_sent', has_function_privilege('authenticated', 'public.estimate_mark_sent(integer, integer, integer, text, text, text, text, text)', 'EXECUTE'),
      'anon_revise', has_function_privilege('anon', 'public.estimate_revise(integer, jsonb, jsonb, text, text)', 'EXECUTE')))
) as after_migration;
-- Expect: promotions -- First-order offer (label "First order", 500, tier false,
-- cabinets, retail, not combinable, first-time, active) and Trade account
-- discount (label "Trade account", tier true, cabinets, trade, not combinable,
-- active); documents -- 1a's drafts all v1, none invalid; freeze_trigger 1;
-- bucket {public false}; service_role_can all true;
-- browser_can all false.
