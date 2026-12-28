/**
 * ⚠ AN ESTIMATE'S MONEY, IN ONE PLACE (2026-12-17, item 18; part 1a, revised for
 * parts 1b, 1c and 1d -- SESSION-HANDOFF-2026-11-06.md §6.24 point 6, §6.28 points
 * 4, 5, 7, §6.33 point 2 and §6.41 A).
 *
 * Whole cents, integers only, rounded half up exactly once where a rate meets an
 * amount. ONE function, `estimateTotals`, used by the builder (live, as you
 * type), the server (which stores the totals and never takes the browser's) and
 * the PDF -- so they can never disagree.
 *
 *   rooms subtotal
 *   − each group's     a percent of the lines it covers, or an amount off them
 *     own discount     once -- never more than they come to -- rounded once
 *                      (§6.41 A). ⚠ TAKEN FIRST (Garrett, 2026-12-22): it falls
 *                      on its lines in proportion, and what follows counts what
 *                      is left
 *   − the offers       each promotion chosen: its percent of ITS qualifying
 *                      amount, after those -- the categories it counts (the
 *                      Cabinets, unless set to every category) of the
 *                      MANUFACTURERS it counts, together toward one minimum (the
 *                      reduced amount again), each item once; a trade
 *                      promotion's percent is the customer's tier; or a
 *                      Manager's own discount of the whole estimate: its percent of
 *                      the subtotal, or a flat amount off it once, after those --
 *                      never more than what is left (§6.43 point 2)
 *   + delivery         when priced
 *   + tax              the rate × the taxable amount, by the tax treatment kept
 *                      in the document
 *   − measuring credit when applied and its conditions hold -- WITH any offer
 *                      (Garrett, 2026-12-17: "the credit always stacks")
 *   = the total        below $0.00 is a problem the save refuses
 *
 * Pure: no clock, no database. Every rule that needs a date reads the
 * document's own date (the estimate's date, Arizona's).
 */
import type {
  CategoryKind, EstimateDoc, EstimateCategory, EstimateLine, EstimateRoom, AppliedPromotion, GroupDiscount,
} from "@/lib/estimateDoc";
import { MAKER_KEYS, MAKER_SHORT, isListed, type Maker } from "@/lib/estimateMakers";

/** a × b / d, rounded half up -- exact (BigInt), for a, b ≥ 0 and d > 0. */
export function mulDivHalfUp(a: number, b: number, d: number): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(d) || a < 0 || b < 0 || d <= 0) {
    throw new Error(`mulDivHalfUp: whole non-negative numbers only (${a}, ${b}, ${d})`);
  }
  // BigInt(…), not 1n literals: tsconfig's target is below ES2020.
  const n = BigInt(a) * BigInt(b), D = BigInt(d);
  let q = n / D;
  if ((n - q * D) * BigInt(2) >= D) q += BigInt(1);
  return Number(q);
}

/**
 * A line's amount: qty (hundredths) × unit price, to the cent. ⚠ A 2020 line at the design's own
 * price is what the design came to for its whole quantity, rounded once (§6.47): 3 for $58.00
 * is $58.00, not 3 × $19.33. Another quantity is that much of it.
 */
export function lineCents(l: Pick<EstimateLine, "qty_h" | "unit_cents" | "source">): number {
  const s = l.source;
  return s.kind === "design" && s.amount_cents !== undefined && l.unit_cents === s.unit_cents ? mulDivHalfUp(s.amount_cents, l.qty_h, s.qty * 100) : mulDivHalfUp(l.qty_h, l.unit_cents, 100);
}
/** ⚠ Its unit price does not come to its amount: said as "3 for $58.00", never as a unit price. */
export const unitUneven = (l: Pick<EstimateLine, "qty_h" | "unit_cents" | "source">): boolean => mulDivHalfUp(l.qty_h, l.unit_cents, 100) !== lineCents(l);
export const unitText = (l: Pick<EstimateLine, "qty_h" | "unit_cents" | "source">): string => (unitUneven(l) ? `${qtyText(l.qty_h)} for ${money(lineCents(l))}` : money(l.unit_cents));

/** Lines that count: an optional line (later: an upgrade priced apart) never does. */
const counted = (c: EstimateCategory): EstimateLine[] => c.lines.filter((l) => !l.optional);

