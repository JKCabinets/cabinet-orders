/**
 * ⚠ AN ESTIMATE AS ONE DOCUMENT (2026-12-17, item 18 part 1a; the design:
 * SESSION-HANDOFF-2026-11-06.md §6.23, and §6.24, which supersedes it).
 *
 * `estimate_revisions.doc` holds this, whole: the customer, the rooms -- each
 * with its FINISHES (style groups) and its categories, one amount or lines --
 * the discount, delivery, the tax treatment, measuring, the notes and the view.
 * Its totals are lib/estimateMath's, taken by the server, never the browser.
 *
 * Three layers hold a document to its rules:
 *   - readDoc (here), the server's strict reading of what a browser sends: the
 *     shape, the limits, ids unique, every finish named by a line its room's;
 *   - settle (here), the terms the server owns, set from the settings and the
 *     booking on every save of a draft: the tax treatment, the promotion's
 *     terms, the measuring credit's amount and end, Valid until held to them;
 *   - estimate_doc_problem() in the database (migrations/2026-12-17-
 *     estimates.sql), the backstop every writer meets -- route or SQL editor.
 *
 * ⚠ WAYPOINT MAY BE SHOWN ON AN ESTIMATE (Garrett, 2026-12-16): a finish's
 * manufacturer is written as recorded. The rule of 2026-11-23 stands for every
 * other customer-facing place.
 *
 * Shaped for later (§6.24 point 3): a line's source (typed, the job, the
 * catalogue with its price and day -- later the Kitchen Designer), an internal
 * cost (null in 1a; never printed, never to a browser without Manager access
 * once it is taken), and "optional" (false in 1a; later an upgrade priced apart).
 */
import {
  addDays, arizonaDateOf, estimateTotals, longDate, parseMoney,
} from "@/lib/estimateMath";
import type { CustomSpecs, SkuItem } from "@/lib/data";
import type { QuoteRequest } from "@/lib/quoteSubmission";

// ── The shape ──────────────────────────────────────────────────────────────
/** A finish's cabinet line: Select (Waypoint), J&K, HCI, or another. The first three are the offer's. */
export type CabinetLine = "select" | "jk" | "hci" | "other";
export const CABINET_LINES: { key: CabinetLine; label: string }[] = [
  { key: "select", label: "Select (Waypoint)" }, { key: "jk", label: "J&K" }, { key: "hci", label: "HCI" }, { key: "other", label: "Other" },
];
export type CategoryKind = "cabinets" | "hardware" | "molding" | "panels" | "accessories" | "other";
export const CATEGORY_KINDS: CategoryKind[] = ["cabinets", "hardware", "molding", "panels", "accessories", "other"];
export const CATEGORY_LABELS: Record<CategoryKind, string> = {
  cabinets: "Cabinets", hardware: "Hardware", molding: "Molding & trim", panels: "Panels & fillers", accessories: "Accessories", other: "Other",
};
/** A new room starts with these (§6.23 point 4); the rest are added as needed. */
export const STARTING_KINDS: CategoryKind[] = ["cabinets", "hardware", "molding"];

export interface EstimateFinish {
  id: string;
  /** "Perimeter", "Island", "Vanity". */
  name: string;
  line: CabinetLine;
  /** As recorded and printed ("Waypoint Cabinetry" may be shown on an estimate). */
  manufacturer: string;
  door_style: string;
  finish: string;
}
export type LineSource =
  | { kind: "typed" }
  | { kind: "job"; job_id: string; vendor: string }
  /** Priced from the catalogue: that price and its day, never moved by a later catalogue change. */
  | { kind: "catalogue"; sku: string; price_cents: number; taken_on: string; variant_id: string | null; job_id: string | null };
export interface EstimateLine {
  id: string;
  /** Which of its room's finishes it is under; null when the room has none. */
  finish_id: string | null;
  /** The SKU. */
  item: string;
  description: string;
  /** Quantity in hundredths: 150 is 1.5. */
  qty_h: number;
  unit_cents: number;
  /** Counts toward a promotion: null follows its finish's cabinet line; true or false as set. */
  eligible: boolean | null;
  /** Internal cost -- later; null in 1a. */
  cost_cents: number | null;
  /** An upgrade priced apart -- later; false in 1a. */
  optional: boolean;
  source: LineSource;
}
export interface EstimateCategory {
  id: string;
  kind: CategoryKind;
  /** Its own name ("Other" named as you like); "" uses the kind's. */
  label: string;
  /** Which counts; both are kept until cleared. */
  method: "amount" | "lines";
  /** A one-amount category's finish (for its eligible part). */
  finish_id: string | null;
  amount_cents: number;
  /** A one-amount category's promotion-eligible part: null -- the whole when its finish's line is eligible, else none. */
  eligible_cents: number | null;
  lines: EstimateLine[];
}
export interface EstimateRoom { id: string; name: string; finishes: EstimateFinish[]; categories: EstimateCategory[] }

