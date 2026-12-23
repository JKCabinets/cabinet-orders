"use client";

/**
 * A manufacturer's spec books (2026-12-22, item 22, Import A; the agreed screen, "Catalog"):
 * every edition with what was read of it and where it stands, and the one chosen -- its
 * rows to review, its products, what changed, the history -- and Publish, from a date.
 */
import { useState } from "react";
import { BookOpen, Check, FileUp, Trash2 } from "lucide-react";
import { PILL, PILL_MAIN, PILL_SMALL, PILL_STOP, PILL_STOP_ASK, pillToggle } from "@/components/pill";
import type { PriceTable } from "@/lib/specBooks/types";
import type { Compared } from "@/lib/specBooks/review";
import type { Book, Edition, Item, Manufacturer } from "@/lib/specBooks/server";
import { Card, FIELD, LABEL, Modal } from "@/app/estimates/ui";
import { ChangesTab, HistoryList, ProductsTab } from "./Tabs";
import { Head } from "./PricingCard";
import { ReviewTab } from "./ReviewTab";
import { ask, day, num } from "./api";

export type Opened = { edition: Edition; tables: PriceTable[]; items: Item[]; compared: (Compared & { with: { id: number; label: string } }) | null };
type Tab = "review" | "products" | "changes" | "history";

export function BooksCard({ maker, books, editions, today, chosen, opened, openError, version, onChoose, onChanged, onUpload }: {
  maker: Manufacturer; books: Book[]; editions: Edition[]; today: string; chosen: number | null; opened: Opened | null; openError: string | null;
  /** The lists as last read: the history is asked for again with them. */
  version: number;
  onChoose: (id: number) => void; onChanged: (choose?: number | null) => Promise<void>; onUpload: (book: number | null) => void;
}) {
  const [tab, setTab] = useState<Tab>("review"), [asking, setAsking] = useState<"delete" | "retire" | "copy" | null>(null);
  const e = editions.find((x) => x.id === chosen) ?? null, current = new Set(books.map((b) => b.current));
  /** Where an edition stands. */
  const state = (x: Edition): { text: string; color?: string } => x.status === "draft" ? (x.review ? { text: `${num(x.review)} to review`, color: "#e8b56a" } : { text: "Ready to publish", color: "#a0cc7a" })
    : x.status === "retired" ? { text: `Taken out of use ${day(x.retired_at!)}` } : current.has(x.id) ? { text: `In use since ${day(x.starts_on!)}`, color: "#a0cc7a" }
    : x.starts_on! > today ? { text: `In use from ${day(x.starts_on!)}`, color: "#a0cc7a" } : { text: `Used from ${day(x.starts_on!)}, replaced since` };
  return (
    <Card testid="books">
      <Head title={`${maker.label} spec books`}><button type="button" className={PILL_MAIN} onClick={() => onUpload(books[0]?.id ?? null)}><FileUp className="w-3.5 h-3.5" />{books.length ? "Upload a new edition" : "Upload a spec book"}</button></Head>
      {editions.length === 0 ? <p className="text-[13.5px] text-cream/75 mb-4">No spec book yet.{maker.reader ? "" : ` The OMS cannot read ${maker.label}'s PDF yet, so its prices come in as a sheet.`}</p> : (
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-[13px]" data-editions>
            <thead><tr className="text-left text-[11.5px] text-cream/55 border-b border-white/10"><th className="font-medium py-1.5 pr-3">Edition</th><th className="font-medium py-1.5 px-3">Read</th><th className="font-medium py-1.5 px-3">Status</th><th className="hidden sm:table-cell py-1.5 pl-3" /></tr></thead>
            <tbody>{books.map((b) => editions.filter((x) => x.book_id === b.id).map((x) => {
              const s = state(x), file = x.file_name && <a className={PILL_SMALL} href={`/api/admin/spec-books/editions/${x.id}/book`} target="_blank" rel="noopener noreferrer"><BookOpen className="w-3 h-3" />{x.pages ? "Open the book" : "Open the sheet"}</a>;
              return (
                <tr key={x.id} className={`border-b border-white/6 align-top ${x.id === chosen ? "bg-white/5" : ""}`} data-edition={x.id}>
                  <td className="py-2.5 pr-3 pl-1"><button type="button" className="text-left font-medium text-cream hover:underline" onClick={() => onChoose(x.id)}>{x.label}</button>
                    <span className="block text-[12px] text-cream/55">{books.length > 1 ? `${b.name}. ` : ""}{x.pages ? `${num(x.pages)} pages, ${num(x.price_pages)} of prices` : "Price sheet"}</span><span className="block sm:hidden mt-1.5 whitespace-nowrap">{file}</span></td>
                  <td className="py-2.5 px-3 text-cream/85 tabular-nums">{num(x.items)} items<span className="block text-[12px] text-cream/55">from {num(x.rows_read)} price rows</span></td>
                  <td className="py-2.5 px-3" style={{ color: s.color ?? "rgba(240,236,228,0.7)" }}>{s.text}</td>
                  <td className="hidden sm:table-cell py-2.5 pl-3 text-right whitespace-nowrap">{file}</td>
                </tr>
              );
            }))}</tbody>
          </table>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5 mb-4" role="tablist" aria-label="Spec book">
        {([["review", e?.status === "draft" && e.review ? `Review (${num(e.review)})` : "Review"], ["products", "Products"], ["changes", "Changes"], ["history", "History"]] as const).filter(([k]) => k === "history" || e).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={(e ? tab : "history") === k} className={pillToggle((e ? tab : "history") === k)} onClick={() => setTab(k)}>{l}</button>
        ))}
        {e && <span className="flex-1" />}
        {e?.status === "published" && <button type="button" className={PILL_SMALL} onClick={() => setAsking("copy")}>Correct it in a new edition</button>}
        {e?.status === "published" && <button type="button" className={PILL_STOP_ASK} onClick={() => setAsking("retire")}>Take out of use</button>}
        {e?.status === "draft" && <button type="button" className={PILL_STOP_ASK} onClick={() => setAsking("delete")}><Trash2 className="w-3 h-3" />Delete this draft</button>}
      </div>
      {!e || tab === "history" ? <HistoryList maker={maker} version={version} />
        : openError ? <p className="text-[13px]" style={{ color: "#e89090" }}>{openError}</p>
        : !opened || opened.edition.id !== e.id ? <p className="text-[13px] text-cream/60">Loading {e.label}…</p>
        : tab === "review" ? <ReviewTab edition={e} items={opened.items} tables={opened.tables} onChanged={() => onChanged()} />
        : tab === "products" ? <ProductsTab key={e.id} edition={e} items={opened.items} tables={opened.tables} onChanged={() => onChanged()} />
        : <ChangesTab key={e.id} edition={e} compared={opened.compared} tables={opened.tables} />}
      {e?.status === "draft" && tab !== "history" && <Publish key={e.id} edition={e} today={today} onDone={() => onChanged(e.id)} />}
      {asking && e && <Asked what={asking} edition={e} maker={maker} onClose={() => setAsking(null)} onDone={(choose) => { setAsking(null); void onChanged(choose); }} />}
    </Card>
  );
}

