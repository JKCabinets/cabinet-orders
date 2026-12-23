/**
 * A PRICE SHEET (2026-12-22, item 22, Import A; §6.40 point 13): prices for a
 * manufacturer whose book has no reader yet -- a CSV file, or cells copied from Excel or
 * Google Sheets and pasted. As Price Studio's sheets are: a heading row with a "SKU" (or
 * "Base SKU", "Code", "Item") column, then one price column for each group; a
 * "Description" column if there is one. Pure.
 */
import { LIMITS, type BookRead, type BookRow, type Flag } from "./types";
import { checkWhole } from "./review";

export const SHEET_READER = "sheet-1";
/** Tabs (pasted cells) or commas; quoted cells may hold either, and line ends. */
export function cellsOf(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, ""), tab = src.split(/\r?\n/).slice(0, 5).some((l) => l.includes("\t")) ? "\t" : ",";
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  const endRow = () => { row.push(cell); rows.push(row); row = []; cell = ""; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c !== '"') cell += c; else if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === "") quoted = true;
    else if (c === tab) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; endRow(); }
    else cell += c;
  }
  if (cell !== "" || row.length) endRow();
  return rows.map((r) => r.map((c) => c.replace(/\s+/g, " ").trim()));
}
const CODE = /^((base|item|product|cabinet)\s+)?(sku|code|item|item\s*#|item number|model)$/i, WORDS = /^(description|name|item description|product description)$/i;
const NOT_OFFERED = /^(-+|–|—|n\/?a|not offered|not available)$/i, AMOUNT = /^\$?\d[\d,]*(\.\d{1,2})?$|^\$?\.\d{1,2}$/;

export function readSheet(text: string): BookRead | { problem: string } {
  const rows = cellsOf(text), at = rows.findIndex((r) => r.some((c) => CODE.test(c)));
  if (at < 0) return { problem: "No column headed SKU or Code was found. The first row names the columns: the code, then each price column." };
  const head = rows[at], code = head.findIndex((c) => CODE.test(c)), desc = head.findIndex((c) => WORDS.test(c));
  const cols = head.map((c, i) => i).filter((i) => i > code && i !== desc && head[i] !== "");
  if (!cols.length) return { problem: "No price column was found to the right of the code." };
  if (cols.length > LIMITS.groups) return { problem: `At most ${LIMITS.groups} price columns.` };
  const names = cols.map((i) => head[i].slice(0, LIMITS.text)), twice = names.find((n, i) => names.indexOf(n) !== i);
  if (twice) return { problem: `Two columns are headed “${twice}”. Give each its own name.` };
  const tables = [{ key: "prices", label: "Price sheet", groups: names.map((label, i) => ({ key: `g${i + 1}`, label })) }];
  const out: BookRow[] = [];
  for (let n = at + 1; n < rows.length; n++) {
    const r = rows[n], cells = cols.map((i) => r[i] ?? "");
    if (!r.some((c) => c !== "")) continue;
    const flags: Flag[] = [], name = r[code] ?? "";
    // A row of words alone is a heading between groups of items; it has no price to lose.
    if (!cells.some((c) => /\d/.test(c)) && !cells.some((c) => NOT_OFFERED.test(c))) { if (!name || cells.every((c) => c === "")) continue; }
    if (!name) flags.push({ kind: "no_code", text: "This row has prices and no code." });
    if (name.length > LIMITS.code) flags.push({ kind: "no_code", text: `Its code is longer than ${LIMITS.code} characters: “${name.slice(0, 160)}”.` });
    const prices = cells.map((c, i) => {
      if (NOT_OFFERED.test(c)) return null;
      const v = AMOUNT.test(c) ? Math.round(Number(c.replace(/[$,]/g, "")) * 100) : NaN;
      if (Number.isSafeInteger(v) && v <= LIMITS.cents) return v;
      flags.push({ kind: "price_unread", text: c === "" ? `No price under ${names[i]}.` : `The price under ${names[i]} is “${c.slice(0, 60)}”.` });
      return null;
    });
    out.push({ seq: out.length + 1, page: `Row ${n + 1}`, pdf_page: null, section: (desc >= 0 ? r[desc] ?? "" : "").slice(0, LIMITS.text), code: name.length > LIMITS.code ? "" : name, table: "prices", prices, counts_as: "none", flags });
  }
  if (!out.length) return { problem: "No row with a price was found under the headings." };
  if (out.length > LIMITS.rows) return { problem: `At most ${LIMITS.rows.toLocaleString("en-US")} rows.` };
  return { reader: SHEET_READER, pages: 0, price_pages: 0, rows_read: out.length, tables, rows: checkWhole(out, tables, []) };
}
