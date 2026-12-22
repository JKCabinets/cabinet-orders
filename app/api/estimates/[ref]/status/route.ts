import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import {
  databaseRefusal, dropPdf, jobTrail, keepPdf, loadContext, loadEstimate, prepareDoc, recordKindChange, type RevisionRow,
} from "@/lib/estimateServer";
import { estimatePath, estimateRef, parseEstimateRef } from "@/lib/estimateDoc";
import { acceptedOther, deciderName, draftOver, standingRevision } from "@/lib/estimateRevisions";
import { addDays, arizonaToday, estimateTotals } from "@/lib/estimateMath";
import { beforeSending, sendingHeld } from "@/lib/estimateChecklist";
import { notifyAccepted, notifyCanceled } from "@/lib/estimateSend";
import type { EstimatesMe } from "@/lib/estimateAccess";

/**
 * POST /api/estimates/JK-EST-1042/status (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 9; revised for 1c, §6.33) -- an
 * estimate's status, by hand:
 *
 *   { action: "mark_sent", base_version }  the draft is SENT: its Before-sending
 *        checklist met (the same list the builder shows -- from 1c, a custom
 *        quote linked), its PDF made from the saved document, kept (bucket
 *        estimate-pdfs, by number and hash) and its sha256 recorded -- then the
 *        revision frozen (estimate_mark_sent; the database's trigger holds it).
 *        Refused after the file is kept, the file is removed again.
 *        ⚠ Refused while another revision is accepted (1d, §6.36 R4).
 *   { action: "approve" | "decline" | "undecide", was? }  the latest SENT
 *        revision -- a draft in progress or not (1d) -- accepted (stored
 *        `approved`) or declined, or back to sent (a wrong click undone).
 *        Accepted: the database opens the job's follow-up (the 1c migration);
 *        Teams is told (lib/estimateSend). ⚠ ACCEPTED IS FINAL (§6.38 point 2):
 *        never declined; the customer's OWN acceptance undone by no one, a team
 *        member's own Mark accepted only back to sent. `was`:
 *        the status the page showed; changed meanwhile, nothing is done and
 *        it says what happened.
 *   { action: "cancel", reason, was?, copy? }  the latest SENT revision, whatever
 *        was decided on it, CANCELED (§6.38 point 2, §6.39 point 1): anyone with
 *        Estimates access, a reason required, never undone. Who accepted it and
 *        when are kept; the customer's link shows only its notice from that moment;
 *        the job's follow-up closes; Teams is told. `copy`: then the revised copy,
 *        as Revise -- or the draft already in progress (`path` in the answer).
 *   { action: "archive" | "restore" }  hidden from the list until asked for.
 *   { action: "revise" }  the next revision, a draft (-R1): the latest sent one's
 *        document, today's date, Valid through from today, the settings as they
 *        are now; its measuring credit kept. The caller holds its lease. ⚠ Refused
 *        while a revision is accepted: cancel it first.
 *
 * Estimates access. Sending by email is /api/estimates/[ref]/send (1c).
 */
type Ctx = { params: Promise<{ ref: string }> };
const ACTIONS = ["mark_sent", "approve", "decline", "undecide", "cancel", "archive", "restore", "revise"] as const;
type Action = (typeof ACTIONS)[number];

