import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { loadEstimate } from "@/lib/estimateServer";
import { parseEstimateRef } from "@/lib/estimateDoc";
import { datedEvents, mergeTimeline, type EstimateEvent } from "@/lib/estimateTimeline";

/**
 * GET /api/estimates/JK-EST-1042/history (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.36 point 8) -- the estimate's WHOLE activity,
 * every revision's: the stored trail and what the dates say (lib/estimateTimeline).
 * The builder shows the newest 100 with the estimate and asks this for the rest.
 * Estimates access.
 */
type Ctx = { params: Promise<{ ref: string }> };
const PAGE = 1000;

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:history");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const got = await loadEstimate(ref.number, "newest");
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || got.estimate.deleted_at) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const events: EstimateEvent[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await supabase.from("estimate_events").select("revision, event, by_name, at, detail").eq("number", ref.number)
      .order("id", { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    events.push(...((data ?? []) as EstimateEvent[]));
    if (!data || data.length < PAGE) break;
  }
  const { data: sends, error } = await supabase.from("estimate_sends").select("revision, to_email, sent_at, revoked_at").eq("number", ref.number).eq("state", "sent").limit(PAGE);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const dated = datedEvents(got.revisions, (sends ?? []).map((x) => ({ revision: Number(x.revision), to: String(x.to_email), sent_at: x.sent_at as string | null, revoked_at: x.revoked_at as string | null })),
    new Date().toISOString());
  return NextResponse.json({ events: mergeTimeline(events, dated) });
}
