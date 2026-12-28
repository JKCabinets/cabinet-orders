/**
 * ⚠ A 2020 DESIGN'S LINES LAID INTO AN ESTIMATE'S DOCUMENT (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46 and §6.47). Pure: a new document each time; the server
 * saves it with the import's record, in one step (lib/design2020/server).
 *
 *   layDesign      a file for the first time: its room, its finish, its lines by what they
 *                  are -- or, REVISED, in place of the lines the last one brought. ⚠ Lines a
 *                  person added stay where they are; a line that is the same in both files
 *                  stays itself, with a description someone changed and whether it counts
 *                  toward an offer. A Quote takes a Cabinet List's place the same way: its
 *                  catalogs are paired by name, its items by code, never by number.
 *   compareDesign  what that would change, and WHY: the design, the list prices, a Manager's
 *                  prices. Said before it is done -- and all that "Check against a Quote" does.
 *   repriceDesign  a draft's lines at the multiplier and markup of today, asked for.
 *
 * ⚠ A PRICE A MANAGER SET (the line's differs from what the design came to) is a Manager's to
 * take off (§6.47). Its cabinet unchanged, it stays; changed, the line takes the design's
 * price and the Manager's is held beside it (doc.reviews) until a Manager looks: Send waits,
 * the draft does not. When a file has no sizes (a Quote), whether the cabinet is unchanged is
 * asked. A Manager doing the import chooses there and then.
 */
import {
  LIMITS, categoryName, filledLine, newCategory, newFinish, newId, newLine, newRoom, priceChanged, type CategoryKind, type CountsAs, type DesignSource, type EstimateCategory, type EstimateDoc, type EstimateFinish, type EstimateLine, type EstimateRoom,
  type PriceReview,
} from "@/lib/estimateDoc";
import { isListed } from "@/lib/estimateMakers";
import { lineCents } from "@/lib/estimateMath";
import { costOfShares, lineAmount, listShare, shares, unitOf, type Rates, type Share } from "./price";
import { isOut, type Plan, type PlanItem, type PlanSection } from "./plan";
import type { Double, Overrides, Place, PriorLine } from "./types";

export { priceChanged };

const KIND_OF: Record<CountsAs, CategoryKind> = { cabinet: "cabinets", panel: "panels", filler: "panels", door: "panels", trim: "molding", hardware: "hardware", accessory: "accessories", none: "accessories" };
/** A room's groups in this order, cabinets first: where a new one goes among those there. */
const ORDER: CategoryKind[] = ["cabinets", "panels", "molding", "hardware", "accessories", "other"];
const placeFor = (cats: readonly EstimateCategory[], kind: CategoryKind): number => cats.reduce((at, c, i) => (ORDER.indexOf(c.kind) <= ORDER.indexOf(kind) ? i + 1 : at), 0);
type DesignLine = EstimateLine & { source: DesignSource };
const isOf = (l: EstimateLine, id: string): l is DesignLine => l.source.kind === "design" && l.source.import_id === id;

/** Every line of one import, with where it is. */
export function linesOf(doc: EstimateDoc, id: string): { room: EstimateRoom; cat: EstimateCategory; line: DesignLine }[] {
  return doc.rooms.flatMap((room) => room.categories.flatMap((cat) => cat.lines.flatMap((l) => (isOf(l, id) ? [{ room, cat, line: l }] : []))));
}

// ── The design it takes the place of ───────────────────────────────────────
/** The import a revised design replaces: its catalogs, and its record's lines. */
export interface OldDesign {
  id: string; sections: { index: number; catalog: string; release: string; group: string }[]; lines: PriorLine[];
  /** ⚠ Its catalogs that this file has and that were not chosen (§6.48): their lines STAY, as they are and that import's own. */
  stays: ReadonlySet<number>;
}
/** The lines a revised design takes the place of. */
export const replacedBy = (doc: EstimateDoc, old: OldDesign) => linesOf(doc, old.id).filter((x) => !old.stays.has(x.line.source.section));
/** What was chosen for the prices a Manager set, and by whom. */
export interface Choosing { overrides: Overrides; manager: boolean }

