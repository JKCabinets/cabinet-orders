import { arizonaToday } from "@/lib/dates";
import type { EstimateFollowup, EstimateStanding } from "@/lib/estimateStanding";

// ─── Types ────────────────────────────────────────────────────────────────────

export type Source = "Shopify" | "Manual";
export type Member = string;
export type Role = "admin" | "member";

export interface TeamMember {
  id: string;
  username: string;
  name: string;
  initials: string;
  role: Role;
  avatarColor: AvatarColor;
  active: boolean;

  // Profile fields (v15). All optional — users fill them in via the
  // profile editor over time. Existing rows from before v15 have NULL
  // for everything except ooo_status, which defaults to FALSE.
  photoUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  roleTitle?: string | null;       // e.g. "Lead Designer"
  bio?: string | null;
  workingHours?: string | null;    // free text, e.g. "9-5 PT, Mon-Fri"
  timezone?: string | null;        // IANA, e.g. "America/Phoenix"
  slackHandle?: string | null;
  oooStatus?: boolean;             // defaults to false
  oooMessage?: string | null;
  oooUntil?: string | null;        // ISO date string (YYYY-MM-DD)
}

export type AvatarColor = "blue" | "teal" | "amber" | "coral" | "purple" | "rose";

// Use inline styles instead of Tailwind classes — prevents purging
export const AVATAR_COLOR_STYLES: Record<AvatarColor, React.CSSProperties> = {
  blue:   { backgroundColor: "#1e3a5f", color: "#93c5fd", borderColor: "#2563eb" },
  teal:   { backgroundColor: "#134e4a", color: "#5eead4", borderColor: "#0d9488" },
  amber:  { backgroundColor: "#451a03", color: "#fcd34d", borderColor: "#d97706" },
  coral:  { backgroundColor: "#431407", color: "#fdba74", borderColor: "#ea580c" },
  purple: { backgroundColor: "#2e1065", color: "#c4b5fd", borderColor: "#7c3aed" },
  rose:   { backgroundColor: "#4c0519", color: "#fda4af", borderColor: "#e11d48" },
};

export const AVATAR_COLOR_SWATCH_STYLES: Record<AvatarColor, React.CSSProperties> = {
  blue:   { backgroundColor: "#3b82f6" },
  teal:   { backgroundColor: "#14b8a6" },
  amber:  { backgroundColor: "#f59e0b" },
  coral:  { backgroundColor: "#f97316" },
  purple: { backgroundColor: "#8b5cf6" },
  rose:   { backgroundColor: "#f43f5e" },
};

// Keep for backwards compat
export const AVATAR_COLOR_CLASSES: Record<AvatarColor, string> = {
  blue:   "bg-blue-900 text-blue-300 border-blue-700",
  teal:   "bg-teal-900 text-teal-300 border-teal-700",
  amber:  "bg-amber-900 text-amber-300 border-amber-700",
  coral:  "bg-orange-900 text-orange-300 border-orange-700",
  purple: "bg-purple-900 text-purple-300 border-purple-700",
  rose:   "bg-rose-900 text-rose-300 border-rose-700",
};

export const AVATAR_COLOR_SWATCHES: Record<AvatarColor, string> = {
  blue:   "bg-blue-500",
  teal:   "bg-teal-500",
  amber:  "bg-amber-500",
  coral:  "bg-orange-500",
  purple: "bg-purple-500",
  rose:   "bg-rose-500",
};

export const AVATAR_COLOR_OPTIONS: AvatarColor[] = [
  "blue", "teal", "amber", "coral", "purple", "rose",
];

export type OrderStage =
  | "New"
  | "Entered"
  | "In production"
  | "At cross dock"
  | "Delivered";

export type WarrantyStage =
  | "New claim"
  | "In review"
  | "Parts ordered"
  | "Shipped"
  | "Resolved";

/**
 * Hardware groups: pulls, hinges and the like, shipped by us on a timeline
 * of their own. No acknowledgment gate, no production dates, no cross dock,
 * no signed receipt -- none of those have a hardware equivalent, and forcing
 * them would make overriding gates routine.
 *
 * WARNING: every one of these three names already exists in another flow.
 * "Ordered" is a CustomStage, "Shipped" is a WarrantyStage, "Delivered" is
 * an OrderStage. stageIndex() without a `type` argument will mis-resolve all
 * three. Always pass the row type.
 */
export type HardwareStage =
  | "New"
  | "Ordered"
  | "Shipped"
  | "Delivered";

/**
 * Row discriminator on the `orders` table.
 *
 * Warranty claims, sample orders, and custom (quote-form) orders all live in
 * the same table as standard orders, separated by this column. The list API
 * filters on it: /api/orders?type=order|warranty|sample|custom.
 */
export type OrderType = "order" | "warranty" | "sample" | "custom" | "hardware";

/**
 * Custom (quote-form) orders get their own flow: a quote is reviewed and
 * priced before anything is ordered, so New / In review / Ordered precede
 * the production stages.
 *
 * NOTE: stage strings are NOT globally unique any more. "New",
 * "In production", "At cross dock" and "Delivered" are shared with
 * OrderStage, and "In review" is also a WarrantyStage. Always resolve a
 * stage against the row's `type` via STAGE_ORDER_BY_TYPE in
 * lib/stageLogic.ts -- never by searching the arrays blind.
 */
export type CustomStage =
  | "New"
  | "In review"
  | "Ordered"
  | "In production"
  | "At cross dock"
  | "Delivered";

/**
 * Sample orders: New -> Shipped -> Delivered.
 *
 * ⚠ "Entered" WAS RENAMED TO "Shipped" on 2026-08-25, and that is a customer
 * word, not an internal one. A customer tracking their order sees "shipped";
 * "entered" describes a thing that happened in our system and means nothing to
 * them.
 *
 * ⚠ THIS IS NO LONGER OrderStage. Samples shared it verbatim, which is what
 * let them reuse ORDER_STAGE_ORDER for backward-move detection and date
 * clearing. "Shipped" is not in that array, so samples now need their own
 * ordering -- see SAMPLE_STAGE_ORDER in lib/stageLogic.ts. They still CLEAR on
 * a backward move: the delivery date drives the calendar.
 */
export type SampleStage =
  | "New"
  | "Shipped"
  | "Delivered";

export type Stage = OrderStage | WarrantyStage | CustomStage | HardwareStage | SampleStage;

export interface ActivityEntry {
  text: string;
  /** The stored display string ("Oct 15"). Shown only when `at` is missing. */
  time: string;
  /** order_activity.created_at (2026-10-19): what activityStamp shows. */
  at?: string | null;
}

export type ReviewReason =
  | "unmapped_value"      // a door/color name has no sku_code yet
  | "decoder_unavailable" // the sku_mappings table could not be loaded
  | "sku_mismatch"        // a client-forged _sku was rejected
  | "missing_sku"         // the Shopify line carried no SKU at all
  | "missing_mod_value";  // a modification is missing its depth value

/** A modification sub-SKU attached to a parent cabinet line (Step 2). */
export interface SkuModification {
  sku: string;   // e.g. "RD-4", "ID-13", "RTKL"
  label: string; // human label, e.g. 'Reduce Depth to 4"'
}

/** An "On schedule" answer: the date it was given for, who (team member id), when (ISO). */
export interface ShipCheckAnswer { date: string; by: string; at: string }