/** A promotion's terms as applied -- refreshed from Settings on every save of a draft; kept as sent. */
export interface PromotionTerms {
  promotion_id: number;
  name: string;
  percent_bp: number;
  minimum_cents: number;
  eligible_lines: CabinetLine[];
  first_time_only: boolean;
  starts_on: string | null;
  /** Its last day in Arizona (2027-03-31 for the first-order offer). */
  ends_on: string | null;
  active: boolean;
}
export type EstimateDiscount =
  | { kind: "none" }
  | ({ kind: "promotion"; first_time_confirmed: boolean } & PromotionTerms)
  | { kind: "manual"; label: string; percent_bp: number };

export interface TaxTreatment {
  exempt: boolean;
  /** Kept, never printed. */
  exempt_reason: string;
  rate_id: number | null;
  rate_name: string;
  /** Thousandths of a percent: 8950 is 8.95%. */
  rate_milli: number;
  taxable_categories: CategoryKind[];
  delivery_taxed: boolean;
  discount_before_tax: boolean;
  credit_before_tax: boolean;
}
export interface Measuring {
  /** JK Cabinets 2 You, the customer, or not yet (""). */
  measured_by: "" | "jk" | "customer";
  status: string;
  /** The fee actually paid; null until received. */
  fee_paid_cents: number | null;
  /** The customer's booking (item 19) -- its credit's, and its details'. */
  booking_id: number | null;
  apply_credit: boolean;
  /** Set by the server: the credit's amount when applied, else 0. */
  credit_cents: number;
  /** Set by the server: the rooms subtotal the credit needs. */
  credit_min_cents: number;
  /** Set by the server: the credit's last day (60 days from booking), or null. */
  credit_until: string | null;
}
export interface EstimateDoc {
  v: 1;
  /** Arizona's date the estimate was made (YYYY-MM-DD). */
  date: string;
  /** Kept as a date; held to a promotion's or the credit's end. */
  valid_until: string;
  /** 30 or 60 when chosen as days ("January 15, 2027 (30 days)"); null for a date. */
  valid_days: number | null;
  /** Set by the server: why Valid until is held ("Valid until March 31, 2027, when the first-order offer ends."), else "". */
  valid_note: string;
  /** The name kept, so a later rename never changes one already sent. */
  prepared_by: { id: string | null; name: string };
  customer: { name: string; phone: string; email: string; address: string };
  measuring: Measuring;
  rooms: EstimateRoom[];
  discount: EstimateDiscount;
  delivery: { mode: "included" | "priced" | "pending"; cents: number };
  tax: TaxTreatment;
  /** Printed. */
  customer_notes: string;
  /** Never printed. */
  internal_notes: string;
  /** Printed; its default a setting. */
  next_step: string;
  included: string[];
  not_included: string[];
  view: "summary" | "rooms" | "itemized";
}

// ── Limits (the database's, estimate_doc_problem) ──────────────────────────
export const LIMITS = {
  rooms: 30, finishes: 20, categories: 12, linesPerCategory: 200, lines: 2000, listItems: 30,
  qtyH: 100000, unitCents: 1000000000, amountCents: 100000000000, name: 120, text: 500, notes: 4000, listItem: 300,
} as const;

// ── The settings a document is settled against ─────────────────────────────
export interface EstimateSettings {
  taxable_categories: CategoryKind[];
  delivery_taxed: boolean;
  discount_before_tax: boolean;
  credit_before_tax: boolean;
  default_tax_rate_id: number | null;
  accountant_confirmed: boolean;
  confirmed_by: string | null;
  confirmed_at: string | null;
  next_step_default: string;
  valid_days_default: number;
  measuring_credit_cents: number;
  measuring_credit_min_cents: number;
  measuring_credit_days: number;
}
export interface TaxRate { id: number; name: string; rate_milli: number; active: boolean }
export interface Promotion {
  id: number; name: string; percent_bp: number; minimum_cents: number; eligible_lines: CabinetLine[];
  first_time_only: boolean; starts_on: string | null; ends_at: string | null; active: boolean;
}
export interface EstimateContext {
  settings: EstimateSettings;
  rates: TaxRate[];
  promotions: Promotion[];
  /** The booking the document names, when it names one: for the credit's end. */
  booking: { id: number; booked_at: string } | null;
}

