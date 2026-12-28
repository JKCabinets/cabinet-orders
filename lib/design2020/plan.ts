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
 *              ⚠ A Quote whose lines do not come to its own subtotals and totals (§6.47), or
 *              that has a discount made in 2020.
 *              ⚠ Only for the catalogs chosen (§6.48): one that is not is held to nothing.
 *   CATALOGS   which of the file's catalogs are wanted is chosen first (Garrett, 2026-12-28).
 *              One that is not is kept in the import's record, left out whole.
 *   QUESTIONS  one line's own: no price; an item its maker does not offer (2020 prints
 *              99,999.00 for each); a line that cannot be read; a quantity of none; a credit
 *              on its own; a part whose cabinet is not there; a code nobody knows; ⚠ another
 *              product (a sink): its own maker's rule, a typed price, or left out -- never the
 *              cabinet maker's multiplier and markup.
 *   DOUBLES    an item someone had typed on the estimate already: the Quote's, theirs, or both.
 *   HOLDS      ⚠ an answer that makes a percentage wrong: "all plywood" is 10% of the cabinets
 *              it covers, so leaving one of them out, or giving it another price, is done in
 *              2020 and exported again. It waits until the answer is taken back.
 *
 * ⚠ A CHARGE FOR THE WHOLE CATALOG (All Plywood Construction) is a line of its own among the
 * cabinets, with its number and its finish, and is never counted. One at $0.00 that only says
 * how the cabinets are made is kept in the import's history, not asked about and not printed.
 *
 * ⚠ WHAT IS NUMBERED UNDER AN ITEM IS PART OF IT: 2.1 and 2.2 are in item 2's price, are never
 * counted, and go with it when it is left out. Each keeps its own number, quantity and price
 * for the team. ⚠ The numbers are the file's, and a line left out takes its number with it.
 * ⚠ A line with no number, in a catalog that comes to its own total to the cent, holds no item:
 * it is said, and nobody is asked about it (§6.48) -- but where 2020's rounding was allowed for,
 * every line that could not be read is asked about.
 *
 * ⚠ WHAT THE CUSTOMER CHOSE AT NO CHARGE STAYS IN SIGHT (Garrett, 2026-12-28): a $0.00 charge that
 * is a choice (a dovetail drawer, a slab front) is on the estimate at $0.00. Only what says how
 * every cabinet is made -- the standard front and case, the material of the price group, the door
 * and the finish named again -- goes to the history. One nobody knows is asked about.
 */
import type { CountsAs } from "@/lib/estimateDoc";
import { isListed } from "@/lib/estimateMakers";
import { nameOf, type NameKind } from "./names";
import { costOf, costTogether, lineAmount, shares, unitOf } from "./price";
import { parentOf, releaseOf, sizeText } from "./read";
import type { Answer, Answers, CabinetList, Double, PricedLine, PriorLine, Remembered, Report, Row, Section, TypeAnswers } from "./types";

/** 2020's price for an item not offered in the price group: for each piece. */
const NOT_OFFERED = 99_999_00;
export const QTY_MAX = 1000, LIST_MAX = 100_000_000_00;

export type QuestionKind = "zero" | "unavailable" | "unread" | "quantity" | "credit" | "orphan" | "type" | "product";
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
  /** A line that could not be read: where it is in the Quote. "after line 12, W3039 BUTT". */
  near: string;
  qty: number; exported: number | null;
  /** What it most likely is: shown first, never taken. */
  suggest: Answer["kind"] | null;
  answered: Answer | { kind: "type"; as: string } | null;
  /** Answered the same way before, by Cabinet Pricing's list. */
  remembered: boolean;
  /** Answered as it was for the design this one takes the place of. */
  prior: boolean;
  /** Another product: the rule that would price it, by name; null -- there is none. */
  rule: string | null;
  /** Another product: a price typed for it on the estimate already, offered. */
  offer: number | null;
}
export type StopKind = "format" | "totals" | "discount" | "zeros" | "group" | "catalog" | "inactive" | "two" | "count" | "cut" | "twice" | "credit";
/** `rows`: each total that is off, where, and by how much. `lines`: what could not be read there. */
export interface Stop { kind: StopKind; section: number; title: string; text: string; rows?: { where: string; expected: number; imported: number; /** ⚠ The lines it adds up, as read: what to look at in 2020. */ of?: { no: string; code: string; words: string; qty: number; cents: number }[] }[]; lines?: string[] }
/** ⚠ An answer that makes a percentage of 2020's wrong. */
export interface Hold { section: number; line: number; no: string; code: string; charge: string; text: string }

