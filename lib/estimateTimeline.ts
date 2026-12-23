/**
 * ⚠ AN ESTIMATE'S ACTIVITY, WHOLE AND IN WORDS (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.36 point 8; Garrett: "a complete activity
 * timeline for each estimate"). One list per estimate: the trail the database keeps
 * (estimate_events, append-only) -- and three entries READ FROM THE DATES, never
 * stored, shown in their place:
 *   expired       the day after Valid through, while a sent revision is unanswered;
 *   superseded    when a later revision was sent over one that was not accepted;
 *   link_expired  day 91 of each emailed link, unless it was revoked before.
 * Each line: when (Arizona), who -- a team member, the customer as typed, or the
 * system -- what, and which revision. Pure: the routes and the screen share it.
 */
import { addDays, arizonaDateOf, money } from "@/lib/estimateMath";
import { deciderName, revisionName } from "@/lib/estimateRevisions";
import { estimateRef } from "@/lib/estimateDoc";

export type EstimateEvent = { revision: number | null; event: string; by_name: string; at: string; detail: Record<string, unknown> };
/** A link works for 90 days from the day it was emailed (the database's estimate_link_open, the same). */
export const LINK_DAYS = 90;
/** The last day a link works, Arizona's. */
export const linkUntil = (sentAt: string): string => addDays(arizonaDateOf(sentAt), LINK_DAYS);

export interface TimelineRevision { revision: number; status: string; valid_until: string | null; sent_at: string | null; decided_at: string | null; canceled_at: string | null }
export interface TimelineSend { revision: number; to: string; sent_at: string | null; revoked_at: string | null }
/** The start of a day in Arizona, as an instant. */
const dayStart = (ymd: string) => `${ymd}T07:00:00.000Z`;

/** What the dates alone say has happened, up to `now`. */
export function datedEvents(revisions: readonly TimelineRevision[], sends: readonly TimelineSend[], now: string): EstimateEvent[] {
  const out: EstimateEvent[] = [];
  const add = (at: string, revision: number, event: string, detail: Record<string, unknown> = {}) => { if (at <= now) out.push({ revision, event, by_name: "", at, detail }); };
  const issued = revisions.filter((r) => r.status !== "draft" && r.sent_at).sort((a, b) => a.revision - b.revision);
  for (const [i, r] of issued.entries()) {
    const next = issued[i + 1] ?? null;
    if (r.valid_until) {
      const at = dayStart(addDays(r.valid_until, 1));
      const ended = [r.decided_at, r.canceled_at, next?.sent_at ?? null].filter((x): x is string => !!x).map((x) => new Date(x).toISOString()).sort()[0] ?? null;
      if (!ended || ended > at) add(at, r.revision, "expired", { valid_until: r.valid_until });
    }
    if (next?.sent_at && r.status !== "canceled") add(new Date(next.sent_at).toISOString(), r.revision, "superseded", { by: next.revision });
  }
  for (const s of sends) {
    if (!s.sent_at) continue;
    const at = dayStart(addDays(linkUntil(s.sent_at), 1));
    if (!s.revoked_at || new Date(s.revoked_at).toISOString() > at) add(at, s.revision, "link_expired", { to: s.to });
  }
  return out;
}
/** The trail and the dated entries together, the newest first; at one moment, the stored entry last (it is what happened). */
export function mergeTimeline(stored: readonly EstimateEvent[], dated: readonly EstimateEvent[]): EstimateEvent[] {
  return [...stored.map((e, i) => ({ e, i, s: 0 })), ...dated.map((e, i) => ({ e, i, s: 1 }))]
    .sort((a, b) => { const x = new Date(a.e.at).getTime(), y = new Date(b.e.at).getTime(); return y - x || b.s - a.s || a.i - b.i; })
    .map((x) => x.e);
}

const rev = (e: EstimateEvent) => (e.revision ? ` (R${e.revision})` : "");
/** An acceptance undone, and whose it was: ", undoing Jordan Ellis's online acceptance". */
const undone = (d: Record<string, unknown>) => (d.was === "approved" ? `, undoing ${d.was_by ? `${deciderName(String(d.was_by))}\u2019s` : "its"} ${d.was_online ? "online " : ""}acceptance` : "");
const amount = (d: Record<string, unknown>) => (typeof d.total_cents === "number" ? money(d.total_cents) : "");
const designPrice = (d: Record<string, unknown>) => `${typeof d.was_cents === "number" && d.was_cents !== d.price_cents ? `${money(d.was_cents)} to ` : ""}${money(Number(d.price_cents ?? 0))}`;
/** A person's words, ended as a sentence. */
const ended = (t: string) => (!t || /[.!?]$/.test(t) ? t : `${t}.`);
const quoted = (d: Record<string, unknown>) => `\u201C${String(d.message ?? "")}\u201D`;

