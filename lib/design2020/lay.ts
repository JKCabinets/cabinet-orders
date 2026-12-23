/**
 * ⚠ A 2020 DESIGN'S LINES LAID INTO AN ESTIMATE'S DOCUMENT (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46). Pure: a new document each time; the server saves it
 * with the import's record, in one step (lib/design2020/server).
 *
 *   layDesign      a file for the first time: its room, its finish, its lines by what they
 *                  are -- or, REVISED, in place of the lines the last one brought. ⚠ Lines a
 *                  person added stay where they are; a line that is the same in both files
 *                  stays itself, with its words and whether it counts toward an offer.
 *   compareDesign  what that would change, said before it is done.
 *   repriceDesign  a draft's lines at the multiplier and markup of today, asked for.
 *
 * ⚠ A PRICE A MANAGER CHANGED (the line's differs from what the design came to) is never
 * lost without being asked about: revised, the person chooses; recalculated, it is kept.
 */
import {
  LIMITS, newCategory, newFinish, newId, newLine, newRoom, type CategoryKind, type CountsAs, type DesignSource, type EstimateCategory, type EstimateDoc, type EstimateFinish, type EstimateLine, type EstimateRoom,
} from "@/lib/estimateDoc";
import { isListed } from "@/lib/estimateMakers";
import { lineCents } from "@/lib/estimateMath";
import { costOfShares, eachPrice, listShare, type Rates, type Share } from "./price";
import type { Plan, PlanItem, PlanSection } from "./plan";
import type { Place } from "./types";

const KIND_OF: Record<CountsAs, CategoryKind> = { cabinet: "cabinets", panel: "panels", filler: "panels", door: "panels", trim: "molding", hardware: "hardware", accessory: "accessories", none: "accessories" };
/** A room's groups in this order, cabinets first: where a new one goes among those there. */
const ORDER: CategoryKind[] = ["cabinets", "panels", "molding", "hardware", "accessories", "other"];
const placeFor = (cats: readonly EstimateCategory[], kind: CategoryKind): number => cats.reduce((at, c, i) => (ORDER.indexOf(c.kind) <= ORDER.indexOf(kind) ? i + 1 : at), 0);
type DesignLine = EstimateLine & { source: DesignSource };
const isOf = (l: EstimateLine, id: string): l is DesignLine => l.source.kind === "design" && l.source.import_id === id;
/** A Manager's price stands on it: not what the design came to. */
export const priceChanged = (l: EstimateLine): boolean => l.source.kind === "design" && l.unit_cents !== l.source.unit_cents;

/** Every line of one import, with where it is. */
export function linesOf(doc: EstimateDoc, id: string): { room: EstimateRoom; cat: EstimateCategory; line: DesignLine }[] {
  return doc.rooms.flatMap((room) => room.categories.flatMap((cat) => cat.lines.flatMap((l) => (isOf(l, id) ? [{ room, cat, line: l }] : []))));
}

const partsKey = (p: { code: string; qty: number; list: number | null }[]) => p.map((x) => `${x.code}×${x.qty}@${x.list}`).join("+");
/** (A $0.00 not answered yet is the same as one at no charge: it changes the line only once it is answered otherwise.) */
const itemKey = (i: PlanItem, section: number) => `${section}|${i.code}|${i.qty}|${i.list ?? 0}|${partsKey(i.parts.filter((p) => p.answer !== "left_out").map((p) => ({ ...p, list: p.list ?? 0 })))}`;
const lineKey = (l: DesignLine) => `${l.source.section}|${l.item}|${l.source.qty}|${l.source.list_cents}|${partsKey(l.mods.map((m) => ({ code: m.code, qty: m.qty, list: m.list_cents })))}`;