/** `history`: says only how the cabinets are made. `selling`: at a typed customer price. `kept_own`: the estimate has it already, typed there. */
export type PlanAnswer = "as_exported" | "no_charge" | "typed" | "corrected" | "left_out" | "history" | "selling" | "kept_own";
/** Not in the estimate by this file. */
export const isOut = (a: PlanAnswer | null): boolean => a === "left_out" || a === "history" || a === "kept_own";
export interface PlanPart {
  line: number; no: string; parent: string | null; code: string; words: string; kind: NameKind | null; qty: number; size: string; hinge: string; note: string; width: string; height: string; depth: string;
  exported: number | null; as_printed: string | null;
  /** Its list price as used, for the whole line; null while it is not known. */
  list: number | null;
  /** For ONE of the item it belongs to. */
  each: number | null;
  answer: PlanAnswer | null;
  /** Left out because its cabinet is. */
  with_parent: boolean;
  remembered: boolean;
}
export interface PlanItem extends PlanPart {
  counts_as: CountsAs;
  parts: PlanPart[];
  /** All of them, with their parts, rounded once; and one of them, for reading. */
  amount: number; unit: number;
  /** A charge for the whole catalog: among the cabinets, never counted. */
  charge: boolean;
  /** Another product, and one at a typed price: its cost is typed too. */
  product: boolean; selling: boolean;
  /** 2020's own words for it, not this list's. */
  own_words: boolean;
  /** A price of it is still to be answered: its amount is what is known so far. */
  pending: boolean;
  left_out: boolean;
}
export interface PlanSection {
  index: number; catalog: string; release: string; group: string; door: string; finish: string; line: PricedLine | null;
  items: PlanItem[];
  /** Another product's catalog, not a cabinet maker's. */
  product: boolean;
  /** ⚠ Not chosen: nothing of it is asked, priced or added. */
  skipped: boolean;
  /** What its lines come to in the file. */
  exported: number;
  /** ⚠ What the import's history keeps in words: 2020's rounding, what it printed that is no item, a charge given other words. */
  notes: string[];
  read: number; count: number | null;
  /** ⚠ `list` and `cost`: of what a multiplier prices. `selling`: the part of `price` that was typed, whose cost is not known. */
  list: number; cost: number; price: number; selling: number;
  counts: Partial<Record<Exclude<CountsAs, "none">, number>>;
  parts: number; left_out: number;
}
export interface Plan {
  report: Report; design: string; sections: PlanSection[]; stops: Stop[]; questions: Question[]; holds: Hold[]; doubles: Double[]; notes: string[];
  list: number; cost: number; price: number; selling: number;
  /** ⚠ WHERE EVERY DOLLAR OF THE QUOTE'S TOTAL WENT, at the file's prices: they add up to `total`. Null for a Cabinet List. */
  accounts: { total: number; priced: number; selling: number; mine: number; out: number; open: number; skipped: number } | null;
  /** A subtotal of 2020's is off by its own rounding, and said so in `notes`. */
  rounded: boolean;
  /** Nothing stops it and nothing is left to answer. */
  ready: boolean; open: number;
}

