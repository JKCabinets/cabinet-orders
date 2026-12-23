-- 2026-12-23  CABINET PRICING, AND A 2020 DESIGN'S CSV IMPORTED INTO AN ESTIMATE (item 22;
-- SESSION-HANDOFF-2026-11-06.md §6.46, which replaces §6.40 and §6.41 B where they differ).
--
-- What this adds:
--   cabinet_lines          a manufacturer's cabinet line: what its 2020 catalogs' names
--                          start with (WPT, SCUS), its dealer cost multiplier and selling
--                          markup, and whether it is in use.
--   cabinet_line_versions  every save of one, whole. ⚠ Never changed or deleted.
--   design_code_answers    what was answered once for a code and is to be answered the
--                          same way again: a $0.00 item (for its manufacturer, its catalog
--                          and its code), or what a code nobody knew counts as. Taken off,
--                          it is kept as it was.
--   estimate_imports       each design read into an estimate: the file as it was, its
--                          catalogs, the multiplier and markup used, and the totals.
--   estimate_import_lines  every line of it, the ones left out too: its number, its sizes,
--                          its list price as exported, the answer given and by whom, and
--                          the price it came to. ⚠ Neither is ever changed or deleted: a
--                          revised design, or a recalculation, is a new one.
--
-- And version 4 of an estimate's document may hold a line of a 2020 design (its number
-- there, its list price, the unit price worked out), and each modification its own number,
-- quantity and list price; a credit among them is below $0.00. Every document that passed
-- before passes now.
--
-- ⚠ COST, MULTIPLIER AND MARKUP ARE IN THESE TABLES ALONE, never in an estimate's document.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The live code never reads these tables, and what it writes
-- passes as before. Nothing in an estimate is changed. The multipliers saved on
-- Manufacturers & Spec Books come along, for the three lines that are drawn in 2020.
-- Idempotent. The LAST statement is the check. In Supabase's SQL editor, "Run without
-- RLS": the file turns RLS on for its own tables.

begin;

-- ── The tables ─────────────────────────────────────────────────────────────
create or replace function public.cabinet_starts_ok(p text[]) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and cardinality(p) <= 20
     and not exists (select 1 from unnest(p) x where x is null or x !~ '^[A-Z0-9][A-Z0-9 ._-]{0,39}$' or x <> btrim(x))
     and (select count(distinct x) from unnest(p) x) = cardinality(p);
$$;
create or replace function public.cabinet_words_ok(p text[]) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and cardinality(p) <= 40
     and not exists (select 1 from unnest(p) x where x is null or x <> btrim(x) or length(x) not between 1 and 120)
     and (select count(distinct lower(x)) from unnest(p) x) = cardinality(p);
$$;

create table if not exists public.cabinet_lines (
  id bigint generated always as identity primary key,
  manufacturer text not null references public.manufacturers (key),
  name text not null check (name = btrim(name) and length(name) between 1 and 80),
  catalogs text[] not null check (cardinality(catalogs) >= 1 and public.cabinet_starts_ok(catalogs)),
  -- Only these door styles or price groups of those catalogs; empty -- all of them.
  groups text[] not null default '{}' check (public.cabinet_words_ok(groups)),
  multiplier_e4 integer check (multiplier_e4 between 1 and 100000),   -- 0.4000 is 4000
  markup_bp integer check (markup_bp between 0 and 100000),           -- 45% is 4500
  active boolean not null default false,
  version integer not null default 1,
  saved_by text, saved_by_name text not null default '', saved_at timestamptz not null default now(),
  check ((multiplier_e4 is null) = (markup_bp is null)),
  check (not active or multiplier_e4 is not null)
);
create unique index if not exists cabinet_lines_name_key on public.cabinet_lines (manufacturer, lower(name));

create table if not exists public.cabinet_line_versions (
  line_id bigint not null references public.cabinet_lines (id),
  version integer not null,
  manufacturer text not null, name text not null, catalogs text[] not null, groups text[] not null,
  multiplier_e4 integer, markup_bp integer, active boolean not null,
  saved_by text, saved_by_name text not null default '', saved_at timestamptz not null default now(),
  primary key (line_id, version)
);