// ── Making ─────────────────────────────────────────────────────────────────
export function newId(prefix: "r" | "f" | "c" | "l"): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}
export function newFinish(name = ""): EstimateFinish {
  return { id: newId("f"), name, line: "other", manufacturer: "", door_style: "", finish: "" };
}
export function newCategory(kind: CategoryKind, finishId: string | null = null): EstimateCategory {
  return { id: newId("c"), kind, label: "", method: "lines", finish_id: finishId, amount_cents: 0, eligible_cents: null, lines: [] };
}
export function newLine(finishId: string | null): EstimateLine {
  return { id: newId("l"), finish_id: finishId, item: "", description: "", qty_h: 100, unit_cents: 0, eligible: null,
    cost_cents: null, optional: false, source: { kind: "typed" } };
}
export function newRoom(name: string, finishes: EstimateFinish[] = [newFinish("Cabinets")]): EstimateRoom {
  const f = finishes[0]?.id ?? null;
  return { id: newId("r"), name, finishes, categories: STARTING_KINDS.map((k) => newCategory(k, f)) };
}
export const categoryName = (c: Pick<EstimateCategory, "kind" | "label">): string => c.label.trim() || CATEGORY_LABELS[c.kind];

/** The tax treatment from the settings, at the default rate. */
export function taxFromSettings(ctx: Pick<EstimateContext, "settings" | "rates">, prev?: TaxTreatment): TaxTreatment {
  const s = ctx.settings;
  const rate = ctx.rates.find((r) => r.id === (prev?.rate_id ?? s.default_tax_rate_id))
    ?? ctx.rates.find((r) => r.id === s.default_tax_rate_id) ?? null;
  return {
    exempt: prev?.exempt ?? false, exempt_reason: prev?.exempt_reason ?? "",
    rate_id: rate?.id ?? prev?.rate_id ?? null, rate_name: rate?.name ?? prev?.rate_name ?? "", rate_milli: rate?.rate_milli ?? prev?.rate_milli ?? 0,
    taxable_categories: [...s.taxable_categories], delivery_taxed: s.delivery_taxed,
    discount_before_tax: s.discount_before_tax, credit_before_tax: s.credit_before_tax,
  };
}

/** A new estimate: today's, its Valid until the default days, one room. */
export function blankDoc(ctx: EstimateContext, preparedBy: { id: string | null; name: string }, today: string): EstimateDoc {
  const days = ctx.settings.valid_days_default;
  return settle({
    v: 1, date: today, valid_until: addDays(today, days), valid_days: days, valid_note: "",
    prepared_by: { id: preparedBy.id, name: preparedBy.name },
    customer: { name: "", phone: "", email: "", address: "" },
    measuring: { measured_by: "", status: "", fee_paid_cents: null, booking_id: null, apply_credit: false,
      credit_cents: 0, credit_min_cents: ctx.settings.measuring_credit_min_cents, credit_until: null },
    rooms: [newRoom("Kitchen")],
    discount: { kind: "none" },
    delivery: { mode: "pending", cents: 0 },
    tax: taxFromSettings(ctx),
    customer_notes: "", internal_notes: "", next_step: ctx.settings.next_step_default,
    included: [], not_included: [], view: "summary",
  }, ctx);
}

/** A promotion's terms, as a document keeps them. Its end as Arizona's date. */
export function promotionTerms(p: Promotion): PromotionTerms {
  return { promotion_id: p.id, name: p.name, percent_bp: p.percent_bp, minimum_cents: p.minimum_cents,
    eligible_lines: [...p.eligible_lines], first_time_only: p.first_time_only, starts_on: p.starts_on,
    ends_on: p.ends_at ? arizonaDateOf(p.ends_at) : null, active: p.active };
}

/**
 * ⚠ THE TERMS THE SERVER OWNS, set the same way in the builder and on the
 * server (a draft follows the settings; a sent revision keeps what it was sent
 * with -- part 1b): the tax treatment, the promotion's terms, the measuring
 * credit's amount, minimum and end, and Valid until held to the promotion's end
 * or the credit's, with its note. Nothing a person types is touched.
 */
export function settle(doc: EstimateDoc, ctx: EstimateContext): EstimateDoc {
  const s = ctx.settings;
  let discount = doc.discount;
  if (discount.kind === "promotion") {
    const p = ctx.promotions.find((x) => x.id === (discount as { promotion_id: number }).promotion_id);
    discount = p ? { kind: "promotion", first_time_confirmed: discount.first_time_confirmed, ...promotionTerms(p) } : { ...discount, active: false };
  }
  const m = doc.measuring;
  const booking = m.apply_credit && m.booking_id !== null && ctx.booking?.id === m.booking_id ? ctx.booking : null;
  const measuring: Measuring = {
    ...m,
    credit_cents: m.apply_credit ? s.measuring_credit_cents : 0,
    credit_min_cents: s.measuring_credit_min_cents,
    credit_until: booking ? addDays(arizonaDateOf(booking.booked_at), s.measuring_credit_days) : null,
  };
  const next: EstimateDoc = { ...doc, discount, measuring, tax: taxFromSettings(ctx, doc.tax) };

  // Valid until: the days chosen from the date, or the date chosen -- held to an end that applies.
  let validUntil = next.valid_days !== null ? addDays(next.date, next.valid_days) : next.valid_until;
  if (validUntil < next.date) validUntil = next.date;
  const t = estimateTotals(next);
  let note = "";
  const holds: { until: string; why: string }[] = [];
  if (next.discount.kind === "promotion" && t.promotion?.applies && next.discount.ends_on) {
    holds.push({ until: next.discount.ends_on, why: `when the ${next.discount.name.toLowerCase()} ends` });
  }
  if (t.creditStatus?.applies && measuring.credit_until) holds.push({ until: measuring.credit_until, why: "when the measuring credit ends" });
  for (const h of holds) {
    if (validUntil >= h.until) { validUntil = h.until; note = `Valid until ${longDate(h.until)}, ${h.why}.`; }
  }
  return { ...next, valid_until: validUntil, valid_note: note };
}

