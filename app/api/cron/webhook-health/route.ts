import { NextRequest, NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cronAuth";
import { supabase } from "@/lib/supabase";
import { getShopifyToken, isValidShopifyDomain, shopifyGraphql } from "@/lib/shopify";
import { removeShopifyPurchase } from "@/lib/shopifyRemoval";
import { readRisks, recordRisk, riskWaiting } from "@/lib/shopifyRisk";

/**
 * Ingestion health — does the OMS have the orders Shopify has?
 *
 * WHY THIS IS A RECONCILIATION AND NOT A HEARTBEAT
 *   The first version of this check asked "do the webhook subscriptions
 *   exist?" That was the wrong question, and it was wrong in both directions:
 *
 *     · On 2026-08-20 it reported GREEN while ingestion was completely dead.
 *       The subscriptions it could see were app-created ones whose deliveries
 *       were being rejected on HMAC; the subscription that actually worked was
 *       admin-created and invisible to the GraphQL query.
 *
 *     · Once those app-created subscriptions are removed it would report RED
 *       forever, while ingestion was perfectly healthy.
 *
 *   Existence is a proxy for delivery, and it demonstrated that it can be
 *   wrong either way. So this asks the only question that matters: Shopify is
 *   the source of truth for what orders exist -- do we have them?
 *
 * WHAT IT CATCHES
 *   A deleted or repointed webhook, a secret mismatch, a handler returning
 *   500, a Shopify delivery outage. All of them end with an order in Shopify
 *   and no row here, whatever the cause.
 *
 * WHY IT DOES NOT CRY WOLF BEFORE LAUNCH
 *   It only alarms on orders Shopify SAYS exist. No orders means nothing to
 *   miss and a quiet check -- unlike a "has anything arrived in N hours"
 *   threshold, which would fire constantly on a store with no traffic.
 *
 * THE GRACE WINDOW
 *   Orders newer than WEBHOOK_RECONCILE_GRACE_MINUTES (default 15) are
 *   ignored: a delivery in flight, or a Shopify retry still pending, is not a
 *   failure. Only an order old enough that it SHOULD have landed counts.
 *
 * SUBSCRIPTIONS ARE REPORTED, NOT JUDGED
 *   The topic list is still included for diagnosis, because it is useful when
 *   something IS wrong. It no longer decides the outcome.
 *
 * ⚠ AND THE REVERSE (2026-10-19): DOES SHOPIFY STILL HAVE WHAT WE HOLD?
 *   The check above catches an order Shopify has and we lack. It could not see
 *   the opposite -- a purchase still here after Shopify deleted or cancelled
 *   it, its webhook lost -- because a poll of current orders never notices an
 *   absence: that is the SHO-1051 shape. Every project with a Shopify id is now
 *   asked about by id (`nodes`, 250 at a time). One that is GONE, or cancelled
 *   longer ago than the grace window, is removed exactly as the webhook would
 *   have removed it -- `removeShopifyPurchase`, one implementation -- and the
 *   check goes RED, naming it: a removal here means a webhook was missed
 *   (Garrett, 2026-10-19). Logged to `webhook_events` as `reconcile/deleted` or
 *   `reconcile/cancelled`.
 *
 *   ⚠ IT ACTS ONLY ON AN ANSWER THAT CHECKS OUT: HTTP 200, no `errors`, one
 *   node per id asked, every present node the id that was asked. Anything else
 *   removes nothing and goes red. A wrong store or token answers "gone" for
 *   everything, so:
 *
 *   ⚠ MORE THAN ONE GONE IN ONE RUN REMOVES NONE (Garrett, 2026-10-19). All are
 *   named and a person looks. A purchase a warranty claim refers to is never
 *   removed: it is KEPT, MARKED (projects.shopify_gone_at) and ARCHIVED, as the
 *   webhook does (Garrett, 2026-10-19), red only on the run that marks it -- a
 *   webhook was missed -- and skipped from then on, so it neither alarms every
 *   hour nor counts toward that one (SHO-1059 did both until then).
 *
 * ⚠ AND THE FRAUD VERDICTS STILL WAITING (2026-11-30, item 7b). A purchase is
 *   held `unchecked` from its arrival until Shopify answers, `pending` while
 *   Shopify's own check runs. The create asks at once and the risk webhook
 *   when Shopify has an answer; this asks about every one still waiting, each
 *   hour, through lib/shopifyRisk -- an answer stored only over an older one.
 *   One with no verdict RISK_WAIT_HOURS after it arrived goes RED, naming it:
 *   the hold has waited long enough for a person to look. One a person has
 *   acknowledged (risk_hold_cleared_for, that same verdict) is still asked
 *   about, but no longer red: the person has looked, as the red asks.
 *
 * ⚠ EVERY QUERY THROUGH lib/shopify's STRICT CALL (2026-11-05, item 5 part 4;
 *   11-03 §4 item 7): its version, its 15 s limit, and a refused answer -- HTTP
 *   200 carrying `errors` -- FAILS. This route had its own call, which read a
 *   refused order sample as "no orders in Shopify" and went GREEN.
 */

/** How many recent Shopify orders to reconcile. */
const SAMPLE_SIZE = 10;

/** Ids per `nodes` query: Shopify's limit. */
const NODES_BATCH = 250;

/** More purchases than this gone in one run, and none is removed (Garrett, 2026-10-19). */
const MAX_REMOVALS_PER_RUN = 1;

/** A page of projects read from the database. */
const PROJECT_PAGE = 1000;

/** Hours a purchase may wait for Shopify's fraud verdict before this goes red. */
const RISK_WAIT_HOURS = 2;

interface GoneFromShopify {
  projectId: string;
  shopifyId: string;
  how: "deleted" | "cancelled";
  /** Shopify's order name, when it still has the order (a cancel). */
  name?: string;
}

interface ShopifyOrder {
  gid: string;
  numericId: string;
  name: string;
  createdAt: string;
  /** Set when the order was cancelled; the webhook then removed its project. */
  cancelledAt: string | null;
}

const RECENT_ORDERS = `query RecentOrders($first: Int!) {
  orders(first: $first, sortKey: CREATED_AT, reverse: true) {
    edges { node { id name createdAt cancelledAt } }
  }
}`;
const ORDERS_BY_ID = `query OrdersById($ids: [ID!]!) {
  nodes(ids: $ids) { ... on Order { id name cancelledAt } }
}`;
const SUBSCRIPTION_TOPICS = `query SubscriptionTopics {
  webhookSubscriptions(first: 100) { edges { node { topic } } }
}`;

async function recentShopifyOrders(): Promise<ShopifyOrder[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await shopifyGraphql<any>(RECENT_ORDERS, { first: SAMPLE_SIZE });
  if (!Array.isArray(data?.orders?.edges)) throw new Error("Shopify answered no orders list");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const edges: any[] = data.orders.edges;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return edges.map((e: any) => {
    const gid = String(e?.node?.id ?? "");
    return {
      gid,
      // gid://shopify/Order/8541444178220 -> 8541444178220, which is what
      // orders.shopify_id stores.
      numericId: gid.split("/").pop() ?? "",
      name: String(e?.node?.name ?? ""),
      createdAt: String(e?.node?.createdAt ?? ""),
      cancelledAt: e?.node?.cancelledAt ? String(e.node.cancelledAt) : null,
    };
  }).filter((o: ShopifyOrder) => o.numericId);
}

/** Every project with a Shopify id. Throws if the database cannot be read. */
async function heldPurchases(): Promise<{ id: string; shopify_id: string }[]> {
  const out: { id: string; shopify_id: string }[] = [];
  for (let from = 0; ; from += PROJECT_PAGE) {
    const { data, error } = await supabase
      .from("projects").select("id, shopify_id")
      .not("shopify_id", "is", null).is("shopify_gone_at", null).order("id").range(from, from + PROJECT_PAGE - 1);
    if (error) throw new Error(`could not read projects from the database: ${error.message}`);
    for (const r of data ?? []) out.push({ id: String(r.id), shopify_id: String(r.shopify_id) });
    if (!data || data.length < PROJECT_PAGE) return out;
  }
}

/**
 * Which held purchases Shopify no longer has, or has cancelled before `cutoff`.
 * THROWS on any answer that does not check out -- the caller then removes
 * nothing.
 */
async function goneFromShopify(
  held: { id: string; shopify_id: string }[], cutoff: number,
): Promise<{ gone: GoneFromShopify[]; recentCancels: number; unusableIds: number }> {
  const gone: GoneFromShopify[] = [];
  let recentCancels = 0;
  const usable = held.filter(p => /^\d+$/.test(p.shopify_id));
  for (let i = 0; i < usable.length; i += NODES_BATCH) {
    const batch = usable.slice(i, i + NODES_BATCH);
    const asked = batch.map(p => `gid://shopify/Order/${p.shopify_id}`);
    // A refused answer (`errors`) throws in the strict call: nothing is removed.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await shopifyGraphql<any>(ORDERS_BY_ID, { ids: asked });
    const nodes = data?.nodes;
    if (!Array.isArray(nodes) || nodes.length !== batch.length) {
      throw new Error(`Shopify answered ${Array.isArray(nodes) ? nodes.length : "no list"} for ${batch.length} ids asked`);
    }
    nodes.forEach((node, k) => {
      const p = batch[k];
      if (node === null) { gone.push({ projectId: p.id, shopifyId: p.shopify_id, how: "deleted" }); return; }
      if (node?.id !== asked[k]) throw new Error(`Shopify answered ${String(node?.id)} where ${asked[k]} was asked`);
      if (!node.cancelledAt) return;
      // A cancel still inside the grace window is the webhook's to remove.
      const t = Date.parse(String(node.cancelledAt));
      if (Number.isFinite(t) && t < cutoff) gone.push({ projectId: p.id, shopifyId: p.shopify_id, how: "cancelled", name: String(node.name ?? "") });
      else recentCancels++;
    });
  }
  return { gone, recentCancels, unusableIds: held.length - usable.length };
}

async function subscriptionTopics(): Promise<string[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = await shopifyGraphql<any>(SUBSCRIPTION_TOPICS);
  if (!Array.isArray(data?.webhookSubscriptions?.edges)) throw new Error("Shopify answered no subscription list");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const edges: any[] = data.webhookSubscriptions.edges;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return edges.map((e: any) => String(e?.node?.topic ?? "")).sort();
}

export async function GET(req: NextRequest) {
  if (!verifyCronAuth(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const problems: string[] = [];
  const detail: Record<string, unknown> = {};

  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  if (!isValidShopifyDomain(domain)) {
    return NextResponse.json(
      { ok: false, problems: ["SHOPIFY_STORE_DOMAIN is unset or not a *.myshopify.com host"] },
      { status: 500 },
    );
  }

  try {
    // Asked once up front for the clearer failure; each query fetches its own.
    await getShopifyToken();
  } catch (err) {
    // Not being able to ASK is not the same as everything being fine.
    return NextResponse.json(
      { ok: false, problems: [`Could not authenticate with Shopify: ${String(err)}`] },
      { status: 500 },
    );
  }

  // ── Informational: which subscriptions the APP owns ──────────────────
  // Admin-created subscriptions do NOT appear here. That is exactly why this
  // list no longer decides the outcome -- on 2026-08-20 the app owned five
  // failing subscriptions while a sixth, invisible one did all the work.
  try {
    detail.app_owned_topics = await subscriptionTopics();
  } catch (err) {
    detail.app_owned_topics = `unavailable: ${String(err)}`;
  }

  // ── The actual check ─────────────────────────────────────────────────
  let orders: ShopifyOrder[];
  try {
    orders = await recentShopifyOrders();
  } catch (err) {
    return NextResponse.json(
      { ok: false, problems: [`Could not read recent orders from Shopify: ${String(err)}`], ...detail },
      { status: 500 },
    );
  }

  const graceMin = Number(process.env.WEBHOOK_RECONCILE_GRACE_MINUTES ?? "15");
  const grace = Number.isFinite(graceMin) && graceMin > 0 ? graceMin : 15;
  const cutoff = Date.now() - grace * 60 * 1000;
  detail.grace_minutes = grace;

  detail.shopify_orders_checked = orders.length;
  // ⚠ THE EARLY "OK" RETURNS BELOW ARE NOTES NOW (2026-10-19): returning
  // there skipped the reverse check, and a store whose every order was deleted
  // is exactly when it matters.
  forward: {
  if (orders.length === 0) {
    // A store with no orders has nothing to miss. Quiet, correctly.
    detail.note = "no orders in Shopify to reconcile";
    break forward;
  }

  // An order still inside the grace window may simply be in flight, or
  // awaiting a Shopify retry. Not a failure yet.
  //
  // ⚠ A CANCELLED ORDER IS SKIPPED (2026-10-13). A Shopify cancel removes the
  // whole purchase from the OMS, project included -- and a cancelled order
  // still EXISTS in Shopify, so this read the cancel as lost ingestion and
  // failed the cron for as long as it stayed among the newest ten. No project
  // is the right state for one.
  const cancelled = orders.filter(o => o.cancelledAt);
  detail.cancelled_skipped = cancelled.length;
  const settled = orders.filter(o => {
    const t = Date.parse(o.createdAt);
    return Number.isFinite(t) && t < cutoff && !o.cancelledAt;
  });
  detail.settled_orders_checked = settled.length;
  if (settled.length === 0) {
    detail.note = "all recent orders still inside the grace window";
    break forward;
  }

  // Reconcile against PROJECTS, not orders.
  //
  // A Shopify checkout is one project with one `orders` row per product
  // category. Matching on orders.shopify_id works only because ingest
  // denormalises that value onto the FIRST group -- a crutch that exists to
  // keep this check working, and that stops being true the moment the
  // column is dropped from orders. The project is where the Shopify order
  // actually lives.
  const { data: rows, error } = await supabase
    .from("projects")
    .select("shopify_id")
    .in("shopify_id", settled.map(o => o.numericId));

  if (error) {
    return NextResponse.json(
      { ok: false, problems: [`Could not read orders from the database: ${error.message}`], ...detail },
      { status: 500 },
    );
  }

  const have = new Set((rows ?? []).map(r => String(r.shopify_id)));
  const missing = settled.filter(o => !have.has(o.numericId));

  detail.newest_shopify_order = settled[0]?.name;
  detail.missing_count = missing.length;

  if (missing.length > 0) {
    detail.missing = missing.map(o => ({ name: o.name, id: o.numericId, created_at: o.createdAt }));
    problems.push(
      `${missing.length} order(s) exist in Shopify but have no project in the OMS: `
      + `${missing.map(o => o.name).join(", ")}. Ingestion is not working. `
      + `Check: docker logs <container> | grep shopify-webhook`
    );
  }
  } // forward

  // ── The reverse: does Shopify still have the purchases we hold? ──────
  try {
    const held = await heldPurchases();
    detail.oms_purchases_checked = held.length;
    const { gone, recentCancels, unusableIds } = await goneFromShopify(held, cutoff);
    detail.recent_cancels_left_to_the_webhook = recentCancels;
    if (unusableIds > 0) detail.unusable_shopify_ids = unusableIds;
    detail.gone_from_shopify = gone.map(g => ({ project: g.projectId, how: g.how, ...(g.name ? { name: g.name } : {}) }));
    const named = gone.map(g => `${g.projectId} (${g.how})`).join(", ");

    if (gone.length > MAX_REMOVALS_PER_RUN) {
      problems.push(
        `${gone.length} purchases in the OMS look gone from Shopify: ${named}. More than `
        + `${MAX_REMOVALS_PER_RUN} at once, so NOTHING was removed -- check the store and token `
        + `first; a wrong one makes every order look gone.`
      );
    } else if (gone.length === 1) {
      const g = gone[0];
      const r = await removeShopifyPurchase(g.shopifyId, `reconcile/${g.how}`);
      if (r.outcome === "removed") {
        detail.reconciled_removed = { project: r.projectId, how: g.how, groups: r.groups };
        problems.push(
          `Removed ${r.projectId}: its Shopify order was ${g.how} and the webhook never removed it. `
          + `A webhook was missed. Check: docker logs <container> | grep shopify-webhook`
        );
      } else if (r.outcome === "kept") {
        detail.reconciled_kept = { project: r.projectId, how: g.how, claims: r.blockedBy };
        if (r.newly) problems.push(
          `${r.projectId} is ${g.how} in Shopify, but warranty claim(s) ${r.blockedBy.join(", ")} `
          + `refer to it, so it was KEPT, marked and archived. A webhook was missed. `
          + `Check: docker logs <container> | grep shopify-webhook`
        );
      } else if (r.outcome === "failed") {
        problems.push(
          `${g.projectId} is ${g.how} in Shopify; removing it failed at ${r.table}: ${r.message}. `
          + `It is tried again next hour.`
        );
      } else {
        detail.reconciled_note = `${g.projectId} was already gone -- the webhook got there first`;
      }
    }
  } catch (err) {
    problems.push(`Could not check the OMS's purchases against Shopify, so nothing was removed: ${String(err)}`);
  }

  // ── Fraud verdicts still waiting (2026-11-30, item 7b) ─────────────
  // A refused or shapeless answer from Shopify records nothing, and is red.
  try {
    const { data: waiting, error: waitErr } = await supabase
      .from("projects").select("id, shopify_id, created_at, risk_recommendation, risk_hold_cleared_for")
      .in("risk_recommendation", ["unchecked", "pending"])
      .not("shopify_id", "is", null).is("shopify_gone_at", null).order("id");
    if (waitErr) throw new Error(`could not read the purchases waiting on Shopify: ${waitErr.message}`);
    const rows = (waiting ?? []) as { id: string; shopify_id: string; created_at: string; risk_recommendation: string; risk_hold_cleared_for: string | null }[];
    detail.risk_waiting = rows.length;
    if (rows.length > 0) {
      const readAt = new Date().toISOString();
      const answers = await readRisks(rows.map((r) => String(r.shopify_id)));
      const recorded: string[] = [];
      const stillWaiting: string[] = [];
      for (const r of rows) {
        const answer = answers.get(String(r.shopify_id));
        let verdict: string | null = r.risk_recommendation;
        if (answer && answer !== "gone") {
          const rec = await recordRisk(String(r.shopify_id), answer, readAt);
          if (rec.written) { recorded.push(`${r.id}: ${rec.now}`); verdict = rec.now; }
          // A later answer is already stored: whatever it says, it is not this run's to judge.
          else if (rec.why === "older_answer") verdict = null;
        }
        const t = Date.parse(r.created_at);
        // Acknowledged as it stands: a person has looked, so it is not red.
        const acknowledged = verdict !== null && r.risk_hold_cleared_for === verdict;
        if (riskWaiting(verdict) && !acknowledged && Number.isFinite(t) && t < Date.now() - RISK_WAIT_HOURS * 3_600_000) {
          stillWaiting.push(`${r.id} (${verdict})`);
        }
      }
      if (recorded.length > 0) detail.risk_recorded = recorded;
      if (stillWaiting.length > 0) {
        detail.risk_still_waiting = stillWaiting;
        problems.push(
          `${stillWaiting.length} purchase(s) still have no fraud verdict from Shopify ${RISK_WAIT_HOURS} hours `
          + `after they arrived, so they stay held: ${stillWaiting.join(", ")}. Look at the order's Fraud analysis `
          + `in Shopify; if it is safe, acknowledge the hold on the order.`
        );
      }
    }
  } catch (err) {
    problems.push(`Could not ask Shopify for the fraud verdicts still waiting, so none was recorded: ${String(err)}`);
  }

  if (problems.length > 0) {
    // 500 so run-cron.sh's `curl -f` fails and it pings <url>/fail.
    console.warn("[webhook-health]", JSON.stringify({ ok: false, problems, ...detail }));
    return NextResponse.json({ ok: false, problems, ...detail }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ...detail });
}
