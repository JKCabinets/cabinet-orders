-- 2026-12-22  Estimates, part 1d: ONE CUSTOM QUOTE, ONE ESTIMATE NUMBER; a flat
-- discount on the whole estimate (item 18; the design: SESSION-HANDOFF-2026-11-06.md
-- §6.43 points 2 and 5).
--
-- What this changes:
--   estimate_replace      new. The quote has an estimate already: this draft (or, from
--                         New estimate on the quote, one made of its rooms) becomes
--                         the NEXT REVISION of the quote's number. The draft's own
--                         number is let go and never used again; both trails say so.
--                         What it replaces stays for the team: a sent one as it is, an
--                         unsent draft as it was. An ACCEPTED one is canceled in the
--                         same step, its reason required; an archived one is restored.
--                         All of it, or none.
--   estimate_link,        refuse a second number on a quote. The quote's row is held
--   estimate_create       while they look, so two people at once cannot make two.
--   estimate_save, _lease refuse a draft that a later revision has replaced. ⚠ THIS IS
--   _mark_sent,           READ, never stored: a draft with a later revision. Should a
--   _delete_draft         Manager delete the later one, it is the draft again, with
--                         its measuring credit if that is still free.
--   estimate_cancel,      the hold's words only: any of these in the same instant as
--   _decide, _archive     the quote's stage moves no longer stops one of the two.
--   the document's check  version 4 checks a Manager's own discount of the whole
--                         estimate itself: a name, and a flat amount or a percent; a
--                         half-filled one is kept with the draft. (It asked version
--                         3's, which wants a percent of 1 or more.) Every document
--                         that passed before passes now.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The live code goes on as it is, one thing stricter
-- from the moment it is run: linking or making a second estimate on a quote that has
-- one is refused, in plain words, until the deploy asks to replace it.
-- Idempotent; no table, column, row or trigger changes; every function is replaced
-- whole, its arguments the same; the LAST statement is the check. In Supabase's SQL
-- editor, "Run without RLS": the file touches no table's RLS.

begin;

-- ── What the functions ask ─────────────────────────────────────────────────
/** The estimate on a quote, but for one; the newest when it has more. Archived ones count. */
create or replace function public.estimate_of_job(p_job text, p_except integer) returns integer
language sql stable set search_path = '' as $$
  select number from public.estimates where job_id = p_job and deleted_at is null and number is distinct from p_except order by number desc limit 1;
$$;
/** The newest revision after this one; null when it is the latest. A draft with one is "Replaced, never sent". */
create or replace function public.estimate_later_revision(p_number integer, p_revision integer) returns integer
language sql stable set search_path = '' as $$
  select max(revision) from public.estimate_revisions where number = p_number and revision > p_revision;
$$;
/** An estimate as a page showed it, in one line: each revision's status and version, and whether archived. */
create or replace function public.estimate_seen(p_number integer) returns text
language sql stable set search_path = '' as $$
  select coalesce((select string_agg(revision || ':' || status || ':' || version, ',' order by revision) from public.estimate_revisions where number = p_number), '')
         || case when exists (select 1 from public.estimates where number = p_number and archived_at is not null) then ',archived' else '' end;
$$;

-- ── The document: a Manager's own discount ─────────────────────────────────
create or replace function public.estimate_doc_problem_v4(d jsonb)
returns text
language plpgsql immutable set search_path = '' as $$
declare
  p jsonb; m jsonb; r jsonb; f jsonb; c jsonb; l jsonb; g jsonb; k text; q jsonb; mine jsonb; i int; lines_total int := 0; promos jsonb := '[]'::jsonb; seen text[];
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
  -- A Manager's own discount of the whole estimate is version 4's: a name, and a flat
  -- amount or a percent. Half-filled, it is kept with the draft (Before sending holds
  -- it); written before `kind`, it is a percent.
  mine := d->'discounts'->'manual';
  if mine is not null and not public.estimate_j_null(mine) then
    if jsonb_typeof(mine) is distinct from 'object' or not public.estimate_j_text(mine->'label', 120)
       or not public.estimate_j_whole(mine->'percent_bp', 0, 10000)
       or (mine ? 'kind' and not public.estimate_j_in(mine->'kind', array['percent', 'amount']))
       or (mine ? 'cents' and not public.estimate_j_whole(mine->'cents', 0, money_max)) then
      return 'discounts (its own)'; end if;
    if jsonb_array_length(promos) > 0 then return 'discounts: its own with a promotion'; end if;
    d := jsonb_set(d, '{discounts,manual}', 'null'::jsonb);
  end if;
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

-- ── One number for each custom quote ───────────────────────────────────────
create or replace function public.estimate_create(p_doc jsonb, p_totals jsonb, p_by text, p_by_name text, p_job text, p_detail jsonb DEFAULT '{}'::jsonb)
returns jsonb
language plpgsql set search_path = '' as $$
declare n integer; problem text; booking bigint; other integer;
begin
  problem := public.estimate_doc_problem(p_doc);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_doc', 'problem', problem); end if;
  problem := public.estimate_totals_problem(p_totals);
  if problem is not null then return jsonb_build_object('ok', false, 'reason', 'bad_totals', 'problem', problem); end if;
  if p_job is not null then
    -- ⚠ One number for each custom quote: the quote's row is held, so two people at once cannot make two.
    perform 1 from public.orders where id = p_job for no key update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'no_job'); end if;
    other := public.estimate_of_job(p_job, null);
    if other is not null then return jsonb_build_object('ok', false, 'reason', 'job_has_estimate', 'number', other, 'job', p_job); end if;
  end if;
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

