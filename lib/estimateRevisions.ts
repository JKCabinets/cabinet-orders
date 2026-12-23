/**
 * ⚠ AN ESTIMATE'S REVISIONS, AND WHICH ONE THE CUSTOMER HAS (2026-12-21, item 18
 * part 1d; SESSION-HANDOFF-2026-11-06.md §6.36 points 6 and 7). Pure: the list,
 * the builder, the Review and the routes read it from here, so they never
 * disagree with each other -- nor with the database, which refuses the same.
 *
 *   the STANDING revision   what the customer has: the latest SENT one (sent,
 *                           accepted, declined or canceled); the draft only when
 *                           nothing was sent. A draft never covers it.
 *   the HOLD                while a revision is accepted, no OTHER revision of the
 *                           estimate can be made or sent (the 1d migrations: Revise,
 *                           Send, Mark as sent and a trigger behind them). ⚠ ACCEPTED
 *                           IS FINAL (§6.38 point 2): the one way out is to CANCEL
 *                           it, which keeps who accepted it and when, and frees
 *                           the next revision -- the revised copy.
 *   a REPLACED draft        ⚠ ONE CUSTOM QUOTE, ONE NUMBER (2026-12-22, §6.43 point
 *                           5): replacing an estimate makes the next revision over
 *                           whatever is there, an unsent draft too. That draft stays,
 *                           read only: "Replaced, never sent". READ, never stored --
 *                           a draft with a later revision; should a Manager delete
 *                           the later one, it is the draft again.
 */
import { estimateRef } from "@/lib/estimateDoc";
import { money } from "@/lib/estimateMath";
import type { ShownStatus } from "@/lib/estimateStanding";

/** "Original", "R1": a revision in words. */
export const revisionName = (revision: number): string => (revision === 0 ? "Original" : `R${revision}`);

type Rev = { revision: number; status: string };

/** What the customer has: the latest sent revision; else the newest draft; null when there is none. */
export function standingRevision<T extends Rev>(revisions: readonly T[]): T | null {
  const newest = (list: readonly T[]) => list.reduce<T | null>((a, r) => (a === null || r.revision > a.revision ? r : a), null);
  return newest(revisions.filter((r) => r.status !== "draft")) ?? newest(revisions);
}
/** The draft in progress over a sent revision -- the NEWEST: one it replaced is not in progress; null when none. */
export function draftOver<T extends Rev>(revisions: readonly T[]): T | null {
  const s = standingRevision(revisions);
  return s && s.status !== "draft" ? standingRevision(revisions.filter((r) => r.status === "draft" && r.revision > s.revision)) : null;
}
/** A draft a later revision replaced: kept, read only, never sent. */
export const replacedDraft = (r: Rev, revisions: readonly Rev[]): boolean => r.status === "draft" && revisions.some((x) => x.revision > r.revision);
/** The accepted revision that holds `revision` from being sent; null when none. */
export const acceptedOther = <T extends Rev>(revisions: readonly T[], revision: number): T | null =>
  revisions.find((r) => r.status === "approved" && r.revision !== revision) ?? null;

/** The hold, in words: why another revision cannot be sent. */
export const holdText = (number: number, accepted: number): string =>
  `${estimateRef(number, accepted)} is accepted, so no other revision can be sent. Cancel it first; the draft is kept.`;

