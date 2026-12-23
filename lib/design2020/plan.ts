/**
 * ⚠ WHAT A 2020 FILE WOULD PUT IN AN ESTIMATE, AND WHAT MUST BE ANSWERED FIRST (2026-12-23,
 * item 22; SESSION-HANDOFF-2026-11-06.md §6.46). Pure: the file as read, Cabinet Pricing's
 * lines, what is remembered, and the answers given -- so the preview, and the import that
 * follows it, are the same work done twice, never the browser's figures taken.
 *
 *   STOPS      the file is wrong and is exported again: every price $0.00; a price group that
 *              is not one ("N/A"); a catalog nobody set up, or whose line is not in use; lines
 *              missing. ⚠ Nobody can go past one, not a Manager either (Garrett, 2026-12-23:
 *              "The potential pricing discrepancy is too significant").
 *   QUESTIONS  one line's own: no price; an item its maker does not offer (2020 prints
 *              99,999.00 for each); a line that cannot be read; a quantity of none; a credit
 *              on its own; a part whose cabinet is not there; a code nobody knows.
 *
 * ⚠ WHAT IS NUMBERED UNDER AN ITEM IS PART OF IT: 2.1 and 2.2 are in item 2's price, are never
 * counted, and go with it when it is left out. Each keeps its own number, quantity and price
 * for the team. ⚠ The numbers are the file's, and a line left out takes its number with it.
 */
import type { CountsAs } from "@/lib/estimateDoc";
import { nameOf, type NameKind } from "./names";
import { costOf, eachPrice } from "./price";
import { parentOf, releaseOf, sizeText } from "./read";
import type { Answer, Answers, CabinetList, PricedLine, Remembered, Row, Section, TypeAnswers } from "./types";

/** 2020's price for an item not offered in the price group: for each piece. */
const NOT_OFFERED = 99_999_00;
export const QTY_MAX = 1000, LIST_MAX = 100_000_000_00;

export type QuestionKind = "zero" | "unavailable" | "unread" | "quantity" | "credit" | "orphan" | "type";
export interface Question {
  id: string; kind: QuestionKind; section: number;
  /** The file's lines it is about: each takes the answer. */
  lines: number[];
  /** Their own numbers: "2.1", "3.1". */
  nos: string[];
  code: string; words: string;
  /** What they are under: "BFH243422". */
  under: string[];
  /** What 2020 printed: its note, or the line itself. */
  printed: string;
  qty: number; exported: number | null;
  /** What it most likely is: shown first, never taken. */
  suggest: Answer["kind"] | null;
  answered: Answer | { kind: "type"; as: string } | null;
  /** Answered the same way before, by Cabinet Pricing's list. */
  remembered: boolean;
}
export type StopKind = "zeros" | "group" | "catalog" | "inactive" | "two" | "count" | "cut" | "twice" | "credit";
export interface Stop { kind: StopKind; section: number; title: string; text: string }

export interface PlanPart {
  line: number; no: string; parent: string | null; code: string; words: string; kind: NameKind | null; qty: number; size: string; hinge: string; note: string; width: string; height: string; depth: string;
  exported: number | null; as_printed: string | null;
  /** Its list price as used, for the whole line; null while it is not known. */
  list: number | null;
  /** For ONE of the item it belongs to. */
  each: number | null;
  answer: "as_exported" | "no_charge" | "typed" | "corrected" | "left_out" | null;
  /** Left out because its cabinet is. */
  with_parent: boolean;
  remembered: boolean;
}
export interface PlanItem extends PlanPart {
  counts_as: CountsAs;
  parts: PlanPart[];
  /** One, with its parts; and all of them. */
  unit: number; amount: number;
  /** A price of it is still to be answered: its amount is what is known so far. */
  pending: boolean;
  left_out: boolean;
}
export interface PlanSection {
  index: number; catalog: string; release: string; group: string; door: string; finish: string; line: PricedLine | null;
  items: PlanItem[];
  read: number; count: number | null;
  list: number; cost: number; price: number;
  counts: Partial<Record<Exclude<CountsAs, "none">, number>>;
  parts: number; left_out: number;
}
export interface Plan {
  design: string; sections: PlanSection[]; stops: Stop[]; questions: Question[]; notes: string[];
  list: number; cost: number; price: number;
  /** Nothing stops it and nothing is left to answer. */
  ready: boolean; open: number;
}

