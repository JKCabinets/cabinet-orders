"use client";

/**
 * Estimate settings (2026-12-17, item 18 part 1a; §6.24 points 5, 6 and 12):
 * the accountant's switch, the tax treatment (the mockup's rule until the
 * accountant says otherwise), the tax rates by name, the promotions, and the
 * defaults. A Manager changes them, one thing at a time; anyone else with
 * Estimates access sees them. A change alters drafts at their next save; a sent
 * revision keeps what it was sent with.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Plus } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PILL_MAIN, PILL_NEUTRAL } from "@/components/pill";
import { CABINET_LINES, CATEGORY_KINDS, CATEGORY_LABELS, type EstimateSettings, type Promotion, type TaxRate } from "@/lib/estimateDoc";
import { arizonaDateOf, longDate, money, percentText, rateText } from "@/lib/estimateMath";
import { FIELD, LABEL, MoneyInput, PercentInput } from "../inputs";

type All = { settings: EstimateSettings; rates: TaxRate[]; promotions: Promotion[]; me: { access: "estimates" | "manager" } };
const parseRate = (s: string): number | null => {
  const t = s.trim().replace(/%$/, "");
  if (!/^\d{1,2}(\.\d{0,3})?$/.test(t)) return null;
  const [w, f = ""] = t.split(".");
  const v = Number(w) * 1000 + Number((f + "000").slice(0, 3));
  return v <= 30000 ? v : null;
};

export function SettingsClient() {
  const [all, setAll] = useState<All | null>(null);
  // The caller's access as the route read it from the database -- never a cached guess.
  const manager = all?.me.access === "manager";
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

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

  const put = async (change: Record<string, unknown>, done: string) => {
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
      <PageHeader eyebrow="Estimates" title="Settings" accent={!all || manager ? undefined : "(read only)"} right={
        <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All estimates</Link>
      } />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-3 max-w-4xl">
        {error && <div className="glass rounded-brand px-4 py-2.5 text-[12px]" style={{ color: "#e89090" }}>{error}</div>}
        {note && <div className="glass rounded-brand px-4 py-2.5 text-[12px] text-cream/75">{note}</div>}
        {!all && !error && <div className="text-[12px] text-cream/55">Loading…</div>}
        {all && (
          <>
            <Accountant s={all.settings} manager={manager} put={put} />
            <Treatment s={all.settings} rates={all.rates} manager={manager} put={put} />
            <Rates rates={all.rates} manager={manager} put={put} />
            <Promotions promotions={all.promotions} manager={manager} put={put} />
            <Defaults s={all.settings} manager={manager} put={put} />
          </>
        )}
      </div>
    </>
  );
}

type Put = (change: Record<string, unknown>, done: string) => Promise<boolean>;
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="glass-sage rounded-panel px-4 py-3.5"><p className="font-display text-[17px] text-cream mb-2.5">{title}</p>{children}</div>;
}
const BTN = PILL_MAIN;

function Accountant({ s, manager, put }: { s: EstimateSettings; manager: boolean; put: Put }) {
  return (
    <Card title="Confirmed by the accountant">
      <p className="text-[12px] text-cream/75 mb-2" data-accountant={String(s.accountant_confirmed)}>
        {s.accountant_confirmed ? `Confirmed${s.confirmed_by ? ` by ${s.confirmed_by}` : ""}${s.confirmed_at ? `, ${longDate(arizonaDateOf(s.confirmed_at))}` : ""}. Estimates can be sent.`
          : "Not yet. Until it is, every builder says so, and an estimate cannot be sent or marked sent."}
      </p>
      {manager && (
        <button className={BTN} onClick={() => {
          const on = !s.accountant_confirmed;
          if (!window.confirm(on ? "Has the accountant confirmed which parts are taxed (the treatment below)?" : "Mark the tax treatment as NOT confirmed? Sending stops until it is.")) return;
          void put({ settings: { accountant_confirmed: on } }, on ? "Marked confirmed by the accountant." : "Marked not confirmed.");
        }}>{s.accountant_confirmed ? "Mark not confirmed" : "The accountant has confirmed it"}</button>
      )}
    </Card>
  );
}

function Treatment({ s, rates, manager, put }: { s: EstimateSettings; rates: TaxRate[]; manager: boolean; put: Put }) {
  const [v, setV] = useState({ taxable: s.taxable_categories, delivery: s.delivery_taxed, discount: s.discount_before_tax, credit: s.credit_before_tax, rate: s.default_tax_rate_id });
  useEffect(() => { setV({ taxable: s.taxable_categories, delivery: s.delivery_taxed, discount: s.discount_before_tax, credit: s.credit_before_tax, rate: s.default_tax_rate_id }); }, [s]);
  const box = (checked: boolean, set: (b: boolean) => void, label: string) => (
    <label className="flex items-center gap-1.5 text-[12px] text-cream/80"><input type="checkbox" checked={checked} disabled={!manager} onChange={(e) => set(e.target.checked)} />{label}</label>
  );
  return (
    <Card title="Tax treatment">
      <p className={LABEL}>Taxed categories</p>
      <div className="flex flex-wrap gap-3 mb-2.5">
        {CATEGORY_KINDS.map((k) => box(v.taxable.includes(k), (b) => setV({ ...v, taxable: b ? CATEGORY_KINDS.filter((x) => x === k || v.taxable.includes(x)) : v.taxable.filter((x) => x !== k) }), CATEGORY_LABELS[k]))}
      </div>
      <div className="flex flex-col gap-1.5 mb-2.5">
        {box(v.discount, (b) => setV({ ...v, discount: b }), "The discount is taken off before tax")}
        {box(v.delivery, (b) => setV({ ...v, delivery: b }), "Delivery is taxed")}
        {box(v.credit, (b) => setV({ ...v, credit: b }), "The measuring credit is taken off before tax")}
      </div>
      <label className="block mb-2.5 max-w-xs"><span className={LABEL}>Default rate</span>
        <select className={`${FIELD} w-full`} value={v.rate ?? ""} disabled={!manager} onChange={(e) => setV({ ...v, rate: Number(e.target.value) })}>
          {rates.filter((r) => r.active).map((r) => <option key={r.id} value={r.id}>{r.name} — {rateText(r.rate_milli)}</option>)}
        </select></label>
      <p className="text-[10px] text-cream/45 mb-2">The mockup's rule: every category taxed, less the discount; delivery not; the credit after tax.</p>
      {manager && <button className={BTN} onClick={() => void put({ settings: { taxable_categories: v.taxable, delivery_taxed: v.delivery,
        discount_before_tax: v.discount, credit_before_tax: v.credit, ...(v.rate ? { default_tax_rate_id: v.rate } : {}) } }, "Tax treatment saved.")}>Save tax treatment</button>}
    </Card>
  );
}

function Rates({ rates, manager, put }: { rates: TaxRate[]; manager: boolean; put: Put }) {
  const [adding, setAdding] = useState({ name: "", rate: "" });
  return (
    <Card title="Tax rates">
      <div className="flex flex-col gap-1.5 mb-2">
        {rates.map((r) => <RateRow key={r.id} r={r} manager={manager} put={put} />)}
      </div>
      {manager && (
        <div className="flex items-center gap-1.5">
          <input className={`${FIELD} w-[200px]`} placeholder="City (Queen Creek, AZ)" value={adding.name} maxLength={120} onChange={(e) => setAdding({ ...adding, name: e.target.value })} />
          <input className={`${FIELD} w-[90px] text-right`} placeholder="8.95" value={adding.rate} onChange={(e) => setAdding({ ...adding, rate: e.target.value })} /><span className="text-[12px] text-cream/55">%</span>
          <button className={BTN} disabled={!adding.name.trim() || parseRate(adding.rate) === null}
            onClick={async () => { if (await put({ rate: { name: adding.name.trim(), rate_milli: parseRate(adding.rate), active: true } }, "Rate added.")) setAdding({ name: "", rate: "" }); }}>
            <Plus className="w-3.5 h-3.5 inline" /> Add rate</button>
        </div>
      )}
    </Card>
  );
}
function RateRow({ r, manager, put }: { r: TaxRate; manager: boolean; put: Put }) {
  const [name, setName] = useState(r.name), [rate, setRate] = useState(String(r.rate_milli / 1000)), [active, setActive] = useState(r.active);
  const parsed = parseRate(rate);
  return (
    <div className="flex items-center gap-1.5" data-rate={r.name}>
      <input className={`${FIELD} w-[200px]`} value={name} disabled={!manager} maxLength={120} onChange={(e) => setName(e.target.value)} />
      <input className={`${FIELD} w-[90px] text-right`} value={rate} disabled={!manager} onChange={(e) => setRate(e.target.value)} /><span className="text-[12px] text-cream/55">%</span>
      <label className="flex items-center gap-1 text-[11px] text-cream/65 ml-1"><input type="checkbox" checked={active} disabled={!manager} onChange={(e) => setActive(e.target.checked)} />Active</label>
      {manager && <button className={BTN} disabled={!name.trim() || parsed === null}
        onClick={() => void put({ rate: { id: r.id, name: name.trim(), rate_milli: parsed, active } }, `${name.trim()} saved.`)}>Save</button>}
    </div>
  );
}

function Promotions({ promotions, manager, put }: { promotions: Promotion[]; manager: boolean; put: Put }) {
  const [adding, setAdding] = useState(false);
  return (
    <Card title="Promotions">
      <div className="flex flex-col gap-2.5 mb-2">
        {promotions.map((p) => <PromotionRow key={p.id} p={p} manager={manager} put={put} />)}
        {adding && <PromotionRow p={null} manager={manager} put={async (c, d) => { const ok = await put(c, d); if (ok) setAdding(false); return ok; }} />}
      </div>
      {manager && !adding && <button className={BTN} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5 inline" /> Add promotion</button>}
    </Card>
  );
}
function PromotionRow({ p, manager, put }: { p: Promotion | null; manager: boolean; put: Put }) {
  const [v, setV] = useState({
    name: p?.name ?? "", percent_bp: p?.percent_bp ?? 500, minimum_cents: p?.minimum_cents ?? 0, eligible_lines: p?.eligible_lines ?? ["select", "jk", "hci"],
    first_time_only: p?.first_time_only ?? false, starts_on: p?.starts_on ?? "", ends_on: p?.ends_at ? arizonaDateOf(p.ends_at) : "", active: p?.active ?? true,
  });
  return (
    <div className="rounded-lg border border-white/8 bg-black/10 px-3 py-2.5" data-promotion={p?.name ?? "new"}>
      <div className="grid grid-cols-[1fr_80px_130px] gap-1.5 mb-1.5">
        <input className={FIELD} value={v.name} disabled={!manager} maxLength={120} placeholder="Name" aria-label="Promotion name" onChange={(e) => setV({ ...v, name: e.target.value })} />
        <PercentInput value={v.percent_bp} disabled={!manager} aria-label="Percent" onChange={(bp) => bp >= 1 && setV({ ...v, percent_bp: bp })} />
        <MoneyInput value={v.minimum_cents} disabled={!manager} aria-label="Minimum" onChange={(c) => setV({ ...v, minimum_cents: c ?? 0 })} />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-cream/75">
        <span className="text-cream/45">Counts:</span>
        {CABINET_LINES.map((l) => (
          <label key={l.key} className="flex items-center gap-1"><input type="checkbox" disabled={!manager} checked={v.eligible_lines.includes(l.key)}
            onChange={(e) => setV({ ...v, eligible_lines: e.target.checked ? CABINET_LINES.map((x) => x.key).filter((k) => k === l.key || v.eligible_lines.includes(k)) : v.eligible_lines.filter((k) => k !== l.key) })} />{l.label}</label>
        ))}
        <label className="flex items-center gap-1"><input type="checkbox" disabled={!manager} checked={v.first_time_only} onChange={(e) => setV({ ...v, first_time_only: e.target.checked })} />First-time customers only</label>
        <label className="flex items-center gap-1">Starts <input type="date" className={FIELD} disabled={!manager} value={v.starts_on} onChange={(e) => setV({ ...v, starts_on: e.target.value })} /></label>
        <label className="flex items-center gap-1">Ends <input type="date" className={FIELD} disabled={!manager} value={v.ends_on} onChange={(e) => setV({ ...v, ends_on: e.target.value })} /></label>
        <label className="flex items-center gap-1"><input type="checkbox" disabled={!manager} checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Active</label>
      </div>
      <p className="text-[10px] text-cream/45 mt-1">{percentText(v.percent_bp)} of the qualifying cabinetry, {money(v.minimum_cents)} or more{v.ends_on ? `; ends ${longDate(v.ends_on)}, 11:59 p.m. Arizona` : ""}.</p>
      {manager && <button className={`${BTN} mt-1.5`} disabled={!v.name.trim() || v.eligible_lines.length === 0}
        onClick={() => void put({ promotion: { ...(p ? { id: p.id } : {}), name: v.name.trim(), percent_bp: v.percent_bp, minimum_cents: v.minimum_cents,
          eligible_lines: v.eligible_lines, first_time_only: v.first_time_only, starts_on: v.starts_on || null, ends_on: v.ends_on || null, active: v.active } },
          `${v.name.trim()} saved.`)}>Save promotion</button>}
    </div>
  );
}

function Defaults({ s, manager, put }: { s: EstimateSettings; manager: boolean; put: Put }) {
  const [v, setV] = useState({ next: s.next_step_default, days: String(s.valid_days_default), credit: s.measuring_credit_cents, min: s.measuring_credit_min_cents, cdays: String(s.measuring_credit_days) });
  const days = Number(v.days), cdays = Number(v.cdays);
  const ok = Number.isInteger(days) && days >= 1 && days <= 365 && Number.isInteger(cdays) && cdays >= 1 && cdays <= 365;
  return (
    <Card title="Defaults">
      <label className="block mb-2"><span className={LABEL}>Next step (a new estimate's)</span>
        <textarea className={`${FIELD} w-full`} rows={2} maxLength={4000} disabled={!manager} value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} /></label>
      <div className="flex flex-wrap gap-3 items-end mb-2">
        <label><span className={LABEL}>Valid for (days)</span><input className={`${FIELD} w-[80px] text-right`} disabled={!manager} value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} /></label>
        <label><span className={LABEL}>Measuring credit</span><MoneyInput value={v.credit} disabled={!manager} className="w-[100px]" onChange={(c) => setV({ ...v, credit: c ?? 0 })} /></label>
        <label><span className={LABEL}>…for a rooms subtotal of</span><MoneyInput value={v.min} disabled={!manager} className="w-[120px]" onChange={(c) => setV({ ...v, min: c ?? 0 })} /></label>
        <label><span className={LABEL}>…within (days of booking)</span><input className={`${FIELD} w-[80px] text-right`} disabled={!manager} value={v.cdays} onChange={(e) => setV({ ...v, cdays: e.target.value })} /></label>
      </div>
      {manager && <button className={BTN} disabled={!ok} onClick={() => void put({ settings: { next_step_default: v.next, valid_days_default: days,
        measuring_credit_cents: v.credit, measuring_credit_min_cents: v.min, measuring_credit_days: cdays } }, "Defaults saved.")}>Save defaults</button>}
    </Card>
  );
}
