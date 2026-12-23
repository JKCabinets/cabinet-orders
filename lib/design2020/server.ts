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
import type { CountsAs, EstimateDoc } from "@/lib/estimateDoc";
import { compareDesign, linesOf, type Comparison } from "./lay";
import { costOf, type Rates } from "./price";
import { planImport, roomFrom, type Plan, type PlanItem, type PlanPart, type Question, type Stop } from "./plan";
import { readCabinetList } from "./read";
import type { RecordSection } from "./record";
import type { Answer, Answers, Place, PricedLine, Remembered, TypeAnswers } from "./types";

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
  replaces: string | null; keep_prices: boolean;
}
const TYPES = ["cabinet", "panel", "filler", "door", "trim", "hardware", "accessory"];
const money = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && Math.abs(v) <= 10_000_000_000;
function readAnswer(v: unknown): Answer | null {
  if (!isObj(v)) return null;
  switch (v.kind) {
    case "no_charge": case "leave_out": case "own": return { kind: v.kind };
    case "price": return money(v.list_cents) ? { kind: "price", list_cents: v.list_cents, confirmed: v.confirmed === true } : null;
    case "correct": return typeof v.code === "string" && v.code.length <= 120 && money(v.qty) && money(v.list_cents) ? { kind: "correct", code: v.code, qty: v.qty, list_cents: v.list_cents } : null;
    default: return null;
  }
}
export function readAsked(body: unknown): Asked | NextResponse {
  if (!isObj(body) || typeof body.text !== "string" || typeof body.file_name !== "string") return fail(422, "file", "Choose the file 2020 exported.");
  if (body.text.length > FILE_MAX) return fail(422, "file", "That file is too large to be a Cabinet List.");
  const answers: Answers = {}, types: TypeAnswers = {};
  for (const [k, v] of Object.entries(isObj(body.answers) ? body.answers : {})) { const a = /^\d{1,6}$/.test(k) ? readAnswer(v) : null; if (a) answers[k] = a; }
  for (const [k, v] of Object.entries(isObj(body.types) ? body.types : {})) if (k.length <= 120 && typeof v === "string" && TYPES.includes(v)) types[k] = v as TypeAnswers[string];
  const text = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").slice(0, 120) : "");
  const places = Array.isArray(body.places) ? body.places.slice(0, 100).map((p) => { const x = isObj(p) ? p : {}; return { room: text(x.room), applies_to: text(x.applies_to), door_style: text(x.door_style), finish: text(x.finish) }; }) : null;
  return { file_name: (body.file_name.split(/[\\/]/).pop() ?? "").trim().slice(0, 200) || "design.csv", text: body.text, answers, types, places,
    remember: Array.isArray(body.remember) ? body.remember.filter((x): x is string => typeof x === "string").slice(0, 500) : [],
    replaces: typeof body.replaces === "string" && /^[0-9a-f-]{36}$/.test(body.replaces) ? body.replaces : null, keep_prices: body.keep_prices !== false };
}

/** The plan of a file, against this draft; and where each catalog's lines go, as asked or as it is best guessed. */
export async function planFor(asked: Asked, doc: EstimateDoc): Promise<{ plan: Plan; places: Place[]; compare: Comparison | null } | NextResponse> {
  const read = readCabinetList(asked.text);
  if ("problem" in read) return fail(422, "not_a_list", read.problem);
  const [lines, kept] = await Promise.all([pricedLines(), rememberedAnswers()]);
  if ("error" in lines || "error" in kept) return fail(500, "pricing_unavailable", "Cabinet Pricing could not be read, so nothing was imported. Try again.");
  if (asked.replaces && linesOf(doc, asked.replaces).length === 0) return fail(409, "not_there", "The lines this design would replace are not in the estimate any more. Import it as a new design.");
  const plan = planImport(read.list, lines, kept, asked.answers, asked.types);
  return { plan, places: asked.places?.length === plan.sections.length ? asked.places : guessPlaces(plan, doc, asked.replaces), compare: asked.replaces ? compareDesign(doc, asked.replaces, plan) : null };
}
function guessPlaces(plan: Plan, doc: EstimateDoc, replaces: string | null): Place[] {
  const old = replaces ? linesOf(doc, replaces) : [];
  const named = roomFrom(plan.design), room = named || (doc.rooms.length === 1 ? doc.rooms[0].name : "");
  return plan.sections.map((s, i) => {
    const was = old.find((x) => x.line.source.section === s.index), f = was?.room.finishes.find((x) => x.id === was.line.finish_id);
    return { room: was?.room.name || room, applies_to: f?.applies_to || (i === 0 ? "Main cabinets" : ""), door_style: s.door || f?.door_style || "", finish: s.finish || f?.finish || "" };
  });
}
/** What is still to be filled in before it can be added: each with its catalog. */
export function placeProblems(plan: Plan, places: readonly Place[]): { section: number; field: keyof Place; text: string }[] {
  const out: { section: number; field: keyof Place; text: string }[] = [], used = plan.sections.filter((s) => s.items.some((i) => !i.left_out));
  for (const s of used) {
    const p = places[s.index], room = p.room.trim().toLowerCase();
    if (!room) out.push({ section: s.index, field: "room", text: `Name the room for catalog ${s.catalog}.` });
    else if (!p.applies_to.trim() && used.some((x) => x !== s && places[x.index].room.trim().toLowerCase() === room)) out.push({ section: s.index, field: "applies_to", text: `Say what catalog ${s.catalog} is for, such as Island: two catalogs are in this room.` });
  }
  return out;
}

