"use client";

/**
 * Estimate settings (2026-12-17, item 18; part 1a, reworked for part 1b, and 1c
 * -- SESSION-HANDOFF-2026-11-06.md §6.28 points 4 and 5, §6.33 point 2; the
 * mockup's pages 10 and 11). Three tabs:
 *   - Promotions -- each offer: its discount (or the customer's trade tier),
 *     minimum qualifying cabinetry, eligible customers, qualifying
 *     manufacturers (each of the eight its own choice, 1c; and each added on
 *     Manufacturers & Spec Books, Import A),
 *     dates, first-time customers only, combining, active, and the words it
 *     prints as; a sentence saying it; a Promotion preview of sample dollars;
 *     an Eligibility card written from the settings.
 *   - Estimated tax -- the taxable categories and the calculation, live in a
 *     Calculation preview on the mockup's estimate, explained in words from
 *     the switches; the rates by location; the customer's wording.
 *   - Defaults -- the next step, Valid through, the measuring credit.
 * A Manager changes them; anyone else with Estimates access reads them. A
 * change alters drafts at their next save; a sent revision keeps what it was
 * sent with. (1a's accountant's switch is gone.)
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, Info, Plus, Tag, UserCheck } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PILL, PILL_NEUTRAL, PILL_MAIN, PILL_MAIN_SMALL, pillToggle } from "@/components/pill";
import {
  CATEGORY_KINDS, CATEGORY_LABELS, blankDoc, newCategory, newFinish, newLine, newRoom, promotionTerms, settle,
  type EstimateSettings, type Maker, type Promotion, type TaxRate,
} from "@/lib/estimateDoc";
import { MAKERS, type AddedMaker } from "@/lib/estimateMakers";
import { arizonaDateOf, arizonaToday, estimateTotals, longDate, minus, money, mulDivHalfUp, percentText, rateText, taxTreatmentWords } from "@/lib/estimateMath";
import { MoneyInput, PercentInput } from "../inputs";
import { Card, FIELD, LABEL } from "../ui";

type All = { settings: EstimateSettings; rates: TaxRate[]; promotions: Promotion[]; makers?: AddedMaker[]; me: { access: "estimates" | "manager" } };
type Put = (change: Record<string, unknown>, done: string) => Promise<boolean>;
type Tab = "promotions" | "tax" | "defaults";
const parseRate = (s: string): number | null => {
  const t = s.trim().replace(/\s*%$/, "");
  if (!/^\d{1,2}(\.\d{0,3})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const v = Number(w) * 1000 + Number((f + "000").slice(0, 3));
  return v <= 30000 ? v : null;
};
const WHO = [["all", "Retail and trade"], ["retail", "Retail only"], ["trade", "Trade accounts only"]] as const;

export function SettingsClient() {
  const [all, setAll] = useState<All | null>(null);
  const manager = all?.me.access === "manager";
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("promotions");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/estimates/settings", { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.settings) { setError(body?.message ?? `The settings could not be read (${res.status}).`); return; }
        setAll(body as All);
      } catch { setError("The settings could not be read. Check your connection."); }
    })();
  }, []);

  const put: Put = async (change, done) => {
    setNote(null); setError(null);
    try {
      const res = await fetch("/api/estimates/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.settings) { setError(body?.message ?? body?.error ?? `Not saved (${res.status}).`); return false; }
      setAll(body as All); setNote(done); return true;
    } catch { setError("Not saved: the connection failed."); return false; }
  };

  return (
    <>
      <PageHeader eyebrow="Estimates" title="Estimate settings" accent={!all || manager ? undefined : "(read only)"} right={
        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-full border border-white/12 p-0.5" role="tablist" aria-label="Settings">
            {([["promotions", "Promotions"], ["tax", "Estimated tax"], ["defaults", "Defaults"]] as const).map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={pillToggle(tab === k)}>{l}</button>
            ))}
          </div>
          <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All estimates</Link>
        </div>
      } />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-3">
        {error && <div className="glass rounded-brand px-4 py-2.5 text-[13px]" style={{ color: "#e89090" }}>{error}</div>}
        {note && <div className="glass rounded-brand px-4 py-2.5 text-[13px] text-cream/80">{note}</div>}
        {!all && !error && <div className="text-[13px] text-cream/60">Loading…</div>}
        {all && tab === "promotions" && <PromotionsTab promotions={all.promotions} added={all.makers ?? []} manager={manager} put={put} />}
        {all && tab === "tax" && <TaxTab s={all.settings} rates={all.rates} manager={manager} put={put} />}
        {all && tab === "defaults" && <Defaults s={all.settings} manager={manager} put={put} />}
      </div>
    </>
  );
}

// ── Promotions ─────────────────────────────────────────────────────────────
function PromotionsTab({ promotions, added, manager, put }: { promotions: Promotion[]; added: AddedMaker[]; manager: boolean; put: Put }) {
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState(1000000), [nq, setNq] = useState(100000);
  const active = promotions.filter((p) => p.active);
  const combinable = active.filter((p) => p.combinable);
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 items-start">
      <div className="flex flex-col gap-3">
        {promotions.map((p) => <PromotionCard key={p.id} p={p} added={added} manager={manager} put={put} />)}
        {adding && <PromotionCard p={null} added={added} manager={manager} put={async (c, d) => { const ok = await put(c, d); if (ok) setAdding(false); return ok; }} />}
        {manager && !adding && <button type="button" className={`${PILL} self-start`} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />Add promotion</button>}
      </div>
      <div className="flex flex-col gap-3 xl:sticky xl:top-4">
        <Card title="Promotion preview" testid="promotion-preview">
          <label className="block mb-2"><span className={LABEL}>Qualifying cabinetry</span><MoneyInput value={q} onChange={(v) => setQ(v ?? 0)} className="w-full" aria-label="Qualifying cabinetry" /></label>
          <label className="block mb-3"><span className={LABEL}>Nonqualifying items</span><MoneyInput value={nq} onChange={(v) => setNq(v ?? 0)} className="w-full" aria-label="Nonqualifying items" /></label>
          <div className="border-t border-white/10 pt-2.5 flex flex-col gap-2.5">
            {active.map((p) => p.tier ? [500, 1000].map((bp) => (
              <PreviewRow key={`${p.id}-${bp}`} label={`${p.label || p.name} · Trade ${percentText(bp)}`} pct={bp} cents={p.counts === "all" ? q + nq : q} min={p.minimum_cents} />
            )) : <PreviewRow key={p.id} label={p.label || p.name} pct={p.percent_bp} cents={p.counts === "all" ? q + nq : q} min={p.minimum_cents} />)}
            {active.length === 0 && <p className="text-[12.5px] text-cream/55">No active promotion.</p>}
          </div>
        </Card>
        <Card title="Eligibility" testid="eligibility">
          <ul className="flex flex-col gap-2 text-[13px] text-cream/80">
            {active.some((p) => p.counts === "cabinets") && <li className="flex gap-2"><Tag className="w-4 h-4 shrink-0 mt-0.5 text-cream/60" />The minimum uses eligible cabinet prices only.</li>}
            {active.some((p) => p.customers === "trade" || p.tier) && <li className="flex gap-2"><UserCheck className="w-4 h-4 shrink-0 mt-0.5 text-cream/60" />Trade discounts require an eligible trade account (a Company's contact in Shopify).</li>}
            {active.some((p) => p.customers === "retail") && <li className="flex gap-2"><UserCheck className="w-4 h-4 shrink-0 mt-0.5 text-cream/60" />{active.filter((p) => p.customers === "retail").map((p) => p.label || p.name).join(", ")}: retail customers only.</li>}
            <li className="flex gap-2"><Info className="w-4 h-4 shrink-0 mt-0.5 text-cream/60" />
              {combinable.length >= 2 ? `${combinable.map((p) => p.label || p.name).join(", ")} can apply together, each on its own qualifying cabinetry; any other offer applies alone.`
                : "With these settings, only one offer can apply to an estimate."}</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
function PreviewRow({ label, pct, cents, min }: { label: string; pct: number; cents: number; min: number }) {
  const off = cents >= min ? mulDivHalfUp(cents, pct, 10000) : 0;
  return (
    <div data-preview-row={label}>
      <div className="flex justify-between text-[13.5px] font-medium text-cream"><span>{label}</span><span>{percentText(pct)}</span></div>
      <div className="flex justify-between text-[12.5px] text-cream/70"><span>Discount</span>
        <span className="text-[17px] font-semibold" style={{ color: off ? "#a0cc7a" : "rgba(240,236,228,0.55)" }}>{off ? money(off) : cents < min ? `below ${money(min)}` : "$0.00"}</span></div>
    </div>
  );
}

function PromotionCard({ p, added, manager, put }: { p: Promotion | null; added: AddedMaker[]; manager: boolean; put: Put }) {
  const init = () => ({
    name: p?.name ?? "", label: p?.label ?? "", tier: p?.tier ?? false, percent_bp: p?.percent_bp ?? 500, minimum_cents: p?.minimum_cents ?? 0,
    counts: p?.counts ?? "cabinets", customers: p?.customers ?? "all",
    // A new offer: today's offers' manufacturers (Select, J&K, HCI and Waypoint).
    eligible_makers: p?.eligible_makers ?? (["select", "jk", "hci", "waypoint"] as Maker[]),
    first_time_only: p?.first_time_only ?? false, combinable: p?.combinable ?? false,
    starts_on: p?.starts_on ?? "", ends_on: p?.ends_at ? arizonaDateOf(p.ends_at) : "", active: p?.active ?? true,
  });
  const [v, setV] = useState(init);
  useEffect(() => { setV(init()); }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = !manager;
  // Those of the list, then those added: one taken off the list shows while an offer still counts it.
  const makers: { key: Maker; label: string }[] = [...MAKERS.filter((m) => m.key !== "other"), ...added.filter((m) => m.active || v.eligible_makers.includes(m.key)), ...MAKERS.filter((m) => m.key === "other")];
  const what = v.counts === "cabinets" ? "qualifying cabinetry" : "qualifying products";
  const sentence = `${v.tier ? "The customer's trade tier (5% or 10%)" : `${percentText(v.percent_bp)}`} off ${v.customers === "trade" ? "eligible trade " : ""}${what}`
    + `${v.minimum_cents ? ` of ${money(v.minimum_cents)} or more` : ""}${v.customers === "retail" ? ", retail customers only" : ""}${v.first_time_only ? ", first-time customers" : ""}`
    + `${v.ends_on ? `, through ${longDate(v.ends_on)}` : ""}.`;
  return (
    <Card title={<input className="bg-transparent outline-none font-display text-[21px] text-cream w-full" value={v.name} disabled={d} maxLength={120} placeholder="Promotion name" aria-label="Promotion name" onChange={(e) => setV({ ...v, name: e.target.value })} />}
      right={<label className="flex items-center gap-1.5 text-[13px] text-cream/85"><input type="checkbox" disabled={d} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Active</label>}
      testid={`promotion-${p?.id ?? "new"}`}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
        <label><span className={LABEL}>Discount</span>
          {v.tier ? <div className={`${FIELD} text-cream/80`}>The customer's tier</div>
            : <PercentInput value={v.percent_bp} disabled={d} aria-label="Discount" className="w-full" onChange={(bp) => bp >= 1 && setV({ ...v, percent_bp: bp })} />}
        </label>
        <label><span className={LABEL}>Minimum qualifying {v.counts === "cabinets" ? "cabinetry" : "products"}</span>
          <MoneyInput value={v.minimum_cents} disabled={d} aria-label="Minimum" className="w-full" onChange={(c) => setV({ ...v, minimum_cents: c ?? 0 })} /></label>
        <label><span className={LABEL}>Eligible customers</span>
          <select className={`${FIELD} w-full`} disabled={d || v.tier} value={v.customers} aria-label="Eligible customers" onChange={(e) => setV({ ...v, customers: e.target.value as Promotion["customers"] })}>
            {WHO.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select></label>
      </div>
      <p className={LABEL}>Qualifying manufacturers</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mb-1 text-[13px] text-cream/85" data-makers>
        {makers.map((m) => (
          <label key={m.key} className="flex items-center gap-1.5"><input type="checkbox" disabled={d} checked={v.eligible_makers.includes(m.key)} aria-label={m.label}
            onChange={(e) => setV({ ...v, eligible_makers: e.target.checked ? makers.map((x) => x.key).filter((k) => k === m.key || v.eligible_makers.includes(k)) : v.eligible_makers.filter((k) => k !== m.key) })} />{m.label}</label>
        ))}
      </div>
      <p className="text-[11.5px] text-cream/55 mb-3">Together toward one minimum, each item counted once.</p>
      <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1.3fr] gap-3 mb-3 items-start">
        <label><span className={LABEL}>Start</span><input type="date" className={`${FIELD} w-full`} disabled={d} value={v.starts_on} aria-label="Start" onChange={(e) => setV({ ...v, starts_on: e.target.value })} /></label>
        <label><span className={LABEL}>End</span><input type="date" className={`${FIELD} w-full`} disabled={d} value={v.ends_on} aria-label="End" onChange={(e) => setV({ ...v, ends_on: e.target.value })} /></label>
        <div className="flex flex-col gap-1.5 text-[13px] text-cream/85 pt-5">
          <label className="flex items-center gap-1.5"><input type="checkbox" disabled={d} checked={v.first_time_only} onChange={(e) => setV({ ...v, first_time_only: e.target.checked })} />First-time customers only</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" disabled={d} checked={v.combinable} onChange={(e) => setV({ ...v, combinable: e.target.checked })} />Combine with other offers</label>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
        <label><span className={LABEL}>Printed as</span>
          <input className={`${FIELD} w-full`} disabled={d} value={v.label} maxLength={120} placeholder={v.name || "First order"} aria-label="Printed as" onChange={(e) => setV({ ...v, label: e.target.value })} />
          <span className="text-[11.5px] text-cream/55">On the estimate: “{(v.label || v.name || "Offer")} · {v.tier ? "10%" : percentText(v.percent_bp)}”</span></label>
        <label><span className={LABEL}>What counts</span>
          <select className={`${FIELD} w-full`} disabled={d} value={v.counts} aria-label="What counts" onChange={(e) => setV({ ...v, counts: e.target.value as Promotion["counts"] })}>
            <option value="cabinets">The Cabinets only</option><option value="all">Every category</option>
          </select></label>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
        <p className="text-[13.5px] font-medium text-cream flex-1" data-sentence>{sentence}</p>
        {manager && <button type="button" className={PILL_MAIN} disabled={!v.name.trim() || v.eligible_makers.length === 0}
          onClick={() => void put({ promotion: { ...(p ? { id: p.id } : {}), name: v.name.trim(), label: v.label.trim(), tier: v.tier, percent_bp: v.percent_bp,
            minimum_cents: v.minimum_cents, counts: v.counts, customers: v.tier ? "trade" : v.customers, eligible_makers: v.eligible_makers, first_time_only: v.first_time_only,
            combinable: v.combinable, starts_on: v.starts_on || null, ends_on: v.ends_on || null, active: v.active } }, `${v.name.trim()} saved.`)}>
          <Check className="w-3.5 h-3.5" />Save promotion</button>}
      </div>
    </Card>
  );
}

// ── Estimated tax ──────────────────────────────────────────────────────────
/** The mockup's estimate (pages 6-9), for the Calculation preview: the same lines the samples carry. */
function sampleTotals(t: Pick<EstimateSettings, "taxable_categories" | "delivery_taxed" | "discount_before_tax" | "credit_before_tax">, rate: TaxRate | null) {
  const ctx = { settings: { ...t, default_tax_rate_id: rate?.id ?? null, next_step_default: "", valid_days_default: 30, measuring_credit_cents: 14900, measuring_credit_min_cents: 250000, measuring_credit_days: 60 },
    rates: rate ? [rate] : [], promotions: [] as Promotion[], booking: { id: 1, booked_at: new Date().toISOString(), fee_cents: 14900, payment_status: "paid", appointment_at: null, measured_at: null, cancelled_at: null } };
  const d = blankDoc(ctx, arizonaToday());
  const f = { ...newFinish("Main cabinets"), maker: "select" as const };
  const cat = (kind: "cabinets" | "hardware" | "molding", cents: number) => { const c = newCategory(kind); c.lines = [{ ...newLine(f.id), qty_h: 100, unit_cents: cents }]; return c; };
  d.rooms = [{ ...newRoom("Kitchen"), finishes: [f], categories: [cat("cabinets", 1248500), cat("hardware", 60800), cat("molding", 75800)] },
    { ...newRoom("Bathroom"), finishes: [f], categories: [cat("cabinets", 182000), cat("hardware", 7250)] }];
  const first: Promotion = { id: 1, name: "First order", label: "First order", percent_bp: 500, tier: false, minimum_cents: 0, eligible_makers: ["select", "jk", "hci", "waypoint"], counts: "cabinets",
    customers: "all", first_time_only: false, combinable: false, starts_on: null, ends_at: null, active: true };
  d.discounts = { promotions: [{ ...promotionTerms(first), first_time_confirmed: true }], manual: null };
  d.delivery = { mode: "priced", cents: 35000 };
  d.measuring = { ...d.measuring, measured_by: "jk", booking_id: 1, apply_credit: true };
  return estimateTotals(settle(d, { ...ctx, promotions: [first] }));
}

