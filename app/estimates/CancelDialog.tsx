"use client";

/**
 * Cancel an estimate (2026-12-22, item 18 part 1d; SESSION-HANDOFF-2026-11-06.md §6.38
 * points 2 to 4, §6.39 points 1 and 2; Garrett: "Once an estimate is accepted, it
 * cannot be revised. If a substantial change requires a new estimate, a team member
 * must cancel the accepted estimate and issue a new, revised copy").
 *
 * Any estimate that was sent, by anyone with Estimates access, a reason required
 * (internal). It says who accepted it, when and for how much, where the custom quote
 * stands -- ⚠ plainly when it is at Ordered or later; not refused -- and what the
 * customer sees meanwhile. Then the estimate alone, or a revised copy too: the next
 * revision of the same number, with its quote and its measuring credit.
 */
import { useState } from "react";
import { AlertTriangle, Ban, FileText } from "lucide-react";
import { PILL, PILL_STOP, PILL_STOP_ASK } from "@/components/pill";
import { FIELD, LABEL, Modal } from "./ui";

export function CancelDialog({ refText, standing, accepted, job, late, draft, busy, onClose, onCancel }: {
  refText: string;
  /** "Garrett Battles accepted it online on December 21, 2026, for $6,812.06." -- or when it was sent. */
  standing: string;
  accepted: boolean;
  job: { id: string; stage: string } | null;
  /** The custom quote is at Ordered or later. */
  late: boolean;
  /** The draft already in progress ("R1"), which becomes the revised copy; null when there is none. */
  draft: string | null;
  busy: boolean; onClose: () => void; onCancel: (reason: string, copy: boolean) => void;
}) {
  const [reason, setReason] = useState("");
  const ready = !busy && reason.trim().length > 0;
  return (
    <Modal title="Cancel estimate" kicker={refText} onClose={onClose} footer={
      <>
        <button type="button" className={PILL} onClick={onClose}>Keep it</button>
        <button type="button" className={`${PILL_STOP_ASK} min-h-[34px]`} disabled={!ready} data-action="cancel-only" onClick={() => onCancel(reason, false)}><Ban className="w-3.5 h-3.5" />Cancel estimate</button>
        <button type="button" className={PILL_STOP} disabled={!ready} data-action="cancel-copy" onClick={() => onCancel(reason, true)}>
          <FileText className="w-3.5 h-3.5" />{draft ? `Cancel and open ${draft}` : "Cancel and make a revised copy"}</button>
      </>
    }>
      <div className="flex flex-col gap-2.5 text-[13.5px] text-cream/85" data-cancel-dialog>
        <p data-standing>{standing}</p>
        {job && (
          <p className={late ? "flex items-start gap-2 rounded-lg border px-3 py-2" : ""} style={late ? { color: "#e8b56a", borderColor: "rgba(232,181,106,0.45)" } : undefined} data-job-stage={job.stage}>
            {late && <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{late ? `Custom quote ${job.id} is already at ${job.stage}. Canceling the estimate changes nothing on it.` : `Custom quote ${job.id} is at ${job.stage}.`}</span>
          </p>
        )}
        {accepted && <p>Small changes, such as a door style, accessories or measurements, go on the purchase order or contract. Cancel only when the project needs a new estimate.</p>}
        <label className="block"><span className={LABEL}>Why it is canceled (your team only)</span>
          <textarea className={`${FIELD} w-full resize-y`} rows={2} maxLength={500} value={reason} aria-label="Why it is canceled" autoFocus onChange={(e) => setReason(e.target.value)} /></label>
        <p className="text-[12.5px] text-cream/65">The customer&rsquo;s link shows at once that it is canceled, and points them to their most recent estimate email. There is no newer one until you send a revised copy.
          {accepted ? " Who accepted it, when and for how much are kept." : ""} A canceled estimate can&rsquo;t be reopened.</p>
      </div>
    </Modal>
  );
}
