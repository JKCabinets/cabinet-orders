import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { bookingSnapshot, bookingsFor, creditWhere, emailKey, ilikeExact, loadContext, phoneKey } from "@/lib/estimateServer";
import { estimateRef, parseEstimateRef } from "@/lib/estimateDoc";
import { addDays, arizonaDateOf } from "@/lib/estimateMath";
import { readQuoteSubmission } from "@/lib/quoteSubmission";

/**
 * GET /api/estimates/customer?email=&phone=[&estimate=JK-EST-1042] or ?job=CUS-1001
 * (2026-12-17, item 18; part 1a, and 1b -- SESSION-HANDOFF-2026-11-06.md §6.28
 * point 7).
 *
 * What the builder shows beside the measuring credit and the first-time
 * question, for the customer's email or phone:
 *   - bookings: their measuring bookings (item 19) -- when, measured, the fee
 *     Shopify received and whether it is PAID, and where the credit went ("used
 *     on Shopify order SHO-1101", "applied on estimate JK-EST-1003"), its last
 *     day; with each, the snapshot the builder settles a document against
 *     (lib/estimateDoc BookingSnapshot), as the server does;
 *   - purchases: earlier Shopify purchases found -- the first-time answer is
 *     the employee's (manual, Garrett 2026-12-16), this only informs it.
 * Read-only. Whether the customer is a trade account is asked of Shopify by
 * the save (lib/estimateServer prepareDoc), never here.
 */
export async function GET(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:customer");
  if (limited) return limited;
  const q = req.nextUrl.searchParams;
  let email = q.get("email") ?? "", phone = q.get("phone") ?? "";
  const jobId = q.get("job");
  if (jobId) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) return NextResponse.json({ error: "no_job" }, { status: 422 });
    const { data: o, error } = await supabase.from("orders").select("customer_email, customer_phone, quote_submission").eq("id", jobId).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const quote = o ? readQuoteSubmission(o.quote_submission) : null;
    email = String(o?.customer_email || quote?.email || "");
    phone = String(o?.customer_phone || quote?.phone || "");
  }
  if (email.length > 500 || phone.length > 500) return NextResponse.json({ error: "too long" }, { status: 422 });
  const own = q.get("estimate") ? parseEstimateRef(q.get("estimate")!) : null;
  const ownRef = own ? estimateRef(own.number) : null;

  const [bookings, ctx] = await Promise.all([bookingsFor(email, phone), loadContext(null)]);
  if ("error" in bookings) return NextResponse.json({ error: bookings.error }, { status: 500 });
  if ("error" in ctx) return NextResponse.json({ error: ctx.error }, { status: 500 });

  // Earlier purchases: Shopify orders of the same email or phone, one line each.
  const e = emailKey(email), p = phoneKey(phone);
  const purchases = new Map<string, { ref: string; name: string; date: string }>();
  type PurchaseRow = { project_id: string; name: string; created_at: string; customer_email: string; customer_phone: string };
  const lookups: { col: "customer_email" | "customer_phone"; pattern: string; keep: (r: PurchaseRow) => boolean }[] = [];
  if (e) lookups.push({ col: "customer_email", pattern: ilikeExact(e), keep: (r) => emailKey(r.customer_email) === e });
  if (p) lookups.push({ col: "customer_phone", pattern: `%${p.slice(-4)}`, keep: (r) => phoneKey(r.customer_phone) === p });
  for (const l of lookups) {
    const { data, error } = await supabase.from("orders").select("project_id, name, created_at, customer_email, customer_phone")
      .not("project_id", "is", null).ilike(l.col, l.pattern).order("created_at", { ascending: false }).limit(100);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    for (const r of (data ?? []) as PurchaseRow[]) {
      if (l.keep(r) && !purchases.has(r.project_id)) purchases.set(r.project_id, { ref: r.project_id, name: r.name, date: arizonaDateOf(r.created_at) });
    }
  }

  return NextResponse.json({
    bookings: bookings.map((b) => ({
      id: Number(b.id), order_ref: b.order_ref, customer_name: b.customer_name, customer_email: b.customer_email, customer_phone: b.customer_phone,
      booked_at: b.booked_at, booked_on: arizonaDateOf(b.booked_at), appointment_label: b.appointment_label, appointment_at: b.appointment_at,
      measured: !!b.measured_at, cancelled: !!b.cancelled_at, fee_cents: Number(b.fee_cents), paid: b.payment_status === "paid",
      payment_status: b.payment_status, service_address: b.service_address,
      credit_where: creditWhere(b, ownRef), credit_until: addDays(arizonaDateOf(b.booked_at), ctx.settings.measuring_credit_days),
      snapshot: bookingSnapshot(b),
    })),
    purchases: [...purchases.values()],
  });
}
