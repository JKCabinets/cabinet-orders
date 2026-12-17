/**
 * ⚠ MANUFACTURERS ON AN ESTIMATE, AND WHAT A CUSTOMER READS (2026-12-17, item 18
 * part 1b; SESSION-HANDOFF-2026-11-06.md §6.28 point 3).
 *
 * One list for the builder's dropdown, the offers' brand groups and the PDF:
 *   Select Cabinets, J&K Cabinetry, HCI Cabinetry, Waypoint Cabinetry, Superior
 *   Cabinetry, Primary Kitchens, Canyon Creek Cabinetry, Other (typed).
 *
 * ⚠ WAYPOINT IS CHOSEN AND SHOWN INSIDE THE OMS, AND PRINTED AS "Select Cabinets"
 * ON EVERYTHING A CUSTOMER SEES (Garrett, 2026-12-17: "Waypoint Cabinetry should
 * remain available internally and display as Select Cabinets on all
 * customer-facing documents"). Typed text is the gap -- a room's name, a line, a
 * note, an Other manufacturer -- so `waypointIn` finds it and sending is held
 * until it is changed; nothing is rewritten silently.
 *
 * The offers count by BRAND GROUP -- the four of the promotion settings: Select
 * and Waypoint are one ("Select / Waypoint"), J&K, HCI, and every other
 * manufacturer is Other.
 */
export type Maker = "select" | "jk" | "hci" | "waypoint" | "superior" | "primary" | "canyon" | "other";
export type BrandGroup = "select" | "jk" | "hci" | "other";

export const MAKERS: { key: Maker; label: string }[] = [
  { key: "select", label: "Select Cabinets" },
  { key: "jk", label: "J&K Cabinetry" },
  { key: "hci", label: "HCI Cabinetry" },
  { key: "waypoint", label: "Waypoint Cabinetry" },
  { key: "superior", label: "Superior Cabinetry" },
  { key: "primary", label: "Primary Kitchens" },
  { key: "canyon", label: "Canyon Creek Cabinetry" },
  { key: "other", label: "Other" },
];
export const MAKER_KEYS = MAKERS.map((m) => m.key);
export const MAKER_LABEL: Record<Maker, string> = Object.fromEntries(MAKERS.map((m) => [m.key, m.label])) as Record<Maker, string>;

export const BRAND_GROUPS: { key: BrandGroup; label: string }[] = [
  { key: "select", label: "Select / Waypoint" }, { key: "jk", label: "J&K" }, { key: "hci", label: "HCI" }, { key: "other", label: "Other" },
];
export const BRAND_KEYS: BrandGroup[] = BRAND_GROUPS.map((b) => b.key);

export function brandOfMaker(m: Maker): BrandGroup {
  return m === "select" || m === "waypoint" ? "select" : m === "jk" ? "jk" : m === "hci" ? "hci" : "other";
}

/** The manufacturer as the OMS shows it (Waypoint as Waypoint), "" when none is chosen. */
export function makerName(m: Maker | "", other: string): string {
  if (!m) return "";
  return m === "other" ? other.trim() : MAKER_LABEL[m];
}
/** ⚠ The manufacturer as a CUSTOMER reads it: Waypoint is Select Cabinets. */
export function customerMakerName(m: Maker | "", other: string): string {
  if (!m) return "";
  if (m === "waypoint") return MAKER_LABEL.select;
  return makerName(m, other);
}

/**
 * A manufacturer's words (a custom job's style group, 1a's text) -> the list's
 * key, or Other with the words. "Waypoint Cabinetry" is Waypoint; "Select
 * Cabinetry" and "Select Cabinets" are Select.
 */
export function makerOfText(text: string | null | undefined): { maker: Maker | ""; other: string } {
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

/** "Applies to" -- the finish's part of the room; Other is typed. */
export const APPLIES_TO = ["Main cabinets", "Island", "Perimeter", "Uppers", "Vanity", "Pantry"] as const;

/** Does this text say Waypoint (any case, any spacing)? */
export const waypointIn = (s: string | null | undefined): boolean => /w\s*a\s*y\s*p\s*o\s*i\s*n\s*t/i.test(String(s ?? ""));
