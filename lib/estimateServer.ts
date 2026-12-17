/**
 * ⚠ AN ESTIMATE'S SAVE, ON THE SERVER, IN ONE PLACE (2026-12-17, item 18 part
 * 1a). The routes that create, save and duplicate an estimate all go through
 * prepareDoc, so the rules hold the same way everywhere:
 *   1. the document read strictly (lib/estimateDoc readDoc) -- refused with words;
 *   2. the server's terms set from the settings and the booking (settle);
 *   3. a Manager-only change refused for anyone else (managerChanges);
 *   4. a catalogue line new to the document priced as the catalogue is TODAY;
 *   5. the measuring credit, when this save newly applies it: the customer's own
 *      booking, not cancelled, its credit free, within its 60 days, and the
 *      customer not tagged no-measure-credit in Shopify -- asked now, and no
 *      answer is no credit;
 *   6. the totals by lib/estimateMath -- the browser's never taken; a total
 *      below $0.00 refused.
 * Then the database's own function writes it (estimate_create / estimate_save),
 * holding the version, the lease and the credit's one use.
 */
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { shopifyGraphql } from "@/lib/shopify";
import { activityDate } from "@/lib/data";
import {
  readDoc, settle, managerChanges, newCatalogueSources, newlyAppliesCredit, priceFromCatalogue, estimateRef,
  type CabinetLine, type CategoryKind, type EstimateContext, type EstimateDoc, type EstimateSettings, type Promotion, type TaxRate,
} from "@/lib/estimateDoc";
import { addDays, arizonaDateOf, arizonaToday, estimateTotals, longDate, storedTotals, type EstimateTotals, type StoredTotals } from "@/lib/estimateMath";
import type { EstimatesMe } from "@/lib/estimateAccess";

export const NO_MEASURE_CREDIT_TAG = "no-measure-credit";

const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, message, ...extra }, { status });

// ── The settings ───────────────────────────────────────────────────────────
export const SETTINGS_COLUMNS = "taxable_categories, delivery_taxed, discount_before_tax, credit_before_tax, default_tax_rate_id, accountant_confirmed, confirmed_by, confirmed_at, next_step_default, valid_days_default, measuring_credit_cents, measuring_credit_min_cents, measuring_credit_days";

/** The settings, the rates and the promotions -- and the booking a document names, for its credit's end. */
export async function loadContext(bookingId: number | null): Promise<EstimateContext | { error: string }> {
  const [s, r, p] = await Promise.all([
    supabase.from("estimate_settings").select(SETTINGS_COLUMNS).eq("id", 1).maybeSingle(),
    supabase.from("estimate_tax_rates").select("id, name, rate_milli, active").order("id"),
    supabase.from("estimate_promotions").select("id, name, percent_bp, minimum_cents, eligible_lines, first_time_only, starts_on, ends_at, active").order("id"),
  ]);
  if (s.error || r.error || p.error) return { error: (s.error ?? r.error ?? p.error)!.message };
  if (!s.data) return { error: "estimate_settings has no row" };
  let booking: EstimateContext["booking"] = null;
  if (bookingId !== null) {
    const b = await supabase.from("measuring_bookings").select("id, booked_at").eq("id", bookingId).maybeSingle();
    if (b.error) return { error: b.error.message };
    booking = b.data ? { id: Number(b.data.id), booked_at: String(b.data.booked_at) } : null;
  }
  const sd = s.data as Record<string, unknown>;
  const settings: EstimateSettings = {
    taxable_categories: (sd.taxable_categories as CategoryKind[]) ?? [], delivery_taxed: !!sd.delivery_taxed,
    discount_before_tax: !!sd.discount_before_tax, credit_before_tax: !!sd.credit_before_tax,
    default_tax_rate_id: sd.default_tax_rate_id === null ? null : Number(sd.default_tax_rate_id),
    accountant_confirmed: !!sd.accountant_confirmed, confirmed_by: (sd.confirmed_by as string | null) ?? null, confirmed_at: (sd.confirmed_at as string | null) ?? null,
    next_step_default: String(sd.next_step_default ?? ""), valid_days_default: Number(sd.valid_days_default),
    measuring_credit_cents: Number(sd.measuring_credit_cents), measuring_credit_min_cents: Number(sd.measuring_credit_min_cents),
    measuring_credit_days: Number(sd.measuring_credit_days),
  };
  const rates: TaxRate[] = (r.data ?? []).map((x) => ({ id: Number(x.id), name: String(x.name), rate_milli: Number(x.rate_milli), active: !!x.active }));
  const promotions: Promotion[] = (p.data ?? []).map((x) => ({ id: Number(x.id), name: String(x.name), percent_bp: Number(x.percent_bp),
    minimum_cents: Number(x.minimum_cents), eligible_lines: (x.eligible_lines as CabinetLine[]) ?? [], first_time_only: !!x.first_time_only,
    starts_on: (x.starts_on as string | null) ?? null, ends_at: (x.ends_at as string | null) ?? null, active: !!x.active }));
  return { settings, rates, promotions, booking };
}

