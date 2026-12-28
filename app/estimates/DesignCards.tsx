"use client";

/**
 * What the builder says of the 2020 designs an estimate holds (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46), in its right-hand column:
 *   ReviewCard   ⚠ prices a Manager set that the design has changed under (§6.47): they hold Send.
 *                A Manager uses each, accepts the design's, or types another; anyone else
 *                reads them.
 *   MoneyCard    ⚠ an Estimates Manager's: list, dealer cost, price, profit and margin of the
 *                imported lines as they stand now. The server sends the multiplier to no one
 *                else, so for anyone else there is no card. ⚠ An item without a cost is named,
 *                its cost can be typed there, and until it is, neither its price nor a $0.00
 *                cost is in the profit.
 *   DesignCard   each file, who imported it and when: a revised export of it, its prices
 *                recalculated, and the import's record -- what was left out, and each answer.
 */
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, FileUp, History, RefreshCw, Scale } from "lucide-react";
import type { EstimateDoc, PriceReview } from "@/lib/estimateDoc";
import type { EstimateTotals } from "@/lib/estimateMath";
import { money } from "@/lib/estimateMath";
import { designMoney, type Costed, type NoCost } from "@/lib/design2020/lay";
import { marginText, type Rates } from "@/lib/design2020/price";
import { ratesText } from "@/lib/design2020/pricing";
import type { DesignInfo } from "@/lib/design2020/record";
import { PILL, PILL_MAIN, PILL_SMALL } from "@/components/pill";
import { Card, Modal } from "./ui";
import { MoneyInput } from "./inputs";
import type { Imported } from "./ImportDesign";

const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });
const signed = (c: number) => (c < 0 ? `−${money(-c)}` : money(c));
const HOW: Record<DesignInfo["kind"], string> = { imported: "Imported", revised: "Revised design imported", recalculated: "Recalculated" };

const AMBER = "#e8b56a";
export type Costs = Record<string, number | null>;

const WHY: Record<PriceReview["why"], string> = { changed: "changed in the revised design", size: "may be another size in the revised design", deleted: "was removed from this estimate", gone: "is not in the revised design" };
/** ⚠ A Manager's prices to look at again: each holds Send until a Manager says. */
export function ReviewCard({ doc, manager, readOnly, onUse, onDone }: { doc: EstimateDoc; manager: boolean; readOnly: boolean; onUse: (r: PriceReview, cents: number) => void; onDone: (r: PriceReview) => void }) {
  const list = doc.reviews ?? [], [typing, setTyping] = useState<{ id: string; cents: number | null; error: boolean } | null>(null);
  if (list.length === 0) return null;
  const lines = new Map(doc.rooms.flatMap((r) => r.categories.flatMap((c) => c.lines.map((l) => [l.id, l] as const))));
  return (
    <Card title="Prices to review" testid="reviews" right={<AlertTriangle className="w-4 h-4" style={{ color: AMBER }} aria-hidden="true" />}>
      <p className="text-[13px] text-cream/80 mb-1" data-field="reviews">{manager ? "A Manager approved these prices before the design changed. Settle each one: until then this estimate cannot be sent." : "A Manager approved these prices before the design changed, and reviews each one before this estimate can be sent. You can keep working."}</p>
      <ul>
        {list.map((r) => { const l = lines.get(r.id); return (
          <li key={r.id} className="py-2.5 border-t border-white/10" data-review={r.item}>
            <p className="text-[13.5px] text-cream/85"><span className="tabular-nums text-cream/60">{r.no}</span> <span className="font-semibold text-cream">{r.item}</span> {WHY[r.why]}.</p>
            <p className="text-[13px] text-cream/75">Approved at {money(r.unit_cents)}{l ? <>; now {money(l.unit_cents)}, <span style={{ color: AMBER }}>provisional</span></> : ""}</p>
            {manager && !readOnly && <div className="flex flex-wrap gap-1.5 mt-1.5">{l && <button type="button" className={PILL_SMALL} data-action="use-approved" onClick={() => onUse(r, r.unit_cents)}>Use {money(r.unit_cents)}</button>}
              <button type="button" className={PILL_SMALL} data-action="accept-design" onClick={() => onDone(r)}><Check className="w-3 h-3" />{l ? `Accept ${money(l.unit_cents)}` : "OK without it"}</button>
              {l && <button type="button" className={PILL_SMALL} aria-expanded={typing?.id === r.id} data-action="another-price" onClick={() => setTyping(typing?.id === r.id ? null : { id: r.id, cents: null, error: false })}>Type another price</button>}</div>}
            {manager && !readOnly && l && typing?.id === r.id && (
              <form className="mt-2" onSubmit={(e) => { e.preventDefault(); if (!typing.cents) { setTyping({ ...typing, error: true }); return; } onUse(r, typing.cents); setTyping(null); }}>
                <div className="flex items-center gap-1.5"><MoneyInput value={typing.cents} blank placeholder={l.qty_h === 100 ? "Approved price" : "Price of one"} aria-label={`Another approved price for ${r.item}${l.qty_h === 100 ? "" : ", for one"}`} className="w-[140px]" onChange={(v) => setTyping({ id: r.id, cents: v, error: false })} />
                  <button type="submit" className={PILL_SMALL} data-action="use-typed">Approve it</button></div>
                {typing.error && <p className="text-[12.5px] mt-1" role="alert" style={{ color: "#e89090" }}>Type the price the customer pays{l.qty_h === 100 ? "" : " for one"}, such as 725.00.</p>}
              </form>)}
          </li>); })}
      </ul>
    </Card>
  );
}