// ── What a browser is shown ────────────────────────────────────────────────
export interface PreviewPart {
  line: number; no: string; code: string; words: string; kind: PlanPart["kind"]; qty: number; size: string; hinge: string; note: string;
  exported: number | null; as_printed: string | null; list: number | null; price: number | null; cost: number | null; answer: PlanPart["answer"]; remembered: boolean;
}
export type PreviewItem = PreviewPart & { counts_as: CountsAs; parts: PreviewPart[]; amount: number; pending: boolean; left_out: boolean };
export interface PreviewSection {
  index: number; catalog: string; group: string; maker: string; name: string; items: PreviewItem[]; read: number; count: number | null; list: number; price: number; cost: number | null;
  counts: Partial<Record<Exclude<CountsAs, "none">, number>>; parts: number; left_out: number; rates: Rates | null;
}
export interface Preview {
  file_name: string; design: string; sections: PreviewSection[]; places: Place[]; stops: Stop[]; questions: Question[]; notes: string[];
  list: number; price: number; cost: number | null; ready: boolean; open: number; compare: Comparison | null; manager: boolean;
  needs: { section: number; field: keyof Place; text: string }[];
}
export function forBrowser(asked: Asked, x: { plan: Plan; places: Place[]; compare: Comparison | null }, manager: boolean): Preview {
  const { plan, places } = x;
  return {
    file_name: asked.file_name, design: plan.design, places, stops: plan.stops, questions: plan.questions, notes: plan.notes, list: plan.list, price: plan.price, cost: manager ? plan.cost : null,
    ready: plan.ready, open: plan.open, compare: x.compare, manager, needs: plan.stops.length ? [] : placeProblems(plan, places),
    sections: plan.sections.map((s) => {
      const r = s.line && manager && s.line.multiplier_e4 !== null && s.line.markup_bp !== null ? { multiplier_e4: s.line.multiplier_e4, markup_bp: s.line.markup_bp } : null;
      const part = (p: PlanPart, i: PlanItem): PreviewPart => ({ line: p.line, no: p.no, code: p.code, words: p.words, kind: p.kind, qty: p.qty, size: p.size, hinge: p.hinge, note: p.note, exported: p.exported, as_printed: p.as_printed,
        list: p.list, price: p.each === null || p.answer === "left_out" ? null : p.each * i.qty, cost: r && p.list !== null && p.answer !== "left_out" ? costOf(p.list, r) : null, answer: p.answer, remembered: p.remembered });
      return { index: s.index, catalog: s.catalog, group: s.group, maker: s.line?.manufacturer_label ?? "", name: s.line?.name ?? "", read: s.read, count: s.count, list: s.list, price: s.price, cost: manager ? s.cost : null,
        counts: s.counts, parts: s.parts, left_out: s.left_out, rates: r,
        items: s.items.map((i) => ({ ...part(i, i), counts_as: i.counts_as, parts: i.parts.map((p) => part(p, i)), amount: i.amount, pending: i.pending, left_out: i.left_out })) };
    }),
  };
}

// ── The record ─────────────────────────────────────────────────────────────
export function recordOf(plan: Plan, places: readonly Place[], asked: Asked, id: string, ids: ReadonlyMap<number, string>, by: string, extra: { kind: "imported" | "revised"; replaces: string | null; was_cents: number | null }) {
  const sections: RecordSection[] = plan.sections.map((s) => ({ index: s.index, catalog: s.catalog, release: s.release, group: s.group, manufacturer: s.line!.manufacturer, manufacturer_label: s.line!.manufacturer_label,
    line_id: s.line!.id, line_name: s.line!.name, line_version: s.line!.version, multiplier_e4: s.line!.multiplier_e4!, markup_bp: s.line!.markup_bp!, ...places[s.index], read: s.read, list_cents: s.list, cost_cents: s.cost, price_cents: s.price }));
  let seq = 0;
  const lines = plan.sections.flatMap((s) => s.items.flatMap((i) => [i as PlanPart, ...i.parts].map((p) => {
    const out = p.answer === "left_out", asIs = p.answer === "as_exported";
    return { seq: ++seq, section: s.index, no: p.no, parent_no: p === (i as PlanPart) ? null : i.no, code: p.code.slice(0, 120) || "?", description: p.words, counts_as: p === (i as PlanPart) ? i.counts_as : null, qty: Math.max(0, p.qty),
      width: p.width, height: p.height, depth: p.depth, hinge: p.hinge, note: p.note, exported_cents: p.exported, as_printed: p.as_printed, list_cents: out ? null : p.list, price_cents: out ? null : p.each,
      answer: p.answer ?? "left_out", answered_by_name: asIs || p.with_parent || p.remembered ? "" : by, remembered: p.remembered, estimate_line: out ? null : ids.get(p.line) ?? null };
  })));
  return { record: { id, kind: extra.kind, replaces: extra.replaces ?? "", was_cents: extra.was_cents, file_name: asked.file_name, file_sha256: createHash("sha256").update(asked.text, "utf8").digest("hex"), file_text: asked.text,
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
