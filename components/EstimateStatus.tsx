"use client";

/**
 * An estimate's status, as a small badge (2026-12-17, item 18; parts 1a and 1b). One
 * look for the list, the builder and a job's Estimates section. Expired is read
 * from the date (a sent estimate past Valid until), never stored.
 */
const STYLE: Record<string, { label: string; bg: string; border: string; color: string }> = {
  draft: { label: "Draft", bg: "rgba(255,255,255,0.05)", border: "rgba(255,255,255,0.14)", color: "rgba(232,227,218,0.75)" },
  sent: { label: "Sent", bg: "rgba(110,150,190,0.16)", border: "rgba(110,150,190,0.45)", color: "#a9c4e0" },
  approved: { label: "Approved", bg: "rgba(143,190,112,0.16)", border: "rgba(143,190,112,0.45)", color: "#a0cc7a" },
  declined: { label: "Declined", bg: "rgba(184,130,106,0.18)", border: "rgba(184,130,106,0.50)", color: "#d9a888" },
  expired: { label: "Expired", bg: "rgba(232,181,106,0.14)", border: "rgba(232,181,106,0.45)", color: "#e8b56a" },
  // 1b: an archived estimate, hidden from the list until asked for.
  archived: { label: "Archived", bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.12)", color: "rgba(232,227,218,0.55)" },
};

export function EstimateStatus({ status }: { status: string }) {
  const s = STYLE[status] ?? STYLE.draft;
  return (
    <span className="text-[10px] px-2 py-0.5 rounded-full whitespace-nowrap" data-status={status}
      style={{ background: s.bg, border: `0.5px solid ${s.border}`, color: s.color }}>{s.label}</span>
  );
}
