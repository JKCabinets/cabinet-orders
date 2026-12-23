"use client";

/**
 * Customer & project (2026-12-17, item 18 part 1b; SESSION-HANDOFF-2026-11-06.md
 * §6.28 point 1; the mockup's pages 1-3).
 *
 *   - ONE search: "Find a customer or job by name, phone, email or job number"
 *     -- customers from the OMS's own records (Use customer fills the four
 *     fields, asking before it replaces typed ones), and custom jobs (Link &
 *     import: linked, and its customer, rooms, finishes, booking and SKU lines
 *     brought in -- on an estimate with rooms already, asked first: add them,
 *     or link only); Enter manually opens the fields.
 *   - the estimate's date, Valid through (30 or 60 days, or a date) and
 *     Prepared by ("Choose team member").
 *   - retail or trade, as Shopify says (the server asks; Check again), or a
 *     Manager's setting with its reason.
 *   - chosen, the card folds to one line: name, city · email, Valid through,
 *     Prepared by.
 *   - (1c, §6.33 point 4; 1d, §6.43 point 4) no custom quote linked:
 *       SAVE & CREATE CUSTOM QUOTE -- one press: what is typed here is saved, a
 *       custom quote is made of it (its customer, and its rooms and finishes as the
 *       job's specs), claimed by you and linked. It says Saving…, then Creating…;
 *       what stops it is said beside the button. No name yet: it goes to that field;
 *       LINK TO CUSTOM QUOTE -- one that exists (LinkDialog).
 *     Send and Mark as sent need one.
 *   - ⚠ ONE CUSTOM QUOTE, ONE ESTIMATE NUMBER (1d, §6.43 point 5): a quote that has
 *     an estimate asks to replace it (ReplaceDialog), from the search here too.
 *   - (1d, §6.36 R5) ⚠ an ACCEPTED estimate stays with its quote: no Unlink, no
 *     other job linked, while one of its revisions is accepted.
 */
import { useEffect, useRef, useState } from "react";
import { Briefcase, Check, ChevronDown, FolderOpen, Link2, Pencil, RefreshCw, Search, User, X } from "lucide-react";
import type { EstimateDoc, CustomerKind } from "@/lib/estimateDoc";
import { addDays, longDate, shortDate } from "@/lib/estimateMath";
import type { ExistingEstimate } from "@/lib/estimateRevisions";
import { PILL, PILL_MAIN, PILL_SMALL, PILL_STOP_ASK, pillToggle } from "@/components/pill";
import { LinkDialog, QuoteEstimate, type FoundJob } from "./LinkDialog";
import { ReplaceDialog } from "./ReplaceDialog";
import { Card, FIELD, KICKER, LABEL, Modal } from "./ui";

type Edit = (fn: (d: EstimateDoc) => void) => void;
type Member = { id: string; name: string; active: boolean };
type FoundCustomer = { name: string; email: string; phone: string; address: string; last: string; sources: string[] };
/** What linking came to: done; or why not -- with the quote's estimate, when it has one to ask about. */
export type LinkResult = { ok: true } | { ok: false; message: string; existing?: ExistingEstimate | null };
export type Replacing = { number: number; seen: string; reason: string };
const PHOENIX = "America/Phoenix";
const clock = (at: string | null) => (at ? new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: PHOENIX }) : "");

