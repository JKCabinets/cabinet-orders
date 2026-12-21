"use client";

/**
 * Notes & scope, internal notes and the estimate's history (2026-12-17, item
 * 18 part 1b; SESSION-HANDOFF-2026-11-06.md §6.28 point 6; the mockup's page 7).
 *   - Customer notes & scope -- Included, Excluded (one line each), Customer
 *     notes, Next step: "Printed on estimate".
 *   - Internal notes -- a lock, "Team only": never printed, never sent.
 *   - Activity history -- the estimate's own trail, newest first; from 1c
 *     (2026-12-19, §6.33) every email, view and answer of the customer's too.
 */
import { Clock, Lock } from "lucide-react";
import type { EstimateDoc } from "@/lib/estimateDoc";
import { deciderName } from "@/lib/estimateRevisions";
import { Card, FIELD, LABEL } from "./ui";

type Edit = (fn: (d: EstimateDoc) => void) => void;
export type EstimateEvent = { revision: number | null; event: string; by_name: string; at: string; detail: Record<string, unknown> };
const PHOENIX = "America/Phoenix";
const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: PHOENIX });
const rev = (e: EstimateEvent) => (e.revision ? ` (R${e.revision})` : "");

/** An acceptance undone, and whose it was (1d): ", undoing Jordan Ellis's online acceptance". */
const undone = (d: Record<string, unknown>) => (d.was === "approved" ? `, undoing ${d.was_by ? `${deciderName(String(d.was_by))}\u2019s` : "its"} ${d.was_online ? "online " : ""}acceptance` : "");

/** An event in words: "Garrett applied the measuring credit." */
export function eventWords(e: EstimateEvent): string {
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
    case "sent": return `${who} ${d.how === "emailed" ? "sent it by email" : "marked it sent"}${rev(e)}.`;
    case "approved": return `${who} marked it accepted${rev(e)}.`;
    case "declined": return `${who} marked it declined${rev(e)}${undone(d)}.`;
    case "undecided": return `${who} put it back to sent${rev(e)}${undone(d)}.`;
    case "archived": return `${who} archived it.`;
    case "restored": return `${who} restored it.`;
    case "revised": return `${who} made revision R${e.revision ?? ""}.`;
    case "kind_set": return `${who} set the customer as ${d.trade ? `a trade account${d.tier_name ? ` (${String(d.tier_name)})` : ""}` : "retail"}: ${String(d.reason ?? "")}.`;
    case "kind_cleared": return `${who} returned retail or trade to Shopify's answer.`;
    case "draft_deleted": return `${who} deleted a draft${rev(e)}.`;
    case "deleted": return `${who} deleted it.`;
    // 1c: email, the customer's page, the follow-up.
    case "email_queued": return `${who} sent it to ${String(d.to ?? "the customer")}${Array.isArray(d.cc) && d.cc.length ? ` (cc ${(d.cc as unknown[]).map(String).join(", ")})` : ""}${rev(e)}; emailing through Help Scout.`;
    case "emailed": return `Emailed to ${String(d.to ?? "the customer")} through Help Scout${d.new_conversation ? ", a new conversation" : ""}${rev(e)}.`;
    case "email_failed": return `Not emailed yet${rev(e)}: ${String(d.error ?? "Help Scout did not take it")}. It is retried.`;
    case "email_hidden": return `An earlier email${rev(e)} was hidden from the conversation's quoted history.`;
    case "viewed": return `The customer viewed it${rev(e)}.`;
    case "accepted": return `${who} accepted it online${rev(e)}.`;
    case "question": return `${who} asked a question${rev(e)}: “${String(d.message ?? "")}”`;
    case "changes_requested": return `${who} requested changes${rev(e)}: “${String(d.message ?? "")}”`;
    case "pricing_requested": return `${who} asked for updated pricing${rev(e)}: “${String(d.message ?? "")}”`;
    case "followup_done": return who.startsWith("Moved to ") ? `The follow-up closed: the job ${who.replace(/^Moved/, "moved")}.` : `${who} closed the follow-up.`;
    default: return `${who}: ${e.event}.`;
  }
}

export function NotesScope({ doc, edit, readOnly, events }: { doc: EstimateDoc; edit: Edit; readOnly: boolean; events: EstimateEvent[] }) {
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
      <Card title="Activity history" testid="history">
        {events.length === 0 ? <p className="text-[12.5px] text-cream/55">Nothing yet.</p> : (
          <ul className="flex flex-col gap-1.5" id="estimate-history">
            {events.map((e, i) => (
              <li key={i} className="flex items-start gap-2 text-[12.5px] text-cream/80" data-event={e.event}>
                <Clock className="w-3.5 h-3.5 mt-0.5 text-cream/50 shrink-0" /><span className="text-cream/55 whitespace-nowrap">{when(e.at)}</span><span>·</span><span>{eventWords(e)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
