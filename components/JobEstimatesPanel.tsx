"use client";

/**
 * A custom job's Estimates (2026-12-17, item 18; parts 1a, 1b and 1c; §6.24 point
 * 8, §6.33 point 8): on the job's Overview, for those with Estimates access only.
 *   - the customer's measuring booking (item 19), matched by the job's email or
 *     phone: when, measured or not, the fee and whether paid, where its credit
 *     went;
 *   - the job's estimates: number, status, total, date -- and (1c) when and to
 *     whom it was emailed, when first viewed, who accepted or declined it and when
 *     -- each opening the estimate. ⚠ WHAT THE CUSTOMER HAS FIRST, by itself (1d,
 *     §6.39 point 5), a draft in progress beside it; every earlier revision under
 *     HISTORY, for the team only: canceled by whom, when and why, and its kept PDF;
 *   - New estimate: made at once, linked to the job, its customer, rooms,
 *     finishes, booking and SKU lines imported (1b, §6.28 point 1).
 * A standalone estimate is linked to a job from the estimate itself.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calculator, ChevronDown, FileText, Plus } from "lucide-react";
import type { Order } from "@/lib/data";
import { useEstimatesAccess } from "@/lib/useEstimatesAccess";
import { longDate, money } from "@/lib/estimateMath";
import { deciderName, draftOver, revisionName, standingRevision } from "@/lib/estimateRevisions";
import { EstimateStatus } from "./EstimateStatus";
import { PILL_MAIN } from "./pill";

const LABEL = "text-[10px] uppercase tracking-[0.14em] text-cream/45 mb-1.5";

type Revision = { revision: number; ref: string; path: string; status: string; total_cents: number; estimate_date: string | null; saved_at: string;
  sent_at: string | null; emailed_to: string | null; emailed_at: string | null; viewed_at: string | null; decided_at: string | null; decided_by_name: string | null; online: boolean;
  canceled_at: string | null; canceled_by_name: string | null; cancel_reason: string | null; has_pdf: boolean };
const PHOENIX = "America/Phoenix";
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: PHOENIX });
/** "Emailed Dec 19 to jordan@… · viewed Dec 20 · accepted Dec 21 by Jordan Ellis (customer)" */
function revisionFacts(r: Revision): string {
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

/** One revision: its line opens it; under it what happened, and -- once sent -- its kept PDF. */
function RevisionLine({ r }: { r: Revision }) {
  const facts = revisionFacts(r);
  return (
    <div className="flex items-start gap-1.5" data-revision-line={r.path} data-status-line={r.status}>
      <Link href={`/estimates/${r.path}`} className="flex-1 min-w-0 flex flex-col gap-0.5 px-2 py-1 rounded-md hover:bg-white/6 text-[11px]">
        <span className="flex items-center gap-2">
          <span className="font-mono text-cream/85 w-[118px] shrink-0">{r.ref}</span>
          <EstimateStatus status={r.status} />
          <span className="flex-1 text-cream/55 truncate">{r.estimate_date ? longDate(r.estimate_date) : ""}</span>
          <span className="tabular-nums text-cream/85">{money(r.total_cents)}</span>
        </span>
        {facts && <span className="sm:pl-[126px] text-[10.5px] text-cream/55 break-words" data-revision-facts>{facts}</span>}
      </Link>
      {r.has_pdf && (
        <a href={`/api/estimates/${r.path}/pdf`} target="_blank" rel="noreferrer" title={`${r.ref}, the PDF as it was sent`} aria-label={`${r.ref}: its PDF as sent`} data-pdf={r.path}
          className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-full border border-cream/15 bg-white/4 text-cream/60 hover:bg-white/10 hover:text-cream shrink-0"><FileText className="w-3 h-3" /></a>
      )}
    </div>
  );
}
/** One estimate: what the customer has (else its draft), a draft in progress, then its history. */
function OneEstimate({ e }: { e: JobEstimate }) {
  const [open, setOpen] = useState(false);
  const now = standingRevision(e.revisions), draft = draftOver(e.revisions);
  if (!now) return null;
  const past = e.revisions.filter((r) => r !== now && r !== draft).sort((a, b) => b.revision - a.revision);
  return (
    <div className="flex flex-col gap-1" data-estimate={e.ref}>
      <RevisionLine r={now} />
      {draft && <RevisionLine r={draft} />}
      {past.length > 0 && (
        <div className="ml-2" data-history={e.ref}>
          <button type="button" className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-cream/15 bg-white/4 text-[10px] uppercase tracking-wider text-cream/65 hover:text-cream" aria-expanded={open} onClick={() => setOpen(!open)}>
            History ({past.length}), team only<ChevronDown className={`w-3 h-3 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && <div className="mt-1 flex flex-col gap-0.5 opacity-90">{past.map((r) => <RevisionLine key={r.path} r={r} />)}</div>}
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

  if (!access) return null;
  const booking = bookings?.[0] ?? null;

  return (
    <div className="glass-sage rounded-panel px-4 py-3.5" data-panel="job-estimates">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <Calculator className="w-3.5 h-3.5 text-cream/55" />
          <span className="font-display text-[17px] text-cream">Estimates</span>
        </div>
        <Link href={`/estimates/new?job=${encodeURIComponent(order.id)}`}
          className={PILL_MAIN}>
          <Plus className="w-3 h-3" />New estimate
        </Link>
      </div>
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
      <p className={LABEL}>This job's estimates</p>
      {estimates === null ? <p className="text-[11px] text-cream/45">Loading…</p>
        : estimates.length === 0 ? <p className="text-[11px] text-cream/55">None yet.</p>
        : (
          <div className="flex flex-col gap-1.5">
            {estimates.map((e) => <OneEstimate key={e.number} e={e} />)}
          </div>
        )}
    </div>
  );
}