export interface SkuItem {
  sku: string;
  /** Shopify variant id, captured at ingest. Authoritative key for vendor resolution. */
  variant_id?: string;
  /**
   * Shopify's id for THIS LINE, its number as text (2026-10-29, feature 9
   * phase 1; lib/lineFields' lineItemIdOf). Written by the webhook on create
   * and on every update; a line stored before then gets it at its next Shopify
   * update. Two lines can share a variant id -- two Waypoint cabinets on one
   * variant in two finishes -- and never this, so the fulfilment run and item
   * 63's carry-over match on it first. Absent on a custom job's or a claim's
   * lines, which come from no Shopify line.
   */
  line_item_id?: string;
  /**
   * The Shopify vendor for THIS line, captured at ingest from
   * line_items[].vendor -- the same field that decides which group of a
   * project the line lands in.
   *
   * Retained so a mis-grouped line can be diagnosed without re-fetching
   * the order from Shopify, and so the Full Order table can name a
   * vendor without resolving every row through shopify_products.
   *
   * ⚠ OPTIONAL. Lines ingested before 2026-08-24 do not have it and there
   * is no backfill, so every reader must fall back -- to the order-level
   * `orders.vendor`, or to the variant_id resolver.
   */
  vendor?: string;
  quantity: number;
  description?: string;
  /**
   * Backorder tracking. Set by the team after the vendor confirms a delay.
   * `backordered: true` means this specific SKU is delayed beyond the order's
   * normal production timeline. `expected_ready_date` is the vendor's
   * commitment for when the SKU will be available. `backorder_notes` is
   * staff-only context (e.g. "vendor said wait list is 3 weeks").
   */
  backordered?: boolean;
  expected_ready_date?: string | null; // YYYY-MM-DD
  backorder_notes?: string;
  /**
   * "Still on schedule?" answered "On schedule" for this backordered line
   * (2026-10-29, feature 9 phase 1): the ready date it was given for, who,
   * when. It counts only while `expected_ready_date` is that date -- a changed
   * date asks again. A staff field (lib/lineFields' STAFF_LINE_FIELDS: kept
   * across Shopify updates) that ONLY the order route writes, never a client.
   */
  ready_confirmed?: ShipCheckAnswer;
  /**
   * Decoded display fields, persisted at ingest for ALL vendors (Waypoint
   * from Avis names, HCI/J&K from their composite SKU) so the UI never
   * decodes in the browser. Written by the webhook and the one-time backfill.
   */
  door_style?: string;
  color?: string;
  /**
   * Raw Shopify line item properties the decoder did not consume, kept so
   * nothing is silently dropped at ingest.
   *
   * door_style and color above are the DECODED values and take priority in
   * the UI; this is what remains. For a sample order -- which has no cabinet
   * SKU to decode -- it is the only place the customer's choices appear.
   *
   * Hidden properties (leading underscore, _apo) are filtered at ingest.
   */
  properties?: Array<{ name: string; value: string }>;
  /**
   * Per-line review flag. The LINE is authoritative (which line + why);
   * orders.needs_review is a derived rollup. Clears on fix / re-decode; the
   * order_activity note is the permanent record.
   */
  needs_review?: boolean;
  review_reason?: ReviewReason;
  /** Attaching modification sub-SKUs (Waypoint). Travel with the parent line. */
  modifications?: SkuModification[];
}

export type BackorderStatus = "none" | "pending" | "ready";

/**
 * Compute the order-level backorder status from its SKU items.
 *   - "none"    → no SKUs are marked backordered
 *   - "pending" → at least one backordered SKU's expected date is in the future
 *                 (or has no date set)
 *   - "ready"   → every backordered SKU has an expected_ready_date and they
 *                 have all passed; the order is ready to advance.
 *
 * `todayIso` is optional for testing; defaults to Arizona's YYYY-MM-DD
 * (`arizonaToday`) — not UTC's, which is already tomorrow from 5 p.m.
 * Arizona (item 8, 2026-11-10).
 */
export function getBackorderStatus(
  skuItems: SkuItem[] | undefined,
  todayIso?: string
): { status: BackorderStatus; count: number } {
  const items = skuItems ?? [];
  const backordered = items.filter(i => i.backordered);
  if (backordered.length === 0) return { status: "none", count: 0 };

  const today = todayIso ?? arizonaToday();

  // Pending if any backordered SKU has no date OR a future date
  const allReady = backordered.every(i =>
    i.expected_ready_date && i.expected_ready_date <= today
  );

  return { status: allReady ? "ready" : "pending", count: backordered.length };
}

export interface Order {
  id: string;
  type: OrderType;
  name: string;
  source: Source;
  detail: string;
  stage: Stage;
  member: Member;
  date: string;
  sku: string;
  notes: string;
  /**
   * Internal-only notes. Visible to staff in the order modal and shown in a
   * clearly-marked section of the export PDF; never sent to customers via
   * shopify writeback. Use this for "customer is grumpy", "vendor is slow",
   * pricing comments, etc.
   */
  internal_notes?: string;
  activity: ActivityEntry[];
  /**
   * ⚠ WHEN THE ORDER ENTERED EACH STAGE (2026-10-21, item 7), oldest first.
   * Recorded by the DATABASE -- the orders_record_stage_event trigger, on every
   * creation and every real stage change, whoever makes it -- at the order's
   * stage_entered_at, so an event and "in stage" are the same moment. Never
   * read out of the trail's wording. A realtime row cannot carry it (no join);
   * the store keeps it and appends with withStageEvent.
   */
  stage_events: StageEvent[];
  archived?: boolean;
  /**
   * WHEN this row was archived, cleared on restore -- non-null exactly while
   * `archived` is true. The Archive section sorts on it. Null on a row archived
   * before the column existed (2026-09-16); there were none.
   *
   * A project-linked row has neither: its PURCHASE carries both.
   */
  archived_at?: string | null;
  /**
   * A custom job's specifications — see CustomSpecs. Null on every row that is
   * not a custom job, and on a custom job nobody has specified yet.
   */
  custom_specs?: CustomSpecs | null;
  /** The website form's payload, as it arrived. Never edited. See §3. */
  quote_submission?: Record<string, unknown> | null;
  /**
   * A website quote request's way into Help Scout (2026-11-24, item 7a):
   * pending, sent (a conversation) or skipped (no email). NULL on every other
   * row, and on a quote saved before the deploy. Written by the server only
   * (lib/quoteHelpScout); the panel reads these. The lease and the time sent
   * stay in the database.
   */
  helpscout_state?: "pending" | "sent" | "skipped" | null;
  helpscout_conversation_id?: number | null;
  helpscout_url?: string | null;
  helpscout_attempts?: number;
  helpscout_last_error?: string | null;
  /**
   * ⚠ A CUSTOM JOB'S ESTIMATES (2026-12-19, item 18 part 1c): each linked
   * estimate's number, revision, status and dates -- no amounts -- and the
   * accepted estimate to review. Written ONLY by the database's estimate
   * functions (a guard refuses any other writer), read through
   * lib/estimateStanding for the list's chip, its filter, the job and My work.
   */
  estimate_standing?: EstimateStanding[] | null;
  estimate_followup?: EstimateFollowup | null;
  // Order details
  door_style?: string;
  color?: string;
  sku_items?: SkuItem[];
  // Derived rollup: any sku_item flagged needs_review (Step 3). Drives the
  // row/board "Needs review" badge and the list filter.
  needs_review?: boolean;
  // Production timeline
  production_start_date?: string | null;
  production_est_finish_date?: string | null;
  /**
   * ⚠ A MIXED CABINET GROUP'S SHIP DATE PER VENDOR (2026-10-29, feature 9
   * phase 1): {"J&K Cabinetry": "2026-11-01", "Waypoint Cabinetry": "2026-11-10"}.
   * Null on a single-vendor group, and on a mixed group whose vendors ship
   * together: then production_est_finish_date is every vendor's. When set, the
   * database holds production_est_finish_date to the LATEST of them -- the day
   * the group moves to At cross dock. lib/shipDates reads it; nothing else should.
   */
  vendor_ship_dates?: Record<string, string> | null;
  /** Each line's production start on a mixed cabinet order; the order's = the EARLIEST (2026-11-02, feature 10). */
  vendor_start_dates?: Record<string, string> | null;
  /** Each line's delivery target on a mixed cabinet order; the order's = the LATEST (2026-11-02, feature 10). */
  vendor_delivery_targets?: Record<string, string> | null;
  /** "Still on schedule?" answered "On schedule", per vendor (lib/shipDates). */
  ship_checks?: Record<string, ShipCheckAnswer> | null;
  /**
   * What the OMS has marked shipped in Shopify: "vendor:<name>" and
   * "line:<key>" -> when (ISO). Written ONLY by the database, from the
   * fulfilment record (migration 2026-10-29). Read it through lib/shipDates.
   */
  shipped_in_shopify?: Record<string, string> | null;
  // Delivery
  delivery_date?: string | null;
  scheduled_delivery_date?: string | null;
  delivery_window?: string;
  delivery_notes?: string;
  // Claim system
  claimed_by?: string | null;
  // Who moved the order to Entered (set server-side, permanent record)
  entered_by?: string | null;
  // Customer & shipping fields
  vendor?: string;
  ship_to?: string;
  customer_phone?: string;
  customer_email?: string;
  delivery_method?: string;
  // Shopify payment status — financial_status from the Shopify order.
  // One of: paid, partially_paid, pending, refunded, partially_refunded,
  // voided, authorized. NULL for manually-created orders that have no
  // Shopify counterpart. This comment predates the `type` discriminator and
  // does NOT refer to type === "custom" -- a custom order may or may not
  // have a payment status depending on how it was raised.
  //
  // ⚠ ON THE CLIENT THIS IS THE PURCHASE'S STATUS for a project-linked row:
  // the store resolves it, and the two acknowledgement fields below, through
  // the project (withPurchasePayment). On a Shopify group the column is NULL,
  // enforced by orders_payment_standalone_only (2026-09-16) -- see
  // paymentRecordOf.
  payment_status?: string | null;
  /**
   * Which payment_status value was acknowledged, letting this order move
   * forward despite a refund. Compared against the CURRENT payment_status,
   * so acknowledging partially_refunded does not pre-clear a later full
   * refund. Null means nothing has been acknowledged.
   */
  payment_hold_cleared_for?: string | null;
  payment_hold_cleared_at?: string | null;
  /**
   * SHOPIFY'S FRAUD VERDICT for the PURCHASE, and which verdict was
   * acknowledged (2026-11-30, item 7b). No `orders` column carries them: the
   * store copies them from the row's project (withPurchaseRisk), as it does
   * the payment status, so the banner, the band and the work queue read the
   * row. Undefined on a standalone row -- a custom job or a claim is no
   * Shopify order, and nothing rates it. See riskHoldActive.
   */
  risk_recommendation?: string | null;
  risk_level?: string | null;
  risk_hold_cleared_for?: string | null;
  risk_hold_cleared_at?: string | null;
  /**
   * The purchase this group belongs to. NULL on STANDALONE rows only --
   * custom jobs and warranty claims. A warranty claim is ABOUT a purchase
   * rather than part of one; a custom job runs on its own contract and has
   * been standalone since 2026-08-24-custom-orders-standalone.sql.
   *
   * ⚠ CORRECTED 2026-09-15. This said "NULL only for warranty rows", which
   * stopped being true when custom jobs left the project model. The archiving
   * rule keys on this column (see archivesAsOrder), so the stale version
   * described that rule wrongly to anybody who read it.
   *
   * ⚠ This is the customer-facing ORDER NUMBER. `id` is the internal
   * group handle (SHO-1048-CAB). Never show `id` to a customer -- use
   * displayOrderNumber().
   */
  project_id?: string | null;
  /**
   * The Shopify order this row was written from, or null: a custom job, a
   * warranty claim, a hand-entered order. The PATCH route writes notes and
   * dates to Shopify ONLY when it is set, so it is what decides whether
   * "written to the Shopify order" is true (2026-10-05). The column always
   * existed and GET /api/orders always sent it; shapeOrder dropped it --
   * another of the fields listed above that the type system did not know.
   */
  shopify_id?: string | null;
  /**
   * Warranty only: the GROUP this claim is about. A distinct relationship
   * from project_id -- one means "belongs to", this means "is about".
   * Points at the group rather than the project because the 48-hour
   * window in Terms 12.3 runs from a delivery, and deliveries are per
   * group.
   */
  about_order_id?: string | null;
  /**
   * Warranty only: self-reported and unverified, whatever was typed into
   * the claim form. The customer OF RECORD resolves through
   * about_order_id once a claim is linked. A mismatch between the two is
   * worth seeing rather than reconciling away.
   */
  claimant_name?: string | null;
  claimant_email?: string | null;
  /**
   * Hand-entered job total for a STANDALONE row -- a custom job.
   *
   * NULL on every project-linked group: a Shopify checkout has one total
   * and it lives on the project. Enforced by
   * orders_total_price_standalone_only, not by convention.
   *
   * ⚠ The column shipped 2026-08-24 and this declaration did not, so the
   * field existed in the database and in both API routes while being
   * invisible to every typed caller. Same shape as SkuItem.vendor and
   * orders.shopify_id: real data the type system did not know about.
   */
  total_price?: number | string | null;
  /** Hardware groups: pulled off the Shopify fulfilment, not typed in. */
  carrier?: string | null;
  tracking_number?: string | null;
  // ISO timestamp of when the order entered its current stage. Updated
  // automatically (DB trigger + app code) whenever `stage` changes. Used
  // by the SLA page to compute real per-stage age rather than total
  // order age. May be null on legacy rows that pre-date schema v9.
  stage_entered_at?: string | null;
  /**
   * Row insert timestamp. Distinct from `date`, which is a DISPLAY string
   * ("Jul 22") with no time component and no year.
   *
   * Used by the SLA rules whose measureFrom is "created" -- currently the
   * New stages, which must not have their clock reset by an order being
   * bounced backwards into New.
   */
  created_at?: string | null;
  /**
   * When a warranty claim was REPORTED by the customer, as distinct from
   * when this row was created.
   *
   * Set on promotion from claim_submissions.received_at. A claim submitted
   * Thursday evening and promoted Monday morning was reported Thursday --
   * and per Terms 12.3 the reporting windows are conditions precedent to
   * the claim, so this is the timestamp that matters both legally and for
   * the SLA clock.
   *
   * Null on every other flow, and null on every row until the intake work
   * lands. The rules fall back to created_at when it is absent.
   */
  reported_at?: string | null;
  /**
   * A closed warranty claim (2026-10-13; migrations/2026-10-13-claim-close.sql):
   * approved or denied, by whom, when, why. NULL while the claim is open; a
   * restore clears them. A denial always carries its reason.
   */
  claim_outcome?: "approved" | "denied" | null;
  closed_at?: string | null;
  closed_by?: string | null;
  closed_reason?: string | null;
}

