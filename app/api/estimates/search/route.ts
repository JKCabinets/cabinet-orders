import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { emailKey, estimatesOnJobs, ilikeExact, phoneKey } from "@/lib/estimateServer";
import { jobCustomer, jobRooms, parseEstimateRef } from "@/lib/estimateDoc";
import { arizonaDateOf } from "@/lib/estimateMath";
import { readCustomSpecs } from "@/lib/data";
import { readQuoteSubmission } from "@/lib/quoteSubmission";

/**
 * GET /api/estimates/search?q= (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 1) -- the builder's one search:
 * "Find a customer or job by name, phone, email or job number".
 *
 *   customers  from the OMS's own records -- Shopify purchases, measuring
 *              bookings, earlier estimates -- ONE entry per email, else phone,
 *              else name, with the latest details and where they were found;
 *   jobs       custom jobs (QUO-..., CST-...) by number, name, email or phone,
 *              with the address and the rooms they would bring -- and the
 *              estimate each has already (§6.43 point 5), but `except`, the one
 *              being linked.
 *
 * Read-only. At least two characters; at most eight customers and six jobs.
 */
type Found = { name: string; email: string; phone: string; address: string; at: string; source: string };

export async function GET(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 120, 60_000, "estimates:search");
  if (limited) return limited;
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 2) return NextResponse.json({ customers: [], jobs: [] });
  if (q.length > 100) return NextResponse.json({ error: "too long" }, { status: 422 });
  const like = `%${ilikeExact(q)}%`;
  const digits = q.replace(/\D/g, "");
  const phoneLike = digits.length >= 4 ? `%${digits.slice(-4)}%` : null;
  const phoneHit = (p: string | null | undefined) => digits.length >= 4 && String(p ?? "").replace(/\D/g, "").includes(digits);
  const text = q.toLowerCase();
  const textHit = (...vals: (string | null | undefined)[]) => vals.some((v) => String(v ?? "").toLowerCase().includes(text));

  const found: Found[] = [];
  const fail = (m: string) => NextResponse.json({ error: m }, { status: 500 });

  // Shopify purchases (orders of a project) and custom jobs share the orders table.
  type OrderRow = { id: string; type: string; name: string; customer_email: string; customer_phone: string; ship_to: string; project_id: string | null;
    created_at: string; archived: boolean; custom_specs: unknown; quote_submission: unknown; sku_items: unknown };
  const orders = new Map<string, OrderRow>();
  const ORDER_COLS = "id, type, name, customer_email, customer_phone, ship_to, project_id, created_at, archived, custom_specs, quote_submission, sku_items";
  for (const [col, pat] of [["name", like], ["customer_email", like], ["id", like], ...(phoneLike ? [["customer_phone", phoneLike]] : [])] as [string, string][]) {
    const { data, error } = await supabase.from("orders").select(ORDER_COLS).ilike(col, pat).order("created_at", { ascending: false }).limit(60);
    if (error) return fail(error.message);
    for (const o of (data ?? []) as OrderRow[]) orders.set(o.id, o);
  }
  const jobs = [];
  for (const o of orders.values()) {
    if (o.type === "custom") {
      const quote = readQuoteSubmission(o.quote_submission);
      const c = jobCustomer({ name: o.name, customer_phone: o.customer_phone, customer_email: o.customer_email, ship_to: o.ship_to, quote });
      if (!(textHit(o.id, o.name, c.name, c.email) || phoneHit(c.phone))) continue;
      const rooms = jobRooms({ specs: readCustomSpecs(o.custom_specs), quote });
      jobs.push({ id: o.id, name: o.name, customer: c.name, email: c.email, phone: c.phone, address: c.address, archived: !!o.archived,
        rooms: rooms.map((r) => r.name).filter(Boolean), lines: Array.isArray(o.sku_items) ? o.sku_items.length : 0, created_on: arizonaDateOf(o.created_at) });
      if (c.name || c.email || c.phone) found.push({ name: c.name, email: c.email, phone: c.phone, address: c.address, at: o.created_at, source: "Custom job" });
    } else if (o.project_id && (textHit(o.name, o.customer_email) || phoneHit(o.customer_phone))) {
      found.push({ name: o.name, email: o.customer_email, phone: o.customer_phone, address: o.ship_to, at: o.created_at, source: "Shopify purchase" });
    }
  }

  // Measuring bookings.
  type BookingRow = { customer_name: string; customer_email: string; customer_phone: string; service_address: string; booked_at: string };
  for (const [col, pat] of [["customer_name", like], ["customer_email", like], ...(phoneLike ? [["customer_phone", phoneLike]] : [])] as [string, string][]) {
    const { data, error } = await supabase.from("measuring_bookings").select("customer_name, customer_email, customer_phone, service_address, booked_at")
      .ilike(col, pat).order("booked_at", { ascending: false }).limit(40);
    if (error) return fail(error.message);
    for (const b of (data ?? []) as BookingRow[]) {
      if (textHit(b.customer_name, b.customer_email) || phoneHit(b.customer_phone)) {
        found.push({ name: b.customer_name, email: b.customer_email, phone: b.customer_phone, address: b.service_address, at: b.booked_at, source: "Measuring booking" });
      }
    }
  }

  // Earlier estimates (each revision's list columns; the address from its document).
  type RevRow = { number: number; customer_name: string; customer_email: string; customer_phone: string; saved_at: string; doc: { customer?: { address?: unknown } } };
  for (const [col, pat] of [["customer_name", like], ["customer_email", like], ...(phoneLike ? [["customer_phone", phoneLike]] : [])] as [string, string][]) {
    const { data, error } = await supabase.from("estimate_revisions").select("number, customer_name, customer_email, customer_phone, saved_at, doc")
      .ilike(col, pat).order("saved_at", { ascending: false }).limit(40);
    if (error) return fail(error.message);
    for (const r of (data ?? []) as RevRow[]) {
      if (textHit(r.customer_name, r.customer_email) || phoneHit(r.customer_phone)) {
        found.push({ name: r.customer_name, email: r.customer_email, phone: r.customer_phone, address: String(r.doc?.customer?.address ?? ""),
          at: r.saved_at, source: "Estimate" });
      }
    }
  }

  // One entry a customer: by email, else phone, else name; the latest details win, each blank filled from older.
  const byKey = new Map<string, { name: string; email: string; phone: string; address: string; last: string; sources: string[] }>();
  for (const f of found.sort((a, b) => (a.at < b.at ? 1 : -1))) {
    const key = emailKey(f.email) ? `e:${emailKey(f.email)}` : phoneKey(f.phone) ? `p:${phoneKey(f.phone)}` : f.name.trim() ? `n:${f.name.trim().toLowerCase()}` : "";
    if (!key) continue;
    const cur = byKey.get(key);
    if (!cur) { byKey.set(key, { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), address: f.address.trim(), last: arizonaDateOf(f.at), sources: [f.source] }); continue; }
    cur.name ||= f.name.trim(); cur.email ||= f.email.trim(); cur.phone ||= f.phone.trim(); cur.address ||= f.address.trim();
    if (!cur.sources.includes(f.source)) cur.sources.push(f.source);
  }
  const few = jobs.sort((a, b) => (a.created_on < b.created_on ? 1 : -1)).slice(0, 6);
  // The estimate each quote has already, but for the one being linked: asked about, never a second number.
  const own = parseEstimateRef(req.nextUrl.searchParams.get("except") ?? "")?.number ?? null;
  const there = await estimatesOnJobs(few.map((j) => j.id), auth.me, own);
  if ("error" in there) return fail(there.error);
  return NextResponse.json({
    customers: [...byKey.values()].slice(0, 8),
    jobs: few.map((j) => ({ ...j, existing: there.get(j.id) ?? null })),
  });
}