/** Which line of the last file each item of this one is: the same, or the same code changed. */
function match(old: DesignLine[], plan: Plan): Map<PlanItem, { line: DesignLine; same: boolean }> {
  const out = new Map<PlanItem, { line: DesignLine; same: boolean }>(), left = new Set(old);
  const items = plan.sections.flatMap((s) => s.items.filter((i) => !i.left_out).map((i) => ({ i, s: s.index })));
  for (const same of [true, false]) for (const { i, s } of items) {
    if (out.has(i)) continue;
    const line = [...left].find((l) => (same ? lineKey(l) === itemKey(i, s) : l.source.section === s && l.item === i.code));
    if (line) { out.set(i, { line, same }); left.delete(line); }
  }
  return out;
}

export interface Difference { no: string; code: string; words: string; was: number | null; now: number | null }
export interface Comparison {
  added: Difference[]; removed: Difference[]; changed: Difference[]; same: number;
  /** Lines the same in both files whose price a Manager changed: kept, or not, as chosen. */
  managers: { no: string; code: string; words: string; theirs: number; design: number }[];
  /** The imported lines' total: today; and with this file, a Manager's prices kept or not. */
  was: number; now_kept: number; now_design: number;
}
export function compareDesign(doc: EstimateDoc, replaces: string, plan: Plan): Comparison {
  const old = linesOf(doc, replaces).map((x) => x.line), m = match(old, plan), used = new Set([...m.values()].map((x) => x.line));
  const out: Comparison = { added: [], removed: [], changed: [], same: 0, managers: [], was: old.reduce((t, l) => t + lineCents(l), 0), now_kept: 0, now_design: 0 };
  for (const s of plan.sections) for (const i of s.items) {
    if (i.left_out) continue;
    const hit = m.get(i);
    out.now_design += i.amount;
    out.now_kept += hit?.same && priceChanged(hit.line) ? hit.line.unit_cents * i.qty : i.amount;
    if (!hit) out.added.push({ no: i.no, code: i.code, words: i.words, was: null, now: i.amount });
    else if (!hit.same) out.changed.push({ no: i.no, code: i.code, words: i.words, was: lineCents(hit.line), now: i.amount });
    else {
      out.same++;
      if (priceChanged(hit.line)) out.managers.push({ no: i.no, code: i.code, words: i.words, theirs: hit.line.unit_cents, design: i.unit });
    }
  }
  for (const l of old) if (!used.has(l)) out.removed.push({ no: l.source.no, code: l.item, words: l.description, was: lineCents(l), now: null });
  return out;
}

function lineFrom(i: PlanItem, s: PlanSection, importId: string, finishId: string | null, kept: { line: DesignLine; same: boolean } | undefined, keepPrices: boolean): EstimateLine {
  const source: DesignSource = { kind: "design", import_id: importId, section: s.index, no: i.no, qty: i.qty, list_cents: i.list ?? 0, unit_cents: i.unit, size: i.size.slice(0, LIMITS.name), note: i.note.slice(0, LIMITS.text) };
  const old = kept?.line;
  return {
    ...newLine(finishId), id: old?.id ?? newId("l"), item: i.code.slice(0, LIMITS.name), description: (old && old.description.trim() ? old.description : i.words).slice(0, LIMITS.text), qty_h: i.qty * 100,
    unit_cents: old && kept!.same && keepPrices && priceChanged(old) ? old.unit_cents : i.unit, eligible: old?.eligible ?? null, optional: old?.optional ?? false, source,
    mods: i.parts.filter((p) => p.answer !== "left_out").map((p) => ({ no: p.no.slice(0, 20), code: p.code.slice(0, LIMITS.name), words: p.words.slice(0, LIMITS.text), qty: p.qty, list_cents: p.list ?? 0, cents: p.each ?? 0 })),
    counts_as: i.counts_as,
  };
}

