import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { parseEstimateRef } from "@/lib/estimateDoc";

/**
 * /api/estimates/JK-EST-1042/lease (2026-12-17, item 18 part 1a; §6.24 point 5)
 * -- one editor at a time.
 *
 * POST   take or renew the edit lease, two minutes from the DATABASE's clock
 *        (estimate_lease; the builder renews every 30 s while open). Another's
 *        live lease: 409 with who and since when -- unless { take: true }
 *        (Take over: asked first in the builder, recorded on the trail, and the
 *        first editor's next save or renewal is told plainly).
 * DELETE let it go (leaving the page; sent with keepalive).
 */
type Ctx = { params: Promise<{ ref: string }> };

async function target(ctx: Ctx) {
  const { ref } = await ctx.params;
  return parseEstimateRef(decodeURIComponent(ref));
}
/** The revision named; else the newest -- the draft in progress, the only one a lease is for. */
async function revisionOf(number: number, revision: number | null): Promise<number | null | { error: string }> {
  if (revision !== null) return revision;
  const { data, error } = await supabase.from("estimate_revisions").select("revision").eq("number", number).order("revision", { ascending: false }).limit(1);
  if (error) return { error: error.message };
  return data && data.length ? Number(data[0].revision) : null;
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 120, 60_000, "estimates:lease");
  if (limited) return limited;
  const ref = await target(ctx);
  if (!ref) return NextResponse.json({ error: "not_found" }, { status: 404 });
  let body: { take?: unknown } = {};
  try { body = await req.json(); } catch { /* no body: renew */ }
  const rev = await revisionOf(ref.number, ref.revision);
  if (rev !== null && typeof rev === "object") return NextResponse.json({ error: rev.error }, { status: 500 });
  if (rev === null) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const { data, error } = await supabase.rpc("estimate_lease", { p_number: ref.number, p_revision: rev, p_by: auth.me.id, p_by_name: auth.me.name, p_take: body.take === true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string } & Record<string, unknown>;
  if (r.ok) return NextResponse.json(r);
  if (r.reason === "held") return NextResponse.json({ ...r, error: "held", message: `${r.holder_name ?? "Someone else"} is editing this.` }, { status: 409 });
  if (r.reason === "not_draft") return NextResponse.json({ ...r, error: "not_draft", message: "This revision is no longer a draft." }, { status: 409 });
  return NextResponse.json({ ...r, error: r.reason ?? "refused" }, { status: 404 });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const ref = await target(ctx);
  if (!ref) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const rev = await revisionOf(ref.number, ref.revision);
  if (rev !== null && typeof rev === "object") return NextResponse.json({ error: rev.error }, { status: 500 });
  if (rev === null) return NextResponse.json({ ok: true, released: false });
  const { data, error } = await supabase.rpc("estimate_release", { p_number: ref.number, p_revision: rev, p_by: auth.me.id });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
