"use client";

/**
 * ⚠ AN ACCEPTED ESTIMATE TO REVIEW, ON THE JOB (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 8): "JK-EST-1042-R1 accepted:
 * review the project and move it to its next stage", who accepted and when,
 * whose follow-up it is -- and Done. A stage move closes it too (the database).
 * The stages stay manual and every requirement and check stays as it is.
 *
 * Read from the job's row (orders.estimate_followup), so it appears and goes
 * live; Done is the route's (/api/orders/[id]/followup), which holds the job's
 * own claim rules.
 */
import { useState } from "react";
import { CircleCheck, ThumbsUp } from "lucide-react";
import type { Order, TeamMember } from "@/lib/data";
import { followupOpen, followupText } from "@/lib/estimateStanding";
import { estimatePath, estimateRef } from "@/lib/estimateDoc";
import { useEstimatesAccess } from "@/lib/useEstimatesAccess";

const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });

export function EstimateFollowupBanner({ order, team, canAct }: { order: Order; team: TeamMember[]; canAct: boolean }) {
  const access = useEstimatesAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const f = order.estimate_followup;
  if (order.type !== "custom" || !followupOpen(f)) return null;
  const assignee = f.assignee ? team.find((m) => m.id === f.assignee)?.name ?? null : null;
  const ref = estimateRef(f.number, f.revision);

  async function done() {
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/followup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!res.ok) { const b = await res.json().catch(() => ({})); setError(b.message ?? b.error ?? "Not done"); }
    } catch { setError("Network error — not done"); } finally { setBusy(false); }
  }

  return (
    <div className="m-5 mb-0 rounded-brand p-4 flex items-start gap-3" data-estimate-followup={ref}
      style={{ background: "rgba(124,192,106,0.12)", border: "0.5px solid rgba(124,192,106,0.45)" }}>
      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: "rgba(124,192,106,0.20)" }}>
        <ThumbsUp className="w-3.5 h-3.5" style={{ color: "#a6d896" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-display text-[18px] text-cream leading-tight mb-1">{followupText(f)}</p>
        <p className="text-[12px] text-cream/65 leading-snug">
          Accepted {f.by === "customer" ? "online " : ""}by {f.name} · {when(f.accepted_at)}
          {assignee ? ` · follow-up for ${assignee}` : ""}
          {access ? <> · <a className="underline" href={`/estimates/${estimatePath(f.number, f.revision)}`}>open {ref}</a></> : null}
        </p>
        <p className="text-[11px] text-cream/50 mt-1">Done when the project is reviewed; moving the job to its next stage closes it too.</p>
        {error && <p className="text-[11px] mt-1.5" style={{ color: "#e89090" }}>{error}</p>}
      </div>
      {canAct && (
        <button type="button" onClick={() => void done()} disabled={busy}
          className="px-3 py-1.5 rounded-full text-[10px] uppercase tracking-wider font-medium transition-all flex items-center gap-1.5 flex-shrink-0 disabled:opacity-40"
          style={{ background: "rgba(124,192,106,0.20)", color: "#a6d896", border: "0.5px solid rgba(124,192,106,0.50)" }}>
          <CircleCheck className="w-3.5 h-3.5" />{busy ? "…" : "Done"}
        </button>
      )}
    </div>
  );
}