/**
 * Shape a raw `orders` row into the canonical Order.
 *
 * THE ONLY implementation. It lives here, beside the Order interface it
 * builds, because BOTH paths into the store need it: the REST load in
 * store.tsx and the realtime events in useRealtimeOrders.
 *
 * useRealtimeOrders used to carry its own copy, which stopped being updated --
 * it cast `type` to "order" | "warranty" long after there were four types, and
 * never learned created_at or reported_at. Every row arriving over realtime
 * was shaped by that stale version until the next full fetch corrected it.
 *
 * If you add a column to Order, add it HERE and nowhere else.
 */
export function shapeOrder(raw: Record<string, unknown>): Order {
  return {
    id: raw.id as string,
    type: (raw.type as OrderType) ?? "order",
    name: raw.name as string,
    source: (raw.source as Source) ?? "Manual",
    detail: (raw.detail as string) ?? "",
    stage: (raw.stage as Stage) ?? "New",
    member: (raw.member as Member) ?? "AX",
    date: (raw.date as string) ?? "",
    // /api/orders selects `*`, so this has always been on the wire -- it
    // just was not mapped through. The SLA rules for New need it.
    created_at: (raw.created_at as string | null) ?? null,
    // Set on promotion from claim_submissions.received_at. Null on every
    // other flow, and on every row until the intake work lands -- the SLA
    // rules fall back to created_at when it is absent.
    reported_at: (raw.reported_at as string | null) ?? null,
    sku: (raw.sku as string) ?? "",
    notes: (raw.notes as string) ?? "",
    internal_notes: (raw.internal_notes as string) ?? "",
    archived: (raw.archived as boolean) ?? false,
    archived_at: (raw.archived_at as string | null) ?? null,
    activity: (raw.activity as { text: string; time: string }[]) ?? [],
    stage_events: Array.isArray(raw.stage_events) ? (raw.stage_events as StageEvent[]) : [],
    door_style: (raw.door_style as string) ?? "",
    color: (raw.color as string) ?? "",
    // ⚠ SkuItem[], AND PASSED THROUGH WHOLE (2026-10-29): every field a line
    // carries -- its Shopify line id, its backorder -- reaches the browser.
    sku_items: (raw.sku_items as SkuItem[]) ?? [],
    // ⚠ A FIELD ABSENT FROM THIS MAPPER IS undefined IN EVERY BROWSER, however
    // full the column is, and the TYPE WILL NOT SAY SO -- both of these are
    // optional on Order, so a mapper that skips them still compiles. Added here
    // on 2026-09-28 after the preferences panel rendered nothing and the specs
    // panel opened empty on a job that had specs. The second was the dangerous
    // one: saving from an empty panel would have written the emptiness back.
    custom_specs: (raw.custom_specs as Order["custom_specs"]) ?? null,
    quote_submission: (raw.quote_submission as Order["quote_submission"]) ?? null,
    // A quote's Help Scout state (2026-11-24, item 7a) -- mapped, or the panel
    // would never say where the request is.
    helpscout_state: (raw.helpscout_state as Order["helpscout_state"]) ?? null,
    helpscout_conversation_id: (raw.helpscout_conversation_id as number | null) ?? null,
    helpscout_url: (raw.helpscout_url as string | null) ?? null,
    helpscout_attempts: (raw.helpscout_attempts as number) ?? 0,
    helpscout_last_error: (raw.helpscout_last_error as string | null) ?? null,
    // A custom job's estimates (2026-12-19, item 18 part 1c) -- mapped, or the
    // Custom Jobs list's chip and My work's follow-up never show.
    estimate_standing: Array.isArray(raw.estimate_standing) ? (raw.estimate_standing as EstimateStanding[]) : null,
    estimate_followup: raw.estimate_followup && typeof raw.estimate_followup === "object" ? (raw.estimate_followup as EstimateFollowup) : null,
    needs_review: (raw.needs_review as boolean) ?? false,
    claimed_by: (raw.claimed_by as string | null) ?? null,
    entered_by: (raw.entered_by as string | null) ?? null,
    vendor: (raw.vendor as string) ?? "",
    ship_to: (raw.ship_to as string) ?? "",
    customer_phone: (raw.customer_phone as string) ?? "",
    customer_email: (raw.customer_email as string) ?? "",
    delivery_method: (raw.delivery_method as string) ?? "",
    payment_status: (raw.payment_status as string | null) ?? null,
    payment_hold_cleared_for: (raw.payment_hold_cleared_for as string | null) ?? null,
    payment_hold_cleared_at: (raw.payment_hold_cleared_at as string | null) ?? null,
    // Added with the Project Orders migration. shapeOrder is the ONE row
    // shaper -- both the REST load in store.tsx and the realtime events in
    // useRealtimeOrders go through it -- so a column added here reaches
    // every consumer, and a column added anywhere else reaches none.
    // useRealtimeOrders carried its own copy until 2026-08-20 and shaped
    // every realtime row with a stale version until the next full fetch.
    project_id: (raw.project_id as string | null) ?? null,
    // String, whatever the column's type: only "is there one" is ever asked.
    shopify_id: raw.shopify_id != null ? String(raw.shopify_id) : null,
    about_order_id: (raw.about_order_id as string | null) ?? null,
    claimant_name: (raw.claimant_name as string | null) ?? null,
    claimant_email: (raw.claimant_email as string | null) ?? null,
    carrier: (raw.carrier as string | null) ?? null,
    tracking_number: (raw.tracking_number as string | null) ?? null,
    stage_entered_at: (raw.stage_entered_at as string | null) ?? null,
    production_start_date: (raw.production_start_date as string | null) ?? null,
    production_est_finish_date: (raw.production_est_finish_date as string | null) ?? null,
    // ⚠ THE THREE FEATURE-9 COLUMNS (2026-10-29), or they are undefined on every
    // screen however correctly the database holds them.
    vendor_ship_dates: (raw.vendor_ship_dates as Record<string, string> | null) ?? null,
    // (2026-11-02, feature 10) Each line's start and delivery target.
    vendor_start_dates: (raw.vendor_start_dates as Record<string, string> | null) ?? null,
    vendor_delivery_targets: (raw.vendor_delivery_targets as Record<string, string> | null) ?? null,
    ship_checks: (raw.ship_checks as Record<string, ShipCheckAnswer> | null) ?? null,
    shipped_in_shopify: (raw.shipped_in_shopify as Record<string, string> | null) ?? null,
    scheduled_delivery_date: (raw.scheduled_delivery_date as string | null) ?? null,
    // The other three delivery fields Order declares. Unmapped until
    // 2026-08-20, so they were undefined on every row on every load path.
    //
    // delivery_date matters most: the At-cross-dock SLA rule tests
    // `!o.delivery_date && !o.scheduled_delivery_date`, and with the first
    // permanently undefined an order that HAS a delivery date would keep
    // its clock running and flag overdue.
    delivery_date: (raw.delivery_date as string | null) ?? null,
    delivery_window: (raw.delivery_window as string) ?? "",
    delivery_notes: (raw.delivery_notes as string) ?? "",
  };
}


