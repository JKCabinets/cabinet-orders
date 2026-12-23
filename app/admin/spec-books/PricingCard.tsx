"use client";

/**
 * A manufacturer's pricing (2026-12-22, item 22, Import A; §6.41 B1-B3): its multiplier,
 * markup and surcharge, what they make of real items of its own book, and every change.
 * ⚠ Two things are asked a second time before they are saved: a markup under 5%, and a
 * multiplier of 1 or more (lib/catalogPricing pricingDoubts; the server asks too).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, History } from "lucide-react";
import { PILL, PILL_MAIN, PILL_SMALL } from "@/components/pill";
import { multiplierText, percentOf, priceFromList, pricingDoubts, readMultiplier, readPercent, PRICING_LIMITS, type Pricing } from "@/lib/catalogPricing";
import { pricingChange } from "@/lib/specBooks/words";
import { codeKey } from "@/lib/specBooks/types";
import type { Item, Manufacturer, SavedPricing } from "@/lib/specBooks/server";
import { Card, FIELD, LABEL, Modal } from "@/app/estimates/ui";
import { ask, usd, when } from "./api";

type Row = { code: string; column: string; list: number };
/** An item in its table's middle column, or the first it has a price in. */
const rowOf = (i: Item, labels: (table: string) => string[]): Row => {
  const mid = Math.floor(i.prices.length / 2), k = i.prices[mid] !== null ? mid : i.prices.findIndex((p) => p !== null);
  return { code: i.code, column: labels(i.table)[k] ?? "", list: i.prices[k] ?? 0 };
};
/** Three cabinets of the book, from its lower, middle and upper prices: plain ones first ("B24 BUTT", not "BLB45/48 FH SOKL"). */
function examples(items: Item[] | null, labels: (table: string) => string[]): Row[] {
  const good = (items ?? []).filter((i) => i.answer !== "left_out" && i.code && i.prices.some((p) => p !== null));
  const pool = good.some((i) => i.counts_as === "cabinet") ? good.filter((i) => i.counts_as === "cabinet") : good;
  const plain = pool.filter((i) => /^(W|B|DB|SB|T)\d{2,6}( BUTT)?$/.test(i.code));
  const rows = (plain.length >= 3 ? plain : pool).map((i) => rowOf(i, labels)).sort((a, b) => a.list - b.list);
  if (rows.length === 0) return [];
  return [...new Map([0.15, 0.5, 0.85].map((q) => { const r = rows[Math.min(rows.length - 1, Math.floor(rows.length * q))]; return [r.code, r] as const; })).values()];
}

