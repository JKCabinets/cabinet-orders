/**
 * ⚠ AN ESTIMATE AS ONE DOCUMENT (2026-12-17, item 18; part 1a, VERSION 2 for
 * part 1b, VERSION 3 for part 1c, VERSION 4 for part 1d's Deploy 2 --
 * SESSION-HANDOFF-2026-11-06.md §6.24, §6.28, §6.33, §6.38 point 5, §6.39 points 6
 * and 7 and §6.41 A, each superseding the one before where they differ).
 *
 * `estimate_revisions.doc` holds this, whole: the customer (and whether a trade
 * account), the rooms -- each with its FINISHES and its categories, one amount
 * or lines -- the offers, delivery, the tax treatment, measuring, the notes and
 * the print view. Its totals are lib/estimateMath's, taken by the server, never
 * the browser.
 *
 * ⚠ FOUR SHAPES. 1a wrote `v: 1`; 1b `v: 2`; 1c `v: 3`; 1d writes `v: 4`. An older
 * document -- a draft saved before, or a browser still on the old page -- is read
 * and UPGRADED with nothing lost:
 *   - 1a's (`upgradeDoc`): a finish's name becomes "Applies to", its cabinet line
 *     and manufacturer words the manufacturer, the Included and Not included
 *     lists one line each, a typed measuring status or fee with no booking a
 *     line of the internal notes;
 *   - 1b's (`upgradeV2`): each applied offer's brand groups become the
 *     manufacturers they meant (lib/estimateMakers' makersOfLines) -- the one
 *     change of version 3 (§6.33 point 2);
 *   - 1c's (`upgradeV3`): a room gains `quantities`, a category `discounts`, a
 *     line `mods` and `counts_as` -- all empty; nothing else changes.
 * ⚠ Since 2026-12-23 a version-4 line may be a 2020 DESIGN's (§6.46): its source says so, and
 * its `mods` hold its parts. A document without one is what it was, so the version stands.
 * The database accepts all four (estimate_doc_problem), so the running page
 * works between the migration and the deploy. A sent revision is never
 * rewritten: it is read in the new shape, and its kept PDF is what it was.
 *
 * ⚠ THE STORED VERSION SAYS HOW A SENT REVISION IS PRESENTED (§6.38 point 6): sent
 * at version 3 or earlier, it keeps the page and the PDF it was sent with; at 4,
 * Deploy 2's. A later presentation is a later version, never a change to a sent
 * one (`docVersion`).
 *
 * Three layers hold a document to its rules:
 *   - readDoc, the server's strict reading of what a browser sends;
 *   - settle, the terms the server owns, set from the settings and the booking
 *     on every save of a draft: the tax treatment, each offer's terms, the
 *     measuring credit's amount and end and the booking's payment, Valid
 *     through held to an offer's end or the credit's;
 *   - estimate_doc_problem() in the database, the backstop every writer meets.
 *
 * Shaped for later (§6.24 point 3): a line's source, an internal cost (null),
 * "optional" (false).
 */
import { estimatePrefix } from "@/lib/brand";
import {
  addDays, arizonaDateOf, estimateTotals, longDate, parseMoney, money, percentText,
} from "@/lib/estimateMath";
import {
  BRAND_KEYS, customerMaker, isListed, isMakerKey, makerOfText, makersOfLines,
  type AddedMaker, type BrandGroup, type Maker,
} from "@/lib/estimateMakers";
import type { CustomSpecs, SkuItem } from "@/lib/data";
import type { QuoteRequest } from "@/lib/quoteSubmission";

export type { BrandGroup, Maker } from "@/lib/estimateMakers";

// ── The shape (version 4) ──────────────────────────────────────────────────
export type CategoryKind = "cabinets" | "hardware" | "molding" | "panels" | "accessories" | "other";
export const CATEGORY_KINDS: CategoryKind[] = ["cabinets", "hardware", "molding", "panels", "accessories", "other"];
export const CATEGORY_LABELS: Record<CategoryKind, string> = {
  cabinets: "Cabinets", hardware: "Hardware", molding: "Molding & trim", panels: "Panels & fillers", accessories: "Accessories", other: "Other",
};

export interface EstimateFinish {
  id: string;
  /** "Main cabinets", "Island" -- the dropdown's, or typed. */
  applies_to: string;
  /** "" until chosen. */
  maker: Maker | "";
  /** The words when the manufacturer is Other ("Red Mesa Millwork"). */
  maker_other: string;
  door_style: string;
  finish: string;
}
export type LineSource =
  | { kind: "typed" }
  | { kind: "job"; job_id: string; vendor: string }
  /** Priced from the catalogue: that price and its day, never moved by a later catalogue change. */
  | { kind: "catalogue"; sku: string; price_cents: number; taken_on: string; variant_id: string | null; job_id: string | null }
  /**
   * ⚠ A LINE OF A 2020 DESIGN (2026-12-23, §6.46): which import, and its number there ("2").
   * `list_cents` is its own list price for the WHOLE line as exported (`qty` pieces), so a
   * quantity is never counted twice; `unit_cents` what one came to, with its parts, when it
   * was priced -- a line whose price differs was changed by a Manager. ⚠ Never the cost, the
   * multiplier or the markup: those are the import's record (estimate_imports), Managers only.
   */
  | { kind: "design"; import_id: string; section: number; no: string; qty: number; list_cents: number; unit_cents: number; size: string; note: string;
      /** ⚠ What all `qty` of it come to, with its parts, rounded once (§6.47); `unit_cents` is that over `qty`, for reading. Not there: imported before, its unit price × its quantity. */
      amount_cents?: number;
      /** ⚠ Another product (a sink) at a price someone typed: no multiplier is behind it, so its cost is typed too (estimate_line_costs). */
      selling?: true };
export type DesignSource = Extract<LineSource, { kind: "design" }>;
/**
 * One of a cabinet's modifications or parts, numbered under it in 2020 ("2.1"). ⚠ `cents`, for
 * ONE of the item, is INSIDE the line's unit price, never added to it; a credit is below zero.
 * `list_cents` is for all `qty` of it. The customer reads its number, its code and its words.
 */
export interface LineMod { no: string; code: string; words: string; qty: number; list_cents: number; cents: number }
/** What a line counts as in its room's quantities (lib/estimateQuantities); null -- by its category. */
export type CountsAs = "cabinet" | "panel" | "filler" | "door" | "trim" | "hardware" | "accessory" | "none";
export const COUNTS_AS: CountsAs[] = ["cabinet", "panel", "filler", "door", "trim", "hardware", "accessory", "none"];
export interface EstimateLine {
  id: string;
  /** Which of its room's finishes it is under; null -- the room's one finish, or none. */
  finish_id: string | null;
  /** The SKU. */
  item: string;
  description: string;
  /** Quantity in hundredths: 150 is 1.5. */
  qty_h: number;
  unit_cents: number;
  /** Counts toward an offer: null follows its finish's manufacturer; true or false as set (More options). */
  eligible: boolean | null;
  /** Internal cost -- later; null. */
  cost_cents: number | null;
  /** An upgrade priced apart -- later; false. */
  optional: boolean;
  source: LineSource;
  mods: LineMod[];
  counts_as: CountsAs | null;
}
/**
 * ⚠ A DISCOUNT ON ONE GROUP (§6.41 A): off this category's lines -- all of them,
 * or, in a room of two or more finishes, only those under one -- under a name the
 * customer reads. A percent, or an amount off ONCE (never each piece, never more
 * than the group). Never two on one line. An Estimates Manager's alone.
 */
export interface GroupDiscount {
  id: string;
  /** Printed: "Hardware sale". Required before sending. */
  label: string;
  kind: "percent" | "amount";
  /** Which counts; both are kept. */
  percent_bp: number;
  cents: number;
  /** One door style of the room; null -- the whole group. */
  finish_id: string | null;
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
  /** A one-amount category's part that counts toward offers: null -- the whole when its finish's manufacturer counts. */
  eligible_cents: number | null;
  discounts: GroupDiscount[];
  lines: EstimateLine[];
}
export interface EstimateRoom {
  id: string; name: string; finishes: EstimateFinish[]; categories: EstimateCategory[];
  /**
   * Quantities TYPED (hundredths) over what is counted: a group's own under its id
   * (§6.43 point 1); what no group is of ("filler", "door") under its kind
   * (lib/estimateQuantities). A number typed before that is under its group's kind
   * ("cabinet"): its one group's (groupQuantities), or a room of two's.
   */
  quantities: Record<string, number>;
}