// ── A revision ─────────────────────────────────────────────────────────────
export const REVISION_COLUMNS = "number, revision, status, doc, subtotal_cents, discount_cents, delivery_cents, tax_cents, credit_cents, total_cents, version, lease_holder, lease_holder_name, lease_since, lease_until, saved_by, saved_by_name, saved_at, sent_at, sent_by_name, decided_at, decided_by_name, created_at";
export type RevisionRow = {
  number: number; revision: number; status: "draft" | "sent" | "approved" | "declined"; doc: EstimateDoc;
  subtotal_cents: number; discount_cents: number; delivery_cents: number; tax_cents: number; credit_cents: number; total_cents: number;
  version: number; lease_holder: string | null; lease_holder_name: string | null; lease_since: string | null; lease_until: string | null;
  saved_by: string | null; saved_by_name: string | null; saved_at: string; sent_at: string | null; sent_by_name: string | null;
  decided_at: string | null; decided_by_name: string | null; created_at: string;
};
export type EstimateRow = {
  number: number; job_id: string | null; booking_id: number | null; archived_at: string | null; order_id: string | null;
  created_by: string; created_by_name: string; created_at: string; deleted_at: string | null; deleted_by_name: string | null;
};

/** The estimate and its revision (`revision` null: the latest). */
export async function loadEstimate(number: number, revision: number | null):
    Promise<{ estimate: EstimateRow; rev: RevisionRow | null; revisions: { revision: number; status: string; total_cents: number; saved_at: string }[] } | null | { error: string }> {
  const e = await supabase.from("estimates").select("number, job_id, booking_id, archived_at, order_id, created_by, created_by_name, created_at, deleted_at, deleted_by_name")
    .eq("number", number).maybeSingle();
  if (e.error) return { error: e.error.message };
  if (!e.data) return null;
  const list = await supabase.from("estimate_revisions").select("revision, status, total_cents, saved_at").eq("number", number).order("revision", { ascending: true });
  if (list.error) return { error: list.error.message };
  const revisions = (list.data ?? []).map((r) => ({ revision: Number(r.revision), status: String(r.status), total_cents: Number(r.total_cents), saved_at: String(r.saved_at) }));
  const want = revision ?? (revisions.length ? revisions[revisions.length - 1].revision : null);
  let rev: RevisionRow | null = null;
  if (want !== null) {
    const r = await supabase.from("estimate_revisions").select(REVISION_COLUMNS).eq("number", number).eq("revision", want).maybeSingle();
    if (r.error) return { error: r.error.message };
    rev = (r.data as RevisionRow | null) ?? null;
  }
  return { estimate: e.data as EstimateRow, rev, revisions };
}

