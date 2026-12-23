/**
 * ⚠ HOW MANY OF WHAT, FOR EACH ROOM (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.38 point 5, §6.39 points 6 and 7, and §6.43 point
 * 1). Pure: the builder's groups, Before sending, the PDF and the customer's page all
 * read it from here, so they never disagree. Printed in every format; a number alone,
 * never a SKU.
 *
 *   - ⚠ EACH GROUP HAS ITS OWN NUMBER (§6.43 point 1; Garrett: "The Cabinet qty should
 *     be up and inside the group and next to finish and amount"), and the room prints
 *     their sum: a kitchen's main cabinets and its island are two groups.
 *   - A group priced BY LINES is counted: its lines' quantities, each line as
 *     what it counts as -- set on the line, else "filler" when its SKU or
 *     description says so, else its category's. An empty row is no line.
 *   - ⚠ A group priced as ONE AMOUNT is never counted from its items (they are
 *     what someone chose to list, not what the amount covers): the team member
 *     types it.
 *   - Any number can be typed over. A quantity of none is not printed.
 *   - Fillers and decorative doors are no group's own: typed for the room.
 *   - A number typed for the ROOM before §6.43 is its one group's; in a room of two
 *     it stands until either group's is typed (lib/estimateDoc groupQuantities).
 */
import { QUANTITY_OF, filledLines, categoryName, type CountsAs, type EstimateCategory, type EstimateLine, type EstimateRoom } from "@/lib/estimateDoc";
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
const FILLER_RE = /\bfillers?\b/i;

/** What a category's own number is of: its kind's, or -- an Other one -- itself. */
const ownKey = (c: Pick<EstimateCategory, "id" | "kind">): string => QUANTITY_OF[c.kind] ?? c.id;

/** What one line counts as: a kind, its Other category's id, or null (not counted). */
export function countsAs(l: EstimateLine, c: EstimateCategory): string | null {
  if (l.counts_as === "none") return null;
  if (l.counts_as) return l.counts_as;
  if (FILLER_RE.test(l.item) || FILLER_RE.test(l.description)) return "filler";
  return ownKey(c);
}

/** What a category's lines come to, of each thing they count as, in hundredths. */
function lineCounts(c: EstimateCategory): Map<string, number> {
  const out = new Map<string, number>();
  if (c.method === "lines") for (const l of filledLines(c.lines)) {
    const k = l.optional ? null : countsAs(l, c);
    if (k) out.set(k, (out.get(k) ?? 0) + l.qty_h);
  }
  return out;
}

export interface GroupQuantity {
  /** A kind, or an Other category's id. */
  key: string;
  /** "Cabinets"; an Other category's own name. */
  label: string;
  /** From its lines, in hundredths; null for one amount: then it is typed. */
  counted: number | null;
  /** Typed over it; null when not. */
  typed: number | null;
  /** What it adds to the room: typed, else counted; null -- not known. */
  value: number | null;
  priced: boolean;
}
const labelOf = (key: string, c?: EstimateCategory): string => WORDS[key as QuantityKind]?.label ?? (c ? categoryName(c) : "");
/** Are there other groups of this one's kind in the room? */
export const oneOfSeveral = (r: Pick<EstimateRoom, "categories">, c: Pick<EstimateCategory, "id" | "kind">): boolean =>
  c.kind !== "other" && r.categories.some((x) => x.id !== c.id && x.kind === c.kind);

/** One group's own number: how many of what it is. */
export function groupQuantity(r: EstimateRoom, c: EstimateCategory): GroupQuantity {
  const key = ownKey(c);
  const counted = c.method === "amount" ? (c.amount_cents > 0 ? null : 0) : lineCounts(c).get(key) ?? 0;
  const typed = r.quantities[c.id] ?? null;
  return { key, label: labelOf(key, c), counted, typed, value: typed ?? counted, priced: categoryCents(c) !== 0 };
}
/** A number typed for the ROOM: it stands over its groups' own; null when there is none. (A room's one group takes it over: groupQuantities.) */
export const roomTyped = (r: EstimateRoom, kind: QuantityKind): number | null => r.quantities[kind] ?? null;

export interface RoomQuantity {
  /** A kind, or an Other category's id. */
  key: string;
  /** "Cabinets"; an Other category's own name. */
  label: string;
  /** From the lines, in hundredths; null when a one-amount category holds some of it: then it is typed. */
  counted: number | null;
  /** Typed for the room, over its groups' own; null when not. */
  typed: number | null;
  /** What prints: the room's number, else its groups' together; null -- one of them is not known. */
  value: number | null;
  /** A priced category of the room is of this kind. */
  priced: boolean;
}

/** Every quantity a room could show: its groups' own, what else its lines count as, and what was typed for the room. */
export function roomQuantities(r: EstimateRoom): RoomQuantity[] {
  const counts = r.categories.map((c) => ({ c, own: ownKey(c), lines: lineCounts(c) }));
  const others = r.categories.filter((c) => c.kind === "other");
  const out: RoomQuantity[] = [];
  for (const key of [...QUANTITY_KINDS, ...others.map((c) => c.id)]) {
    const groups = counts.filter((x) => x.own === key).map((x) => groupQuantity(r, x.c));
    // What another group's lines count as this: a filler among the cabinets.
    const elsewhere = counts.filter((x) => x.own !== key && x.lines.has(key));
    const apart = elsewhere.reduce((s, x) => s + (x.lines.get(key) ?? 0), 0);
    const typed = key.startsWith("c_") ? null : roomTyped(r, key as QuantityKind), priced = groups.some((g) => g.priced);
    if (!priced && typed === null && elsewhere.length === 0 && !groups.some((g) => g.typed !== null) && !counts.some((x) => x.own === key && x.lines.has(key))) continue;
    const sum = (of: (g: GroupQuantity) => number | null) => groups.reduce<number | null>((s, g) => { const v = of(g); return s === null || v === null ? null : s + v; }, apart);
    out.push({ key, label: labelOf(key, others.find((c) => c.id === key)), counted: sum((g) => g.counted), typed, value: typed ?? sum((g) => g.value), priced });
  }
  return out;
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
