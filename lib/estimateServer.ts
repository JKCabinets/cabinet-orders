/**
 * ⚠ AN ESTIMATE'S SAVE, ON THE SERVER, IN ONE PLACE (2026-12-17, item 18; part
 * 1a, revised for parts 1b, 1c and 1d -- SESSION-HANDOFF-2026-11-06.md §6.28,
 * §6.33 and §6.38). The routes
 * that create, save, duplicate and revise an estimate all go through
 * prepareDoc, so the rules hold the same way everywhere:
 *   1. the document read strictly (lib/estimateDoc readDoc; an older shape upgraded);
 *   2. retail or trade: a Manager's setting kept (a Manager's change only), else
 *      Shopify's answer for the email or phone -- asked again when they change,
 *      after a day, or when the builder asks (lib/estimateShopify);
 *   3. the server's terms set from the settings and the booking (settle);
 *   4. a Manager-only change refused for anyone else (managerChanges);
 *   5. a catalogue line new to the document priced as the catalogue is TODAY; a line said
 *      to be a 2020 design's as that import recorded it (§6.46);
 *   6. the measuring credit, when this save newly applies it: JK measured, the
 *      customer's own booking, paid in Shopify, not cancelled, its credit free,
 *      within its days, and the customer not tagged no-measure-credit;
 *   7. the totals by lib/estimateMath -- the browser's never taken; a total
 *      below $0.00 refused.
 * Then the database's own function writes it, holding the version, the lease
 * and the credit's one use.
 */
import { BRAND } from "@/lib/brand";
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { shopifyGraphql } from "@/lib/shopify";
import { activityDate, readCustomSpecs, type SkuItem } from "@/lib/data";
import { readQuoteSubmission } from "@/lib/quoteSubmission";
import {
  readDoc, settle, managerChanges, newCatalogueSources, newDesignLines, keptReviews, newlyAppliesCredit, priceFromCatalogue, docVersion, estimatePath, estimateRef, filledLines, storedDoc, importFromJob,
  type BookingSnapshot, type CategoryKind, type EstimateContext, type EstimateDoc, type EstimateRoom, type EstimateSettings,
  type Maker, type Promotion, type TaxRate,
} from "@/lib/estimateDoc";
import { designRefusal } from "@/lib/design2020/record";
import { isListed, type AddedMaker } from "@/lib/estimateMakers";
import { addDays, arizonaDateOf, arizonaToday, estimateTotals, longDate, storedTotals, type EstimateTotals, type StoredTotals } from "@/lib/estimateMath";
import { kindIsCurrent, lookUpCustomerKind } from "@/lib/estimateShopify";
import type { EstimatesMe } from "@/lib/estimateAccess";
import { deciderName, draftOver, holdText, revisionLine, seenOf, standingRevision, type ExistingEstimate } from "@/lib/estimateRevisions";
import { jobChip, shownStatusOf, type EstimateStanding } from "@/lib/estimateStanding";

export const NO_MEASURE_CREDIT_TAG = "no-measure-credit";

const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, message, ...extra }, { status });

// ── The settings ───────────────────────────────────────────────────────────
// ⚠ The accountant's columns are no longer read (1b): Garrett removed the switch.
export const SETTINGS_COLUMNS = "taxable_categories, delivery_taxed, discount_before_tax, credit_before_tax, default_tax_rate_id, next_step_default, valid_days_default, measuring_credit_cents, measuring_credit_min_cents, measuring_credit_days";
// ⚠ The manufacturers (1c); 1b's `eligible_lines` is left in the table and no longer read.
export const PROMOTION_COLUMNS = "id, name, label, percent_bp, tier, minimum_cents, eligible_makers, counts, customers, first_time_only, combinable, starts_on, ends_at, active";

export function readPromotion(x: Record<string, unknown>): Promotion {
  return { id: Number(x.id), name: String(x.name), label: String(x.label ?? ""), percent_bp: Number(x.percent_bp), tier: !!x.tier,
    minimum_cents: Number(x.minimum_cents), eligible_makers: (x.eligible_makers as Maker[]) ?? [],
    counts: x.counts === "all" ? "all" : "cabinets", customers: x.customers === "retail" ? "retail" : x.customers === "trade" ? "trade" : "all",
    first_time_only: !!x.first_time_only, combinable: !!x.combinable,
    starts_on: (x.starts_on as string | null) ?? null, ends_at: (x.ends_at as string | null) ?? null, active: !!x.active };
}

/** The manufacturers added on Manufacturers & Spec Books, by name (Import A). */
export async function addedMakers(): Promise<AddedMaker[] | { error: string }> {
  const { data, error } = await supabase.from("manufacturers").select("key, label, active").eq("built_in", false).order("label", { ascending: true });
  return error ? { error: error.message } : ((data ?? []) as AddedMaker[]);
}
/**
 * ⚠ EACH FINISH'S MANUFACTURER AGAINST THE LIST AS IT IS NOW (Import A): an added one must
 * be there, and takes the list's name for it; words typed under Other that are an added
 * one's name ARE that one (a custom job names its manufacturers in words). An offer counts
 * by the key. Or the refusal.
 */
