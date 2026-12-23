/**
 * ⚠ AN ESTIMATE'S STATUS AS A PERSON SEES IT, AND A CUSTOM JOB'S (2026-12-19,
 * item 18 part 1c; SESSION-HANDOFF-2026-11-06.md §6.33 points 7 and 8). Pure: the
 * list, the builder, a job's Estimates section, the Custom Jobs list and My work
 * all read it from here, so they never disagree.
 *
 * STORED are only Draft, Sent, Accepted (1b's `approved`), Declined and -- from 1d --
 * Canceled (§6.38 point 2: by the team, with a reason; never left). The rest is
 * READ:
 *   Viewed             the customer's page was seen (a person, not a scanner);
 *   Changes requested  the customer asked for changes on this revision;
 *   Expired            sent, and Arizona's date is past Valid through;
 *   Outdated           a later revision was issued;
 *   Replaced           a draft never sent, with a later revision over it (§6.43 point 5);
 *   Archived           the estimate is archived.
 *
 * ⚠ A JOB'S CHIP (§6.33 point 8, Garrett 2026-12-18): one estimate shows -- the
 * accepted one; else an outstanding one (Changes requested, then Viewed, then
 * Sent, the latest first); else a declined, expired or canceled one; a draft only when
 * nothing has been sent -- and "+N" for the others. A new draft never covers a
 * sent or accepted estimate: the database keeps each estimate by its latest
 * SENT revision (orders.estimate_standing, the 1c migration).
 */
import { estimatePath, estimateRef } from "@/lib/estimateDoc";

export type ShownStatus =
  | "draft" | "replaced" | "sent" | "viewed" | "changes_requested" | "approved" | "declined" | "canceled" | "expired" | "superseded" | "archived";

export const STATUS_LABEL: Record<ShownStatus, string> = {
  draft: "Draft", replaced: "Replaced, never sent", sent: "Sent", viewed: "Viewed", changes_requested: "Changes requested", approved: "Accepted",
  declined: "Declined", canceled: "Canceled", expired: "Expired", superseded: "Outdated", archived: "Archived",
};

/**
 * One revision's status as shown. `later`: a later revision was issued. `replaced`: a
 * draft, and a later revision exists.
 * A decided revision keeps its decision; only a sent one is superseded,
 * expires, is viewed or has changes asked.
 */
export function shownStatusOf(r: {
  status: string; valid_until: string | null; viewed?: boolean; changes?: boolean; later?: boolean; archived?: boolean; replaced?: boolean;
}, today: string): ShownStatus {
  if (r.archived) return "archived";
  if (r.status === "draft") return r.replaced ? "replaced" : "draft";
  if (r.status === "approved" || r.status === "declined" || r.status === "canceled") return r.status;
  if (r.later) return "superseded";
  if (r.changes) return "changes_requested";
  if (r.valid_until !== null && r.valid_until < today) return "expired";
  return r.viewed ? "viewed" : "sent";
}

// ── A custom job's estimates (orders.estimate_standing) ────────────────────
/** One estimate of the job, by its latest sent revision (else its draft). No amounts. */
export interface EstimateStanding {
  number: number;
  revision: number;
  status: "draft" | "sent" | "viewed" | "changes_requested" | "approved" | "declined" | "canceled";
  valid_until: string | null;
  sent_at: string | null;
  /** When it was accepted or declined; a canceled one: when it was canceled. */
  decided_at: string | null;
}
/** An accepted estimate to review (orders.estimate_followup). */
export interface EstimateFollowup {
  number: number;
  revision: number;
  accepted_at: string;
  by: "customer" | "staff";
  name: string;
  assignee: string | null;
  done_at: string | null;
  done_by_name: string | null;
}

/** The chip's kinds, in Garrett's colours: ⚪ 🔵 🟣 🟠 🟢 🔴. */
export type ChipKind = "draft" | "sent" | "viewed" | "changes" | "accepted" | "closed";
export const CHIP: Record<ChipKind, { label: string; dot: string; bg: string; border: string; color: string }> = {
  draft: { label: "Draft", dot: "#d9d4cb", bg: "rgba(255,255,255,0.05)", border: "rgba(255,255,255,0.18)", color: "rgba(232,227,218,0.80)" },
  sent: { label: "Estimate sent", dot: "#6ea0d8", bg: "rgba(110,160,216,0.14)", border: "rgba(110,160,216,0.45)", color: "#a9c8ea" },
  viewed: { label: "Estimate viewed", dot: "#a98bd8", bg: "rgba(169,139,216,0.14)", border: "rgba(169,139,216,0.45)", color: "#c9b4ec" },
  changes: { label: "Changes requested", dot: "#e8964a", bg: "rgba(232,150,74,0.14)", border: "rgba(232,150,74,0.50)", color: "#f0b47c" },
  accepted: { label: "Estimate accepted", dot: "#7cc06a", bg: "rgba(124,192,106,0.14)", border: "rgba(124,192,106,0.50)", color: "#a6d896" },
  closed: { label: "Declined, expired or canceled", dot: "#d86a6a", bg: "rgba(216,106,106,0.14)", border: "rgba(216,106,106,0.50)", color: "#eaa0a0" },
};

