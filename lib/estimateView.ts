/**
 * ⚠ WHAT AN ESTIMATE SAYS TO ITS CUSTOMER -- ONE MODEL (2026-12-22, item 18 part
 * 1d; SESSION-HANDOFF-2026-11-06.md §6.36 points 1 and 4, §6.38 points 5 and 6,
 * §6.41 A6). The PDF (lib/estimatePdf) and the customer's page both draw THIS, so
 * they cannot disagree: every word and figure is made here, once.
 *
 * ⚠ IT NEVER HOLDS the customer's full name, address, email or phone -- what is
 * not in it cannot be drawn. "Prepared for Garrett B." (shortName). Nor anything
 * internal: the notes, a cost, the trade account's company, the tax-exempt reason,
 * who prepared it.
 *
 * ⚠ SKUs AND ITEM DESCRIPTIONS ONLY IN ITEMIZED (Garrett, 2026-12-21): in the other
 * two formats the model has none, so the server never sends them to a browser. A
 * ONE-AMOUNT category's items carry no price in any format (§6.31 point 2).
 *
 * ⚠ A LINE FROM 2020 (2026-12-23, §6.46) keeps 2020's number, and lists under it what it
 * was priced with -- each with its own number and "Included", never a price: the cabinet's
 * ONE price holds them. A no-charge line is there at $0.00. Itemized only: the other two
 * formats are as they were.
 *
 * `legacy`: an estimate SENT before Deploy 2 (its document stored at version 3 or
 * earlier) keeps the presentation it was sent with -- no quantities (§6.38 point 6).
 *
 * Pure: no clock, no database.
 */
import {
  CATEGORY_KINDS, categoryName, customerFinishWords, estimateRef,
  type CategoryKind, type EstimateCategory, type EstimateDoc, type EstimateLine, type EstimateRoom,
} from "@/lib/estimateDoc";
import { BRAND } from "@/lib/brand";
import { customerMaker } from "@/lib/estimateMakers";
import {
  categoryCents, discountRows, estimateTotals, groupDiscountStatus, lineCents, longDate, minus, money, percentText, qtyText, rateText, unitText, roomCents,
} from "@/lib/estimateMath";
import { printedQuantities } from "@/lib/estimateQuantities";

// ── The customer's name ────────────────────────────────────────────────────
const TITLE_RE = /^(mr|mrs|ms|miss|mx|dr|prof|rev)\.?$/i, SUFFIX_RE = /^(jr|sr|ii|iii|iv|md|phd|esq|dds|dvm)\.?$/i;
const BUSINESS_RE = /(^|[\s,])(l\.?l\.?c|l\.?l\.?p|p\.?l\.?l\.?c|inc|incorporated|corp|corporation|company|ltd|limited)\.?(?=$|[\s,])/i;
/** A business's name: it is not a person's, and "Desert L." would name no one. */
export function isBusinessName(name: string): boolean {
  const n = name.trim();
  return BUSINESS_RE.test(n) || /(^|[\s,])co\.(?=$|[\s,])/i.test(n) || (/[\s,]co$/i.test(n) && (n.includes("&") || n.split(/\s+/).length >= 3));
}
/**
 * ⚠ THE NAME'S RULE (§6.36 point 4), one function for the PDF, the page and
 * "Accepted … by": the first word and the last word's initial -- "Garrett B.";
 * "Mary Ann Smith" -> "Mary S."; a single word as it is; titles and suffixes
 * skipped; "Battles, Garrett" read the right way round. A business prints whole.
 */
export function shortName(name: string): string {
  const n = name.trim().replace(/\s+/g, " ");
  if (!n || isBusinessName(n)) return n;
  const comma = /^([^,]+),\s*([^,]+)$/.exec(n);
  const read = comma && !comma[2].split(" ").every((w) => SUFFIX_RE.test(w)) ? `${comma[2]} ${comma[1]}` : n;
  const words = read.replace(/,/g, " ").split(/\s+/).filter((w) => w && !TITLE_RE.test(w) && !SUFFIX_RE.test(w));
  if (words.length < 2) return words[0] ?? n;
  const initial = [...words[words.length - 1].replace(/^[^\p{L}\p{N}]+/u, "")][0];
  return initial ? `${words[0]} ${initial.toUpperCase()}.` : words[0];
}

