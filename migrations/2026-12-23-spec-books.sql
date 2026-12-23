-- 2026-12-23  MANUFACTURERS & SPEC BOOKS (item 22, Import A; the design:
-- SESSION-HANDOFF-2026-11-06.md §6.40 as amended by §6.41 B, as built §6.45).
--
-- What this adds:
--   manufacturers      the list an estimate chooses from: the seven it has today (Other
--                      is not one) and any added since. An added one's name can be
--                      changed, and it can be taken off the list; none is deleted.
--   catalog_pricing    each manufacturer's multiplier, markup and surcharge. ⚠ Each save
--                      is a new row; none is ever changed or deleted.
--   spec_books         a manufacturer's books, by name; each has its editions:
--   catalog_editions   one upload of a book, read: draft, then published from a date,
--                      then (if it was wrong) taken out of use. ⚠ A published edition is
--                      frozen by the database, its items with it; a correction is a new one.
--   catalog_price_groups  the book's price columns.
--   catalog_items      a row for each code: its list prices, in the columns' order, what
--                      it counts as, what was odd about it, the answer given, and what
--                      the book printed, kept whatever the answer.
--   catalog_events     who did what, and when.
--   the bucket spec-books  the books' files. Private: only the server reads or writes.
--
-- And, for an ADDED manufacturer: version 4 of an estimate's document may name one, its
-- name kept in the document (so what was sent never changes its words), and an offer may
-- count one. Every document and every offer that passed before passes now.
--
-- ⚠ RUN THIS BEFORE THE DEPLOY. The live code never reads these tables, and what it
-- writes passes as before. Nothing in an estimate is changed.
-- Idempotent. The LAST statement is the check. In Supabase's SQL editor, "Run without
-- RLS": the file turns RLS on for its own tables.

begin;

-- ── The tables ─────────────────────────────────────────────────────────────
create table if not exists public.manufacturers (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{0,39}$' and key <> 'other'),
  label text not null check (label = btrim(label) and length(label) between 1 and 80),
  built_in boolean not null default false,
  active boolean not null default true check (active or not built_in),
  /** Which reader takes this manufacturer's book from its PDF; null -- a price sheet only. */
  reader text check (reader in ('waypoint')),
  sort integer not null default 100,
  created_by text, created_by_name text, created_at timestamptz not null default now()
);
create unique index if not exists manufacturers_label_key on public.manufacturers (lower(label));

create table if not exists public.catalog_pricing (
  id bigint generated always as identity primary key,
  manufacturer text not null references public.manufacturers (key),
  version integer not null check (version >= 1),
  multiplier_e4 integer not null check (multiplier_e4 between 1 and 100000),   -- 0.4000 is 4000
  markup_bp integer not null check (markup_bp between 0 and 100000),           -- 45% is 4500
  surcharge_bp integer not null check (surcharge_bp between 0 and 10000),
  saved_by text not null, saved_by_name text not null, saved_at timestamptz not null default now(),
  unique (manufacturer, version)
);

create table if not exists public.spec_books (
  id bigint generated always as identity primary key,
  manufacturer text not null references public.manufacturers (key),
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  created_by text not null, created_by_name text not null, created_at timestamptz not null default now()
);
create unique index if not exists spec_books_name_key on public.spec_books (manufacturer, lower(name));

create table if not exists public.catalog_editions (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.spec_books (id),
  label text not null check (label = btrim(label) and length(label) between 1 and 80),
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  reader text not null, pages integer not null, price_pages integer not null, rows_read integer not null,
  file_name text, file_path text, file_bytes bigint, file_sha256 text check (file_sha256 ~ '^[0-9a-f]{64}$'),
  /** Made from this edition, to correct it. */
  copied_from bigint references public.catalog_editions (id),
  starts_on date,
  created_by text not null, created_by_name text not null, created_at timestamptz not null default now(),
  published_at timestamptz, published_by text, published_by_name text,
  retired_at timestamptz, retired_by text, retired_by_name text,
  check ((status = 'draft') = (published_at is null)), check ((starts_on is null) = (published_at is null)), check ((status = 'retired') = (retired_at is not null))
);
create index if not exists catalog_editions_book on public.catalog_editions (book_id);

