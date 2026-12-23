/**
 * The reader of WAYPOINT's price book (2026-12-22, item 22, Import A; §6.40). Made for
 * the March 2025 "Waypoint Pricing Guide" and any later one laid out as it is: two table
 * layouts, their column names printed sideways -- six for the cabinets ("700 SERIES -
 * CHERRY" … "DS SERIES - DURAFORM"), three for the rest ("CHERRY, PAINTED GLAZE" …
 * "DURAFORM"). Pure: given each page's words with their places (pdf.js, in the browser).
 *
 * ⚠ BY PLACE, NOT BY COUNTING WORDS. An amount is the column it stands under; a row whose
 * code the book left out has its amounts one column to the left, and counting would have
 * priced it wrong. ⚠ NOTHING WITH AN AMOUNT IS DROPPED: what no rule takes is a row flagged
 * `unread`, with its words, for a person to enter or leave out.
 */
import type { BookRead, BookRow, CountsAs, Flag, PriceTable } from "./types";
import { checkWhole, shortLabel } from "./review";

/** A word or phrase on a page: its text, its left edge, its height on the page, its width; `up`: printed sideways. */
export type Word = { s: string; x: number; y: number; w: number; up: boolean };
export type PageWords = { page: number; words: Word[] };
export const WAYPOINT_READER = "waypoint-1";

const AMOUNT = /^\$?[\d,]*\d(\.\d\d)?$/, NONE = /^(-{2,}|–|—|n\/?a)$/i;
const cents = (t: string): number => Math.round(Number(t.replace(/[$,]/g, "")) * 100);
const tidy = (t: string): string => t.replace(/[’‘]{2}/g, "”").replace(/■/g, "•").replace(/\s+/g, " ").trim();
const title = (t: string): string => t.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** The sideways column names of a page, in groups from left to right; null when it is not a price page. */
function columns(words: Word[]): { x: number; names: string[] }[] | null {
  const heads = words.filter((w) => w.up && /\b(SERIES|CHERRY|MAPLE|PAINTED|DURAFORM)\b/.test(w.s)).sort((a, b) => a.x - b.x);
  if (heads.length < 3) return null;
  const out: { x: number; names: string[]; last: number }[] = [];
  for (const h of heads) {
    const g = out[out.length - 1];
    if (g && h.x - g.last < 12) { g.names.push(tidy(h.s)); g.last = h.x; } else out.push({ x: h.x, names: [tidy(h.s)], last: h.x });
  }
  return out.map((g) => ({ x: (g.x + g.last) / 2, names: g.names }));
}
/** ["700 SERIES - CHERRY", "700 SERIES - PAINTED GLAZE"] -> "700 Series Cherry, Painted Glaze". */
function groupLabel(names: string[]): string {
  const by = new Map<string, string[]>();
  for (const n of names) { const m = /^(\S+) SERIES\s*-\s*(.+)$/.exec(n); const [s, f] = m ? [`${m[1]} Series`, title(m[2])] : ["", title(n)]; by.set(s, [...(by.get(s) ?? []), f]); }
  return [...by].map(([s, f]) => `${s} ${f.sort().join(", ")}`.trim()).join(" · ");
}
/** What a section's items count as on an estimate, by the section's own words. */
export function countsAsOf(section: string, table: string): CountsAs {
  const s = section.toUpperCase();
  if (/\bRANGE HOOD\b|\bVENT\b/.test(s)) return table === "cabinets" ? "cabinet" : "accessory";
  if (/\bSOLID STOCK\b/.test(s)) return "trim";
  if (/\bFILLER\b(?!.*PULL OUT)/.test(s)) return "filler";
  if (/^(DECORATOR MATCHING DOOR|DOORS|SPECIALTY DOORS|DRAWER FRONTS)\b/.test(s)) return "door";
  if (table === "cabinets") return "cabinet";
  if (/\bHARDWARE\b/.test(s)) return "hardware";
  if (/\b(MOLDING|VALANCE|TOE KICK|CORBELS?|LEGS|POSTS|EDGE BANDING)\b/.test(s)) return "trim";
  if (/\bPANELS?\b|ISLAND ?SIDE|\b(REFRIGERATOR|DISHWASHER|FRONT) RETURN\b|CORNER CLOSURE/.test(s)) return "panel";
  if (/\b(CABINET|STORAGE CUBE|BOOKSHELF|SHELF END WALL|BOOKCASE)\b/.test(s) && !/\b(SHELF|KIT|DIVIDER|SHELVING|SHELVES)\b(?! END WALL)/.test(s)) return "cabinet";
  if (/^(84|90|93|96|48|60)”/.test(s)) return "cabinet";   // the bookcases, by height
  return "accessory";
}

/** ⚠ The kind under a heading decides when it can ("FINISHED SOLID STOCK", under UNIVERSAL FILLER, is trim), else the heading. */
const countsAs = (head: string, sub: string, table: string): CountsAs => { const s = sub ? countsAsOf(sub, table) : "accessory"; return s !== "accessory" ? s : countsAsOf(head, table); };