// ── The measuring credit ───────────────────────────────────────────────────
export type BookingRow = {
  id: number; order_ref: string; customer_name: string; customer_email: string; customer_phone: string; shopify_customer_id: string | null;
  fee_cents: number; payment_status: string | null; booked_at: string; appointment_at: string | null; appointment_label: string;
  measured_at: string | null; cancelled_at: string | null; credit_order_ref: string | null; credit_estimate_number: string | null;
};
export const BOOKING_FOR_ESTIMATE = "id, order_ref, customer_name, customer_email, customer_phone, shopify_customer_id, fee_cents, payment_status, booked_at, appointment_at, appointment_label, measured_at, cancelled_at, credit_order_ref, credit_estimate_number";

/** The last ten digits of a phone, or "" when fewer than seven. */
export const phoneKey = (s: string | null | undefined): string => {
  const d = String(s ?? "").replace(/\D/g, "");
  return d.length >= 7 ? d.slice(-10) : "";
};
/** An email as matched: trimmed, lower case. */
export const emailKey = (s: string | null | undefined): string => String(s ?? "").trim().toLowerCase();
/** ilike's own characters escaped, so an email's "_" matches only "_". */
export const ilikeExact = (s: string): string => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** The customer's measuring bookings, by email and by phone, the most recent first. */
export async function bookingsFor(email: string, phone: string): Promise<BookingRow[] | { error: string }> {
  const e = emailKey(email), p = phoneKey(phone);
  const found = new Map<number, BookingRow>();
  if (e) {
    const { data, error } = await supabase.from("measuring_bookings").select(BOOKING_FOR_ESTIMATE).eq("customer_email", e).limit(50);
    if (error) return { error: error.message };
    for (const b of (data ?? []) as BookingRow[]) found.set(Number(b.id), b);
  }
  if (p) {
    const { data, error } = await supabase.from("measuring_bookings").select(BOOKING_FOR_ESTIMATE).ilike("customer_phone", `%${p.slice(-4)}`).limit(200);
    if (error) return { error: error.message };
    for (const b of (data ?? []) as BookingRow[]) if (phoneKey(b.customer_phone) === p) found.set(Number(b.id), b);
  }
  return [...found.values()].sort((a, b) => (a.booked_at < b.booked_at ? 1 : -1));
}

/** The booking to offer first: the most recent live one whose credit is free, else the most recent. */
export function preferredBooking(list: BookingRow[]): BookingRow | null {
  return list.find((b) => !b.cancelled_at && !creditWhere(b, null)) ?? list[0] ?? null;
}

/** Where a booking's credit is, in words; null when free. */
export function creditWhere(b: Pick<BookingRow, "credit_order_ref" | "credit_estimate_number" | "cancelled_at">, ownRef: string | null): string | null {
  if (b.credit_order_ref) return `used on Shopify order ${b.credit_order_ref}`;
  if (b.credit_estimate_number && b.credit_estimate_number !== ownRef) return `applied on estimate ${b.credit_estimate_number}`;
  if (b.cancelled_at) return "the booking was cancelled";
  return null;
}

/**
 * Is the customer tagged no-measure-credit in Shopify? Asked by the customer's
 * id, else by the email. `unknown` when Shopify did not answer -- the credit is
 * then not applied (§6.24 point 6: "no answer, not offered").
 */
export async function noMeasureCreditTag(b: Pick<BookingRow, "shopify_customer_id" | "customer_email">): Promise<{ tagged: boolean } | { unknown: string }> {
  const hasTag = (tags: unknown) => Array.isArray(tags) && tags.some((t) => String(t).trim().toLowerCase() === NO_MEASURE_CREDIT_TAG);
  try {
    if (b.shopify_customer_id && /^\d+$/.test(b.shopify_customer_id)) {
      const d = await shopifyGraphql<{ customer: { tags?: unknown } | null }>(
        "query EstimateCreditTag($id: ID!) { customer(id: $id) { tags } }", { id: `gid://shopify/Customer/${b.shopify_customer_id}` }, 8000);
      return { tagged: !!d.customer && hasTag(d.customer.tags) };
    }
    const email = emailKey(b.customer_email);
    if (!email) return { tagged: false };
    const d = await shopifyGraphql<{ customers: { nodes?: { email?: unknown; tags?: unknown }[] } | null }>(
      "query EstimateCreditTagByEmail($q: String!) { customers(first: 10, query: $q) { nodes { email tags } } }", { q: `email:"${email.replace(/"/g, "")}"` }, 8000);
    return { tagged: (d.customers?.nodes ?? []).some((n) => emailKey(String(n.email ?? "")) === email && hasTag(n.tags)) };
  } catch (e) {
    return { unknown: e instanceof Error ? e.message : String(e) };
  }
}

