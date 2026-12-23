"use client";

/**
 * Manufacturers & Spec Books (2026-12-22, item 22, Import A; SESSION-HANDOFF-2026-11-06.md
 * §6.40 and §6.41 B; the agreed screen, "Catalog"). The manufacturers on the left; the one
 * chosen on the right, its pricing first, then its books.
 *
 * ⚠ NOTHING ON AN ESTIMATE CHANGES FROM HERE YET: Import B prices from it, and the page
 * says so. What does reach an estimate now: a manufacturer added is in its list, and in the
 * offers' choices.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PILL, PILL_MAIN, PILL_SMALL, PILL_STOP_ASK } from "@/components/pill";
import { multiplierText, percentOf } from "@/lib/catalogPricing";
import type { Edition, Manufacturer, Overview } from "@/lib/specBooks/server";
import { arizonaToday } from "@/lib/estimateMath";
import { FIELD, LABEL, Modal } from "@/app/estimates/ui";
import { BooksCard, type Opened } from "./BooksCard";
import { PricingCard } from "./PricingCard";
import { UploadDialog } from "./UploadDialog";
import { ask, num } from "./api";

export function SpecBooksClient() {
  const [all, setAll] = useState<Overview | null>(null), [error, setError] = useState<string | null>(null), [key, setKey] = useState<string | null>(null);
  const [chosen, setChosen] = useState<number | null>(null), [opened, setOpened] = useState<Opened | null>(null), [openError, setOpenError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false), [renaming, setRenaming] = useState(false), [upload, setUpload] = useState<{ book: number | null } | null>(null);
  const today = arizonaToday(), asked = useRef(0), [version, setVersion] = useState(0);

  const load = useCallback(async (): Promise<Overview | null> => {
    const r = await ask<Overview>("");
    if (!r.ok) { setError(r.refusal.message); return null; }
    setError(null); setAll(r.data); setVersion((v) => v + 1);
    return r.data;
  }, []);
  /** The edition shown: the one asked for, a draft in hand, or the one in use. */
  const pick = (o: Overview, maker: string): number | null => {
    const books = o.books.filter((b) => b.manufacturer === maker), mine = o.editions.filter((e) => books.some((b) => b.id === e.book_id));
    return (mine.find((e) => e.status === "draft") ?? mine.find((e) => books.some((b) => b.current === e.id)) ?? mine[0])?.id ?? null;
  };
  const open = useCallback(async (id: number | null) => {
    const n = ++asked.current;
    setChosen(id); setOpenError(null);
    if (id === null) { setOpened(null); return; }
    const r = await ask<Opened>(`/editions/${id}`);
    if (n !== asked.current) return;   // another was chosen since
    if (r.ok) setOpened(r.data); else setOpenError(r.refusal.message);
  }, []);
  useEffect(() => { void load().then((o) => { if (!o) return; const k = o.manufacturers[0]?.key ?? null; setKey(k); if (k) void open(pick(o, k)); }); }, [load, open]);

  const maker = all?.manufacturers.find((m) => m.key === key) ?? null;
  const books = useMemo(() => all?.books.filter((b) => b.manufacturer === key) ?? [], [all, key]);
  const editions = useMemo(() => all?.editions.filter((e) => books.some((b) => b.id === e.book_id)) ?? [], [all, books]);
  const choose = (m: Manufacturer) => { if (!all) return; setKey(m.key); void open(pick(all, m.key)); };
  /** After a change: the lists again, and the edition shown (`to`: another; null: whichever comes first). */
  const changed = async (to?: number | null) => { const o = await load(); if (!o || !key) return; await open(to === undefined ? chosen : to ?? pick(o, key)); };
  const labels = useCallback((t: string) => opened?.tables.find((x) => x.key === t)?.groups.map((g) => g.label) ?? [], [opened]);
  const shownItems = opened && chosen === opened.edition.id ? opened.items : null;
  return (
    <>
      <PageHeader eyebrow="Admin" title="Manufacturers" accent="& Spec Books" whole right={<button type="button" className={PILL_MAIN} onClick={() => setAdding(true)}><Plus className="w-3.5 h-3.5" />Add a manufacturer</button>} />
      <div className="px-6 lg:px-8 pb-12">
        {error && <div className="glass rounded-brand px-4 py-2.5 text-[13px] mb-3" role="alert" style={{ color: "#e89090" }}>{error}</div>}
        {!all && !error && <p className="text-[13px] text-cream/60">Loading…</p>}
        {all && (
          <div className="grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)] gap-4 items-start">
            <nav aria-label="Manufacturers" className="glass-sage rounded-panel p-2 flex lg:flex-col gap-1 overflow-x-auto lg:sticky lg:top-4" data-manufacturers>
              {all.manufacturers.map((m) => {
                const bs = all.books.filter((b) => b.manufacturer === m.key), es = all.editions.filter((e) => bs.some((b) => b.id === e.book_id));
                return (
                  <button key={m.key} type="button" aria-current={m.key === key ? "page" : undefined} onClick={() => choose(m)}
                    className={`shrink-0 w-[210px] lg:w-full text-left rounded-lg px-3 py-2.5 border ${m.key === key ? "bg-white/10 border-cream/25" : "border-transparent hover:bg-white/6"}`}>
                    <span className="block text-[14px] font-medium text-cream">{m.label}</span>
                    <span className="block text-[12px] text-cream/60">{m.pricing ? `${multiplierText(m.pricing.multiplier_e4)} × list, ${percentOf(m.pricing.markup_bp)}% markup` : "No pricing yet"}</span>
                    <Books editions={es} current={bs.map((b) => b.current)} off={!m.active} />
                  </button>
                );
              })}
            </nav>
            {maker && (
              <div className="flex flex-col gap-4 min-w-0">
                <p className="text-[13px] text-cream/70">Estimates do not take prices from here yet. They will when a design can be imported from 2020.</p>
                {!maker.built_in && (
                  <div className="flex flex-wrap items-center gap-2 text-[13px] text-cream/75" data-added>
                    <span className="flex-1">{maker.active ? `${maker.label} is on the Manufacturer list of an estimate, and in the promotions’ choices.` : `${maker.label} is off the Manufacturer list. Estimates that have it keep it.`}</span>
                    <button type="button" className={PILL_SMALL} onClick={() => setRenaming(true)}><Pencil className="w-3 h-3" />Rename</button>
                    <OnList maker={maker} onDone={() => void load()} onError={setError} />
                  </div>
                )}
                <PricingCard maker={maker} items={shownItems} labels={labels} bookName={opened?.edition.label ?? null} onSaved={() => void load()} />
                <BooksCard key={maker.key} maker={maker} books={books} editions={editions} today={today} chosen={chosen} opened={opened} openError={openError} version={version}
                  onChoose={(id) => void open(id)} onChanged={changed} onUpload={(book) => setUpload({ book })} />
              </div>
            )}
          </div>
        )}
      </div>
      {adding && <NameDialog title="Add a manufacturer" label="" button="Add manufacturer" note="It is on the Manufacturer list of an estimate and in the promotions’ choices at once. Then set its pricing and upload its book."
        send={async (label) => { const r = await ask<{ key: string }>("", "POST", { label }); if (!r.ok) return r.refusal.message; const o = await load(); setAdding(false); if (o) { setKey(r.data.key); void open(null); } return null; }} onClose={() => setAdding(false)} />}
      {renaming && maker && <NameDialog title={`Rename ${maker.label}`} label={maker.label} button="Save the name" note="Drafts take the new name when they are next saved. An estimate already sent keeps the name it was sent with."
        send={async (label) => { const r = await ask(`/${maker.key}`, "PATCH", { label, active: maker.active }); if (!r.ok) return r.refusal.message; await load(); setRenaming(false); return null; }} onClose={() => setRenaming(false)} />}
      {upload && maker && <UploadDialog maker={maker} books={books} bookId={upload.book} onClose={() => setUpload(null)} onKept={(id) => { setUpload(null); void changed(id); }} />}
    </>
  );
}