/** A category's amount: its one amount, or its lines -- whichever method is chosen (both are kept). */
export function categoryCents(c: EstimateCategory): number {
  return c.method === "amount" ? c.amount_cents : counted(c).reduce((s, l) => s + lineCents(l), 0);
}
/** The other method's amount, for the switch that shows both before asking. */
export function categoryCentsBy(c: EstimateCategory, method: EstimateCategory["method"]): number {
  return categoryCents({ ...c, method });
}

export const roomCents = (r: EstimateRoom): number => r.categories.reduce((s, c) => s + categoryCents(c), 0);

/**
 * The finish a line or a one-amount category is under: the one it names, or --
 * a room with ONE finish -- that one (§6.28 point 3: the Finish column shows only
 * with two or more).
 */
export function finishFor(r: EstimateRoom, finishId: string | null) {
  if (finishId) { const f = r.finishes.find((x) => x.id === finishId); if (f) return f; }
  return r.finishes.length === 1 ? r.finishes[0] : null;
}
function makerFor(r: EstimateRoom, finishId: string | null): Maker | null {
  const f = finishFor(r, finishId);
  return f && f.maker ? f.maker : null;
}

/** Does this line count toward an offer of these manufacturers? Its own yes/no, else its finish's manufacturer. */
export function lineEligible(l: EstimateLine, r: EstimateRoom, makers: readonly Maker[]): boolean {
  if (l.eligible !== null) return l.eligible;
  const m = makerFor(r, l.finish_id);
  return m !== null && makers.includes(m);
}

/** A one-amount category's eligible part: as set, else the whole when its finish's manufacturer counts, else nothing. */
export function amountEligibleCents(c: EstimateCategory, r: EstimateRoom, makers: readonly Maker[]): number {
  if (c.eligible_cents !== null) return Math.min(c.eligible_cents, c.amount_cents);
  const m = makerFor(r, c.finish_id);
  return m !== null && makers.includes(m) ? c.amount_cents : 0;
}

export function categoryEligibleCents(c: EstimateCategory, r: EstimateRoom, makers: readonly Maker[]): number {
  if (c.method === "amount") return amountEligibleCents(c, r, makers);
  return counted(c).filter((l) => lineEligible(l, r, makers)).reduce((s, l) => s + lineCents(l), 0);
}

// ── A discount on one group (§6.41 A) ──────────────────────────────────────
/** One group's discount, worked out. */
export type GroupDiscountStatus = {
  id: string; room_id: string; category_id: string; label: string; kind: GroupDiscount["kind"]; percent_bp: number; finish_id: string | null;
  /** What it covers, before it: its lines, or the one amount. */
  covers: number;
  cents: number;
  /** A flat amount over what it covers, held to it. */
  held: boolean;
};
/** Is a line under this discount? By the finish it goes by (finishFor: a room's one finish needs no choosing). */
const covered = (g: GroupDiscount, r: EstimateRoom, finishId: string | null): boolean => g.finish_id === null || finishFor(r, finishId)?.id === g.finish_id;
/** What a discount covers: the whole of a one-amount group (its one finish's), or its lines' sum. */
function coversCents(g: GroupDiscount, c: EstimateCategory, r: EstimateRoom, only?: (l: EstimateLine) => boolean): number {
  if (c.method === "amount") return covered(g, r, c.finish_id) ? c.amount_cents : 0;
  return counted(c).filter((l) => covered(g, r, l.finish_id) && (!only || only(l))).reduce((s, l) => s + lineCents(l), 0);
}
export function groupDiscountStatus(g: GroupDiscount, c: EstimateCategory, r: EstimateRoom): GroupDiscountStatus {
  const covers = coversCents(g, c, r);
  const cents = g.kind === "percent" ? mulDivHalfUp(covers, g.percent_bp, 10000) : Math.min(g.cents, covers);
  return { id: g.id, room_id: r.id, category_id: c.id, label: g.label.trim(), kind: g.kind, percent_bp: g.percent_bp, finish_id: g.finish_id,
    covers, cents, held: g.kind === "amount" && g.cents > covers };
}
/** Every group's discount of the document, in its order. */
export const groupDiscountsOf = (doc: EstimateDoc): GroupDiscountStatus[] =>
  doc.rooms.flatMap((r) => r.categories.flatMap((c) => c.discounts.map((g) => groupDiscountStatus(g, c, r))));
