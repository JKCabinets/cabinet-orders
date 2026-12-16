/**
 * ⚠ A MEASURING BOOKING, RECOGNISED IN ONE PLACE (2026-12-16, item 19; the
 * design: SESSION-HANDOFF-2026-11-06.md §6.25).
 *
 * An in-home measuring visit is booked and paid in Shopify as one order of two
 * lines: the In-Home Measuring Service (MS-<rooms>R-<M|D>: rooms, and M for
 * measuring alone or D with the design service) and its Arrival window
 * (MA-YYYYMMDD-HHMM, $0: the appointment, Arizona time). Both carry the vendor
 * "JK Cabinets 2 You Services", which is on no list, so the webhook filed them
 * as a Cabinet order. A line is a booking's when its PRODUCT is one of the two,
 * or its SKU has one of the two shapes -- both rules here, so the webhook, its
 * update and its fulfilments ask the same question.
 *
 * ⚠ THE SKU SHAPES ARE EXACT, NOT PREFIXES. A cabinet SKU that merely starts
 * "MS-" or "MA-" is a cabinet; the migration's check counts any catalogue
 * product outside the two whose SKU has a booking's shape (expected none).
 *
 * Pure: no database, no clock but what is passed in. The webhook writes.
 */

export const MEASURING_PRODUCT_ID = "15487725175084";
export const ARRIVAL_PRODUCT_ID = "15487986663724";
/** The store's code for a booking's $149 credit on a later order. */
export const MEASURE_CREDIT_CODE = "MEASURE149";

const MS_SKU = /^MS-(\d{1,2})R-([MD])$/i;
const MA_SKU = /^MA-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$/i;

export type BookingLineKind = "measuring" | "arrival";
type Line = Record<string, unknown>;

/** Which of a booking's two lines this is, or null for any other line. */
export function bookingLineKind(line: Line | null | undefined): BookingLineKind | null {
  if (!line || typeof line !== "object") return null;
  const product = String(line.product_id ?? "").trim();
  const sku = typeof line.sku === "string" ? line.sku.trim() : "";
  if (product === MEASURING_PRODUCT_ID || MS_SKU.test(sku)) return "measuring";
  if (product === ARRIVAL_PRODUCT_ID || MA_SKU.test(sku)) return "arrival";
  return null;
}

export function isBookingLine(line: Line | null | undefined): boolean {
  return bookingLineKind(line) !== null;
}

/** Rooms, and whether design was added, from MS-4R-D. Null rooms when the SKU says nothing. */
export function serviceFromSku(sku: string): { rooms: number | null; withDesign: boolean } {
  const m = MS_SKU.exec(sku.trim());
  if (!m) return { rooms: null, withDesign: false };
  const rooms = Number(m[1]);
  return { rooms: rooms >= 1 && rooms <= 99 ? rooms : null, withDesign: m[2].toUpperCase() === "D" };
}

/**
 * The appointment, from MA-20261210-0930: an instant, ARIZONA time.
 *
 * ⚠ UTC-7 ALL YEAR. Arizona keeps no daylight saving, so the offset is fixed --
 * which is what lets this be a string, not a time-zone library. A date that does
 * not exist (MA-20260230-0900) or a time past 23:59 answers null.
 */