// ── Reading what a browser sends (strict) ──────────────────────────────────
type Problem = { problem: string };
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isDate = (v: unknown): v is string => typeof v === "string" && DATE_RE.test(v)
  && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const oneOf = <T extends string>(v: unknown, all: readonly T[]): v is T => typeof v === "string" && (all as readonly string[]).includes(v);
const LINES: CabinetLine[] = ["select", "jk", "hci", "other"];

function strings(v: unknown, maxItems: number, maxLen: number): string[] | null {
  if (!Array.isArray(v) || v.length > maxItems) return null;
  return v.every((x) => str(x, maxLen)) ? [...v] as string[] : null;
}
function subset<T extends string>(v: unknown, all: readonly T[]): T[] | null {
  if (!Array.isArray(v) || !v.every((x) => oneOf(x, all)) || new Set(v).size !== v.length) return null;
  return [...v] as T[];
}

/**
 * The document a browser sent, field by field -- or what is wrong with it, in
 * words a person can act on. Copies only what it names. The server's terms are
 * read too (settle replaces them); a value outside its limits is refused.
 */
export function readDoc(raw: unknown): { doc: EstimateDoc } | Problem {
  const bad = (problem: string): Problem => ({ problem });
  if (!isObj(raw) || raw.v !== 1) return bad("The estimate could not be read.");
  if (!isDate(raw.date)) return bad("The date is not a date.");
  if (!isDate(raw.valid_until)) return bad("Valid until is not a date.");
  if (raw.valid_until < raw.date) return bad("Valid until is before the estimate's date.");
  if (!(raw.valid_days === null || whole(raw.valid_days, 1, 365))) return bad("Valid until's days must be 1 to 365.");
  const pb = raw.prepared_by;
  if (!isObj(pb) || !str(pb.name, LIMITS.name) || !(pb.id === null || str(pb.id, 120))) return bad("Prepared by is not one of the team.");
  const cu = raw.customer;
  if (!isObj(cu)) return bad("The customer could not be read.");
  for (const k of ["name", "phone", "email", "address"] as const) {
    if (!str(cu[k], LIMITS.text)) return bad(`The customer's ${k} is too long.`);
  }
  for (const k of ["customer_notes", "internal_notes", "next_step"] as const) {
    if (!str(raw[k], LIMITS.notes)) return bad(`${k === "next_step" ? "Next step" : k === "customer_notes" ? "Customer notes" : "Internal notes"} is over ${LIMITS.notes.toLocaleString()} characters.`);
  }
  const included = strings(raw.included, LIMITS.listItems, LIMITS.listItem);
  const notIncluded = strings(raw.not_included, LIMITS.listItems, LIMITS.listItem);
  if (!included || !notIncluded) return bad(`Included and Not included: at most ${LIMITS.listItems} items each, ${LIMITS.listItem} characters an item.`);
  if (!oneOf(raw.view, ["summary", "rooms", "itemized"] as const)) return bad("The print view is not one of the three.");

  const dl = raw.delivery;
  if (!isObj(dl) || !oneOf(dl.mode, ["included", "priced", "pending"] as const) || !whole(dl.cents, 0, LIMITS.unitCents)) return bad("Delivery is not an amount.");

  const ds = raw.discount;
  let discount: EstimateDiscount;
  if (!isObj(ds)) return bad("The discount could not be read.");
  if (ds.kind === "none") discount = { kind: "none" };
  else if (ds.kind === "manual") {
    if (!str(ds.label, LIMITS.name) || !ds.label.trim()) return bad("A discount of its own needs its words.");
    if (!whole(ds.percent_bp, 1, 10000)) return bad("A discount of its own is a percent from 0.01 to 100.");
    discount = { kind: "manual", label: ds.label, percent_bp: ds.percent_bp };
  } else if (ds.kind === "promotion") {
    const lines = subset(ds.eligible_lines, LINES);
    if (!whole(ds.promotion_id, 1, Number.MAX_SAFE_INTEGER) || typeof ds.first_time_confirmed !== "boolean" || !str(ds.name, LIMITS.name)
        || !whole(ds.percent_bp, 1, 10000) || !whole(ds.minimum_cents, 0, LIMITS.amountCents) || !lines || typeof ds.first_time_only !== "boolean"
        || !(ds.starts_on === null || isDate(ds.starts_on)) || !(ds.ends_on === null || isDate(ds.ends_on)) || typeof ds.active !== "boolean") {
      return bad("The promotion could not be read.");
    }
    discount = { kind: "promotion", promotion_id: ds.promotion_id, first_time_confirmed: ds.first_time_confirmed, name: ds.name,
      percent_bp: ds.percent_bp, minimum_cents: ds.minimum_cents, eligible_lines: lines, first_time_only: ds.first_time_only,
      starts_on: ds.starts_on, ends_on: ds.ends_on, active: ds.active };
  } else return bad("The discount is not one of none, a promotion or its own.");

  const tx = raw.tax;
  const taxable = isObj(tx) ? subset(tx.taxable_categories, CATEGORY_KINDS) : null;
  if (!isObj(tx) || typeof tx.exempt !== "boolean" || !str(tx.exempt_reason, 300) || !(tx.rate_id === null || whole(tx.rate_id, 1, Number.MAX_SAFE_INTEGER))
      || !str(tx.rate_name, LIMITS.name) || !whole(tx.rate_milli, 0, 30000) || !taxable || typeof tx.delivery_taxed !== "boolean"
      || typeof tx.discount_before_tax !== "boolean" || typeof tx.credit_before_tax !== "boolean") return bad("The tax could not be read.");
  const tax: TaxTreatment = { exempt: tx.exempt, exempt_reason: tx.exempt_reason, rate_id: tx.rate_id, rate_name: tx.rate_name, rate_milli: tx.rate_milli,
    taxable_categories: taxable, delivery_taxed: tx.delivery_taxed, discount_before_tax: tx.discount_before_tax, credit_before_tax: tx.credit_before_tax };

  const ms = raw.measuring;
  if (!isObj(ms) || !oneOf(ms.measured_by, ["", "jk", "customer"] as const) || !str(ms.status, LIMITS.name)
      || !(ms.fee_paid_cents === null || whole(ms.fee_paid_cents, 0, LIMITS.unitCents))
      || !(ms.booking_id === null || whole(ms.booking_id, 1, Number.MAX_SAFE_INTEGER)) || typeof ms.apply_credit !== "boolean"
      || !whole(ms.credit_cents, 0, LIMITS.unitCents) || !whole(ms.credit_min_cents, 0, LIMITS.amountCents)
      || !(ms.credit_until === null || isDate(ms.credit_until))) return bad("Measuring could not be read.");
  if (ms.apply_credit && ms.booking_id === null) return bad("The measuring credit needs the customer's booking.");
  if (ms.apply_credit && discount.kind === "promotion") return bad("The measuring credit and the promotion never go together: choose one.");
  const measuring: Measuring = { measured_by: ms.measured_by, status: ms.status, fee_paid_cents: ms.fee_paid_cents, booking_id: ms.booking_id,
    apply_credit: ms.apply_credit, credit_cents: ms.apply_credit ? ms.credit_cents : 0, credit_min_cents: ms.credit_min_cents, credit_until: ms.credit_until };

  if (!Array.isArray(raw.rooms) || raw.rooms.length > LIMITS.rooms) return bad(`At most ${LIMITS.rooms} rooms.`);
  const ids = new Set<string>();
  const fresh = (id: unknown): id is string => {
    if (!str(id, 40) || !/^[a-z]_[0-9a-f]{6,32}$/.test(id) || ids.has(id)) return false;
    ids.add(id); return true;
  };
  let lineCount = 0;
  const rooms: EstimateRoom[] = [];
  for (const [ri, r] of raw.rooms.entries()) {
    const where = `Room ${ri + 1}`;
    if (!isObj(r) || !fresh(r.id) || !str(r.name, LIMITS.name)) return bad(`${where} could not be read.`);
    if (!Array.isArray(r.finishes) || r.finishes.length > LIMITS.finishes) return bad(`${r.name || where}: at most ${LIMITS.finishes} finishes.`);
    const finishes: EstimateFinish[] = [];
    for (const f of r.finishes) {
      if (!isObj(f) || !fresh(f.id) || !oneOf(f.line, LINES) || !str(f.name, LIMITS.name) || !str(f.manufacturer, LIMITS.name)
          || !str(f.door_style, LIMITS.name) || !str(f.finish, LIMITS.name)) return bad(`${r.name || where}: a finish could not be read.`);
      finishes.push({ id: f.id, name: f.name, line: f.line, manufacturer: f.manufacturer, door_style: f.door_style, finish: f.finish });
    }
    const finishIds = new Set(finishes.map((f) => f.id));
    const finishOk = (v: unknown): v is string | null => v === null || (typeof v === "string" && finishIds.has(v));
    if (!Array.isArray(r.categories) || r.categories.length > LIMITS.categories) return bad(`${r.name || where}: at most ${LIMITS.categories} categories.`);
    const categories: EstimateCategory[] = [];
    for (const c of r.categories) {
      if (!isObj(c) || !fresh(c.id) || !oneOf(c.kind, CATEGORY_KINDS) || !str(c.label, LIMITS.name) || !oneOf(c.method, ["amount", "lines"] as const)
          || !finishOk(c.finish_id) || !whole(c.amount_cents, 0, LIMITS.amountCents)
          || !(c.eligible_cents === null || whole(c.eligible_cents, 0, LIMITS.amountCents))) return bad(`${r.name || where}: a category could not be read.`);
      const cname = `${r.name || where}, ${categoryName({ kind: c.kind, label: c.label })}`;
      if (c.eligible_cents !== null && c.eligible_cents > c.amount_cents) return bad(`${cname}: the part that counts toward the offer is more than its amount.`);
      if (!Array.isArray(c.lines) || c.lines.length > LIMITS.linesPerCategory) return bad(`${cname}: at most ${LIMITS.linesPerCategory} lines.`);
      lineCount += c.lines.length;
      const lines: EstimateLine[] = [];
      for (const [li, l] of c.lines.entries()) {
        const lw = `${cname}, line ${li + 1}`;
        if (!isObj(l) || !fresh(l.id) || !finishOk(l.finish_id) || !str(l.item, LIMITS.name) || !str(l.description, LIMITS.text)) return bad(`${lw} could not be read.`);
        if (!whole(l.qty_h, 0, LIMITS.qtyH)) return bad(`${lw}: the quantity must be 0 to 1,000, to two places.`);
        if (!whole(l.unit_cents, 0, LIMITS.unitCents)) return bad(`${lw}: the unit price must be $0.00 to $10,000,000.00.`);
        if (!(l.eligible === null || typeof l.eligible === "boolean")) return bad(`${lw} could not be read.`);
        if (l.cost_cents !== null) return bad(`${lw}: an internal cost is not taken yet.`);
        if (l.optional !== false) return bad(`${lw}: optional lines are not taken yet.`);
        const src = readSource(l.source);
        if (!src) return bad(`${lw}: where its price came from could not be read.`);
        lines.push({ id: l.id, finish_id: l.finish_id, item: l.item, description: l.description, qty_h: l.qty_h, unit_cents: l.unit_cents,
          eligible: l.eligible, cost_cents: null, optional: false, source: src });
      }
      categories.push({ id: c.id, kind: c.kind, label: c.label, method: c.method, finish_id: c.finish_id, amount_cents: c.amount_cents,
        eligible_cents: c.eligible_cents, lines });
    }
    rooms.push({ id: r.id, name: r.name, finishes, categories });
  }
  if (lineCount > LIMITS.lines) return bad(`At most ${LIMITS.lines.toLocaleString()} lines in an estimate.`);
  return { doc: {
    v: 1, date: raw.date, valid_until: raw.valid_until, valid_days: raw.valid_days, valid_note: str(raw.valid_note, 300) ? raw.valid_note : "",
    prepared_by: { id: pb.id, name: pb.name },
    customer: { name: cu.name as string, phone: cu.phone as string, email: cu.email as string, address: cu.address as string },
    measuring, rooms, discount, delivery: { mode: dl.mode, cents: dl.cents }, tax,
    customer_notes: raw.customer_notes as string, internal_notes: raw.internal_notes as string, next_step: raw.next_step as string,
    included, not_included: notIncluded, view: raw.view,
  } };
}

