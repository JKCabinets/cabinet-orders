"use client";

/**
 * The builder's right-hand panels (2026-12-17, item 18 part 1a; §6.24 points 4-6):
 * the totals, live (lib/estimateMath -- the same function the server and the
 * page use); the discount -- a promotion, chosen by the employee who answers the
 * first-time question, the OMS showing earlier purchases it finds; or (Manager)
 * one of its own; never with the measuring credit, the builder showing which
 * saves more; delivery; tax; measuring -- the four fields apart, the customer's
 * booking and its credit, where a used one went; the notes; the print view.
 */
import type { ReactNode } from "react";
import {
  promotionTerms, settle, type EstimateContext, type EstimateDoc, type Promotion,
} from "@/lib/estimateDoc";
import { estimateTotals, longDate, minus, money, percentText, rateText, type EstimateTotals } from "@/lib/estimateMath";
import { FIELD, LABEL, MoneyInput, PercentInput } from "./inputs";
import { pillToggle } from "@/components/pill";

type Edit = (fn: (d: EstimateDoc) => void) => void;
export type CustomerBooking = {
  id: number; order_ref: string; customer_name: string; customer_email: string; customer_phone: string; booked_at: string; booked_on: string;
  appointment_label: string; appointment_at: string | null; measured: boolean; cancelled: boolean; fee_cents: number; paid: boolean;
  credit_where: string | null; credit_until: string;
};
export type Purchase = { ref: string; name: string; date: string };
export type BuilderContext = Omit<EstimateContext, "booking">;

export function Panel({ title, children, testid }: { title: string; children: ReactNode; testid?: string }) {
  return (
    <div className="glass-sage rounded-panel px-4 py-3.5" data-panel={testid}>
      <p className="font-display text-[16px] text-cream mb-2.5">{title}</p>
      {children}
    </div>
  );
}

export function TotalsPanel({ doc, totals }: { doc: EstimateDoc; totals: EstimateTotals }) {
  const row = (label: ReactNode, value: string, key: string, dim = false) => (
    <div key={key} className={`flex justify-between gap-3 text-[12px] ${dim ? "text-cream/55" : "text-cream/85"}`} data-total={key}>
      <span>{label}</span><span className="tabular-nums">{value}</span>
    </div>
  );
  const d = doc.discount;
  const discountLabel = d.kind === "promotion" ? `${d.name} (${percentText(d.percent_bp)})` : d.kind === "manual" ? `${d.label} (${percentText(d.percent_bp)})` : "";
  return (
    <Panel title="Totals" testid="totals">
      <div className="flex flex-col gap-1">
        {doc.rooms.map((r, i) => row(r.name || `Room ${i + 1}`, money(totals.rooms[i]?.cents ?? 0), `room-${r.id}`, true))}
        {row("Rooms subtotal", money(totals.subtotal), "subtotal")}
        {d.kind !== "none" && row(discountLabel, totals.discount ? minus(totals.discount) : "$0.00", "discount")}
        {row("Delivery", doc.delivery.mode === "priced" ? money(totals.delivery) : doc.delivery.mode === "included" ? "Included" : "Pending", "delivery")}
        {row(doc.tax.exempt ? "Tax exempt" : `Tax (${doc.tax.rate_name || "no rate"} ${rateText(doc.tax.rate_milli)})`, money(totals.tax), "tax")}
        {doc.measuring.apply_credit && row("Measuring credit", totals.credit ? minus(totals.credit) : "$0.00", "credit")}
        <div className="flex justify-between gap-3 border-t border-white/12 pt-1.5 mt-1 text-[15px] text-cream" data-total="total">
          <span className="font-display">Total</span><span className="tabular-nums">{money(totals.total)}</span>
        </div>
        {doc.delivery.mode === "pending" && <p className="text-[10px] text-cream/50">Delivery pending — an additional charge may apply.</p>}
        {totals.promotion && !totals.promotion.applies && <p className="text-[11px] mt-1" style={{ color: "#e8b56a" }} data-reason="promotion">{totals.promotion.reason}</p>}
        {totals.creditStatus && !totals.creditStatus.applies && <p className="text-[11px] mt-1" style={{ color: "#e8b56a" }} data-reason="credit">{totals.creditStatus.reason}</p>}
        {totals.problems.map((p) => <p key={p} className="text-[11px] mt-1" style={{ color: "#e89090" }}>{p}</p>)}
      </div>
    </Panel>
  );
}

