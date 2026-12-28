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
import type { EstimateDoc, EstimateLine } from "@/lib/estimateDoc";
import type { Rates } from "./price";
import type { PriorLine, Report } from "./types";

const fail = (status: number, error: string, message: string) => NextResponse.json({ error, message }, { status });

/** A catalog of an import, as its record keeps it. ⚠ The rates and the cost are the Managers'. */
export interface RecordSection {
  index: number; catalog: string; release: string; group: string; manufacturer: string; manufacturer_label: string;
  /** ⚠ Null: another product's catalog that no rule prices. Its lines have typed prices, and typed costs (§6.47). */
  line_id: number | null; line_name: string; line_version: number | null;
  multiplier_e4: number | null; markup_bp: number | null; room: string; applies_to: string; door_style: string; finish: string; read: number; list_cents: number; cost_cents: number; price_cents: number;
  /** ⚠ In the file, and not chosen (§6.48): its lines are kept as left out, and nothing of it is on the estimate. */
  skipped?: boolean;
  /** ⚠ In words, for the history: a subtotal of 2020's off by its own rounding, what it printed that is no item, a charge given other words (§6.48). */
  notes?: string[];
}
// ── The designs an estimate holds ──────────────────────────────────────────
const IMPORT_COLUMNS = "id, number, revision, kind, report, replaces, file_name, file_sha256, design, sections, list_cents, cost_cents, price_cents, by_name, at";
export interface ImportRow { id: string; number: number; revision: number; kind: "imported" | "revised" | "recalculated"; report: Report; replaces: string | null; file_name: string; file_sha256: string; design: string; sections: RecordSection[]; list_cents: number; cost_cents: number; price_cents: number; by_name: string; at: string }
export async function importsOf(ids: readonly string[]): Promise<ImportRow[] | { error: string }> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("estimate_imports").select(IMPORT_COLUMNS).in("id", ids as string[]).order("at", { ascending: true });
  return error ? { error: error.message } : ((data ?? []) as ImportRow[]);
}
/** An import as a page knows it. `rates` and `cost`: an Estimates Manager's, else null. */
export interface DesignInfo {
  id: string; kind: ImportRow["kind"]; report: Report; file_name: string; design: string; by_name: string; at: string; list: number; price: number; cost: number | null;
  sections: { index: number; catalog: string; group: string; maker: string; name: string; room: string; applies_to: string; rates: Rates | null; notes: string[] }[];
  /** The file's catalogs that were not chosen. */
  skipped: string[];
}
export const designsFor = (rows: readonly ImportRow[], manager: boolean): DesignInfo[] => rows.map((r) => ({ id: r.id, kind: r.kind, report: r.report, file_name: r.file_name, design: r.design, by_name: r.by_name, at: r.at, list: Number(r.list_cents), price: Number(r.price_cents),
  cost: manager ? Number(r.cost_cents) : null, skipped: r.sections.filter((s) => s.skipped).map((s) => s.catalog), sections: r.sections.filter((s) => !s.skipped).map((s) => ({ index: s.index, catalog: s.catalog, group: s.group, maker: s.manufacturer_label, name: s.line_name, room: s.room, applies_to: s.applies_to, notes: s.notes ?? [],
    rates: manager && s.multiplier_e4 !== null && s.markup_bp !== null ? { multiplier_e4: s.multiplier_e4, markup_bp: s.markup_bp } : null })) }));

