"use client";

/**
 * How many of what, in one room (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.38 point 5; Garrett: "Include a quantity summary by
 * room on both the estimate page and PDF in every format"). What prints, counted by
 * lib/estimateQuantities from the lines -- or, for a category priced as one amount,
 * typed: its items are not what the amount covers. Any number can be typed over; an
 * emptied field goes back to the count.
 */
import { useState } from "react";
import { Plus } from "lucide-react";
import type { EstimateRoom } from "@/lib/estimateDoc";
import { parseQty, qtyText } from "@/lib/estimateMath";
import { QUANTITY_KINDS, printedQuantities, roomQuantities, type RoomQuantity } from "@/lib/estimateQuantities";
import { PILL_SMALL } from "@/components/pill";
import { FIELD, KICKER } from "./ui";

const AMBER = "#e8b56a";
const EXTRA: Record<string, string> = { panel: "Finished panels", filler: "Fillers", door: "Decorative doors", trim: "Trim pieces", hardware: "Hardware pieces", accessory: "Accessories" };

function Field({ q, disabled, onChange }: { q: RoomQuantity; disabled: boolean; onChange: (v: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (q.typed !== null ? qtyText(q.typed) : "");
  const bad = shown.trim() !== "" && parseQty(shown) === null;
  const need = q.priced && q.value === null;
  return (
    <label className="flex flex-col gap-0.5 w-[112px]" data-quantity={q.key}>
      <span className="text-[11.5px] text-cream/65 truncate" title={q.label}>{q.label}</span>
      <input className={`${FIELD} w-full text-right tabular-nums`} inputMode="decimal" disabled={disabled} aria-label={`${q.label}: how many`} value={shown}
        placeholder={q.counted !== null ? qtyText(q.counted) : "How many"} style={bad ? { borderColor: "rgba(232,144,144,0.7)" } : need ? { borderColor: AMBER } : undefined}
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value.trim() === "") { onChange(null); return; }
          const v = parseQty(e.target.value);
          if (v !== null) onChange(v);
        }} onBlur={() => setText(null)} />
      <span className="text-[10.5px] text-cream/45 h-[14px]">{q.typed !== null && q.counted !== null && q.counted > 0 ? `${qtyText(q.counted)} on its lines` : q.typed === null && q.counted !== null && q.counted > 0 ? "counted" : ""}</span>
    </label>
  );
}

export function RoomQuantities({ room, R, readOnly }: { room: EstimateRoom; R: (fn: (r: EstimateRoom) => void) => void; readOnly: boolean }) {
  const [more, setMore] = useState(false);
  const list = roomQuantities(room);
  if (list.length === 0) return null;
  const set = (key: string) => (v: number | null) => R((r) => { if (v === null) delete r.quantities[key]; else r.quantities[key] = v; });
  const words = printedQuantities(room);
  const others = QUANTITY_KINDS.filter((k) => k !== "cabinet" && !list.some((q) => q.key === k));
  const extra: RoomQuantity[] = more ? others.map((k) => ({ key: k, label: EXTRA[k], counted: 0, typed: null, value: 0, priced: false })) : [];
  return (
    <div className="border-t border-white/10 mt-3 pt-3" data-room-quantities data-field={`quantity.${room.id}`}>
      <div className="flex items-baseline justify-between gap-3 mb-1.5">
        <span className={KICKER}>Quantities, printed</span>
        <span className="text-[12px] text-cream/60 truncate" data-quantity-words>{words.length ? words.join(" · ") : "None yet"}</span>
      </div>
      <div className="flex flex-wrap items-start gap-2.5">
        {[...list, ...extra].map((q) => <Field key={q.key} q={q} disabled={readOnly} onChange={set(q.key)} />)}
        {!readOnly && !more && others.length > 0 && <button type="button" className={`${PILL_SMALL} mt-[19px]`} onClick={() => setMore(true)}><Plus className="w-3 h-3" />Others</button>}
      </div>
    </div>
  );
}
