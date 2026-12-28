/**
 * ⚠ 2020 DESIGN'S REPORTS, READ (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md §6.46 and
 * §6.47). Presentation › Reports › Quote (or Cabinet List) › View › Export › CSV. Pure: the
 * file as printed, nothing judged, nothing priced. Which report it is, its first line says.
 *
 *   QUOTE         ⚠ the one to import: every line 2020 has -- charges for the whole catalog
 *                 (all plywood), and what was added by hand (scribe molding, a marker) -- with
 *                 2020's own description, and totals to hold it to. No sizes.
 *   CABINET LIST  what is DRAWN only, with sizes; no descriptions; a count of its lines.
 *
 * ⚠ NEITHER IS REALLY A CSV. A price has its thousands separator and no quotes
 * ("F-F,1,034.00,Left"), and a description may hold commas, so a line is read from both ends
 * by its shape. What else is in the real files it was made with:
 *   - each catalog has its own heading; the numbers run on from one catalog to the next;
 *   - "2.1" is under item 2, whatever it is: a modification, a panel, a finished side;
 *   - a line with no number under an item is a note about it ("ship door loose");
 *   - a page break in the middle of a catalog prints the column names again, another way;
 *   - a credit is in brackets: "(20.00)". A size may be below zero;
 *   - "*31" was added in 2020 by hand; "%" ends the description of a percentage;
 *   - ⚠ a Quote is printed two ways (2026-12-28, §6.48): what a sink has is over the columns,
 *     under "Feature", or under the sink with no number, below "Section Name:". Its two prices
 *     are run together: "0.000.00". Neither is an item.
 *
 * ⚠ NOTHING IS SKIPPED. A line that is none of these is `unread`, kept as printed. A Cabinet
 * List's count, and every subtotal and total of a Quote, is compared with what was read:
 * `mismatches` (lib/design2020/plan stops on them).
 */
import type { CabinetList, Mismatch, Row, Section, Unread } from "./types";

const SIZE = String.raw`(-?\d+(?: \d+\/\d+)?) "`;
const PRICE = String.raw`(\(?-?\d{1,3}(?:,\d{3})*\.\d\d\)?|\(?-?\d+\.\d\d\)?)`;
const ROW = new RegExp(String.raw`^\*?(\d+(?:\.\d+)?),(\d+),(.*),${SIZE},${SIZE},${SIZE},([A-Z]-[A-Z]),${PRICE},(\w*)$`);
/** The file's own furniture: its titles, and the column names in either order. */
const FURNITURE = new Set(["Cabinet List", "PROJECT DETAILS", "DESIGN DETAILS", "Dealer", "Customer", "#,Qty,User code,Width,Height,Depth,Left-Right,Price,Hng", ",Price,Hng", "#,Qty,User code,Width,Height,Depth,Left-Right"]);
const DETAIL = /^(ID|File name|Reference|Designer ID|Designer name|Sort order|Print date):/;
/** A door's name is missing when the next label moved into its place ("Wall Door,Drawer Front"). */
const LABELS = new Set(["", "Drawer Front", "Drawer Pull", "Door Pull"]);

function priceCents(s: string): number {
  const below = s.startsWith("(") || s.includes("-"), v = Number(s.replace(/[^\d]/g, ""));
  return below && v !== 0 ? -v : v;
}
/** "10.1" -> 10; "10" -> null. */
export const parentOf = (no: string): string | null => (no.includes(".") ? no.slice(0, no.indexOf(".")) : null);

const HOW = "In 2020: Presentation, Reports, Quote, View, Export, CSV.";
/** The file as one of 2020's two reports, or why it is neither -- in words for the person who chose it. */
export function readDesign(text: string): { list: CabinetList } | { problem: string } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).map((l) => l.replace(/\s+$/, ""));
  const first = lines.find((l) => l !== "") ?? "";
  if (first === "Quote") return readQuote(lines);
  if (first === "Cabinet List") return readCabinetList(lines);
  return { problem: /^Usercode,/i.test(first) ? `This is 2020’s parts list. Export the Quote instead. ${HOW}` : `This is not a 2020 Quote. ${HOW}` };
}
const newSection = (catalog: string): Section => ({ catalog, group: "", supplier: "", door: "", rows: [], unread: [], count: null, cabinets: false, doors: [], totaled: false });
/** A catalog's heading: its supplier, its doors, its price group. False when the line is none of them. */
function heading(cat: Section, l: string): boolean {
  const head = /^(Supplier|Wall Door|Tall Door|Base Door|Door style)(?:,(.*))?$/.exec(l);
  if (!head) return false;
  const v = (head[2] ?? "").trim();
  if (head[1] === "Supplier") cat.supplier = v;
  else if (head[1] === "Door style") { cat.group = v; cat.cabinets = true; }
  else { const door = v.split(",")[0].trim(); if (!LABELS.has(door)) { if (!cat.door) cat.door = door; if (!cat.doors.includes(door)) cat.doors.push(door); } }
  return true;
}