export const runtime = "nodejs";

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:status");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  let body: { action?: unknown; base_version?: unknown; was?: unknown; reason?: unknown; copy?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!(ACTIONS as readonly unknown[]).includes(body.action)) return NextResponse.json({ error: `action: one of ${ACTIONS.join(", ")}` }, { status: 422 });
  const action = body.action as Action;
  const me = auth.me;

  const got = await loadEstimate(ref.number, "newest");
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || !got.rev || got.estimate.deleted_at) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const latest = got.rev;
  const refText = estimateRef(ref.number, latest.revision);

  if (action === "mark_sent") {
    if (ref.revision !== null && ref.revision !== latest.revision) return databaseRefusal("not_latest");
    if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) {
      return NextResponse.json({ error: "base_version required" }, { status: 422 });
    }
    if (latest.status !== "draft") return databaseRefusal("not_draft", { status: latest.status });
    if (got.estimate.archived_at) return databaseRefusal("archived");
    // The hold, said before a PDF is made for nothing (the database refuses the same).
    const accepted = acceptedOther(got.revisions, latest.revision);
    if (accepted) return databaseRefusal("accepted_exists", { number: ref.number, accepted: { revision: accepted.revision } });
    if (latest.version !== body.base_version) {
      return databaseRefusal("conflict", { version: latest.version, saved_by_name: latest.saved_by_name, saved_at: latest.saved_at });
    }
    // ⚠ Sent as version 4, always: the stored version says how the customer is shown it (§6.38 point 6).
    if (latest.stored_v < 4) return databaseRefusal("old_document");
    const totals = estimateTotals(latest.doc);
    const items = beforeSending(latest.doc, totals, { forSend: false, linked: !!got.estimate.job_id });
    const held = sendingHeld(items);
    if (held) return NextResponse.json({ error: "not_ready", message: `Not marked sent: ${held}.`, checklist: items }, { status: 422 });
    const kept = await keepPdf(ref.number, latest.revision, latest.doc);
    if (kept instanceof NextResponse) return kept;
    const { data, error } = await supabase.rpc("estimate_mark_sent", {
      p_number: ref.number, p_revision: latest.revision, p_base_version: body.base_version, p_by: me.id, p_by_name: me.name,
      p_pdf_path: kept.path, p_pdf_sha256: kept.sha256, p_how: "marked",
    });
    const r = data as { ok: boolean; reason?: string; sent_at?: string } & Record<string, unknown> | null;
    if (error || !r || !r.ok) {
      await dropPdf(kept.path);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return databaseRefusal(r?.reason ?? "refused", r ?? {});
    }
    await jobTrail(got.estimate.job_id, `Estimate ${refText} marked sent by ${me.name}`);
    return NextResponse.json({ ok: true, status: "sent", sent_at: r.sent_at, pdf_sha256: kept.sha256 });
  }

  if (action === "approve" || action === "decline" || action === "undecide") {
    const status = action === "approve" ? "approved" : action === "decline" ? "declined" : "sent";
    // ⚠ WHAT THE CUSTOMER HAS, never the draft over it: the revision named, else the latest sent one.
    const standing = standingRevision(got.revisions);
    if (!standing || standing.status === "draft") return databaseRefusal("not_issued");
    const on = ref.revision === null ? standing : got.revisions.find((r) => r.revision === ref.revision);
    if (!on) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
    const onText = estimateRef(ref.number, on.revision);
    if (typeof body.was === "string" && body.was !== on.status) {
      const who = deciderName(on.decided_by_name) || "Someone";
      return NextResponse.json({ error: "changed", status: on.status, message: on.status === "approved" ? `${who} accepted ${onText} after you opened it, so nothing was changed.`
        : `${onText} is ${on.status} now, changed after you opened it, so nothing was done.` }, { status: 409 });
    }
    const { data, error } = await supabase.rpc("estimate_decide", { p_number: ref.number, p_revision: on.revision, p_status: status, p_by: me.id, p_by_name: me.name });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const r = data as { ok: boolean; reason?: string; changed?: boolean } & Record<string, unknown>;
    if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
    if (r.changed && on.status === "approved") {
      await jobTrail(got.estimate.job_id, `Estimate ${onText}'s acceptance undone (${me.name}): ${status === "sent" ? "back to sent" : "declined"}`);
    } else if (r.changed && action !== "undecide") await jobTrail(got.estimate.job_id, `Estimate ${onText} ${status === "approved" ? "accepted" : status} (${me.name})`);
    // ⚠ ACCEPTED BY HAND: the job's owner hears of it too (§6.33 point 8). The
    // follow-up itself is the database's, on the job's row.
    if (r.changed && action === "approve") await notifyAccepted({ number: ref.number, revision: on.revision, by: "staff", name: me.name });
    return NextResponse.json({ ok: true, status, changed: !!r.changed });
  }

  if (action === "cancel") {
    const standing = standingRevision(got.revisions);
    if (!standing || standing.status === "draft") return databaseRefusal("not_issued");
    const on = ref.revision === null ? standing : got.revisions.find((r) => r.revision === ref.revision);
    if (!on) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
    const reason = String(body.reason ?? "").trim().replace(/\s+/g, " ");
    if (!reason || reason.length > 500) return databaseRefusal("cancel_reason");
    const { data, error } = await supabase.rpc("estimate_cancel", { p_number: ref.number, p_revision: on.revision,
      p_was: typeof body.was === "string" ? body.was : null, p_reason: reason, p_by: me.id, p_by_name: me.name });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const r = data as { ok: boolean; reason?: string; job_id?: string | null; was?: string; status?: string; by?: string | null } & Record<string, unknown>;
    const onText = estimateRef(ref.number, on.revision);
    if (!r.ok) {
      if (r.reason === "changed") {
        return NextResponse.json({ error: "changed", status: r.status, message: r.status === "approved" ? `${deciderName(r.by ?? null) || "The customer"} accepted ${onText} after you opened it, so nothing was changed. Look again, then cancel it if it still should be.`
          : `${onText} changed after you opened it, so nothing was done.` }, { status: 409 });
      }
      return databaseRefusal(r.reason ?? "refused", r);
    }
    const draft = draftOver(got.revisions), copy = body.copy === true;
    await jobTrail(r.job_id ?? null, `Estimate ${onText} canceled by ${me.name}: ${reason}`);
    await notifyCanceled({ number: ref.number, revision: on.revision, by: me.name, reason, next: copy ? "copy" : "none" });
    if (!copy) return NextResponse.json({ ok: true, status: "canceled" });
    // The revised copy: the draft in progress, or the next revision made now. ⚠ The cancel stands whatever becomes of it.
    if (draft) return NextResponse.json({ ok: true, status: "canceled", path: estimatePath(ref.number, draft.revision), revision: draft.revision, copy: "existing" });
    const again = await loadEstimate(ref.number, "newest");
    if (!again || "error" in again || !again.rev) return NextResponse.json({ ok: true, status: "canceled", copy_error: "It is canceled; the revised copy could not be made. Press Make a revised copy." });
    const made = await revise(ref.number, again.rev, again.estimate.job_id, me);
    if (made instanceof NextResponse) {
      const b = await made.json().catch(() => null) as { message?: string } | null;
      return NextResponse.json({ ok: true, status: "canceled", copy_error: `It is canceled; the revised copy was not made: ${b?.message ?? "try Make a revised copy"}` });
    }
    return NextResponse.json({ ok: true, status: "canceled", path: made.path, revision: made.revision, copy: "made" });
  }

  if (action === "archive" || action === "restore") {
    const { data, error } = await supabase.rpc("estimate_archive", { p_number: ref.number, p_archive: action === "archive", p_by: me.id, p_by_name: me.name });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const r = data as { ok: boolean; reason?: string; changed?: boolean };
    if (!r.ok) return databaseRefusal(r.reason ?? "refused");
    return NextResponse.json({ ok: true, archived: action === "archive", changed: !!r.changed });
  }

  // Revise: the next revision, from the latest sent one.
  if (latest.status === "draft") return databaseRefusal("draft_exists", { revision: latest.revision });
  if (ref.revision !== null && ref.revision !== latest.revision) return databaseRefusal("not_latest");
  const held = acceptedOther(got.revisions, -1);
  if (held) return databaseRefusal("accepted_exists", { number: ref.number, accepted: { revision: held.revision } });
  const made = await revise(ref.number, latest, got.estimate.job_id, me);
  if (made instanceof NextResponse) return made;
  return NextResponse.json({ ok: true, ref: made.ref, path: made.path, revision: made.revision, version: made.version }, { status: 201 });
}

