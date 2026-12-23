/**
 * MANUFACTURERS & SPEC BOOKS (2026-12-22, item 22, Import A;
 * SESSION-HANDOFF-2026-11-06.md §6.40 as amended by §6.41 B). What a price book, once
 * read, is: its price tables (each with its columns, in the book's order) and one row
 * for each code printed. Pure: the page reads a book in the browser, the server checks
 * and keeps it, and the tests read the same.
 *
 * ⚠ A ROW IS KEPT AS PRINTED. What looks wrong is a FLAG on it, never a repair: a person
 * says "as printed", corrects it, or leaves it out, and both are kept on record.
 */
export type CountsAs = "cabinet" | "panel" | "filler" | "door" | "trim" | "hardware" | "accessory" | "none";
export const COUNTS_AS: { key: CountsAs; label: string }[] = [
  { key: "cabinet", label: "Cabinet" }, { key: "panel", label: "Finished panel" }, { key: "filler", label: "Filler" }, { key: "door", label: "Decorative door" },
  { key: "trim", label: "Trim piece" }, { key: "hardware", label: "Hardware" }, { key: "accessory", label: "Accessory" }, { key: "none", label: "Not counted" },
];
/** One price column: its short key in its table, and what the book prints over it. */
export type PriceGroup = { key: string; label: string };
/** A layout of the book: six columns for the cabinets, three for the rest (Waypoint). */
export type PriceTable = { key: string; label: string; groups: PriceGroup[] };

export type FlagKind = "unread" | "no_code" | "code_cut" | "price_unread" | "two_prices" | "price_order";
/** Why a row needs a look, in words; `with`: the other row, for a code printed twice. */
export type Flag = { kind: FlagKind; text: string; with?: number };
export type BookRow = {
  /** Its place in the book, from 1. */
  seq: number;
  /** "P-23"; a sheet's row, "Row 14". */
  page: string;
  /** The same page counted from the front of the PDF, to open it there; null for a sheet. */
  pdf_page: number | null;
  section: string;
  code: string;
  /** The table its prices are of. */
  table: string;
  /** Cents, in the table's order; null -- not offered, or not read (then flagged). */
  prices: (number | null)[];
  counts_as: CountsAs;
  flags: Flag[];
};
export type BookRead = {
  /** Which reader, and its version: a book read again by a later one is a new edition. */
  reader: string;
  pages: number;
  price_pages: number;
  /** Rows with prices found, before the repeats (a code printed again at the same prices is one item). */
  rows_read: number;
  tables: PriceTable[];
  /** ⚠ A line with an amount that no rule could take is a row too: no code, no price, flagged `unread` with its words. */
  rows: BookRow[];
};
export const LIMITS = { rows: 12_000, tables: 8, groups: 40, text: 240, code: 80, cents: 100_000_000 } as const;
/** The last part of a section's words: "WALL CABINET • 15” HIGH · STANDARD DOOR" -> "STANDARD DOOR". */
export const sectionEnd = (section: string): string => section.split(" · ").pop() ?? "";
/** A code as it is looked up: capitals, single spaces. */
export const codeKey = (code: string): string => code.toUpperCase().replace(/\s+/g, " ").trim();

// ── What the browser read, checked by the server ───────────────────────────
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number, min = 0): v is string => typeof v === "string" && v.length >= min && v.length <= max && !/[\u0000-\u001f]/.test(v);
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;
const FLAGS: readonly FlagKind[] = ["unread", "no_code", "code_cut", "price_unread", "two_prices", "price_order"];
/** ⚠ Strict: anything not exactly this is refused, saying which part. The database takes only what passed here. */
export function readBookRead(v: unknown): BookRead | { problem: string } {
  if (!obj(v) || !str(v.reader, 40, 1) || !whole(v.pages, 0, 5000) || !whole(v.price_pages, 0, 5000) || !whole(v.rows_read, 1, LIMITS.rows)) return { problem: "What was read of the book could not be checked. Read it again." };
  if (!Array.isArray(v.tables) || v.tables.length < 1 || v.tables.length > LIMITS.tables) return { problem: "No price table was found in it." };
  const tables: PriceTable[] = [];
  for (const t of v.tables as unknown[]) {
    if (!obj(t) || !str(t.key, 20, 1) || !/^[a-z][a-z0-9]*$/.test(t.key) || tables.some((x) => x.key === t.key) || !str(t.label, LIMITS.text, 1) || !Array.isArray(t.groups) || t.groups.length < 1 || t.groups.length > LIMITS.groups) return { problem: "A price table could not be checked." };
    const groups: PriceGroup[] = [];
    for (const g of t.groups as unknown[]) { if (!obj(g) || g.key !== `g${groups.length + 1}` || !str(g.label, LIMITS.text, 1)) return { problem: `${t.label}: its columns could not be checked.` }; groups.push({ key: g.key as string, label: g.label }); }
    tables.push({ key: t.key, label: t.label, groups });
  }
  if (!Array.isArray(v.rows) || v.rows.length < 1 || v.rows.length > LIMITS.rows) return { problem: `A price book has 1 to ${LIMITS.rows.toLocaleString("en-US")} rows.` };
  const rows: BookRow[] = [], seqs = new Set<number>();
  for (const r of v.rows as unknown[]) {
    const n = `Row ${rows.length + 1}`;
    if (!obj(r) || !whole(r.seq, 1, 1_000_000) || seqs.has(r.seq) || !str(r.page, 40, 1) || !(r.pdf_page === null || whole(r.pdf_page, 1, 5000)) || !str(r.section, LIMITS.text) || !str(r.code, LIMITS.code)
        || !COUNTS_AS.some((c) => c.key === r.counts_as)) return { problem: `${n} could not be checked.` };
    const table = tables.find((t) => t.key === r.table);
    if (!table || !Array.isArray(r.prices) || r.prices.length !== table.groups.length || !r.prices.every((p) => p === null || whole(p, 0, LIMITS.cents))) return { problem: `${n} (${r.code || "no code"}): its prices could not be checked.` };
    if (!Array.isArray(r.flags) || r.flags.length > 60) return { problem: `${n}: could not be checked.` };
    const flags: Flag[] = [];
    for (const f of r.flags as unknown[]) {
      if (!obj(f) || !FLAGS.includes(f.kind as FlagKind) || !str(f.text, 1000, 1) || !(f.with === undefined || whole(f.with, 1, 1_000_000))) return { problem: `${n}: could not be checked.` };
      flags.push(f.with === undefined ? { kind: f.kind as FlagKind, text: f.text } : { kind: f.kind as FlagKind, text: f.text, with: f.with as number });
    }
    // ⚠ A row with nothing to look it up by must have been flagged: it can never go in unseen.
    if (!r.code && !flags.length) return { problem: `${n} has no code and was not flagged.` };
    seqs.add(r.seq);
    rows.push({ seq: r.seq, page: r.page, pdf_page: r.pdf_page as number | null, section: r.section, code: r.code, table: table.key, prices: r.prices as (number | null)[], counts_as: r.counts_as as CountsAs, flags });
  }
  return { reader: v.reader, pages: v.pages, price_pages: v.price_pages, rows_read: v.rows_read, tables, rows };
}