const partsKey = (p: { code: string; qty: number; list: number | null }[]) => p.map((x) => `${x.code}×${x.qty}@${x.list}`).join("+");
/** (A $0.00 not answered yet is the same as one at no charge: it changes the line only once it is answered otherwise.) */
const mine = (i: PlanItem) => i.parts.filter((p) => !isOut(p.answer)).map((p) => ({ ...p, list: p.list ?? 0 }));
const itemKey = (i: PlanItem) => `${i.code}|${i.qty}|${i.list ?? 0}|${partsKey(mine(i))}`;
const lineKey = (l: DesignLine) => `${l.item}|${l.source.qty}|${l.source.list_cents}|${partsKey(l.mods.map((m) => ({ code: m.code, qty: m.qty, list: m.list_cents })))}`;
/** The same without its prices: what it is. */
const itemShape = (i: PlanItem) => `${i.code}|${i.qty}|${mine(i).map((p) => `${p.code}×${p.qty}`).join("+")}`;
const lineShape = (l: DesignLine) => `${l.item}|${l.source.qty}|${l.mods.map((m) => `${m.code}×${m.qty}`).join("+")}`;

/** Which catalog of the old design each of this one's is: by its name, else its release and price group, else its release. */
export function catalogsOf(old: OldDesign, plan: Plan): Map<number, number> {
  const out = new Map<number, number>(), left = [...old.sections];
  const take = (s: PlanSection, f: (o: OldDesign["sections"][number]) => boolean) => { const n = left.findIndex(f); if (n >= 0) { out.set(s.index, left[n].index); left.splice(n, 1); } };
  for (const f of [(s: PlanSection) => (o: OldDesign["sections"][number]) => o.catalog === s.catalog && o.group === s.group, (s: PlanSection) => (o: OldDesign["sections"][number]) => o.catalog === s.catalog,
    (s: PlanSection) => (o: OldDesign["sections"][number]) => o.release === s.release && o.group === s.group, (s: PlanSection) => (o: OldDesign["sections"][number]) => o.release === s.release]) {
    for (const s of plan.sections) if (!out.has(s.index)) take(s, f(s));
  }
  return out;
}
type Hit = { line: DesignLine; same: boolean };
/** Which line of the last file each item of this one is: the same, or the same code changed. */
function match(old: DesignLine[], from: OldDesign, plan: Plan): Map<PlanItem, Hit> {
  const out = new Map<PlanItem, Hit>(), left = new Set(old), at = catalogsOf(from, plan);
  const items = plan.sections.flatMap((s) => s.items.filter((i) => !i.left_out).map((i) => ({ i, s: at.get(s.index) ?? -1 })));
  const whole = (l: DesignLine, i: PlanItem) => lineKey(l) === itemKey(i) && l.qty_h === i.qty * 100 && !!l.source.selling === i.selling && (!i.selling || lineCents(l) === i.amount);
  for (const f of [
    (l: DesignLine, i: PlanItem, s: number) => l.source.section === s && l.source.no === i.no && whole(l, i),
    (l: DesignLine, i: PlanItem, s: number) => l.source.section === s && whole(l, i),
    (l: DesignLine, i: PlanItem, s: number) => l.source.section === s && l.item === i.code && l.source.qty === i.qty,
    (l: DesignLine, i: PlanItem, s: number) => l.source.section === s && l.item === i.code,
    (l: DesignLine, i: PlanItem) => l.item === i.code,
  ]) for (const { i, s } of items) {
    if (out.has(i)) continue;
    const line = [...left].find((l) => f(l, i, s));
    if (line) { out.set(i, { line, same: line.source.section === s && whole(line, i) }); left.delete(line); }
  }
  return out;
}

/** What becomes of a price a Manager set on this line. `ask`: whether it is still the same size, not answered yet. */
type Fate = { theirs: boolean; keep: boolean; review: PriceReview["why"] | null; ask: boolean };
function fateOf(i: PlanItem, hit: Hit | undefined, c: Choosing): Fate {
  if (!hit || !priceChanged(hit.line)) return { theirs: false, keep: false, review: null, ask: false };
  const said = c.overrides[String(i.line)], sized = !!i.size && !!hit.line.source.size, other = sized && i.size !== hit.line.source.size;
  if (c.manager) {
    if (said === "keep") return { theirs: true, keep: true, review: null, ask: false };
    if (said === "use") return { theirs: true, keep: false, review: null, ask: false };
    return hit.same && !other ? { theirs: true, keep: true, review: null, ask: false } : { theirs: true, keep: false, review: "changed", ask: false };
  }
  if (!hit.same || other) return { theirs: true, keep: false, review: "changed", ask: false };
  if (i.counts_as !== "cabinet" || sized || said === "same") return { theirs: true, keep: true, review: null, ask: false };
  return said === "unsure" ? { theirs: true, keep: false, review: "size", ask: false } : { theirs: true, keep: true, review: null, ask: true };
}
const amountAt = (l: DesignLine, unit: number): number => lineCents({ ...l, unit_cents: unit });