export function DiscountPanel({ doc, edit, readOnly, manager, ctx, bookings, purchases }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; manager: boolean; ctx: BuilderContext; bookings: CustomerBooking[] | null; purchases: Purchase[] | null;
}) {
  const d = doc.discount;
  const offered = ctx.promotions.filter((p) => p.active || (d.kind === "promotion" && d.promotion_id === p.id));
  const choose = (v: string) => edit((x) => {
    if (v === "none") { x.discount = { kind: "none" }; return; }
    if (v === "manual") { x.discount = { kind: "manual", label: "Discount", percent_bp: 500 }; return; }
    const p = offered.find((o) => String(o.id) === v);
    if (!p) return;
    if (x.measuring.apply_credit) {
      if (!window.confirm("The promotion and the measuring credit never go together. Take the credit off and apply the promotion?")) return;
      x.measuring.apply_credit = false;
    }
    x.discount = { kind: "promotion", first_time_confirmed: false, ...promotionTerms(p) };
  });
  const value = d.kind === "promotion" ? String(d.promotion_id) : d.kind;
  const ownLocked = d.kind === "manual" && !manager;
  return (
    <Panel title="Discount" testid="discount">
      <select className={`${FIELD} w-full mb-2`} value={value} disabled={readOnly || ownLocked} aria-label="Discount" onChange={(e) => choose(e.target.value)}>
        <option value="none">None</option>
        {offered.map((p) => <option key={p.id} value={String(p.id)}>{p.name} ({percentText(p.percent_bp)}){p.active ? "" : " — switched off"}</option>)}
        {(manager || d.kind === "manual") && <option value="manual">A discount of its own{manager ? "" : " (Manager)"}</option>}
      </select>
      {d.kind === "promotion" && (
        <div className="flex flex-col gap-1.5 text-[11px] text-cream/70">
          <span>{percentText(d.percent_bp)} of {d.eligible_lines.map((l) => ({ select: "Select", jk: "J&K", hci: "HCI", other: "other" })[l]).join(", ")} cabinetry,
            {" "}{money(d.minimum_cents)} or more{d.ends_on ? `, to ${longDate(d.ends_on)}` : ""}.</span>
          {d.first_time_only && (
            <label className="flex items-start gap-1.5 text-cream/85">
              <input type="checkbox" className="mt-0.5" checked={d.first_time_confirmed} disabled={readOnly}
                onChange={(e) => edit((x) => { if (x.discount.kind === "promotion") x.discount.first_time_confirmed = e.target.checked; })} />
              <span>A first-time customer — I have checked.</span>
            </label>
          )}
          {d.first_time_only && <EarlierPurchases bookings={bookings} purchases={purchases} />}
        </div>
      )}
      {d.kind === "manual" && (
        <div className="grid grid-cols-[1fr_80px] gap-1.5">
          <input className={FIELD} value={d.label} maxLength={120} disabled={readOnly || !manager} aria-label="Its words" placeholder="Its words"
            onChange={(e) => edit((x) => { if (x.discount.kind === "manual") x.discount.label = e.target.value; })} />
          <PercentInput value={d.percent_bp} disabled={readOnly || !manager} aria-label="Its percent"
            onChange={(v) => edit((x) => { if (x.discount.kind === "manual" && v >= 1) x.discount.percent_bp = v; })} />
          <span className="col-span-2 text-[10px] text-cream/45">{percentText(d.percent_bp)} of the rooms subtotal{manager ? "" : " — set by a Manager"}.</span>
        </div>
      )}
      <WhichSavesMore doc={doc} ctx={ctx} bookings={bookings} />
    </Panel>
  );
}

