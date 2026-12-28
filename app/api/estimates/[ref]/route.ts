import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import {
  JOB_ID_RE, acceptedOnline, customerSignals, databaseRefusal, estimatesOnJobs, jobImport, jobTrail, loadContext, loadEstimate, pdfFileName, prepareDoc, readReplace, recordKindChange,
  replaceEstimate, withImport,
} from "@/lib/estimateServer";
import { designsOf, estimatePath, estimateRef, isBlankDoc, parseEstimateRef, type EstimateDoc } from "@/lib/estimateDoc";
import { costIds, costsOf, designsFor, importsOf } from "@/lib/design2020/record";
import { arizonaToday, estimateTotals, type StoredTotals } from "@/lib/estimateMath";
import { beforeSending } from "@/lib/estimateChecklist";
import { shownStatusOf } from "@/lib/estimateStanding";
import { acceptedOther, replacedDraft } from "@/lib/estimateRevisions";
import { SEND_COLUMNS, notifyCanceled, type SendRow } from "@/lib/estimateSend";
import { datedEvents, linkUntil, mergeTimeline, type EstimateEvent } from "@/lib/estimateTimeline";

/**
 * /api/estimates/JK-EST-1042[-R1] (2026-12-17, item 18; part 1a, revised for
 * parts 1b and 1c -- SESSION-HANDOFF-2026-11-06.md §6.28 and §6.33).
 *
 * ⚠ -R0 names the Original; an address with NO revision (1d, §6.36 point 7) reads
 * what the customer has (GET), and saves or deletes the draft in progress.
 *
 * GET    the estimate: its revision in the document's
 *        version 4 (an older draft upgraded, nothing lost -- `stored_v` the version
 *        it is kept in), its totals and its
 *        Before-sending checklist by the shared libraries, every revision with
 *        its status as shown (Viewed, Changes requested, Expired, Outdated,
 *        Replaced -- read, never stored), its trail, the settings and the booking it is
 *        built against, the team (Prepared by), the caller's access, once sent
 *        its kept PDF -- and (1c) its emails and the customer's answers; (1d) each
 *        emailed link's state, the acceptance record, and the trail merged with
 *        what the dates say (lib/estimateTimeline): the newest 100, the rest at
 *        /history.
 * PUT    a save -- { base_version, doc }: the version it started from and the
 *        caller's lease, both held by the database (estimate_save); refused, it
 *        says why, and a conflict returns the newer document ("load theirs").
 *        { recheck_kind: true }: Shopify asked again whether the customer is a
 *        trade account (Check again). { release: true }: then the lease let go
 *        -- the builder's leaving, in ONE request, so the release can never land
 *        before the save.
 * PATCH  link to a custom job, or unlink -- { job: "CUS-1001" | null }; ⚠ an
 *        accepted estimate stays with its quote (1d); with
 *        { import: true, base_version, replace_customer? } the job's customer,
 *        rooms, finishes, booking and SKU lines are imported into the draft
 *        too (Link & import: §6.28 point 1), saved as one change.
 *        ⚠ ONE CUSTOM QUOTE, ONE NUMBER (§6.43 point 5): a quote that has an
 *        estimate is refused with it (409 job_has_estimate, `existing`), before
 *        anything is saved; then { replace: { number, seen, reason? } } makes this
 *        draft the NEXT REVISION of that number (`path` in the answer).
 * DELETE a draft (a Manager's): its measuring credit let go; the number never
 *        comes back.
 *
 * ⚠ THE TOTALS ARE THE SERVER'S. The browser's are never read; lib/estimateServer
 * prepareDoc settles the document and works them out, and the database checks
 * they add up.
 */

type Ctx = { params: Promise<{ ref: string }> };
/** The trail's newest entries, with the estimate; the rest on request (/history). */
const HISTORY_FIRST = 100;

const isError = (v: Record<string, number> | { error: string }): v is { error: string } => typeof v.error === "string";