/** "410F Pnt Linen G6" -> 410F, Painted Linen; "Verra" -> Verra. */
export function doorAndFinish(door: string): { door_style: string; finish: string } {
  const w = door.replace(/\bG\d+\b/g, " ").trim().split(/\s+/).filter(Boolean);
  const finish = w.slice(1).map((x) => ({ PNT: "Painted", MPL: "Maple", CHY: "Cherry", DUR: "Duraform" }[x.toUpperCase()] ?? x)).join(" ");
  return { door_style: w[0] ?? "", finish };
}

/** The cabinet line that prices a catalog: the closest of those in use; or why none does. */
export function lineFor(s: Pick<Section, "catalog" | "group" | "door">, lines: readonly PricedLine[]): { line: PricedLine } | { why: "catalog" | "inactive" | "two"; names: string[] } {
  const name = s.catalog.toUpperCase(), said = `${s.group} ${s.door}`.toLowerCase();
  const fits = lines.flatMap((l) => {
    const start = Math.max(0, ...l.catalogs.filter((c) => name.startsWith(c.toUpperCase())).map((c) => c.length));
    const own = l.groups.length === 0 ? 0 : l.groups.some((g) => said.includes(g.toLowerCase())) ? 1 : -1;
    return start > 0 && own >= 0 ? [{ l, rank: own * 1000 + start }] : [];
  });
  const used = fits.filter((f) => f.l.active && f.l.multiplier_e4 !== null && f.l.markup_bp !== null).sort((a, b) => b.rank - a.rank);
  if (used.length === 0) return { why: fits.length ? "inactive" : "catalog", names: fits.map((f) => `${f.l.manufacturer_label}, ${f.l.name}`) };
  if (used.length > 1 && used[0].rank === used[1].rank) return { why: "two", names: used.filter((f) => f.rank === used[0].rank).map((f) => `${f.l.manufacturer_label}, ${f.l.name}`) };
  return { line: used[0].l };
}
/** ⚠ A heading that is no price group: 2020 prints one when none was chosen. */
const noGroup = (g: string): boolean => g === "" || g.startsWith(".") || /(^|[^a-z])n\/?a([^a-z]|$)/i.test(g);

const keyOf = (line: number) => String(line);
const isWhole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;

/** Is this answer one this question takes? */
function takes(q: QuestionKind, a: Answer | undefined): a is Answer {
  if (!a) return false;
  if (a.kind === "leave_out") return q !== "type";
  if (a.kind === "no_charge") return q === "zero";
  if (a.kind === "price") return isWhole(a.list_cents, 1, LIST_MAX) && (q === "zero" || q === "credit" || (q === "unavailable" && a.confirmed === true));
  if (a.kind === "correct") return (q === "unread" || q === "quantity") && typeof a.code === "string" && /\S/.test(a.code) && a.code.length <= 120 && isWhole(a.qty, 1, QTY_MAX) && isWhole(a.list_cents, 0, LIST_MAX);
  return a.kind === "own" && q === "orphan";
}

