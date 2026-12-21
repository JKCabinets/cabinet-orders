import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { readLinkToken } from "@/lib/estimateLinks";
import { estimateRef } from "@/lib/estimateDoc";
import { jobTrail } from "@/lib/estimateServer";
import { deliverResponses, notifyAccepted } from "@/lib/estimateSend";

/**
 * POST /api/public/estimate/<link> (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 6) -- the customer's answers from
 * their estimate page. ⚠ PUBLIC: no session. Served only on
 * estimates.jkcabinets2you.com (proxy.ts). The link is checked before anything
 * is read (lib/estimateLinks); two rate limits, both refusing when the limiter
 * fails: by address, and by link.
 *
 *   { action: "view", visible_ms }   the page was seen -- counted when a
 *        person's browser showed it for three seconds; a scanner's is kept,
 *        not counted;
 *   { action: "accept", revision, name, confirm: true }   Accepted: the
 *        revision the page showed, still current, sent and within Valid
 *        through. The job's follow-up, its owner told (Help Scout, Teams), on
 *        the trails;
 *   { action: "message", revision, kind: question | changes | pricing, name?,
 *        message }   into the conversation as the customer's thread.
 *
 * POST only. Answers say what happened in the customer's words; nothing internal.
 */
type Ctx = { params: Promise<{ token: string }> };
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const answer = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status, headers: NO_STORE });
const MAX_BODY = 12_000;

/** A browser that is not a person's: link scanners, previewers, tools. Their opening is kept, never counted. */
const SCANNER_RE = /bot|crawl|spider|slurp|preview|scan|safelinks|safe links|proofpoint|urldefense|barracuda|mimecast|headless|phantom|python|curl|wget|httpclient|okhttp|go-http|java\/|libwww|facebookexternalhit|whatsapp|skypeuri|slackbot|discord|linkedin|yahoo! ?slurp|googleimageproxy|ggpht/i;

export async function POST(req: NextRequest, ctx: Ctx) {
  if (!(await checkRateLimit(req, 30, 60_000, "estimate-page:ip", { failClosed: true }))) return answer(429, { error: "too_many", message: "Too many tries. Wait a minute and try again." });
  const { token } = await ctx.params;
  const sendId = readLinkToken(token);
  if (sendId === null) return answer(404, { error: "not_found", message: "This estimate link is not valid." });
  if (!(await checkRateLimit(req, 20, 60_000, "estimate-page:link", { failClosed: true, subject: String(sendId) }))) {
    return answer(429, { error: "too_many", message: "Too many tries. Wait a minute and try again." });
  }
  const text = await req.text().catch(() => "");
  if (text.length > MAX_BODY) return answer(413, { error: "too_large", message: "That message is too long." });
  let body: Record<string, unknown>;
  try { body = JSON.parse(text); } catch { return answer(400, { error: "bad_request" }); }
  const device = (req.headers.get("user-agent") ?? "").slice(0, 300);
  const address = (req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "").slice(0, 64);

  if (body.action === "view") {
    const scanner = SCANNER_RE.test(device) || !device;
    const seen = typeof body.visible_ms === "number" && body.visible_ms >= 3000;
    const { data, error } = await supabase.rpc("estimate_view_record", { p_send: sendId, p_counted: !scanner && seen,
      p_reason: scanner ? "a link scanner or tool" : seen ? "shown to a person" : "opened briefly", p_device: device });
    if (error) return answer(500, { error: "not_recorded" });
    const r = data as { ok: boolean; reason?: string };
    return r.ok ? answer(200, { ok: true }) : refusal(r.reason);
  }

  const revision = body.revision;
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 0 || revision > 99) return answer(400, { error: "bad_request" });

  if (body.action === "accept") {
    if (body.confirm !== true) return answer(422, { error: "confirm", message: "Tick the box to confirm you accept this estimate." });
    const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
    if (!name) return answer(422, { error: "name", message: "Type your name to accept." });
    if (name.length > 120) return answer(422, { error: "name", message: "Your name is too long." });
    const { data, error } = await supabase.rpc("estimate_accept", { p_send: sendId, p_revision: revision, p_name: name, p_device: device, p_address: address });
    if (error) return answer(500, { error: "not_recorded", message: "Your acceptance could not be recorded. Please try again, or reply to our email." });
    const r = data as { ok: boolean; reason?: string; changed?: boolean; response_id?: number; job_id?: string | null; revision?: number };
    if (!r.ok) return refusal(r.reason, r.revision);
    if (r.changed) {
      const { data: s } = await supabase.from("estimate_sends").select("number").eq("id", sendId).maybeSingle();
      const number = Number(s?.number);
      const ref = estimateRef(number, revision);
      await jobTrail(r.job_id ?? null, `Estimate ${ref} accepted online by ${name}`);
      // The team hears of it: Help Scout (a note; reopened; assigned) and Teams. Neither can fail the customer.
      await Promise.allSettled([deliverResponses({ id: r.response_id }), notifyAccepted({ number, revision, by: "customer", name })]);
    }
    return answer(200, { ok: true, accepted: true });
  }

  if (body.action === "message") {
    const kind = body.kind;
    if (kind !== "question" && kind !== "changes" && kind !== "pricing") return answer(400, { error: "bad_request" });
    const message = String(body.message ?? "").trim();
    if (!message) return answer(422, { error: "message", message: "Write your message first." });
    if (message.length > 4000) return answer(422, { error: "message", message: "Your message is too long: 4,000 characters at most." });
    const name = String(body.name ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
    const { data, error } = await supabase.rpc("estimate_customer_message", { p_send: sendId, p_revision: revision, p_kind: kind, p_name: name,
      p_message: message, p_device: device, p_address: address });
    if (error) return answer(500, { error: "not_recorded", message: "Your message could not be sent. Please try again, or reply to our email." });
    const r = data as { ok: boolean; reason?: string; response_id?: number; job_id?: string | null };
    if (!r.ok) return refusal(r.reason);
    const { data: s } = await supabase.from("estimate_sends").select("number").eq("id", sendId).maybeSingle();
    const ref = estimateRef(Number(s?.number), revision);
    const words = kind === "changes" ? "requested changes to" : kind === "pricing" ? "asked for updated pricing on" : "asked a question about";
    await jobTrail(r.job_id ?? null, `The customer${name ? ` (${name})` : ""} ${words} estimate ${ref} online`);
    await deliverResponses({ id: r.response_id }).catch(() => []);
    return answer(200, { ok: true });
  }
  return answer(400, { error: "bad_request" });
}

/** The database's refusal, in the customer's words. */
function refusal(reason: string | undefined, revision?: number) {
  switch (reason) {
    case "superseded": return answer(409, { error: "superseded", revision, message: "This estimate was updated. The page is showing the current one now." });
    case "expired": return answer(409, { error: "expired", message: "This estimate has expired. Ask us for updated pricing below." });
    case "declined": return answer(409, { error: "declined", message: "This estimate is no longer open. Ask us for an updated one below." });
    case "too_many": return answer(429, { error: "too_many", message: "That is a lot of messages for one day. Please reply to our email instead." });
    case "name": return answer(422, { error: "name", message: "Type your name to accept." });
    case "message": return answer(422, { error: "message", message: "Write your message first." });
    case "unavailable": case "not_found": return answer(404, { error: "unavailable", message: "This estimate is no longer available. Please contact us." });
    default: return answer(400, { error: "bad_request" });
  }
}