/**
 * Shopify financial_status values that stop an order moving forward.
 *
 * ONE definition, used by the server block and the modal banner alike. Two
 * copies of "is this order on hold" would drift the way four definitions of
 * "overdue" did.
 */
export const PAYMENT_HOLD_STATUSES = ["refunded", "partially_refunded", "voided"] as const;

export function isPaymentHoldStatus(status: string | null | undefined): boolean {
  return PAYMENT_HOLD_STATUSES.includes(
    String(status ?? "").trim().toLowerCase() as typeof PAYMENT_HOLD_STATUSES[number],
  );
}

/**
 * Is this order currently held?
 *
 * True when the payment is in a hold state AND that exact state has not been
 * acknowledged. Acknowledging partially_refunded therefore leaves a later
 * refunded still blocking.
 */
export function paymentHoldActive(order: {
  payment_status?: string | null;
  payment_hold_cleared_for?: string | null;
}): boolean {
  const status = String(order.payment_status ?? "").trim().toLowerCase();
  if (!isPaymentHoldStatus(status)) return false;
  return String(order.payment_hold_cleared_for ?? "").trim().toLowerCase() !== status;
}

/** The payment fields a hold reads: the status, and which status was acknowledged. */
export type PaymentFields = {
  payment_status?: string | null;
  payment_hold_cleared_for?: string | null;
  payment_hold_cleared_at?: string | null;
};

/**
 * The record that holds a row's MONEY: its PROJECT when it has one, the row
 * itself when it is standalone.
 *
 * ⚠ ONE PLACE ANSWERS "WHOSE PAYMENT STATUS" (2026-09-16). A Shopify checkout's
 * money lives on the project -- orders_total_price_standalone_only forbids a
 * total on a project-linked row -- and its payment status belongs with it.
 * Every hold check read the GROUP's copy instead, which the webhook kept equal
 * to the project's by a second, unchecked write -- removed the same day, and
 * forbidden by orders_payment_standalone_only -- and the acknowledgement was
 * stored per group, so a two-group refund had to be acknowledged twice. The
 * hold, its acknowledgement, the refund banner, the work queue and the
 * production-complete cron all resolve through this now. Custom jobs and
 * warranty claims keep their money on the row.
 *
 * Null means a project-linked row whose project is not known. What that means
 * is the caller's call: the PATCH route refuses, the cron skips, the client
 * keeps showing the row until the project loads.
 */
export function paymentRecordOf(
  order: PaymentFields & { project_id?: string | null },
  project: PaymentFields | null | undefined,
): PaymentFields | null {
  if (!order.project_id) return order;
  return project ?? null;
}

/**
 * A row with its payment fields taken from the record that holds its money.
 *
 * The store resolves every row through this ONCE, the way `allOrders` hides
 * archived purchases once, so the payment pill, the refund banner and the work
 * queue's hold reason read the purchase's status without each resolving it.
 *
 * Returns the SAME object when nothing differs -- a standalone row, or a
 * project not loaded yet. A Shopify group carries no payment fields of its own,
 * so once its project is loaded it is usually a new object.
 */
export function withPurchasePayment<T extends PaymentFields & { project_id?: string | null }>(
  order: T,
  project: PaymentFields | null | undefined,
): T {
  const record = paymentRecordOf(order, project);
  if (!record || record === order) return order;
  const status = record.payment_status ?? null;
  const clearedFor = record.payment_hold_cleared_for ?? null;
  const clearedAt = record.payment_hold_cleared_at ?? null;
  if ((order.payment_status ?? null) === status
      && (order.payment_hold_cleared_for ?? null) === clearedFor
      && (order.payment_hold_cleared_at ?? null) === clearedAt) {
    return order;
  }
  return {
    ...order,
    payment_status: status,
    payment_hold_cleared_for: clearedFor,
    payment_hold_cleared_at: clearedAt,
  };
}

/**
 * Customer-facing-ish wording for a hold state.
 *
 * "voided" is NOT a refund -- it is an authorisation that never captured.
 * Calling it a refund sends someone hunting for money that never moved.
 */
export function paymentHoldLabel(status: string | null | undefined): string {
  switch (String(status ?? "").trim().toLowerCase()) {
    case "refunded": return "This order has been refunded";
    case "partially_refunded": return "This order has been partially refunded";
    case "voided": return "This order's payment was voided before capture";
    default: return "This order's payment needs attention";
  }
}

/**
 * ⚠ SHOPIFY'S FRAUD VERDICTS THAT HOLD PRODUCTION (2026-11-30, item 7b;
 * Garrett: medium and high, and while Shopify has not answered).
 *
 *   unchecked    the purchase arrived; Shopify has not been asked, or not
 *                answered (lib/shopifyRisk asks at once, then hourly)
 *   pending      Shopify's own check is still running
 *   investigate  Shopify recommends investigating -- medium risk
 *   cancel       Shopify recommends cancelling -- high risk
 *
 * `accept` (low risk), `none` (no verdict) and NULL (a purchase from before
 * the deploy) hold nothing. ONE definition, read by the order route, the
 * export, the overnight runs, the banner, the band and the work queue.
 */
export const RISK_HOLD_VERDICTS = ["unchecked", "pending", "investigate", "cancel"] as const;

/** The fraud fields a hold reads: the verdict, its level, and which verdict was acknowledged. */
export type RiskFields = {
  risk_recommendation?: string | null;
  risk_level?: string | null;
  risk_hold_cleared_for?: string | null;
  risk_hold_cleared_at?: string | null;
};

/**
 * Is this purchase held by its fraud verdict?
 *
 * True when the verdict holds AND that exact verdict has not been
 * acknowledged -- as the refund hold, per status: clearing `investigate`
 * leaves a later `cancel` holding, and clearing `unchecked` does not pre-clear
 * the verdict Shopify then gives.
 */
export function riskHoldActive(r: RiskFields | null | undefined): boolean {
  const verdict = String(r?.risk_recommendation ?? "").trim().toLowerCase();
  if (!(RISK_HOLD_VERDICTS as readonly string[]).includes(verdict)) return false;
  return String(r?.risk_hold_cleared_for ?? "").trim().toLowerCase() !== verdict;
}

