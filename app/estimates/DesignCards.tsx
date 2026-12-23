"use client";

/**
 * What the builder says of the 2020 designs an estimate holds (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46), in its right-hand column:
 *   MoneyCard    ⚠ an Estimates Manager's: list, dealer cost, price, profit and margin of the
 *                imported lines as they stand now. The server sends the multiplier to no one
 *                else, so for anyone else there is no card.
 *   DesignCard   each file, who imported it and when: a revised export of it, its prices
 *                recalculated, and the import's record -- what was left out, and each answer.
 */
import { useEffect, useMemo, useState } from "react";
import { FileUp, History, RefreshCw } from "lucide-react";
import type { EstimateDoc } from "@/lib/estimateDoc";
import type { EstimateTotals } from "@/lib/estimateMath";
import { money } from "@/lib/estimateMath";
import { designMoney } from "@/lib/design2020/lay";
import { marginText, type Rates } from "@/lib/design2020/price";
import { ratesText } from "@/lib/design2020/pricing";
import type { DesignInfo } from "@/lib/design2020/record";
import { PILL, PILL_MAIN, PILL_SMALL } from "@/components/pill";
import { Card, Modal } from "./ui";
import type { Imported } from "./ImportDesign";

const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });
const signed = (c: number) => (c < 0 ? `−${money(-c)}` : money(c));
const HOW: Record<DesignInfo["kind"], string> = { imported: "Imported", revised: "Revised design imported", recalculated: "Recalculated" };

export function MoneyCard({ doc, totals, designs }: { doc: EstimateDoc; totals: EstimateTotals; designs: DesignInfo[] }) {
  const rates = useMemo(() => new Map(designs.map((d) => [d.id, new Map(d.sections.flatMap((s) => (s.rates ? [[s.index, s.rates] as const] : [])))])), [designs]);
  const m = useMemo(() => designMoney(doc, rates), [doc, rates]);
  if (m.lines === 0) return null;
  const row = (k: string, v: string, strong = false) => <div key={k} className={`flex justify-between gap-3 text-[13.5px] ${strong ? "text-cream font-semibold" : "text-cream/85"}`} data-money={k}><span>{k}</span><span className="tabular-nums">{v}</span></div>;
  const used = [...new Set(designs.flatMap((d) => d.sections.flatMap((s) => (s.rates ? [ratesText(s.rates)] : []))))];
  return (
    <Card title="Cost and profit" testid="money" right={<span className="text-[11px] px-2 py-0.5 rounded-full border whitespace-nowrap" style={{ borderColor: "#e0b39c88", color: "#f0cdb9" }}>Managers only</span>}>
      <div className="flex flex-col gap-1.5">
        {row("List price", money(m.list))}{row("Dealer cost", money(m.cost))}{row("Customer price", money(m.price), true)}{row("Gross profit", signed(m.price - m.cost))}{row("Gross margin", marginText(m.price, m.cost))}
        {totals.discount > 0 && <>{row("Discounts on this estimate", `−${money(totals.discount)}`)}{row("Profit after discounts", signed(m.price - m.cost - totals.discount))}</>}
      </div>
      <p className="text-[12px] text-cream/60 mt-2.5">{used.join("; ")}. The lines from 2020{m.others ? `; ${m.others} other line${m.others === 1 ? " has" : "s have"} no cost here` : ""}, before delivery and tax. Never on the PDF or the customer’s page.</p>
    </Card>
  );
}

