/**
 * ⚠ EVERY ACTION IS A PILL (Garrett, 2026-10-07; OMS-STATE §1). The styles
 * already in the screens, for the estimates screens (2026-12-17, item 18): the
 * cream-bordered one for an ordinary action (AttachmentsPanel's PILL), the
 * neutral one for the rest; a toggle's pressed state in the cream border.
 *
 * ⚠ THE MAIN ACTIONS ARE LIT, AND THEIR COLOUR SAYS WHICH WAY THEY GO (2026-12-22,
 * SESSION-HANDOFF-2026-11-06.md §6.43 point 3; Garrett: "the send email and other
 * terracotta button looked greyed out. These should be more vibrant and lit up", then
 * "Green for all progress and saves and terracotta for all cancel and delete functions"):
 *   PILL_MAIN   green, filled -- the next step, sends, saves or creates;
 *   PILL_STOP   terracotta, filled -- cancels or deletes, where it is done;
 *   PILL_STOP_ASK  terracotta, outlined -- where it is asked for: it opens the question.
 *   GO_ROW      green, a tint -- a step forward in a list's row.
 * A button that only closes a window (Go back, Keep it) stays an ordinary outline, and so
 * does a trash icon in a row. Dark words on both fills (9 and 7 to 1; the old terracotta
 * words on their own tint were 2.8, and 1.5 when disabled). Disabled -- busy, or nothing
 * to save -- they keep their colour as a tint, with words that still read. ⚠ A main
 * action is never disabled for something MISSING: pressed, it says what. The small ones
 * are for a row.
 *   PILL_MAIN_HELD  the main one while something HOLDS it (Garrett, 2026-12-23, §6.47: "visually
 *                   disable Add to Estimate whenever a blocking issue remains"): the disabled
 *                   look, with why said beside it. Pressed, it still goes to what holds it.
 */
const LIT = "inline-flex items-center justify-center rounded-full uppercase tracking-wider font-semibold whitespace-nowrap border transition-all disabled:cursor-not-allowed";
const GREEN = "bg-[#86c873] border-[#86c873] text-[#0f1a0d] hover:bg-[#9ad58a] hover:border-[#9ad58a] disabled:bg-[#86c873]/20 disabled:border-[#86c873]/50 disabled:text-[#cfeac6]";
const TERRACOTTA = "bg-[#e08a62] border-[#e08a62] text-[#1d120c] hover:bg-[#ea9e7a] hover:border-[#ea9e7a] disabled:bg-[#e08a62]/25 disabled:border-[#e08a62]/50 disabled:text-[#f3cdb9]";
const FULL = "gap-1.5 min-h-[34px] px-4 py-1.5 text-[11.5px]", SMALL = "gap-1 min-h-[28px] px-3 py-1 text-[10.5px]";
export const PILL_MAIN = `${LIT} ${FULL} ${GREEN}`;
export const PILL_MAIN_HELD = `${LIT} ${FULL} bg-[#86c873]/8 border-[#86c873]/35 border-dashed text-[#cfeac6]/80 cursor-not-allowed disabled:opacity-70`;
export const PILL_MAIN_SMALL = `${LIT} ${SMALL} ${GREEN}`;
export const PILL_STOP = `${LIT} ${FULL} ${TERRACOTTA}`;
export const PILL_STOP_SMALL = `${LIT} ${SMALL} ${TERRACOTTA}`;
export const PILL_STOP_ASK = `${LIT} ${SMALL} bg-transparent border-[#e08a62] text-[#f0b496] hover:bg-[#e08a62]/20 disabled:border-[#e08a62]/50 disabled:text-[#f0b496]/70`;
/** ⚠ GREEN, NOT LIT: a step forward in a LIST'S ROW (Claim, the next stage, Submit order), where most rows have one. Colours only. */
export const GO_ROW = "bg-[#86c873]/14 border border-[#86c873]/50 text-[#b5dfa6] hover:bg-[#86c873]/30";
/** Its words in a menu. */
export const STOP_WORDS = "#f0b496";
export const PILL = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-cream/18 bg-white/4 text-[11px] uppercase tracking-wider text-cream/75 hover:bg-white/8 hover:text-cream transition-all disabled:opacity-40 disabled:cursor-not-allowed";
export const PILL_NEUTRAL = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] uppercase tracking-wider font-medium transition-all bg-white/6 border border-cream/20 text-cream/75 hover:bg-white/10 disabled:opacity-40";
/** A small pill, for an action inside a card's row. */
export const PILL_SMALL = "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-cream/18 bg-white/4 text-[10px] uppercase tracking-wider text-cream/75 hover:bg-white/8 hover:text-cream transition-all disabled:opacity-40 disabled:cursor-not-allowed";
/** A choice among a few (a toggle): pressed or not. */
export const pillToggle = (on: boolean): string =>
  `inline-flex items-center px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider border transition-all disabled:opacity-40 ${on ? "bg-white/12 border-cream/40 text-cream" : "bg-white/4 border-cream/15 text-cream/55 hover:text-cream hover:bg-white/8"}`;
/** An icon-only action, a round pill. */
export const PILL_ICON = "inline-flex items-center justify-center w-6 h-6 rounded-full border border-cream/15 bg-white/4 text-cream/60 hover:bg-white/10 hover:text-cream transition-all disabled:opacity-30";