/** "high risk of fraud", from the level Shopify gave, else the verdict's usual one. */
function riskLevelWords(level: string | null | undefined, fallback: "high" | "medium"): string {
  const l = String(level ?? "").trim().toLowerCase();
  return `${l === "high" || l === "medium" || l === "low" ? l : fallback} risk of fraud`;
}

/**
 * Shopify's verdict in words: the banner's heading, the queue's detail, the
 * order route's and the export's refusal, the trail. Staff words only -- a
 * customer never sees a fraud verdict.
 */
export function riskHoldLabel(r: RiskFields | null | undefined): string {
  switch (String(r?.risk_recommendation ?? "").trim().toLowerCase()) {
    case "cancel": return `Shopify recommends cancelling this order \u2014 ${riskLevelWords(r?.risk_level, "high")}`;
    case "investigate": return `Shopify recommends investigating this order \u2014 ${riskLevelWords(r?.risk_level, "medium")}`;
    case "pending": return "Shopify's fraud check is still running";
    case "unchecked": return "Shopify's fraud check has not answered yet";
    case "accept": return "Shopify's fraud check: low risk";
    case "none": return "Shopify's fraud check gave no verdict";
    default: return "This order's fraud check needs attention";
  }
}

/**
 * A row with its fraud fields taken from its PURCHASE -- the store resolves
 * every row through this once, beside withPurchasePayment. A standalone row,
 * or a project not loaded yet, is returned as it is; so is a row that already
 * carries the purchase's values (the same object, so a memo holds).
 */
export function withPurchaseRisk<T extends RiskFields & { project_id?: string | null }>(
  order: T,
  project: RiskFields | null | undefined,
): T {
  if (!order.project_id || !project) return order;
  const next = {
    risk_recommendation: project.risk_recommendation ?? null,
    risk_level: project.risk_level ?? null,
    risk_hold_cleared_for: project.risk_hold_cleared_for ?? null,
    risk_hold_cleared_at: project.risk_hold_cleared_at ?? null,
  };
  if ((order.risk_recommendation ?? null) === next.risk_recommendation
      && (order.risk_level ?? null) === next.risk_level
      && (order.risk_hold_cleared_for ?? null) === next.risk_hold_cleared_for
      && (order.risk_hold_cleared_at ?? null) === next.risk_hold_cleared_at) {
    return order;
  }
  return { ...order, ...next };
}

/** What holds a row's purchase, if anything, and in what words: the refund first. */
export interface PurchaseHold { kind: "payment_hold" | "risk_hold"; label: string }

/**
 * ⚠ ONE RULE FOR BOTH HOLDS (Garrett, 2026-11-30, item 7b). The record that
 * holds the row's money and verdict -- its project for a Shopify group
 * (paymentRecordOf), the row itself for a standalone one, or a row the store
 * has resolved. Every forward move, the two automatic ones included, and the
 * vendor PDF ask this.
 */
export function purchaseHoldOf(record: (PaymentFields & RiskFields) | null | undefined): PurchaseHold | null {
  if (!record) return null;
  if (paymentHoldActive(record)) return { kind: "payment_hold", label: paymentHoldLabel(record.payment_status) };
  if (riskHoldActive(record)) return { kind: "risk_hold", label: riskHoldLabel(record) };
  return null;
}

export const ORDER_STAGES: OrderStage[] = [
  "New", "Entered", "In production", "At cross dock", "Delivered",
];

export const WARRANTY_STAGES: WarrantyStage[] = [
  "New claim", "In review", "Parts ordered", "Shipped", "Resolved",
];

export const CUSTOM_STAGES: CustomStage[] = [
  "New", "In review", "Ordered", "In production", "At cross dock", "Delivered",
];

/**
 * Samples ship from JK's own stock, so a Shopify fulfilment IS the shipment.
 * "Shipped" is what the customer sees; it used to say "Entered", which
 * described our bookkeeping rather than their parcel.
 */
export const SAMPLE_STAGES: SampleStage[] = [
  "New", "Shipped", "Delivered",
];

/**
 * Hardware is DROP-SHIP: the order is placed with the manufacturer, who ships
 * direct to the customer via UPS.
 *
 * New       arrived, nobody has looked at it
 * Ordered   placed with the manufacturer, waiting on dispatch
 * Shipped   dispatched -- REACHED BY ENTERING A TRACKING NUMBER
 * Delivered a human action; nothing tells us a parcel arrived
 *
 * ⚠ "Ordered" and "Shipped" are genuinely different states here, which is what
 * separates hardware from samples. A sample is picked off JK's own shelf and
 * posted the same day, so there is nothing to wait on between arriving and
 * shipping. Hardware waits on a manufacturer.
 */
export const HARDWARE_STAGES: HardwareStage[] = [
  "New", "Ordered", "Shipped", "Delivered",
];

/**
 * The vendors that mark a line as our own stock rather than a manufacturer's.
 * A line is a SAMPLE because its vendor is one of these.
 *
 * ⚠ BOTH NAMES, FOR GOOD (2026-12-31, the rebrand). The sample products' vendor
 * becomes "Sagewood & Brass" in Shopify on launch day, while every order placed
 * before it goes on saying "JK Cabinets 2 You". A name missing here would file
 * sample orders as CABINET orders, waiting on a manufacturer's acknowledgment
 * that never comes.
 *
 * Must match `shopify_products.vendor` as Shopify stores it. Compared
 * case-insensitively and trimmed via isSampleVendor, because a vendor name
 * typed into Shopify is not a value anyone validates.
 */
export const SAMPLE_VENDORS: readonly string[] = ["JK Cabinets 2 You", "Sagewood & Brass"];
const SAMPLE_SET = new Set(SAMPLE_VENDORS.map((v) => v.toLowerCase()));

export function isSampleVendor(vendor: string | null | undefined): boolean {
  return SAMPLE_SET.has(String(vendor ?? "").trim().toLowerCase());
}

/**
 * Every valid value of the `type` discriminator, in one place, so reads
 * and writes whitelist against the same list.
 */
export const ORDER_TYPES: OrderType[] = ["order", "warranty", "sample", "custom", "hardware"];

/**
 * The types a person can create BY HAND.
 *
 * Everything else arrives from Shopify: a cabinet order, a sample and a
 * hardware group are all groups of a PROJECT, split from one checkout by
 * vendor at ingest. A hand-made `order` row would have no project, no
 * shopify_id and no line items, while sitting on the cabinet stage pages
 * looking exactly like a real one.
 *
 * A custom job is contract work the OMS only records. A warranty claim is
 * raised in-app against an existing order. Those are the two.
 */
export const MANUAL_CREATABLE_TYPES: OrderType[] = ["custom", "warranty"];

/**
 * Id prefix per row type. Shared by the API insert and the store's
 * offline fallback so the two cannot drift.
 */
export const ID_PREFIX_BY_TYPE: Record<OrderType, string> = {
  order: "ORD",
  warranty: "WRN",
  sample: "SMP",
  custom: "CST",
  hardware: "HW",
};

/**
 * Which stage list to offer for a row, keyed by its type.
 *
 * Replaces the binary `tab === "orders" ? ORDER_STAGES : WARRANTY_STAGES`
 * that was duplicated in OrderModal and BulkActionBar. Samples map to
 * SAMPLE_STAGES (the three they actually use) while still being ORDERED by
 * ORDER_STAGE_ORDER in lib/stageLogic -- offering a subset is a UI choice,
 * the ordering is what backward-move detection reads.
 */
/**
 * NOT to be confused with STAGE_ORDER_BY_TYPE in lib/stageLogic.ts.
 *
 *   STAGE_ORDER_BY_TYPE  the FULL ordering, for index maths and
 *                        backward-move detection. Samples map to all five
 *                        ORDER stages, because they share the names.
 *   STAGE_LIST_BY_TYPE   the subset a type is OFFERED in the UI. Samples
 *                        get three: New, Entered, Delivered.
 *
 * A sample skipping "In production" is a forward move in the first and
 * simply absent from the second. Both are correct; keep them in step.
 */
export const STAGE_LIST_BY_TYPE: Record<OrderType, Stage[]> = {
  order: ORDER_STAGES,
  sample: SAMPLE_STAGES,
  warranty: WARRANTY_STAGES,
  custom: CUSTOM_STAGES,
  hardware: HARDWARE_STAGES,
};

/**
 * Dot colour per stage, across every flow.
 *
 * NOTE: near-identical maps are currently duplicated in OrderModal,
 * SLAClient, BulkActionBar, Sidebar (STAGE_DOT) and WarrantyClient
 * (WARRANTY_STAGE_ACCENT). This is the one shared copy; new code uses it,
 * and folding the existing five into it is a worthwhile tidy-up.
 */