export function withMakers(doc: EstimateDoc, added: readonly AddedMaker[]): EstimateDoc | { problem: string } {
  let problem = "";
  const rooms = doc.rooms.map((r) => ({ ...r, finishes: r.finishes.map((f) => {
    if (f.maker === "" || (f.maker !== "other" && isListed(f.maker))) return f;
    const m = f.maker === "other" ? added.find((x) => x.active && x.label.toLowerCase() === f.maker_other.trim().toLowerCase()) : added.find((x) => x.key === f.maker);
    if (m) return { ...f, maker: m.key, maker_other: m.label };
    if (f.maker !== "other") problem = `${f.maker_other || "That manufacturer"} is not on the manufacturer list any more. Choose another.`;
    return f;
  }) }));
  return problem ? { problem } : { ...doc, rooms };
}

/** The settings, the rates and the promotions -- and the booking a document names. */
export async function loadContext(bookingId: number | null): Promise<EstimateContext | { error: string }> {
  const [s, r, p, makers] = await Promise.all([
    supabase.from("estimate_settings").select(SETTINGS_COLUMNS).eq("id", 1).maybeSingle(),
    supabase.from("estimate_tax_rates").select("id, name, rate_milli, active").order("id"),
    supabase.from("estimate_promotions").select(PROMOTION_COLUMNS).order("id"),
    addedMakers(),
  ]);
  if ("error" in makers) return makers;
  if (s.error || r.error || p.error) return { error: (s.error ?? r.error ?? p.error)!.message };
  if (!s.data) return { error: "estimate_settings has no row" };
  let booking: BookingSnapshot | null = null;
  if (bookingId !== null) {
    const b = await supabase.from("measuring_bookings").select(BOOKING_FOR_ESTIMATE).eq("id", bookingId).maybeSingle();
    if (b.error) return { error: b.error.message };
    booking = b.data ? bookingSnapshot(b.data as BookingRow) : null;
  }
  const sd = s.data as Record<string, unknown>;
  const settings: EstimateSettings = {
    taxable_categories: (sd.taxable_categories as CategoryKind[]) ?? [], delivery_taxed: !!sd.delivery_taxed,
    discount_before_tax: !!sd.discount_before_tax, credit_before_tax: !!sd.credit_before_tax,
    default_tax_rate_id: sd.default_tax_rate_id === null ? null : Number(sd.default_tax_rate_id),
    next_step_default: String(sd.next_step_default ?? ""), valid_days_default: Number(sd.valid_days_default),
    measuring_credit_cents: Number(sd.measuring_credit_cents), measuring_credit_min_cents: Number(sd.measuring_credit_min_cents),
    measuring_credit_days: Number(sd.measuring_credit_days),
  };
  const rates: TaxRate[] = (r.data ?? []).map((x) => ({ id: Number(x.id), name: String(x.name), rate_milli: Number(x.rate_milli), active: !!x.active }));
  const promotions: Promotion[] = (p.data ?? []).map((x) => readPromotion(x as Record<string, unknown>));
  return { settings, rates, promotions, booking, makers };
}

// ── A revision ─────────────────────────────────────────────────────────────
export const REVISION_COLUMNS = "number, revision, status, doc, subtotal_cents, discount_cents, delivery_cents, tax_cents, credit_cents, total_cents, version, lease_holder, lease_holder_name, lease_since, lease_until, saved_by, saved_by_name, saved_at, sent_at, sent_by_name, decided_at, decided_by, decided_by_name, canceled_at, canceled_by_name, cancel_reason, pdf_path, pdf_sha256, created_at";
export type RevisionRow = {
  number: number; revision: number; status: "draft" | "sent" | "approved" | "declined" | "canceled"; doc: EstimateDoc;
  /** The version its document is STORED in: how a sent revision is presented (lib/estimateDoc docVersion). `doc` is in the code's own shape. */
  stored_v: number;
  subtotal_cents: number; discount_cents: number; delivery_cents: number; tax_cents: number; credit_cents: number; total_cents: number;
  version: number; lease_holder: string | null; lease_holder_name: string | null; lease_since: string | null; lease_until: string | null;
  saved_by: string | null; saved_by_name: string | null; saved_at: string; sent_at: string | null; sent_by_name: string | null;
  decided_at: string | null; decided_by: string | null; decided_by_name: string | null; pdf_path: string | null; pdf_sha256: string | null; created_at: string;
  canceled_at: string | null; canceled_by_name: string | null; cancel_reason: string | null;
};
/** Accepted by the customer on their page: no team member decided it. A canceled one keeps that it was. */
export const acceptedOnline = (r: { status: string; decided_by: string | null; decided_at?: string | null }): boolean =>
  r.decided_by === null && (r.status === "approved" || (r.status === "canceled" && !!r.decided_at));
/** Every revision of an estimate, as the screens speak of them (lib/estimateRevisions). */
export type RevisionBrief = { revision: number; status: string; total_cents: number; saved_at: string; valid_until: string | null; sent_at: string | null;
  decided_at: string | null; decided_by_name: string | null; online: boolean; canceled_at: string | null; canceled_by_name: string | null; cancel_reason: string | null };
export type EstimateRow = {
  number: number; job_id: string | null; booking_id: number | null; archived_at: string | null; order_id: string | null;
  created_by: string; created_by_name: string; created_at: string; deleted_at: string | null; deleted_by_name: string | null;
};

/**
 * The estimate and one revision of it: the one named; the `newest` (a draft in
 * progress included -- what a save, a lease or Revise works on); or the
 * `standing` one -- what the customer has (lib/estimateRevisions). ⚠ An older
 * document comes back in the new shape (storedDoc): every reader works with
 * version 4, and `stored_v` says which it is kept in.
 */
