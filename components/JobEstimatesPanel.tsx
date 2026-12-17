"use client";

/**
 * A custom job's Estimates (2026-12-17, item 18; part 1a, and 1b; §6.24 point 8): on the
 * job's Overview, for those with Estimates access only.
 *   - the customer's measuring booking (item 19), matched by the job's email or
 *     phone: when, measured or not, the fee and whether paid, where its credit
 *     went;
 *   - the job's estimates with EVERY revision: number, status, total, date --
 *     each opening the estimate;
 *   - New estimate: made at once, linked to the job, its customer, rooms,
 *     finishes, booking and SKU lines imported (1b, §6.28 point 1).
 * A standalone estimate is linked to a job from the estimate itself.
 */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calculator, Plus } from "lucide-react";
import type { Order } from "@/lib/data";
import { useEstimatesAccess } from "@/lib/useEstimatesAccess";
import { longDate, money } from "@/lib/estimateMath";
import { EstimateStatus } from "./EstimateStatus";
import { PILL_MAIN } from "./pill";

const LABEL = "text-[10px] uppercase tracking-[0.14em] text-cream/45 mb-1.5";

type Revision = { revision: number; ref: string; status: string; total_cents: number; estimate_date: string | null; saved_at: string };
type JobEstimate = { number: number; ref: string; revisions: Revision[] };
type Booking = { id: number; order_ref: string; booked_on: string; appointment_label: string; measured: boolean; cancelled: boolean;
  fee_cents: number; paid: boolean; credit_where: string | null; credit_until: string };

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

      <p className={LABEL}>This job's estimates</p>
      {estimates === null ? <p className="text-[11px] text-cream/45">Loading…</p>
        : estimates.length === 0 ? <p className="text-[11px] text-cream/55">None yet.</p>
        : (
          <div className="flex flex-col gap-1.5">
            {estimates.map((e) => (
              <div key={e.number} className="flex flex-col gap-1" data-estimate={e.ref}>
                {e.revisions.map((r) => (
                  <Link key={r.ref} href={`/estimates/${r.ref}`} className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-white/6 text-[11px]">
                    <span className="font-mono text-cream/85 w-[118px]">{r.ref}</span>
                    <EstimateStatus status={r.status} />
                    <span className="flex-1 text-cream/55 truncate">{r.estimate_date ? longDate(r.estimate_date) : ""}</span>
                    <span className="tabular-nums text-cream/85">{money(r.total_cents)}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
