/**
 * ⚠ NO CONTACT DETAILS IN WHAT A CUSTOMER READS (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.36 point 4; Garrett: "Make sure personal contact
 * information cannot inadvertently appear through other fields, descriptions or
 * notes"). The page and the PDF print "Prepared for Garrett B." and hold no more --
 * but a person can TYPE a phone number into a note. Every text a customer can read
 * is looked through before anything is sent: by the builder's Before sending, and
 * again by the server at Send and Mark as sent.
 *
 *   HELD         the customer's own phone (however written), email, street address
 *                (the house number with its street) and full name; ANY other email
 *                address; any other number written as a phone number.
 *   POINTED OUT  their last name alone: White, Stone and Oak are finishes too.
 *   PASSES       the company's own address and numbers; a plain ten-digit item
 *                number, unless it is the customer's phone.
 *
 * ⚠ WHAT IT CANNOT DO: know every address written an unusual way, or someone
 * else's name. The preview shows the customer's copy last, as always. Internal
 * notes are not looked at: they never print. Pure.
 */
import { categoryName, type EstimateDoc } from "@/lib/estimateDoc";
import { isBusinessName, shortName } from "@/lib/estimateView";
import { COMPANY_EMAIL_DOMAINS, COMPANY_PHONES } from "@/lib/storefront";

// The company's own addresses and numbers, under both names: lib/storefront (2026-12-31).

