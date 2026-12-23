/**
 * ⚠ LIST PRICE -> THE CUSTOMER'S PRICE, IN THIS ONE PLACE (2026-12-22, item 22, Import A;
 * SESSION-HANDOFF-2026-11-06.md §6.41 B). Price Studio's formula, for one manufacturer:
 *
 *   list × multiplier                       = your cost
 *   cost × (1 + markup) + surcharge         = rounded UP to the next .99, the customer's
 *
 * once for a cabinet WITH its modifications, then times the quantity. The surcharge is a
 * percent of the cost; it is passed on and not marked up. Whole cents: cost and surcharge
 * to the nearest, half a cent up; the price is never below the exact amount.
 *
 * ⚠ COST, MULTIPLIER AND MARKUP ARE THE OFFICE'S: admins on the page, Estimates Managers
 * on an estimate -- never in an estimate's document, never on the customer's host.
 */
import { mulDivHalfUp } from "@/lib/estimateMath";

/** Multiplier in ten-thousandths (0.4000 is 4000); markup and surcharge in hundredths of a percent (45% is 4500). */
export type Pricing = { multiplier_e4: number; markup_bp: number; surcharge_bp: number };
export const PRICING_LIMITS = { multiplier_e4: 100_000, markup_bp: 100_000, surcharge_bp: 10_000 } as const;

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;
export const isPricing = (p: unknown): p is Pricing => {
  const x = p as Pricing | null;
  return !!x && typeof x === "object" && whole(x.multiplier_e4, 1, PRICING_LIMITS.multiplier_e4) && whole(x.markup_bp, 0, PRICING_LIMITS.markup_bp) && whole(x.surcharge_bp, 0, PRICING_LIMITS.surcharge_bp);
};
/** The smallest amount ending in .99 that is not below this one; nothing stays nothing. */
export const roundUp99 = (cents: number): number => (cents <= 0 ? 0 : Math.floor(cents / 100) * 100 + 99);

/** `cost` is list × multiplier; what is paid is that and the surcharge. */
export type Priced = { list: number; cost: number; surcharge: number; price: number };
/** One item, with its modifications already in `list`. */
export function priceFromList(list: number, p: Pricing): Priced {
  const cost = mulDivHalfUp(list, p.multiplier_e4, 10_000), surcharge = mulDivHalfUp(cost, p.surcharge_bp, 10_000);
  const D = BigInt(10_000), marked = (BigInt(cost) * BigInt(10_000 + p.markup_bp) + D - BigInt(1)) / D;   // a part of a cent counts up
  return { list, cost, surcharge, price: list > 0 ? roundUp99(Math.max(1, Number(marked) + surcharge)) : 0 };
}

// ── Typed, and said back ───────────────────────────────────────────────────
/** "0.4", "0.3825" -> ten-thousandths; null when it is not one. */
export function readMultiplier(t: string): number | null {
  const m = /^\s*(\d{0,2})(?:\.(\d{0,4}))?\s*$/.exec(t);
  if (!m || !(m[1] || m[2])) return null;
  const v = Number(m[1] || 0) * 10_000 + Number(((m[2] ?? "") + "0000").slice(0, 4));
  return v >= 1 && v <= PRICING_LIMITS.multiplier_e4 ? v : null;
}
/** "45", "45%", "12.5" -> hundredths of a percent. */
export function readPercent(t: string, max: number): number | null {
  const m = /^\s*(\d{0,4})(?:\.(\d{0,2}))?\s*%?\s*$/.exec(t);
  if (!m || !(m[1] || m[2])) return null;
  const v = Number(m[1] || 0) * 100 + Number(((m[2] ?? "") + "00").slice(0, 2));
  return v <= max ? v : null;
}
const trim = (v: number, places: number): string => { const s = (v / 10 ** places).toFixed(places); return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s; };
export const multiplierText = (e4: number): string => { const s = trim(e4, 4); const [w, f = ""] = s.split("."); return `${w}.${f.padEnd(2, "0")}`; };
export const percentOf = (bp: number): string => trim(bp, 2);
/** "0.40 × list, 45% markup, 2% surcharge" */
export const pricingText = (p: Pricing): string => `${multiplierText(p.multiplier_e4)} × list, ${percentOf(p.markup_bp)}% markup${p.surcharge_bp ? `, ${percentOf(p.surcharge_bp)}% surcharge` : ""}`;

/**
 * ⚠ WHAT IS ASKED A SECOND TIME, as Price Studio does: a markup under 5% (1.45 typed for
 * 45), and a multiplier of 1 or more (a cost at or over the list price). Each a sentence;
 * the server refuses the save until they are confirmed.
 */
export function pricingDoubts(p: Pricing): string[] {
  const out: string[] = [];
  if (p.markup_bp < 500) out.push(`A markup of ${percentOf(p.markup_bp)}% adds ${percentOf(p.markup_bp)} cents to each dollar of cost.${p.markup_bp > 100 && p.markup_bp < 500 ? ` For ${percentOf((p.markup_bp - 100) * 100)}%, type ${percentOf((p.markup_bp - 100) * 100)}.` : ""}`);
  if (p.multiplier_e4 >= 10_000) out.push(`A multiplier of ${multiplierText(p.multiplier_e4)} makes your cost ${p.multiplier_e4 === 10_000 ? "the full list price" : "more than the list price"}.`);
  return out;
}