/** A promotion's terms as applied -- refreshed from Settings on every save of a draft; kept as sent. */
export interface PromotionTerms {
  promotion_id: number;
  name: string;
  /** The words it prints as: "First order" -> "First order · 5%". */
  label: string;
  /** Basis points (500 = 5%); unused when `tier`. */
  percent_bp: number;
  /** The percent is the customer's trade tier (5% or 10%), from Shopify. */
  tier: boolean;
  minimum_cents: number;
  /** The manufacturers whose items count, together toward the minimum (§6.33 point 2). */
  eligible_makers: Maker[];
  /** What it counts: the Cabinets, or every category. */
  counts: "cabinets" | "all";
  /** Who may have it. */
  customers: "all" | "retail" | "trade";
  first_time_only: boolean;
  combinable: boolean;
  starts_on: string | null;
  /** Its last day in Arizona. */
  ends_on: string | null;
  active: boolean;
}
export type AppliedPromotion = PromotionTerms & { first_time_confirmed: boolean };
/**
 * ⚠ A DISCOUNT ON THE WHOLE ESTIMATE, an Estimates Manager's own (§6.43 point 2): its
 * name as the customer reads it, and a flat amount off or a percent -- taken after the
 * groups' own, a flat one never more than what is left. Half-filled, it is kept with
 * the draft, and Before sending holds it. Written before `kind`: a percent.
 */
export interface ManualDiscount { label: string; kind: "percent" | "amount"; percent_bp: number; cents: number }
export interface EstimateDiscounts {
  /** The promotions chosen: one, or several that all combine. */
  promotions: AppliedPromotion[];
  /** A Manager's own discount -- alone, never with a promotion. */
  manual: ManualDiscount | null;
}

/**
 * Retail or trade, and the trade tier. From Shopify by default (a Company's
 * contact; the tier the B2B market that holds its location), or set by a
 * Manager with a reason ("not set up in Shopify yet"). Server-owned.
 */
export interface CustomerKind {
  source: "shopify" | "manager" | "unknown";
  /** null: not known (no email, Shopify did not answer, or not asked yet). */
  trade: boolean | null;
  tier_bp: number | null;
  /** "Trade 10%" */
  tier_name: string;
  /** The Company's name -- internal, never printed. */
  company: string;
  /** When Shopify was asked, or the Manager set it. */
  checked_at: string | null;
  /** The email (lower case) or phone it was looked up for. */
  looked_up: string;
  /** Why not known; a Manager's reason. */
  reason: string;
  /** The Manager who set it. */
  by: string;
}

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
  /** Set by the server from the booking: "Booked for Dec 10, 2026", "Measured", "Cancelled". */
  status: string;
  /** Set by the server: the fee Shopify received, when the booking's payment is `paid`; else null. */
  fee_paid_cents: number | null;
  /** The customer's booking (item 19). */
  booking_id: number | null;
  apply_credit: boolean;
  /** Set by the server: the credit's amount when applied, else 0. */
  credit_cents: number;
  /** Set by the server: the rooms subtotal the credit needs. */
  credit_min_cents: number;
  /** Set by the server: the credit's last day, or null. */
  credit_until: string | null;
}
/**
 * ⚠ A PRICE A MANAGER SET, TO BE LOOKED AT AGAIN (§6.47): the design changed under it, or its
 * line went. It holds Send until a Manager uses that price, accepts the design's, or types
 * another. The server keeps the list; only a Manager takes one off it.
 */
export interface PriceReview {
  /** The line's id; the line itself may be gone. */
  id: string; no: string; item: string;
  /** Changed in a revised design; its size could not be told; taken out by a person; not in a revised design. */
  why: "changed" | "size" | "deleted" | "gone";
  /** The unit price the Manager had set, and for how many. */
  unit_cents: number; qty_h: number;
}
export interface EstimateDoc {
  v: 4;
  /** Prices for a Manager to look at. Not there: none. */
  reviews?: PriceReview[];
  /** Arizona's date the estimate was made (YYYY-MM-DD). */
  date: string;
  /** Kept as a date; held to an offer's or the credit's end. */
  valid_until: string;
  /** 30 or 60 when chosen as days; null for a date. */
  valid_days: number | null;
  /** Set by the server: why Valid through is held, else "". */
  valid_note: string;
  /** The name kept; blank until chosen. */
  prepared_by: { id: string | null; name: string };
  customer: { name: string; phone: string; email: string; address: string; kind: CustomerKind };
  measuring: Measuring;
  rooms: EstimateRoom[];
  discounts: EstimateDiscounts;
  delivery: { mode: "included" | "priced" | "pending"; cents: number };
  tax: TaxTreatment;
  /** Printed. */
  customer_notes: string;
  /** Never printed. */
  internal_notes: string;
  /** Printed; its default a setting. */
  next_step: string;
  /** Printed, one line each ("Cabinets, hardware and trim"). */
  included: string;
  not_included: string;
  view: "summary" | "rooms" | "itemized";
}

// ── Limits (the database's, estimate_doc_problem) ──────────────────────────
export const LIMITS = {
  rooms: 30, finishes: 20, categories: 12, linesPerCategory: 200, lines: 2000, promotions: 5,
  qtyH: 100000, quantityH: 1000000, designQty: 1000, mods: 40, groupDiscounts: 20, unitCents: 1000000000, amountCents: 100000000000, name: 120, text: 500, notes: 4000, scope: 1000,
} as const;

// ── The settings a document is settled against ─────────────────────────────
export interface EstimateSettings {
  taxable_categories: CategoryKind[];
  delivery_taxed: boolean;
  discount_before_tax: boolean;
  credit_before_tax: boolean;
  default_tax_rate_id: number | null;
  next_step_default: string;
  valid_days_default: number;
  measuring_credit_cents: number;
  measuring_credit_min_cents: number;
  measuring_credit_days: number;
}
export interface TaxRate { id: number; name: string; rate_milli: number; active: boolean }
export interface Promotion {
  id: number; name: string; label: string; percent_bp: number; tier: boolean; minimum_cents: number; eligible_makers: Maker[];
  counts: "cabinets" | "all"; customers: "all" | "retail" | "trade"; first_time_only: boolean; combinable: boolean;
  starts_on: string | null; ends_at: string | null; active: boolean;
}
/** The booking a document names, as the server or the builder read it. */
export interface BookingSnapshot {
  id: number; booked_at: string; fee_cents: number; payment_status: string | null;
  appointment_at: string | null; measured_at: string | null; cancelled_at: string | null;
}
export interface EstimateContext {
  settings: EstimateSettings;
  rates: TaxRate[];
  promotions: Promotion[];
  /** The booking the document names, when it names one. */
  booking: BookingSnapshot | null;
  /** The manufacturers added on Manufacturers & Spec Books (Import A); none when not given. */
  makers?: AddedMaker[];
}

// ── Making ─────────────────────────────────────────────────────────────────
export function newId(prefix: "r" | "f" | "c" | "l" | "d"): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}
export function newFinish(applies_to = ""): EstimateFinish {
  return { id: newId("f"), applies_to, maker: "", maker_other: "", door_style: "", finish: "" };
}
export function newCategory(kind: CategoryKind, label = ""): EstimateCategory {
  return { id: newId("c"), kind, label, method: "lines", finish_id: null, amount_cents: 0, eligible_cents: null, discounts: [], lines: [] };
}
/** ⚠ EMPTY (§6.43 point 2): no name, nothing off, until typed. */
export function newGroupDiscount(finishId: string | null = null): GroupDiscount {
  return { id: newId("d"), label: "", kind: "percent", percent_bp: 0, cents: 0, finish_id: finishId };
}
export const newManualDiscount = (): ManualDiscount => ({ label: "", kind: "percent", percent_bp: 0, cents: 0 });
export function newLine(finishId: string | null = null): EstimateLine {
  return { id: newId("l"), finish_id: finishId, item: "", description: "", qty_h: 100, unit_cents: 0, eligible: null,
    cost_cents: null, optional: false, source: { kind: "typed" }, mods: [], counts_as: null };
}
/** ⚠ AN EMPTY ROOM (§6.28 point 2): its name blank, no finishes, no categories. */
export function newRoom(name = ""): EstimateRoom {
  return { id: newId("r"), name, finishes: [], categories: [], quantities: {} };
}
export const categoryName = (c: Pick<EstimateCategory, "kind" | "label">): string => c.label.trim() || CATEGORY_LABELS[c.kind];
/** What a category's own number counts; null -- an Other category, counted under its own name. */
export const QUANTITY_OF: Record<CategoryKind, Exclude<CountsAs, "none"> | null> = {
  cabinets: "cabinet", panels: "panel", molding: "trim", hardware: "hardware", accessories: "accessory", other: null,
};
/**
 * ⚠ EACH GROUP ITS OWN NUMBER (§6.43 point 1): a number typed before that, under the
 * room's kind, is its ONE group's. In a room of two such groups it stands for the
 * room until either group's is typed; with no such group -- or with another group's
 * line counted as that kind too -- for the room. What prints is the same either way.
 */
