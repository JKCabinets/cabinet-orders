"use client";

/**
 * A discount: its three fields (2026-12-22, item 18 part 1d; SESSION-HANDOFF-2026-11-06.md
 * §6.41 A and §6.43 point 2; Garrett: "Should be three fields (Tag/Name of discount,
 * Flat amount, Or Percentage Off)") -- on one group, under an open category, with what
 * it applies to in a room of two or more finishes; and the same three on the whole
 * estimate (SidePanels).
 *
 * ⚠ IT STARTS EMPTY, and typing in one of the two clears the other. Half-filled it is
 * kept with the draft; Before sending asks for the rest.
 *
 * ⚠ An Estimates Manager's to add, change and take off (the server holds it);
 * everyone else sees it. Never two on the same lines: one for the whole group, or one
 * for each door style. A flat amount comes off once, never more than the group.
 */
import { Plus, Tag, Trash2 } from "lucide-react";
import { categoryName, newGroupDiscount, type EstimateCategory, type EstimateFinish, type EstimateRoom, type GroupDiscount, type ManualDiscount } from "@/lib/estimateDoc";
import { groupDiscountStatus, minus, money } from "@/lib/estimateMath";
import { PILL_ICON, PILL_SMALL } from "@/components/pill";
import { MoneyInput, PercentInput } from "./inputs";
import { FIELD, LABEL } from "./ui";

const GREEN = "#a0cc7a", AMBER = "#e8b56a";

/** Tag / name, and a flat amount off or a percent off: both shown, the one typed in counting. */
export function DiscountFields({ value, disabled, placeholder, narrow = false, onChange, children }: {
  value: ManualDiscount; disabled: boolean; placeholder: string;
  /** In the right-hand column: the name on its own line, the two amounts side by side under it. */
  narrow?: boolean; onChange: (v: Partial<ManualDiscount>) => void; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end gap-2.5">
      <label className={narrow ? "basis-full" : "flex-[3_1_170px] min-w-0"}><span className={LABEL}>Tag / name</span>
        <input className={`${FIELD} w-full`} value={value.label} maxLength={120} disabled={disabled} placeholder={placeholder} aria-label="Discount name"
          onChange={(e) => onChange({ label: e.target.value })} /></label>
      <label className="flex-[1_1_100px] min-w-[96px]"><span className={LABEL}>Flat amount off</span>
        <MoneyInput value={value.kind === "amount" && value.cents > 0 ? value.cents : null} blank disabled={disabled} placeholder="$0.00" aria-label="Flat amount off" className="w-full"
          onChange={(v) => onChange({ kind: "amount", cents: v ?? 0, percent_bp: 0 })} /></label>
      <span className="text-[13px] text-cream/70 pb-2">or</span>
      <label className="flex-[1_1_80px] min-w-[76px]"><span className={LABEL}>Percent off</span>
        <PercentInput value={value.kind === "percent" && value.percent_bp > 0 ? value.percent_bp : null} blank disabled={disabled} placeholder="0%" aria-label="Percent off" className="w-full"
          onChange={(v) => onChange({ kind: "percent", percent_bp: v ?? 0, cents: 0 })} /></label>
      {children}
    </div>
  );
}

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
        const s = groupDiscountStatus(g, cat, room), empty = g.percent_bp === 0 && g.cents === 0;
        return (
          <div key={g.id} className="flex flex-col gap-1.5" data-discount={g.label || g.id}>
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-cream/60" /><span className="text-[13px] font-medium text-cream flex-1">Discount on this group</span>
              <span className="text-[13.5px] font-medium tabular-nums" style={{ color: GREEN }} data-off>{minus(s.cents)}</span>
            </div>
            <DiscountFields value={g} disabled={locked} placeholder={cat.kind === "hardware" ? "Hardware sale" : "Floor model"} onChange={(v) => D(g.id, (x) => { Object.assign(x, v); })}>
              {two && (
                <label className="flex-[2_1_150px] min-w-0"><span className={LABEL}>Applies to</span>
                  <select className={`${FIELD} w-full`} value={g.finish_id ?? ""} disabled={locked} aria-label="Discount applies to"
                    onChange={(e) => { const v = e.target.value || null; D(g.id, (x) => { x.finish_id = v; }); }}>
                    {(cat.discounts.length === 1 || g.finish_id === null) && <option value="">All {group}</option>}
                    {room.finishes.filter((f) => f.id === g.finish_id || !taken.has(f.id)).map((f) => <option key={f.id} value={f.id}>{nameOf(f)} only</option>)}
                  </select></label>
              )}
              {!locked && <button type="button" className={`${PILL_ICON} mb-1`} aria-label="Remove the discount" onClick={() => C((c) => { c.discounts = c.discounts.filter((x) => x.id !== g.id); })}><Trash2 className="w-3.5 h-3.5" /></button>}
            </DiscountFields>
            {s.held && <span className="text-[11.5px]" style={{ color: AMBER }} data-held-to>Held to what it covers: {money(s.covers)}.</span>}
            {!empty && s.covers === 0 && <span className="text-[11.5px]" style={{ color: AMBER }}>Nothing priced is under it yet.</span>}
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