/**
 * ⚠ THE NEXT REVISION of the same number, a draft from `latest` -- Revise, and the
 * revised copy after a cancel (§6.38 point 3): the same custom quote and the one
 * claim of its measuring credit; today's date, a new Valid through, the settings
 * as they are now. Nothing decided on the revision before comes with it.
 */
async function revise(number: number, latest: RevisionRow, jobId: string | null, me: EstimatesMe): Promise<{ ref: string; path: string; revision: number; version: number } | NextResponse> {
  const ctxNow = await loadContext(null);
  if ("error" in ctxNow) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
  const today = arizonaToday();
  const days = latest.doc.valid_days ?? ctxNow.settings.valid_days_default;
  const raw2 = { ...structuredClone(latest.doc), date: today, valid_days: days, valid_until: addDays(today, days), valid_note: "" };
  const ready = await prepareDoc(raw2, latest.doc, me, number);
  if (ready instanceof NextResponse) return ready;
  const { data, error } = await supabase.rpc("estimate_revise", { p_number: number, p_doc: ready.doc, p_totals: ready.stored, p_by: me.id, p_by_name: me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string; revision?: number; version?: number } & Record<string, unknown>;
  if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
  const newRef = estimateRef(number, r.revision!);
  await recordKindChange(number, r.revision!, latest.doc, ready.doc, me);
  await jobTrail(jobId, `Estimate ${newRef} (a revision of ${estimateRef(number, latest.revision)}) made by ${me.name}`);
  return { ref: newRef, path: estimatePath(number, r.revision!), revision: r.revision!, version: r.version! };
}