/** A category's own discounts, together. */
export const categoryDiscountCents = (c: EstimateCategory, r: EstimateRoom): number =>
  c.discounts.reduce((s, g) => s + groupDiscountStatus(g, c, r).cents, 0);

/** Does a promotion that counts `counts` count this category? */
export const countsCategory = (counts: "cabinets" | "all", kind: CategoryKind): boolean => counts === "all" || kind === "cabinets";

/** The part of a category's own discounts that falls on what an offer of these manufacturers counts, in proportion. */
function discountOnEligible(c: EstimateCategory, r: EstimateRoom, makers: readonly Maker[]): number {
  return c.discounts.reduce((s, g) => {
    const d = groupDiscountStatus(g, c, r);
    if (d.cents === 0) return s;
    const part = c.method === "amount" ? amountEligibleCents(c, r, makers) : coversCents(g, c, r, (l) => lineEligible(l, r, makers));
    return s + (part === d.covers ? d.cents : mulDivHalfUp(d.cents, part, d.covers));
  }, 0);
}
/**
 * The qualifying amount of one promotion: its categories, its manufacturers --
 * every line or amount counted once, whichever of them it is under, ⚠ AFTER its
 * group's own discount (§6.41 A4).
 */
export function qualifyingFor(doc: EstimateDoc, p: Pick<AppliedPromotion, "counts" | "eligible_makers">, onlyKinds?: Set<CategoryKind>): number {
  return doc.rooms.reduce((s, r) => s + r.categories
    .filter((c) => countsCategory(p.counts, c.kind) && (!onlyKinds || onlyKinds.has(c.kind)))
    .reduce((t, c) => t + categoryEligibleCents(c, r, p.eligible_makers) - discountOnEligible(c, r, p.eligible_makers), 0), 0);
}

export type OfferStatus = {
  promotion_id: number; label: string; percent_bp: number; qualifying: number; cents: number; applies: boolean; reason: string;
};
export type CreditStatus = { applies: boolean; reason: string };

export type EstimateTotals = {
  subtotal: number;
  /** Each group's own discount, taken first (§6.41 A). */
  groups: GroupDiscountStatus[];
  groupDiscount: number;
  /** Each promotion chosen, applying or not (and why). */
  offers: OfferStatus[];
  /** A Manager's own discount of the whole estimate. */
  manual: number;
  /** What it could take: the subtotal after the groups' own; a flat amount over it is held to it. */
  manualCovers: number;
  /** The groups', the offers' and a Manager's own discount, together. */
  discount: number;
  delivery: number;
  /** The amount taxed (before the rate). */
  taxable: number;
  tax: number;
  beforeCredit: number;
  credit: number;
  total: number;
  rooms: { id: string; cents: number }[];
  creditStatus: CreditStatus | null;
  /** Each thing a save refuses, in words ("The total is below $0.00."). Empty when none. */
  problems: string[];
};

/** The six figures the database keeps (and checks add up). */
export type StoredTotals = { subtotal: number; discount: number; delivery: number; tax: number; credit: number; total: number };
export const storedTotals = (t: EstimateTotals): StoredTotals =>
  ({ subtotal: t.subtotal, discount: t.discount, delivery: t.delivery, tax: t.tax, credit: t.credit, total: t.total });

/**
 * "Select, J&K, HCI or Waypoint"; all eight and every one added -- "every manufacturer's".
 * In the list's order, then any added, by the names given (`added`: key -> name); one with
 * none is "added manufacturers'".
 */
export function eligibleMakersText(makers: readonly Maker[], added: Readonly<Record<string, string>> = {}): string {
  if (MAKER_KEYS.every((k) => makers.includes(k)) && Object.keys(added).every((k) => makers.includes(k))) return "every manufacturer's";
  const names = [...new Set([...MAKER_KEYS.filter((k) => makers.includes(k)).map((k) => MAKER_SHORT[k]), ...makers.filter((k) => !isListed(k)).map((k) => added[k] ?? "added manufacturers'")])];
  return names.length <= 1 ? (names[0] ?? "no") : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}
/** The names of the added manufacturers this document has: what is said of it can name those. */
const addedNames = (doc: EstimateDoc): Record<string, string> =>
  Object.fromEntries(doc.rooms.flatMap((r) => r.finishes).filter((f) => f.maker && !isListed(f.maker)).map((f) => [f.maker, f.maker_other]));
