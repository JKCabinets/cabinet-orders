/**
 * ⚠ HOW MANY OF WHAT, FOR EACH ROOM (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.38 point 5 and §6.39 points 6 and 7). Pure: the
 * builder's Quantities row, Before sending, the PDF and the customer's page all
 * read it from here, so they never disagree. Printed in every format; a number
 * alone, never a SKU.
 *
 *   - A category priced BY LINES is counted: its lines' quantities, each line as
 *     what it counts as -- set on the line, else "filler" when its SKU or
 *     description says so, else its category's. An empty row is no line.
 *   - ⚠ A category priced as ONE AMOUNT is never counted from its items (they are
 *     what someone chose to list, not what the amount covers): the team member
 *     types it.
 *   - Any number can be typed over. A quantity of none is not printed.
 */
import { filledLines, categoryName, type CountsAs, type EstimateCategory, type EstimateLine, type EstimateRoom } from "@/lib/estimateDoc";
import { categoryCents, qtyText } from "@/lib/estimateMath";

export type QuantityKind = Exclude<CountsAs, "none">;
/** In the order printed. */
export const QUANTITY_KINDS: QuantityKind[] = ["cabinet", "panel", "filler", "door", "trim", "hardware", "accessory"];
const WORDS: Record<QuantityKind, { one: string; many: string; label: string }> = {
  cabinet: { one: "cabinet", many: "cabinets", label: "Cabinets" },
  panel: { one: "finished panel", many: "finished panels", label: "Finished panels" },
  filler: { one: "filler", many: "fillers", label: "Fillers" },
  door: { one: "decorative door", many: "decorative doors", label: "Decorative doors" },
  trim: { one: "trim piece", many: "trim pieces", label: "Trim pieces" },
  hardware: { one: "hardware piece", many: "hardware pieces", label: "Hardware pieces" },
  accessory: { one: "accessory", many: "accessories", label: "Accessories" },
};
/** What a category's lines count as; null -- an Other category, counted under its own name. */
export const KIND_OF_CATEGORY: Record<EstimateCategory["kind"], QuantityKind | null> = {
  cabinets: "cabinet", panels: "panel", molding: "trim", hardware: "hardware", accessories: "accessory", other: null,
};
const FILLER_RE = /\bfillers?\b/i;

/** What one line counts as: a kind, its Other category's id, or null (not counted). */
export function countsAs(l: EstimateLine, c: EstimateCategory): string | null {
  if (l.counts_as === "none") return null;
  if (l.counts_as) return l.counts_as;
  if (FILLER_RE.test(l.item) || FILLER_RE.test(l.description)) return "filler";
  return KIND_OF_CATEGORY[c.kind] ?? c.id;
}

export interface RoomQuantity {
  /** A kind, or an Other category's id. */
  key: string;
  /** "Cabinets"; an Other category's own name. */
  label: string;
  /** From the lines, in hundredths; null when a one-amount category holds some of it: then it is typed. */
  counted: number | null;
  /** Typed over it; null when not. */
  typed: number | null;
  /** What prints: typed, else counted; null -- not known. */
  value: number | null;
  /** A priced category of the room is of this kind. */
  priced: boolean;
}

/** Every quantity a room could show: its priced categories' kinds, what its lines count as, and what was typed. */
export function roomQuantities(r: EstimateRoom): RoomQuantity[] {
  const counted = new Map<string, number>(), byAmount = new Set<string>(), priced = new Set<string>();
  for (const c of r.categories) {
    const own = KIND_OF_CATEGORY[c.kind] ?? c.id;
    if (categoryCents(c) !== 0) priced.add(own);
    if (c.method === "amount") { if (c.amount_cents > 0) byAmount.add(own); continue; }
    for (const l of filledLines(c.lines)) {
      const k = l.optional ? null : countsAs(l, c);
      if (k) counted.set(k, (counted.get(k) ?? 0) + l.qty_h);
    }
  }
  const others = r.categories.filter((c) => c.kind === "other");
  const keys = [...QUANTITY_KINDS, ...others.map((c) => c.id)]
    .filter((k) => priced.has(k) || counted.has(k) || r.quantities[k] !== undefined);
  return keys.map((key) => {
    const typed = r.quantities[key] ?? null, n = byAmount.has(key) ? null : counted.get(key) ?? 0;
    const other = others.find((c) => c.id === key);
    return { key, label: other ? categoryName(other) : WORDS[key as QuantityKind].label, counted: n, typed, value: typed ?? n, priced: priced.has(key) };
  });
}

/** "Floating shelves" -> "floating shelves"; a name's own capitals kept ("LED strips"). */
const lead = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
/** One quantity as printed: "14 cabinets", "1 finished panel", "3 floating shelves"; "" for none. */
export function quantityWords(q: Pick<RoomQuantity, "key" | "label" | "value">): string {
  if (!q.value) return "";
  const n = qtyText(q.value), one = q.value === 100, w = WORDS[q.key as QuantityKind];
  if (w) return `${n} ${one ? w.one : w.many}`;
  return q.label === "Other" ? `${n} other ${one ? "item" : "items"}` : `${n} ${lead(q.label)}`;
}
/** A room's quantities as the customer reads them, in order: ["14 cabinets", "3 finished panels", "2 fillers"]. */
export const printedQuantities = (r: EstimateRoom): string[] => roomQuantities(r).map(quantityWords).filter(Boolean);
