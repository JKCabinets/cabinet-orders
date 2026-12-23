"use client";

/**
 * Link to Custom Quote (2026-12-22, item 18 part 1d; SESSION-HANDOFF-2026-11-06.md §6.43
 * point 4; Garrett: "when a custom quote already exists and a designer is trying to
 * create a new estimate"). One search, opened on this customer's own quotes -- by the
 * email typed on the estimate, else the phone, else the name -- each with its rooms and
 * the estimate it has. Link brings its rooms and finishes in, as Link & import does; a
 * quote that has an estimate asks to replace it (ReplaceDialog).
 */
import { useEffect, useRef, useState } from "react";
import { FolderOpen, Link2, Search, X } from "lucide-react";
import { EstimateStatus } from "@/components/EstimateStatus";
import { PILL } from "@/components/pill";
import { money } from "@/lib/estimateMath";
import type { ExistingEstimate } from "@/lib/estimateRevisions";
import { FIELD, KICKER, LABEL, Modal } from "./ui";

export type FoundJob = { id: string; name: string; customer: string; email: string; phone: string; address: string; archived: boolean; rooms: string[]; lines: number; created_on: string;
  /** The estimate it has already; null when none. */
  existing: ExistingEstimate | null };
const listWords = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** The quotes a term finds; null when they could not be read. */
async function quotesFor(term: string, except: string): Promise<FoundJob[] | null> {
  try {
    const res = await fetch(`/api/estimates/search?q=${encodeURIComponent(term)}&except=${encodeURIComponent(except)}`, { cache: "no-store" });
    const body = await res.json().catch(() => null);
    return res.ok && Array.isArray(body?.jobs) ? body.jobs as FoundJob[] : null;
  } catch { return null; }
}

/** What a quote has already, in its row: "JK-EST-1003, $14,607.80" and its status; or "No estimate yet". */
export function QuoteEstimate({ x }: { x: ExistingEstimate | null }) {
  if (!x) return <p className="text-[12.5px] text-cream/60">No estimate yet</p>;
  return <p className="text-[12.5px] text-cream/80 flex flex-wrap items-center gap-2" data-has-estimate={x.ref}>{x.ref}, {money(x.total_cents)} <EstimateStatus status={x.archived ? "archived" : x.status} />{x.draft && <span className="text-cream/60">{x.draft.ref} in progress</span>}</p>;
}

export function LinkDialog({ customer, ownRef, linked, kept, busy, error, hidden = false, onClose, onPick }: {
  customer: { name: string; phone: string; email: string }; ownRef: string;
  /** The quote it is linked to now. */
  linked: string | null;
  /** The accepted revision that keeps it with its quote; null when none does. */
  kept: string | null;
  /** The quote being linked. */
  busy: string | null; error: string | null;
  /** While its question is asked over it: kept as it was, so Go back finds the same list. */
  hidden?: boolean; onClose: () => void; onPick: (j: FoundJob) => void;
}) {
  const [q, setQ] = useState<string | null>(null);   // null: still looking for this customer's own
  const [jobs, setJobs] = useState<FoundJob[] | null>(null);
  const [own, setOwn] = useState(false);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const first = useRef([customer.email, customer.phone, customer.name].map((x) => x.trim()).filter((x) => x.length >= 2));

  // Opened on the customer's own: their email, else their phone, else their name -- the first that finds one.
  useEffect(() => {
    const n = ++seq.current;
    (async () => {
      let term = "", found: FoundJob[] | null = [];
      for (term of first.current) { found = await quotesFor(term, ownRef); if (n !== seq.current) return; if (found === null || found.length) break; }
      setQ(term); setJobs(found ?? []); setFailed(found === null); setOwn(!!found?.length);
    })();
  }, [ownRef]);
  const search = (v: string) => { setQ(v); setOwn(false); };
  useEffect(() => {
    if (q === null || own) return;
    const term = q.trim();
    if (term.length < 2) { setJobs([]); return; }
    const n = ++seq.current;
    const t = setTimeout(async () => { const found = await quotesFor(term, ownRef); if (n === seq.current) { setJobs(found ?? []); setFailed(found === null); } }, 300);
    return () => clearTimeout(t);
  }, [q, own, ownRef]);

  if (hidden) return null;
  const looking = q === null;
  return (
    <Modal title="Link to custom quote" kicker={ownRef} onClose={onClose} footer={
      <>
        {error && <span className="flex-1 min-w-[220px] text-[13px]" style={{ color: "#e89090" }} role="alert" data-link-error>{error}</span>}
        <button type="button" className={PILL} onClick={onClose}>Close</button>
      </>
    }>
      <div className="flex flex-col gap-3" data-link-dialog>
        <label><span className={LABEL}>Find a quote by name, phone, email or job number</span>
          <div className={`${FIELD} flex items-center gap-2`}>
            <Search className="w-4 h-4 text-cream/50 shrink-0" />
            <input value={q ?? ""} disabled={looking} onChange={(e) => search(e.target.value)} aria-label="Find a custom quote" maxLength={100} placeholder={looking ? "Looking for this customer’s quotes…" : "Name, phone, email or job number"}
              className="bg-transparent outline-none flex-1 min-w-0 text-[13px] text-cream" />
            {q && <button type="button" aria-label="Clear the search" onClick={() => search("")} className="text-cream/55 hover:text-cream"><X className="w-4 h-4" /></button>}
          </div></label>
        {looking && <p className="text-[12.5px] text-cream/60">Looking for this customer&rsquo;s quotes…</p>}
        {jobs !== null && jobs.length > 0 && <p className={KICKER}>{own ? "This customer’s quotes" : "Custom quotes"}</p>}
        <div className="flex flex-col gap-2" data-quotes>
          {(jobs ?? []).map((j) => (
            <div key={j.id} className="rounded-xl border border-white/20 bg-black/10 px-4 py-3 flex flex-wrap items-center gap-3" data-quote={j.id}>
              <FolderOpen className="w-4 h-4 text-cream/60 shrink-0" />
              <div className="flex-1 min-w-[200px]">
                <p className="text-[14.5px] text-cream font-medium">{j.id} · {j.customer || j.name}</p>
                <p className="text-[12.5px] text-cream/70">{j.rooms.length ? listWords(j.rooms) : "No rooms named"}{j.lines ? ` · ${j.lines} SKU line${j.lines > 1 ? "s" : ""}` : ""}{j.archived ? " · archived" : ""}</p>
                <QuoteEstimate x={j.existing} />
              </div>
              <button type="button" className={PILL} disabled={busy !== null || linked === j.id || (!!kept && !!linked)} onClick={() => onPick(j)} data-action="pick-quote"
                title={kept && linked && linked !== j.id ? `${kept} is accepted, so it stays with ${linked}` : undefined}>
                <Link2 className="w-3.5 h-3.5" />{linked === j.id ? "Linked" : busy === j.id ? "Linking…" : "Link"}</button>
            </div>
          ))}
        </div>
        {jobs !== null && jobs.length === 0 && !looking && (
          <p className="text-[12.5px] text-cream/65">{failed ? "The quotes could not be read. Check your connection and search again."
            : q!.trim().length < 2 ? "Type at least two characters." : `No custom quote found for “${q!.trim()}”. Go back to Save & Create Custom Quote to make one.`}</p>
        )}
        <p className="text-[12.5px] text-cream/60">Linking brings in the quote&rsquo;s rooms and finishes.</p>
      </div>
    </Modal>
  );
}
