import { shopifyGraphql } from "@/lib/shopify";
import { supabase } from "@/lib/supabase";
import { activityDate, riskHoldLabel, type RiskFields } from "@/lib/data";

/**
 * ⚠ SHOPIFY'S FRAUD VERDICT, READ FROM SHOPIFY (2026-11-30, item 7b; the
 * design: SESSION-HANDOFF-2026-11-06.md §6.20).
 *
 * Shopify rates every order's risk (`Order.risk`) and shows it in its admin,
 * but stops nothing; production starts in the OMS, so the hold is the OMS's
 * (lib/data's riskHoldActive). This is the one home of the read, the verdict
 * and the write. Three readers ask -- the order webhook once the purchase is
 * saved, the `orders/risk_assessment_changed` webhook, and webhook-health
 * hourly for a purchase still waiting -- and every one goes through here.
 *
 * ⚠ A DELIVERY IS ONLY THE SIGNAL, as for products: the verdict is read from
 * Shopify, never from a payload, so a retried delivery cannot write an old one.
 *
 * ⚠ AN ANSWER IS WRITTEN ONLY OVER AN OLDER ONE: risk_record() (the
 * migration) stores it only when nothing read later is already there, so a
 * slow reader never puts back what a fast one replaced.
 */

/** The verdicts this file stores (projects.risk_recommendation). */
export type RiskVerdict = "pending" | "accept" | "investigate" | "cancel" | "none";
/** The highest assessment (projects.risk_level). */
export type RiskLevel = "high" | "medium" | "low" | "none" | "pending";

export interface RiskAnswer { verdict: RiskVerdict; level: RiskLevel }

/** Order ids per query: few purchases ever wait, and a small batch keeps the query's cost low. */
export const RISK_BATCH = 50;

const ORDER_RISKS = `query OrderRisks($ids: [ID!]!) {
  nodes(ids: $ids) { ... on Order { id risk { recommendation assessments { riskLevel } } } }
}`;

const RECOMMENDATIONS = new Set(["ACCEPT", "INVESTIGATE", "CANCEL", "NONE"]);
const LEVELS = new Set(["HIGH", "MEDIUM", "LOW", "NONE", "PENDING"]);

/**
 * Shopify's answer as a verdict, or null when it is not an answer at all.
 *
 *   CANCEL -> cancel; INVESTIGATE -> investigate; otherwise an assessment still
 *   PENDING -> pending (a check is running); ACCEPT -> accept; NONE -> none.
 *
 * The level is the highest assessment -- high, medium, low -- else pending if
 * one is running, else none.
 */
export function verdictOf(risk: unknown): RiskAnswer | null {
  if (!risk || typeof risk !== "object") return null;
  const r = risk as { recommendation?: unknown; assessments?: unknown };
  const rec = String(r.recommendation ?? "").toUpperCase();
  if (!RECOMMENDATIONS.has(rec) || !Array.isArray(r.assessments)) return null;
  const levels = (r.assessments as { riskLevel?: unknown }[]).map((a) => String(a?.riskLevel ?? "").toUpperCase());
  if (levels.some((l) => !LEVELS.has(l))) return null;
  const level: RiskLevel = levels.includes("HIGH") ? "high" : levels.includes("MEDIUM") ? "medium"
    : levels.includes("LOW") ? "low" : levels.includes("PENDING") ? "pending" : "none";
  const verdict: RiskVerdict = rec === "CANCEL" ? "cancel" : rec === "INVESTIGATE" ? "investigate"
    : levels.includes("PENDING") ? "pending" : rec === "ACCEPT" ? "accept" : "none";
  return { verdict, level };
}

/**
 * Shopify's verdict for each order asked, by its numeric id: an answer, or
 * "gone" when Shopify has no such order. THROWS on any answer that does not
 * check out -- one node per id asked, each the id asked, each with a verdict --
 * so nothing is written from half an answer.
 */
