/**
 * ⚠ 2020 DESIGN'S CABINET LIST, READ (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md
 * §6.46). Presentation › Reports › Cabinet List › View › Export › CSV. Pure: the file as
 * printed, nothing judged, nothing priced.
 *
 * ⚠ IT IS NOT REALLY A CSV. A price has its thousands separator and no quotes ("F-F,1,034.00,Left"),
 * so a line is read from both ends by its shape: the number, the quantity, the code; three
 * sizes, each ending in an inch mark; the finished sides; the price; the hinge. What else is
 * in the six real files it was made with:
 *   - each catalog has its own heading and its own count of lines, and the numbers run on
 *     from one catalog to the next;
 *   - "2.1" is under item 2, whatever it is: a modification, a panel, a finished side;
 *   - a line with no number under an item is a note about it ("ship door loose");
 *   - a page break in the middle of a catalog prints the column names again, IN ANOTHER ORDER;
 *   - a credit is in brackets: "(20.00)". A size may be below zero.
 *
 * ⚠ NOTHING IS SKIPPED. A line that is none of these is `unread`, kept as printed for a
 * person; a catalog's count is compared with what was read (lib/design2020/plan).
 */
import type { CabinetList, Row, Section, Unread } from "./types";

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

/** The file as a Cabinet List, or why it is not one -- in words for the person who chose it. */
export function readCabinetList(text: string): { list: CabinetList } | { problem: string } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/).map((l) => l.replace(/\s+$/, ""));
  const first = lines.find((l) => l !== "") ?? "";
  if (first !== "Cabinet List") {
    return { problem: /^Usercode,/i.test(first) ? "This is 2020’s parts list. Export the Cabinet List instead: Presentation, Reports, Cabinet List, View, Export, CSV."
      : "This is not a 2020 Cabinet List. In 2020: Presentation, Reports, Cabinet List, View, Export, CSV." };
  }
  const list: CabinetList = { design: "", printed: "", sections: [] };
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
      cat = { catalog: c[1].trim(), group: "", supplier: "", door: "", rows: [], unread: [], count: null };
      list.sections.push(cat); last = null; closed = false;
      continue;
    }
    if (!cat) continue;   // above the first catalog: the project's own details, some of them typed
    const head = /^(Supplier|Wall Door|Tall Door|Base Door|Door style)(?:,(.*))?$/.exec(l);
    if (head && !closed) {
      const v = (head[2] ?? "").trim();
      if (head[1] === "Supplier") cat.supplier = v;
      else if (head[1] === "Door style") cat.group = v;
      else { const door = v.split(",")[0].trim(); if (!cat.door && !LABELS.has(door)) cat.door = door; }
      continue;
    }
    const n = /^Number of items for this catalog:,(\d+)$/.exec(l);
    if (n) { cat.count = Number(n[1]); closed = true; last = null; continue; }
    const r = ROW.exec(l);
    if (r) {
      last = { line, no: r[1], qty: Number(r[2]), code: r[3].trim().replace(/\s+/g, " "), width: r[4], height: r[5], depth: r[6], hinge: r[9] === "None" ? "" : r[9], cents: priceCents(r[8]), notes: [] };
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

/** Sizes as 2020 prints them: '24 × 34 1/2 × 23'. */
export const sizeText = (r: Pick<Row, "width" | "height" | "depth">): string => [r.width, r.height, r.depth].filter(Boolean).join(" × ");
/** "SCUS261A_37" -> "SCUS261": its release, without the version and the copy's letter (2020 loads a catalog twice to draw two door styles). */
export const releaseOf = (catalog: string): string => catalog.toUpperCase().replace(/_\d+$/, "").replace(/(\d)[A-Z]$/, "$1");