export function groupQuantities(categories: readonly Pick<EstimateCategory, "id" | "kind" | "lines">[], quantities: Record<string, number>): Record<string, number> {
  const out = { ...quantities };
  for (const c of categories) {
    const kind = QUANTITY_OF[c.kind];
    if (!kind || out[kind] === undefined || categories.some((x) => x.id !== c.id && (x.kind === c.kind || x.lines.some((l) => l.counts_as === kind)))) continue;
    out[c.id] = out[kind];
    delete out[kind];
  }
  return out;
}
/**
 * ⚠ WHAT A ROW IS, ONE RULE (§6.39 point 6): a SKU, a description or a price. An
 * EMPTY row -- Add item, left untouched -- is no item: not in the header's count,
 * the quantities, the checklist or the PDF; it is taken out when the estimate is
 * sent (the database's estimate_doc_filled, the same rule), never while someone types.
 */
export const filledLine = (l: Pick<EstimateLine, "item" | "description" | "unit_cents">): boolean =>
  /\S/.test(l.item) || /\S/.test(l.description) || l.unit_cents > 0;
export const filledLines = <T extends Pick<EstimateLine, "item" | "description" | "unit_cents">>(lines: readonly T[]): T[] => lines.filter(filledLine);
export const unknownKind = (reason = ""): CustomerKind =>
  ({ source: "unknown", trade: null, tier_bp: null, tier_name: "", company: "", checked_at: null, looked_up: "", reason, by: "" });

/** The tax treatment from the settings, at the document's rate (else the default). */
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

/**
 * ⚠ A NEW ESTIMATE IS BLANK (§6.28 point 1): today's date, Valid through the
 * default days, the next step's default -- and nothing else: no customer, no
 * preparer, no rooms.
 */
export function blankDoc(ctx: EstimateContext, today: string): EstimateDoc {
  const days = ctx.settings.valid_days_default;
  return settle({
    v: 4, date: today, valid_until: addDays(today, days), valid_days: days, valid_note: "",
    prepared_by: { id: null, name: "" },
    customer: { name: "", phone: "", email: "", address: "", kind: unknownKind() },
    measuring: { measured_by: "", status: "", fee_paid_cents: null, booking_id: null, apply_credit: false,
      credit_cents: 0, credit_min_cents: ctx.settings.measuring_credit_min_cents, credit_until: null },
    rooms: [],
    discounts: { promotions: [], manual: null },
    delivery: { mode: "pending", cents: 0 },
    tax: taxFromSettings(ctx),
    customer_notes: "", internal_notes: "", next_step: ctx.settings.next_step_default,
    included: "", not_included: "", view: "summary",
  }, ctx);
}

/** A promotion's terms, as a document keeps them. Its end as Arizona's date. */
export function promotionTerms(p: Promotion): PromotionTerms {
  return { promotion_id: p.id, name: p.name, label: p.label || p.name, percent_bp: p.percent_bp, tier: p.tier,
    minimum_cents: p.minimum_cents, eligible_makers: [...p.eligible_makers], counts: p.counts, customers: p.customers,
    first_time_only: p.first_time_only, combinable: p.combinable, starts_on: p.starts_on,
    ends_on: p.ends_at ? arizonaDateOf(p.ends_at) : null, active: p.active };
}

/** The booking's state in words, for the estimate (server-owned). */
export function bookingStatus(b: BookingSnapshot): string {
  if (b.cancelled_at) return "Cancelled";
  if (b.measured_at) return `Measured ${longDate(arizonaDateOf(b.measured_at))}`;
  if (b.appointment_at) return `Booked for ${longDate(arizonaDateOf(b.appointment_at))}`;
  return "Booked";
}

/**
 * ⚠ THE TERMS THE SERVER OWNS, set the same way in the builder and on the
 * server (a draft follows the settings; a sent revision keeps what it was sent
 * with): the tax treatment, each offer's terms, the measuring credit and the
 * booking's verified payment, and Valid through held to an offer's end or the
 * credit's, with its note. Nothing a person types is touched.
 */
