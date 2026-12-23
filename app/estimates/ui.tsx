"use client";

/**
 * The estimate screens' own small parts (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 6): a card, a fold (an accordion
 * row showing its value while closed), a dropdown that also takes a typed value
 * ("Other", in the same field -- the mockup's page 5), and a modal. In the OMS's
 * own look -- glass-sage panels, Cormorant headings, cream text -- with the
 * labels and figures larger and brighter than 1a's ("Labels and figures larger
 * and brighter"). Every action is a pill (components/pill).
 *
 * ⚠ A DIALOG IS SOLID, AND DRAWN INTO <body> (2026-12-18, §6.31 point 1;
 * Garrett: "The popups are too translucent"). The cause, measured in Chrome
 * (hx/prove_r1b.py section 9): `.glass-sage` (app/globals.css, defined after
 * Tailwind's utilities) beat the panel's own dark background, so the panel was
 * 28% see-through and the page showed through it. The panel takes no glass
 * class now: the order modal's own colour, opaque. And the dialog is drawn
 * into <body> (a portal), not inside the card it is opened from -- a glass
 * card is a stacking context, and by the spec its backdrop-filter can make it
 * the containing block of anything fixed: a guard, not the fault's cause.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Pencil, X } from "lucide-react";

export const LABEL = "block text-[12px] font-medium text-cream/80 mb-1";
export const KICKER = "text-[10.5px] uppercase tracking-[0.14em] text-cream/55";
export const FIELD = "bg-white/5 border border-white/14 rounded-lg px-2.5 py-1.5 text-[13px] text-cream outline-none focus:border-terracotta/60 disabled:opacity-60 placeholder:text-cream/35";

export function Card({ title, right, children, testid, className = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; testid?: string; className?: string }) {
  return (
    <section className={`glass-sage rounded-panel px-5 py-4 ${className}`} data-panel={testid}>
      {(title || right) && (
        <div className="flex items-center justify-between gap-3 mb-3">
          {title ? <h2 className="font-display text-[21px] text-cream leading-tight">{title}</h2> : <span />}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

/** A row that folds: its icon and title, its value while closed, its body open. */
export function Fold({ icon, title, value, open, onToggle, children, testid, tone }: {
  icon?: ReactNode; title: ReactNode; value?: ReactNode; open: boolean; onToggle: () => void; children?: ReactNode; testid?: string; tone?: "warn" | "ok";
}) {
  const id = useId();
  return (
    <div className="border-b border-white/10 last:border-b-0" data-fold={testid}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id}
        className="w-full flex items-center gap-2.5 py-2.5 text-left group">
        {icon && <span className="text-cream/70">{icon}</span>}
        <span className="text-[14px] font-medium text-cream flex-1">{title}</span>
        {value !== undefined && (
          <span className="text-[12.5px] tabular-nums truncate max-w-[60%]" style={{ color: tone === "warn" ? "#e8b56a" : tone === "ok" ? "#a0cc7a" : "rgba(240,236,228,0.72)" }}>{value}</span>
        )}
        <ChevronDown className={`w-4 h-4 text-cream/55 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div id={id} className="pb-3">{children}</div>}
    </div>
  );
}

/**
 * A dropdown that also takes a typed value: its choices, and "Other" -- chosen,
 * the same field takes the words ("Other · Red Mesa Millwork"). `value` is the
 * text; a value not among the choices shows as Other.
 *
 * ⚠ IN A DIALOG THE LIST IS LAID OVER IT, NOT INSIDE IT (2026-12-22, Import A): a dialog
 * scrolls what does not fit, so the list was cut off at its edge -- two manufacturers
 * showing in "Add a finish". Fixed to the screen there (the dialog's overlay is the whole
 * screen), above the field when there is more room above, and closed if the dialog scrolls.
 */
export function Combo({ value, choices, onChange, placeholder, disabled, label, allowOther = true, testid }: {
  value: string; choices: readonly string[]; onChange: (v: string) => void; placeholder?: string; disabled?: boolean; label: string; allowOther?: boolean; testid?: string;
}) {
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<CSSProperties | null>(null);
  const toggle = () => {
    const el = box.current, r = el?.getBoundingClientRect();
    if (!open && el?.closest("[role=dialog]") && r) {
      const below = window.innerHeight - r.bottom - 12, above = r.top - 12, up = below < 300 && above > below;
      setOver({ position: "fixed", left: r.left, width: r.width, maxHeight: Math.min(340, up ? above : below), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }), marginTop: 0 });
    } else setOver(null);
    setOpen(!open);
  };
  const isOther = value !== "" && !choices.includes(value);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);
  useEffect(() => {
    if (!open || !over) return;
    const moved = (e: Event) => { if (!(e.target instanceof Node) || !list.current?.contains(e.target)) setOpen(false); };
    window.addEventListener("scroll", moved, true); window.addEventListener("resize", moved);
    return () => { window.removeEventListener("scroll", moved, true); window.removeEventListener("resize", moved); };
  }, [open, over]);
  useEffect(() => { if (typing) input.current?.focus(); }, [typing]);
  const showTyped = typing || isOther;
  return (
    <div ref={box} className="relative" data-combo={testid ?? label}>
      <div className={`${FIELD} w-full flex items-center gap-1.5 pr-1.5 ${open ? "border-terracotta/60" : ""}`}>
        {showTyped && <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-white/10 text-cream/80 shrink-0">Other</span>}
        {showTyped ? (
          <input ref={input} className="bg-transparent outline-none flex-1 min-w-0 text-[13px] text-cream" value={value} maxLength={120} disabled={disabled}
            aria-label={label} placeholder="Type it" onChange={(e) => onChange(e.target.value)} onBlur={() => setTyping(false)} />
        ) : (
          <button type="button" className="flex-1 min-w-0 text-left truncate" disabled={disabled} aria-label={label} onClick={toggle}>
            {value || <span className="text-cream/40">{placeholder ?? "Choose"}</span>}
          </button>
        )}
        <button type="button" aria-label={`${label}: choices`} disabled={disabled} onClick={toggle} className="text-cream/55 hover:text-cream">
          <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && !disabled && (
        <div ref={list} style={over ?? undefined} className="absolute z-30 mt-1 w-full min-w-[200px] max-h-[340px] overflow-y-auto rounded-xl border border-white/14 bg-[#22302c] shadow-2xl py-1" role="listbox">
          {choices.length === 0 && <div className="px-3 py-2 text-[12px] text-cream/45">No suggestions yet: choose Other and type it.</div>}
          {choices.map((c) => (
            <button key={c} type="button" role="option" aria-selected={c === value} onClick={() => { onChange(c); setOpen(false); setTyping(false); }}
              className={`w-full text-left px-3 py-1.5 text-[13px] hover:bg-white/8 ${c === value ? "bg-white/10 text-cream" : "text-cream/85"}`}>{c}</button>
          ))}
          {allowOther && (
            <button type="button" onClick={() => { setOpen(false); setTyping(true); if (choices.includes(value)) onChange(""); }}
              className="w-full flex items-center justify-between text-left px-3 py-1.5 text-[13px] text-cream/85 hover:bg-white/8 border-t border-white/10 mt-1">
              Other <Pencil className="w-3.5 h-3.5 text-cream/55" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The page behind a dialog: darkened and blurred, as the order modal's (components/OrderModal). */
const OVERLAY: CSSProperties = { background: "rgba(16,22,26,0.62)", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" };
/** The order modal's panel colour (its PANEL, the sidebar's sampled blue), opaque: nothing shows through. */
const PANEL: CSSProperties = {
  background: "rgb(58, 71, 78)",
  border: "0.5px solid rgba(145, 165, 151, 0.30)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.10), 0 24px 60px rgba(0,0,0,0.55)",
};

/** The dialogs open now, the topmost last: Escape closes only that one -- never the order it is drawn over (2026-12-22). */
const openDialogs: symbol[] = [];
/** `wide` (1c): the Send review -- the email beside its details, scrolling within the screen. */
/** `pinned`: a long one -- its title and its buttons stay, what is between them scrolls; and a click beside it does not close it. */
export function Modal({ title, kicker, onClose, children, footer, wide = false, pinned = false }: { title: string; kicker?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; pinned?: boolean }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const me = Symbol("dialog");
    openDialogs.push(me);
    // Heard before the page's own (the order window closes on Escape too), and kept from it.
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && openDialogs[openDialogs.length - 1] === me) { e.stopImmediatePropagation(); close.current(); } };
    window.addEventListener("keydown", esc, true);
    return () => { window.removeEventListener("keydown", esc, true); openDialogs.splice(openDialogs.indexOf(me), 1); };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" style={OVERLAY} role="dialog" aria-modal="true" aria-label={title}
      data-estimate-dialog={title} onMouseDown={(e) => { if (e.target === e.currentTarget && !pinned) onClose(); }}>
      <div className={`rounded-panel w-full ${wide ? "max-w-[1100px]" : "max-w-[600px]"} max-h-[92vh] ${pinned ? "flex flex-col overflow-hidden" : "overflow-y-auto"} px-6 py-5`} style={PANEL} data-dialog-panel>
        <div className="flex items-start justify-between mb-4">
          <div>
            {kicker && <p className={`${KICKER} mb-1`}>{kicker}</p>}
            <h2 className="font-display text-[26px] text-cream leading-tight">{title}</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="text-cream/60 hover:text-cream"><X className="w-5 h-5" /></button>
        </div>
        {pinned ? <div className="flex-1 min-h-0 overflow-y-auto -mx-6 px-6" data-dialog-body>{children}</div> : children}
        {footer && <div className={`flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-4 ${pinned ? "" : "mt-4"}`}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** A small menu under a pill (More). */
export function Menu({ button, children, label }: { button: ReactNode; children: (close: () => void) => ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", off);
    return () => document.removeEventListener("mousedown", off);
  }, [open]);
  return (
    <div ref={box} className="relative">
      <span onClick={() => setOpen(!open)} aria-label={label} aria-expanded={open}>{button}</span>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[240px] rounded-xl border border-white/14 bg-[#22302c] shadow-2xl py-1.5" role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
export const MENU_ITEM = "w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-[13px] text-cream/85 hover:bg-white/8 disabled:opacity-40 disabled:cursor-not-allowed";