export interface Difference { no: string; code: string; words: string; was: number | null; now: number | null }
/** A price a Manager set, in this file: `line` names it in an answer; null -- its item is not in the file. */
export interface ManagerPrice { line: number | null; no: string; code: string; words: string; qty: number; theirs: number; design: number | null; changed: boolean; keep: boolean; review: boolean; ask: boolean }
export interface Comparison {
  added: Difference[]; removed: Difference[]; changed: Difference[]; same: number;
  managers: ManagerPrice[];
  /** The imported lines' total: today, and with this file and what is chosen. */
  was: number; now: number;
  /** Where the difference comes from. ⚠ They add up to it. */
  causes: { design: number; list: number; typed: number; managers: number; rounding: number };
  /** Whether a cabinet is still the same size, not answered yet. */
  open: number;
}
export function compareDesign(doc: EstimateDoc, old: OldDesign, plan: Plan, c: Choosing): Comparison {
  const lines = replacedBy(doc, old).map((x) => x.line), m = match(lines, old, plan), used = new Set([...m.values()].map((x) => x.line)), at = catalogsOf(old, plan);
  const groupOf = new Map(old.sections.map((s) => [s.index, s.group]));
  const out: Comparison = { added: [], removed: [], changed: [], same: 0, managers: [], was: lines.reduce((t, l) => t + lineCents(l), 0), now: 0, causes: { design: 0, list: 0, typed: 0, managers: 0, rounding: 0 }, open: 0 };
  for (const s of plan.sections) for (const i of s.items) {
    if (i.left_out) continue;
    const hit = m.get(i), fate = fateOf(i, hit, c);
    const now = hit && fate.keep ? hit.line.unit_cents * i.qty : i.amount;
    out.now += now;
    if (!hit) { out.added.push({ no: i.no, code: i.code, words: i.words, was: null, now }); out.causes.design += now; continue; }
    const l = hit.line, was = lineCents(l), design = amountAt(l, l.source.unit_cents);
    if (!hit.same) out.changed.push({ no: i.no, code: i.code, words: i.words, was, now }); else out.same++;
    out.causes.managers += now - i.amount - (was - design);
    const sameDoor = groupOf.get(l.source.section) === s.group && at.get(s.index) === l.source.section;
    out.causes[hit.same ? "rounding" : i.selling || l.source.selling ? "typed" : itemShape(i) === lineShape(l) && l.qty_h === i.qty * 100 && sameDoor ? "list" : "design"] += i.amount - design;
    if (fate.theirs) out.managers.push({ line: i.line, no: i.no, code: i.code, words: i.words, qty: i.qty, theirs: l.unit_cents, design: i.unit, changed: !hit.same, keep: fate.keep, review: fate.review !== null, ask: fate.ask });
    if (fate.ask) out.open++;
  }
  for (const l of lines) if (!used.has(l)) {
    out.removed.push({ no: l.source.no, code: l.item, words: l.description, was: lineCents(l), now: null });
    out.causes.design -= lineCents(l);
    if (priceChanged(l)) out.managers.push({ line: null, no: l.source.no, code: l.item, words: l.description, qty: l.source.qty, theirs: l.unit_cents, design: null, changed: true, keep: false, review: !c.manager, ask: false });
  }
  return out;
}

// ── What is on the estimate already ────────────────────────────────────────
const bare = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
const wordsOf = (s: string) => [...new Set(s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 1 && !["the", "of", "and", "for", "with", "option"].includes(w)))];
/** The same thing by its words: most of the shorter's are in the other's, and two at least. */
function alike(a: string, b: string): boolean {
  const x = wordsOf(a), y = wordsOf(b), both = x.filter((w) => y.includes(w)).length;
  return both >= 2 && both * 5 >= Math.min(x.length, y.length) * 3;
}
type Rows = readonly { catalog: string; rows: readonly { line: number; no: string; code: string; words: string; cents: number; title: string }[] }[];
/**
 * ⚠ ITEMS OF THE FILE THAT SOMEONE HAD TYPED ON THE ESTIMATE ALREADY (§6.47), so nothing is
 * charged twice: by the SKU; for one typed without a SKU, by its words. A revised design is
 * asked only of what is new in it.
 */
