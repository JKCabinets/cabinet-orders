"use client";

/**
 * A custom job's Estimates (2026-12-17, item 18; parts 1a, 1b and 1c; §6.24 point
 * 8, §6.33 point 8): on the job's Overview, for those with Estimates access only.
 *   - the customer's measuring booking (item 19), matched by the job's email or
 *     phone: when, measured or not, the fee and whether paid, where its credit
 *     went;
 *   - the job's estimates: number, status, total, date -- and (1c) when and to
 *     whom it was emailed, when first viewed, who accepted or declined it and when
 *     -- each opening the estimate. ⚠ THEY STACK (1d, §6.39 point 5 and §6.43 point 5;
 *     Garrett: "All estimates just stack and the older versions are still available
 *     for team member to view and open when the custom quote is opened"): NOW -- a
 *     draft in progress, and what the customer has; then every OLDER VERSION, for the
 *     team only: what became of it, and its kept PDF;
 *   - New estimate: made at once, linked to the job, its customer, rooms,
 *     finishes, booking and SKU lines imported (1b, §6.28 point 1). ⚠ A quote has one
 *     estimate number: with one here already, it asks to replace it (ReplaceDialog),
 *     and makes its next revision.
 * A standalone estimate is linked to a job from the estimate itself.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calculator, FileText, Plus } from "lucide-react";
import type { Order } from "@/lib/data";
import { useEstimatesAccess } from "@/lib/useEstimatesAccess";
import { longDate, money } from "@/lib/estimateMath";
import { deciderName, draftOver, revisionName, standingRevision, type ExistingEstimate } from "@/lib/estimateRevisions";
import { ReplaceDialog } from "@/app/estimates/ReplaceDialog";
import { EstimateStatus } from "./EstimateStatus";
import { PILL_ICON, PILL_MAIN_SMALL, PILL_SMALL } from "./pill";

const LABEL = "text-[10px] uppercase tracking-[0.14em] text-cream/45 mb-1.5";

type Revision = { revision: number; ref: string; path: string; status: string; total_cents: number; estimate_date: string | null; saved_at: string;
  sent_at: string | null; emailed_to: string | null; emailed_at: string | null; viewed_at: string | null; decided_at: string | null; decided_by_name: string | null; online: boolean;
  canceled_at: string | null; canceled_by_name: string | null; cancel_reason: string | null; has_pdf: boolean; prepared_by: string; saved_by_name: string | null };
const PHOENIX = "America/Phoenix";
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: PHOENIX });
/** "Emailed Dec 19 to jordan@… · viewed Dec 20 · accepted Dec 21 by Jordan Ellis (customer)"; a draft: "Not sent yet. Prepared by …" */
function revisionFacts(r: Revision): string {
  if (r.status === "draft") return `Not sent yet.${r.prepared_by ? ` Prepared by ${r.prepared_by}` : ` Last saved ${day(r.saved_at)}${r.saved_by_name ? ` by ${r.saved_by_name}` : ""}`}`;
  if (r.status === "replaced") return `Last saved ${day(r.saved_at)}${r.saved_by_name ? ` by ${r.saved_by_name}` : ""}`;
  const out: string[] = [];
  if (r.emailed_at) out.push(`emailed ${day(r.emailed_at)}${r.emailed_to ? ` to ${r.emailed_to}` : ""}`);
  else if (r.sent_at) out.push(`sent ${day(r.sent_at)}`);
  if (r.viewed_at) out.push(`viewed ${day(r.viewed_at)}`);
  if (r.decided_at && (r.status === "approved" || r.status === "declined" || r.status === "canceled")) {
    const who = deciderName(r.decided_by_name);
    out.push(`${r.online || r.status === "approved" ? "accepted" : r.status === "declined" ? "declined" : "decided"} ${day(r.decided_at)}${who ? ` by ${who}` : ""}${r.online ? ", online" : ""}`);
  }
  if (r.canceled_at) out.push(`canceled ${day(r.canceled_at)}${r.canceled_by_name ? ` by ${r.canceled_by_name}` : ""}${r.cancel_reason ? `: ${r.cancel_reason}` : ""}`);
  return out.join(" · ");
}
type JobEstimate = { number: number; ref: string; revisions: Revision[] };
/** The accepted revision the job goes by, the latest accepted first (1d, §6.36 R5): exactly that revision, its amount, when and by whom. */
function acceptedOf(list: JobEstimate[]): { r: Revision; words: string }[] {
  return list.flatMap((e) => e.revisions.filter((r) => r.status === "approved"))
    .sort((a, b) => ((a.decided_at ?? "") < (b.decided_at ?? "") ? 1 : -1))
    .map((r) => {
      const online = r.online, who = deciderName(r.decided_by_name);
      return { r, words: [money(r.total_cents), `${r.decided_at ? day(r.decided_at) : ""}${who ? ` ${online ? "by" : "marked by"} ${who}` : ""}${online ? ", online" : ""}`.trim()].filter(Boolean).join(" · ") };
    });
}
type Booking = { id: number; order_ref: string; booked_on: string; appointment_label: string; measured: boolean; cancelled: boolean;
  fee_cents: number; paid: boolean; credit_where: string | null; credit_until: string };

