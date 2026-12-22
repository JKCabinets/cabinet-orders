"use client";

/**
 * Notes & scope, internal notes and the estimate's history (2026-12-17, item
 * 18 part 1b; SESSION-HANDOFF-2026-11-06.md §6.28 point 6; the mockup's page 7).
 *   - Customer notes & scope -- Included, Excluded (one line each), Customer
 *     notes, Next step: "Printed on estimate".
 *   - Internal notes -- a lock, "Team only": never printed, never sent.
 *   - Activity history -- the WHOLE estimate's, newest first (1d, §6.36 point 8):
 *     every revision, email, view, download, answer, link and decision, the custom
 *     quote's stage moves after an acceptance, and what the dates say (expired,
 *     outdated, a link past its 90 days) in their place. "This revision" or "All";
 *     the newest 100 come with the estimate, the rest on request. Its words:
 *     lib/estimateTimeline.
 */
import { useState } from "react";
import { Clock, Lock } from "lucide-react";
import type { EstimateDoc } from "@/lib/estimateDoc";
import { eventWords, type EstimateEvent } from "@/lib/estimateTimeline";
import { PILL_SMALL, pillToggle } from "@/components/pill";
import { Card, FIELD, LABEL } from "./ui";

type Edit = (fn: (d: EstimateDoc) => void) => void;
const PHOENIX = "America/Phoenix";
const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: PHOENIX });

export function NotesScope({ doc, edit, readOnly, events, number, revision, more, onMore }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; events: EstimateEvent[]; number: number; revision: number;
  /** Earlier entries are not here yet. */
  more: boolean; onMore: () => Promise<void>;
}) {
  const [only, setOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  // The estimate's own entries (linked, archived…) name no revision: they are every revision's.
  const shown = only ? events.filter((e) => e.revision === revision || e.revision === null) : events;
  const set = (k: "included" | "not_included" | "customer_notes" | "next_step" | "internal_notes", max: number) =>
    (e: { target: { value: string } }) => { const v = e.target.value.slice(0, max); edit((d) => { d[k] = v; }); };
  return (
    <div className="flex flex-col gap-3" id="estimate-notes">
      <Card title="Customer notes & scope" testid="notes" right={<span className="text-[11px] px-2.5 py-1 rounded-full bg-white/8 text-cream/80">Printed on estimate</span>}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-2.5">
          <label><span className={LABEL}>Included</span>
            <input className={`${FIELD} w-full`} value={doc.included} maxLength={1000} disabled={readOnly} aria-label="Included" data-field="included" placeholder="Cabinets, hardware and trim" onChange={set("included", 1000)} /></label>
          <label><span className={LABEL}>Excluded</span>
            <input className={`${FIELD} w-full`} value={doc.not_included} maxLength={1000} disabled={readOnly} aria-label="Excluded" data-field="not_included" placeholder="Countertops and installation" onChange={set("not_included", 1000)} /></label>
        </div>
        <label className="block mb-2.5"><span className={LABEL}>Customer notes</span>
          <textarea className={`${FIELD} w-full resize-y`} rows={2} value={doc.customer_notes} maxLength={4000} disabled={readOnly} aria-label="Customer notes" data-field="customer_notes" onChange={set("customer_notes", 4000)} /></label>
        <label className="block"><span className={LABEL}>Next step</span>
          <textarea className={`${FIELD} w-full resize-y`} rows={2} value={doc.next_step} maxLength={4000} disabled={readOnly} aria-label="Next step" data-field="next_step" onChange={set("next_step", 4000)} /></label>
      </Card>
      <Card title={<span className="flex items-center gap-2"><Lock className="w-4 h-4" style={{ color: "#d9a888" }} />Internal notes</span>} testid="internal"
        right={<span className="text-[11px] px-2.5 py-1 rounded-full" style={{ background: "rgba(184,130,106,0.22)", color: "#e8c4ae" }}>Team only</span>}>
        <textarea className={`${FIELD} w-full resize-y`} rows={2} value={doc.internal_notes} maxLength={4000} disabled={readOnly} aria-label="Internal notes" onChange={set("internal_notes", 4000)}
          placeholder="Never printed or sent." />
      </Card>
      <Card title="Activity history" testid="history" right={
        <div className="flex gap-1 rounded-full border border-white/12 p-0.5" role="group" aria-label="This revision or all">
          <button type="button" aria-pressed={only} onClick={() => setOnly(true)} className={pillToggle(only)}>This revision</button>
          <button type="button" aria-pressed={!only} onClick={() => setOnly(false)} className={pillToggle(!only)}>All</button>
        </div>
      }>
        {shown.length === 0 ? <p className="text-[12.5px] text-cream/55">Nothing yet.</p> : (
          <ul className="flex flex-col gap-1.5" id="estimate-history">
            {shown.map((e, i) => (
              <li key={i} className="flex items-start gap-2 text-[12.5px] text-cream/80" data-event={e.event}>
                <Clock className="w-3.5 h-3.5 mt-0.5 text-cream/50 shrink-0" /><span className="text-cream/55 whitespace-nowrap">{when(e.at)}</span><span>·</span><span>{eventWords(e, number)}</span>
              </li>
            ))}
          </ul>
        )}
        {more && (
          <button type="button" className={`${PILL_SMALL} mt-2.5`} disabled={loading} data-action="more-history"
            onClick={() => { setLoading(true); void onMore().finally(() => setLoading(false)); }}>{loading ? "Reading…" : "Show earlier entries"}</button>
        )}
      </Card>
    </div>
  );
}
