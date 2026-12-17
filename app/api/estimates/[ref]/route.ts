import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { databaseRefusal, jobTrail, loadContext, loadEstimate, prepareDoc } from "@/lib/estimateServer";
import { estimateRef, parseEstimateRef, shownStatus } from "@/lib/estimateDoc";
import { arizonaToday, estimateTotals } from "@/lib/estimateMath";

/**
 * /api/estimates/JK-EST-1042[-R1] (2026-12-17, item 18 part 1a; §6.24 points 3-8).
 *
 * GET    the estimate: its revision (the latest unless named), its totals by
 *        lib/estimateMath, every revision, its trail, the settings it is built
 *        against, the team (Prepared by) and the caller's access.
 * PUT    a save -- { base_version, doc }: the version it started from and the
 *        caller's lease, both held by the database (estimate_save); refused, it
 *        says why, and a conflict returns the newer document ("load theirs").
 *        { release: true }: then the lease let go -- the builder's leaving, in
 *        ONE request, so the release can never land before the save.
 * PATCH  link to a custom job, or unlink -- { job: "CUS-1001" | null }.
 * DELETE a draft (a Manager's): its measuring credit let go; the number never
 *        comes back.
 *
 * ⚠ THE TOTALS ARE THE SERVER'S. The browser's are never read; lib/estimateServer
 * prepareDoc settles the document and works them out, and the database checks
 * they add up.
 */

type Ctx = { params: Promise<{ ref: string }> };

async function resolve(ctx: Ctx) {
  const { ref } = await ctx.params;
  return parseEstimateRef(decodeURIComponent(ref));
}
const notFound = () => NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
const gone = (e: { deleted_at: string | null; deleted_by_name: string | null }, number: number) =>
  NextResponse.json({ error: "deleted", message: `${estimateRef(number)} was deleted by ${e.deleted_by_name ?? "someone"}.`, deleted_at: e.deleted_at }, { status: 410 });

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 120, 60_000, "estimates:get");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  const got = await loadEstimate(ref.number, ref.revision > 0 ? ref.revision : null);
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got) return notFound();
  if (got.estimate.deleted_at) return gone(got.estimate, ref.number);
  if (!got.rev) return notFound();
  const rev = got.rev;
  const context = await loadContext(rev.doc.measuring.apply_credit ? rev.doc.measuring.booking_id : null);
  if ("error" in context) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
  const [events, team, job] = await Promise.all([
    supabase.from("estimate_events").select("revision, event, by_name, at, detail").eq("number", ref.number).order("id", { ascending: false }).limit(50),
    supabase.from("team_members").select("id, name, active").order("name"),
    got.estimate.job_id ? supabase.from("orders").select("id, name, type").eq("id", got.estimate.job_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  if (events.error || team.error || job.error) return NextResponse.json({ error: (events.error ?? team.error ?? job.error)!.message }, { status: 500 });
  const today = arizonaToday();
  return NextResponse.json({
    number: ref.number, ref: estimateRef(ref.number, rev.revision), revision: rev.revision,
    estimate: { job_id: got.estimate.job_id, job: job.data ? { id: job.data.id, name: job.data.name } : null, booking_id: got.estimate.booking_id,
      archived_at: got.estimate.archived_at, created_by_name: got.estimate.created_by_name, created_at: got.estimate.created_at },
    revisions: got.revisions.map((r) => ({ ...r, ref: estimateRef(ref.number, r.revision) })),
    rev: { status: shownStatus(rev.status, rev.doc.valid_until, today), stored_status: rev.status, version: rev.version, doc: rev.doc,
      totals: estimateTotals(rev.doc), saved_at: rev.saved_at, saved_by_name: rev.saved_by_name,
      lease: rev.lease_holder ? { holder: rev.lease_holder, holder_name: rev.lease_holder_name, since: rev.lease_since, until: rev.lease_until } : null },
    events: events.data ?? [],
    context: { settings: context.settings, rates: context.rates, promotions: context.promotions },
    team: (team.data ?? []).map((t) => ({ id: t.id, name: t.name, active: t.active })),
    me: { id: auth.me.id, name: auth.me.name, access: auth.me.access },
    today,
  });
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 120, 60_000, "estimates:save");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  let body: { base_version?: unknown; doc?: unknown; release?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) {
    return NextResponse.json({ error: "base_version required" }, { status: 422 });
  }
  const got = await loadEstimate(ref.number, ref.revision > 0 ? ref.revision : null);
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got) return notFound();
  if (got.estimate.deleted_at) return gone(got.estimate, ref.number);
  if (!got.rev) return notFound();
  const rev = got.rev;
  if (rev.status !== "draft") return databaseRefusal("not_draft", { status: rev.status });
  // Measured against the version the browser started from: a newer one is a
  // conflict before anything else (the database says the same, under its lock).
  if (rev.version !== body.base_version) {
    return databaseRefusal("conflict", { version: rev.version, saved_by_name: rev.saved_by_name, saved_at: rev.saved_at, doc: rev.doc });
  }
  const ready = await prepareDoc(body.doc, rev.doc, auth.me, ref.number);
  if (ready instanceof NextResponse) return ready;
  const { data, error } = await supabase.rpc("estimate_save", {
    p_number: ref.number, p_revision: rev.revision, p_base_version: body.base_version, p_doc: ready.doc, p_totals: ready.stored,
    p_by: auth.me.id, p_by_name: auth.me.name,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string; version?: number; saved_at?: string } & Record<string, unknown>;
  if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
  if (body.release === true) await supabase.rpc("estimate_release", { p_number: ref.number, p_revision: rev.revision, p_by: auth.me.id });
  return NextResponse.json({ version: r.version, saved_at: r.saved_at, doc: ready.doc, totals: ready.totals });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:link");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  let body: { job?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const job = body.job;
  if (job !== null && (typeof job !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(job))) return NextResponse.json({ error: "job (an id, or null) required" }, { status: 422 });
  if (job !== null) {
    const { data: o, error } = await supabase.from("orders").select("id, type").eq("id", job).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!o || o.type !== "custom") return NextResponse.json({ error: "no_job", message: "Estimates link to a custom job; that one is not." }, { status: 422 });
  }
  const { data, error } = await supabase.rpc("estimate_link", { p_number: ref.number, p_job: job, p_by: auth.me.id, p_by_name: auth.me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; changed?: boolean; reason?: string };
  if (!r.ok) return databaseRefusal(r.reason ?? "refused");
  if (r.changed && job) await jobTrail(job, `Estimate ${estimateRef(ref.number)} linked by ${auth.me.name}`);
  return NextResponse.json({ ok: true, changed: !!r.changed, job_id: job });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates("manager");
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 20, 60_000, "estimates:delete");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  const got = await loadEstimate(ref.number, ref.revision > 0 ? ref.revision : null);
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || !got.rev) return notFound();
  if (got.estimate.deleted_at) return gone(got.estimate, ref.number);
  const { data, error } = await supabase.rpc("estimate_delete_draft", { p_number: ref.number, p_revision: got.rev.revision, p_by: auth.me.id, p_by_name: auth.me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string; estimate_deleted?: boolean } & Record<string, unknown>;
  if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
  await jobTrail(got.estimate.job_id, `Estimate ${estimateRef(ref.number, got.rev.revision)} (a draft) deleted by ${auth.me.name}`);
  return NextResponse.json({ ok: true, estimate_deleted: !!r.estimate_deleted });
}