export const STAGE_ACCENT: Record<string, string> = {
  // Standard order flow — samples share these names
  "New":           "#c97070",
  "Entered":       "#d4922a",
  "In production": "#c8b84a",
  "At cross dock": "#5a8db8",
  "Delivered":     "#8fbe70",
  // Warranty flow
  "New claim":     "#c97070",
  "In review":     "#d4922a",
  "Parts ordered": "#c8b84a",
  "Shipped":       "#5a8db8",
  "Resolved":      "#8fbe70",
  // Custom flow contributes one stage of its own; the rest reuse the
  // names above ("In review" is shared with warranty, same colour).
  "Ordered":       "#d0a63c",
};

/**
 * The next stage this row would advance to, per ITS OWN flow.
 *
 * Replaces hardcoded next-stage maps, which were all written against the
 * standard order flow. A custom order at "New" advances to "In review",
 * not "Entered" -- and "Entered" is not even in its flow, so advancing it
 * there would strand the row at a stage stageIndex() cannot resolve.
 *
 * Returns undefined at the last stage, or if the current stage is not in
 * the type's offered list (e.g. a sample sitting at "In production",
 * which is reachable but not offered).
 */
/**
 * Every group-handle suffix, in one place. Used to recover an order number
 * from a handle when project_id is somehow absent, and to recognise a
 * handle someone has pasted in.
 */
const GROUP_HANDLE_SUFFIXES = ["-CAB", "-HW", "-SMP", "-CST"] as const;

/**
 * The order number to SHOW a human. Never `order.id`.
 *
 * After the Project Orders migration `id` is an internal group handle
 * (SHO-1048-CAB) and the customer-facing number lives on the project
 * (SHO-1048). The customer sees "ORDER #1048", quotes it on the phone, and
 * types it into lookup; the suffix means nothing to them.
 *
 * project_id is authoritative. Stripping the suffix is a FALLBACK for a row
 * that has not been reshaped yet -- it should not normally fire, and if it
 * is firing widely then shapeOrder or the API select is dropping the column.
 *
 * A warranty claim has no project: its own id (WRN-0007) IS its number.
 */
/**
 * Parse a money value from a form field or an API body.
 *
 * Returns a rounded number, `null` for "explicitly cleared", or the string
 * "invalid" for anything that is neither. Callers must distinguish those --
 * silently coercing an unparseable price to 0 would record a job as free.
 *
 * Accepts what a person actually types: "$4,500.00" and 4500 both parse.
 * Negatives are rejected rather than stored; a refund is not a negative
 * job total, and nothing in the revenue query would know the difference.
 */
export function parseMoney(v: unknown): number | null | "invalid" {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) return "invalid";
  return Math.round(n * 100) / 100;
}

/**
 * A purchase. One Shopify checkout is one project, with one `orders` row per
 * product category beneath it.
 *
 * The project owns what belongs to the WHOLE purchase -- the customer, the
 * address, and the four money columns. A checkout has one total, so a sum over
 * `orders` would double-count any order with more than one group. That is
 * enforced, not conventional: orders_total_price_standalone_only forbids a
 * project-linked row from carrying a total at all.
 *
 * Custom jobs and warranty claims have NO project. They are standalone rows
 * with a NULL project_id.
 */
export interface Project {
  id: string;
  /** NULL for anything that did not come from a Shopify checkout. */
  shopify_id?: string | null;
  name?: string | null;
  source?: string | null;
  ship_to?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  payment_status?: string | null;
  payment_hold_cleared_for?: string | null;
  payment_hold_cleared_at?: string | null;
  /**
   * Shopify's fraud verdict and its acknowledgment (2026-11-30, item 7b;
   * migrations/2026-11-30-risk-hold.sql) -- see RISK_HOLD_VERDICTS. NULL on a
   * purchase from before the deploy. ⚠ Declared with the columns (above).
   */
  risk_recommendation?: string | null;
  risk_level?: string | null;
  risk_checked_at?: string | null;
  risk_hold_cleared_for?: string | null;
  risk_hold_cleared_at?: string | null;
  /** Nullable means UNKNOWN. Zero means actually zero -- free shipping is a
   *  real value, and the two must stay distinguishable. */
  subtotal_price?: number | null;
  total_tax?: number | null;
  total_shipping?: number | null;
  total_price?: number | null;
  created_at: string;
  updated_at?: string | null;
  /**
   * Archived as a whole PURCHASE. Groups in `orders` are hidden by lookup on
   * this, never by their own archived flag -- that column is for standalone
   * rows only: custom jobs AND warranty claims. See archivesAsOrder.
   *
   * ⚠ The column shipped in 2026-08-25-project-archive.sql and this
   * declaration did not: the field existed in the database and in the PATCH
   * route while invisible to every typed caller. Fifth time this shape has
   * bitten -- orders.shopify_id, SkuItem.vendor, Order.total_price, the
   * addOrder payload whitelist, and now this.
   */
  archived?: boolean;
  /**
   * WHEN this purchase was archived, cleared on restore -- non-null exactly
   * while `archived` is true. The Archive section sorts on it.
   */
  archived_at?: string | null;
  /**
   * Set when Shopify deleted or cancelled this purchase but warranty claims
   * refer to it, so it was kept and archived (2026-10-19). Null otherwise.
   */
  shopify_gone_at?: string | null;
  shopify_gone_how?: "deleted" | "cancelled" | null;
  /**
   * ONE owner for the whole purchase.
   *
   * Groups used to be claimed separately, so a designer who had finished the
   * cabinets could not close the purchase while somebody else sat on the
   * hardware. `orders.claimed_by` is now for STANDALONE rows only -- custom
   * jobs and warranty claims, which have no project.
   */
  claimed_by?: string | null;
  claimed_at?: string | null;
  /**
   * The customer's agreement to our policies, as the website sent it
   * (2026-10-07; migrations/2026-10-07-project-terms-consent.sql). Text, as
   * sent -- lib/consent reads, explains and formats it. NULL terms_agreed: no
   * consent recorded. ⚠ Declared in the same commit as the columns: a column
   * the type did not know has bitten this file five times (above).
   */
  terms_agreed?: string | null;
  terms_version?: string | null;
  consent_wording?: string | null;
  consent_source?: string | null;
  /**
   * Consent STAFF recorded (2026-10-13; migrations/2026-10-13-project-consent-
   * evidence.sql): the Help Scout conversation where the customer agreed by
   * email, who recorded it, and when. NULL on consent the website sent.
   */
  consent_evidence?: string | null;
  consent_recorded_by?: string | null;
  consent_recorded_at?: string | null;
  /**
   * The consent record completed (2026-11-03, feature 11;
   * migrations/2026-11-03-consent-record.sql): the Refund Policy's "Last
   * updated" date the customer agreed to -- the website's fifth attribute,
   * since 2026-10-29 -- and the checkout's IP address and browser as SHOPIFY
   * recorded them (lib/consent's readCheckout). Text, as sent; NULL when not
   * sent. ⚠ Declared in the same feature as the columns (above).
   */
  refund_policy_updated?: string | null;
  checkout_ip?: string | null;
  checkout_user_agent?: string | null;
}

/**
 * Is this row archived ON ITS OWN, rather than with a project?
 *
 * ⚠ A PROJECT IS THE UNIT OF ARCHIVING (decided 2026-09-15). Archive a
 * purchase and every group goes with it; restore it and every group comes
 * back. It is not possible, by intent, to archive one group of a purchase on
 * its own. `orders.archived` stays false on every project-linked row, and a
 * group is hidden by lookup on `projects.archived` -- two flags carrying one
 * fact is how SHO-1052 vanished from cabinet orders while still showing in
 * the projects hub.
 *
 * Standalone rows -- custom jobs and warranty claims, which have no project --
 * keep order-level archiving, and this is the one question that separates
 * them.
 *
 * ⚠ THIS IS NOT THE ENFORCEMENT. The database is, through
 * orders_archived_standalone_only (2026-09-16), and PATCH /api/orders/[id] and
 * /api/orders/bulk refuse `archived` on a project-linked row first, with a 422
 * that explains itself. This exists so that no control
 * offers what the server will refuse, and so that every archive control asks
 * the same question rather than each deciding for itself.
 */
export function archivesAsOrder(order: Pick<Order, "project_id">): boolean {
  return !order.project_id;
}

/** One entry into a stage: order_stage_events' `stage` and `entered_at`. */
export interface StageEvent { stage: string; at: string }

/**
 * The routes' one shaping of order_stage_events rows (2026-10-21, item 7):
 * every route that loads orders calls this, rather than a fourth copy of the
 * trail's inline mapping. Oldest first; a row missing either field is dropped.
 */