export async function loadEstimate(number: number, which: number | "newest" | "standing"):
    Promise<{ estimate: EstimateRow; rev: RevisionRow | null; revisions: RevisionBrief[] } | null | { error: string }> {
  const e = await supabase.from("estimates").select("number, job_id, booking_id, archived_at, order_id, created_by, created_by_name, created_at, deleted_at, deleted_by_name")
    .eq("number", number).maybeSingle();
  if (e.error) return { error: e.error.message };
  if (!e.data) return null;
  const list = await supabase.from("estimate_revisions").select("revision, status, total_cents, saved_at, valid_until, sent_at, decided_at, decided_by, decided_by_name, canceled_at, canceled_by_name, cancel_reason").eq("number", number).order("revision", { ascending: true });
  if (list.error) return { error: list.error.message };
  const revisions = (list.data ?? []).map((r) => ({ revision: Number(r.revision), status: String(r.status), total_cents: Number(r.total_cents),
    saved_at: String(r.saved_at), valid_until: (r.valid_until as string | null) ?? null, sent_at: (r.sent_at as string | null) ?? null,
    decided_at: (r.decided_at as string | null) ?? null, decided_by_name: (r.decided_by_name as string | null) ?? null,
    online: acceptedOnline({ status: String(r.status), decided_by: (r.decided_by as string | null) ?? null, decided_at: (r.decided_at as string | null) ?? null }),
    canceled_at: (r.canceled_at as string | null) ?? null, canceled_by_name: (r.canceled_by_name as string | null) ?? null, cancel_reason: (r.cancel_reason as string | null) ?? null }));
  const want = typeof which === "number" ? which
    : which === "standing" ? standingRevision(revisions)?.revision ?? null
    : revisions.length ? revisions[revisions.length - 1].revision : null;
  let rev: RevisionRow | null = null;
  if (want !== null) {
    const r = await supabase.from("estimate_revisions").select(REVISION_COLUMNS).eq("number", number).eq("revision", want).maybeSingle();
    if (r.error) return { error: r.error.message };
    rev = r.data ? { ...(r.data as RevisionRow), doc: storedDoc((r.data as { doc: unknown }).doc), stored_v: docVersion((r.data as { doc: unknown }).doc) } : null;
  }
  return { estimate: e.data as EstimateRow, rev, revisions };
}

// ── What the customer did (1c) ─────────────────────────────────────────────
/**
 * The customer's views and change requests of these estimates (all, when
 * null), by "number:revision": the first counted view, and whether changes were
 * asked. What turns Sent into Viewed or Changes requested (lib/estimateStanding).
 */
export async function customerSignals(numbers: number[] | null): Promise<{ viewed: Map<string, string>; changes: Set<string> } | { error: string }> {
  const viewed = new Map<string, string>(), changes = new Set<string>();
  if (numbers !== null && numbers.length === 0) return { viewed, changes };
  for (let page = 0; page < 50; page++) {
    let q = supabase.from("estimate_views").select("number, revision, at").eq("counted", true).order("at", { ascending: true }).range(page * 1000, page * 1000 + 999);
    if (numbers) q = q.in("number", numbers);
    const { data, error } = await q;
    if (error) return { error: error.message };
    for (const v of data ?? []) { const k = `${v.number}:${v.revision}`; if (!viewed.has(k)) viewed.set(k, String(v.at)); }
    if (!data || data.length < 1000) break;
  }
  for (let page = 0; page < 50; page++) {
    let q = supabase.from("estimate_responses").select("number, revision").eq("kind", "changes").order("id", { ascending: true }).range(page * 1000, page * 1000 + 999);
    if (numbers) q = q.in("number", numbers);
    const { data, error } = await q;
    if (error) return { error: error.message };
    for (const r of data ?? []) changes.add(`${r.number}:${r.revision}`);
    if (!data || data.length < 1000) break;
  }
  return { viewed, changes };
}

// ── The estimate a custom quote has already (§6.43 point 5) ────────────────
/**
 * ⚠ ONE CUSTOM QUOTE, ONE ESTIMATE NUMBER: what each of these quotes has, for the
 * Replace window -- the estimate its chip shows (jobChip), else its newest archived
 * one; a quote with none is not in the map. `except`: the estimate being linked. `me`:
 * whose own open draft is not someone else's.
 */
