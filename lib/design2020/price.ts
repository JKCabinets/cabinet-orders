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
 * ⚠ ROUNDING (Garrett, 2026-12-23, §6.47): the NEAREST cent, once, for a complete line: the
 * cabinet with every modification, for its whole quantity (`lineAmount`). "The estimate total
 * should always equal the sum of the displayed customer-facing line amounts." So a unit price
 * is only for reading: 3 that come to $58.00 are "3 for $58.00" (lib/estimateMath unitText).
 * What each modification is of it (`shares`) adds up to that unit price, to the cent. (A line
 * imported before §6.47 rounded each piece up; it keeps its price: lib/estimateMath lineCents.)
 *
 * ⚠ THE DEALER COST is the list total × the multiplier, rounded UP to the cent (his 12-23
 * figures: 21,101.56 and 4,396.40) and ONCE, all the catalogs of a design together
 * (`costTogether`): 28,320.20 at 0.388 is 10,988.24. (Until §6.47 each catalog was rounded up
 * by itself: 10,988.25.) A line's own cost is to the cent for reading; the total is not added
 * up from those.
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
/** n / d, down to a whole number (toward -∞), d > 0. */
const down = (n: bigint, d: bigint): bigint => { const q = n / d; return q * d > n ? q - BigInt(1) : q; };
/** n / d to the nearest whole number, a half away from zero, d > 0. */
function nearest(n: bigint, d: bigint): number {
  const two = BigInt(2), a = n < BigInt(0) ? -n : n, q = (a * two + d) / (d * two);
  return Number(n < BigInt(0) ? -q : q);
}
const E4 = BigInt(10_000);

/** ⚠ WHAT THE CUSTOMER PAYS FOR A COMPLETE LINE: its own list price and its modifications', for its whole quantity, rounded once. */
export const lineAmount = (list: number, r: Rates): number => nearest(B(list) * B(r.multiplier_e4) * (E4 + B(r.markup_bp)), E4 * E4);
/** One of `qty` that come to `amount` together, to the nearest cent: for reading. */
export function unitOf(amount: number, qty: number): number {
  if (!Number.isSafeInteger(qty) || qty < 1) throw new Error(`price: a quantity of 1 or more (${qty})`);
  return nearest(B(amount), B(qty));
}
/** What each part (the cabinet first) is of a unit price, by its list price: whole cents that add up to it. */
export function shares(lists: readonly number[], qty: number, r: Rates, unit: number): number[] {
  const d = B(qty) * E4 * E4, exact = lists.map((l) => B(l) * B(r.multiplier_e4) * (E4 + B(r.markup_bp))), out = exact.map((n) => Number(down(n, d)));
  // The cents left over go to the parts that lost the most; never to one at no charge.
  const by = exact.map((n, i) => ({ i, lost: n - B(out[i]) * d, list: lists[i] })).filter((x) => x.list !== 0).sort((a, b) => (a.lost === b.lost ? a.i - b.i : a.lost > b.lost ? -1 : 1));
  let left = unit - out.reduce((t, x) => t + x, 0);
  for (let n = 0; left !== 0 && by.length > 0; n = (n + 1) % by.length) { out[by[n].i] += Math.sign(left); left -= Math.sign(left); }
  return out;
}
/** The dealer cost of a list price, up to the cent. ⚠ Of several together, `costTogether`: rounded once, never each (§6.47). */
export const costOf = (list: number, r: Pick<Rates, "multiplier_e4">): number => up(B(list) * B(r.multiplier_e4), E4);
/** The dealer cost of several list prices, each at its own multiplier, added exactly and rounded up once: 28,320.20 at 0.388 is 10,988.24, in however many catalogs. */
export const costTogether = (of: readonly { list: number; multiplier_e4: number }[]): number => up(of.reduce((t, x) => t + B(x.list) * B(x.multiplier_e4), BigInt(0)), E4);
/** The part of a line's list price that `now` pieces are, of the `qty` it was exported for (hundredths of a piece allowed). Exact, as a fraction. */
export type Share = { n: bigint; d: bigint };
export const listShare = (list: number, qty: number, now_h: number): Share => ({ n: B(list) * B(now_h), d: B(qty) * BigInt(100) });
/** The list price and the dealer cost of many shares, each at its own multiplier: added exactly, each total rounded up once. */
export function costOfShares(of: readonly { share: Share; multiplier_e4: number }[]): { list: number; cost: number } {
  const sum = (terms: readonly Share[]): Share => { let n = BigInt(0), d = BigInt(1); for (const s of terms) { n = n * s.d + s.n * d; d *= s.d; const g = gcd(n < BigInt(0) ? -n : n, d); n /= g; d /= g; } return { n, d }; };
  const list = sum(of.map((x) => x.share)), cost = sum(of.map((x) => ({ n: x.share.n * B(x.multiplier_e4), d: x.share.d * E4 })));
  return { list: up(list.n, list.d), cost: up(cost.n, cost.d) };
}
function gcd(a: bigint, b: bigint): bigint { while (b) [a, b] = [b, a % b]; return a || BigInt(1); }

/** Gross margin in hundredths of a percent, to the nearest: profit ÷ price. */
export const marginBp = (price: number, cost: number): number => (price > 0 ? Math.round(((price - cost) / price) * 10_000) : 0);
/** "31.0%" */
export const marginText = (price: number, cost: number): string => `${(marginBp(price, cost) / 100).toFixed(1)}%`;
