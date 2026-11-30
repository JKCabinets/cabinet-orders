/**
 * A quote request, READ (2026-11-24, item 7a): the one reading of
 * `orders.quote_submission` -- the website form's payload as it arrived (see
 * the route, app/api/webhooks/quote-form) -- for every place that shows it:
 * the Submitted Website Preferences panel and the Help Scout conversation.
 * Moved here from the panel, word for word, when the conversation became its
 * second reader: one copy, so the customer's answers read the same in both.
 *
 * ⚠ THE WORDS THE CUSTOMER READ. A choice is its label ("$10,000 to
 * $25,000"), and its key ("10k_25k") only when no label came. Every shape is
 * tolerated, as the panel always has: a null column, a string, no choices,
 * keys without labels, numbers among labels, files_meta as text.
 *
 * Plain strings, no HTML: each reader escapes for where it writes.
 */

type Choice = { key?: unknown; label?: unknown } | null | undefined;
type MultiChoice = { keys?: unknown; labels?: unknown } | null | undefined;

const one = (c: Choice): string => {
  if (!c || typeof c !== "object") return "";
  const label = typeof c.label === "string" ? c.label.trim() : "";
  const key = typeof c.key === "string" ? c.key.trim() : "";
  return label || key;
};

const many = (c: MultiChoice): string[] => {
  if (!c || typeof c !== "object") return [];
  const labels = Array.isArray(c.labels) ? c.labels : [];
  const keys = Array.isArray(c.keys) ? c.keys : [];
  const source = labels.length ? labels : keys;
  return source.filter((v): v is string => typeof v === "string" && v.trim() !== "");
};

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** A file the form says it sent: its name, and `inspiration` / `layout` / "". */
export type SentFile = { name: string; kind: string };

export interface QuoteRequest {
  styles: string[];
  colors: string[];
  rooms: string[];
  budget: string;
  projectType: string;
  homeType: string;
  timeline: string;
  wantsDesignHelp: boolean;
  /** The customer's own message. */
  notes: string;
  finishNotes: string;
  files: SentFile[];
  firstName: string;
  lastName: string;
  /** First and last, as the form had them; "" when it had neither. */
  contactName: string;
  phone: string;
  email: string;
  address: string;
  /** ISO, when the form sent it; "" on a submission without one. */
  submitted: string;
}

/** Null when there is no submission to read -- the panel then renders nothing. */
export function readQuoteSubmission(raw: unknown): QuoteRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const doc = raw as Record<string, Record<string, unknown> | unknown>;
  const choices = (doc.choices ?? {}) as Record<string, unknown>;
  const body = (doc.text ?? {}) as Record<string, unknown>;
  const customer = (doc.customer ?? {}) as Record<string, unknown>;
  const project = (doc.project ?? {}) as Record<string, unknown>;
  const firstName = text(customer.first_name);
  const lastName = text(customer.last_name);
  return {
    styles: many(choices.door_style as MultiChoice),
    colors: many(choices.color as MultiChoice),
    rooms: many(choices.rooms as MultiChoice),
    budget: one(choices.budget as Choice),
    projectType: one(choices.project_type as Choice),
    homeType: one(choices.home_type as Choice),
    timeline: one(choices.timeline as Choice),
    wantsDesignHelp: text(choices.design_assistance) === "yes",
    notes: text(body.notes),
    finishNotes: text(body.finish_notes),
    files: (Array.isArray(doc.files_meta) ? doc.files_meta : [])
      .map((f) => (f && typeof f === "object" ? { name: text((f as Record<string, unknown>).name), kind: text((f as Record<string, unknown>).kind) } : { name: "", kind: "" }))
      .filter((f) => f.name !== ""),
    firstName,
    lastName,
    contactName: [firstName, lastName].filter(Boolean).join(" "),
    phone: text(customer.phone),
    email: text(customer.email),
    address: text(project.address)
      || [text(project.street), text(project.city), text(project.state), text(project.zip)].filter(Boolean).join(", "),
    submitted: text(doc.submitted_at),
  };
}