const digits = (s: string) => s.replace(/\D/g, "");
/** The last ten digits, or "" when there are fewer. */
const ten = (s: string) => { const d = digits(s); return d.length >= 10 ? d.slice(-10) : ""; };
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/gi;
/** A number WRITTEN as a phone number: its parts set apart ("480-555-0142", "(480) 555 0142", "+1 480.555.0142"). */
const PHONE_RE = /(?<![\d$#])(?:\+?1[\s.\-–]*)?(?:\(\s*\d{3}\s*\)[\s.\-–]*|\d{3}[\s.\-–]+)\d{3}[\s.\-–]+\d{4}(?!\d)/g;
/** Any run of digits a phone could hide in, separators and all. */
const RUN_RE = /\+?\d(?:[\s().\-–/]*\d){9,14}/g;

const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
/** Is `part` in `all`, as whole words in a row? */
function hasRow(all: string[], part: string[]): boolean {
  if (part.length === 0) return false;
  for (let i = 0; i + part.length <= all.length; i++) if (part.every((w, j) => all[i + j] === w)) return true;
  return false;
}
const STREET_NOISE = new Set(["n", "s", "e", "w", "ne", "nw", "se", "sw", "north", "south", "east", "west", "st", "street", "ave", "avenue", "rd", "road", "dr", "drive",
  "ln", "lane", "ct", "court", "cir", "circle", "blvd", "boulevard", "way", "pl", "place", "ter", "terrace", "trl", "trail", "pkwy", "parkway", "hwy", "highway", "loop"]);
/** The customer's house number and the words that name their street: "21525 E Ocotillo Rd, Queen Creek" -> 21525, ocotillo. */
function streetOf(address: string): { house: string; street: string[] } | null {
  const w = words(address.split(/[,\n]/)[0] ?? "");
  const i = w.findIndex((x) => /^\d{1,6}[a-z]?$/.test(x));
  if (i < 0) return null;
  const street = w.slice(i + 1).filter((x) => !STREET_NOISE.has(x)).slice(0, 2);
  return street.length ? { house: w[i], street } : null;
}

export interface Who { name: string; phone: string; email: string; address: string }
/** What was found in one text, in words that say what to do; "" when nothing. */
export function contactFound(text: string, who: Who): string {
  if (!text.trim()) return "";
  const mine = ten(who.phone), myEmail = who.email.trim().toLowerCase();
  const runs = (text.match(RUN_RE) ?? []).map(digits);
  if (mine && runs.some((d) => d.includes(mine))) return "the customer's phone number";
  for (const e of text.match(EMAIL_RE) ?? []) {
    const m = e.toLowerCase();
    if (m === myEmail) return "the customer's email address";
    if (!COMPANY_EMAIL_DOMAINS.some((d) => m.endsWith(`@${d}`))) return "an email address";
  }
  if ((text.match(PHONE_RE) ?? []).some((p) => !COMPANY_PHONES.includes(ten(p)))) return "a phone number";
  const w = words(text), at = streetOf(who.address);
  if (at) {
    for (const [i, x] of w.entries()) {
      if (x !== at.house) continue;
      const after = w.slice(i + 1, i + 4).filter((y) => !STREET_NOISE.has(y));
      if (after[0] === at.street[0]) return "the customer's street address";
    }
  }
  const name = nameWords(who.name);
  if (name.length >= 2 && (hasRow(w, name) || hasRow(w, [name[0], name[name.length - 1]]) || hasRow(w, [name[name.length - 1], name[0]]))) return "the customer's full name";
  return "";
}
/** The person's name in words, without titles; a business's is none: it prints whole. */
function nameWords(name: string): string[] {
  if (isBusinessName(name)) return [];
  return words(name).filter((x) => !["mr", "mrs", "ms", "miss", "dr", "jr", "sr", "ii", "iii", "iv"].includes(x));
}
/** Is the customer's last name, alone, in the text? */
export function lastNameIn(text: string, name: string): boolean {
  const n = nameWords(name);
  return n.length >= 2 && n[n.length - 1].length >= 3 && words(text).includes(n[n.length - 1]);
}

/** Every text of a document its customer can read: where it is, in words, and the field it opens. */
export function customerTexts(d: EstimateDoc): { where: string; target: string; text: string }[] {
  const out: { where: string; target: string; text: string }[] = [];
  const add = (where: string, target: string, text: string) => { if (text.trim()) out.push({ where, target, text }); };
  add("Customer notes", "customer_notes", d.customer_notes);
  add("Next step", "next_step", d.next_step);
  add("Included", "included", d.included);
  add("Excluded", "not_included", d.not_included);
  if (d.discounts.manual) add("The discount's words", "discount", d.discounts.manual.label);
  for (const [i, r] of d.rooms.entries()) {
    const room = r.name.trim() || `Room ${i + 1}`;
    add(`Room ${i + 1}'s name`, `room.${r.id}`, r.name);
    for (const f of r.finishes) for (const [k, t] of [["applies to", f.applies_to], ["manufacturer", f.maker_other], ["door style", f.door_style], ["finish", f.finish]] as const) {
      add(`${room}, a finish's ${k}`, `finish.${f.id}`, t);
    }
    for (const c of r.categories) {
      const cat = `${room}, ${categoryName(c)}`;
      add(`${room}, a category's name`, `category.${c.id}`, c.label);
      for (const g of c.discounts) add(`${cat}, its discount's name`, `groupdiscount.${c.id}`, g.label);
      for (const [n, l] of c.lines.entries()) {
        add(`${cat}, line ${n + 1}`, `line.${l.id}`, `${l.item}\n${l.description}`);
        for (const m of l.mods) add(`${cat}, line ${n + 1}, a modification`, `line.${l.id}`, `${m.code}\n${m.words}`);
      }
    }
  }
  return out;
}

export interface ContactItem { level: "required" | "info"; text: string; target: string }
/** The document looked through: what holds sending, and what is only pointed out. */
export function contactItems(d: EstimateDoc): ContactItem[] {
  const who: Who = d.customer, out: ContactItem[] = [];
  // The name itself prints: a name that is really an email address or a number would print whole.
  const printed = contactFound(shortName(who.name), { ...who, name: "" });
  if (printed) out.push({ level: "required", text: `The customer's name: it holds ${printed.replace("the customer's", "their")}`, target: "customer" });
  for (const t of customerTexts(d)) {
    const found = contactFound(t.text, who);
    if (found) out.push({ level: "required", text: `${t.where}: remove ${found}`, target: t.target });
    else if (lastNameIn(t.text, who.name)) out.push({ level: "info", text: `${t.where}: the customer's last name is in it`, target: t.target });
  }
  return out;
}
