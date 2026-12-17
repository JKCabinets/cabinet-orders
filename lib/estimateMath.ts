/**
 * ⚠ AN ESTIMATE'S MONEY, IN ONE PLACE (2026-12-17, item 18 part 1a; the design:
 * SESSION-HANDOFF-2026-11-06.md §6.23 point 5 and §6.24 point 6).
 *
 * Whole cents, integers only, rounded half up exactly once where a rate meets an
 * amount. ONE function, `estimateTotals`, used by the builder (live, as you
 * type), the server (which stores the totals and never takes the browser's) and
 * the page -- so the three can never disagree. Floating point gets the mockup's
 * figures right only by luck: 5% of $1,281.10 is $64.055, which
 * `Math.round(x * 100) / 100` makes $64.05; here it is $64.06.
 *
 *   rooms subtotal
 *   − the discount     a promotion: its percent of the QUALIFYING amount (the
 *                      eligible lines and the eligible parts of one-amount
 *                      categories); one of its own: its percent of the subtotal
 *   + delivery         when priced
 *   + tax              the rate × the taxable amount, by the tax treatment kept
 *                      in the document (the mockup's rule: every category, less
 *                      the discount; delivery and the credit not)
 *   − measuring credit when applied and the subtotal reaches its minimum
 *   = the total        below $0.00 is a problem the save refuses
 *
 * Pure: no clock, no database. Every rule that needs a date reads the
 * document's own date (the estimate's date, Arizona's).
 */
import type { CabinetLine, CategoryKind, EstimateDoc, EstimateCategory, EstimateLine, EstimateRoom } from "@/lib/estimateDoc";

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

/** A line's amount: qty (hundredths) × unit price, to the cent. */
export const lineCents = (l: Pick<EstimateLine, "qty_h" | "unit_cents">): number => mulDivHalfUp(l.qty_h, l.unit_cents, 100);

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

function finishLine(r: EstimateRoom, finishId: string | null): CabinetLine | null {
  if (!finishId) return null;
  return r.finishes.find((f) => f.id === finishId)?.line ?? null;
}

/** Does this line count toward a promotion with these eligible cabinet lines? Its own yes/no, else its finish's line. */
export function lineEligible(l: EstimateLine, r: EstimateRoom, eligible: readonly CabinetLine[]): boolean {
  if (l.eligible !== null) return l.eligible;
  const line = finishLine(r, l.finish_id);
  return line !== null && eligible.includes(line);
}

/** A one-amount category's eligible part: as set, else the whole when its finish's line is eligible, else nothing. */
export function amountEligibleCents(c: EstimateCategory, r: EstimateRoom, eligible: readonly CabinetLine[]): number {
  if (c.eligible_cents !== null) return Math.min(c.eligible_cents, c.amount_cents);
  const line = finishLine(r, c.finish_id);
  return line !== null && eligible.includes(line) ? c.amount_cents : 0;
}

export function categoryEligibleCents(c: EstimateCategory, r: EstimateRoom, eligible: readonly CabinetLine[]): number {
  if (c.method === "amount") return amountEligibleCents(c, r, eligible);
  return counted(c).filter((l) => lineEligible(l, r, eligible)).reduce((s, l) => s + lineCents(l), 0);
}

export type PromotionStatus = { applies: boolean; reason: string; qualifying: number };
export type CreditStatus = { applies: boolean; reason: string };

export type EstimateTotals = {
  subtotal: number;
  /** The amount the promotion's percent is taken of (0 without a promotion). */
  qualifying: number;
  discount: number;
  delivery: number;
  /** The amount taxed (before the rate). */
  taxable: number;
  tax: number;
  beforeCredit: number;
  credit: number;
  total: number;
  rooms: { id: string; cents: number }[];
  promotion: PromotionStatus | null;
  creditStatus: CreditStatus | null;
  /** Each thing a save refuses, in words ("The total is below $0.00."). Empty when none. */
  problems: string[];
};

/** The six figures the database keeps (and checks add up). */
export type StoredTotals = { subtotal: number; discount: number; delivery: number; tax: number; credit: number; total: number };
export const storedTotals = (t: EstimateTotals): StoredTotals =>
  ({ subtotal: t.subtotal, discount: t.discount, delivery: t.delivery, tax: t.tax, credit: t.credit, total: t.total });