/** Where a manufacturer's books stand, in one line of the list. */
function Books({ editions, current, off }: { editions: Edition[]; current: (number | null)[]; off: boolean }) {
  const draft = editions.find((e) => e.status === "draft"), now = editions.find((e) => current.includes(e.id));
  const text = off ? "Off the list" : draft ? `${draft.label}: ${draft.review ? `${num(draft.review)} to review` : "ready to publish"}` : now ? `${now.label} in use` : editions.some((e) => e.status === "published") ? "In use later" : "No spec book";
  return <span className="block text-[12px]" style={{ color: off ? "#f0b496" : draft ? "#e8b56a" : now ? "#a0cc7a" : "rgba(240,236,228,0.55)" }}>{text}</span>;
}
function OnList({ maker, onDone, onError }: { maker: Manufacturer; onDone: () => void; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); const r = await ask(`/${maker.key}`, "PATCH", { label: maker.label, active: !maker.active }); setBusy(false); if (r.ok) onDone(); else onError(r.refusal.message); };
  return <button type="button" className={maker.active ? PILL_STOP_ASK : PILL_SMALL} disabled={busy} onClick={() => void go()}>{maker.active ? "Take off the list" : "Put back on the list"}</button>;
}
function NameDialog({ title, label, button, note, send, onClose }: { title: string; label: string; button: string; note: string; send: (label: string) => Promise<string | null>; onClose: () => void }) {
  const [name, setName] = useState(label), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const go = async () => { if (!name.trim()) { setError("Enter the manufacturer's name."); return; } setBusy(true); setError(null); const e = await send(name.trim()); if (e) { setBusy(false); setError(e); } };
  return (
    <Modal title={title} onClose={busy ? () => undefined : onClose} footer={<><button type="button" className={PILL} disabled={busy} onClick={onClose}>Cancel</button><button type="button" className={PILL_MAIN} disabled={busy} onClick={() => void go()}>{busy ? "Saving…" : button}</button></>}>
      <form onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <label><span className={LABEL}>Name</span><input autoFocus className={`${FIELD} w-full`} value={name} maxLength={80} placeholder="Fabuwood Cabinetry" aria-label="Name" onChange={(e) => setName(e.target.value)} /></label>
      </form>
      <p className="text-[12.5px] text-cream/60 mt-2">{note}</p>
      {error && <p className="text-[13px] mt-2" role="alert" style={{ color: "#e89090" }}>{error}</p>}
    </Modal>
  );
}
