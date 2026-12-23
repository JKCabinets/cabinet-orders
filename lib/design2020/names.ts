/**
 * WHAT A 2020 CODE IS CALLED, AND WHAT IT COUNTS AS (2026-12-23, item 22;
 * SESSION-HANDOFF-2026-11-06.md §6.46). The Cabinet List has codes and no names, and a
 * filler with a number of its own looks just like a cabinet. ⚠ NAMES ONLY: every price is
 * the file's. A code nobody knows is asked once (lib/design2020/plan); nothing is guessed.
 *
 * Server side: the browser is sent the names of the file it chose, not the lists.
 */
import type { CountsAs } from "@/lib/estimateDoc";
import { WAYPOINT_CODES, WAYPOINT_MODS } from "./namesWaypoint";
import { PRIMARY_OPENINGS, SUPERIOR_OPENINGS } from "./namesOpenings";

/** `mod`: done to a cabinet. `visual`: drawn for show, never ordered. */
export type NameKind = Exclude<CountsAs, "none"> | "mod" | "visual";
export interface Named { words: string; kind: NameKind }

const KIND: Record<string, NameKind> = { c: "cabinet", p: "panel", f: "filler", d: "door", t: "trim", h: "hardware", a: "accessory", m: "mod", v: "visual" };
function load(text: string, apart: string): Map<string, Named> {
  const out = new Map<string, Named>();
  for (const l of text.split("\n")) {
    const [k, words, codes] = l.split("|");
    if (!codes) continue;
    for (const c of codes.split(apart)) out.set(c, { words, kind: KIND[k] });
  }
  return out;
}
let waypoint: Map<string, Named> | null = null, superior: Map<string, Named> | null = null, primary: Map<string, Named> | null = null;

/** The longest beginning the list knows, when no letter follows it: B3D30 is B3D, not B. */
function opening(list: Map<string, Named>, code: string): Named | null {
  for (let n = Math.min(code.length, 16); n > 0; n--) {
    const hit = list.get(code.slice(0, n));
    if (hit && !/[A-Z]/.test(code[n] ?? "")) return hit;
  }
  return null;
}
/** Waypoint's side marks: "DMDB {R}" is the right one of a pair named for its left. */
function sided(n: Named, side: string): Named {
  if (side !== "L" && side !== "R") return n;
  const w = side === "L" ? "Left" : "Right";
  if (/^(Left|Right) /.test(n.words)) return { ...n, words: n.words.replace(/^(Left|Right)/, w) };
  return /\((left|right|both)\)$/i.test(n.words) ? n : { ...n, words: `${n.words}, ${w.toLowerCase()}` };
}

/** What this manufacturer's code is; null -- nobody knows. */
export function nameOf(manufacturer: string, code: string): Named | null {
  const c = code.toUpperCase().trim();
  if (manufacturer === "waypoint") {
    waypoint ??= load(WAYPOINT_CODES, "~");
    const mark = /\s*\{([^}]*)\}\s*$/.exec(c), bare = mark ? c.slice(0, mark.index) : c, side = mark?.[1].trim() ?? "";
    const mod = WAYPOINT_MODS[bare];
    const hit = waypoint.get(c) ?? waypoint.get(bare);
    if (mod) return sided({ words: mod, kind: "mod" }, side);
    if (hit) return sided(hit, side);
    return /^VISUAL\b/.test(c) ? { words: "Visual only", kind: "visual" } : null;
  }
  if (manufacturer === "superior") return opening(superior ??= load(SUPERIOR_OPENINGS, " "), c);
  if (manufacturer === "primary") return opening(primary ??= load(PRIMARY_OPENINGS, " "), c);
  return null;
}