// ── The model ──────────────────────────────────────────────────────────────
export type EstimateFormat = EstimateDoc["view"];
export const FORMAT_LABEL: Record<EstimateFormat, string> = { summary: "Category summary", rooms: "Room totals", itemized: "Itemized" };

/** `qty` "": none is said (a category priced as one amount, with no items). `unit`: "$81.98", or "3 for $58.00" when one of them is no whole cent. */
export interface ViewItem {
  sku: string; description: string; note: string; qty: string; unit: string | null; amount: string | null;
  /** 2020's own line number; "" on a line that is not from a design. */
  no: string;
  /** What the line was priced with: "1.1 RD-23, reduce to 23 inches deep", Included. */
  mods: ViewMod[];
}
/** `qty` "": as many as the item it is under. */
export interface ViewMod { no: string; sku: string; description: string; qty: string }
export const INCLUDED = "Included";
export interface ViewGroup {
  id: string; name: string;
  /** In a room of two or more finishes, the one a one-amount group is under. */
  under: string;
  amount: string;
  /** "Hardware sale, 10% off". */
  discounts: string[];
  items: ViewItem[];
}
export interface ViewRoom {
  id: string; name: string; total: string;
  /** "Waypoint Cabinetry · Shaker · Painted Linen" -- led by what each is on, in a room of two or more. */
  selections: string[];
  /** ["14 cabinets", "3 finished panels"]. */
  quantities: string[];
  /** Its groups' discounts, each led by its group -- where the groups themselves are not drawn. */
  discounts: string[];
  /** Category summary: its amount in each of `columns`, in their order. */
  cells: string[];
  /** Itemized only. */
  groups: ViewGroup[];
}
export interface EstimateView {
  ref: string;
  preparedFor: string;
  format: EstimateFormat;
  formatLabel: string;
  /** Each manufacturer once, its door style and finish combinations, and where. */
  makers: { maker: string; combos: { text: string; where: string }[] }[];
  measuredBy: string;
  /** Category summary's columns: a short head for the table, the name in full for a card. */
  columns: { key: CategoryKind; head: string; name: string }[];
  rooms: ViewRoom[];
  /** Every line above the total: the subtotal, each discount, delivery, tax, the measuring credit. */
  lines: { label: string; value: string }[];
  totalLabel: string;
  total: string;
  pendingNote: string;
  scope: string;
  note: string;
  nextStep: string;
  validThrough: string;
  validWhy: string;
  issued: string;
  taxNote: string;
}

const HEAD: Record<CategoryKind, string> = { cabinets: "Cabinets", hardware: "Hardware", molding: "Trim", panels: "Panels", accessories: "Accessories", other: "Other" };
const FULL: Record<CategoryKind, string> = { cabinets: "Cabinets", hardware: "Hardware", molding: "Molding & trim", panels: "Panels & fillers", accessories: "Accessories", other: "Other" };

/** A room as printed: its name, or "Room 2" while a draft has none (sending needs every room named). A room with nothing priced is left off. */
type PRoom = EstimateRoom & { label: string };
export const pricedRooms = (d: EstimateDoc): PRoom[] =>
  d.rooms.map((r, i) => ({ ...r, label: r.name.trim() || `Room ${i + 1}` })).filter((r) => roomCents(r) !== 0);
const kindCents = (r: EstimateRoom, k: CategoryKind) => r.categories.filter((c) => c.kind === k).reduce((t, c) => t + categoryCents(c), 0);

/** Scope's words: "Includes cabinets, hardware and trim." -- lower case unless the first word is a name (JK Line, HCI). */
const lead = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const sentence = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);

/**
 * A room's own selections, as the customer reads them (§6.31 point 3): its one
 * finish ("Select Cabinets · 460R · Maple Almond"), or -- two or more -- one each,
 * led by what it applies to ("Island: JK Line · Slab · White").
 */
export function roomSelections(r: EstimateRoom): string[] {
  const words = r.finishes.map((f) => ({ part: f.applies_to.trim(), text: customerFinishWords(f) })).filter((x) => x.text);
  if (r.finishes.length < 2) return words.map((x) => x.text);
  return words.map((x) => (x.part ? `${x.part}: ${x.text}` : x.text));
}
/** In a room of two or more finishes, the one a line (or a category) is under, by what it applies to; else "". */
function finishNote(r: EstimateRoom, finishId: string | null): string {
  if (r.finishes.length < 2 || !finishId) return "";
  const i = r.finishes.findIndex((f) => f.id === finishId);
  if (i < 0) return "";
  const f = r.finishes[i];
  return f.applies_to.trim() || customerFinishWords(f) || `Finish ${i + 1}`;
}

