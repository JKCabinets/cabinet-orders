"use client";

/**
 * How many of what (2026-12-22, item 18 part 1d; SESSION-HANDOFF-2026-11-06.md §6.38
 * point 5 and §6.43 point 1; Garrett: "The Cabinet qty should be up and inside the
 * group and next to finish and amount"). ⚠ EACH GROUP HOLDS ITS OWN NUMBER, beside
 * what prices it; a room of two Cabinets groups prints their sum. Counted by
 * lib/estimateQuantities from a group's lines -- or, priced as one amount, typed: its
 * items are not what the amount covers. Any number can be typed over; an emptied field
 * goes back to the count.
 *
 *   GroupNumbers  a group's field; Panels & fillers has two (fillers are the room's);
 *   DoorNumber    decorative doors, under a Cabinets group's More options;
 *   RoomReads     what the customer reads, one line under the room's groups -- and a
 *                 number typed for the whole room before this, to take off.
 */
import { useState } from "react";
import { X } from "lucide-react";
import { QUANTITY_OF, categoryName, type EstimateCategory, type EstimateRoom } from "@/lib/estimateDoc";
import { parseQty, qtyText } from "@/lib/estimateMath";
import { QUANTITY_KINDS, groupQuantity, oneOfSeveral, printedQuantities, quantityWords, roomQuantities, roomTyped, type QuantityKind } from "@/lib/estimateQuantities";
import { PILL_SMALL } from "@/components/pill";
import { FIELD, LABEL } from "./ui";

const AMBER = "#e8b56a";
const NAMES: Record<QuantityKind, string> = {
  cabinet: "Cabinets", panel: "Finished panels", filler: "Fillers", door: "Decorative doors", trim: "Trim pieces", hardware: "Hardware pieces", accessory: "Accessories",
};
type R = (fn: (r: EstimateRoom) => void) => void;

function Num({ q, label, field, need, note, disabled, className, onChange }: {
  q: { key: string; typed: number | null; counted: number | null }; label: string; field: string; need: boolean; note?: string; disabled: boolean; className: string; onChange: (v: number | null) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (q.typed !== null ? qtyText(q.typed) : "");
  const bad = shown.trim() !== "" && parseQty(shown) === null;
  return (
    <label className={className} data-quantity={q.key}>
      <span className={LABEL}>{label}, how many</span>
      <input className={`${FIELD} w-full text-right tabular-nums`} inputMode="decimal" disabled={disabled} aria-label={`${label}: how many`} value={shown} data-field={field} title={note}
        placeholder={q.counted !== null ? qtyText(q.counted) : "How many"} style={bad ? { borderColor: "rgba(232,144,144,0.7)" } : need ? { borderColor: AMBER } : undefined}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim() === "") { onChange(null); return; }
          const v = parseQty(e.target.value);
          if (v !== null) onChange(v);
        }} onBlur={() => setText(null)} />
    </label>
  );
}

/** A group's own number -- beside its amount and finish, or above its lines. */
export function GroupNumbers({ room, cat, R, readOnly }: { room: EstimateRoom; cat: EstimateCategory; R: R; readOnly: boolean }) {
  const q = groupQuantity(room, cat), kind = QUANTITY_OF[cat.kind], lines = cat.method === "lines";
  const stands = kind ? roomTyped(room, kind) : null;   // typed for the whole room, before each group had its own
  const several = oneOfSeveral(room, cat);
  const set = (v: number | null) => R((r) => { if (kind) delete r.quantities[kind]; if (v === null) delete r.quantities[cat.id]; else r.quantities[cat.id] = v; });
  const fillers = cat.kind === "panels" ? { key: "filler", typed: roomTyped(room, "filler"), counted: roomQuantities(room).find((x) => x.key === "filler")?.counted ?? 0 } : null;
  const size = lines ? "w-[190px]" : "flex-[1_1_130px] min-w-[120px]";
  const note = stands !== null ? `${quantityWords({ key: kind!, label: "", value: stands })} typed for the whole room, before each group had its own. Typing here replaces it.`
    : !lines ? "" : q.typed !== null && q.counted ? `${qtyText(q.counted)} on its lines. Empty it to go back to the count.`
    : q.counted ? "Counted from its lines. Type over it to change it." : "";
  return (
    <>
      <Num q={q} label={kind ? NAMES[kind] : categoryName(cat)} field={`quantity.${cat.id}`} need={cat.kind === "cabinets" && stands === null && q.priced && (q.value === null || (q.value === 0 && q.typed === null))}
        disabled={readOnly} className={size} onChange={set} />
      {fillers && <Num q={fillers} label={several ? "Fillers in this room" : "Fillers"} field={`quantity.${cat.id}.filler`} need={false} disabled={readOnly} className={size}
        onChange={(v) => R((r) => { if (v === null) delete r.quantities.filler; else r.quantities.filler = v; })} />}
      {note && <span className={`text-[12px] text-cream/60 ${lines ? "flex-1 min-w-[160px] pb-2" : "w-full"}`} data-quantity-note>{note}</span>}
    </>
  );
}