/** An import's own lines, as answered: what a revised design is held against (lib/design2020/lay). */
export async function linesOfImport(id: string, sections: readonly RecordSection[]): Promise<PriorLine[] | { error: string }> {
  // ⚠ (A catalog that was not chosen says nothing about one that is now: its lines were never answered.)
  const release = new Map(sections.filter((s) => !s.skipped).map((s) => [s.index, s.release])), out: PriorLine[] = [];
  for (let page = 0; page < 5; page++) {
    const { data, error } = await supabase.from("estimate_import_lines").select("seq, section, no, parent_no, code, description, qty, exported_cents, list_cents, amount_cents, answer, estimate_line").eq("import_id", id).order("seq").range(page * 1000, page * 1000 + 999);
    if (error) return { error: error.message };
    const cents = (v: unknown) => (v === null ? null : Number(v));
    for (const r of (data ?? []) as (Omit<PriorLine, "release"> & { section: number })[]) if (release.has(r.section)) out.push({ release: release.get(r.section) ?? "", no: r.no, parent_no: r.parent_no, code: r.code, description: r.description, qty: r.qty, exported_cents: cents(r.exported_cents), list_cents: cents(r.list_cents), amount_cents: cents(r.amount_cents), answer: r.answer, estimate_line: r.estimate_line });
    if (!data || data.length < 1000) break;
  }
  return out;
}

// ── What a person typed an item costs ──────────────────────────────────────
/**
 * ⚠ THE DEALER COST OF ONE, typed by an Estimates Manager for what no multiplier prices (§6.47):
 * by the line's id (a group's one amount: the group's). The newest saved counts; one taken off
 * is null: missing, never $0.00. A copy of an estimate, or a draft that became another's next
 * revision, keeps its lines' ids: until this number has a cost of its own, the newest there is.
 */
export async function costsOf(number: number, ids: readonly string[]): Promise<Record<string, number> | { error: string }> {
  const own = new Map<string, number | null>(), any = new Map<string, number | null>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from("estimate_line_costs").select("number, line_id, each_cents").in("line_id", ids.slice(i, i + 200) as string[]).order("id", { ascending: true }).limit(5000);
    if (error) return { error: error.message };
    for (const r of (data ?? []) as { number: number; line_id: string; each_cents: number | null }[]) {
      const v = r.each_cents === null ? null : Number(r.each_cents);
      any.set(r.line_id, v);
      if (Number(r.number) === number) own.set(r.line_id, v);
    }
  }
  return Object.fromEntries(ids.flatMap((id): [string, number][] => { const v = own.has(id) ? own.get(id)! : any.get(id) ?? null; return v === null ? [] : [[id, v]]; }));
}
/** Everything of a document a cost can be typed for. */
export const costIds = (d: EstimateDoc): string[] => d.rooms.flatMap((r) => r.categories.flatMap((c) => (c.method === "amount" ? [c.id] : c.lines.map((l) => l.id))));

type RecordedLine = { import_id: string; section: number; no: string; parent_no: string | null; code: string; description: string; qty: number; list_cents: number | null; price_cents: number | null; amount_cents: number | null; answer: string };
/** Not in the estimate by that import. */
const OUT = ["left_out", "history", "kept_own"];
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
    const { data, error } = await supabase.from("estimate_import_lines").select("import_id, section, no, parent_no, code, description, qty, list_cents, price_cents, amount_cents, answer").eq("import_id", id).order("seq").limit(1000);
    if (error) return fail(500, "design_unavailable", "The 2020 design's record could not be read, so nothing was saved. Try again.");
    rows.push(...((data ?? []) as RecordedLine[]));
  }
  for (const l of lines) {
    const s = l.source;
    if (s.kind !== "design") continue;
    const mine = rows.filter((r) => r.import_id === s.import_id && r.section === s.section && !OUT.includes(r.answer)), own = mine.find((r) => r.no === s.no), parts = mine.filter((r) => r.parent_no === s.no);
    const unit = [own, ...parts].reduce((t, r) => t + Number(r?.price_cents ?? 0), 0);
    if (!own || own.code !== l.item || own.qty !== s.qty || Number(own.list_cents) !== s.list_cents || unit !== s.unit_cents || (own.amount_cents === null ? undefined : Number(own.amount_cents)) !== s.amount_cents || (own.answer === "selling") !== (s.selling === true) || parts.length !== l.mods.length
        || parts.some((r, i) => { const m = l.mods[i]; return r.no !== m.no || r.code !== m.code || r.qty !== m.qty || Number(r.list_cents) !== m.list_cents || Number(r.price_cents) !== m.cents; })) return no(l);
  }
  return null;
}