export function readWaypoint(pages: PageWords[]): BookRead {
  const tables: PriceTable[] = [], raw: BookRow[] = [];
  let pricePages = 0, seq = 0, head = "", sub = "";
  for (const p of pages) {
    const cols = columns(p.words);
    const label = p.words.map((w) => (w.up ? "" : tidy(w.s))).find((s) => /^P-\d+$/.test(s));
    if (!cols || !label || !p.words.some((w) => !w.up && /^SKU$/.test(w.s.trim()))) continue;
    pricePages++;
    const names = cols.map((c) => groupLabel(c.names));
    let table = tables.find((t) => t.groups.length === cols.length && t.groups.every((g, i) => g.label === names[i]));
    if (!table) {
      const six = cols.length === 6, n = tables.filter((t) => t.key.startsWith(six ? "cabinets" : "items")).length;
      table = { key: (six ? "cabinets" : "items") + (n ? String(n + 1) : ""), label: six ? "Cabinets, doors and fronts" : "Accessories, trim and parts", groups: names.map((label, i) => ({ key: `g${i + 1}`, label })) };
      tables.push(table);
    }
    // The page's lines, from the top; words within 2.2 points of height are one line.
    const lines: { y: number; words: Word[] }[] = [];
    for (const w of p.words) {
      if (w.up || !w.s.trim()) continue;
      const l = lines.find((q) => Math.abs(q.y - w.y) < 2.2);
      if (l) l.words.push(w); else lines.push({ y: w.y, words: [w] });
    }
    lines.sort((a, b) => b.y - a.y);
    const reach = Math.min(...cols.slice(1).map((c, i) => c.x - cols[i].x)) * 0.75, edge = cols[0].x - reach;
    const section = () => [head, sub].filter(Boolean).join(" · ");
    const cannot = (text: string) => raw.push({ seq: ++seq, page: label, pdf_page: p.page, section: section(), code: "", table: table.key, prices: table.groups.map(() => null), counts_as: "none",
      flags: [{ kind: "unread", text: `This line could not be read: “${text.slice(0, 200)}”.` }] });
    for (const l of lines) {
      const words = l.words.sort((a, b) => a.x - b.x), text = tidy(words.map((w) => w.s).join(" "));
      if (/^P-\d+\b/.test(text) || /waypointlivingspaces|WAYPOINT PRICING GUIDE/i.test(text) || text === "SKU" || /Illustrations are/i.test(text)) continue;
      const left = words.filter((w) => w.x + w.w / 2 < edge), right = words.filter((w) => w.x + w.w / 2 >= edge);
      const leftText = tidy(left.map((w) => w.s).join(" "));
      const cells: (string | null)[] = cols.map(() => null); let astray = false;
      for (const w of right) {
        const mid = w.x + w.w / 2, i = cols.reduce((b, c, k) => (Math.abs(c.x - mid) < Math.abs(cols[b].x - mid) ? k : b), 0);
        if (Math.abs(cols[i].x - mid) > reach) astray = true;
        cells[i] = cells[i] === null ? w.s.trim() : `${cells[i]} ${w.s.trim()}`;
      }
      const got = cells.filter((c) => c !== null) as string[], priced = got.some((c) => AMOUNT.test(c) || NONE.test(c));
      if (!priced) {
        // A heading (at the margin) or the kind under it; a sentence is a note, and no item.
        if (text && text === text.toUpperCase() && /[A-Z]{3}/.test(text)) { if ((left[0]?.x ?? 999) < 120) { head = text; sub = ""; } else sub = text; }
        else if (/\d/.test(got.join(" ")) && leftText) cannot(text);
        continue;
      }
      if (astray) { cannot(text); continue; }
      const flags: Flag[] = []; let code = leftText, at = cells;
      // ⚠ No code: the first amount stands in the code's place, the rest one column to the left.
      if (AMOUNT.test(code) && cells[cells.length - 1] === null) { at = [code, ...cells.slice(0, -1)]; code = ""; }
      if (!code) flags.push({ kind: "no_code", text: "The book prints no code for this row. Its prices are read from the place each should be in." });
      const prices = at.map((c, i) => {
        if (c === null || NONE.test(c)) { if (c === null) flags.push({ kind: "price_unread", text: `No price is printed under ${shortLabel(table.groups[i].label)}.` }); return null; }
        if (AMOUNT.test(c)) return cents(c);
        flags.push({ kind: "price_unread", text: `The price under ${shortLabel(table.groups[i].label)} is printed as ${c}.` });
        return null;
      });
      raw.push({ seq: ++seq, page: label, pdf_page: p.page, section: section(), code, table: table.key, prices, counts_as: countsAs(head, sub, table.key.replace(/\d+$/, "")), flags });
    }
  }
  // ⚠ A code that is only the ENDING of the codes around it ("SD", under VLC152184 SD): its start is missing.
  const known = new Map<string, string[]>();
  for (const r of raw) known.set(r.section, [...(known.get(r.section) ?? []), r.code]);
  for (const r of raw) {
    if (!r.code || /\d/.test(r.code)) continue;
    const longer = [...new Set((known.get(r.section) ?? []).filter((c) => c !== r.code && c.endsWith(` ${r.code}`)))];
    const words = r.code.split(" ");
    if (longer.length || words.every((w) => ["SD", "AS", "BUTT", "FH", "CC"].includes(w))) {
      const near = raw.filter((x) => x.page === r.page && x.section === r.section && /\d/.test(x.code)).slice(0, 2).map((x) => x.code);
      r.flags.push({ kind: "code_cut", text: `The start of the code is missing in the book.${near.length ? ` The rows by it are ${near.join(" and ")}.` : ""}` });
    }
  }
  return { reader: WAYPOINT_READER, pages: pages.length, price_pages: pricePages, rows_read: raw.length, tables, rows: checkWhole(raw, tables, ["cabinets"]) };
}
