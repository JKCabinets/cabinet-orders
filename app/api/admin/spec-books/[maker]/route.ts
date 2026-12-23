import { NextRequest, NextResponse } from "next/server";
import { isPricing, pricingDoubts } from "@/lib/catalogPricing";
import { isMakerKey } from "@/lib/estimateMakers";
import { admin, bodyOf, fail, run } from "@/lib/specBooks/server";
import { supabase } from "@/lib/supabase";

/**
 * /api/admin/spec-books/[maker] (2026-12-22, item 22, Import A), admins only.
 * GET    its pricing, every version, and what was done, the latest first.
 * PUT    { base, pricing, confirmed } -- its multiplier, markup and surcharge, a new version. ⚠ A markup under 5%, or a multiplier of
 *        1 or more, is answered with the question (409 `confirm`) until `confirmed`.
 * PATCH  { label, active } -- an ADDED manufacturer's name, and whether it is on the list.
 */
type Ctx = { params: Promise<{ maker: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const me = await admin(req, 120, "read");
  if (me instanceof NextResponse) return me;
  const { maker } = await params;
  if (!isMakerKey(maker)) return fail(404, "not_found", "That manufacturer is not there.");
  const [p, e] = await Promise.all([
    supabase.from("catalog_pricing").select("version, multiplier_e4, markup_bp, surcharge_bp, saved_by_name, saved_at").eq("manufacturer", maker).order("version", { ascending: false }).limit(100),
    supabase.from("catalog_events").select("id, edition_id, event, detail, by_name, at").eq("manufacturer", maker).order("id", { ascending: false }).limit(300),
  ]);
  if (p.error || e.error) return fail(500, "unavailable", "Its history could not be read. Try again.");
  return NextResponse.json({ pricing: p.data ?? [], events: e.data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const me = await admin(req, 30, "pricing");
  if (me instanceof NextResponse) return me;
  const { maker } = await params, body = await bodyOf(req);
  if (!isMakerKey(maker) || !body || typeof body.base !== "number" || !Number.isInteger(body.base) || body.base < 0) return fail(422, "invalid", "The pricing could not be read.");
  if (!isPricing(body.pricing)) return fail(422, "pricing", "A multiplier over 0 and at most 10, a markup of 0% to 1,000%, and a surcharge of 0% to 100%.");
  const doubts = pricingDoubts(body.pricing);
  if (doubts.length && body.confirmed !== true) return fail(409, "confirm", doubts.join(" "), { doubts });
  const r = await run("catalog_pricing_save", { p_manufacturer: maker, p_base: body.base, p_multiplier_e4: body.pricing.multiplier_e4, p_markup_bp: body.pricing.markup_bp,
    p_surcharge_bp: body.pricing.surcharge_bp, p_by: me.id, p_by_name: me.name });
  return r instanceof NextResponse ? r : NextResponse.json({ ok: true, version: r.version });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const me = await admin(req, 30, "edit");
  if (me instanceof NextResponse) return me;
  const { maker } = await params, body = await bodyOf(req), label = typeof body?.label === "string" ? body.label.replace(/\s+/g, " ").trim() : "";
  if (!isMakerKey(maker) || !label || label.length > 80 || typeof body?.active !== "boolean") return fail(422, "label", "Enter the manufacturer's name, at most 80 characters.");
  const r = await run("catalog_manufacturer_edit", { p_key: maker, p_label: label, p_active: body.active, p_by: me.id, p_by_name: me.name });
  return r instanceof NextResponse ? r : NextResponse.json({ ok: true });
}
