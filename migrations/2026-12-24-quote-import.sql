-- 2026-12-24  2020's QUOTE IMPORTED, AND WHAT AN ITEM COSTS US (item 22;
-- SESSION-HANDOFF-2026-11-06.md §6.47).
--
-- What this adds:
--   estimate_imports.report            which of 2020's reports a file was: every one so far
--                                      is a Cabinet List.
--   estimate_import_lines.amount_cents what a complete line came to, rounded once; and three
--                                      more answers: history (a $0.00 charge that says only
--                                      how the cabinets are made), selling (another product at
--                                      a typed customer price), kept_own (the estimate had it
--                                      already, typed there).
--   estimate_line_costs                the dealer cost of one item, typed by an Estimates
--                                      Manager for what no multiplier prices. ⚠ Every save is
--                                      a new row, never changed or deleted; null is a cost
--                                      taken off: MISSING, never $0.00.
--
-- And version 4 of an estimate's document may hold, on a 2020 line, its whole amount and that
-- its price was typed; and the prices a Manager is to look at. Every document that passed
-- before passes now.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The live code never reads what is new, and what it writes
-- passes as before. No estimate and no price is changed. Idempotent. The LAST statement is the
-- check. In Supabase's SQL editor, "Run without RLS": the file turns RLS on for its own table.

begin;

alter table public.estimate_imports add column if not exists report text not null default 'cabinet_list';
alter table public.estimate_imports drop constraint if exists estimate_imports_report_check;
alter table public.estimate_imports add constraint estimate_imports_report_check check (report in ('quote', 'cabinet_list'));

alter table public.estimate_import_lines add column if not exists amount_cents bigint;
alter table public.estimate_import_lines drop constraint if exists estimate_import_lines_answer_check;
alter table public.estimate_import_lines add constraint estimate_import_lines_answer_check
  check (answer in ('as_exported', 'no_charge', 'typed', 'corrected', 'left_out', 'history', 'selling', 'kept_own'));

