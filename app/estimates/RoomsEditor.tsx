"use client";

/**
 * The builder's rooms (2026-12-17, item 18 part 1a; §6.23 point 4, §6.24 point 4).
 * Each room: its name, moved up and down, deleted (asked first when it holds
 * amounts); its FINISHES -- style groups with a name, cabinet line, manufacturer
 * (Waypoint may be written), door style and finish; its categories -- one amount
 * or SKU lines, the method switch showing both totals and asking. A line sits
 * under one of its room's finishes and counts toward an offer by its finish's
 * cabinet line, unless set by hand. A one-amount category carries the part that
 * counts (blank: the whole when its finish's line counts).
 *
 * ⚠ A CATALOGUE LINE'S PRICE is the catalogue's, kept with its day; only a
 * Manager changes it (the server refuses anyone else).
 */
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import {
  CABINET_LINES, CATEGORY_KINDS, CATEGORY_LABELS, categoryName, newCategory, newFinish, newLine, newRoom,
  type CabinetLine, type CategoryKind, type EstimateCategory, type EstimateDoc, type EstimateLine, type EstimateRoom,
} from "@/lib/estimateDoc";
import { categoryCents, categoryCentsBy, lineCents, lineEligible, longDate, money, roomCents } from "@/lib/estimateMath";
import { FIELD, LABEL, MoneyInput, QtyInput } from "./inputs";
import { PILL, PILL_ICON, PILL_SMALL, pillToggle } from "@/components/pill";

type Edit = (fn: (d: EstimateDoc) => void) => void;
const ICON_BTN = PILL_ICON;

export function RoomsEditor({ doc, edit, readOnly, manager, eligibleLines }: {
  doc: EstimateDoc; edit: Edit; readOnly: boolean; manager: boolean;
  /** The chosen promotion's cabinet lines, or the default three (Select, J&K, HCI) to show what would count. */
  eligibleLines: CabinetLine[];
}) {
  return (
    <div className="flex flex-col gap-3">
      {doc.rooms.map((room, ri) => (
        <RoomCard key={room.id} room={room} index={ri} count={doc.rooms.length} edit={edit} readOnly={readOnly} manager={manager} eligibleLines={eligibleLines} />
      ))}
      {!readOnly && doc.rooms.length < 30 && (
        <button onClick={() => edit((d) => { d.rooms.push(newRoom(`Room ${d.rooms.length + 1}`)); })}
          className={`${PILL} self-start`}>
          <Plus className="w-3.5 h-3.5" />Add room
        </button>
      )}
    </div>
  );
}

