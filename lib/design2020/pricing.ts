/**
 * CABINET PRICING'S WORDS AND WHAT IS TYPED THERE (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46). Pure; the page and the server share it.
 */
import { multiplierText, percentOf, readMultiplier, readPercent } from "@/lib/catalogPricing";

export const RATE_LIMITS = { multiplier_e4: 100_000, markup_bp: 100_000 } as const;
/** A cabinet line as its page shows it, and as it is sent back. */
export interface CabinetLine {
  id: number; manufacturer: string; name: string; catalogs: string[]; groups: string[]; multiplier_e4: number | null; markup_bp: number | null; active: boolean; version: number; saved_by_name: string; saved_at: string;
}
export type LineVersion = Omit<CabinetLine, "id"> & { line_id: number };

/** "WPT, SCUS" -> its parts, in capitals; or what is wrong with one. */
export function readStarts(t: string): { starts: string[] } | { problem: string } {
  const starts = [...new Set(t.split(/[,;\n]/).map((x) => x.trim().toUpperCase().replace(/\*+$/, "").trim()).filter(Boolean))];
  if (starts.length === 0) return { problem: "Enter how this line’s 2020 catalogs start, such as WPT." };
  if (starts.length > 20) return { problem: "At most 20 catalog names for one line." };
  const bad = starts.find((x) => !/^[A-Z0-9][A-Z0-9 ._-]{0,39}$/.test(x));
  return bad ? { problem: `“${bad}” is not how a 2020 catalog’s name starts.` } : { starts };
}
export const readGroups = (t: string): string[] => [...new Map(t.split(/[,;\n]/).map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean).map((x) => [x.toLowerCase(), x.slice(0, 120)])).values()].slice(0, 40);
export { multiplierText, percentOf, readMultiplier, readPercent };

/** ⚠ Asked a second time before it is saved: a markup under 5% (1.45 typed for 45), a multiplier of 1 or more. */
export function rateDoubts(r: { multiplier_e4: number; markup_bp: number }): string[] {
  const out: string[] = [];
  if (r.markup_bp < 500) out.push(`A markup of ${percentOf(r.markup_bp)}% adds ${percentOf(r.markup_bp)} cents to each dollar of cost.${r.markup_bp > 100 ? ` For ${percentOf((r.markup_bp - 100) * 100)}%, type ${percentOf((r.markup_bp - 100) * 100)}.` : ""}`);
  if (r.multiplier_e4 >= 10_000) out.push(`A multiplier of ${multiplierText(r.multiplier_e4)} makes your cost ${r.multiplier_e4 === 10_000 ? "the full list price" : "more than the list price"}.`);
  return out;
}
export const ratesText = (r: { multiplier_e4: number | null; markup_bp: number | null }): string => (r.multiplier_e4 === null || r.markup_bp === null ? "no pricing yet" : `${multiplierText(r.multiplier_e4)} × list, ${percentOf(r.markup_bp)}% markup`);

/** What one save changed, in words: "Multiplier 0.40 to 0.42; markup 45% to 48%". */
export function lineChange(was: LineVersion | null, now: LineVersion): string {
  if (!was) return `Added: ${ratesText(now)}`;
  const out: string[] = [], list = (x: string[]) => (x.length ? x.join(", ") : "all of them");
  if (was.multiplier_e4 !== now.multiplier_e4) out.push(`multiplier ${was.multiplier_e4 === null ? "none" : multiplierText(was.multiplier_e4)} to ${now.multiplier_e4 === null ? "none" : multiplierText(now.multiplier_e4)}`);
  if (was.markup_bp !== now.markup_bp) out.push(`markup ${was.markup_bp === null ? "none" : `${percentOf(was.markup_bp)}%`} to ${now.markup_bp === null ? "none" : `${percentOf(now.markup_bp)}%`}`);
  if (was.active !== now.active) out.push(now.active ? "made active" : "made inactive");
  if (was.name !== now.name) out.push(`renamed from ${was.name} to ${now.name}`);
  if (was.manufacturer !== now.manufacturer) out.push("moved to another manufacturer");
  if (was.catalogs.join() !== now.catalogs.join()) out.push(`2020 catalogs ${list(was.catalogs)} to ${list(now.catalogs)}`);
  if (was.groups.join() !== now.groups.join()) out.push(`door styles or price groups ${list(was.groups)} to ${list(now.groups)}`);
  const t = out.join("; ");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Saved with no change";
}
