"use client";

/**
 * The builder's number inputs (2026-12-17, item 18; part 1a, and 1b): money,
 * quantity and percent typed as a person types them ("1,240.50", "1.5", "5%"),
 * read EXACTLY by
 * lib/estimateMath's parsers into whole cents / hundredths / basis points -- no
 * floating point between the keyboard and the stored figure. The text is the
 * person's while they type; a value that is not a number yet changes nothing,
 * and leaving the field shows what was taken.
 */
import { useEffect, useRef, useState } from "react";
import { moneyInput, parseMoney, parsePercent, parseQty, qtyText } from "@/lib/estimateMath";
import { FIELD as UI_FIELD } from "./ui";

type Common = { className?: string; disabled?: boolean; placeholder?: string; "aria-label"?: string; title?: string };
const BASE = `${UI_FIELD} tabular-nums`;

function useTyped<T>(value: T, show: (v: T) => string) {
  const [text, setText] = useState(show(value));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(show(value)); }, [value, show]);
  return { text, setText, focused };
}

const showMoney = (c: number | null) => (c === null ? "" : moneyInput(c));
/** Dollars and cents. `blank` allows no value (null). */
export function MoneyInput({ value, onChange, blank = false, ...rest }: Common & { value: number | null; onChange: (cents: number | null) => void; blank?: boolean }) {
  const { text, setText, focused } = useTyped(value, showMoney);
  const bad = text.trim() !== "" && parseMoney(text) === null;
  return (
    <input {...rest} inputMode="decimal" value={text} className={`${BASE} text-right ${rest.className ?? ""}`}
      style={bad ? { borderColor: "rgba(232,144,144,0.7)" } : undefined}
      onFocus={() => { focused.current = true; }}
      onBlur={() => { focused.current = false; setText(showMoney(value)); }}
      onChange={(e) => {
        setText(e.target.value);
        if (e.target.value.trim() === "") { onChange(blank ? null : 0); return; }
        const c = parseMoney(e.target.value);
        if (c !== null) onChange(c);
      }} />
  );
}

const showQty = (h: number) => qtyText(h);
/** A quantity, whole or to two places. */
export function QtyInput({ value, onChange, ...rest }: Common & { value: number; onChange: (hundredths: number) => void }) {
  const { text, setText, focused } = useTyped(value, showQty);
  const bad = parseQty(text) === null;
  return (
    <input {...rest} inputMode="decimal" value={text} className={`${BASE} text-right ${rest.className ?? ""}`}
      style={bad ? { borderColor: "rgba(232,144,144,0.7)" } : undefined}
      onFocus={() => { focused.current = true; }}
      onBlur={() => { focused.current = false; setText(showQty(value)); }}
      onChange={(e) => {
        setText(e.target.value);
        const q = parseQty(e.target.value);
        if (q !== null) onChange(q);
      }} />
  );
}

/** ⚠ The percent shown WITH its sign, typed with or without it (§6.28 point 4: "5%, 10%, 7.5%"). */
const showPercent = (bp: number | null) => (bp === null ? "" : `${Number((bp / 100).toFixed(2))}%`);
/** A percent to two places, as basis points. `blank` allows no value (null), as MoneyInput's. */
export function PercentInput({ value, onChange, max = 10000, blank = false, ...rest }: Common & { value: number | null; max?: number }
    & ({ blank: true; onChange: (bp: number | null) => void } | { blank?: false; onChange: (bp: number) => void })) {
  const { text, setText, focused } = useTyped(value, showPercent);
  const p = parsePercent(text);
  const bad = blank && text.trim() === "" ? false : p === null || p > max;
  return (
    <input {...rest} inputMode="decimal" value={text} className={`${BASE} text-right ${rest.className ?? ""}`}
      style={bad ? { borderColor: "rgba(232,144,144,0.7)" } : undefined}
      onFocus={() => { focused.current = true; }}
      onBlur={() => { focused.current = false; setText(showPercent(value)); }}
      onChange={(e) => {
        setText(e.target.value);
        if (blank && e.target.value.trim() === "") { (onChange as (bp: number | null) => void)(null); return; }
        const v = parsePercent(e.target.value);
        if (v !== null && v <= max) onChange(v);
      }} />
  );
}

export const FIELD = BASE;
export { LABEL } from "./ui";
