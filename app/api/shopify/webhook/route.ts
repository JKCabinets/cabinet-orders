import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { cleanInput } from "@/lib/auth";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { decodeSku, buildSkuFromAvisNamesDetailed, ensureSkuMaps, skuMapsUnavailable, modificationMap, lineOptionNames } from "@/lib/skuDecoder";
import { parseModifications } from "@/lib/modifications";
import type { ReviewReason } from "@/lib/data";
import { readConsent, readCheckout, type TermsConsent, type CheckoutRecord } from "@/lib/consent";
import { logWebhook } from "@/lib/webhookLog";
import { removeShopifyPurchase } from "@/lib/shopifyRemoval";
import { readProduct, catalogueRows } from "@/lib/shopifyCatalogue";
import { keepStaffLineFields, lineItemIdOf } from "@/lib/lineFields";
import { readRisks, recordRisk } from "@/lib/shopifyRisk";
import { readBooking, isBookingLine, usedMeasureCredit, type BookingRead } from "@/lib/measuring";
// isSampleVendor and lookupVendorsForSkus are no longer imported here.
// Classification moved into lib/categories (one implementation, shared with
// grouping), and the per-line vendor now comes from the payload rather than
// the SKU resolver -- which cannot see a SKU-less sample line at all.
import {
  categoryForVendor, isUnknownVendor, GROUP_ORDER, GROUP_SUFFIX,
  FIRST_STAGE_BY_CATEGORY, fulfilmentIsAuthoritative, fulfilmentTargetStage,
  type OrderCategory,
} from "@/lib/categories";

const SHOPIFY_SECRET = process.env.SHOPIFY_WEBHOOK_SECRET ?? "";

// ⚠ logWebhook LIVES IN lib/webhookLog (2026-10-19), moved there unchanged so
// the hourly reconciler records a removal in the same table and shape. Read
// its comment there: why two destinations, why the insert is not awaited.

// Reject payloads larger than 5 MB — Shopify's largest legitimate order payloads
// are well under 1 MB; anything larger is either malformed or an abuse attempt.
const MAX_BODY_BYTES = 5 * 1024 * 1024;

/**
 * Normalize incoming free text from Shopify.
 *
 * Shopify occasionally serves text with HTML entities pre-encoded in
 * JSON payloads (e.g. `&amp;` in a line-item name). The rest of the app
 * stores raw characters and lets React / `escapeHtml()` handle escaping
 * at render time, so we decode here at the ingress boundary to get
 * everything onto the same convention. This is the only place in the
 * codebase that decodes — all reads downstream treat stored text as raw.
 *
 * Then trim via `cleanInput`. Idempotent on already-raw strings; the
 * decode is a no-op when no entities are present.
 */
function shopifyInput(s: unknown): string {
  if (typeof s !== "string") return "";
  return cleanInput(decodeHtmlEntities(s));
}

/**
 * A payload line's vendor, as every question here asks it: which group the line is
 * in, whether anybody knows the vendor, which group a fulfilment covers.
 *
 * ⚠ DECODED, LIKE ALL OTHER TEXT (2026-12-31, the rebrand). Grouping read the raw
 * string, which never mattered while our own stock's vendor was "JK Cabinets 2 You".
 * "Sagewood & Brass" has an ampersand: sent as "Sagewood &amp; Brass" it matched
 * nothing, and the samples would have been filed as a Cabinet order.
 */
const vendorOf = (line: Record<string, unknown> | undefined): string => shopifyInput(line?.vendor);

/**
 * Verify the Shopify HMAC signature.
 *
 * Previous bug: `timingSafeEqual` throws when the two buffers have different
 * lengths. Without an explicit length check, an attacker controlling the
 * header could trigger the catch and short-circuit the comparison via the
 * thrown error (which we already returned false from, but only for that
 * accidental reason). We now compare HMAC bytes (decoded from base64) of
 * known length, which is both correct and constant-time.
 */
/**
 * Compare one signature against one secret. Constant-time.
 *
 * Unchanged from the original single-secret version: decode base64 to raw
 * bytes, check the length BEFORE comparing (timingSafeEqual throws on a
 * length mismatch, and an attacker controlling the header could otherwise
 * short-circuit the comparison through the thrown error), then compare.
 */
function hmacMatches(body: string, hmacHeader: string, secret: string): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest(); // raw Buffer

  let provided: Buffer;
  try {
    provided = Buffer.from(hmacHeader, "base64");
  } catch {
    return false;
  }

  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}

/**
 * Which secret verified a delivery, or null if none did.
 *
 * TWO SECRETS, DURING A MIGRATION ONLY. Shopify signs app-created webhook
 * subscriptions with the app's CLIENT secret and admin-created ones with the
 * store's webhook secret. Moving from one to the other in a single step would
 * break the working set the moment it deployed. Accepting both means no
 * window where ingestion is down.
 *
 * FAILS CLOSED. The fallback counts only when it is a non-empty string after
 * trimming, and with NEITHER secret configured every delivery is rejected.
 * There is no path where an unconfigured secret means "accept". That is not
 * theoretical: .kamal/secrets fails open, and a variable can be silently
 * absent from the container if it is not declared in config/deploy.yml.
 *
 * The return value is logged so a fallback still in use after the migration
 * is visible rather than forgotten.
 */
function verifyShopifyHmac(body: string, hmacHeader: string): "primary" | "fallback" | null {
  if (!hmacHeader) return null;

  const primary = (SHOPIFY_SECRET ?? "").trim();
  const fallback = (process.env.SHOPIFY_WEBHOOK_SECRET_FALLBACK ?? "").trim();

  // Neither configured: reject everything. Never "no secret means allow".
  if (!primary && !fallback) return null;

  if (primary && hmacMatches(body, hmacHeader, primary)) return "primary";
  if (fallback && hmacMatches(body, hmacHeader, fallback)) return "fallback";
  return null;
}

/**
 * Does a composite SKU legitimately derive from the variant's own SKU?
 *
 * `properties[_sku]` is written by the storefront bridge (sku-avis-bridge.js)
 * and is therefore CLIENT-SETTABLE — a buyer can forge it via devtools or a
 * hand-rolled /cart/add.js call. The line item's `sku` comes from Shopify's
 * product data and cannot be tampered with, so it is the authority.
 *
 * A legitimate composite is the variant SKU, optionally followed by a
 * separator plus vendor-specific suffixes:
 *   HCI       B09FHD  -> B09FHD-MSL
 *   Waypoint  B24     -> B24-570F-PN
 *   J&K       B24-S1  -> B24-S1        (the bridge's append is idempotent)
 *
 * The separator check is what stops variant B24 from accepting a forged
 * "B240-570F-PN" (a real, different base SKU) as a match.
 */
function compositeMatchesVariant(composite: string, variantSku: string): boolean {
  const c = composite.trim().toUpperCase();
  const v = variantSku.trim().toUpperCase();
  if (!c || !v) return true; // nothing authoritative to compare against
  if (c === v) return true;
  if (!c.startsWith(v)) return false;
  const next = c.charAt(v.length);
  return next !== "" && !/[A-Z0-9]/.test(next);
}

/**
 * Activity-trail wording for a rejected `_sku`. Shared by the create and
 * update paths so the two produce byte-identical text — the update path
 * dedupes against it.
 */
function skuMismatchNote(a: { description: string; claimed: string; actual: string }): string {
  return `SKU mismatch on "${a.description}" \u2014 submitted "${a.claimed}" does not match the variant SKU "${a.actual}". Submitted value ignored; SKU rebuilt from the variant.`;
}

