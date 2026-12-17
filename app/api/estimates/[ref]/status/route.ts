import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import {
  PDF_BUCKET, databaseRefusal, jobTrail, loadContext, loadEstimate, pdfPath, prepareDoc, recordKindChange,
} from "@/lib/estimateServer";
import { estimateRef, parseEstimateRef } from "@/lib/estimateDoc";
import { addDays, arizonaToday, estimateTotals } from "@/lib/estimateMath";
import { beforeSending, sendingHeld } from "@/lib/estimateChecklist";
import { renderEstimatePdf } from "@/lib/estimatePdf";

/**
 * POST /api/estimates/JK-EST-1042/status (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 9) -- an estimate's status, by hand:
 *
 *   { action: "mark_sent", base_version }  the draft is SENT: its Before-sending
 *        checklist met (the same list the builder shows), its PDF made from the
 *        saved document, kept (bucket estimate-pdfs, by number and hash) and its
 *        sha256 recorded -- then the revision frozen (estimate_mark_sent; the
 *        database's trigger holds it). Refused after the file is kept, the file
 *        is removed again.
 *   { action: "approve" | "decline" | "undecide" }  the latest sent revision
 *        approved or declined -- or back to sent (a wrong click undone).
 *   { action: "archive" | "restore" }  hidden from the list until asked for.
 *   { action: "revise" }  the next revision, a draft (-R1): the latest sent one's
 *        document, today's date, Valid through from today, the settings as they
 *        are now; its measuring credit kept. The caller holds its lease.
 *
 * Estimates access. Sending by email from the OMS is 1c's.
 */
type Ctx = { params: Promise<{ ref: string }> };
const ACTIONS = ["mark_sent", "approve", "decline", "undecide", "archive", "restore", "revise"] as const;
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
  let body: { action?: unknown; base_version?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!(ACTIONS as readonly unknown[]).includes(body.action)) return NextResponse.json({ error: `action: one of ${ACTIONS.join(", ")}` }, { status: 422 });
  const action = body.action as Action;
  const me = auth.me;

  const got = await loadEstimate(ref.number, null);
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || !got.rev || got.estimate.deleted_at) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const latest = got.rev;
  if (ref.revision > 0 && ref.revision !== latest.revision && action !== "archive" && action !== "restore") {
    return databaseRefusal("not_latest");
  }
  const refText = estimateRef(ref.number, latest.revision);

  if (action === "mark_sent") {
    if (typeof body.base_version !== "number" || !Number.isInteger(body.base_version) || body.base_version < 1) {
      return NextResponse.json({ error: "base_version required" }, { status: 422 });
    }
    if (latest.status !== "draft") return databaseRefusal("not_draft", { status: latest.status });
    if (latest.version !== body.base_version) {
      return databaseRefusal("conflict", { version: latest.version, saved_by_name: latest.saved_by_name, saved_at: latest.saved_at });
    }
    const totals = estimateTotals(latest.doc);
    const items = beforeSending(latest.doc, totals, false);
    const held = sendingHeld(items);
    if (held) return NextResponse.json({ error: "not_ready", message: `Not marked sent: ${held}.`, checklist: items }, { status: 422 });
    let bytes: Buffer;
    try {
      bytes = await renderEstimatePdf({ doc: latest.doc, number: ref.number, revision: latest.revision, draft: false });
    } catch (e) {
      return NextResponse.json({ error: "pdf_failed", message: "The PDF could not be made, so nothing changed. Try again.", detail: e instanceof Error ? e.message.slice(0, 200) : "" }, { status: 500 });
    }
    const sha = createHash("sha256").update(bytes).digest("hex");
    const path = pdfPath(ref.number, latest.revision, sha);
    const up = await supabase.storage.from(PDF_BUCKET).upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (up.error) return NextResponse.json({ error: "pdf_unkept", message: "The PDF could not be kept, so nothing changed. Try again." }, { status: 500 });
    const { data, error } = await supabase.rpc("estimate_mark_sent", {
      p_number: ref.number, p_revision: latest.revision, p_base_version: body.base_version, p_by: me.id, p_by_name: me.name,
      p_pdf_path: path, p_pdf_sha256: sha, p_how: "marked",
    });
    const r = data as { ok: boolean; reason?: string; sent_at?: string } & Record<string, unknown> | null;
    if (error || !r || !r.ok) {
      await supabase.storage.from(PDF_BUCKET).remove([path]).then(() => {}, () => {});
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return databaseRefusal(r?.reason ?? "refused", r ?? {});
    }
    await jobTrail(got.estimate.job_id, `Estimate ${refText} marked sent by ${me.name}`);
    return NextResponse.json({ ok: true, status: "sent", sent_at: r.sent_at, pdf_sha256: sha });
  }

  if (action === "approve" || action === "decline" || action === "undecide") {
    const status = action === "approve" ? "approved" : action === "decline" ? "declined" : "sent";
    const { data, error } = await supabase.rpc("estimate_decide", { p_number: ref.number, p_revision: latest.revision, p_status: status, p_by: me.id, p_by_name: me.name });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const r = data as { ok: boolean; reason?: string; changed?: boolean };
    if (!r.ok) return databaseRefusal(r.reason ?? "refused");
    if (r.changed && action !== "undecide") await jobTrail(got.estimate.job_id, `Estimate ${refText} ${status} (${me.name})`);
    return NextResponse.json({ ok: true, status, changed: !!r.changed });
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
  const ctxNow = await loadContext(null);
  if ("error" in ctxNow) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
  const today = arizonaToday();
  const days = latest.doc.valid_days ?? ctxNow.settings.valid_days_default;
  const raw2 = { ...structuredClone(latest.doc), date: today, valid_days: days, valid_until: addDays(today, days), valid_note: "" };
  const ready = await prepareDoc(raw2, latest.doc, me, ref.number);
  if (ready instanceof NextResponse) return ready;
  const { data, error } = await supabase.rpc("estimate_revise", { p_number: ref.number, p_doc: ready.doc, p_totals: ready.stored, p_by: me.id, p_by_name: me.name });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = data as { ok: boolean; reason?: string; revision?: number; version?: number } & Record<string, unknown>;
  if (!r.ok) return databaseRefusal(r.reason ?? "refused", r);
  const newRef = estimateRef(ref.number, r.revision!);
  await recordKindChange(ref.number, r.revision!, latest.doc, ready.doc, me);
  await jobTrail(got.estimate.job_id, `Estimate ${newRef} (a revision of ${refText}) made by ${me.name}`);
  return NextResponse.json({ ok: true, ref: newRef, revision: r.revision, version: r.version }, { status: 201 });
}