function readCabinetList(lines: readonly string[]): { list: CabinetList } | { problem: string } {
  const list: CabinetList = { report: "cabinet_list", total: null, net: null, mismatches: [], rounded: [], adjusted: [], strange: [], design: "", printed: "", sections: [] };
  let cat: Section | null = null, last: Row | null = null, closed = true;
  for (const [i, l] of lines.entries()) {
    const line = i + 1;
    if (l === "" || FURNITURE.has(l)) continue;
    if (DETAIL.test(l)) {
      const [k, v = ""] = l.split(",");
      if (k === "File name:") list.design = l.slice(k.length + 1).split(/[\\/]/).pop()?.trim() ?? "";
      if (k === "Print date:" && !list.printed) list.printed = v;
      continue;
    }
    const c = /^CATALOG (.+?)(?:,-?\d+)?$/.exec(l);
    if (c) {
      // A catalog that runs on to the next page names itself again: the same one, while it has not been counted.
      if (cat && !closed && cat.catalog === c[1].trim()) continue;
      cat = { ...newSection(c[1].trim()), cabinets: true };
      list.sections.push(cat); last = null; closed = false;
      continue;
    }
    if (!cat) continue;   // above the first catalog: the project's own details, some of them typed
    if (!closed && heading(cat, l)) continue;
    const n = /^Number of items for this catalog:,(\d+)$/.exec(l);
    if (n) { cat.count = Number(n[1]); closed = true; last = null; continue; }
    const r = ROW.exec(l);
    if (r) {
      last = { line, no: r[1], qty: Number(r[2]), code: r[3].trim().replace(/\s+/g, " "), width: r[4], height: r[5], depth: r[6], hinge: r[9] === "None" ? "" : r[9], cents: priceCents(r[8]), notes: [], words: "", title: "", by_hand: l.startsWith("*"), percent: false };
      cat.rows.push(last);
      continue;
    }
    // ⚠ A note has no number and no columns; anything else that is not a line is one that could not be read.
    if (last && !closed && !/^\d+(\.\d+)?,/.test(l) && (l.match(/,/g) ?? []).length < 5) { last.notes.push(l.replace(/^,+|,+$/g, "").trim()); continue; }
    (cat.unread as Unread[]).push({ line, text: l });
  }
  if (list.sections.length === 0) return { problem: "This Cabinet List has no catalog in it, so there is nothing to import." };
  return { list };
}

// ── The Quote ──────────────────────────────────────────────────────────────
const COST = String.raw`\$?(\(?-?\$?\d{1,3}(?:,\d{3})*\.\d\d\)?|\(?-?\$?\d+\.\d\d\)?)`;
/** Its number, its quantity, everything between, its price. ⚠ The price is the longest that is one: "High,1,190.00" is 1,190.00. */
const ITEM = new RegExp(String.raw`^(\*?)(\d+(?:\.\d+)?),(\d+),(.*?),${COST}$`);
/** ⚠ A discount or a markup made in 2020: the lines are not the list prices then. */
const ADJUSTED = /\b(discount|mark-?up|adjustment|multiplier)\b/i;
const TOTAL = new RegExp(String.raw`^(.*?total):?,${COST}$`, "i");
const COLUMNS = "#,Qty,User code,Manuf. code,Description";
/** What an item has, with no number: ",Faucet deck-mounted:Kitchen Faucet - 1,0.000.00". ⚠ At no charge, both its prices: one with a price is not this. */
const FEATURE = /^,(.*\S.*),0\.000\.00$/;
/** The parts of a catalog, by their own titles; another is known by the total printed for it. */
const TITLES = new Set(["Cabinets", "Charges", "Accessories", "Appliances", "Countertops", "Hardware", "Moldings", "Trims"]);