async function resolve(ctx: Ctx) {
  const { ref } = await ctx.params;
  return parseEstimateRef(decodeURIComponent(ref));
}
const notFound = () => NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
/** An estimate that is no more: what became of it -- another number's revision, a blank left untouched, or deleted. */
async function gone(e: { deleted_at: string | null; deleted_by_name: string | null }, number: number): Promise<NextResponse> {
  const { data } = await supabase.from("estimate_events").select("event, by_name, detail").eq("number", number).in("event", ["discarded", "moved"]).order("id", { ascending: false }).limit(1);
  const last = data?.[0] as { event: string; by_name: string; detail: { into?: unknown; revision?: unknown } } | undefined;
  if (last?.event === "moved") {
    const into = Number(last.detail.into), revision = Number(last.detail.revision);
    return NextResponse.json({ error: "moved", message: `${estimateRef(number)} is ${estimateRef(into, revision)} now: ${last.by_name || "someone"} made it that estimate's next revision, and its own number is not used again.`,
      path: estimatePath(into, revision), ref: estimateRef(into, revision) }, { status: 410 });
  }
  // A blank New estimate its maker left untouched: said as such (§6.28 point 1).
  if (last) return NextResponse.json({ error: "discarded", message: `${estimateRef(number)} was a blank new estimate, discarded when ${last.by_name || "its maker"} left it untouched. Its number is not used again.` }, { status: 410 });
  return NextResponse.json({ error: "deleted", message: `${estimateRef(number)} was deleted by ${e.deleted_by_name ?? "someone"}.`, deleted_at: e.deleted_at }, { status: 410 });
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 120, 60_000, "estimates:get");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  const got = await loadEstimate(ref.number, ref.revision ?? "standing");
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got) return notFound();
  if (got.estimate.deleted_at) return gone(got.estimate, ref.number);
  if (!got.rev) return notFound();
  const rev = got.rev;
  const context = await loadContext(rev.doc.measuring.booking_id);
  if ("error" in context) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
  const [events, team, job, sends, answers, signals, designs, costs] = await Promise.all([
    supabase.from("estimate_events").select("revision, event, by_name, at, detail", { count: "exact" }).eq("number", ref.number).order("id", { ascending: false }).limit(HISTORY_FIRST),
    supabase.from("team_members").select("id, name, active").order("name"),
    got.estimate.job_id ? supabase.from("orders").select("id, name, type, stage").eq("id", got.estimate.job_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    supabase.from("estimate_sends").select(SEND_COLUMNS).eq("number", ref.number).order("id", { ascending: false }).limit(50),
    supabase.from("estimate_responses").select("id, revision, kind, name, message, at, hs_state, hs_last_error, amount_cents, valid_until, pdf_sha256, terms_version, terms_text, accepted_line, send_id, device, address").eq("number", ref.number).order("id", { ascending: false }).limit(50),
    customerSignals([ref.number]),
    importsOf(designsOf(rev.doc)),
    costsOf(ref.number, costIds(rev.doc)),
  ]);
  const failed = events.error ?? team.error ?? job.error ?? sends.error ?? answers.error;
  if (failed) return NextResponse.json({ error: failed.message }, { status: 500 });
  if ("error" in signals) return NextResponse.json({ error: signals.error }, { status: 500 });
  if ("error" in designs) return NextResponse.json({ error: designs.error }, { status: 500 });
  if (isError(costs)) return NextResponse.json({ error: costs.error }, { status: 500 });
  const today = arizonaToday();
  const now = new Date().toISOString();
  const totals = estimateTotals(rev.doc);
  const sent = (sends.data ?? []) as SendRow[];
  const dated = datedEvents(got.revisions, sent.map((x) => ({ revision: x.revision, to: x.to_email, sent_at: x.sent_at, revoked_at: x.revoked_at })), now);
  const more = (events.count ?? 0) > (events.data ?? []).length;
  // While earlier entries are left out, so are the dates before them.
  const oldest = more && events.data?.length ? new Date(String(events.data[events.data.length - 1].at)).toISOString() : "";
  const latest = got.revisions.length ? got.revisions[got.revisions.length - 1].revision : rev.revision;
  // ⚠ THE STATUS AS SHOWN (§6.33 point 7): read from the views, the answers, a later revision and the date.
  const lastIssued = Math.max(-1, ...got.revisions.filter((r) => r.status !== "draft").map((r) => r.revision));
  const shown = (r: { revision: number; status: string }, validUntil: string | null) => shownStatusOf({ status: r.status, valid_until: validUntil,
    viewed: signals.viewed.has(`${ref.number}:${r.revision}`), changes: signals.changes.has(`${ref.number}:${r.revision}`), later: r.revision < lastIssued,
    replaced: replacedDraft(r, got.revisions) }, today);
  return NextResponse.json({
    number: ref.number, ref: estimateRef(ref.number, rev.revision), path: estimatePath(ref.number, rev.revision), revision: rev.revision, latest_revision: latest,
    estimate: { job_id: got.estimate.job_id, job: job.data ? { id: job.data.id, name: job.data.name, stage: String(job.data.stage ?? "") } : null, booking_id: got.estimate.booking_id,
      archived_at: got.estimate.archived_at, created_by: got.estimate.created_by, created_by_name: got.estimate.created_by_name, created_at: got.estimate.created_at },
    revisions: got.revisions.map((r) => ({ ...r, ref: estimateRef(ref.number, r.revision), path: estimatePath(ref.number, r.revision),
      viewed_at: signals.viewed.get(`${ref.number}:${r.revision}`) ?? null,
      shown: shown(r, r.revision === rev.revision ? rev.doc.valid_until : r.valid_until) })),
    rev: { status: shown(rev, rev.doc.valid_until), stored_status: rev.status, stored_v: rev.stored_v, version: rev.version, doc: rev.doc,
      totals, checklist: beforeSending(rev.doc, totals, { forSend: false, linked: !!got.estimate.job_id }),
      saved_at: rev.saved_at, saved_by_name: rev.saved_by_name, sent_at: rev.sent_at, sent_by_name: rev.sent_by_name,
      decided_at: rev.decided_at, decided_by_name: rev.decided_by_name, online: acceptedOnline(rev),
      canceled_at: rev.canceled_at, canceled_by_name: rev.canceled_by_name, cancel_reason: rev.cancel_reason,
      pdf: rev.pdf_path ? { file: pdfFileName(ref.number, rev.revision), sha256: rev.pdf_sha256 } : null,
      blank: rev.status === "draft" && rev.revision === 0 && rev.version === 1 && got.revisions.length === 1 && !got.estimate.job_id
        && got.estimate.created_by === auth.me.id && isBlankDoc(rev.doc),
      lease: rev.lease_holder ? { holder: rev.lease_holder, holder_name: rev.lease_holder_name, since: rev.lease_since, until: rev.lease_until } : null },
    events: mergeTimeline((events.data ?? []) as EstimateEvent[], dated.filter((e) => e.at >= oldest)), events_more: more,
    // 1c: every email of the estimate, and the customer's answers.
    sends: sent.map((x) => ({ id: x.id, revision: x.revision, ref: estimateRef(ref.number, x.revision), to: x.to_email, cc: x.cc,
      state: x.state, attempts: x.attempts, last_error: x.last_error, created_at: x.created_at, sent_at: x.sent_at, by_name: x.by_name,
      conversation_url: x.conversation_url, new_conversation: x.new_conversation, hide_state: x.hide_state, hide_error: x.hide_error,
      // 1d: the link in it -- live until its 90th day, expired, or revoked.
      link: x.state !== "sent" || !x.sent_at ? null : { state: x.revoked_at ? "revoked" : linkUntil(x.sent_at) < today ? "expired" : "live", until: linkUntil(x.sent_at),
        revoked_at: x.revoked_at, revoked_by_name: x.revoked_by_name } })),
    answers: (answers.data ?? []).map((a) => ({ ...a, sent_to: a.kind === "accept" ? sent.find((x) => x.id === a.send_id)?.to_email ?? null : null })),
    viewed: Object.fromEntries(got.revisions.map((r) => [r.revision, signals.viewed.get(`${ref.number}:${r.revision}`) ?? null])),
    // §6.46: the 2020 designs its lines came from. ⚠ Their multiplier, markup and cost: an Estimates Manager's.
    designs: designsFor(designs, auth.me.access === "manager"),
    // §6.47: what a Manager typed an item costs, by its line. ⚠ The amounts are a Manager's; anyone else learns only that there is one.
    costs: Object.fromEntries(Object.entries(costs).map(([id, c]) => [id, auth.me.access === "manager" ? c : null])),
    context: { settings: context.settings, rates: context.rates, promotions: context.promotions, booking: context.booking, makers: context.makers },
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
  let body: { base_version?: unknown; doc?: unknown; release?: unknown; recheck_kind?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) {
    return NextResponse.json({ error: "base_version required" }, { status: 422 });
  }
  const got = await loadEstimate(ref.number, ref.revision ?? "newest");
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
  const ready = await prepareDoc(body.doc, rev.doc, auth.me, ref.number, body.recheck_kind === true);
  if (ready instanceof NextResponse) return ready;
  const { data, error } = await supabase.rpc("estimate_save", {
    p_number: ref.number, p_revision: rev.revision, p_base_version: body.base_version, p_doc: ready.doc, p_totals: ready.stored,
    p_by: auth.me.id, p_by_name: auth.me.name,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string; version?: number; saved_at?: string } & Record<string, unknown>;
  if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
  await recordKindChange(ref.number, rev.revision, rev.doc, ready.doc, auth.me);
  if (body.release === true) await supabase.rpc("estimate_release", { p_number: ref.number, p_revision: rev.revision, p_by: auth.me.id });
  return NextResponse.json({ version: r.version, saved_at: r.saved_at, doc: ready.doc, totals: ready.totals,
    checklist: beforeSending(ready.doc, ready.totals, { forSend: false, linked: !!got.estimate.job_id }) });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:link");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  let body: { job?: unknown; import?: unknown; base_version?: unknown; replace_customer?: unknown; replace?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const job = body.job;
  if (job !== null && (typeof job !== "string" || !JOB_ID_RE.test(job))) return NextResponse.json({ error: "job (an id, or null) required" }, { status: 422 });
  if (job !== null) {
    const { data: o, error } = await supabase.from("orders").select("id, type").eq("id", job).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!o || o.type !== "custom") return NextResponse.json({ error: "no_job", message: "Estimates link to a custom job; that one is not." }, { status: 422 });
  }

  // ⚠ One custom quote, one number (§6.43 point 5): asked BEFORE anything is saved.
  const ask = body.replace === undefined ? null : readReplace(body.replace);
  if (body.replace !== undefined && (!ask || job === null)) return NextResponse.json({ error: "replace (number, seen) and a job required" }, { status: 422 });
  if (job !== null && !ask) {
    const there = await estimatesOnJobs([job], auth.me, ref.number);
    if ("error" in there) return NextResponse.json({ error: there.error }, { status: 500 });
    const existing = there.get(job);
    if (existing) return databaseRefusal("job_has_estimate", { job, number: existing.number, existing });
  }
  if (ask && job !== null) {
    if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) {
      return NextResponse.json({ error: "base_version required" }, { status: 422 });
    }
    const got = await loadEstimate(ref.number, "newest");
    if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
    if (!got) return notFound();
    if (got.estimate.deleted_at) return gone(got.estimate, ref.number);
    if (!got.rev) return notFound();
    let made: { doc: EstimateDoc; stored: StoredTotals } | null = null;
    if (body.import === true) {
      // The quote's rooms with it: the document the database is given, so all of it happens or none.
      if (got.rev.status !== "draft") return databaseRefusal("replace_sent", { number: ref.number });
      if (got.rev.version !== body.base_version) {
        return databaseRefusal("conflict", { version: got.rev.version, saved_by_name: got.rev.saved_by_name, saved_at: got.rev.saved_at, doc: got.rev.doc });
      }
      const imp = await jobImport(job, arizonaToday());
      if (imp instanceof NextResponse) return imp;
      const ready = await prepareDoc(withImport(got.rev.doc, imp, body.replace_customer === true), got.rev.doc, auth.me, ref.number);
      if (ready instanceof NextResponse) return ready;
      made = { doc: ready.doc, stored: ready.stored };
    }
    const r = await replaceEstimate(ask, job, auth.me, { number: ref.number, base_version: body.base_version }, made);
    if (r instanceof NextResponse) return r;
    if (r.canceled !== null) await notifyCanceled({ number: r.number, revision: r.canceled, by: auth.me.name, reason: ask.reason, next: "copy" });
    return NextResponse.json({ ok: true, replaced: true, number: r.number, revision: r.revision, ref: estimateRef(r.number, r.revision), path: estimatePath(r.number, r.revision), job_id: job });
  }

  // Link & import: the job's details into the draft first, as one save.
  let saved: { version?: number; saved_at?: string; doc?: unknown; totals?: unknown } = {};
  if (body.import === true) {
    if (job === null) return NextResponse.json({ error: "import needs a job" }, { status: 422 });
    if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) {
      return NextResponse.json({ error: "base_version required" }, { status: 422 });
    }
    const got = await loadEstimate(ref.number, "newest");
    if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
    if (!got || !got.rev) return notFound();
    if (got.estimate.deleted_at) return gone(got.estimate, ref.number);
    // ⚠ Asked BEFORE the import is saved: the database refuses the link after it, and the draft would keep another job's rooms.
    const accepted = acceptedOther(got.revisions, -1);
    if (accepted && got.estimate.job_id && got.estimate.job_id !== job) {
      return databaseRefusal("accepted_linked", { number: ref.number, job: got.estimate.job_id, accepted: { revision: accepted.revision } });
    }
    const rev = got.rev;
    if (rev.status !== "draft") return databaseRefusal("not_draft", { status: rev.status });
    if (rev.version !== body.base_version) {
      return databaseRefusal("conflict", { version: rev.version, saved_by_name: rev.saved_by_name, saved_at: rev.saved_at, doc: rev.doc });
    }
    const imp = await jobImport(job, arizonaToday());
    if (imp instanceof NextResponse) return imp;
    const ready = await prepareDoc(withImport(rev.doc, imp, body.replace_customer === true), rev.doc, auth.me, ref.number);
    if (ready instanceof NextResponse) return ready;
    const { data, error } = await supabase.rpc("estimate_save", {
      p_number: ref.number, p_revision: rev.revision, p_base_version: body.base_version, p_doc: ready.doc, p_totals: ready.stored,
      p_by: auth.me.id, p_by_name: auth.me.name,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const r = data as { ok: boolean; reason?: string; version?: number; saved_at?: string } & Record<string, unknown>;
    if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
    saved = { version: r.version, saved_at: r.saved_at, doc: ready.doc, totals: ready.totals };
  }

  const { data, error } = await supabase.rpc("estimate_link", { p_number: ref.number, p_job: job, p_by: auth.me.id, p_by_name: auth.me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; changed?: boolean; reason?: string } & Record<string, unknown>;
  if (!r.ok) {
    // Someone linked another to the quote in between: that one, for the page to ask about.
    const there = r.reason === "job_has_estimate" && job ? await estimatesOnJobs([job], auth.me, ref.number) : null;
    return databaseRefusal(r.reason ?? "refused", { ...r, ...(there && !("error" in there) ? { existing: there.get(job!) ?? null } : {}) });
  }
  if (r.changed && job) await jobTrail(job, `Estimate ${estimateRef(ref.number)} linked by ${auth.me.name}`);
  return NextResponse.json({ ok: true, changed: !!r.changed, job_id: job, ...saved });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates("manager");
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 20, 60_000, "estimates:delete");
  if (limited) return limited;
  const ref = await resolve(ctx);
  if (!ref) return notFound();
  const got = await loadEstimate(ref.number, ref.revision ?? "newest");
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