function readSource(v: unknown): LineSource | null {
  if (!isObj(v)) return null;
  if (v.kind === "typed") return { kind: "typed" };
  if (v.kind === "job" && str(v.job_id, 120) && str(v.vendor, LIMITS.name)) return { kind: "job", job_id: v.job_id, vendor: v.vendor };
  if (v.kind === "catalogue" && str(v.sku, LIMITS.name) && v.sku.trim() && whole(v.price_cents, 0, LIMITS.unitCents) && isDate(v.taken_on)
      && (v.variant_id === null || (typeof v.variant_id === "string" && /^\d{1,20}$/.test(v.variant_id)))
      && (v.job_id === null || str(v.job_id, 120))) {
    return { kind: "catalogue", sku: v.sku, price_cents: v.price_cents, taken_on: v.taken_on, variant_id: v.variant_id, job_id: v.job_id };
  }
  return null;
}

// ── What only a Manager may change ─────────────────────────────────────────
const allLines = (d: EstimateDoc): EstimateLine[] => d.rooms.flatMap((r) => r.categories.flatMap((c) => c.lines));
const sameSource = (a: LineSource, b: LineSource) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The Manager-only changes from `prev` (the saved document, or the one
 * duplicated; null for a new estimate) to `next`, in words. A change a Manager
 * made earlier stands for everyone after; only a NEW one needs a Manager.
 *   - a discount of its own, added or changed;
 *   - a catalogue line whose price is not the catalogue's, newly so.
 */