/** A card's title with its actions, which go under it when there is no room (a phone). */
export function Head({ title, children }: { title: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3"><h2 className="font-display text-[21px] text-cream leading-tight">{title}</h2><div className="flex flex-wrap items-center gap-2">{children}</div></div>;
}

export function PricingCard({ maker, items, labels, bookName, onSaved }: {
  maker: Manufacturer; items: Item[] | null; labels: (table: string) => string[]; bookName: string | null; onSaved: () => void;
}) {
  const p = maker.pricing;
  const [mult, setMult] = useState(""), [markup, setMarkup] = useState(""), [sur, setSur] = useState("");
  const [code, setCode] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [doubts, setDoubts] = useState<string[] | null>(null), [past, setPast] = useState(false);
  // The saved pricing into the fields: when another manufacturer is chosen, or a newer version has come.
  useEffect(() => {
    setMult(p ? multiplierText(p.multiplier_e4) : ""); setMarkup(p ? percentOf(p.markup_bp) : ""); setSur(p?.surcharge_bp ? percentOf(p.surcharge_bp) : ""); setError(null);
  }, [maker.key, p?.version]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCode(""); }, [maker.key]);

  const m = readMultiplier(mult), k = readPercent(markup, PRICING_LIMITS.markup_bp), s = sur.trim() === "" ? 0 : readPercent(sur, PRICING_LIMITS.surcharge_bp);
  const typed: Pricing | null = m !== null && k !== null && s !== null ? { multiplier_e4: m, markup_bp: k, surcharge_bp: s } : null;
  const changed = typed ? !p || typed.multiplier_e4 !== p.multiplier_e4 || typed.markup_bp !== p.markup_bp || typed.surcharge_bp !== p.surcharge_bp : false;
  const base = useMemo(() => examples(items, labels), [items, labels]);
  const found = code.trim() ? (items ?? []).filter((i) => i.answer !== "left_out" && codeKey(i.code) === codeKey(code)).slice(0, 1) : [];
  const rows: Row[] = [...found.map((i) => rowOf(i, labels)),
    ...(base.length ? base : [{ code: "Example", column: "", list: 50000 }, { code: "Example", column: "", list: 150000 }])];
  const both = !!p && changed && !!typed;

  const save = async (confirmed: boolean) => {
    if (m === null) { setError("Enter the multiplier as a number: 0.40 is 40% of the list price."); return; }
    if (k === null) { setError("Enter the markup as a percent: 45."); return; }
    if (s === null) { setError("Enter the surcharge as a percent, or leave it empty."); return; }
    const now = { multiplier_e4: m, markup_bp: k, surcharge_bp: s }, d = pricingDoubts(now);
    if (d.length && !confirmed) { setDoubts(d); return; }
    setBusy(true); setError(null); setDoubts(null);
    const r = await ask(`/${maker.key}`, "PUT", { base: p?.version ?? 0, pricing: now, confirmed });
    setBusy(false);
    if (!r.ok) { setError(r.refusal.message); if (r.refusal.error === "stale") onSaved(); return; }
    onSaved();
  };
  return (
    <Card testid="pricing">
      <Head title={`${maker.label} pricing`}>
        {p && <button type="button" className={PILL} onClick={() => setPast(true)}><History className="w-3.5 h-3.5" />Past changes</button>}
        <button type="button" className={PILL_MAIN} disabled={busy || (!!typed && !changed)} onClick={() => void save(false)}><Check className="w-3.5 h-3.5" />{busy ? "Saving…" : "Save pricing"}</button>
      </Head>
      <p className="text-[13px] text-cream/70 -mt-1 mb-3">Turns list prices into your prices, for every {maker.label} spec book.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <label><span className={LABEL}>Multiplier</span><input className={`${FIELD} w-full tabular-nums`} inputMode="decimal" value={mult} placeholder="0.40" aria-label="Multiplier" onChange={(e) => setMult(e.target.value)} />
          <span className="text-[11.5px] text-cream/55">List × multiplier = your cost</span></label>
        <label><span className={LABEL}>Markup %</span><input className={`${FIELD} w-full tabular-nums`} inputMode="decimal" value={markup} placeholder="45" aria-label="Markup percent" onChange={(e) => setMarkup(e.target.value)} />
          <span className="text-[11.5px] text-cream/55">Added to your cost</span></label>
        <label><span className={LABEL}>Surcharge % (optional)</span><input className={`${FIELD} w-full tabular-nums`} inputMode="decimal" value={sur} placeholder="None" aria-label="Surcharge percent" onChange={(e) => setSur(e.target.value)} />
          <span className="text-[11.5px] text-cream/55">Of your cost, not marked up</span></label>
      </div>
      {error && <p className="text-[13px] mb-3" role="alert" style={{ color: "#e89090" }}>{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <h3 className="text-[14px] font-medium text-cream">Check it on real items</h3>
        {items && items.length > 0 && <input className={`${FIELD} w-[190px]`} value={code} placeholder="Another code" aria-label="Check another code" onChange={(e) => setCode(e.target.value)} />}
      </div>
      {code.trim() && found.length === 0 && <p className="text-[12.5px] text-cream/60 mb-1">{code.trim()} is not in {bookName ?? "the book"}.</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] tabular-nums" data-check>
          <thead><tr className="text-left text-[11.5px] text-cream/55 border-b border-white/10">
            <th className="font-medium py-1.5 pr-3">Item</th><th className="font-medium py-1.5 px-3 text-right">List</th><th className="font-medium py-1.5 px-3 text-right">Your cost</th>
            {both && <th className="font-medium py-1.5 px-3 text-right">Customer’s price now</th>}<th className="font-medium py-1.5 pl-3 text-right">{both ? "With this change" : "Customer’s price"}</th>
          </tr></thead>
          <tbody>
            {rows.map((r, i) => {
              const n = typed ? priceFromList(r.list, typed) : null;
              return (
                <tr key={`${r.code}-${i}`} className="border-b border-white/6 text-cream/85">
                  <td className="py-2 pr-3"><span className="text-cream font-medium">{r.code}</span>{r.column && <span className="block text-[11.5px] text-cream/50">{r.column.split(" · ")[0]}</span>}</td>
                  <td className="py-2 px-3 text-right">{usd(r.list)}</td><td className="py-2 px-3 text-right">{n ? usd(n.cost + n.surcharge) : "–"}</td>
                  {both && <td className="py-2 px-3 text-right text-cream/60">{usd(priceFromList(r.list, p!).price)}</td>}
                  <td className="py-2 pl-3 text-right text-cream font-semibold">{n ? usd(n.price) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[12px] text-cream/55 mt-2">Prices round up to .99, once per cabinet with its modifications.{typed && typed.surcharge_bp > 0 ? " Your cost includes the surcharge." : ""}</p>
      {doubts && (
        <Modal title="Is this right?" kicker={`${maker.label} pricing`} onClose={() => setDoubts(null)} footer={<>
          <button type="button" className={PILL} onClick={() => setDoubts(null)}>Go back</button>
          <button type="button" className={PILL_MAIN} onClick={() => void save(true)}>Save it as typed</button></>}>
          <div className="flex flex-col gap-2 text-[14px] text-cream/90">{doubts.map((d) => <p key={d}>{d}</p>)}</div>
        </Modal>
      )}
      {past && <PastChanges maker={maker} onClose={() => setPast(false)} />}
    </Card>
  );
}

function PastChanges({ maker, onClose }: { maker: Manufacturer; onClose: () => void }) {
  const [list, setList] = useState<SavedPricing[] | null>(null), [error, setError] = useState<string | null>(null);
  useEffect(() => { let live = true; void ask<{ pricing: SavedPricing[] }>(`/${maker.key}`).then((r) => { if (!live) return; if (r.ok) setList(r.data.pricing); else setError(r.refusal.message); }); return () => { live = false; }; }, [maker.key]);
  return (
    <Modal title="Past changes" kicker={`${maker.label} pricing`} onClose={onClose} footer={<button type="button" className={PILL_SMALL} onClick={onClose}>Close</button>}>
      {error && <p className="text-[13px]" style={{ color: "#e89090" }}>{error}</p>}
      {!list && !error && <p className="text-[13px] text-cream/60">Loading…</p>}
      <ul className="flex flex-col divide-y divide-white/10">
        {list?.map((v, i) => <li key={v.version} className="py-2 text-[13px]"><p className="text-cream">{pricingChange(list[i + 1], v)}</p><p className="text-[12px] text-cream/55">{v.saved_by_name}, {when(v.saved_at)}</p></li>)}
      </ul>
    </Modal>
  );
}