export function DesignCard({ designs, path, readOnly, onRevise, onReprice }: { designs: DesignInfo[]; path: string; readOnly: boolean; onRevise: (d: DesignInfo) => void; onReprice: (d: DesignInfo) => void }) {
  const [past, setPast] = useState(false);
  if (designs.length === 0) return null;
  return (
    <Card title={designs.length === 1 ? "2020 design" : "2020 designs"} testid="designs">
      <ul className="flex flex-col gap-3">
        {designs.map((d) => (
          <li key={d.id} data-design={d.file_name}>
            <p className="text-[13.5px] text-cream break-all">{d.file_name}</p>
            <p className="text-[12px] text-cream/60 mb-2">{HOW[d.kind]} {when(d.at)} by {d.by_name}</p>
            {!readOnly && <div className="flex flex-wrap gap-1.5"><button type="button" className={PILL_SMALL} data-action="revise-design" onClick={() => onRevise(d)}><FileUp className="w-3 h-3" />Import a revised design</button>
              <button type="button" className={PILL_SMALL} data-action="reprice" onClick={() => onReprice(d)}><RefreshCw className="w-3 h-3" />Recalculate prices</button></div>}
          </li>
        ))}
      </ul>
      <button type="button" className={`${PILL_SMALL} mt-3`} data-action="import-history" onClick={() => setPast(true)}><History className="w-3 h-3" />Import history</button>
      {past && <Past path={path} onClose={() => setPast(false)} />}
    </Card>
  );
}

