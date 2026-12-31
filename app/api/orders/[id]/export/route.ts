import { NextRequest, NextResponse } from "next/server";
import { BRAND } from "@/lib/brand";
import { BRAND_LOGO } from "@/lib/brandLogo";
import { requireAuth, escapeHtml, rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { groupSkuItemsByStyle, decodeSku, doorStyleNameToCode, colorNameToCode } from "@/lib/skuDecoder";
import { lookupVendorsForSkus } from "@/lib/vendorLookup";
import type { SkuItem } from "@/lib/skuDecoder";
import { poReference, displayOrderNumber, purchaseHoldOf } from "@/lib/data";
import { purchaseOf } from "@/lib/archived";
import { orderDate } from "@/lib/dates";
import { latestAckByVendor } from "@/lib/acknowledgments";
import { customerIssues, ackIssues, ackNotesFor, keyedByName as keyedBy } from "@/lib/orderIssues";
import { reviewReasonWords } from "@/lib/reviewReasons";
import { compareVendorNames } from "@/lib/vendorOrder";

// Short alias since this file does a lot of escaping
const h = escapeHtml;
// Post-sanitize-refactor, every text column stores raw characters. Render
// is just "escape for HTML output." (Historically this composed with a
// decodeHtmlEntities call to undo legacy entity-encoded rows; the v11
// backfill removed those, and the Shopify webhook now decodes at ingress.)
const text = (s: unknown) => h(String(s ?? ""));

// The logo, inline (2026-12-31, the rebrand; it was the JK mark) -- and under it the
// legal name, which manufacturers' accounts are in (Garrett, R5). Inline SVG needs
// nothing from the page's content-security policy, which allows no external images.
const LOGO_SVG = `<svg class="logo" role="img" aria-label="${escapeHtml(BRAND.name)}" xmlns="http://www.w3.org/2000/svg" viewBox="${BRAND_LOGO.viewBox}">${BRAND_LOGO.items.map((i) => `<g transform="${i.t}"><path fill="${i.f}" d="${i.d}"/></g>`).join("")}</svg>`;

// Per-line review flags (Step 3/4) live in the sku_items JSONB, and SkuItem
// carries them -- needs_review, review_reason, modifications: skuDecoder's is
// lib/data's full type, re-exported. Read through it, no cast, so a renamed
// field fails the typecheck (item 9, 2026-11-10; this said that type had no
// review fields, and read them through casts).
//
// The words are lib/reviewReasons', the one map the screen reads too
// (2026-11-23, item 6): this copy lacked missing_mod_value, so the PDF sent to
// the manufacturer said "review" where it should name what is missing.
const reviewLabel = (reason: string | null | undefined): string =>
  reviewReasonWords(reason)?.label ?? "review";

/**
 * A line's door style and colour WITH THEIR CODES, under its SKU (Garrett,
 * 2026-10-07): Waypoint orders by the codes -- Shaker is "410F", Painted Harbor
 * "PH" -- so every line carries them, not only its style band. Decoded from the
 * SKU when it embeds them (W939-410F-PH); otherwise the names stored at ingest
 * (door_style, color -- a configurator line) are turned back into codes. A name
 * with no code says so, in amber: the vendor cannot order it as it stands.
 */
function styleCodes(item: SkuItem): string {
  const d = decodeSku(item.sku);
  const doorStyle = d?.doorStyle || item.door_style || "";
  const color = d?.color || item.color || "";
  if (!doorStyle && !color) return "";
  const doorCode = d?.doorCode || (doorStyle ? doorStyleNameToCode()[doorStyle] : "") || "";
  const colorCode = d?.colorCode || (color ? colorNameToCode()[color] : "") || "";
  const part = (name: string, code: string) => !name ? ""
    : `${text(name)} ${code ? `<span class="sub-code">"${h(code)}"</span>` : `<span class="no-code">no code</span>`}`;
  return `<span class="code-sub">${[part(doorStyle, doorCode), part(color, colorCode)].filter(Boolean).join(" \u00b7 ")}</span>`;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  // PDF generation is more expensive than regular reads — vendor lookup
  // hits shopify_products, full SKU decode runs per line item, and we may
  // render the whole acknowledgment template. Cap at 20/min to prevent
  // accidental loops or scripted abuse.
  const limited = await rateLimitOr429(req, 20, 60_000, "orders:export");
  if (limited) return limited;
  const { id } = await params;

  // Optional ?vendor= filter. When present, render only the line items for
  // that vendor; otherwise render the combined PDF as before. Unmapped SKUs
  // (no vendor in shopify_products and no order.vendor fallback) appear as
  // warning rows on every per-vendor PDF.
  const { searchParams } = new URL(req.url);
  const rawVendorParam = searchParams.get("vendor");
  const vendorFilter = rawVendorParam && rawVendorParam.length < 200
    ? rawVendorParam.trim()
    : null;

  // Fetch order
  const { data: order, error } = await supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !order) {
    return new NextResponse("Order not found", { status: 404 });
  }

  // ⚠ THE VENDOR PDF WAITS ON A HOLD (2026-11-30, item 7b; Garrett: one rule
  // for both holds). Pulling this page is how an order is placed with the
  // manufacturer -- production starts HERE, at New, before any stage moves --
  // so a purchase on refund or fraud hold gets the hold's sentence instead,
  // 409, until somebody acknowledges the hold on the order. A purchase that
  // cannot be read refuses too (purchaseOf), rather than print an order that
  // may be held.
  // Said as text, as the hold is: this page opens in a tab of its own.
  const plain = (text: string, status: number) =>
    new NextResponse(text, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  const purchase = await purchaseOf(order);
  if (purchase instanceof NextResponse) {
    return plain("Could not read the purchase this order belongs to, so its vendor PDF was not made. Try again.", 500);
  }
  const hold = purchaseHoldOf(order.project_id ? purchase : order);
  if (hold) return plain(`${hold.label}. Its vendor PDF is held until someone acknowledges the hold on the order.`, 409);

  // ── Keyed By: prefer claimed_by / entered_by (the live ownership
  //    source the UI uses), fall back to the legacy `member` initials
  //    only when neither is set. Older orders may have a stale "GB"
  //    default in `member` from before the webhook fix; we still want
  //    the PDF to reflect the actual current owner.
  // ⚠ A NAME, NEVER AN ID (2026-10-07). claimed_by holds a team_members.id,
  // and this printed it as "Keyed By" on every claimed order's PDF.
  let claimerName: string | null = null;
  if (!order.entered_by && order.claimed_by) {
    const { data: claimer } = await supabase
      .from("team_members").select("name").eq("id", order.claimed_by).maybeSingle();
    claimerName = (claimer?.name as string | undefined) ?? null;
  }
  let keyedByName = keyedBy(order, () => claimerName) || "—";
  if (keyedByName === "—" && order.member) {
    const { data: teamMember } = await supabase
      .from("team_members")
      .select("name")
      .eq("initials", order.member)
      .single();
    keyedByName = teamMember?.name ?? order.member ?? "—";
  }

  // ── Vendor mapping for every SKU on the order ────────────────────────────
  const allSkuItems: SkuItem[] = Array.isArray(order.sku_items) ? order.sku_items : [];
  const vendorLookup = await lookupVendorsForSkus(allSkuItems, order.vendor);

  // The "Vendor" field on the order header. For a vendor-filtered export it's
  // the filtered vendor; otherwise fall back to the legacy logic (first SKU's
  // vendor, then order.vendor).
  let headerVendor = "";
  if (vendorFilter) {
    headerVendor = vendorFilter;
  } else if (order.vendor) {
    headerVendor = order.vendor;
  } else if (vendorLookup.uniqueVendors.length === 1) {
    // Single-vendor order — use that vendor in the header even without a filter
    headerVendor = vendorLookup.uniqueVendors[0];
  } else if (vendorLookup.uniqueVendors.length > 1) {
    headerVendor = vendorLookup.uniqueVendors.join(", ");
  }

  // The vendor's acknowledgment, reconciled against the order (2026-10-07): the
  // latest per vendor this PDF covers. Each line that differs is told on its
  // line, as on the order modal's Full Order tab -- lib/orderIssues, one copy.
  const ack = ackIssues(await latestAckByVendor(
    order.id, vendorFilter ? [vendorFilter] : vendorLookup.uniqueVendors, order), order);

  // If the filter is set but doesn't match any vendor on this order, 404.
  // Defensive — protects against a stale UI sending a vendor that no longer
  // has line items.
  if (vendorFilter && !vendorLookup.uniqueVendors.includes(vendorFilter)) {
    return new NextResponse(
      `No line items for vendor "${vendorFilter}" on this order`,
      { status: 404 }
    );
  }

  // ── Field mappings (raw — escaping happens at interpolation site) ────────
  const customerName        = order.name            || "";
  const shipToAddress       = order.ship_to         || "";
  const customerPhone       = order.customer_phone  || "";
  const customerEmail       = order.customer_email  || "";
  const specialInstructions = order.notes           || "";
  const internalNotes       = order.internal_notes  || "";
  const deliveryMethod      = order.delivery_method || "";
  // Battles-SHO-1049. Derived here rather than inline in the template so
  // the header, the PO row and the filename cannot drift apart.
  const poRef               = poReference(order);
  const orderNumber         = displayOrderNumber(order);
  // NO `|| order.id` FALLBACK. Ingest denormalises shopify_id onto the
  // first group only, so a hardware or sample group would otherwise print
  // its group handle in a field labelled "Shopify Id" -- a plausible-looking
  // wrong number is worse than an em dash. Falls back to the project id,
  // which at least identifies the right purchase.
  const shopifyId           = order.shopify_id      || orderNumber || "—";
  const status              = order.stage           || "—";
  // MM/DD/YYYY from created_at, as in the OMS (Garrett, 2026-10-19): it read
  // "Oct 15", with no year, on a document that leaves the company.
  const orderedOn           = orderDate(order)      || "—";

  // ⚠ ORDER ISSUES (Garrett, 2026-10-07): what a vendor cannot ship to, reach
  // or file without -- amber in its card and listed in the banner. The checks
  // live in lib/orderIssues, shared with the order modal.
  const issue = customerIssues(order);
  const orderIssues = Object.values(issue).filter(Boolean);
  // A card cell, amber when its value has an issue; "Missing" when it is empty.
  const flag = (bad: string) => (bad ? " issue" : "");
  const shown = (value: unknown) => String(value ?? "").trim() ? text(value) : `<span class="missing">Missing</span>`;

  // ── Filter line items by vendor ──────────────────────────────────────────
  // For a per-vendor PDF: include items that belong to this vendor PLUS any
  // unassigned items (per the spec — they appear on every per-vendor PDF as
  // warning rows so they're easy to spot).
  // For the combined PDF: include everything.
  let filteredSkuItems: SkuItem[];
  const unassignedItems: SkuItem[] = [];

  if (vendorFilter) {
    filteredSkuItems = [];
    for (const item of allSkuItems) {
      if (!item.sku) continue;
      const v = vendorLookup.vendorBySku.get(item.sku);
      if (v === vendorFilter) {
        filteredSkuItems.push(item);
      } else if (!v) {
        unassignedItems.push(item);
      }
      // Items mapped to other vendors are skipped on this per-vendor PDF
    }
  } else {
    filteredSkuItems = allSkuItems;
  }

  // ── Group items: vendor → style+color → line items ──────────────────
  // For each rendered line item we need to know:
  //   (a) what vendor it belongs to (so we can group them)
  //   (b) what style/color group it sits in within that vendor
  // We bucket items by vendor first, then run groupSkuItemsByStyle()
  // within each bucket. Items with no vendor mapping are placed in a
  // synthetic "Unassigned" bucket only when there's something else to
  // contrast with — for single-vendor and per-vendor-filter exports we
  // skip the bucket header entirely so the PDF stays clean.
  const vendorBuckets = new Map<string, SkuItem[]>();
  for (const item of filteredSkuItems) {
    const vendor = item.sku ? (vendorLookup.vendorBySku.get(item.sku) ?? "") : "";
    const key = vendor || "Unassigned";
    const list = vendorBuckets.get(key) ?? [];
    list.push(item);
    vendorBuckets.set(key, list);
  }
  // Sort vendor headings alphabetically, but always push "Unassigned"
  // to the end so it doesn't precede real vendors.
  const orderedVendorKeys = Array.from(vendorBuckets.keys()).sort((a, b) => {
    if (a === "Unassigned") return 1;
    if (b === "Unassigned") return -1;
    // The one rule (lib/vendorOrder, 2026-11-23, item 6 bundle 3).
    return compareVendorNames(a, b);
  });
  // Only render vendor headers when there are 2+ vendors AND we're not
  // already filtering to a single vendor. Single-vendor exports already
  // have the vendor in the page header; doubling up just adds noise.
  const showVendorHeaders = !vendorFilter && orderedVendorKeys.length > 1;

  let rowIndex = 1;
  const lineRows = orderedVendorKeys.map(vendorKey => {
    const items = vendorBuckets.get(vendorKey) ?? [];
    const groups = groupSkuItemsByStyle(items);

    const vendorHeader = showVendorHeaders
      ? `
    <tr class="vendor-row">
      <td colspan="6">
        <span class="vendor-label">Vendor</span>
        &nbsp;→&nbsp;
        <span class="vendor-name">${text(vendorKey)}</span>
      </td>
    </tr>`
      : "";

    const groupRows = groups.map(group => {
      const firstItem = group.items[0];
      const decoded = firstItem ? decodeSku(firstItem.sku) : null;
      const doorCode  = decoded?.doorCode  ?? "";
      const colorCode = decoded?.colorCode ?? "";

      const doorLabel  = doorCode
        ? `${text(group.doorStyle)} <span class="sku-code">"${h(doorCode)}"</span>`
        : text(group.doorStyle);
      const colorLabel = colorCode
        ? `${text(group.color)} <span class="sku-code">"${h(colorCode)}"</span>`
        : text(group.color);

      const sectionRow = `
    <tr class="section-row">
      <td colspan="6">
        <span class="section-label">Style</span>
        &nbsp;→&nbsp;
        <span class="section-style">${doorLabel} - ${colorLabel}</span>
      </td>
    </tr>`;

      const itemRows = group.items.map(item => {
        const displaySku = item.sku ?? "—";
        const reviewTag = item.needs_review
          ? ` <span class="review-pill">\u26a0 ${h(reviewLabel(item.review_reason))}</span>`
          : "";
        const mainRow = `
    <tr class="${item.needs_review || ackNotesFor(ack, item.sku).length > 0 ? "review-row" : ""}">
      <td>${rowIndex++}</td>
      <td class="code">${h(displaySku)}${styleCodes(item)}</td>
      <td>${text(item.description ?? "—")}${reviewTag}${ackNotesFor(ack, item.sku).map((t) => `<span class="ack-note">\u26a0 Acknowledgment: ${h(t)}</span>`).join("")}</td>
      <td class="center">—</td>
      <td class="center">${h(item.quantity ?? 1)}</td>
      <td class="center">—</td>
    </tr>`;
        // Attaching modification sub-SKUs — one indented sub-row each, so
        // the vendor sees exactly which mods to build under the cabinet.
        const mods = item.modifications ?? [];
        const modRows = mods.map(m => `
    <tr class="mod-row">
      <td></td>
      <td class="code mod-code">\u21b3 ${h(m.sku)}</td>
      <td class="mod-label" colspan="4">${text(m.label)}</td>
    </tr>`).join("");
        return mainRow + modRows;
      }).join("");

      return sectionRow + itemRows;
    }).join("");

    return vendorHeader + groupRows;
  }).join("");

  // ── Unassigned-SKU warning rows (per-vendor PDFs only) ───────────────────
  let unassignedRows = "";
  if (vendorFilter && unassignedItems.length > 0) {
    const items = unassignedItems.map(item => {
      const displaySku = item.sku ?? "—";
      return `
    <tr class="unassigned-row">
      <td>${rowIndex++}</td>
      <td class="code">${h(displaySku)}${styleCodes(item)}</td>
      <td>${text(item.description ?? "—")} <span class="unassigned-pill">⚠ unmapped vendor</span></td>
      <td class="center">—</td>
      <td class="center">${h(item.quantity ?? 1)}</td>
      <td class="center">—</td>
    </tr>`;
    }).join("");

    unassignedRows = `
    <tr class="section-row unassigned-section">
      <td colspan="6">
        <span class="section-label" style="color:#c44">⚠ Unmapped SKUs</span>
        &nbsp;—&nbsp;
        <span class="section-style" style="color:#c44">These items aren&#x27;t mapped to any vendor. Verify before fulfilling.</span>
      </td>
    </tr>${items}`;
  }

  const exportedAt = new Date().toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
    // ⚠ ARIZONA TIME (2026-10-07). Without a zone this printed the SERVER's
    // clock -- UTC -- so an export at 1:19 pm read "08:19 PM".
    timeZone: "America/Phoenix",
  });

  // The printed footer is a CSS string (the page's bottom margin box): the same
  // words as the on-screen footer, escaped for a CSS string, not for HTML.
  const footerCss = `Exported ${exportedAt} - ${BRAND.name} Order Management`
    .replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, " ");

  const csp = [
    "default-src 'none'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "script-src 'unsafe-inline'",
    "img-src data:",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");

  // ── Page title — vendor-aware for per-vendor PDFs ────────────────────────
  // The PO reference, not the group handle. This PDF goes to the
  // manufacturer, and "SHO-1048-CAB" is a string they have never seen --
  // whereas Battles-SHO-1048 is the whole point of the format.
  //
  // poRef is declared with the other field mappings above, so the header,
  // the PO row and this filename cannot drift apart. Declaring it a second
  // time here is TS2451, cannot redeclare a block-scoped variable.
  const pageTitle = vendorFilter
    ? `Order ${poRef} — ${vendorFilter}`
    : `Order ${poRef}`;

  // Vendor sub-header — visible "VENDOR PDF" indicator (per #4c)
  const vendorSubHeader = vendorFilter
    ? `<div class="vendor-banner">For vendor: <strong>${h(vendorFilter)}</strong></div>`
    : "";

  // Needs-review banner — surfaces flagged lines on the printout so a
  // wrong-spec order isn't entered from a clean-looking PDF. Order-wide
  // (shown on the combined and per-vendor PDFs alike).
  const reviewLines = filteredSkuItems.filter(i => i.needs_review);
  const reviewParts = reviewLines.length > 0
    ? [`${reviewLines.length} line${reviewLines.length > 1 ? "s" : ""}: `
      + reviewLines.map(i => `${h(i.sku || "\u2014")} (${h(reviewLabel(i.review_reason))})`).join("; ")]
    : [];
  // The order's own issues join the lines' (2026-10-07).
  // What is wrong, in a sentence when one says it all (2026-10-07): lib/orderIssues.
  const ackParts = ack.summary ? [h(ack.summary)] : [];
  const bannerParts = [...reviewParts, ...ackParts, ...orderIssues.map((s) => h(s))];
  const needsReviewBanner = bannerParts.length > 0
    ? `<div class="review-banner">\u26a0 NEEDS REVIEW \u2014 ${bannerParts.join(" \u00b7 ")}</div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${h(pageTitle)}</title>
  <style>
    /* ⚠ THE DESIGN (Garrett's mockup, 2026-10-07). The OMS's sage, taken from the
       logo (#576257): a dark sage table head, pale sage bands, rounded cards.
       Every colour is printed: print-color-adjust keeps the bands on paper. */
    @import url('https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;1,400&display=swap');
    :root {
      --sage: #576257;  --sage-dark: #4c564c;  --band: #e3e9e3;
      --line: #dde2dd;  --soft: #f4f6f4;       --ink: #22281f;  --muted: #7d847d;
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Lato', 'Helvetica Neue', Arial, sans-serif;
      font-size: 10px;
      color: var(--ink);
      background: #fff;
      padding: 28px 32px;
      max-width: 820px;
      margin: 0 auto;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /* The one control on the page: a pill, as every action in the OMS. */
    .toolbar { text-align: right; margin-bottom: 18px; }
    .save-pdf {
      padding: 7px 18px; border-radius: 999px; border: none; cursor: pointer;
      background: var(--sage); color: #fff; font: inherit; font-size: 10.5px;
      font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
    }

    .header { display: flex; align-items: center; gap: 24px; margin-bottom: 22px; }
    .maker { flex-shrink: 0; text-align: center; }
    .logo { height: 58px; width: auto; display: block; }
    .legal { margin-top: 7px; font-size: 9.5px; letter-spacing: 0.03em; color: #4c564c; }
    .title-block { flex: 1; min-width: 0; }
    .order-title { display: flex; align-items: baseline; gap: 14px; margin-bottom: 9px; }
    .order-label { font-size: 14px; color: var(--muted); }
    .order-number { font-size: 26px; font-weight: 700; color: #2b312c; letter-spacing: -0.2px; }

    /* "For vendor": the per-vendor PDF says whose it is, under the number. */
    .vendor-banner {
      background: var(--band); border-radius: 7px; padding: 7px 16px;
      font-size: 11px; color: #2b312c;
    }
    .vendor-banner strong { font-weight: 400; }

    /* Needs review: lines flagged at ingest, so a wrong-spec order is never
       entered from a clean-looking PDF. */
    .review-banner {
      background: #fdf2e1; border: 1px solid #e6b45f; border-radius: 8px;
      padding: 9px 16px; margin-bottom: 16px; font-size: 11px; font-weight: 700; color: #7a4a12;
    }

    .cards { display: grid; grid-template-columns: 0.96fr 1.04fr; gap: 16px; margin-bottom: 22px; }
    .card { border: 1px solid #d6dbd6; border-radius: 10px; padding: 4px 15px; }
    .kv { width: 100%; border-collapse: collapse; }
    .kv td { padding: 9px 0; border-bottom: 1px solid var(--line); vertical-align: middle; }
    .kv tr:last-child td { border-bottom: none; }
    .kv .lbl { color: var(--muted); font-size: 9px; white-space: nowrap; padding-right: 11px; }
    .kv .val { color: var(--ink); font-size: 10.5px; }
    .kv4 .lbl { width: 1%; }
    .kv4 .val { white-space: nowrap; padding-right: 11px; }
    .kv4 .val.small { font-size: 8.5px; padding-right: 0; }
    .kv2 .lbl { width: 112px; }

    /* Rounded by the TABLE, clipped, not by its first and last cells: a rounded
       cell's edge blends into the next and left a pale seam in the PDF. */
    .items-table { width: 100%; border-collapse: separate; border-spacing: 0; border-radius: 9px 9px 0 0; overflow: hidden; }
    .items-table thead th {
      background: var(--sage-dark); color: #fff; font-weight: 700; font-size: 10px;
      text-align: left; padding: 12px 12px;
    }
    .items-table td {
      padding: 10px 12px; border-bottom: 1px solid var(--line);
      vertical-align: top; font-size: 10.5px; color: var(--ink);
    }
    /* Fine dividers between an item's columns, as the mockup. */
    .items-table tbody tr:not(.section-row):not(.vendor-row) td + td { border-left: 1px solid var(--line); }
    .items-table .code { color: var(--ink); }
    .center { text-align: center; }
    .right  { text-align: right; }

    .section-row td { background: var(--band); padding: 9px 12px; font-size: 10.5px; color: #2b312c; }
    .section-label { font-weight: 400; }
    .section-style { font-weight: 400; }
    .sku-code { font-weight: inherit; color: inherit; }

    .mod-row td { background: var(--soft); color: #8a918a; font-size: 9px; padding: 7px 12px; }
    .mod-row .mod-code { padding-left: 22px; }
    .mod-row .mod-label { font-style: italic; }

    /* Multi-vendor exports: a heading per vendor above its style groups. */
    .vendor-row td { background: var(--sage); color: #fff; padding: 8px 12px; font-size: 10.5px; }
    .vendor-label { text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.75; }
    .vendor-name { font-weight: 700; }

    .review-row td { background: #fdf2e1; }
    .review-pill, .unassigned-pill {
      display: inline-block; font-size: 8px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.04em; border-radius: 999px; padding: 1px 7px; margin-left: 6px; vertical-align: 1px;
    }
    .review-pill { color: #7a4a12; background: #ffe9c9; border: 1px solid #e6b45f; }
    .unassigned-section td { background: #fbeeee; }
    .unassigned-row td { background: #fdf6f6; }
    .unassigned-pill { color: #b23a3a; background: #fff; border: 1px solid #d47a7a; }

    /* Internal notes: a row of the order card, below Status (2026-10-07). */
    .notes-row td { vertical-align: top; }
    .notes-row .lbl { color: #b23a3a; }
    .kv4 .notes-row .val { white-space: normal; padding-right: 0; }
    .notes-tag {
      display: inline-block; font-size: 7.5px; font-weight: 700; letter-spacing: 0.1em;
      text-transform: uppercase; color: #b23a3a; border: 1px solid #e3a3a3;
      border-radius: 999px; padding: 1px 7px; margin-bottom: 4px;
    }
    .notes-body { font-size: 10px; color: #333; white-space: pre-wrap; line-height: 1.45; }

    /* An order issue: amber, as a line under review (2026-10-07). */
    .kv td.issue { background: #fdf2e1; }
    .kv td.issue.lbl { color: #8a5a1c; padding-left: 8px; border-radius: 6px 0 0 6px; }
    .kv td.issue.val { border-radius: 0 6px 6px 0; padding-right: 8px; }
    .missing, .no-code { color: #b5651d; font-style: italic; }
    /* What the acknowledgment says differs, on the line or the field (2026-10-07). */
    .ack-note { display: block; margin-top: 3px; font-size: 9px; font-style: italic; color: #9a5a12; }

    /* A line's door style and colour, with the codes it is ordered by. */
    .code-sub { display: block; margin-top: 3px; font-size: 9px; color: var(--muted); }
    .code-sub .sub-code { color: #4c564c; }

    .footer {
      margin-top: 30px; padding-top: 11px; border-top: 1px solid #ccd2cc;
      text-align: center; font-size: 9px; color: var(--muted);
    }

    /* ⚠ THE FOOTER PRINTS IN THE PAGE'S BOTTOM MARGIN (2026-10-07), at the foot
       of every page as the mockup -- and never over a row. A footer fixed to the
       page sat ON TOP of the last rows of a full page: on a three-page order it
       hid a modifier, which on a vendor PDF is a wrong order. A margin box lives
       outside the area rows can use. Chromium 131+ (Chrome, Edge); a browser
       without margin boxes prints no footer rather than a hidden row. */
    @page {
      size: letter portrait;
      margin: 10mm 10mm 16mm;
      @bottom-center {
        content: "${footerCss}";
        font-family: 'Lato', 'Helvetica Neue', Arial, sans-serif;
        font-size: 9px; color: #7d847d;
        border-top: 1px solid #ccd2cc; vertical-align: top; padding-top: 3mm;
      }
    }
    @media print {
      body { padding: 0; max-width: none; }
      .footer { display: none; }
      .no-print { display: none !important; }
      /* A long order: the column heads repeat, and no row splits across pages. */
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
    }
  </style>
</head>
<body>

  <div class="no-print toolbar">
    <button class="save-pdf" onclick="window.print()">Save as PDF</button>
  </div>

  <div class="header">
    <div class="maker">${LOGO_SVG}<div class="legal">${h(BRAND.legal)}</div></div>
    <div class="title-block">
      <div class="order-title"><span class="order-label">Order#</span><span class="order-number">${h(orderNumber)}</span></div>
      ${vendorSubHeader}
    </div>
  </div>

  ${needsReviewBanner}

  <div class="cards">
    <div class="card">
      <table class="kv kv4"><tbody>
        <tr><td class="lbl">Keyed By</td><td class="val">${h(keyedByName)}</td><td class="lbl">Delivery Method</td><td class="val small">${h(deliveryMethod)}</td></tr>
        <tr><td class="lbl">Ordered On</td><td class="val">${h(orderedOn)}</td><td class="lbl">Vendor</td><td class="val small">${h(headerVendor || "—")}</td></tr>
        <tr><td class="lbl${flag(issue.name)}">PO</td><td class="val${flag(issue.name)}">${h(poRef)}</td><td class="lbl">Shopify Id</td><td class="val small">${h(shopifyId)}</td></tr>
        <tr><td class="lbl">Status</td><td class="val">${h(status)}</td><td></td><td></td></tr>
        ${internalNotes ? `<tr class="notes-row"><td class="lbl">Internal notes</td><td class="val" colspan="3"><span class="notes-tag">Not for customer</span><div class="notes-body">${text(internalNotes)}</div></td></tr>` : ""}
      </tbody></table>
    </div>
    <div class="card">
      <table class="kv kv2"><tbody>
        <tr><td class="lbl${flag(issue.name || ack.fields.name || "")}">Customer Name:</td><td class="val${flag(issue.name || ack.fields.name || "")}">${shown(customerName)}${ack.fields.name ? `<span class="ack-note">${h(ack.fields.name)}</span>` : ""}</td></tr>
        <tr><td class="lbl${flag(issue.shipTo || ack.fields.address || "")}">Ship To Address:</td><td class="val${flag(issue.shipTo || ack.fields.address || "")}">${shown(shipToAddress)}${ack.fields.address ? `<span class="ack-note">${h(ack.fields.address)}</span>` : ""}</td></tr>
        <tr><td class="lbl${flag(issue.phone || ack.fields.phone || "")}">Customer Phone:</td><td class="val${flag(issue.phone || ack.fields.phone || "")}">${shown(customerPhone)}${ack.fields.phone ? `<span class="ack-note">${h(ack.fields.phone)}</span>` : ""}</td></tr>
        <tr><td class="lbl">Special instructions:</td><td class="val">${text(specialInstructions)}</td></tr>
        <tr><td class="lbl${flag(issue.email)}">Customer Email:</td><td class="val${flag(issue.email)}">${shown(customerEmail)}</td></tr>
      </tbody></table>
    </div>
  </div>

  <table class="items-table">
    <thead>
      <tr>
        <th style="width:40px">#</th>
        <th style="width:196px">Item</th>
        <th>Description</th>
        <th class="center" style="width:76px">Unit Price</th>
        <th class="center" style="width:68px">Quantity</th>
        <th class="center" style="width:76px">Total</th>
      </tr>
    </thead>
    <tbody>
      ${lineRows || (vendorFilter && unassignedItems.length === 0
        ? `<tr><td colspan="6" style="text-align:center;color:#aaa;padding:18px;">No line items for vendor "${h(vendorFilter)}"</td></tr>`
        : !lineRows
          ? `<tr><td colspan="6" style="text-align:center;color:#aaa;padding:18px;">No line items recorded</td></tr>`
          : "")}
      ${unassignedRows}
      ${ack.extras.length > 0 ? `
    <tr class="section-row ack-extra-section"><td colspan="6">\u26a0 On the acknowledgment, not on the order</td></tr>`
        + ack.extras.map((e) => `
    <tr class="review-row"><td></td><td class="code">${h(e.sku)}</td><td colspan="4"><span class="ack-note">${h(e.text)}</span></td></tr>`).join("") : ""}
    </tbody>
  </table>


  <div class="footer">
    Exported ${h(exportedAt)} - ${h(BRAND.name)} Order Management
  </div>


</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": csp,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
