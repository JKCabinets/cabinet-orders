/**
 * ⚠ MANUFACTURERS ON AN ESTIMATE (2026-12-17, item 18 part 1b; revised for part
 * 1c, 2026-12-19 -- SESSION-HANDOFF-2026-11-06.md §6.28 point 3 and §6.33
 * points 1 and 2).
 *
 * One list for the builder's dropdown, the offers and the PDF:
 *   Select Cabinets, J&K Cabinetry, HCI Cabinetry, Waypoint Cabinetry, Superior
 *   Cabinetry, Primary Kitchens, Canyon Creek Cabinetry, Other (typed).
 *
 * ⚠ WHAT IS CHOSEN IS WHAT PRINTS -- BUT J&K, WHICH A CUSTOMER READS AS "JK LINE"
 * (2026-12-31, customerMaker below) -- (Garrett, 2026-12-18, §6.33 point 1, his
 * option 3: "What's selected on the manufacturer list should show, no rules are
 * needed"). Waypoint prints "Waypoint Cabinetry" and Select "Select Cabinets" on
 * the PDF, the email and the customer page alike. 1b's "printed as Select
 * Cabinets" and its hold on typed "Waypoint" are gone; a revision already sent
 * keeps the PDF it was sent with.
 *
 * ⚠ THE OFFERS COUNT BY MANUFACTURER, each its own choice (§6.33 point 2): an
 * offer ticks the manufacturers whose cabinetry counts, and several of them
 * count toward one minimum, each item once. 1b counted by four BRAND GROUPS
 * (Select and Waypoint as one, J&K, HCI, Other for the rest); a document or an
 * offer saved that way is read as the manufacturers it meant (`makersOfLines`).
 *
 * ⚠ AND ANY ADDED SINCE (2026-12-22, item 22, Import A; §6.41 B5): a manufacturer added
 * on Manufacturers & Spec Books is a key of the same shape, not in this file. ⚠ ITS NAME
 * TRAVELS IN THE DOCUMENT, in `maker_other`, set by the server when a draft is saved: what
 * was sent keeps the name it was sent with, whatever the list says later. The server asks
 * whether the key exists (lib/estimateServer); nothing here can.
 */
export type ListedMaker = "select" | "jk" | "hci" | "waypoint" | "superior" | "primary" | "canyon" | "other";
export type Maker = ListedMaker | (string & {});
/** One added on Manufacturers & Spec Books. */
export type AddedMaker = { key: string; label: string; active: boolean };
/** 1b's brand groups: READ ONLY, from a document or an offer saved before 1c. */
export type BrandGroup = "select" | "jk" | "hci" | "other";

export const MAKERS: { key: ListedMaker; label: string; short: string }[] = [
  { key: "select", label: "Select Cabinets", short: "Select" },
  { key: "jk", label: "J&K Cabinetry", short: "J&K" },
  { key: "hci", label: "HCI Cabinetry", short: "HCI" },
  { key: "waypoint", label: "Waypoint Cabinetry", short: "Waypoint" },
  { key: "superior", label: "Superior Cabinetry", short: "Superior" },
  { key: "primary", label: "Primary Kitchens", short: "Primary Kitchens" },
  { key: "canyon", label: "Canyon Creek Cabinetry", short: "Canyon Creek" },
  { key: "other", label: "Other", short: "other manufacturers'" },
];
export const MAKER_KEYS: readonly ListedMaker[] = MAKERS.map((m) => m.key);
export const MAKER_LABEL = Object.fromEntries(MAKERS.map((m) => [m.key, m.label])) as Record<ListedMaker, string>;
export const MAKER_SHORT = Object.fromEntries(MAKERS.map((m) => [m.key, m.short])) as Record<ListedMaker, string>;
/** One of this file's own. */
export const isListed = (m: string): m is ListedMaker => (MAKER_KEYS as readonly string[]).includes(m);
/** A manufacturer's key by its shape: one of these, or one added. The database holds the same shape. */
export const isMakerKey = (v: unknown): v is Maker => typeof v === "string" && /^[a-z][a-z0-9_]{0,39}$/.test(v);

/** 1b's four groups, as their keys were stored. */
export const BRAND_KEYS: readonly BrandGroup[] = ["select", "jk", "hci", "other"];
/** 1b's group of a manufacturer: Select and Waypoint were one; every other unnamed one was Other. */
const groupOf = (m: ListedMaker): BrandGroup =>
  m === "select" || m === "waypoint" ? "select" : m === "jk" ? "jk" : m === "hci" ? "hci" : "other";
/**
 * ⚠ 1b's BRAND GROUPS AS THE MANUFACTURERS THEY MEANT, in the list's order:
 * ["select", "jk", "hci"] -> Select, J&K, HCI and Waypoint. The database fills
 * the offers the same way (estimate_makers_of_lines, the 1c migration).
 */
export const makersOfLines = (lines: readonly BrandGroup[]): Maker[] => MAKER_KEYS.filter((m) => lines.includes(groupOf(m)));

/** The manufacturer as it was chosen -- in the OMS and to the customer alike; "" when none is chosen. */
export function makerName(m: Maker | "", other: string): string {
  if (!m) return "";
  return m !== "other" && isListed(m) ? MAKER_LABEL[m] : other.trim();
}

/**
 * ⚠ THE MANUFACTURER AS THE CUSTOMER READS IT (2026-12-31, the rebrand; Garrett, R4):
 * J&K's is "JK Line", as the store calls it. Every other is as chosen. Staff screens,
 * a custom job made from an estimate, and all matching keep the vendor's own name.
 */
export const customerMaker = (m: Maker | "", other: string): string => (m === "jk" ? "JK Line" : makerName(m, other));

/**
 * A manufacturer's words (a custom job's style group, 1a's text) -> the list's
 * key, or Other with the words. "Waypoint Cabinetry" is Waypoint; "Select
 * Cabinetry" and "Select Cabinets" are Select.
 */
export function makerOfText(text: string | null | undefined): { maker: ListedMaker | ""; other: string } {
  const raw = String(text ?? "").trim();
  const t = raw.toLowerCase();
  if (!t) return { maker: "", other: "" };
  if (/\bwaypoint\b/.test(t)) return { maker: "waypoint", other: "" };
  if (/\bselect\b/.test(t)) return { maker: "select", other: "" };
  if (/\bj\s*&\s*k\b|\bjk cabinetry\b|\bj and k\b/.test(t)) return { maker: "jk", other: "" };
  if (/\bhci\b/.test(t)) return { maker: "hci", other: "" };
  if (/\bsuperior\b/.test(t)) return { maker: "superior", other: "" };
  if (/\bprimary kitchens?\b/.test(t)) return { maker: "primary", other: "" };
  if (/\bcanyon creek\b/.test(t)) return { maker: "canyon", other: "" };
  return { maker: "other", other: raw };
}

/** The key a new manufacturer's name makes: "Fabuwood Cabinetry" -> "fabuwood_cabinetry"; null when it has no letter to start with. */
export function makerKeyOf(label: string): string | null {
  const k = label.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+|_+$/g, "").slice(0, 34).replace(/_+$/, "");
  return k || null;
}

/** "Applies to" -- the finish's part of the room; Other is typed. */
export const APPLIES_TO = ["Main cabinets", "Island", "Perimeter", "Uppers", "Vanity", "Pantry"] as const;