function buildOrder(payload: Record<string, unknown>) {
  const lineItems = (payload.line_items as Array<Record<string, unknown>>) ?? [];
  const customer = (payload.customer as Record<string, unknown>) ?? {};
  const billingAddress = (payload.billing_address as Record<string, unknown>) ?? {};
  const shippingAddress = (payload.shipping_address as Record<string, unknown>) ?? {};

  const firstName = String(customer.first_name ?? billingAddress.first_name ?? "");
  const lastName = String(customer.last_name ?? billingAddress.last_name ?? "");
  const customerName = [firstName, lastName].filter(Boolean).join(" ")
    || String(payload.email ?? "") || "Unknown Customer";

  const customerEmail = String(customer.email ?? payload.email ?? "");
  const customerPhone = String(customer.phone ?? billingAddress.phone ?? shippingAddress.phone ?? "");

  const sa = shippingAddress;
  const shipParts = [
    String(sa.address1 ?? ""),
    String(sa.address2 ?? ""),
    String(sa.city ?? ""),
    String(sa.province_code ?? ""),
    String(sa.zip ?? ""),
  ].filter(Boolean);
  const shipTo = shipParts.length > 0 ? shipParts.join(", ") : "";

  const itemNames = lineItems.map(i => String(i.name ?? "")).filter(Boolean);
  const detail = itemNames.length > 1
    ? `${itemNames.slice(0, 2).join(", ")}${itemNames.length > 2 ? ` +${itemNames.length - 2} more` : ""}`
    : itemNames[0] ?? "Shopify order";

  // Lines whose submitted `_sku` failed validation. Collected here (buildOrder
  // is pure / DB-free) and written to order_activity by the caller.
  const skuAnomalies: Array<{ description: string; claimed: string; actual: string }> = [];
  // Human-readable notes for lines flagged needs_review (unmapped / decoder
  // unavailable / missing sku). Written to order_activity by the caller;
  // deduped on the repeat-firing update path.
  const reviewNotes: string[] = [];

  // Maps are warmed by `await ensureSkuMaps()` in the caller before buildOrder
  // runs. If the table couldn't load, this is stable for the whole pass and
  // every line is flagged decoder_unavailable (never a crash, never dropped).
  const mapsDown = skuMapsUnavailable();

  const skuItems = lineItems.map(i => {
    const props = (i.properties as Array<{ name: string; value: string }>) ?? [];

    // Avis names the door/color option properties "_Door Style 1" / "Color
    // Selection 1" — a hidden-underscore variant plus a trailing selection
    // index — and older/other configs use the bare or visible form. Match the
    // whole family so Waypoint decodes regardless of the exact Avis naming.
    // Match on the TRIMMED name: label_cart comes straight from Avis, so a
    // stray space there ("Door Style 1 ") would otherwise match nothing.
    // ⚠ ONE RULE, lineOptionNames in lib/skuDecoder (2026-10-19): it also
    // takes the kitchen designer's plain "Color", and Re-decode uses it too.

    const skuProp = props.find(p => p.name === "_sku");
    // Blank-aware base: a Shopify sku of "" (empty, not null) must still fall
    // back to variant_id. The old `??` kept the empty string and the line was
    // then dropped by `.filter`; now it falls back, and a line with nothing at
    // all is KEPT + flagged missing_sku rather than silently disappearing.
    const variantIdStr = String(i.variant_id ?? "");
    // ⚠ SHOPIFY'S OWN ID FOR THIS LINE (2026-10-29, feature 9 phase 1), in one
    // form (lib/lineFields). Two Waypoint cabinets on one variant in two finishes
    // are two lines with one variant id; this is what tells them apart -- for
    // the fulfilment run, and as item 63's first pass. Absent, nothing is stored.
    const lineItemId = lineItemIdOf(i.id);
    const rawSku = typeof i.sku === "string" ? i.sku.trim() : "";
    const baseVariantSku = rawSku || variantIdStr;
    // The variant's own SKU from Shopify product data — the tamper-proof
    // authority. Deliberately NOT baseVariantSku (which falls back to the
    // numeric variant_id), so validation compares against a real SKU only.
    const variantSku = rawSku;

    const { doorStyle: avisDoorStyle, color: avisColorSelect } = lineOptionNames(props);

    const desc = String(i.name ?? "");
    let sku = (skuProp?.value ?? "").trim();
    let reviewReason: ReviewReason | null = null;

    // (a) Forged `_sku` (client-settable) — verify it derives from the real
    // variant SKU. Cache-independent, so always checked. On mismatch: record
    // the anomaly (caller writes the activity note), flag the line, and fall
    // through to the rebuild chain so the stored value is authoritative.
    if (sku && variantSku && !compositeMatchesVariant(sku, variantSku)) {
      skuAnomalies.push({ description: desc, claimed: sku, actual: variantSku });
      reviewReason = "sku_mismatch";
      sku = "";
    }

    // (b) Rebuild from Avis names (Waypoint) — only when maps are available.
    // If the names are present but not yet coded, keep the raw base and flag
    // unmapped_value, naming which value is missing so an admin knows what to add.
    if (!mapsDown && !sku && baseVariantSku && avisDoorStyle && avisColorSelect) {
      const built = buildSkuFromAvisNamesDetailed(baseVariantSku, avisDoorStyle, avisColorSelect);
      if (built.sku) {
        sku = built.sku;
      } else {
        sku = baseVariantSku;
        if (!reviewReason) {
          reviewReason = "unmapped_value";
          const which = [
            built.unmappedDoor ? `door "${built.unmappedDoor}"` : "",
            built.unmappedColor ? `color "${built.unmappedColor}"` : "",
          ].filter(Boolean).join(" and ");
          reviewNotes.push(`Needs review on "${desc}" \u2014 ${which || "value"} not yet mapped to a SKU code; kept raw SKU "${shopifyInput(baseVariantSku)}".`);
        }
      }
    }

    // (c) Fall back to the base SKU.
    if (!sku) sku = baseVariantSku;

    // (d) Truly no SKU anywhere: KEEP the line with an identifiable placeholder
    // (so multiple such lines don't collide on the reconcile SKU key) and flag
    // missing_sku. Suppressed when mapsDown — (e) supersedes with one note.
    if (!sku) {
      sku = variantIdStr || `NO-SKU:${desc.slice(0, 40) || "line"}`;
      if (!reviewReason && !mapsDown) {
        reviewReason = "missing_sku";
        reviewNotes.push(`Needs review on "${desc}" \u2014 Shopify line had no SKU; kept placeholder "${shopifyInput(sku)}".`);
      }
    }

    const normSku = shopifyInput(sku);

    // (e) Systemic: the mapping table couldn't load, so this line was
    // interpreted with no maps at all. Highest precedence (agreed): supersede
    // any same-line reason. A superseded sku_mismatch is still preserved in
    // skuAnomalies -> the activity trail, so nothing is lost.
    if (mapsDown) {
      reviewReason = "decoder_unavailable";
      reviewNotes.push(`Needs review on "${desc}" \u2014 SKU mapping table unavailable at ingest; kept raw SKU "${normSku}". Re-decode once mappings load.`);
    }

    // Persisted display fields — decode for ALL vendors so the client never
    // decodes; Avis names are the fallback. Blank for an uninterpretable line.
    const decoded = mapsDown ? null : decodeSku(normSku);
    const door_style = decoded?.doorStyle || shopifyInput(avisDoorStyle) || "";
    const color      = decoded?.color     || shopifyInput(avisColorSelect) || "";

    // Waypoint modifications -> attaching sub-SKUs (RD-4, ID-13, RTKL, ...).
    // Skipped when maps are down (the line is already decoder_unavailable).
    const mods = mapsDown
      ? { subs: [], unmapped: [], missingValue: [] }
      : parseModifications(props, modificationMap());
    // Mod flags are lower priority than a SKU decode issue: only set a
    // reason if the line isn't already flagged.
    if (!reviewReason && mods.unmapped.length > 0) {
      reviewReason = "unmapped_value";
      reviewNotes.push(`Needs review on "${desc}" \u2014 modification "${mods.unmapped[0]}" not yet mapped to a SKU code.`);
    } else if (!reviewReason && mods.missingValue.length > 0) {
      reviewReason = "missing_mod_value";
      reviewNotes.push(`Needs review on "${desc}" \u2014 modification "${mods.missingValue[0]}" is missing its depth value.`);
    }

    // Everything the decoder did not consume. The extractors above pull out
    // the door style and colour they recognise; this keeps the rest, so a
    // property under an unexpected name is visible instead of discarded.
    //
    // Hidden properties are skipped, matching the storefront Liquid: a
    // leading "_" is Shopify's hidden convention and "_apo" belongs to the
    // options app.
    const visibleProps = props
      .filter(p => {
        const n = String(p?.name ?? "").trim();
        const v = String(p?.value ?? "").trim();
        if (!n || !v) return false;
        if (n.startsWith("_")) return false;
        if (n.toLowerCase().includes("_apo")) return false;
        return true;
      })
      .slice(0, 20)
      .map(p => ({
        name: shopifyInput(String(p.name).trim()).slice(0, 100),
        value: shopifyInput(String(p.value).trim()).slice(0, 300),
      }));

    return {
      sku: normSku,
      // Globally-unique Shopify variant id, captured at ingest. Authoritative
      // key for vendor resolution (shopify_products.id) — two vendors can share
      // a base SKU but never a variant_id.
      variant_id: variantIdStr,
      ...(lineItemId ? { line_item_id: lineItemId } : {}),
      // The Shopify vendor for THIS line, retained at ingest.
      //
      // Without it the input that decided a line's group is kept nowhere: a
      // mis-grouped line could only be diagnosed by re-fetching the order
      // from Shopify, and the Full Order table would have to resolve every
      // row through shopify_products on each render.
      vendor: vendorOf(i),
      quantity: Number(i.quantity ?? 1),
      description: shopifyInput(desc),
      door_style,
      color,
      ...(mods.subs.length > 0 ? { modifications: mods.subs } : {}),
      ...(visibleProps.length > 0 ? { properties: visibleProps } : {}),
      ...(reviewReason ? { needs_review: true, review_reason: reviewReason } : {}),
    };
  });

  const skus = skuItems.map(i => i.sku).filter(Boolean).join(", ");

  const firstDecodedSku = skuItems.find(i => i.sku) ? decodeSku(skuItems.find(i => i.sku)!.sku) : null;
  const decodedDoorStyle = firstDecodedSku?.doorStyle ?? "";
  const decodedColor     = firstDecodedSku?.color     ?? "";

  const orderNumber = String(payload.order_number ?? payload.name ?? "");
  const note = String(payload.note ?? "");
  const notes = note || "";

  const shippingLines = (payload.shipping_lines as Array<Record<string, unknown>>) ?? [];
  const deliveryMethod = shippingLines.length > 0
    ? String(shippingLines[0].title ?? "")
    : "";

  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" });

  // All free-text strings normalized via shopifyInput before return.
  return {
    customerName: shopifyInput(customerName),
    customerEmail: shopifyInput(customerEmail),
    customerPhone: shopifyInput(customerPhone),
    shipTo: shopifyInput(shipTo),
    deliveryMethod: shopifyInput(deliveryMethod),
    detail: shopifyInput(detail),
    skus,
    skuItems,
    skuAnomalies,
    reviewNotes,
    notes: shopifyInput(notes),
    today,
    orderNumber: shopifyInput(orderNumber),
    decodedDoorStyle: shopifyInput(decodedDoorStyle),
    decodedColor: shopifyInput(decodedColor),
    // The customer's agreement to our policies (2026-10-07): lib/consent.
    consent: readConsent(payload.note_attributes),
    // The checkout's IP and browser, as Shopify recorded them (2026-11-03,
    // feature 11): lib/consent's readCheckout. Kept beside the consent.
    checkout: readCheckout(payload),
  };
}

