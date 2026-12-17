import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { bookingsFor, loadContext, preferredBooking } from "@/lib/estimateServer";
import { blankDoc, prefillFromJob, priceFromCatalogue } from "@/lib/estimateDoc";
import { arizonaToday } from "@/lib/estimateMath";
import { readCustomSpecs, type SkuItem } from "@/lib/data";
import { readQuoteSubmission } from "@/lib/quoteSubmission";

/**
 * GET /api/estimates/new[?job=CUS-1001] (2026-12-17, item 18 part 1a) -- a new
 * estimate's document, NOT saved: the number is given at its first save
 * (POST /api/estimates). With a custom job, filled from it once (§6.24 point
 * 8): the customer and address; the rooms (its specs, else the rooms
 * requested); each room's finishes from its style groups, the manufacturer as
 * recorded; the customer's measuring booking; the job's own SKU lines, priced
 * from the catalogue where found -- that price and today kept on the line.
 * With it, what the builder needs: the settings, the team, the caller's access.
 */
export async function GET(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:new");
  if (limited) return limited;
  const me = auth.me;
  const today = arizonaToday();
  const ctx = await loadContext(null);
  if ("error" in ctx) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
  const team = await supabase.from("team_members").select("id, name, active").order("name");
  if (team.error) return NextResponse.json({ error: team.error.message }, { status: 500 });
  const out = (doc: unknown, job: { id: string; name: string } | null) => NextResponse.json({
    doc, job, today, context: { settings: ctx.settings, rates: ctx.rates, promotions: ctx.promotions },
    team: (team.data ?? []).map((t) => ({ id: t.id, name: t.name, active: t.active })), me: { id: me.id, name: me.name, access: me.access },
  });

  const jobId = req.nextUrl.searchParams.get("job");
  if (!jobId) return out(blankDoc(ctx, { id: me.id, name: me.name }, today), null);
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) return NextResponse.json({ error: "no_job", message: "That job is not there." }, { status: 422 });
  const { data: o, error } = await supabase.from("orders")
    .select("id, name, type, customer_phone, customer_email, ship_to, custom_specs, quote_submission, sku_items").eq("id", jobId).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!o || o.type !== "custom") return NextResponse.json({ error: "no_job", message: "Estimates are made from a custom job; that one is not." }, { status: 422 });

  const items: SkuItem[] = Array.isArray(o.sku_items) ? (o.sku_items as SkuItem[]).filter((i) => i && typeof i === "object") : [];
  const skus = Array.from(new Set(items.map((i) => String(i.sku ?? "").trim()).filter(Boolean))).slice(0, 500);
  const variants = Array.from(new Set(items.map((i) => String(i.variant_id ?? "")).filter((v) => /^\d+$/.test(v)))).slice(0, 500);
  const rows: { id: string; sku: string; price: unknown; removed_at: string | null }[] = [];
  for (const [col, vals] of [["sku", skus], ["id", variants]] as const) {
    if (vals.length === 0) continue;
    const r = await supabase.from("shopify_products").select("id, sku, price, removed_at").in(col, vals);
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    for (const x of r.data ?? []) if (!rows.some((y) => y.id === x.id)) rows.push(x as (typeof rows)[number]);
  }
  const prices = items.map((i) => priceFromCatalogue(i, rows));
  const quote = readQuoteSubmission(o.quote_submission);
  const bookings = await bookingsFor(String(o.customer_email || quote?.email || ""), String(o.customer_phone || quote?.phone || ""));
  if ("error" in bookings) return NextResponse.json({ error: bookings.error }, { status: 500 });
  const b = preferredBooking(bookings);
  const doc = prefillFromJob({ id: o.id, name: String(o.name ?? ""), customer_phone: String(o.customer_phone ?? ""), customer_email: String(o.customer_email ?? ""),
    ship_to: String(o.ship_to ?? ""), specs: readCustomSpecs(o.custom_specs), quote, sku_items: items }, prices,
    b ? { id: Number(b.id), booked_at: b.booked_at, fee_cents: Number(b.fee_cents), payment_status: b.payment_status, appointment_at: b.appointment_at,
      measured_at: b.measured_at, cancelled_at: b.cancelled_at } : null, ctx, { id: me.id, name: me.name }, today);
  return out(doc, { id: o.id, name: String(o.name ?? "") });
}