export function managerChanges(prev: EstimateDoc | null, next: EstimateDoc): string[] {
  const out: string[] = [];
  const pd = prev?.discount, nd = next.discount;
  if (nd.kind === "manual" && !(pd?.kind === "manual" && pd.label === nd.label && pd.percent_bp === nd.percent_bp)) out.push("a discount of its own");
  const before = new Map((prev ? allLines(prev) : []).map((l) => [l.id, l]));
  for (const l of allLines(next)) {
    if (l.source.kind !== "catalogue" || l.unit_cents === l.source.price_cents) continue;
    const p = before.get(l.id);
    if (!p || p.unit_cents !== l.unit_cents || !sameSource(p.source, l.source)) out.push(`a changed catalogue price (${l.source.sku})`);
  }
  return out;
}

/** Catalogue lines new to this document (or whose source changed): the server checks their price is the catalogue's, today. */
export function newCatalogueSources(prev: EstimateDoc | null, next: EstimateDoc): Extract<LineSource, { kind: "catalogue" }>[] {
  const before = new Map((prev ? allLines(prev) : []).map((l) => [l.id, l]));
  const out: Extract<LineSource, { kind: "catalogue" }>[] = [];
  for (const l of allLines(next)) {
    if (l.source.kind !== "catalogue") continue;
    const p = before.get(l.id);
    if (!p || !sameSource(p.source, l.source)) out.push(l.source);
  }
  return out;
}

