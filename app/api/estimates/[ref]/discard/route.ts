import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { databaseRefusal, loadEstimate } from "@/lib/estimateServer";
import { isBlankDoc, parseEstimateRef } from "@/lib/estimateDoc";

/**
 * POST /api/estimates/JK-EST-1042/discard (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 1) -- the builder, on leaving an
 * estimate its maker opened with New and never touched, discards it (sent with
 * keepalive). Only such an estimate: its one revision a draft never saved since
 * it was made, by the caller, linked to no job, still blank. Its number is not
 * used again, and the trail says it was discarded. Anything else is kept.
 */
type Ctx = { params: Promise<{ ref: string }> };

export async function POST(_req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref || (ref.revision ?? 0) > 0) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const got = await loadEstimate(ref.number, "newest");
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || !got.rev || got.estimate.deleted_at) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (got.estimate.job_id || !isBlankDoc(got.rev.doc)) return databaseRefusal("not_blank");
  const { data, error } = await supabase.rpc("estimate_discard", { p_number: ref.number, p_by: auth.me.id, p_by_name: auth.me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string };
  if (!r.ok) return databaseRefusal(r.reason ?? "refused");
  return NextResponse.json({ ok: true, discarded: true });
}