/** The credit's checks when a save newly applies it. Null when it may; else the refusal. */
async function creditRefusal(doc: EstimateDoc, number: number | null): Promise<NextResponse | null> {
  const id = doc.measuring.booking_id;
  if (id === null) return fail(422, "credit_no_booking", "The measuring credit needs the customer's booking.");
  const { data, error } = await supabase.from("measuring_bookings").select(BOOKING_FOR_ESTIMATE).eq("id", id).maybeSingle();
  if (error) return fail(500, "credit_unavailable", "Could not read the measuring booking, so nothing was saved. Try again.");
  const b = data as BookingRow | null;
  if (!b) return fail(422, "credit_no_booking", "That measuring booking is not in the OMS.");
  const where = creditWhere(b, number === null ? null : estimateRef(number));
  if (where) return fail(422, "credit_taken", `The measuring credit of booking ${b.order_ref} is not available: ${where}.`);
  const sameEmail = !!emailKey(doc.customer.email) && emailKey(doc.customer.email) === emailKey(b.customer_email);
  const samePhone = !!phoneKey(doc.customer.phone) && phoneKey(doc.customer.phone) === phoneKey(b.customer_phone);
  if (!sameEmail && !samePhone) {
    return fail(422, "credit_other_customer", `Booking ${b.order_ref} is ${b.customer_name || "another customer"}'s (${b.customer_email || b.customer_phone || "no email"}); the credit is the customer's own. Match the customer's email or phone first.`);
  }
  const ctx = await loadContext(null);
  if ("error" in ctx) return fail(500, "settings_unavailable", "Could not read the estimate settings, so nothing was saved. Try again.");
  const until = addDays(arizonaDateOf(b.booked_at), ctx.settings.measuring_credit_days);
  if (doc.date > until) return fail(422, "credit_expired", `The measuring credit of booking ${b.order_ref} ended ${longDate(until)}, ${ctx.settings.measuring_credit_days} days after it was booked.`);
  const tag = await noMeasureCreditTag(b);
  if ("unknown" in tag) return fail(503, "credit_unchecked", "Shopify did not answer whether this customer is tagged no-measure-credit, so the credit was not applied. Try again in a moment.", { detail: tag.unknown.slice(0, 200) });
  if (tag.tagged) return fail(422, "credit_tagged", "This customer is tagged no-measure-credit in Shopify, so the measuring credit is not offered.");
  return null;
}

/** Catalogue lines new to the document: their price must be the catalogue's, taken today. */
async function catalogueRefusal(sources: ReturnType<typeof newCatalogueSources>, today: string): Promise<NextResponse | null> {
  if (sources.length === 0) return null;
  const skus = Array.from(new Set(sources.map((s) => s.sku.trim())));
  const { data, error } = await supabase.from("shopify_products").select("id, sku, price, removed_at").in("sku", skus);
  if (error) return fail(500, "catalogue_unavailable", "Could not read the catalogue, so nothing was saved. Try again.");
  const rows = (data ?? []) as { id: string; sku: string; price: unknown; removed_at: string | null }[];
  for (const s of sources) {
    const p = priceFromCatalogue({ sku: s.sku, variant_id: s.variant_id ?? undefined }, rows);
    if (s.taken_on !== today || !p || p.price_cents !== s.price_cents) {
      return fail(422, "catalogue_price", `The catalogue price of ${s.sku} is not ${p ? `$${(s.price_cents / 100).toFixed(2)} today` : "found"}. Open the estimate again to take today's.`);
    }
  }
  return null;
}

/**
 * The document a browser sent, made ready to store -- or the response refusing
 * it. `prev` is what the change is measured against: the saved document, the
 * one duplicated, or null for a new estimate.
 */
