"use client";

/**
 * Rooms, finishes and categories (2026-12-17, item 18; part 1a, reworked for
 * part 1b -- SESSION-HANDOFF-2026-11-06.md §6.28 points 2 and 3; the mockup's
 * pages 3-6).
 *
 *   - Add room: an EMPTY room -- its name blank, no finishes, no categories --
 *     open. Rooms and categories fold, each showing its total folded ("8 lines ·
 *     $12,485.00"). Only the room being edited need be open.
 *   - A finish is four dropdowns -- Applies to, Manufacturer, Door style, Finish
 *     -- each taking a typed value as "Other" in the same field; added through
 *     "Add a finish", edited in the room's row. Door styles and finishes are
 *     suggested by manufacturer (/api/estimates/options). Waypoint is chosen and
 *     shown here as Waypoint; the customer reads Select Cabinets.
 *   - Add category: Cabinets, Hardware, Molding & trim, Panels & fillers,
 *     Accessories, Other (named in place). One amount or Lines, both kept. With
 *     two or more finishes in a room, the lines show a Finish column.
 *   - ⚠ ONE AMOUNT, WITH ITEMS (2026-12-18, §6.31 point 2): a one-amount
 *     category may list its items -- SKU, description, quantity (and finish) --
 *     printed without a price in every view; its one amount is its only figure.
 *     Its items ARE its lines: switching to Lines prices them again.
 *   - ⚠ (1d) HOW MANY, in each group beside its amount and finish, the room's sum
 *     printed in every format (RoomQuantities; §6.43 point 1), and A
 *     DISCOUNT ON ONE GROUP, a Manager's (GroupDiscounts; §6.41 A). An EMPTY row
 *     is counted by nothing (lib/estimateDoc filledLines): the "2 items" beside
 *     one cabinet, found 2026-12-21.
 *   - What counts toward an offer (a one-amount category's part, a line's own
 *     setting), and decorative doors, are folded under More options.
 *
 * ⚠ A CATALOGUE LINE'S PRICE is the catalogue's, kept with its day; only a
 * Manager changes it (the server refuses anyone else). A 2020 line's is the same.
 *
 * ⚠ A 2020 DESIGN'S LINES (2026-12-23, §6.46) keep 2020's OWN NUMBERS, and each opens to
 * what is under it -- every modification with its number, quantity, list price and price, all
 * INSIDE the line's one price -- and closes again; a group's all open or close together
 * (Garrett: "collapse all modifications for a clean overview, then expand individual
 * cabinets when checking details against 2020").
 */
import { createContext, useContext, useState } from "react";
import { AlertTriangle, ChevronDown, FileUp, Home, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  CATEGORY_KINDS, CATEGORY_LABELS, categoryName, filledLines, newCategory, newFinish, newLine, newRoom,
  type CategoryKind, type DesignSource, type EstimateCategory, type EstimateDoc, type EstimateFinish, type EstimateLine, type EstimateRoom, type PriceReview,
} from "@/lib/estimateDoc";
import { APPLIES_TO, MAKERS, makerName, type AddedMaker, type Maker } from "@/lib/estimateMakers";
import { categoryCents, categoryCentsBy, lineCents, longDate, money, qtyText, roomCents, unitText, unitUneven } from "@/lib/estimateMath";
import { PILL, PILL_ICON, PILL_MAIN, PILL_SMALL, pillToggle } from "@/components/pill";
import { GroupDiscounts } from "./GroupDiscounts";
import { MoneyInput, QtyInput } from "./inputs";
import { DoorNumber, GroupNumbers, RoomReads, foldedNumbers } from "./RoomQuantities";
import { Card, Combo, FIELD, KICKER, LABEL, Modal } from "./ui";

type Edit = (fn: (d: EstimateDoc) => void) => void;
/** What each manufacturer's dropdowns suggest, and the manufacturers added on Manufacturers & Spec Books (Import A). */
export type MakerOptions = { by: Record<string, { door_styles: string[]; finishes: string[]; from: string }>; added: AddedMaker[] };

const MAKER_CHOICES = MAKERS.filter((m) => m.key !== "other").map((m) => m.label);
const makerText = (f: Pick<EstimateFinish, "maker" | "maker_other">) => (f.maker === "other" ? f.maker_other : makerName(f.maker, f.maker_other));
/** ⚠ An added one's name goes in the document with its key (lib/estimateMakers). */
const fromMakerText = (t: string, added: readonly AddedMaker[]): { maker: Maker | ""; maker_other: string } => {
  const a = added.find((x) => x.label === t);
  if (a) return { maker: a.key, maker_other: a.label };
  const m = MAKERS.find((x) => x.key !== "other" && x.label === t);
  return m ? { maker: m.key, maker_other: "" } : t ? { maker: "other", maker_other: t.slice(0, 120) } : { maker: "other", maker_other: "" };
};
// ⚠ The rows of finishes, lines and items are laid out by the WIDTH OF THEIR OWN CARD (app/globals.css, .est-row): a room of two
// finishes ran past its card, under the summary, at 1280 px and in Split view (1d, §6.38 point 7).
const finishLabel = (f: EstimateFinish, i: number) => f.applies_to.trim() || makerText(f) || `Finish ${i + 1}`;