export async function estimatesOnJobs(jobIds: string[], me: { id: string }, except: number | null = null): Promise<Map<string, ExistingEstimate> | { error: string }> {
  const out = new Map<string, ExistingEstimate>();
  const ids = Array.from(new Set(jobIds)).filter((j) => JOB_ID_RE.test(j));
  if (ids.length === 0) return out;
  const es = await supabase.from("estimates").select("number, job_id, archived_at").in("job_id", ids).is("deleted_at", null);
  if (es.error) return { error: es.error.message };
  const list = ((es.data ?? []) as { number: number; job_id: string; archived_at: string | null }[]).map((e) => ({ ...e, number: Number(e.number) })).filter((e) => e.number !== except);
  const numbers = list.map((e) => e.number);
  if (numbers.length === 0) return out;
  const [revs, sends, signals] = await Promise.all([
    supabase.from("estimate_revisions").select("number, revision, status, version, total_cents, valid_until, saved_at, saved_by_name, sent_at, decided_at, decided_by, decided_by_name, canceled_at, canceled_by_name, lease_holder, lease_holder_name, lease_until")
      .in("number", numbers).order("number", { ascending: true }).order("revision", { ascending: true }),
    supabase.from("estimate_sends").select("number, revision, to_email, sent_at").in("number", numbers).eq("state", "sent").order("id", { ascending: true }),
    customerSignals(numbers),
  ]);
  if (revs.error || sends.error) return { error: (revs.error ?? sends.error)!.message };
  if ("error" in signals) return signals;
  type R = { number: number; revision: number; status: string; version: number; total_cents: number; valid_until: string | null; saved_at: string; saved_by_name: string | null;
    sent_at: string | null; decided_at: string | null; decided_by: string | null; decided_by_name: string | null; canceled_at: string | null; canceled_by_name: string | null;
    lease_holder: string | null; lease_holder_name: string | null; lease_until: string | null };
  const emailed = new Map((sends.data ?? []).map((x) => [`${x.number}:${x.revision}`, { to: String(x.to_email), at: String(x.sent_at) }]));
  const today = arizonaToday(), now = Date.now();
  for (const job of ids) {
    const mine = list.filter((e) => e.job_id === job).map((e) => ({ ...e, revisions: ((revs.data ?? []) as R[]).filter((r) => Number(r.number) === e.number) })).filter((e) => e.revisions.length > 0);
    const signal = (n: number, r: R) => ({ viewed: signals.viewed.has(`${n}:${r.revision}`), changes: signals.changes.has(`${n}:${r.revision}`) });
    const chip = jobChip(mine.filter((e) => !e.archived_at).map((e): EstimateStanding => {
      const s = standingRevision(e.revisions)!, g = signal(e.number, s);
      return { number: e.number, revision: s.revision, status: s.status === "sent" ? (g.changes ? "changes_requested" : g.viewed ? "viewed" : "sent") : s.status as EstimateStanding["status"],
        valid_until: s.valid_until, sent_at: s.sent_at, decided_at: s.canceled_at ?? s.decided_at };
    }), today);
    const e = chip ? mine.find((x) => x.number === chip.number) : [...mine].sort((a, b) => b.number - a.number)[0];
    if (!e) continue;
    const s = standingRevision(e.revisions)!, d = draftOver(e.revisions), newest = e.revisions[e.revisions.length - 1];
    const line = (r: R) => revisionLine({ ...r, viewed_at: signals.viewed.get(`${e.number}:${r.revision}`) ?? null, online: acceptedOnline(r) }, emailed.get(`${e.number}:${r.revision}`) ?? null, today);
    out.set(job, { number: e.number, job, ref: estimateRef(e.number, s.revision), path: estimatePath(e.number, s.revision),
      status: shownStatusOf({ status: s.status, valid_until: s.valid_until, ...signal(e.number, s) }, today), total_cents: Number(s.total_cents), line: line(s),
      accepted: e.revisions.some((r) => r.status === "approved"), archived: !!e.archived_at,
      draft: d ? { ref: estimateRef(e.number, d.revision), path: estimatePath(e.number, d.revision), total_cents: Number(d.total_cents), line: line(d) } : null,
      next: newest.revision + 1, seen: seenOf(e.revisions, !!e.archived_at),
      held: newest.lease_holder && newest.lease_holder !== me.id && newest.lease_until && new Date(newest.lease_until).getTime() > now ? newest.lease_holder_name ?? "Someone else" : null });
  }
  return out;
}

/** What the page asks: this estimate, as it was shown -- and why, when it is accepted. */
export type ReplaceAsk = { number: number; seen: string; reason: string };
/** Read from a request; null when it is not one. */
export function readReplace(v: unknown): ReplaceAsk | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  if (typeof r.number !== "number" || !Number.isInteger(r.number) || r.number < 1 || typeof r.seen !== "string" || r.seen.length > 4000) return null;
  return { number: r.number, seen: r.seen, reason: typeof r.reason === "string" ? r.reason.trim().replace(/\s+/g, " ") : "" };
}

/**
 * ⚠ REPLACE (§6.43 point 5): the draft `from` -- or a new document, made of the quote's
 * rooms -- becomes the next revision of the quote's number, in one step of the
 * database (estimate_replace), and both trails and the quote's say so. Refused, the
 * answer carries the quote's estimate as it is NOW, for the page to show again.
 */
export async function replaceEstimate(ask: ReplaceAsk, job: string, me: EstimatesMe, from: { number: number; base_version: number } | null, made: { doc: EstimateDoc; stored: StoredTotals } | null):
    Promise<{ ok: true; number: number; revision: number; canceled: number | null; replaced: number } | NextResponse> {
  const { data, error } = await supabase.rpc("estimate_replace", { p_from: from?.number ?? null, p_base_version: from?.base_version ?? null, p_doc: made?.doc ?? null, p_totals: made?.stored ?? null,
    p_into: ask.number, p_seen: ask.seen, p_job: job, p_reason: ask.reason || null, p_by: me.id, p_by_name: me.name });
  if (error) return fail(500, "not_replaced", `Nothing was replaced: ${error.message}. Try again.`);
  const r = data as { ok: boolean; reason?: string; number?: number; revision?: number; replaced?: number; canceled?: number | null } & Record<string, unknown>;
  if (!r.ok) {
    if (r.reason === "replace_changed" || r.reason === "replace_held" || r.reason === "cancel_reason") {
      const now = await estimatesOnJobs([job], me, from?.number ?? null);
      return databaseRefusal(r.reason, { ...r, existing: "error" in now ? null : now.get(job) ?? null });
    }
    return databaseRefusal(r.reason ?? "refused", r);
  }
  const ref = estimateRef(r.number!, r.revision!), canceled = r.canceled ?? null;
  if (canceled !== null) await jobTrail(job, `Estimate ${estimateRef(r.number!, canceled)} canceled by ${me.name}: ${ask.reason}`);
  await jobTrail(job, `Estimate ${ref} made by ${me.name}${from ? ` from ${estimateRef(from.number)}` : ""}, replacing ${estimateRef(r.number!, r.replaced!)}`);
  return { ok: true, number: r.number!, revision: r.revision!, canceled, replaced: r.replaced! };
}