export function appointmentFromSku(sku: string): string | null {
  const m = MA_SKU.exec(sku.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi] = m;
  const t = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:00-07:00`);
  if (!Number.isFinite(t)) return null;
  // Round trip: the instant read back in Arizona must be the SKU's own wall time.
  const wall = new Date(t - 7 * 3_600_000).toISOString().slice(0, 16);
  if (wall !== `${y}-${mo}-${d}T${h}:${mi}`) return null;
  return new Date(t).toISOString();
}

/** "149.00" -> 14900, exactly; anything else null. No floating point on money. */
export function toCents(v: unknown): number | null {
  const s = typeof v === "number" ? v.toFixed(2) : String(v ?? "").trim();
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** A line's quantity NOW: an order edit leaves a removed line in place, at current_quantity 0. */
function liveQuantity(line: Line): number {
  const cq = line.current_quantity;
  if (typeof cq === "number") return cq;
  const q = Number(line.quantity ?? 1);
  return Number.isFinite(q) ? q : 1;
}

/** The last line of a kind still on the order -- else the last at all (an edit moves an appointment by replacing its line). */
function pick(lines: Line[], kind: BookingLineKind): Line | null {
  const of = lines.filter((l) => bookingLineKind(l) === kind);
  const live = of.filter((l) => liveQuantity(l) > 0);
  const from = live.length > 0 ? live : of;
  return from.length > 0 ? from[from.length - 1] : null;
}

export interface BookingProperty { line: BookingLineKind; name: string; value: string }

export interface BookingRead {
  measuringLineId: string | null;
  arrivalLineId: string | null;
  sku: string;
  feeCents: number;
  rooms: number | null;
  withDesign: boolean;
  appointmentAt: string | null;
  appointmentLabel: string;
  /** Every property both lines carry, as sent, hidden ones too: the booking app's record. */
  properties: BookingProperty[];
  /** From a property naming an address, else "" (the caller falls back to the order's). */
  serviceAddress: string;
  /** From a property naming a phone, else "". */
  phone: string;
}

/**
 * The booking in an order's lines, or null when it has none.
 *
 * `clean` is the webhook's ingress normaliser (entities decoded, trimmed), so a
 * booking's text is stored by the same convention as every other line's.
 */
export function readBooking(lines: Line[], clean: (s: unknown) => string): BookingRead | null {
  if (!lines.some(isBookingLine)) return null;
  const ms = pick(lines, "measuring");
  const ma = pick(lines, "arrival");
  const sku = ms && typeof ms.sku === "string" ? clean(ms.sku) : "";
  const { rooms, withDesign } = serviceFromSku(sku);
  const maSku = ma && typeof ma.sku === "string" ? ma.sku : "";
  const price = ms ? toCents(ms.price) : null;
  const qty = ms ? Math.max(1, liveQuantity(ms)) : 0;

  const properties: BookingProperty[] = [];
  for (const [kind, l] of [["measuring", ms], ["arrival", ma]] as const) {
    if (!l) continue;
    for (const p of ((l.properties as Array<{ name?: unknown; value?: unknown }>) ?? [])) {
      const name = clean(p?.name).slice(0, 100);
      const value = clean(p?.value).slice(0, 500);
      if (name && value && properties.length < 40) properties.push({ line: kind, name, value });
    }
  }
  const prop = (re: RegExp) => properties.find((p) => re.test(p.name))?.value ?? "";
  const roomsSaid = Number(prop(/\brooms?\b/i));

  return {
    measuringLineId: ms?.id != null ? String(ms.id) : null,
    arrivalLineId: ma?.id != null ? String(ma.id) : null,
    sku,
    feeCents: price === null ? 0 : price * qty,
    // The SKU says; a line whose SKU has another shape may say in a property.
    rooms: rooms ?? (Number.isInteger(roomsSaid) && roomsSaid >= 1 && roomsSaid <= 99 ? roomsSaid : null),
    withDesign,
    appointmentAt: appointmentFromSku(maSku),
    // The arrival window's own words, as the customer chose it: its line's name,
    // "Arrival window - Thursday, December 10, 2026, arriving 9:30 to 10:00 AM".
    appointmentLabel: ma ? clean(ma.name) || clean(ma.title) : "",
    properties,
    serviceAddress: prop(/address/i),
    phone: prop(/phone/i),
  };
}

/**
 * A booking as staff see it (/api/measuring, and the visit marked measured):
 * the columns that leave the database. Shopify's ids and the line ids do not.
 */
export const BOOKING_COLUMNS =
  "id, order_ref, project_id, customer_name, customer_email, customer_phone, sku, fee_cents, rooms, with_design, appointment_at, appointment_label, service_address, properties, payment_status, booked_at, measured_at, measured_by, cancelled_at, cancelled_how, credit_order_ref, credit_used_at, credit_estimate_number";

export interface MeasuringBooking {
  id: number;
  order_ref: string;
  project_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  sku: string;
  fee_cents: number;
  rooms: number | null;
  with_design: boolean;
  appointment_at: string | null;
  appointment_label: string;
  service_address: string;
  properties: BookingProperty[];
  payment_status: string | null;
  booked_at: string;
  measured_at: string | null;
  measured_by: string | null;
  cancelled_at: string | null;
  cancelled_how: "cancelled" | "deleted" | null;
  credit_order_ref: string | null;
  credit_used_at: string | null;
  credit_estimate_number: string | null;
}

/** Did this order use the booking credit's code? */
export function usedMeasureCredit(payload: Record<string, unknown>): boolean {
  const codes = (payload.discount_codes as Array<{ code?: unknown }> | undefined) ?? [];
  return Array.isArray(codes) && codes.some((c) => String(c?.code ?? "").trim().toUpperCase() === MEASURE_CREDIT_CODE);
}