/** A room, and a category in it, to open: what a Before-sending item is about (`n` counts the asks). */
export interface Reveal { room: string; category: string | null; n: number }
const withOne = (s: Set<string>, id: string): Set<string> => (s.has(id) ? s : new Set(s).add(id));

/** ⚠ What is said on a line beside its price (§6.47): that it has no cost yet, and that a Manager is to look at it. */
const LineNotes = createContext<{ costs: Readonly<Record<string, number | null>>; reviewed: ReadonlyMap<string, PriceReview>; onReviewed: (id: string) => void }>({ costs: {}, reviewed: new Map(), onReviewed: () => {} });

export function RoomsEditor({ costs, ...props }: RoomsProps & { costs: Readonly<Record<string, number | null>> }) {
  const { doc, edit } = props;
  const onReviewed = (id: string) => edit((d) => { d.reviews = (d.reviews ?? []).filter((r) => r.id !== id); if (d.reviews.length === 0) delete d.reviews; });
  return <LineNotes.Provider value={{ costs, reviewed: new Map((doc.reviews ?? []).map((r) => [r.id, r])), onReviewed }}><Rooms {...props} /></LineNotes.Provider>;
}
type RoomsProps = { doc: EstimateDoc; edit: Edit; readOnly: boolean; manager: boolean; options: MakerOptions | null; onNotes: () => void; onImport: () => void; reveal: Reveal | null };
function Rooms({ doc, edit, readOnly, manager, options, onNotes, onImport, reveal }: RoomsProps) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(doc.rooms.length === 1 ? [doc.rooms[0].id] : []));
  // A new ask opens its room (and, below, its category): a field inside a folded one is not on the page to go to.
  const [asked, setAsked] = useState(0);
  if (reveal && reveal.n !== asked) { setAsked(reveal.n); setOpen((s) => withOne(s, reveal.room)); }
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const addRoom = () => {
    const r = newRoom("");
    edit((d) => { d.rooms.push(r); });
    setOpen(new Set([r.id]));
  };
  if (doc.rooms.length === 0) {
    return (
      <Card title="Rooms" right={<span className="text-[12.5px] text-cream/60">0 rooms</span>} testid="rooms">
        <div className="flex flex-col items-center py-6 gap-3" data-rooms-empty>
          <svg width="96" height="64" viewBox="0 0 96 64" fill="none" stroke="rgba(240,236,228,0.75)" strokeWidth="1.5" aria-hidden="true">
            <rect x="6" y="4" width="22" height="20" rx="2" /><rect x="68" y="4" width="22" height="20" rx="2" /><path d="M48 8v14M41 15h14" stroke="#b8826a" strokeWidth="2" />
            <path d="M2 34h92" /><rect x="6" y="36" width="84" height="24" rx="1" /><path d="M34 36v24M62 36v24M20 46h6M46 46h6M74 46h6" />
          </svg>
          <p className="text-[13.5px] text-cream/75">Import a design from 2020, or add the first room to start pricing.</p>
          {!readOnly && <div className="flex flex-wrap justify-center gap-2"><button type="button" className={PILL_MAIN} data-action="import-design" onClick={onImport}><FileUp className="w-3.5 h-3.5" />Import 2020 design</button>
            <button type="button" className={`${PILL} min-h-[34px]`} onClick={addRoom}><Plus className="w-3.5 h-3.5" />Add room</button></div>}
        </div>
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-3" data-rooms>
      {doc.rooms.map((room, ri) => (
        <RoomCard key={room.id} room={room} index={ri} open={open.has(room.id)} onToggle={() => toggle(room.id)} edit={edit} readOnly={readOnly} manager={manager} options={options}
          reveal={reveal?.room === room.id ? reveal : null} />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {!readOnly && doc.rooms.length < 30 && <button type="button" className={`${PILL} min-h-[34px]`} onClick={addRoom}><Plus className="w-3.5 h-3.5" />Add room</button>}
        {!readOnly && <button type="button" className={PILL_MAIN} data-action="import-design" onClick={onImport}><FileUp className="w-3.5 h-3.5" />Import 2020 design</button>}
        <span className="flex-1" />
        <button type="button" className={PILL} onClick={onNotes}>Notes, scope & history</button>
      </div>
    </div>
  );
}

function RoomCard({ room, index, open, onToggle, edit, readOnly, manager, options, reveal }: {
  room: EstimateRoom; index: number; open: boolean; onToggle: () => void; edit: Edit; readOnly: boolean; manager: boolean; options: MakerOptions | null; reveal: Reveal | null;
}) {
  const R = (fn: (r: EstimateRoom) => void) => edit((d) => { const r = d.rooms.find((x) => x.id === room.id); if (r) fn(r); });
  const cents = roomCents(room);
  const [openCats, setOpenCats] = useState<Set<string>>(new Set());
  const [asked, setAsked] = useState(0);
  if (reveal && reveal.n !== asked) { const c = reveal.category; setAsked(reveal.n); if (c) setOpenCats((s) => withOne(s, c)); }
  const [adding, setAdding] = useState<"finish" | "category" | null>(null);
  const [naming, setNaming] = useState(false);
  const toggleCat = (id: string) => setOpenCats((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const remove = () => {
    if (cents !== 0 && !window.confirm(`${room.name || `Room ${index + 1}`} holds ${money(cents)}. Delete it?`)) return;
    edit((d) => { d.rooms = d.rooms.filter((x) => x.id !== room.id); });
  };
  const addCategory = (kind: CategoryKind, label = "") => {
    const c = newCategory(kind, label);
    R((r) => { r.categories.push(c); });
    setOpenCats(new Set([c.id]));
    setAdding(null);
    setNaming(false);
  };

  if (!open) {
    return (
      <section className="glass-sage rounded-panel px-5 py-3.5 flex items-center gap-3 cursor-pointer" onClick={onToggle} role="button" aria-expanded={false}
        data-room={room.name || `Room ${index + 1}`} data-folded>
        <Home className="w-4 h-4 text-cream/65" />
        <span className={`text-[15px] font-medium flex-1 truncate ${room.name ? "text-cream" : "text-cream/50"}`}>{room.name || `Room ${index + 1} (unnamed)`}</span>
        <span className="text-[13px] tabular-nums text-cream/75">{money(cents)}</span>
        <ChevronDown className="w-4 h-4 text-cream/55" />
      </section>
    );
  }
  const two = room.finishes.length >= 2;
  return (
    <section className="glass-sage rounded-panel px-5 py-4" data-room={room.name || `Room ${index + 1}`} data-panel={`room.${room.id}`}>
      <div className="flex items-center gap-2.5 mb-3">
        <input value={room.name} disabled={readOnly} aria-label="Room name" maxLength={120} placeholder="Enter room name" data-field={`room.${room.id}`}
          onChange={(e) => { const v = e.target.value; R((r) => { r.name = v; }); }}
          className="font-display text-[24px] text-cream bg-transparent border-b border-transparent focus:border-white/25 outline-none flex-1 min-w-0 placeholder:text-cream/35" />
        <span className="text-[16px] font-medium tabular-nums text-cream" data-room-total>{money(cents)}</span>
        {!readOnly && <button type="button" className={PILL_ICON} aria-label="Delete room" onClick={remove}><Trash2 className="w-3.5 h-3.5" /></button>}
        <button type="button" className={PILL_ICON} aria-label="Fold the room" onClick={onToggle}><ChevronDown className="w-3.5 h-3.5 rotate-180" /></button>
      </div>

      {/* Finishes: four dropdowns each, edited in the row. */}
      {room.finishes.length > 0 && (
        <div className="est-rows flex flex-col gap-2 mb-2">
          <div className="est-row est-finish est-head">
            {["Applies to", "Manufacturer", "Door style", "Finish"].map((h) => <span key={h} className={KICKER}>{h}</span>)}<span />
          </div>
          {room.finishes.map((f) => <FinishRow key={f.id} room={room} f={f} R={R} readOnly={readOnly} manager={manager} options={options} />)}
        </div>
      )}
      {!readOnly && room.finishes.length < 20 && (
        <button type="button" className={`${PILL_SMALL} mb-3`} onClick={() => setAdding("finish")}><Plus className="w-3 h-3" />{room.finishes.length ? "Add finish" : "Add a finish"}</button>
      )}

      <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-display text-[19px] text-cream">Categories</span>
          <span className="text-[12px] text-cream/55">{room.categories.length} categor{room.categories.length === 1 ? "y" : "ies"}</span>
        </div>
        {room.categories.map((c) => (
          <CategoryBlock key={c.id} room={room} cat={c} R={R} open={openCats.has(c.id)} onToggle={() => toggleCat(c.id)} readOnly={readOnly} manager={manager} two={two} />
        ))}
        {!readOnly && room.categories.length < 12 && (
          <div className="relative">
            <button type="button" className={PILL} aria-expanded={adding === "category"} onClick={() => setAdding(adding === "category" ? null : "category")}>
              <Plus className="w-3.5 h-3.5" />Add category<ChevronDown className="w-3.5 h-3.5" />
            </button>
            {adding === "category" && (
              <div className="absolute z-30 mt-1 w-[230px] rounded-xl border border-white/14 bg-[#22302c] shadow-2xl py-1" role="menu">
                {CATEGORY_KINDS.filter((k) => k !== "other").map((k) => (
                  <button key={k} type="button" role="menuitem" onClick={() => addCategory(k)} className="w-full text-left px-3 py-1.5 text-[13px] text-cream/85 hover:bg-white/8">{CATEGORY_LABELS[k]}</button>
                ))}
                {!naming ? (
                  <button type="button" role="menuitem" onClick={() => setNaming(true)} className="w-full flex items-center justify-between text-left px-3 py-1.5 text-[13px] text-cream/85 hover:bg-white/8 border-t border-white/10 mt-1">
                    Other <Pencil className="w-3.5 h-3.5 text-cream/55" />
                  </button>
                ) : (
                  <form className="px-2 py-1.5 border-t border-white/10 mt-1 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get("name"); addCategory("other", String(v ?? "").trim().slice(0, 120)); }}>
                    <input name="name" autoFocus className={`${FIELD} flex-1 min-w-0`} placeholder="Name it" maxLength={120} aria-label="Other category name" />
                    <button type="submit" className={PILL_SMALL}>Add</button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <RoomReads room={room} R={R} readOnly={readOnly} />
      {adding === "finish" && <FinishModal room={room} index={index} options={options} onClose={() => setAdding(null)}
        onAdd={(f) => { R((r) => { r.finishes.push(f); }); setAdding(null); }} />}
    </section>
  );
}

function FinishFields({ f, set, options, disabled }: { f: EstimateFinish; set: (p: Partial<EstimateFinish>) => void; options: MakerOptions | null; disabled: boolean }) {
  const o = f.maker && options ? options.by[f.maker] : null, added = options?.added ?? [];
  // One of this finish's own not on the list (taken off it since) still shows as chosen, not as typed.
  const own = f.maker !== "other" && makerText(f) && !MAKER_CHOICES.includes(makerText(f)) && !added.some((a) => a.label === makerText(f)) ? [makerText(f)] : [];
  return {
    applies: <Combo label="Applies to" value={f.applies_to} choices={APPLIES_TO} disabled={disabled} placeholder="Applies to" onChange={(v) => set({ applies_to: v.slice(0, 120) })} />,
    maker: <Combo label="Manufacturer" value={makerText(f)} choices={[...MAKER_CHOICES, ...added.map((a) => a.label), ...own]} disabled={disabled} placeholder="Choose manufacturer"
      onChange={(v) => { if (!own.includes(v)) set(fromMakerText(v, added)); }} />,
    door: <Combo label="Door style" value={f.door_style} choices={o?.door_styles ?? []} disabled={disabled} placeholder="Choose door style" onChange={(v) => set({ door_style: v.slice(0, 120) })} />,
    finish: <Combo label="Finish" value={f.finish} choices={o?.finishes ?? []} disabled={disabled} placeholder="Choose finish" onChange={(v) => set({ finish: v.slice(0, 120) })} />,
  };
}

function FinishRow({ room, f, R, readOnly, manager, options }: { room: EstimateRoom; f: EstimateFinish; R: (fn: (r: EstimateRoom) => void) => void; readOnly: boolean; manager: boolean; options: MakerOptions | null }) {
  const set = (p: Partial<EstimateFinish>) => R((r) => { const x = r.finishes.find((y) => y.id === f.id); if (x) Object.assign(x, p); });
  const used = room.categories.some((c) => c.finish_id === f.id || c.lines.some((l) => l.finish_id === f.id));
  // A discount for this door style goes with it: a Manager's to take off.
  const discounted = room.categories.some((c) => c.discounts.some((g) => g.finish_id === f.id));
  const parts = FinishFields({ f, set, options, disabled: readOnly });
  return (
    <div className="est-row est-finish" data-finish={f.applies_to || f.id} data-field={`finish.${f.id}`}>
      {parts.applies}{parts.maker}{parts.door}{parts.finish}
      {!readOnly ? (
        <button type="button" className={PILL_ICON} aria-label="Remove finish" disabled={discounted && !manager}
          title={discounted && !manager ? "It has a discount: only an Estimates Manager can remove it." : undefined} onClick={() => {
          if ((used || discounted) && !window.confirm(`${used ? `Lines are under ${f.applies_to || "this finish"}. ` : ""}${discounted ? "Its discount goes with it. " : ""}Remove it?${used ? " They will be under no finish." : ""}`)) return;
          R((r) => {
            r.finishes = r.finishes.filter((x) => x.id !== f.id);
            for (const c of r.categories) { c.discounts = c.discounts.filter((g) => g.finish_id !== f.id); if (c.finish_id === f.id) c.finish_id = null; for (const l of c.lines) if (l.finish_id === f.id) l.finish_id = null; }
          });
        }}><X className="w-3.5 h-3.5" /></button>
      ) : <span />}
    </div>
  );
}

/**
 * A 2020 line opened: itself and everything numbered under it, as 2020 has them -- each its
 * number, quantity, LIST price and what the customer pays of it. ⚠ They add up to the line's
 * one price; none is charged beside it. Dealer cost is the Managers' card, not here.
 */
function DesignParts({ line: l, source: s }: { line: EstimateLine; source: DesignSource }) {
  // (Its own row is the line's price less what is under it: the rows add up to it, to the cent.)
  const under = l.mods.reduce((t, m) => t + m.cents * s.qty, 0), own = (s.amount_cents ?? s.unit_cents * s.qty) - under;
  const row = (no: string, code: string, words: string, qty: number, list: number, cents: number, under: boolean) => (
    <tr key={no} className="border-t border-white/8 align-top text-cream/80" data-part={no}>
      <td className="py-1 pr-2 text-cream/60 whitespace-nowrap">{no}</td>
      <td className="py-1 pr-2"><div className={`flex gap-1 ${under ? "pl-2" : ""}`}>{under && <span className="text-cream/50" aria-hidden="true">↳</span>}<span><span className="text-cream font-medium break-all">{code}</span> {words}</span></div></td>
      <td className="py-1 px-2 text-right">{qty}</td><td className="py-1 px-2 text-right whitespace-nowrap">{money(list)}</td><td className="py-1 pl-2 text-right whitespace-nowrap text-cream">{money(cents)}</td>
    </tr>
  );
  return (
    <div className="mt-1.5 mb-1 rounded-lg border border-white/10 bg-black/15 px-3 py-1.5 overflow-x-auto" data-parts={s.no}>
      <table className="w-full min-w-[420px] text-[12.5px] tabular-nums">
        <thead><tr className="text-[11px] text-cream/55"><th className="text-left font-medium py-1 w-[44px]">#</th><th className="text-left font-medium py-1">In 2020</th><th className="text-right font-medium py-1 px-2">Qty</th><th className="text-right font-medium py-1 px-2">List</th><th className="text-right font-medium py-1 pl-2">Price</th></tr></thead>
        <tbody>{row(s.no, l.item, [l.description, s.size].filter(Boolean).join(", "), s.qty, s.list_cents, own, false)}{l.mods.map((m) => row(m.no, m.code, m.words, m.qty, m.list_cents, m.cents * s.qty, true))}</tbody>
      </table>
      {l.qty_h !== s.qty * 100 && <p className="text-[12px] text-cream/65 py-1 border-t border-white/8">2020 has {s.qty}: the quantity was changed here to {qtyText(l.qty_h)}.</p>}
      {s.note && <p className="text-[12px] text-cream/65 py-1 border-t border-white/8">2020 note: {s.note} (never printed)</p>}
    </div>
  );
}

function FinishModal({ room, index, options, onClose, onAdd }: { room: EstimateRoom; index: number; options: MakerOptions | null; onClose: () => void; onAdd: (f: EstimateFinish) => void }) {
  const [f, setF] = useState<EstimateFinish>(() => newFinish(room.finishes.length === 0 ? "Main cabinets" : ""));
  const parts = FinishFields({ f, set: (p) => setF((x) => ({ ...x, ...p })), options, disabled: false });
  const ready = !!(f.applies_to.trim() && f.maker && (f.maker !== "other" || f.maker_other.trim()));
  return (
    <Modal title="Add a finish" kicker={`${room.name || `Room ${index + 1}`}  /  Cabinets`} onClose={onClose} footer={
      <>
        <button type="button" className={PILL} onClick={onClose}>Cancel</button>
        <button type="button" className={PILL_MAIN} disabled={!ready} onClick={() => onAdd(f)}>Add finish</button>
      </>
    }>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <label><span className={LABEL}>Applies to</span>{parts.applies}</label>
        <label><span className={LABEL}>Door style</span>{parts.door}</label>
        <label><span className={LABEL}>Manufacturer</span>{parts.maker}</label>
        <label><span className={LABEL}>Finish</span>{parts.finish}</label>
      </div>
      {f.maker && options?.by[f.maker]?.from === "estimates" && <p className="text-[11.5px] text-cream/50 mt-2">Door styles and finishes suggested from earlier estimates for this manufacturer.</p>}
    </Modal>
  );
}

function CategoryBlock({ room, cat, R, open, onToggle, readOnly, manager, two }: {
  room: EstimateRoom; cat: EstimateCategory; R: (fn: (r: EstimateRoom) => void) => void; open: boolean; onToggle: () => void;
  readOnly: boolean; manager: boolean; two: boolean;
}) {
  const C = (fn: (c: EstimateCategory) => void) => R((r) => { const c = r.categories.find((x) => x.id === cat.id); if (c) fn(c); });
  const L = (id: string, fn: (l: EstimateLine) => void) => C((c) => { const l = c.lines.find((x) => x.id === id); if (l) fn(l); });
  const [more, setMore] = useState(false), { costs, reviewed, onReviewed } = useContext(LineNotes);
  // The 2020 lines of the group, and those open to what is under them.
  const drawn = cat.lines.filter((l) => l.source.kind === "design"), numbered = drawn.length > 0, holders = drawn.filter((l) => l.mods.length > 0);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const flip = (id: string) => setShown((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  // ⚠ One amount in place of 2020 lines changes every price in the group: a Manager's (§6.47).
  const locked = numbered && !manager;
  const allShown = holders.length > 0 && holders.every((l) => shown.has(l.id));
  const total = categoryCents(cat);
  const switchTo = (method: EstimateCategory["method"]) => {
    if (method === cat.method || locked) return;
    const lines = categoryCentsBy(cat, "lines"), amount = categoryCentsBy(cat, "amount");
    if ((lines > 0 || amount > 0) && lines !== amount && !window.confirm(method === "amount"
      ? `Count the one amount (${money(amount)}) instead of the lines (${money(lines)})? The lines stay as its items — quantities printed, their prices kept but not shown.`
      : `Count the lines (${money(lines)}) instead of the one amount (${money(amount)})? Its items become priced lines again; the one amount is kept.`)) return;
    C((c) => { c.method = method; });
  };
  const n = filledLines(cat.lines).length;
  // Folded: its number and its amount (§6.43 point 1); with no number, its lines.
  const many = foldedNumbers(room, cat);
  const listed = n ? `${n} ${cat.method === "lines" ? "line" : "item"}${n === 1 ? "" : "s"}` : cat.method === "lines" ? "0 lines" : "";
  if (!open) {
    return (
      <button type="button" onClick={onToggle} aria-expanded={false} className="flex items-center gap-2 py-2 px-1 text-left border-b border-white/8" data-category={categoryName(cat)}>
        <span className="text-[14px] font-medium text-cream flex-1">{categoryName(cat)}</span>
        <span className="text-[12.5px] tabular-nums text-cream/65" data-category-summary>
          {many.missing && <span style={{ color: "#e8b56a" }}>how many cabinets?  ·  </span>}{[many.missing ? "" : many.words || listed, money(total)].filter(Boolean).join("  ·  ")}
        </span>
        <ChevronDown className="w-4 h-4 text-cream/55" />
      </button>
    );
  }
  const finishOpts = room.finishes.map((f, i) => <option key={f.id} value={f.id}>{finishLabel(f, i)}</option>);
  const cols = `est-row est-line${two ? " est-two" : ""}${numbered ? " est-no" : ""}`, itemCols = `est-row est-item${two ? " est-two" : ""}`;
  const addLine = () => C((c) => { c.lines.push(newLine(c.lines[c.lines.length - 1]?.finish_id ?? (room.finishes.length === 1 ? room.finishes[0].id : null))); });
  return (
    <div className="rounded-xl border border-white/12 bg-black/10 px-3.5 py-3" data-category={categoryName(cat)} data-field={`category.${cat.id}`} data-open>
      <div className="flex flex-wrap items-center gap-2 mb-2.5">
        {cat.kind === "other" ? (
          <input className={`${FIELD} w-[190px]`} value={cat.label} disabled={readOnly} placeholder="Other (name it)" aria-label="Category name" maxLength={120}
            onChange={(e) => { const v = e.target.value; C((c) => { c.label = v; }); }} />
        ) : <span className="text-[14.5px] font-medium text-cream">{CATEGORY_LABELS[cat.kind]}</span>}
        <div className="flex gap-1 ml-1 rounded-full border border-white/12 p-0.5" role="group" aria-label="One amount or lines">
          {(["amount", "lines"] as const).map((m) => (
            <button key={m} type="button" disabled={readOnly || (locked && cat.method !== m)} title={locked && cat.method !== m ? "These lines are from 2020: only a Manager makes them one amount." : undefined} onClick={() => switchTo(m)} aria-pressed={cat.method === m} className={pillToggle(cat.method === m)}>
              {m === "amount" ? "One amount" : "Lines"}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <span className="text-[14.5px] font-medium tabular-nums text-cream">{money(total)}</span>
        {!readOnly && (
          <button type="button" className={PILL_ICON} aria-label="Remove category" onClick={() => {
            const both = categoryCentsBy(cat, "lines") + categoryCentsBy(cat, "amount");
            if (both > 0 && !window.confirm(`Remove ${categoryName(cat)} (${money(total)})?`)) return;
            R((r) => { r.categories = r.categories.filter((x) => x.id !== cat.id); delete r.quantities[cat.id]; });
          }}><Trash2 className="w-3.5 h-3.5" /></button>
        )}
        <button type="button" className={PILL_ICON} aria-label="Fold the category" onClick={onToggle}><ChevronDown className="w-3.5 h-3.5 rotate-180" /></button>
      </div>

      {cat.method === "amount" ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex-[1_1_120px] min-w-[110px]"><span className={LABEL}>Amount</span>
              <MoneyInput value={cat.amount_cents} disabled={readOnly || locked} aria-label="Amount" className="w-full" onChange={(v) => C((c) => { c.amount_cents = v ?? 0; })} /></label>
            {room.finishes.length > 0 && (
              <label className="flex-[2_1_170px] min-w-0"><span className={LABEL}>Finish</span>
                <select className={`${FIELD} w-full`} value={cat.finish_id ?? ""} disabled={readOnly} aria-label="Category finish"
                  onChange={(e) => { const v = e.target.value || null; C((c) => { c.finish_id = v; }); }}>
                  <option value="">{room.finishes.length === 1 ? finishLabel(room.finishes[0], 0) : "No finish"}</option>{room.finishes.length > 1 && finishOpts}
                </select></label>
            )}
            <GroupNumbers room={room} cat={cat} R={R} readOnly={readOnly} />
          </div>
          {/* Its items (optional): printed with their quantities, never a price -- the one amount is the price. */}
          <div className="est-rows flex flex-col gap-1.5" data-items>
            <div className="flex items-baseline justify-between gap-2">
              <span className={KICKER}>Items (optional)</span>
              <span className="text-[11.5px] text-cream/50">Printed with their quantities; the one amount is the price.</span>
            </div>
            {cat.lines.length > 0 && (
              <div className={`${itemCols} est-head ${KICKER} px-0.5`}>
                {two && <span className="c-fin">Finish</span>}<span className="c-sku">SKU</span><span className="c-desc">Description</span><span className="c-qty text-right">Qty</span><span className="c-del" />
              </div>
            )}
            {cat.lines.map((l) => (
              <div key={l.id} className={itemCols} data-item={l.item || l.description} data-field={`line.${l.id}`}>
                {two && (
                  <select className={`${FIELD} c-fin`} value={l.finish_id ?? ""} disabled={readOnly} aria-label="Item finish" onChange={(e) => { const v = e.target.value || null; L(l.id, (x) => { x.finish_id = v; }); }}>
                    <option value="">No finish</option>{finishOpts}
                  </select>
                )}
                <input className={`${FIELD} c-sku`} value={l.item} disabled={readOnly || l.source.kind === "catalogue" || l.source.kind === "design"} placeholder="SKU" aria-label="Item SKU" maxLength={120}
                  onChange={(e) => { const v = e.target.value; L(l.id, (x) => { x.item = v; }); }} />
                <input className={`${FIELD} c-desc`} value={l.description} disabled={readOnly} placeholder="Description" aria-label="Item description" maxLength={500}
                  onChange={(e) => { const v = e.target.value; L(l.id, (x) => { x.description = v; }); }} />
                <QtyInput className="c-qty" value={l.qty_h} disabled={readOnly} aria-label="Item quantity" onChange={(v) => L(l.id, (x) => { x.qty_h = v; })} />
                {!readOnly ? <button type="button" className={`${PILL_ICON} c-del`} aria-label="Remove item" onClick={() => C((c) => { c.lines = c.lines.filter((x) => x.id !== l.id); })}><Trash2 className="w-3.5 h-3.5" /></button> : <span />}
              </div>
            ))}
            {!readOnly && cat.lines.length < 200 && (
              <button type="button" className={`${PILL_SMALL} self-start`} onClick={addLine}><Plus className="w-3 h-3" />Add item</button>
            )}
          </div>
        </div>
      ) : (
        <div className="est-rows flex flex-col gap-1.5">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-1.5 mb-1.5"><GroupNumbers room={room} cat={cat} R={R} readOnly={readOnly} />
            {holders.length > 0 && <button type="button" className={`${PILL_SMALL} mb-2`} data-action="fold-mods" onClick={() => setShown(allShown ? new Set() : new Set(holders.map((l) => l.id)))}>
              <ChevronDown className={`w-3 h-3 transition-transform ${allShown ? "rotate-180" : ""}`} />{allShown ? "Collapse all" : "Expand all"}</button>}
          </div>
          {cat.lines.length > 0 && (
            <div className={`${cols} est-head ${KICKER} px-0.5 ${numbered ? "ml-[52px]" : ""}`}>
              {two && <span className="c-fin">Finish</span>}<span className="c-sku">SKU</span><span className="c-desc">Description</span><span className="c-qty text-right">Qty</span><span className="c-unit text-right">Unit price</span><span className="c-amt text-right">Amount</span><span className="c-del" />
            </div>
          )}
          {cat.lines.map((l) => {
            const fromCatalogue = l.source.kind === "catalogue" ? l.source : null, fromDesign = l.source.kind === "design" ? l.source : null;
            const changed = fromCatalogue && l.unit_cents !== fromCatalogue.price_cents, theirs = !!fromDesign && l.unit_cents !== fromDesign.unit_cents, isShown = shown.has(l.id);
            const row = (
              <div className="flex flex-col min-w-0">
                <div className={cols}>
                  {two && (
                    <select className={`${FIELD} c-fin`} value={l.finish_id ?? ""} disabled={readOnly} aria-label="Line finish" onChange={(e) => { const v = e.target.value || null; L(l.id, (x) => { x.finish_id = v; }); }}>
                      <option value="">No finish</option>{finishOpts}
                    </select>
                  )}
                  {fromDesign ? <span className="c-sku text-[13px] leading-tight font-medium text-cream break-words" data-sku>{l.item}</span> : <input className={`${FIELD} c-sku`} value={l.item} disabled={readOnly || !!fromCatalogue} placeholder="SKU" aria-label="SKU" maxLength={120}
                    onChange={(e) => { const v = e.target.value; L(l.id, (x) => { x.item = v; }); }} />}
                  <input className={`${FIELD} c-desc`} value={l.description} disabled={readOnly} placeholder="Description" aria-label="Description" maxLength={500}
                    onChange={(e) => { const v = e.target.value; L(l.id, (x) => { x.description = v; }); }} />
                  <QtyInput className="c-qty" value={l.qty_h} disabled={readOnly} aria-label="Quantity" onChange={(v) => L(l.id, (x) => { x.qty_h = v; })} />
                  <MoneyInput className="c-unit" value={l.unit_cents} disabled={readOnly || ((!!fromCatalogue || !!fromDesign) && !manager)} aria-label="Unit price"
                    title={!manager && fromCatalogue ? "The catalogue's price: only a Manager changes it." : !manager && fromDesign ? "Priced from the 2020 design: only a Manager changes it." : undefined}
                    onChange={(v) => { L(l.id, (x) => { x.unit_cents = v ?? 0; }); if (reviewed.has(l.id)) onReviewed(l.id); }} />
                  <span className="c-amt text-right tabular-nums text-[13.5px] font-medium text-cream">{money(lineCents(l))}</span>
                  {!readOnly ? <button type="button" className={`${PILL_ICON} c-del`} aria-label="Remove line" onClick={() => C((c) => { c.lines = c.lines.filter((x) => x.id !== l.id); })}><Trash2 className="w-3.5 h-3.5" /></button> : <span />}
                </div>
                {fromCatalogue && (
                  <span className="text-[11px] text-cream/50 mt-0.5">Catalogue {money(fromCatalogue.price_cents)} on {longDate(fromCatalogue.taken_on)}{changed ? " — price changed by a Manager" : ""}</span>
                )}
                {theirs && <span className="text-[11.5px] text-cream/65 mt-0.5" data-changed-price>The design came to {money(fromDesign!.unit_cents)}: price changed by a Manager</span>}
                {fromDesign && unitUneven(l) && <span className="text-[11.5px] text-cream/65 mt-0.5" data-uneven>Prints as {unitText(l)}: one alone is not a whole cent.</span>}
                {fromDesign?.selling && !(l.id in costs) && <span className="text-[11.5px] mt-0.5 flex items-center gap-1" style={{ color: "#e8b56a" }} data-no-cost><AlertTriangle className="w-3 h-3" />No cost yet: {manager ? "type it under Cost and profit" : "a Manager adds it"}</span>}
                {reviewed.has(l.id) && <span className="text-[11.5px] mt-0.5 flex items-center gap-1" style={{ color: "#e8b56a" }} data-in-review><AlertTriangle className="w-3 h-3" />Provisional: a Manager approved {money(reviewed.get(l.id)!.unit_cents)} before the design changed, and reviews it before sending</span>}
                {fromDesign && isShown && <DesignParts line={l} source={fromDesign} />}
              </div>
            );
            return (
              <div key={l.id} data-line={l.item} data-field={`line.${l.id}`} data-no={fromDesign?.no} className={numbered ? "grid grid-cols-[44px_minmax(0,1fr)] gap-2 items-start" : ""}>
                {numbered && (fromDesign
                  ? <button type="button" className="flex items-center gap-0.5 pt-[7px] text-[13px] tabular-nums text-cream/80 hover:text-cream" aria-expanded={isShown} aria-label={`${isShown ? "Close" : "Open"} line ${fromDesign.no}${l.mods.length ? `, ${l.mods.length} under it` : ""}`} onClick={() => flip(l.id)}>
                      <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${isShown ? "" : "-rotate-90"} ${l.mods.length ? "" : "opacity-40"}`} />{fromDesign.no}</button>
                  : <span />)}
                {row}
              </div>
            );
          })}
          {!readOnly && cat.lines.length < 200 && (
            <button type="button" className={`${PILL_SMALL} self-start mt-1`} onClick={addLine}>
              <Plus className="w-3 h-3" />Add line
            </button>
          )}
        </div>
      )}

      <GroupDiscounts room={room} cat={cat} C={C} readOnly={readOnly} manager={manager} finishName={finishLabel} />

      {cat.kind === "cabinets" && (
        <div className="mt-2.5">
          <button type="button" className="text-[11.5px] text-cream/55 hover:text-cream flex items-center gap-1" aria-expanded={more} onClick={() => setMore(!more)}>
            <ChevronDown className={`w-3 h-3 transition-transform ${more ? "rotate-180" : ""}`} />More options
          </button>
          {more && (
            <div className="mt-2 rounded-lg border border-white/10 px-3 py-2.5 flex flex-col gap-2" data-more-options>
              <DoorNumber room={room} cat={cat} R={R} readOnly={readOnly} />
              <p className="text-[11.5px] text-cream/60">What counts toward an offer follows each finish's manufacturer. Set it by hand here when a part should not count.</p>
              {cat.method === "amount" ? (
                <label className="flex items-center gap-2 text-[12.5px] text-cream/80">Counts toward offers
                  <MoneyInput value={cat.eligible_cents} blank disabled={readOnly} aria-label="The part that counts" className="w-[140px]" placeholder="All of it, by its finish"
                    onChange={(v) => C((c) => { c.eligible_cents = v === null ? null : Math.min(v, c.amount_cents); })} /></label>
              ) : cat.lines.map((l) => (
                <label key={l.id} className="flex items-center gap-2 text-[12.5px] text-cream/80">
                  <span className="w-[140px] truncate">{l.item || l.description || "A line"}</span>
                  <select className={`${FIELD} w-[200px]`} value={l.eligible === null ? "auto" : l.eligible ? "yes" : "no"} disabled={readOnly} aria-label="Counts toward offers"
                    onChange={(e) => { const v = e.target.value; L(l.id, (x) => { x.eligible = v === "auto" ? null : v === "yes"; }); }}>
                    <option value="auto">By its finish</option><option value="yes">Counts</option><option value="no">Does not count</option>
                  </select>
                </label>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