/** Cabinet selections: each manufacturer once (as chosen), its door style and finish combinations, and where. */
function makersOf(d: EstimateDoc): EstimateView["makers"] {
  const out: { maker: string; combos: { text: string; where: string[] }[] }[] = [];
  for (const r of pricedRooms(d)) for (const f of r.finishes) {
    const maker = customerMaker(f.maker, f.maker_other);
    const text = [f.door_style.trim(), f.finish.trim()].filter(Boolean).join(" · ");
    if (!maker && !text) continue;
    let g = out.find((x) => x.maker === maker);
    if (!g) out.push(g = { maker, combos: [] });
    let c = g.combos.find((x) => x.text === text);
    if (!c) g.combos.push(c = { text, where: [] });
    const part = f.applies_to.trim().toLowerCase();
    const w = r.finishes.length > 1 && part ? `${r.label} ${part}` : r.label;
    if (!c.where.includes(w)) c.where.push(w);
  }
  const several = out.reduce((n, g) => n + g.combos.length, 0) > 1;
  return out.map((g) => ({ maker: g.maker, combos: g.combos.map((c) => ({ text: c.text, where: several ? c.where.join(", ") : "" })) }));
}

/** A group's discounts, in words: "Hardware sale, 10% off"; "Floor model, $200.00 off door style 650F". */
export function groupDiscountWords(c: EstimateCategory, r: EstimateRoom): string[] {
  return c.discounts.flatMap((g) => {
    const d = groupDiscountStatus(g, c, r);
    if (d.cents === 0) return [];
    const f = g.finish_id ? r.finishes.find((x) => x.id === g.finish_id) : null;
    const on = !f ? "" : f.door_style.trim() ? ` door style ${f.door_style.trim()}` : ` ${finishNote(r, f.id)}`;
    return [`${d.label || "Discount"}, ${g.kind === "percent" ? percentText(g.percent_bp) : money(d.cents)} off${on}`];
  });
}

/** A one-amount category's items: whatever names something (an empty row is never printed). */
const itemsOf = (c: EstimateCategory): EstimateLine[] => c.lines.filter((l) => l.item.trim() || l.description.trim());
/** A line at no charge that a design put there: printed at $0.00, not left off as an unpriced one is. */
export const noCharge = (l: EstimateLine): boolean => l.source.kind === "design" && !l.optional && l.qty_h > 0 && lineCents(l) === 0;
const prints = (c: EstimateCategory): boolean => categoryCents(c) !== 0 || (c.method === "lines" && c.lines.some(noCharge));
function modsOf(l: EstimateLine): ViewMod[] {
  const of = l.source.kind === "design" ? l.source.qty : 1;
  return l.mods.map((m) => ({ no: m.no, sku: m.code, description: m.words, qty: m.qty === of ? "" : qtyText(Math.round((m.qty * l.qty_h) / of)) }));
}
/** ⚠ A maker's own "PROMO" on a code that adds to the price is not a promotion to the customer (§6.48): "WALBLK_PROMO" reads "WALBLK". */
const skuOf = (l: EstimateLine): string => (l.source.kind === "design" ? l.item.replace(/[_-]PROMO$/, "") : l.item);
const numberOf = (l: EstimateLine): string => (l.source.kind === "design" ? l.source.no : "");
function groupItems(r: EstimateRoom, c: EstimateCategory, legacy: boolean): ViewItem[] {
  if (c.method === "amount") {
    const items = itemsOf(c);
    // ⚠ ITS ONE AMOUNT IS ITS ONLY FIGURE (Garrett, 2026-12-18): its items print with their quantities, never a price.
    // ⚠ No quantity on it: "1" beside the room's "4 cabinets" read as one cabinet (1d). One sent before keeps the row it was sent with.
    if (items.length === 0) return [{ sku: "—", description: `${categoryName(c)}, one amount`, note: "", ...(legacy ? { qty: "1", unit: money(c.amount_cents) } : { qty: "", unit: null }), amount: money(c.amount_cents), no: "", mods: [] }];
    return items.map((l) => ({ sku: skuOf(l), description: l.description, note: finishNote(r, l.finish_id), qty: qtyText(l.qty_h), unit: null, amount: null, no: numberOf(l), mods: modsOf(l) }));
  }
  return c.lines.filter((l) => lineCents(l) !== 0 || noCharge(l)).map((l) => ({ sku: skuOf(l), description: l.description, note: finishNote(r, l.finish_id), qty: qtyText(l.qty_h),
    unit: unitText(l), amount: money(lineCents(l)), no: numberOf(l), mods: modsOf(l) }));
}