create table if not exists public.catalog_price_groups (
  edition_id bigint not null references public.catalog_editions (id) on delete cascade,
  table_key text not null, table_label text not null,
  position integer not null check (position between 1 and 40),
  label text not null,
  primary key (edition_id, table_key, position)
);

create table if not exists public.catalog_items (
  id bigint generated always as identity primary key,
  edition_id bigint not null references public.catalog_editions (id) on delete cascade,
  seq integer not null, page text not null, pdf_page integer, section text not null,
  table_key text not null,
  code text not null, code_key text generated always as (upper(regexp_replace(btrim(code), '\s+', ' ', 'g'))) stored,
  /** Cents, in the order of the table's columns; null -- not offered in it. */
  prices integer[] not null,
  counts_as text not null check (counts_as in ('cabinet', 'panel', 'filler', 'door', 'trim', 'hardware', 'accessory', 'none')),
  flags jsonb not null default '[]'::jsonb,
  answer text check (answer in ('as_printed', 'corrected', 'left_out')),
  /** Left out because this other row of the same code was chosen. */
  left_for integer,
  answered_by text, answered_by_name text, answered_at timestamptz,
  printed_code text not null, printed_prices integer[] not null,
  unique (edition_id, seq)
);
create index if not exists catalog_items_code on public.catalog_items (edition_id, code_key);

create table if not exists public.catalog_events (
  id bigint generated always as identity primary key,
  manufacturer text not null references public.manufacturers (key),
  /** Kept as a number, not a reference: a draft's events outlive it. */
  edition_id bigint,
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  by_id text not null, by_name text not null, at timestamptz not null default now()
);
create index if not exists catalog_events_manufacturer on public.catalog_events (manufacturer, id desc);

insert into public.manufacturers (key, label, built_in, reader, sort) values
  ('waypoint', 'Waypoint Cabinetry', true, 'waypoint', 1), ('select', 'Select Cabinets', true, null, 2), ('jk', 'J&K Cabinetry', true, null, 3),
  ('hci', 'HCI Cabinetry', true, null, 4), ('superior', 'Superior Cabinetry', true, null, 5), ('primary', 'Primary Kitchens', true, null, 6),
  ('canyon', 'Canyon Creek Cabinetry', true, null, 7)
on conflict (key) do nothing;

-- ── What is kept is kept ───────────────────────────────────────────────────
create or replace function public.catalog_kept() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '%: a record is never changed or deleted', tg_table_name using errcode = 'check_violation';
end $$;
drop trigger if exists catalog_pricing_kept on public.catalog_pricing;
create trigger catalog_pricing_kept before update or delete on public.catalog_pricing for each row execute function public.catalog_kept();
drop trigger if exists catalog_events_kept on public.catalog_events;
create trigger catalog_events_kept before update or delete on public.catalog_events for each row execute function public.catalog_kept();

/** ⚠ An edition once published never changes, but for being taken out of use; only a draft is deleted. */
create or replace function public.catalog_editions_freeze() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'spec book edition % is %: it is never deleted', old.id, old.status using errcode = 'check_violation'; end if;
    return old;
  end if;
  if old.status = 'draft' then return new; end if;
  if old.status = 'published' and new.status = 'retired'
     and (to_jsonb(new) - array['status', 'retired_at', 'retired_by', 'retired_by_name']) = (to_jsonb(old) - array['status', 'retired_at', 'retired_by', 'retired_by_name']) then return new; end if;
  raise exception 'spec book edition % is %: it is never changed; a correction is a new edition', old.id, old.status using errcode = 'check_violation';
end $$;
drop trigger if exists catalog_editions_frozen on public.catalog_editions;
create trigger catalog_editions_frozen before update or delete on public.catalog_editions for each row execute function public.catalog_editions_freeze();