create or replace function public.estimate_link(p_number integer, p_job text, p_by text, p_by_name text)
returns jsonb
language plpgsql set search_path = '' as $$
declare e public.estimates%rowtype; acc jsonb; other integer;
begin
  select * into e from public.estimates where number = p_number for no key update;
  if not found or e.deleted_at is not null then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if p_job is not null and not exists (select 1 from public.orders where id = p_job) then
    return jsonb_build_object('ok', false, 'reason', 'no_job'); end if;
  if e.job_id is not distinct from p_job then return jsonb_build_object('ok', true, 'changed', false); end if;
  if e.job_id is not null then
    acc := public.estimate_accepted_other(p_number, null);
    if acc is not null then return jsonb_build_object('ok', false, 'reason', 'accepted_linked', 'number', p_number, 'job', e.job_id, 'accepted', acc); end if;
  end if;
  if p_job is not null then
    -- ⚠ One number for each custom quote (the quote's row held, as in estimate_create): the page asks to replace it.
    perform 1 from public.orders where id = p_job for no key update;
    other := public.estimate_of_job(p_job, p_number);
    if other is not null then return jsonb_build_object('ok', false, 'reason', 'job_has_estimate', 'number', other, 'job', p_job); end if;
  end if;
  update public.estimates set job_id = p_job where number = p_number;
  insert into public.estimate_events (number, event, by_id, by_name, detail)
  values (p_number, case when p_job is null then 'unlinked' else 'linked' end, p_by, p_by_name,
          jsonb_build_object('job', p_job, 'was', e.job_id));
  return jsonb_build_object('ok', true, 'changed', true);
end $$;

-- ── A draft that was replaced does not change ──────────────────────────────
create or replace function public.estimate_lease(p_number integer, p_revision integer, p_by text, p_by_name text, p_take boolean DEFAULT false)
returns jsonb
language plpgsql set search_path = '' as $$
declare rev public.estimate_revisions%rowtype; taken_from text; later integer;
begin
  perform 1 from public.estimates where number = p_number for no key update;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  later := public.estimate_later_revision(p_number, p_revision);
  if later is not null then return jsonb_build_object('ok', false, 'reason', 'replaced', 'number', p_number, 'revision', p_revision, 'by', later); end if;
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

create or replace function public.estimate_save(p_number integer, p_revision integer, p_base_version integer, p_doc jsonb, p_totals jsonb, p_by text, p_by_name text)
returns jsonb
language plpgsql set search_path = '' as $$
declare rev public.estimate_revisions%rowtype; problem text; booking bigint; standing bigint; was bigint; later integer;
begin
  -- The estimate first, then its revision: the order every other writer holds them in.
  perform 1 from public.estimates where number = p_number for no key update;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  later := public.estimate_later_revision(p_number, p_revision);
  if later is not null then return jsonb_build_object('ok', false, 'reason', 'replaced', 'number', p_number, 'revision', p_revision, 'by', later); end if;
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

create or replace function public.estimate_mark_sent(p_number integer, p_revision integer, p_base_version integer, p_by text, p_by_name text, p_pdf_path text, p_pdf_sha256 text, p_how text)
returns jsonb
language plpgsql set search_path = '' as $$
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
  if booking is not null and not exists (select 1 from public.measuring_bookings where id = booking and credit_estimate_number = 'JK-EST-' || p_number) then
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
end $$;

create or replace function public.estimate_delete_draft(p_number integer, p_revision integer, p_by text, p_by_name text)
returns jsonb
language plpgsql set search_path = '' as $$
declare rev public.estimate_revisions%rowtype; others integer; later integer; back public.estimate_revisions%rowtype; again bigint; problem text;
begin
  perform 1 from public.estimates where number = p_number for no key update;
  select * into rev from public.estimate_revisions where number = p_number and revision = p_revision for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if rev.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'not_draft', 'status', rev.status); end if;
  later := public.estimate_later_revision(p_number, p_revision);
  if later is not null then return jsonb_build_object('ok', false, 'reason', 'replaced', 'number', p_number, 'revision', p_revision, 'by', later); end if;
  if rev.lease_holder is not null and rev.lease_holder <> p_by and rev.lease_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'held', 'holder_name', rev.lease_holder_name, 'since', rev.lease_since);
  end if;
  select count(*) into others from public.estimate_revisions where number = p_number and revision <> p_revision;
  delete from public.estimate_revisions where id = rev.id;
  -- ⚠ The draft this one replaced is the draft again, with its own measuring credit -- unless another estimate
  -- took it meanwhile: then the issued revision's stands, and the draft's next save or send says so.
  select * into back from public.estimate_revisions where number = p_number order by revision desc limit 1;
  again := case when back.status = 'draft' then public.estimate_doc_booking(back.doc) end;
  problem := public.estimate_claim_credit(p_number, coalesce(again, public.estimate_standing_booking(p_number)));
  if problem is not null then perform public.estimate_claim_credit(p_number, public.estimate_standing_booking(p_number)); end if;
  if others = 0 then
    update public.estimates set deleted_at = now(), deleted_by = p_by, deleted_by_name = p_by_name where number = p_number;
  end if;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, case when others = 0 then 'deleted' else 'draft_deleted' end, p_by, p_by_name,
          jsonb_build_object('total_cents', rev.total_cents, 'customer', rev.customer_name)
            || case when back.status = 'draft' then jsonb_build_object('back_to', back.revision) else '{}'::jsonb end);
  return jsonb_build_object('ok', true, 'estimate_deleted', others = 0);
