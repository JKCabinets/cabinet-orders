/**
 * ⚠ BEFORE SENDING (2026-12-17, item 18 part 1b; SESSION-HANDOFF-2026-11-06.md
 * §6.28 point 9). ONE list for the builder's card and the server's refusal:
 *
 *   required  holds Send and Mark as sent -- the customer's name (and, to Send,
 *             the email); Prepared by; a priced room, every room named; a tax
 *             rate, or tax exempt with its reason; no "Waypoint" in customer
 *             text; a total not below $0.00;
 *   info      never holds -- delivery pending; an offer or the credit chosen but
 *             not applying; a room with no finish; a line with no price;
 *   ok        done, said plainly ("Customer details", "Tax rate selected").
 *
 * Each item names the field it is about (`target`), so the builder opens it.
 */
import { categoryCents, lineCents, money, roomCents, type EstimateTotals } from "@/lib/estimateMath";
import { categoryName, waypointTexts, type EstimateDoc } from "@/lib/estimateDoc";

export type CheckItem = { key: string; level: "required" | "info" | "ok"; text: string; target: string };

export function beforeSending(doc: EstimateDoc, t: EstimateTotals, forSend: boolean): CheckItem[] {
  const out: CheckItem[] = [];
  const add = (key: string, level: CheckItem["level"], text: string, target: string) => out.push({ key, level, text, target });
  const c = doc.customer;

  if (!c.name.trim()) add("customer", "required", "Add customer details", "customer");
  else if (forSend && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) add("customer", "required", "Add the customer's email to send", "customer.email");
  else add("customer", "ok", "Customer details", "customer");

  if (!doc.prepared_by.name.trim()) add("prepared_by", "required", "Choose who prepared it", "prepared_by");
  else add("prepared_by", "ok", "Preparer selected", "prepared_by");

  const priced = doc.rooms.filter((r) => roomCents(r) > 0);
  if (priced.length === 0) add("rooms", "required", "Add a priced room", "rooms");
  else {
    const unnamed = doc.rooms.findIndex((r) => !r.name.trim() && roomCents(r) > 0);
    if (unnamed >= 0) add("rooms", "required", `Name room ${unnamed + 1}`, `room.${doc.rooms[unnamed].id}`);
    else add("rooms", "ok", "Rooms and prices", "rooms");
  }

  const waypoint = waypointTexts(doc);
  if (waypoint.length) {
    add("waypoint", "required", `"Waypoint" is in ${waypoint[0].where}${waypoint.length > 1 ? ` and ${waypoint.length - 1} more` : ""} — customer documents say Select Cabinets`, waypoint[0].field);
  }

  if (doc.tax.exempt) {
    if (!doc.tax.exempt_reason.trim()) add("tax", "required", "Give the reason the customer is tax exempt", "tax");
    else add("tax", "ok", "Tax exempt", "tax");
  } else if (doc.tax.rate_id === null) add("tax", "required", "Choose a tax rate", "tax");
  else add("tax", "ok", "Tax rate selected", "tax");

  if (t.total < 0) add("total", "required", "The total is below $0.00", "discount");

  if (doc.delivery.mode === "pending") add("delivery", "info", "Delivery pending", "delivery");
  else add("delivery", "ok", doc.delivery.mode === "priced" ? "Delivery priced" : "Delivery included", "delivery");

  t.offers.forEach((o, i) => {
    if (o.applies) add(`offer-${i}`, "ok", `${o.label} applied`, "discount");
    else add(`offer-${i}`, "info", `${o.label} not applied: ${o.reason}`, "discount");
  });
  if (t.creditStatus) {
    if (t.creditStatus.applies) add("credit", "ok", "Measuring credit applied", "measuring");
    else add("credit", "info", `Measuring credit not applied: ${t.creditStatus.reason}`, "measuring");
  }

  for (const r of doc.rooms) {
    const rn = r.name.trim() || "A room";
    if (r.categories.some((cat) => cat.kind === "cabinets" && categoryCents(cat) > 0) && r.finishes.length === 0) {
      add(`finish-${r.id}`, "info", `${rn}: no finish chosen`, `room.${r.id}`);
    }
    for (const cat of r.categories) {
      if (cat.method !== "lines") continue;
      const free = cat.lines.find((l) => l.qty_h > 0 && lineCents(l) === 0);
      if (free) add(`price-${free.id}`, "info", `${rn}, ${categoryName(cat)}: a line has no price`, `line.${free.id}`);
    }
  }
  return out;
}

/** What holds sending, in words -- the first required item, or null. */
export function sendingHeld(items: CheckItem[]): string | null {
  const r = items.find((i) => i.level === "required");
  return r ? r.text : null;
}

/** "$16,605.60" or "Total before delivery $16,224.28" -- the total's own words. */
export const totalWords = (doc: EstimateDoc, t: EstimateTotals): { label: string; amount: string } =>
  ({ label: doc.delivery.mode === "pending" ? "Total before delivery" : "Estimate total", amount: money(t.total) });