/** Its items and its columns with it. What the book printed is never changed, not even in a draft. */
create or replace function public.catalog_items_freeze() returns trigger
language plpgsql set search_path = '' as $$
declare st text; ed bigint;
begin
  ed := case when tg_op = 'DELETE' then old.edition_id else new.edition_id end;
  select status into st from public.catalog_editions where id = ed;
  -- (A draft deleted takes its rows with it: its own row is gone by then.)
  if st is not null and st <> 'draft' then raise exception 'spec book edition % is %: its items are never changed; a correction is a new edition', ed, st using errcode = 'check_violation'; end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'UPDATE' and tg_table_name = 'catalog_items' then
    if (to_jsonb(new) - array['code', 'code_key', 'prices', 'counts_as', 'answer', 'left_for', 'answered_by', 'answered_by_name', 'answered_at'])
       is distinct from (to_jsonb(old) - array['code', 'code_key', 'prices', 'counts_as', 'answer', 'left_for', 'answered_by', 'answered_by_name', 'answered_at']) then
      raise exception 'spec book row %: what the book printed is never changed', old.id using errcode = 'check_violation'; end if;
  end if;
  return new;
end $$;
drop trigger if exists catalog_items_frozen on public.catalog_items;
create trigger catalog_items_frozen before insert or update or delete on public.catalog_items for each row execute function public.catalog_items_freeze();
drop trigger if exists catalog_price_groups_frozen on public.catalog_price_groups;
create trigger catalog_price_groups_frozen before insert or update or delete on public.catalog_price_groups for each row execute function public.catalog_items_freeze();

-- ── What the page does ─────────────────────────────────────────────────────
create or replace function public.catalog_event(p_manufacturer text, p_edition bigint, p_event text, p_detail jsonb, p_by text, p_by_name text) returns void
language sql set search_path = '' as $$
  insert into public.catalog_events (manufacturer, edition_id, event, detail, by_id, by_name) values (p_manufacturer, p_edition, p_event, coalesce(p_detail, '{}'::jsonb), p_by, p_by_name);
$$;