export function MoneyCard({ doc, totals, designs, costs, path, onCosts, beforeCost }: { doc: EstimateDoc; totals: EstimateTotals; designs: DesignInfo[]; costs: Costs; path: string; onCosts: (c: Costs) => void;
  /** What is typed on the estimate saved first: a cost is for a line the server has. Its problem in words, or null. */
  beforeCost: () => Promise<string | null> }) {
  const rates = useMemo(() => new Map(designs.map((d) => [d.id, new Map(d.sections.flatMap((s) => (s.rates ? [[s.index, s.rates] as const] : [])))])), [designs]);
  const m = useMemo(() => designMoney(doc, rates, costs), [doc, rates, costs]);
  const [shown, setShown] = useState(false);
  if (designs.length === 0 && m.typed.length === 0) return null;
  const row = (k: string, v: string, tone?: "strong" | "warn") => <div key={k} className={`flex justify-between gap-3 text-[13.5px] ${tone === "strong" ? "text-cream font-semibold" : "text-cream/85"}`} style={tone === "warn" ? { color: AMBER } : undefined} data-money={k}><span>{k}</span><span className="tabular-nums whitespace-nowrap">{v}</span></div>;
  const some = m.missing.length > 0, on = some ? " on costed items" : "";
  const used = [...new Set(designs.flatMap((d) => d.sections.flatMap((s) => (s.rates ? [ratesText(s.rates)] : []))))], without = m.missing.reduce((t, x) => t + x.price, 0);
  return (
    <Card title="Cost and profit" testid="money" right={<span className="text-[11px] px-2 py-0.5 rounded-full border whitespace-nowrap" style={{ borderColor: "#e0b39c88", color: "#f0cdb9" }}>Managers only</span>}>
      <div className="flex flex-col gap-1.5">
        {row("Customer subtotal", money(m.price + without), "strong")}
        {some && row("Sales awaiting cost", money(without), "warn")}{some && row("Sales included in profitability", money(m.price))}
        {row("Dealer cost", money(m.cost))}{row(`Gross profit${on}`, m.price > 0 ? signed(m.price - m.cost) : "None yet", "strong")}{row(`Gross margin${on}`, m.price > 0 ? marginText(m.price, m.cost) : "None yet")}
        {totals.discount > 0 && row("Discounts on this estimate", `−${money(totals.discount)}`)}
        {totals.discount > 0 && !some && row("Profit after discounts", signed(m.price - m.cost - totals.discount))}
      </div>
      {m.missing.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-white/10" data-missing-costs={m.missing.length}>
          <p className="text-[13.5px] font-medium flex items-start gap-1.5" style={{ color: AMBER }}><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />{m.missing.length === 1 ? "1 item has no cost yet" : `${m.missing.length} items have no cost yet`}</p>
          <p className="text-[12.5px] text-cream/70 mb-1">Not in the profit or the margin until {m.missing.length === 1 ? "its cost is" : "their costs are"} typed{totals.discount > 0 ? ". Profit after discounts shows once every cost is in" : ""}.</p>
          {m.missing.map((x) => <CostRow key={x.id} x={x} path={path} onCosts={onCosts} before={beforeCost} />)}
        </div>
      )}
      {m.typed.length > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-white/10">
          <button type="button" className="text-[12.5px] text-cream/80 hover:text-cream" aria-expanded={shown} data-action="typed-costs" onClick={() => setShown(!shown)}>{m.typed.length === 1 ? "1 cost was typed" : `${m.typed.length} costs were typed`}: {shown ? "hide" : "show"}</button>
          {shown && m.typed.map((x) => <CostRow key={x.id} x={x} path={path} onCosts={onCosts} before={beforeCost} />)}
        </div>
      )}
      <p className="text-[12px] text-cream/60 mt-2.5">{m.list > 0 ? `List price ${money(m.list)}${used.length ? "; " : ". "}` : ""}{used.length ? `${used.join("; ")}. ` : ""}Before delivery and tax. Never on the PDF or the customer’s page.</p>
    </Card>
  );
}
/** An item's dealer cost typed, changed or taken off. ⚠ Blank is missing; $0.00 is asked twice. */
function CostRow({ x, path, onCosts, before }: { x: NoCost | Costed; path: string; onCosts: (c: Costs) => void; before: () => Promise<string | null> }) {
  const had = "each_cents" in x ? x.each_cents : null;
  const [each, setEach] = useState<number | null>(had), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (each === null && had === null) { setError("Type what it costs us, such as 612.00."); return; }
    if (each === 0 && !sure) { setSure(true); setError("Press Save again if it really costs $0.00."); return; }
    setBusy(true); setError(null);
    const why = await before();
    if (why) { setBusy(false); setError(why); return; }
    try {
      const r = await fetch(`/api/estimates/${path}/costs`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: x.id, each_cents: each }) }), b = await r.json().catch(() => null);
      setBusy(false);
      if (r.ok) onCosts(b.costs as Costs); else setError(b?.message ?? "Not saved. Try again.");
    } catch { setBusy(false); setError("The connection failed, so nothing was saved. Try again."); }
  };
  return (
    <form className="py-2 border-t border-white/8 first:border-t-0" data-cost-for={x.item || x.words} onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <p className="text-[13px] text-cream/85"><span className="font-medium text-cream break-words">{x.item || x.words}</span>{x.item && x.words ? ` ${x.words}` : ""}<span className="text-cream/60">, {money(x.price)}</span></p>
      <div className="flex items-center gap-1.5 mt-1"><MoneyInput value={each} blank placeholder={x.qty_h === 100 ? "Dealer cost" : "Cost of one"} aria-label={`Dealer cost of ${x.qty_h === 100 ? "" : "one "}${x.item || x.words}`} className="w-[130px]" onChange={(v) => { setEach(v); setSure(false); setError(null); }} />
        <button type="submit" className={PILL_SMALL} disabled={busy || each === had}>{busy ? "Saving…" : "Save"}</button></div>
      {error && <p className="text-[12.5px] mt-1" role="alert" style={{ color: "#e89090" }}>{error}</p>}
    </form>
  );
}