/**
 * The project's consent columns, or NOTHING. ⚠ Spread only when the payload
 * carries consent, so an update without it can never clear what was recorded.
 */
function consentColumns(c: TermsConsent | null): Record<string, string | null> {
  if (!c) return {};
  return {
    terms_agreed: shopifyInput(c.terms_agreed),
    terms_version: c.terms_version === null ? null : shopifyInput(c.terms_version),
    consent_wording: c.consent_wording === null ? null : shopifyInput(c.consent_wording),
    consent_source: c.consent_source === null ? null : shopifyInput(c.consent_source),
    // The fifth, since 2026-10-29 (feature 11): the Refund Policy's date.
    refund_policy_updated: c.refund_policy_updated === null ? null : shopifyInput(c.refund_policy_updated),
  };
}

/**
 * The project's checkout columns (2026-11-03, feature 11), or NOTHING -- and
 * each only when Shopify sent it. ⚠ THE CONSENT'S RULE: an update without them
 * can never clear what was recorded.
 */
function checkoutColumns(c: CheckoutRecord | null): Record<string, string> {
  if (!c) return {};
  return {
    ...(c.checkout_ip ? { checkout_ip: shopifyInput(c.checkout_ip) } : {}),
    ...(c.checkout_user_agent ? { checkout_user_agent: shopifyInput(c.checkout_user_agent) } : {}),
  };
}

/**
 * Numeric, or null when absent. null means UNKNOWN; 0 means actually zero.
 * Free shipping is genuinely zero, so the two must stay distinguishable --
 * that distinction is load-bearing for the metrics work.
 */
function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * The four money figures for a project, from a Shopify order payload.
 *
 * A checkout has ONE total, not one per group -- storing it per group would
 * either double-count revenue on any sum or arbitrarily assign it to the
 * cabinets, so it lives on `projects` alone.
 *
 * SHIPPING IS NOT TOP-LEVEL. subtotal_price, total_tax and total_price are,
 * but shipping is only in total_shipping_price_set.shop_money.amount. Reading
 * payload.total_shipping returns undefined, which writes null, which reads as
 * "unknown" rather than "free shipping".
 */
function projectMoney(payload: Record<string, unknown>) {
  const shipSet = payload.total_shipping_price_set as Record<string, unknown> | undefined;
  const shopMoney = shipSet?.shop_money as Record<string, unknown> | undefined;
  return {
    subtotal_price: numOrNull(payload.subtotal_price),
    total_tax: numOrNull(payload.total_tax),
    total_shipping: numOrNull(shopMoney?.amount),
    total_price: numOrNull(payload.total_price),
  };
}

type BuiltItem = ReturnType<typeof buildOrder>["skuItems"][number];

/**
 * Split decoded lines into their category buckets, carrying each line's
 * payload vendor alongside.
 *
 * `items` is lineItems.map(...) from buildOrder, so index i here IS index i of
 * payloadLines. That alignment is the whole mechanism: it lets a payload
 * vendor classify a line the SKU resolver cannot see.
 */
function groupLinesByCategory(
  items: BuiltItem[],
  payloadLines: Array<Record<string, unknown>>,
): Map<OrderCategory, { items: BuiltItem[]; vendors: string[] }> {
  const out = new Map<OrderCategory, { items: BuiltItem[]; vendors: string[] }>();
  items.forEach((item, i) => {
    const vendor = vendorOf(payloadLines[i]);
    const cat = categoryForVendor(vendor);
    const bucket = out.get(cat) ?? { items: [], vendors: [] };
    bucket.items.push(item);
    bucket.vendors.push(vendor);
    out.set(cat, bucket);
  });
  return out;
}

/**
 * Per-GROUP rollups.
 *
 * buildOrder computes detail / skus / door_style / color / needs_review across
 * the whole order, which is the wrong scope once one checkout becomes several
 * groups: a cabinet group would otherwise be labelled with a hardware line's
 * description. Same derivations, narrowed to one group's items.
 */