function TaxTab({ s, rates, manager, put }: { s: EstimateSettings; rates: TaxRate[]; manager: boolean; put: Put }) {
  const [v, setV] = useState({ taxable: s.taxable_categories, delivery: s.delivery_taxed, discount: s.discount_before_tax, credit: s.credit_before_tax, rate: s.default_tax_rate_id });
  useEffect(() => { setV({ taxable: s.taxable_categories, delivery: s.delivery_taxed, discount: s.discount_before_tax, credit: s.credit_before_tax, rate: s.default_tax_rate_id }); }, [s]);
  const [adding, setAdding] = useState({ name: "", rate: "" });
  const changed = v.delivery !== s.delivery_taxed || v.discount !== s.discount_before_tax || v.credit !== s.credit_before_tax || v.rate !== s.default_tax_rate_id
    || v.taxable.length !== s.taxable_categories.length || v.taxable.some((k) => !s.taxable_categories.includes(k));
  const t = { taxable_categories: v.taxable, delivery_taxed: v.delivery, discount_before_tax: v.discount, credit_before_tax: v.credit };
  const rate = rates.find((r) => r.id === v.rate) ?? null;
  const p = useMemo(() => sampleTotals(t, rate), [v.taxable, v.delivery, v.discount, v.credit, rate]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = (checked: boolean, set: (b: boolean) => void, label: string) => (
    <label key={label} className="flex items-center gap-2 text-[13px] text-cream/85"><input type="checkbox" checked={checked} disabled={!manager} onChange={(e) => set(e.target.checked)} />{label}</label>
  );
  const row = (l: string, val: string, green = false) => (
    <div key={l} className="flex justify-between text-[13.5px] text-cream/85 py-0.5"><span>{l}</span><span className="tabular-nums font-medium" style={green ? { color: "#a0cc7a" } : undefined}>{val}</span></div>
  );
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-3 items-start">
      <div className="flex flex-col gap-3">
        <Card title="Tax treatment" testid="treatment" right={!changed ? <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-cream/80">Saved</span> : <span className="text-[11px] text-cream/60">Not saved</span>}>
          <p className="text-[14px] font-medium text-cream mb-2">Taxable categories</p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-3">
            {CATEGORY_KINDS.map((k) => box(v.taxable.includes(k), (b) => setV({ ...v, taxable: b ? CATEGORY_KINDS.filter((x) => x === k || v.taxable.includes(x)) : v.taxable.filter((x) => x !== k) }), CATEGORY_LABELS[k]))}
          </div>
          <p className="text-[14px] font-medium text-cream mb-2 border-t border-white/10 pt-3">Calculation</p>
          <div className="flex flex-col gap-2">
            {box(v.discount, (b) => setV({ ...v, discount: b }), "Apply discounts before calculating tax")}
            {box(v.delivery, (b) => setV({ ...v, delivery: b }), "Include priced delivery in the taxable amount")}
            {box(v.credit, (b) => setV({ ...v, credit: b }), "Apply measuring credits before calculating tax")}
          </div>
        </Card>
        <Card title="Tax rates" testid="rates">
          <label className="block mb-3"><span className={LABEL}>Default location</span>
            <select className={`${FIELD} w-full`} value={v.rate ?? ""} disabled={!manager} aria-label="Default location" onChange={(e) => setV({ ...v, rate: Number(e.target.value) })}>
              {rates.filter((r) => r.active || r.id === v.rate).map((r) => <option key={r.id} value={r.id}>{r.name}  ·  {rateText(r.rate_milli)}</option>)}
            </select></label>
          <div className="flex flex-col gap-2 mb-3">{rates.map((r) => <RateRow key={r.id} r={r} manager={manager} put={put} />)}</div>
          {manager && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <input className={`${FIELD} w-[220px]`} placeholder="Location (Queen Creek, AZ)" value={adding.name} maxLength={120} aria-label="New location" onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
              <input className={`${FIELD} w-[110px] text-right`} placeholder="8.95 %" value={adding.rate} aria-label="New rate" onChange={(e) => setAdding({ ...adding, rate: e.target.value })} />
              <button type="button" className={PILL_MAIN_SMALL} disabled={!adding.name.trim() || parseRate(adding.rate) === null}
                onClick={async () => { if (await put({ rate: { name: adding.name.trim(), rate_milli: parseRate(adding.rate), active: true } }, "Rate added.")) setAdding({ name: "", rate: "" }); }}>
                <Plus className="w-3.5 h-3.5" />Add rate</button>
              <span className="flex-1" />
              <button type="button" className={PILL_MAIN} disabled={!changed} onClick={() => void put({ settings: { taxable_categories: v.taxable, delivery_taxed: v.delivery,
                discount_before_tax: v.discount, credit_before_tax: v.credit, ...(v.rate ? { default_tax_rate_id: v.rate } : {}) } }, "Tax settings saved.")}>
                <Check className="w-3.5 h-3.5" />Save tax settings</button>
            </div>
          )}
        </Card>
      </div>
      <div className="flex flex-col gap-3 xl:sticky xl:top-4">
        <Card title="Calculation preview" testid="calc-preview">
          <p className="text-[12.5px] text-cream/60 -mt-2 mb-2.5">Sample estimate  ·  {rate?.name ?? "no rate"}</p>
          {row("Rooms subtotal", money(p.subtotal))}
          {row(v.discount ? "Discount before tax" : "Discount (after tax)", minus(p.discount))}
          {row(v.delivery ? "Taxable delivery" : "Delivery (not taxed)", money(p.delivery))}
          <div className="border-t border-white/10 my-2" />
          {row("Taxable amount", money(p.taxable))}
          {row(`Estimated tax at ${rate ? rateText(rate.rate_milli) : "0%"}`, money(p.tax))}
          {row(v.credit ? "Credit before tax" : "Credit after tax", minus(p.credit), true)}
          <div className="rounded-xl bg-white/8 px-4 py-3 mt-3 flex justify-between items-center"><span className="text-[14px] font-medium text-cream">Estimate total</span>
            <span className="text-[22px] font-semibold tabular-nums text-cream" data-calc-total>{money(p.total)}</span></div>
          <p className="text-[12.5px] text-cream/65 mt-2.5" data-tax-words>{taxTreatmentWords(t, CATEGORY_LABELS, CATEGORY_KINDS)}</p>
        </Card>
        <Card title="Customer wording" testid="wording">
          <p className="text-[13.5px] font-medium text-cream mb-1">Estimated tax</p>
          <p className="text-[13px] text-cream/75">Every estimate calls its tax “Estimated tax”, and the PDF says: “Final tax will be reflected on your purchase order or contract.”</p>
        </Card>
      </div>
    </div>
  );
}

