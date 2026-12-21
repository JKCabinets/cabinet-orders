import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cronAuth";
import { supabase } from "@/lib/supabase";
import { helpScoutConfigured } from "@/lib/helpscout";
import { pushClaims, pushClaimNotes } from "@/lib/claimHelpScout";
import { pushQuotes } from "@/lib/quoteHelpScout";
import { deliverResponses, deliverSends, hideEarlier, stuckEstimates } from "@/lib/estimateSend";

/**
 * GET /api/cron/helpscout-sync -- every 15 minutes, from the box's crontab
 * through run-cron.sh, monitored by the healthchecks.io check `helpscout-sync`
 * (2026-10-05).
 *
 * The claims route sends each claim to Help Scout the moment it is recorded.
 * This sends whatever that did not: Help Scout was down, the container
 * restarted mid-send, a call timed out. Without it, a claim that missed Help
 * Scout would stay missing until someone noticed.
 *
 * ⚠ IT FAILS (500, so the check alarms) WHEN A HUMAN IS NEEDED, NOT ON EVERY
 * HICCUP. One failed attempt is retried quietly. A claim still unsent after
 * four attempts -- about an hour -- is named in the answer, with the reason
 * Help Scout gave. So is Help Scout not being configured at all.
 *
 * (2026-11-24, item 7a) Website quote requests too, after the claims and their
 * notes: the quote route sends each once its files are stored; this sends any
 * it did not, and names one still unsent after four attempts, the same way.
 *
 * (2026-12-19, item 18 part 1c) Estimates last: each email Send could not get
 * into Help Scout, each customer's answer from the estimate page, each earlier
 * email of an estimate to hide -- retried here, named after four attempts the
 * same way (lib/estimateSend). An email tried again is LOOKED FOR first, so it
 * is never sent twice.
 */

const ALARM_AFTER_ATTEMPTS = 4;

/**
 * ⚠ A STUCK NOTE IS NAMED BY WHAT IT IS (2026-10-20). The alarm said "the note
 * for "Shipped"" for every kind, so a stuck tracking-number note (2026-10-14)
 * read exactly like the stage note. The queue row knows its kind; say it.
 */
function noteName(s: { event?: string | null; to_stage?: string | null }): string {
  switch (s.event) {
    case "tracking": return `tracking-number note (at "${s.to_stage}")`;
    case "created":  return `"claim created" note`;
    case "closed":   return `"claim closed" note`;
    case "reopened": return `"claim reopened" note`;
    case "deleted":  return `"claim deleted" note`;
    default:         return `note for "${s.to_stage}"`;
  }
}

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!helpScoutConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Help Scout is not configured: HELPSCOUT_APP_ID, HELPSCOUT_APP_SECRET and HELPSCOUT_MAILBOX_ID must all be set. Claims and quote requests are kept, pending." },
      { status: 500 },
    );
  }

  const results = await pushClaims({ limit: 20 });
  // A claim's progress (Help Scout part 2, 2026-10-07): every queued note --
  // any a stage move or a promotion did not send at once.
  const notes = await pushClaimNotes();
  // ⚠ A FAILED READ IS NOT "NOTHING STUCK" (2026-10-20): its error was
  // ignored, so the alarm for stuck notes could not fire when it could not look.
  const { data: stuckNotes, error: notesErr } = await supabase
    .from("claim_helpscout_notes")
    .select("order_id, claim_ref, event, to_stage, attempts, last_error")
    .eq("state", "pending")
    .gte("attempts", ALARM_AFTER_ATTEMPTS);

  const { data: stuck, error } = await supabase
    .from("claim_submissions")
    .select("ref, helpscout_attempts, helpscout_last_error")
    .eq("helpscout_state", "pending")
    .gte("helpscout_attempts", ALARM_AFTER_ATTEMPTS);
  if (error) {
    return NextResponse.json({ ok: false, error: `could not read pending claims: ${error.message}` }, { status: 500 });
  }

  // Website quote requests (2026-11-24, item 7a), and those still unsent after
  // four attempts. A failed read is red, never "nothing stuck".
  const quotes = await pushQuotes({ limit: 20 });
  const { data: stuckQuotes, error: quotesErr } = await supabase
    .from("orders")
    .select("id, helpscout_attempts, helpscout_last_error")
    .eq("helpscout_state", "pending")
    .gte("helpscout_attempts", ALARM_AFTER_ATTEMPTS);

  // Estimates (2026-12-19, item 18 part 1c): the emails, the answers, the hides.
  const estimateSends = await deliverSends({ limit: 20 });
  const estimateAnswers = await deliverResponses({ limit: 20 });
  const estimateHides = await hideEarlier({ limit: 20 });
  const stuckEstimateWork = await stuckEstimates();

  const detail = {
    sent: results.filter((r) => r.sent).map((r) => r.ref),
    retrying: results.filter((r) => !r.sent).map((r) => ({ ref: r.ref, error: r.error })),
    notes_sent: notes.filter((n) => n.outcome === "sent").map((n) => `${n.order_id} -> ${n.to_stage}`),
    notes_retrying: notes.filter((n) => n.outcome === "failed").map((n) => ({ claim: n.order_id, error: n.error })),
    quotes_sent: quotes.filter((q) => q.sent).map((q) => q.ref),
    quotes_retrying: quotes.filter((q) => !q.sent).map((q) => ({ ref: q.ref, error: q.error })),
    estimate_emails_sent: estimateSends.filter((x) => x.state === "sent").map((x) => x.id),
    estimate_emails_retrying: estimateSends.filter((x) => x.state !== "sent").map((x) => ({ email: x.id, error: x.error })),
    estimate_answers_sent: estimateAnswers.filter((x) => x.ok).map((x) => x.id),
    estimate_answers_retrying: estimateAnswers.filter((x) => !x.ok).map((x) => ({ answer: x.id, error: x.error })),
    estimate_hides_done: estimateHides.filter((x) => x.ok).map((x) => x.id),
    estimate_hides_retrying: estimateHides.filter((x) => !x.ok).map((x) => ({ email: x.id, error: x.error })),
  };
  const problems = [
    ...(stuck ?? []).map((s) => `${s.ref}: not in Help Scout after ${s.helpscout_attempts} attempts. Last: ${s.helpscout_last_error ?? "no reason recorded"}`),
    ...(stuckNotes ?? []).map((s) => `${s.order_id ?? s.claim_ref}: the ${noteName(s)} not in Help Scout after ${s.attempts} attempts. Last: ${s.last_error ?? "no reason recorded"}`),
    ...(notesErr ? [`Could not read the Help Scout note queue, so stuck notes could not be checked: ${notesErr.message}`] : []),
    ...(stuckQuotes ?? []).map((s) => `${s.id}: not in Help Scout after ${s.helpscout_attempts} attempts. Last: ${s.helpscout_last_error ?? "no reason recorded"}`),
    ...(quotesErr ? [`Could not read the pending quote requests, so stuck ones could not be checked: ${quotesErr.message}`] : []),
    ...stuckEstimateWork,
  ];
  if (problems.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        problems,
        ...detail,
      },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true, ...detail });
}
