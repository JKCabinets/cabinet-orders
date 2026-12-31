import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { databaseRefusal, dropPdf, keepPdf, loadEstimate, pdfFileName, pdfPageCount, PDF_BUCKET } from "@/lib/estimateServer";
import { estimatePath, estimateRef, parseEstimateRef } from "@/lib/estimateDoc";
import { acceptedOther, holdText, replacedBy } from "@/lib/estimateRevisions";
import { contactFound } from "@/lib/estimateContact";
import { estimateTotals, money } from "@/lib/estimateMath";
import { beforeSending, sendingHeld } from "@/lib/estimateChecklist";
import { conversationDetail, helpScoutConfigured, listUsers, mailboxId, userFor, type ConversationDetail, type HelpScoutUser } from "@/lib/helpscout";
import { emailFacts, estimateEmailHtml, estimateSubject } from "@/lib/estimateEmail";
import { estimatesOrigin } from "@/lib/estimateLinks";
import { BRAND } from "@/lib/brand";
import { deliverSends, quoteConversation } from "@/lib/estimateSend";

/**
 * /api/estimates/JK-EST-1042[-R1]/send (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 5) -- an estimate EMAILED through
 * Help Scout. Estimates access.
 *
 * ⚠ THE EMAIL CARRIES NO ESTIMATE (1d, §6.36 point 3): no attachment, no amount.
 * The PDF is still made and kept at Send -- the snapshot -- and the customer
 * views and downloads it on their estimate page.
 *
 * GET   the Review (the mockup's page 12): To, Cc, Subject, From, the email as
 *       the customer will read it, the PDF (its name, view and pages), the
 *       sending details (Prepared by, Valid through, PDF format, the total),
 *       and where it goes -- the custom quote's conversation, or a new one --
 *       with what holds it.
 * POST  { revision, base_version?, to?, cc, subject?, first_name, hs_user_id }
 *       -- Send: a draft is frozen first, exactly as Mark as sent ('emailed'),
 *       its PDF kept; the latest sent revision is sent again with its kept PDF.
 *       The email is recorded, then Help Scout is asked (lib/estimateSend).
 *       Answers { state: "sent" | "pending", error } -- pending is "Not emailed"
 *       with Retry, and the 15-minute sync tries again.
 *       { action: "retry", send_id } -- that email tried again now.
 *
 * ⚠ A CUSTOM QUOTE FIRST (§6.33 point 4): an estimate not linked to one is not
 * sent -- nor marked sent.
 * ⚠ AN ACCEPTED ESTIMATE IS NOT COVERED (1d, §6.36 R4): while a revision is
 * accepted no other is sent -- held here, refused by the database; the accepted
 * one itself can be sent again. A canceled one is never sent again.
 * ⚠ FROM THE SENDER'S HELP SCOUT USER, matched by their OMS email, at either of the
 * company's email domains (lib/helpscout userFor); none matched,
 * the Review says so and nothing is sent until one is chosen.
 * ⚠ IN THE QUOTE'S CONVERSATION, To is that conversation's customer and the
 * Subject its own; a new conversation's To and Subject are the Review's (the
 * Subject keeps the estimate's number, so a lost answer can be found again).
 */
type Ctx = { params: Promise<{ ref: string }> };
export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ error, message, ...extra }, { status });
const notFound = () => fail(404, "not_found", "That estimate is not there.");
const firstWord = (name: string) => name.trim().split(/\s+/)[0] ?? "";
const userName = (u: HelpScoutUser) => `${u.firstName} ${u.lastName}`.trim() || u.email;
/** The print view's name, as the builder's Print view says it. */
const VIEW_WORDS: Record<string, string> = { summary: "Category summary", rooms: "Room totals", itemized: "Itemized" };

/** The PDF's pages: the kept file's, or -- a draft -- the one Send will make, made now to count (nothing kept). */
async function pagesOf(draft: boolean, pdfPath: string | null, render: () => Promise<Buffer>): Promise<number | null> {
  try {
    if (!draft && pdfPath) {
      const f = await supabase.storage.from(PDF_BUCKET).download(pdfPath);
      return f.data ? pdfPageCount(Buffer.from(await f.data.arrayBuffer())) : null;
    }
    return pdfPageCount(await render());
  } catch { return null; }
}

type Where =
  | { kind: "conversation"; conversation: ConversationDetail }
  | { kind: "new"; note: string | null }
  | { kind: "pending"; message: string }
  | { kind: "no_job" };