create table if not exists public.design_code_answers (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('zero', 'type')),
  manufacturer text not null references public.manufacturers (key),
  catalog text not null default '' check (length(catalog) <= 60),   -- its release: SCUS261; '' for a type
  code text not null check (code = btrim(code) and length(code) between 1 and 120),
  answer text not null,
  saved_by text, saved_by_name text not null default '', saved_at timestamptz not null default now(),
  removed_by text, removed_by_name text, removed_at timestamptz,
  check ((kind = 'zero' and answer in ('no_charge', 'leave_out') and catalog <> '')
      or (kind = 'type' and answer in ('cabinet', 'panel', 'filler', 'door', 'trim', 'hardware', 'accessory') and catalog = ''))
);
create unique index if not exists design_code_answers_key on public.design_code_answers (kind, manufacturer, catalog, code) where removed_at is null;

create table if not exists public.estimate_imports (
  id uuid primary key,
  number integer not null, revision integer not null,
  kind text not null check (kind in ('imported', 'revised', 'recalculated')),
  replaces uuid references public.estimate_imports (id),
  file_name text not null check (length(file_name) between 1 and 200),
  file_sha256 text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  file_text text not null check (length(file_text) <= 1000000),
  design text not null default '',                       -- the design's own file name in 2020
  sections jsonb not null check (jsonb_typeof(sections) = 'array'),
  list_cents bigint not null, cost_cents bigint not null, price_cents bigint not null,
  by_id text, by_name text not null default '', at timestamptz not null default now()
);
create index if not exists estimate_imports_number_idx on public.estimate_imports (number, at);

create table if not exists public.estimate_import_lines (
  import_id uuid not null references public.estimate_imports (id),
  seq integer not null,
  section integer not null, no text not null, parent_no text,
  code text not null, description text not null default '', counts_as text,
  qty integer not null, width text not null default '', height text not null default '', depth text not null default '', hinge text not null default '', note text not null default '',
  -- As exported, for the whole line; null when the line could not be read (then as_printed has it).
  exported_cents bigint, as_printed text,
  -- What it was priced from, for the whole line: the exported price, or the list price typed.
  -- ⚠ price_cents is what the customer pays of it for ONE of the item it is in. Null when left out.
  list_cents bigint, price_cents bigint,
  answer text not null check (answer in ('as_exported', 'no_charge', 'typed', 'corrected', 'left_out')),
  answered_by_name text not null default '', remembered boolean not null default false,
  estimate_line text,                                    -- the estimate's own line it is in; null when left out
  primary key (import_id, seq)
);

-- ── What is kept is kept ───────────────────────────────────────────────────
create or replace function public.design_kept() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'design_code_answers' and tg_op = 'UPDATE' and old.removed_at is null and new.removed_at is not null
     and (to_jsonb(new) - array['removed_by', 'removed_by_name', 'removed_at']) = (to_jsonb(old) - array['removed_by', 'removed_by_name', 'removed_at']) then return new; end if;
  raise exception '%: a record is never changed or deleted', tg_table_name using errcode = 'check_violation';