/** "123 Sample Lane, Queen Creek, AZ" -> "Queen Creek, AZ". */
export const cityOf = (address: string): string => {
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  return parts.length >= 3 ? parts.slice(-2).join(", ").replace(/\s+\d{5}(-\d{4})?$/, "") : parts.length === 2 ? parts[1] : "";
};
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "—";
const listWords = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function kindWords(k: CustomerKind): { text: string; tone: "ok" | "warn" | "plain" } {
  if (k.source === "manager") {
    return { text: `${k.trade ? `Trade account${k.tier_name ? ` · ${k.tier_name}` : ""}` : "Retail customer"} — set by ${k.by || "a Manager"}: ${k.reason}`, tone: "plain" };
  }
  if (k.trade === true) return { text: `Trade account${k.tier_name ? ` · ${k.tier_name}` : " · tier not known"}${k.reason ? ` (${k.reason})` : ""}`, tone: k.tier_bp === null ? "warn" : "ok" };
  if (k.trade === false) return { text: `Retail customer${k.reason ? ` (${k.reason})` : ""}`, tone: "plain" };
  return { text: k.reason ? `Retail or trade not known: ${k.reason}` : "Retail or trade: asked of Shopify when saved", tone: "warn" };
}

export function CustomerCard({ doc, edit, readOnly, issued, ownRef, team, me, job, onLink, onUnlink, onRecheck, rechecking, onCreateJob, kept }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; team: Member[]; me: { id: string; access: "estimates" | "manager" };
  /** Sent: it can still be linked to a quote, but nothing is brought in, and it keeps its number. */
  issued: boolean;
  /** "JK-EST-1042": the estimate's own number. */
  ownRef: string;
  job: { id: string; name: string } | null;
  onLink: (jobId: string, importIt: boolean, replaceCustomer: boolean, replace: Replacing | null) => Promise<LinkResult>;
  onUnlink: () => void; onRecheck: () => void; rechecking: boolean;
  /** 1c: make a custom quote from this estimate and link it. `say`: where it is; its answer: why not, or null when done. */
  onCreateJob: (say: (now: "saving" | "creating") => void) => Promise<string | null>;
  /** 1d: the accepted revision that keeps this estimate with its quote ("JK-EST-1042"), or null. */
  kept: string | null;
}) {
  const c = doc.customer;
  const chosen = !!(c.name.trim() && (c.email.trim() || c.phone.trim()));
  const [open, setOpen] = useState(!chosen);
  const [manual, setManual] = useState(chosen || !!(c.name || c.email || c.phone || c.address));
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ customers: FoundCustomer[]; jobs: FoundJob[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [ask, setAsk] = useState<FoundJob | null>(null);
  const [kindForm, setKindForm] = useState(false);
  const [creating, setCreating] = useState<"saving" | "creating" | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [linking, setLinking] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<{ job: FoundJob; existing: ExistingEstimate } | null>(null);
  const [withRooms, setWithRooms] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  /** ⚠ ONE PRESS (§6.43 point 4): saved, then made and linked; whatever stops it is said here. */
  const createJob = async () => {
    if (creating) return;
    setCreateError(null);
    if (!c.name.trim()) {
      setCreateError("Add the customer's name first.");
      setManual(true);
      setTimeout(() => { nameField.current?.scrollIntoView({ behavior: "smooth", block: "center" }); nameField.current?.focus(); }, 60);
      return;
    }
    setCreating("saving");
    try { setCreateError(await onCreateJob(setCreating)); } finally { setCreating(null); }
  };

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setFound(null); return; }
    const n = ++seq.current;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/estimates/search?q=${encodeURIComponent(term)}&except=${encodeURIComponent(ownRef)}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (n === seq.current) setFound(res.ok && body ? { customers: body.customers ?? [], jobs: body.jobs ?? [] } : { customers: [], jobs: [] });
      } catch { if (n === seq.current) setFound({ customers: [], jobs: [] }); } finally { if (n === seq.current) setSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [q, ownRef]);

  const typed = [c.name, c.phone, c.email, c.address].some((v) => v.trim());
  const useCustomer = (f: FoundCustomer) => {
    const differs = (["name", "phone", "email", "address"] as const).some((k) => c[k].trim() && (f[k] ?? "").trim() && c[k].trim() !== f[k].trim());
    if (differs && !window.confirm(`Replace the customer's details typed here with ${f.name || f.email}'s?`)) return;
    edit((d) => { d.customer = { ...d.customer, name: f.name || d.customer.name, phone: f.phone || d.customer.phone, email: f.email || d.customer.email, address: f.address || d.customer.address }; });
    setQ(""); setFound(null); setManual(true);
  };
  /** A quote chosen: one with an estimate asks to replace it; rooms on both sides, whether to add its; else linked. */
  const pick = (j: FoundJob) => {
    setLinkError(null);
    if (issued) {
      if (j.existing) setLinkError(`${ownRef} was sent already, so it keeps its number, and ${j.id} has ${j.existing.ref}. Duplicate this one, and link the copy.`);
      else void linkJob(j, false, null);
      return;
    }
    if (j.existing) { setWithRooms(false); setReplacing({ job: j, existing: j.existing }); return; }
    if (doc.rooms.length > 0) setAsk(j); else void linkJob(j, true, null);
  };
  const linkJob = async (j: FoundJob, importIt: boolean, over: Replacing | null) => {
    if (linking) return;
    const differs = typed && (["name", "phone", "email", "address"] as const).some((k) => {
      const from = k === "name" ? j.customer : j[k];
      return c[k].trim() && from.trim() && c[k].trim() !== from.trim();
    });
    const replace = importIt && differs ? window.confirm(`Replace the customer's details typed here with the job's (${j.customer || j.name})? Cancel keeps yours and fills only the blank ones.`) : !typed;
    setLinking(j.id); setLinkError(null);
    try {
      const r = await onLink(j.id, importIt, replace, over);
      if (r.ok) { setQ(""); setFound(null); setAsk(null); setFinding(false); setReplacing(null); setManual(true); return; }
      setLinkError(r.message);
      // The quote's estimate as it is now: asked about, or shown again.
      if (r.existing) { setAsk(null); setReplacing({ job: j, existing: r.existing }); if (!over) setLinkError(null); }
      else if (r.existing === null) { setReplacing(null); setFinding(true); }
    } finally { setLinking(null); }
  };

  const k = c.kind;
  const kw = kindWords(k);
  const validChoice = doc.valid_days === 30 ? "30" : doc.valid_days === 60 ? "60" : "date";
  const roster = [...team.filter((t) => t.id === me.id && t.active), ...team.filter((t) => t.active && t.id !== me.id)];

  if (!open && chosen) {
    return (
      <section className="glass-sage rounded-panel px-5 py-3.5 flex items-center gap-3.5 cursor-pointer" data-panel="customer" data-folded
        onClick={() => setOpen(true)} role="button" aria-expanded={false} aria-label="Customer and project">
        <span className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-[13px] text-cream/85 shrink-0">{initials(c.name)}</span>
        <div className="flex-1 min-w-0">
          <p className="text-[16px] text-cream font-medium truncate">{c.name}</p>
          <p className="text-[12.5px] text-cream/65 truncate">{[cityOf(c.address), c.email || c.phone].filter(Boolean).join("  ·  ")}{job ? `  ·  ${job.id}` : "  ·  no custom quote linked"}</p>
        </div>
        <div className="text-right">
          <p className="text-[13px] text-cream font-medium">Valid through {shortDate(doc.valid_until)}</p>
          <p className="text-[12px] text-cream/65">{doc.prepared_by.name ? `Prepared by ${doc.prepared_by.name}` : "Prepared by: choose"}</p>
        </div>
        <ChevronDown className="w-4 h-4 text-cream/55" />
      </section>
    );
  }

  return (
    <Card title="Customer & project" testid="customer" right={chosen ? <button type="button" className={PILL_SMALL} onClick={() => setOpen(false)}>Done</button> : undefined}>
      {!readOnly && (
        <div className={`${FIELD} flex items-center gap-2 mb-3`}>
          <Search className="w-4 h-4 text-cream/50 shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a customer or job" maxLength={100}
            placeholder="Find a customer or job by name, phone, email or job number" className="bg-transparent outline-none flex-1 text-[13px] text-cream" />
          {q && <button type="button" aria-label="Clear the search" onClick={() => setQ("")} className="text-cream/55 hover:text-cream"><X className="w-4 h-4" /></button>}
        </div>
      )}
      {found && (
        <div className="flex flex-col gap-3 mb-3" data-search-results>
          {searching && <p className="text-[12px] text-cream/50">Searching…</p>}
          {found.customers.length > 0 && <p className={KICKER}>Customers</p>}
          {found.customers.map((f) => (
            <div key={`${f.email}|${f.phone}|${f.name}`} className="rounded-xl border border-white/12 bg-white/3 px-4 py-3 flex items-center gap-3" data-found-customer={f.email || f.phone}>
              <User className="w-4 h-4 text-cream/60 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] text-cream font-medium truncate">{f.name || "(no name)"}</p>
                <p className="text-[12.5px] text-cream/70 truncate">{[f.email, f.phone].filter(Boolean).join("  ·  ")}</p>
                {f.address && <p className="text-[12.5px] text-cream/60 truncate">{f.address}</p>}
                <p className="text-[11px] text-cream/45">{f.sources.join(", ")} · last {longDate(f.last)}</p>
              </div>
              <button type="button" className={PILL} onClick={() => useCustomer(f)}><User className="w-3.5 h-3.5" />Use customer</button>
            </div>
          ))}
          {found.jobs.length > 0 && <p className={KICKER}>Custom jobs</p>}
          {found.jobs.map((j) => (
            <div key={j.id} className="rounded-xl border border-white/12 bg-white/3 px-4 py-3 flex items-center gap-3" data-found-job={j.id}>
              <FolderOpen className="w-4 h-4 text-cream/60 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] text-cream font-medium truncate">{j.id}  ·  {j.customer || j.name}</p>
                {j.address && <p className="text-[12.5px] text-cream/65 truncate">{j.address}</p>}
                <p className="text-[12px] text-cream/55">Rooms to import</p>
                <p className="text-[13px] text-cream/85">{j.rooms.length ? listWords(j.rooms) : "None named"}{j.lines ? `  ·  ${j.lines} SKU line${j.lines > 1 ? "s" : ""}` : ""}</p>
                {j.existing && <QuoteEstimate x={j.existing} />}
              </div>
              <button type="button" className={PILL} disabled={readOnly || linking !== null || job?.id === j.id || (!!kept && !!job)}
                title={kept && job && job.id !== j.id ? `${kept} is accepted, so it stays with ${job.id}` : undefined}
                onClick={() => pick(j)}>
                <FolderOpen className="w-3.5 h-3.5" />{job?.id === j.id ? "Linked" : linking === j.id ? "Linking…" : "Link & import"}
              </button>
            </div>
          ))}
          {linkError && !finding && !ask && !replacing && <p className="text-[13px]" style={{ color: "#e89090" }} role="alert" data-link-error>{linkError}</p>}
          {!searching && found.customers.length === 0 && found.jobs.length === 0 && <p className="text-[12.5px] text-cream/55">Nothing found for “{q.trim()}”.</p>}
        </div>
      )}
      {!manual && !readOnly && (
        <div className="rounded-xl border border-white/12 bg-white/3 px-4 py-3 flex items-center gap-3 mb-3">
          <div className="flex-1">
            <p className="text-[14.5px] text-cream font-medium">New customer</p>
            <p className="text-[12.5px] text-cream/65">Enter the contact and project details on this estimate.</p>
          </div>
          <button type="button" className={PILL} onClick={() => setManual(true)}><Pencil className="w-3.5 h-3.5" />Enter manually</button>
        </div>
      )}
      {(manual || readOnly) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2.5 mb-3">
          {([["name", "Customer name"], ["phone", "Phone"], ["email", "Email"], ["address", "Project address"]] as const).map(([key, label]) => (
            <label key={key}><span className={LABEL}>{label}</span>
              <input ref={key === "name" ? nameField : undefined} className={`${FIELD} w-full`} value={c[key]} maxLength={500} disabled={readOnly} aria-label={label} data-field={`customer.${key}`}
                onChange={(e) => { const v = e.target.value; edit((d) => { d.customer[key] = v; }); }} /></label>
          ))}
        </div>
      )}
      {(manual || readOnly || chosen) && (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] mb-3" data-kind={k.source}>
          <Briefcase className="w-3.5 h-3.5 text-cream/55" />
          <span style={{ color: kw.tone === "ok" ? "#a0cc7a" : kw.tone === "warn" ? "#e8b56a" : "rgba(240,236,228,0.8)" }}>{kw.text}</span>
          {k.checked_at && k.source !== "manager" && <span className="text-cream/45">· checked {clock(k.checked_at)}</span>}
          {!readOnly && k.source !== "manager" && (c.email.trim() || c.phone.trim()) && (
            <button type="button" className={PILL_SMALL} disabled={rechecking} onClick={onRecheck}><RefreshCw className="w-3 h-3" />{rechecking ? "Checking…" : "Check again"}</button>
          )}
          {!readOnly && me.access === "manager" && (
            <button type="button" className={PILL_SMALL} onClick={() => setKindForm(true)}>{k.source === "manager" ? "Change" : "Set by hand"}</button>
          )}
          {!readOnly && me.access === "manager" && k.source === "manager" && (
            <button type="button" className={PILL_SMALL} onClick={() => edit((d) => { d.customer.kind = { source: "unknown", trade: null, tier_bp: null, tier_name: "", company: "", checked_at: null, looked_up: "", reason: "", by: "" }; })}>Back to Shopify's</button>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 border-t border-white/10 pt-3">
        <label><span className={LABEL}>Estimate date</span>
          <input type="date" className={`${FIELD} w-full`} value={doc.date} disabled={readOnly} aria-label="Estimate date"
            onChange={(e) => { const v = e.target.value; if (v) edit((d) => { d.date = v; if (d.valid_days === null && d.valid_until < v) d.valid_until = v; }); }} /></label>
        <label><span className={LABEL}>Valid through</span>
          <select className={`${FIELD} w-full`} value={validChoice} disabled={readOnly} aria-label="Valid through"
            onChange={(e) => edit((d) => { if (e.target.value === "date") { d.valid_days = null; } else { d.valid_days = Number(e.target.value); d.valid_until = addDays(d.date, d.valid_days); } })}>
            <option value="30">{shortDate(addDays(doc.date, 30))}  ·  30 days</option>
            <option value="60">{shortDate(addDays(doc.date, 60))}  ·  60 days</option>
            <option value="date">{validChoice === "date" ? `${shortDate(doc.valid_until)}  ·  a date` : "A date…"}</option>
          </select>
          {validChoice === "date" && (
            <input type="date" className={`${FIELD} w-full mt-1.5`} value={doc.valid_until} min={doc.date} disabled={readOnly} aria-label="Valid through date"
              onChange={(e) => { const v = e.target.value; if (v && v >= doc.date) edit((d) => { d.valid_days = null; d.valid_until = v; }); }} />
          )}
        </label>
        <label><span className={LABEL}>Prepared by</span>
          <select className={`${FIELD} w-full`} value={doc.prepared_by.id ?? ""} disabled={readOnly} aria-label="Prepared by" data-field="prepared_by"
            onChange={(e) => { const m = team.find((t) => t.id === e.target.value); edit((d) => { d.prepared_by = m ? { id: m.id, name: m.name } : { id: null, name: "" }; }); }}>
            <option value="">Choose team member</option>
            {doc.prepared_by.id && !roster.some((t) => t.id === doc.prepared_by.id) && <option value={doc.prepared_by.id}>{doc.prepared_by.name}</option>}
            {roster.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select></label>
      </div>
      {doc.valid_note && <p className="text-[12px] text-cream/60 mt-2" data-valid-note>{doc.valid_note}</p>}
      {job && (
        <div className="mt-3 text-[12.5px] text-cream/75 flex flex-wrap items-center gap-2" data-job={job.id} data-field="job">
          <FolderOpen className="w-3.5 h-3.5 text-cream/55" />
          <span>Linked to custom quote <span className="font-mono text-cream">{job.id}</span> — {job.name}</span>
          {!readOnly && !kept && <button type="button" className={PILL_STOP_ASK} onClick={onUnlink}>Unlink</button>}
          {kept && <span className="text-cream/55" data-job-kept>· {kept} is accepted, so it stays with this quote</span>}
        </div>
      )}
      {!job && (!readOnly || issued) && (
        <div className="mt-3 rounded-xl border border-white/12 bg-white/3 px-4 py-3" data-field="job" data-no-job>
          <p className="text-[14px] text-cream font-medium">No custom quote linked</p>
          <p className="text-[12.5px] text-cream/65">An estimate is sent from its custom quote.</p>
          <div className="flex flex-wrap items-center gap-2.5 mt-2.5">
            <button type="button" className={PILL_MAIN} disabled={creating !== null || linking !== null} onClick={() => void createJob()} data-action="create-quote">
              <Check className="w-3.5 h-3.5" />{creating === "saving" ? "Saving…" : creating === "creating" ? "Creating…" : "Save & Create Custom Quote"}</button>
            <button type="button" className={PILL} disabled={creating !== null || linking !== null} onClick={() => { setLinkError(null); setFinding(true); }} data-action="link-quote">
              <Link2 className="w-3.5 h-3.5" />Link to Custom Quote</button>
          </div>
          {createError ? <p className="text-[13px] mt-2" style={{ color: "#e8b56a" }} role="alert" data-create-error>{createError}</p>
            : <p className="text-[12px] text-cream/60 mt-2">Save & Create keeps the details above, makes a new custom quote in your name and links it.</p>}
        </div>
      )}
      {!job && readOnly && !issued && (
        <div className="mt-3 text-[12.5px] text-cream/65" data-field="job" data-no-job>
          <p>No custom quote linked.</p>
          {/* Taken over by someone in the moment it was pressed: said here too, the button gone. */}
          {createError && <p className="text-[13px] mt-1" style={{ color: "#e8b56a" }} role="alert" data-create-error>{createError}</p>}
        </div>
      )}

      {finding && (
        <LinkDialog hidden={!!ask || !!replacing} customer={c} ownRef={ownRef} linked={job?.id ?? null} kept={kept} busy={linking} error={linkError} onClose={() => { setFinding(false); setLinkError(null); }} onPick={pick} />
      )}
      {replacing && (
        <ReplaceDialog existing={replacing.existing} who={replacing.job.customer || replacing.job.name} yours="Yours" busy={linking !== null} error={linkError}
          onClose={() => { setReplacing(null); setLinkError(null); }}
          onReplace={(reason) => void linkJob(replacing.job, doc.rooms.length === 0 || withRooms, { number: replacing.existing.number, seen: replacing.existing.seen, reason })}>
          {replacing.job.rooms.length + replacing.job.lines > 0 && (doc.rooms.length === 0
            ? <p className="text-[12.5px] text-cream/70" data-brings>The quote&rsquo;s rooms come in with it: {replacing.job.rooms.length ? listWords(replacing.job.rooms) : `${replacing.job.lines} SKU lines`}.</p>
            : (
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-cream/80" role="group" aria-label="The quote's rooms">
                <span className="flex-1 min-w-[200px]">The quote&rsquo;s own rooms ({replacing.job.rooms.length ? listWords(replacing.job.rooms) : `${replacing.job.lines} SKU lines`}):</span>
                <button type="button" aria-pressed={!withRooms} onClick={() => setWithRooms(false)} className={pillToggle(!withRooms)}>Leave them out</button>
                <button type="button" aria-pressed={withRooms} onClick={() => setWithRooms(true)} className={pillToggle(withRooms)}>Add them after yours</button>
              </div>
            ))}
        </ReplaceDialog>
      )}
      {ask && (
        <Modal title="Link & import" kicker={`${ask.id} · ${ask.customer || ask.name}`} onClose={() => setAsk(null)} footer={
          <>
            {linkError && <span className="flex-1 min-w-[220px] text-[13px]" style={{ color: "#e89090" }} role="alert" data-link-error>{linkError}</span>}
            <button type="button" className={PILL} disabled={linking !== null} onClick={() => { setAsk(null); setLinkError(null); }}>Cancel</button>
            <button type="button" className={PILL} disabled={linking !== null} onClick={() => void linkJob(ask, false, null)}>Link only</button>
            <button type="button" className={PILL_MAIN} disabled={linking !== null} onClick={() => void linkJob(ask, true, null)}>{linking ? "Linking…" : "Add its rooms"}</button>
          </>
        }>
          <p className="text-[13.5px] text-cream/85">This estimate has {doc.rooms.length} room{doc.rooms.length > 1 ? "s" : ""} already. Add the job's rooms after them ({ask.rooms.length ? listWords(ask.rooms) : "none named"}{ask.lines ? `, ${ask.lines} SKU lines` : ""}), or link the estimate to the job only?</p>
        </Modal>
      )}
      {kindForm && <KindForm kind={k} onClose={() => setKindForm(false)} onSave={(nk) => { edit((d) => { d.customer.kind = nk; }); setKindForm(false); }} />}
    </Card>
  );
}

/** A Manager's setting: retail, or trade at 5% or 10%, with the reason (kept and on the trail). */
function KindForm({ kind, onClose, onSave }: { kind: CustomerKind; onClose: () => void; onSave: (k: CustomerKind) => void }) {
  const start = kind.trade === true ? (kind.tier_bp === 500 ? "t5" : "t10") : "retail";
  const [v, setV] = useState<"retail" | "t5" | "t10">(start);
  const [reason, setReason] = useState(kind.source === "manager" ? kind.reason : "");
  return (
    <Modal title="Retail or trade, by hand" kicker="A Manager's setting" onClose={onClose} footer={
      <>
        <button type="button" className={PILL} onClick={onClose}>Cancel</button>
        <button type="button" className={PILL_MAIN} disabled={!reason.trim()} onClick={() => onSave({
          source: "manager", trade: v !== "retail", tier_bp: v === "t5" ? 500 : v === "t10" ? 1000 : null, tier_name: v === "t5" ? "Trade 5%" : v === "t10" ? "Trade 10%" : "",
          company: "", checked_at: null, looked_up: "", reason: reason.trim().slice(0, 500), by: "",
        })}>Set</button>
      </>
    }>
      <p className="text-[13px] text-cream/75 mb-3">Shopify is the default. Set it by hand for an edge case — a contractor whose account isn't set up yet. The reason is kept and on the estimate's history.</p>
      <div className="flex gap-2 mb-3" role="group" aria-label="Retail or trade">
        {([["retail", "Retail"], ["t5", "Trade 5%"], ["t10", "Trade 10%"]] as const).map(([key, l]) => (
          <button key={key} type="button" aria-pressed={v === key} onClick={() => setV(key)}
            className={pillToggle(v === key)}>{l}</button>
        ))}
      </div>
      <label><span className={LABEL}>Why</span>
        <input className={`${FIELD} w-full`} value={reason} maxLength={500} aria-label="Why" placeholder="Not set up in Shopify yet" onChange={(e) => setReason(e.target.value)} /></label>
    </Modal>
  );
}