export function shapeStageEvents(rows: unknown): StageEvent[] {
  if (!Array.isArray(rows)) return [];
  return (rows as { stage?: string | null; entered_at?: string | null }[])
    .filter((r) => !!r && !!r.stage && !!r.entered_at && Number.isFinite(Date.parse(r.entered_at as string)))
    .map((r) => ({ stage: r.stage as string, at: r.entered_at as string }))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/**
 * ⚠ APPEND ONLY WHEN THE LAST RECORDED STAGE DIFFERS -- not when the order's
 * previous row did. After the actor's own move the store already shows the new
 * stage locally, so comparing with the old row would skip that move's event.
 * The time is the row's stage_entered_at: what the trigger recorded.
 */
export function withStageEvent(events: StageEvent[], stage: string, at: string | null | undefined): StageEvent[] {
  if (!at || !Number.isFinite(Date.parse(at))) return events;
  const last = events[events.length - 1];
  if (last && last.stage === stage) return events;
  return [...events, { stage, at }];
}

/** A new order that arrived without its events (a realtime insert, a create's answer): its creation entry. */
export function withCreationEvent<T extends { stage: string; stage_entered_at?: string | null; stage_events: StageEvent[] }>(order: T): T {
  return order.stage_events.length > 0 ? order
    : { ...order, stage_events: withStageEvent([], order.stage, order.stage_entered_at) };
}

/** When the order last entered this stage, or null if it never has (or before 2026-10-21's record began). */
export function lastEnteredAt(events: StageEvent[] | undefined, stage: string): string | null {
  const list = events ?? [];
  for (let i = list.length - 1; i >= 0; i--) if (list[i].stage === stage) return list[i].at;
  return null;
}

/**
 * The date an activity row is stamped with: Phoenix, always.
 *
 * ⚠ THE SERVER'S CLOCK IS UTC, AND THE BUSINESS IS IN ARIZONA. Written without
 * a timeZone, every row created after 5pm Phoenix carried TOMORROW's date --
 * the trail said work happened on a day it had not. Eleven writers already
 * passed `America/Phoenix` and four did not (the PATCH route, the claim-override
 * row, the warranty route and the client's optimistic label); this is the one
 * place to change, and to read when the format is questioned.
 *
 * ⚠ THE OTHER ELEVEN STILL SPELL IT OUT inline. They are correct, so this patch
 * left them alone rather than touching the webhook and the crons for a rename;
 * adopt this as each is next edited.
 */
export function activityDate(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "America/Phoenix",
  });
}

/**
 * A custom job's SPECIFICATIONS: what the customer actually chose, as the
 * designer records it. Stored in `orders.custom_specs`.
 *
 * ⚠ ONE SET IS ONE COMBINATION of manufacturer, door style and colour. A
 * kitchen whose island differs from its perimeter is TWO SETS under one area,
 * not one set carrying two styles. Everything about this shape follows from
 * that: areas hold sets, sets hold one of each.
 *
 * ⚠ IDS ARE GENERATED AND NEVER REUSED. A room's FILE GROUP carries the room's
 * id (`order_file_groups.spec_ref`), so renaming "Kitchen" to "Main Kitchen"
 * renames its group and cannot orphan a drawing. Removing a room DELETES its
 * group and files (Garrett, 2026-10-27); a style group has no group of its own
 * (one per room, 2026-10-28). Both done by the database functions that save
 * and remove a room, in the same transaction as the change.
 *
 * ⚠ `v` IS THE SHAPE'S VERSION, not the job's. It exists so a reader can tell
 * which shape it is holding rather than inferring it from which keys are
 * present — the same reason the website's payload carries form_version.
 *
 * ⚠ v2 (2026-09-30) GAVE EVERY AREA A `rev`: the room's revision, set by the
 * database on each save of that room. A save names the revision it started
 * from and is refused if the room has moved on, so two tabs cannot silently
 * overwrite one room -- and saving Kitchen never conflicts with saving Bath.
 * orders_custom_specs_valid holds every stored document to v2.
 *
 * This is NOT the customer's request. That lives in `orders.quote_submission`,
 * written once at ingest and never edited.
 */
export interface CustomSpecSet {
  id: string;
  name: string;
  manufacturer?: string;
  door_style?: string;
  color?: string;
  notes?: string;
}

export interface CustomSpecArea {
  id: string;
  name: string;
  /** The room's revision, set by the database on every save of the room. A
   *  save sends the one it started from as `base_rev`; it never sets this. */
  rev: number;
  sets: CustomSpecSet[];
}

export interface CustomSpecs {
  v: 2;
  areas: CustomSpecArea[];
}

export const EMPTY_CUSTOM_SPECS: CustomSpecs = { v: 2, areas: [] };

/**
 * Read whatever is in the column as specs, or nothing.
 *
 * ⚠ TOTAL, ON PURPOSE. The column is jsonb and nullable: a row with no specs
 * holds null, and a document of a shape this build does not know -- a future
 * `v` -- must render as "no specs yet" rather than throwing inside a modal. An
 * unknown `v` is refused rather than guessed.
 *
 * ⚠ A RENDERER, NOT A GATE. It skips what it cannot read. What may be STORED is
 * decided by custom_specs_problem() in the database, which is strict, and
 * every document that function accepts reads back here field for field.
 *
 * ⚠ IT COPIES FIELD BY FIELD, so a field it does not name is gone in every
 * browser -- the shapeOrder lesson one level down. `rev` is why this says so.
 */
export function readCustomSpecs(raw: unknown): CustomSpecs {
  if (!raw || typeof raw !== "object") return EMPTY_CUSTOM_SPECS;
  const doc = raw as { v?: unknown; areas?: unknown };
  if (doc.v !== 2 || !Array.isArray(doc.areas)) return EMPTY_CUSTOM_SPECS;
  const areas: CustomSpecArea[] = [];
  for (const a of doc.areas) {
    if (!a || typeof a !== "object") continue;
    const area = a as { id?: unknown; name?: unknown; rev?: unknown; sets?: unknown };
    if (typeof area.id !== "string" || typeof area.name !== "string") continue;
    if (typeof area.rev !== "number" || !Number.isInteger(area.rev) || area.rev < 1) continue;
    const sets: CustomSpecSet[] = [];
    for (const s of Array.isArray(area.sets) ? area.sets : []) {
      if (!s || typeof s !== "object") continue;
      const set = s as Record<string, unknown>;
      if (typeof set.id !== "string" || typeof set.name !== "string") continue;
      sets.push({
        id: set.id,
        name: set.name,
        manufacturer: typeof set.manufacturer === "string" ? set.manufacturer : "",
        door_style: typeof set.door_style === "string" ? set.door_style : "",
        color: typeof set.color === "string" ? set.color : "",
        notes: typeof set.notes === "string" ? set.notes : "",
      });
    }
    areas.push({ id: area.id, name: area.name, rev: area.rev, sets });
  }
  return { v: 2, areas };
}

/** A room or style-group id: the shape newSpecId makes and custom_specs_problem() requires. */
export const SPEC_ID_RE = /^[as]_[0-9a-f]{8}$/;

// (specRefLocation, specRefResolves, AttachmentBin and attachmentBin -- the Files
// tab's old bins -- went with file groups, item 56, 2026-10-28.)

/**
 * A new id for an area or a set.
 *
 * ⚠ PREFIXED so an id says what it is -- "a_" a room, "s_" a style group --
 * without loading the specs. A room's FILE GROUP carries its id as spec_ref.
 */
