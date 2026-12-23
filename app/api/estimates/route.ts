import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import {
  JOB_ID_RE, acceptedOnline, customerSignals, databaseRefusal, estimatesOnJobs, jobImport, jobTrail, loadContext, loadEstimate, prepareDoc, readReplace, recordKindChange, replaceEstimate,
  withImport,
} from "@/lib/estimateServer";
import { blankDoc, duplicateDoc, estimatePath, estimateRef, parseEstimateRef, type EstimateDoc } from "@/lib/estimateDoc";
import { arizonaToday } from "@/lib/estimateMath";
import { shownStatusOf } from "@/lib/estimateStanding";
import { draftOver, replacedDraft, standingRevision } from "@/lib/estimateRevisions";
import { notifyCanceled } from "@/lib/estimateSend";

/**
 * /api/estimates (2026-12-17, item 18; part 1a, revised for parts 1b and 1c --
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 1 and §6.33 point 7).
 *
 * GET  the list -- ⚠ each estimate as the CUSTOMER HAS IT (1d, §6.36 point 7):
 *      its latest SENT revision (a draft only when nothing was sent) -- number,
 *      customer, date, Valid through, total, prepared by, status (Viewed,
 *      Changes requested and Expired read from the customer's views and answers
 *      and the date, never stored) -- with `draft`, the revision in progress
 *      over it, beside; last edited (either), sent; archived ones flagged,
 *      deleted and discarded ones left out.
 *      `?job=CUS-1001`: that job's estimates with EVERY revision -- its amount,
 *      status, when and to whom it was emailed, first viewed, who accepted or
 *      declined it and when, who canceled it, when and why (1d), and whether its
 *      PDF is kept. For the team only: nothing of it is the customer's. And
 *      `existing`: the one New estimate would replace (§6.43 point 5).
 * POST a new estimate, MADE AT ONCE (§6.28 point 1: "its number, today's date,
 *      Valid through the default 30 days; everything else blank"):
 *        { blank: true }          -- blank;
 *        { job: "CUS-1001" }      -- linked to the job and its customer, rooms,
 *                                    finishes, measuring booking and SKU lines
 *                                    imported (a job's New estimate). ⚠ ONE
 *                                    NUMBER FOR A QUOTE (§6.43 point 5): one that
 *                                    has an estimate is refused with it (409,
 *                                    `existing`); then { job, replace: { number,
 *                                    seen, reason? } } makes its next revision
 *                                    from the quote's rooms;
 *        { duplicate: "JK-EST-1042" } -- a copy: a new number, a draft, today's
 *                                    date, the measuring credit cleared, ⚠ no
 *                                    custom quote: linking it asks as any does;
 *        { doc, job? }            -- a document as sent (1a's first save, from a
 *                                    page opened before the 1b deploy).
 *      The caller holds its edit lease from the start.
 *
 * Estimates access (lib/estimateAccess), read from the database each request.
 */

const LIST_COLUMNS = "number, revision, status, total_cents, customer_name, customer_email, customer_phone, estimate_date, valid_until, prepared_by, saved_at, saved_by_name, sent_at, lease_holder_name, lease_until";
const PAGE = 1000;

type ListRow = { number: number; revision: number; status: string; total_cents: number; customer_name: string; customer_email: string; customer_phone: string;
  estimate_date: string | null; valid_until: string | null; prepared_by: string; saved_at: string; saved_by_name: string | null; sent_at: string | null };

type JobRow = ListRow & { decided_at: string | null; decided_by: string | null; decided_by_name: string | null;
  canceled_at: string | null; canceled_by_name: string | null; cancel_reason: string | null; pdf_path: string | null };

