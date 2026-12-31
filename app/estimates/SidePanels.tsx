"use client";

/**
 * The builder's right-hand column (2026-12-17, item 18; part 1a, reworked for
 * part 1b, and 1c -- SESSION-HANDOFF-2026-11-06.md §6.28 points 4-7 and 9, §6.33
 * points 2 and 4; the mockup's pages 1, 6 and 7), kept in view while scrolling:
 *   - the summary -- the totals, live (lib/estimateMath, the same function the
 *     server and the PDF use), each discount by its name: a group's own (1d), an
 *     offer's, a Manager's; "Total before delivery" while delivery is pending;
 *   - Discount, Delivery, Measuring, Est. tax -- folded, each showing its value. An
 *     Estimates Manager's own discount of the whole estimate has a group's three
 *     fields: its name, and a flat amount or a percent (§6.43 point 2);
 *   - Before sending -- the same checklist the server holds Send and Mark as
 *     sent to (lib/estimateChecklist); each item opens its field.
 */
import { BRAND } from "@/lib/brand";
import { useState, type ReactNode } from "react";
import { AlertTriangle, Calculator, CheckCircle2, ChevronRight, Info, Plus, Ruler, Tag, Trash2, Truck } from "lucide-react";
import { newManualDiscount, promotionTerms, type EstimateContext, type EstimateDoc, type ManualDiscount, type Promotion } from "@/lib/estimateDoc";
import {
  discountRows, eligibleMakersText, longDate, minus, money, percentText, rateText, shortDate, taxTreatmentWords, type EstimateTotals,
} from "@/lib/estimateMath";
import { CATEGORY_KINDS, CATEGORY_LABELS } from "@/lib/estimateDoc";
import type { CheckItem } from "@/lib/estimateChecklist";
import { PILL_ICON, PILL_SMALL, pillToggle } from "@/components/pill";
import { DiscountFields } from "./GroupDiscounts";
import { MoneyInput } from "./inputs";
import { FIELD, Fold, LABEL } from "./ui";

type Edit = (fn: (d: EstimateDoc) => void) => void;
export type CustomerBooking = {
  id: number; order_ref: string; customer_name: string; customer_email: string; customer_phone: string; booked_at: string; booked_on: string;
  appointment_label: string; appointment_at: string | null; measured: boolean; cancelled: boolean; fee_cents: number; paid: boolean; payment_status: string | null;
  credit_where: string | null; credit_until: string; snapshot: NonNullable<EstimateContext["booking"]>;
};
export type Purchase = { ref: string; name: string; date: string };
export type BuilderContext = Omit<EstimateContext, "booking">;

const AMBER = "#e8b56a", GREEN = "#a0cc7a";
const WHO: Record<Promotion["customers"], string> = { all: "Retail and trade", retail: "Retail only", trade: "Trade accounts only" };

