import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { readLinkToken } from "@/lib/estimateLinks";
import { estimateRef } from "@/lib/estimateDoc";
import { money } from "@/lib/estimateMath";
import { acceptLine, currentTerms, isFullName, termsText } from "@/lib/estimateTerms";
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
 *   { action: "view", visible_ms, touched, automated }   the page was seen --
 *        counted when a PERSON touched it and it showed for three seconds (1d,
 *        §6.36 point 9); a scanner's, an automated browser's or an untouched
 *        page's is kept, not counted;
 *   { action: "accept", revision, name, confirm: true, terms_version }
 *        Accepted (1d, §6.36 point 2, §6.39 point 4): the link's own revision,
 *        the newest one sent, not canceled, within Valid through -- all asked of
 *        the database as it is pressed. A full name. ⚠ The terms' WORDS kept with
 *        it are this server's, of the version the page showed; when that is not
 *        the current one, nothing is accepted and the page shows the new words.
 *        The job's follow-up, its owner told (Help Scout, Teams), on the trails;
 *   { action: "message", kind: question | changes | pricing, name?, message }
 *        into the conversation as the customer's thread.
 *
 * ⚠ A LINK IS ONE REVISION'S (§6.38 point 4): nothing here answers for another.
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
    const automated = body.automated === true, touched = body.touched === true;
    const { data, error } = await supabase.rpc("estimate_link_view", { p_send: sendId, p_counted: !scanner && !automated && seen && touched,
      p_reason: scanner ? "a link scanner or tool" : automated ? "an automated browser" : !touched ? "no person's touch" : seen ? "shown to a person" : "opened briefly", p_device: device });
    if (error) return answer(500, { error: "not_recorded" });
    const r = data as { ok: boolean; reason?: string };
    return r.ok ? answer(200, { ok: true }) : refusal(r.reason);
  }

  if (body.action === "accept") {
    const revision = body.revision;
    if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 0 || revision > 99) return answer(400, { error: "bad_request" });
    if (body.confirm !== true) return answer(422, { error: "confirm", message: "Tick the box to confirm you accept this estimate." });
    const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
    if (!isFullName(name)) return answer(422, { error: "name", message: "Type your full name, first and last, to accept." });
    if (name.length > 120) return answer(422, { error: "name", message: "Your name is too long." });
    // ⚠ The words the customer read are the ones kept: another version than today's is refused, and shown again.
    const terms = currentTerms();
    if (body.terms_version !== terms.version) return answer(409, { error: "terms_changed", message: "The terms were updated while this page was open. Please read them again, then accept." });
    // The line ticked, made here from what the database holds: never the browser's words.
    const now = await supabase.rpc("estimate_link_open", { p_send: sendId });
    const st = now.data as { ok: boolean; reason?: string; state?: string; number?: number; revision?: number; total_cents?: number } | null;
    if (now.error || !st) return answer(500, { error: "not_recorded", message: "Your acceptance could not be recorded. Please try again, or reply to our email." });
    if (!st.ok) return refusal(st.reason);
    if (st.state === "canceled" || st.state === "outdated") return refusal(st.state);
    const { data, error } = await supabase.rpc("estimate_link_accept", { p_send: sendId, p_revision: revision, p_name: name, p_terms_version: terms.version, p_terms_text: termsText(terms),
      p_line: acceptLine(estimateRef(Number(st.number), Number(st.revision)), money(Number(st.total_cents))), p_device: device, p_address: address });
    if (error) return answer(500, { error: "not_recorded", message: "Your acceptance could not be recorded. Please try again, or reply to our email." });
    const r = data as { ok: boolean; reason?: string; changed?: boolean; number?: number; response_id?: number; job_id?: string | null };
    if (!r.ok) return refusal(r.reason);
    if (r.changed) {
      const number = Number(r.number);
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
    const { data, error } = await supabase.rpc("estimate_link_message", { p_send: sendId, p_kind: kind, p_name: name, p_message: message, p_device: device, p_address: address });
    if (error) return answer(500, { error: "not_recorded", message: "Your message could not be sent. Please try again, or reply to our email." });
    const r = data as { ok: boolean; reason?: string; number?: number; revision?: number; response_id?: number; job_id?: string | null };
    if (!r.ok) return refusal(r.reason);
    const ref = estimateRef(Number(r.number), Number(r.revision));
    const words = kind === "changes" ? "requested changes to" : kind === "pricing" ? "asked for updated pricing on" : "asked a question about";
    await jobTrail(r.job_id ?? null, `The customer${name ? ` (${name})` : ""} ${words} estimate ${ref} online`);
    await deliverResponses({ id: r.response_id }).catch(() => []);
    return answer(200, { ok: true });
  }
  return answer(400, { error: "bad_request" });
}

/** The database's refusal, in the customer's words. */
function refusal(reason: string | undefined) {
  switch (reason) {
    case "canceled": return answer(409, { error: "canceled", message: "This estimate has been canceled and is no longer available for acceptance. Please refer to your most recent estimate email." });
    case "outdated": return answer(409, { error: "outdated", message: "This estimate is outdated. It has been replaced and can no longer be accepted." });
    case "link_expired": return answer(410, { error: "link_expired", message: "This link has expired. Reply to our email or contact us and we'll send a new one." });
    case "expired": return answer(409, { error: "expired", message: "The pricing in this estimate has expired. Ask us for updated pricing." });
    case "declined": return answer(409, { error: "declined", message: "This estimate is no longer open. Ask us for an updated one below." });
    case "too_many": return answer(429, { error: "too_many", message: "That is a lot of messages for one day. Please reply to our email instead." });
    case "name": return answer(422, { error: "name", message: "Type your full name, first and last, to accept." });
    case "message": return answer(422, { error: "message", message: "Write your message first." });
    case "unavailable": case "not_found": return answer(404, { error: "unavailable", message: "This estimate is no longer available. Please contact us." });
    default: return answer(400, { error: "bad_request" });
  }
}