create or replace function public.catalog_manufacturer_add(p_key text, p_label text, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare there public.manufacturers;
begin
  perform pg_advisory_xact_lock(hashtext('manufacturers'));
  select * into there from public.manufacturers where key = p_key or lower(label) = lower(btrim(p_label)) limit 1;
  if found then return jsonb_build_object('ok', false, 'reason', 'there', 'key', there.key, 'label', there.label, 'active', there.active); end if;
  insert into public.manufacturers (key, label, created_by, created_by_name) values (p_key, btrim(p_label), p_by, p_by_name);
  perform public.catalog_event(p_key, null, 'manufacturer_added', jsonb_build_object('label', btrim(p_label)), p_by, p_by_name);
  return jsonb_build_object('ok', true, 'key', p_key);
end $$;

/** An added manufacturer's name, or whether it is on the list. The first seven are the code's. */
create or replace function public.catalog_manufacturer_edit(p_key text, p_label text, p_active boolean, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare m public.manufacturers; there public.manufacturers;
begin
  perform pg_advisory_xact_lock(hashtext('manufacturers'));
  select * into m from public.manufacturers where key = p_key for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if m.built_in then return jsonb_build_object('ok', false, 'reason', 'built_in'); end if;
  select * into there from public.manufacturers where lower(label) = lower(btrim(p_label)) and key <> p_key;
  if found then return jsonb_build_object('ok', false, 'reason', 'there', 'key', there.key, 'label', there.label, 'active', there.active); end if;
  update public.manufacturers set label = btrim(p_label), active = p_active where key = p_key;
  if m.label <> btrim(p_label) then perform public.catalog_event(p_key, null, 'manufacturer_renamed', jsonb_build_object('was', m.label, 'label', btrim(p_label)), p_by, p_by_name); end if;
  if m.active <> p_active then perform public.catalog_event(p_key, null, case when p_active then 'manufacturer_on' else 'manufacturer_off' end, '{}'::jsonb, p_by, p_by_name); end if;
  return jsonb_build_object('ok', true);
end $$;

/** ⚠ A new version, on top of the one the page showed: two people saving at once, the second is told. */
create or replace function public.catalog_pricing_save(p_manufacturer text, p_base integer, p_multiplier_e4 integer, p_markup_bp integer, p_surcharge_bp integer, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare last public.catalog_pricing; v integer;
begin
  perform 1 from public.manufacturers where key = p_manufacturer for no key update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select * into last from public.catalog_pricing where manufacturer = p_manufacturer order by version desc limit 1;
  if coalesce(last.version, 0) <> p_base then return jsonb_build_object('ok', false, 'reason', 'stale', 'by', last.saved_by_name); end if;
  if last.version is not null and (last.multiplier_e4, last.markup_bp, last.surcharge_bp) = (p_multiplier_e4, p_markup_bp, p_surcharge_bp) then
    return jsonb_build_object('ok', false, 'reason', 'same'); end if;
  v := coalesce(last.version, 0) + 1;
  insert into public.catalog_pricing (manufacturer, version, multiplier_e4, markup_bp, surcharge_bp, saved_by, saved_by_name)
  values (p_manufacturer, v, p_multiplier_e4, p_markup_bp, p_surcharge_bp, p_by, p_by_name);
  perform public.catalog_event(p_manufacturer, null, 'pricing_saved', jsonb_build_object('version', v, 'multiplier_e4', p_multiplier_e4, 'markup_bp', p_markup_bp, 'surcharge_bp', p_surcharge_bp)
    || case when last.version is null then '{}'::jsonb else jsonb_build_object('was', jsonb_build_object('multiplier_e4', last.multiplier_e4, 'markup_bp', last.markup_bp, 'surcharge_bp', last.surcharge_bp)) end, p_by, p_by_name);
  return jsonb_build_object('ok', true, 'version', v);
end $$;

/**
 * A book as it was read, kept as a draft: the edition, its columns and its rows, or none
 * of it. ⚠ The same file again is not a second edition: the one it made is named.
 */
create or replace function public.catalog_edition_make(p_manufacturer text, p_book_id bigint, p_book_name text, p_label text, p_file jsonb, p_read jsonb, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare book public.spec_books; ed bigint; same record; n integer;
begin
  perform 1 from public.manufacturers where key = p_manufacturer for no key update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  select e.id, e.label, e.status into same from public.catalog_editions e join public.spec_books b on b.id = e.book_id
   where b.manufacturer = p_manufacturer and e.file_sha256 = p_file->>'sha256' and e.status <> 'retired' and e.copied_from is null limit 1;
  if found then return jsonb_build_object('ok', false, 'reason', 'same_file', 'edition', same.id, 'label', same.label, 'status', same.status); end if;
  if p_book_id is not null then
    select * into book from public.spec_books where id = p_book_id and manufacturer = p_manufacturer;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  else
    select * into book from public.spec_books where manufacturer = p_manufacturer and lower(name) = lower(btrim(p_book_name));
    if not found then insert into public.spec_books (manufacturer, name, created_by, created_by_name) values (p_manufacturer, btrim(p_book_name), p_by, p_by_name) returning * into book; end if;
  end if;
  insert into public.catalog_editions (book_id, label, reader, pages, price_pages, rows_read, file_name, file_path, file_bytes, file_sha256, created_by, created_by_name)
  values (book.id, btrim(p_label), p_read->>'reader', (p_read->>'pages')::integer, (p_read->>'price_pages')::integer, (p_read->>'rows_read')::integer,
          p_file->>'name', p_file->>'path', (p_file->>'bytes')::bigint, p_file->>'sha256', p_by, p_by_name) returning id into ed;
  insert into public.catalog_price_groups (edition_id, table_key, table_label, position, label)
  select ed, t->>'key', t->>'label', g.n, g.x->>'label' from jsonb_array_elements(p_read->'tables') t, jsonb_array_elements(t->'groups') with ordinality g(x, n);
  insert into public.catalog_items (edition_id, seq, page, pdf_page, section, table_key, code, prices, counts_as, flags, printed_code, printed_prices)
  select ed, r.seq, r.page, r.pdf_page, r.section, r."table", r.code, p.a, r.counts_as, r.flags, r.code, p.a
    from jsonb_to_recordset(p_read->'rows') r(seq integer, page text, pdf_page integer, section text, "table" text, code text, prices jsonb, counts_as text, flags jsonb),
         lateral (select array_agg(x.v::integer order by x.n) a from jsonb_array_elements_text(r.prices) with ordinality x(v, n)) p;
  get diagnostics n = row_count;
  if n <> jsonb_array_length(p_read->'rows') then raise exception 'catalog_edition_make: % rows given, % kept', jsonb_array_length(p_read->'rows'), n; end if;
  perform public.catalog_event(p_manufacturer, ed, 'edition_read', jsonb_build_object('label', btrim(p_label), 'book', book.name, 'file', p_file->>'name', 'rows', n,
    'review', (select count(*) from public.catalog_items where edition_id = ed and jsonb_array_length(flags) > 0)), p_by, p_by_name);
  return jsonb_build_object('ok', true, 'edition', ed);
end $$;

/** Rows still to look at: something is odd about them, and nobody has said. */
create or replace function public.catalog_to_review(p_edition bigint) returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer from public.catalog_items where edition_id = p_edition and jsonb_array_length(flags) > 0 and answer is null;
$$;

/**
 * One row's answer, in a draft: as printed, corrected, left out, or -- null -- not
 * answered after all. ⚠ A code in the book twice: keeping one of them leaves the others
 * out, and changing that answer puts them back to be answered.
 */
create or replace function public.catalog_item_answer(p_item bigint, p_answer text, p_code text, p_prices jsonb, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare it public.catalog_items; ed public.catalog_editions; maker text; the_code text; the_prices integer[]; k text; other record; twice boolean;
begin
  select e.* into ed from public.catalog_editions e join public.catalog_items i on i.edition_id = e.id where i.id = p_item for update of e;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if ed.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'frozen'); end if;
  select * into it from public.catalog_items where id = p_item for update;
  select b.manufacturer into maker from public.spec_books b where b.id = ed.book_id;
  if p_answer = 'corrected' then the_code := btrim(coalesce(p_code, '')); the_prices := (select array_agg(x.v::integer order by x.n) from jsonb_array_elements_text(p_prices) with ordinality x(v, n)); else the_code := it.printed_code; the_prices := it.printed_prices; end if;
  if cardinality(the_prices) is distinct from cardinality(it.printed_prices) then return jsonb_build_object('ok', false, 'reason', 'prices'); end if;
  if p_answer in ('as_printed', 'corrected') and the_code = '' then return jsonb_build_object('ok', false, 'reason', 'needs_code'); end if;
  if p_answer = 'as_printed' and exists (select 1 from jsonb_array_elements(it.flags) f where f->>'kind' = 'price_unread') then return jsonb_build_object('ok', false, 'reason', 'needs_price'); end if;
  if p_answer = 'corrected' and not exists (select 1 from unnest(the_prices) p where p is not null) then return jsonb_build_object('ok', false, 'reason', 'prices'); end if;
  twice := exists (select 1 from jsonb_array_elements(it.flags) f where f->>'kind' = 'two_prices');
  k := upper(regexp_replace(the_code, '\s+', ' ', 'g'));
  if p_answer in ('as_printed', 'corrected') then
    select seq, page, code into other from public.catalog_items where edition_id = ed.id and id <> it.id and code_key = k and answer is distinct from 'left_out' order by seq limit 1;
    if found and not (twice and k = upper(regexp_replace(btrim(it.printed_code), '\s+', ' ', 'g'))) then
      return jsonb_build_object('ok', false, 'reason', 'code_taken', 'page', other.page, 'code', other.code); end if;
  end if;
  update public.catalog_items set answer = null, code = printed_code, prices = printed_prices, left_for = null, answered_by = null, answered_by_name = null, answered_at = null
   where edition_id = ed.id and left_for = it.seq;
  update public.catalog_items set answer = p_answer, code = the_code, prices = the_prices, left_for = null,
         answered_by = case when p_answer is null then null else p_by end, answered_by_name = case when p_answer is null then null else p_by_name end,
         answered_at = case when p_answer is null then null else now() end where id = it.id;
  if p_answer in ('as_printed', 'corrected') and twice then
    update public.catalog_items set answer = 'left_out', left_for = it.seq, answered_by = p_by, answered_by_name = p_by_name, answered_at = now()
     where edition_id = ed.id and id <> it.id and code_key = k and answer is distinct from 'left_out';
  end if;
  perform public.catalog_event(maker, ed.id, 'row_answered', jsonb_build_object('label', ed.label, 'page', it.page, 'answer', p_answer, 'printed', it.printed_code)
    || case when p_answer = 'corrected' then jsonb_build_object('code', the_code, 'prices', to_jsonb(the_prices), 'printed_prices', to_jsonb(it.printed_prices)) else '{}'::jsonb end, p_by, p_by_name);
  return jsonb_build_object('ok', true, 'review', public.catalog_to_review(ed.id));
end $$;

/** What every item under one heading of a draft counts as on an estimate. */
create or replace function public.catalog_section_counts(p_edition bigint, p_section text, p_counts_as text, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare ed public.catalog_editions; maker text; n integer;
begin
  select * into ed from public.catalog_editions where id = p_edition for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if ed.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'frozen'); end if;
  update public.catalog_items set counts_as = p_counts_as where edition_id = p_edition and section = p_section and counts_as <> p_counts_as;
  get diagnostics n = row_count;
  select b.manufacturer into maker from public.spec_books b where b.id = ed.book_id;
  if n > 0 then perform public.catalog_event(maker, p_edition, 'counts_changed', jsonb_build_object('label', ed.label, 'section', p_section, 'counts_as', p_counts_as, 'rows', n), p_by, p_by_name); end if;
  return jsonb_build_object('ok', true, 'rows', n);
end $$;

/** ⚠ Published from a date: every odd row answered, no code in it twice. Frozen from then on. */
create or replace function public.catalog_publish(p_edition bigint, p_starts_on date, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare ed public.catalog_editions; maker text; left_over integer; twice text;
begin
  select * into ed from public.catalog_editions where id = p_edition for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if ed.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'frozen'); end if;
  if p_starts_on is null then return jsonb_build_object('ok', false, 'reason', 'starts_on'); end if;
  left_over := public.catalog_to_review(p_edition);
  if left_over > 0 then return jsonb_build_object('ok', false, 'reason', 'review', 'review', left_over); end if;
  select string_agg(x.c, ', ') into twice from (select min(code) c from public.catalog_items where edition_id = p_edition and answer is distinct from 'left_out' group by code_key having count(*) > 1 limit 5) x;
  if twice is not null then return jsonb_build_object('ok', false, 'reason', 'twice', 'codes', twice); end if;
  if not exists (select 1 from public.catalog_items where edition_id = p_edition and answer is distinct from 'left_out') then return jsonb_build_object('ok', false, 'reason', 'empty'); end if;
  update public.catalog_editions set status = 'published', starts_on = p_starts_on, published_at = now(), published_by = p_by, published_by_name = p_by_name where id = p_edition;
  select b.manufacturer into maker from public.spec_books b where b.id = ed.book_id;
  perform public.catalog_event(maker, p_edition, 'edition_published', jsonb_build_object('label', ed.label, 'starts_on', p_starts_on,
    'items', (select count(*) from public.catalog_items where edition_id = p_edition and answer is distinct from 'left_out')), p_by, p_by_name);
  return jsonb_build_object('ok', true);
end $$;

/** The published edition of a book in effect on a day: the latest to have started; two from one day, the later published. */
create or replace function public.catalog_edition_on(p_book bigint, p_day date) returns bigint
language sql stable set search_path = '' as $$
  select id from public.catalog_editions where book_id = p_book and status = 'published' and starts_on <= p_day order by starts_on desc, published_at desc, id desc limit 1;
$$;

/** A published edition taken out of use: kept, whole, and no longer priced from. The one before it is in effect again. */
create or replace function public.catalog_retire(p_edition bigint, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare ed public.catalog_editions; maker text;
begin
  select * into ed from public.catalog_editions where id = p_edition for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if ed.status <> 'published' then return jsonb_build_object('ok', false, 'reason', 'not_published'); end if;
  update public.catalog_editions set status = 'retired', retired_at = now(), retired_by = p_by, retired_by_name = p_by_name where id = p_edition;
  select b.manufacturer into maker from public.spec_books b where b.id = ed.book_id;
  perform public.catalog_event(maker, p_edition, 'edition_retired', jsonb_build_object('label', ed.label), p_by, p_by_name);
  return jsonb_build_object('ok', true);
end $$;

/** A draft with every row of a published edition and the answers it was given, to correct. */
create or replace function public.catalog_edition_copy(p_edition bigint, p_label text, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare ed public.catalog_editions; maker text; n bigint;
begin
  select * into ed from public.catalog_editions where id = p_edition for share;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if ed.status = 'draft' then return jsonb_build_object('ok', false, 'reason', 'draft'); end if;
  insert into public.catalog_editions (book_id, label, reader, pages, price_pages, rows_read, file_name, file_path, file_bytes, file_sha256, copied_from, created_by, created_by_name)
  values (ed.book_id, btrim(p_label), ed.reader, ed.pages, ed.price_pages, ed.rows_read, ed.file_name, ed.file_path, ed.file_bytes, ed.file_sha256, ed.id, p_by, p_by_name) returning id into n;
  insert into public.catalog_price_groups (edition_id, table_key, table_label, position, label) select n, table_key, table_label, position, label from public.catalog_price_groups where edition_id = p_edition;
  insert into public.catalog_items (edition_id, seq, page, pdf_page, section, table_key, code, prices, counts_as, flags, answer, left_for, answered_by, answered_by_name, answered_at, printed_code, printed_prices)
  select n, seq, page, pdf_page, section, table_key, code, prices, counts_as, flags, answer, left_for, answered_by, answered_by_name, answered_at, printed_code, printed_prices from public.catalog_items where edition_id = p_edition;
  select b.manufacturer into maker from public.spec_books b where b.id = ed.book_id;
  perform public.catalog_event(maker, n, 'edition_copied', jsonb_build_object('label', btrim(p_label), 'from', ed.label), p_by, p_by_name);
  return jsonb_build_object('ok', true, 'edition', n);
end $$;

/** A draft let go, its rows with it. Its file's path is answered when no other edition has it, for the server to remove. */
create or replace function public.catalog_edition_delete(p_edition bigint, p_by text, p_by_name text) returns jsonb
language plpgsql set search_path = '' as $$
declare ed public.catalog_editions; maker text;
begin
  select * into ed from public.catalog_editions where id = p_edition for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if ed.status <> 'draft' then return jsonb_build_object('ok', false, 'reason', 'frozen'); end if;
  select b.manufacturer into maker from public.spec_books b where b.id = ed.book_id;
  delete from public.catalog_editions where id = p_edition;
  perform public.catalog_event(maker, p_edition, 'edition_deleted', jsonb_build_object('label', ed.label), p_by, p_by_name);
  return jsonb_build_object('ok', true, 'file', case when exists (select 1 from public.catalog_editions where file_path = ed.file_path) then null else ed.file_path end);
end $$;

/** Every edition of every book, counted: what the page's lists show. */
create or replace function public.catalog_overview(p_day date) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'manufacturers', (select jsonb_agg(jsonb_build_object('key', m.key, 'label', m.label, 'built_in', m.built_in, 'active', m.active, 'reader', m.reader,
        'pricing', (select jsonb_build_object('version', p.version, 'multiplier_e4', p.multiplier_e4, 'markup_bp', p.markup_bp, 'surcharge_bp', p.surcharge_bp, 'saved_by_name', p.saved_by_name, 'saved_at', p.saved_at)
                      from public.catalog_pricing p where p.manufacturer = m.key order by p.version desc limit 1)) order by m.sort, lower(m.label)) from public.manufacturers m),
    'books', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'manufacturer', b.manufacturer, 'name', b.name, 'current', public.catalog_edition_on(b.id, p_day)) order by b.id), '[]') from public.spec_books b),
    'editions', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'book_id', e.book_id, 'label', e.label, 'status', e.status, 'reader', e.reader, 'pages', e.pages, 'price_pages', e.price_pages, 'rows_read', e.rows_read,
        'file_name', e.file_name, 'file_bytes', e.file_bytes, 'copied_from', e.copied_from, 'starts_on', e.starts_on, 'created_by_name', e.created_by_name, 'created_at', e.created_at,
        'published_by_name', e.published_by_name, 'published_at', e.published_at, 'retired_by_name', e.retired_by_name, 'retired_at', e.retired_at,
        'items', c.items, 'flagged', c.flagged, 'review', c.review, 'left_out', c.left_out) order by e.created_at desc, e.id desc), '[]')
      from public.catalog_editions e, lateral (select count(*) items, count(*) filter (where jsonb_array_length(flags) > 0) flagged, count(*) filter (where jsonb_array_length(flags) > 0 and answer is null) review,
        count(*) filter (where answer = 'left_out') left_out from public.catalog_items i where i.edition_id = e.id) c));