// ── The measuring credit ───────────────────────────────────────────────────
export type BookingRow = {
  id: number; order_ref: string; customer_name: string; customer_email: string; customer_phone: string; shopify_customer_id: string | null;
  fee_cents: number; payment_status: string | null; booked_at: string; appointment_at: string | null; appointment_label: string;
  service_address: string; measured_at: string | null; cancelled_at: string | null; credit_order_ref: string | null; credit_estimate_number: string | null;
  project_id: string | null;
};
export const BOOKING_FOR_ESTIMATE = "id, order_ref, customer_name, customer_email, customer_phone, shopify_customer_id, fee_cents, payment_status, booked_at, appointment_at, appointment_label, service_address, measured_at, cancelled_at, credit_order_ref, credit_estimate_number, project_id";

export const bookingSnapshot = (b: BookingRow): BookingSnapshot => ({
  id: Number(b.id), booked_at: String(b.booked_at), fee_cents: Number(b.fee_cents), payment_status: b.payment_status ?? null,
  appointment_at: b.appointment_at ?? null, measured_at: b.measured_at ?? null, cancelled_at: b.cancelled_at ?? null,
});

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
    const d = await shopifyGraphql<{ customerByIdentifier: { tags?: unknown } | null }>(
      "query EstimateCreditTagByEmail($id: CustomerIdentifierInput!) { customerByIdentifier(identifier: $id) { tags } }", { id: { emailAddress: email } }, 8000);
    return { tagged: !!d.customerByIdentifier && hasTag(d.customerByIdentifier.tags) };
  } catch (e) {
    return { unknown: e instanceof Error ? e.message : String(e) };
  }
}

