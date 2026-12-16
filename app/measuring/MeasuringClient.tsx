"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Ruler } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { arizonaToday, stageDate } from "@/lib/dates";
import type { MeasuringBooking } from "@/lib/measuring";

/**
 * The Measuring page (2026-12-16, item 19; the design: SESSION-HANDOFF-
 * 2026-11-06.md §6.25): every in-home measuring visit booked in Shopify, read
 * from /api/measuring. A booking has no work order, so it is on no queue and no
 * count -- this page is where it is seen. Upcoming visits first; a visit whose
 * day has passed and is not marked measured next; then the measured, and the
 * cancelled last.
 */

const PHOENIX = "America/Phoenix";
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function phoenixDay(at: string | null): string {
  const t = at ? Date.parse(at) : NaN;
  if (!Number.isFinite(t)) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: PHOENIX, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
}
function weekday(at: string): string {
  return new Date(at).toLocaleDateString("en-US", { weekday: "short", timeZone: PHOENIX });
}
function clock(at: string): string {
  return new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: PHOENIX });
}

type Section = "upcoming" | "unmarked" | "measured" | "cancelled";
const SECTION_TITLE: Record<Section, [string, string]> = {
  upcoming: ["Upcoming", "visits"],
  unmarked: ["Not yet", "marked measured"],
  measured: ["Measured", ""],
  cancelled: ["Cancelled", "in Shopify"],
};

function sectionOf(b: MeasuringBooking, today: string): Section {
  if (b.cancelled_at) return "cancelled";
  if (b.measured_at) return "measured";
  const day = phoenixDay(b.appointment_at);
  return day && day < today ? "unmarked" : "upcoming";
}