export function planImport(list: CabinetList, lines: readonly PricedLine[], remembered: readonly Remembered[], answers: Answers, types: TypeAnswers): Plan {
  const stops: Stop[] = [], questions: Question[] = [], notes: string[] = [], sections: PlanSection[] = [];

  for (const [index, s] of list.sections.entries()) {
    const found = lineFor(s, lines), line = "line" in found ? found.line : null, maker = line?.manufacturer ?? "";
    const release = releaseOf(s.catalog), named = (code: string) => nameOf(maker, code);
    const stop = (kind: StopKind, title: string, text: string) => stops.push({ kind, section: index, title, text });
    if ("why" in found) {
      if (found.why === "catalog") stop("catalog", "This catalog is not set up", `The file is from catalog ${s.catalog}${s.supplier ? ` (${s.supplier})` : ""}, and no cabinet line on Cabinet Pricing matches it. Nothing is priced until an Estimates Manager adds it.`);
      else if (found.why === "inactive") stop("inactive", "This cabinet line is not in use", `${found.names.join(" and ")} matches catalog ${s.catalog}, but it has no pricing yet or is inactive. An Estimates Manager sets it on Cabinet Pricing.`);
      else stop("two", "Two cabinet lines match this catalog", `${found.names.join(" and ")} both match catalog ${s.catalog}. An Estimates Manager makes one of them more exact on Cabinet Pricing.`);
    }
    if (s.count === null) stop("cut", "The file is cut short", `Catalog ${s.catalog} ends without its count of items. Export the Cabinet List again.`);
    else if (s.count !== s.rows.length && s.count !== s.rows.length + s.unread.length) {
      stop("count", "Some lines are missing", `2020 counted ${s.count} item${s.count === 1 ? "" : "s"} in catalog ${s.catalog}, and ${s.rows.length + s.unread.length} ${s.rows.length + s.unread.length === 1 ? "is" : "are"} in the file. Export the Cabinet List again.`);
    }
    const twice = s.rows.map((r) => r.no).find((n, i, all) => all.indexOf(n) !== i);
    if (twice !== undefined) stop("twice", "Two lines have the same number", `Number ${twice} is in catalog ${s.catalog} twice. Export the Cabinet List again.`);
    const things = s.rows.filter((r) => { const k = named(r.code)?.kind; return k !== "mod" && k !== "visual"; });
    if (things.length > 0 && s.rows.every((r) => r.cents === 0)) {
      stop("zeros", "Every price is $0.00", `All ${s.rows.length} lines of catalog ${s.catalog} have no price.${s.group ? ` The file has “${s.group}” where the price group belongs, so no price group was chosen in 2020.` : ""} Choose the price group in 2020 and export again.`);
    } else if (noGroup(s.group)) {
      stop("group", "No real price group was chosen", `${s.group ? `The price group reads “${s.group}”` : "The file names no price group"} for catalog ${s.catalog}. The prices can look normal and still not be for this door style. Choose the price group in 2020 and export again.`);
    }

    // ── The lines, and what each must be asked ───────────────────────────
    const made: PlanPart[] = [], ask = (kind: QuestionKind, p: PlanPart, under: string, suggest: Question["suggest"], printed = ""): Answer | null => {
      const given = answers[keyOf(p.line)], answered = takes(kind, given) ? given : null;
      const keep = kind === "zero" && !given ? remembered.find((m) => m.kind === "zero" && m.manufacturer === maker && m.catalog === release && m.code === p.code) : undefined;
      const answer: Answer | null = answered ?? (keep ? { kind: keep.answer === "leave_out" ? "leave_out" : "no_charge" } : null);
      // One question for a code, whatever it is under; each other kind is its line's own.
      let q = kind === "zero" ? questions.find((x) => x.kind === "zero" && x.section === index && x.code === p.code) : undefined;
      if (!q) questions.push(q = { id: `${kind}-${index}-${kind === "zero" ? p.code : p.line}`, kind, section: index, lines: [], nos: [], code: p.code, words: p.words, under: [], printed: "", qty: p.qty, exported: p.exported, suggest, answered: answer, remembered: !!keep });
      q.lines.push(p.line); q.nos.push(p.no);
      if (under && !q.under.includes(under)) q.under.push(under);
      if (printed && !q.printed) q.printed = printed;
      if (!answer) q.answered = null;
      if (!keep) q.remembered = false;
      p.remembered = !!keep;
      return answer;
    };
    const part = (r: Row, as_printed: string | null = null): PlanPart => {
      const n = named(r.code);
      return { line: r.line, no: r.no, parent: parentOf(r.no), code: r.code, words: n?.words ?? "", kind: n?.kind ?? null, qty: r.qty, size: sizeText(r), hinge: r.hinge, note: r.notes.join("; ").slice(0, 500),
        width: r.width, height: r.height, depth: r.depth, exported: as_printed === null ? r.cents : null, as_printed, list: r.cents, each: null, answer: "as_exported", with_parent: false, remembered: false };
    };
    const correct = (p: PlanPart, a: Answer) => { if (a.kind === "correct") { const n = named(a.code.trim()); Object.assign(p, { code: a.code.trim().replace(/\s+/g, " "), qty: a.qty, list: a.list_cents, answer: "corrected", words: n?.words ?? "", kind: n?.kind ?? null }); } };

    const inFile = new Set(s.rows.map((r) => r.no));
    for (const r of s.rows) made.push(part(r));
    for (const u of s.unread) {
      const no = /^\*?(\d+(?:\.\d+)?),/.exec(u.text)?.[1] ?? "?";
      const p = part({ line: u.line, no, qty: 1, code: "", width: "", height: "", depth: "", hinge: "", cents: 0, notes: [] }, u.text.slice(0, 500));
      p.list = null; p.answer = null;
      const a = ask("unread", p, "", null, u.text.slice(0, 200));
      if (a?.kind === "leave_out") { p.answer = "left_out"; p.code = u.text.slice(0, 120); } else if (a) correct(p, a); else p.code = "?";
      if (no !== "?") inFile.add(no);
      made.push(p);
    }
    made.sort((a, b) => a.line - b.line);

    const items: PlanItem[] = [], byNo = new Map<string, PlanItem>();
    for (const p of made) {
      const orphan = p.parent !== null && !byNo.has(p.parent);
      if (p.parent === null || orphan) {
        if (orphan && p.answer !== "left_out") {
          const a = ask("orphan", p, p.parent!, null);
          if (a?.kind === "leave_out") p.answer = "left_out"; else if (!a) p.answer = null;
        }
        const item: PlanItem = { ...p, counts_as: "none", parts: [], unit: 0, amount: 0, pending: false, left_out: p.answer === "left_out" };
        items.push(item);
        if (!orphan) byNo.set(p.no, item);
      } else byNo.get(p.parent!)!.parts.push(p);
    }
    for (const item of items) {
      for (const p of [item as PlanPart, ...item.parts]) {
        if (p.answer === "left_out" || (p.list === null && p.as_printed !== null)) continue;
        const under = p === item ? "" : item.code;
        let a: Answer | null | undefined;
        if (!isWhole(p.qty, 1, QTY_MAX)) a = ask("quantity", p, under, null);
        else if (p.list === 0 && p.answer !== "corrected") a = ask("zero", p, under, p.kind === "visual" || /will not be ordered/i.test(p.note) ? "leave_out" : p.kind === "mod" ? "no_charge" : null, p.note);
        else if (p.list !== null && p.list >= NOT_OFFERED * p.qty && p.answer !== "corrected") a = ask("unavailable", p, under, null);
        else if (p === item && p.list !== null && p.list < 0) a = ask("credit", p, "", null);
        if (a === undefined) continue;
        if (a === null) { p.answer = null; if (p.list === 0 || p.list! >= NOT_OFFERED) p.list = null; continue; }
        if (a.kind === "leave_out") p.answer = "left_out";
        else if (a.kind === "no_charge") { p.answer = "no_charge"; p.list = 0; }
        else if (a.kind === "price") { p.answer = "typed"; p.list = a.list_cents; }
        else correct(p, a);
      }
      item.left_out = item.answer === "left_out";
      if (item.left_out) for (const p of item.parts) if (p.answer !== "left_out") { p.answer = "left_out"; p.with_parent = true; }

      // What it counts as: by its name; one nobody knows is asked, once for its code.
      if (!item.left_out && item.answer !== null && line) {
        if (item.kind === null) {
          const kept = remembered.find((m) => m.kind === "type" && m.manufacturer === maker && m.code === item.code)?.answer, as = types[item.code] ?? kept ?? null;
          if (as) item.counts_as = as as CountsAs;
          let q = questions.find((x) => x.kind === "type" && x.code === item.code);
          if (!q) questions.push(q = { id: `type-${index}-${item.code}`, kind: "type", section: index, lines: [], nos: [], code: item.code, words: "", under: [], printed: "", qty: item.qty, exported: item.exported, suggest: null, answered: as ? { kind: "type", as } : null, remembered: !types[item.code] && !!kept });
          q.lines.push(item.line); q.nos.push(item.no);
        } else item.counts_as = item.kind === "mod" ? "accessory" : item.kind === "visual" ? "none" : item.kind;
      }
      // ⚠ A left recessed toe kick and a right one are one charge, "both", in the maker's book.
      const kicks = item.parts.filter((p) => p.answer !== "left_out" && /^RTK-?(L|R|B|LR)$/.test(p.code));
      if (!item.left_out && kicks.length > 1) notes.push(`${item.no} ${item.code} is charged for ${kicks.length} recessed toe kicks (${kicks.map((k) => k.code).join(", ")}). One of them may cover both sides: check it in 2020.`);

      if (line && !item.left_out && isWhole(item.qty, 1, QTY_MAX)) {
        const rates = { multiplier_e4: line.multiplier_e4!, markup_bp: line.markup_bp! }, mine = [item as PlanPart, ...item.parts].filter((p) => p.answer !== "left_out");
        // While a price is not answered it counts as nothing, so the preview's totals are what is known so far; `ready` waits for it.
        for (const p of mine) p.each = p.list === null || p.answer === null ? null : eachPrice(p.list, item.qty, rates);
        item.pending = mine.some((p) => p.each === null);
        item.unit = mine.reduce((t, p) => t + (p.each ?? 0), 0);
        item.amount = item.unit * item.qty;
      }
    }
    // A cabinet whose credits are more than it: the price could not be below nothing.
    for (const item of items) if (item.unit < 0) { stop("credit", "An item comes to less than $0.00", `${item.no} ${item.code} and its credits come to less than nothing. Correct it in 2020 and export again.`); item.unit = 0; item.amount = 0; }

    const used = items.filter((i) => !i.left_out).flatMap((i) => [i as PlanPart, ...i.parts]).filter((p) => p.answer !== "left_out" && p.list !== null);
    const sum = used.reduce((t, p) => t + p.list!, 0), counts: PlanSection["counts"] = {};
    for (const i of items) if (!i.left_out && i.counts_as !== "none") counts[i.counts_as] = (counts[i.counts_as] ?? 0) + i.qty;
    const where = doorAndFinish(s.door);
    sections.push({ index, catalog: s.catalog, release, group: s.group, door: where.door_style, finish: where.finish, line, items, read: s.rows.length + s.unread.length, count: s.count,
      list: sum, cost: line?.multiplier_e4 ? costOf(sum, { multiplier_e4: line.multiplier_e4 }) : 0, price: items.reduce((t, i) => t + i.amount, 0), counts,
      parts: items.filter((i) => !i.left_out).reduce((t, i) => t + i.parts.filter((p) => p.answer !== "left_out").length, 0),
      left_out: items.flatMap((i) => [i as PlanPart, ...i.parts]).filter((p) => p.answer === "left_out").length });
  }
  const open = questions.filter((q) => q.answered === null).length, t = (k: "list" | "cost" | "price") => sections.reduce((n, s) => n + s[k], 0);
  return { design: list.design, sections, stops, questions, notes, list: t("list"), cost: t("cost"), price: t("price"), ready: stops.length === 0 && open === 0, open };
}

/** A room's name from the design's own file: "Emily Kitchen- Final.kit" -> Kitchen; "" when it says none. */
export function roomFrom(design: string): string {
  const m = /\b(master bath|guest bath|bath ?room|powder|bath|kitchenette|kitchen|laundry|pantry|mud ?room|office|closet|garage|island|bar|vanity|basement|den|library)\b/i.exec(design.replace(/[_-]/g, " "));
  if (!m) return "";
  const w = m[1].toLowerCase().replace(/^bath$/, "bathroom").replace(/^mud ?room$/, "mudroom").replace(/^bath room$/, "bathroom").replace(/^powder$/, "powder room").replace(/^laundry$/, "laundry room");
  return w.replace(/(^|\s)\w/g, (c) => c.toUpperCase());
}
