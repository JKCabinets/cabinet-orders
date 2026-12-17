/**
 * ⚠ RETAIL OR TRADE, ASKED OF SHOPIFY (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28, decided 1 -- Garrett: "please read it from
 * Shopify rather than using a tag or a list in Estimate settings").
 *
 *   trade      the customer (found by email, else phone) is a contact of one or
 *              more Companies -- `Customer.companyContactProfiles` holds one or
 *              more (read_customers, granted 2026-12-17);
 *   the tier   the B2B market whose company locations include one of the
 *              company's locations, by its catalog's title -- "Trade 5%",
 *              "Trade 10%" (read_markets, granted 2026-12-17). The store
 *              assigns its trade catalogs THROUGH markets: a location's own
 *              catalogs are empty (found 2026-12-17).
 *   retail     no Shopify customer with that email or phone, or one with no
 *              company -- a new customer is not a trade account.
 *
 * Never throws: a Shopify that does not answer is `trade: null` with the reason,
 * and an offer for retail or for trade only does not apply until asked again.
 * A tier that cannot be read (the permission, no market, two tiers) is
 * `tier_bp: null` with the reason -- a Manager sets it.
 */
import { shopifyGraphql } from "@/lib/shopify";
import { unknownKind, type CustomerKind } from "@/lib/estimateDoc";

/** "Trade 10%" -> 1000; anything else null. */
export function tierOf(title: string): number | null {
  const m = /^\s*trade\s+(\d{1,2}(?:\.\d{1,2})?)\s*%\s*$/i.exec(title);
  if (!m) return null;
  const [w, f = ""] = m[1].split(".");
  const bp = Number(w) * 100 + Number((f + "00").slice(0, 2));
  return bp >= 1 && bp <= 10000 ? bp : null;
}

/** The identifier to look up: the email when it is one, else a US phone as Shopify writes it (+1…). */
export function lookupKey(email: string, phone: string): { emailAddress: string } | { phoneNumber: string } | null {
  const e = email.trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { emailAddress: e };
  const d = phone.replace(/\D/g, "");
  if (d.length === 10) return { phoneNumber: `+1${d}` };
  if (d.length === 11 && d.startsWith("1")) return { phoneNumber: `+${d}` };
  return null;
}
export const lookedUpText = (k: ReturnType<typeof lookupKey>): string =>
  !k ? "" : "emailAddress" in k ? k.emailAddress : k.phoneNumber;

type Gql = <T>(query: string, variables?: Record<string, unknown>, timeoutMs?: number) => Promise<T>;

/** Ask Shopify. `gql` is lib/shopify's strict call (a test stands it in). */
export async function lookUpCustomerKind(email: string, phone: string, now: Date = new Date(), gql: Gql = shopifyGraphql): Promise<CustomerKind> {
  const key = lookupKey(email, phone);
  const at = now.toISOString();
  if (!key) return { ...unknownKind("no email or phone to look up in Shopify"), checked_at: null };
  const looked_up = lookedUpText(key);
  const base = { ...unknownKind(), checked_at: at, looked_up, source: "shopify" as const };
  let profiles: { company: { name: string; locations: { nodes: { id: string }[] } } }[];
  try {
    const d = await gql<{ customerByIdentifier: { companyContactProfiles: typeof profiles } | null }>(
      "query EstimateCustomerKind($id: CustomerIdentifierInput!) { customerByIdentifier(identifier: $id) { companyContactProfiles { company { name locations(first: 25) { nodes { id } } } } } }",
      { id: key }, 8000);
    if (!d.customerByIdentifier) return { ...base, trade: false, reason: "not a Shopify customer yet" };
    profiles = d.customerByIdentifier.companyContactProfiles ?? [];
  } catch (e) {
    return { ...unknownKind(`Shopify did not answer (${(e instanceof Error ? e.message : String(e)).slice(0, 120)})`), checked_at: at, looked_up };
  }
  if (profiles.length === 0) return { ...base, trade: false };

  const company = profiles.map((p) => p.company?.name ?? "").filter(Boolean).join(", ").slice(0, 500);
  const locations = new Set(profiles.flatMap((p) => p.company?.locations?.nodes ?? []).map((l) => l.id));
  const trade = { ...base, trade: true, company };
  try {
    const m = await gql<{ markets: { nodes: { name: string; status: string; catalogs: { nodes: { title: string }[] };
        conditions: { companyLocationsCondition: { companyLocations: { nodes: { id: string }[] } } | null } | null }[] } }>(
      "query EstimateTradeTiers { markets(first: 100) { nodes { name status catalogs(first: 5) { nodes { title } } conditions { companyLocationsCondition { companyLocations(first: 250) { nodes { id } } } } } } }",
      {}, 8000);
    const tiers = new Map<number, string>();
    for (const mk of m.markets.nodes) {
      if (String(mk.status).toUpperCase() !== "ACTIVE") continue;
      const ls = mk.conditions?.companyLocationsCondition?.companyLocations.nodes ?? [];
      if (!ls.some((l) => locations.has(l.id))) continue;
      for (const t of [...mk.catalogs.nodes.map((c) => c.title), mk.name]) {
        const bp = tierOf(t);
        if (bp !== null) { tiers.set(bp, t.trim()); break; }
      }
    }
    if (tiers.size === 1) { const [[bp, name]] = [...tiers]; return { ...trade, tier_bp: bp, tier_name: name }; }
    if (tiers.size === 0) return { ...trade, reason: "a trade account with no Trade catalog in Shopify" };
    return { ...trade, reason: `in more than one trade market (${[...tiers.values()].join(", ")})` };
  } catch (e) {
    return { ...trade, reason: `the trade tier could not be read from Shopify (${(e instanceof Error ? e.message : String(e)).slice(0, 120)})` };
  }
}

/** Is a kind looked up for these details still good? The same email or phone, within a day. */
export function kindIsCurrent(k: CustomerKind, email: string, phone: string, now: Date = new Date()): boolean {
  if (k.source === "manager") return true;
  if (!k.checked_at || k.looked_up !== lookedUpText(lookupKey(email, phone))) return false;
  const age = now.getTime() - Date.parse(k.checked_at);
  // An answer holds a day; no answer is asked again after five minutes (never on every autosave).
  return k.source === "shopify" ? age < 24 * 3600 * 1000 : age < 5 * 60 * 1000;
}