/** Every row, a page at a time (the API answers at most 1,000 a request). */
async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[] | { error: string }> {
  const out: T[] = [];
  for (let page = 0; page < 50; page++) {
    const { data, error } = await query(page * PAGE, page * PAGE + PAGE - 1);
    if (error) return { error: error.message };
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
  return out;
}

export async function GET(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:list");
  if (limited) return limited;
  const today = arizonaToday();
  const job = req.nextUrl.searchParams.get("job");

  if (job !== null) {
    if (!JOB_ID_RE.test(job)) return NextResponse.json({ error: "bad_job" }, { status: 422 });
    const { data: es, error } = await supabase.from("estimates").select("number").eq("job_id", job).is("deleted_at", null).order("number", { ascending: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const numbers = (es ?? []).map((e) => Number(e.number));
    if (numbers.length === 0) return NextResponse.json({ estimates: [], existing: null });
    const there = await estimatesOnJobs([job], auth.me);
    if ("error" in there) return NextResponse.json({ error: there.error }, { status: 500 });
    const [{ data: revs, error: rErr }, sends, signals] = await Promise.all([
      supabase.from("estimate_revisions").select(`${LIST_COLUMNS}, decided_at, decided_by, decided_by_name, canceled_at, canceled_by_name, cancel_reason, pdf_path`).in("number", numbers)
        .order("number", { ascending: false }).order("revision", { ascending: true }),
      supabase.from("estimate_sends").select("number, revision, to_email, sent_at").in("number", numbers).eq("state", "sent").order("id", { ascending: true }),
      customerSignals(numbers),
    ]);
    if (rErr || sends.error) return NextResponse.json({ error: (rErr ?? sends.error)!.message }, { status: 500 });
    if ("error" in signals) return NextResponse.json({ error: signals.error }, { status: 500 });
    const emailed = new Map<string, { to: string; at: string }>();
    for (const x of sends.data ?? []) emailed.set(`${x.number}:${x.revision}`, { to: String(x.to_email), at: String(x.sent_at) });
    const by = new Map<number, JobRow[]>();
    for (const r of (revs ?? []) as JobRow[]) by.set(r.number, [...(by.get(r.number) ?? []), r]);
    return NextResponse.json({ existing: there.get(job) ?? null, estimates: numbers.map((n) => {
      const list = by.get(n) ?? [];
      const lastIssued = Math.max(-1, ...list.filter((r) => r.status !== "draft").map((r) => r.revision));
      return { number: n, ref: estimateRef(n), revisions: list.map((r) => {
        const k = `${n}:${r.revision}`;
        return { revision: r.revision, ref: estimateRef(n, r.revision), path: estimatePath(n, r.revision),
          status: shownStatusOf({ status: r.status, valid_until: r.valid_until, viewed: signals.viewed.has(k), changes: signals.changes.has(k), later: r.revision < lastIssued,
            replaced: replacedDraft(r, list) }, today), prepared_by: r.prepared_by, saved_by_name: r.saved_by_name,
          total_cents: Number(r.total_cents), estimate_date: r.estimate_date, customer_name: r.customer_name, saved_at: r.saved_at,
          sent_at: r.sent_at, emailed_to: emailed.get(k)?.to ?? null, emailed_at: emailed.get(k)?.at ?? null, viewed_at: signals.viewed.get(k) ?? null,
          decided_at: r.decided_at, decided_by_name: r.decided_by_name, online: acceptedOnline(r),
          canceled_at: r.canceled_at, canceled_by_name: r.canceled_by_name, cancel_reason: r.cancel_reason, has_pdf: !!r.pdf_path };
      }) };
    }) });
  }

  const revs = await all<ListRow>((a, b) => supabase.from("estimate_revisions").select(LIST_COLUMNS).order("number", { ascending: false }).order("revision", { ascending: false }).range(a, b));
  if ("error" in revs) return NextResponse.json({ error: revs.error }, { status: 500 });
  const ests = await all<{ number: number; job_id: string | null; archived_at: string | null; deleted_at: string | null }>(
    (a, b) => supabase.from("estimates").select("number, job_id, archived_at, deleted_at").order("number", { ascending: false }).range(a, b));
  if ("error" in ests) return NextResponse.json({ error: ests.error }, { status: 500 });
  const meta = new Map(ests.map((e) => [Number(e.number), e]));
  const signals = await customerSignals(null);
  if ("error" in signals) return NextResponse.json({ error: signals.error }, { status: 500 });
  const byNumber = new Map<number, ListRow[]>();
  for (const r of revs) byNumber.set(r.number, [...(byNumber.get(r.number) ?? []), r]);
  const rows = [];
  for (const [number, list] of byNumber) {
    const e = meta.get(number);
    if (!e || e.deleted_at) continue;
    const r = standingRevision(list)!, d = draftOver(list), edited = d ?? r;
    const k = `${r.number}:${r.revision}`;
    rows.push({ number: r.number, ref: estimateRef(r.number, r.revision), path: estimatePath(r.number, r.revision), revision: r.revision,
      draft: d ? { revision: d.revision, ref: estimateRef(d.number, d.revision), path: estimatePath(d.number, d.revision), total_cents: Number(d.total_cents) } : null,
      status: shownStatusOf({ status: r.status, valid_until: r.valid_until, viewed: signals.viewed.has(k), changes: signals.changes.has(k) }, today),
      customer_name: r.customer_name, customer_email: r.customer_email, customer_phone: r.customer_phone, estimate_date: r.estimate_date,
      valid_until: r.valid_until, total_cents: Number(r.total_cents), prepared_by: r.prepared_by, saved_at: edited.saved_at, saved_by_name: edited.saved_by_name,
      sent_at: r.sent_at, job_id: e.job_id, archived: !!e.archived_at });
  }
  return NextResponse.json({ estimates: rows, me: { access: auth.me.access } });
}

export async function POST(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:create");
  if (limited) return limited;
  let body: { blank?: unknown; doc?: unknown; job?: unknown; duplicate?: unknown; replace?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const me = auth.me;
  const today = arizonaToday();

  // ⚠ One custom quote, one number (§6.43 point 5): asked before anything is made (the database holds it too).
  const ask = body.replace === undefined ? null : readReplace(body.replace);
  if (body.replace !== undefined && (!ask || typeof body.job !== "string")) return NextResponse.json({ error: "replace (number, seen) and a job required" }, { status: 422 });
  if (typeof body.job === "string" && !ask) {
    const there = await estimatesOnJobs([body.job], me);
    if ("error" in there) return NextResponse.json({ error: there.error }, { status: 500 });
    const existing = there.get(body.job);
    if (existing) return databaseRefusal("job_has_estimate", { job: body.job, number: existing.number, existing });
  }

  let raw: unknown, prev: EstimateDoc | null = null, job: string | null = null, detail: Record<string, unknown> = {};
  if (body.duplicate !== undefined) {
    const ref = typeof body.duplicate === "string" ? parseEstimateRef(body.duplicate) : null;
    if (!ref) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
    const src = await loadEstimate(ref.number, ref.revision ?? "standing");
    if (src && "error" in src) return NextResponse.json({ error: src.error }, { status: 500 });
    if (!src || !src.rev || src.estimate.deleted_at) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
    const ctx = await loadContext(null);
    if ("error" in ctx) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
    raw = duplicateDoc(src.rev.doc, ctx, today);
    prev = src.rev.doc;
    detail = { duplicated_from: estimateRef(ref.number, src.rev.revision) };
  } else if (body.doc !== undefined) {
    // 1a's first save, from a page opened before the deploy: its document, as sent.
    raw = body.doc;
    if (body.job !== undefined && body.job !== null) {
      if (typeof body.job !== "string") return NextResponse.json({ error: "no_job", message: "That job is not there." }, { status: 422 });
      const imp = await jobImport(body.job, today);
      if (imp instanceof NextResponse) return imp;
      job = imp.job.id;
      detail = { from: "job" };
    }
  } else if (body.job !== undefined) {
    if (typeof body.job !== "string") return NextResponse.json({ error: "no_job", message: "That job is not there." }, { status: 422 });
    const ctx = await loadContext(null);
    if ("error" in ctx) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
    const imp = await jobImport(body.job, today);
    if (imp instanceof NextResponse) return imp;
    raw = withImport(blankDoc(ctx, today), imp, true);
    job = imp.job.id;
    detail = { from: "job", imported: { rooms: imp.rooms.length, booking: imp.booking ? imp.booking.order_ref : null } };
  } else if (body.blank === true) {
    const ctx = await loadContext(null);
    if ("error" in ctx) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
    raw = blankDoc(ctx, today);
    detail = { blank: true };
  } else {
    return NextResponse.json({ error: "One of blank, job, duplicate or doc." }, { status: 422 });
  }

  const ready = await prepareDoc(raw, prev, me, ask?.number ?? null);
  if (ready instanceof NextResponse) return ready;
  if (ask && job) {
    const r = await replaceEstimate(ask, job, me, null, { doc: ready.doc, stored: ready.stored });
    if (r instanceof NextResponse) return r;
    if (r.canceled !== null) await notifyCanceled({ number: r.number, revision: r.canceled, by: me.name, reason: ask.reason, next: "copy" });
    return NextResponse.json({ number: r.number, ref: estimateRef(r.number, r.revision), path: estimatePath(r.number, r.revision), version: 1, replaced: true, doc: ready.doc, totals: ready.totals }, { status: 201 });
  }
  const { data, error } = await supabase.rpc("estimate_create", {
    p_doc: ready.doc, p_totals: ready.stored, p_by: me.id, p_by_name: me.name, p_job: job, p_detail: detail,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; number?: number; version?: number; reason?: string; problem?: string };
  if (!r.ok) return databaseRefusal(r.reason ?? "refused", r as Record<string, unknown>);
  const ref = estimateRef(r.number!);
  await recordKindChange(r.number!, 0, prev, ready.doc, me);
  if (!detail.blank) await jobTrail(job, `Estimate ${ref} made by ${me.name}${detail.duplicated_from ? ` (a copy of ${detail.duplicated_from})` : ""}`);
  return NextResponse.json({ number: r.number, ref, path: estimatePath(r.number!, 0), version: r.version, doc: ready.doc, totals: ready.totals }, { status: 201 });
}
