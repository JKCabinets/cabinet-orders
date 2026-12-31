/**
 * ⚠ THE CUSTOMER PAGES' OWN HOST (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 3; Garrett: "If its customer
 * facing, It should be estimates.jkcabinets2you.com ... I don't want orders to
 * be too public").
 *
 * One app answers both hosts (config/deploy.yml lists both). proxy.ts keeps them
 * apart: estimates.jkcabinets2you.com serves ONLY the customer's estimate page,
 * its answers and its PDF, the files those pages load, and the email's two pictures --
 * every other path is not found; the orders host serves none of those paths. The root layout
 * draws the customer page bare: no sign-in, no staff shell, no store.
 *
 * ⚠ TWO NAMES FOR THE CUSTOMER HOST (2026-12-31, the rebrand;
 * SESSION-HANDOFF-2026-12-31.md §4): estimates.jkcabinets2you.com, which every link
 * emailed before launch day names, and estimates.sagewoodandbrass.com, which links
 * name from launch day on. Both answer, with the same pages and nothing else.
 * Which one a NEW link names is ESTIMATES_URL's alone (lib/estimateLinks). ⚠ NEVER
 * TAKE THE OLD ONE OUT: that ends every link already sent.
 *
 * Runs in the proxy and in the layout, so nothing here needs Node.
 */

/** Every name the customer host answers to. config/deploy.yml's proxy hosts carry the same. */
export const CUSTOMER_HOSTS: readonly string[] = ["estimates.jkcabinets2you.com", "estimates.sagewoodandbrass.com"];

/** The name new links are made with, from ESTIMATES_URL (config/deploy.yml) -- without a port, as hostOf reads a request's. */
export function estimatesHost(): string {
  try {
    return new URL(process.env.ESTIMATES_URL || "https://estimates.sagewoodandbrass.com").hostname.toLowerCase();
  } catch {
    return "estimates.sagewoodandbrass.com";
  }
}

/** A request's host, as the Host header gives it, without its port. */
export const hostOf = (host: string | null | undefined): string => String(host ?? "").trim().toLowerCase().replace(/:\d+$/, "");

/** Is this request for the customer host, by any of its names? */
export function onCustomerHost(host: string | null | undefined): boolean {
  const h = hostOf(host);
  return CUSTOMER_HOSTS.includes(h) || h === estimatesHost();
}

/** The customer's paths: the page, its answers, its PDF. */
export function isCustomerPath(pathname: string): boolean {
  return /^\/e\/[^/]+\/?$/.test(pathname) || /^\/api\/public\/estimate\/[^/]+(\/pdf)?\/?$/.test(pathname);
}

/**
 * ⚠ THE ESTIMATE EMAIL'S TWO PICTURES (2026-12-22, §6.43 point 7), files of the app
 * (public/mail): from our own address, not Shopify's CDN -- an email Shopify did not
 * send, with Shopify's pictures, is a known mark of a scam. Emails sent before keep
 * Shopify's. ⚠ Never renamed or removed: emails already sent load them by these names.
 * ⚠ SO THE NEW LOGO IS A NEW FILE (2026-12-31, the rebrand), and logo.png, the JK mark,
 * stays where the emails sent before launch day look for it.
 */
export const EMAIL_LOGO = "/mail/sagewood-brass.png", EMAIL_PHOTO = "/mail/kitchen.jpg", EMAIL_LOGO_BEFORE = "/mail/logo.png";

/** What else the customer host serves: what its page loads (Next's own files bypass the proxy), and the email's pictures -- nothing else. */
export const CUSTOMER_FILES: readonly string[] = ["/favicon.ico", "/icon.svg", "/apple-icon.png", EMAIL_LOGO, EMAIL_PHOTO, EMAIL_LOGO_BEFORE];
