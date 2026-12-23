"use client";

/**
 * "Check these against the page" (2026-12-22, item 22, Import A; §6.40 point 12): each row
 * the reader could not vouch for, why, a way to its page in the book, and an answer. What
 * was printed is kept whatever is answered; an answer can be taken back until the edition
 * is published.
 */
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { PILL, PILL_MAIN_SMALL, PILL_SMALL, PILL_STOP_ASK } from "@/components/pill";
import type { PriceTable } from "@/lib/specBooks/types";
import type { Edition, Item } from "@/lib/specBooks/server";
import { FIELD, LABEL } from "@/app/estimates/ui";
import { ask, day, readUsd, usd } from "./api";

const SHOWN = 8;
type Send = (item: Item, answer: Item["answer"], code?: string, prices?: (number | null)[]) => Promise<string | null>;
export const colOf = (label: string): string => label.split(" · ")[0];

export function BookPage({ edition, item }: { edition: Edition; item: Pick<Item, "page" | "pdf_page"> }) {
  if (item.pdf_page === null || !edition.file_name) return <span className="whitespace-nowrap">{item.page}</span>;
  return <a href={`/api/admin/spec-books/editions/${edition.id}/book?page=${item.pdf_page}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap underline decoration-cream/30 underline-offset-2 hover:text-cream">{item.page}<ExternalLink className="w-3 h-3" /></a>;
}

export function ReviewTab({ edition, items, tables, onChanged }: { edition: Edition; items: Item[]; tables: PriceTable[]; onChanged: () => Promise<void> }) {
  const [all, setAll] = useState(false);
  const flagged = items.filter((i) => i.flags.length > 0), left = flagged.filter((i) => i.answer === null).length, draft = edition.status === "draft";
  const send: Send = async (item, answer, code, prices) => {
    const r = await ask(`/editions/${edition.id}`, "PATCH", { do: "answer", item: item.id, answer, ...(answer === "corrected" ? { code, prices } : {}) });
    if (!r.ok) return r.refusal.message;
    await onChanged();
    return null;
  };
  if (flagged.length === 0) return <p className="text-[13.5px] text-cream/75">Nothing in {edition.label} looked wrong.</p>;
  const rows = all ? flagged : flagged.slice(0, SHOWN);
  return (
    <div>
      <h3 className="text-[15px] font-medium text-cream">{draft && left > 0 ? `${edition.label}: check these against the page` : `${edition.label}: what was checked`}</h3>
      <p className="text-[12.5px] text-cream/60 mb-2">These are printed this way in the book. Keep what is printed or correct it; both are kept on record.</p>
      <div className="flex flex-col divide-y divide-white/10 border-y border-white/10" data-review>
        {rows.map((i) => <ReviewRow key={i.id} item={i} items={items} edition={edition} tables={tables} draft={draft} send={send} />)}
      </div>
      {flagged.length > SHOWN && <button type="button" className={`${PILL} mt-3`} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show the other ${flagged.length - SHOWN}`}</button>}
    </div>
  );
}