export function findDoubles(doc: EstimateDoc, sections: Rows, old: OldDesign | null, answered: Record<string, "file" | "mine" | "both">): Double[] {
  const typed = doc.rooms.flatMap((room) => room.categories.flatMap((cat) => (cat.method === "lines" ? cat.lines.filter((l) => l.source.kind !== "design" && filledLine(l) && !l.optional).map((line) => ({ room, line })) : [])));
  if (typed.length === 0) return [];
  const was = new Map<string, number>(), out: Double[] = [], used = new Set<string>();
  for (const l of old ? replacedBy(doc, old) : []) was.set(l.line.item, (was.get(l.line.item) ?? 0) + 1);
  const rows = sections.flatMap((s) => s.rows).filter((r) => !r.no.includes(".") && r.cents > 0).filter((r) => { const n = was.get(r.code) ?? 0; if (n > 0) was.set(r.code, n - 1); return n === 0; });
  const pair = (r: Rows[number]["rows"][number], x: (typeof typed)[number]) => {
    const prior = old?.lines.find((p) => p.answer === "kept_own" && p.code === r.code && p.estimate_line === x.line.id);
    used.add(x.line.id);
    out.push({ line: r.line, no: r.no, code: r.code, words: r.words, mine: { id: x.line.id, item: x.line.item, description: x.line.description, qty_h: x.line.qty_h, amount: lineCents(x.line), unit: x.line.unit_cents, room: x.room.name }, answered: answered[String(r.line)] ?? (prior ? "mine" : null) });
  };
  for (const r of rows) { const x = typed.find((t) => !used.has(t.line.id) && bare(t.line.item) !== "" && bare(t.line.item) === bare(r.code)); if (x) pair(r, x); }
  for (const r of rows) {
    if (!r.words || out.some((d) => d.line === r.line)) continue;
    const x = typed.find((t) => !used.has(t.line.id) && bare(t.line.item) === "" && alike(t.line.description, r.words));
    if (x) pair(r, x);
  }
  return out.sort((a, b) => a.line - b.line);
}
/** ⚠ How much of a file an import on the estimate already is: the same design read again, whatever its numbers are. */
export function overlapOf(doc: EstimateDoc, id: string, sections: Rows): { same: number; of: number } {
  const left = new Map<string, number>(), lines = linesOf(doc, id);
  for (const { line } of lines) left.set(line.item, (left.get(line.item) ?? 0) + 1);
  let same = 0;
  const rows = sections.flatMap((s) => s.rows).filter((r) => !r.no.includes(".") && r.title !== "Charges");
  for (const r of rows) { const n = left.get(r.code) ?? 0; if (n > 0) { same++; left.set(r.code, n - 1); } }
  return { same, of: Math.min(rows.length, lines.length) };
}
/** A group typed as one amount where this file brings its own lines: said, not changed. */
export function besideAmounts(doc: EstimateDoc, plan: Plan, places: readonly Place[]): string[] {
  const rooms = new Set(plan.sections.filter((s) => !s.skipped).map((s) => lower(places[s.index]?.room ?? "")));
  return doc.rooms.filter((r) => r.name.trim() && rooms.has(lower(r.name))).flatMap((r) => r.categories.filter((c) => c.method === "amount" && c.amount_cents > 0 && (c.kind === "cabinets" || c.kind === "panels"))
    .map((c) => `${r.name}, ${categoryName(c)}, already has one amount of ${dollars(c.amount_cents)} typed by hand. It stays, and this design is added to it. Remove it if it was for the same cabinets.`));
}
const dollars = (c: number) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ── Laid in ────────────────────────────────────────────────────────────────
/** ⚠ A charge for the whole catalog says which selection it is for, in a design of two or more: "Island – All Plywood Construction". */
export function wordsFor(i: PlanItem, s: PlanSection, plan: Plan, places: readonly Place[]): string {
  if (!i.charge) return i.words;
  const on = places[s.index]?.applies_to.trim() ?? "", several = plan.sections.filter((x) => !x.product && x.items.some((y) => !y.left_out)).length > 1;
  return several && on ? `${on} – ${i.words || i.code}` : i.words;
}
function lineFrom(i: PlanItem, s: PlanSection, importId: string, finishId: string | null, words: string, hit: Hit | undefined, fate: Fate, old: OldDesign | null, twin: EstimateLine | undefined): EstimateLine {
  const source: DesignSource = { kind: "design", import_id: importId, section: s.index, no: i.no, qty: i.qty, list_cents: i.list ?? 0, unit_cents: i.unit, size: i.size.slice(0, LIMITS.name), note: i.note.slice(0, LIMITS.text), amount_cents: i.amount, ...(i.selling ? { selling: true as const } : {}) };
  const was = hit?.line, before = was ? old?.lines.find((p) => p.parent_no === null && p.estimate_line === was.id) : undefined;
  // ⚠ A description someone changed is theirs, and stays; one the last file gave gives way to this one's.
  const own = was ? (was.description.trim() && (!before || was.description.trim() !== before.description.trim()) ? was.description : "") : twin?.description.trim() ? twin.description : "";
  return {
    ...newLine(finishId), id: was?.id ?? twin?.id ?? newId("l"), item: i.code.slice(0, LIMITS.name), description: (own || words || was?.description || "").slice(0, LIMITS.text), qty_h: i.qty * 100,
    unit_cents: was && fate.keep ? was.unit_cents : i.unit,
    // Another product is no cabinet maker's: it counts toward none of their offers unless someone says so.
    eligible: was?.eligible ?? twin?.eligible ?? (s.product ? false : null), optional: was?.optional ?? false, source,
    mods: i.parts.filter((p) => !isOut(p.answer)).map((p) => ({ no: p.no.slice(0, 20), code: p.code.slice(0, LIMITS.name), words: p.words.slice(0, LIMITS.text), qty: p.qty, list_cents: p.list ?? 0, cents: p.each ?? 0 })),
    counts_as: i.counts_as,
  };
}