end $$;

-- ── A quote's stage moved in the same moment ───────────────────────────────
-- ⚠ Found in proving Replace, and in the live code: canceling an accepted estimate,
-- taking a Mark accepted back to sent, or archiving it, in the same instant as its
-- quote changed stage (or its follow-up was marked done), stopped one of the two with
-- a database error: each waited for the other, and nothing was half done. The hold on
-- the estimate was stronger than it needs to be: it kept out even the stage's own
-- line on the estimate's trail. Only the hold's words are changed in these three, `for
-- no key update`; every writer still waits for the others.
create or replace function public.estimate_decide(p_number integer, p_revision integer, p_status text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare rev public.estimate_revisions%rowtype; acc jsonb;
begin
  if p_status not in ('approved', 'declined', 'sent') then return jsonb_build_object('ok', false, 'reason', 'bad_status'); end if;
  perform 1 from public.estimates where number = p_number for no key update;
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

create or replace function public.estimate_cancel(p_number integer, p_revision integer, p_was text, p_reason text, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype; rev public.estimate_revisions%rowtype; why text := trim(regexp_replace(coalesce(p_reason, ''), '\s+', ' ', 'g'));
begin
  if not exists (select 1 from public.team_members where id = p_by and active and estimates_access in ('estimates', 'manager')) then
    return jsonb_build_object('ok', false, 'reason', 'no_access'); end if;
  if length(why) < 1 or length(why) > 500 then return jsonb_build_object('ok', false, 'reason', 'cancel_reason'); end if;
  select * into e from public.estimates where number = p_number for no key update;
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

create or replace function public.estimate_archive(p_number integer, p_archive boolean, p_by text, p_by_name text)
returns jsonb language plpgsql set search_path to '' as $$
declare e public.estimates%rowtype;
begin
  select * into e from public.estimates where number = p_number for no key update;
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

-- ── Replace ────────────────────────────────────────────────────────────────
/**
 * p_from          the draft that moves (its Original, never sent), or null: a new one,
 *                 made of the quote's rooms (New estimate on the quote);
 * p_base_version  the version of it the page shows;
 * p_doc, p_totals the document to keep: null keeps the draft's own as saved (Link &
 *                 import gives it with the quote's rooms added);
 * p_into, p_seen  the quote's estimate, and how the page showed it (estimate_seen);
 * p_reason        why an ACCEPTED one is canceled; not read otherwise.
 *
 * ⚠ Everything is checked before anything is written; what then still fails is raised,
 * so nothing is half done. Both estimates are held, the lower number first.
 */
create or replace function public.estimate_replace(p_from integer, p_base_version integer, p_doc jsonb, p_totals jsonb,
  p_into integer, p_seen text, p_job text, p_reason text, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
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
    problem := public.estimate_credit_problem(claim, case when holder = 'JK-EST-' || p_from then holder else 'JK-EST-' || p_into end);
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
end $$;

-- ── Grants (the house pattern) ─────────────────────────────────────────────
-- The functions remade keep theirs.
revoke all on function public.estimate_of_job(text, integer), public.estimate_later_revision(integer, integer), public.estimate_seen(integer),
  public.estimate_replace(integer, integer, jsonb, jsonb, integer, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.estimate_of_job(text, integer), public.estimate_later_revision(integer, integer), public.estimate_seen(integer),
  public.estimate_replace(integer, integer, jsonb, jsonb, integer, text, text, text, text, text) to service_role;

commit;

select json_build_object(
  'documents', (select json_build_object('all', count(*), 'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null)) from public.estimate_revisions),
  'quotes_with_two_numbers', (select coalesce(json_agg(x.job_id || ': ' || x.refs order by x.job_id), '[]') from (
      select job_id, string_agg('JK-EST-' || number, ', ' order by number) refs from public.estimates
       where job_id is not null and deleted_at is null group by job_id having count(*) > 1) x),
  'replaced_drafts', (select count(*) from public.estimate_revisions r where r.status = 'draft' and public.estimate_later_revision(r.number, r.revision) is not null),
  'guards', (select json_object_agg(proname, prosrc ~ (case when proname in ('estimate_create', 'estimate_link') then 'job_has_estimate' else 'estimate_later_revision' end) order by proname)
               from pg_proc where pronamespace = 'public'::regnamespace
                and proname in ('estimate_create', 'estimate_link', 'estimate_save', 'estimate_lease', 'estimate_mark_sent', 'estimate_delete_draft')),
  'flat_discount', (select public.estimate_doc_problem_v4(jsonb_set(doc, '{discounts}', '{"promotions": [], "manual": {"label": "", "kind": "amount", "percent_bp": 0, "cents": 30000}}')) is null
                      from public.estimate_revisions where doc->'v' = '4' limit 1),
  'service_role_can', has_function_privilege('service_role', 'public.estimate_replace(integer, integer, jsonb, jsonb, integer, text, text, text, text, text)', 'EXECUTE'),
  'browser_can', has_function_privilege('authenticated', 'public.estimate_replace(integer, integer, jsonb, jsonb, integer, text, text, text, text, text)', 'EXECUTE')
                 or has_function_privilege('anon', 'public.estimate_replace(integer, integer, jsonb, jsonb, integer, text, text, text, text, text)', 'EXECUTE')
) as after_migration;
-- Expect: invalid 0; replaced_drafts 0; the six guards true; flat_discount true (null
-- when no estimate is at version 4 yet); service_role_can true; browser_can false.
-- quotes_with_two_numbers names any quote with two from before: each keeps both.