function RateRow({ r, manager, put }: { r: TaxRate; manager: boolean; put: Put }) {
  const [name, setName] = useState(r.name), [rate, setRate] = useState(`${r.rate_milli / 1000} %`), [active, setActive] = useState(r.active);
  const parsed = parseRate(rate);
  const changed = name.trim() !== r.name || parsed !== r.rate_milli || active !== r.active;
  return (
    <div className="flex flex-wrap items-center gap-2" data-rate={r.name}>
      <input className={`${FIELD} w-[220px]`} value={name} disabled={!manager} maxLength={120} aria-label="Location" onChange={(e) => setName(e.target.value)} />
      <input className={`${FIELD} w-[110px] text-right`} value={rate} disabled={!manager} aria-label="Estimated rate" onChange={(e) => setRate(e.target.value)} />
      <label className="flex items-center gap-1.5 text-[13px] text-cream/80"><input type="checkbox" checked={active} disabled={!manager} onChange={(e) => setActive(e.target.checked)} />Active</label>
      {manager && changed && <button type="button" className={PILL_MAIN_SMALL} disabled={!name.trim() || parsed === null}
        onClick={() => void put({ rate: { id: r.id, name: name.trim(), rate_milli: parsed, active } }, `${name.trim()} saved.`)}>Save</button>}
    </div>
  );
}