/** Does this save newly apply the measuring credit (or apply another booking's)? Then Shopify's tag is asked. */
export const newlyAppliesCredit = (prev: EstimateDoc | null, next: EstimateDoc): boolean =>
  next.measuring.apply_credit && !(prev?.measuring.apply_credit && prev.measuring.booking_id === next.measuring.booking_id);

/** A copy for Duplicate: a new estimate's ids kept (a new number), today's date, the credit cleared (§6.23 point 9). */
export function duplicateDoc(src: EstimateDoc, ctx: EstimateContext, today: string, preparedBy: { id: string | null; name: string }): EstimateDoc {
  const days = src.valid_days ?? ctx.settings.valid_days_default;
  return settle({ ...structuredClone(src), date: today, valid_days: days, valid_until: addDays(today, days), valid_note: "",
    prepared_by: { id: preparedBy.id, name: preparedBy.name },
    measuring: { ...src.measuring, apply_credit: false, credit_cents: 0, credit_until: null } }, ctx);
}

// ── Filled from a custom job (§6.24 point 8) ───────────────────────────────
/** A manufacturer's words -> its cabinet line ("Waypoint Cabinetry" is Select). */
export function lineOfManufacturer(text: string | null | undefined): CabinetLine {
  const t = String(text ?? "").toLowerCase();
  if (/\b(waypoint|select)\b/.test(t)) return "select";
  if (/\bj\s*&\s*k\b|\bjk cabinetry\b|\bj and k\b/.test(t)) return "jk";
  if (/\bhci\b/.test(t)) return "hci";
  return "other";
}

/** One catalogue answer for a job's line: priced, or why not. */
export type CataloguePrice = { price_cents: number; variant_id: string | null } | null;

export interface JobForEstimate {
  id: string;
  name: string;
  customer_phone: string;
  customer_email: string;
  ship_to: string;
  specs: CustomSpecs;
  quote: QuoteRequest | null;
  sku_items: SkuItem[];
}
export interface BookingForEstimate {
  id: number; booked_at: string; fee_cents: number; payment_status: string | null;
  appointment_at: string | null; measured_at: string | null; cancelled_at: string | null;
}

/**
 * A new estimate filled from the job, once: the customer and address; the rooms
 * (its specs, else the rooms requested); each room's finishes from its style
 * groups, the manufacturer as recorded; the measuring booking; the job's own SKU
 * lines, priced from the catalogue where found (that price and its day kept).
 * `prices[i]` is the catalogue's answer for `job.sku_items[i]`.
 */
