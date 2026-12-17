/**
 * ⚠ EVERY ACTION IS A PILL (Garrett, 2026-10-07; OMS-STATE §1). The styles
 * already in the screens, verbatim, for the estimates screens (2026-12-17,
 * item 18): the terracotta pill for the main action (CabinetLinesCard's), the
 * cream-bordered one for an ordinary action (AttachmentsPanel's PILL), the
 * neutral one for the rest; a toggle's pressed state in the cream border.
 */
export const PILL_MAIN = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] uppercase tracking-wider transition-all bg-terracotta/20 border border-terracotta/45 text-terracotta hover:bg-terracotta/30 disabled:opacity-40";
export const PILL = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-cream/18 bg-white/4 text-[11px] uppercase tracking-wider text-cream/75 hover:bg-white/8 hover:text-cream transition-all disabled:opacity-40 disabled:cursor-not-allowed";
export const PILL_NEUTRAL = "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] uppercase tracking-wider font-medium transition-all bg-white/6 border border-cream/20 text-cream/75 hover:bg-white/10 disabled:opacity-40";
/** A small pill, for an action inside a card's row. */
export const PILL_SMALL = "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-cream/18 bg-white/4 text-[10px] uppercase tracking-wider text-cream/75 hover:bg-white/8 hover:text-cream transition-all disabled:opacity-40 disabled:cursor-not-allowed";
/** A choice among a few (a toggle): pressed or not. */
export const pillToggle = (on: boolean): string =>
  `inline-flex items-center px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider border transition-all disabled:opacity-40 ${on ? "bg-white/12 border-cream/40 text-cream" : "bg-white/4 border-cream/15 text-cream/55 hover:text-cream hover:bg-white/8"}`;
/** An icon-only action, a round pill. */
export const PILL_ICON = "inline-flex items-center justify-center w-6 h-6 rounded-full border border-cream/15 bg-white/4 text-cream/60 hover:bg-white/10 hover:text-cream transition-all disabled:opacity-30";
