import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { estimatesMe } from "@/lib/estimateAccess";

/**
 * GET /api/estimates/access/me (2026-12-17, item 18 part 1a) -- the caller's
 * Estimates access, as the database holds it now: null, "estimates" or
 * "manager". The sidebar and a custom job's Estimates section show only when it
 * is set (lib/useEstimatesAccess); every estimates route checks it again itself.
 */
export async function GET() {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const me = await estimatesMe(auth.session);
  if ("error" in me) return NextResponse.json({ error: "access_unavailable" }, { status: 500 });
  return NextResponse.json({ access: me.access }, { headers: { "Cache-Control": "no-store" } });
}