function groupFields(items: BuiltItem[]) {
  const names = items.map(i => String(i.description ?? "")).filter(Boolean);
  return {
    skus: items.map(i => i.sku).filter(Boolean).join(", "),
    detail: names.length > 1
      ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` +${names.length - 2} more` : ""}`
      : names[0] ?? "Shopify order",
    doorStyle: items.find(i => i.door_style)?.door_style ?? "",
    color: items.find(i => i.color)?.color ?? "",
    needsReview: items.some(i => i.needs_review),
  };
}

// (2026-10-29) STAFF_LINE_FIELDS and keepStaffLineFields moved to lib/lineFields,
// with Shopify's line item id as the first pass -- one home for what only the
// OMS knows about a line, read by this route, the order route and the run.

/** The numeric Shopify order id of a risk delivery: `order_id`, else its gid. */
function riskOrderId(payload: Record<string, unknown>): string {
  const own = String(payload.order_id ?? "");
  if (/^\d+$/.test(own)) return own;
  return /^gid:\/\/shopify\/Order\/(\d+)$/.exec(String(payload.admin_graphql_api_order_id ?? ""))?.[1] ?? "";
}

/**
 * ⚠ SHOPIFY'S FRAUD VERDICT, ASKED ONCE THE PURCHASE IS SAVED (2026-11-30,
 * item 7b). Shopify's analysis "typically happens immediately", so asking here
 * usually settles it -- and it covers a risk delivery that arrived before the
 * purchase existed. THREE SECONDS IN ALL, of the handler's five: no answer, or
 * a failure, leaves the purchase `unchecked` -- held -- for the risk webhook
 * or the hourly sweep. Nothing here changes what the create answers.
 */
async function askRiskAtCreate(shopifyId: string, projectId: string): Promise<void> {
  const readAt = new Date().toISOString();
  const work = (async (): Promise<{ outcome: string; detail: Record<string, unknown> }> => {
    const answer = (await readRisks([shopifyId], 3_000)).get(shopifyId);
    if (!answer || answer === "gone") return { outcome: "risk_unchecked_at_create", detail: { reason: "Shopify has no such order" } };
    const rec = await recordRisk(shopifyId, answer, readAt);
    return rec.written
      ? { outcome: "risk_recorded", detail: { verdict: rec.now, was: rec.was } }
      : { outcome: "risk_unchecked_at_create", detail: { reason: rec.why } };
  })();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const done = await Promise.race([
      work,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("no answer from Shopify within 3 s")), 3_000); }),
    ]);
    logWebhook(done.outcome, { topic: "orders/create", shopify_id: shopifyId, order_id: projectId, ...done.detail });
  } catch (e) {
    // A read still running carries on and records what it finds; its failure
    // is the sweep's to mend, never an unhandled rejection.
    work.catch(() => {});
    logWebhook("risk_unchecked_at_create", {
      topic: "orders/create", shopify_id: shopifyId, order_id: projectId,
      reason: e instanceof Error ? e.message : String(e),
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * A measuring booking's columns that Shopify's order decides (2026-12-16, item
 * 19), for its row and for an update: never the purchase it belongs to, when it
 * was booked, or what the OMS records about it (measured, cancelled, credit).
 * The visit's phone and address are the booking's own when its lines carry
 * them, else the order's.
 */
function bookingColumns(
  b: BookingRead, payload: Record<string, unknown>,
  who: { customerName: string; customerEmail: string; customerPhone: string; shipTo: string },
) {
  const customerId = String(((payload.customer as Record<string, unknown>) ?? {}).id ?? "").trim();
  return {
    measuring_line_id: b.measuringLineId,
    arrival_line_id: b.arrivalLineId,
    customer_name: who.customerName,
    customer_email: who.customerEmail.toLowerCase(),
    customer_phone: b.phone || who.customerPhone,
    shopify_customer_id: /^\d+$/.test(customerId) ? customerId : null,
    sku: b.sku,
    fee_cents: b.feeCents,
    rooms: b.rooms,
    with_design: b.withDesign,
    appointment_at: b.appointmentAt,
    appointment_label: b.appointmentLabel,
    service_address: b.serviceAddress || who.shipTo,
    properties: b.properties,
    payment_status: payload.financial_status == null ? null : String(payload.financial_status),
  };
}

/**
 * ⚠ MEASURE149 ON AN ORDER: WHICH BOOKING'S CREDIT IT USED (2026-12-16, item 19).
 * The customer's booking, by Shopify's customer id, else by the email; the most
 * recent whose credit is unused, a live one before a cancelled one. Marked used
 * by this order only while unused -- the database's rules refuse a credit given
 * twice, to two orders or to an order and an estimate. Logged whichever way it
 * goes; never fails the order, which is saved by now.
 */
async function tieMeasureCredit(payload: Record<string, unknown>, shopifyId: string, projectId: string, customerEmail: string): Promise<void> {
  type Booking = { id: number; order_ref: string; credit_order_ref: string | null; credit_estimate_number: string | null; cancelled_at: string | null };
  const cols = "id, order_ref, credit_order_ref, credit_estimate_number, cancelled_at";
  const customerId = String(((payload.customer as Record<string, unknown>) ?? {}).id ?? "").trim();
  const email = customerEmail.trim().toLowerCase();
  try {
    let found: Booking[] = [];
    if (/^\d+$/.test(customerId)) {
      const { data, error } = await supabase.from("measuring_bookings").select(cols)
        .eq("shopify_customer_id", customerId).neq("shopify_order_id", shopifyId).order("booked_at", { ascending: false });
      if (error) throw new Error(error.message);
      found = (data ?? []) as Booking[];
    }
    if (found.length === 0 && email) {
      const { data, error } = await supabase.from("measuring_bookings").select(cols)
        .eq("customer_email", email).neq("shopify_order_id", shopifyId).order("booked_at", { ascending: false });
      if (error) throw new Error(error.message);
      found = (data ?? []) as Booking[];
    }
    if (found.length === 0) {
      logWebhook("measure_credit_no_booking", { topic: "orders/create", shopify_id: shopifyId, order_id: projectId });
      return;
    }
    const free = found.filter((b) => !b.credit_order_ref && !b.credit_estimate_number);
    const pick = free.find((b) => !b.cancelled_at) ?? free[0];
    if (!pick) {
      logWebhook("measure_credit_already_used", { topic: "orders/create", shopify_id: shopifyId, order_id: projectId,
        bookings: found.map((b) => `${b.order_ref}: ${b.credit_order_ref ?? b.credit_estimate_number}`) });
      return;
    }
    const now = new Date().toISOString();
    const { data: tied, error: tieErr } = await supabase.from("measuring_bookings")
      .update({ credit_order_id: shopifyId, credit_order_ref: projectId, credit_used_at: now, updated_at: now })
      .eq("id", pick.id).is("credit_order_id", null).is("credit_estimate_number", null).select("id");
    if (tieErr) throw new Error(tieErr.message);
    if (!tied || tied.length === 0) {
      logWebhook("measure_credit_already_used", { topic: "orders/create", shopify_id: shopifyId, order_id: projectId, bookings: [pick.order_ref], raced: true });
      return;
    }
    logWebhook("measure_credit_used", { topic: "orders/create", shopify_id: shopifyId, order_id: projectId, booking: pick.order_ref,
      ...(pick.cancelled_at ? { booking_cancelled: true } : {}) });
  } catch (e) {
    logWebhook("measure_credit_failed", { topic: "orders/create", shopify_id: shopifyId, order_id: projectId,
      reason: e instanceof Error ? e.message : String(e) });
  }
}

export async function POST(req: NextRequest) {
  // Pre-emptively reject oversized payloads (defense in depth — also check
  // Content-Length if present).
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  const rawBody = await req.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  const hmacHeader = req.headers.get("x-shopify-hmac-sha256") ?? "";
  const topic = req.headers.get("x-shopify-topic") ?? "";

  // Returns WHICH secret matched, so a migration in progress is visible in
  // the logs rather than inferred. Never logs the secret itself.
  const verifiedBy = verifyShopifyHmac(rawBody, hmacHeader);
  if (!verifiedBy) {
    // A rejected HMAC and a webhook that never arrived look identical
    // without this line.
    logWebhook("hmac_rejected", { topic, body_bytes: rawBody.length });
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (verifiedBy === "fallback") {
    // Expected DURING the migration. If this is still appearing once the
    // admin-created subscriptions are gone, the fallback has not been
    // removed and step 4 is outstanding.
    logWebhook("verified_by_fallback", { topic });
  }

  let payload: Record<string, unknown>;
  try { payload = JSON.parse(rawBody); }
  catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  // ─── Product updated ────────────────────────────────────────────
  // Keep shopify_products current automatically, between the daily full Syncs.
  //
  // ⚠ SHOPIFY'S OWN ANSWER, NOT THE PAYLOAD (2026-11-04, item 5 part 2). The
  // delivery is only the signal: this product's variants are READ from Shopify
  // over GraphQL, all of them, paged past 250 (lib/shopifyCatalogue's
  // readProduct). The payload is REST-shaped and likely stops at 100 variants,
  // and a retried delivery carries the payload from when the event fired. Then
  // the SAME row as the full Sync (catalogueRows, the one builder), this
  // product's variants Shopify no longer lists marked removed (item 59) -- the
  // website team's pricing app removes finishes across products -- and the
  // colours judged (item 60).
  //
  // ⚠ FIVE SECONDS FOR ALL OF IT (Shopify's limit), so the read has three. A 500
  // ONLY for a failure that can pass: Shopify retries a failed delivery 8 times
  // over 4 hours and removes a subscription whose failures persist (Garrett,
  // 2026-11-04 -- SESSION-HANDOFF-2026-11-03.md §6.3, "Part 2, settled before
  // the build"):
  //   - the read fails or runs out of time: nothing written, product_read_failed, 500;
  //   - Shopify says the product does not exist: its variants marked removed --
  //     reversible: the rows stay for past orders, and the daily Sync restores
  //     one that comes back -- product_gone, 200;
  //   - a product answered with no variants: nothing marked, product_no_variants,
  //     200 -- a resend would answer the same; the daily Sync settles it.
  // Handled here, before the order-id guard, since a product payload is not an order.
  if (topic === "products/update") {
    const productId = String(payload.id ?? "");
    if (!/^\d+$/.test(productId)) {
      return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
    }
    const read = await readProduct(productId);
    if (!read.ok) {
      logWebhook("product_read_failed", { topic, product_id: productId, reason: read.error });
      return NextResponse.json({ error: read.error }, { status: 500 });
    }
    if (read.product === null) {
      const { data: gone, error: goneErr } = await supabase.rpc("shopify_mark_removed", {
        p_seen: [], p_product_id: productId,
      });
      if (goneErr) return NextResponse.json({ error: goneErr.message }, { status: 500 });
      logWebhook("product_gone", { topic, product_id: productId, removed: Number(gone ?? 0) });
      const { error: judgeErr } = await supabase.rpc("sku_judge_discontinued");
      if (judgeErr) console.error(`[webhook] products/update ${productId}: colours not judged: ${judgeErr.message}`);
      return NextResponse.json({ received: true, gone: true, removed: Number(gone ?? 0) });
    }
    if (read.product.variants.length === 0) {
      logWebhook("product_no_variants", { topic, product_id: productId });
      return NextResponse.json({ received: true, skipped: "no_variants" });
    }
    const rows = catalogueRows(read.product, new Date().toISOString());
    const { error } = await supabase
      .from("shopify_products")
      .upsert(rows, { onConflict: "id" });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // ⚠ THIS PRODUCT's variants it no longer lists are marked removed (item
    // 59). Only rows that know this product are touched; the full Sync fills
    // product_id for older ones.
    const { data: marked, error: markErr } = await supabase.rpc("shopify_mark_removed", {
      p_seen: rows.map((r) => String(r.id)), p_product_id: productId,
    });
    if (markErr) return NextResponse.json({ error: markErr.message }, { status: 500 });
    // The colours (item 60). Not fatal: the product is saved, and a failed
    // judgement is redone by the next update or full Sync -- a 500 would only
    // have Shopify resend what is already stored.
    const { error: judgeErr } = await supabase.rpc("sku_judge_discontinued");
    if (judgeErr) console.error(`[webhook] products/update ${productId}: colours not judged: ${judgeErr.message}`);
    return NextResponse.json({ received: true, synced: rows.length, removed: Number(marked ?? 0) });
  }

  // ─── A new fraud assessment (2026-11-30, item 7b) ──────────────────
  // ⚠ ITS PAYLOAD HAS NO `id`: the order is `order_id` (or its gid), so it is
  // handled here, before the order-id check below would answer it 400. The
  // delivery is only the signal, as for products: the verdict is READ FROM
  // SHOPIFY (lib/shopifyRisk), within 3 s of the handler's five, and stored
  // only over an older answer. A failed read or write 500 -- Shopify retries;
  // no purchase yet 200 -- the create's own read, or the hourly sweep, covers
  // it; a purchase from before the deploy is never checked (200).
  if (topic === "orders/risk_assessment_changed") {
    const orderId = riskOrderId(payload);
    if (!orderId) return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
    const readAt = new Date().toISOString();
    let answer;
    try {
      answer = (await readRisks([orderId], 3_000)).get(orderId);
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      logWebhook("risk_read_failed", { topic, shopify_id: orderId, reason });
      return NextResponse.json({ error: reason }, { status: 500 });
    }
    if (!answer || answer === "gone") {
      logWebhook("risk_order_gone", { topic, shopify_id: orderId });
      return NextResponse.json({ received: true, skipped: "order_gone" });
    }
    try {
      const rec = await recordRisk(orderId, answer, readAt);
      if (!rec.written) {
        logWebhook(`risk_${rec.why}`, { topic, shopify_id: orderId, verdict: answer.verdict });
        return NextResponse.json({ received: true, skipped: rec.why });
      }
      logWebhook("risk_recorded", { topic, shopify_id: orderId, order_id: rec.projectId, verdict: rec.now, was: rec.was });
      return NextResponse.json({ received: true, verdict: rec.now });
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      logWebhook("risk_record_failed", { topic, shopify_id: orderId, reason });
      return NextResponse.json({ error: reason }, { status: 500 });
    }
  }

  const shopifyId = String(payload.id ?? "");
  if (!/^\d+$/.test(shopifyId)) {
    return NextResponse.json({ error: "Invalid order id" }, { status: 400 });
  }

  // Whitelist topics — ignore anything else silently to avoid leaking which
  // topics we handle.
  // Shopify delivers order deletion as "orders/delete" (singular). The
  // original set only had "orders/deleted", so a deletion would have been
  // dropped as an unhandled topic. Both are accepted rather than betting on
  // which spelling Shopify uses.
  const ALLOWED_TOPICS = new Set(["orders/create", "orders/updated", "orders/cancelled", "orders/delete", "orders/deleted", "products/update"]);
  if (!ALLOWED_TOPICS.has(topic)) {
    return NextResponse.json({ received: true, skipped: "unhandled_topic" });
  }

  // ─── New order ────────────────────────────────────────────────────────────
  if (topic === "orders/create") {
    // Duplicate check moved from orders.shopify_id to projects.shopify_id.
    // Under grouping a project's groups all share one Shopify order, so
    // `.eq("shopify_id", ...).single()` on `orders` ERRORS on multiple rows
    // rather than picking one -- the first cabinets-plus-hardware checkout
    // would have broken ingest, cancellation and deletion at once.
    const { data: existingProject } = await supabase
      .from("projects").select("id").eq("shopify_id", shopifyId).maybeSingle();
    if (existingProject) {
      logWebhook("duplicate", { shopify_id: shopifyId, existing_id: existingProject.id });
      return NextResponse.json({ received: true, skipped: "duplicate" });
    }

    // Warm the mapping cache before decoding. Degrade, never crash: a failed
    // load leaves skuMapsUnavailable() true and every line is flagged
    // decoder_unavailable, so the order still ingests.
    try { await ensureSkuMaps(); } catch { /* degrade to decoder_unavailable */ }

    // ── A measuring booking (2026-12-16, item 19) ─────────────────────────
    //
    // ⚠ TAKEN OUT BEFORE ANYTHING IS GROUPED. A booking's two lines carry a
    // vendor on no list, so they became a Cabinet order at New. Its lines are
    // kept as the booking (lib/measuring); every other line is ingested as
    // before, and an order that is ONLY a booking has no work order at all.
    const allLines = (payload.line_items as Array<Record<string, unknown>>) ?? [];
    const booking = readBooking(allLines, shopifyInput);
    const workLines = booking ? allLines.filter((l) => !isBookingLine(l)) : allLines;
    const bookingOnly = booking !== null && workLines.length === 0;

    const { customerName, customerEmail, customerPhone, shipTo, deliveryMethod, skuItems, skuAnomalies, reviewNotes, notes, today, orderNumber, consent, checkout } = buildOrder(booking ? { ...payload, line_items: workLines } : payload);
    const projectId = orderNumber ? `SHO-${orderNumber}` : `SHO-${shopifyId.slice(-6)}`;
    // One timestamp for the project and every group, so the New SLA clock --
    // which measures from the order date -- is identical across them.
    const nowIso = new Date().toISOString();

    // ── Group the lines by category ───────────────────────────────────────
    //
    // Read the vendor from the PAYLOAD, never through the SKU resolver. That
    // resolver is keyed entirely on the SKU and JK's sample products carry an
    // empty one, so routing classification through it returned an empty list
    // and silently classified every sample as a standard order on 2026-08-19.
    //
    // skuItems is lineItems.map(...), so index i of one IS index i of the
    // other. That alignment is what lets a payload vendor decide which group
    // owns a line the resolver cannot see.
    // The booking's lines are not among these (2026-12-16): workLines.
    const payloadLines = workLines;
    const grouped = groupLinesByCategory(skuItems, payloadLines);
    const categories = GROUP_ORDER.filter(c => grouped.has(c));
    // An order with no line items still gets a cabinet group. A project with
    // no groups is invisible work -- nothing lists it, nothing can claim it.
    // ⚠ EXCEPT A BOOKING (2026-12-16): it has no work, and the Measuring list
    // is where it is seen.
    if (categories.length === 0 && !bookingOnly) categories.push("order");

    const unknownVendors = Array.from(new Set(
      payloadLines.map(vendorOf).filter(isUnknownVendor)));
    if (unknownVendors.length > 0) {
      // Unknown vendors fall through to the cabinet group ON PURPOSE: the line
      // lands in a queue a human actually works rather than one nobody owns.
      // This log line is what stops that being a silent reclassification, and
      // it is not optional.
      logWebhook("unknown_vendor", {
        order_id: projectId, vendors: unknownVendors.map(v => v || "(blank)"),
      });
    }

    // ── The project ───────────────────────────────────────────────────────
    const { error: projectError } = await supabase.from("projects").insert({
      id: projectId,
      shopify_id: shopifyId,
      name: customerName,
      source: "Shopify",
      ship_to: shipTo,
      customer_phone: customerPhone,
      customer_email: customerEmail,
      payment_status: payload.financial_status ?? null,
      ...projectMoney(payload),
      ...consentColumns(consent),
      ...checkoutColumns(checkout),
      // Held until Shopify's fraud verdict is in (2026-11-30, item 7b):
      // askRiskAtCreate below asks at once.
      // ⚠ NOT A BOOKING (2026-12-16, item 19): nothing is produced from it, so
      // nothing waits on the verdict -- never checked, as a purchase from before
      // 7b, and the hourly sweep passes it by.
      risk_recommendation: bookingOnly ? null : "unchecked",
      ...(bookingOnly ? { kind: "measuring" } : {}),
      created_at: nowIso,
      updated_at: nowIso,
    });
    // An order arriving WITHOUT consent is logged, not refused: the order is
    // real either way, and the OMS flags it for staff (lib/consent). The log is
    // how a website that stopped sending it gets noticed.
    if (!projectError && !consent) logWebhook("no_terms_consent", { order_id: projectId, shopify_id: shopifyId });

    if (projectError) {
      // 23505 is the unique index on projects.shopify_id: two concurrent
      // deliveries of the same order both passed the check above and one lost.
      // Treat the loser as a duplicate rather than a failure -- previously
      // this race left one delivery hitting the primary key and returning 500.
      if ((projectError as { code?: string }).code === "23505") {
        logWebhook("duplicate", { shopify_id: shopifyId, existing_id: projectId });
        return NextResponse.json({ received: true, skipped: "duplicate" });
      }
      logWebhook("insert_failed", {
        order_id: projectId, shopify_id: shopifyId,
        scope: "project", reason: projectError.message,
      });
      return NextResponse.json({ error: projectError.message }, { status: 500 });
    }

    // ── The booking (2026-12-16, item 19) ─────────────────────────────────
    // An upsert on the Shopify order: a delivery retried after a failure below
    // finds the row and points it at this purchase. A failure here takes the
    // purchase with it and answers 500, so Shopify retries the whole order.
    if (booking) {
      const placed = Date.parse(String(payload.created_at ?? ""));
      const { error: bookingErr } = await supabase.from("measuring_bookings").upsert({
        shopify_order_id: shopifyId,
        project_id: projectId,
        order_ref: projectId,
        booked_at: Number.isFinite(placed) ? new Date(placed).toISOString() : nowIso,
        ...bookingColumns(booking, payload, { customerName, customerEmail, customerPhone, shipTo }),
        updated_at: nowIso,
      }, { onConflict: "shopify_order_id" });
      if (bookingErr) {
        logWebhook("insert_failed", { order_id: projectId, shopify_id: shopifyId, scope: "booking", reason: bookingErr.message });
        await supabase.from("projects").delete().eq("id", projectId);
        return NextResponse.json({ error: bookingErr.message }, { status: 500 });
      }
      logWebhook("booking_recorded", {
        order_id: projectId, shopify_id: shopifyId, sku: booking.sku || null,
        appointment_at: booking.appointmentAt, only: bookingOnly,
      });
      // ⚠ A BOOKING AND NOTHING ELSE ENDS HERE: no group, no trail, no fraud
      // hold. Shopify is answered as for any order.
      if (bookingOnly) {
        logWebhook("ingested", { order_id: projectId, shopify_id: shopifyId, groups: [], lines: 0, booking: "only" });
        return NextResponse.json({ received: true });
      }
    }

    // ── One group per category present ────────────────────────────────────
    const groupRows = categories.map((cat, idx) => {
      const bucket = grouped.get(cat) ?? { items: [], vendors: [] };
      const f = groupFields(bucket.items);
      return {
        id: `${projectId}${GROUP_SUFFIX[cat]}`,
        project_id: projectId,
        type: cat,
        name: customerName,
        source: "Shopify",
        detail: f.detail,
        stage: FIRST_STAGE_BY_CATEGORY[cat],
        // No team member at ingest -- the group is unclaimed until someone
        // clicks Claim, and each group is claimed separately.
        member: "",
        date: today,
        sku: f.skus || "\u2014",
        notes,
        archived: false,
        // Exactly ONE group carries the denormalised shopify_id, so
        // `orders.shopify_id` still identifies one row per Shopify order --
        // the invariant the hourly webhook-health reconciliation reads. It
        // stops being needed when that check is repointed at projects.
        shopify_id: idx === 0 ? shopifyId : null,
        sku_items: bucket.items,
        needs_review: f.needsReview,
        door_style: f.doorStyle,
        color: f.color,
        delivery_window: "",
        delivery_notes: "",
        vendor: bucket.vendors.find(Boolean) ?? "",
        ship_to: shipTo,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_method: deliveryMethod,
        // ⚠ NO payment_status (2026-09-16). A Shopify group's payment lives on
        // its project, inserted above; orders_payment_standalone_only rejects
        // it here, and a rejected group insert takes the whole checkout with it.
        created_at: nowIso,
        stage_entered_at: nowIso,
      };
    });

    const { error } = await supabase.from("orders").insert(groupRows);

    if (error) {
      // The type CHECK constraint rejected samples and custom orders for
      // three weeks without a single log line. Never again.
      logWebhook("insert_failed", {
        order_id: projectId, shopify_id: shopifyId,
        groups: categories, reason: error.message,
      });
      // Leave no orphan: a project with no groups is invisible work, and
      // nothing would ever retry it. Its booking too (2026-12-16), which no
      // credit can have reached yet: the retry writes it again.
      if (booking) {
        await supabase.from("measuring_bookings").delete().eq("shopify_order_id", shopifyId)
          .is("credit_order_id", null).is("credit_estimate_number", null);
      }
      await supabase.from("projects").delete().eq("id", projectId);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logWebhook("ingested", {
      order_id: projectId, shopify_id: shopifyId,
      groups: categories, lines: skuItems.length,
      vendors: Array.from(new Set(payloadLines.map(vendorOf))),
      ...(booking ? { booking: "with_work" } : {}),
    });

    for (const cat of categories) {
      await supabase.from("order_activity").insert({
        order_id: `${projectId}${GROUP_SUFFIX[cat]}`,
        // Name the grouping in the trail. A silent classification is the kind
        // of thing nobody can reconstruct later.
        text: `Order received from Shopify${orderNumber ? ` (#${orderNumber})` : ""}`
          + (categories.length > 1
              ? ` \u00b7 ${cat} group (${categories.length} groups in this order)`
              : "")
          + (cat === "sample" ? " \u00b7 our own stock" : ""),
        time: today,
      });
    }

    // SKU anomalies and review notes are cabinet concerns -- sample and
    // hardware lines carry nothing decodable -- so they land on the cabinet
    // group, falling back to the first group for an order that has none.
    const noteTarget = `${projectId}${GROUP_SUFFIX[categories.includes("order") ? "order" : categories[0]]}`;

    // Surface any rejected _sku in the trail. The stored SKU is already the
    // rebuilt, authoritative one -- this makes the discrepancy visible rather
    // than silently corrected.
    for (const a of skuAnomalies) {
      await supabase.from("order_activity").insert({
        order_id: noteTarget,
        text: skuMismatchNote(a),
        time: today,
      });
    }
    for (const text of reviewNotes) {
      await supabase.from("order_activity").insert({
        order_id: noteTarget,
        text,
        time: today,
      });
    }

    // The measuring credit, when the order used its code (2026-12-16, item 19).
    if (usedMeasureCredit(payload)) await tieMeasureCredit(payload, shopifyId, projectId, customerEmail);

    // Shopify's fraud verdict, once everything above is saved (2026-11-30).
    await askRiskAtCreate(shopifyId, projectId);
  }

  // ─── Order updated ────────────────────────────────────────────────────────
  if (topic === "orders/updated") {
    if (payload.cancelled_at) return NextResponse.json({ received: true, skipped: "cancelled" });

    // ⚠ EVERY READ AND WRITE ON THIS PATH IS CHECKED (item 63). They were not:
    // a failed read or write still answered Shopify "received", so nothing
    // retried it and nothing recorded it -- the webhook_events table exists
    // because of exactly this ("six unchecked .delete() calls and an
    // unconditional success log"). A failure now logs update_failed and answers
    // 500, and Shopify retries; repeating this update is safe.
    const { data: project, error: projectReadErr } = await supabase
      .from("projects").select("id").eq("shopify_id", shopifyId).maybeSingle();
    if (projectReadErr) {
      logWebhook("update_failed", { topic, shopify_id: shopifyId, scope: "project_read", reason: projectReadErr.message });
      return NextResponse.json({ error: projectReadErr.message }, { status: 500 });
    }

    if (project) {
      const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Phoenix" });
      try { await ensureSkuMaps(); } catch { /* degrade to decoder_unavailable */ }
      // A booking's lines are its own, as at create (2026-12-16, item 19): the
      // groups are matched against the rest.
      // ⚠ ONLY FOR A BOOKING THIS OMS KEPT. A booking ingested before the deploy
      // is a Cabinet order holding both lines; taking them out here would match
      // that group against no lines and empty it. Its row says which.
      const allLines = (payload.line_items as Array<Record<string, unknown>>) ?? [];
      const bookingRead = readBooking(allLines, shopifyInput);
      let booking: BookingRead | null = null;
      if (bookingRead) {
        const { data: kept, error: keptErr } = await supabase
          .from("measuring_bookings").select("id").eq("shopify_order_id", shopifyId).maybeSingle();
        if (keptErr) {
          logWebhook("update_failed", { topic, shopify_id: shopifyId, order_id: project.id, scope: "booking_read", reason: keptErr.message });
          return NextResponse.json({ error: keptErr.message }, { status: 500 });
        }
        if (kept) booking = bookingRead;
      }
      const workLines = booking ? allLines.filter((l) => !isBookingLine(l)) : allLines;
      const { customerName, skuItems, skuAnomalies, reviewNotes, notes, shipTo, customerPhone, customerEmail, deliveryMethod, consent, checkout } = buildOrder(booking ? { ...payload, line_items: workLines } : payload);
      const payloadLines = workLines;
      const grouped = groupLinesByCategory(skuItems, payloadLines);

      // Project-level: money and payment status. Refreshing these is what
      // stops a later refund leaving a stale total inflating the month
      // forever, and -- since 2026-09-16 -- what the payment hold reads: the
      // hold, its acknowledgement, the refund banner and the
      // production-complete cron all resolve through the project
      // (paymentRecordOf in lib/data). The groups carry no copy:
      // orders_payment_standalone_only forbids one.
      const { error: projectUpdateErr } = await supabase.from("projects").update({
        ship_to: shipTo,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        payment_status: payload.financial_status ?? null,
        ...projectMoney(payload),
        // Added later -- say through "Additional details" -- it lands here.
        // Absent, nothing is written: recorded consent is never cleared.
        ...consentColumns(consent),
        // The checkout's IP and browser, by the same rule (2026-11-03).
        ...checkoutColumns(checkout),
        updated_at: new Date().toISOString(),
      }).eq("id", project.id);
      // The payment status the refund hold and the production cron read.
      if (projectUpdateErr) {
        logWebhook("update_failed", { topic, shopify_id: shopifyId, order_id: project.id, scope: "project", reason: projectUpdateErr.message });
        return NextResponse.json({ error: projectUpdateErr.message }, { status: 500 });
      }

      // ⚠ ITS BOOKING KEPT CURRENT (2026-12-16, item 19): the payment, the
      // customer, an appointment moved by an order edit -- the row read above.
      if (booking) {
        const { error: bookingErr } = await supabase.from("measuring_bookings").update({
          ...bookingColumns(booking, payload, { customerName, customerEmail, customerPhone, shipTo }),
          updated_at: new Date().toISOString(),
        }).eq("shopify_order_id", shopifyId);
        if (bookingErr) {
          logWebhook("update_failed", { topic, shopify_id: shopifyId, order_id: project.id, scope: "booking", reason: bookingErr.message });
          return NextResponse.json({ error: bookingErr.message }, { status: 500 });
        }
      }

      const { data: groups, error: groupsReadErr } = await supabase
        .from("orders")
        // ⚠ tracking_number and carrier are SELECTED because the fulfilment
        // path below compares against them. Without the stored value it cannot
        // tell "Shopify is telling us something new" from "Shopify is
        // re-sending what we already have". sku_items, so what only the OMS
        // knows about each line is carried over (item 63).
        .select("id, type, stage, tracking_number, carrier, sku_items")
        .eq("project_id", project.id);
      if (groupsReadErr) {
        logWebhook("update_failed", { topic, shopify_id: shopifyId, order_id: project.id, scope: "groups_read", reason: groupsReadErr.message });
        return NextResponse.json({ error: groupsReadErr.message }, { status: 500 });
      }
      const groupRows = groups ?? [];

      const fulfillments = (payload.fulfillments as Array<Record<string, unknown>>) ?? [];

      /**
       * The categories a fulfilment covers.
       *
       * ⚠ NOT A SECOND MATCHER. categoryForVendor is the one implementation of
       * "which group does this line belong to", and a fulfilment's line_items
       * carry the same vendor strings the order's do -- so this asks the
       * question that is already answered, of a subset of the same lines.
       */
      const fulfilmentCategories = (fl: Record<string, unknown>): Set<OrderCategory> => {
        const items = (fl.line_items as Array<Record<string, unknown>> | undefined) ?? [];
        const cats = new Set<OrderCategory>();
        // A kept booking's lines belong to no group (2026-12-16, item 19).
        for (const li of items) if (!(booking && isBookingLine(li))) cats.add(categoryForVendor(vendorOf(li)));
        return cats;
      };

      /**
       * The fulfilment covering this category that carries a tracking number.
       *
       * ⚠ THIS REPLACES `fulfillment_status === "fulfilled"`, which was an
       * ORDER-LEVEL test applied to a per-group fact -- and therefore wrong on
       * the exact shape the project model exists for. Cabinets go by freight
       * and are never fulfilled in Shopify, so a cabinets-plus-samples checkout
       * sits at "partial" forever and the whole block was skipped: the sample
       * label was bought, Shopify held the number, and nothing pulled it.
       * Single-category orders worked, which is why it looked fine.
       *
       * ⚠ It also replaces `fulfillments[0]`, which handed the first
       * fulfilment's number to EVERY group -- samples posted Monday and
       * hardware dispatched Thursday would both have shown Monday's parcel.
       *
       * The LAST match wins, so a re-shipment supersedes the one before it.
       * That reads Shopify's array order as chronological, which is what it
       * does and is not a documented guarantee.
       */
      const fulfilmentFor = (cat: OrderCategory): Record<string, unknown> | null => {
        let found: Record<string, unknown> | null = null;
        for (const fl of fulfillments) {
          if (!shopifyInput(fl.tracking_number)) continue;
          if (!fulfilmentCategories(fl).has(cat)) continue;
          found = fl;
        }
        return found;
      };

      // GROUPS ARE NEVER CREATED OR DESTROYED HERE. A group may already be
      // claimed, carry attachments and hold activity; deleting it because a
      // line moved is destructive and unrecoverable. If the lines now imply a
      // category with no group, say so and leave it for a human -- the
      // tempting implementation is the symmetric one.
      const present = new Set(groupRows.map(g => String(g.type)));
      const implied = GROUP_ORDER.filter(c => grouped.has(c) && !present.has(c));
      if (implied.length > 0) {
        logWebhook("group_missing", { order_id: project.id, implied });
      }

      for (const g of groupRows) {
        const cat = String(g.type) as OrderCategory;
        const bucket = grouped.get(cat) ?? { items: [], vendors: [] };
        const f = groupFields(bucket.items);
        const updates: Record<string, unknown> = {
          detail: f.detail,
          sku: f.skus || "\u2014",
          notes,
          sku_items: keepStaffLineFields(bucket.items, g.sku_items),
          needs_review: f.needsReview,
          ship_to: shipTo,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          delivery_method: deliveryMethod,
          // ⚠ NO payment_status (2026-09-16). It lives on the project, updated
          // above, and orders_payment_standalone_only rejects it on a group --
          // one field here would fail this whole update, notes and SKUs and
          // all, with nothing checking the error.
        };

        // A fulfilment is authoritative only for what WE ship. Samples ship
        // from JK's own stock, so a fulfilment IS us shipping. Cabinets are
        // drop-ship by freight: the manufacturer's partner delivers, Shopify
        // never sees that shipment, and calling it "Delivered" is untrue --
        // which is also why the signed-receipt gate exists. Whether hardware
        // tracking reaches Shopify at all is undecided; see
        // fulfilmentIsAuthoritative.
        let replacedTracking = "";
        const fl = fulfilmentIsAuthoritative(cat) ? fulfilmentFor(cat) : null;
        if (fl) {
          const num = shopifyInput(fl.tracking_number);
          const carrier = shopifyInput(fl.tracking_company);
          const existingNum = String(g.tracking_number ?? "").trim();

          // ⚠ WRITE ONLY WHAT CHANGED. This wrote the number unconditionally,
          // and orders/updated fires on payment changes, edits and refunds --
          // not just shipping. So a number corrected by hand was reverted by
          // the next unrelated Shopify event, silently, since the row only
          // recorded a STAGE change and there was none.
          if (num !== existingNum) {
            updates.tracking_number = num;
            updates.carrier = carrier;
            // Remember what was displaced so the overwrite gets recorded
            // rather than done quietly.
            if (existingNum) replacedTracking = existingNum;
          } else if (carrier && carrier !== String(g.carrier ?? "").trim()) {
            updates.carrier = carrier;
          }

          // ⚠ THE TRACKING NUMBER MOVES THE STAGE, not the fulfilment event.
          //
          // fulfilmentFor only returns a fulfilment that CARRIES a number, so
          // reaching here IS the evidence. This used to decide the stage
          // separately from the tracking, so a fulfilment with no number still
          // advanced the group -- claiming a dispatch it had no evidence of,
          // through a second implementation of the rule the modal uses.
          const target = fulfilmentTargetStage(cat);
          if (target && g.stage !== target) updates.stage = target;
        }

        const { error: groupUpdateErr } = await supabase.from("orders").update(updates).eq("id", g.id);
        if (groupUpdateErr) {
          logWebhook("update_failed", { topic, shopify_id: shopifyId, order_id: g.id, scope: "group", reason: groupUpdateErr.message });
          return NextResponse.json({ error: groupUpdateErr.message }, { status: 500 });
        }

        // ⚠ THE GROUP THAT MOVED GETS THE ROW.
        //
        // The only note this handler writes is "Order updated in Shopify", and
        // it goes on the CABINET group -- so a samples or hardware group could
        // advance to Shipped while its own timeline said nothing and a generic
        // line landed on a different group's trail.
        //
        // Same absence the PATCH route had on the other door. One rule, two
        // doors, and neither was recording it.
        //
        // ⚠ THREE CASES, because a fulfilment can change the tracking WITHOUT
        // changing the stage -- a re-shipment on a group already at Shipped.
        // An overwrite nothing records is the failure this trail exists to
        // close. Each case fires only on a real change, so the repeated
        // orders/updated deliveries that follow write nothing.
        const finalNum = String(updates.tracking_number ?? g.tracking_number ?? "");
        const finalCarrier = String(updates.carrier ?? g.carrier ?? "");
        const carrierLabel = finalCarrier ? ` (${finalCarrier})` : "";
        let fulfilmentNote = "";
        if (typeof updates.stage === "string") {
          fulfilmentNote = `Shopify fulfilment carried tracking ${finalNum}${carrierLabel}`
            + ` — moved to "${updates.stage}" automatically`;
        } else if (replacedTracking) {
          fulfilmentNote = `Shopify fulfilment replaced tracking ${replacedTracking}`
            + ` with ${finalNum}${carrierLabel} — stage unchanged`;
        } else if (updates.tracking_number !== undefined) {
          fulfilmentNote = `Shopify fulfilment recorded tracking ${finalNum}${carrierLabel}`;
        }
        if (fulfilmentNote) {
          await supabase.from("order_activity").insert({
            order_id: g.id, text: fulfilmentNote, time: today,
          });
        }
      }

      // ⚠ PER FULFILMENT, not per order status -- same reason as above. The
      // old test asked whether the WHOLE order was fulfilled, which a
      // cabinets-plus-samples checkout never is, so the one signal worth having
      // was recorded only on single-category orders.
      // ⚠ THE OMS MAKES CABINET FULFILMENTS NOW (2026-11-02, feature 9 phase 1):
      // the daily run marks each vendor's lines fulfilled on its ship date, so
      // Shopify sends its shipping confirmation -- and each one arrives back here.
      // It is recognised by its Shopify fulfilment id in the run's record and
      // logged as the OMS's own; any other cabinet fulfilment (made by hand in
      // Shopify, or by a vendor) is logged as before. Neither moves a stage:
      // cabinet stages are the OMS's (fulfilmentIsAuthoritative). If the record
      // cannot be read, the old outcome stands, marked unchecked.
      const dropShipFls = fulfillments.filter(fl =>
        [...fulfilmentCategories(fl)].some(c => !fulfilmentIsAuthoritative(c)));
      const flGid = (fl: Record<string, unknown>) =>
        String(fl.admin_graphql_api_id ?? (fl.id != null ? `gid://shopify/Fulfillment/${fl.id}` : ""));
      let omsMade: Set<string> | null = new Set();
      if (dropShipFls.length > 0) {
        const { data: made, error: madeErr } = await supabase.from("shopify_fulfilments")
          .select("shopify_fulfillment_id").in("shopify_fulfillment_id", dropShipFls.map(flGid).filter(Boolean));
        omsMade = madeErr ? null : new Set((made ?? []).map((r: { shopify_fulfillment_id: string }) => r.shopify_fulfillment_id));
      }
      for (const fl of dropShipFls) {
        const dropShip = [...fulfilmentCategories(fl)].filter(c => !fulfilmentIsAuthoritative(c));
        if (omsMade?.has(flGid(fl))) {
          logWebhook("fulfilment_by_oms", { order_id: project.id, fulfillment: flGid(fl), categories: dropShip.join(",") });
          continue;
        }
        logWebhook("fulfilment_not_applied", {
          order_id: project.id, reason: "drop_ship_vendor",
          categories: dropShip.join(","),
          carrier: String(fl.tracking_company ?? ""),
          ...(omsMade === null && { oms_record: "unchecked" }),
        });
      }

      // Notes go on the cabinet group, or the first group without one. One
      // note per EVENT, not per group: orders/updated fires repeatedly and
      // multiplying that by the group count would bury the trail.
      const noteTarget = groupRows.find(g => g.type === "order")?.id ?? groupRows[0]?.id;
      if (noteTarget) {
        await supabase.from("order_activity").insert({
          order_id: noteTarget,
          text: "Order updated in Shopify",
          time: today,
        });

        // orders/updated fires repeatedly (payment, fulfillment, edits), and a
        // forged _sku persists across them -- so dedupe against notes already
        // on the trail instead of appending the same warning every time.
        if (skuAnomalies.length > 0) {
          const { data: priorNotes } = await supabase
            .from("order_activity")
            .select("text")
            .eq("order_id", noteTarget)
            .like("text", "SKU mismatch on %");
          const seen = new Set((priorNotes ?? []).map((n: { text: string }) => n.text));
          for (const a of skuAnomalies) {
            const text = skuMismatchNote(a);
            if (seen.has(text)) continue;
            await supabase.from("order_activity").insert({
              order_id: noteTarget,
              text,
              time: today,
            });
          }
        }

        // Needs-review notes -- same dedupe discipline as the mismatch notes
        // above, so repeat orders/updated events don't re-append the same flag.
        if (reviewNotes.length > 0) {
          const { data: priorReview } = await supabase
            .from("order_activity")
            .select("text")
            .eq("order_id", noteTarget)
            .like("text", "Needs review on %");
          const seenReview = new Set((priorReview ?? []).map((n: { text: string }) => n.text));
          for (const text of reviewNotes) {
            if (seenReview.has(text)) continue;
            await supabase.from("order_activity").insert({
              order_id: noteTarget,
              text,
              time: today,
            });
          }
        }
      }
    }
  }

  // ─── Order cancelled ──────────────────────────────────────────────────────
  if (topic === "orders/cancelled" || topic === "orders/delete" || topic === "orders/deleted") {
    // ⚠ THE REMOVAL IS lib/shopifyRemoval (2026-10-19): moved there so the
    // hourly reconciler in webhook-health removes a purchase whose webhook was
    // lost exactly as this does. It decides and logs; this answers Shopify.
    const removal = await removeShopifyPurchase(shopifyId, topic);
    if (removal.outcome === "no_project") {
      return NextResponse.json({ received: true, skipped: "no_matching_project" });
    }
    // Kept for its warranty claims, marked and archived (2026-10-19). 200:
    // retrying cannot change a claim, and the purchase is where it should be.
    if (removal.outcome === "kept") {
      return NextResponse.json({
        received: true,
        skipped: "kept_for_claims",
        blocked_by: removal.blockedBy,
      });
    }
    // A 5xx IS correct here: these failures are retryable, unlike the claim.
    if (removal.outcome === "failed") {
      return NextResponse.json(
        { error: "delete_failed", table: removal.table, message: removal.message },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ received: true });
}