/** One version: its number opens it; under it what became of it, and -- once sent -- its kept PDF. */
function VersionCard({ r, says, now = false }: { r: Revision; says?: string; now?: boolean }) {
  const facts = [says, revisionFacts(r)].filter(Boolean).join(" ");
  return (
    <div className="rounded-lg border px-3 py-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5" data-revision-line={r.path} data-status-line={r.status}
      style={now ? { borderColor: "rgba(134,200,115,0.55)", background: "rgba(134,200,115,0.09)" } : { borderColor: "rgba(240,236,228,0.18)", background: "rgba(0,0,0,0.10)" }}>
      <Link href={`/estimates/${r.path}`} className="text-[13px] font-medium text-cream underline decoration-cream/40 underline-offset-2 hover:decoration-cream" title={`Open ${r.ref}`}>{r.ref}</Link>
      <span className="text-[11.5px] text-cream/65">{r.revision === 0 ? "Original" : `Revision ${r.revision}`}</span>
      <EstimateStatus status={r.status} />
      <span className="flex-1" />
      <span className="text-[12.5px] font-medium tabular-nums text-cream">{money(r.total_cents)}</span>
      {r.has_pdf && (
        <a href={`/api/estimates/${r.path}/pdf`} target="_blank" rel="noreferrer" title={`${r.ref}, the PDF as it was sent`} aria-label={`${r.ref}: its PDF as sent`} data-pdf={r.path} className={PILL_ICON}><FileText className="w-3 h-3" /></a>
      )}
      <span className="w-full text-[11.5px] text-cream/65 break-words" data-revision-facts>{facts}</span>
    </div>
  );
}
const FEW = 4;
/** One estimate, stacked: now -- the draft in progress, and what the customer has -- then its older versions. */
function OneEstimate({ e, named }: { e: JobEstimate; named: boolean }) {
  const [all, setAll] = useState(false);
  // A replaced draft is a draft with a later revision: never what the customer has, nor in progress.
  const now = standingRevision(e.revisions.filter((r) => r.status !== "replaced"));
  const draft = draftOver(e.revisions) ?? (now?.status === "draft" ? now : null);
  // Canceled, with its revised copy in progress: the customer has nothing, and it is an older version.
  const customer = now && now.status !== "draft" && !(draft && now.status === "canceled") ? now : null;
  if (!now) return null;
  const past = e.revisions.filter((r) => r !== draft && r !== customer).sort((a, b) => b.revision - a.revision);
  const shown = all ? past : past.slice(0, FEW);
  return (
    <div className="flex flex-col gap-1.5" data-estimate={e.ref}>
      <p className={LABEL + " mb-0"}>{named ? `${e.ref}, now` : "Now"}</p>
      {draft && <VersionCard r={draft} now />}
      {customer && <VersionCard r={customer} now={!draft} says={customer.status === "canceled" ? "" : "What the customer has:"} />}
      {past.length > 0 && (
        <div className="flex flex-col gap-1.5 mt-1.5" data-history={e.ref}>
          <p className={LABEL + " mb-0"}>Older versions, for the team only</p>
          {shown.map((r) => <VersionCard key={r.path} r={r} />)}
          {past.length > shown.length && <button type="button" className={PILL_SMALL + " self-start"} onClick={() => setAll(true)}>Show {past.length - shown.length} more</button>}
        </div>
      )}
    </div>
  );
}

