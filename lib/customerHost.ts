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
 * Runs in the proxy and in the layout, so nothing here needs Node.
 */

/** The customer host's name, from ESTIMATES_URL (config/deploy.yml) -- without a port, as hostOf reads a request's. */
export function estimatesHost(): string {
  try {
    return new URL(process.env.ESTIMATES_URL || "https://estimates.jkcabinets2you.com").hostname.toLowerCase();
  } catch {
    return "estimates.jkcabinets2you.com";
  }
}

/** A request's host, as the Host header gives it, without its port. */
export const hostOf = (host: string | null | undefined): string => String(host ?? "").trim().toLowerCase().replace(/:\d+$/, "");

/** Is this request for the customer host? */
export const onCustomerHost = (host: string | null | undefined): boolean => hostOf(host) === estimatesHost();

/** The customer's paths: the page, its answers, its PDF. */
export function isCustomerPath(pathname: string): boolean {
  return /^\/e\/[^/]+\/?$/.test(pathname) || /^\/api\/public\/estimate\/[^/]+(\/pdf)?\/?$/.test(pathname);
}

/**
 * ⚠ THE ESTIMATE EMAIL'S TWO PICTURES (2026-12-22, §6.43 point 7), files of the app
 * (public/mail): from our own address, not Shopify's CDN -- an email Shopify did not
 * send, with Shopify's pictures, is a known mark of a scam. Emails sent before keep
 * Shopify's. ⚠ Never renamed or removed: emails already sent load them by these names.
 */
export const EMAIL_LOGO = "/mail/logo.png", EMAIL_PHOTO = "/mail/kitchen.jpg";

/** What else the customer host serves: what its page loads (Next's own files bypass the proxy), and the email's pictures -- nothing else. */
export const CUSTOMER_FILES: readonly string[] = ["/favicon.ico", "/icon.svg", "/apple-icon.png", EMAIL_LOGO, EMAIL_PHOTO];