/** Valid through's reason, as printed under it: "When the measuring credit ends." */
function validReason(note: string): string {
  const m = /^Valid through [^,]+, \d{4}, (.+)$/.exec(note.trim());
  const why = (m ? m[1] : note).trim();
  return why ? sentence(why[0].toUpperCase() + why.slice(1)) : "";
}

/** The estimate, as its customer reads it. `format` overrides the document's own (the builder's three previews). */
export function estimateView(d: EstimateDoc, at: { number: number; revision: number; format?: EstimateFormat; legacy?: boolean }): EstimateView {
  const format = at.format ?? d.view, t = estimateTotals(d), rooms = pricedRooms(d);
  const pending = d.delivery.mode === "pending";
  const kinds = format === "summary" ? CATEGORY_KINDS.filter((k) => rooms.some((r) => r.categories.some((c) => c.kind === k && categoryCents(c) !== 0))) : [];
  const inc = d.included.trim().replace(/[.]$/, ""), exc = d.not_included.trim().replace(/[.]$/, "");
  const note = d.customer_notes.trim();
  return {
    ref: estimateRef(at.number, at.revision),
    preparedFor: shortName(d.customer.name),
    format, formatLabel: FORMAT_LABEL[format],
    makers: makersOf(d),
    measuredBy: d.measuring.measured_by === "jk" ? `Measured by ${BRAND.name}` : d.measuring.measured_by === "customer" ? "Measured by the customer" : "",
    columns: kinds.map((k) => ({ key: k, head: HEAD[k], name: FULL[k] })),
    rooms: rooms.map((r) => {
      const shown = r.categories.filter((c) => categoryCents(c) !== 0);
      return {
        id: r.id, name: r.label, total: money(roomCents(r)),
        selections: roomSelections(r),
        quantities: at.legacy ? [] : printedQuantities(r),
        discounts: format === "itemized" ? [] : shown.flatMap((c) => groupDiscountWords(c, r).map((w) => `${categoryName(c)}: ${w}`)),
        cells: kinds.map((k) => money(kindCents(r, k))),
        groups: format !== "itemized" ? [] : r.categories.filter(prints).map((c) => ({ id: c.id, name: categoryName(c), under: c.method === "amount" ? finishNote(r, c.finish_id) : "",
          amount: money(categoryCents(c)), discounts: groupDiscountWords(c, r), items: groupItems(r, c, !!at.legacy) })),
      };
    }),
    lines: [
      { label: "Rooms subtotal", value: money(t.subtotal) },
      ...discountRows(d, t).map((x) => ({ label: x.label, value: minus(x.cents) })),
      { label: "Delivery", value: d.delivery.mode === "priced" ? money(t.delivery) : d.delivery.mode === "included" ? "Included" : "Pending" },
      d.tax.exempt ? { label: "Estimated tax", value: "Tax exempt" } : { label: `Estimated tax · ${rateText(d.tax.rate_milli)}`, value: money(t.tax) },
      ...(t.credit > 0 ? [{ label: "Measuring credit", value: minus(t.credit) }] : []),
    ],
    totalLabel: pending ? "Total before delivery" : "Estimate total",
    total: money(t.total),
    pendingNote: pending ? "Delivery pending — an additional charge may apply." : "",
    scope: [inc && `Includes ${lead(inc)}.`, exc && `Excludes ${lead(exc)}.`].filter(Boolean).join(" "),
    note: note ? sentence(note) : "",
    nextStep: d.next_step.trim(),
    validThrough: longDate(d.valid_until),
    validWhy: d.valid_note ? validReason(d.valid_note) : "",
    issued: longDate(d.date),
    taxNote: "Final tax will be reflected on your purchase order or contract.",
  };
}