export async function readRisks(shopifyIds: string[], timeoutMs = 15_000): Promise<Map<string, RiskAnswer | "gone">> {
  const out = new Map<string, RiskAnswer | "gone">();
  const ids = [...new Set(shopifyIds)].filter((id) => /^\d+$/.test(id));
  for (let i = 0; i < ids.length; i += RISK_BATCH) {
    const batch = ids.slice(i, i + RISK_BATCH);
    const asked = batch.map((id) => `gid://shopify/Order/${id}`);
    const data = await shopifyGraphql<{ nodes?: unknown }>(ORDER_RISKS, { ids: asked }, timeoutMs);
    const nodes = data.nodes;
    if (!Array.isArray(nodes) || nodes.length !== batch.length) {
      throw new Error(`Shopify answered ${Array.isArray(nodes) ? nodes.length : "no list"} for ${batch.length} orders asked`);
    }
    nodes.forEach((node, k) => {
      if (node === null) { out.set(batch[k], "gone"); return; }
      const n = node as { id?: unknown; risk?: unknown };
      if (n.id !== asked[k]) throw new Error(`Shopify answered ${String(n.id)} where ${asked[k]} was asked`);
      const answer = verdictOf(n.risk);
      if (!answer) throw new Error(`Shopify's risk for ${asked[k]} is not a verdict: ${JSON.stringify(n.risk).slice(0, 200)}`);
      out.set(batch[k], answer);
    });
  }
  return out;
}

/** What one answer did: written (and from what), or why not. */
export type RecordOutcome =
  | { written: true; projectId: string; was: string | null; now: RiskVerdict }
  | { written: false; why: "no_project" | "not_checked" | "older_answer" };

/** The trail's line for a verdict that changed. Staff words; a customer never sees it. */
export function riskTrailText(verdict: RiskVerdict, level: RiskLevel): string {
  const fields: RiskFields = { risk_recommendation: verdict, risk_level: level };
  if (verdict === "cancel" || verdict === "investigate") {
    return `${riskHoldLabel(fields)}. Held until someone acknowledges it.`;
  }
  if (verdict === "pending") return "Shopify's fraud check is still running. Held until it answers.";
  if (verdict === "accept") return "Shopify's fraud check: low risk — nothing held.";
  return "Shopify's fraud check gave no verdict for this order — nothing held.";
}

/**
 * Store one answer, read at `readAt`, for the purchase with this Shopify id --
 * and when the verdict changed, say so on the purchase's cabinet group's trail
 * (or its first group's), as the webhook's own notes go. THROWS when the
 * database cannot be read or written.
 */
export async function recordRisk(shopifyId: string, answer: RiskAnswer, readAt: string): Promise<RecordOutcome> {
  const { data, error } = await supabase.rpc("risk_record", {
    p_shopify_id: shopifyId, p_verdict: answer.verdict, p_level: answer.level, p_read_at: readAt,
  });
  if (error) throw new Error(`could not record the verdict: ${error.message}`);
  const row = (Array.isArray(data) ? data[0] : null) as { project_id?: string; was?: string | null; now_is?: string } | null;
  if (!row?.project_id) {
    // Nothing written: say why, for the log.
    const { data: p, error: readErr } = await supabase.from("projects")
      .select("id, risk_recommendation").eq("shopify_id", shopifyId).maybeSingle();
    if (readErr) throw new Error(`could not read the purchase: ${readErr.message}`);
    if (!p) return { written: false, why: "no_project" };
    return { written: false, why: p.risk_recommendation === null ? "not_checked" : "older_answer" };
  }
  if (row.was !== answer.verdict) {
    const { data: groups, error: groupsErr } = await supabase.from("orders")
      .select("id, type").eq("project_id", row.project_id).order("id");
    if (groupsErr) throw new Error(`the verdict is recorded; its trail line was not written: ${groupsErr.message}`);
    const target = (groups ?? []).find((g: { type: string }) => g.type === "order")?.id ?? groups?.[0]?.id;
    if (target) {
      const { error: noteErr } = await supabase.from("order_activity").insert({
        order_id: target, text: riskTrailText(answer.verdict, answer.level), time: activityDate(),
      });
      if (noteErr) throw new Error(`the verdict is recorded; its trail line was not written: ${noteErr.message}`);
    }
  }
  return { written: true, projectId: row.project_id, was: row.was ?? null, now: answer.verdict };
}

/** Is this stored verdict one the hold reads as waiting on Shopify? */
export function riskWaiting(verdict: string | null | undefined): boolean {
  return verdict === "unchecked" || verdict === "pending";
}