function RoomCard({ room, index, count, edit, readOnly, manager, eligibleLines }: {
  room: EstimateRoom; index: number; count: number; edit: Edit; readOnly: boolean; manager: boolean; eligibleLines: CabinetLine[];
}) {
  const R = (fn: (r: EstimateRoom, d: EstimateDoc) => void) => edit((d) => { const r = d.rooms.find((x) => x.id === room.id); if (r) fn(r, d); });
  const cents = roomCents(room);
  const remove = () => {
    if (cents > 0 && !window.confirm(`${room.name || "This room"} holds ${money(cents)}. Delete it?`)) return;
    edit((d) => { d.rooms = d.rooms.filter((x) => x.id !== room.id); });
  };
  const move = (by: number) => edit((d) => {
    const i = d.rooms.findIndex((x) => x.id === room.id), j = i + by;
    if (i < 0 || j < 0 || j >= d.rooms.length) return;
    [d.rooms[i], d.rooms[j]] = [d.rooms[j], d.rooms[i]];
  });
  const present = new Set(room.categories.map((c) => c.kind));
  return (
    <div className="glass-sage rounded-panel px-4 py-3.5" data-room={room.name}>
      <div className="flex items-center gap-2 mb-3">
        <input value={room.name} disabled={readOnly} aria-label="Room name" maxLength={120}
          onChange={(e) => R((r) => { r.name = e.target.value; })}
          className="font-display text-[19px] text-cream bg-transparent border-b border-transparent focus:border-white/25 outline-none flex-1 min-w-0" />
        <span className="text-[13px] tabular-nums text-cream/85" data-room-total>{money(cents)}</span>
        {!readOnly && (
          <>
            <button className={ICON_BTN} aria-label="Move room up" disabled={index === 0} onClick={() => move(-1)}><ArrowUp className="w-3.5 h-3.5" /></button>
            <button className={ICON_BTN} aria-label="Move room down" disabled={index === count - 1} onClick={() => move(1)}><ArrowDown className="w-3.5 h-3.5" /></button>
            <button className={ICON_BTN} aria-label="Delete room" onClick={remove}><Trash2 className="w-3.5 h-3.5" /></button>
          </>
        )}
      </div>

      {/* Finishes */}
      <p className={LABEL}>Finishes</p>
      <div className="flex flex-col gap-1.5 mb-3">
        {room.finishes.map((f) => {
          const F = (fn: (x: typeof f) => void) => R((r) => { const x = r.finishes.find((y) => y.id === f.id); if (x) fn(x); });
          const used = room.categories.some((c) => c.finish_id === f.id || c.lines.some((l) => l.finish_id === f.id));
          return (
            <div key={f.id} className="grid grid-cols-[1fr_120px_1fr_1fr_1fr_auto] gap-1.5 items-center" data-finish={f.name}>
              <input className={FIELD} value={f.name} disabled={readOnly} placeholder="Perimeter" aria-label="Finish name" maxLength={120} onChange={(e) => F((x) => { x.name = e.target.value; })} />
              <select className={FIELD} value={f.line} disabled={readOnly} aria-label="Cabinet line" onChange={(e) => F((x) => { x.line = e.target.value as CabinetLine; })}>
                {CABINET_LINES.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
              </select>
              <input className={FIELD} value={f.manufacturer} disabled={readOnly} placeholder="Manufacturer" aria-label="Manufacturer" maxLength={120} onChange={(e) => F((x) => { x.manufacturer = e.target.value; })} />
              <input className={FIELD} value={f.door_style} disabled={readOnly} placeholder="Door style" aria-label="Door style" maxLength={120} onChange={(e) => F((x) => { x.door_style = e.target.value; })} />
              <input className={FIELD} value={f.finish} disabled={readOnly} placeholder="Finish" aria-label="Finish" maxLength={120} onChange={(e) => F((x) => { x.finish = e.target.value; })} />
              {!readOnly ? (
                <button className={ICON_BTN} aria-label="Remove finish" onClick={() => {
                  if (used && !window.confirm(`Lines are under ${f.name || "this finish"}. Remove it? They will be under no finish (and count toward no offer by it).`)) return;
                  R((r) => {
                    r.finishes = r.finishes.filter((x) => x.id !== f.id);
                    for (const c of r.categories) { if (c.finish_id === f.id) c.finish_id = null; for (const l of c.lines) if (l.finish_id === f.id) l.finish_id = null; }
                  });
                }}><X className="w-3.5 h-3.5" /></button>
              ) : <span />}
            </div>
          );
        })}
        {!readOnly && room.finishes.length < 20 && (
          <button onClick={() => R((r) => { r.finishes.push(newFinish(r.finishes.length === 0 ? "Cabinets" : "")); })}
            className={`${PILL_SMALL} self-start`}><Plus className="w-3 h-3" />Add finish</button>
        )}
      </div>

      {/* Categories */}
      <div className="flex flex-col gap-2.5">
        {room.categories.map((c) => (
          <CategoryBlock key={c.id} room={room} cat={c} R={R} readOnly={readOnly} manager={manager} eligibleLines={eligibleLines} />
        ))}
      </div>
      {!readOnly && room.categories.length < 12 && (
        <select className={`${FIELD} mt-2.5 text-[11px]`} value="" aria-label="Add a category"
          onChange={(e) => { const k = e.target.value as CategoryKind; if (k) R((r) => { r.categories.push(newCategory(k, r.finishes[0]?.id ?? null)); }); }}>
          <option value="">Add a category…</option>
          {CATEGORY_KINDS.filter((k) => k === "other" || !present.has(k)).map((k) => <option key={k} value={k}>{CATEGORY_LABELS[k]}</option>)}
        </select>
      )}
    </div>
  );
}

function CategoryBlock({ room, cat, R, readOnly, manager, eligibleLines }: {
  room: EstimateRoom; cat: EstimateCategory; R: (fn: (r: EstimateRoom, d: EstimateDoc) => void) => void;
  readOnly: boolean; manager: boolean; eligibleLines: CabinetLine[];
}) {
  const C = (fn: (c: EstimateCategory) => void) => R((r) => { const c = r.categories.find((x) => x.id === cat.id); if (c) fn(c); });
  const L = (id: string, fn: (l: EstimateLine) => void) => C((c) => { const l = c.lines.find((x) => x.id === id); if (l) fn(l); });
  const switchTo = (method: EstimateCategory["method"]) => {
    if (method === cat.method) return;
    const lines = categoryCentsBy(cat, "lines"), amount = categoryCentsBy(cat, "amount");
    if ((lines > 0 || amount > 0) && lines !== amount
        && !window.confirm(`The lines come to ${money(lines)}; the one amount is ${money(amount)}. Count the ${method === "lines" ? "lines" : "one amount"}? Both are kept.`)) return;
    C((c) => { c.method = method; });
  };
  const finishOpts = room.finishes.map((f) => <option key={f.id} value={f.id}>{f.name || "(unnamed)"}</option>);
  const lineOf = (id: string | null) => room.finishes.find((f) => f.id === id)?.line ?? null;
  return (
    <div className="rounded-lg border border-white/8 bg-black/10 px-3 py-2.5" data-category={categoryName(cat)}>
      <div className="flex items-center gap-2 mb-2">
        {cat.kind === "other" ? (
          <input className={`${FIELD} w-[180px]`} value={cat.label} disabled={readOnly} placeholder="Other (name it)" aria-label="Category name" maxLength={120}
            onChange={(e) => C((c) => { c.label = e.target.value; })} />
        ) : <span className="text-[13px] text-cream">{CATEGORY_LABELS[cat.kind]}</span>}
        <div className="flex gap-1 ml-1" role="group" aria-label="Method">
          {(["amount", "lines"] as const).map((m) => (
            <button key={m} disabled={readOnly} onClick={() => switchTo(m)} aria-pressed={cat.method === m}
              className={pillToggle(cat.method === m)}>
              {m === "amount" ? "One amount" : "Lines"}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <span className="text-[12px] tabular-nums text-cream/85">{money(categoryCents(cat))}</span>
        {!readOnly && (
          <button className={ICON_BTN} aria-label="Remove category" onClick={() => {
            const both = categoryCentsBy(cat, "lines") + categoryCentsBy(cat, "amount");
            if (both > 0 && !window.confirm(`Remove ${categoryName(cat)} (${money(categoryCents(cat))})?`)) return;
            R((r) => { r.categories = r.categories.filter((x) => x.id !== cat.id); });
          }}><Trash2 className="w-3.5 h-3.5" /></button>
        )}
      </div>

      {cat.method === "amount" ? (
        <div className="grid grid-cols-[140px_1fr_170px] gap-2 items-end">
          <label><span className={LABEL}>Amount</span>
            <MoneyInput value={cat.amount_cents} disabled={readOnly} aria-label="Amount" className="w-full" onChange={(v) => C((c) => { c.amount_cents = v ?? 0; })} /></label>
          <label><span className={LABEL}>Finish</span>
            <select className={`${FIELD} w-full`} value={cat.finish_id ?? ""} disabled={readOnly} aria-label="Category finish"
              onChange={(e) => C((c) => { c.finish_id = e.target.value || null; })}>
              <option value="">No finish</option>{finishOpts}
            </select></label>
          <label title="Blank: the whole amount when its finish's cabinet line counts toward the offer, else none.">
            <span className={LABEL}>Counts toward the offer</span>
            <MoneyInput value={cat.eligible_cents} blank disabled={readOnly} aria-label="Eligible part" className="w-full"
              placeholder={money(lineOf(cat.finish_id) && eligibleLines.includes(lineOf(cat.finish_id)!) ? cat.amount_cents : 0)}
              onChange={(v) => C((c) => { c.eligible_cents = v === null ? null : Math.min(v, c.amount_cents); })} /></label>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {cat.lines.length > 0 && (
            <div className="grid grid-cols-[110px_96px_1fr_64px_100px_92px_70px_22px] gap-1.5 text-[9px] uppercase tracking-[0.12em] text-cream/40 px-0.5">
              <span>Finish</span><span>Item</span><span>Description</span><span className="text-right">Qty</span><span className="text-right">Unit price</span>
              <span className="text-right">Amount</span><span title="Counts toward the offer">Offer</span><span />
            </div>
          )}
          {cat.lines.map((l) => {
            const fromCatalogue = l.source.kind === "catalogue" ? l.source : null;
            const changed = fromCatalogue && l.unit_cents !== fromCatalogue.price_cents;
            const counts = lineEligible(l, room, eligibleLines);
            return (
              <div key={l.id} className="flex flex-col" data-line={l.item}>
                <div className="grid grid-cols-[110px_96px_1fr_64px_100px_92px_70px_22px] gap-1.5 items-center">
                  <select className={FIELD} value={l.finish_id ?? ""} disabled={readOnly} aria-label="Line finish" onChange={(e) => L(l.id, (x) => { x.finish_id = e.target.value || null; })}>
                    <option value="">No finish</option>{finishOpts}
                  </select>
                  <input className={`${FIELD} font-mono`} value={l.item} disabled={readOnly || !!fromCatalogue} placeholder="SKU" aria-label="Item" maxLength={120}
                    onChange={(e) => L(l.id, (x) => { x.item = e.target.value; })} />
                  <input className={FIELD} value={l.description} disabled={readOnly} placeholder="Description" aria-label="Description" maxLength={500}
                    onChange={(e) => L(l.id, (x) => { x.description = e.target.value; })} />
                  <QtyInput value={l.qty_h} disabled={readOnly} aria-label="Quantity" onChange={(v) => L(l.id, (x) => { x.qty_h = v; })} />
                  <MoneyInput value={l.unit_cents} disabled={readOnly || (!!fromCatalogue && !manager)} aria-label="Unit price"
                    title={fromCatalogue && !manager ? "The catalogue's price: only a Manager changes it." : undefined}
                    onChange={(v) => L(l.id, (x) => { x.unit_cents = v ?? 0; })} />
                  <span className="text-right tabular-nums text-[12px] text-cream/85">{money(lineCents(l))}</span>
                  <select className={`${FIELD} text-[10px]`} value={l.eligible === null ? "auto" : l.eligible ? "yes" : "no"} disabled={readOnly} aria-label="Counts toward the offer"
                    title={l.eligible === null ? `By its finish: ${counts ? "counts" : "does not count"}` : "Set by hand"}
                    onChange={(e) => L(l.id, (x) => { x.eligible = e.target.value === "auto" ? null : e.target.value === "yes"; })}>
                    <option value="auto">{counts && l.eligible === null ? "Auto ✓" : l.eligible === null ? "Auto ✗" : "Auto"}</option>
                    <option value="yes">Yes</option><option value="no">No</option>
                  </select>
                  {!readOnly ? <button className={ICON_BTN} aria-label="Remove line" onClick={() => C((c) => { c.lines = c.lines.filter((x) => x.id !== l.id); })}><X className="w-3.5 h-3.5" /></button> : <span />}
                </div>
                {fromCatalogue && (
                  <span className="text-[10px] text-cream/45 pl-[118px] mt-0.5">
                    Catalogue {money(fromCatalogue.price_cents)} on {longDate(fromCatalogue.taken_on)}{changed ? " — price changed by a Manager" : ""}
                  </span>
                )}
              </div>
            );
          })}
          {!readOnly && cat.lines.length < 200 && (
            <button onClick={() => C((c) => { c.lines.push(newLine(c.lines[c.lines.length - 1]?.finish_id ?? room.finishes[0]?.id ?? null)); })}
              className={`${PILL_SMALL} self-start mt-1`}><Plus className="w-3 h-3" />Add line</button>
          )}
        </div>
      )}
    </div>
  );
}