// ── The banner's words (Garrett, 2026-12-21) ───────────────────────────────
/** One revision, as the banner speaks of it. */
export interface RevisionFacts extends Rev {
  shown: ShownStatus; total_cents: number; valid_until: string | null; sent_at: string | null; viewed_at: string | null;
  decided_at: string | null;
  /** Who accepted or declined it: the customer as typed ("… (customer)"), or the team member. */
  decided_by_name: string | null;
  /** Accepted by the customer on their page. */
  online: boolean;
  canceled_at: string | null;
  canceled_by_name: string | null;
  /** Internal: never shown to the customer. */
  cancel_reason: string | null;
}
const PHOENIX = "America/Phoenix";
/** "Dec 21"; with its year when it is not this year's. `at` a moment, or a date (YYYY-MM-DD). */
function shortDay(at: string, today: string): string {
  const d = /^\d{4}-\d\d-\d\d$/.test(at) ? new Date(`${at}T12:00:00-07:00`) : new Date(at);
  const y = d.toLocaleDateString("en-US", { year: "numeric", timeZone: PHOENIX });
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: PHOENIX })}${y === today.slice(0, 4) ? "" : `, ${y}`}`;
}
/** The customer's name without its mark: "Jordan Ellis (customer)" -> "Jordan Ellis". */
export const deciderName = (name: string | null): string => (name ?? "").replace(/ \(customer\)$/, "").trim();

/** "Original accepted Dec 21 by Garrett Battles for $2,450.00" -- or marked accepted, declined, sent (viewed, changes requested, expired). */
export function standingWords(r: RevisionFacts, today: string): string {
  const what = revisionName(r.revision), total = money(r.total_cents), who = deciderName(r.decided_by_name);
  const sent = r.sent_at ? `sent ${shortDay(r.sent_at, today)}` : "sent";
  if (r.status === "approved") {
    return `${what} ${r.online ? "accepted" : "marked accepted"}${r.decided_at ? ` ${shortDay(r.decided_at, today)}` : ""}${who ? ` by ${who}` : ""} for ${total}`;
  }
  if (r.status === "canceled") {
    const was = r.decided_at && who ? `, ${r.online ? "accepted" : "decided"} ${shortDay(r.decided_at, today)} by ${who}` : "";
    return `${what} ${sent} for ${total}${was}, canceled${r.canceled_at ? ` ${shortDay(r.canceled_at, today)}` : ""}${r.canceled_by_name ? ` by ${r.canceled_by_name}` : ""}`;
  }
  if (r.status === "declined") return `${what} ${sent} for ${total}, declined${r.decided_at ? ` ${shortDay(r.decided_at, today)}` : ""}${who ? ` (${who})` : ""}`;
  const more = [
    r.viewed_at ? `viewed ${shortDay(r.viewed_at, today)}` : "",
    r.shown === "changes_requested" ? "changes requested" : "",
    r.shown === "expired" && r.valid_until ? `expired ${shortDay(r.valid_until, today)}` : "",
  ].filter(Boolean);
  return `${what} ${sent} for ${total}${more.length ? `, ${more.join(", ")}` : ""}`;
}
/** The revision a later one replaces: the latest SENT before it ("This is a revised estimate. It replaces JK-EST-1003…"); null for the first. */
export function replacedBy<T extends Rev>(revisions: readonly T[], revision: number): T | null {
  return revisions.filter((r) => r.status !== "draft" && r.revision < revision).reduce<T | null>((a, r) => (a === null || r.revision > a.revision ? r : a), null);
}
/** "(+$225.00)", "(−$100.00)", "(no change)". */
export function differenceWords(cents: number): string {
  return cents === 0 ? "(no change)" : `(${cents > 0 ? "+" : "\u2212"}${money(Math.abs(cents))})`;
}
/** "R1 is an unsent draft totaling $2,675.00 (+$225.00)" */
export const draftWords = (revision: number, totalCents: number, standingCents: number): string =>
  `${revisionName(revision)} is an unsent draft totaling ${money(totalCents)} ${differenceWords(totalCents - standingCents)}`;

// ── The estimate a custom quote has already (§6.43 point 5) ────────────────
/**
 * What the Replace window says, and what the database is asked to replace: the estimate
 * a quote shows (its chip's), as it stood when it was read.
 */
export interface ExistingEstimate {
  number: number;
  /** The custom quote, and whose it is. */
  job: string;
  /** The revision the customer has, else its draft. */
  ref: string; path: string; status: ShownStatus; total_cents: number;
  /** "Emailed Dec 19 to jordan@example.com, viewed Dec 20" */
  line: string;
  accepted: boolean;
  archived: boolean;
  /** A draft in progress over a sent one: replaced too, and kept. */
  draft: { ref: string; path: string; total_cents: number; line: string } | null;
  /** The revision replacing it makes. */
  next: number;
  /** Someone else has its draft open. */
  held: string | null;
  /** How it stood, for the database to compare (estimate_seen). */
  seen: string;
}
/** An estimate's revisions in one line: the database's estimate_seen, the same words. */
export const seenOf = (revisions: readonly { revision: number; status: string; version: number }[], archived: boolean): string =>
  [...revisions].sort((a, b) => a.revision - b.revision).map((r) => `${r.revision}:${r.status}:${r.version}`).join(",") + (archived ? ",archived" : "");

/** What became of a revision, in words: "Emailed Dec 19 to jordan@…, viewed Dec 20", "Never sent. Last saved Dec 20 by Garrett Battles". */
export function revisionLine(r: { status: string; saved_at: string; saved_by_name: string | null; sent_at: string | null; viewed_at: string | null; decided_at: string | null;
    decided_by_name: string | null; online: boolean; canceled_at: string | null; canceled_by_name: string | null }, emailed: { to: string; at: string } | null, today: string): string {
  const who = deciderName(r.decided_by_name), day = (at: string) => shortDay(at, today);
  if (r.status === "draft") return `Never sent. Last saved ${day(r.saved_at)}${r.saved_by_name ? ` by ${r.saved_by_name}` : ""}`;
  const out = [emailed ? `Emailed ${day(emailed.at)} to ${emailed.to}` : r.sent_at ? `Sent ${day(r.sent_at)}` : "Sent"];
  if (r.viewed_at) out.push(`viewed ${day(r.viewed_at)}`);
  if (r.decided_at) out.push(`${r.status === "declined" ? "declined" : "accepted"} ${r.online ? "online " : ""}${day(r.decided_at)}${who ? ` by ${who}` : ""}`);
  if (r.canceled_at) out.push(`canceled ${day(r.canceled_at)}${r.canceled_by_name ? ` by ${r.canceled_by_name}` : ""}`);
  return out.join(", ");
}