/** Where this estimate's email goes: the custom quote's conversation, a new one, or nowhere yet. */
async function whereTo(jobId: string | null): Promise<Where | { error: string }> {
  if (!jobId) return { kind: "no_job" };
  const q = await quoteConversation(jobId);
  if ("error" in q) return q;
  if (q.kind === "pending") {
    return { kind: "pending", message: `The custom quote's own Help Scout conversation is not made yet${q.lastError ? ` (Help Scout: ${q.lastError})` : ""}. It is retried every 15 minutes; send the estimate once it is there.` };
  }
  if (q.kind === "none") return { kind: "new", note: null };
  const c = await conversationDetail(q.id);
  if (!c) return { kind: "new", note: `The custom quote's conversation (${q.id}) is not in Help Scout any more, so a new one is started.` };
  if (c.mailboxId !== mailboxId()) return { kind: "new", note: `The custom quote's conversation (${q.id}) is in another inbox, so a new one is started.` };
  if (!c.customer?.email) return { kind: "new", note: `The custom quote's conversation (${q.id}) has no customer email, so a new one is started.` };
  return { kind: "conversation", conversation: c };
}

/** The revision this send is for (none named: what the customer has), and whether it may be sent: the latest draft, or the latest sent revision again. */
async function target(number: number, revision: number | null) {
  const got = await loadEstimate(number, revision ?? "standing");
  if (got && "error" in got) return { error: got.error };
  if (!got || !got.rev || got.estimate.deleted_at) return null;
  const latest = got.revisions.length ? got.revisions[got.revisions.length - 1].revision : got.rev.revision;
  const lastIssued = Math.max(-1, ...got.revisions.filter((r) => r.status !== "draft").map((r) => r.revision));
  const rev = got.rev;
  const draft = rev.status === "draft";
  const accepted = acceptedOther(got.revisions, rev.revision);
  const why = got.estimate.archived_at ? "It is archived: restore it first."
    : rev.status === "canceled" ? "It is canceled. Make a revised copy and send that one."
    : accepted ? holdText(number, accepted.revision)
    : draft && rev.revision !== latest ? "A later revision exists."
    : !draft && rev.revision !== lastIssued ? `A later revision (R${lastIssued}) was sent: send that one.`
    : draft && rev.stored_v < 4 ? "This draft was last saved before an update: open it, wait for Saved, then send it."
    : null;
  return { got, rev, draft, why };
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:send-review");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return notFound();
  if (!helpScoutConfigured()) return fail(503, "helpscout_unconfigured", "Help Scout is not configured, so estimates cannot be emailed. Download the PDF, send it yourself, then Mark as sent.");
  const t = await target(ref.number, ref.revision);
  if (t && "error" in t) return NextResponse.json({ error: t.error }, { status: 500 });
  if (!t) return notFound();
  const { got, rev, draft } = t;
  const number = ref.number, revision = rev.revision, refText = estimateRef(number, revision);

  const [where, me, users] = await Promise.all([
    whereTo(got.estimate.job_id).catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) })),
    supabase.from("team_members").select("name, email, role_title").eq("id", auth.me.id).maybeSingle(),
    listUsers().catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) })),
  ]);
  if ("error" in where) return fail(502, "helpscout_unavailable", `Help Scout could not be asked where this goes: ${where.error.slice(0, 200)}. Try again.`);
  if ("error" in users) return fail(502, "helpscout_unavailable", `Help Scout's users could not be read: ${users.error.slice(0, 200)}. Try again.`);
  const myEmail = String(me.data?.email ?? "").trim().toLowerCase();
  const matched = userFor(users, myEmail);

  const totals = estimateTotals(rev.doc);
  const items = beforeSending(rev.doc, totals, { forSend: true, linked: !!got.estimate.job_id });
  const conv = where.kind === "conversation" ? where.conversation : null;
  const to = conv ? conv.customer!.email : rev.doc.customer.email.trim();
  const facts = emailFacts(rev.doc, number, revision, replacedBy(got.revisions, revision)?.revision ?? null);
  const sender = { name: String(me.data?.name ?? auth.me.name), title: String(me.data?.role_title ?? "") };
  const firstName = firstWord(rev.doc.customer.name);

  // Earlier emails of this estimate in that conversation: hidden once this one is sent.
  let toHide = 0;
  if (conv) {
    const { count } = await supabase.from("estimate_sends").select("id", { count: "exact", head: true })
      .eq("number", number).eq("conversation_id", conv.id).eq("state", "sent").is("hide_state", null);
    toHide = count ?? 0;
  }
  const pages = await pagesOf(draft, rev.pdf_path, async () => {
    const { renderEstimatePdf } = await import("@/lib/estimatePdf");
    return renderEstimatePdf({ doc: rev.doc, number, revision });
  });
  const held = t.why ?? (where.kind === "pending" ? where.message : null) ?? (draft ? sendingHeld(items) : null)
    ?? (!EMAIL_RE.test(to) ? "The customer's email is needed to send." : null);

  return NextResponse.json({
    ref: refText, path: estimatePath(number, revision), number, revision, draft, version: rev.version, held,
    checklist: items,
    where: conv ? { kind: "conversation", id: conv.id, number: conv.number, url: conv.url, subject: conv.subject, status: conv.status, customer_email: conv.customer!.email, to_hide: toHide }
      : where.kind === "new" ? { kind: "new", note: where.note } : where,
    to, to_fixed: !!conv, cc: [],
    subject: conv ? conv.subject : estimateSubject(number, revision), subject_fixed: !!conv,
    first_name: firstName,
    from: { name: sender.name, title: sender.title, email: myEmail, hs_user: matched ? { id: matched.id, name: userName(matched), email: matched.email } : null,
      users: users.map((u) => ({ id: u.id, name: userName(u), email: u.email })) },
    from_name: BRAND.name,
    email_html: estimateEmailHtml({ ...facts, firstName, link: `${estimatesOrigin()}/e/…`, sender }),
    pdf: { name: pdfFileName(number, revision), url: `/api/estimates/${estimatePath(number, revision)}/pdf`, kept: !draft, view: VIEW_WORDS[rev.doc.view] ?? rev.doc.view, pages },
    details: { prepared_by: rev.doc.prepared_by.name, valid_through: facts.validThrough, view: VIEW_WORDS[rev.doc.view] ?? rev.doc.view,
      total_label: rev.doc.delivery.mode === "pending" ? "Total before delivery" : "Estimate total", total: money(totals.total) },
    customer_link: `${estimatesOrigin()}/e/…`,
  });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 10, 60_000, "estimates:send");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return notFound();
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const me = auth.me;

  // ── Retry: that email, now ──────────────────────────────────────────────
  if (body.action === "retry") {
    const id = Number(body.send_id);
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "send_id required" }, { status: 422 });
    const { data, error } = await supabase.from("estimate_sends").select("number, state").eq("id", id).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data || Number(data.number) !== ref.number) return notFound();
    const [r] = await deliverSends({ id });
    return NextResponse.json({ ok: true, send_id: id, state: r?.state ?? data.state, error: r?.error ?? null, busy: !!r?.busy });
  }

  // ── Send ────────────────────────────────────────────────────────────────
  if (!helpScoutConfigured()) return fail(503, "helpscout_unconfigured", "Help Scout is not configured, so estimates cannot be emailed.");
  if (typeof body.revision !== "number" || !Number.isInteger(body.revision) || body.revision < 0) return NextResponse.json({ error: "revision required" }, { status: 422 });
  const t = await target(ref.number, body.revision);
  if (t && "error" in t) return NextResponse.json({ error: t.error }, { status: 500 });
  if (!t) return notFound();
  const { got, rev, draft } = t;
  if (t.why) return fail(409, "not_sendable", `Not sent: ${t.why}`);
  if (!got.estimate.job_id) return fail(422, "no_job", "Not sent: link this estimate to a custom quote first.");
  const number = ref.number, revision = rev.revision, refText = estimateRef(number, revision);
  if (draft) {
    if (typeof body.base_version !== "number" || body.base_version !== rev.version) {
      return databaseRefusal("conflict", { version: rev.version, saved_by_name: rev.saved_by_name, saved_at: rev.saved_at });
    }
    const items = beforeSending(rev.doc, estimateTotals(rev.doc), { forSend: true, linked: true });
    const held = sendingHeld(items);
    if (held) return fail(422, "not_ready", `Not sent: ${held}.`, { checklist: items });
  } else if (!rev.pdf_path || !rev.pdf_sha256) {
    return fail(409, "bad_pdf", "Not sent: this revision has no kept PDF.");
  }

  // From: one of the account's Help Scout users.
  const hsUser = Number(body.hs_user_id);
  let users: HelpScoutUser[];
  try { users = await listUsers(); } catch (e) { return fail(502, "helpscout_unavailable", `Help Scout's users could not be read, so nothing was sent: ${(e as Error).message.slice(0, 200)}`); }
  if (!users.some((u) => u.id === hsUser)) return fail(422, "no_sender", "Not sent: choose the Help Scout user it is from.");

  // Where: the quote's conversation (its customer, its subject), or a new one.
  let where: Where | { error: string };
  try { where = await whereTo(got.estimate.job_id); } catch (e) { where = { error: (e as Error).message }; }
  if ("error" in where) return fail(502, "helpscout_unavailable", `Help Scout could not be asked where this goes, so nothing was sent: ${where.error.slice(0, 200)}`);
  if (where.kind === "pending") return fail(409, "quote_pending", `Not sent: ${where.message}`);
  if (where.kind === "no_job") return fail(422, "no_job", "Not sent: link this estimate to a custom quote first.");
  const conv = where.kind === "conversation" ? where.conversation : null;
  const to = (conv ? conv.customer!.email : String(body.to ?? "")).trim().toLowerCase();
  if (!EMAIL_RE.test(to) || to.length > 320) return fail(422, "bad_to", "Not sent: To is not an email address.");
  const subject = conv ? conv.subject : String(body.subject ?? "").trim().replace(/\s+/g, " ");
  if (!conv && (!subject || subject.length > 200 || !subject.includes(refText))) {
    return fail(422, "bad_subject", `Not sent: the subject must keep ${refText} (200 characters at most).`);
  }
  const ccRaw = Array.isArray(body.cc) ? body.cc : [];
  const cc = Array.from(new Set(ccRaw.map((x) => String(x ?? "").trim().toLowerCase()).filter(Boolean))).filter((x) => x !== to);
  if (cc.length > 10 || cc.some((x) => !EMAIL_RE.test(x) || x.length > 320)) return fail(422, "bad_cc", "Not sent: Cc takes up to 10 email addresses.");
  const firstName = String(body.first_name ?? "").trim().slice(0, 120);
  // ⚠ What is typed HERE is read by the customer too (§6.36 point 4). A new conversation's subject; the greeting.
  for (const [what, text] of [["greeting", firstName], ...(conv ? [] : [["subject", subject]])] as [string, string][]) {
    const found = contactFound(text, rev.doc.customer);
    if (found) return fail(422, "contact_details", `Not sent: the ${what} holds ${found}. Take it out first.`);
  }

  // The PDF: a draft's made and kept now; a sent revision's, as kept.
  let pdf = { path: rev.pdf_path ?? "", sha256: rev.pdf_sha256 ?? "" };
  let made: string | null = null;
  if (draft) {
    const kept = await keepPdf(number, revision, rev.doc);
    if (kept instanceof NextResponse) return kept;
    pdf = { path: kept.path, sha256: kept.sha256 };
    made = kept.path;
  }

  const { data, error } = await supabase.rpc("estimate_send_begin", {
    p_number: number, p_revision: revision, p_base_version: draft ? body.base_version : rev.version,
    p_pdf_path: pdf.path, p_pdf_sha256: pdf.sha256, p_to: to, p_cc: cc, p_subject: subject, p_first_name: firstName,
    p_hs_user: hsUser, p_conversation: conv?.id ?? null, p_conversation_url: conv ? conv.url ?? `https://secure.helpscout.net/conversation/${conv.id}/${conv.number}` : null,
    p_by: me.id, p_by_name: me.name,
  });
  const r = data as { ok: boolean; reason?: string; send_id?: number; froze?: boolean } & Record<string, unknown> | null;
  if (error || !r || !r.ok) {
    if (made) await dropPdf(made);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    switch (r?.reason) {
      case "archived": return fail(409, "archived", "Not sent: it is archived. Restore it first.");
      case "not_latest": return fail(409, "not_latest", "Not sent: a later revision exists.");
      case "bad_to": return fail(422, "bad_to", "Not sent: To is not an email address.");
      case "bad_cc": return fail(422, "bad_cc", "Not sent: Cc takes up to 10 email addresses.");
      case "no_sender": return fail(422, "no_sender", "Not sent: choose the Help Scout user it is from.");
      default: return databaseRefusal(r?.reason ?? "refused", r ?? {});
    }
  }
  const sendId = Number(r.send_id);
  const [d] = await deliverSends({ id: sendId });
  return NextResponse.json({ ok: true, ref: refText, send_id: sendId, froze: !!r.froze, state: d?.state ?? "pending", error: d?.error ?? null });
}