$$;

-- ── An estimate and an offer may name an added manufacturer ────────────────
/** An offer's manufacturers: at least one, each a key by its shape, none twice. The server asks whether they exist. */
create or replace function public.catalog_maker_keys_ok(p text[]) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and cardinality(p) between 1 and 100 and (select bool_and(x ~ '^[a-z][a-z0-9_]{0,39}$') and count(*) = count(distinct x) from unnest(p) t(x));
$$;
alter table public.estimate_promotions drop constraint if exists estimate_promotions_eligible_makers_check;
alter table public.estimate_promotions add constraint estimate_promotions_eligible_makers_check check (public.catalog_maker_keys_ok(eligible_makers));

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

-- ── The books' files ───────────────────────────────────────────────────────
-- Private: no policy, so only the server reads or writes; a book goes up on a one-time
-- signed address. Production's storage schema; a database without one skips it.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('spec-books', 'spec-books', false) on conflict (id) do nothing;
  end if;
end $$;

-- ── Who may ────────────────────────────────────────────────────────────────
do $$
declare t text; f regprocedure;
begin
  foreach t in array array['manufacturers', 'catalog_pricing', 'spec_books', 'catalog_editions', 'catalog_price_groups', 'catalog_items', 'catalog_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and proname like 'catalog\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

commit;

select json_build_object(
  'manufacturers', (select json_agg(label order by sort, lower(label)) from public.manufacturers),
  'tables_with_rls', (select count(*) from pg_class where relnamespace = 'public'::regnamespace and relrowsecurity
                       and relname in ('manufacturers', 'catalog_pricing', 'spec_books', 'catalog_editions', 'catalog_price_groups', 'catalog_items', 'catalog_events')),
  'browser_policies', (select count(*) from pg_policies where schemaname = 'public' and tablename in ('manufacturers', 'catalog_pricing', 'spec_books', 'catalog_editions', 'catalog_price_groups', 'catalog_items', 'catalog_events')),
  'functions', (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'catalog\_%'),
  'browser_can', (select coalesce(bool_or(has_function_privilege('authenticated', oid, 'EXECUTE') or has_function_privilege('anon', oid, 'EXECUTE')), false) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'catalog\_%'),
  'service_role_can', (select bool_and(has_function_privilege('service_role', oid, 'EXECUTE')) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'catalog\_%'),
  'documents', (select json_build_object('all', count(*), 'invalid', count(*) filter (where public.estimate_doc_problem(doc) is not null)) from public.estimate_revisions),
  'offers', (select json_build_object('all', count(*), 'invalid', count(*) filter (where not public.catalog_maker_keys_ok(eligible_makers))) from public.estimate_promotions)
) as after_migration;
-- Expect: the seven manufacturers; tables_with_rls 7; browser_policies 0; functions 18;
-- browser_can false; service_role_can true; documents invalid 0; offers invalid 0.
-- The bucket: Storage lists "spec-books", private.