function EarlierPurchases({ bookings, purchases }: { bookings: CustomerBooking[] | null; purchases: Purchase[] | null }) {
  if (bookings === null || purchases === null) return <span className="text-cream/45">Looking for earlier purchases…</span>;
  const all = [...purchases.map((p) => `${p.ref} — ${p.name}, ${longDate(p.date)}`),
    ...bookings.map((b) => `${b.order_ref} — a measuring visit, booked ${longDate(b.booked_on)}`)];
  if (all.length === 0) return <span className="text-cream/45">No earlier purchase found for this email or phone.</span>;
  return (
    <div className="rounded-md border border-white/10 px-2 py-1.5" data-earlier>
      <span className="text-cream/55">Earlier purchases found for this customer:</span>
      <ul className="list-disc pl-4 text-cream/75">{all.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}

/** The promotion or the credit, never both: what each would save, when both are open to this estimate. */
function WhichSavesMore({ doc, ctx, bookings }: { doc: EstimateDoc; ctx: BuilderContext; bookings: CustomerBooking[] | null }) {
  const promo: Promotion | undefined = ctx.promotions.find((p) => p.active);
  const booking = bookings?.find((b) => b.id === doc.measuring.booking_id && (!b.credit_where)) ?? null;
  if (!promo || !booking || (doc.discount.kind !== "promotion" && !doc.measuring.apply_credit)) return null;
  const full = { ...ctx, booking: { id: booking.id, booked_at: booking.booked_at } };
  const withPromo = estimateTotals(settle({ ...doc, discount: { kind: "promotion", first_time_confirmed: true, ...promotionTerms(promo) },
    measuring: { ...doc.measuring, apply_credit: false } }, full));
  const withCredit = estimateTotals(settle({ ...doc, discount: { kind: "none" }, measuring: { ...doc.measuring, apply_credit: true } }, full));
  const p = withPromo.discount, c = withCredit.credit;
  const pTotal = withPromo.total, cTotal = withCredit.total;
  return (
    <p className="text-[10px] text-cream/55 mt-2" data-compare>
      Never both: the {promo.name.toLowerCase()} would make the total {money(pTotal)} ({p ? `${minus(p)} off` : "not applying"});
      {" "}the measuring credit {money(cTotal)} ({c ? `${minus(c)} off` : "not applying"}).
      {pTotal !== cTotal && ` The ${pTotal < cTotal ? promo.name.toLowerCase() : "measuring credit"} saves more.`}
    </p>
  );
}

export function DeliveryTaxPanel({ doc, edit, readOnly, ctx }: { doc: EstimateDoc; edit: Edit; readOnly: boolean; ctx: BuilderContext }) {
  const rates = ctx.rates.filter((r) => r.active || r.id === doc.tax.rate_id);
  return (
    <Panel title="Delivery and tax" testid="delivery-tax">
      <div className="flex gap-1.5 mb-2" role="group" aria-label="Delivery">
        {(["included", "priced", "pending"] as const).map((m) => (
          <button key={m} disabled={readOnly} aria-pressed={doc.delivery.mode === m} onClick={() => edit((x) => { x.delivery.mode = m; })}
            className={pillToggle(doc.delivery.mode === m)}>
            {m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
        {doc.delivery.mode === "priced" && (
          <MoneyInput value={doc.delivery.cents} disabled={readOnly} aria-label="Delivery amount" className="w-[110px]"
            onChange={(v) => edit((x) => { x.delivery.cents = v ?? 0; })} />
        )}
      </div>
      <label className="block mb-1.5"><span className={LABEL}>Tax rate</span>
        <select className={`${FIELD} w-full`} value={doc.tax.rate_id ?? ""} disabled={readOnly || doc.tax.exempt} aria-label="Tax rate"
          onChange={(e) => edit((x) => { x.tax.rate_id = e.target.value ? Number(e.target.value) : null; })}>
          {rates.map((r) => <option key={r.id} value={r.id}>{r.name} — {rateText(r.rate_milli)}</option>)}
        </select></label>
      <label className="flex items-center gap-1.5 text-[11px] text-cream/80">
        <input type="checkbox" checked={doc.tax.exempt} disabled={readOnly} onChange={(e) => edit((x) => { x.tax.exempt = e.target.checked; })} />Tax exempt
      </label>
      {doc.tax.exempt && (
        <input className={`${FIELD} w-full mt-1`} value={doc.tax.exempt_reason} maxLength={300} disabled={readOnly} placeholder="Why (kept, never printed)"
          aria-label="Why tax exempt" onChange={(e) => edit((x) => { x.tax.exempt_reason = e.target.value; })} />
      )}
      <p className="text-[10px] text-cream/45 mt-1.5">
        Taxed: {doc.tax.taxable_categories.length === 6 ? "every category" : doc.tax.taxable_categories.join(", ") || "nothing"}
        {doc.tax.discount_before_tax ? ", less the discount" : ""}{doc.tax.delivery_taxed ? ", delivery too" : "; delivery not"}
        {doc.tax.credit_before_tax ? ", less the credit" : "; the credit after tax"}. Set in Settings.
      </p>
    </Panel>
  );
}

export function MeasuringPanel({ doc, edit, readOnly, bookings, ownRef }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; bookings: CustomerBooking[] | null; ownRef: string | null;
}) {
  const m = doc.measuring;
  const chosen = bookings?.find((b) => b.id === m.booking_id) ?? null;
  const pick = (id: string) => edit((x) => {
    const b = bookings?.find((y) => String(y.id) === id) ?? null;
    x.measuring.booking_id = b ? b.id : null;
    if (!b) { x.measuring.apply_credit = false; return; }
    if (b.measured && !x.measuring.measured_by) x.measuring.measured_by = "jk";
    if (!x.measuring.status) x.measuring.status = b.cancelled ? "Booking cancelled" : b.measured ? "Measured" : "Scheduled";
    if (x.measuring.fee_paid_cents === null && b.paid) x.measuring.fee_paid_cents = b.fee_cents;
  });
  const creditBlocked = !chosen ? "Choose the customer's booking first."
    : chosen.credit_where && chosen.credit_where !== `applied on estimate ${ownRef}` ? `Not available: ${chosen.credit_where}.`
    : doc.discount.kind === "promotion" ? "Not with the promotion: take the promotion off to apply the credit." : null;
  return (
    <Panel title="Measuring" testid="measuring">
      <div className="grid grid-cols-2 gap-1.5 mb-2">
        <label><span className={LABEL}>Measured by</span>
          <select className={`${FIELD} w-full`} value={m.measured_by} disabled={readOnly} aria-label="Measured by"
            onChange={(e) => edit((x) => { x.measuring.measured_by = e.target.value as typeof m.measured_by; })}>
            <option value="">Not yet</option><option value="jk">JK Cabinets 2 You</option><option value="customer">Customer</option>
          </select></label>
        <label><span className={LABEL}>Measurement status</span>
          <input className={`${FIELD} w-full`} value={m.status} maxLength={120} disabled={readOnly} aria-label="Measurement status" placeholder="Scheduled, Measured…"
            onChange={(e) => edit((x) => { x.measuring.status = e.target.value; })} /></label>
        <label className="col-span-2"><span className={LABEL}>Measuring fee paid</span>
          <MoneyInput value={m.fee_paid_cents} blank disabled={readOnly} aria-label="Measuring fee paid" placeholder="Not received" className="w-[140px]"
            onChange={(v) => edit((x) => { x.measuring.fee_paid_cents = v; })} /></label>
      </div>
      <label className="block mb-1.5"><span className={LABEL}>The customer's booking</span>
        <select className={`${FIELD} w-full`} value={m.booking_id ?? ""} disabled={readOnly || bookings === null} aria-label="Measuring booking" onChange={(e) => pick(e.target.value)}>
          <option value="">{bookings === null ? "Looking…" : bookings.length ? "None" : "None found for this email or phone"}</option>
          {(bookings ?? []).map((b) => <option key={b.id} value={b.id}>{b.order_ref} — booked {longDate(b.booked_on)}{b.cancelled ? " (cancelled)" : ""}</option>)}
          {m.booking_id !== null && !chosen && bookings !== null && <option value={m.booking_id}>Booking #{m.booking_id}</option>}
        </select></label>
      <label className="flex items-start gap-1.5 text-[11px] text-cream/85">
        <input type="checkbox" className="mt-0.5" checked={m.apply_credit} disabled={readOnly || (!m.apply_credit && !!creditBlocked)} aria-label="Apply measuring credit"
          onChange={(e) => edit((x) => { x.measuring.apply_credit = e.target.checked; })} />
        <span>Apply measuring credit{m.apply_credit && m.credit_until ? ` (to ${longDate(m.credit_until)})` : ""}</span>
      </label>
      {chosen && <p className="text-[10px] text-cream/50 mt-1">{chosen.credit_where ? `Credit ${chosen.credit_where}.` : `Credit available to ${longDate(chosen.credit_until)}.`}</p>}
      {creditBlocked && !m.apply_credit && <p className="text-[10px] text-cream/45 mt-0.5">{creditBlocked}</p>}
      {m.apply_credit && <p className="text-[10px] text-cream/45 mt-0.5">Shopify is asked whether the customer is tagged no-measure-credit when this is saved.</p>}
    </Panel>
  );
}

const lines = (s: string) => s.split("\n").map((t) => t.slice(0, 300)).slice(0, 30);
export function NotesPanel({ doc, edit, readOnly }: { doc: EstimateDoc; edit: Edit; readOnly: boolean }) {
  const area = (label: string, value: string, set: (v: string) => void, hint: string, rows = 3, max = 4000) => (
    <label className="block mb-2"><span className={LABEL}>{label}</span>
      <textarea className={`${FIELD} w-full resize-y`} rows={rows} value={value} maxLength={max} disabled={readOnly} aria-label={label}
        onChange={(e) => set(e.target.value)} />
      <span className="text-[10px] text-cream/40">{hint}</span></label>
  );
  return (
    <Panel title="Notes" testid="notes">
      {area("Customer notes", doc.customer_notes, (v) => edit((x) => { x.customer_notes = v; }), "Printed.")}
      {area("Internal notes", doc.internal_notes, (v) => edit((x) => { x.internal_notes = v; }), "Never printed.")}
      {area("Included", doc.included.join("\n"), (v) => edit((x) => { x.included = lines(v); }), "One a line; printed.", 3, 9300)}
      {area("Not included", doc.not_included.join("\n"), (v) => edit((x) => { x.not_included = lines(v); }), "One a line; printed.", 3, 9300)}
      {area("Next step", doc.next_step, (v) => edit((x) => { x.next_step = v; }), "Printed.", 2)}
      <span className={LABEL}>Print view</span>
      <div className="flex gap-1.5" role="group" aria-label="Print view">
        {([["summary", "Category summary"], ["rooms", "Room totals"], ["itemized", "Itemized"]] as const).map(([v, l]) => (
          <button key={v} disabled={readOnly} aria-pressed={doc.view === v} onClick={() => edit((x) => { x.view = v; })}
            className={pillToggle(doc.view === v)}>{l}</button>
        ))}
      </div>
    </Panel>
  );
}