create table if not exists public.estimate_line_costs (
  id bigint generated always as identity primary key,
  number integer not null,
  line_id text not null check (line_id ~ '^[lc]_[0-9a-f]{6,32}$'),   -- a line; or a group priced as one amount
  each_cents bigint check (each_cents between 0 and 1000000000),     -- for ONE of it; null: taken off
  by_id text, by_name text not null default '', at timestamptz not null default now()
);
create index if not exists estimate_line_costs_line_idx on public.estimate_line_costs (line_id, id);
drop trigger if exists estimate_line_costs_kept on public.estimate_line_costs;
create trigger estimate_line_costs_kept before update or delete on public.estimate_line_costs for each row execute function public.design_kept();
alter table public.estimate_line_costs enable row level security;
revoke all on public.estimate_line_costs from anon, authenticated;
grant select, insert on public.estimate_line_costs to service_role;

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
  insert into public.estimate_imports (id, number, revision, kind, report, replaces, file_name, file_sha256, file_text, design, sections, list_cents, cost_cents, price_cents, by_id, by_name)
  values ((p_import->>'id')::uuid, p_number, p_revision, p_import->>'kind', coalesce(p_import->>'report', 'cabinet_list'), nullif(p_import->>'replaces', '')::uuid, p_import->>'file_name', p_import->>'file_sha256', p_import->>'file_text',
          coalesce(p_import->>'design', ''), p_import->'sections', (p_import->>'list_cents')::bigint, (p_import->>'cost_cents')::bigint, (p_import->>'price_cents')::bigint, p_by, p_by_name);
  insert into public.estimate_import_lines (import_id, seq, section, no, parent_no, code, description, counts_as, qty, width, height, depth, hinge, note, exported_cents, as_printed,
    list_cents, price_cents, amount_cents, answer, answered_by_name, remembered, estimate_line)
  select (p_import->>'id')::uuid, x.seq, x.section, x.no, x.parent_no, x.code, coalesce(x.description, ''), x.counts_as, x.qty, coalesce(x.width, ''), coalesce(x.height, ''), coalesce(x.depth, ''),
    coalesce(x.hinge, ''), coalesce(x.note, ''), x.exported_cents, x.as_printed, x.list_cents, x.price_cents, x.amount_cents, x.answer, coalesce(x.answered_by_name, ''), coalesce(x.remembered, false), x.estimate_line
    from jsonb_to_recordset(p_lines) as x(seq integer, section integer, no text, parent_no text, code text, description text, counts_as text, qty integer, width text, height text, depth text,
      hinge text, note text, exported_cents bigint, as_printed text, list_cents bigint, price_cents bigint, amount_cents bigint, answer text, answered_by_name text, remembered boolean, estimate_line text);
  get diagnostics n = row_count;
  for k in select x from jsonb_array_elements(coalesce(p_keep, '[]'::jsonb)) as t(x) loop
    perform public.design_answer_keep(k->>'kind', k->>'manufacturer', k->>'catalog', k->>'code', k->>'answer', p_by, p_by_name);
  end loop;
  insert into public.estimate_events (number, revision, event, by_id, by_name, detail)
  values (p_number, p_revision, 'design_' || (p_import->>'kind'), p_by, p_by_name,
          jsonb_build_object('file', p_import->>'file_name', 'report', coalesce(p_import->>'report', 'cabinet_list'), 'import', p_import->>'id', 'lines', n, 'left_out', (select count(*) from public.estimate_import_lines where import_id = (p_import->>'id')::uuid and answer = 'left_out'),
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
  -- The prices a Manager is to look at (2026-12-24): none, or each its line's and why.
  if d ? 'reviews' then
    if jsonb_typeof(d->'reviews') is distinct from 'array' or jsonb_array_length(d->'reviews') > 2000 then return 'reviews'; end if;
    for r in select x from jsonb_array_elements(d->'reviews') as t(x) loop
      if jsonb_typeof(r) is distinct from 'object' or not public.estimate_j_text(r->'id', 40) or not public.estimate_j_text(r->'no', 20) or not public.estimate_j_text(r->'item', 120)
         or not public.estimate_j_in(r->'why', array['changed', 'size', 'deleted', 'gone'])
         or not public.estimate_j_whole(r->'unit_cents', 0, unit_max) or not public.estimate_j_whole(r->'qty_h', 0, 100000) then return 'reviews'; end if;
    end loop;
  end if;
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
             or not public.estimate_j_whole(s->'unit_cents', 0, unit_max) or not public.estimate_j_text(s->'size', 120) or not public.estimate_j_text(s->'note', 500)
             -- What its whole quantity came to, rounded once; and that its price was typed (2026-12-24).
             or (s ? 'amount_cents' and not public.estimate_j_whole(s->'amount_cents', 0, money_max))
             or (s ? 'selling' and (s->'selling') is distinct from 'true'::jsonb) then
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

-- (Both functions above are replaced in place: who may call them stays as it was.)
commit;

select json_build_object(
  'imports', (select json_object_agg(report, n) from (select report, count(*) n from public.estimate_imports group by report) t),
  'costs_rls', (select relrowsecurity from pg_class where oid = 'public.estimate_line_costs'::regclass),
  'browser_policies', (select count(*) from pg_policies where schemaname = 'public' and tablename = 'estimate_line_costs'),
  'browser_can', (select has_table_privilege('authenticated', 'public.estimate_line_costs', 'SELECT') or has_table_privilege('anon', 'public.estimate_line_costs', 'SELECT')
                    or has_function_privilege('authenticated', oid, 'EXECUTE') or has_function_privilege('anon', oid, 'EXECUTE') from pg_proc where pronamespace = 'public'::regnamespace and proname = 'estimate_design_save'),
  'service_role_can', (select has_table_privilege('service_role', 'public.estimate_line_costs', 'INSERT') and has_function_privilege('service_role', oid, 'EXECUTE') from pg_proc where pronamespace = 'public'::regnamespace and proname = 'estimate_design_save'),
  'documents', (select json_build_object('all', count(*), 'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null)) from public.estimate_revisions)
) as after_migration;
-- Expect: imports cabinet_list, as many as there are (null before the first); costs_rls true;
-- browser_policies 0; browser_can false; service_role_can true; documents invalid 0.
