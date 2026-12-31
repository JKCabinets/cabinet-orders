/**
 * ⚠ THE COMPANY'S OWN ADDRESSES, IN ONE PLACE (2026-12-31, the rebrand's first
 * deploy; SESSION-HANDOFF-2026-12-31.md §4). JK Cabinets 2 You is becoming Sagewood
 * & Brass: the store answers at both websites, and the team is reached at both email
 * domains, before, on and after launch day. The new ones are listed BESIDE the old,
 * never instead of them -- jkcabinets2you.com goes on redirecting, and a page opened
 * before launch day still sends its form from the old address.
 *
 * Read by the three public endpoints that check where a request came from (the
 * warranty claim, the quote request, the order lookup), by the claim form's
 * Turnstile check, by what may be written to a customer (lib/estimateContact), and
 * by who a Help Scout user is (lib/helpscout).
 *
 * Pure, and safe in the browser: the estimate builder reads it.
 */

/** The store's websites: the bare name and www of each. */
export const STOREFRONT_HOSTS: readonly string[] = [
  "jkcabinets2you.com", "www.jkcabinets2you.com",
  "sagewoodandbrass.com", "www.sagewoodandbrass.com",
];

/** The same, as a browser names them in Origin: https, no port, no path. */
export const STOREFRONT_ORIGINS: readonly string[] = STOREFRONT_HOSTS.map((h) => `https://${h}`);

/**
 * The company's email domains. ⚠ THE NEW ONE HAS NO "and": sagewoodbrass.com, on
 * purpose (the website team's note of 2026-12-31). The website's own name is here
 * too, because it is ours and people will type it.
 */
export const COMPANY_EMAIL_DOMAINS: readonly string[] = ["jkcabinets2you.com", "sagewoodbrass.com", "sagewoodandbrass.com"];

/** The company's phone numbers, ten digits: the one estimates print today, and the website's main line. */
export const COMPANY_PHONES: readonly string[] = ["4802199580", "8448032227"];

/** The same person at the company's other domains: garrett@jkcabinets2you.com -> garrett@sagewoodbrass.com, ... Empty for anyone else's address. */
export function otherCompanyEmails(email: string): string[] {
  const m = /^([^\s@]+)@([^\s@]+)$/.exec(email.trim().toLowerCase());
  if (!m || !COMPANY_EMAIL_DOMAINS.includes(m[2])) return [];
  return COMPANY_EMAIL_DOMAINS.filter((d) => d !== m[2]).map((d) => `${m[1]}@${d}`);
}