export function JobEstimatesPanel({ order }: { order: Order }) {
  const access = useEstimatesAccess();
  const [estimates, setEstimates] = useState<JobEstimate[] | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The estimate New estimate would replace, and the question while it is asked (§6.43 point 5).
  const [existing, setExisting] = useState<ExistingEstimate | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const router = useRouter();

  const load = useCallback(async () => {
    try {
      const [e, c] = await Promise.all([
        fetch(`/api/estimates?job=${encodeURIComponent(order.id)}`, { cache: "no-store" }),
        fetch(`/api/estimates/customer?job=${encodeURIComponent(order.id)}`, { cache: "no-store" }),
      ]);
      const eb = await e.json().catch(() => null), cb = await c.json().catch(() => null);
      if (!e.ok || !Array.isArray(eb?.estimates)) { setError(eb?.message ?? "The job's estimates could not be read."); return; }
      setError(null);
      setEstimates(eb.estimates as JobEstimate[]);
      setExisting((eb.existing as ExistingEstimate | null) ?? null);
      setBookings(c.ok && Array.isArray(cb?.bookings) ? cb.bookings as Booking[] : []);
    } catch {
      setError("The job's estimates could not be read. Check your connection.");
    }
  }, [order.id]);
  useEffect(() => { if (access) void load(); }, [access, load]);
  useEffect(() => {
    if (!access) return;
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [access, load]);

  /** The next revision of the quote's number, made from its rooms -- in one step of the server's. */
  const replace = async (reason: string) => {
    if (!existing || busy) return;
    setBusy(true); setRefused(null);
    try {
      const res = await fetch("/api/estimates", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job: order.id, replace: { number: existing.number, seen: existing.seen, reason } }) });
      const body = await res.json().catch(() => null);
      if (res.status === 201 && body?.path) { router.push(`/estimates/${body.path}`); return; }
      setRefused(body?.message ?? `Nothing was replaced (${res.status}).`);
      if (body && "existing" in body) { if (body.existing) setExisting(body.existing as ExistingEstimate); else setAsking(false); void load(); }
    } catch { setRefused("The connection failed, so this may not have been done. Reload to see, then try again."); } finally { setBusy(false); }
  };

  if (!access) return null;
  const booking = bookings?.[0] ?? null;

  return (
    <div className="glass-sage rounded-panel px-4 py-3.5" data-panel="job-estimates">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <Calculator className="w-3.5 h-3.5 text-cream/55" />
          <span className="font-display text-[17px] text-cream">Estimates</span>
        </div>
        {existing
          ? <button type="button" className={PILL_MAIN_SMALL} data-action="new-estimate" onClick={() => { setRefused(null); setAsking(true); }}><Plus className="w-3 h-3" />New estimate</button>
          : <Link href={`/estimates/new?job=${encodeURIComponent(order.id)}`} className={PILL_MAIN_SMALL} data-action="new-estimate"><Plus className="w-3 h-3" />New estimate</Link>}
      </div>
      {asking && existing && (
        <ReplaceDialog existing={existing} who={order.name} yours="A new one, made from the quote’s rooms," busy={busy} error={refused} onClose={() => setAsking(false)} onReplace={(reason) => void replace(reason)} />
      )}
      {error && <p className="text-[11px] mb-2" style={{ color: "#e89090" }}>{error}</p>}

      <div className="mb-3">
        <p className={LABEL}>Measuring</p>
        {bookings === null ? <p className="text-[11px] text-cream/45">Looking for a booking…</p>
          : !booking ? <p className="text-[11px] text-cream/55">No measuring booking found for this customer's email or phone.</p>
          : (
            <div className="text-[11px] text-cream/75 flex flex-col gap-0.5" data-booking={booking.order_ref}>
              <span>
                <span className="font-mono text-cream/55">{booking.order_ref}</span> · booked {longDate(booking.booked_on)}
                {" · "}{booking.cancelled ? "cancelled" : booking.measured ? "measured" : "not yet measured"}
              </span>
              <span>Fee {money(booking.fee_cents)} {booking.paid ? "paid" : "not paid"}</span>
              <span className="text-cream/55">Credit: {booking.credit_where ?? `available to ${longDate(booking.credit_until)}`}</span>
              {bookings.length > 1 && <span className="text-cream/45">{bookings.length - 1} earlier booking{bookings.length > 2 ? "s" : ""} too.</span>}
            </div>
          )}
      </div>

      {estimates !== null && acceptedOf(estimates).map(({ r, words }) => (
        <p key={r.ref} className="mb-2 text-[12px] rounded-md px-2 py-1.5 border" data-accepted={r.ref}
          style={{ background: "rgba(124,192,106,0.12)", borderColor: "rgba(124,192,106,0.40)", color: "#c4e3b8" }}>
          Accepted: <Link href={`/estimates/${r.path}`} className="font-mono underline">{r.ref}</Link> ({revisionName(r.revision)}) · {words}
        </p>
      ))}
      {estimates === null ? <p className="text-[11px] text-cream/45">Loading…</p>
        : estimates.length === 0 ? <p className="text-[11px] text-cream/55">None yet.</p>
        : (
          <div className="flex flex-col gap-3">
            {estimates.map((e) => <OneEstimate key={e.number} e={e} named={estimates.length > 1} />)}
          </div>
        )}
    </div>
  );
}
