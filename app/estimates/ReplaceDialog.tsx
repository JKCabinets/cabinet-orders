"use client";

/**
 * "An estimate already exists. Would you like to replace it?" (2026-12-22, item 18 part
 * 1d; SESSION-HANDOFF-2026-11-06.md §6.43 point 5; Garrett: "If a estimate already exists
 * a prompt should say an estimate already exists would you like to replace. This would
 * make it a -R1. All estimates just stack"). ⚠ ONE CUSTOM QUOTE, ONE ESTIMATE NUMBER:
 * Replace, or Go back -- never two.
 *
 * Asked when a quote that has an estimate is linked (CustomerCard), or given a new one
 * (the quote's Estimates section, /estimates/new). It shows the quote's estimate as it
 * stands: sent, the customer keeps it until the new one is sent; an unsent draft is kept
 * as it was, read only; ⚠ ACCEPTED, it has to be canceled, its reason asked, both done in
 * one step or neither. The server is told how it was shown: changed meanwhile, nothing is
 * done and this shows it as it is now.
 */
import { useState, type ReactNode } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { EstimateStatus } from "@/components/EstimateStatus";
import { PILL, PILL_MAIN, PILL_STOP } from "@/components/pill";
import { estimateRef } from "@/lib/estimateDoc";
import { money } from "@/lib/estimateMath";
import type { ExistingEstimate } from "@/lib/estimateRevisions";
import { FIELD, LABEL, Modal } from "./ui";

/** One estimate of the quote, as it stands: its number (opened in a new tab), status, amount, and what became of it. */
function Facts({ refText, path, status, cents, line }: { refText: string; path: string; status: string; cents: number; line: string }) {
  return (
    <div className="rounded-xl border border-white/20 bg-black/10 px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1" data-existing={refText}>
      <a href={`/estimates/${path}`} target="_blank" rel="noreferrer" className="text-[15px] font-medium text-cream underline decoration-cream/40 underline-offset-2" title={`Open ${refText} in a new tab`}>{refText}</a>
      <EstimateStatus status={status} />
      <span className="flex-1" />
      <span className="text-[14.5px] font-medium tabular-nums text-cream">{money(cents)}</span>
      <span className="w-full text-[12.5px] text-cream/70">{line}</span>
    </div>
  );
}

export function ReplaceDialog({ existing: x, who, yours, busy, error, children, onClose, onReplace }: {
  existing: ExistingEstimate;
  /** The customer the quote is for. */
  who: string;
  /** What becomes the next revision: "Yours", or "A new one, from the quote's rooms,". */
  yours: string;
  busy: boolean; error: string | null; children?: ReactNode; onClose: () => void; onReplace: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [asked, setAsked] = useState(false);
  const next = estimateRef(x.number, x.next), sent = x.status !== "draft", full = x.next > 99;
  const go = () => { if (x.accepted && !reason.trim()) { setAsked(true); return; } onReplace(reason.trim()); };
  return (
    <Modal title={x.accepted ? "This estimate is accepted" : "An estimate already exists"} kicker={[x.job, who].filter(Boolean).join(" · ")} onClose={busy ? () => {} : onClose} footer={
      <>
        {error && <span className="flex-1 min-w-[220px] text-[13px]" style={{ color: "#e89090" }} role="alert" data-replace-error>{error}</span>}
        <button type="button" className={PILL} disabled={busy} onClick={onClose} data-action="go-back">{x.accepted ? "Keep it" : "Go back"}</button>
        <button type="button" className={x.accepted ? PILL_STOP : PILL_MAIN} disabled={busy || full} onClick={go} data-action="replace">
          {busy ? "Replacing…" : x.accepted ? "Cancel it and replace" : <><Check className="w-3.5 h-3.5" />Replace, make it R{x.next}</>}</button>
      </>
    }>
      <div className="flex flex-col gap-3 text-[13.5px] text-cream/85" data-replace-dialog={x.ref}>
        <Facts refText={x.ref} path={x.path} status={x.status} cents={x.total_cents} line={`${x.archived ? "Archived. " : ""}${x.line}`} />
        {x.draft && <Facts refText={x.draft.ref} path={x.draft.path} status="draft" cents={x.draft.total_cents} line={x.draft.line} />}
        <p className="text-[14.5px] text-cream" data-becomes>{x.accepted ? "To replace it, it has to be canceled." : "Would you like to replace it?"} {yours} {x.accepted ? "then becomes" : "becomes"} <strong className="whitespace-nowrap">{next}</strong>{x.accepted ? ", and needs the customer’s acceptance again" : ""}.</p>
        {x.accepted ? (
          <label className="block"><span className={LABEL}>Why it is canceled (your team sees this, never the customer)</span>
            <textarea className={`${FIELD} w-full resize-y`} rows={2} maxLength={500} value={reason} aria-label="Why it is canceled" autoFocus placeholder="Customer added an island"
              style={asked && !reason.trim() ? { borderColor: "#e8b56a" } : undefined} onChange={(e) => setReason(e.target.value)} />
            {asked && !reason.trim() && <span className="text-[12px]" style={{ color: "#e8b56a" }} role="alert">Say why it is canceled first.</span>}</label>
        ) : null}
        <ul className="list-disc pl-5 flex flex-col gap-1 text-cream/75">
          {x.accepted ? <li>The customer’s link to {x.ref} says at once that it is canceled. Who accepted it, when and for how much are kept.</li>
            : sent && x.status !== "canceled" ? <li>The customer keeps {x.ref} until you send R{x.next}. Then its link says it is outdated.</li> : null}
          {(x.draft || !sent) && <li>{x.draft ? x.draft.ref : "The older draft"}, never sent, is kept as it is, read only, for the team to open.</li>}
          {sent && <li>{x.ref} stays on the quote for the team to open{x.archived ? ", and is restored from the archive" : ""}.</li>}
          {!sent && x.archived && <li>It is restored from the archive.</li>}
        </ul>
        {x.held && (
          <p className="flex items-start gap-2 rounded-lg border px-3 py-2" style={{ color: "#e8b56a", borderColor: "rgba(232,181,106,0.45)" }} data-held-by>
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /><span>{x.held} has {x.draft ? x.draft.ref : x.ref} open now. Ask them to close it first.</span></p>
        )}
        {full && <p style={{ color: "#e8b56a" }}>It has 99 revisions, the most an estimate can have.</p>}
        {children}
      </div>
    </Modal>
  );
}