// ── The summary ────────────────────────────────────────────────────────────
/** `held`: a draft that cannot be sent yet -- a Manager's reviews, how many; or something else still missing. */
export function SummaryCard({ doc, totals, held }: { doc: EstimateDoc; totals: EstimateTotals; held: { reviews: number; missing: boolean } }) {
  const row = (label: ReactNode, value: ReactNode, key: string, tone?: "credit" | "pending") => (
    <div key={key} className="flex justify-between gap-3 text-[13.5px] text-cream/85" data-total={key}>
      <span>{label}</span>
      <span className="tabular-nums" style={{ color: tone === "credit" ? GREEN : tone === "pending" ? AMBER : undefined }}>{value}</span>
    </div>
  );
  const pending = doc.delivery.mode === "pending";
  return (
    <section className="glass-sage rounded-panel px-5 py-4" data-panel="summary">
      <h2 className="font-display text-[21px] text-cream mb-2.5">Estimate summary</h2>
      <div className="flex flex-col gap-1.5">
        {row("Rooms subtotal", money(totals.subtotal), "subtotal")}
        {discountRows(doc, totals).map((r) => row(r.label, minus(r.cents), r.key, "credit"))}
        {row("Delivery", doc.delivery.mode === "priced" ? money(totals.delivery) : doc.delivery.mode === "included" ? "Included" : "Pending", "delivery", pending ? "pending" : undefined)}
        {row(doc.tax.exempt ? "Estimated tax · exempt" : `Estimated tax · ${rateText(doc.tax.rate_milli)}`, money(totals.tax), "tax")}
        {totals.credit > 0 && row("Measuring credit", minus(totals.credit), "credit", "credit")}
      </div>
      <div className="border-t border-white/12 mt-3 pt-3" data-total="total">
        <p className="text-[13px] font-medium text-cream/85">{pending ? "Total before delivery" : "Estimate total"}</p>
        <p className="text-[30px] font-semibold tabular-nums text-cream leading-tight">{money(totals.total)}</p>
        {held.reviews > 0 && <p className="text-[12.5px] mt-0.5" style={{ color: AMBER }} data-held>Provisional. This estimate cannot be sent until a Manager reviews {held.reviews === 1 ? "1 price" : `${held.reviews} prices`}.</p>}
        {pending && <p className="text-[12px] text-cream/60 mt-0.5">Delivery will be priced separately.{held.reviews > 0 ? "" : held.missing ? " What is needed before sending is listed below." : " You can send this estimate now."}</p>}
        {totals.problems.map((p) => <p key={p} className="text-[12px] mt-1" style={{ color: "#e89090" }}>{p}</p>)}
      </div>
    </section>
  );
}

// ── The four folds ─────────────────────────────────────────────────────────
export function TermsCard({ doc, edit, readOnly, manager, ctx, totals, bookings, purchases, ownRef, job, open, setOpen }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; manager: boolean; ctx: BuilderContext; totals: EstimateTotals;
  bookings: CustomerBooking[] | null; purchases: Purchase[] | null; ownRef: string | null; job: { id: string } | null;
  open: string | null; setOpen: (k: string | null) => void;
}) {
  const t = (k: string) => () => setOpen(open === k ? null : k);
  const offers = totals.offers;
  const own = doc.discounts.manual;
  const off = own ? (own.kind === "amount" ? own.cents > 0 && money(own.cents) : own.percent_bp > 0 && percentText(own.percent_bp)) : false;
  const discountValue = own ? [own.label.trim() || (off ? "No name yet" : ""), off].filter(Boolean).join(" · ") || "Fill it in"
    : offers.length === 0 ? "None" : offers.map((o) => (o.applies ? `${o.label} · ${percentText(o.percent_bp)}` : `${o.label}: not applying`)).join(", ");
  const m = doc.measuring;
  const measuringValue = m.measured_by === "customer" ? "Customer" : m.measured_by === "jk"
    ? `Our team${m.apply_credit ? (totals.credit > 0 ? ` · ${money(m.credit_cents).replace(".00", "")} applied` : " · credit not applying") : ""}` : "Choose";
  const rateName = doc.tax.rate_name.split(",")[0];
  return (
    <section className="glass-sage rounded-panel px-5 py-1.5" data-panel="terms">
      <Fold icon={<Tag className="w-4 h-4" />} title="Discount" value={discountValue} open={open === "discount"} onToggle={t("discount")} testid="discount"
        tone={offers.some((o) => !o.applies) || (own && (!own.label.trim() || !off)) ? "warn" : undefined}>
        <DiscountBody doc={doc} edit={edit} readOnly={readOnly} manager={manager} ctx={ctx} totals={totals} bookings={bookings} purchases={purchases} />
      </Fold>
      <Fold icon={<Truck className="w-4 h-4" />} title="Delivery" value={doc.delivery.mode === "priced" ? money(doc.delivery.cents) : doc.delivery.mode === "included" ? "Included" : "Pending"}
        open={open === "delivery"} onToggle={t("delivery")} testid="delivery" tone={doc.delivery.mode === "pending" ? "warn" : undefined}>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Delivery">
          {(["priced", "included", "pending"] as const).map((md) => (
            <button key={md} type="button" disabled={readOnly} aria-pressed={doc.delivery.mode === md} onClick={() => edit((x) => { x.delivery.mode = md; })} className={pillToggle(doc.delivery.mode === md)}>
              {md === "priced" ? "Priced" : md === "included" ? "Included" : "Pending"}
            </button>
          ))}
          {doc.delivery.mode === "priced" && (
            <MoneyInput value={doc.delivery.cents} disabled={readOnly} aria-label="Delivery amount" className="w-[120px]" onChange={(v) => edit((x) => { x.delivery.cents = v ?? 0; })} />
          )}
        </div>
        <p className="text-[11.5px] text-cream/55 mt-1.5">{doc.tax.delivery_taxed ? "Priced delivery is taxed (Estimate settings)." : "Delivery is not taxed (Estimate settings)."} Pending, the estimate shows its total before delivery and can still be sent.</p>
      </Fold>
      <Fold icon={<Ruler className="w-4 h-4" />} title="Measuring" value={measuringValue} open={open === "measuring"} onToggle={t("measuring")} testid="measuring"
        tone={m.apply_credit && totals.credit === 0 ? "warn" : m.apply_credit ? "ok" : undefined}>
        <MeasuringBody doc={doc} edit={edit} readOnly={readOnly} totals={totals} bookings={bookings} ownRef={ownRef} job={job} />
      </Fold>
      <Fold icon={<Calculator className="w-4 h-4" />} title="Est. tax" value={doc.tax.exempt ? "Tax exempt" : `${rateName} · ${rateText(doc.tax.rate_milli)}`}
        open={open === "tax"} onToggle={t("tax")} testid="tax">
        <TaxBody doc={doc} edit={edit} readOnly={readOnly} ctx={ctx} />
      </Fold>
    </section>
  );
}

