import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireOrderClaim, withClaimOverrideLog, type ClaimOverrideLog, cleanInput, rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { writeOrderToShopify } from "@/lib/shopifyOrderWrite";
import { ALLOWED_STAGES, isStageAllowedForType, isBackwardsMove, verifyAdminPin, fieldsToClearOnBackwardMove, describeFieldsCleared } from "@/lib/stageGuards";
import { isPaymentHoldStatus, paymentHoldLabel, paymentRecordOf, riskHoldActive, riskHoldLabel, parseMoney, isStageOfferedForType, activityDate, shapeStageEvents, type OrderType, type Stage } from "@/lib/data";
import { purchaseOf, archivedVia, archivedReadOnly } from "@/lib/archived";
import { trackingTargetStage, typeRecordsTracking, type OrderCategory } from "@/lib/categories";
import { pushClaimNotes } from "@/lib/claimHelpScout";
import { removeOrderFiles } from "@/lib/orderFiles";
import { orderAckLines } from "@/lib/acknowledgments";
import { proofLineStates, proofRequirementMet } from "@/lib/deliveryProof";
import { lookupVendorsForSkus } from "@/lib/vendorLookup";
import { requirementsFor, typeEverRequires } from "@/lib/requirements";
import { mergeStaffLineEdits } from "@/lib/lineFields";
import { shipDateEdit } from "@/lib/shipDateEdits";
import { cabinetVendorsOf, vendorShipDate, type ShipGroup } from "@/lib/shipDates";
import { isWaypointVendor } from "@/lib/vendorFamily";