/** "B12 FHL,B12 FHL,Full Height Base Cabinet" -> the code and the description. ⚠ A code may hold a comma: it is there twice. */
function codeAndWords(mid: string): { code: string; words: string } | null {
  for (let i = mid.indexOf(","); i > 0; i = mid.indexOf(",", i + 1)) {
    const c = mid.slice(0, i);
    if (mid.startsWith(`${c},`, i + 1)) return { code: c, words: mid.slice(i + 1 + c.length + 1) };
  }
  const p = mid.split(",");
  // ("STANDARD CONSTRUCTION,Standard Construction": one code and its words.)
  return p.length < 2 ? null : { code: p[0], words: p.slice(p.length === 2 ? 1 : 2).join(",") };
}
/** 2020's description for a person: "Recessed Toe Kick Option {Left} %" -> "Recessed Toe Kick (Left)". What it says stays. */
export function tidyWords(words: string, code: string): string {
  let w = words.replace(/\s+/g, " ").trim().replace(/\s*%$/, "").replace(/\{([^}]*)\}/g, "($1)").trim();
  w = w.replace(/\s+Option\b(?=\s*\(|\s*$)/i, "").replace(/\s+/g, " ").trim();
  const c = code.replace(/\s+/g, " ").trim(), bare = c.replace(/\s*\{[^}]*\}$/, "");
  // (Only a code with a number in it: "Putty Stick Exterior Box Finish" is its words, whatever its code.)
  for (const x of /\d/.test(c) ? [c, bare] : []) {
    if (x && w.length > x.length && w.toUpperCase().endsWith(` ${x.toUpperCase()}`)) w = w.slice(0, -x.length - 1).trim();
    if (x && w.length > x.length && w.toUpperCase().startsWith(`${x.toUpperCase()} `)) w = w.slice(x.length + 1).trim();
  }
  w = w.replace(/^-\s+/, "");   // (Superior: "W2418-15 - Wall 2 Door")
  return w.slice(0, 1).toUpperCase() + w.slice(1);
}