function DiscountBody({ doc, edit, readOnly, manager, ctx, totals, bookings, purchases }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; manager: boolean; ctx: BuilderContext; totals: EstimateTotals; bookings: CustomerBooking[] | null; purchases: Purchase[] | null;
}) {
  const chosen = doc.discounts.promotions;
  const allCombine = chosen.every((p) => p.combinable);
  const addable = ctx.promotions.filter((p) => p.active && !chosen.some((c) => c.promotion_id === p.id) && (chosen.length === 0 || (allCombine && p.combinable)));
  const pctOf = (p: Promotion) => (p.tier ? "the customer's trade tier" : percentText(p.percent_bp));
  const own = doc.discounts.manual, locked = readOnly || !manager;
  /** ⚠ Empty until filled in (§6.43 point 2). */
  const addOwn = () => edit((x) => { x.discounts = { promotions: [], manual: newManualDiscount() }; });
  const setOwn = (v: Partial<ManualDiscount>) => edit((x) => { if (x.discounts.manual) Object.assign(x.discounts.manual, v); });
  const add = (id: string) => {
    if (id === "manual") { addOwn(); return; }
    const p = ctx.promotions.find((o) => String(o.id) === id);
    if (!p) return;
    edit((x) => {
      const keep = x.discounts.promotions.every((c) => c.combinable) && p.combinable ? x.discounts.promotions : [];
      x.discounts = { promotions: [...keep, { ...promotionTerms(p), first_time_confirmed: false }].slice(0, 5), manual: null };
    });
  };
  return (
    <div className="flex flex-col gap-2.5">
      {chosen.map((p, i) => {
        const o = totals.offers[i];
        return (
          <div key={p.promotion_id} className="rounded-lg border border-white/10 px-3 py-2.5 text-[12.5px] text-cream/80 flex flex-col gap-1" data-offer={p.label}>
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-medium text-cream flex-1">{p.label || p.name} · {p.tier ? (o?.percent_bp ? percentText(o.percent_bp) : "trade tier") : percentText(p.percent_bp)}</span>
              {!readOnly && <button type="button" className="text-[11.5px] text-cream/55 hover:text-cream" onClick={() => edit((x) => { x.discounts.promotions = x.discounts.promotions.filter((c) => c.promotion_id !== p.promotion_id); })}>Remove</button>}
            </div>
            <span>{WHO[p.customers]} · {p.counts === "cabinets" ? "cabinetry" : "every category"} of {eligibleMakersText(p.eligible_makers, Object.fromEntries((ctx.makers ?? []).map((m) => [m.key, m.label])))}{p.minimum_cents ? ` · ${money(p.minimum_cents)} or more` : ""}
              {p.starts_on ? ` · from ${shortDate(p.starts_on)}` : ""}{p.ends_on ? ` · to ${shortDate(p.ends_on)}` : ""}</span>
            {o && (o.applies
              ? <span style={{ color: GREEN }} data-saves>Saves {money(o.cents)} — {percentText(o.percent_bp)} of {money(o.qualifying)} qualifying {p.counts === "cabinets" ? "cabinetry" : "products"}{totals.groupDiscount > 0 ? ", after its groups' discounts" : ""}</span>
              : <span style={{ color: AMBER }} data-why>{o.reason}</span>)}
            {p.first_time_only && (
              <>
                <label className="flex items-start gap-1.5 text-cream/90 mt-1">
                  <input type="checkbox" className="mt-0.5" checked={p.first_time_confirmed} disabled={readOnly} aria-label="A first-time customer"
                    onChange={(e) => { const v = e.target.checked; edit((x) => { const c = x.discounts.promotions.find((y) => y.promotion_id === p.promotion_id); if (c) c.first_time_confirmed = v; }); }} />
                  <span>A first-time customer — I have checked.</span>
                </label>
                <EarlierPurchases bookings={bookings} purchases={purchases} />
              </>
            )}
          </div>
        );
      })}
      {own && (
        <div className="rounded-lg border border-white/10 px-3 py-2.5 flex flex-col gap-1.5" data-offer="manual">
          <div className="flex items-center gap-2">
            <span className="text-[13.5px] font-medium text-cream flex-1">Off the whole estimate</span>
            <span className="text-[13.5px] font-medium tabular-nums" style={{ color: GREEN }} data-off>{minus(totals.manual)}</span>
            {!locked && <button type="button" className={PILL_ICON} aria-label="Remove the discount" onClick={() => edit((x) => { x.discounts.manual = null; })}><Trash2 className="w-3.5 h-3.5" /></button>}
          </div>
          <DiscountFields narrow value={own} disabled={locked} placeholder="Friends & family" onChange={setOwn} />
          {own.kind === "amount" && own.cents > totals.manualCovers && <span className="text-[11.5px]" style={{ color: AMBER }} data-held-to>Held to what it is taken from: {money(totals.manualCovers)}.</span>}
          <span className="text-[11.5px] text-cream/60">An Estimates Manager&rsquo;s. Taken off the rooms subtotal{totals.groupDiscount > 0 ? " after the groups' own discounts" : ""}, never with an offer.</span>
        </div>
      )}
      {!readOnly && (addable.length > 0 || (manager && !own && chosen.length > 0)) && (
        <select className={`${FIELD} w-full`} value="" aria-label={chosen.length ? "Add another offer" : "Choose an offer"} onChange={(e) => add(e.target.value)}>
          <option value="">{chosen.length ? (addable.length ? "Add another offer (they combine)…" : "Change it…") : own ? "Replace with an offer…" : "Choose an offer…"}</option>
          {addable.map((p) => <option key={p.id} value={p.id}>{p.label || p.name} · {pctOf(p)} — {WHO[p.customers].toLowerCase()}</option>)}
          {manager && !own && chosen.length > 0 && <option value="manual">A discount of your own instead (Manager)</option>}
        </select>
      )}
      {!locked && !own && chosen.length === 0 && (
        <button type="button" className={`${PILL_SMALL} self-start`} data-action="add-discount" onClick={addOwn}><Plus className="w-3 h-3" />Add a discount</button>
      )}
      {chosen.length > 0 && !allCombine && <p className="text-[11.5px] text-cream/50">This offer does not combine with others: one offer applies.</p>}
    </div>
  );
}