function Publish({ edition, today, onDone }: { edition: Edition; today: string; onDone: () => Promise<void> }) {
  const [from, setFrom] = useState(today), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setError(null);
    const r = await ask(`/editions/${edition.id}`, "PATCH", { do: "publish", starts_on: from });
    if (!r.ok) { setBusy(false); setError(r.refusal.message); return; }
    await onDone(); setBusy(false);
  };
  return (
    <div className="mt-5 pt-4 border-t border-white/10" data-publish>
      <div className="flex flex-wrap items-end gap-3">
        <label><span className={LABEL}>{edition.label} in effect from</span><input type="date" className={FIELD} value={from} aria-label="In effect from" onChange={(e) => setFrom(e.target.value)} /></label>
        <button type="button" className={PILL_MAIN} disabled={busy || edition.review > 0} onClick={() => void go()}><Check className="w-3.5 h-3.5" />{busy ? "Publishing…" : `Publish ${edition.label}`}</button>
        {edition.review > 0 && <span className="text-[13px] pb-1.5" style={{ color: "#e8b56a" }}>{num(edition.review)} row{edition.review === 1 ? "" : "s"} to review first</span>}
      </div>
      {error && <p className="text-[13px] mt-2" role="alert" style={{ color: "#e89090" }}>{error}</p>}
      <p className="text-[12.5px] text-cream/60 mt-2">Once published it never changes; a correction is a new edition.</p>
    </div>
  );
}

function Asked({ what, edition, maker, onClose, onDone }: { what: "delete" | "retire" | "copy"; edition: Edition; maker: Manufacturer; onClose: () => void; onDone: (choose: number | null) => void }) {
  const [label, setLabel] = useState(`${edition.label}, corrected`.slice(0, 80)), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setError(null);
    const r = what === "delete" ? await ask(`/editions/${edition.id}`, "DELETE") : await ask<{ edition?: number }>(`/editions/${edition.id}`, "PATCH", what === "retire" ? { do: "retire" } : { do: "copy", label });
    setBusy(false);
    if (!r.ok) { setError(r.refusal.message); return; }
    onDone(what === "delete" ? null : what === "copy" ? Number((r.data as { edition?: number }).edition) : edition.id);
  };
  const title = { delete: `Delete ${edition.label}?`, retire: `Take ${edition.label} out of use?`, copy: "Correct it in a new edition" }[what];
  return (
    <Modal title={title} kicker={maker.label} onClose={busy ? () => undefined : onClose} footer={<>
      <button type="button" className={PILL} disabled={busy} onClick={onClose}>{what === "delete" ? "Keep it" : "Go back"}</button>
      {what === "copy" ? <button type="button" className={PILL_MAIN} disabled={busy} onClick={() => void go()}>{busy ? "Starting…" : "Start the new edition"}</button>
        : <button type="button" className={PILL_STOP} disabled={busy} onClick={() => void go()}>{busy ? "One moment…" : what === "delete" ? "Delete the draft" : "Take it out of use"}</button>}</>}>
      <div className="text-[14px] text-cream/90 flex flex-col gap-3">
        {what === "delete" && <p>What was read and every answer given go with it. The book can be uploaded again.</p>}
        {what === "retire" && <p>Nothing new is priced from it. The edition published before it, if there is one, is in use again. This one stays on record, and this cannot be undone.</p>}
        {what === "copy" && <><p>A draft with every row of {edition.label} and the answers it was given. {edition.label} stays in use until the new one is published.</p>
          <label><span className={LABEL}>Edition</span><input className={`${FIELD} w-full`} value={label} maxLength={80} aria-label="Edition" onChange={(x) => setLabel(x.target.value)} /></label></>}
        {error && <p role="alert" style={{ color: "#e89090" }}>{error}</p>}
      </div>
    </Modal>
  );
}