/** Push order updates back to Shopify */
async function syncToShopify(
  shopifyId: string,
  updates: {
    stage?: string;
    production_start_date?: string | null;
    production_est_finish_date?: string | null;
    delivery_date?: string | null;
    delivery_window?: string;
    delivery_notes?: string;
    notes?: string;
    /**
     * A MIXED cabinet order's lines (2026-11-03, feature 10; Garrett: Shopify
     * "just shows the one date not the three lines"): "<line> Production" and
     * "<line> Delivery Target" each, removed when it has no date.
     */
    lines?: { name: string; production: string | null; target: string | null }[];
  }
) {
  // ⚠ THROUGH writeOrderToShopify (2026-11-04, item 5 part 1): the order read
  // first over GraphQL, and NOTHING written if that read fails. This read over
  // REST 2024-01 and PUT the whole attribute list back -- after a failed read,
  // an empty list plus this save's entries, which erased the order's other
  // Additional details, the customer's consent among them. What is set and
  // removed below is unchanged; the tags still merge, never replace.
  const set: Record<string, string> = {};
  const remove: string[] = [];
  if (updates.stage !== undefined) set["Production Stage"] = updates.stage;
  if (updates.production_start_date !== undefined) set["Production Start Date"] = updates.production_start_date ?? "";
  if (updates.production_est_finish_date !== undefined) set["Est. Production Finish"] = updates.production_est_finish_date ?? "";
  if (updates.delivery_date !== undefined) set["Delivery Date"] = updates.delivery_date ?? "";
  if (updates.delivery_window !== undefined) set["Delivery Window"] = updates.delivery_window;
  if (updates.delivery_notes !== undefined) set["Delivery Notes"] = updates.delivery_notes;
  for (const l of updates.lines ?? []) {
    if (l.production) set[`${l.name} Production`] = l.production; else remove.push(`${l.name} Production`);
    if (l.target) set[`${l.name} Delivery Target`] = l.target; else remove.push(`${l.name} Delivery Target`);
  }
  if (!shopifyId) return { ok: false, error: "Missing Shopify order id" };
  return writeOrderToShopify(shopifyId, {
    set, remove,
    ...(updates.notes !== undefined ? { note: updates.notes } : {}),
    ...(updates.stage !== undefined ? { stage: String(updates.stage) } : {}),
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const { data, error } = await supabase
    .from("orders")
    .select("*, order_activity(*), order_stage_events(stage, entered_at)")
    .eq("id", id)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 404 });

  const shaped = {
    ...data,
    activity: (data.order_activity ?? [])
      .sort((a: { created_at: string }, b: { created_at: string }) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
      .map((a: { text: string; time: string; created_at: string }) => ({ text: a.text, time: a.time, at: a.created_at })),
    order_activity: undefined,
    stage_events: shapeStageEvents(data.order_stage_events),
    order_stage_events: undefined,
  };

  return NextResponse.json({ data: shaped });
}

// ⚠ WRAPPED so an admin's override of a claim reaches the trail only if this
// request succeeds. See ClaimOverrideLog in lib/auth.
/**
 * ⚠ WHO THE CUSTOMER IS -- name, contact, location (2026-10-26, item 8 step
 * 3b; Garrett). They change ONLY on what the OMS made: a custom job or a
 * warranty claim. A Shopify order's come from Shopify, and an OMS copy that
 * differed would be checked against acknowledgments as if it were the truth.
 * Before this, nothing sent them -- and the route accepted them on any row.
 */
const CUSTOMER_FIELDS = ["name", "customer_email", "customer_phone", "ship_to"] as const;
type CustomerField = typeof CUSTOMER_FIELDS[number];
const CUSTOMER_FIELD_MAX: Record<CustomerField, number> = { name: 200, customer_email: 254, customer_phone: 40, ship_to: 500 };
const CUSTOMER_FIELD_LABEL: Record<CustomerField, string> = { name: "Name", customer_email: "Email", customer_phone: "Phone", ship_to: "Project location" };

export const PATCH = withClaimOverrideLog(async function PATCH(
  overrides: ClaimOverrideLog,
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  // Rate-limit per-user-ish (by IP) at the same shape as the listing route.
  // Heavier than GET because each PATCH can fan out to a Shopify writeback.
  const limited = await rateLimitOr429(req, 30, 60_000, "orders:patch");
  if (limited) return limited;
  const { id } = await params;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // ⚠ SPECIFICATIONS ARE NOT SAVED HERE ANY MORE (2026-09-30). They go through
  // POST /api/orders/[id]/specs, one room at a time, checked against the room's
  // revision. REFUSED rather than ignored: a tab still running the old panel
  // sends the whole document here, and silently dropping the field would answer
  // 200 for a save that never happened.
  if (body.custom_specs !== undefined) {
    return NextResponse.json(
      {
        error: "custom_specs_moved",
        message: "Job specifications are now saved one room at a time. Reload the page, then save again.",
      },
      { status: 422 },
    );
  }

  // ── Load the current row up front ─────────────────────────────────────
  // Previously the handler did three separate SELECTs against `orders`:
  // one for stage validation, one for the Entered-attachment gate, one
  // for the production-date auto-advance branch. We do it once here and
  // reuse `currentStage` everywhere downstream. (The post-update read
  // for Shopify writeback at the bottom is unavoidable — that needs the
  // values AFTER the update has been applied.)
  const { data: currentRow } = await supabase
    .from("orders")
    // ⚠ carrier is here so a CARRIER-ONLY edit can be compared and recorded.
    // Without the stored value the activity block could only see the number
    // change, and correcting a carrier wrote nothing at all.
    // ⚠ production_start_date is here for the In production GATE below. It has
    // to be read before the update is applied, because the gate must accept a
    // request that supplies the date and the stage together.
    // ⚠ The other three dates are here so the activity block can tell a date
    // that CHANGED from one that was merely sent (2026-10-14) -- see there.
    // ⚠ sku_items is here for a SHOPIFY group's line edit (2026-10-29): the
    // stored lines are the base, and only their staff fields change -- see
    // mergeStaffLineEdits below.
    .select("stage, type, archived, payment_status, payment_hold_cleared_for, project_id, tracking_number, carrier, production_start_date, production_est_finish_date, delivery_date, scheduled_delivery_date, name, customer_email, customer_phone, ship_to, delivery_method, sku_items, vendor, vendor_ship_dates, ship_checks, shipped_in_shopify, vendor_start_dates, vendor_delivery_targets")
    .eq("id", id)
    .single();
  if (!currentRow) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  const currentStage: string = currentRow.stage;
  // The row's type decides WHICH stage ordering applies. Stage names are
  // shared across flows now, so every stage comparison below needs it.
  const currentType: string = currentRow.type ?? "order";

  // ⚠ ONE READ OF THE PURCHASE, USED TWICE: the archived rule below, and the
  // payment hold further down. It moved up here from the hold block on
  // 2026-09-16 so the archived rule could ask it without a second query. A
  // purchase that cannot be read refuses the request -- see purchaseOf.
  const purchase = await purchaseOf(currentRow);
  if (purchase instanceof NextResponse) return purchase;

  // ── Archiving: the project is the only truth ──────────────────────────
  //
  // ⚠ A PROJECT-LINKED ROW IS NEVER ARCHIVED ON ITS OWN (decided 2026-09-15).
  // A purchase is archived through PATCH /api/projects/[id], which leaves
  // `orders.archived` false on every group and hides them by lookup. This
  // route used to set the group flag happily, so SHO-1052 was archived as a
  // project AND as two groups; restoring the project cleared only the flag
  // that route owns, and the order stayed invisible in cabinet orders while
  // showing in the projects hub.
  //
  // Refused in BOTH directions. A restore sent for a group is the same second
  // copy of the fact, and accepting it as a harmless no-op would report a
  // success for something that was never allowed.
  //
  // Standalone rows -- custom jobs and warranty claims, which have no project
  // -- keep order-level archiving. Same split, and the same shape of refusal,
  // as total_price further down.
  //
  // ABOVE THE OWNERSHIP GATE because this is a statement about the row, not
  // about who is asking. It was also placed here, on 2026-09-16, because the
  // gate then wrote its admin-override row immediately and a refusal below it
  // left that row behind. The gate now only records the override and
  // withClaimOverrideLog writes it on success, so placement no longer matters
  // for the trail -- see ClaimOverrideLog in lib/auth.
  if (body.archived !== undefined) {
    if (typeof body.archived !== "boolean") {
      return NextResponse.json({ error: "archived (boolean) required" }, { status: 422 });
    }
    // ⚠ A CLAIM ENTERS THE ARCHIVE BY BEING CLOSED (2026-10-13), with its
    // outcome -- never archived bare. Its restore stays here, and reopens it.
    if (body.archived === true && currentRow.type === "warranty") {
      return NextResponse.json(
        { error: "close_claim_instead", message: "Close the claim instead, as Approved or Denied: that is how a claim goes into the archive." },
        { status: 422 },
      );
    }
    if (currentRow.project_id) {
      return NextResponse.json(
        {
          error: "archived_not_allowed",
          project_id: currentRow.project_id,
          message: `This order is part of ${currentRow.project_id}. Archive or restore the project instead -- every order in it goes together.`,
        },
        { status: 422 },
      );
    }
  }

  // ── An archived row is read-only ──────────────────────────────────────
  //
  // ⚠ THE ONE REQUEST AN ARCHIVED ROW ACCEPTS IS ITS OWN RESTORE: `{archived:
  // false}` and nothing else. Anything else -- a stage move, dates, notes, a
  // tracking number, an acknowledgement of a refund -- is refused, whoever is
  // asking. A group whose PURCHASE is archived is refused outright, restore
  // included: that goes through PATCH /api/projects/[id], and the block above
  // has already said so in better words.
  //
  // Above the ownership gate, like the archiving rule: a statement about the
  // row, not about who is asking.
  const archivedState = archivedVia(currentRow, purchase);
  if (archivedState) {
    const restoringThisRow =
      archivedState === "row"
      && body.archived === false
      && Object.keys(body).length === 1;
    if (!restoringThisRow) return archivedReadOnly(currentRow, archivedState);
  }

  // ── Ownership gate ────────────────────────────────────────────────────
  //
  // ⚠ ONE IMPLEMENTATION, IN lib/auth. This was written out here first and
  // was the only copy; three upload routes then needed the same rule.
  // Leaving this one hand-written while they used a helper is how the
  // client and server gates drifted apart on 09-08. The helper also records
  // the admin override, which is why nothing below writes one; the PATCH
  // wrapper writes it only if this request ends in a 2xx.
  //
  // Everything past this point mutates the row, so the gate sits above all
  // of it rather than on the stage move alone -- a second person retyping
  // the dates or the tracking number is the same duplicated work as a
  // second person moving the stage.
  const claimGate = await requireOrderClaim(id, auth.session, overrides);
  if (claimGate instanceof NextResponse) return claimGate;

  // ── Stage validation & backward-PIN gate ──────────────────────────────
  // Mirrors `/api/orders/bulk` — the single-order PATCH previously accepted
  // any string for `body.stage` and skipped the admin-PIN check, so a
  // direct API call could bypass the modal's PIN dialog entirely.
  if (body.stage !== undefined) {
    if (typeof body.stage !== "string" || !ALLOWED_STAGES.has(body.stage)) {
      return NextResponse.json(
        { error: "Invalid stage value" },
        { status: 422 },
      );
    }
    // ALLOWED_STAGES is the UNION of every flow, so the check above accepts
    // a warranty stage on a custom order. Not hypothetical: on 2026-08-19
    // QUO-1787174567522 was moved to "Parts ordered" and stranded there --
    // no stage tab matched it and stageIndex returned -1.
    //
    // currentType comes from the DATABASE row, never from the body. A
    // client that could name its own type could name one whose flow
    // contains the stage it wanted.
    // ⚠ STILL BOTH, though they now agree for every type.
    //
    // They differed for SAMPLES until 2026-08-25: the index map pointed at the
    // five-stage cabinet flow while the real flow was three, so this route
    // would have accepted "In production" on a sample. The Entered -> Shipped
    // rename gave samples their own array and the gap closed.
    //
    // Both are kept because they ask different questions and could legitimately
    // diverge again -- one is an ORDERING for index maths, the other the LIST a
    // rail draws. A dev-time check in lib/stageLogic.ts now shouts if they stop
    // agreeing, so a future divergence surfaces there rather than here.
    if (!isStageAllowedForType(body.stage, currentType)
        || !isStageOfferedForType(body.stage, currentType)) {
      return NextResponse.json(
        {
          error: "stage_not_in_flow",
          message: `"${body.stage}" is not a stage in the ${currentType} flow`,
        },
        { status: 422 },
      );
    }
    if (isBackwardsMove(currentStage, body.stage, currentType)) {
      if (!verifyAdminPin(body.admin_pin)) {
        return NextResponse.json(
          { error: "admin_pin_required", message: "Backwards moves require admin PIN" },
          { status: 403 },
        );
      }
    }
  }

  // ── Server-side stage gate ────────────────────────────────────────────
  // Moving an order to "Entered" requires at least one attachment. This
  // matches the client-side gate in lib/stageGates.ts and prevents direct
  // API calls from bypassing the rule. Admin role override is NOT provided —
  // attachments are a hard requirement. Only fires on the New → Entered
  // transition (re-saving an already-Entered order with stage="Entered"
  // shouldn't re-check attachments).
  //
  // SAMPLES ARE EXEMPT. They ship from JK's own stock under the
  // "JK Cabinets 2 You" vendor, so there is no manufacturer
  // acknowledgment to attach. Keyed on the type read from the DB, not on
  // anything the client sends. Samples still have to be claimed.
  //
  // ⚠ THE OVERRIDE IS A REASON, NOT A FLAG, and it is read only when the
  // check has actually failed. `&& !body.override_ack` sat in this
  // condition, so an override skipped the gate outright: a row whose
  // acknowledgment was green recorded a bypass of a check that would have
  // passed, and a row without one recorded nothing at all. Same contract as
  // the delivery-proof override below -- refused without a reason, written
  // to the activity trail with the name of whoever gave it.
  //
  // ⚠ ASKED OF lib/requirements, NOT OF A TYPE LIST. This read
  // `currentType !== "sample"`, which could never fire: New -> Entered
  // exists only in the cabinets flow, because no other type has an Entered
  // stage. A clause that reads as a rule and decides nothing is how the
  // delivery gate ended up enforcing the wrong document against custom.
  //
  // The current stage is the right question here: this gate is about
  // leaving New, not about reaching Entered from anywhere.
  const ackRequired = requirementsFor({
    type: currentType as OrderType, stage: currentStage as Stage,
  }).some((r) => r.id === "ack_or_attachment");

  let ackOverrideReason: string | null = null;
  if (body.stage === "Entered" && ackRequired) {
    // ⚠ EVERY CABINET LINE ITS OWN ACKNOWLEDGMENT (2026-11-02, feature 10):
    // Waypoint's checked and matching, HCI's and J&K's received; "any file" no
    // longer stands in. See ackRequirementMet. The refusal names the lines.
    const ack = await orderAckLines(id);
    if (!ack?.met) {
      const reason =
        typeof body.override_ack === "string"
          ? cleanInput(body.override_ack).trim().slice(0, 300)
          : "";
      if (!reason) {
        const waiting = (ack?.vendors ?? []).filter((v) => ack!.states[v] !== "met")
          .map((v) => `${v} (${ack!.states[v] === "failed" ? "its acknowledgment did not match" : ack!.states[v] === "stale" ? "the order changed since its acknowledgment" : "no acknowledgment yet"})`);
        return NextResponse.json(
          { error: waiting.length
              ? `Before Entered, every cabinet line needs its acknowledgment: ${waiting.join("; ")}.`
              : "Before Entered, every cabinet line needs its acknowledgment, and this order's lines could not be named." },
          { status: 400 },
        );
      }
      ackOverrideReason = reason;
    }
  }

  // ── Production dates gate ───────────────────────────────────
  //
  // ⚠ THE MANUFACTURER GIVES DATES BEFORE PRODUCTION STARTS, within a day or
  // two of the order being placed. So a row reaching In production without a
  // start date is a skipped step, not an honest record of an unknown.
  //
  // It is also unrecoverable without a person noticing: `production-complete`
  // advances on `production_est_finish_date <= today`, so a row that arrives
  // here dateless can never leave by itself.
  //
  // ⚠ ACCEPTS THE DATE IN THE SAME REQUEST. A PATCH carrying both the stage and
  // the date is exactly what the modal sends when somebody fills the field and
  // advances in one action; refusing it would make the gate fire on the very
  // request that satisfies it.
  //
  // The AUTO-ADVANCE at the bottom of this file is unaffected: it fires only
  // when `body.stage === undefined`, so it never reaches this branch.
  //
  // ⚠ THE TABLE DECIDES WHETHER, THE BODY DECIDES WHETHER THIS REQUEST
  // SATISFIES IT. `requirementsFor` answers from the stored row, and the
  // modal sends the date and the stage in one PATCH -- so deriving the
  // whole check would refuse the request that satisfies it. `gates` is
  // descriptive: it cannot express "and the request may supply it".
  const startDateRequired = requirementsFor({
    type: currentType as OrderType, stage: currentStage as Stage,
  }).some((r) => r.id === "production_start_date");

  if (body.stage === "In production" && startDateRequired) {
    const incoming = body.production_start_date;
    const startDate = incoming !== undefined
      ? incoming
      : currentRow.production_start_date;
    if (!startDate) {
      return NextResponse.json(
        { error: "Set a production start date before marking this order In production" },
        { status: 400 },
      );
    }
  }

  // ── Payment hold ───────────────────────────────────────
  // financial_status already reaches us on orders/updated, so a refund is
  // known within seconds. Nothing acted on it until now: a refunded order
  // could move through Entered, production and delivery unnoticed.
  //
  // FORWARD moves only. A backward move, an archive or a date edit stays
  // open -- a refunded order usually needs walking BACK, and blocking that
  // would strand it exactly when someone is undoing the damage.
  //
  // The acknowledgement records WHICH status was cleared, so clearing
  // partially_refunded does not pre-clear a later full refund.
  //
  // ⚠ READ FROM THE PURCHASE, NOT THE GROUP (2026-09-16). A Shopify checkout's
  // payment status and its acknowledgement live on the PROJECT. This read the
  // group's copy -- kept equal to the project's only by a second, unchecked
  // webhook write -- and stored the acknowledgement per group, so a two-group
  // refund had to be acknowledged twice. See paymentRecordOf.
  //
  // The purchase was read at the top of the route and refused there if it
  // could not be, so a possibly-refunded order is never edited because a read
  // failed. It is the same record the archived rule above asks.
  const money = paymentRecordOf(currentRow, purchase) ?? {};
  const holdStatus = String(money.payment_status ?? "");
  const holdCleared = String(money.payment_hold_cleared_for ?? "");
  const holdActive =
    isPaymentHoldStatus(holdStatus)
    && holdCleared.trim().toLowerCase() !== holdStatus.trim().toLowerCase();

  let paymentHoldAck: string | null = null;
  if (holdActive) {
    const reason =
      typeof body.acknowledge_payment_hold === "string"
        ? cleanInput(body.acknowledge_payment_hold).trim().slice(0, 300)
        : "";
    if (reason) {
      paymentHoldAck = reason;
    } else if (
      typeof body.stage === "string"
      && body.stage !== currentStage
      && !isBackwardsMove(currentStage, body.stage, currentType)
    ) {
      return NextResponse.json(
        {
          error: "payment_hold",
          payment_status: holdStatus,
          message: paymentHoldLabel(holdStatus)
            + ". Acknowledge it with a reason before moving it forward.",
        },
        { status: 409 },
      );
    }
  }

  // ── Fraud hold (2026-11-30, item 7b) ──────────────────────────────────
  // Shopify's verdict for the PURCHASE (lib/data's riskHoldActive) -- medium
  // or high risk, or no answer yet -- holds every forward move until it is
  // acknowledged, per verdict, as the refund hold above, and from the same
  // purchase read. Backward moves stay open, as for a refund.
  //
  // ⚠ ONLY THE CLAIM'S HOLDER, OR AN ADMIN, ACKNOWLEDGES IT (Garrett,
  // 2026-11-30). The gate above has already refused anyone else's claim, so
  // what is left is an unclaimed purchase: claim it first.
  const riskActive = !!currentRow.project_id && riskHoldActive(purchase);
  const riskVerdict = String(purchase?.risk_recommendation ?? "");
  let riskHoldAck: string | null = null;
  if (riskActive) {
    const reason =
      typeof body.acknowledge_risk_hold === "string"
        ? cleanInput(body.acknowledge_risk_hold).trim().slice(0, 300)
        : "";
    if (reason) {
      if (auth.session.user.role !== "admin" && purchase?.claimed_by !== auth.session.user.id) {
        return NextResponse.json(
          {
            error: "risk_hold_needs_claim",
            message: "Only the person who holds this order, or an admin, can acknowledge its fraud check. Claim it first.",
          },
          { status: 409 },
        );
      }
      riskHoldAck = reason;
    } else if (
      typeof body.stage === "string"
      && body.stage !== currentStage
      && !isBackwardsMove(currentStage, body.stage, currentType)
    ) {
      return NextResponse.json(
        {
          error: "risk_hold",
          risk_recommendation: riskVerdict,
          message: riskHoldLabel(purchase) + ". Acknowledge it with a reason before moving it forward.",
        },
        { status: 409 },
      );
    }
  }

  // ⚠ "Shipped" REQUIRES A TRACKING NUMBER, whichever direction you come from.
  //
  // The stage means "dispatched, and here is the proof". Allowing it without
  // one would make it a claim nobody can check -- and the public lookup reads
  // this to answer "where are my samples", so an unevidenced Shipped becomes a
  // wrong answer given to a customer.
  //
  // ⚠ TYPE-LEVEL, NOT STAGE-LEVEL. The table lists `tracking_number` at the
  // stage BEFORE Shipped (sample @ New, hardware @ Ordered), because
  // requirementsFor answers what the CURRENT stage is waiting on. This gate
  // applies whichever direction you come from -- see the comment above --
  // so a current-stage question would stop requiring the number on a
  // backward admin move from Delivered, which is precisely when somebody is
  // fixing a mistake and it matters. Matches categoryHasTracking on all
  // five types; enumerated 2026-09-15.
  if (body.stage === "Shipped" && typeEverRequires(currentType as OrderType, "tracking_number")) {
    const incoming = typeof body.tracking_number === "string"
      ? cleanInput(body.tracking_number).trim()
      : "";
    if (!incoming && !currentRow.tracking_number) {
      return NextResponse.json(
        {
          error: "tracking_required",
          message: "Add the tracking number -- that is what marks this shipped.",
        },
        { status: 400 },
      );
    }
  }

  // ── Delivery proof gate ─────────────────────────────────────
  // At cross dock -> Delivered needs the signed delivery receipt, which the
  // confirmation email already tells the customer they will sign.
  //
  // Looks for kind = 'proof_of_delivery' specifically. A plain attachment
  // count would pass on the Entered-stage ack PDFs and enforce nothing.
  //
  // ⚠ WHETHER A RECEIPT IS NEEDED IS ASKED OF lib/requirements, NOT OF A
  // TYPE LIST. This read `currentType !== "sample"`, which gated custom jobs
  // -- and custom jobs are not governed by our Terms and policies at all. A
  // custom customer signs a contract and a purchase order with their own
  // terms; Terms 12.3, the 48-hour window, the conditions precedent and the
  // signed proof of delivery that evidences them are a Shopify-checkout
  // agreement and do not reach a custom job. The gate was enforcing the
  // wrong document. The table's custom block records that once, and the row
  // button in OrderTable asks the same line, so the two cannot disagree.
  // First slice of the PATCH-gates migration (OMS-STATE §4).
  //
  // ⚠ RESOLVED AGAINST THE CURRENT STAGE, NOT THE TARGET. `proof_of_delivery`
  // lives at At cross dock; asked of Delivered it would return nothing and
  // exempt everything silently.
  //
  // The override needs a REASON and is checked here, not just in the UI --
  // otherwise it is decoration, which is exactly what override_ack is.
  const receiptRequired = requirementsFor({
    type: currentType as OrderType, stage: currentStage as Stage,
  }).some((r) => r.id === "proof_of_delivery");

  let deliveryOverrideReason: string | null = null;
  if (body.stage === "Delivered" && receiptRequired) {
    // ⚠ EVERY CABINET LINE ITS OWN RECEIPT (2026-11-02, feature 10): one receipt
    // for a one-line order, as before; on a mixed order each line's, naming it
    // (lib/deliveryProof). The lines by the one vendor rule.
    const { data: receipts } = await supabase
      .from("order_attachments")
      .select("id, vendor")
      .eq("order_id", id)
      .eq("kind", "proof_of_delivery");
    const proofs = (receipts ?? []) as { vendor: string | null }[];
    const { uniqueVendors: proofVendors } = await lookupVendorsForSkus(
      Array.isArray(currentRow.sku_items) ? currentRow.sku_items : [], currentRow.vendor as string | null,
    );
    if (!proofRequirementMet(proofVendors, proofs)) {
      const lineStates = proofLineStates(proofVendors, proofs);
      const waiting = proofVendors.filter((v) => !lineStates[v]);
      const reason =
        typeof body.override_delivery_proof === "string"
          ? cleanInput(body.override_delivery_proof).trim().slice(0, 300)
          : "";
      if (!reason) {
        return NextResponse.json(
          {
            error: "delivery_proof_required",
            message: waiting.length > 0 && proofVendors.length > 1
              ? `Attach the signed delivery receipt for ${waiting.join(", ")}, or override with a reason.`
              : "Attach the signed delivery receipt, or override with a reason.",
          },
          { status: 400 },
        );
      }
      deliveryOverrideReason = reason;
    }
  }

  // ── Tracking ─────────────────────────────────────────────────────────
  //
  // ⚠ ENTERING A TRACKING NUMBER IS WHAT MAKES A GROUP SHIPPED. Not a button:
  // the number is the evidence, so "Shipped" becomes a fact somebody can
  // answer a customer with. Same shape as production_start_date advancing a
  // cabinet order -- the data and the stage move together, so they cannot
  // disagree.
  //
  // Applies to samples and hardware only. Cabinets travel by freight to a
  // cross dock: there is no number to have, and trackingTargetStage returns
  // null for them.
  let trackingAdvancesTo: string | null = null;
  if (typeof body.tracking_number === "string") {
    const num = cleanInput(body.tracking_number).trim().slice(0, 100);
    const cat = currentType as OrderCategory;
    // ⚠ typeRecordsTracking, not categoryHasTracking (2026-10-13): a claim
    // RECORDS a tracking number. trackingTargetStage stays null for it, below,
    // so the number never moves a claim -- its own rules.
    if (num && !typeRecordsTracking(currentType)) {
      return NextResponse.json(
        {
          error: "tracking_not_applicable",
          message: `${currentType} orders travel by freight to a cross dock -- there is no tracking number to record.`,
        },
        { status: 422 },
      );
    }
    // A number ADVANCES; clearing one does NOT move the row back. Undoing a
    // stage is a deliberate act with a PIN behind it, not a side effect of
    // correcting a typo.
    if (num) {
      const target = trackingTargetStage(cat);
      if (target && currentStage !== target && !body.stage) trackingAdvancesTo = target;
    }
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.tracking_number === "string") {
    updates.tracking_number = cleanInput(body.tracking_number).trim().slice(0, 100) || null;
  }
  if (typeof body.carrier === "string") {
    updates.carrier = cleanInput(body.carrier).trim().slice(0, 60) || null;
  }
  if (trackingAdvancesTo)          updates.stage      = trackingAdvancesTo;
  if (body.stage)                  updates.stage      = body.stage;
  // Bump stage_entered_at only when the stage ACTUALLY changes.
  //
  // This previously fired on `if (body.stage)` alone -- presence, not
  // change -- so a PATCH re-sending the current stage reset the order's
  // SLA clock. The DB trigger (trg_orders_bump_stage_entered_at) does
  // guard with NEW.stage IS DISTINCT FROM OLD.stage, but that only stops
  // the TRIGGER from writing the column: an explicit value in the SET
  // list from here lands in NEW and is written anyway. So the app was
  // overriding the safety net it credited.
  //
  // /api/orders/bulk has always skipped no-op moves; this matches it.
  if (body.stage && body.stage !== currentStage) {
    updates.stage_entered_at = new Date().toISOString();
  }
  // ⚠ NOTHING CLEARS A CLAIM HERE ANY MORE. Removed 2026-09-01.
  //
  // This used to be `if (body.stage && body.stage !== "New") claimed_by = null`.
  // It cleared the column with NO ownership check, so any stage move by anyone
  // discarded whoever held the row -- the exact thing release_order() refuses
  // with `not_owner` and release_project() restricts to admins. It also read
  // "New" literally, so a warranty row at `New claim` lost its owner on a PATCH
  // that did not change its stage at all.
  //
  // claim_order() deliberately permits claiming at ANY stage: the restriction
  // is present in that function, commented out, with a note explaining why.
  // Ending a claim is release_order()'s job, and it checks ownership.
  //
  // An explicit `claimed_by` in the body is still honoured below -- that is the
  // admin hand-off path, and it is deliberate rather than a side effect.
  // entered_by stores the immutable username (not display name) so that
  // when users rename, the historical record still resolves correctly.
  if (body.stage === "Entered")    updates.entered_by = auth.session.user.id;  // team_members.id
  if (body.notes !== undefined)    updates.notes      = cleanInput(body.notes as string);
  if (body.internal_notes !== undefined) updates.internal_notes = cleanInput(body.internal_notes as string);
  // (2026-09-30) The block that wrote the whole custom_specs document here is
  // gone: it stored what readCustomSpecs made of the body, which emptied the
  // job's specs for anything it could not read. Refused at the top of this
  // route; saved per room by POST /api/orders/[id]/specs.

  // archived_at travels with archived -- see the projects route. Only a
  // standalone row reaches here; the block above refuses a project-linked one.
  if (body.archived !== undefined) {
    updates.archived    = body.archived;
    updates.archived_at = body.archived ? new Date().toISOString() : null;
    // Restoring a closed claim REOPENS it (2026-10-13): the outcome clears, and
    // the orders_claim_close_note trigger tells Help Scout.
    if (body.archived === false && currentRow.type === "warranty") {
      updates.claim_outcome = null;
      updates.closed_at     = null;
      updates.closed_by     = null;
      updates.closed_reason = null;
    }
  }
  if (body.member)                 updates.member     = body.member;
  if (body.door_style !== undefined) updates.door_style = cleanInput(body.door_style as string);
  if (body.color !== undefined)    updates.color      = cleanInput(body.color as string);
  // ⚠ ON A SHOPIFY GROUP, ONLY THE STAFF FIELDS CHANGE (2026-10-29, feature 9
  // phase 1; Garrett: every writer keeps the line id and the backorder fields).
  // This stored what was sent, so a line kept Shopify's line id -- and Shopify
  // kept its lines -- only while every client sent them back, and the line
  // editor sends the copy it took when it opened. Now the STORED lines are the
  // base: each sent line must be the stored line at its place, and only its
  // backorder fields are taken (lib/lineFields). A copy taken before the lines
  // changed is refused, 409, rather than written over them. A custom job's or a
  // claim's lines are the OMS's own, and are stored as sent, as before.
  if (body.sku_items !== undefined) {
    if (currentRow.project_id) {
      const merged = mergeStaffLineEdits(currentRow.sku_items, body.sku_items);
      if (!merged.ok) {
        return NextResponse.json({ error: merged.error, message: merged.message },
          { status: merged.error === "lines_changed" ? 409 : 422 });
      }
      updates.sku_items = merged.lines;
    } else {
      updates.sku_items = body.sku_items;
    }
  }
  if (body.delivery_date !== undefined) updates.delivery_date = body.delivery_date;
  if (body.scheduled_delivery_date !== undefined) updates.scheduled_delivery_date = body.scheduled_delivery_date;
  if (body.delivery_window !== undefined) updates.delivery_window = cleanInput(body.delivery_window as string);
  if (body.delivery_notes !== undefined) updates.delivery_notes = cleanInput(body.delivery_notes as string);
  if (body.production_start_date !== undefined) updates.production_start_date = body.production_start_date;
  if (body.production_est_finish_date !== undefined) updates.production_est_finish_date = body.production_est_finish_date;
  if ("claimed_by" in body) updates.claimed_by = body.claimed_by ?? null;
  if (body.vendor !== undefined)          updates.vendor          = cleanInput(body.vendor as string);
  // ⚠ CUSTOMER DETAILS: refused off a custom job or claim, refused empty (a
  // name) or too long -- each with a sentence a person can act on. These
  // return before anything is written, like every check in this block.
  {
    const sent = CUSTOMER_FIELDS.filter((f) => body[f] !== undefined);
    if (sent.length > 0) {
      if (currentRow.type !== "custom" && currentRow.type !== "warranty") {
        return NextResponse.json({ error: "customer_details_read_only",
          message: "This order's customer details come from Shopify. Change them in Shopify." }, { status: 422 });
      }
      if (body.name !== undefined && !cleanInput(body.name as string)) {
        return NextResponse.json({ error: "name_required", message: "A name is required." }, { status: 422 });
      }
      for (const f of sent) {
        if (cleanInput(body[f] as string).length > CUSTOMER_FIELD_MAX[f]) {
          return NextResponse.json({ error: "field_too_long",
            message: `${CUSTOMER_FIELD_LABEL[f]} is too long (at most ${CUSTOMER_FIELD_MAX[f]} characters).` }, { status: 422 });
        }
      }
    }
  }
  if (body.name !== undefined)            updates.name            = cleanInput(body.name as string);
  if (body.ship_to !== undefined)         updates.ship_to         = cleanInput(body.ship_to as string);
  if (body.customer_phone !== undefined)  updates.customer_phone  = cleanInput(body.customer_phone as string);
  if (body.customer_email !== undefined)  updates.customer_email  = cleanInput(body.customer_email as string);
  if (body.delivery_method !== undefined) {
    // Editable from Modify since 2026-10-26 (item 8 step 3c; Garrett). Its
    // field allows 100 characters; refused beyond, before anything is written.
    if (cleanInput(body.delivery_method as string).length > 100) {
      return NextResponse.json({ error: "field_too_long",
        message: "Shipping method is too long (at most 100 characters)." }, { status: 422 });
    }
    updates.delivery_method = cleanInput(body.delivery_method as string);
  }

  // ── Job total ────────────────────────────────────────────────────────
  //
  // total_price is only valid on a standalone row. A Shopify checkout has
  // ONE total and it lives on `projects`; putting a second copy on a group
  // would double-count any multi-group order the moment somebody sums the
  // column. orders_total_price_standalone_only enforces that in the
  // database -- this check exists so the caller gets a 422 that explains
  // itself rather than a 500 from a constraint name.
  if (body.total_price !== undefined) {
    if (currentRow.project_id) {
      return NextResponse.json(
        {
          error: "total_price_not_allowed",
          message: "This order belongs to a Shopify project; its total lives on the project.",
        },
        { status: 422 },
      );
    }
    const parsed = parseMoney(body.total_price);
    if (parsed === "invalid") {
      return NextResponse.json(
        { error: "total_price must be a non-negative number" },
        { status: 422 },
      );
    }
    updates.total_price = parsed;
  }

  // ── Auto-advance: Entered → In production ──────────────────────────────
  // When a user sets a production_start_date on an order in "Entered" stage,
  // the order auto-advances to "In production". This matches the operational
  // rule that setting the start date IS the act of committing the order to
  // production — no separate "move stage" click required.
  //
  // Guards:
  //   - Only fires when body.stage is NOT explicitly set (so an explicit
  //     stage change still wins).
  //   - Only fires when production_start_date is being set to a non-empty
  //     value (clearing the field shouldn't trigger a stage change).
  //   - Only fires when the order is currently in "Entered" (avoids
  //     re-triggering on later edits).
  let autoAdvancedTo: string | null = null;
  // ⚠ EACH LINE'S START IS A START (2026-11-03, feature 10). This looked only at
  // production_start_date, which lib/shipDateEdits derives from the lines'
  // starts LATER in this request -- so a mixed order given per-line starts at
  // Entered stayed there. An incomplete set is refused by shipDateEdits, and a
  // refused request writes nothing, the stage included.
  const lineStarts = body.vendor_start_dates;
  const startGiven =
    (body.production_start_date !== undefined && body.production_start_date !== null && body.production_start_date !== "")
    || (!!lineStarts && typeof lineStarts === "object" && !Array.isArray(lineStarts)
        && Object.values(lineStarts as Record<string, unknown>).some((d) => typeof d === "string" && d !== ""));
  if (
    body.stage === undefined &&
    startGiven &&
    currentStage === "Entered"
  ) {
    updates.stage = "In production";
    updates.stage_entered_at = new Date().toISOString();
    autoAdvancedTo = "In production";
  }

  // ── The two automatic moves wait on a hold too (2026-11-30, item 7b) ──
  // A tracking number ships a sample or hardware group, and a start date at
  // Entered starts production: forward moves the two holds above never saw,
  // since they ask only a stage sent in the request. ONE RULE FOR BOTH HOLDS
  // (Garrett, 2026-11-30): refused whole, with the hold's sentence, nothing
  // written. A request that acknowledges the hold goes through it.
  if (trackingAdvancesTo || autoAdvancedTo) {
    const blocking =
      holdActive && !paymentHoldAck ? { error: "payment_hold", label: paymentHoldLabel(holdStatus) }
      : riskActive && !riskHoldAck ? { error: "risk_hold", label: riskHoldLabel(purchase) }
      : null;
    if (blocking) {
      return NextResponse.json(
        {
          error: blocking.error,
          message: `${blocking.label}. Acknowledge it with a reason before ${trackingAdvancesTo ? "it is marked shipped" : "production starts"}.`,
        },
        { status: 409 },
      );
    }
  }

  // ── Backward moves: clear stale forward-progress dates ────────────────
  // E.g. moving At cross dock → In production clears the delivery date —
  // it won't actually be delivered on the date that was booked while the
  // order was cross-docked. Helper computes which fields go to null.
  //
  // Only apply to fields the request body didn't explicitly set, so a
  // caller that sends `{ stage: "Entered", delivery_date: "..." }` (rare
  // but possible) keeps its explicit value.
  let clearedFields: Record<string, string | null> | null = null;
  if (typeof body.stage === "string") {
    clearedFields = fieldsToClearOnBackwardMove(currentStage, body.stage, currentType);
    if (clearedFields) {
      for (const [k, v] of Object.entries(clearedFields)) {
        if (updates[k] === undefined) updates[k] = v;
      }
    }
  }

  // ── Ship dates: per vendor, "On schedule", and the locks (2026-11-02) ──
  // Feature 9 phase 1. ASKED LAST, of the row AS IT WOULD BE WRITTEN -- after
  // the line merge and the backward-move clearing -- so no path round a lock
  // exists: a shipped vendor's date cannot change or be cleared, a shipped
  // line's backorder cannot change (lib/shipDateEdits, Garrett's sentences).
  const shipEdit = shipDateEdit(
    currentRow as unknown as Parameters<typeof shipDateEdit>[0], body, updates,
    { id: auth.session.user.id, name: auth.session.user.name ?? auth.session.user.username },
    new Date().toISOString(), Object.keys(clearedFields ?? {}),
  );
  if (!shipEdit.ok) {
    return NextResponse.json({ error: shipEdit.error, message: shipEdit.message }, { status: shipEdit.status });
  }
  Object.assign(updates, shipEdit.set);

  // ⚠ THE FRAUD ACKNOWLEDGMENT IS WRITTEN FIRST (2026-11-30, item 7b), on the
  // PURCHASE -- one covers every group -- and checked: a request that
  // acknowledges and moves must never move with the acknowledgment unwritten.
  // Cleared FOR the verdict read above, so a verdict Shopify changes meanwhile
  // still holds.
  if (riskHoldAck) {
    const { error: ackError } = await supabase.from("projects").update({
      risk_hold_cleared_for: riskVerdict,
      risk_hold_cleared_at: new Date().toISOString(),
    }).eq("id", currentRow.project_id);
    if (ackError) {
      return NextResponse.json(
        { error: "risk_hold_not_saved", message: `The acknowledgment was not saved, so nothing changed: ${ackError.message}` },
        { status: 500 },
      );
    }
  }
  // ⚠ THE GROUP'S DATE, WHEN THE VENDOR DATES SET IT, IS PUT IN THE BODY: the
  // trail's and Shopify's write-back's dateChanged() read the body, and the
  // latest vendor date IS a change to "Est. Production Finish".
  // (2026-11-02, feature 10) And the start and delivery target the per-line
  // dates set, for the same two readers.
  for (const [k, v] of Object.entries(shipEdit.groupDates)) body[k] = v;

  const { error } = await supabase.from("orders").update(updates).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // What was stored for the ship fields, returned for the store to apply --
  // it applies what it SENT, and the group's date here is derived.
  const stored = Object.fromEntries(
    (["production_est_finish_date", "vendor_ship_dates", "ship_checks", "sku_items",
      // (2026-11-02, feature 10) each line's start and target, and the order's they set
      "production_start_date", "vendor_start_dates", "scheduled_delivery_date", "vendor_delivery_targets"] as const)
      .filter((k) => updates[k] !== undefined).map((k) => [k, updates[k]]),
  );

  // Where the row ACTUALLY landed. Returned on every path below, because a
  // caller cannot otherwise tell an advance from a plain save: TrackingEntry
  // reads `data.stage` to decide between "Tracking saved" and "marked
  // shipped", and no return path carried one, so it always chose the first
  // and never called onStageChange. Realtime hid it by refreshing the row a
  // moment later -- the feature looked right and reported the wrong thing.
  const finalStage = (updates.stage as string | undefined) ?? currentStage;

  // ⚠ HELP SCOUT PART 2 (2026-10-07). A warranty claim's stage change was just
  // queued by the database trigger orders_claim_helpscout_note -- whatever moved
  // it, a person or a tracking number. Send it now, not at the next 15-minute
  // sweep. Not awaited: moving a stage never waits on Help Scout, and the sweep
  // sends whatever this does not.
  if (currentType === "warranty" && finalStage !== currentStage) {
    pushClaimNotes({ orderId: id }).catch((e) => console.error(`[helpscout] notes for ${id}: ${(e as Error).message}`));
  }

  // Log activity
  const today = activityDate();
  // ⚠ EVERY CHANGE GETS A ROW. INDEPENDENT CHECKS, NOT A CHAIN.
  //
  // This was `if / else if` down to a single `activityText`, so one PATCH
  // recorded at most ONE thing -- and which thing depended on branch order. A
  // save carrying a stage move and a delivery date logged the move and said
  // nothing about the date. The guarantee was unstatable: the trail recorded
  // something about each request rather than everything it changed.
  //
  // It also had no branch for tracking at all, which is how a tracking-driven
  // advance went unrecorded for a day. That row is written separately below,
  // where it was added for exactly that reason.
  //
  // ⚠ NOT ONE ROW PER FIELD. The combined forms are kept on purpose:
  // "Production start date set → moved to In production" is one row describing
  // two facts and it is better than two, because the date IS the move. Same
  // shape as the tracking number. One row per EVENT, and every event gets one.
  //
  // ⚠ ONE INSERT AT A TIME, not a batch. A multi-row INSERT shares a single
  // now(), so rows from one request would carry identical timestamps and sort
  // arbitrarily against each other. The common case is still a single row.
  const who = auth.session.user.name ?? auth.session.user.username;
  const activityTexts: string[] = [];

  // ── The stage move, in whichever form names what caused it ─────────────
  if (autoAdvancedTo) {
    // Production start date triggered an automatic stage advance.
    activityTexts.push(`Production start date set → moved to "${autoAdvancedTo}" by ${who}`);
  } else if (body.stage) {
    // When a backward move clears fields, append the list so the activity log
    // explains why the calendar suddenly looks different -- and, since
    // 2026-08-27, why the tracking number is gone.
    const clearedNote = clearedFields ? describeFieldsCleared(clearedFields) : "";
    activityTexts.push(
      `Moved to "${body.stage}" by ${who}` + (clearedNote ? ` — cleared ${clearedNote}` : ""),
    );
  }

  // ── Everything else, each asked independently ──────────────────────────
  if (body.notes !== undefined) activityTexts.push(`Notes updated by ${who}`);
  if (body.internal_notes !== undefined) activityTexts.push(`Internal notes updated by ${who}`);
  // Customer details (2026-10-26): ONE line, naming only what really changed.
  {
    const was = currentRow as unknown as Record<string, unknown>;
    const changed = CUSTOMER_FIELDS.filter((f) => body[f] !== undefined
      && cleanInput(body[f] as string) !== String(was[f] ?? "").trim());
    if (changed.length > 0) {
      activityTexts.push(`Customer details updated by ${who} (${changed.map((f) => CUSTOMER_FIELD_LABEL[f].toLowerCase()).join(", ")})`);
    }
  }
  if (body.delivery_method !== undefined
      && cleanInput(body.delivery_method as string) !== String((currentRow as unknown as Record<string, unknown>).delivery_method ?? "").trim()) {
    activityTexts.push(`Shipping method updated by ${who}`);
  }
  // (2026-09-30) No specifications row here: the specs route writes one per room.
  if (body.archived === true) activityTexts.push(`Archived by ${who}`);
  if (body.archived === false) activityTexts.push(`Restored by ${who}`);

  // ⚠ SUPPRESSED WHEN THE AUTO-ADVANCE ROW ALREADY SAID IT. That row names the
  // start date as the cause of the move; a second row reading "production dates
  // updated" is the same fact told twice, which is its own kind of untrue.
  // ⚠ A DATE IS LOGGED WHEN IT CHANGES, NOT WHEN IT IS SENT (2026-10-14).
  // The Production & Delivery card sends every date on every save, empty as
  // null, and these asked only whether the request carried one -- so a claim's
  // tracking-number save wrote "Production dates updated" AND "Delivery
  // scheduled" for dates nobody touched, and clearing a delivery date wrote
  // "Delivery scheduled". Compared with the row as it was; empty and null are
  // the same. A delivery date removed says so.
  const dateChanged = (f: "production_start_date" | "production_est_finish_date" | "delivery_date" | "scheduled_delivery_date") =>
    body[f] !== undefined && (body[f] || null) !== (currentRow[f] || null);
  // A vendor's own date says it more exactly (below) -- not told twice.
  const vendorDatesOnly = body.vendor_ship_dates !== undefined && !dateChanged("production_start_date");
  if (!autoAdvancedTo && !vendorDatesOnly
      && (dateChanged("production_start_date") || dateChanged("production_est_finish_date"))) {
    activityTexts.push(`Production dates updated by ${who}`);
  }
  activityTexts.push(...shipEdit.notes);

  const deliveryChanged = (["delivery_date", "scheduled_delivery_date"] as const).filter(dateChanged);
  if (deliveryChanged.length > 0) {
    activityTexts.push(deliveryChanged.some((f) => body[f])
      ? `Delivery scheduled by ${who}`
      : `Delivery date cleared by ${who}`);
  }

  if (body.total_price !== undefined) {
    activityTexts.push(updates.total_price === null
      ? `Job total cleared by ${who}`
      : `Job total set to $${updates.total_price} by ${who}`);
  }

  if ("claimed_by" in body) {
    // body.claimed_by is now a team_members.id. Resolve to display
    // name for the audit log; fall back to the raw id if the team
    // member has been deleted (unlikely but defensive).
    let claimDisplay = body.claimed_by ? String(body.claimed_by) : "";
    if (body.claimed_by) {
      const { data: tm } = await supabase
        .from("team_members")
        .select("name")
        .eq("id", body.claimed_by)
        .maybeSingle();
      if (tm?.name) claimDisplay = tm.name;
    }
    activityTexts.push(body.claimed_by
      ? `Order claimed by ${claimDisplay}`
      : `Order unclaimed by ${who}`);
  }

  for (const text of activityTexts) {
    await supabase.from("order_activity").insert({ order_id: id, text, time: today });
  }

  // ⚠ ITS OWN ROW, NOT A BRANCH OF THE CHAIN ABOVE.
  //
  // A tracking number is the evidence behind "Shipped", and entering one
  // advances the group by setting `updates.stage` WITHOUT `body.stage` -- so
  // every branch of that if/else chain missed and the move left no trail at
  // all. A stage change with no trail cannot be reconstructed later, which is
  // the whole reason the delivery gate writes one.
  //
  // Independent, like the payment-hold and delivery-override rows below: one
  // event, one row. A request that carries BOTH a stage and a number is two
  // events and correctly gets two.
  //
  // Keyed on the number CHANGING, compared against the value loaded up front.
  // Re-saving the same number is not an event.
  if (typeof body.tracking_number === "string") {
    const before = String(currentRow.tracking_number ?? "").trim();
    const after = String(updates.tracking_number ?? "").trim();
    const numberChanged = before !== after;
    // ⚠ A CARRIER-ONLY EDIT IS STILL AN EDIT. The condition below was
    // `numberChanged || trackingAdvancesTo`, so correcting a carrier and
    // leaving the number wrote nothing. Not hypothetical: on 2026-08-27 typing
    // a carrier is what made the form dirty enough to submit, which advanced
    // the group -- and nothing recorded why.
    const carrierBefore = String(currentRow.carrier ?? "").trim();
    const carrierAfter = String(updates.carrier ?? "").trim();
    const carrierChanged = typeof body.carrier === "string" && carrierBefore !== carrierAfter;

    // ⚠ THE ADVANCE IS AN EVENT EVEN WHEN THE NUMBER IS NOT.
    //
    // This was keyed on `before !== after` alone and shipped that way on
    // 2026-08-26. A row moved back to New KEEPS its tracking number -- the
    // backward-move clear does not touch it -- so the modal pre-fills the
    // field from order.tracking_number and pressing Ship re-submits the
    // identical string. trackingAdvancesTo fires, the stage moves
    // New -> Shipped, and the comparison says nothing happened.
    //
    // Nothing above catches it either: a tracking-only save leaves body.stage
    // undefined, which is the hole this block exists to close. Verified on
    // SHO-1051-SMP -- stage Shipped, stage_entered_at set, no row.
    //
    // The number is the evidence. THE STAGE MOVE is what the trail exists to
    // record. Either one is enough on its own.
    if (numberChanged || carrierChanged || trackingAdvancesTo) {
      const who = auth.session.user.name ?? auth.session.user.username;
      const carrierLabel = updates.carrier ? ` (${String(updates.carrier)})` : "";

      let trackingText: string;
      if (!after) {
        // Clearing a number does NOT move the row back, and the trail has to
        // say so -- otherwise the next reader assumes the stage followed.
        // Unreachable alongside an advance: trackingAdvancesTo requires a
        // non-empty number.
        trackingText = `Tracking number cleared by ${who} — stage unchanged`;
      } else if (trackingAdvancesTo && numberChanged) {
        trackingText = `Tracking number ${after}${carrierLabel} added by ${who} → moved to "${trackingAdvancesTo}"`;
      } else if (trackingAdvancesTo) {
        // Re-submitted unchanged. Say CONFIRMED rather than added: the number
        // was already on the row, and what actually happened here is the move.
        trackingText = `Tracking number ${after}${carrierLabel} confirmed by ${who} → moved to "${trackingAdvancesTo}"`;
      } else if (!numberChanged && carrierChanged) {
        // The number did not move. Saying it was "updated" would be untrue,
        // and the trail is the one place that has to stay literal.
        trackingText = carrierAfter
          ? `Carrier set to ${carrierAfter} by ${who}`
          : `Carrier cleared by ${who}`;
      } else {
        trackingText = `Tracking number ${after}${carrierLabel} updated by ${who}`;
      }

      await supabase.from("order_activity").insert({
        order_id: id, text: trackingText, time: today,
      });
    }
  }

  // A separate row, not appended to the stage-change text: an override is
  // its own event, and each one should leave its own trace. The name comes
  // from the session, never from the request body.
  // Its own write and its own activity row: acknowledging a refund is an
  // event in itself, and may happen without any stage change at all.
  if (paymentHoldAck) {
    // ⚠ ON THE RECORD THAT HOLDS THE MONEY: the project for a Shopify group,
    // so one acknowledgement covers every group of the purchase. The activity
    // row below still goes on the group it was made from.
    const cleared = {
      payment_hold_cleared_for: holdStatus,
      payment_hold_cleared_at: new Date().toISOString(),
    };
    if (currentRow.project_id) {
      await supabase.from("projects").update(cleared).eq("id", currentRow.project_id);
    } else {
      await supabase.from("orders").update(cleared).eq("id", id);
    }
    await supabase.from("order_activity").insert({
      order_id: id,
      text: `Payment hold (${holdStatus}) acknowledged by ${auth.session.user.name ?? auth.session.user.username} — ${paymentHoldAck}`,
      time: today,
    });
  }

  // The fraud acknowledgment's own row, on the group it was made from; the
  // write itself went to the purchase before anything else (above).
  if (riskHoldAck) {
    await supabase.from("order_activity").insert({
      order_id: id,
      text: `Fraud check (${riskVerdict}) acknowledged by ${auth.session.user.name ?? auth.session.user.username} — ${riskHoldAck}`,
      time: today,
    });
  }

  if (ackOverrideReason) {
    await supabase.from("order_activity").insert({
      order_id: id,
      text: `Acknowledgment gate overridden by ${auth.session.user.name ?? auth.session.user.username} — ${ackOverrideReason}`,
      time: today,
    });
  }

  if (deliveryOverrideReason) {
    await supabase.from("order_activity").insert({
      order_id: id,
      text: `Delivery proof overridden by ${auth.session.user.name ?? auth.session.user.username} — ${deliveryOverrideReason}`,
      time: today,
    });
  }

  // Shopify writeback
  // A line's own date, or the delivery target, moved -- the order's own
  // start and finish are covered by dateChanged below (2026-11-03).
  const lineDatesChanged =
    body.vendor_start_dates !== undefined || body.vendor_ship_dates !== undefined
    || body.vendor_delivery_targets !== undefined || body.scheduled_delivery_date !== undefined
    || (!!clearedFields && Object.keys(clearedFields).some((k) => k.startsWith("vendor_")));
  const shouldSync =
    body.stage !== undefined ||
    // ⚠ A TRACKING ADVANCE IS A STAGE CHANGE. It sets updates.stage without
    // body.stage, so testing the body alone left the Shopify stage tag saying
    // the group was still unshipped after it had shipped.
    trackingAdvancesTo !== null ||
    // ⚠ SO IS A PRODUCTION AUTO-ADVANCE (Garrett, 2026-10-20, item 41). A start
    // date set at Entered moves the group to In production without body.stage,
    // and Shopify's "Production Stage" stayed at Entered -- the tracking
    // advance's bug, fixed above it and missed here.
    autoAdvancedTo !== null ||
    body.notes !== undefined ||
    // ⚠ A DATE THAT CHANGED, NOT ONE THAT WAS SENT (2026-10-20). The card sends
    // every date on every save, so asking "was it in the request" wrote to
    // Shopify -- and set off its webhooks -- for every save of a Shopify
    // group, changed or not (item 34). dateChanged() is the activity block's
    // comparison with the row as it was (item 32).
    dateChanged("production_start_date") ||
    dateChanged("production_est_finish_date") ||
    dateChanged("delivery_date") ||
    body.delivery_window !== undefined ||
    body.delivery_notes !== undefined ||
    // (2026-11-03, feature 10) a line's own date, or the delivery target, moved
    lineDatesChanged;

  if (shouldSync) {
    const { data: order } = await supabase
      .from("orders")
      .select("shopify_id, stage, notes, production_start_date, production_est_finish_date, delivery_date, delivery_window, delivery_notes, type, vendor, sku_items, scheduled_delivery_date, vendor_start_dates, vendor_ship_dates, vendor_delivery_targets")
      .eq("id", id)
      .single();

    if (order?.shopify_id) {
      // ⚠ EACH LINE IN SHOPIFY on a mixed cabinet order (2026-11-03, feature 10):
      // its own dates, else the order's. Waypoint as "Select (Waypoint)": a
      // customer could see these if a template ever showed them (Garrett).
      const lineVendors = order.type === "order" ? cabinetVendorsOf(order as unknown as ShipGroup) : [];
      const lineEntries = lineVendors.length > 1 ? lineVendors.map((v) => {
        const own = (m: unknown, fallback: unknown) => ((m as Record<string, string> | null)?.[v]) || (fallback as string | null) || null;
        const start = own(order.vendor_start_dates, order.production_start_date);
        const ship = vendorShipDate(order as unknown as ShipGroup, v);
        return {
          name: isWaypointVendor(v) ? "Select (Waypoint) Cabinetry" : v,
          production: start || ship ? `${start ?? "?"} \u2192 ${ship ?? "?"}` : null,
          target: own(order.vendor_delivery_targets, order.scheduled_delivery_date),
        };
      }) : undefined;
      const syncResult = await syncToShopify(order.shopify_id, {
        ...(lineEntries && { lines: lineEntries }),
        ...((body.stage !== undefined || trackingAdvancesTo !== null || autoAdvancedTo !== null) && { stage: order.stage }),
        ...(body.notes !== undefined && { notes: order.notes }),
        ...(dateChanged("production_start_date") && { production_start_date: order.production_start_date }),
        ...(dateChanged("production_est_finish_date") && { production_est_finish_date: order.production_est_finish_date }),
        ...(dateChanged("delivery_date") && { delivery_date: order.delivery_date }),
        ...(body.delivery_window !== undefined && { delivery_window: order.delivery_window }),
        ...(body.delivery_notes !== undefined && { delivery_notes: order.delivery_notes }),
      });

      return NextResponse.json({
        ok: true,
        data: { stage: finalStage, stored },
        shopify_synced: syncResult.ok,
        shopify_error: syncResult.ok ? undefined : syncResult.error,
      });
    }
  }

  return NextResponse.json({ ok: true, data: { stage: finalStage, stored } });
});

/**
 * DELETE an order.
 *
 * Authorization: admins can delete anything. Non-admin members can delete only
 * manual orders that they themselves created — they cannot delete Shopify
 * orders, cron-synced records, quote-form submissions, or orders other team
 * members logged. This closes the previous gap where any authenticated user
 * could delete any non-Shopify order.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const { id } = await params;

  const { data: order } = await supabase
    .from("orders")
    .select("source, created_by, archived, project_id, type")
    .eq("id", id)
    .single();

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  // ⚠ A WARRANTY CLAIM IS CLOSED, NEVER DELETED (Garrett, 2026-10-13). It is
  // the record of what a customer reported and what we decided; its submission
  // points at it. POST /api/orders/[id]/close: Approved or Denied.
  if (order.type === "warranty") {
    return NextResponse.json(
      { error: "claims_are_closed", message: "A warranty claim is closed, not deleted: use Close claim, as Approved or Denied." },
      { status: 409 },
    );
  }

  // ⚠ A SHOPIFY ORDER IS REMOVED IN SHOPIFY, NOT HERE (Garrett, 2026-10-13) --
  // the rule bulk delete already kept. Deleting a group here left its project
  // behind with the customer's details, and the purchase still in Shopify; the
  // project could not go too, because webhook-health reads a Shopify order with
  // no project as lost ingestion. Cancel or delete it in Shopify and the
  // webhook removes all of it: groups, files and project. Only a custom job,
  // whose truth is here, is deleted here.
  if (order.type !== "custom") {
    return NextResponse.json(
      { error: "shopify_owned", message: "This order belongs to Shopify: cancel or delete it there, and the OMS removes it with its files." },
      { status: 409 },
    );
  }

  // ⚠ ARCHIVED IS READ-ONLY, AND DELETE IS THE MOST FINAL EDIT OF ALL. The
  // archive is the history; deleting out of it removes the record of work that
  // happened. Restore it first, then delete -- two deliberate steps rather
  // than one irreversible one.
  const deletePurchase = await purchaseOf(order);
  if (deletePurchase instanceof NextResponse) return deletePurchase;
  const deleteArchived = archivedVia(order, deletePurchase);
  if (deleteArchived) return archivedReadOnly(order, deleteArchived);

  const isAdmin = auth.session.user.role === "admin";

  if (!isAdmin) {
    // Non-admins may only delete manual orders that they themselves created
    if (order.source !== "Manual") {
      return NextResponse.json(
        { error: "Only admins can delete non-manual orders" },
        { status: 403 }
      );
    }
    if (order.created_by && order.created_by !== auth.session.user.username) {
      return NextResponse.json(
        { error: "You can only delete orders you created" },
        { status: 403 }
      );
    }
    // Legacy rows without created_by also fall to admin-only
    if (!order.created_by) {
      return NextResponse.json(
        { error: "Only admins can delete legacy orders" },
        { status: 403 }
      );
    }
  }

  // ⚠ THE FILES GO WITH THE ORDER, AND FIRST (2026-10-13). The rows cascade;
  // the files do not, and until this line every order deleted here left its
  // attachments in storage -- 32 of 36 files when it was found. Storage first:
  // a failure here leaves the order whole, to delete again. lib/orderFiles.
  const files = await removeOrderFiles([id]);
  if (!files.ok) return NextResponse.json({ error: files.error }, { status: 500 });

  await supabase.from("order_activity").delete().eq("order_id", id);
  const { error } = await supabase.from("orders").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // (A claim never reaches here since 2026-10-13: it is closed, not deleted,
  // above. The orders_claim_helpscout_close trigger still covers a claim
  // deleted outside the app.)

  // Audit-log every deletion
  try {
    await supabase.from("audit_log").insert({
      event: "order_deleted",
      username: auth.session.user.username,
      details: { order_id: id, source: order.source },
    });
  } catch { /* non-critical */ }

  return NextResponse.json({ ok: true, deleted_by: auth.session.user.username });
}
