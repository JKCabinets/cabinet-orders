"use client";

/**
 * The Estimates list (2026-12-17, item 18; parts 1a, 1b and 1c): number,
 * customer, date, Valid through, total, prepared by, status, last edited;
 * searched by customer, number, email or phone; filtered by status -- 1c's
 * Viewed and Changes requested among them (§6.33 point 7); archived ones hidden
 * unless asked for. New estimate (made at once) and Estimate settings in the
 * header.
 *
 * ⚠ EACH ROW IS WHAT THE CUSTOMER HAS (2026-12-21, part 1d; §6.36 point 7): the
 * latest SENT revision, its status and total -- it opens that revision. A draft
 * in progress over it is a tag beside the number ("R1 draft"), which opens the
 * draft; the Draft filter finds those too. An estimate never sent is its draft.
 * Canceled (1d) stays Canceled, its copy's draft beside it, until the copy is sent.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, Plus, Search, Settings } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EstimateStatus } from "@/components/EstimateStatus";
import { PILL, PILL_MAIN, pillToggle } from "@/components/pill";
import { longDate, money } from "@/lib/estimateMath";
import { STATUS_LABEL } from "@/lib/estimateStanding";

type Row = {
  number: number; ref: string; path: string; revision: number; status: string;
  /** The revision in progress over the one the customer has. */
  draft: { revision: number; ref: string; path: string; total_cents: number } | null;
  customer_name: string; customer_email: string; customer_phone: string;
  estimate_date: string | null; valid_until: string | null; total_cents: number; prepared_by: string; saved_at: string; saved_by_name: string | null;
  job_id: string | null; archived: boolean;
};
const STATUSES = ["all", "draft", "sent", "viewed", "changes_requested", "approved", "declined", "expired", "canceled"] as const;
const PHOENIX = "America/Phoenix";
const edited = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: PHOENIX });
const digits = (s: string) => s.replace(/\D/g, "");

export function EstimatesClient() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [access, setAccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch("/api/estimates", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!live) return;
        if (!res.ok || !Array.isArray(body?.estimates)) { setError(body?.message ?? `The estimates could not be read (${res.status}).`); return; }
        setRows(body.estimates as Row[]);
        setAccess(body.me?.access ?? null);
      } catch {
        if (live) setError("The estimates could not be read. Check your connection and reload.");
      }
    })();
    return () => { live = false; };
  }, []);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase(), num = digits(q);
    return (rows ?? []).filter((r) => {
      if (r.archived && !showArchived) return false;
      if (status !== "all" && r.status !== status && !(status === "draft" && r.draft)) return false;
      if (!term) return true;
      return r.customer_name.toLowerCase().includes(term) || r.customer_email.toLowerCase().includes(term) || r.ref.toLowerCase().includes(term) || (r.draft?.ref.toLowerCase().includes(term) ?? false)
        || (num.length >= 3 && (String(r.number).includes(num) || digits(r.customer_phone).includes(num)));
    });
  }, [rows, q, status, showArchived]);

  return (
    <>
      <PageHeader eyebrow="Offline / service" title="Estimates" accent="for customers" right={
        <>
          {access && (
            <Link href="/estimates/settings" className={PILL}>
              <Settings className="w-3.5 h-3.5" />Estimate settings
            </Link>
          )}
          <Link href="/estimates/new" className={PILL_MAIN}>
            <Plus className="w-3.5 h-3.5" />New estimate
          </Link>
        </>
      } />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-4">
        {error && <div className="glass rounded-brand p-4 text-[12px]" style={{ color: "#e89090" }}>{error}</div>}
        {!error && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/12 bg-white/4 flex-1 min-w-[220px] max-w-[420px]">
              <Search className="w-3.5 h-3.5 text-cream/45" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Customer, number, email or phone"
                aria-label="Search estimates" className="bg-transparent outline-none text-[12px] text-cream flex-1" />
            </div>
            <div className="flex gap-1" role="group" aria-label="Status">
              {STATUSES.map((s) => (
                <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s}
                  className={pillToggle(status === s)}>
                  {s === "all" ? "All" : STATUS_LABEL[s]}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-1.5 text-[11px] text-cream/55 ml-1">
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />Show archived
            </label>
          </div>
        )}
        {rows === null && !error && <div className="glass rounded-brand p-6 text-[12px] text-cream/55">Loading estimates…</div>}
        {rows !== null && rows.length === 0 && (
          <div className="glass rounded-brand p-10 text-center">
            <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center" style={{ background: "rgba(143,190,112,0.12)", border: "1px solid rgba(143,190,112,0.30)" }}>
              <Calculator className="w-5 h-5" style={{ color: "#8fbe70" }} />
            </div>
            <div className="font-display text-[22px] text-cream/85 mb-1">No estimates yet</div>
            <div className="text-[12px] text-cream/55">Start one here, or from a custom job's Estimates section.</div>
          </div>
        )}
        {rows !== null && rows.length > 0 && (
          <div className="glass-sage rounded-panel overflow-x-auto">
            <table className="w-full text-[12px]" data-list="estimates">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-[0.12em] text-cream/45 border-b border-white/10">
                  {["Number", "Customer", "Date", "Valid through", "Total", "Prepared by", "Status", "Last edited"].map((h) => (
                    <th key={h} className={`px-4 py-2.5 font-normal ${h === "Total" ? "text-right" : ""}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {shown.map((r) => (
                  <tr key={r.number} className="hover:bg-white/4" data-estimate={r.ref}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Link href={`/estimates/${r.path}`} className="font-mono text-cream hover:underline">{r.ref}</Link>
                      {r.draft && (
                        <Link href={`/estimates/${r.draft.path}`} data-draft-tag={r.draft.ref} title={`${r.draft.ref}, an unsent draft totaling ${money(r.draft.total_cents)}: open it`}
                          className="ml-2 text-[10px] px-2 py-0.5 rounded-full border border-dashed border-white/25 text-cream/70 hover:text-cream hover:border-white/45">R{r.draft.revision} draft</Link>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-cream/85">
                      <div className="truncate max-w-[240px]">{r.customer_name || <span className="text-cream/40">No customer yet</span>}</div>
                      <div className="text-[10px] text-cream/45 truncate max-w-[240px]">{[r.customer_email, r.customer_phone].filter(Boolean).join(" · ")}</div>
                    </td>
                    <td className="px-4 py-2.5 text-cream/75 whitespace-nowrap">{r.estimate_date ? longDate(r.estimate_date) : "—"}</td>
                    <td className="px-4 py-2.5 text-cream/75 whitespace-nowrap">{r.valid_until ? longDate(r.valid_until) : "—"}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-cream">{money(r.total_cents)}</td>
                    <td className="px-4 py-2.5 text-cream/75">{r.prepared_by}</td>
                    <td className="px-4 py-2.5"><EstimateStatus status={r.status} />{r.archived && <span className="ml-1.5 text-[10px] text-cream/45">archived</span>}</td>
                    <td className="px-4 py-2.5 text-cream/55 whitespace-nowrap">{edited(r.saved_at)}{r.saved_by_name ? ` · ${r.saved_by_name}` : ""}</td>
                  </tr>
                ))}
                {shown.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-cream/45">Nothing matches.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
