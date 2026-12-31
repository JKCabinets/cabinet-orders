/**
 * ⚠ THE CUSTOMER'S LINK TO AN ESTIMATE (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 points 3 and 6). Server only.
 *
 * Every email of an estimate carries its own link: the email's id
 * (estimate_sends.id) and a MAC of it, keyed by NEXTAUTH_SECRET --
 *   https://estimates.sagewoodandbrass.com/e/1234-<43 characters>
 * (before 2026-12-31 on estimates.jkcabinets2you.com, which answers the same links for good)
 * Nothing secret is stored: the server can make the MAC again, and a link that
 * was not made by it is refused before the database is asked. A guessed id
 * without its MAC is nothing.
 *
 * ⚠ ROTATING NEXTAUTH_SECRET ENDS EVERY LINK EVER SENT (and signs everyone
 * out). The page then answers "not found"; send the estimate again for a new
 * link. OPERATIONS.md says so where the secret is described.
 *
 * ⚠ CUSTOMER PAGES ARE ON THEIR OWN HOST (Garrett, 2026-12-18: "I don't want
 * orders to be too public"): lib/customerHost's names serve only the
 * customer page, its answers and its PDF; the orders host serves none of them
 * (proxy.ts).
 */
import { createHmac, timingSafeEqual } from "crypto";

/** ⚠ NOT A NAME TO UPDATE: part of the key. Changed, every link ever sent stops working. */
const PURPOSE = "jk-estimate-link:v1:";

/** The customer pages' origin -- config/deploy.yml's ESTIMATES_URL. */
export function estimatesOrigin(): string {
  return (process.env.ESTIMATES_URL || "https://estimates.sagewoodandbrass.com").replace(/\/+$/, "");
}

function mac(sendId: number): string {
  const key = process.env.NEXTAUTH_SECRET;
  if (!key) throw new Error("NEXTAUTH_SECRET is not set, so no estimate link can be made");
  return createHmac("sha256", key).update(`${PURPOSE}${sendId}`).digest("base64url").slice(0, 43);
}

/** The token for one email: "<id>-<mac>". */
export function linkToken(sendId: number): string {
  if (!Number.isSafeInteger(sendId) || sendId <= 0) throw new Error(`not an email id: ${sendId}`);
  return `${sendId}-${mac(sendId)}`;
}

/** The customer's page for one email. */
export const customerUrl = (sendId: number): string => `${estimatesOrigin()}/e/${linkToken(sendId)}`;

/** The email a token is for, or null when the server did not make it. Constant-time. */
export function readLinkToken(token: string | null | undefined): number | null {
  const m = /^([1-9][0-9]{0,14})-([A-Za-z0-9_-]{43})$/.exec(String(token ?? ""));
  if (!m) return null;
  const id = Number(m[1]);
  if (!Number.isSafeInteger(id)) return null;
  let want: Buffer;
  try { want = Buffer.from(mac(id)); } catch { return null; }
  const got = Buffer.from(m[2]);
  return got.length === want.length && timingSafeEqual(got, want) ? id : null;
}