/** The credit's checks when a save newly applies it. Null when it may; else the refusal. */
async function creditRefusal(doc: EstimateDoc, number: number | null, ctx: EstimateContext): Promise<NextResponse | null> {
  if (doc.measuring.measured_by !== "jk") return fail(422, "credit_not_jk", `The measuring credit is for a visit by ${BRAND.name}.`);
  const id = doc.measuring.booking_id;
  if (id === null) return fail(422, "credit_no_booking", "The measuring credit needs the customer's booking.");
  const { data, error } = await supabase.from("measuring_bookings").select(BOOKING_FOR_ESTIMATE).eq("id", id).maybeSingle();
  if (error) return fail(500, "credit_unavailable", "Could not read the measuring booking, so nothing was saved. Try again.");
  const b = data as BookingRow | null;
  if (!b) return fail(422, "credit_no_booking", "That measuring booking is not in the OMS.");
  const where = creditWhere(b, number === null ? null : estimateRef(number));
  if (where) return fail(422, "credit_taken", `The measuring credit of booking ${b.order_ref} is not available: ${where}.`);
  if (b.payment_status !== "paid") return fail(422, "credit_unpaid", `Booking ${b.order_ref}'s payment is not verified as paid in Shopify (${b.payment_status ?? "no payment recorded"}), so its credit is not applied.`);
  const sameEmail = !!emailKey(doc.customer.email) && emailKey(doc.customer.email) === emailKey(b.customer_email);
  const samePhone = !!phoneKey(doc.customer.phone) && phoneKey(doc.customer.phone) === phoneKey(b.customer_phone);
  if (!sameEmail && !samePhone) {
    return fail(422, "credit_other_customer", `Booking ${b.order_ref} is ${b.customer_name || "another customer"}'s (${b.customer_email || b.customer_phone || "no email"}); the credit is the customer's own. Match the customer's email or phone first.`);
  }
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

/** Shopify, asked for retail or trade -- a test stands it in. */
type KindLookup = typeof lookUpCustomerKind;
let kindLookup: KindLookup = lookUpCustomerKind;
export function _setKindLookup(f: KindLookup | null): void { kindLookup = f ?? lookUpCustomerKind; }

/**
 * The document a browser sent, made ready to store -- or the response refusing
 * it. `prev` is what the change is measured against: the saved document, the
 * one duplicated or revised, or null for a new estimate. `recheck`: ask Shopify
 * again whether the customer is a trade account (the builder's Check again).
 * `designs`: the 2020 lines are this request's own, made here and recorded with the save.
 */
export async function prepareDoc(raw: unknown, prev: EstimateDoc | null, me: EstimatesMe, number: number | null, recheck = false, designs = false):
    Promise<{ doc: EstimateDoc; totals: EstimateTotals; stored: StoredTotals } | NextResponse> {
  const read = readDoc(raw);
  if ("problem" in read) return fail(422, "bad_doc", read.problem);
  let got = read.doc;
  const ctx = await loadContext(got.measuring.measured_by === "jk" ? got.measuring.booking_id : null);
  if ("error" in ctx) return fail(500, "settings_unavailable", "Could not read the estimate settings, so nothing was saved. Try again.");
  const named = withMakers(got, ctx.makers ?? []);
  if ("problem" in named) return fail(422, "maker_unavailable", named.problem);
  got = named;
  for (const a of got.discounts.promotions) {
    const p = ctx.promotions.find((x) => x.id === a.promotion_id);
    const had = prev?.discounts.promotions.some((x) => x.promotion_id === a.promotion_id);
    if (!had && (!p || !p.active)) return fail(422, "promotion_unavailable", "That promotion is not available. Choose another, or none.");
  }
  if (got.tax.rate_id !== null && !ctx.rates.some((r) => r.id === got.tax.rate_id && (r.active || prev?.tax.rate_id === r.id))) {
    return fail(422, "rate_unavailable", "That tax rate is not available. Choose another.");
  }

  // Retail or trade -- the server's, never the browser's.
  let kind = got.customer.kind;
  if (kind.source === "manager") {
    if (!(prev?.customer.kind.source === "manager" && prev.customer.kind.trade === kind.trade && prev.customer.kind.tier_bp === kind.tier_bp
        && prev.customer.kind.reason === kind.reason)) {
      if (!kind.reason.trim()) return fail(422, "kind_reason", "Say why the customer's trade account is set by hand.");
      if (kind.trade === null) return fail(422, "kind_reason", "Set the customer as retail or trade.");
      kind = { ...kind, by: me.name, checked_at: new Date().toISOString(), company: "", looked_up: "" };
    } else kind = prev.customer.kind;
  } else {
    const pk = prev?.customer.kind;
    kind = !recheck && pk && pk.source !== "manager" && kindIsCurrent(pk, got.customer.email, got.customer.phone)
      ? pk : await kindLookup(got.customer.email, got.customer.phone);
  }
  // ⚠ The prices a Manager is to look at are the server's list (§6.47); an import brings its own.
  const { reviews: sent, ...rest } = got, reviews = designs ? sent ?? [] : keptReviews(prev, got, me.access === "manager");
  const doc = settle({ ...rest, ...(reviews.length ? { reviews } : {}), customer: { ...got.customer, kind } }, ctx);
  if (me.access !== "manager") {
    const m = managerChanges(prev, doc);
    if (m.length) return fail(403, "manager_only", `Only an Estimates Manager can make ${m[0]}.`, { changes: m });
  }
  const today = arizonaToday();
  const cat = await catalogueRefusal(newCatalogueSources(prev, doc), today);
  if (cat) return cat;
  const design = designs ? null : await designRefusal(newDesignLines(prev, doc));
  if (design) return design;
  if (newlyAppliesCredit(prev, doc)) {
    const c = await creditRefusal(doc, number, ctx);
    if (c) return c;
  }
  const totals = estimateTotals(doc);
  if (totals.problems.length) return fail(422, "bad_totals", totals.problems[0]);
  return { doc, totals, stored: storedTotals(totals) };
}

const acceptedIn = (extra: Record<string, unknown>): number => Number((extra.accepted as { revision?: unknown } | undefined)?.revision ?? 0);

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
    case "not_latest": return fail(409, "not_latest", "A later revision of this estimate exists; decide on that one.");
    case "not_issued": return fail(409, "not_issued", "This revision has not been sent yet.");
    case "draft": return fail(409, "draft", "A draft is deleted, not archived.");
    // 1d: an accepted estimate protected (the database refuses; these are its words).
    case "archived": return fail(409, "archived", "It is archived: restore it first.");
    case "accepted_exists": return fail(409, "accepted_exists", holdText(Number(extra.number), acceptedIn(extra)), extra);
    // 1d, Deploy 2: accepted is final (§6.38 point 2).
    case "customer_accepted": return fail(409, "customer_accepted",
      `${deciderName(extra.accepted_by as string | null) || "The customer"} accepted it online, which is never undone. Cancel the estimate if the project needs a new one.`, extra);
    case "accepted_final": return fail(409, "accepted_final", "It is accepted, so it is not marked declined. Cancel the estimate if the project needs a new one.", extra);
    case "canceled": return fail(409, "canceled", `${estimateRef(Number(extra.number), Number(extra.revision ?? 0))} is canceled, so nothing about it changes.`, extra);
    case "cancel_reason": return fail(422, "cancel_reason", "Say why it is canceled, in at most 500 characters. The customer never sees it.", extra);
    case "no_access": return fail(403, "no_access", "You do not have access to Estimates. An admin can give it on the Team page.");
    case "not_emailed": return fail(409, "not_emailed", "That email has not been sent yet, so it has no link to revoke.");
    case "old_document": return fail(409, "old_document", "This draft was last saved before an update. Open it, wait for Saved, then send it.");
    case "accepted_linked": return fail(409, "accepted_linked",
      `${estimateRef(Number(extra.number), acceptedIn(extra))} is accepted, so it stays with its custom quote ${String(extra.job ?? "")}.`, extra);
    // One number for each custom quote (§6.43 point 5).
    case "job_has_estimate": return fail(409, "job_has_estimate", `Custom quote ${String(extra.job ?? "")} has an estimate already, ${estimateRef(Number(extra.number))}: replace it, or go back.`, extra);
    case "replaced": return fail(409, "replaced", `${estimateRef(Number(extra.number), Number(extra.by))} replaced this draft, so it cannot change. Open that one.`, extra);
    case "replace_changed": return fail(409, "replace_changed", "The quote's estimate changed after this was opened, so nothing was replaced. Look again.", extra);
    case "replace_held": return fail(409, "replace_held", `${extra.holder_name ?? "Someone else"} has ${estimateRef(Number(extra.number), Number(extra.revision ?? 0))} open, so nothing was replaced. Ask them to close it, then try again.`, extra);
    case "replace_sent": return fail(409, "replace_sent", `${estimateRef(Number(extra.number))} was sent already, so it keeps its number. Duplicate it, and link the copy.`, extra);
    case "moved": return fail(409, "moved", `${estimateRef(Number(extra.number))} is ${estimateRef(Number(extra.into), Number(extra.revision ?? 0))} now.`, { ...extra, path: estimatePath(Number(extra.into), Number(extra.revision ?? 0)) });
    case "draft_exists": return fail(409, "draft_exists", `Revision ${String(extra.revision ?? "")} is already a draft: open that one.`, extra);
    case "too_many": return fail(409, "too_many", "An estimate has at most 99 revisions.");
    case "not_blank": return fail(409, "not_blank", "This estimate is not an untouched blank, so it is kept.");
    case "bad_pdf": return fail(500, "bad_pdf", "The PDF could not be kept, so nothing changed. Try again.");
    case "credit_on_issued": return fail(422, "credit_taken", "The sent revision applies another booking's measuring credit; this revision can only apply that one.");
    case "credit_used_on_order": return fail(422, "credit_taken", "That booking's measuring credit was used on a Shopify order.");
    case "credit_on_estimate": return fail(422, "credit_taken", "That booking's measuring credit is on another estimate.");
    case "credit_booking_cancelled": return fail(422, "credit_taken", "That measuring booking was cancelled, so its credit is not available.");
    case "credit_no_booking": return fail(422, "credit_no_booking", "That measuring booking is not in the OMS.");
    case "bad_doc": return fail(422, "bad_doc", `The estimate could not be stored (${String(extra.problem ?? "")}).`);
    case "bad_totals": return fail(422, "bad_totals", `The totals could not be stored (${String(extra.problem ?? "")}).`);
    default: return fail(500, "refused", `The database refused the change (${reason}).`);
  }
}