function readQuote(lines: readonly string[]): { list: CabinetList } | { problem: string } {
  const list: CabinetList = { report: "quote", total: null, net: null, mismatches: [], rounded: [], adjusted: [], strange: [], design: "", printed: "", sections: [] };
  /** Titles this file has a total for, whatever they are: "Fillers" when there is a "Fillers subtotal". */
  const titled = new Set([...TITLES, ...lines.flatMap((l) => { const m = TOTAL.exec(l); return m ? [m[1].replace(/\s+(net total|subtotal|total)$/i, "")] : []; })]);
  let cat: Section | null = null, title = "", last: Row | null = null, columns = false, again = "", summary = false;
  /** The lines since the last title or total. */
  let since: Row[] = [];
  const sum = (rows: readonly Row[]) => rows.reduce((t, r) => t + r.cents, 0);
  const hold = (catalog: string, label: string, rows: readonly Row[], expected: number) => {
    const imported = sum(rows);
    if (imported !== expected) list.mismatches.push({ catalog, label, from: rows[0]?.no ?? "", to: rows[rows.length - 1]?.no ?? "", expected, imported } satisfies Mismatch);
  };
  for (const [i, l] of lines.entries()) {
    const line = i + 1;
    if (l === "" || FURNITURE.has(l) || l === "Quote" || l === "*: non-plan item") continue;
    if (DETAIL.test(l)) {
      const [k, v = ""] = l.split(",");
      if (k === "File name:") list.design = l.slice(k.length + 1).split(/[\\/]/).pop()?.trim() ?? "";
      if (k === "Print date:" && !list.printed) list.printed = v;
      continue;
    }
    if (l === "QUOTE SUMMARY") { summary = true; last = null; continue; }
    const total = TOTAL.exec(l);
    if (summary) {
      if (!total) { if (ADJUSTED.test(l) && /\d/.test(l)) list.adjusted.push(l.replace(/:?,/g, " ").trim().slice(0, 200)); continue; }
      const label = total[1].trim(), cents = priceCents(total[2]);
      if (/^quote total$/i.test(label)) { list.total = cents; hold("", "Quote total", list.sections.flatMap((s) => s.rows), cents); }
      else if (/^quote net total$/i.test(label)) list.net = cents;
      else { const s = list.sections.find((x) => label.toUpperCase().startsWith(`${x.catalog.toUpperCase()} `)); if (s) hold(s.catalog, "Quote summary", s.rows, cents); }
      continue;
    }
    const c = /^CATALOG (.+?)(?:,-?\d+)?$/.exec(l);
    if (c) {
      if (cat && !cat.totaled && cat.catalog === c[1].trim()) continue;   // the same one, on its next page
      cat = newSection(c[1].trim()); list.sections.push(cat);
      last = null; title = ""; columns = false; again = ""; since = [];
      continue;
    }
    if (!cat) continue;
    if (/^#\s*,/.test(l)) {
      // ⚠ The columns, exactly: the last is the price, named for the price group ("Price" in another product's). On the next page it is on a line of its own.
      const known = l === COLUMNS ? again !== "" : l.startsWith(`${COLUMNS},`) && [cat.group, "Price"].includes(l.slice(COLUMNS.length + 1).trim());
      if (!known) list.strange.push({ catalog: cat.catalog, text: l.slice(0, 200) });
      columns = true;
      if (l.startsWith(`${COLUMNS},`)) again = l.slice(COLUMNS.length + 1);
      continue;
    }
    if (!columns) { heading(cat, l); continue; }   // over the columns: its heading, and features said of it
    if (l.startsWith(",") && again !== "" && l.slice(1) === again) continue;   // the price's column named again, on the next page
    if (total) {
      const label = total[1].trim(), cents = priceCents(total[2]), key = label.toLowerCase(), rows = cat.rows;
      const of = (t: string) => rows.filter((r) => r.title.toLowerCase() === t);
      const whole = key.startsWith(`${cat.catalog.toLowerCase()} `), named = key.replace(/\s+(net total|subtotal|total)$/, "");
      const own = whole ? rows : key === "cabinets net total" ? rows.filter((r) => r.title === "Cabinets" || r.title === "Charges") : of(named).length ? of(named) : since.length ? since : rows;
      // ⚠ A total of a kind not met before adds up one of the ways a total can, or the import stops at it.
      const fits = [own, since, rows, of(title.toLowerCase())].find((x) => sum(x) === cents);
      if (!fits) hold(cat.catalog, label.replace(new RegExp(`^${cat.catalog.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} `, "i"), ""), own, cents);
      if (whole) { cat.totaled = true; }
      since = []; last = null;
      continue;
    }
    if (titled.has(l)) { title = l; since = []; last = null; continue; }
    if (/^Section Name:/i.test(l)) { since = []; last = null; continue; }   // a heading, whether 2020 has a name for it or not
    const has = FEATURE.exec(l);
    if (has && last) { last.notes.push(has[1].replace(/\s*:\s*/g, ": ").replace(/(\d)(?=[A-Z])/g, "$1, ").trim()); continue; }
    const m = ITEM.exec(l), cw = m ? codeAndWords(m[4]) : null;
    if (m && cw) {
      const code = cw.code.trim().replace(/\s+/g, " ");
      last = { line, no: m[2], qty: Number(m[3]), code, width: "", height: "", depth: "", hinge: "", cents: priceCents(m[5]), notes: [], words: tidyWords(cw.words, code), title, by_hand: m[1] === "*", percent: /%\s*$/.test(cw.words) };
      cat.rows.push(last); since.push(last);
      continue;
    }
    if (!m && ADJUSTED.test(l) && /\d/.test(l)) { list.adjusted.push(`${cat.catalog}: ${l.replace(/,/g, " ").replace(/\s+/g, " ").trim()}`.slice(0, 200)); last = null; continue; }
    // ⚠ With no number and no price it is a note; anything else is a line that could not be read.
    if (last && !/^\*?\d+(\.\d+)?,\d+,/.test(l) && !/\d\.\d\d\)?$/.test(l)) { last.notes.push(l.replace(/^,+|,+$/g, "").trim()); continue; }
    (cat.unread as Unread[]).push({ line, text: l });
  }
  if (list.sections.length === 0) return { problem: "This Quote has no catalog in it, so there is nothing to import." };
  // ⚠ 2020 ADDS UP A SUBTOTAL BEFORE IT ROUNDS ITS LINES (Superior's panels, priced by the square foot: §6.48). Where the catalog's
  // own totals AND the whole Quote's match to the cent, a subtotal inside it may be off by half a cent for each of its lines that has
  // cents -- never more, never for lines in whole dollars, and never where a line's number is missing (Garrett, 2026-12-28). It is
  // said on the import and kept in its record; anything else stops it.
  const whole = (m: Mismatch) => m.label === "Quote summary" || /net total$/i.test(m.label);
  const own = (m: Mismatch): boolean => {
    const s = list.sections.find((x) => x.catalog === m.catalog);
    if (!s || !s.totaled || whole(m) || list.total === null || list.net !== list.total || list.adjusted.length > 0 || list.mismatches.some((x) => x.catalog === "" || (x.catalog === m.catalog && whole(x)))) return false;
    const a = s.rows.findIndex((r) => r.no === m.from), b = s.rows.findIndex((r) => r.no === m.to), lines = s.rows.slice(a, b + 1);
    const nos = lines.filter((r) => !r.no.includes(".")).map((r) => Number(r.no));
    if (nos.some((n, i) => i > 0 && n !== nos[i - 1] + 1)) return false;
    return Math.abs(m.expected - m.imported) * 2 <= lines.filter((r) => r.cents % 100 !== 0).length;
  };
  list.rounded = list.mismatches.filter(own);
  list.mismatches = list.mismatches.filter((m) => !list.rounded.includes(m));
  return { list };
}

/** Sizes as 2020 prints them: '24 × 34 1/2 × 23'. */
export const sizeText = (r: Pick<Row, "width" | "height" | "depth">): string => [r.width, r.height, r.depth].filter(Boolean).join(" × ");
/** "SCUS261A_37" -> "SCUS261": its release, without the version and the copy's letter (2020 loads a catalog twice to draw two door styles). */
export const releaseOf = (catalog: string): string => catalog.toUpperCase().replace(/_\d+$/, "").replace(/(\d)[A-Z]$/, "$1");