type Told = DesignInfo & { in_use: boolean; answered: { seq: number; no: string; parent_no: string | null; code: string; description: string; qty: number; exported_cents: number | null; as_printed: string | null; list_cents: number | null; answer: string; answered_by_name: string; remembered: boolean; note: string }[] };
const SAID: Record<string, string> = { no_charge: "No charge", typed: "List price typed", corrected: "Typed again", left_out: "Left out" };
function Past({ path, onClose }: { path: string; onClose: () => void }) {
  const [list, setList] = useState<Told[] | null>(null), [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/estimates/${path}/import`, { cache: "no-store" }).then(async (r) => { const b = await r.json().catch(() => null); if (!live) return; if (r.ok && Array.isArray(b?.imports)) setList(b.imports as Told[]); else setError(b?.message ?? "The history could not be read. Try again."); })
      .catch(() => { if (live) setError("The history could not be read. Check your connection."); });
    return () => { live = false; };
  }, [path]);
  return (
    <Modal wide title="Import history" kicker={path} onClose={onClose} footer={<button type="button" className={PILL} onClick={onClose}>Close</button>}>
      {error && <p className="text-[13.5px]" style={{ color: "#e89090" }}>{error}</p>}
      {!list && !error && <p className="text-[13.5px] text-cream/65">Loading…</p>}
      <div className="flex flex-col gap-4" data-import-history>
        {list?.map((d) => (
          <section key={d.id} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0" data-import={d.id}>
            <h3 className="text-[15px] font-medium text-cream break-all">{d.file_name}{d.in_use && <span className="ml-2 text-[11.5px] px-2 py-0.5 rounded-full bg-white/10 text-cream/85 whitespace-nowrap">In this estimate</span>}</h3>
            <p className="text-[12.5px] text-cream/65">{HOW[d.kind]} {when(d.at)} by {d.by_name}. {money(d.list)} list, {money(d.price)} to the customer{d.cost !== null ? `, ${money(d.cost)} dealer cost` : ""}.</p>
            {d.sections.map((s) => <p key={s.index} className="text-[12.5px] text-cream/65">{s.maker}, catalog {s.catalog}, {s.group}{s.rates ? `: ${ratesText(s.rates)}` : ""}</p>)}
            {d.answered.length > 0 && (
              <div className="overflow-x-auto mt-2"><table className="w-full min-w-[560px] text-[13px] tabular-nums">
                <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/12"><th className="text-left font-medium py-1 w-[54px]">#</th><th className="text-left font-medium py-1">Item</th><th className="text-right font-medium py-1 px-2">Qty</th><th className="text-right font-medium py-1 px-2">In the file</th><th className="text-left font-medium py-1 pl-3">Answer</th></tr></thead>
                <tbody>{d.answered.map((l) => (
                  <tr key={l.seq} className="border-b border-white/6 align-top text-cream/85" data-answered={l.no}><td className="py-1.5 text-cream/65">{l.no}</td><td className="py-1.5"><span className="text-cream font-medium break-all">{l.code}</span> <span className="text-cream/70">{l.description}</span>{l.note && <span className="block text-[11.5px] text-cream/60">2020 note: {l.note}</span>}</td>
                    <td className="py-1.5 px-2 text-right">{l.qty}</td><td className="py-1.5 px-2 text-right">{l.exported_cents === null ? "Not readable" : signed(l.exported_cents)}</td>
                    <td className="py-1.5 pl-3">{SAID[l.answer] ?? l.answer}{(l.answer === "typed" || l.answer === "corrected") && l.list_cents !== null ? `, ${signed(l.list_cents)}` : ""}<span className="block text-[11.5px] text-cream/60">{l.remembered ? "As remembered" : l.answered_by_name || (l.parent_no ? `With ${l.parent_no}` : "")}</span></td></tr>
                ))}</tbody></table></div>
            )}
          </section>
        ))}
      </div>
    </Modal>
  );
}

type Reprice = { same: boolean; file_name: string; was: number; now: number; kept: number; sections?: { index: number; catalog: string; name: string; was: Rates; now: Rates }[] };
/** ⚠ RECALCULATE, ASKED FIRST: this draft's lines of one design at today's multiplier and markup. Nothing does it by itself. */
export function RepriceDialog({ design, path, version, onClose, onDone, onRefused }: { design: DesignInfo; path: string; version: () => number | null; onClose: () => void; onDone: (r: Imported, words: string) => void; onRefused: () => void }) {
  const [view, setView] = useState<Reprice | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const post = async (confirm: boolean) => {
    try { const r = await fetch(`/api/estimates/${path}/import`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reprice", import_id: design.id, base_version: version(), confirm }) }); return { ok: r.ok, body: await r.json().catch(() => null) }; }
    catch { return { ok: false, body: { message: "The connection failed, so nothing was changed. Try again." } }; }
  };
  useEffect(() => { let live = true; void post(false).then((r) => { if (!live) return; if (r.ok) setView(r.body as Reprice); else setError(r.body?.message ?? "The prices could not be worked out. Try again."); }); return () => { live = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const go = async () => {
    setBusy(true); setError(null);
    const r = await post(true);
    setBusy(false);
    if (r.ok && r.body?.ok) { onDone(r.body as Imported, `The prices from ${design.file_name} are recalculated.`); return; }
    setError(r.body?.message ?? "Nothing was changed. Try again.");
    if (["conflict", "lease", "not_draft"].includes(String(r.body?.error))) onRefused();
  };
  const by = view ? view.now - view.was : 0;
  return (
    <Modal title={view?.same ? "Prices are up to date" : "Recalculate this draft?"} kicker={design.file_name} onClose={onClose} footer={view && !view.same
      ? <><button type="button" className={PILL} disabled={busy} onClick={onClose}>Keep these prices</button><button type="button" className={PILL_MAIN} disabled={busy} data-action="reprice-confirm" onClick={() => void go()}><RefreshCw className="w-3.5 h-3.5" />{busy ? "Recalculating…" : "Recalculate"}</button></>
      : <button type="button" className={PILL} onClick={onClose}>Close</button>}>
      {error && <p className="text-[13.5px] mb-2" role="alert" style={{ color: "#e89090" }}>{error}</p>}
      {!view && !error && <p className="text-[13.5px] text-cream/65">Working it out…</p>}
      {view && (view.same ? <p className="text-[14px] text-cream/90">Cabinet Pricing has not changed for this design since its prices were worked out.</p> : (
        <div data-reprice>
          {view.sections?.map((s) => <p key={s.index} className="text-[13.5px] text-cream/85 mb-1">{s.name}: {ratesText(s.was)}, now {ratesText(s.now)}</p>)}
          <p className="text-[15px] text-cream mt-1.5">Customer price of these lines: <span className="tabular-nums">{money(view.was)}</span> to <strong className="tabular-nums font-semibold">{money(view.now)}</strong> ({by >= 0 ? "+" : "−"}{money(Math.abs(by))})</p>
          {view.kept > 0 && <p className="text-[13.5px] text-cream/80 mt-1.5">{view.kept === 1 ? "One price a Manager changed stays" : `${view.kept} prices a Manager changed stay`} as typed.</p>}
          <p className="text-[13px] text-cream/65 mt-2">This draft only. A sent or accepted estimate keeps its prices: revise it first.</p>
        </div>
      ))}
    </Modal>
  );
}
