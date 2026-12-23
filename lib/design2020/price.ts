/**
 * ⚠ A 2020 DESIGN'S MONEY, IN ONE PLACE (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md
 * §6.46). Garrett's formula:
 *
 *   dealer cost     list price × multiplier
 *   customer price  dealer cost × (1 + markup)
 *
 * ⚠ 2020 EXPORTS EACH LINE'S PRICE FOR ITS WHOLE QUANTITY (roll-outs: 330.00, 660.00 and
 * 990.00 for 1, 2 and 3), so the price of one is the line's divided by its quantity, and the
 * quantity is never counted twice.
 *
 * ⚠ ROUNDING (Garrett, 2026-12-23): "keep the prices as is, rounding up to the nearest cent
 * to make sure everything adds up". The price of ONE piece is rounded up to the cent; a line
 * is that × its quantity; a cabinet is itself and each of its modifications so rounded; every
 * total is their sum. A credit is rounded the same way.
 *
 * ⚠ A CATALOG'S DEALER COST is its list total × the multiplier, rounded up ONCE: what a
 * calculator gives. Its lines' own costs are each to the cent for reading; they are not what
 * it is added up from.
 *
 * Whole cents, exact (BigInt). Pure.
 */
export type Rates = { multiplier_e4: number; markup_bp: number };

const B = (n: number) => { if (!Number.isSafeInteger(n)) throw new Error(`price: a whole number only (${n})`); return BigInt(n); };
/** n / d, up to the next whole number (toward +∞), d > 0. */
function up(n: bigint, d: bigint): number {
  const q = n / d;   // toward zero
  return Number(q * d < n ? q + BigInt(1) : q);
}
const E4 = BigInt(10_000);

/** What the customer pays for ONE piece of a line whose `qty` pieces list at `list` together. */
export function eachPrice(list: number, qty: number, r: Rates): number {
  if (!Number.isSafeInteger(qty) || qty < 1) throw new Error(`price: a quantity of 1 or more (${qty})`);
  return up(B(list) * B(r.multiplier_e4) * (E4 + B(r.markup_bp)), B(qty) * E4 * E4);
}
/** The dealer cost of a list price, up to the cent: one item's, or -- once -- a whole catalog's. */
export const costOf = (list: number, r: Pick<Rates, "multiplier_e4">): number => up(B(list) * B(r.multiplier_e4), E4);
/** The part of a line's list price that `now` pieces are, of the `qty` it was exported for (hundredths of a piece allowed). Exact, as a fraction. */
export type Share = { n: bigint; d: bigint };
export const listShare = (list: number, qty: number, now_h: number): Share => ({ n: B(list) * B(now_h), d: B(qty) * BigInt(100) });
/** The dealer cost of many shares together: added exactly, rounded up once. */
export function costOfShares(shares: readonly Share[], r: Pick<Rates, "multiplier_e4">): { list: number; cost: number } {
  let n = BigInt(0), d = BigInt(1);
  for (const s of shares) { n = n * s.d + s.n * d; d *= s.d; const g = gcd(n < BigInt(0) ? -n : n, d); n /= g; d /= g; }
  return { list: up(n, d), cost: up(n * B(r.multiplier_e4), d * E4) };
}
function gcd(a: bigint, b: bigint): bigint { while (b) [a, b] = [b, a % b]; return a || BigInt(1); }

/** Gross margin in hundredths of a percent, to the nearest: profit ÷ price. */
export const marginBp = (price: number, cost: number): number => (price > 0 ? Math.round(((price - cost) / price) * 10_000) : 0);
/** "31.0%" */
export const marginText = (price: number, cost: number): string => `${(marginBp(price, cost) / 100).toFixed(1)}%`;
