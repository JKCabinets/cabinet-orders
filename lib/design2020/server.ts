/**
 * A 2020 DESIGN INTO AN ESTIMATE, ON THE SERVER (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46). The browser sends the file and the answers, and
 * nothing else of it is believed: what the preview showed is worked out again here, from the
 * file, Cabinet Pricing as it is now and what is remembered, and saved with the import's
 * record in one step of the database (estimate_design_save).
 *
 * ⚠ COST, MULTIPLIER, MARKUP AND PROFIT leave here for an Estimates Manager alone: each
 * answer to a browser is built by `forBrowser` (or lib/design2020/record's `designsFor`), which leaves them out
 * for anyone else. Nothing here is imported by the customer's page or routes.
 */
import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { designsOf, type CountsAs, type EstimateDoc } from "@/lib/estimateDoc";
import { estimateTotals } from "@/lib/estimateMath";
import { besideAmounts, catalogsOf, compareDesign, findDoubles, layDesign, linesOf, overlapOf, replacedBy, wordsFor, type Choosing, type Comparison, type OldDesign } from "./lay";
import { costOf, type Rates } from "./price";
import { isOut, planImport, roomFrom, type Hold, type Plan, type PlanItem, type PlanPart, type Question, type Stop } from "./plan";
import { readDesign } from "./read";
import { importsOf, linesOfImport, type ImportRow, type RecordSection } from "./record";
import type { Answer, Answers, Double, Doubles, Overrides, Place, PricedLine, Remembered, Report, TypeAnswers } from "./types";

