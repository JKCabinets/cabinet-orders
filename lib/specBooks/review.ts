/**
 * What to look at in a price book, and what changed since the last one (2026-12-22, item
 * 22, Import A; §6.40 "the book itself has errors, so what is read must be reviewed").
 * Pure. The same checks for a book read from its PDF and for a price sheet.
 */
import { codeKey, sectionEnd, type BookRow, type Flag, type PriceTable } from "./types";

const usd = (c: number): string => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** A column's first name: "400 Series Maple, Painted · D Series Duraform" -> "400 Series Maple, Painted". */
export const shortLabel = (label: string): string => label.split(" · ")[0];
const words = (s: string): string => { const t = (sectionEnd(s).split("•").pop() ?? "").trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
const same = (a: readonly (number | null)[], b: readonly (number | null)[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The flags that need the whole book: ⚠ a code printed twice at different prices (the
 * second is flagged, naming the first; twice at the SAME prices is one item, kept once),
 * and, where the columns run from the dearest to the least, a row whose cheaper column
 * costs more. `descending`: the tables whose columns are in that order.
 */
export function checkWhole(rows: BookRow[], tables: readonly PriceTable[], descending: readonly string[]): BookRow[] {
  const first = new Map<string, BookRow>(), out: BookRow[] = [];
  for (const r of rows) {
    const key = `${r.table}|${codeKey(r.code)}`;
    const cut = r.flags.some((f) => f.kind === "unread" || f.kind === "no_code" || f.kind === "code_cut");
    const before = r.code && !cut ? first.get(key) : undefined;
    if (before && same(before.prices, r.prices)) continue;
    const flags: Flag[] = [...r.flags];
    if (before) {
      const i = r.prices.findIndex((p, k) => p !== before.prices[k]);
      const under = (x: BookRow) => `${amount(x.prices[i])} on ${x.page}${words(x.section) && words(before.section) !== words(r.section) ? ` under “${words(x.section)}”` : ""}`;
      flags.push({ kind: "two_prices", with: before.seq, text: `Listed twice: ${under(before)}, and ${under(r)}.` });
    } else if (r.code && !cut) first.set(key, r);
    if (descending.includes(r.table) && !flags.some((f) => f.kind === "price_unread")) {
      const groups = tables.find((t) => t.key === r.table)?.groups ?? [];
      let hi: { cents: number; i: number } | null = null;
      for (let i = r.prices.length - 1; i >= 0; i--) {
        const p = r.prices[i];
        if (p === null) continue;
        if (hi && p < hi.cents) { flags.push({ kind: "price_order", text: `${shortLabel(groups[hi.i]?.label ?? "A later column")} is ${usd(hi.cents)}, more than ${shortLabel(groups[i]?.label ?? "the column before it")} at ${usd(p)}.` }); break; }
        if (!hi || p > hi.cents) hi = { cents: p, i };
      }
    }
    out.push({ ...r, flags });
  }
  return out;
}
const amount = (p: number | null): string => (p === null ? "not offered" : usd(p));

export type Change = { code: string; table: string; page: string; was: (number | null)[] | null; now: (number | null)[] | null };
export type Compared = { added: Change[]; removed: Change[]; changed: Change[]; same: number };
type Priced = Pick<BookRow, "code" | "table" | "page" | "prices">;
/** Every item added, removed or at another price, the new edition against the one before. A code listed twice is compared by its first row. */
export function compareEditions(before: readonly Priced[], now: readonly Priced[]): Compared {
  const index = (rows: readonly Priced[]) => { const m = new Map<string, Priced>(); for (const r of rows) { const k = `${r.table}|${codeKey(r.code)}`; if (r.code && !m.has(k)) m.set(k, r); } return m; };
  const a = index(before), b = index(now), out: Compared = { added: [], removed: [], changed: [], same: 0 };
  for (const [k, r] of b) {
    const was = a.get(k);
    if (!was) out.added.push({ code: r.code, table: r.table, page: r.page, was: null, now: r.prices });
    else if (same(was.prices, r.prices)) out.same++;
    else out.changed.push({ code: r.code, table: r.table, page: r.page, was: was.prices, now: r.prices });
  }
  for (const [k, r] of a) if (!b.has(k)) out.removed.push({ code: r.code, table: r.table, page: r.page, was: r.prices, now: null });
  return out;
}
