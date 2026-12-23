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
  /** "Number of items for this catalog"; null when the file ends without it. */
  count: number | null;
}
export interface CabinetList {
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
  | { kind: "own" };
export type Answers = Record<string, Answer>;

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