// ── Defaults ───────────────────────────────────────────────────────────────
function Defaults({ s, manager, put }: { s: EstimateSettings; manager: boolean; put: Put }) {
  const [v, setV] = useState({ next: s.next_step_default, days: String(s.valid_days_default), credit: s.measuring_credit_cents, min: s.measuring_credit_min_cents, cdays: String(s.measuring_credit_days) });
  const days = Number(v.days), cdays = Number(v.cdays);
  const ok = Number.isInteger(days) && days >= 1 && days <= 365 && Number.isInteger(cdays) && cdays >= 1 && cdays <= 365;
  return (
    <div className="max-w-3xl">
      <Card title="Defaults" testid="defaults">
        <label className="block mb-3"><span className={LABEL}>Next step (a new estimate's; printed)</span>
          <textarea className={`${FIELD} w-full`} rows={3} maxLength={4000} disabled={!manager} value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} /></label>
        <div className="flex flex-wrap gap-4 items-end mb-3">
          <label><span className={LABEL}>Valid for (days)</span><input className={`${FIELD} w-[90px] text-right`} disabled={!manager} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} /></label>
          <label><span className={LABEL}>Measuring credit</span><MoneyInput value={v.credit} disabled={!manager} className="w-[110px]" onChange={(c) => setV({ ...v, credit: c ?? 0 })} /></label>
          <label><span className={LABEL}>…for a rooms subtotal of</span><MoneyInput value={v.min} disabled={!manager} className="w-[130px]" onChange={(c) => setV({ ...v, min: c ?? 0 })} /></label>
          <label><span className={LABEL}>…within (days of booking)</span><input className={`${FIELD} w-[90px] text-right`} disabled={!manager} value={v.cdays} onChange={(e) => setV({ ...v, cdays: e.target.value })} /></label>
        </div>
        {manager && <button type="button" className={PILL_MAIN} disabled={!ok} onClick={() => void put({ settings: { next_step_default: v.next, valid_days_default: days,
          measuring_credit_cents: v.credit, measuring_credit_min_cents: v.min, measuring_credit_days: cdays } }, "Defaults saved.")}><Check className="w-3.5 h-3.5" />Save defaults</button>}
      </Card>
    </div>
  );
}
