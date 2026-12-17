import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { ESTIMATES_ACCESS_VALUES } from "@/lib/estimateAccess";

/**
 * /api/estimates/access (2026-12-17, item 18 part 1a; §6.24 point 1) -- who may
 * use Estimates, set by an admin on the Team page.
 *
 * GET  every member's access (admin).
 * PUT  { id, access: null | "estimates" | "manager" } (admin), recorded in
 *      audit_log. It counts at the member's next request: the server reads it
 *      from the database every time, never from the session -- so nobody is
 *      signed out, and nothing else of theirs changes.
 *
 * Its own route, so the team routes and the store stay as they are.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:access");
  if (limited) return limited;
  const { data, error } = await supabase.from("team_members").select("id, name, active, estimates_access").order("name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ members: data ?? [] });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:access:put");
  if (limited) return limited;
  let body: { id?: unknown; access?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (typeof body.id !== "string" || !body.id || body.id.length > 120) return NextResponse.json({ error: "id required" }, { status: 422 });
  const access = body.access;
  if (!(access === null || (typeof access === "string" && (ESTIMATES_ACCESS_VALUES as readonly string[]).includes(access)))) {
    return NextResponse.json({ error: "access must be null, estimates or manager" }, { status: 422 });
  }
  const { data: before, error: readErr } = await supabase.from("team_members").select("id, username, estimates_access").eq("id", body.id).maybeSingle();
  if (readErr) return NextResponse.json({ error: readErr.message }, { status: 500 });
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data, error } = await supabase.from("team_members").update({ estimates_access: access }).eq("id", body.id).select("id, name, active, estimates_access");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if ((before.estimates_access ?? null) !== access) {
    try {
      await supabase.from("audit_log").insert({ event: "estimates_access_changed", username: auth.session.user.username,
        details: { target_id: body.id, target_username: before.username, from: before.estimates_access ?? null, to: access, changed_by: auth.session.user.username } });
    } catch { /* non-critical */ }
  }
  return NextResponse.json({ member: (data ?? [])[0] ?? null });
}
