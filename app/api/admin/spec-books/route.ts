import { NextRequest, NextResponse } from "next/server";
import { arizonaToday } from "@/lib/estimateMath";
import { makerKeyOf, makerOfText, MAKER_LABEL } from "@/lib/estimateMakers";
import { admin, bodyOf, fail, overview, refused, run } from "@/lib/specBooks/server";
import { supabase } from "@/lib/supabase";

/**
 * /api/admin/spec-books (2026-12-22, item 22, Import A), admins only.
 * GET   the manufacturers with the pricing each has now, their books and every edition, counted.
 * POST  { label } -- a manufacturer added to the list: at once in an estimate's Manufacturer list and in the offers' choices.
 */
export async function GET(req: NextRequest) {
  const me = await admin(req, 120, "read");
  if (me instanceof NextResponse) return me;
  const o = await overview(arizonaToday());
  if ("error" in o) return fail(500, "unavailable", "The manufacturers could not be read. Try again.");
  return NextResponse.json(o, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const me = await admin(req, 20, "add");
  if (me instanceof NextResponse) return me;
  const body = await bodyOf(req), label = typeof body?.label === "string" ? body.label.replace(/\s+/g, " ").trim() : "";
  if (!label || label.length > 80) return fail(422, "label", "Enter the manufacturer's name, at most 80 characters.");
  // ⚠ "Waypoint" is Waypoint Cabinetry: the list's own are known by their words, as a custom job's are.
  const known = makerOfText(label).maker;
  if (known && known !== "other") return refused({ reason: "there", label: MAKER_LABEL[known] });
  const base = makerKeyOf(label);
  if (!base || label.toLowerCase() === "other") return fail(422, "label", "A manufacturer's name has a letter in it.");
  // ⚠ The key is for good: "Red Mesa" and "Red-Mesa" would make the same one, so the next takes a number.
  const { data, error } = await supabase.from("manufacturers").select("key");
  if (error) return fail(500, "unavailable", "The manufacturers could not be read, so nothing was added. Try again.");
  const taken = new Set([...(data ?? []).map((m) => String(m.key)), "other"]);
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}_${i}`;
  const r = await run("catalog_manufacturer_add", { p_key: key, p_label: label, p_by: me.id, p_by_name: me.name });
  return r instanceof NextResponse ? r : NextResponse.json({ ok: true, key });
}