/** "410F Pnt Linen G6" -> 410F, Painted Linen; "Verra" -> Verra. */
export function doorAndFinish(door: string): { door_style: string; finish: string } {
  const w = door.replace(/\bG\d+\b/g, " ").trim().split(/\s+/).filter(Boolean);
  const finish = w.slice(1).map((x) => ({ PNT: "Painted", MAP: "Maple", MPL: "Maple", CHY: "Cherry", GLZ: "Glaze", DUR: "Duraform" }[x.toUpperCase()] ?? x)).join(" ");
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
const dollars = (c: number): string => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const isWhole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;

/** Is this answer one this question takes? */
function takes(q: QuestionKind, a: Answer | undefined): a is Answer {
  if (!a) return false;
  if (a.kind === "leave_out") return q !== "type";
  if (q === "product") return a.kind === "rule" || (a.kind === "selling" && isWhole(a.price_cents, 1, LIST_MAX));
  if (a.kind === "no_charge") return q === "zero";
  if (a.kind === "price") return isWhole(a.list_cents, 1, LIST_MAX) && (q === "zero" || q === "credit" || (q === "unavailable" && a.confirmed === true));
  if (a.kind === "correct") return (q === "unread" || q === "quantity") && typeof a.code === "string" && /\S/.test(a.code) && a.code.length <= 120 && isWhole(a.qty, 1, QTY_MAX) && isWhole(a.list_cents, 0, LIST_MAX);
  return a.kind === "own" && q === "orphan";
}

/** ⚠ Another product's catalog: no door style over it, no cabinets in it, and no cabinet maker's name on it. */
export const isProduct = (s: Section, line: PricedLine | null): boolean => !s.cabinets && !s.rows.some((r) => r.title === "Cabinets") && !(line && isListed(line.manufacturer));
const SUPERIOR = (s: Section): boolean => /^superior\b/i.test(s.supplier);
const flat = (t: string): string => t.toLowerCase().replace(/5[- ]?piece/g, "5pc").replace(/[^a-z0-9]+/g, " ").trim();
/**
 * ⚠ A $0.00 charge known to say only how the cabinets are made: standard construction; the door,
 * named again. Superior's own (its 2020 catalog, version 37, §6.48): its standard front, its white
 * or maple print case, the material its price group names, and the finish, which is filled in.
 */
const onlySays = (r: Row, s: Section): boolean => r.title === "Charges" && r.cents === 0 && (/^standard construction$/i.test(r.words) || /^standard construction$/i.test(r.code) || s.doors.some((d) => d.toLowerCase() === r.words.toLowerCase())
  || (SUPERIOR(s) && (/^standard front$/i.test(r.words) || /^(maple print|white) case\b/i.test(r.words) || (flat(r.words).length > 5 && flat(s.group).includes(flat(r.words))) || (finishFrom(s) !== "" && bareFinish(r) === finishFrom(s)))));
/** ⚠ Chosen, and free: the drawer (Superior's Pinnacle, Zenith or dovetail), a slab front. On the estimate at $0.00, with no question. */
const freeChoice = (r: Row, s: Section): boolean => r.title === "Charges" && r.cents === 0 && SUPERIOR(s) && /\b(dovetail|pinnacle|zenith|slab front|soft close)\b/i.test(r.words);
/** What an item is by its maker's own description, when its code is not on this list. */
function kindOf(r: Row): NameKind | null {
  if (r.title === "Accessories") return "accessory";
  if (/\bfillers?\b/i.test(r.words)) return "filler";
  if (/\bpanel(s|ing)?\b/i.test(r.words)) return "panel";
  if (/\b(toe ?kick|mou?lding)\b/i.test(r.words)) return "trim";
  return /\bcabinet\b/i.test(r.words) ? "cabinet" : null;
}
/**
 * ⚠ WHAT A PERCENTAGE IS OF, found from the file's own prices: the cabinets, or all the items
 * of its catalog, with or without what is under them -- whichever comes to a whole or a half
 * percent exactly. None does: everything priced in the catalog.
 */
function basisOf(charge: number, items: readonly PlanItem[]): Set<number> & { exact?: boolean } {
  const out: Set<number> & { exact?: boolean } = new Set<number>(), own = items.filter((i) => !i.charge && i.exported !== null), cabinets = own.filter((i) => i.kind === "cabinet");
  const withParts = (l: readonly PlanItem[]): PlanPart[] => l.flatMap((i) => [i as PlanPart, ...i.parts]);
  for (const set of [cabinets, withParts(cabinets), own, withParts(own)] as PlanPart[][]) {
    const sum = set.reduce((t, p) => t + (p.exported ?? 0), 0), halves = sum > 0 ? Math.round((charge / sum) * 200) : 0;
    if (halves >= 1 && Math.abs((sum * halves) / 200 - charge) <= 1) for (const p of set) out.add(p.line);
  }
  out.exact = out.size > 0;
  if (out.size === 0) for (const p of withParts(own)) out.add(p.line);
  return out;
}

/**
 * ⚠ SUPERIOR'S FINISH IS IN ITS CHARGES, not over the columns (§6.48): "Accessible Beige 5-Piece",
 * "Spice on Black Walnut". The one $0.00 premium that is none of its parts; with two, or none,
 * nobody guesses.
 */
const bareFinish = (r: Row): string => r.words.replace(/\s+\d-?piece$/i, "").trim();
export function finishFrom(s: Section): string {
  if (!SUPERIOR(s)) return "";
  const parts = /\b(standard|front|case|mdf|accs|f-?ends|dovetail|drawers?|box|hinges?|construction|promo)\b/i;
  const doors = [...s.doors, s.door].map((d) => d.toLowerCase());
  const found = [...new Set(s.rows.filter((r) => r.title === "Charges" && r.cents === 0 && r.qty === 1 && r.words && !parts.test(r.words) && !doors.includes(r.words.toLowerCase())).map(bareFinish))];
  return found.length === 1 ? found[0] : "";
}
/**
 * ⚠ A charge's words for the customer (Garrett, 2026-12-28). Superior's "Black Walnut PROMO" ADDS 15%
 * to the cabinets -- a promotion on its usual 35% -- so it reads "Black Walnut Finish Upgrade".
 * Something that takes money off keeps its own words. 2020's are kept beside it, for the team.
 */
const WOOD = /^(black walnut|cherry|rift cut oak|oak|maple|hickory|alder)\b/i;
const chargeWords = (r: Row, s: Section): string => {
  if (r.title !== "Charges" || r.cents <= 0 || !SUPERIOR(s)) return r.words;
  const bare = r.words.replace(/[\s-]+promo(tion)?$/i, "").trim();
  return WOOD.test(bare) ? `${bare} Finish Upgrade` : bare === r.words ? r.words : `${bare} Upgrade`;
};

/** `skip`: the catalogs not chosen, by their place in the file. */
export interface PlanMore { doubles?: readonly Double[]; prior?: readonly PriorLine[]; skip?: ReadonlySet<number> }
export function planImport(list: CabinetList, lines: readonly PricedLine[], remembered: readonly Remembered[], answers: Answers, types: TypeAnswers, more: PlanMore = {}): Plan {
  const stops: Stop[] = [], questions: Question[] = [], holds: Hold[] = [], notes: string[] = [], sections: PlanSection[] = [], doubles = more.doubles ?? [], prior = more.prior ?? [];
  const skip = more.skip ?? new Set<number>(), quote = list.report === "quote", again = `Export the ${quote ? "Quote" : "Cabinet List"} again.`;
  if (quote) stopsOfQuote(list, stops, skip);

  for (const m of list.rounded) if (!skip.has(list.sections.findIndex((s) => s.catalog === m.catalog))) {
    notes.push(`2020 prints ${dollars(m.expected)} for ${m.label} in ${m.catalog}, and its lines come to ${dollars(m.imported)}. That is 2020’s own rounding: the catalog’s total and the Quote’s match to the cent.`);
  }

  for (const [index, s] of list.sections.entries()) {
    const found = lineFor(s, lines), line = "line" in found ? found.line : null, maker = line?.manufacturer ?? "", product = isProduct(s, line);
    const release = releaseOf(s.catalog), named = (code: string) => (product ? null : nameOf(maker, code));
    const skipped = skip.has(index), stop = (kind: StopKind, title: string, text: string) => { if (!skipped) stops.push({ kind, section: index, title, text }); };
    if ("why" in found && !product) {
      if (found.why === "catalog") stop("catalog", "This catalog is not set up", `The file is from catalog ${s.catalog}${s.supplier ? ` (${s.supplier})` : ""}, and no cabinet line on Cabinet Pricing matches it. Nothing is priced until an Estimates Manager adds it.`);
      else if (found.why === "inactive") stop("inactive", "This cabinet line is not in use", `${found.names.join(" and ")} matches catalog ${s.catalog}, but it has no pricing yet or is inactive. An Estimates Manager sets it on Cabinet Pricing.`);
      else stop("two", "Two cabinet lines match this catalog", `${found.names.join(" and ")} both match catalog ${s.catalog}. An Estimates Manager makes one of them more exact on Cabinet Pricing.`);
    }
    if (!quote) {
      if (s.count === null) stop("cut", "The file is cut short", `Catalog ${s.catalog} ends without its count of items. ${again}`);
      else if (s.count !== s.rows.length && s.count !== s.rows.length + s.unread.length) {
        stop("count", "Some lines are missing", `2020 counted ${s.count} item${s.count === 1 ? "" : "s"} in catalog ${s.catalog}, and ${s.rows.length + s.unread.length} ${s.rows.length + s.unread.length === 1 ? "is" : "are"} in the file. ${again}`);
      }
    }
    const twice = s.rows.map((r) => r.no).find((n, i, all) => all.indexOf(n) !== i);
    if (twice !== undefined) stop("twice", "Two lines have the same number", `Number ${twice} is in catalog ${s.catalog} twice. ${again}`);
    if (!product) {
      const things = s.rows.filter((r) => { const k = named(r.code)?.kind; return k !== "mod" && k !== "visual" && r.title !== "Charges"; });
      if (things.length > 0 && s.rows.every((r) => r.cents === 0)) {
        stop("zeros", "Every price is $0.00", `All ${s.rows.length} lines of catalog ${s.catalog} have no price.${s.group ? ` The file has “${s.group}” where the price group belongs, so no price group was chosen in 2020.` : ""} Choose the price group in 2020 and export again.`);
      } else if (noGroup(s.group)) {
        stop("group", "No real price group was chosen", `${s.group ? `The price group reads “${s.group}”` : "The file names no price group"} for catalog ${s.catalog}. The prices can look normal and still not be for this door style. Choose the price group in 2020 and export again.`);
      }
    }

    // ── The lines, and what each must be asked ───────────────────────────
    /** What was answered for this line of the design this one takes the place of, while its quantity and price there are the same. */
    const before = (p: PlanPart): Answer | null => {
      const b = prior.find((x) => x.release === release && x.code === p.code && x.qty === p.qty && x.exported_cents === p.exported && ["no_charge", "typed", "left_out", "selling"].includes(x.answer));
      if (!b) return null;
      if (b.answer === "typed") return b.list_cents === null ? null : { kind: "price", list_cents: b.list_cents, confirmed: true };
      if (b.answer === "selling") return b.amount_cents === null ? null : { kind: "selling", price_cents: b.amount_cents };
      return { kind: b.answer === "no_charge" ? "no_charge" : "leave_out" };
    };
    const made: PlanPart[] = [], ask = (kind: QuestionKind, p: PlanPart, under: string, suggest: Question["suggest"], printed = "", near = ""): Answer | null => {
      const given = answers[keyOf(p.line)], answered = takes(kind, given) ? given : null;
      const keep = kind === "zero" && !given ? remembered.find((m) => m.kind === "zero" && m.manufacturer === maker && m.catalog === release && m.code === p.code) : undefined;
      const last = given || keep ? null : before(p), was = takes(kind, last ?? undefined) ? last : null;
      const answer: Answer | null = answered ?? (keep ? { kind: keep.answer === "leave_out" ? "leave_out" : "no_charge" } : was);
      // One question for a code, whatever it is under; each other kind is its line's own.
      let q = kind === "zero" ? questions.find((x) => x.kind === "zero" && x.section === index && x.code === p.code) : undefined;
      if (!q) questions.push(q = { id: `${kind}-${index}-${kind === "zero" ? p.code : p.line}`, kind, section: index, lines: [], nos: [], code: p.code, words: p.words, under: [], printed: "", near, qty: p.qty, exported: p.exported, suggest, answered: answer, remembered: !!keep, prior: !!was, rule: null, offer: null });
      q.lines.push(p.line); q.nos.push(p.no);
      if (under && !q.under.includes(under)) q.under.push(under);
      if (printed && !q.printed) q.printed = printed;
      if (!answer) q.answered = null;
      if (!keep) q.remembered = false;
      if (!was) q.prior = false;
      p.remembered = !!keep;
      return answer;
    };
    const rowOf = new Map(s.rows.map((r) => [r.line, r]));
    const part = (r: Row, as_printed: string | null = null): PlanPart => {
      const n = named(r.code), own = r.words && r.title !== "Charges" ? kindOf(r) : null;
      return { line: r.line, no: r.no, parent: parentOf(r.no), code: r.code, words: chargeWords(r, s) || (n?.words ?? ""), kind: n?.kind ?? (parentOf(r.no) === null ? own : null), qty: r.qty, size: sizeText(r), hinge: r.hinge, note: [...(chargeWords(r, s) !== r.words ? [`2020 calls it “${r.words}”`] : []), ...r.notes].join("; ").slice(0, 500),
        width: r.width, height: r.height, depth: r.depth, exported: as_printed === null ? r.cents : null, as_printed, list: r.cents, each: null, answer: "as_exported", with_parent: false, remembered: false };
    };
    const correct = (p: PlanPart, a: Answer) => { if (a.kind === "correct") { const n = named(a.code.trim()); Object.assign(p, { code: a.code.trim().replace(/\s+/g, " "), qty: a.qty, list: a.list_cents, answer: "corrected", words: n?.words ?? "", kind: n?.kind ?? null }); } };

    const inFile = new Set(s.rows.map((r) => r.no));
    for (const r of s.rows) made.push(part(r));
    // ⚠ With no number, where every dollar of the catalog is accounted for: not an item, and said to be none.
    const rounding = list.rounded.filter((m) => m.catalog === s.catalog), kept = s.rows.filter((r) => chargeWords(r, s) !== r.words);
    const said = quote && s.totaled && rounding.length === 0 && !list.mismatches.some((m) => m.catalog === s.catalog) ? s.unread.filter((u) => !/^\*?\d/.test(u.text)) : [];
    if (said.length > 0 && !skipped) notes.push(`2020 also printed ${said.slice(0, 4).map((u) => `“${u.text.replace(/^,+|,+$/g, "").slice(0, 100)}”`).join(" and ")}${said.length > 4 ? ` and ${said.length - 4} more` : ""} in ${s.catalog}. ${said.length === 1 ? "It has" : "They have"} no line number, and the catalog’s total matches to the cent without ${said.length === 1 ? "it" : "them"}, so nothing is missing.`);
    for (const u of s.unread) {
      if (said.includes(u)) continue;
      const no = /^\*?(\d+(?:\.\d+)?),/.exec(u.text)?.[1] ?? "?";
      const p = part({ line: u.line, no, qty: 1, code: "?", width: "", height: "", depth: "", hinge: "", cents: 0, notes: [], words: "", title: "", by_hand: false, percent: false }, u.text.slice(0, 500));
      p.list = null; p.answer = null;
      const over = s.rows.filter((r) => r.line < u.line).at(-1), under = s.rows.find((r) => r.line > u.line);
      const a = skipped ? null : ask("unread", p, "", null, u.text.slice(0, 200), over ? `after line ${over.no}, ${over.code}` : under ? `before line ${under.no}, ${under.code}` : "");
      if (a?.kind === "leave_out") { p.answer = "left_out"; p.code = u.text.slice(0, 120); } else if (a) correct(p, a);
      if (no !== "?") inFile.add(no);
      made.push(p);
    }
    made.sort((a, b) => a.line - b.line);

    const items: PlanItem[] = [], byNo = new Map<string, PlanItem>();
    for (const p of made) {
      const orphan = p.parent !== null && !byNo.has(p.parent);
      if (p.parent === null || orphan) {
        // (One that could not be read is asked what it is, once, before where it belongs.)
        if (orphan && p.answer !== "left_out" && !skipped && !(p.answer === null && p.as_printed !== null)) {
          const a = ask("orphan", p, p.parent!, null);
          if (a?.kind === "leave_out") p.answer = "left_out"; else if (!a) p.answer = null;
        }
        const row = rowOf.get(p.line);
        const item: PlanItem = { ...p, counts_as: "none", parts: [], unit: 0, amount: 0, charge: row?.title === "Charges", product, selling: false, own_words: !!row?.words, pending: false, left_out: isOut(p.answer) };
        items.push(item);
        if (!orphan) byNo.set(p.no, item);
      } else byNo.get(p.parent!)!.parts.push(p);
    }
    for (const item of items) {
      if (skipped) { item.answer = "left_out"; for (const p of item.parts) { p.answer = "left_out"; p.with_parent = true; } item.left_out = true; continue; }
      const row = rowOf.get(item.line), twin = doubles.find((d) => d.line === item.line);
      if (twin?.answered === "mine") item.answer = "kept_own";
      else if (row && onlySays(row, s)) item.answer = "history";
      else if (row && freeChoice(row, s)) item.answer = "no_charge";
      // (A line of one that could not be read is asked what it is first.)
      if (product && !isOut(item.answer) && !(item.answer === null && item.as_printed !== null)) {
        // ⚠ Another product: its own maker's rule, a price typed for the customer, or not in the estimate.
        const rule = line ? `${line.manufacturer_label}, ${line.name}` : null, wasAt = questions.length;
        let a = ask("product", item, "", rule ? "rule" : "selling");
        const q = questions[wasAt];
        if (a?.kind === "rule" && !rule) a = null;
        if (!a && rule) a = { kind: "rule" };
        Object.assign(q, { rule, answered: a, offer: twin && twin.answered !== "both" ? twin.mine.amount : null });
        if (!a) item.answer = null;
        else if (a.kind === "leave_out") item.answer = "left_out";
        else if (a.kind === "selling") { item.answer = "selling"; item.selling = true; item.amount = a.price_cents; }
      } else for (const p of [item as PlanPart, ...item.parts]) {
        if (isOut(item.answer) || isOut(p.answer) || (p.list === null && p.as_printed !== null)) continue;
        const under = p === item ? "" : item.code;
        let a: Answer | null | undefined;
        if (!isWhole(p.qty, 1, QTY_MAX)) a = ask("quantity", p, under, null);
        else if (p.list === 0 && p.answer === "no_charge") continue;
        else if (p.list === 0 && p.answer !== "corrected") a = ask("zero", p, under, p === item && item.charge ? "no_charge" : p.kind === "visual" || /will not be ordered/i.test(p.note) ? "leave_out" : p.kind === "mod" || p !== item ? "no_charge" : null, p.note);
        else if (p.list !== null && p.list >= NOT_OFFERED * p.qty && p.answer !== "corrected") a = ask("unavailable", p, under, null);
        else if (p === item && p.list !== null && p.list < 0) a = ask("credit", p, "", null);
        if (a === undefined) continue;
        if (a === null) { p.answer = null; if (p.list === 0 || p.list! >= NOT_OFFERED) p.list = null; continue; }
        if (a.kind === "leave_out") p.answer = "left_out";
        else if (a.kind === "no_charge") { p.answer = "no_charge"; p.list = 0; }
        else if (a.kind === "price") { p.answer = "typed"; p.list = a.list_cents; }
        else correct(p, a);
      }
      item.left_out = isOut(item.answer);
      if (item.left_out) for (const p of item.parts) if (!isOut(p.answer)) { p.answer = item.answer; p.with_parent = true; }

      // What it counts as: by its name; one nobody knows is asked, once for its code.
      if (!item.left_out && item.answer !== null && item.charge) item.counts_as = "none";
      else if (!item.left_out && product) item.counts_as = (types[item.code] ?? (/\b(hardware|knobs?|pulls?|handles?|hinges?)\b/i.test(`${s.catalog} ${s.supplier} ${item.words}`) ? "hardware" : "accessory")) as CountsAs;
      else if (!item.left_out && item.answer !== null && line) {
        if (item.kind === null) {
          const kept = remembered.find((m) => m.kind === "type" && m.manufacturer === maker && m.code === item.code)?.answer, as = types[item.code] ?? kept ?? null;
          if (as) item.counts_as = as as CountsAs;
          let q = questions.find((x) => x.kind === "type" && x.code === item.code);
          if (!q) questions.push(q = { id: `type-${index}-${item.code}`, kind: "type", section: index, lines: [], nos: [], code: item.code, words: item.words, under: [], printed: "", near: "", qty: item.qty, exported: item.exported, suggest: null, answered: as ? { kind: "type", as } : null, remembered: !types[item.code] && !!kept, prior: false, rule: null, offer: null });
          q.lines.push(item.line); q.nos.push(item.no);
        } else item.counts_as = item.kind === "mod" ? "accessory" : item.kind === "visual" ? "none" : item.kind;
      }
      // ⚠ A left recessed toe kick and a right one are one charge, "both", in the maker's book.
      const kicks = item.parts.filter((p) => !isOut(p.answer) && /^RTK-?(L|R|B|LR)$/.test(p.code));
      if (!item.left_out && kicks.length > 1) notes.push(`${item.no} ${item.code} is charged for ${kicks.length} recessed toe kicks (${kicks.map((k) => k.code).join(", ")}). One of them may cover both sides: check it in 2020.`);

      if (item.selling && isWhole(item.qty, 1, QTY_MAX)) {
        // Its one typed price holds everything under it.
        item.unit = unitOf(item.amount, item.qty); item.each = item.unit;
        for (const p of item.parts) if (!isOut(p.answer)) p.each = 0;
      } else if (line && !item.left_out && isWhole(item.qty, 1, QTY_MAX)) {
        const rates = { multiplier_e4: line.multiplier_e4!, markup_bp: line.markup_bp! }, mine = [item as PlanPart, ...item.parts].filter((p) => !isOut(p.answer));
        // While a price is not answered it counts as nothing, so the preview's totals are what is known so far; `ready` waits for it.
        const known = mine.map((p) => (p.list === null || p.answer === null ? null : p.list));
        item.pending = known.some((x) => x === null);
        item.amount = lineAmount(known.reduce((t: number, x) => t + (x ?? 0), 0), rates);
        item.unit = unitOf(item.amount, item.qty);
        shares(known.map((x) => x ?? 0), item.qty, rates, item.unit).forEach((c, n) => { mine[n].each = known[n] === null ? null : c; });
      } else if (product && !item.left_out && item.answer === null) item.pending = true;
    }
    // A cabinet whose credits are more than it: the price could not be below nothing.
    for (const item of items) if (item.amount < 0) { stop("credit", "An item comes to less than $0.00", `${item.no} ${item.code} and its credits come to less than nothing. Correct it in 2020 and export again.`); item.unit = 0; item.amount = 0; }

    // ⚠ A percentage of 2020's, and an answer that changes what it is of.
    const moved = (p: PlanPart): boolean => p.answer !== null && p.answer !== "kept_own" && p.exported !== null && (isOut(p.answer) ? 0 : p.list ?? 0) !== p.exported;
    const hold = (p: PlanPart, charge: string) => { if (!holds.some((h) => h.line === p.line)) holds.push({ section: index, line: p.line, no: p.no, code: p.code, charge,
      text: `2020 worked out ${charge} from ${p.no} ${p.code}. ${isOut(p.answer) ? "Leaving it out" : "A different price for it"} would leave that charge wrong. Correct the design in 2020 and export it again, or change your answer.` }); };
    for (const c of items) {
      const row = rowOf.get(c.line);
      if (!c.charge || isOut(c.answer) || !row || row.cents === 0) continue;
      const basis = basisOf(row.cents, items);
      if (!row.percent && !basis.exact) continue;
      for (const p of items.flatMap((i) => [i as PlanPart, ...i.parts])) if (basis.has(p.line) && moved(p)) hold(p, `${c.words || c.code} (${c.no})`);
    }
    for (const i of items) if (!i.left_out && moved(i)) for (const p of i.parts) if (rowOf.get(p.line)?.percent && p.exported && !isOut(p.answer)) hold(i, `${p.words || p.code} (${p.no})`);

    const used = items.filter((i) => !i.left_out && !i.selling).flatMap((i) => [i as PlanPart, ...i.parts]).filter((p) => !isOut(p.answer) && p.list !== null && !(product && p.answer === null));
    const sum = line ? used.reduce((t, p) => t + p.list!, 0) : 0, counts: PlanSection["counts"] = {};
    for (const i of items) if (!i.left_out && i.counts_as !== "none") counts[i.counts_as] = (counts[i.counts_as] ?? 0) + i.qty;
    const where = doorAndFinish(s.door), finish = where.finish || finishFrom(s);
    sections.push({ index, catalog: s.catalog, release, group: s.group, door: where.door_style, finish, line, items, product, skipped, exported: s.rows.reduce((t, r) => t + r.cents, 0),
      notes: skipped ? [] : [...rounding.map((m) => `${m.label}, lines ${m.from} to ${m.to}: 2020 printed ${dollars(m.expected)}, and its lines come to ${dollars(m.imported)}, ${dollars(Math.abs(m.imported - m.expected))} ${m.imported > m.expected ? "more" : "less"}. Taken as 2020’s own rounding; the catalog’s total and the Quote’s matched to the cent.`),
        ...said.map((u) => `2020 also printed “${u.text.replace(/^,+|,+$/g, "").slice(0, 200)}”, with no line number.`), ...kept.map((r) => `${r.no} ${r.code}: 2020 calls it “${r.words}”; the customer reads “${chargeWords(r, s)}”.`)],
      read: s.rows.length + s.unread.length, count: s.count,
      list: sum, cost: line?.multiplier_e4 ? costOf(sum, { multiplier_e4: line.multiplier_e4 }) : 0, price: items.reduce((t, i) => t + i.amount, 0), selling: items.reduce((t, i) => t + (i.selling ? i.amount : 0), 0), counts,
      parts: items.filter((i) => !i.left_out).reduce((t, i) => t + i.parts.filter((p) => !isOut(p.answer)).length, 0),
      left_out: items.flatMap((i) => [i as PlanPart, ...i.parts]).filter((p) => p.answer === "left_out").length });
  }
  const open = questions.filter((q) => q.answered === null).length + doubles.filter((d) => d.answered === null).length, t = (k: "list" | "price" | "selling") => sections.reduce((n, s) => n + s[k], 0);
  let accounts: Plan["accounts"] = null;
  if (quote) {
    accounts = { total: list.total ?? 0, priced: 0, selling: 0, mine: 0, out: 0, open: 0, skipped: sections.reduce((t, s) => t + (s.skipped ? s.exported : 0), 0) };
    for (const i of sections.filter((s) => !s.skipped).flatMap((s) => s.items)) for (const p of [i as PlanPart, ...i.parts]) accounts[p.answer === "kept_own" ? "mine" : isOut(p.answer) ? "out" : i.selling ? "selling" : i.product && i.answer === null ? "open" : "priced"] += p.exported ?? 0;
  }
  // ⚠ A layout not met before says nothing true about its totals or its lines, so it is what is said, with a price group not chosen: that changes the columns too.
  const odd = stops.some((s) => s.kind === "format") ? stops.filter((s) => s.kind === "format" || s.kind === "group" || s.kind === "zeros") : stops;
  return { report: list.report, design: list.design, sections, stops: odd, questions, holds, doubles: [...doubles], notes, list: t("list"), cost: costTogether(sections.flatMap((s) => (s.line?.multiplier_e4 ? [{ list: s.list, multiplier_e4: s.line.multiplier_e4 }] : []))), price: t("price"), selling: t("selling"), accounts, rounded: list.rounded.some((m) => !skip.has(list.sections.findIndex((s) => s.catalog === m.catalog))), ready: stops.length === 0 && open === 0 && holds.length === 0, open };
}

/** ⚠ A QUOTE THAT DOES NOT ADD UP STOPS, FOR EVERYONE (Garrett, 2026-12-23): where, what 2020 has, what was read, and the difference. */
function stopsOfQuote(all: CabinetList, stops: Stop[], skip: ReadonlySet<number>): void {
  // ⚠ Each catalog chosen is held to its own totals. The whole Quote's is held to only when all of it is wanted: what is off in a catalog left out is not this estimate's.
  const wanted = all.sections.filter((_, i) => !skip.has(i)), is = (c: string) => wanted.some((s) => s.catalog === c);
  const list = { ...all, sections: wanted, strange: all.strange.filter((x) => is(x.catalog)), mismatches: all.mismatches.filter((m) => (m.catalog ? is(m.catalog) : skip.size === 0)) };
  // ⚠ A layout not met before is not guessed at, whoever's Quote it is: another column could be a net price, or a price for one.
  if (list.strange.length > 0) {
    stops.push({ kind: "format", section: 0, title: "This Quote has a layout the OMS does not know", lines: [...new Set(list.strange.map((x) => x.text))].slice(0, 4),
      text: "The OMS reads a Quote with these columns: #, Qty, User code, Manuf. code, Description, and one price for the chosen price group. This file has others, so none of it was used. Keep the file and tell an Estimates Manager." });
  }
  const at = (catalog: string) => Math.max(0, all.sections.findIndex((s) => s.catalog === catalog));
  if (list.total === null || list.sections.some((s) => !s.totaled)) {
    const s = list.sections.find((x) => !x.totaled);
    stops.push({ kind: "cut", section: s ? at(s.catalog) : 0, title: "The file is cut short", text: `${s ? `Catalog ${s.catalog} ends without its total` : "The Quote ends without its total"}, so what is missing cannot be told. Export the Quote again.` });
  }
  if (list.adjusted.length > 0 || (list.total !== null && list.net !== null && list.total !== list.net)) {
    stops.push({ kind: "discount", section: 0, title: "2020 changed these prices", text: "A discount or markup was set in 2020, so these are not list prices. Set it to none in 2020 and export the Quote again.", lines: list.adjusted,
      ...(list.total !== null && list.net !== null && list.total !== list.net ? { rows: [{ where: "Quote total and net total", expected: list.total, imported: list.net }] } : {}) });
  }
  if (list.mismatches.length === 0) return;
  // The narrowest total that is off says where to look: the wider ones over it are off by the same amount, and are not repeated.
  const rows: NonNullable<Stop["rows"]> = [], said = new Set<string>();
  for (const m of list.mismatches) {
    const by = m.imported - m.expected, key = `${m.catalog}|${by}`;
    if (m.catalog && said.has(key)) continue;
    said.add(key);
    const from = list.sections.find((s) => s.catalog === m.catalog)?.rows ?? [], a = from.findIndex((r) => r.no === m.from), b = from.findIndex((r) => r.no === m.to);
    rows.push({ of: a < 0 ? [] : from.slice(a, b + 1).slice(0, 500).map((r) => ({ no: r.no, code: r.code, words: r.words, qty: r.qty, cents: r.cents })), where: m.catalog ? `Catalog ${m.catalog}, ${m.label}${m.from ? `, line${m.from === m.to ? ` ${m.from}` : `s ${m.from} to ${m.to}`}` : ""}` : m.label, expected: m.expected, imported: m.imported });
  }
  const unread = list.sections.filter((s) => list.mismatches.some((m) => m.catalog === s.catalog)).flatMap((s) => s.unread.map((u) => u.text.slice(0, 200)));
  stops.push({ kind: "totals", section: at(list.mismatches[0].catalog), title: "The Quote does not add up", rows, lines: unread,
    text: `The lines that were read do not come to 2020’s own total${rows.length === 1 ? "" : "s"}, so a line is missing or was misread. Hold the lines below against 2020, then export the Quote again${list.sections.length > 1 ? ", or import without that catalog" : ""}.` });
}

/** A room's name from the design's own file: "Emily Kitchen- Final.kit" -> Kitchen; "" when it says none. */
export function roomFrom(design: string): string {
  const m = /\b(master bath|guest bath|bath ?room|powder|bath|kitchenette|kitchen|laundry|pantry|mud ?room|office|closet|garage|island|bar|vanity|basement|den|library)\b/i.exec(design.replace(/[_-]/g, " "));
  if (!m) return "";
  const w = m[1].toLowerCase().replace(/^bath$/, "bathroom").replace(/^mud ?room$/, "mudroom").replace(/^bath room$/, "bathroom").replace(/^powder$/, "powder room").replace(/^laundry$/, "laundry room");
  return w.replace(/(^|\s)\w/g, (c) => c.toUpperCase());
}