const whatCounts = (p: Pick<AppliedPromotion, "counts" | "eligible_makers">, doc: EstimateDoc) =>
  `${eligibleMakersText(p.eligible_makers, addedNames(doc))} ${p.counts === "cabinets" ? "cabinetry" : "products"}`;

const kindOf = (doc: EstimateDoc, categoryId: string): CategoryKind => doc.rooms.flatMap((r) => r.categories).find((c) => c.id === categoryId)?.kind ?? "other";

/** The percent a promotion takes: its own, or -- a trade promotion -- the customer's tier. */
export function percentOf(doc: EstimateDoc, p: AppliedPromotion): number | null {
  if (!p.tier) return p.percent_bp;
  const k = doc.customer.kind;
  return k.trade === true && k.tier_bp !== null ? k.tier_bp : null;
}

/** One promotion: does it apply, and if not, why (chosen by the employee; this says whether it holds). */
export function offerStatus(doc: EstimateDoc, p: AppliedPromotion): OfferStatus {
  const qualifying = qualifyingFor(doc, p);
  const pct = percentOf(doc, p);
  const base = { promotion_id: p.promotion_id, label: p.label || p.name, percent_bp: pct ?? 0, qualifying, cents: 0 };
  const no = (reason: string): OfferStatus => ({ ...base, applies: false, reason });
  const name = p.name.toLowerCase();
  const k = doc.customer.kind;
  if (!p.active) return no(`The ${name} is switched off in Settings.`);
  if (p.starts_on && doc.date < p.starts_on) return no(`The ${name} starts ${longDate(p.starts_on)}.`);
  if (p.ends_on && doc.date > p.ends_on) return no(`The ${name} ended ${longDate(p.ends_on)}.`);
  if (p.customers !== "all" && k.trade === null) {
    return no(`Whether this customer is a trade account is not known yet${k.reason ? ` (${k.reason})` : ""}, so the ${name} waits.`);
  }
  if (p.customers === "retail" && k.trade === true) return no(`The ${name} is for retail customers; this is a trade account.`);
  if (p.customers === "trade" && k.trade !== true) return no(`The ${name} is for trade accounts only.`);
  if (pct === null) return no("This trade account's tier is not known: a Manager sets it on the customer.");
  if (p.first_time_only && !p.first_time_confirmed) return no("Answer the first-time customer question to apply the offer.");
  if (qualifying < p.minimum_cents) {
    const less = groupDiscountsOf(doc).some((g) => g.cents > 0 && countsCategory(p.counts, kindOf(doc, g.category_id)));
    return no(`The ${name} needs ${money(p.minimum_cents)} of ${whatCounts(p, doc)}; this estimate has ${money(qualifying)}${less ? " after its groups' discounts" : ""}.`);
  }
  if (qualifying === 0) return no(`There is no ${whatCounts(p, doc)} on this estimate.`);
  return { ...base, cents: mulDivHalfUp(qualifying, pct, 10000), applies: true, reason: "" };
}

/** Is the measuring credit in the document on? */
export function creditStatus(doc: EstimateDoc, subtotal: number): CreditStatus | null {
  const m = doc.measuring;
  if (!m.apply_credit) return null;
  // ⚠ THE VERIFIED PAYMENT (§6.28 point 7): the booking's fee as Shopify received it, set by the server.
  if (m.fee_paid_cents === null) return { applies: false, reason: "The measuring booking's payment is not verified as paid in Shopify." };
  if (m.credit_until && doc.date > m.credit_until) {
    return { applies: false, reason: `The measuring credit ended ${longDate(m.credit_until)}.` };
  }
  if (subtotal < m.credit_min_cents) {
    return { applies: false, reason: `The measuring credit needs a rooms subtotal of ${money(m.credit_min_cents)} or more; this estimate has ${money(subtotal)}.` };
  }
  return { applies: true, reason: "" };
}

