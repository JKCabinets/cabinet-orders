/** What the page says of a book's rows and of its history (2026-12-22, item 22, Import A). Pure. */
import { multiplierText, percentOf, pricingText, type Pricing } from "@/lib/catalogPricing";
import { COUNTS_AS } from "./types";

export type CatalogEvent = { id: number; edition_id: number | null; event: string; detail: Record<string, unknown>; by_name: string; at: string };
const s = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const n = (v: unknown): string => Number(v ?? 0).toLocaleString("en-US");
const usd = (c: unknown): string => (typeof c === "number" ? `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}` : "not offered");
export const dayWords = (iso: string): string => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" }); };

/** One line of the history: what was done, without who or when. */
export function eventWords(e: Pick<CatalogEvent, "event" | "detail">): string {
  const d = e.detail, label = s(d.label);
  switch (e.event) {
    case "manufacturer_added": return `${label} added to the manufacturer list`;
    case "manufacturer_renamed": return `Renamed from ${s(d.was)} to ${label}`;
    case "manufacturer_on": return "Put back on the manufacturer list";
    case "manufacturer_off": return "Taken off the manufacturer list";
    case "pricing_saved": return pricingChange(d.was as Pricing | undefined, d as unknown as Pricing);
    case "edition_read": return `${label} read from ${s(d.file) || "a pasted sheet"}: ${n(d.rows)} items${d.review ? `, ${n(d.review)} to review` : ""}`;
    case "edition_copied": return `${label} started from ${s(d.from)}, to correct it`;
    case "row_answered": {
      const what = `${label}, ${s(d.page)}, ${s(d.printed) || "a row with no code"}`;
      if (d.answer === null || d.answer === undefined) return `${what}: its answer taken back`;
      if (d.answer === "as_printed") return `${what}: kept as printed`;
      if (d.answer === "left_out") return `${what}: left out`;
      const parts: string[] = [], now = (d.prices as unknown[]) ?? [], was = (d.printed_prices as unknown[]) ?? [];
      if (s(d.code) !== s(d.printed)) parts.push(`its code ${s(d.code)}`);
      const i = now.findIndex((p, k) => p !== was[k]), more = now.filter((p, k) => p !== was[k]).length - 1;
      if (i >= 0) parts.push(`${usd(was[i])} to ${usd(now[i])}${more > 0 ? ` and ${more} more price${more === 1 ? "" : "s"}` : ""}`);
      return `${what}: corrected${parts.length ? `, ${parts.join("; ")}` : ""}`;
    }
    case "counts_changed": return `${label}, ${s(d.section)}: ${n(d.rows)} items count as ${(COUNTS_AS.find((c) => c.key === d.counts_as)?.label ?? s(d.counts_as)).toLowerCase()}`;
    case "edition_published": return `${label} published, in effect from ${dayWords(s(d.starts_on))}: ${n(d.items)} items`;
    case "edition_retired": return `${label} taken out of use`;
    case "edition_deleted": return `${label}, a draft, deleted`;
    default: return e.event.replace(/_/g, " ");
  }
}
/** "Multiplier 0.40 to 0.42; markup 45% to 48%", or the whole of a first one. */
export function pricingChange(was: Pricing | null | undefined, now: Pricing): string {
  if (!was) return `Pricing set: ${pricingText(now)}`;
  const out: string[] = [];
  if (was.multiplier_e4 !== now.multiplier_e4) out.push(`multiplier ${multiplierText(was.multiplier_e4)} to ${multiplierText(now.multiplier_e4)}`);
  if (was.markup_bp !== now.markup_bp) out.push(`markup ${percentOf(was.markup_bp)}% to ${percentOf(now.markup_bp)}%`);
  if (was.surcharge_bp !== now.surcharge_bp) out.push(`surcharge ${percentOf(was.surcharge_bp)}% to ${percentOf(now.surcharge_bp)}%`);
  const t = out.join("; ");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : pricingText(now);
}