function EarlierPurchases({ bookings, purchases }: { bookings: CustomerBooking[] | null; purchases: Purchase[] | null }) {
  if (bookings === null || purchases === null) return <span className="text-cream/50">Looking for earlier purchases…</span>;
  const all = [...purchases.map((p) => `${p.ref} — ${p.name}, ${longDate(p.date)}`), ...bookings.map((b) => `${b.order_ref} — a measuring visit, booked ${longDate(b.booked_on)}`)];
  if (all.length === 0) return <span className="text-cream/55">No earlier purchase found for this email or phone.</span>;
  return (
    <div className="rounded-md border border-white/10 px-2.5 py-1.5" data-earlier>
      <span className="text-cream/60">Earlier purchases found for this customer:</span>
      <ul className="list-disc pl-4 text-cream/80">{all.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}

function MeasuringBody({ doc, edit, readOnly, totals, bookings, ownRef, job }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; totals: EstimateTotals; bookings: CustomerBooking[] | null; ownRef: string | null; job: { id: string } | null;
}) {
  const m = doc.measuring;
  const chosen = bookings?.find((b) => b.id === m.booking_id) ?? null;
  const where = chosen?.credit_where && chosen.credit_where !== `applied on estimate ${ownRef}` ? chosen.credit_where : null;
  const cond = (ok: boolean | null, text: string, key: string) => (
    <li key={key} className="flex items-start gap-1.5 text-[12.5px]" style={{ color: ok === null ? "rgba(240,236,228,0.6)" : ok ? GREEN : AMBER }} data-condition={key}>
      {ok === null ? <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : ok ? <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />}<span>{text}</span>
    </li>
  );
  const left = m.credit_min_cents - totals.subtotal;
  const until = chosen ? chosen.credit_until : m.credit_until;
  return (
    <div className="flex flex-col gap-2.5">
      <label><span className={LABEL}>Measured by</span>
        <select className={`${FIELD} w-full`} value={m.measured_by} disabled={readOnly} aria-label="Measured by"
          onChange={(e) => { const v = e.target.value as typeof m.measured_by; edit((x) => { x.measuring.measured_by = v; if (v !== "jk") { x.measuring.apply_credit = false; x.measuring.booking_id = null; } }); }}>
          <option value="">Not yet</option><option value="jk">{BRAND.name}</option><option value="customer">The customer</option>
        </select></label>
      {m.measured_by === "jk" && (
        <>
          <label><span className={LABEL}>The customer's booking</span>
            <select className={`${FIELD} w-full`} value={m.booking_id ?? ""} disabled={readOnly || bookings === null} aria-label="Measuring booking"
              onChange={(e) => { const id = e.target.value ? Number(e.target.value) : null; edit((x) => { x.measuring.booking_id = id; if (id === null) x.measuring.apply_credit = false; }); }}>
              <option value="">{bookings === null ? "Looking…" : bookings.length ? "Choose the booking" : "None found for this email or phone"}</option>
              {(bookings ?? []).map((b) => <option key={b.id} value={b.id}>{b.order_ref} — booked {shortDate(b.booked_on)}{b.cancelled ? " (cancelled)" : ""}</option>)}
              {m.booking_id !== null && !chosen && bookings !== null && <option value={m.booking_id}>Booking #{m.booking_id}</option>}
            </select></label>
          {m.booking_id !== null && (
            <div className="text-[12.5px] text-cream/80" data-booking>
              <p className="text-[14px] font-medium text-cream">
                {chosen ? shortDate(chosen.booked_on) : ""}{m.fee_paid_cents !== null ? `  ·  ${money(m.fee_paid_cents)} paid` : "  ·  payment not verified"}
              </p>
              <p className="text-cream/65">{m.status}{job ? `  ·  booking linked to ${job.id}` : ""}</p>
            </div>
          )}
          <label className="flex items-start gap-2 text-[13px] text-cream/90">
            <input type="checkbox" className="mt-0.5" checked={m.apply_credit} disabled={readOnly || (!m.apply_credit && (m.booking_id === null || !!where))} aria-label="Apply measuring credit"
              onChange={(e) => { const v = e.target.checked; edit((x) => { x.measuring.apply_credit = v; }); }} />
            <span>Apply {money(m.credit_cents || 14900).replace(".00", "")} measuring credit</span>
          </label>
          {m.booking_id !== null && (
            <ul className="flex flex-col gap-1">
              {cond(m.fee_paid_cents !== null, m.fee_paid_cents !== null ? "Paid in Shopify" : "Payment not verified as paid in Shopify", "paid")}
              {cond(left <= 0, left <= 0 ? `${money(m.credit_min_cents).replace(".00", "")} room minimum met` : `${money(left)} more in rooms for the ${money(m.credit_min_cents).replace(".00", "")} minimum`, "minimum")}
              {until && cond(doc.date <= until, doc.date <= until ? `Eligible through ${shortDate(until)}` : `Ended ${shortDate(until)}`, "until")}
              {cond(!where, where ? `Not available: ${where}` : "Not used elsewhere", "where")}
              {cond(null, "Shopify is asked whether the customer is tagged no-measure-credit when it is saved", "tag")}
            </ul>
          )}
          {m.apply_credit && totals.creditStatus && !totals.creditStatus.applies && <p className="text-[12px]" style={{ color: AMBER }}>{totals.creditStatus.reason}</p>}
        </>
      )}
    </div>
  );
}

function TaxBody({ doc, edit, readOnly, ctx }: { doc: EstimateDoc; edit: Edit; readOnly: boolean; ctx: BuilderContext }) {
  const rates = ctx.rates.filter((r) => r.active || r.id === doc.tax.rate_id);
  return (
    <div className="flex flex-col gap-2">
      <label><span className={LABEL}>Tax rate</span>
        <select className={`${FIELD} w-full`} value={doc.tax.rate_id ?? ""} disabled={readOnly || doc.tax.exempt} aria-label="Tax rate" data-field="tax"
          onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null; edit((x) => { x.tax.rate_id = v; }); }}>
          {doc.tax.rate_id === null && <option value="">Choose a rate</option>}
          {rates.map((r) => <option key={r.id} value={r.id}>{r.name} · {rateText(r.rate_milli)}</option>)}
        </select></label>
      <label className="flex items-center gap-2 text-[13px] text-cream/85">
        <input type="checkbox" checked={doc.tax.exempt} disabled={readOnly} onChange={(e) => { const v = e.target.checked; edit((x) => { x.tax.exempt = v; }); }} />Tax exempt
      </label>
      {doc.tax.exempt && (
        <input className={`${FIELD} w-full`} value={doc.tax.exempt_reason} maxLength={300} disabled={readOnly} placeholder="Why (kept, never printed)" aria-label="Why tax exempt"
          onChange={(e) => { const v = e.target.value; edit((x) => { x.tax.exempt_reason = v; }); }} />
      )}
      <p className="text-[11.5px] text-cream/55" data-tax-words>{taxTreatmentWords(doc.tax, CATEGORY_LABELS, CATEGORY_KINDS)} Set in Estimate settings.</p>
    </div>
  );
}

// ── Before sending ─────────────────────────────────────────────────────────
export function ChecklistCard({ items, onJump }: { items: CheckItem[]; onJump: (target: string) => void }) {
  const order = { required: 0, info: 1, ok: 2 } as const;
  const sorted = [...items].sort((a, b) => order[a.level] - order[b.level]);
  return (
    <section className="glass-sage rounded-panel px-5 py-4" data-panel="checklist">
      <h2 className="font-display text-[21px] text-cream mb-2">Before sending</h2>
      <ul className="flex flex-col">
        {sorted.map((i) => (
          <li key={i.key}>
            <button type="button" onClick={() => onJump(i.target)} className="w-full flex items-center gap-2 py-1.5 text-left text-[13px] text-cream/85 hover:text-cream" data-check={i.key} data-level={i.level}>
              {i.level === "ok" ? <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: GREEN }} />
                : i.level === "required" ? <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: AMBER }} /> : <Info className="w-4 h-4 shrink-0" style={{ color: AMBER }} />}
              <span className="flex-1">{i.text}</span>
              <ChevronRight className="w-3.5 h-3.5 text-cream/45" />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-cream/45 mt-1.5">Marked ⚠ hold Send and Mark as sent; ⓘ is for your information.</p>
    </section>
  );
}