const lower = (s: string) => s.trim().toLowerCase();
/** The estimate with a design's lines in it -- `ids`, which line of the file each is -- or why it does not fit. */
export function layDesign(from: EstimateDoc, plan: Plan, places: readonly Place[], importId: string, revised: { replaces: string; keep_prices: boolean } | null = null):
    { doc: EstimateDoc; ids: Map<number, string> } | { problem: string } {
  const doc = structuredClone(from), ids = new Map<number, string>();
  const old = revised ? linesOf(doc, revised.replaces) : [], kept = revised ? match(old.map((x) => x.line), plan) : new Map<PlanItem, { line: DesignLine; same: boolean }>();
  // Where the last file's lines were: taken out, their places kept for what comes instead.
  const spot = new Map<EstimateCategory, number>(), oldRoom = new Map<number, { room: EstimateRoom; finish: string | null }>();
  for (const { room, cat, line } of old) {
    if (!spot.has(cat)) spot.set(cat, cat.lines.findIndex((l) => isOf(l, revised!.replaces)));
    if (!oldRoom.has(line.source.section)) oldRoom.set(line.source.section, { room, finish: line.finish_id });
  }
  const homeOf = new Map(old.map((x) => [x.line, x.cat]));
  for (const cat of spot.keys()) cat.lines = cat.lines.filter((l) => !isOf(l, revised!.replaces));

  const fresh = new Map<EstimateCategory, EstimateLine[]>();
  for (const s of plan.sections) {
    const items = s.items.filter((i) => !i.left_out);
    if (items.length === 0 || !s.line) continue;
    const p = places[s.index], was = oldRoom.get(s.index);
    let room = was && lower(was.room.name) === lower(p.room) ? was.room : doc.rooms.find((r) => lower(r.name) === lower(p.room));
    if (!room) {
      if (doc.rooms.length >= LIMITS.rooms) return { problem: `An estimate has at most ${LIMITS.rooms} rooms.` };
      doc.rooms.push(room = newRoom(p.room.trim().slice(0, LIMITS.name)));
    }
    // The finish: the one these lines were under; else the same one there; else a blank row waiting; else its own.
    const want = { applies_to: p.applies_to.trim().slice(0, LIMITS.name), maker: s.line.manufacturer, maker_other: isListed(s.line.manufacturer) ? "" : s.line.manufacturer_label, door_style: p.door_style.trim().slice(0, LIMITS.name), finish: p.finish.trim().slice(0, LIMITS.name) };
    const same = (f: EstimateFinish) => f.maker === want.maker && lower(f.door_style) === lower(want.door_style) && lower(f.finish) === lower(want.finish) && lower(f.applies_to) === lower(want.applies_to);
    let f = (was?.room === room && was.finish ? room.finishes.find((x) => x.id === was.finish) : undefined) ?? room.finishes.find(same)
      ?? room.finishes.find((x) => x.maker === "" && !x.door_style.trim() && !x.finish.trim() && (!x.applies_to.trim() || lower(x.applies_to) === lower(want.applies_to)));
    if (f) Object.assign(f, want);
    else {
      if (room.finishes.length >= LIMITS.finishes) return { problem: `${room.name}: at most ${LIMITS.finishes} finishes.` };
      room.finishes.push(f = { ...newFinish(), ...want });
    }
    for (const i of items) {
      const hit = kept.get(i), line = lineFrom(i, s, importId, f.id, hit, revised?.keep_prices ?? false);
      ids.set(i.line, line.id);
      for (const x of i.parts) if (x.answer !== "left_out") ids.set(x.line, line.id);
      const kind = KIND_OF[i.counts_as], room1 = room, size = (c: EstimateCategory) => c.lines.length + (fresh.get(c)?.length ?? 0);
      const home = hit ? homeOf.get(hit.line) : undefined;
      let cat = home && room1.categories.includes(home) && size(home) < LIMITS.linesPerCategory ? home
        : room1.categories.find((c) => c.kind === kind && c.method === "lines" && size(c) < LIMITS.linesPerCategory);
      // An empty group waiting for its one amount takes the lines instead; one with an amount is left alone.
      if (!cat) { cat = room1.categories.find((c) => c.kind === kind && c.method === "amount" && c.amount_cents === 0 && c.lines.length === 0); if (cat) cat.method = "lines"; }
      if (!cat) {
        if (room1.categories.length >= LIMITS.categories) return { problem: `${room1.name}: at most ${LIMITS.categories} categories.` };
        room1.categories.splice(placeFor(room1.categories, kind), 0, cat = newCategory(kind));
      }
      fresh.set(cat, [...(fresh.get(cat) ?? []), line]);
    }
  }
  for (const [cat, lines] of fresh) cat.lines.splice(spot.get(cat) ?? cat.lines.length, 0, ...lines);
  // A group the last file made and this one leaves empty goes; one with a discount, or a typed number, stays for a person.
  for (const r of doc.rooms) r.categories = r.categories.filter((c) => !(spot.has(c) && c.method === "lines" && c.lines.length === 0 && c.discounts.length === 0 && r.quantities[c.id] === undefined));
  if (doc.rooms.reduce((n, r) => n + r.categories.reduce((k, c) => k + c.lines.length, 0), 0) > LIMITS.lines) return { problem: `An estimate has at most ${LIMITS.lines.toLocaleString("en-US")} lines.` };
  return { doc, ids };
}