/** The totals. Pure; the same answer in the builder, on the server and on the PDF. */
export function estimateTotals(doc: EstimateDoc): EstimateTotals {
  const rooms = doc.rooms.map((r) => ({ id: r.id, cents: roomCents(r) }));
  const subtotal = rooms.reduce((s, r) => s + r.cents, 0);
  const tax = doc.tax;
  const taxed = new Set<CategoryKind>(tax.taxable_categories);
  const taxableGoods = doc.rooms.reduce((s, r) => s + r.categories.filter((c) => taxed.has(c.kind)).reduce((t, c) => t + categoryCents(c), 0), 0);

  // Each group's own discount first; its part on taxed goods is its category's.
  const groups = groupDiscountsOf(doc);
  const groupDiscount = groups.reduce((s, g) => s + g.cents, 0);
  const groupOnTaxed = doc.rooms.reduce((s, r) => s + r.categories.filter((c) => taxed.has(c.kind)).reduce((t, c) => t + categoryDiscountCents(c, r), 0), 0);

  // Each offer, and the part of it that falls on taxed goods (in proportion to
  // its own qualifying amount: all of it while every category is taxed).
  const offers = doc.discounts.promotions.map((p) => offerStatus(doc, p));
  let discount = groupDiscount, discountOnTaxed = groupOnTaxed, manualCents = 0;
  const base = subtotal - groupDiscount;
  for (const [i, o] of offers.entries()) {
    if (!o.applies) continue;
    discount += o.cents;
    const taxedQ = qualifyingFor(doc, doc.discounts.promotions[i], taxed);
    discountOnTaxed += taxedQ === o.qualifying ? o.cents : mulDivHalfUp(o.cents, taxedQ, o.qualifying);
  }
  const manual = doc.discounts.manual;
  if (manual) {
    const taxedBase = taxableGoods - groupOnTaxed;
    const m = manualCents = manual.kind === "amount" ? Math.min(manual.cents, base) : mulDivHalfUp(base, manual.percent_bp, 10000);
    discount += m;
    discountOnTaxed += taxedBase === base || base === 0 ? m : mulDivHalfUp(m, taxedBase, base);
  }

  const delivery = doc.delivery.mode === "priced" ? doc.delivery.cents : 0;
  const cs = creditStatus(doc, subtotal);
  const credit = cs?.applies ? doc.measuring.credit_cents : 0;

  let taxable = taxableGoods - (tax.discount_before_tax ? discountOnTaxed : 0) + (tax.delivery_taxed ? delivery : 0)
    - (tax.credit_before_tax ? credit : 0);
  if (taxable < 0) taxable = 0;
  const taxCents = tax.exempt ? 0 : mulDivHalfUp(taxable, tax.rate_milli, 100000);

  const beforeCredit = subtotal - discount + delivery + taxCents;
  const total = beforeCredit - credit;
  const problems: string[] = [];
  if (discount > subtotal) problems.push("The discounts are more than the rooms subtotal.");
  if (total < 0) problems.push("The total is below $0.00.");
  return { subtotal, groups, groupDiscount, offers, manual: manualCents, manualCovers: base, discount, delivery, taxable, tax: taxCents, beforeCredit, credit, total, rooms, creditStatus: cs, problems };
}

/**
 * ⚠ THE DISCOUNTS AS PRINTED, one list for the builder's summary, the PDF and the
 * customer's page: each group's (one line for the same name and percent, or the
 * same name of flat amounts, in several rooms -- §6.41 A6), then each offer, then
 * a Manager's own. Only what takes something off.
 */
export function discountRows(doc: EstimateDoc, t: EstimateTotals): { key: string; label: string; cents: number; kind: "group" | "offer" | "manual" }[] {
  const rows: { key: string; label: string; cents: number; kind: "group" | "offer" | "manual" }[] = [];
  for (const g of t.groups) {
    if (g.cents === 0) continue;
    const label = g.kind === "percent" ? `${g.label || "Discount"} · ${percentText(g.percent_bp)}` : g.label || "Discount";
    const same = rows.find((r) => r.key === `group:${g.kind}:${label}`);
    if (same) same.cents += g.cents; else rows.push({ key: `group:${g.kind}:${label}`, label, cents: g.cents, kind: "group" });
  }
  for (const o of t.offers) if (o.applies && o.cents > 0) rows.push({ key: `offer-${o.promotion_id}`, label: `${o.label} · ${percentText(o.percent_bp)}`, cents: o.cents, kind: "offer" });
  const m = doc.discounts.manual;
  if (m && t.manual > 0) rows.push({ key: "manual", label: m.kind === "percent" ? `${m.label.trim() || "Discount"} · ${percentText(m.percent_bp)}` : m.label.trim() || "Discount", cents: t.manual, kind: "manual" });
  return rows;
}

