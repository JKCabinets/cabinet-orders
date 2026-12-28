import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { loadEstimate } from "@/lib/estimateServer";
import { parseEstimateRef } from "@/lib/estimateDoc";
import { costIds, costsOf } from "@/lib/design2020/record";

/**
 * PUT /api/estimates/JK-EST-1042[-R1]/costs { id, each_cents } (2026-12-24, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.47): the dealer cost of ONE of an item that no multiplier
 * prices -- a sink, a line typed by hand, a group's one amount. ⚠ AN ESTIMATES MANAGER'S.
 *
 * The estimate itself does not change: no price, no version, no PDF. So a sent or accepted one
 * takes a cost too, and nobody's hold on a draft is needed. `each_cents` null takes a cost
 * off: the item is missing its cost again, which is never $0.00.
 */
type Ctx = { params: Promise<{ ref: string }> };
const say = (status: number, error: string, message: string) => NextResponse.json({ error, message }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates("manager");
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:costs");
  if (limited) return limited;
  const ref = parseEstimateRef(decodeURIComponent((await ctx.params).ref));
  if (!ref) return say(404, "not_found", "That estimate is not there.");
  let body: { id?: unknown; each_cents?: unknown };
  try { body = await req.json(); } catch { return say(400, "bad_json", "That could not be read. Try again."); }
  const each = body.each_cents;
  if (!(each === null || (typeof each === "number" && Number.isSafeInteger(each) && each >= 0 && each <= 1_000_000_000))) return say(422, "each_cents", "Enter the dealer cost as an amount, such as 612.00.");
  const got = await loadEstimate(ref.number, ref.revision ?? "newest");
  if (got && "error" in got) return say(500, "unavailable", "The estimate could not be read, so nothing was saved. Try again.");
  if (!got || !got.rev || got.estimate.deleted_at) return say(404, "not_found", "That estimate is not there.");
  const ids = costIds(got.rev.doc);
  if (typeof body.id !== "string" || !ids.includes(body.id)) return say(409, "no_line", "That item is not on the saved estimate any more. Reload the page.");
  const { error } = await supabase.from("estimate_line_costs").insert({ number: ref.number, line_id: body.id, each_cents: each, by_id: auth.me.id, by_name: auth.me.name });
  if (error) return say(500, "not_saved", `Nothing was saved: ${error.message}. Try again.`);
  const costs = await costsOf(ref.number, ids);
  if (typeof costs.error === "string") return say(500, "unavailable", "It is saved, and the costs could not be read again. Reload the page.");
  return NextResponse.json({ ok: true, costs }, { headers: { "Cache-Control": "private, no-store" } });
}
