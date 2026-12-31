/**
 * ⚠ THE COMPANY'S NAME, WRITTEN ONCE (2026-12-31, the rebrand's launch-day deploy;
 * SESSION-HANDOFF-2026-12-31.md §5). JK Cabinets 2 You became Sagewood & Brass. Every
 * page, PDF, email and message that says who we are reads it here. The marks are
 * lib/brandLogo; the addresses we ACCEPT, old and new alike, are lib/storefront.
 *
 * What still says JK, on purpose:
 *   - the legal name, which did not change (`legal`): on the order PDFs manufacturers get;
 *   - the OMS's own address (ordersjkcabinets2you.com): customers never see it, and
 *     every passkey and Shopify webhook is tied to it;
 *   - the vendor "J&K Cabinetry", a manufacturer: staff and matching keep its name, and
 *     a CUSTOMER reads "JK Line", as the store says (lib/estimateMakers customerMaker);
 *   - the tag "JK Order" the OMS puts on Shopify orders;
 *   - the terms wording v1 (lib/consent): what customers agreed to is never edited;
 *   - every estimate made before: its number stays JK-EST for good.
 *
 * Pure, and safe in the browser.
 */
export const BRAND = {
  name: "Sagewood & Brass",
  /** The company behind the name: manufacturers' accounts are in it. */
  legal: "JK Cabinets & Design Inc.",
  /** The website, as printed. */
  site: "sagewoodandbrass.com",
  store: "https://www.sagewoodandbrass.com",
  /** ⚠ NO "and" IN THE EMAIL DOMAIN, on purpose (the website team, 2026-12-31). */
  email: "info@sagewoodbrass.com",
  emailShown: "Info@sagewoodbrass.com",
  phone: "844-803-2227",
  /** Where customers open their estimates, as said in plain words in the email. The links themselves: ESTIMATES_URL. */
  estimates: "estimates.sagewoodandbrass.com",
  /** What it was called: for whoever opens an estimate from before. */
  former: "JK Cabinets 2 You",
} as const;

/** The one line above an estimate from before the name changed (Garrett, R2). */
export const FORMER_LINE = `${BRAND.former} is now ${BRAND.name}.`;

/**
 * ⚠ THE NUMBER SAYS WHICH NAME AN ESTIMATE HAS (Garrett, R1): from 2001 on they are
 * SB-EST, every one before is JK-EST for good. The count jumped to 2001 on launch day
 * (migrations/2026-12-31-rebrand.sql); the database writes the same (estimate_ref_text).
 */
export const FIRST_SB_ESTIMATE = 2001;
export const estimatePrefix = (number: number): "SB-EST" | "JK-EST" => (number >= FIRST_SB_ESTIMATE ? "SB-EST" : "JK-EST");
/** Was this estimate made under the old name? */
export const fromBefore = (number: number): boolean => number < FIRST_SB_ESTIMATE;