/** A draft's lines of one import at other rates, by section. A Manager's price stays. */
export function repriceDesign(from: EstimateDoc, id: string, to: { id: string; rates: ReadonlyMap<number, Rates> }): { doc: EstimateDoc; was: number; now: number; kept: number; prices: Map<string, { unit: number; each: Map<string, number> }> } {
  const doc = structuredClone(from), prices = new Map<string, { unit: number; each: Map<string, number> }>();
  let was = 0, now = 0, kept = 0;
  for (const { line } of linesOf(doc, id)) {
    const r = to.rates.get(line.source.section);
    if (!r) continue;
    was += lineCents(line);
    const theirs = priceChanged(line), each = new Map([[line.source.no, eachPrice(line.source.list_cents, line.source.qty, r)]]);
    line.mods = line.mods.map((m) => { const cents = eachPrice(m.list_cents, line.source.qty, r); each.set(m.no, cents); return { ...m, cents }; });
    const unit = [...each.values()].reduce((t, c) => t + c, 0);
    line.source = { ...line.source, import_id: to.id, unit_cents: unit };
    if (theirs) kept++; else line.unit_cents = unit;
    prices.set(line.source.no, { unit, each });
    now += lineCents(line);
  }
  return { doc, was, now, kept, prices };
}

/** ⚠ An Estimates Manager's figures: what the imported lines list at, cost, and sell for -- as they stand in the document now. */
export function designMoney(doc: EstimateDoc, rates: ReadonlyMap<string, ReadonlyMap<number, Pick<Rates, "multiplier_e4">>>): { list: number; cost: number; price: number; lines: number; others: number } {
  const by = new Map<string, { shares: Share[]; r: Pick<Rates, "multiplier_e4"> }>();
  let price = 0, lines = 0, others = 0;
  for (const room of doc.rooms) for (const c of room.categories) for (const l of c.method === "lines" ? c.lines : []) {
    const s = l.source;
    if (s.kind !== "design") { if (lineCents(l) > 0) others++; continue; }
    const r = rates.get(s.import_id)?.get(s.section);
    if (!r) continue;
    const key = `${s.import_id}|${s.section}`, g = by.get(key) ?? { shares: [], r };
    g.shares.push(listShare(s.list_cents, s.qty, l.qty_h), ...l.mods.map((m) => listShare(m.list_cents, s.qty, l.qty_h)));
    by.set(key, g); price += lineCents(l); lines++;
  }
  const sums = [...by.values()].map((g) => costOfShares(g.shares, g.r));
  return { list: sums.reduce((t, x) => t + x.list, 0), cost: sums.reduce((t, x) => t + x.cost, 0), price, lines, others };
}