/** One estimate's chip kind -- and, for the closed kind, which it is. */
export function chipKindOf(s: EstimateStanding, today: string): { kind: ChipKind; label: string } {
  const expired = s.valid_until !== null && s.valid_until < today;
  switch (s.status) {
    case "approved": return { kind: "accepted", label: CHIP.accepted.label };
    case "declined": return { kind: "closed", label: "Estimate declined" };
    // Until the revised copy is sent (the database then goes by that one).
    case "canceled": return { kind: "closed", label: "Estimate canceled" };
    case "changes_requested": return { kind: "changes", label: CHIP.changes.label };
    case "viewed": return expired ? { kind: "closed", label: "Estimate expired" } : { kind: "viewed", label: CHIP.viewed.label };
    case "sent": return expired ? { kind: "closed", label: "Estimate expired" } : { kind: "sent", label: CHIP.sent.label };
    default: return { kind: "draft", label: CHIP.draft.label };
  }
}

export interface JobChip {
  kind: ChipKind;
  label: string;
  number: number;
  revision: number;
  ref: string;
  /** Its address, naming the revision (1d): the Original's is "…-R0". */
  path: string;
  /** The job's other estimates. */
  more: number;
}

const RANK: Record<ChipKind, number> = { accepted: 0, changes: 1, viewed: 2, sent: 3, closed: 4, draft: 5 };
const latest = (s: EstimateStanding): string => s.decided_at ?? s.sent_at ?? "";

/** The estimate a job shows, by Garrett's order; null when the job has none. */
export function jobChip(standing: readonly EstimateStanding[] | null | undefined, today: string): JobChip | null {
  const list = (standing ?? []).map((s) => ({ s, c: chipKindOf(s, today) }));
  if (list.length === 0) return null;
  list.sort((a, b) => RANK[a.c.kind] - RANK[b.c.kind]
    || (latest(a.s) < latest(b.s) ? 1 : latest(a.s) > latest(b.s) ? -1 : 0)
    || b.s.number - a.s.number);
  const top = list[0];
  return { kind: top.c.kind, label: top.c.label, number: top.s.number, revision: top.s.revision,
    ref: estimateRef(top.s.number, top.s.revision), path: estimatePath(top.s.number, top.s.revision), more: list.length - 1 };
}

// ── The Custom Jobs list's filter (§6.33 point 8) ──────────────────────────
export type EstimateFilter = "all" | "none" | "draft" | "awaiting" | "viewed" | "changes" | "accepted" | "closed";
export const ESTIMATE_FILTERS: { key: EstimateFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "none", label: "No estimate" },
  { key: "draft", label: "Draft" },
  { key: "awaiting", label: "Awaiting reply" },
  { key: "viewed", label: "Viewed" },
  { key: "changes", label: "Changes requested" },
  { key: "accepted", label: "Accepted" },
  { key: "closed", label: "Declined, expired or canceled" },
];

/** Does a job pass the filter? By the estimate it shows -- what the list's chip says. */
export function passesEstimateFilter(standing: readonly EstimateStanding[] | null | undefined, f: EstimateFilter, today: string): boolean {
  if (f === "all") return true;
  const chip = jobChip(standing, today);
  if (f === "none") return chip === null;
  if (!chip) return false;
  if (f === "awaiting") return chip.kind === "sent" || chip.kind === "viewed";
  return chip.kind === f;
}

/** The follow-up's words: "JK-EST-1042-R1 accepted: review the project and move it to its next stage". */
export const followupText = (f: Pick<EstimateFollowup, "number" | "revision">): string =>
  `${estimateRef(f.number, f.revision)} accepted: review the project and move it to its next stage`;

/** Is the follow-up open? */
export const followupOpen = (f: EstimateFollowup | null | undefined): f is EstimateFollowup => !!f && !f.done_at;