export async function prepareDoc(raw: unknown, prev: EstimateDoc | null, me: EstimatesMe, number: number | null):
    Promise<{ doc: EstimateDoc; totals: EstimateTotals; stored: StoredTotals } | NextResponse> {
  const read = readDoc(raw);
  if ("problem" in read) return fail(422, "bad_doc", read.problem);
  const ctx = await loadContext(read.doc.measuring.apply_credit ? read.doc.measuring.booking_id : null);
  if ("error" in ctx) return fail(500, "settings_unavailable", "Could not read the estimate settings, so nothing was saved. Try again.");
  if (read.doc.discount.kind === "promotion") {
    const pid = read.doc.discount.promotion_id;
    const p = ctx.promotions.find((x) => x.id === pid);
    const had = prev?.discount.kind === "promotion" && prev.discount.promotion_id === pid;
    if (!had && (!p || !p.active)) return fail(422, "promotion_unavailable", "That promotion is not available. Choose another, or none.");
  }
  if (read.doc.tax.rate_id !== null && !ctx.rates.some((r) => r.id === read.doc.tax.rate_id && (r.active || prev?.tax.rate_id === r.id))) {
    return fail(422, "rate_unavailable", "That tax rate is not available. Choose another.");
  }
  const doc = settle(read.doc, ctx);
  if (me.access !== "manager") {
    const m = managerChanges(prev, doc);
    if (m.length) return fail(403, "manager_only", `Only an Estimates Manager can make ${m[0]}.`, { changes: m });
  }
  const today = arizonaToday();
  const cat = await catalogueRefusal(newCatalogueSources(prev, doc), today);
  if (cat) return cat;
  if (newlyAppliesCredit(prev, doc)) {
    const c = await creditRefusal(doc, number);
    if (c) return c;
  }
  const totals = estimateTotals(doc);
  if (totals.problems.length) return fail(422, "bad_totals", totals.problems[0]);
  return { doc, totals, stored: storedTotals(totals) };
}

/** A refusal the database gave, in words. */
export function databaseRefusal(reason: string, extra: Record<string, unknown> = {}): NextResponse {
  switch (reason) {
    case "lease": return fail(409, "lease", extra.live
      ? `${extra.holder_name ?? "Someone else"} is editing this now, so your change was not saved.`
      : "Your hold on this estimate lapsed, so your change was not saved yet. It is being taken again.", extra);
    case "held": return fail(409, "held", `${extra.holder_name ?? "Someone else"} is editing this.`, extra);
    case "conflict": return fail(409, "conflict", `${extra.saved_by_name ?? "Someone"} saved this after you opened it.`, extra);
    case "not_draft": return fail(409, "not_draft", "This revision is no longer a draft, so it cannot change.", extra);
    case "not_found": return fail(404, "not_found", "That estimate is not there.");
    case "no_job": return fail(422, "no_job", "That job is not there.");
    case "credit_used_on_order": return fail(422, "credit_taken", "That booking's measuring credit was used on a Shopify order.");
    case "credit_on_estimate": return fail(422, "credit_taken", "That booking's measuring credit is on another estimate.");
    case "credit_booking_cancelled": return fail(422, "credit_taken", "That measuring booking was cancelled, so its credit is not available.");
    case "credit_no_booking": return fail(422, "credit_no_booking", "That measuring booking is not in the OMS.");
    case "bad_doc": return fail(422, "bad_doc", `The estimate could not be stored (${String(extra.problem ?? "")}).`);
    case "bad_totals": return fail(422, "bad_totals", `The totals could not be stored (${String(extra.problem ?? "")}).`);
    default: return fail(500, "refused", `The database refused the change (${reason}).`);
  }
}

/** A line on the job's trail (made, sent, approved, declined). Never fails the request. */
export async function jobTrail(jobId: string | null, text: string): Promise<void> {
  if (!jobId) return;
  try { await supabase.from("order_activity").insert({ order_id: jobId, text, time: activityDate() }); } catch { /* the trail is a record, not the change */ }
}
