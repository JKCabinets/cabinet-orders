/**
 * THE RECORD OF THE 2020 DESIGNS AN ESTIMATE HOLDS (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46): estimate_imports and estimate_import_lines, which
 * nothing changes once written. Read here for the builder's cards, and to hold a save to it.
 *
 * ⚠ COST, MULTIPLIER AND MARKUP are in these rows: `designsFor` gives them to an Estimates
 * Manager alone. No customer's page or route reads them.
 */
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import type { EstimateLine } from "@/lib/estimateDoc";
import type { Rates } from "./price";

const fail = (status: number, error: string, message: string) => NextResponse.json({ error, message }, { status });

/** A catalog of an import, as its record keeps it. ⚠ The rates and the cost are the Managers'. */
export interface RecordSection {
  index: number; catalog: string; release: string; group: string; manufacturer: string; manufacturer_label: string; line_id: number; line_name: string; line_version: number;
  multiplier_e4: number; markup_bp: number; room: string; applies_to: string; door_style: string; finish: string; read: number; list_cents: number; cost_cents: number; price_cents: number;
}
// ── The designs an estimate holds ──────────────────────────────────────────
const IMPORT_COLUMNS = "id, number, revision, kind, replaces, file_name, design, sections, list_cents, cost_cents, price_cents, by_name, at";
export interface ImportRow { id: string; number: number; revision: number; kind: "imported" | "revised" | "recalculated"; replaces: string | null; file_name: string; design: string; sections: RecordSection[]; list_cents: number; cost_cents: number; price_cents: number; by_name: string; at: string }
export async function importsOf(ids: readonly string[]): Promise<ImportRow[] | { error: string }> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("estimate_imports").select(IMPORT_COLUMNS).in("id", ids as string[]).order("at", { ascending: true });
  return error ? { error: error.message } : ((data ?? []) as ImportRow[]);
}
/** An import as a page knows it. `rates` and `cost`: an Estimates Manager's, else null. */
export interface DesignInfo {
  id: string; kind: ImportRow["kind"]; file_name: string; design: string; by_name: string; at: string; list: number; price: number; cost: number | null;
  sections: { index: number; catalog: string; group: string; maker: string; name: string; room: string; applies_to: string; rates: Rates | null }[];
}
export const designsFor = (rows: readonly ImportRow[], manager: boolean): DesignInfo[] => rows.map((r) => ({ id: r.id, kind: r.kind, file_name: r.file_name, design: r.design, by_name: r.by_name, at: r.at, list: Number(r.list_cents), price: Number(r.price_cents),
  cost: manager ? Number(r.cost_cents) : null, sections: r.sections.map((s) => ({ index: s.index, catalog: s.catalog, group: s.group, maker: s.manufacturer_label, name: s.line_name, room: s.room, applies_to: s.applies_to,
    rates: manager ? { multiplier_e4: s.multiplier_e4, markup_bp: s.markup_bp } : null })) }));

type RecordedLine = { import_id: string; section: number; no: string; parent_no: string | null; code: string; description: string; qty: number; list_cents: number | null; price_cents: number | null; answer: string };
/**
 * ⚠ A LINE THAT SAYS IT IS A 2020 DESIGN'S IS ONE: its list price, its parts and what they came
 * to are the import's own record's, or the save is refused. (Asked only of lines the saved
 * document does not already hold as they are.)
 */
export async function designRefusal(lines: readonly EstimateLine[]): Promise<NextResponse | null> {
  if (lines.length === 0) return null;
  const no = (l: EstimateLine) => fail(422, "design_line", `${l.item || "A line"} says it is from a 2020 design, and the OMS has no record of it that way, so nothing was saved. Reload the page and try again.`);
  const plain = lines.find((l) => l.source.kind !== "design");
  if (plain) return no(plain);
  const ids = [...new Set(lines.flatMap((l) => (l.source.kind === "design" ? [l.source.import_id] : [])))], rows: RecordedLine[] = [];
  for (const id of ids) {
    const { data, error } = await supabase.from("estimate_import_lines").select("import_id, section, no, parent_no, code, description, qty, list_cents, price_cents, answer").eq("import_id", id).order("seq").limit(1000);
    if (error) return fail(500, "design_unavailable", "The 2020 design's record could not be read, so nothing was saved. Try again.");
    rows.push(...((data ?? []) as RecordedLine[]));
  }
  for (const l of lines) {
    const s = l.source;
    if (s.kind !== "design") continue;
    const mine = rows.filter((r) => r.import_id === s.import_id && r.section === s.section && r.answer !== "left_out"), own = mine.find((r) => r.no === s.no), parts = mine.filter((r) => r.parent_no === s.no);
    const unit = [own, ...parts].reduce((t, r) => t + Number(r?.price_cents ?? 0), 0);
    if (!own || own.code !== l.item || own.qty !== s.qty || Number(own.list_cents) !== s.list_cents || unit !== s.unit_cents || parts.length !== l.mods.length
        || parts.some((r, i) => { const m = l.mods[i]; return r.no !== m.no || r.code !== m.code || r.qty !== m.qty || Number(r.list_cents) !== m.list_cents || Number(r.price_cents) !== m.cents; })) return no(l);
  }
  return null;
}