export function MeasuringClient() {
  const [bookings, setBookings] = useState<MeasuringBooking[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [rowError, setRowError] = useState<{ id: number; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/measuring");
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || !Array.isArray(body.data)) {
        setLoadError(body?.error ? String(body.error) : `The bookings could not be read (${res.status}).`);
        return;
      }
      setLoadError(null);
      setBookings(body.data as MeasuringBooking[]);
    } catch {
      setLoadError("The bookings could not be read. Check your connection and reload.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const mark = useCallback(async (b: MeasuringBooking, measured: boolean) => {
    setBusy(b.id);
    setRowError(null);
    try {
      const res = await fetch(`/api/measuring/${b.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ measured }),
      });
      const body = await res.json().catch(() => null);
      if (body?.data) setBookings((prev) => (prev ?? []).map((x) => (x.id === b.id ? body.data as MeasuringBooking : x)));
      if (!res.ok) setRowError({ id: b.id, text: body?.message ?? body?.error ?? `Not saved (${res.status}).` });
    } catch {
      setRowError({ id: b.id, text: "Not saved. Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  }, []);

  const today = arizonaToday();
  const sections = useMemo(() => {
    const out: Record<Section, MeasuringBooking[]> = { upcoming: [], unmarked: [], measured: [], cancelled: [] };
    for (const b of bookings ?? []) out[sectionOf(b, today)].push(b);
    // The route answers soonest first; what is done reads latest first.
    out.measured.reverse();
    out.cancelled.reverse();
    return out;
  }, [bookings, today]);

  return (
    <>
      <PageHeader eyebrow="Shopify" title="Measuring" accent="visits" />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-5">
        {loadError && (
          <div className="glass rounded-brand p-4 text-[12px]" style={{ color: "#e89090" }}>{loadError}</div>
        )}
        {bookings === null && !loadError && (
          <div className="glass rounded-brand p-6 text-[12px] text-cream/55">Loading bookings…</div>
        )}
        {bookings !== null && bookings.length === 0 && (
          <div className="glass rounded-brand p-10 text-center">
            <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center"
              style={{ background: "rgba(143,190,112,0.12)", border: "1px solid rgba(143,190,112,0.30)" }}>
              <Ruler className="w-5 h-5" style={{ color: "#8fbe70" }} />
            </div>
            <div className="font-display text-[22px] text-cream/85 mb-1">No measuring visits booked</div>
            <div className="text-[12px] text-cream/55">A booking made in Shopify appears here as it arrives.</div>
          </div>
        )}
        {(["upcoming", "unmarked", "measured", "cancelled"] as Section[]).map((sec) => sections[sec].length > 0 && (
          <div key={sec} className="glass-sage rounded-panel overflow-hidden" data-section={sec}>
            <div className="px-5 lg:px-6 py-4 border-b border-white/10 flex items-baseline justify-between">
              <h2 className="font-display text-[22px] text-cream">
                {SECTION_TITLE[sec][0]}{SECTION_TITLE[sec][1] && <> <em className="italic-storm">{SECTION_TITLE[sec][1]}</em></>}
              </h2>
              <span className="text-[11px] text-cream/55 tabular-nums">{sections[sec].length}</span>
            </div>
            <div className="divide-y divide-white/5">
              {sections[sec].map((b) => (
                <BookingRow key={b.id} b={b} section={sec} busy={busy === b.id}
                  error={rowError?.id === b.id ? rowError.text : null} onMark={(m) => mark(b, m)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function BookingRow({ b, section, busy, error, onMark }: {
  b: MeasuringBooking; section: Section; busy: boolean; error: string | null; onMark: (measured: boolean) => void;
}) {
  const service = [
    b.rooms ? `${b.rooms} ${b.rooms === 1 ? "room" : "rooms"}` : null,
    b.with_design ? "with design" : "measuring only",
  ].filter(Boolean).join(" · ");
  const credit = b.credit_order_ref ? `Credit used on ${b.credit_order_ref}`
    : b.credit_estimate_number ? `Credit on ${b.credit_estimate_number}` : "Credit unused";
  return (
    <div className="px-5 lg:px-6 py-3.5 flex gap-4 flex-wrap lg:flex-nowrap" data-booking={b.order_ref}>
      <div className="w-[118px] flex-shrink-0">
        {b.appointment_at ? (
          <>
            <div className="text-[12px] text-cream tabular-nums">{weekday(b.appointment_at)} {stageDate(b.appointment_at)}</div>
            <div className="text-[11px] text-cream/65 tabular-nums">{clock(b.appointment_at)}</div>
          </>
        ) : (
          <div className="text-[11px] text-cream/45">No appointment</div>
        )}
        {section === "unmarked" && <div className="text-[10px] mt-0.5" style={{ color: "#e8b56a" }}>Day passed</div>}
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        <div className="text-[13px] text-cream truncate">{b.customer_name || "—"}</div>
        <div className="text-[11px] text-cream/55 truncate">
          {[b.customer_email, b.customer_phone].filter(Boolean).join(" · ") || "No contact details"}
        </div>
        {b.service_address && <div className="text-[11px] text-cream/55 truncate">{b.service_address}</div>}
        {b.appointment_label && <div className="text-[10px] text-cream/45 truncate">{b.appointment_label}</div>}
      </div>
      <div className="w-[170px] flex-shrink-0 flex flex-col gap-0.5 text-[11px]">
        <div className="text-cream/85">{service}</div>
        <div className="text-cream/65 tabular-nums">{money.format(b.fee_cents / 100)}{b.payment_status ? ` · ${b.payment_status}` : ""}</div>
        <div className="text-cream/45">{credit}</div>
      </div>
      <div className="w-[180px] flex-shrink-0 flex flex-col items-end gap-1 text-[11px]">
        <span className="font-mono text-[10px] text-cream/55">{b.order_ref}</span>
        {section === "cancelled" ? (
          <span className="text-cream/45">{b.cancelled_how === "deleted" ? "Deleted" : "Cancelled"} {stageDate(b.cancelled_at)}</span>
        ) : b.measured_at ? (
          <span className="text-cream/65 text-right">
            Measured {stageDate(b.measured_at)}{b.measured_by ? ` by ${b.measured_by}` : ""}
            {" · "}
            <button className="underline text-cream/55 hover:text-cream disabled:opacity-40" disabled={busy} onClick={() => onMark(false)}>Undo</button>
          </span>
        ) : (
          <button
            className="px-2.5 py-1 rounded-md border border-white/15 text-cream/85 hover:bg-white/8 disabled:opacity-40"
            disabled={busy}
            onClick={() => onMark(true)}
          >
            {busy ? "Saving…" : "Mark measured"}
          </button>
        )}
        {error && <span className="text-[10px] text-right" style={{ color: "#e89090" }}>{error}</span>}
      </div>
    </div>
  );
}