export const FILE_MAX = 1_000_000;
const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error, message, ...extra }, { status });
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// ── Cabinet Pricing, and what is remembered ────────────────────────────────
export const LINE_COLUMNS = "id, manufacturer, name, catalogs, groups, multiplier_e4, markup_bp, active, version, saved_by_name, saved_at";
export type LineRow = Omit<PricedLine, "manufacturer_label"> & { saved_by_name: string; saved_at: string };
/** Every cabinet line; one of a manufacturer taken off the list prices nothing. */
export async function pricedLines(): Promise<PricedLine[] | { error: string }> {
  const [l, m] = await Promise.all([supabase.from("cabinet_lines").select(LINE_COLUMNS).order("id"), supabase.from("manufacturers").select("key, label, active")]);
  if (l.error || m.error) return { error: (l.error ?? m.error)!.message };
  const makers = new Map((m.data ?? []).map((x) => [String(x.key), x as { label: string; active: boolean }]));
  return ((l.data ?? []) as LineRow[]).map((x) => ({ id: Number(x.id), manufacturer: x.manufacturer, manufacturer_label: makers.get(x.manufacturer)?.label ?? x.manufacturer, name: x.name, catalogs: x.catalogs, groups: x.groups,
    multiplier_e4: x.multiplier_e4, markup_bp: x.markup_bp, active: x.active && makers.get(x.manufacturer)?.active !== false, version: x.version }));
}
export async function rememberedAnswers(): Promise<Remembered[] | { error: string }> {
  const out: Remembered[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await supabase.from("design_code_answers").select("kind, manufacturer, catalog, code, answer").is("removed_at", null).order("id").range(page * 1000, page * 1000 + 999);
    if (error) return { error: error.message };
    out.push(...((data ?? []) as Remembered[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// ── What a browser sends ───────────────────────────────────────────────────
export interface Asked {
  file_name: string; text: string; answers: Answers; types: TypeAnswers; places: Place[] | null;
  /** The questions whose answer is kept, by id. */
  remember: string[];
  /** The import this file takes the place of. */
  replaces: string | null;
  /** Items typed on the estimate already: whose stays. And a Manager's prices: kept or not. */
  doubles: Doubles; overrides: Overrides;
  /** ⚠ The same design is on the estimate already, and this is a second one: said on purpose. */
  second: boolean;
  /** ⚠ The file's catalogs that are wanted (§6.48), by their place in it; null: all of them. */
  catalogs: number[] | null;
}
const TYPES = ["cabinet", "panel", "filler", "door", "trim", "hardware", "accessory"];
const money = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && Math.abs(v) <= 10_000_000_000;
function readAnswer(v: unknown): Answer | null {
  if (!isObj(v)) return null;
  switch (v.kind) {
    case "no_charge": case "leave_out": case "own": case "rule": return { kind: v.kind };
    case "selling": return money(v.price_cents) ? { kind: "selling", price_cents: v.price_cents } : null;
    case "price": return money(v.list_cents) ? { kind: "price", list_cents: v.list_cents, confirmed: v.confirmed === true } : null;
    case "correct": return typeof v.code === "string" && v.code.length <= 120 && money(v.qty) && money(v.list_cents) ? { kind: "correct", code: v.code, qty: v.qty, list_cents: v.list_cents } : null;
    default: return null;
  }
}
export function readAsked(body: unknown): Asked | NextResponse {
  if (!isObj(body) || typeof body.text !== "string" || typeof body.file_name !== "string") return fail(422, "file", "Choose the file 2020 exported.");
  if (body.text.length > FILE_MAX) return fail(422, "file", "That file is too large to be a 2020 Quote.");
  const answers: Answers = {}, types: TypeAnswers = {}, doubles: Doubles = {}, overrides: Overrides = {};
  for (const [k, v] of Object.entries(isObj(body.doubles) ? body.doubles : {})) if (/^\d{1,6}$/.test(k) && (v === "file" || v === "mine" || v === "both")) doubles[k] = v;
  for (const [k, v] of Object.entries(isObj(body.overrides) ? body.overrides : {})) if (/^\d{1,6}$/.test(k) && (v === "keep" || v === "use" || v === "same" || v === "unsure")) overrides[k] = v;
  for (const [k, v] of Object.entries(isObj(body.answers) ? body.answers : {})) { const a = /^\d{1,6}$/.test(k) ? readAnswer(v) : null; if (a) answers[k] = a; }
  for (const [k, v] of Object.entries(isObj(body.types) ? body.types : {})) if (k.length <= 120 && typeof v === "string" && TYPES.includes(v)) types[k] = v as TypeAnswers[string];
  const text = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").slice(0, 120) : "");
  const places = Array.isArray(body.places) ? body.places.slice(0, 100).map((p) => { const x = isObj(p) ? p : {}; return { room: text(x.room), applies_to: text(x.applies_to), door_style: text(x.door_style), finish: text(x.finish) }; }) : null;
  return { file_name: (body.file_name.split(/[\\/]/).pop() ?? "").trim().slice(0, 200) || "design.csv", text: body.text, answers, types, places,
    remember: Array.isArray(body.remember) ? body.remember.filter((x): x is string => typeof x === "string").slice(0, 500) : [],
    replaces: typeof body.replaces === "string" && /^[0-9a-f-]{36}$/.test(body.replaces) ? body.replaces : null, doubles, overrides, second: body.second === true,
    catalogs: Array.isArray(body.catalogs) ? [...new Set(body.catalogs.filter((x): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < 1000))].slice(0, 100) : null };
}

/** ⚠ This file's design is on the estimate already: the same file, or the same design read before, from either report. */
export interface SameDesign { id: string; file_name: string; report: Report; by_name: string; at: string; exact: boolean; same: number; of: number;
  /** Its catalogs that were left out on purpose, by name. */
  skipped: string[] }
export interface Worked {
  plan: Plan; places: Place[]; compare: Comparison | null; old: OldDesign | null; same: SameDesign | null; choosing: Choosing;
  /** The estimate's own total: now, and with this file. */
  totals: { was: number; now: number } | null;
  /** Cabinet Pricing has other rates today than the design this one replaces was priced at. */
  pricing_moved: boolean;
  /** The catalogs, by name, with lines on the estimate now; and those not chosen in the design this one replaces. */
  there: ReadonlySet<string>; old_skipped: ReadonlySet<string>;
}
/** The catalogs an estimate has lines of, by name. */
const onEstimate = (there: readonly ImportRow[], doc: EstimateDoc): Set<string> => new Set(there.flatMap((r) => { const at = new Set(linesOf(doc, r.id).map((x) => x.line.source.section)); return r.sections.filter((s) => at.has(s.index)).map((s) => s.catalog); }));
/** The plan of a file, against this draft; and where each catalog's lines go, as asked or as it is best guessed. */
export async function planFor(asked: Asked, doc: EstimateDoc, manager: boolean): Promise<Worked | NextResponse> {
  const read = readDesign(asked.text);
  if ("problem" in read) return fail(422, "not_a_list", read.problem);
  const skip = new Set(read.list.sections.flatMap((_, i) => (asked.catalogs && !asked.catalogs.includes(i) ? [i] : [])));
  if (skip.size === read.list.sections.length) return fail(422, "no_catalog", "Choose at least one catalog to import.");
  const [lines, kept, there] = await Promise.all([pricedLines(), rememberedAnswers(), importsOf(designsOf(doc))]);
  if ("error" in lines || "error" in kept || "error" in there) return fail(500, "pricing_unavailable", "Cabinet Pricing could not be read, so nothing was imported. Try again.");
  let old: OldDesign | null = null, was: ImportRow | undefined;
  if (asked.replaces) {
    was = there.find((x) => x.id === asked.replaces);
    if (!was || linesOf(doc, asked.replaces).length === 0) return fail(409, "not_there", "The lines this design would replace are not in the estimate any more. Import it as a new design.");
    const rows = await linesOfImport(was.id, was.sections);
    if ("error" in rows) return fail(500, "pricing_unavailable", "The design’s record could not be read, so nothing was imported. Try again.");
    old = { id: was.id, sections: was.sections, lines: rows, stays: new Set() };
    // ⚠ What is not chosen is not touched: its lines from the last file stay on the estimate.
    if (skip.size > 0) { const at = catalogsOf(old, planImport(read.list, lines, [], {}, {}, { skip })); old.stays = new Set([...skip].flatMap((i) => (at.has(i) ? [at.get(i)!] : []))); }
  }
  // ⚠ A revised design keeps the multiplier and markup the estimate was priced at (Garrett, 2026-12-23): only Recalculate prices brings today's.
  const own = new Map((was?.sections ?? []).flatMap((s) => (s.line_id !== null && s.multiplier_e4 !== null ? [[s.line_id, s] as const] : [])));
  const priced = lines.map((l): PricedLine => { const s = own.get(l.id); return s ? { ...l, multiplier_e4: s.multiplier_e4, markup_bp: s.markup_bp, version: s.line_version ?? l.version, active: true } : l; });
  const pricing_moved = lines.some((l) => { const s = own.get(l.id); return !!s && (s.multiplier_e4 !== l.multiplier_e4 || s.markup_bp !== l.markup_bp); });
  const choosing: Choosing = { overrides: asked.overrides, manager };
  const plan = planImport(read.list, priced, kept, asked.answers, asked.types, { doubles: findDoubles(doc, read.list.sections.filter((_, i) => !skip.has(i)), old, asked.doubles), prior: old?.lines ?? [], skip });
  const places = asked.places?.length === plan.sections.length ? asked.places : guessPlaces(plan, doc, old);
  if (!asked.replaces) plan.notes.push(...besideAmounts(doc, plan, places));
  const laid = plan.stops.length ? null : layDesign(doc, plan, places, crypto.randomUUID(), { ...choosing, old });
  return { plan, places, old, choosing, pricing_moved, compare: old && !plan.stops.length ? compareDesign(doc, old, plan, choosing) : null, same: asked.replaces ? null : sameDesign(asked, { design: read.list.design, sections: read.list.sections.filter((_, i) => !skip.has(i)) }, there, doc), there: onEstimate(there, doc), old_skipped: new Set(was?.sections.flatMap((s) => (s.skipped ? [s.catalog] : [])) ?? []),
    totals: laid && "doc" in laid ? { was: estimateTotals(doc).total, now: estimateTotals(laid.doc).total } : null };
}
function sameDesign(asked: Asked, list: { design: string; sections: Parameters<typeof overlapOf>[2] }, there: readonly ImportRow[], doc: EstimateDoc): SameDesign | null {
  const sha = hashOf(asked.text);
  // ⚠ A catalog of the same file that is not on the estimate yet (the sink, chosen later) is not the same design again: at least one of its catalogs is there.
  const shared = (r: ImportRow) => { const on = onEstimate([r], doc); return list.sections.some((s) => on.has(s.catalog)); };
  const found = there.map((r) => ({ r, exact: r.file_sha256 === sha, ...overlapOf(doc, r.id, list.sections) })).filter((x) => x.of > 0 && (shared(x.r) || (!x.exact && x.same > 0)))
    .filter((x) => x.exact || (list.design !== "" && x.r.design.toLowerCase() === list.design.toLowerCase()) || (x.of >= 3 && x.same * 5 >= x.of * 3)).sort((a, b) => Number(b.exact) - Number(a.exact) || b.same - a.same)[0];
  return found ? { id: found.r.id, file_name: found.r.file_name, report: found.r.report, by_name: found.r.by_name, at: found.r.at, exact: found.exact, same: found.same, of: found.of, skipped: found.r.sections.filter((s) => s.skipped).map((s) => s.catalog) } : null;
}
const hashOf = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");
function guessPlaces(plan: Plan, doc: EstimateDoc, replaced: OldDesign | null): Place[] {
  const old = replaced ? replacedBy(doc, replaced) : [], at = replaced ? catalogsOf(replaced, plan) : new Map<number, number>();
  const named = roomFrom(plan.design), room = named || (doc.rooms.length === 1 ? doc.rooms[0].name : ""), first = plan.sections.find((s) => !s.product && !s.skipped)?.index ?? 0;
  const lower = (t: string) => t.trim().toLowerCase();
  const out = plan.sections.map((s) => {
    const was = old.find((x) => x.line.source.section === at.get(s.index)), f = was?.room.finishes.find((x) => x.id === was.line.finish_id), into = was?.room.name || room;
    // A door style and finish chosen on the estimate already says what this catalog is for.
    const there = f ?? doc.rooms.filter((r) => !into || lower(r.name) === lower(into)).flatMap((r) => r.finishes).find((x) => x.applies_to.trim() && s.door && lower(x.door_style) === lower(s.door) && (!s.finish || lower(x.finish) === lower(s.finish)));
    return { room: into, applies_to: s.product ? "" : there?.applies_to || (s.index === first ? "Main cabinets" : ""), door_style: s.door || f?.door_style || "", finish: s.finish || f?.finish || "" };
  });
  // Another product goes with the cabinets it came with.
  for (const s of plan.sections) if (s.product && !out[s.index].room) out[s.index].room = out[first]?.room ?? "";
  return out;
}
/** What is still to be filled in before it can be added: each with its catalog. */
export function placeProblems(plan: Plan, places: readonly Place[]): { section: number; field: keyof Place; text: string }[] {
  const out: { section: number; field: keyof Place; text: string }[] = [], used = plan.sections.filter((s) => s.items.some((i) => !i.left_out));
  for (const s of used) {
    const p = places[s.index], room = p.room.trim().toLowerCase();
    if (!room) out.push({ section: s.index, field: "room", text: `Name the room for catalog ${s.catalog}.` });
    else if (!s.product && !p.applies_to.trim() && used.some((x) => x !== s && !x.product && places[x.index].room.trim().toLowerCase() === room)) out.push({ section: s.index, field: "applies_to", text: `Say what catalog ${s.catalog} is for, such as Island: two catalogs are in this room.` });
  }
  return out;
}

// ── What a browser is shown ────────────────────────────────────────────────
export interface PreviewPart {
  line: number; no: string; code: string; words: string; kind: PlanPart["kind"]; qty: number; size: string; hinge: string; note: string;
  exported: number | null; as_printed: string | null; list: number | null; price: number | null; cost: number | null; answer: PlanPart["answer"]; remembered: boolean;
}
export type PreviewItem = PreviewPart & { charge: boolean; selling: boolean; counts_as: CountsAs; parts: PreviewPart[]; amount: number; pending: boolean; left_out: boolean };
export interface PreviewSection {
  index: number; catalog: string; group: string; maker: string; name: string; product: boolean; items: PreviewItem[]; selling: number; read: number; count: number | null; list: number; price: number; cost: number | null;
  counts: Partial<Record<Exclude<CountsAs, "none">, number>>; parts: number; left_out: number; rates: Rates | null;
  /** ⚠ In the file, not chosen: shown by its name alone. `on`: lines of it are on the estimate. `last`: it was not chosen in the design this one replaces. */
  skipped: boolean; on: boolean; last_skipped: boolean; exported: number; door: string; finish: string;
}
export interface Preview {
  report: Report; file_name: string; design: string; sections: PreviewSection[]; selling: number; accounts: Plan["accounts"]; holds: Hold[]; doubles: Double[]; same_design: SameDesign | null; totals: { was: number; now: number } | null; pricing_moved: boolean; places: Place[]; stops: Stop[]; questions: Question[]; notes: string[];
  list: number; price: number; cost: number | null; rounded: boolean; ready: boolean; open: number; compare: Comparison | null; manager: boolean;
  needs: { section: number; field: keyof Place; text: string }[];
}
export function forBrowser(asked: Asked, x: Worked, manager: boolean): Preview {
  const { plan, places } = x, waits = (x.compare?.open ?? 0) + (x.same && !asked.second ? 1 : 0);
  return {
    report: plan.report, selling: plan.selling, accounts: plan.accounts, holds: plan.holds, doubles: plan.doubles, same_design: asked.second ? null : x.same, totals: x.totals, pricing_moved: x.pricing_moved,
    file_name: asked.file_name, design: plan.design, places, stops: plan.stops, questions: plan.questions, notes: plan.notes, list: plan.list, price: plan.price, cost: manager ? plan.cost : null, rounded: plan.rounded,
    ready: plan.ready && waits === 0, open: plan.open + waits, compare: x.compare, manager, needs: plan.stops.length ? [] : placeProblems(plan, places),
    sections: plan.sections.map((s) => {
      const r = s.line && manager && !s.skipped && s.line.multiplier_e4 !== null && s.line.markup_bp !== null ? { multiplier_e4: s.line.multiplier_e4, markup_bp: s.line.markup_bp } : null;
      const part = (p: PlanPart, i: PlanItem): PreviewPart => ({ line: p.line, no: p.no, code: p.code, words: p.words, kind: p.kind, qty: p.qty, size: p.size, hinge: p.hinge, note: p.note, exported: p.exported, as_printed: p.as_printed,
        // (What a cabinet's own row comes to is the line's amount less what is under it: the rows add up to it, to the cent.)
        list: p.list, price: p.each === null || isOut(p.answer) ? null : p === (i as PlanPart) ? i.amount - i.parts.reduce((t, x) => t + (isOut(x.answer) ? 0 : (x.each ?? 0) * i.qty), 0) : p.each * i.qty,
        cost: r && !i.selling && p.list !== null && !isOut(p.answer) ? costOf(p.list, r) : null, answer: p.answer, remembered: p.remembered });
      return { index: s.index, catalog: s.catalog, group: s.group, maker: s.line?.manufacturer_label ?? catalogName(s.catalog), name: s.line?.name ?? "", product: s.product, selling: s.selling, read: s.read, count: s.count, list: s.list, price: s.price, cost: manager ? s.cost : null,
        counts: s.counts, parts: s.parts, left_out: s.left_out, rates: r, skipped: s.skipped, on: x.there.has(s.catalog), last_skipped: x.old_skipped.has(s.catalog), exported: s.exported, door: s.door, finish: s.finish,
        items: s.items.map((i) => ({ ...part(i, i), charge: i.charge, selling: i.selling, counts_as: i.counts_as, parts: i.parts.map((p) => part(p, i)), amount: i.amount, pending: i.pending, left_out: i.left_out })) };
    }),
  };
}

// ── The record ─────────────────────────────────────────────────────────────
/** "Blanco Canada_1136" -> "Blanco Canada". */
const catalogName = (c: string): string => c.replace(/_\d+$/, "").replace(/_/g, " ").trim();
export function recordOf(plan: Plan, places: readonly Place[], asked: Asked, id: string, ids: ReadonlyMap<number, string>, by: string, extra: { kind: "imported" | "revised"; replaces: string | null; was_cents: number | null }) {
  const sections: RecordSection[] = plan.sections.map((s) => ({ index: s.index, catalog: s.catalog, release: s.release, group: s.group, ...(s.skipped ? { skipped: true } : {}), ...(s.notes.length ? { notes: s.notes } : {}), manufacturer: s.line?.manufacturer ?? "", manufacturer_label: s.line?.manufacturer_label ?? catalogName(s.catalog),
    // (One not chosen is priced by nothing: Recalculate passes it by.)
    line_id: s.skipped ? null : s.line?.id ?? null, line_name: s.skipped ? "" : s.line?.name ?? "", line_version: s.skipped ? null : s.line?.version ?? null, multiplier_e4: s.skipped ? null : s.line?.multiplier_e4 ?? null, markup_bp: s.skipped ? null : s.line?.markup_bp ?? null, ...places[s.index], read: s.read, list_cents: s.list, cost_cents: s.cost, price_cents: s.price }));
  let seq = 0;
  const lines = plan.sections.flatMap((s) => s.items.flatMap((i) => [i as PlanPart, ...i.parts].map((p) => {
    const own = p === (i as PlanPart), out = isOut(p.answer), asIs = p.answer === "as_exported" || p.answer === "history" || (p.answer === "no_charge" && !plan.questions.some((q) => q.lines.includes(p.line)));
    return { seq: ++seq, section: s.index, no: p.no, parent_no: own ? null : i.no, code: p.code.slice(0, 120) || "?", description: own ? wordsFor(i, s, plan, places) : p.words, counts_as: own ? i.counts_as : null, qty: Math.max(0, p.qty),
      width: p.width, height: p.height, depth: p.depth, hinge: p.hinge, note: p.note, exported_cents: p.exported, as_printed: p.as_printed, list_cents: out ? null : p.list, price_cents: out ? null : p.each, amount_cents: out || !own ? null : i.amount,
      answer: p.answer ?? "left_out", answered_by_name: asIs || p.with_parent || p.remembered ? "" : by, remembered: p.remembered, estimate_line: out && p.answer !== "kept_own" ? null : ids.get(p.line) ?? null };
  })));
  return { record: { id, kind: extra.kind, report: plan.report, replaces: extra.replaces ?? "", was_cents: extra.was_cents, file_name: asked.file_name, file_sha256: hashOf(asked.text), file_text: asked.text,
    design: plan.design.slice(0, 200), sections, list_cents: plan.list, cost_cents: plan.cost, price_cents: plan.price }, lines };
}
/** What is to be remembered: an answer ticked, for this manufacturer, this catalog's release and this code; and what each code nobody knew was said to be. */
export function keepOf(plan: Plan, asked: Asked): Remembered[] {
  return plan.questions.flatMap((q): Remembered[] => {
    const s = plan.sections[q.section], a = q.answered;
    if (!s.line || !a || q.remembered) return [];
    if (q.kind === "type" && a.kind === "type") return [{ kind: "type", manufacturer: s.line.manufacturer, catalog: "", code: q.code, answer: a.as }];
    return q.kind === "zero" && asked.remember.includes(q.id) && (a.kind === "no_charge" || a.kind === "leave_out") ? [{ kind: "zero", manufacturer: s.line.manufacturer, catalog: s.release, code: q.code, answer: a.kind }] : [];
  });
}
