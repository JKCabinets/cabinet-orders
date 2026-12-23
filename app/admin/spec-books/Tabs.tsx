"use client";

/** A book's products, what changed since the edition before, and the history (2026-12-22, item 22, Import A). */
import { useEffect, useMemo, useState } from "react";
import { PILL, PILL_SMALL } from "@/components/pill";
import { COUNTS_AS, codeKey, type CountsAs, type PriceTable } from "@/lib/specBooks/types";
import type { Change, Compared } from "@/lib/specBooks/review";
import { eventWords, type CatalogEvent } from "@/lib/specBooks/words";
import type { Edition, Item, Manufacturer } from "@/lib/specBooks/server";
import { FIELD } from "@/app/estimates/ui";
import { BookPage, Correct, colOf } from "./ReviewTab";
import { ask, num, usd, when } from "./api";

const PAGE = 100;
const RED = "#e89090";

// ── Products ───────────────────────────────────────────────────────────────
export function ProductsTab({ edition, items, tables, onChanged }: { edition: Edition; items: Item[]; tables: PriceTable[]; onChanged: () => Promise<void> }) {
  const [table, setTable] = useState(tables[0]?.key ?? ""), [q, setQ] = useState(""), [kind, setKind] = useState<CountsAs | "">(""), [shown, setShown] = useState(PAGE), [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const t = tables.find((x) => x.key === table) ?? tables[0], draft = edition.status === "draft";
  const rows = useMemo(() => {
    const k = codeKey(q);
    return items.filter((i) => i.table === t?.key && (!kind || i.counts_as === kind) && (!k || codeKey(i.code).includes(k) || i.section.toUpperCase().includes(k)));
  }, [items, t, q, kind]);
  const change = async (body: Record<string, unknown>) => {
    setBusy(true); setError(null);
    const r = await ask(`/editions/${edition.id}`, "PATCH", body);
    if (!r.ok) { setBusy(false); setError(r.refusal.message); return; }
    await onChanged(); setBusy(false); setEditing(null);
  };
  if (!t) return null;
  const cols = t.groups.length;
  let section = "";
  return (
    <div data-products>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        {tables.length > 1 && <select className={FIELD} value={t.key} aria-label="Price table" onChange={(e) => { setTable(e.target.value); setShown(PAGE); }}>{tables.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select>}
        <input className={`${FIELD} w-[220px]`} value={q} placeholder="Code or heading" aria-label="Find a product" onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} />
        <select className={FIELD} value={kind} aria-label="Counts as" onChange={(e) => { setKind(e.target.value as CountsAs | ""); setShown(PAGE); }}><option value="">Everything</option>{COUNTS_AS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
        <span className="text-[12.5px] text-cream/60">{num(rows.length)} item{rows.length === 1 ? "" : "s"}, list prices</span>
      </div>
      {error && <p className="text-[13px] mb-2" role="alert" style={{ color: RED }}>{error}</p>}
      <div className="overflow-x-auto">
        <table className="w-full text-[12.5px] tabular-nums">
          <thead><tr className="text-left text-[11px] text-cream/55 border-b border-white/10 align-bottom">
            <th className="font-medium py-1.5 pr-3">Code</th><th className="font-medium py-1.5 px-2">Page</th>
            {t.groups.map((g) => <th key={g.key} className="font-medium py-1.5 px-2 text-right max-w-[130px]" title={g.label}>{g.label.split(" · ").map((x) => <span key={x} className="block">{x}</span>)}</th>)}
            {draft && <th className="py-1.5 pl-2" />}
          </tr></thead>
          <tbody>
            {rows.slice(0, shown).map((i) => {
              const head = i.section !== section; section = i.section;
              const counts = head ? items.find((x) => x.section === i.section)?.counts_as ?? i.counts_as : i.counts_as;
              return [
                head && i.section ? (
                  <tr key={`h${i.id}`}><td colSpan={cols + (draft ? 3 : 2)} className="pt-4 pb-1.5">
                    <div className="flex flex-wrap items-center gap-2"><span className="text-[12px] text-cream/75">{i.section}</span>
                      {edition.reader.startsWith("sheet") ? null : draft ? (
                        <select className={`${FIELD} !py-0.5 !text-[11.5px]`} disabled={busy} value={counts} aria-label={`${i.section} counts as`} onChange={(e) => void change({ do: "counts", section: i.section, counts_as: e.target.value })}>
                          {COUNTS_AS.map((c) => <option key={c.key} value={c.key}>{c.key === "none" ? c.label : `Counts as: ${c.label}`}</option>)}</select>
                      ) : <span className="text-[11.5px] text-cream/50">Counts as: {COUNTS_AS.find((c) => c.key === counts)?.label}</span>}</div>
                  </td></tr>
                ) : null,
                <tr key={i.id} className={`border-b border-white/6 ${i.answer === "left_out" ? "text-cream/40" : "text-cream/85"}`}>
                  <td className="py-1.5 pr-3 font-medium whitespace-nowrap">{i.code || "No code"}{i.answer === "left_out" && <span className="font-normal"> (left out)</span>}{i.answer === "corrected" && i.printed_code !== i.code && <span className="block text-[11px] font-normal text-cream/50">Printed {i.printed_code || "with no code"}</span>}</td>
                  <td className="py-1.5 px-2"><BookPage edition={edition} item={i} /></td>
                  {i.prices.map((p, k) => <td key={k} className={`py-1.5 px-2 text-right ${i.answer === "left_out" ? "line-through" : ""}`}>{usd(p)}{i.answer === "corrected" && i.printed_prices[k] !== p && <span className="block text-[11px] text-cream/50">Printed {usd(i.printed_prices[k])}</span>}</td>)}
                  {draft && <td className="py-1.5 pl-2 text-right"><button type="button" className={PILL_SMALL} disabled={busy} onClick={() => setEditing(editing === i.id ? null : i.id)}>Correct</button></td>}
                </tr>,
                editing === i.id ? <tr key={`e${i.id}`}><td colSpan={cols + 3}><Correct item={i} groups={t.groups.map((g) => g.label)} busy={busy} onCancel={() => setEditing(null)} onSave={(code, prices) => void change({ do: "answer", item: i.id, answer: "corrected", code, prices })} /></td></tr> : null,
              ];
            })}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="text-[13px] text-cream/60 py-3">Nothing in this table matches.</p>}
      {rows.length > shown && <button type="button" className={`${PILL} mt-3`} onClick={() => setShown(shown + PAGE)}>Show {num(Math.min(PAGE, rows.length - shown))} more</button>}
    </div>
  );
}

// ── Changes ────────────────────────────────────────────────────────────────
export function ChangesTab({ edition, compared, tables }: { edition: Edition; compared: (Compared & { with: { id: number; label: string } }) | null; tables: PriceTable[] }) {
  const [which, setWhich] = useState<"changed" | "added" | "removed">("changed"), [shown, setShown] = useState(PAGE);
  if (!compared) return <p className="text-[13.5px] text-cream/75">{edition.label} is the first edition of this book, so there is nothing to compare it with.</p>;
  const list = compared[which], word = { changed: "Changed", added: "Added", removed: "Removed" } as const;
  const label = (c: Change, k: number) => colOf(tables.find((t) => t.key === c.table)?.groups[k]?.label ?? "");
  return (
    <div data-changes>
      <p className="text-[13.5px] text-cream/85 mb-2.5">{edition.label} against {compared.with.label}: {num(compared.changed.length)} changed, {num(compared.added.length)} added, {num(compared.removed.length)} removed, {num(compared.same)} the same.</p>
      <div className="flex flex-wrap gap-2 mb-2">
        <select className={FIELD} value={which} aria-label="Which changes" onChange={(e) => { setWhich(e.target.value as typeof which); setShown(PAGE); }}>
          {(["changed", "added", "removed"] as const).map((k) => <option key={k} value={k}>{word[k]} ({num(compared[k].length)})</option>)}
        </select>
      </div>
      {list.length === 0 ? <p className="text-[13px] text-cream/60">None.</p> : (
        <table className="w-full text-[13px] tabular-nums"><thead><tr className="text-left text-[11.5px] text-cream/55 border-b border-white/10">
          <th className="font-medium py-1.5 pr-3">Code</th><th className="font-medium py-1.5 px-2">Page</th><th className="font-medium py-1.5 pl-2">{which === "changed" ? "List prices, before and now" : "List prices"}</th></tr></thead>
          <tbody>{list.slice(0, shown).map((c) => (
            <tr key={`${c.table}-${c.code}`} className="border-b border-white/6 text-cream/85 align-top"><td className="py-1.5 pr-3 font-medium text-cream">{c.code}</td><td className="py-1.5 px-2 whitespace-nowrap">{c.page}</td>
              <td className="py-1.5 pl-2">{(c.now ?? c.was ?? []).map((_, k) => k).filter((k) => which !== "changed" || c.was?.[k] !== c.now?.[k]).map((k) => (
                <span key={k} className="inline-block mr-4"><span className="text-cream/55">{label(c, k)} </span>{which === "changed" ? `${usd(c.was?.[k] ?? null)} to ${usd(c.now?.[k] ?? null)}` : usd((c.now ?? c.was)![k])}</span>))}</td></tr>
          ))}</tbody></table>
      )}
      {list.length > shown && <button type="button" className={`${PILL} mt-3`} onClick={() => setShown(shown + PAGE)}>Show {num(Math.min(PAGE, list.length - shown))} more</button>}
    </div>
  );
}

// ── History ────────────────────────────────────────────────────────────────
export function HistoryList({ maker, version }: { maker: Manufacturer; version: number }) {
  const [events, setEvents] = useState<CatalogEvent[] | null>(null), [error, setError] = useState<string | null>(null), [all, setAll] = useState(false);
  useEffect(() => { let live = true; void ask<{ events: CatalogEvent[] }>(`/${maker.key}`).then((r) => { if (!live) return; if (r.ok) { setEvents(r.data.events); setError(null); } else setError(r.refusal.message); }); return () => { live = false; }; }, [maker.key, version]);
  if (error) return <p className="text-[13px]" style={{ color: RED }}>{error}</p>;
  if (!events) return <p className="text-[13px] text-cream/60">Loading…</p>;
  if (!events.length) return <p className="text-[13.5px] text-cream/75">Nothing has been changed for {maker.label} yet.</p>;
  return (
    <div data-history>
      <ul className="flex flex-col divide-y divide-white/10">{(all ? events : events.slice(0, 30)).map((e) => (
        <li key={e.id} className="py-2 text-[13px] flex flex-wrap justify-between gap-x-4"><span className="text-cream/90">{eventWords(e)}</span><span className="text-[12px] text-cream/55">{e.by_name}, {when(e.at)}</span></li>))}</ul>
      {!all && events.length > 30 && <button type="button" className={`${PILL} mt-3`} onClick={() => setAll(true)}>Show all {events.length === 300 ? "of the last 300" : num(events.length)}</button>}
    </div>
  );
}