const lower = (s: string) => s.trim().toLowerCase();
/** The estimate with a design's lines in it -- `ids`, which line of the file each is -- or why it does not fit. */
export function layDesign(from: EstimateDoc, plan: Plan, places: readonly Place[], importId: string, how: Choosing & { old: OldDesign | null }):
    { doc: EstimateDoc; ids: Map<number, string> } | { problem: string } {
  const doc = structuredClone(from), ids = new Map<number, string>(), replaced = how.old;
  const old = replaced ? replacedBy(doc, replaced) : [], goes = new Set<EstimateLine>(old.map((x) => x.line)), kept = replaced ? match(old.map((x) => x.line), replaced, plan) : new Map<PlanItem, Hit>();
  const reviews = new Map((doc.reviews ?? []).map((r) => [r.id, r]));
  // Where the last file's lines were: taken out, their places kept for what comes instead.
  const spot = new Map<EstimateCategory, number>(), oldRoom = new Map<number, { room: EstimateRoom; finish: string | null }>(), at = replaced ? catalogsOf(replaced, plan) : new Map<number, number>();
  for (const { room, cat, line } of old) {
    if (!spot.has(cat)) spot.set(cat, cat.lines.findIndex((l) => goes.has(l)));
    if (!oldRoom.has(line.source.section)) oldRoom.set(line.source.section, { room, finish: line.finish_id });
  }
  const homeOf = new Map<EstimateLine, EstimateCategory>(old.map((x) => [x.line, x.cat]));
  for (const cat of spot.keys()) cat.lines = cat.lines.filter((l) => !goes.has(l));
  // ⚠ "Use the Quote's item": the line someone typed makes way for it, and leaves it its description and its id.
  const twins = new Map<number, EstimateLine>();
  for (const d of plan.doubles) {
    if (d.answered === "mine") { ids.set(d.line, d.mine.id); continue; }
    if (d.answered !== "file") continue;
    for (const r of doc.rooms) for (const c of r.categories) {
      const n = c.lines.findIndex((l) => l.id === d.mine.id);
      if (n < 0) continue;
      twins.set(d.line, c.lines[n]); homeOf.set(c.lines[n], c);
      if (!spot.has(c)) spot.set(c, n);
      c.lines.splice(n, 1);
    }
  }

  const fresh = new Map<EstimateCategory, EstimateLine[]>();
  for (const s of plan.sections) {
    const items = s.items.filter((i) => !i.left_out);
    if (items.length === 0 || (!s.line && !s.product)) continue;
    const p = places[s.index], was = oldRoom.get(at.get(s.index) ?? -1);
    let room = was && lower(was.room.name) === lower(p.room) ? was.room : doc.rooms.find((r) => lower(r.name) === lower(p.room));
    if (!room) {
      if (doc.rooms.length >= LIMITS.rooms) return { problem: `An estimate has at most ${LIMITS.rooms} rooms.` };
      doc.rooms.push(room = newRoom(p.room.trim().slice(0, LIMITS.name)));
    }
    let f: EstimateFinish | undefined;
    if (!s.product) {
      // The finish: the one these lines were under; else the same one there; else a blank row waiting; else its own.
      const want = { applies_to: p.applies_to.trim().slice(0, LIMITS.name), maker: s.line!.manufacturer, maker_other: isListed(s.line!.manufacturer) ? "" : s.line!.manufacturer_label, door_style: p.door_style.trim().slice(0, LIMITS.name), finish: p.finish.trim().slice(0, LIMITS.name) };
      const same = (x: EstimateFinish) => x.maker === want.maker && lower(x.door_style) === lower(want.door_style) && lower(x.finish) === lower(want.finish) && lower(x.applies_to) === lower(want.applies_to);
      f = (was?.room === room && was.finish ? room.finishes.find((x) => x.id === was.finish) : undefined) ?? room.finishes.find(same)
        ?? room.finishes.find((x) => x.maker === "" && !x.door_style.trim() && !x.finish.trim() && (!x.applies_to.trim() || lower(x.applies_to) === lower(want.applies_to)));
      if (f) Object.assign(f, want);
      else {
        if (room.finishes.length >= LIMITS.finishes) return { problem: `${room.name}: at most ${LIMITS.finishes} finishes.` };
        room.finishes.push(f = { ...newFinish(), ...want });
      }
    }
    for (const i of items) {
      const hit = kept.get(i), twin = hit ? undefined : twins.get(i.line), fate = fateOf(i, hit, how), line = lineFrom(i, s, importId, f?.id ?? null, wordsFor(i, s, plan, places), hit, fate, replaced, twin);
      ids.set(i.line, line.id);
      for (const x of i.parts) if (!isOut(x.answer)) ids.set(x.line, line.id);
      if (fate.theirs) {
        reviews.delete(line.id);
        if (fate.review) reviews.set(line.id, { id: line.id, no: i.no, item: line.item, why: fate.review, unit_cents: hit!.line.unit_cents, qty_h: hit!.line.qty_h });
      } else if (reviews.has(line.id)) reviews.set(line.id, { ...reviews.get(line.id)!, no: i.no, item: line.item });
      // ⚠ A charge for the whole catalog is among its cabinets.
      const kind = i.charge ? "cabinets" : KIND_OF[i.counts_as], room1 = room, size = (c: EstimateCategory) => c.lines.length + (fresh.get(c)?.length ?? 0);
      const home = homeOf.get((hit?.line ?? twin)!);
      // (What was under the last file stays in its group; what takes a typed line's place goes there when it is that kind of thing.)
      let cat = home && (hit || (home.kind === kind && home.method === "lines")) && room1.categories.includes(home) && size(home) < LIMITS.linesPerCategory ? home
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
  // ⚠ A Manager's price whose cabinet is not in this file: a Manager looks at that too, unless one is doing this.
  const now = new Set(doc.rooms.flatMap((r) => r.categories.flatMap((c) => c.lines.map((l) => l.id))));
  for (const { line } of old) if (!how.manager && priceChanged(line) && !now.has(line.id)) reviews.set(line.id, { id: line.id, no: line.source.no, item: line.item, why: "gone", unit_cents: line.unit_cents, qty_h: line.qty_h });
  delete doc.reviews;
  if (reviews.size > 0) doc.reviews = [...reviews.values()];
  // A group the last file made and this one leaves empty goes; one with a discount, or a typed number, stays for a person.
  for (const r of doc.rooms) r.categories = r.categories.filter((c) => !(spot.has(c) && c.method === "lines" && c.lines.length === 0 && c.discounts.length === 0 && r.quantities[c.id] === undefined));
  if (doc.rooms.reduce((n, r) => n + r.categories.reduce((k, c) => k + c.lines.length, 0), 0) > LIMITS.lines) return { problem: `An estimate has at most ${LIMITS.lines.toLocaleString("en-US")} lines.` };
  return { doc, ids };
}

export interface Repriced { unit: number; amount: number; each: Map<string, number> }
/** A draft's lines of one import at other rates, by section. A Manager's price stays, and so does one typed for another product. */
export function repriceDesign(from: EstimateDoc, id: string, to: { id: string; rates: ReadonlyMap<number, Rates> }): { doc: EstimateDoc; was: number; now: number; kept: number; prices: Map<string, Repriced> } {
  const doc = structuredClone(from), prices = new Map<string, Repriced>();
  let was = 0, now = 0, kept = 0;
  for (const { line } of linesOf(doc, id)) {
    const s = line.source, r = s.selling ? undefined : to.rates.get(s.section);
    was += lineCents(line);
    if (r) {
      const theirs = priceChanged(line), lists = [s.list_cents, ...line.mods.map((m) => m.list_cents)], amount = lineAmount(lists.reduce((t, x) => t + x, 0), r), unit = unitOf(amount, s.qty), each = shares(lists, s.qty, r, unit);
      line.mods = line.mods.map((m, n) => ({ ...m, cents: each[n + 1] }));
      line.source = { ...s, import_id: to.id, unit_cents: unit, amount_cents: amount };
      if (theirs) kept++; else line.unit_cents = unit;
      prices.set(s.no, { unit, amount, each: new Map([[s.no, each[0]], ...line.mods.map((m, n): [string, number] => [m.no, each[n + 1]])]) });
    } else line.source = { ...s, import_id: to.id };
    now += lineCents(line);
  }
  return { doc, was, now, kept, prices };
}

/** An item whose dealer cost nobody has typed: a line, or a group's one amount. */
export interface NoCost { id: string; no: string; item: string; words: string; room: string; qty_h: number; price: number }
export interface Costed extends NoCost { each_cents: number }
export interface DesignMoney {
  list: number; cost: number; price: number;
  /** The 2020 lines a multiplier prices. */
  lines: number;
  /** ⚠ Neither their price nor a cost is in the figures above: a cost not known is never $0.00. */
  missing: NoCost[];
  /** Those whose cost was typed: in the figures. */
  typed: Costed[];
}
/**
 * ⚠ An Estimates Manager's figures, as the document stands now: what a multiplier prices lists
 * at and costs, and what a Manager typed a cost for. An item with neither is `missing` (§6.47).
 * `costs`: the dealer cost of ONE, by the line's id (a group's one amount: by the group's).
 */
export function designMoney(doc: EstimateDoc, rates: ReadonlyMap<string, ReadonlyMap<number, Pick<Rates, "multiplier_e4">>>, costs: Readonly<Record<string, number | null>> = {}): DesignMoney {
  const priced: { share: Share; multiplier_e4: number }[] = [], missing: NoCost[] = [], typed: Costed[] = [];
  let price = 0, lines = 0, cost = 0;
  const other = (x: NoCost) => {
    const each = costs[x.id];
    if (each === undefined || each === null) { if (x.price > 0) missing.push(x); return; }
    typed.push({ ...x, each_cents: each }); price += x.price; cost += lineCents({ qty_h: x.qty_h, unit_cents: each, source: { kind: "typed" } });
  };
  for (const room of doc.rooms) for (const c of room.categories) {
    if (c.method === "amount") { other({ id: c.id, no: "", item: categoryName(c), words: "One amount", room: room.name, qty_h: 100, price: c.amount_cents }); continue; }
    for (const l of c.lines) {
      if (l.optional) continue;
      const s = l.source, r = s.kind === "design" && !s.selling ? rates.get(s.import_id)?.get(s.section) : undefined;
      if (s.kind !== "design" || !r) { other({ id: l.id, no: s.kind === "design" ? s.no : "", item: l.item, words: l.description, room: room.name, qty_h: l.qty_h, price: lineCents(l) }); continue; }
      for (const list of [s.list_cents, ...l.mods.map((m) => m.list_cents)]) priced.push({ share: listShare(list, s.qty, l.qty_h), multiplier_e4: r.multiplier_e4 });
      price += lineCents(l); lines++;
    }
  }
  const all = costOfShares(priced);
  return { list: all.list, cost: cost + all.cost, price, lines, missing, typed };
}
