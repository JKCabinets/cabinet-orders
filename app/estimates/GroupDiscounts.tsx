"use client";

/**
 * A discount on one group (2026-12-22, item 18 part 1d; SESSION-HANDOFF-2026-11-06.md
 * §6.41 A; Garrett: "if there's a sale on hardware, of that specific door style you
 * can apply a percentage or a flat amount off with an option name/tag for the
 * discount"). Under an open category: its name as the customer reads it, a percent or
 * a flat amount, and -- in a room of two or more finishes -- what it applies to.
 *
 * ⚠ An Estimates Manager's to add, change and take off (the server holds it);
 * everyone else sees it. Never two on the same lines: one for the whole group, or one
 * for each door style. A flat amount comes off once, never more than the group.
 */
import { Plus, Tag, Trash2 } from "lucide-react";
import { newGroupDiscount, type EstimateCategory, type EstimateFinish, type EstimateRoom, type GroupDiscount } from "@/lib/estimateDoc";
import { groupDiscountStatus, minus, money } from "@/lib/estimateMath";
import { categoryName } from "@/lib/estimateDoc";
import { PILL_ICON, PILL_SMALL, pillToggle } from "@/components/pill";
import { MoneyInput, PercentInput } from "./inputs";
import { FIELD, LABEL } from "./ui";

const GREEN = "#a0cc7a", AMBER = "#e8b56a";

export function GroupDiscounts({ room, cat, C, readOnly, manager, finishName }: {
  room: EstimateRoom; cat: EstimateCategory; C: (fn: (c: EstimateCategory) => void) => void; readOnly: boolean; manager: boolean;
  finishName: (f: EstimateFinish, i: number) => string;
}) {
  const locked = readOnly || !manager;
  const two = room.finishes.length >= 2 && cat.method === "lines";
  const D = (id: string, fn: (g: GroupDiscount) => void) => C((c) => { const g = c.discounts.find((x) => x.id === id); if (g) fn(g); });
  const taken = new Set(cat.discounts.map((g) => g.finish_id));
  const whole = taken.has(null);
  // The next door style without one -- when the first is for one door style, not the whole group.
  const free = two && !whole ? room.finishes.find((f) => !taken.has(f.id)) ?? null : null;
  const canAdd = !locked && (cat.discounts.length === 0 || (!!free && !whole));
  const group = categoryName(cat).toLowerCase();
  const nameOf = (f: EstimateFinish) => {
    const n = finishName(f, room.finishes.indexOf(f)), d = f.door_style.trim();
    return d && d !== n ? `${n} (${d})` : n;
  };
  if (cat.discounts.length === 0 && !canAdd) return null;
  return (
    <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-col gap-2.5" data-group-discounts={cat.id} data-field={`groupdiscount.${cat.id}`}>
      {cat.discounts.map((g) => {
        const s = groupDiscountStatus(g, cat, room);
        return (
          <div key={g.id} className="flex flex-col gap-1.5" data-discount={g.label || g.id}>
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-cream/60" /><span className="text-[13px] font-medium text-cream flex-1">Discount on this group</span>
              <span className="text-[13.5px] font-medium tabular-nums" style={{ color: GREEN }} data-off>{minus(s.cents)}</span>
            </div>
            <div className="flex flex-wrap items-end gap-2.5">
              <label className="flex-[2_1_170px] min-w-0"><span className={LABEL}>Name, printed</span>
                <input className={`${FIELD} w-full`} value={g.label} maxLength={120} disabled={locked} placeholder="Hardware sale" aria-label="Discount name"
                  onChange={(e) => { const v = e.target.value; D(g.id, (x) => { x.label = v; }); }} /></label>
              <div className="flex gap-1 rounded-full border border-white/12 p-0.5 mb-0.5" role="group" aria-label="Percent or flat amount">
                {(["percent", "amount"] as const).map((k) => (
                  <button key={k} type="button" disabled={locked} aria-pressed={g.kind === k} className={pillToggle(g.kind === k)} onClick={() => D(g.id, (x) => { x.kind = k; })}>{k === "percent" ? "Percent" : "Flat amount"}</button>
                ))}
              </div>
              <label className="flex-[1_1_90px] min-w-[84px] max-w-[130px]"><span className={LABEL}>{g.kind === "percent" ? "Percent off" : "Amount off"}</span>
                {g.kind === "percent"
                  ? <PercentInput value={g.percent_bp} disabled={locked} aria-label="Percent off" className="w-full" onChange={(v) => D(g.id, (x) => { x.percent_bp = v; })} />
                  : <MoneyInput value={g.cents} disabled={locked} aria-label="Amount off" className="w-full" onChange={(v) => D(g.id, (x) => { x.cents = v ?? 0; })} />}</label>
              {two && (
                <label className="flex-[2_1_180px] min-w-0"><span className={LABEL}>Applies to</span>
                  <select className={`${FIELD} w-full`} value={g.finish_id ?? ""} disabled={locked} aria-label="Discount applies to"
                    onChange={(e) => { const v = e.target.value || null; D(g.id, (x) => { x.finish_id = v; }); }}>
                    {(cat.discounts.length === 1 || g.finish_id === null) && <option value="">All {group} in this room</option>}
                    {room.finishes.filter((f) => f.id === g.finish_id || !taken.has(f.id)).map((f) => <option key={f.id} value={f.id}>{nameOf(f)} only</option>)}
                  </select></label>
              )}
              {!locked && <button type="button" className={`${PILL_ICON} mb-1`} aria-label="Remove the discount" onClick={() => C((c) => { c.discounts = c.discounts.filter((x) => x.id !== g.id); })}><Trash2 className="w-3.5 h-3.5" /></button>}
            </div>
            {s.held && <span className="text-[11.5px]" style={{ color: AMBER }} data-held-to>Held to what it covers: {money(s.covers)}.</span>}
            {s.covers === 0 && <span className="text-[11.5px]" style={{ color: AMBER }}>Nothing priced is under it yet.</span>}
          </div>
        );
      })}
      {canAdd && (
        <button type="button" className={`${PILL_SMALL} self-start`} data-action="add-group-discount"
          onClick={() => C((c) => { c.discounts.push(newGroupDiscount(c.discounts.length === 0 ? null : free!.id)); })}><Plus className="w-3 h-3" />{cat.discounts.length ? "Discount another door style" : "Add a discount"}</button>
      )}
      {!manager && cat.discounts.length > 0 && <span className="text-[11px] text-cream/50">Only an Estimates Manager can change a discount on a group.</span>}
    </div>
  );
}
