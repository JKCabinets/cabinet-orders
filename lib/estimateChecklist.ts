/**
 * ⚠ BEFORE SENDING (2026-12-17, item 18 part 1b; revised for part 1c --
 * and 1d -- SESSION-HANDOFF-2026-11-06.md §6.28 point 9, §6.33 points 1 and 4,
 * §6.36 point 4, §6.38 point 5 and §6.41 A). ONE
 * list for the builder's card and the server's refusal:
 *
 *   required  holds Send and Mark as sent -- the customer's name (and, to Send,
 *             the email); a custom quote linked (1c: every sent estimate belongs
 *             to a project); Prepared by; a priced room, every room named; a tax
 *             rate, or tax exempt with its reason; a total not below $0.00;
 *             (1d) each room with priced Cabinets has its number of cabinets; a
 *             group's discount has its name and something to take off; no contact
 *             details in what the customer reads (lib/estimateContact);
 *   info      never holds -- delivery pending; an offer or the credit chosen but
 *             not applying; a room with no finish; a line with no price; (1d)
 *             another priced category with no quantity, a quantity typed that is
 *             not its lines', a flat discount held to its group;
 *   ok        done, said plainly ("Customer details", "Tax rate selected").
 *
 * Each item names the field it is about (`target`), so the builder opens it.
 *
 * 1b's "Waypoint" item is gone (§6.33 point 1): what is chosen is what prints.
 */
import { categoryCents, lineCents, money, roomCents, type EstimateTotals } from "@/lib/estimateMath";
import { categoryName, filledLines, type EstimateDoc } from "@/lib/estimateDoc";
import { contactItems } from "@/lib/estimateContact";
import { qtyText } from "@/lib/estimateMath";
import { roomQuantities } from "@/lib/estimateQuantities";

export type CheckItem = { key: string; level: "required" | "info" | "ok"; text: string; target: string };

/**
 * `forSend`: emailing (the email is needed too). `linked`: the estimate is on a
 * custom quote -- the estimate's own, not the document's, so the caller says.
 */
export function beforeSending(doc: EstimateDoc, t: EstimateTotals, opts: { forSend: boolean; linked: boolean }): CheckItem[] {
  const { forSend, linked } = opts;
  const out: CheckItem[] = [];
  const add = (key: string, level: CheckItem["level"], text: string, target: string) => out.push({ key, level, text, target });
  const c = doc.customer;

  if (!c.name.trim()) add("customer", "required", "Add customer details", "customer");
  else if (forSend && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) add("customer", "required", "Add the customer's email to send", "customer.email");
  else add("customer", "ok", "Customer details", "customer");

  if (!linked) add("job", "required", "Link to a custom quote", "job");
  else add("job", "ok", "Custom quote linked", "job");

  if (!doc.prepared_by.name.trim()) add("prepared_by", "required", "Choose who prepared it", "prepared_by");
  else add("prepared_by", "ok", "Preparer selected", "prepared_by");

  const priced = doc.rooms.filter((r) => roomCents(r) > 0);
  if (priced.length === 0) add("rooms", "required", "Add a priced room", "rooms");
  else {
    const unnamed = doc.rooms.findIndex((r) => !r.name.trim() && roomCents(r) > 0);
    if (unnamed >= 0) add("rooms", "required", `Name room ${unnamed + 1}`, `room.${doc.rooms[unnamed].id}`);
    else add("rooms", "ok", "Rooms and prices", "rooms");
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
      const free = filledLines(cat.lines).find((l) => l.qty_h > 0 && lineCents(l) === 0);
      if (free) add(`price-${free.id}`, "info", `${rn}, ${categoryName(cat)}: a line has no price`, `line.${free.id}`);
    }
  }

  // How many of what (§6.38 point 5): printed in every format.
  for (const r of doc.rooms) {
    if (roomCents(r) === 0) continue;
    const rn = r.name.trim() || "A room";
    for (const q of roomQuantities(r)) {
      if (!q.priced) continue;
      if (q.key === "cabinet" && (q.value === null || (q.value === 0 && q.typed === null))) add(`qty-${r.id}`, "required", `${rn}: add the number of cabinets`, `quantity.${r.id}`);
      else if (q.key !== "cabinet" && (q.value === null || (q.value === 0 && q.typed === null))) add(`qty-${r.id}-${q.key}`, "info", `${rn}: no quantity for ${q.label}`, `quantity.${r.id}`);
      if (q.typed !== null && q.counted !== null && q.counted > 0 && q.typed !== q.counted) {
        add(`qty-differs-${r.id}-${q.key}`, "info", `${rn}, ${q.label}: ${qtyText(q.typed)} typed, ${qtyText(q.counted)} on its lines`, `quantity.${r.id}`);
      }
    }
  }

  // A group's own discount (§6.41 A).
  const catOf = (id: string) => { for (const r of doc.rooms) for (const c of r.categories) if (c.id === id) return `${r.name.trim() || "A room"}, ${categoryName(c)}`; return "A group"; };
  for (const g of t.groups) {
    const where = catOf(g.category_id), target = `groupdiscount.${g.category_id}`;
    if (!g.label) add(`group-name-${g.id}`, "required", `${where}: name its discount`, target);
    if (g.cents === 0) add(`group-none-${g.id}`, "required", `${where}: its discount takes nothing off`, target);
    else if (g.held) add(`group-held-${g.id}`, "info", `${where}: its discount is held to the group's ${money(g.covers)}`, target);
    else if (g.label) add(`group-${g.id}`, "ok", `${g.label} applied`, target);
  }

  // ⚠ No contact details in what the customer reads (§6.36 point 4) -- and what was looked for.
  const found = contactItems(doc);
  found.forEach((f, i) => add(`contact-${i}`, f.level, f.text, f.target));
  if (!found.some((f) => f.level === "required")) {
    add("contact", "ok", "No contact details in what the customer reads (their phone, email, street address and full name, and any other email or phone number, were looked for)", "customer_notes");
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