const LINE_NAMES: Record<CabinetLine, string> = { select: "Select", jk: "J&K", hci: "HCI", other: "other" };
export function eligibleLinesText(lines: readonly CabinetLine[]): string {
  const names = lines.map((l) => LINE_NAMES[l]);
  return names.length <= 1 ? (names[0] ?? "no") : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

/** Is the promotion in the document on? (Chosen by the employee; this says whether it applies, and if not, why.) */
export function promotionStatus(doc: EstimateDoc): PromotionStatus | null {
  const d = doc.discount;
  if (d.kind !== "promotion") return null;
  const qualifying = doc.rooms.reduce((s, r) => s + r.categories.reduce((t, c) => t + categoryEligibleCents(c, r, d.eligible_lines), 0), 0);
  const no = (reason: string): PromotionStatus => ({ applies: false, reason, qualifying });
  if (!d.active) return no(`The ${d.name.toLowerCase()} is switched off in Settings.`);
  if (d.starts_on && doc.date < d.starts_on) return no(`The ${d.name.toLowerCase()} starts ${longDate(d.starts_on)}.`);
  if (d.ends_on && doc.date > d.ends_on) return no(`The ${d.name.toLowerCase()} ended ${longDate(d.ends_on)}.`);
  if (d.first_time_only && !d.first_time_confirmed) return no("Answer the first-time customer question to apply the offer.");
  if (qualifying < d.minimum_cents) {
    return no(`The offer needs ${money(d.minimum_cents)} of ${eligibleLinesText(d.eligible_lines)} cabinetry; this estimate has ${money(qualifying)}.`);
  }
  return { applies: true, reason: "", qualifying };
}

/** Is the measuring credit in the document on? */
export function creditStatus(doc: EstimateDoc, subtotal: number): CreditStatus | null {
  const m = doc.measuring;
  if (!m.apply_credit) return null;
  if (m.credit_until && doc.date > m.credit_until) {
    return { applies: false, reason: `The measuring credit ended ${longDate(m.credit_until)}, 60 days after the visit was booked.` };
  }
  if (subtotal < m.credit_min_cents) {
    return { applies: false, reason: `The measuring credit needs a rooms subtotal of ${money(m.credit_min_cents)} or more.` };
  }
  return { applies: true, reason: "" };
}

/** The totals. Pure; the same answer in the builder, on the server and on the page. */
export function estimateTotals(doc: EstimateDoc): EstimateTotals {
  const rooms = doc.rooms.map((r) => ({ id: r.id, cents: roomCents(r) }));
  const subtotal = rooms.reduce((s, r) => s + r.cents, 0);
  const tax = doc.tax;
  const taxed = new Set<CategoryKind>(tax.taxable_categories);
  const taxableGoods = doc.rooms.reduce((s, r) => s + r.categories.filter((c) => taxed.has(c.kind)).reduce((t, c) => t + categoryCents(c), 0), 0);

  // The discount, and the part of it that falls on taxed goods (in proportion
  // to its base: all of it while every category is taxed, as the mockup).
  const promotion = promotionStatus(doc);
  let discount = 0, discountOnTaxed = 0;
  if (doc.discount.kind === "promotion" && promotion?.applies) {
    const d = doc.discount;
    discount = mulDivHalfUp(promotion.qualifying, d.percent_bp, 10000);
    const taxedQualifying = doc.rooms.reduce((s, r) => s + r.categories.filter((c) => taxed.has(c.kind))
      .reduce((t, c) => t + categoryEligibleCents(c, r, d.eligible_lines), 0), 0);
    discountOnTaxed = taxedQualifying === promotion.qualifying ? discount : mulDivHalfUp(discount, taxedQualifying, promotion.qualifying);
  } else if (doc.discount.kind === "manual") {
    discount = mulDivHalfUp(subtotal, doc.discount.percent_bp, 10000);
    discountOnTaxed = taxableGoods === subtotal || subtotal === 0 ? discount : mulDivHalfUp(discount, taxableGoods, subtotal);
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
  if (total < 0) problems.push("The total is below $0.00.");
  return { subtotal, qualifying: promotion?.qualifying ?? 0, discount, delivery, taxable, tax: taxCents, beforeCredit, credit, total,
    rooms, promotion, creditStatus: cs, problems };
}

// ── Words and figures ──────────────────────────────────────────────────────
const fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** "$1,301.20"; a negative amount with a true minus, "−$787.18". */
export const money = (c: number): string => `${c < 0 ? "−" : ""}$${fmt.format(Math.abs(c) / 100)}`;
/** A deduction as printed: "−$787.18". */
export const minus = (c: number): string => `−$${fmt.format(Math.abs(c) / 100)}`;
/** Quantity from hundredths: 200 -> "2", 150 -> "1.5", 125 -> "1.25". */
export const qtyText = (h: number): string => (h % 100 === 0 ? String(h / 100) : (h / 100).toFixed(2).replace(/0$/, ""));
/** A percent from basis points: 500 -> "5%", 1250 -> "12.5%". */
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
/** A percent typed -> basis points ("5" -> 500, "12.5" -> 1250). */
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
