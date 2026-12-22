import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { databaseRefusal } from "@/lib/estimateServer";
import { parseEstimateRef } from "@/lib/estimateDoc";

/**
 * POST /api/estimates/JK-EST-1042/links { action: "revoke", send_id } (2026-12-22,
 * item 18 part 1d; SESSION-HANDOFF-2026-11-06.md §6.36 point 5) -- ⚠ REVOKE THE LINK
 * in one email, for an estimate sent to the wrong person. At once it answers as an
 * unknown link does -- the page, its PDF, Accept and messages alike -- confirming
 * nothing. Who and when are kept; it is never undone, and Send again makes a new
 * link. It does not recall the email (which carries no amount and no file), and does
 * not undo an acceptance already made through it: Cancel does that. Estimates access.
 */
type Ctx = { params: Promise<{ ref: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 20, 60_000, "estimates:links");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return databaseRefusal("not_found");
  let body: { action?: unknown; send_id?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const id = Number(body.send_id);
  if (body.action !== "revoke" || !Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'action "revoke" and send_id required' }, { status: 422 });
  const { data, error } = await supabase.rpc("estimate_link_revoke", { p_send: id, p_number: ref.number, p_by: auth.me.id, p_by_name: auth.me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string; changed?: boolean };
  if (!r.ok) return databaseRefusal(r.reason ?? "refused");
  return NextResponse.json({ ok: true, changed: !!r.changed });
}
