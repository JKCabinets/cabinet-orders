"use client";

/**
 * The estimate builder (2026-12-17, item 18 part 1a; §6.23 and §6.24).
 *
 * ⚠ SAVING IS AUTOMATIC: two seconds after the last change, and on leaving;
 * "Saved 3:12 PM" in the header. A new estimate has no number until its first
 * save ("Not saved yet"); a job's prefill is not saved until it is changed or
 * Save is pressed.
 *
 * ⚠ ONE EDITOR AT A TIME: opening a draft takes its edit lease, renewed every
 * 30 s while the page is open and lapsing two minutes after it closes -- judged
 * by the database's clock. Anyone else sees it read-only: "Jackie Martin is
 * editing this (since 3:12 PM)", with Take over, which asks first; the first
 * editor's next save or renewal tells them plainly. Every save still names the
 * version it started from: a newer save is a conflict with two choices -- load
 * theirs (yours dropped), or save yours over theirs.
 *
 * The totals are lib/estimateMath's, live, and the server's on every save; the
 * terms the server owns (tax treatment, a promotion's terms, the credit, Valid
 * until's hold) are settled here the same way (lib/estimateDoc settle).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Copy, Save, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EstimateStatus } from "@/components/EstimateStatus";
import { PILL, PILL_MAIN, PILL_NEUTRAL, PILL_SMALL } from "@/components/pill";
import { estimateRef, settle, type CabinetLine, type EstimateDoc } from "@/lib/estimateDoc";
import { addDays, estimateTotals, longDate } from "@/lib/estimateMath";
import { RoomsEditor } from "./RoomsEditor";
import {
  DeliveryTaxPanel, DiscountPanel, MeasuringPanel, NotesPanel, Panel, TotalsPanel,
  type BuilderContext, type CustomerBooking, type Purchase,
} from "./SidePanels";
import { FIELD, LABEL } from "./inputs";

const PHOENIX = "America/Phoenix";
const clock = (at: string | null | undefined) => (at ? new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: PHOENIX }) : "");
const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: PHOENIX });
const RENEW_MS = 30_000;
const AUTOSAVE_MS = 2_000;
const KEEPALIVE_MAX = 60_000;

type Member = { id: string; name: string; active: boolean };
type Me = { id: string; name: string; access: "estimates" | "manager" };
type Event = { revision: number | null; event: string; by_name: string; at: string; detail: Record<string, unknown> };
type Loaded = {
  ctx: BuilderContext; team: Member[]; me: Me; today: string;
  number: number | null; ref: string | null; revision: number; status: string; storedStatus: string;
  job: { id: string; name: string } | null; events: Event[];
};
type Holder = { name: string; since: string | null; lost: boolean };
type Conflict = { doc: EstimateDoc; version: number; saved_by_name: string | null; saved_at: string | null };

const EVENT_WORDS: Record<string, string> = {
  made: "Made", taken_over: "Taken over", linked: "Linked to a job", unlinked: "Unlinked from its job", draft_deleted: "A draft deleted", deleted: "Deleted",
};

export function EstimateBuilder({ refParam, job }: { refParam: string | null; job: string | null }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [doc, setDocState] = useState<EstimateDoc | null>(null);
  const [dirty, setDirtyState] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lease, setLease] = useState<"mine" | "none" | Holder>("none");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [bookings, setBookings] = useState<CustomerBooking[] | null>(null);
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);

  const docRef = useRef<EstimateDoc | null>(null);
  const dirtyRef = useRef(false);
  const versionRef = useRef<number | null>(null);
  const refRef = useRef<string | null>(null);
  const savingRef = useRef(false);
  const leaseMineRef = useRef(false);
  const bookingsRef = useRef<CustomerBooking[] | null>(null);
  const loadedRef = useRef<Loaded | null>(null);
  const setDoc = (d: EstimateDoc) => { docRef.current = d; setDocState(d); };
  const setDirty = (v: boolean) => { dirtyRef.current = v; setDirtyState(v); };
  useEffect(() => { loadedRef.current = loaded; }, [loaded]);
  useEffect(() => { leaseMineRef.current = lease === "mine"; }, [lease]);

  const ctxFor = useCallback((d: EstimateDoc) => {
    const l = loadedRef.current!;
    const b = (bookingsRef.current ?? []).find((x) => x.id === d.measuring.booking_id);
    return { ...l.ctx, booking: b ? { id: b.id, booked_at: b.booked_at } : null };
  }, []);

  // ── Loading ──────────────────────────────────────────────────────────────
  const takeLease = useCallback(async (ref: string, take = false): Promise<boolean> => {
    try {
      const res = await fetch(`/api/estimates/${ref}/lease`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ take }) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) { setLease("mine"); return true; }
      if (res.status === 409 && body?.reason === "held") { setLease({ name: body.holder_name ?? "Someone else", since: body.since ?? null, lost: false }); return false; }
      setLease("none");
      return false;
    } catch { return false; }
  }, []);

  const load = useCallback(async () => {
    try {
      // ⚠ THE NUMBER IT HOLDS NOW, not the one it was opened with: a new
      // estimate's first save gives it one, and every reload after (Take over,
      // Load theirs, a link) is of THAT estimate -- never a fresh blank one.
      const target = refRef.current ?? refParam;
      const url = target ? `/api/estimates/${encodeURIComponent(target)}` : `/api/estimates/new${job ? `?job=${encodeURIComponent(job)}` : ""}`;
      const res = await fetch(url, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.context) { setLoadError(body?.message ?? `The estimate could not be read (${res.status}).`); return null; }
      const l: Loaded = target ? {
        ctx: body.context, team: body.team, me: body.me, today: body.today, number: body.number, ref: body.ref, revision: body.revision,
        status: body.rev.status, storedStatus: body.rev.stored_status, job: body.estimate.job, events: body.events,
      } : { ctx: body.context, team: body.team, me: body.me, today: body.today, number: null, ref: null, revision: 0, status: "draft",
        storedStatus: "draft", job: body.job, events: [] };
      loadedRef.current = l;
      setLoaded(l);
      setLoadError(null);
      refRef.current = l.ref;
      versionRef.current = target ? body.rev.version : null;
      setSavedAt(target ? body.rev.saved_at : null);
      setDoc(target ? body.rev.doc : body.doc);
      setDirty(false);
      setConflict(null);
      return l;
    } catch {
      setLoadError("The estimate could not be read. Check your connection and reload.");
      return null;
    }
  }, [refParam, job]);

  useEffect(() => {
    let live = true;
    (async () => {
      const l = await load();
      if (live && l?.ref && l.storedStatus === "draft") await takeLease(l.ref);
    })();
    return () => { live = false; };
  }, [load, takeLease]);

  // ── The customer's bookings and earlier purchases ────────────────────────
  const email = doc?.customer.email ?? "", phone = doc?.customer.phone ?? "";
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ email, phone, ...(refRef.current ? { estimate: refRef.current } : {}) });
        const res = await fetch(`/api/estimates/customer?${q}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!res.ok) return;
        bookingsRef.current = body.bookings ?? [];
        setBookings(body.bookings ?? []);
        setPurchases(body.purchases ?? []);
      } catch { /* shown as "Looking…" until the next change */ }
    }, 600);
    return () => clearTimeout(t);
  }, [loaded, email, phone]);

  // ── Editing ──────────────────────────────────────────────────────────────
  const readOnly = !loaded || !doc || loaded.storedStatus !== "draft" || (loaded.number !== null && lease !== "mine") || conflict !== null;
  const edit = useCallback((fn: (d: EstimateDoc) => void) => {
    const cur = docRef.current;
    if (!cur || !loadedRef.current) return;
    const next = structuredClone(cur);
    fn(next);
    setDoc(settle(next, ctxFor(next)));
    setDirty(true);
    setSaveError(null);
  }, [ctxFor]);

  // ── Saving ───────────────────────────────────────────────────────────────
  const adoptServer = (sent: EstimateDoc, server: EstimateDoc) => {
    // The server's settled terms win when nothing changed here meanwhile;
    // otherwise the next save carries the newer edits and is settled again.
    if (docRef.current === sent) { setDoc(server); setDirty(false); }
  };
  const refusal = (body: { error?: string; message?: string } | null, status: number) => {
    const text = body?.message ?? body?.error ?? `Not saved (${status}).`;
    if (body?.error && body.error.startsWith("credit_")) {
      // The credit was refused: it comes off here, and the rest saves.
      const cur = docRef.current;
      if (cur?.measuring.apply_credit) edit((d) => { d.measuring.apply_credit = false; });
    }
    setSaveError(text);
  };

  const save = useCallback(async (over?: number): Promise<boolean> => {
    const l = loadedRef.current;
    const sent = docRef.current;
    if (!l || !sent || savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    try {
      if (refRef.current === null) {
        const res = await fetch("/api/estimates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ doc: sent, job: l.job?.id ?? null }) });
        const body = await res.json().catch(() => null);
        if (res.status !== 201) { refusal(body, res.status); return false; }
        refRef.current = body.ref;
        versionRef.current = body.version;
        const nl = { ...l, number: body.number, ref: body.ref };
        loadedRef.current = nl;
        setLoaded(nl);
        setLease("mine");
        setSavedAt(new Date().toISOString());
        window.history.replaceState(null, "", `/estimates/${body.ref}`);
        adoptServer(sent, body.doc);
        setSaveError(null);
        return true;
      }
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`/api/estimates/${refRef.current}`, { method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ base_version: over ?? versionRef.current, doc: sent }) });
        const body = await res.json().catch(() => null);
        if (res.ok) {
          versionRef.current = body.version;
          setSavedAt(body.saved_at);
          adoptServer(sent, body.doc);
          setSaveError(null);
          return true;
        }
        if (res.status === 409 && body?.error === "conflict") {
          setConflict({ doc: body.doc, version: body.version, saved_by_name: body.saved_by_name ?? null, saved_at: body.saved_at ?? null });
          return false;
        }
        if (res.status === 409 && body?.error === "lease") {
          if (!body.live && attempt === 0 && await takeLease(refRef.current!)) continue;   // our own lapsed: take it again, once
          setLease({ name: body.holder_name ?? "Someone else", since: body.since ?? null, lost: true });
          return false;
        }
        refusal(body, res.status);
        return false;
      }
      return false;
    } catch {
      setSaveError("Not saved: the connection failed. It will try again at your next change, or press Save.");
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [takeLease]); // eslint-disable-line react-hooks/exhaustive-deps

  // Two seconds after the last change.
  useEffect(() => {
    if (!dirty || readOnly || saving) return;
    const t = setTimeout(() => { void save(); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [doc, dirty, readOnly, saving, save]);

  // The lease, renewed while the page is open; lost, said plainly.
  useEffect(() => {
    if (lease !== "mine" || !loaded?.ref) return;
    const ref = loaded.ref;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/estimates/${ref}/lease`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const body = await res.json().catch(() => null);
        if (res.status === 409 && body?.reason === "held") setLease({ name: body.holder_name ?? "Someone else", since: body.since ?? null, lost: true });
      } catch { /* the next renewal tries again; a lapsed lease is retaken at the next save */ }
    }, RENEW_MS);
    return () => clearInterval(t);
  }, [lease, loaded?.ref]);

  // Leaving: save what is unsaved, let the lease go.
  useEffect(() => {
    const leave = (keepalive: boolean) => {
      const ref = refRef.current;
      if (!ref) return;
      if (!leaseMineRef.current) return;
      // ⚠ ONE REQUEST when something is unsaved: the save, then the lease let go,
      // in that order, by the server. Two requests race -- a release landing first
      // refuses the save for want of a lease.
      if (dirtyRef.current && docRef.current && versionRef.current !== null) {
        const body = JSON.stringify({ base_version: versionRef.current, doc: docRef.current, release: true });
        if (!keepalive || body.length < KEEPALIVE_MAX) {
          void fetch(`/api/estimates/${ref}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body, keepalive }).catch(() => {});
          return;
        }
      }
      void fetch(`/api/estimates/${ref}/lease`, { method: "DELETE", keepalive }).catch(() => {});
    };
    const beforeUnload = (e: BeforeUnloadEvent) => { if (dirtyRef.current) { e.preventDefault(); } };
    const pageHide = () => leave(true);
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", pageHide);
      leave(false);
    };
  }, []);

  // ── Actions ──────────────────────────────────────────────────────────────
  const takeOver = async (h: Holder) => {
    if (!loaded?.ref) return;
    if (!window.confirm(`${h.name} is editing this${h.since ? ` (since ${clock(h.since)})` : ""}. Take over? Anything they have not saved yet is lost, and they are told.`)) return;
    if (await takeLease(loaded.ref, true)) { await load(); setLease("mine"); }
  };
  const loadTheirs = async () => { const l = await load(); if (l?.ref) await takeLease(l.ref); };
  const saveOverTheirs = async () => { const c = conflict; if (!c) return; setConflict(null); await save(c.version); };
  const duplicate = async () => {
    if (!loaded?.ref) return;
    if (dirtyRef.current && !(await save())) return;
    const res = await fetch("/api/estimates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ duplicate: loaded.ref }) });
    const body = await res.json().catch(() => null);
    if (res.status !== 201) { setSaveError(body?.message ?? `Not duplicated (${res.status}).`); return; }
    router.push(`/estimates/${body.ref}`);
  };
  const remove = async () => {
    if (!loaded?.ref || !window.confirm(`Delete ${loaded.ref}, a draft? Its number is not used again.`)) return;
    const res = await fetch(`/api/estimates/${loaded.ref}`, { method: "DELETE" });
    const body = await res.json().catch(() => null);
    if (!res.ok) { setSaveError(body?.message ?? `Not deleted (${res.status}).`); return; }
    dirtyRef.current = false; leaseMineRef.current = false;
    router.push("/estimates");
  };
  const [linkJob, setLinkJob] = useState("");
  const link = async (to: string | null) => {
    if (!loaded?.ref) return;
    const res = await fetch(`/api/estimates/${loaded.ref}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ job: to }) });
    const body = await res.json().catch(() => null);
    if (!res.ok) { setSaveError(body?.message ?? body?.error ?? `Not linked (${res.status}).`); return; }
    setLinkJob("");
    await load();
  };
  const useJobCustomer = async () => {
    if (!loaded?.job) return;
    const res = await fetch(`/api/estimates/new?job=${encodeURIComponent(loaded.job.id)}`, { cache: "no-store" });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body?.doc) { setSaveError(body?.message ?? "The job's details could not be read."); return; }
    edit((d) => { d.customer = { ...body.doc.customer }; });
  };

  // ── Rendering ────────────────────────────────────────────────────────────
  const totals = useMemo(() => (doc ? estimateTotals(doc) : null), [doc]);
  if (loadError) {
    return (
      <>
        <PageHeader eyebrow="Estimates" title={refParam ?? "New estimate"} />
        <div className="px-6 lg:px-8"><div className="glass rounded-brand p-4 text-[12px]" style={{ color: "#e89090" }}>{loadError}</div>
          <Link href="/estimates" className={`${PILL_NEUTRAL} mt-3`}><ChevronLeft className="w-3.5 h-3.5" />All estimates</Link></div>
      </>
    );
  }
  if (!loaded || !doc || !totals) return <div className="px-6 lg:px-8 pt-8 text-[12px] text-cream/55">Loading the estimate…</div>;

  const manager = loaded.me.access === "manager";
  const team = [...loaded.team.filter((t) => t.id === loaded.me.id), ...loaded.team.filter((t) => t.active && t.id !== loaded.me.id)];
  const eligibleLines: CabinetLine[] = doc.discount.kind === "promotion" ? doc.discount.eligible_lines : ["select", "jk", "hci"];
  const holder = typeof lease === "object" ? lease : null;
  const stateText = saving ? "Saving…" : loaded.number === null ? (dirty ? "Not saved yet — saving soon" : "Not saved yet")
    : dirty ? "Unsaved changes" : savedAt ? `Saved ${clock(savedAt)}` : "";
  const validChoice = doc.valid_days === 30 ? "30" : doc.valid_days === 60 ? "60" : "date";

  return (
    <>
      <PageHeader eyebrow="Estimates" title={loaded.ref ?? "New estimate"} accent={doc.customer.name || undefined} right={
        <>
          <EstimateStatus status={loaded.status} />
          <span className="text-[11px] text-cream/55 min-w-[96px] text-right" data-save-state>{stateText}</span>
          {!readOnly && (dirty || loaded.number === null) && (
            <button onClick={() => void save()} disabled={saving} className={PILL_MAIN}>
              <Save className="w-3.5 h-3.5" />Save
            </button>
          )}
          {loaded.ref && (
            <button onClick={() => void duplicate()} className={PILL}>
              <Copy className="w-3.5 h-3.5" />Duplicate
            </button>
          )}
          {loaded.ref && manager && loaded.storedStatus === "draft" && (
            <button onClick={() => void remove()} aria-label="Delete draft" title="Delete this draft" className={PILL_NEUTRAL}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All</Link>
        </>
      } />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-3">
        {!loaded.ctx.settings.accountant_confirmed && (
          <div className="glass rounded-brand px-4 py-2.5 text-[12px]" style={{ color: "#e8b56a" }} data-banner="accountant">
            The tax treatment is not yet confirmed by the accountant. Estimates are built and saved as usual; sending one waits until a Manager confirms it in Settings.
          </div>
        )}
        {holder && (
          <div className="glass rounded-brand px-4 py-2.5 text-[12px] flex items-center gap-3" style={{ color: "#e8b56a" }} data-banner="lease">
            <span className="flex-1">{holder.lost
              ? `${holder.name} took this over${holder.since ? ` at ${clock(holder.since)}` : ""}. Your changes since your last save were not saved; it is read-only here now.`
              : `${holder.name} is editing this${holder.since ? ` (since ${clock(holder.since)})` : ""}. It is read-only here.`}</span>
            {loaded.storedStatus === "draft" && <button onClick={() => void takeOver(holder)} className={PILL_MAIN}>Take over</button>}
          </div>
        )}
        {conflict && (
          <div className="glass rounded-brand px-4 py-2.5 text-[12px] flex flex-wrap items-center gap-3" style={{ color: "#e8b56a" }} data-banner="conflict">
            <span className="flex-1">{conflict.saved_by_name ?? "Someone"} saved this{conflict.saved_at ? ` at ${clock(conflict.saved_at)}` : ""}, after you opened it. Your changes are not saved.</span>
            <button onClick={() => void loadTheirs()} className={PILL}>Load theirs (yours dropped)</button>
            <button onClick={() => void saveOverTheirs()} className={PILL}>Save yours over theirs</button>
          </div>
        )}
        {loaded.storedStatus !== "draft" && (
          <div className="glass rounded-brand px-4 py-2.5 text-[12px] text-cream/70">This revision is {loaded.status}; it cannot change.</div>
        )}
        {saveError && <div className="glass rounded-brand px-4 py-2.5 text-[12px]" style={{ color: "#e89090" }} data-banner="error">{saveError}</div>}

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-start">
          <div className="flex flex-col gap-3 min-w-0">
            <Panel title="Estimate" testid="details">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2.5">
                <label><span className={LABEL}>Date</span>
                  <input type="date" className={`${FIELD} w-full`} value={doc.date} disabled={readOnly} aria-label="Date"
                    onChange={(e) => { const v = e.target.value; if (v) edit((d) => { d.date = v; if (d.valid_days === null && d.valid_until < v) d.valid_until = v; }); }} /></label>
                <label><span className={LABEL}>Valid until</span>
                  <select className={`${FIELD} w-full`} value={validChoice} disabled={readOnly} aria-label="Valid for"
                    onChange={(e) => edit((d) => { if (e.target.value === "date") { d.valid_days = null; } else { d.valid_days = Number(e.target.value); d.valid_until = addDays(d.date, d.valid_days); } })}>
                    <option value="30">30 days</option><option value="60">60 days</option><option value="date">A date</option>
                  </select></label>
                <label><span className={LABEL}>&nbsp;</span>
                  <input type="date" className={`${FIELD} w-full`} value={doc.valid_until} min={doc.date} disabled={readOnly || validChoice !== "date"} aria-label="Valid until"
                    onChange={(e) => { const v = e.target.value; if (v && v >= doc.date) edit((d) => { d.valid_days = null; d.valid_until = v; }); }} /></label>
                <label><span className={LABEL}>Prepared by</span>
                  <select className={`${FIELD} w-full`} value={doc.prepared_by.id ?? ""} disabled={readOnly} aria-label="Prepared by"
                    onChange={(e) => { const m = loaded.team.find((t) => t.id === e.target.value); if (m) edit((d) => { d.prepared_by = { id: m.id, name: m.name }; }); }}>
                    {!team.some((t) => t.id === doc.prepared_by.id) && <option value={doc.prepared_by.id ?? ""}>{doc.prepared_by.name}</option>}
                    {team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select></label>
              </div>
              <p className="text-[11px] text-cream/55 mb-2.5" data-valid>
                {doc.valid_note || `Valid until ${longDate(doc.valid_until)}${doc.valid_days ? ` (${doc.valid_days} days)` : ""}.`}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {([["name", "Customer"], ["phone", "Phone"], ["email", "Email"], ["address", "Project address"]] as const).map(([k, label]) => (
                  <label key={k}><span className={LABEL}>{label}</span>
                    <input className={`${FIELD} w-full`} value={doc.customer[k]} maxLength={500} disabled={readOnly} aria-label={label}
                      onChange={(e) => { const v = e.target.value; edit((d) => { d.customer[k] = v; }); }} /></label>
                ))}
              </div>
              <div className="mt-2.5 text-[11px] text-cream/65 flex flex-wrap items-center gap-2" data-job>
                {loaded.job ? (
                  <>
                    <span>Custom job <span className="font-mono text-cream/85">{loaded.job.id}</span> — {loaded.job.name}</span>
                    {!readOnly && <button onClick={() => void useJobCustomer()} className={PILL_SMALL}>Use the job's customer details</button>}
                    {loaded.ref && !readOnly && <button onClick={() => void link(null)} className={PILL_SMALL}>Unlink</button>}
                  </>
                ) : loaded.ref ? (
                  <>
                    <span>No custom job.</span>
                    {!readOnly && (
                      <>
                        <input className={`${FIELD} w-[130px]`} value={linkJob} placeholder="CUS-1001" aria-label="Job to link" onChange={(e) => setLinkJob(e.target.value.trim())} />
                        <button disabled={!linkJob} onClick={() => void link(linkJob)} className={PILL_SMALL}>Link</button>
                      </>
                    )}
                  </>
                ) : <span>Not linked to a custom job (it can be, once saved).</span>}
              </div>
            </Panel>
            <RoomsEditor doc={doc} edit={edit} readOnly={readOnly} manager={manager} eligibleLines={eligibleLines} />
          </div>

          <div className="flex flex-col gap-3">
            <TotalsPanel doc={doc} totals={totals} />
            <DiscountPanel doc={doc} edit={edit} readOnly={readOnly} manager={manager} ctx={loaded.ctx} bookings={bookings} purchases={purchases} />
            <MeasuringPanel doc={doc} edit={edit} readOnly={readOnly} bookings={bookings} ownRef={loaded.number ? estimateRef(loaded.number) : null} />
            <DeliveryTaxPanel doc={doc} edit={edit} readOnly={readOnly} ctx={loaded.ctx} />
            <NotesPanel doc={doc} edit={edit} readOnly={readOnly} />
            {loaded.events.length > 0 && (
              <Panel title="Trail" testid="trail">
                <ul className="flex flex-col gap-1 text-[11px] text-cream/65">
                  {loaded.events.map((e, i) => (
                    <li key={i}>{when(e.at)} — {EVENT_WORDS[e.event] ?? e.event}{e.by_name ? ` by ${e.by_name}` : ""}
                      {e.event === "taken_over" && e.detail?.from ? ` from ${String(e.detail.from)}` : ""}
                      {e.event === "linked" && e.detail?.job ? ` (${String(e.detail.job)})` : ""}</li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
