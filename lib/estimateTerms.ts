/**
 * ⚠ WHAT A CUSTOMER ACCEPTS, WORD FOR WORD (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.36 point 2 and §6.38 point 1). Garrett's own
 * words, his legal review done (2026-12-21).
 *
 * ⚠ A PUBLISHED VERSION IS NEVER EDITED, only followed by the next: add a version,
 * leave the ones before exactly as they are (a test holds each one's hash). Every
 * acceptance keeps the FULL WORDS it was shown, beside this number
 * (estimate_responses.terms_text), so a later version changes no record. The page
 * sends the version it showed; when it is not the current one, the acceptance is
 * refused and the current words are shown.
 *
 * Pure: the page, the route and the tests read it from here.
 */
export interface Terms { version: number; paragraphs: readonly string[] }

export const TERMS: readonly Terms[] = [
  { version: 1, paragraphs: [
    "By accepting this estimate, I confirm that I have reviewed the project scope, selections, pricing and exclusions presented in this estimate and would like to move forward with my project.",
    "Acceptance establishes the quoted pricing for the project as summarized in this estimate. Changes to door styles, finishes, accessories, measurements, cabinet selections or other project details may affect the final price.",
    "Final layouts, measurements and selections will be confirmed with me before an order is placed. Any pricing adjustments, along with applicable sales tax, will be reflected in the final purchase order or contract for my review and approval.",
    "This estimate is not a contract or purchase order. Accepting this estimate does not place an order, authorize work or obligate me to make a payment. Contracts and payments are handled separately.",
  ] },
];

export const currentTerms = (): Terms => TERMS[TERMS.length - 1];
/** The words as they are kept with an acceptance. */
export const termsText = (t: Terms): string => t.paragraphs.join("\n\n");
/** The line the customer ticks: "I accept JK-EST-1042-R1 for $16,605.60". */
export const acceptLine = (ref: string, total: string): string => `I accept ${ref} for ${total}`;
/** A full name: two words at least. */
export const isFullName = (name: string): boolean => /\S\s+\S/.test(name.trim());