/** Decorative doors: no group's own, so the room's -- under a Cabinets group's More options. */
export function DoorNumber({ room, cat, R, readOnly }: { room: EstimateRoom; cat: EstimateCategory; R: R; readOnly: boolean }) {
  const counted = roomQuantities(room).find((x) => x.key === "door")?.counted ?? 0;
  return <Num q={{ key: "door", typed: roomTyped(room, "door"), counted }} label={oneOfSeveral(room, cat) ? "Decorative doors in this room" : "Decorative doors"} field={`quantity.${cat.id}.door`} need={false}
    disabled={readOnly} className="w-[230px]" onChange={(v) => R((r) => { if (v === null) delete r.quantities.door; else r.quantities.door = v; })} />;
}

/** A group's number as its folded row says it: "4 finished panels · 3 fillers"; `missing` -- a priced Cabinets group with none. */
export function foldedNumbers(room: EstimateRoom, cat: EstimateCategory): { words: string; missing: boolean } {
  const q = groupQuantity(room, cat), kind = QUANTITY_OF[cat.kind];
  const first = room.categories.find((c) => c.kind === "panels")?.id === cat.id;
  const filler = cat.kind === "panels" && first ? roomQuantities(room).find((x) => x.key === "filler") : undefined;
  return { words: [quantityWords(q), filler ? quantityWords(filler) : ""].filter(Boolean).join("  ·  "),
    missing: cat.kind === "cabinets" && q.priced && roomTyped(room, kind!) === null && (q.value === null || (q.value === 0 && q.typed === null)) };
}

/** What the customer reads for the room, under its groups. */
export function RoomReads({ room, R, readOnly }: { room: EstimateRoom; R: R; readOnly: boolean }) {
  const list = roomQuantities(room);
  if (list.length === 0) return null;
  const words = printedQuantities(room);
  // Typed for the whole room with no group of its own here to change it in.
  const apart = QUANTITY_KINDS.filter((k) => roomTyped(room, k) !== null
    && !(k === "filler" && room.categories.some((c) => c.kind === "panels")) && !(k === "door" && room.categories.some((c) => c.kind === "cabinets")));
  return (
    <div className="mt-3 pt-2.5 border-t border-white/10 text-[12.5px] text-cream/70 flex flex-col gap-1.5" data-room-quantities data-field={`quantity.${room.id}`}>
      <p><span className="text-cream font-medium">The customer reads:</span> <span data-quantity-words>{words.length ? words.join(" · ") : "no quantity yet"}</span></p>
      {apart.map((k) => (
        <p key={k} className="flex flex-wrap items-center gap-2" data-room-typed={k}>
          <span>{quantityWords({ key: k, label: NAMES[k], value: roomTyped(room, k) }) || `No ${NAMES[k].toLowerCase()}`}, typed for the whole room.</span>
          {!readOnly && <button type="button" className={PILL_SMALL} aria-label={`Take off ${NAMES[k].toLowerCase()} typed for the room`} onClick={() => R((r) => { delete r.quantities[k]; })}><X className="w-3 h-3" />Take off</button>}
        </p>
      ))}
    </div>
  );
}