export function DesignCard({ designs, path, readOnly, onCheck, onRevise, onReprice }: { designs: DesignInfo[]; path: string; readOnly: boolean; onCheck: (d: DesignInfo) => void; onRevise: (d: DesignInfo) => void; onReprice: (d: DesignInfo) => void }) {
  const [past, setPast] = useState(false);
  if (designs.length === 0) return null;
  return (
    <Card title={designs.length === 1 ? "2020 design" : "2020 designs"} testid="designs">
      <ul className="flex flex-col gap-3">
        {designs.map((d) => (
          <li key={d.id} data-design={d.file_name}>
            <p className="text-[13.5px] text-cream break-all">{d.file_name}</p>
            <p className="text-[12px] text-cream/60 mb-2">{HOW[d.kind]} {when(d.at)} by {d.by_name}{d.report === "quote" ? ", from a Quote" : ""}{d.skipped.length > 0 ? `. Not chosen: ${d.skipped.join(", ")}` : ""}</p>
            {d.report === "cabinet_list" && <p className="text-[12.5px] text-cream/80 mb-2 flex items-start gap-1.5" data-from-list><AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: AMBER }} />Made from a Cabinet List: items added by hand in 2020 may be missing.</p>}
            <div className="flex flex-wrap gap-1.5">
              {d.report === "cabinet_list" && <button type="button" className={PILL_SMALL} data-action="check-quote" onClick={() => onCheck(d)}><Scale className="w-3 h-3" />Check against a Quote</button>}
              {!readOnly && <><button type="button" className={PILL_SMALL} data-action="revise-design" onClick={() => onRevise(d)}><FileUp className="w-3 h-3" />Import a revised design</button>
                <button type="button" className={PILL_SMALL} data-action="reprice" onClick={() => onReprice(d)}><RefreshCw className="w-3 h-3" />Recalculate prices</button></>}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className={`${PILL_SMALL} mt-3`} data-action="import-history" onClick={() => setPast(true)}><History className="w-3 h-3" />Import history</button>
      {past && <Past path={path} onClose={() => setPast(false)} />}
    </Card>
  );
}

type Told = DesignInfo & { in_use: boolean; answered: { seq: number; no: string; parent_no: string | null; code: string; description: string; qty: number; exported_cents: number | null; as_printed: string | null; list_cents: number | null; amount_cents: number | null; answer: string; answered_by_name: string; remembered: boolean; note: string }[]; history: { seq: number; no: string; code: string; description: string; qty: number }[] };
const SAID: Record<string, string> = { no_charge: "No charge", typed: "List price typed", corrected: "Typed again", left_out: "Left out", selling: "Customer price typed", kept_own: "The one typed here stayed" };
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
            {d.sections.map((s) => <p key={s.index} className="text-[12.5px] text-cream/65">{s.maker}, catalog {s.catalog}{s.group ? `, ${s.group}` : ""}{s.rates ? `: ${ratesText(s.rates)}` : ""}</p>)}
            {d.sections.flatMap((s) => s.notes.map((n) => <p key={`${s.index}${n}`} className="text-[12.5px] text-cream/75 mt-1" data-import-kept>{s.catalog}: {n}</p>))}
            {d.skipped.length > 0 && <p className="text-[12.5px] text-cream/65" data-skipped>Not chosen: {d.skipped.join(", ")}</p>}
            {d.answered.length > 0 && (
              <div className="overflow-x-auto mt-2"><table className="w-full min-w-[560px] text-[13px] tabular-nums">
                <thead><tr className="text-[11.5px] text-cream/60 border-b border-white/12"><th className="text-left font-medium py-1 w-[54px]">#</th><th className="text-left font-medium py-1">Item</th><th className="text-right font-medium py-1 px-2">Qty</th><th className="text-right font-medium py-1 px-2">In the file</th><th className="text-left font-medium py-1 pl-3">Answer</th></tr></thead>
                <tbody>{d.answered.map((l) => (
                  <tr key={l.seq} className="border-b border-white/6 align-top text-cream/85" data-answered={l.no}><td className="py-1.5 text-cream/65">{l.no}</td><td className="py-1.5"><span className="text-cream font-medium break-all">{l.code}</span> <span className="text-cream/70">{l.description}</span>{l.note && <span className="block text-[11.5px] text-cream/60">2020 note: {l.note}</span>}</td>
                    <td className="py-1.5 px-2 text-right">{l.qty}</td><td className="py-1.5 px-2 text-right">{l.exported_cents === null ? "Not readable" : signed(l.exported_cents)}</td>
                    <td className="py-1.5 pl-3">{SAID[l.answer] ?? l.answer}{(l.answer === "typed" || l.answer === "corrected") && l.list_cents !== null ? `, ${signed(l.list_cents)}` : ""}{l.answer === "selling" && l.amount_cents !== null ? `, ${money(l.amount_cents)}` : ""}<span className="block text-[11.5px] text-cream/60">{l.remembered ? "As remembered" : l.answered_by_name || (l.parent_no ? `With ${l.parent_no}` : "")}</span></td></tr>
                ))}</tbody></table></div>
            )}
            {d.history.length > 0 && <p className="text-[12.5px] text-cream/65 mt-2" data-history>At $0.00, saying only how the cabinets are made: {d.history.map((h) => `${h.no} ${h.code}${h.description && h.description.toUpperCase() !== h.code.toUpperCase() ? ` (${h.description})` : ""}`).join("; ")}.</p>}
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
