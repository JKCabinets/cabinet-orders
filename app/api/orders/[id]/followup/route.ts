import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireOrderClaim, withClaimOverrideLog, type ClaimOverrideLog, rateLimitOr429 } from "@/lib/auth";
import { archivedReadOnly, archivedVia } from "@/lib/archived";
import { activityDate } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { estimateRef } from "@/lib/estimateDoc";

/**
 * POST /api/orders/[id]/followup (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 8) -- Done on a custom job's
 * accepted-estimate follow-up: kept, closed, with who (estimate_followup_done),
 * on the job's trail and the estimate's. A stage move closes it too -- the
 * database does that by itself.
 *
 * The job's own write rules: not archived, and yours -- or unclaimed -- unless
 * an admin, whose override reaches the trail (withClaimOverrideLog).
 */
export const POST = withClaimOverrideLog(async function POST(
  overrides: ClaimOverrideLog,
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "orders:followup");
  if (limited) return limited;
  const { id } = await params;
  const { data: order, error } = await supabase.from("orders").select("id, type, archived, project_id, estimate_followup").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!order || order.type !== "custom") return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const archived = archivedVia(order, null);
  if (archived) return archivedReadOnly(order, archived);
  const gate = await requireOrderClaim(id, auth.session, overrides, "Estimate follow-up closed");
  if (gate instanceof NextResponse) return gate;

  const who = auth.session.user.name ?? auth.session.user.username;
  const { data, error: e2 } = await supabase.rpc("estimate_followup_done", { p_job: id, p_by: auth.session.user.id, p_by_name: who });
  if (e2) return NextResponse.json({ error: e2.message }, { status: 500 });
  const r = data as { ok: boolean; changed?: boolean; reason?: string };
  if (!r.ok) {
    return NextResponse.json({ error: r.reason ?? "refused", message: r.reason === "no_followup" ? "There is no accepted estimate to review on this job." : "Not done." }, { status: 409 });
  }
  if (r.changed) {
    const f = order.estimate_followup as { number?: number; revision?: number } | null;
    const ref = f?.number ? ` (${estimateRef(Number(f.number), Number(f.revision ?? 0))})` : "";
    await supabase.from("order_activity").insert({ order_id: id, text: `Accepted estimate reviewed${ref}: follow-up done by ${who}`, time: activityDate() });
  }
  return NextResponse.json({ ok: true, changed: !!r.changed });
});