export function prefillFromJob(job: JobForEstimate, prices: CataloguePrice[], booking: BookingForEstimate | null,
    ctx: EstimateContext, preparedBy: { id: string | null; name: string }, today: string): EstimateDoc {
  const base = blankDoc(ctx, preparedBy, today);
  const q = job.quote;
  const customer = {
    name: (q?.contactName || job.name || "").slice(0, LIMITS.text),
    phone: (job.customer_phone || q?.phone || "").slice(0, LIMITS.text),
    email: (job.customer_email || q?.email || "").slice(0, LIMITS.text),
    address: (job.ship_to || q?.address || "").slice(0, LIMITS.text),
  };
  let rooms: EstimateRoom[];
  if (job.specs.areas.length > 0) {
    rooms = job.specs.areas.slice(0, LIMITS.rooms).map((a) => newRoom(a.name.slice(0, LIMITS.name),
      a.sets.length > 0 ? a.sets.slice(0, LIMITS.finishes).map((s) => ({
        id: newId("f"), name: s.name.slice(0, LIMITS.name), line: lineOfManufacturer(s.manufacturer),
        manufacturer: (s.manufacturer ?? "").slice(0, LIMITS.name), door_style: (s.door_style ?? "").slice(0, LIMITS.name),
        finish: (s.color ?? "").slice(0, LIMITS.name) })) : [newFinish("Cabinets")]));
  } else if (q && q.rooms.length > 0) {
    rooms = q.rooms.slice(0, LIMITS.rooms).map((name) => newRoom(name.slice(0, LIMITS.name), [{ ...newFinish("Cabinets"),
      door_style: (q.styles[0] ?? "").slice(0, LIMITS.name), finish: (q.colors[0] ?? "").slice(0, LIMITS.name) }]));
  } else rooms = base.rooms;

  // The job's own lines, in the first room's Cabinets, each under the finish of its vendor's line.
  const first = rooms[0];
  const cabinets = first.categories.find((c) => c.kind === "cabinets")!;
  for (const [i, it] of job.sku_items.slice(0, LIMITS.linesPerCategory).entries()) {
    const qtyH = Number.isSafeInteger(it.quantity * 100) && it.quantity >= 0 ? Math.min(it.quantity * 100, LIMITS.qtyH) : 100;
    const vline = lineOfManufacturer(it.vendor);
    const finish = first.finishes.find((f) => f.line === vline && vline !== "other") ?? first.finishes[0] ?? null;
    const price = prices[i] ?? null;
    const sku = String(it.sku ?? "").trim().slice(0, LIMITS.name);
    cabinets.lines.push({ ...newLine(finish?.id ?? null), item: sku, description: String(it.description ?? "").slice(0, LIMITS.text), qty_h: qtyH,
      unit_cents: price ? price.price_cents : 0,
      source: price && sku ? { kind: "catalogue", sku, price_cents: price.price_cents, taken_on: today, variant_id: price.variant_id, job_id: job.id }
                           : { kind: "job", job_id: job.id, vendor: String(it.vendor ?? "").slice(0, LIMITS.name) } });
  }

  const measuring: Measuring = booking ? {
    ...base.measuring, booking_id: booking.id,
    measured_by: booking.measured_at ? "jk" : "",
    status: booking.cancelled_at ? "Booking cancelled" : booking.measured_at ? "Measured"
      : booking.appointment_at ? "Scheduled" : "Booked",
    fee_paid_cents: booking.payment_status === "paid" ? booking.fee_cents : null,
  } : base.measuring;
  return settle({ ...base, customer, rooms, measuring }, ctx);
}

/** The job's catalogue lookup: by the line's variant id, else its SKU when every current variant with it has one price. */
export function priceFromCatalogue(item: Pick<SkuItem, "sku" | "variant_id">,
    rows: { id: string; sku: string; price: unknown; removed_at: string | null }[]): CataloguePrice {
  const current = rows.filter((r) => !r.removed_at);
  const cents = (p: unknown) => (p === null || p === undefined ? null : parseMoney(String(p)));
  if (item.variant_id) {
    const v = current.find((r) => r.id === item.variant_id);
    const c = v ? cents(v.price) : null;
    if (v && c !== null) return { price_cents: c, variant_id: v.id };
  }
  const sku = String(item.sku ?? "").trim();
  if (!sku) return null;
  const same = current.filter((r) => r.sku.trim() === sku);
  const prices = new Set(same.map((r) => cents(r.price)));
  if (same.length === 0 || prices.size !== 1 || prices.has(null)) return null;
  return { price_cents: cents(same[0].price) as number, variant_id: same.length === 1 ? same[0].id : null };
}

/** The status a person sees: Expired is a sent revision past its Valid until -- read from the date, never stored. */
export function shownStatus(status: string, validUntil: string | null, today: string): string {
  return status === "sent" && validUntil !== null && validUntil < today ? "expired" : status;
}

/** "JK-EST-1042", "JK-EST-1042-R1". */
export const estimateRef = (number: number, revision = 0): string => `JK-EST-${number}${revision > 0 ? `-R${revision}` : ""}`;
/** "JK-EST-1042" or "1042" -> 1042; anything else null. */
export function parseEstimateRef(s: string): { number: number; revision: number } | null {
  const m = /^(?:JK-EST-)?(\d{4,9})(?:-R(\d{1,2}))?$/i.exec(s.trim());
  if (!m) return null;
  const number = Number(m[1]);
  return number >= 1001 && Number.isSafeInteger(number) ? { number, revision: m[2] ? Number(m[2]) : 0 } : null;
}
