import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { databaseRefusal, jobTrail, loadEstimate } from "@/lib/estimateServer";
import { estimateRef, parseEstimateRef } from "@/lib/estimateDoc";
import { makerName } from "@/lib/estimateMakers";
import { createCustomJob } from "@/lib/createCustomJob";

/**
 * POST /api/estimates/JK-EST-1042/job (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 4) -- "Create custom quote": a
 * CST- job made FROM THE ESTIMATE, through the same create path as Add Custom
 * Order (lib/createCustomJob):
 *   - its name, phone, email and address the estimate's customer's;
 *   - its rooms and their finishes as the job's specs -- each finish a style
 *     group (applies to, the manufacturer as chosen, door style, colour);
 *   - claimed by its creator, and LINKED to the estimate (estimate_link), on
 *     both trails.
 * Refused when the estimate is already linked, or has no customer's name.
 * Estimates access.
 */
type Ctx = { params: Promise<{ ref: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 10, 60_000, "estimates:job");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const got = await loadEstimate(ref.number, "newest");
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || !got.rev || got.estimate.deleted_at) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  if (got.estimate.job_id) return NextResponse.json({ error: "linked", message: `It is linked to ${got.estimate.job_id} already.` }, { status: 409 });
  const doc = got.rev.doc;
  const c = doc.customer;
  if (!c.name.trim()) return NextResponse.json({ error: "no_customer", message: "Add the customer's name first." }, { status: 422 });
  const me = auth.me;

  const { data: member } = await supabase.from("team_members").select("username, initials").eq("id", me.id).maybeSingle();
  const created = await createCustomJob({
    name: c.name, customer_phone: c.phone, customer_email: c.email.trim().toLowerCase(), ship_to: c.address,
    member: (member?.initials as string | undefined) || undefined,
    detail: `From estimate ${estimateRef(ref.number)}`,
    total_price: null,
  }, {
    createdBy: String(member?.username ?? auth.session.user.username),
    claimedBy: me.id,
    activityText: `Custom quote made from estimate ${estimateRef(ref.number)} by ${me.name}`,
    rooms: doc.rooms.map((r, i) => ({
      name: r.name.trim() || `Room ${i + 1}`,
      sets: r.finishes.map((f) => ({ name: f.applies_to.trim() || "Main cabinets", manufacturer: makerName(f.maker, f.maker_other),
        door_style: f.door_style, color: f.finish, notes: "" })),
    })),
  });
  if (!created.ok) return NextResponse.json({ error: "not_created", message: `The custom quote was not made: ${created.error}` }, { status: created.status });
  const jobId = String(created.order.id);

  const { data, error } = await supabase.rpc("estimate_link", { p_number: ref.number, p_job: jobId, p_by: me.id, p_by_name: me.name });
  const r = data as { ok: boolean; reason?: string } | null;
  if (error || !r?.ok) {
    // The quote exists; only the link failed -- said, so it can be linked by hand.
    if (error) return NextResponse.json({ error: "not_linked", message: `Custom quote ${jobId} was made but not linked: ${error.message}. Link it from the search.`, job_id: jobId }, { status: 500 });
    return databaseRefusal(r?.reason ?? "refused");
  }
  await jobTrail(jobId, `Estimate ${estimateRef(ref.number)} linked by ${me.name}`);
  return NextResponse.json({ ok: true, job_id: jobId, room_problems: created.roomProblems }, { status: 201 });
}
