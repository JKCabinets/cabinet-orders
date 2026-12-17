/**
 * ⚠ WHO MAY USE ESTIMATES, READ FROM THE DATABASE ON EVERY REQUEST (2026-12-17,
 * item 18 part 1a; §6.24 point 1). `team_members.estimates_access`:
 *   NULL        none -- every member until an admin sets it;
 *   estimates   open, make, edit, preview, print, mark, revise, archive, link;
 *   manager     also delete a draft, a discount of its own, a changed
 *               catalogue price, retail or trade set by hand on a customer
 *               (1b), the promotion and tax settings (and cost and margin when
 *               they come).
 * Never from the session: a change on the Team page counts at the next request,
 * with no sign-out. A member made inactive has none.
 */
import { NextResponse } from "next/server";
import { requireAuth, type AuthSession } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

export type EstimatesAccess = "estimates" | "manager";
export const ESTIMATES_ACCESS_VALUES: readonly EstimatesAccess[] = ["estimates", "manager"];

export type EstimatesMe = { id: string; name: string; access: EstimatesAccess | null; isAdmin: boolean };

/** The caller's access, as the database holds it now. */
export async function estimatesMe(session: AuthSession): Promise<EstimatesMe | { error: string }> {
  const { data, error } = await supabase.from("team_members").select("name, active, estimates_access").eq("id", session.user.id).maybeSingle();
  if (error) return { error: error.message };
  const row = data as { name: string; active: boolean; estimates_access: string | null } | null;
  const access = row && row.active && (ESTIMATES_ACCESS_VALUES as readonly string[]).includes(row.estimates_access ?? "")
    ? (row.estimates_access as EstimatesAccess) : null;
  return { id: session.user.id, name: row?.name ?? session.user.name ?? session.user.username, access, isAdmin: session.user.role === "admin" };
}

/**
 * Signed in, and Estimates access at `level` or above -- or the response to
 * return: 401, 403 with words, or 500 when the access could not be read (a read
 * that fails is not "no access" and not "access": it is refused, saying so).
 */
export async function requireEstimates(level: EstimatesAccess = "estimates"): Promise<{ session: AuthSession; me: EstimatesMe & { access: EstimatesAccess } } | NextResponse> {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const me = await estimatesMe(auth.session);
  if ("error" in me) {
    return NextResponse.json({ error: "access_unavailable", message: "Could not read your Estimates access, so nothing was done. Try again." }, { status: 500 });
  }
  if (!me.access) {
    return NextResponse.json({ error: "no_access", message: "You do not have access to Estimates. An admin can give it on the Team page." }, { status: 403 });
  }
  if (level === "manager" && me.access !== "manager") {
    return NextResponse.json({ error: "manager_only", message: "Only an Estimates Manager can do that." }, { status: 403 });
  }
  return { session: auth.session, me: me as EstimatesMe & { access: EstimatesAccess } };
}