/** An event in words: "Garrett applied the measuring credit." */
export function eventWords(e: EstimateEvent, number?: number): string {
  const who = e.by_name || "Someone";
  const d = e.detail ?? {};
  switch (e.event) {
    case "made": return d.duplicated_from ? `${who} made it, a copy of ${String(d.duplicated_from)}.` : d.job ? `${who} made it from ${String(d.job)}.` : `${who} made it.`;
    case "discarded": return `${who} left it untouched: discarded.`;
    case "taken_over": return `${who} took over editing${d.from ? ` from ${String(d.from)}` : ""}.`;
    case "linked": return `${who} linked job ${String(d.job ?? "")}.`;
    case "unlinked": return `${who} unlinked job ${String(d.was ?? "")}.`;
    case "credit_applied": return `${who} applied the measuring credit${rev(e)}.`;
    case "credit_removed": return `${who} took the measuring credit off${rev(e)}.`;
    case "sent": return `${who} ${d.how === "emailed" ? "sent it by email" : "marked it sent"}${rev(e)}${amount(d) ? `, ${amount(d)}` : ""}.`;
    case "approved": return `${who} marked it accepted${rev(e)}${amount(d) ? `, ${amount(d)}` : ""}. The customer was shown no terms.`;
    case "declined": return `${who} marked it declined${rev(e)}${undone(d)}.`;
    case "undecided": return `${who} put it back to sent${rev(e)}${undone(d)}.`;
    case "canceled": return `${who} canceled it${rev(e)}: ${ended(String(d.reason ?? ""))}${d.accepted_by ? ` ${deciderName(String(d.accepted_by))}\u2019s acceptance${amount(d) ? ` of ${amount(d)}` : ""} is kept.` : ""}`;
    case "archived": return `${who} archived it.`;
    case "restored": return `${who} restored it.`;
    // One number for each custom quote (§6.43 point 5).
    case "replaced": {
      const from = typeof d.estimate === "number" ? estimateRef(d.estimate) : d.job ? `${String(d.job)}\u2019s rooms` : "a new estimate";
      const over = typeof d.from === "number" ? `, replacing ${d.from === 0 ? "the Original" : `R${d.from}`}${d.from_status === "draft" ? " (never sent)" : ""}` : "";
      return `${who} made R${e.revision ?? ""} from ${from}${over}.`;
    }
    case "moved": return `${who} made it ${typeof d.into === "number" ? estimateRef(d.into, Number(d.revision ?? 0)) : "another estimate\u2019s next revision"}: its own number is not used again.`;
    // A design from 2020 (§6.46): what the customer pays for its lines.
    case "design_imported": return `${who} imported ${String(d.file ?? "a 2020 design")}${rev(e)}: ${designPrice(d)}.`;
    case "design_revised": return `${who} replaced the 2020 lines with ${String(d.file ?? "a revised design")}${rev(e)}: ${designPrice(d)}.`;
    case "design_recalculated": return `${who} recalculated the prices of ${String(d.file ?? "a 2020 design")}${rev(e)}: ${designPrice(d)}.`;
    case "revised": return `${who} made revision R${e.revision ?? ""}${typeof d.from === "number" ? ` from ${d.from === 0 ? "the Original" : `R${d.from}`}` : ""}.`;
    case "kind_set": return `${who} set the customer as ${d.trade ? `a trade account${d.tier_name ? ` (${String(d.tier_name)})` : ""}` : "retail"}: ${String(d.reason ?? "")}.`;
    case "kind_cleared": return `${who} returned retail or trade to Shopify's answer.`;
    case "draft_deleted": return `${who} deleted a draft${rev(e)}.${typeof d.back_to === "number" ? ` ${revisionName(d.back_to)} is the draft again.` : ""}`;
    case "deleted": return `${who} deleted it.`;
    // Email, the customer's page, the follow-up.
    case "email_queued": return `${who} sent it to ${String(d.to ?? "the customer")}${Array.isArray(d.cc) && d.cc.length ? ` (cc ${(d.cc as unknown[]).map(String).join(", ")})` : ""}${rev(e)}; emailing through Help Scout.`;
    case "emailed": return `Emailed to ${String(d.to ?? "the customer")} through Help Scout${d.new_conversation ? ", a new conversation" : ""}${rev(e)}.`;
    case "email_failed": return `Not emailed yet${rev(e)}: ${String(d.error ?? "Help Scout did not take it")}. It is retried.`;
    case "email_stopped": return `The email to ${String(d.to ?? "the customer")}${rev(e)} had not gone out, and never will: ${d.why === "canceled" ? "it was canceled" : "a newer revision was sent"} first.`;
    case "email_hidden": return `An earlier email${rev(e)} was hidden from the conversation's quoted history.`;
    case "link_revoked": return `${who} revoked the link emailed to ${String(d.to ?? "the customer")}${rev(e)}.`;
    case "viewed": return `The customer viewed it${rev(e)}.`;
    case "downloaded": return `The customer downloaded its PDF${rev(e)}.`;
    case "accepted": return `${who} accepted it online${rev(e)}${amount(d) ? `, ${amount(d)}` : ""}.`;
    case "question": return `${who} asked a question${rev(e)}: ${quoted(d)}`;
    case "changes_requested": return `${who} requested changes${rev(e)}: ${quoted(d)}`;
    case "pricing_requested": return `${who} asked for updated pricing${rev(e)}: ${quoted(d)}`;
    case "followup_done": return who.startsWith("Moved to ") ? `The follow-up closed: the job ${who.replace(/^Moved/, "moved")}.` : `${who} closed the follow-up.`;
    case "job_stage": {
      const what = number === undefined ? revisionName(e.revision ?? 0) : estimateRef(number, e.revision ?? 0), ordered = d.to === "Ordered";
      return `The custom quote ${String(d.job ?? "")} moved to ${String(d.to ?? "")}${ordered ? `, ordered from ${what}` : `, with ${what} accepted`}${amount(d) ? `, ${amount(d)}` : ""}.`;
    }
    // Read from the dates.
    case "expired": return `Its pricing expired${rev(e)}.`;
    case "superseded": return `${typeof d.by === "number" ? `R${d.by}` : "A later revision"} was sent, so ${revisionName(e.revision ?? 0)} is outdated.`;
    case "link_expired": return `The link emailed to ${String(d.to ?? "the customer")}${rev(e)} stopped working after ${LINK_DAYS} days.`;
    default: return `${who}: ${e.event}.`;
  }
}