export function settle(doc: EstimateDoc, ctx: EstimateContext): EstimateDoc {
  const s = ctx.settings;
  const promotions: AppliedPromotion[] = doc.discounts.promotions.map((a) => {
    const p = ctx.promotions.find((x) => x.id === a.promotion_id);
    return p ? { ...promotionTerms(p), first_time_confirmed: a.first_time_confirmed } : { ...a, active: false };
  });
  const m = doc.measuring;
  const jk = m.measured_by === "jk";
  const b = jk && m.booking_id !== null && ctx.booking?.id === m.booking_id ? ctx.booking : null;
  const measuring: Measuring = {
    ...m,
    booking_id: jk ? m.booking_id : null,
    apply_credit: jk && m.apply_credit,
    status: b ? bookingStatus(b) : jk && m.booking_id !== null ? m.status : "",
    fee_paid_cents: b ? (b.payment_status === "paid" ? b.fee_cents : null) : jk && m.booking_id !== null ? m.fee_paid_cents : null,
    credit_cents: jk && m.apply_credit ? s.measuring_credit_cents : 0,
    credit_min_cents: s.measuring_credit_min_cents,
    credit_until: b ? addDays(arizonaDateOf(b.booked_at), s.measuring_credit_days) : jk && m.apply_credit ? m.credit_until : null,
  };
  const next: EstimateDoc = { ...doc, discounts: { ...doc.discounts, promotions }, measuring, tax: taxFromSettings(ctx, doc.tax) };

  // Valid through: the days chosen from the date, or the date chosen -- held to an end that applies.
  let validUntil = next.valid_days !== null ? addDays(next.date, next.valid_days) : next.valid_until;
  if (validUntil < next.date) validUntil = next.date;
  const t = estimateTotals(next);
  let note = "";
  const holds: { until: string; why: string }[] = [];
  for (const [i, o] of t.offers.entries()) {
    const p = promotions[i];
    if (o.applies && p.ends_on) holds.push({ until: p.ends_on, why: `when the ${p.name.toLowerCase()} ends` });
  }
  if (t.creditStatus?.applies && measuring.credit_until) holds.push({ until: measuring.credit_until, why: "when the measuring credit ends" });
  for (const h of holds) {
    if (validUntil >= h.until) { validUntil = h.until; note = `Valid through ${longDate(h.until)}, ${h.why}.`; }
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
const ISO_RE = /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:?\d{2})$/;

function subset<T extends string>(v: unknown, all: readonly T[]): T[] | null {
  if (!Array.isArray(v) || !v.every((x) => oneOf(x, all)) || new Set(v).size !== v.length) return null;
  return [...v] as T[];
}

/** Versions 1 to 3's rooms: a category without `discounts`, a line without `mods` and `counts_as`, a room without `quantities`. */
type OldLine = Omit<EstimateLine, "mods" | "counts_as">;
type OldCategory = Omit<EstimateCategory, "discounts" | "lines"> & { lines: OldLine[] };
type OldRoom = Omit<EstimateRoom, "categories" | "quantities"> & { categories: OldCategory[] };
const upgradeCategory = (c: OldCategory): EstimateCategory => ({ ...c, discounts: [], lines: c.lines.map((l) => ({ ...l, mods: [], counts_as: null })) });

/** A version-1 document (1a's), as 1a's readDoc took it -- only to upgrade it. */
interface EstimateDocV1 {
  v: 1; date: string; valid_until: string; valid_days: number | null; valid_note: string;
  prepared_by: { id: string | null; name: string };
  customer: { name: string; phone: string; email: string; address: string };
  measuring: Measuring;
  rooms: { id: string; name: string; finishes: { id: string; name: string; line: string; manufacturer: string; door_style: string; finish: string }[];
    categories: OldCategory[] }[];
  discount: { kind: "none" } | ({ kind: "promotion"; first_time_confirmed: boolean; promotion_id: number; name: string; percent_bp: number;
    minimum_cents: number; eligible_lines: BrandGroup[]; first_time_only: boolean; starts_on: string | null; ends_on: string | null; active: boolean })
    | { kind: "manual"; label: string; percent_bp: number };
  delivery: EstimateDoc["delivery"]; tax: TaxTreatment;
  customer_notes: string; internal_notes: string; next_step: string; included: string[]; not_included: string[];
  view: EstimateDoc["view"];
}

/**
 * ⚠ 1a's DOCUMENT, WHOLE, IN THE NEW SHAPE (§6.28 point 10). Every field has a
 * place; the proof upgrades every shape 1a can write and checks nothing is lost.
 */
export function upgradeDoc(d: EstimateDocV1): EstimateDoc {
  const rooms: EstimateRoom[] = d.rooms.map((r) => ({
    id: r.id, name: r.name,
    finishes: r.finishes.map((f) => {
      // The words first (a "Waypoint" typed under any line is Waypoint), then the line.
      const byText = makerOfText(f.manufacturer);
      let maker: Maker | "" = byText.maker, other = byText.other;
      if (maker === "other" || maker === "") {
        const fromLine: Record<string, Maker | ""> = { select: "select", jk: "jk", hci: "hci", other: "" };
        const l = fromLine[f.line] ?? "";
        if (l) { maker = l; if (other) other = ""; }
      }
      // An unknown maker with words keeps them as Other; a line "Select (Waypoint)" with Waypoint words is Waypoint (above).
      return { id: f.id, applies_to: f.name, maker, maker_other: maker === "other" ? other : "", door_style: f.door_style, finish: f.finish };
    }),
    categories: r.categories.map(upgradeCategory), quantities: {},
  }));
  // A finish whose words were not a known maker and whose line was a known one keeps the words in the notes.
  const lost: string[] = [];
  for (const r of d.rooms) for (const f of r.finishes) {
    const t = makerOfText(f.manufacturer);
    if (t.maker === "other" && f.line !== "other") lost.push(`${r.name || "A room"}, ${f.name || "a finish"}: manufacturer written "${f.manufacturer.trim()}"`);
  }
  const m = d.measuring;
  if (m.booking_id === null && (m.status.trim() || m.fee_paid_cents !== null)) {
    lost.push(`Measuring: status "${m.status.trim()}"${m.fee_paid_cents !== null ? `, fee paid ${money(m.fee_paid_cents)}` : ""}`);
  }
  const notes = lost.length ? `${d.internal_notes}${d.internal_notes.trim() ? "\n\n" : ""}Recorded in 1a: ${lost.join("; ")}.` : d.internal_notes;
  const ds = d.discount;
  const discounts: EstimateDiscounts = ds.kind === "promotion"
    ? { promotions: [{ promotion_id: ds.promotion_id, name: ds.name, label: ds.name, percent_bp: ds.percent_bp, tier: false,
        minimum_cents: ds.minimum_cents, eligible_makers: makersOfLines(ds.eligible_lines), counts: "cabinets", customers: "all",
        first_time_only: ds.first_time_only, combinable: false, starts_on: ds.starts_on, ends_on: ds.ends_on, active: ds.active,
        first_time_confirmed: ds.first_time_confirmed }], manual: null }
    : ds.kind === "manual" ? { promotions: [], manual: readManual({ label: ds.label, percent_bp: ds.percent_bp }) } : { promotions: [], manual: null };
  return {
    v: 4, date: d.date, valid_until: d.valid_until, valid_days: d.valid_days, valid_note: d.valid_note.replace(/^Valid until/, "Valid through"),
    prepared_by: { ...d.prepared_by },
    customer: { ...d.customer, kind: unknownKind() },
    measuring: m.booking_id === null ? { ...m, status: "", fee_paid_cents: null } : { ...m },
    rooms, discounts, delivery: { ...d.delivery }, tax: { ...d.tax, taxable_categories: [...d.tax.taxable_categories] },
    customer_notes: d.customer_notes, internal_notes: notes.slice(0, LIMITS.notes), next_step: d.next_step,
    included: d.included.map((s) => s.trim()).filter(Boolean).join(", ").slice(0, LIMITS.scope),
    not_included: d.not_included.map((s) => s.trim()).filter(Boolean).join(", ").slice(0, LIMITS.scope),
    view: d.view,
  };
}

/** A Manager's own discount as it was kept before it could be a flat amount: a percent. */
type OldManual = { label: string; percent_bp: number };
/** ⚠ In today's shape, whichever it was written in: without `kind` it is a percent. */
const readManual = (m: OldManual & Partial<ManualDiscount>): ManualDiscount => ({ label: m.label, kind: m.kind ?? "percent", percent_bp: m.percent_bp, cents: m.cents ?? 0 });

/** 1c's document: version 4 but for what its rooms hold, and a discount of its own. */
type EstimateDocV3 = Omit<EstimateDoc, "v" | "rooms" | "discounts"> & { v: 3; rooms: OldRoom[]; discounts: { promotions: AppliedPromotion[]; manual: OldManual | null } };
/** ⚠ 1c's DOCUMENT IN THE NEW SHAPE: no quantity typed, no group's discount, no modification; nothing else changes. */
export function upgradeV3(d: EstimateDocV3): EstimateDoc {
  return { ...d, v: 4, rooms: d.rooms.map((r) => ({ ...r, categories: r.categories.map(upgradeCategory), quantities: {} })),
    discounts: { promotions: d.discounts.promotions, manual: d.discounts.manual && readManual(d.discounts.manual) } };
}
/** 1b's document: version 3 but for its offers' brand groups. */
type EstimateDocV2 = Omit<EstimateDocV3, "v" | "discounts"> & {
  v: 2;
  discounts: { promotions: (Omit<AppliedPromotion, "eligible_makers"> & { eligible_lines: BrandGroup[] })[]; manual: OldManual | null };
};
/** ⚠ 1b's DOCUMENT IN THE NEW SHAPE: each offer's brand groups as the manufacturers they meant; nothing else changes. */
export function upgradeV2(d: EstimateDocV2): EstimateDoc {
  return upgradeV3({ ...d, v: 3, discounts: { ...d.discounts,
    promotions: d.discounts.promotions.map(({ eligible_lines, ...p }) => ({ ...p, eligible_makers: makersOfLines(eligible_lines) })) } });
}

/** The version a stored document was written in: how a sent revision is presented (§6.38 point 6). */
export const docVersion = (raw: unknown): number => Number((raw as { v?: unknown } | null)?.v ?? 0);
/**
 * A stored document, as the database keeps it (v1 to v4), in the shape the code works
 * with -- a version-4 one from before 2026-12-22's one-number deploy too: its own
 * discount with a `kind`, a number typed for the room under its one group. What it
 * says does not change.
 */
export function storedDoc(raw: unknown): EstimateDoc {
  const d = raw as { v?: number };
  if (d && d.v === 1) return upgradeDoc(raw as EstimateDocV1);
  if (d && d.v === 2) return upgradeV2(raw as EstimateDocV2);
  if (d && d.v === 3) return upgradeV3(raw as EstimateDocV3);
  const doc = raw as EstimateDoc;
  return { ...doc, rooms: doc.rooms.map((r) => ({ ...r, quantities: groupQuantities(r.categories, r.quantities) })),
    discounts: { ...doc.discounts, manual: doc.discounts.manual && readManual(doc.discounts.manual) } };
}

/** A line's modifications and what it counts as: version 4's; an older line has neither. */
function readMods(l: Record<string, unknown>, v: DocV): Pick<EstimateLine, "mods" | "counts_as"> | null {
  if (v < 4) return { mods: [], counts_as: null };
  if (!Array.isArray(l.mods) || l.mods.length > LIMITS.mods || !(l.counts_as === null || oneOf(l.counts_as, COUNTS_AS))) return null;
  const mods: LineMod[] = [];
  for (const m of l.mods) {
    if (!isObj(m) || !str(m.no, 20) || !str(m.code, LIMITS.name) || !str(m.words, LIMITS.text) || !whole(m.qty, 1, LIMITS.designQty)
        || !whole(m.list_cents, -LIMITS.amountCents, LIMITS.amountCents) || !whole(m.cents, -LIMITS.unitCents, LIMITS.unitCents)) return null;
    mods.push({ no: m.no, code: m.code, words: m.words, qty: m.qty, list_cents: m.list_cents, cents: m.cents });
  }
  return { mods, counts_as: l.counts_as };
}

function readLines(raw: unknown[], cname: string, finishOk: (v: unknown) => v is string | null, fresh: (id: unknown) => id is string, v: DocV): EstimateLine[] | Problem {
  const lines: EstimateLine[] = [];
  for (const [li, l] of raw.entries()) {
    const lw = `${cname}, line ${li + 1}`;
    if (!isObj(l) || !fresh(l.id) || !finishOk(l.finish_id) || !str(l.item, LIMITS.name) || !str(l.description, LIMITS.text)) return { problem: `${lw} could not be read.` };
    if (!whole(l.qty_h, 0, LIMITS.qtyH)) return { problem: `${lw}: the quantity must be 0 to 1,000, to two places.` };
    if (!whole(l.unit_cents, 0, LIMITS.unitCents)) return { problem: `${lw}: the unit price must be $0.00 to $10,000,000.00.` };
    if (!(l.eligible === null || typeof l.eligible === "boolean")) return { problem: `${lw} could not be read.` };
    if (l.cost_cents !== null) return { problem: `${lw}: an internal cost is not taken yet.` };
    if (l.optional !== false) return { problem: `${lw}: optional lines are not taken yet.` };
    const src = readSource(l.source);
    if (!src) return { problem: `${lw}: where its price came from could not be read.` };
    const extra = readMods(l, v);
    if (!extra) return { problem: `${lw}: its modifications could not be read.` };
    lines.push({ id: l.id, finish_id: l.finish_id, item: l.item, description: l.description, qty_h: l.qty_h, unit_cents: l.unit_cents,
      eligible: l.eligible, cost_cents: null, optional: false, source: src, ...extra });
  }
  return lines;
}

type DocV = 1 | 2 | 3 | 4;
/**
 * ⚠ A GROUP'S DISCOUNTS (version 4): one for the whole group, or one per door
 * style of the room -- never two on the same lines.
 */
function readGroupDiscounts(raw: unknown, cname: string, finishOk: (v: unknown) => v is string | null, fresh: (id: unknown) => id is string): GroupDiscount[] | Problem {
  if (!Array.isArray(raw) || raw.length > LIMITS.groupDiscounts) return { problem: `${cname}: its discounts could not be read.` };
  const out: GroupDiscount[] = [];
  for (const g of raw) {
    if (!isObj(g) || !fresh(g.id) || !str(g.label, LIMITS.name) || !oneOf(g.kind, ["percent", "amount"] as const) || !finishOk(g.finish_id)) return { problem: `${cname}: a discount could not be read.` };
    if (!whole(g.percent_bp, 0, 10000)) return { problem: `${cname}: a discount's percent must be 0% to 100%.` };
    if (!whole(g.cents, 0, LIMITS.amountCents)) return { problem: `${cname}: a discount's amount must be $0.00 or more.` };
    const finish = g.finish_id;
    if (out.some((x) => x.finish_id === null || finish === null || x.finish_id === finish)) return { problem: `${cname}: two discounts are on the same lines. Keep one for the whole group, or one for each door style.` };
    out.push({ id: g.id, label: g.label, kind: g.kind, percent_bp: g.percent_bp, cents: g.cents, finish_id: finish });
  }
  return out;
}
/** A room's typed quantities (version 4): by kind, or a category of THIS room; one whose category is gone is dropped. */
function readQuantities(raw: unknown, categories: readonly EstimateCategory[]): Record<string, number> | null {
  if (!isObj(raw) || Object.keys(raw).length > 40) return null;
  const out: Record<string, number> = {};
  for (const [k, q] of Object.entries(raw)) {
    if (!/^(cabinet|panel|filler|door|trim|hardware|accessory|c_[0-9a-f]{6,32})$/.test(k) || !whole(q, 0, LIMITS.quantityH)) return null;
    if (k.startsWith("c_") && !categories.some((c) => c.id === k)) continue;
    out[k] = q;
  }
  return groupQuantities(categories, out);
}

/** The rooms of any version, in version 4's shape but for a version-1 finish (upgradeDoc reads that). */
function readRooms(raw: unknown, v: DocV): { rooms: unknown[] } | Problem {
  if (!Array.isArray(raw) || raw.length > LIMITS.rooms) return { problem: `At most ${LIMITS.rooms} rooms.` };
  const ids = new Set<string>();
  const fresh = (id: unknown): id is string => {
    if (!str(id, 40) || !/^[a-z]_[0-9a-f]{6,32}$/.test(id) || ids.has(id)) return false;
    ids.add(id); return true;
  };
  let lineCount = 0;
  const rooms: unknown[] = [];
  for (const [ri, r] of raw.entries()) {
    const where = `Room ${ri + 1}`;
    if (!isObj(r) || !fresh(r.id) || !str(r.name, LIMITS.name)) return { problem: `${where} could not be read.` };
    const rn = r.name || where;
    if (!Array.isArray(r.finishes) || r.finishes.length > LIMITS.finishes) return { problem: `${rn}: at most ${LIMITS.finishes} finishes.` };
    const finishes: unknown[] = [];
    for (const f of r.finishes) {
      if (!isObj(f) || !fresh(f.id) || !str(f.door_style, LIMITS.name) || !str(f.finish, LIMITS.name)) return { problem: `${rn}: a finish could not be read.` };
      if (v === 1) {
        if (!oneOf(f.line, ["select", "jk", "hci", "other"] as const) || !str(f.name, LIMITS.name) || !str(f.manufacturer, LIMITS.name)) return { problem: `${rn}: a finish could not be read.` };
        finishes.push({ id: f.id, name: f.name, line: f.line, manufacturer: f.manufacturer, door_style: f.door_style, finish: f.finish });
      } else {
        if (!str(f.applies_to, LIMITS.name) || !(f.maker === "" || isMakerKey(f.maker)) || !str(f.maker_other, LIMITS.name)) return { problem: `${rn}: a finish could not be read.` };
        // One of the list's own has its name in the code; one added since carries it here (lib/estimateMakers).
        const own = f.maker === "" || (f.maker !== "other" && isListed(f.maker));
        if (own && f.maker_other !== "") return { problem: `${rn}: a finish's typed manufacturer is only for Other.` };
        if (!own && f.maker !== "other" && !f.maker_other.trim()) return { problem: `${rn}: a finish's manufacturer has no name.` };
        finishes.push({ id: f.id, applies_to: f.applies_to, maker: f.maker, maker_other: f.maker_other, door_style: f.door_style, finish: f.finish });
      }
    }
    const finishIds = new Set((finishes as { id: string }[]).map((f) => f.id));
    const finishOk = (x: unknown): x is string | null => x === null || (typeof x === "string" && finishIds.has(x));
    if (!Array.isArray(r.categories) || r.categories.length > LIMITS.categories) return { problem: `${rn}: at most ${LIMITS.categories} categories.` };
    const categories: EstimateCategory[] = [];
    for (const c of r.categories) {
      if (!isObj(c) || !fresh(c.id) || !oneOf(c.kind, CATEGORY_KINDS) || !str(c.label, LIMITS.name) || !oneOf(c.method, ["amount", "lines"] as const)
          || !finishOk(c.finish_id) || !whole(c.amount_cents, 0, LIMITS.amountCents)
          || !(c.eligible_cents === null || whole(c.eligible_cents, 0, LIMITS.amountCents))) return { problem: `${rn}: a category could not be read.` };
      const cname = `${rn}, ${categoryName({ kind: c.kind, label: c.label })}`;
      if (c.eligible_cents !== null && c.eligible_cents > c.amount_cents) return { problem: `${cname}: the part that counts toward offers is more than its amount.` };
      if (!Array.isArray(c.lines) || c.lines.length > LIMITS.linesPerCategory) return { problem: `${cname}: at most ${LIMITS.linesPerCategory} lines.` };
      lineCount += c.lines.length;
      const lines = readLines(c.lines, cname, finishOk, fresh, v);
      if ("problem" in lines) return lines;
      const off = v < 4 ? [] : readGroupDiscounts(c.discounts, cname, finishOk, fresh);
      if ("problem" in off) return off;
      categories.push({ id: c.id, kind: c.kind, label: c.label, method: c.method, finish_id: c.finish_id, amount_cents: c.amount_cents,
        eligible_cents: c.eligible_cents, discounts: off, lines });
    }
    const quantities = v < 4 ? {} : readQuantities(r.quantities, categories);
    if (!quantities) return { problem: `${rn}: its quantities could not be read.` };
    rooms.push({ id: r.id, name: r.name, finishes, categories, quantities });
  }
  if (lineCount > LIMITS.lines) return { problem: `At most ${LIMITS.lines.toLocaleString()} lines in an estimate.` };
  return { rooms };
}

/**
 * An offer's terms: version 3 and 4's manufacturers, or -- versions 1 and 2 -- the
 * brand groups, read as the manufacturers they meant. A newer offer carrying
 * the old groups is refused: "select" and "other" mean different things in each.
 */
function readTerms(ds: Record<string, unknown>, v: DocV): AppliedPromotion | null {
  let makers: Maker[] | null;
  if (v >= 3) makers = "eligible_lines" in ds || !Array.isArray(ds.eligible_makers) || !ds.eligible_makers.every(isMakerKey) ? null : subset(ds.eligible_makers, ds.eligible_makers);
  else { const lines = subset(ds.eligible_lines, BRAND_KEYS); makers = lines ? makersOfLines(lines) : null; }
  if (!whole(ds.promotion_id, 1, Number.MAX_SAFE_INTEGER) || typeof ds.first_time_confirmed !== "boolean" || !str(ds.name, LIMITS.name)
      || !whole(ds.percent_bp, 0, 10000) || !whole(ds.minimum_cents, 0, LIMITS.amountCents) || !makers || typeof ds.first_time_only !== "boolean"
      || !(ds.starts_on === null || isDate(ds.starts_on)) || !(ds.ends_on === null || isDate(ds.ends_on)) || typeof ds.active !== "boolean") return null;
  const v2 = "label" in ds;
  if (v2 && (!str(ds.label, LIMITS.name) || typeof ds.tier !== "boolean" || !oneOf(ds.counts, ["cabinets", "all"] as const)
      || !oneOf(ds.customers, ["all", "retail", "trade"] as const) || typeof ds.combinable !== "boolean")) return null;
  return { promotion_id: ds.promotion_id, name: ds.name, label: v2 ? ds.label as string : ds.name, percent_bp: ds.percent_bp,
    tier: v2 ? ds.tier as boolean : false, minimum_cents: ds.minimum_cents, eligible_makers: makers,
    counts: v2 ? ds.counts as "cabinets" | "all" : "cabinets", customers: v2 ? ds.customers as "all" | "retail" | "trade" : "all",
    first_time_only: ds.first_time_only, combinable: v2 ? ds.combinable as boolean : false,
    starts_on: ds.starts_on, ends_on: ds.ends_on, active: ds.active, first_time_confirmed: ds.first_time_confirmed };
}

function readKind(k: unknown): CustomerKind | null {
  if (!isObj(k) || !oneOf(k.source, ["shopify", "manager", "unknown"] as const) || !(k.trade === null || typeof k.trade === "boolean")
      || !(k.tier_bp === null || whole(k.tier_bp, 1, 10000)) || !str(k.tier_name, LIMITS.name) || !str(k.company, LIMITS.text)
      || !(k.checked_at === null || (typeof k.checked_at === "string" && ISO_RE.test(k.checked_at))) || !str(k.looked_up, LIMITS.text)
      || !str(k.reason, LIMITS.text) || !str(k.by, LIMITS.name)) return null;
  return { source: k.source, trade: k.trade, tier_bp: k.tier_bp, tier_name: k.tier_name, company: k.company, checked_at: k.checked_at,
    looked_up: k.looked_up, reason: k.reason, by: k.by };
}

/**
 * The document a browser sent, field by field -- or what is wrong with it, in
 * words a person can act on. Copies only what it names. An older document is
 * read by its own rules and upgraded (a page still open from before the
 * deploy). The server's terms are read too (settle replaces them); a value
 * outside its limits is refused.
 */
export function readDoc(raw: unknown): { doc: EstimateDoc } | Problem {
  const bad = (problem: string): Problem => ({ problem });
  if (!isObj(raw) || (raw.v !== 1 && raw.v !== 2 && raw.v !== 3 && raw.v !== 4)) return bad("The estimate could not be read.");
  const v = raw.v as DocV;
  if (!isDate(raw.date)) return bad("The date is not a date.");
  if (!isDate(raw.valid_until)) return bad("Valid through is not a date.");
  if (raw.valid_until < raw.date) return bad("Valid through is before the estimate's date.");
  if (!(raw.valid_days === null || whole(raw.valid_days, 1, 365))) return bad("Valid through's days must be 1 to 365.");
  if (!str(raw.valid_note, 300)) return bad("The estimate could not be read.");
  const pb = raw.prepared_by;
  if (!isObj(pb) || !str(pb.name, LIMITS.name) || !(pb.id === null || str(pb.id, 120))) return bad("Prepared by is not one of the team.");
  const cu = raw.customer;
  if (!isObj(cu)) return bad("The customer could not be read.");
  for (const k of ["name", "phone", "email", "address"] as const) {
    if (!str(cu[k], LIMITS.text)) return bad(`The customer's ${k} is too long.`);
  }
  const kind = v === 1 ? unknownKind() : readKind(cu.kind);
  if (!kind) return bad("Whether the customer is a trade account could not be read.");
  for (const k of ["customer_notes", "internal_notes", "next_step"] as const) {
    if (!str(raw[k], LIMITS.notes)) return bad(`${k === "next_step" ? "Next step" : k === "customer_notes" ? "Customer notes" : "Internal notes"} is over ${LIMITS.notes.toLocaleString()} characters.`);
  }
  if (v === 1) {
    const listOk = (x: unknown) => Array.isArray(x) && x.length <= 30 && x.every((s) => str(s, 300));
    if (!listOk(raw.included) || !listOk(raw.not_included)) return bad("Included and Not included: at most 30 items each, 300 characters an item.");
  } else if (!str(raw.included, LIMITS.scope) || !str(raw.not_included, LIMITS.scope)) {
    return bad(`Included and Excluded: at most ${LIMITS.scope.toLocaleString()} characters each.`);
  }
  if (!oneOf(raw.view, ["summary", "rooms", "itemized"] as const)) return bad("The print view is not one of the three.");

  const dl = raw.delivery;
  if (!isObj(dl) || !oneOf(dl.mode, ["included", "priced", "pending"] as const) || !whole(dl.cents, 0, LIMITS.unitCents)) return bad("Delivery is not an amount.");

  // The offers: v1's one discount, or the promotions and a Manager's own.
  let discounts: EstimateDiscounts;
  if (v === 1) {
    const ds = raw.discount;
    if (!isObj(ds)) return bad("The discount could not be read.");
    if (ds.kind === "none") discounts = { promotions: [], manual: null };
    else if (ds.kind === "manual") {
      if (!str(ds.label, LIMITS.name) || !ds.label.trim() || !whole(ds.percent_bp, 1, 10000)) return bad("A discount of its own needs its words and a percent.");
      discounts = { promotions: [], manual: readManual({ label: ds.label, percent_bp: ds.percent_bp }) };
    } else if (ds.kind === "promotion") {
      const t = readTerms(ds, 1);
      if (!t) return bad("The promotion could not be read.");
      discounts = { promotions: [t], manual: null };
    } else return bad("The discount is not one of none, a promotion or its own.");
  } else {
    const ds = raw.discounts;
    if (!isObj(ds) || !Array.isArray(ds.promotions) || ds.promotions.length > LIMITS.promotions) return bad("The offers could not be read.");
    const promotions: AppliedPromotion[] = [];
    for (const p of ds.promotions) {
      const t = isObj(p) ? readTerms(p, v) : null;
      if (!t) return bad("A promotion could not be read.");
      if (promotions.some((x) => x.promotion_id === t.promotion_id)) return bad(`The ${t.name.toLowerCase()} is chosen twice.`);
      promotions.push(t);
    }
    if (promotions.length > 1 && promotions.some((p) => !p.combinable)) {
      return bad(`${promotions.find((p) => !p.combinable)!.name} does not combine with other offers: choose one.`);
    }
    let manual: EstimateDiscounts["manual"] = null;
    if (ds.manual !== null) {
      const mm = ds.manual;
      if (!isObj(mm) || !str(mm.label, LIMITS.name)) return bad("The discount on the whole estimate could not be read.");
      if (v < 4) {
        if (!mm.label.trim() || !whole(mm.percent_bp, 1, 10000)) return bad("A discount of its own needs its words and a percent.");
        manual = readManual({ label: mm.label, percent_bp: mm.percent_bp });
      } else {
        // ⚠ Half-filled is kept with the draft (§6.43 point 2): Before sending asks for the rest.
        if (!(mm.kind === undefined || oneOf(mm.kind, ["percent", "amount"] as const))) return bad("The discount on the whole estimate could not be read.");
        if (!whole(mm.percent_bp, 0, 10000)) return bad("The discount on the whole estimate must be 0% to 100%.");
        if (!(mm.cents === undefined || whole(mm.cents, 0, LIMITS.amountCents))) return bad("The discount on the whole estimate must be $0.00 or more.");
        manual = readManual({ label: mm.label, kind: mm.kind, percent_bp: mm.percent_bp, cents: mm.cents });
      }
    }
    if (manual && promotions.length) return bad("A discount of its own never goes with a promotion: choose one.");
    discounts = { promotions, manual };
  }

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
  const measuring: Measuring = { measured_by: ms.measured_by, status: ms.status, fee_paid_cents: ms.fee_paid_cents, booking_id: ms.booking_id,
    apply_credit: ms.apply_credit, credit_cents: ms.apply_credit ? ms.credit_cents : 0, credit_min_cents: ms.credit_min_cents, credit_until: ms.credit_until };

  const rr = readRooms(raw.rooms, v);
  if ("problem" in rr) return rr;
  const reviews = v < 4 || raw.reviews === undefined ? [] : readReviews(raw.reviews);
  if (!reviews) return bad("The prices for a Manager to review could not be read.");

  const common = {
    date: raw.date, valid_until: raw.valid_until, valid_days: raw.valid_days, valid_note: raw.valid_note,
    prepared_by: { id: pb.id, name: pb.name }, measuring, delivery: { mode: dl.mode, cents: dl.cents }, tax,
    customer_notes: raw.customer_notes as string, internal_notes: raw.internal_notes as string, next_step: raw.next_step as string, view: raw.view,
  };
  if (v === 1) {
    const ds = discounts;
    const pr = ds.promotions[0];
    // The one offer as 1a kept it (its groups), so upgradeDoc reads it exactly as stored.
    const d1 = { v: 1 as const, ...common,
      customer: { name: cu.name as string, phone: cu.phone as string, email: cu.email as string, address: cu.address as string },
      rooms: rr.rooms as EstimateDocV1["rooms"],
      discount: ds.manual ? { kind: "manual" as const, label: ds.manual.label, percent_bp: ds.manual.percent_bp }
        : pr ? { kind: "promotion" as const, ...pr, eligible_lines: subset((raw.discount as Record<string, unknown>).eligible_lines, BRAND_KEYS) ?? [] }
        : { kind: "none" as const },
      included: [...(raw.included as string[])], not_included: [...(raw.not_included as string[])] };
    return { doc: upgradeDoc(d1) };
  }
  // Versions 2, 3 and 4 alike: the offers already read as manufacturers, the rooms in version 4's shape.
  return { doc: { v: 4, ...common, ...(reviews.length ? { reviews } : {}),
    customer: { name: cu.name as string, phone: cu.phone as string, email: cu.email as string, address: cu.address as string, kind },
    rooms: rr.rooms as EstimateRoom[], discounts, included: raw.included as string, not_included: raw.not_included as string } };
}

function readReviews(raw: unknown): PriceReview[] | null {
  if (!Array.isArray(raw) || raw.length > LIMITS.lines) return null;
  const out: PriceReview[] = [];
  for (const r of raw) {
    if (!isObj(r) || !str(r.id, 40) || !str(r.no, 20) || !str(r.item, LIMITS.name) || !oneOf(r.why, ["changed", "size", "deleted", "gone"] as const) || !whole(r.unit_cents, 0, LIMITS.unitCents) || !whole(r.qty_h, 0, LIMITS.qtyH)) return null;
    out.push({ id: r.id, no: r.no, item: r.item, why: r.why, unit_cents: r.unit_cents, qty_h: r.qty_h });
  }
  return out;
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
  if (v.kind === "design" && typeof v.import_id === "string" && /^[0-9a-f-]{36}$/.test(v.import_id) && whole(v.section, 0, 99) && str(v.no, 20) && v.no.trim()
      && whole(v.qty, 1, LIMITS.designQty) && whole(v.list_cents, -LIMITS.amountCents, LIMITS.amountCents) && whole(v.unit_cents, 0, LIMITS.unitCents) && str(v.size, LIMITS.name) && str(v.note, LIMITS.text)) {
    if (!(v.amount_cents === undefined || whole(v.amount_cents, 0, LIMITS.amountCents)) || !(v.selling === undefined || v.selling === true)) return null;
    return { kind: "design", import_id: v.import_id, section: v.section, no: v.no, qty: v.qty, list_cents: v.list_cents, unit_cents: v.unit_cents, size: v.size, note: v.note,
      ...(v.amount_cents === undefined ? {} : { amount_cents: v.amount_cents }), ...(v.selling ? { selling: true as const } : {}) };
  }
  return null;
}

// ── What only a Manager may change ─────────────────────────────────────────
const allLines = (d: EstimateDoc): EstimateLine[] => d.rooms.flatMap((r) => r.categories.flatMap((c) => c.lines));
/**
 * ⚠ THE SAME, WHATEVER ORDER THEIR FIELDS ARE IN (2026-12-24): the database keeps a document's
 * fields in an order of its own, so a line read back from it and the same line sent by a browser
 * were never alike as text. An estimate with a catalogue line could not be saved on a later day
 * ("the price is not … today"), and a designer could not save one whose price a Manager had changed.
 */
const sameSource = (a: LineSource, b: LineSource) => JSON.stringify(readSource(a) ?? a) === JSON.stringify(readSource(b) ?? b);
const modsKey = (mods: readonly LineMod[]) => JSON.stringify(mods.map((m) => [m.no, m.code, m.words, m.qty, m.list_cents, m.cents]));
const sameManagerKind = (a: CustomerKind | undefined, b: CustomerKind) =>
  !!a && a.source === "manager" && a.trade === b.trade && a.tier_bp === b.tier_bp && a.reason === b.reason;

const manualKey = (m: ManualDiscount) => JSON.stringify([m.label, m.kind, m.kind === "percent" ? m.percent_bp : m.cents]);
const discountKey = (g: GroupDiscount) => JSON.stringify([g.id, g.label, g.kind, g.kind === "percent" ? g.percent_bp : g.cents, g.finish_id]);
/** Did any group's discount change, a group still there? */
function groupDiscountsChanged(prev: EstimateDoc | null, next: EstimateDoc): boolean {
  const cats = (d: EstimateDoc) => d.rooms.flatMap((r) => r.categories);
  const was = new Map((prev ? cats(prev) : []).map((c) => [c.id, c.discounts.map(discountKey).sort().join()]));
  return cats(next).some((c) => (was.get(c.id) ?? "") !== c.discounts.map(discountKey).sort().join());
}

/**
 * The Manager-only changes from `prev` (the saved document, or the one
 * duplicated; null for a new estimate) to `next`, in words. A change a Manager
 * made earlier stands for everyone after; only a NEW one needs a Manager.
 *   - a discount on the whole estimate, added or changed;
 *   - a group's discount (§6.41 A7), added, changed or taken off while its group
 *     stays (a group or room deleted takes its discount with it);
 *   - a catalogue line whose price is not the catalogue's, newly so -- and a 2020
 *     design's line whose price is not what it came to (§6.46);
 *   - the customer's kind set by hand (retail or trade, the tier).
 */
export function managerChanges(prev: EstimateDoc | null, next: EstimateDoc): string[] {
  const out: string[] = [];
  const pm = prev?.discounts.manual, nm = next.discounts.manual;
  if (nm && !(pm && manualKey(pm) === manualKey(nm))) out.push("a discount on the whole estimate");
  if (groupDiscountsChanged(prev, next)) out.push("a discount on one group, or a change to one");
  const before = new Map((prev ? allLines(prev) : []).map((l) => [l.id, l]));
  for (const l of allLines(next)) {
    const p = before.get(l.id), was = !!p && p.unit_cents === l.unit_cents && sameSource(p.source, l.source);
    if (l.source.kind === "catalogue" && l.unit_cents !== l.source.price_cents && !was) out.push(`a changed catalogue price (${l.source.sku})`);
    // A Manager's price already on the line, carried to a revised design's: theirs, not a new one.
    const theirs = !!p && p.source.kind === "design" && p.unit_cents === l.unit_cents && p.unit_cents !== p.source.unit_cents;
    if (l.source.kind === "design" && l.unit_cents !== l.source.unit_cents && !was && !theirs) out.push(`a changed price on a 2020 line (${l.source.no}, ${l.item})`);
    // ⚠ Nor back to the design's (§6.47): what a Manager set, a Manager takes off. (A revised design's own change is the import's, held for review.)
    if (p && priceChanged(p) && l.source.kind === "design" && sameSource(p.source, l.source) && l.unit_cents === l.source.unit_cents) out.push(`a change to a Manager's price (${l.source.no}, ${l.item})`);
  }
  // ⚠ A group of 2020 lines turned into one amount: every price in it at once.
  const groups = new Map((prev ? prev.rooms.flatMap((r) => r.categories) : []).map((c) => [c.id, c]));
  for (const c of next.rooms.flatMap((r) => r.categories)) {
    const p = groups.get(c.id);
    if (p?.method === "lines" && p.lines.some((l) => l.source.kind === "design") && (c.method === "amount")) out.push(`one amount in place of the 2020 lines of ${categoryName(c)}`);
    else if (p?.method === "amount" && c.method === "amount" && p.amount_cents !== c.amount_cents && p.lines.some((l) => l.source.kind === "design")) out.push(`a change to the one amount over the 2020 lines of ${categoryName(c)}`);
  }
  const pk = prev?.customer.kind, nk = next.customer.kind;
  if ((nk.source === "manager" && !sameManagerKind(pk, nk)) || (pk?.source === "manager" && nk.source !== "manager")) {
    out.push("a change to whether the customer is a trade account");
  }
  return out;
}

/** ⚠ A Manager's price stands on a 2020 line: not what the design came to. */
export const priceChanged = (l: Pick<EstimateLine, "unit_cents" | "source">): boolean => l.source.kind === "design" && l.unit_cents !== l.source.unit_cents;
/**
 * ⚠ THE PRICES A MANAGER IS TO LOOK AT, as the server keeps them (§6.47): a Manager may take one
 * off; for anyone else they all stay, and a line they took out that had a Manager's price is
 * added. (An import adds its own: lib/design2020/lay.)
 */
export function keptReviews(prev: EstimateDoc | null, next: EstimateDoc, manager: boolean): PriceReview[] {
  const was = prev?.reviews ?? [], sent = next.reviews ?? [];
  if (manager) return prev ? was.filter((w) => sent.some((s) => s.id === w.id)) : sent;
  const there = new Set(allLines(next).map((l) => l.id)), out = prev ? [...was] : [...sent];
  for (const l of prev ? allLines(prev) : []) {
    if (!priceChanged(l) || there.has(l.id) || l.source.kind !== "design" || out.some((r) => r.id === l.id)) continue;
    out.push({ id: l.id, no: l.source.no, item: l.item, why: "deleted", unit_cents: l.unit_cents, qty_h: l.qty_h });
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

/**
 * ⚠ The lines a save says are a 2020 design's, whose source or parts are not the saved
 * document's: the server finds each in the import's own record, or refuses the save
 * (§6.46). What a design brought is never written by a browser.
 */
export function newDesignLines(prev: EstimateDoc | null, next: EstimateDoc): EstimateLine[] {
  const before = new Map((prev ? allLines(prev) : []).map((l) => [l.id, l]));
  return allLines(next).filter((l) => {
    if (l.source.kind !== "design") return l.mods.length > 0;
    const p = before.get(l.id);
    return !p || !sameSource(p.source, l.source) || modsKey(p.mods) !== modsKey(l.mods) || p.item !== l.item;
  });
}
/** The designs a document's lines came from, in the order met. */
export const designsOf = (d: EstimateDoc): string[] => [...new Set(allLines(d).flatMap((l) => (l.source.kind === "design" ? [l.source.import_id] : [])))];

/** Does this save newly apply the measuring credit (or apply another booking's)? Then Shopify's tag is asked. */
export const newlyAppliesCredit = (prev: EstimateDoc | null, next: EstimateDoc): boolean =>
  next.measuring.apply_credit && !(prev?.measuring.apply_credit && prev.measuring.booking_id === next.measuring.booking_id);

/**
 * ⚠ STILL THE BLANK IT WAS MADE AS (§6.28 point 1): nothing a person types --
 * no customer, preparer, room, offer, discount, measuring, delivery price or
 * note. Only such an estimate is discarded when its maker leaves it.
 */
export function isBlankDoc(d: EstimateDoc): boolean {
  const c = d.customer;
  return !c.name && !c.phone && !c.email && !c.address && c.kind.source !== "manager"
    && !d.prepared_by.id && !d.prepared_by.name && d.rooms.length === 0
    && d.discounts.promotions.length === 0 && d.discounts.manual === null
    && d.measuring.measured_by === "" && d.measuring.booking_id === null && !d.measuring.apply_credit
    && d.delivery.mode === "pending" && d.delivery.cents === 0 && !d.tax.exempt && !d.tax.exempt_reason
    && !d.customer_notes && !d.internal_notes && !d.included && !d.not_included;
}

/** A copy for Duplicate: a new number, today's date, the credit cleared (§6.23 point 9), the customer's kind asked again. */
export function duplicateDoc(src: EstimateDoc, ctx: EstimateContext, today: string): EstimateDoc {
  const days = src.valid_days ?? ctx.settings.valid_days_default;
  const kind = src.customer.kind.source === "manager" ? src.customer.kind : unknownKind();
  return settle({ ...structuredClone(src), date: today, valid_days: days, valid_until: addDays(today, days), valid_note: "",
    customer: { ...src.customer, kind },
    measuring: { ...src.measuring, apply_credit: false, credit_cents: 0, credit_until: null } }, ctx);
}

// ── Filled from a custom job (§6.24 point 8; §6.28 point 1, Link & import) ─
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

/** The job's customer: the quote's contact, else the job's own fields. */
export function jobCustomer(job: Pick<JobForEstimate, "name" | "customer_phone" | "customer_email" | "ship_to" | "quote">) {
  const q = job.quote;
  return {
    name: (q?.contactName || job.name || "").slice(0, LIMITS.text),
    phone: (job.customer_phone || q?.phone || "").slice(0, LIMITS.text),
    email: (job.customer_email || q?.email || "").slice(0, LIMITS.text),
    address: (job.ship_to || q?.address || "").slice(0, LIMITS.text),
  };
}

/** The job's rooms (its specs, else the rooms requested), each with its finishes from its style groups. */
export function jobRooms(job: Pick<JobForEstimate, "specs" | "quote">): EstimateRoom[] {
  const q = job.quote;
  const finishOf = (name: string, manufacturer: string | undefined, door: string | undefined, color: string | undefined): EstimateFinish => {
    const m = makerOfText(manufacturer);
    return { id: newId("f"), applies_to: name.slice(0, LIMITS.name), maker: m.maker, maker_other: m.other.slice(0, LIMITS.name),
      door_style: (door ?? "").slice(0, LIMITS.name), finish: (color ?? "").slice(0, LIMITS.name) };
  };
  if (job.specs.areas.length > 0) {
    return job.specs.areas.slice(0, LIMITS.rooms).map((a) => ({
      ...newRoom(a.name.slice(0, LIMITS.name)),
      finishes: a.sets.slice(0, LIMITS.finishes).map((s) => finishOf(s.name || "Main cabinets", s.manufacturer, s.door_style, s.color)),
    }));
  }
  if (q && q.rooms.length > 0) {
    return q.rooms.slice(0, LIMITS.rooms).map((name) => ({
      ...newRoom(name.slice(0, LIMITS.name)),
      finishes: (q.styles[0] || q.colors[0]) ? [finishOf("Main cabinets", "", q.styles[0], q.colors[0])] : [],
    }));
  }
  return [];
}

/**
 * ⚠ LINK & IMPORT (§6.28 point 1): what a job brings to an estimate -- its
 * customer, its rooms with their finishes, and its own SKU lines (in the first
 * room's Cabinets, each under the finish of its vendor's brand), priced from the
 * catalogue where found, that price and its day kept. `prices[i]` is the
 * catalogue's answer for `job.sku_items[i]`.
 */
export function importFromJob(job: JobForEstimate, prices: CataloguePrice[], today: string): { customer: ReturnType<typeof jobCustomer>; rooms: EstimateRoom[] } {
  const rooms = jobRooms(job);
  if (job.sku_items.length > 0) {
    if (rooms.length === 0) rooms.push(newRoom("Kitchen"));
    const first = rooms[0];
    let cabinets = first.categories.find((c) => c.kind === "cabinets");
    if (!cabinets) { cabinets = newCategory("cabinets"); first.categories.push(cabinets); }
    for (const [i, it] of job.sku_items.slice(0, LIMITS.linesPerCategory).entries()) {
      const qtyH = Number.isSafeInteger(it.quantity * 100) && it.quantity >= 0 ? Math.min(it.quantity * 100, LIMITS.qtyH) : 100;
      const vm = makerOfText(it.vendor).maker;
      const finish = first.finishes.find((f) => f.maker && vm && f.maker === vm && vm !== "other") ?? null;
      const price = prices[i] ?? null;
      const sku = String(it.sku ?? "").trim().slice(0, LIMITS.name);
      cabinets.lines.push({ ...newLine(finish?.id ?? null), item: sku, description: String(it.description ?? "").slice(0, LIMITS.text), qty_h: qtyH,
        unit_cents: price ? price.price_cents : 0,
        source: price && sku ? { kind: "catalogue", sku, price_cents: price.price_cents, taken_on: today, variant_id: price.variant_id, job_id: job.id }
                             : { kind: "job", job_id: job.id, vendor: String(it.vendor ?? "").slice(0, LIMITS.name) } });
    }
  }
  return { customer: jobCustomer(job), rooms };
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

// ── What a customer reads ──────────────────────────────────────────────────
/** A finish as the customer reads it -- as chosen (§6.33 point 1), J&K's as "JK Line": "Waypoint Cabinetry · Shaker · Painted Linen". */
export const customerFinishWords = (f: EstimateFinish): string =>
  [customerMaker(f.maker, f.maker_other), f.door_style, f.finish].map((s) => s.trim()).filter(Boolean).join(" · ");

/** An offer as printed: "First order · 5%". */
export const offerWords = (label: string, bp: number): string => `${label} · ${percentText(bp)}`;

// The status a person sees (Viewed, Changes requested, Expired, Outdated -- read, never stored): lib/estimateStanding.

/** "SB-EST-2001", "SB-EST-2001-R1"; one made before the name changed "JK-EST-1042" (lib/brand estimatePrefix: the number alone says). */
export const estimateRef = (number: number, revision = 0): string => `${estimatePrefix(number)}-${number}${revision > 0 ? `-R${revision}` : ""}`;
/**
 * ⚠ A REVISION'S ADDRESS NAMES IT, THE ORIGINAL TOO: "JK-EST-1042-R0" (2026-12-21,
 * item 18 part 1d, §6.36 point 7). In words the Original is "JK-EST-1042"
 * (estimateRef: its printed number); an address with no revision means what the
 * customer has. Every link and request the OMS makes to a revision uses this --
 * before it, the Original could not be opened once a later revision existed.
 */
export const estimatePath = (number: number, revision: number): string => `${estimatePrefix(number)}-${number}-R${revision}`;
/**
 * "JK-EST-1042-R1" -> 1042, revision 1; "JK-EST-1042-R0" -> the Original;
 * "JK-EST-1042" or "1042" -> 1042 with NO revision named (null) -- each caller
 * says which one that means. Anything else null. ⚠ "SB-EST-" and "JK-EST-" alike: the
 * NUMBER is the estimate, and no two have the same one, so a wrong prefix still finds it.
 */
export function parseEstimateRef(s: string): { number: number; revision: number | null } | null {
  const m = /^(?:(?:SB|JK)-EST-)?(\d{4,9})(?:-R(\d{1,2}))?$/i.exec(s.trim());
  if (!m) return null;
  const number = Number(m[1]);
  return number >= 1001 && Number.isSafeInteger(number) ? { number, revision: m[2] ? Number(m[2]) : null } : null;
}