// ── A custom job, imported (§6.28 point 1: Link & import; a job's New estimate) ──
export const JOB_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

/**
 * What a custom job brings to an estimate: its customer, its rooms with their
 * finishes, its own SKU lines priced from the catalogue as it is TODAY, and the
 * customer's measuring booking (measured by JK Cabinets 2 You; the credit is
 * the employee's to apply). Refused, the response to return.
 */
export async function jobImport(jobId: string, today: string):
    Promise<{ job: { id: string; name: string }; customer: ReturnType<typeof importFromJob>["customer"]; rooms: EstimateRoom[];
      booking: BookingRow | null } | NextResponse> {
  if (!JOB_ID_RE.test(jobId)) return fail(422, "no_job", "That job is not there.");
  const { data: o, error } = await supabase.from("orders")
    .select("id, name, type, customer_phone, customer_email, ship_to, custom_specs, quote_submission, sku_items").eq("id", jobId).maybeSingle();
  if (error) return fail(500, "job_unavailable", "Could not read the job. Try again.");
  if (!o || o.type !== "custom") return fail(422, "no_job", "Estimates link to a custom job; that one is not.");
  const items: SkuItem[] = Array.isArray(o.sku_items) ? (o.sku_items as SkuItem[]).filter((i) => i && typeof i === "object") : [];
  const skus = Array.from(new Set(items.map((i) => String(i.sku ?? "").trim()).filter(Boolean))).slice(0, 500);
  const variants = Array.from(new Set(items.map((i) => String(i.variant_id ?? "")).filter((v) => /^\d+$/.test(v)))).slice(0, 500);
  const rows: { id: string; sku: string; price: unknown; removed_at: string | null }[] = [];
  for (const [col, vals] of [["sku", skus], ["id", variants]] as const) {
    if (vals.length === 0) continue;
    const r = await supabase.from("shopify_products").select("id, sku, price, removed_at").in(col, vals);
    if (r.error) return fail(500, "catalogue_unavailable", "Could not read the catalogue. Try again.");
    for (const x of r.data ?? []) if (!rows.some((y) => y.id === x.id)) rows.push(x as (typeof rows)[number]);
  }
  const quote = readQuoteSubmission(o.quote_submission);
  const imported = importFromJob({ id: String(o.id), name: String(o.name ?? ""), customer_phone: String(o.customer_phone ?? ""),
    customer_email: String(o.customer_email ?? ""), ship_to: String(o.ship_to ?? ""), specs: readCustomSpecs(o.custom_specs), quote, sku_items: items },
    items.map((i) => priceFromCatalogue(i, rows)), today);
  const list = await bookingsFor(imported.customer.email, imported.customer.phone);
  if ("error" in list) return fail(500, "bookings_unavailable", "Could not read the measuring bookings. Try again.");
  const b = preferredBooking(list);
  return { job: { id: String(o.id), name: String(o.name ?? "") }, customer: imported.customer, rooms: imported.rooms,
    booking: b && !b.cancelled_at ? b : null };
}