export function newSpecId(kind: "area" | "set"): string {
  return `${kind === "area" ? "a" : "s"}_${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * Is this row archived -- on its own, or through its PURCHASE?
 *
 * ⚠ ONE QUESTION, BOTH SIDES (2026-09-16). The six write routes refuse an
 * archived row (lib/archived.ts, which re-exports this) and the modal hides the
 * controls those routes would refuse. Asking it twice in two files is how a
 * screen ends up offering what the server rejects.
 *
 * A standalone row carries `archived` itself. A project-linked group never does
 * -- orders_archived_standalone_only forbids it -- so its purchase is the only
 * place the answer lives. `null` for the project of a group means "not known",
 * and the caller decides: the routes refuse, the modal keeps its controls until
 * the store has the project.
 */
export function archivedVia(
  order: { archived?: boolean | null; project_id?: string | null },
  project: { archived?: boolean | null } | null | undefined,
): "purchase" | "row" | null {
  if (project?.archived) return "purchase";
  if (order.archived) return "row";
  return null;
}

/**
 * Is `stage` one this type's UI actually OFFERS?
 *
 * ⚠ THIS IS A DIFFERENT QUESTION FROM `isStageAllowedForType`, and the two have
 * looked like one question for long enough to cause a bug.
 *
 *   isStageAllowedForType  reads STAGE_ORDER_BY_TYPE -- "does the index maths
 *                          work for this stage". That map deliberately points
 *                          `sample` at the full five-stage ORDER_STAGE_ORDER,
 *                          because samples share it for backward-move detection
 *                          and fieldsToClearOnBackwardMove. It cannot be
 *                          narrowed without breaking both.
 *
 *   isStageOfferedForType  reads STAGE_LIST_BY_TYPE -- the flow a row can
 *                          actually take. A sample runs New -> Shipped ->
 *                          Delivered. Three stages, not five. (This said
 *                          "New -> Entered"; SAMPLE_STAGES is New, Shipped,
 *                          Delivered. Corrected 2026-10-20.)
 *
 * The gap between them was live: the server would have accepted
 * `PATCH { stage: "In production" }` on a SAMPLE, landing it at a stage its own
 * rail cannot draw and its own page does not list. `DateEditor` would have sent
 * exactly that -- it offered production dates to a sample, and saving a start
 * date auto-advances. That caller was fixed on 2026-08-25; this closes the hole
 * in the guard itself, so the next caller cannot reopen it.
 *
 * An UNKNOWN type falls back to the union, matching isStageAllowedForType: a
 * row with a corrupted `type` stays editable rather than becoming stuck.
 */
export function isStageOfferedForType(stage: string, type?: string | null): boolean {
  // STAGE_LIST_BY_TYPE is Record<OrderType, Stage[]>, so a plain string
  // cannot index it. Narrow through ORDER_TYPES rather than casting: an
  // unrecognised type then takes the fallback below instead of reading
  // undefined through a cast that hides the case.
  const known = ORDER_TYPES.find((t) => t === type);
  const offered = known ? STAGE_LIST_BY_TYPE[known] : undefined;
  if (!offered) return true;
  return (offered as readonly string[]).includes(stage);
}

/**
 * ⚠ WHAT A ROW'S "SOURCE" READS AS, IN ONE PLACE (2026-10-19). A warranty claim
 * is "Warranty" (Garrett, 2026-10-15: "claim" is the customer's word); a row
 * from Shopify is "Shopify"; anything else is "Custom" -- `source` holds only
 * "Shopify" or "Manual", and a hand-made row was a custom job when this label
 * was first written. A claim's `source` is "Manual" too, which is why the
 * modal's `source === "Manual" ? "Custom"` and the table's
 * `isShopify ? "Shopify" : "Custom"` both called a claim "Custom". Every place
 * that names a source asks this; colours still follow `source`.
 */
export function sourceLabel(order: Pick<Order, "type" | "source">): "Warranty" | "Shopify" | "Custom" {
  if (order.type === "warranty") return "Warranty";
  return order.source === "Shopify" ? "Shopify" : "Custom";
}

export function displayOrderNumber(order: Pick<Order, "id" | "project_id">): string {
  if (order.project_id) return order.project_id;
  for (const suffix of GROUP_HANDLE_SUFFIXES) {
    if (order.id.endsWith(suffix)) return order.id.slice(0, -suffix.length);
  }
  return order.id;
}

/**
 * Does a search term match this row's order number?
 *
 * Accepts BOTH forms deliberately. A customer says "1048" or "#1048"; a
 * staff member pastes "SHO-1048-CAB" straight out of a log line or a
 * webhook outcome. A search that rejects the handle it just displayed in
 * the logs is a search people stop trusting.
 *
 * Normalisation matches OPERATIONS section 2: strip #, trim, uppercase.
 */
/**
 * Trailing legal suffixes stripped before taking a company's last token.
 * "Sunrise Builders LLC" must not become "LLC-SHO-1048", which identifies
 * nothing and is identical for every company customer.
 */
const LEGAL_SUFFIXES = new Set([
  "llc", "l.l.c.", "inc", "inc.", "incorporated",
  "ltd", "ltd.", "limited", "co", "co.", "corp", "corp.",
  "llp", "lp", "plc",
]);

/**
 * The reference a MANUFACTURER sees: `Battles-SHO-1048`.
 *
 * Last name, hyphen, order number. Garrett's reason: it makes tracking an
 * order through the manufacturer far easier than an opaque id. Internal --
 * never shown to a customer, who knows only "ORDER #1048".
 *
 * Built on the ORDER NUMBER, not the group handle, so every group of a
 * project quotes the same reference. Three edge cases, all deliberate:
 *
 *   "Cher"                  -> Cher-SHO-1048       (one token: use it)
 *   "Sunrise Builders LLC"  -> Builders-SHO-1048   (suffix stripped)
 *   ""                      -> SHO-1048            (no dangling hyphen)
 *
 * ⚠ Reads `name` off the ORDER row. The Project Orders migration COPIED
 * that column to projects rather than moving it, so this works today; when
 * the follow-up migration drops it, this must read through the project.
 */
export function poReference(
  order: { id: string; project_id?: string | null; name?: string | null },
): string {
  const number = displayOrderNumber(order);
  const tokens = String(order.name ?? "").trim().split(/\s+/).filter(Boolean);
  const meaningful = tokens.filter(
    t => !LEGAL_SUFFIXES.has(t.replace(/[.,]+$/, "").toLowerCase()));
  const pick = meaningful.length > 0 ? meaningful : tokens;
  // Strip trailing punctuation from the token we KEEP, not only from the
  // one we test: "Acme Cabinets, Inc." drops "Inc." correctly and would
  // otherwise yield "Cabinets,-SHO-1051", comma and all, in a document
  // sent to a manufacturer.
  const last = (pick[pick.length - 1] ?? "").replace(/[.,]+$/, "");
  // No name is better than a leading hyphen: "-SHO-1048" reads as a typo
  // to whoever receives the PDF.
  return last ? `${last}-${number}` : number;
}

export function matchesOrderNumber(
  order: Pick<Order, "id" | "project_id">,
  term: string,
): boolean {
  const q = term.replace(/#/g, "").trim().toUpperCase();
  if (!q) return false;
  return order.id.toUpperCase().includes(q)
    || displayOrderNumber(order).toUpperCase().includes(q);
}

export function nextStageFor(order: Pick<Order, "type" | "stage">): Stage | undefined {
  const list = STAGE_LIST_BY_TYPE[order.type] ?? STAGE_LIST_BY_TYPE.order;
  const i = list.indexOf(order.stage);
  if (i < 0) return undefined;
  return list[i + 1];
}

/**
 * Per-type wording for the create-order modal, in one place so a new type
 * cannot ship showing warranty labels on its form.
 */
/**
 * Plural label per row type, for pages that list every type side by side
 * (/sla, the dashboard rollup).
 *
 * Record<OrderType, string> is load-bearing: adding a type to the union
 * without adding a label here is a COMPILE ERROR, which is how the missing
 * hardware category on /sla was caught rather than shipped as an empty
 * column.
 *
 * Declaration order IS display order -- consumers map over Object.keys,
 * and JS guarantees insertion order for non-integer string keys. Reorder
 * these lines to reorder the page; do not sort them alphabetically.
 */
export const TYPE_LIST_LABEL: Record<OrderType, string> = {
  order:    "Standard orders",
  custom:   "Custom orders",
  sample:   "Sample orders",
  hardware: "Hardware",
  warranty: "Warranty claims",
};

export const TYPE_UI: Record<OrderType, {
  createTitle: string;
  createCta: string;
  detailLabel: string;
  detailPlaceholder: string;
}> = {
  order: {
    createTitle: "Add order",
    createCta: "Create order",
    detailLabel: "Description",
    detailPlaceholder: "e.g. Full kitchen · shaker",
  },
  custom: {
    createTitle: "Add Custom Order",
    createCta: "Create order",
    detailLabel: "Description",
    detailPlaceholder: "e.g. Full kitchen · shaker",
  },
  sample: {
    createTitle: "Add sample order",
    createCta: "Create order",
    detailLabel: "Description",
    detailPlaceholder: "e.g. Door sample · Painted Linen",
  },
  warranty: {
    createTitle: "New warranty claim",
    createCta: "Log claim",
    detailLabel: "Issue description",
    detailPlaceholder: "e.g. Door hinge alignment",
  },
  hardware: {
    createTitle: "Add hardware",
    createCta: "Create group",
    detailLabel: "Description",
    detailPlaceholder: "e.g. Bar pulls \u00b7 satin brass",
  },
};

export const STAGE_STATUS: Record<string, "red" | "amber" | "green"> = {
  New: "red", Entered: "amber", "In production": "green",
  "At cross dock": "amber", Delivered: "green",
  "New claim": "red", "In review": "amber", "Parts ordered": "amber",
  "Shipped": "amber", Resolved: "green",
};

export const MEMBER_COLORS: Record<string, string> = {
  AX: "bg-blue-900 text-blue-300 border-blue-700",
  BR: "bg-teal-900 text-teal-300 border-teal-700",
  DN: "bg-amber-900 text-amber-300 border-amber-700",
  CA: "bg-rose-900 text-rose-300 border-rose-700",
};

export const SEED_TEAM: TeamMember[] = [
  { id: "1", username: "ax", name: "Alex",  initials: "AX", role: "admin",  avatarColor: "blue",  active: true },
  { id: "2", username: "br", name: "Brett", initials: "BR", role: "member", avatarColor: "teal",  active: true },
  { id: "3", username: "dn", name: "Dana",  initials: "DN", role: "member", avatarColor: "amber", active: true },
  { id: "4", username: "ca", name: "Casey", initials: "CA", role: "member", avatarColor: "rose",  active: true },
];

export const SEED_ORDERS: Order[] = [];
export const SEED_WARRANTIES: Order[] = [];
