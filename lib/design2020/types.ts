/**
 * A 2020 DESIGN IN AN ESTIMATE: what its parts are called (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46). Pure; the browser and the server share it.
 */
import type { CountsAs } from "@/lib/estimateDoc";

/** One numbered line of the file, as printed. ⚠ `cents` is for the WHOLE line, never for one piece. */
export interface Row {
  /** Its line in the file: what an answer names. */
  line: number;
  /** "2", or "2.1" for what is under item 2. Text: 2.10 is not 2.1. */
  no: string; qty: number; code: string; width: string; height: string; depth: string; hinge: string; cents: number;
  /** What 2020 printed under it, with no number of its own: "ship door loose". */
  notes: string[];
  /** 2020's OWN DESCRIPTION, tidied (§6.47): the Quote's; "" in a Cabinet List, which has none. */
  words: string;
  /** The Quote's part of the catalog it is in: "Cabinets", "Charges", "Accessories"; "" with no title, and in a Cabinet List. */
  title: string;
  /** "*31": added in 2020 by hand, not drawn. */
  by_hand: boolean;
  /** Its description ends in "%": a percentage of something else. */
  percent: boolean;
}
/** A line that is not one of the kinds known: shown as it is printed, never skipped. */
export interface Unread { line: number; text: string }
/** One catalog of the file, with one price group. */
export interface Section {
  /** "SCUS261A_37". */
  catalog: string;
  /** "Door style": the price group, as 2020 names it. */
  group: string;
  supplier: string;
  /** The door it was drawn with ("410F Pnt Linen G6", "Verra"); "" when the file has none. */
  door: string;
  rows: Row[];
  unread: Unread[];
  /** "Number of items for this catalog"; null when the file ends without it. ⚠ A Cabinet List's: a Quote has its totals instead. */
  count: number | null;
  /** It has a "Door style" line: a cabinet maker's catalog. One without is another product's (a sink's, hardware's). */
  cabinets: boolean;
  /** Every door named over it: "570F Pnt Linen G8". */
  doors: string[];
  /** A Quote's own total for the catalog was there. */
  totaled: boolean;
}
/** ⚠ A total of the Quote's that its lines do not come to (§6.47): the import stops, for everyone. */
export interface Mismatch {
  /** The catalog; "" for the whole Quote. */
  catalog: string;
  /** "Cabinets subtotal", as printed. */
  label: string;
  /** The first and last numbers it adds up: "35", "40". */
  from: string; to: string;
  expected: number; imported: number;
}
export type Report = "quote" | "cabinet_list";
export interface CabinetList {
  /** Which of 2020's reports it is, as its first line says. */
  report: Report;
  /** A Quote's own totals: before and after a discount made in 2020. Null in a Cabinet List, or when the file is cut short. */
  total: number | null; net: number | null;
  mismatches: Mismatch[];
  /** ⚠ Subtotals that are off by 2020's own rounding alone (§6.48): each catalog's total and the Quote's are to the cent. Said, not stopped. */
  rounded: Mismatch[];
  /** ⚠ Column names that are not a Quote's as the OMS knows it, as printed: the import stops. */
  strange: { catalog: string; text: string }[];
  /** A discount or a markup made in 2020, as printed. */
  adjusted: string[];
  /** The design's own file in 2020, without its folder: "Emily Kitchen.kit". */
  design: string;
  printed: string;
  sections: Section[];
}

/** What a person answered for a line. */
export type Answer =
  | { kind: "no_charge" }
  | { kind: "leave_out" }
  /** ⚠ A LIST price, for the whole line. `confirmed`: checked with the manufacturer (an item 2020 marks as not offered). */
  | { kind: "price"; list_cents: number; confirmed?: boolean }
  /** A line that could not be read, typed again. */
  | { kind: "correct"; code: string; qty: number; list_cents: number }
  /** A numbered part whose cabinet is not in the file: kept as an item of its own. */
  | { kind: "own" }
  /** ⚠ Another product (a sink) at a typed price: what the CUSTOMER pays, for the whole line. No multiplier, no markup. */
  | { kind: "selling"; price_cents: number }
  /** Another product by its own maker's rule on Cabinet Pricing. */
  | { kind: "rule" };
export type Answers = Record<string, Answer>;
/** A line of the import a revised design takes the place of, with what was answered for it. */
export interface PriorLine {
  /** Its catalog's release: "WPT1025". */
  release: string; no: string; parent_no: string | null; code: string; description: string; qty: number; exported_cents: number | null; list_cents: number | null; amount_cents: number | null; answer: string; estimate_line: string | null;
}
/** An item of the file that is on the estimate already, typed there by someone. */
export interface Double {
  line: number; no: string; code: string; words: string;
  mine: { id: string; item: string; description: string; qty_h: number; amount: number; unit: number; room: string };
  answered: "file" | "mine" | "both" | null;
}
/** An item of the file that someone had typed on the estimate already: which stays. By the file's line. */
export type Doubles = Record<string, "file" | "mine" | "both">;
/** A cabinet whose price a Manager set: a Manager keeps it or takes the design's; anyone else says whether it is still the same size. */
export type Overrides = Record<string, "keep" | "use" | "same" | "unsure">;

/** What each code nobody knew counts as, by code. */
export type TypeAnswers = Record<string, Exclude<CountsAs, "none">>;

/** Where a catalog's lines go. */
export interface Place { room: string; applies_to: string; door_style: string; finish: string }

/** A cabinet line of Cabinet Pricing, as an import uses it. */
export interface PricedLine {
  id: number; manufacturer: string; manufacturer_label: string; name: string; catalogs: string[]; groups: string[];
  multiplier_e4: number | null; markup_bp: number | null; active: boolean; version: number;
}
export interface Remembered { kind: "zero" | "type"; manufacturer: string; catalog: string; code: string; answer: string }