/** An import laid into a document: the customer's fields filled where blank (or all, `replace`), the rooms added, the booking. */
export function withImport(doc: EstimateDoc, imp: { customer: { name: string; phone: string; email: string; address: string }; rooms: EstimateRoom[]; booking: BookingRow | null },
    replaceCustomer: boolean): EstimateDoc {
  const c = doc.customer;
  const customer = replaceCustomer
    ? { ...c, ...imp.customer }
    : { ...c, name: c.name || imp.customer.name, phone: c.phone || imp.customer.phone, email: c.email || imp.customer.email, address: c.address || imp.customer.address };
  const measuring = imp.booking && doc.measuring.measured_by !== "customer" && doc.measuring.booking_id === null
    ? { ...doc.measuring, measured_by: "jk" as const, booking_id: Number(imp.booking.id) } : doc.measuring;
  return { ...doc, customer, rooms: [...doc.rooms, ...imp.rooms].slice(0, 30), measuring };
}

/**
 * A Manager's setting of retail or trade, on the estimate's trail (§6.28 point
 * 4: "a Manager's override, with its reason, on the trail"). After the save
 * that made it; the trail is a record, never the change, so it cannot fail it.
 */
export async function recordKindChange(number: number, revision: number, prev: EstimateDoc | null, next: EstimateDoc, me: { id: string; name: string }): Promise<void> {
  const pk = prev?.customer.kind, nk = next.customer.kind;
  const was = pk?.source === "manager", now = nk.source === "manager";
  const same = was && now && pk!.trade === nk.trade && pk!.tier_bp === nk.tier_bp && pk!.reason === nk.reason;
  if ((!was && !now) || same) return;
  const detail = now ? { trade: nk.trade, tier_bp: nk.tier_bp, tier_name: nk.tier_name, reason: nk.reason } : { was_trade: pk!.trade, was_reason: pk!.reason };
  try {
    await supabase.from("estimate_events").insert({ number, revision, event: now ? "kind_set" : "kind_cleared", by_id: me.id, by_name: me.name, detail });
  } catch { /* the trail is a record, not the change */ }
}

// ── The kept PDFs (bucket estimate-pdfs; private) ─────────────────────────────
export const PDF_BUCKET = "estimate-pdfs";
/** The file a customer receives: "JK-EST-1042.pdf", "JK-EST-1042-R1.pdf". */
export const pdfFileName = (number: number, revision: number): string => `${estimateRef(number, revision)}.pdf`;
/** Where a sent revision's PDF is kept: by number, the revision and its hash (a retried send never collides). */
export const pdfPath = (number: number, revision: number, sha256: string): string => `${number}/${estimateRef(number, revision)}-${sha256.slice(0, 16)}.pdf`;

/** A document as it is sent: its empty rows taken out (§6.39 point 6), as the database does when it freezes it. */
export const withoutEmptyRows = (d: EstimateDoc): EstimateDoc =>
  ({ ...d, rooms: d.rooms.map((r) => ({ ...r, categories: r.categories.map((c) => ({ ...c, lines: filledLines(c.lines) })) })) });

/**
 * ⚠ THE PDF A REVISION IS SENT WITH, MADE AND KEPT (1b's Mark as sent; 1c's
 * Send too): made from the saved document, kept by number, revision and hash,
 * never overwritten. The caller records it with the revision -- and removes it
 * again (`dropPdf`) if the database refuses.
 */
export async function keepPdf(number: number, revision: number, doc: EstimateDoc): Promise<{ path: string; sha256: string; bytes: Buffer } | NextResponse> {
  let bytes: Buffer;
  try {
    // Loaded here, not at the top: the PDF renderer is heavy and most callers of this file never make one.
    const { renderEstimatePdf } = await import("@/lib/estimatePdf");
    // ⚠ Without its empty rows: the document the database freezes has none (estimate_doc_filled).
    bytes = await renderEstimatePdf({ doc: withoutEmptyRows(doc), number, revision });
  } catch (e) {
    return fail(500, "pdf_failed", "The PDF could not be made, so nothing changed. Try again.", { detail: e instanceof Error ? e.message.slice(0, 200) : "" });
  }
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const path = pdfPath(number, revision, sha256);
  const up = await supabase.storage.from(PDF_BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: false });
  if (up.error) return fail(500, "pdf_unkept", "The PDF could not be kept, so nothing changed. Try again.");
  return { path, sha256, bytes };
}
/** How many pages a PDF has: its page objects counted (React PDF writes one "/Type /Page" each). */
export function pdfPageCount(bytes: Buffer): number {
  return (bytes.toString("latin1").match(/\/Type\s*\/Page(?![a-zA-Z])/g) ?? []).length;
}
export async function dropPdf(path: string): Promise<void> {
  await supabase.storage.from(PDF_BUCKET).remove([path]).then(() => {}, () => {});
}

/** A line on the job's trail (made, sent, approved, declined). Never fails the request. */
export async function jobTrail(jobId: string | null, text: string): Promise<void> {
  if (!jobId) return;
  try { await supabase.from("order_activity").insert({ order_id: jobId, text, time: activityDate() }); } catch { /* the trail is a record, not the change */ }
}
