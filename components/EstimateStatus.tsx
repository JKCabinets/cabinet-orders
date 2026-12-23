"use client";

/**
 * An estimate's status, as a small badge (2026-12-17, item 18; parts 1a, 1b and
 * 1c). One look for the list, the builder and a job's Estimates section.
 * Only Draft, Sent, Accepted (stored `approved`), Declined and Canceled (1d) are
 * stored; the rest are READ (lib/estimateStanding): Viewed and Changes requested from the
 * customer's page, Expired from the date, Outdated from a later revision (over a draft
 * never sent: Replaced),
 * Archived from the estimate.
 */
import { STATUS_LABEL, type ShownStatus } from "@/lib/estimateStanding";

const STYLE: Record<ShownStatus, { bg: string; border: string; color: string }> = {
  draft: { bg: "rgba(255,255,255,0.05)", border: "rgba(255,255,255,0.14)", color: "rgba(232,227,218,0.75)" },
  replaced: { bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.14)", color: "rgba(232,227,218,0.65)" },
  sent: { bg: "rgba(110,150,190,0.16)", border: "rgba(110,150,190,0.45)", color: "#a9c4e0" },
  viewed: { bg: "rgba(169,139,216,0.16)", border: "rgba(169,139,216,0.45)", color: "#c9b4ec" },
  changes_requested: { bg: "rgba(232,150,74,0.16)", border: "rgba(232,150,74,0.50)", color: "#f0b47c" },
  approved: { bg: "rgba(143,190,112,0.16)", border: "rgba(143,190,112,0.45)", color: "#a0cc7a" },
  declined: { bg: "rgba(184,130,106,0.18)", border: "rgba(184,130,106,0.50)", color: "#d9a888" },
  // 1d: canceled by the team; what it was, and who accepted it, are kept.
  canceled: { bg: "rgba(216,106,106,0.14)", border: "rgba(216,106,106,0.50)", color: "#eaa0a0" },
  expired: { bg: "rgba(232,181,106,0.14)", border: "rgba(232,181,106,0.45)", color: "#e8b56a" },
  superseded: { bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.12)", color: "rgba(232,227,218,0.60)" },
  // 1b: an archived estimate, hidden from the list until asked for.
  archived: { bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.12)", color: "rgba(232,227,218,0.55)" },
};

export function EstimateStatus({ status }: { status: string }) {
  const k = (status in STYLE ? status : "draft") as ShownStatus;
  const s = STYLE[k];
  return (
    <span className="text-[10px] px-2 py-0.5 rounded-full whitespace-nowrap" data-status={status}
      style={{ background: s.bg, border: `0.5px solid ${s.border}`, color: s.color }}>{STATUS_LABEL[k]}</span>
  );
}