/**
 * The tax treatment in words, from its switches -- Settings and the builder say
 * the rule as it IS (§6.28 point 5; 1a's fixed sentence contradicted a ticked box).
 */
export function taxTreatmentWords(t: { taxable_categories: CategoryKind[]; delivery_taxed: boolean; discount_before_tax: boolean; credit_before_tax: boolean }, labels: Record<CategoryKind, string>, all: readonly CategoryKind[]): string {
  const taxed = all.filter((k) => t.taxable_categories.includes(k));
  const what = taxed.length === all.length ? "Every category is taxed."
    : taxed.length === 0 ? "No category is taxed."
    : `Taxed: ${taxed.map((k) => labels[k]).join(", ")}; not ${all.filter((k) => !taxed.includes(k)).map((k) => labels[k]).join(", ")}.`;
  return [what,
    t.discount_before_tax ? "Discounts reduce the taxable amount." : "Discounts do not reduce the taxable amount.",
    t.delivery_taxed ? "Delivery is taxable." : "Delivery is not taxed.",
    t.credit_before_tax ? "The measuring credit applies before tax." : "The measuring credit applies after tax.",
  ].join(" ");
}

// ── Words and figures ──────────────────────────────────────────────────────
const fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$1,301.20"; a negative amount with a true minus, "−$787.18". */
export const money = (c: number): string => `${c < 0 ? "−" : ""}$${fmt.format(Math.abs(c) / 100)}`;
/** A deduction as printed: "−$787.18". */
export const minus = (c: number): string => `−$${fmt.format(Math.abs(c) / 100)}`;
/** Quantity from hundredths: 200 -> "2", 150 -> "1.5", 125 -> "1.25". */
export const qtyText = (h: number): string => (h % 100 === 0 ? String(h / 100) : (h / 100).toFixed(2).replace(/0$/, ""));
/** A percent from basis points: 500 -> "5%", 750 -> "7.5%", 1250 -> "12.5%". */
export const percentText = (bp: number): string => `${Number((bp / 100).toFixed(2))}%`;
/** A tax rate from thousandths of a percent: 8950 -> "8.95%". */
export const rateText = (milli: number): string => `${Number((milli / 1000).toFixed(3))}%`;

/** Dollars typed by a person -> cents, or null when it is not an amount ("1,240.5" -> 124050). */
export function parseMoney(s: string): number | null {
  const t = s.trim().replace(/[$,\s]/g, "");
  if (!/^\d{1,10}(\.\d{0,2})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  return Number(w) * 100 + Number((f + "00").slice(0, 2));
}
/** A quantity typed -> hundredths, or null ("2" -> 200, "1.5" -> 150). */
export function parseQty(s: string): number | null {
  const t = s.trim().replace(/,/g, "");
  if (!/^\d{1,4}(\.\d{0,2})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  return Number(w) * 100 + Number((f + "00").slice(0, 2));
}
/** A percent typed, its sign or not -> basis points ("5" or "5%" -> 500, "7.5 %" -> 750). */
export function parsePercent(s: string): number | null {
  const t = s.trim().replace(/%$/, "").trim();
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  return Number(w) * 100 + Number((f + "00").slice(0, 2));
}
/** Cents as typed money: 124050 -> "1,240.50"; for an input's value. */
export const moneyInput = (c: number): string => fmt.format(c / 100);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2027-01-15" -> "January 15, 2027" (the calendar date; no time zone involved). */
export function longDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}
/** "2027-01-15" -> "Jan 15, 2027". */
export function shortDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return `${MONTHS[Number(m[2]) - 1].slice(0, 3)} ${Number(m[3])}, ${m[1]}`;
}
/** Arizona's calendar date now (UTC-7 all year: no daylight saving). */
export function arizonaToday(now: Date = new Date()): string {
  return new Date(now.getTime() - 7 * 3600 * 1000).toISOString().slice(0, 10);
}
/** Arizona's calendar date of an instant. */
export const arizonaDateOf = (iso: string): string => arizonaToday(new Date(iso));
/** "2026-12-16" + 30 -> "2027-01-15". */
export function addDays(ymd: string, days: number): string {
  const t = Date.parse(`${ymd}T00:00:00Z`);
  return new Date(t + days * 86400000).toISOString().slice(0, 10);
}
/** Whole days from a to b ("2026-12-16" -> "2027-01-15" is 30). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}