function ReviewRow({ item, items, edition, tables, draft, send }: { item: Item; items: Item[]; edition: Edition; tables: PriceTable[]; draft: boolean; send: Send }) {
  const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const has = (k: string) => item.flags.some((f) => f.kind === k), twin = item.flags.find((f) => f.kind === "two_prices"), other = twin ? items.find((x) => x.seq === twin.with) ?? null : null;
  const noCode = has("unread") || has("no_code"), cut = has("code_cut"), noPrice = has("price_unread");
  const at = other ? item.printed_prices.findIndex((p, k) => p !== other.printed_prices[k]) : -1;
  const go = async (answer: Item["answer"], code?: string, prices?: (number | null)[]) => {
    setBusy(true); setError(null);
    const e = await send(item, answer, code, prices);
    setBusy(false); if (e) setError(e); else setEditing(false);
  };
  const groups = tables.find((t) => t.key === item.table)?.groups ?? [];
  return (
    <div className="py-3" data-row={item.seq}>
      <div className="grid grid-cols-1 lg:grid-cols-[150px_64px_minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 items-start text-[13px] text-cream/85">
        <span className="font-medium text-cream break-words">{item.printed_code || <span className="text-cream/50 font-normal">No code</span>}</span>
        <BookPage edition={edition} item={item} />
        <span>{item.flags.map((f) => f.text).join(" ")}</span>
        <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
          {item.answer ? (
            <>
              <span className="text-[12.5px]" style={{ color: item.answer === "left_out" ? "#f0b496" : "#a0cc7a" }}>{answerWords(item, other, at)}</span>
              {draft && <button type="button" className={PILL_SMALL} disabled={busy} onClick={() => void go(null)}>Change</button>}
            </>
          ) : !draft ? <span className="text-cream/50">Not answered</span> : (
            <>
              {twin && other && at >= 0 ? (
                <>
                  <button type="button" className={PILL_MAIN_SMALL} disabled={busy} onClick={() => void go("as_printed")}>Use {usd(item.printed_prices[at])}</button>
                  <button type="button" className={PILL_MAIN_SMALL} disabled={busy} onClick={() => void go("left_out")}>Use {usd(other.printed_prices[at])}</button>
                </>
              ) : !noCode && !noPrice && !cut && <button type="button" className={PILL_MAIN_SMALL} disabled={busy} onClick={() => void go("as_printed")}>As printed</button>}
              <button type="button" className={noCode || noPrice || cut ? PILL_MAIN_SMALL : PILL_SMALL} disabled={busy} aria-expanded={editing} onClick={() => setEditing(!editing)}>
                {noCode || cut ? "Enter the code" : noPrice ? "Enter the price" : twin ? "Correct the code" : "Correct"}</button>
              {cut && <button type="button" className={PILL_SMALL} disabled={busy} onClick={() => void go("as_printed")}>As printed</button>}
              {!twin && <button type="button" className={PILL_STOP_ASK} disabled={busy} onClick={() => void go("left_out")}>Leave out</button>}
            </>
          )}
        </div>
      </div>
      {error && <p className="text-[12.5px] mt-1.5" role="alert" style={{ color: "#e89090" }}>{error}</p>}
      {editing && !item.answer && <Correct item={item} groups={groups.map((g) => g.label)} busy={busy} onSave={(code, prices) => void go("corrected", code, prices)} onCancel={() => setEditing(false)} />}
    </div>
  );
}
/** What was answered, and by whom; for a code printed twice, which of the two prices is used. */
function answerWords(i: Item, other: Item | null, at: number): string {
  const who = i.answered_by_name ? `, ${i.answered_by_name}${i.answered_at ? `, ${day(i.answered_at)}` : ""}` : "";
  if (i.answer === "as_printed") return `${other && at >= 0 ? `${usd(i.printed_prices[at])} is used` : "As printed"}${who}`;
  if (i.answer === "left_out") return `${other && at >= 0 ? `${usd(other.printed_prices[at])} is used` : "Left out"}${who}`;
  const n = i.prices.filter((p, k) => p !== i.printed_prices[k]).length, k = i.prices.findIndex((p, x) => p !== i.printed_prices[x]);
  return `${[i.code !== i.printed_code ? i.code : "", n === 1 ? usd(i.prices[k]) : n > 1 ? `${n} prices` : ""].filter(Boolean).join(", ") || "Corrected"}${who}`;
}

/** The row's code and prices, typed. An empty price: not offered in that column. */
export function Correct({ item, groups, busy, onSave, onCancel }: { item: Item; groups: string[]; busy: boolean; onSave: (code: string, prices: (number | null)[]) => void; onCancel: () => void }) {
  const [code, setCode] = useState(item.code), [prices, setPrices] = useState<string[]>(() => item.prices.map((p) => (p === null ? "" : (p / 100).toFixed(2)))), [error, setError] = useState<string | null>(null);
  const save = () => {
    const read = prices.map(readUsd), bad = read.findIndex((p) => p === undefined);
    if (!code.trim()) { setError("Enter its code."); return; }
    if (bad >= 0) { setError(`${colOf(groups[bad] ?? "")}: “${prices[bad]}” is not an amount.`); return; }
    if (read.every((p) => p === null)) { setError("Enter at least one price."); return; }
    setError(null); onSave(code, read as (number | null)[]);
  };
  return (
    <div className="mt-2.5 rounded-lg border border-white/12 bg-white/3 px-3.5 py-3" data-correct>
      <div className="flex flex-wrap items-end gap-3">
        <label className="w-full sm:w-[200px]"><span className={LABEL}>Code</span><input className={`${FIELD} w-full`} value={code} maxLength={80} aria-label="Code" onChange={(e) => setCode(e.target.value)} /></label>
        {prices.map((p, i) => (
          <label key={i} className="w-[132px]"><span className={LABEL} title={groups[i]}>{colOf(groups[i] ?? `Column ${i + 1}`)}</span>
            <input className={`${FIELD} w-full tabular-nums`} inputMode="decimal" value={p} placeholder="Not offered" aria-label={`Price, ${groups[i]}`} onChange={(e) => setPrices(prices.map((x, k) => (k === i ? e.target.value : x)))} /></label>
        ))}
      </div>
      {error && <p className="text-[12.5px] mt-2" role="alert" style={{ color: "#e89090" }}>{error}</p>}
      <div className="flex gap-2 mt-3"><button type="button" className={PILL_MAIN_SMALL} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button><button type="button" className={PILL_SMALL} disabled={busy} onClick={onCancel}>Cancel</button></div>
    </div>
  );
}