end $$;
do $$
declare t text;
begin
  foreach t in array array['cabinet_line_versions', 'design_code_answers', 'estimate_imports', 'estimate_import_lines'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_kept', t);
    execute format('create trigger %I before update or delete on public.%I for each row execute function public.design_kept()', t || '_kept', t);
  end loop;
end $$;

-- ── Cabinet Pricing ────────────────────────────────────────────────────────
/**
 * A cabinet line saved: added (p_line null) or changed, on top of the version the page showed.
 * ⚠ Two lines in use never take the same catalog and door style: which one would price it
 * is asked here, not at an import.
 */
create or replace function public.cabinet_line_save(p_line bigint, p_base integer, p_manufacturer text, p_name text, p_catalogs text[], p_groups text[],
  p_multiplier_e4 integer, p_markup_bp integer, p_active boolean, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare l public.cabinet_lines; o public.cabinet_lines; v integer;
begin
  perform pg_advisory_xact_lock(hashtext('cabinet_lines'));
  perform 1 from public.manufacturers where key = p_manufacturer;
  if not found then return jsonb_build_object('ok', false, 'reason', 'manufacturer'); end if;
  if p_line is not null then
    select * into l from public.cabinet_lines where id = p_line for update;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if l.version <> p_base then return jsonb_build_object('ok', false, 'reason', 'stale', 'by', l.saved_by_name); end if;
    if (l.manufacturer, l.name, l.catalogs, l.groups, l.active) = (p_manufacturer, p_name, p_catalogs, p_groups, p_active)
       and l.multiplier_e4 is not distinct from p_multiplier_e4 and l.markup_bp is not distinct from p_markup_bp then
      return jsonb_build_object('ok', false, 'reason', 'same'); end if;
  end if;
  select * into o from public.cabinet_lines x where x.manufacturer = p_manufacturer and lower(x.name) = lower(p_name) and x.id is distinct from p_line;
  if found then return jsonb_build_object('ok', false, 'reason', 'name_taken'); end if;
  if p_active then
    if p_multiplier_e4 is null or p_markup_bp is null then return jsonb_build_object('ok', false, 'reason', 'needs_pricing'); end if;
    select * into o from public.cabinet_lines x where x.active and x.id is distinct from p_line and x.catalogs && p_catalogs
      and ((cardinality(x.groups) = 0 and cardinality(p_groups) = 0)
        or exists (select 1 from unnest(x.groups) a join unnest(p_groups) b on lower(a) = lower(b))) limit 1;
    if found then return jsonb_build_object('ok', false, 'reason', 'overlap', 'name', o.name, 'manufacturer', o.manufacturer,
      'catalog', (select a from unnest(o.catalogs) a where a = any (p_catalogs) limit 1)); end if;
  end if;
  if p_line is null then
    insert into public.cabinet_lines (manufacturer, name, catalogs, groups, multiplier_e4, markup_bp, active, saved_by, saved_by_name)
    values (p_manufacturer, p_name, p_catalogs, p_groups, p_multiplier_e4, p_markup_bp, p_active, p_by, p_by_name) returning * into l;
  else
    v := l.version + 1;
    update public.cabinet_lines set manufacturer = p_manufacturer, name = p_name, catalogs = p_catalogs, groups = p_groups, multiplier_e4 = p_multiplier_e4,
      markup_bp = p_markup_bp, active = p_active, version = v, saved_by = p_by, saved_by_name = p_by_name, saved_at = now() where id = p_line returning * into l;
  end if;
  insert into public.cabinet_line_versions (line_id, version, manufacturer, name, catalogs, groups, multiplier_e4, markup_bp, active, saved_by, saved_by_name, saved_at)
  values (l.id, l.version, l.manufacturer, l.name, l.catalogs, l.groups, l.multiplier_e4, l.markup_bp, l.active, p_by, p_by_name, l.saved_at);
  return jsonb_build_object('ok', true, 'id', l.id, 'version', l.version);
end $$;

/** An answer to keep: a new one takes the place of the one there. */
create or replace function public.design_answer_keep(p_kind text, p_manufacturer text, p_catalog text, p_code text, p_answer text, p_by text, p_by_name text) returns void
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('design_code_answers'));
  if exists (select 1 from public.design_code_answers where kind = p_kind and manufacturer = p_manufacturer and catalog = p_catalog and code = p_code and answer = p_answer and removed_at is null) then return; end if;
  update public.design_code_answers set removed_by = p_by, removed_by_name = p_by_name, removed_at = now()
   where kind = p_kind and manufacturer = p_manufacturer and catalog = p_catalog and code = p_code and removed_at is null;
  insert into public.design_code_answers (kind, manufacturer, catalog, code, answer, saved_by, saved_by_name) values (p_kind, p_manufacturer, p_catalog, p_code, p_answer, p_by, p_by_name);
end $$;
create or replace function public.design_answer_remove(p_id bigint, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
begin
  update public.design_code_answers set removed_by = p_by, removed_by_name = p_by_name, removed_at = now() where id = p_id and removed_at is null;
  return jsonb_build_object('ok', found, 'reason', case when found then null else 'not_found' end);
end $$;

-- ── The import ─────────────────────────────────────────────────────────────
/**
 * A design's lines put in the draft, and the record of them, together or not at all. The
 * draft is saved as any save is (estimate_save: its hold, its version, a draft only), so a
 * sent, accepted or canceled estimate is refused as it always is.
 */
create or replace function public.estimate_design_save(p_number integer, p_revision integer, p_base_version integer, p_doc jsonb, p_totals jsonb, p_by text, p_by_name text,
  p_import jsonb, p_lines jsonb, p_keep jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare r jsonb; k jsonb; n integer;
begin
  r := public.estimate_save(p_number, p_revision, p_base_version, p_doc, p_totals, p_by, p_by_name);
  if (r->>'ok')::boolean is distinct from true then return r; end if;
  insert into public.estimate_imports (id, number, revision, kind, replaces, file_name, file_sha256, file_text, design, sections, list_cents, cost_cents, price_cents, by_id, by_name)
  values ((p_import->>'id')::uuid, p_number, p_revision, p_import->>'kind', nullif(p_import->>'replaces', '')::uuid, p_import->>'file_name', p_import->>'file_sha256', p_import->>'file_text',
          coalesce(p_import->>'design', ''), p_import->'sections', (p_import->>'list_cents')::bigint, (p_import->>'cost_cents')::bigint, (p_import->>'price_cents')::bigint, p_by, p_by_name);
  insert into public.estimate_import_lines (import_id, seq, section, no, parent_no, code, description, counts_as, qty, width, height, depth, hinge, note, exported_cents, as_printed,
    list_cents, price_cents, answer, answered_by_name, remembered, estimate_line)
  select (p_import->>'id')::uuid, x.seq, x.section, x.no, x.parent_no, x.code, coalesce(x.description, ''), x.counts_as, x.qty, coalesce(x.width, ''), coalesce(x.height, ''), coalesce(x.depth, ''),
    coalesce(x.hinge, ''), coalesce(x.note, ''), x.exported_cents, x.as_printed, x.list_cents, x.price_cents, x.answer, coalesce(x.answered_by_name, ''), coalesce(x.remembered, false), x.estimate_line
    from jsonb_to_recordset(p_lines) as x(seq integer, section integer, no text, parent_no text, code text, description text, counts_as text, qty integer, width text, height text, depth text,
      hinge text, note text, exported_cents bigint, as_printed text, list_cents bigint, price_cents bigint, answer text, answered_by_name text, remembered boolean, estimate_line text);
  get diagnostics n = row_count;
  for k in select x from jsonb_array_elements(coalesce(p_keep, '[]'::jsonb)) as t(x) loop
    perform public.design_answer_keep(k->>'kind', k->>'manufacturer', k->>'catalog', k->>'code', k->>'answer', p_by, p_by_name);
  end loop;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'design_' || (p_import->>'kind'), p_by, p_by_name,
          jsonb_build_object('file', p_import->>'file_name', 'import', p_import->>'id', 'lines', n, 'left_out', (select count(*) from public.estimate_import_lines where import_id = (p_import->>'id')::uuid and answer = 'left_out'),
            'price_cents', coalesce(p_import->>'now_cents', p_import->>'price_cents')::bigint, 'was_cents', p_import->'was_cents'));
  return r;
end $$;

-- ── The document's check, with a 2020 design's lines ───────────────────────
create or replace function public.estimate_doc_problem_v4(d jsonb)
returns text
language plpgsql immutable set search_path = '' as $$
declare
  p jsonb; m jsonb; s jsonb; r jsonb; f jsonb; c jsonb; l jsonb; g jsonb; k text; q jsonb; mine jsonb; i int; lines_total int := 0; promos jsonb := '[]'::jsonb; seen text[];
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
      -- One of the first seven: its words are the code's. One added on Manufacturers & Spec Books: its name, kept here as it was.
      if (f->>'maker') = any (array['', 'select', 'jk', 'hci', 'waypoint', 'superior', 'primary', 'canyon']) then
        if (f->>'maker_other') <> '' then return 'room ' || i || ' finish: typed words without Other'; end if;
      elsif (f->>'maker') <> 'other' and btrim(f->>'maker_other') = '' then return 'room ' || i || ' finish: a manufacturer without its name'; end if;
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
           or not public.estimate_j_in(l->'source'->'kind', array['typed', 'job', 'catalogue', 'design']) then
          return 'room ' || i || ' line'; end if;
        if (l->'source'->>'kind') = 'catalogue' and not (public.estimate_j_text(l->'source'->'sku', 120)
             and public.estimate_j_whole(l->'source'->'price_cents', 0, unit_max) and public.estimate_j_date(l->'source'->'taken_on')) then
          return 'room ' || i || ' line: its catalogue price'; end if;
        -- A line of a 2020 design (2026-12-23): its own number there, its list price for the whole
        -- line (a credit is below $0.00), and the unit price worked out from it.
        if (l->'source'->>'kind') = 'design' then
          s := l->'source';
          if not public.estimate_j_text(s->'import_id', 40) or coalesce(s->>'import_id', '') !~ '^[0-9a-f-]{36}$'
             or not public.estimate_j_whole(s->'section', 0, 99) or not public.estimate_j_text(s->'no', 20) or btrim(coalesce(s->>'no', '')) = ''
             or not public.estimate_j_whole(s->'qty', 1, 1000) or not public.estimate_j_whole(s->'list_cents', -money_max, money_max)
             or not public.estimate_j_whole(s->'unit_cents', 0, unit_max) or not public.estimate_j_text(s->'size', 120) or not public.estimate_j_text(s->'note', 500) then
            return 'room ' || i || ' line: its 2020 design'; end if;
        end if;
        if not (public.estimate_j_null(l->'counts_as')
             or public.estimate_j_in(l->'counts_as', array['cabinet', 'panel', 'filler', 'door', 'trim', 'hardware', 'accessory', 'none'])) then
          return 'room ' || i || ' line: what it counts as'; end if;
        -- Its modifications, every amount INSIDE the unit price.
        if jsonb_typeof(l->'mods') is distinct from 'array' or jsonb_array_length(l->'mods') > 40 then return 'room ' || i || ' line: its modifications'; end if;
        for m in select x from jsonb_array_elements(l->'mods') as t(x) loop
          if jsonb_typeof(m) is distinct from 'object' or not public.estimate_j_text(m->'code', 120) or not public.estimate_j_text(m->'words', 500)
             or not public.estimate_j_whole(m->'cents', -unit_max, unit_max) or not public.estimate_j_text(m->'no', 20)
             or not public.estimate_j_whole(m->'qty', 1, 1000) or not public.estimate_j_whole(m->'list_cents', -money_max, money_max) then
            return 'room ' || i || ' line: a modification'; end if;
        end loop;
      end loop;
    end loop;
  end loop;
  if lines_total > 2000 then return 'more than 2,000 lines'; end if;
  return null;
end $$;

-- ── The lines drawn in 2020, with the pricing saved so far ─────────────────
insert into public.cabinet_lines (manufacturer, name, catalogs, multiplier_e4, markup_bp, active, saved_by_name)
select m.key, s.name, array[s.starts], p.multiplier_e4, p.markup_bp, p.multiplier_e4 is not null, coalesce(p.saved_by_name, 'OMS update')
  from (values ('waypoint', 'All series', 'WPT'), ('superior', 'All lines', 'SCUS'), ('primary', 'All lines', 'PK')) as s(key, name, starts)
  join public.manufacturers m on m.key = s.key
  -- (One saved with a surcharge is not carried over: Cabinet Pricing has none, so its price would come out lower. It waits to be set.)
  left join lateral (select x.multiplier_e4, x.markup_bp, x.saved_by_name from (select * from public.catalog_pricing c where c.manufacturer = m.key order by version desc limit 1) x where x.surcharge_bp = 0) p on true
 where not exists (select 1 from public.cabinet_lines x where x.manufacturer = m.key);
insert into public.cabinet_line_versions (line_id, version, manufacturer, name, catalogs, groups, multiplier_e4, markup_bp, active, saved_by, saved_by_name, saved_at)
select id, version, manufacturer, name, catalogs, groups, multiplier_e4, markup_bp, active, saved_by, saved_by_name, saved_at from public.cabinet_lines
on conflict do nothing;

-- ── Who may ────────────────────────────────────────────────────────────────
do $$
declare t text; f regprocedure;
begin
  foreach t in array array['cabinet_lines', 'cabinet_line_versions', 'design_code_answers', 'estimate_imports', 'estimate_import_lines'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'cabinet\_%' or proname like 'design\_%' or proname = 'estimate_design_save') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

commit;

select json_build_object(
  'lines', (select json_agg(json_build_object('manufacturer', manufacturer, 'line', name, 'catalogs', catalogs, 'priced', multiplier_e4 is not null, 'active', active) order by id) from public.cabinet_lines),
  'tables_with_rls', (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity
                       and relname in ('cabinet_lines', 'cabinet_line_versions', 'design_code_answers', 'estimate_imports', 'estimate_import_lines')),
  'browser_policies', (select count(*) from pg_policies where schemaname = 'public' and tablename in ('cabinet_lines', 'cabinet_line_versions', 'design_code_answers', 'estimate_imports', 'estimate_import_lines')),
  'functions', (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and (proname like 'cabinet\_%' or proname like 'design\_%' or proname = 'estimate_design_save')),
  'browser_can', (select coalesce(bool_or(has_function_privilege('authenticated', oid, 'EXECUTE') or has_function_privilege('anon', oid, 'EXECUTE')), false) from pg_proc
                   where pronamespace = 'public'::regnamespace and (proname like 'cabinet\_%' or proname like 'design\_%' or proname = 'estimate_design_save')),
  'service_role_can', (select bool_and(has_function_privilege('service_role', oid, 'EXECUTE')) from pg_proc
                   where pronamespace = 'public'::regnamespace and (proname like 'cabinet\_%' or proname like 'design\_%' or proname = 'estimate_design_save')),
  'documents', (select json_build_object('all', count(*), 'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null)) from public.estimate_revisions)
) as after_migration;
-- Expect: three lines (waypoint WPT, superior SCUS, primary PK), priced and active where a
-- multiplier was saved before; tables_with_rls 5; browser_policies 0; functions 7;
-- browser_can false; service_role_can true; documents invalid 0.
