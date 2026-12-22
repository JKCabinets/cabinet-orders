/**
 * ⚠ AN ESTIMATE EMAILED, AND THE CUSTOMER'S ANSWER, THROUGH HELP SCOUT
 * (2026-12-19, item 18 part 1c; SESSION-HANDOFF-2026-11-06.md §6.33 points 5, 6
 * and 8). Server only.
 *
 * ⚠ THE OMS FIRST, THEN HELP SCOUT -- as for claims and quote requests. Send
 * freezes the revision (1b's Mark as sent, how 'emailed') and records the email
 * as `pending` in ONE database call (estimate_send_begin); only then is Help
 * Scout asked. Help Scout down, slow or refusing: the revision is sent, its PDF
 * kept, the email pending -- "Not emailed" with Retry on the estimate, and
 * /api/cron/helpscout-sync tries again every 15 minutes, red after 4 attempts.
 *
 * ⚠ NEVER TWICE. An attempt can reach Help Scout and die before its answer is
 * recorded. So every attempt after the first LOOKS FIRST: the email's own link
 * (unique to it) in a thread of the conversation -- for a new conversation, the
 * conversations whose subject carries the estimate's number. Found: recorded as
 * sent, nothing sent again.
 *
 * ⚠ WHERE IT GOES: the custom quote's conversation (a reply, from the sender's
 * Help Scout user, to the conversation's customer, assigned to the sender, left
 * Pending); a job with none gets a new conversation, saved on the job. A quote
 * request still on its way to Help Scout is sent first, so the two never race
 * into two conversations.
 *
 * ⚠ EARLIER EMAILS OF THE SAME ESTIMATE ARE HIDDEN (Garrett, 2026-12-18): Help
 * Scout quotes a conversation's history under each reply, so a customer would
 * read R1's figures under R2's. After a send succeeds, that estimate number's
 * earlier emails IN THAT CONVERSATION are hidden -- never the customer's
 * messages, the team's replies, notes or another estimate's emails. (From part 1d
 * the email carries no amount and no file; the hiding stays: an older email in
 * the same conversation may still.) A hide that
 * fails never touches the send: it is recorded, shown and retried.
 *
 * ⚠ THE CUSTOMER'S ANSWERS (the estimate page): an acceptance is a NOTE in the
 * conversation, which is reopened and assigned to the follow-up's owner; a
 * question, a change request or a request for updated pricing is a CUSTOMER
 * THREAD -- in the customer's words, it reopens the conversation. Each is
 * recorded first (estimate_responses) and retried the same way.
 */
import { supabase } from "@/lib/supabase";
import {
  addCustomerThread, addNote, assignConversation, conversationDetail, escapeHtml as esc, findConversationsByRef, helpScoutConfigured,
  hideThread, mailboxId, replyToConversation, setStatus, startConversation, threadsOf, userByEmail,
} from "@/lib/helpscout";
import { postTeamsCard } from "@/lib/teamsCard";
import { customerUrl, linkToken } from "@/lib/estimateLinks";
import { emailFacts, estimateEmailHtml } from "@/lib/estimateEmail";
import { deciderName, replacedBy } from "@/lib/estimateRevisions";
import { estimatePath, estimateRef, storedDoc } from "@/lib/estimateDoc";
import { money } from "@/lib/estimateMath";
import { jobTrail } from "@/lib/estimateServer";
import { pushQuotes } from "@/lib/quoteHelpScout";

export const ALARM_AFTER_ATTEMPTS = 4;

export interface SendRow {
  id: number; number: number; revision: number; to_email: string; cc: string[]; subject: string; first_name: string;
  hs_user_id: number; by_id: string; by_name: string; conversation_id: number | null; conversation_url: string | null;
  /** `stopped`: never went, and never will -- its revision was canceled, or a newer one sent, first (1d). */
  new_conversation: boolean; thread_id: number | null; state: "pending" | "sent" | "stopped"; attempts: number; last_error: string | null;
  created_at: string; sent_at: string | null; hide_state: "pending" | "done" | null; hide_attempts: number; hide_error: string | null;
  hidden_at: string | null; revoked_at: string | null; revoked_by_name: string | null;
}
export const SEND_COLUMNS = "id, number, revision, to_email, cc, subject, first_name, hs_user_id, by_id, by_name, conversation_id, conversation_url, new_conversation, thread_id, state, attempts, last_error, created_at, sent_at, hide_state, hide_attempts, hide_error, hidden_at, revoked_at, revoked_by_name";

const short = (e: unknown): string => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 500);
const convUrl = (id: number, number?: number) => `https://secure.helpscout.net/conversation/${id}${number ? `/${number}` : ""}`;

// ── The custom quote's conversation ────────────────────────────────────────
export type QuoteConversation =
  | { kind: "conversation"; id: number }
  | { kind: "none" }
  | { kind: "pending"; lastError: string | null };

/**
 * The job's own conversation, if it has one. A quote request still `pending`
 * for Help Scout is sent now (its own sender, its own lease); still pending
 * after that, the estimate waits -- never a second conversation for one quote.
 */
export async function quoteConversation(jobId: string): Promise<QuoteConversation | { error: string }> {
  const read = async () => supabase.from("orders").select("helpscout_state, helpscout_conversation_id, helpscout_last_error").eq("id", jobId).maybeSingle();
  let { data, error } = await read();
  if (error) return { error: error.message };
  if (data?.helpscout_state === "pending") {
    await pushQuotes({ id: jobId, limit: 1 });
    ({ data, error } = await read());
    if (error) return { error: error.message };
  }
  if (!data) return { error: "the custom quote is not there" };
  if (data.helpscout_state === "pending") return { kind: "pending", lastError: (data.helpscout_last_error as string | null) ?? null };
  if (data.helpscout_state === "sent" && data.helpscout_conversation_id) return { kind: "conversation", id: Number(data.helpscout_conversation_id) };
  return { kind: "none" };
}

// ── Sending ────────────────────────────────────────────────────────────────
export type DeliverResult = { id: number; state: "sent" | "pending" | "stopped"; error: string | null; busy?: boolean };

async function readSend(id: number): Promise<SendRow | null> {
  const { data } = await supabase.from("estimate_sends").select(SEND_COLUMNS).eq("id", id).maybeSingle();
  return (data as SendRow | null) ?? null;
}

/**
 * ⚠ A SENT EMAIL IS LISTED AS A "message" (2026-12-21, found live): Help Scout
 * CREATES a user's email with the thread type "reply" but LISTS it as
 * "message" (Mailbox API 2.0, List Threads). Reading "reply" here found nothing,
 * so a new conversation's email was reported "Not emailed" and its retry would
 * have sent it again. Both names are taken.
 */
const isEmailThread = (t: { type: string }) => t.type === "message" || t.type === "reply";

/** The email's thread, if an earlier attempt sent it: its link in an email of the conversation(s) it could be in. */
async function sentBefore(s: SendRow, token: string): Promise<{ conversation: number; url: string | null; thread: number } | null> {
  const candidates: { id: number; url: string | null }[] = s.conversation_id
    ? [{ id: s.conversation_id, url: s.conversation_url }]
    : await findConversationsByRef(estimateRef(s.number, s.revision));
  for (const c of candidates.slice(0, 5)) {
    const threads = await threadsOf(c.id);
    const hit = threads.find((t) => isEmailThread(t) && t.body.includes(token));
    if (hit) return { conversation: c.id, url: c.url, thread: hit.id };
  }
  return null;
}

/**
 * ⚠ ONE EMAIL, ONE ATTEMPT: leased first (never two senders), looked for if
 * tried before, sent, the outcome recorded. Never throws. `id`: that email;
 * the cron passes none and gets up to `limit` pending ones.
 */
export async function deliverSends(opts: { id?: number; limit?: number } = {}): Promise<DeliverResult[]> {
  if (!helpScoutConfigured()) {
    return opts.id ? [{ id: opts.id, state: "pending", error: "Help Scout is not configured" }] : [];
  }
  const { data, error } = await supabase.rpc("estimate_send_lease", { p_id: opts.id ?? null, p_limit: opts.limit ?? 10 });
  if (error || !Array.isArray(data)) {
    console.error(`[estimates] could not lease emails: ${error?.message ?? "no rows array"}`);
    return opts.id ? [{ id: opts.id, state: "pending", error: "could not take the email to send it; it will be retried" }] : [];
  }
  if (opts.id && data.length === 0) {
    // Sent already, or another sender holds it this minute.
    const s = await readSend(opts.id);
    return [{ id: opts.id, state: s?.state ?? "pending", error: s?.state === "sent" ? null : s?.last_error ?? null, busy: s?.state !== "sent" }];
  }
  const out: DeliverResult[] = [];
  for (const s of data as SendRow[]) out.push(await deliverOne(s));
  // Earlier emails of the same estimates, out of the quoted history. Never the send's business.
  if (out.some((r) => r.state === "sent")) await hideEarlier({ limit: 10 });
  return out;
}

async function deliverOne(s: SendRow): Promise<DeliverResult> {
  let started: { id: number; url: string | null } | null = null;
  try {
    const rv = await supabase.from("estimate_revisions").select("doc, pdf_path, customer_name, status")
      .eq("number", s.number).eq("revision", s.revision).maybeSingle();
    if (rv.error || !rv.data) throw new Error(`could not read the revision: ${rv.error?.message ?? "not there"}`);
    const rev = rv.data as { doc: unknown; pdf_path: string | null; customer_name: string; status: string };
    // ⚠ The kept PDF is the customer's page's to give; the email carries none (§6.36 point 3).
    if (!rev.pdf_path) throw new Error("the revision has no kept PDF");
    const others = await supabase.from("estimate_revisions").select("revision, status").eq("number", s.number);
    if (others.error) throw new Error(`could not read the estimate's revisions: ${others.error.message}`);
    const before = replacedBy((others.data ?? []) as { revision: number; status: string }[], s.revision);
    const sender = await supabase.from("team_members").select("name, role_title").eq("id", s.by_id).maybeSingle();
    const token = linkToken(s.id);
    const html = estimateEmailHtml({
      ...emailFacts(storedDoc(rev.doc), s.number, s.revision, before?.revision ?? null),
      firstName: s.first_name, link: customerUrl(s.id),
      sender: { name: String(sender.data?.name ?? s.by_name), title: String(sender.data?.role_title ?? "") },
    });

    // ⚠ Looked for before a second try: never sent twice.
    if (s.attempts > 1) {
      const found = await sentBefore(s, token);
      if (found) return await recordSent(s, found.conversation, found.url, found.thread);
    }
    // ⚠ Asked again right before it goes: canceled, or replaced, since this was picked up (the database has stopped it).
    if (rev.status === "canceled") throw new Error("the estimate was canceled first, so it was not emailed");
    if ((others.data ?? []).some((r) => r.status !== "draft" && Number(r.revision) > s.revision)) throw new Error("a newer revision was sent first, so it was not emailed");

    // ⚠ A CONVERSATION THIS EMAIL STARTED IS NEVER REPLIED INTO (2026-12-21):
    // Help Scout emailed it when the conversation was made, so a reply there
    // would be the same email twice. Its one email is recorded; none, or more
    // than one without this email's link, is left for a person -- nothing sent.
    if (s.new_conversation && s.conversation_id) {
      const own = (await threadsOf(s.conversation_id)).filter(isEmailThread);
      if (own.length === 1) return await recordSent(s, s.conversation_id, s.conversation_url ?? convUrl(s.conversation_id), own[0].id);
      throw new Error(`conversation ${s.conversation_id} was started by this email, but ${own.length ? `${own.length} emails there and none carries its link` : "no email is there"}; nothing sent again -- check it in Help Scout`);
    }

    if (s.conversation_id) {
      const conv = await conversationDetail(s.conversation_id);
      if (!conv) throw new Error(`Help Scout has no conversation ${s.conversation_id}`);
      if (conv.mailboxId !== mailboxId()) throw new Error(`conversation ${conv.id} is not in the OMS's inbox`);
      if (!conv.customer) throw new Error(`conversation ${conv.id} has no customer to reply to`);
      if (conv.threads >= 95) throw new Error(`conversation ${conv.id} has ${conv.threads} threads; Help Scout allows 100`);
      const thread = await replyToConversation(conv.id, { customerId: conv.customer.id, html, userId: s.hs_user_id, cc: s.cc ?? [], status: "pending" });
      return await recordSent(s, conv.id, conv.url ?? convUrl(conv.id, conv.number), thread);
    }
    started = await startConversation({ subject: s.subject, to: s.to_email, name: rev.customer_name ?? "", html, userId: s.hs_user_id,
      cc: s.cc ?? [], status: "pending", tags: [] });
    const threads = await threadsOf(started.id);
    const reply = threads.find((t) => isEmailThread(t) && t.body.includes(token)) ?? threads.find(isEmailThread);
    if (!reply) throw new Error(`conversation ${started.id} was started but its email thread was not found`);
    return await recordSent(s, started.id, started.url ?? convUrl(started.id), reply.id);
  } catch (e) {
    const message = short(e);
    console.error(`[estimates] ${estimateRef(s.number, s.revision)} email ${s.id} not sent: ${message}`);
    // A conversation started but not confirmed is kept on the email: the next
    // attempt looks there before anything else.
    await supabase.rpc("estimate_send_result", { p_id: s.id, p_ok: false, p_error: message,
      p_conversation: started?.id ?? null, p_conversation_url: started?.url ?? null, p_thread: null });
    return { id: s.id, state: "pending", error: message };
  }
}

async function recordSent(s: SendRow, conversation: number, url: string | null, thread: number): Promise<DeliverResult> {
  const { data, error } = await supabase.rpc("estimate_send_result", { p_id: s.id, p_ok: true, p_error: null,
    p_conversation: conversation, p_conversation_url: url, p_thread: thread });
  if (error || !(data as { ok?: boolean } | null)?.ok) {
    // Sent, but not recorded: the lease runs out, the next attempt finds the thread by its link.
    const message = `sent as thread ${thread} of conversation ${conversation}, but recording it failed: ${error?.message ?? "refused"}`;
    console.error(`[estimates] ${message}`);
    return { id: s.id, state: "pending", error: message };
  }
  const { data: e } = await supabase.from("estimates").select("job_id").eq("number", s.number).maybeSingle();
  await jobTrail((e?.job_id as string | null) ?? null, `Estimate ${estimateRef(s.number, s.revision)} emailed to ${s.to_email} by ${s.by_name}`);
  return { id: s.id, state: "sent", error: null };
}

/** Earlier emails of an estimate, hidden in their conversation. Never throws. */
export async function hideEarlier(opts: { limit?: number } = {}): Promise<{ id: number; ok: boolean; error?: string }[]> {
  if (!helpScoutConfigured()) return [];
  const { data, error } = await supabase.rpc("estimate_hide_lease", { p_limit: opts.limit ?? 10 });
  if (error || !Array.isArray(data)) return [];
  const out: { id: number; ok: boolean; error?: string }[] = [];
  for (const s of data as SendRow[]) {
    try {
      await hideThread(s.conversation_id as number, s.thread_id as number);
      await supabase.rpc("estimate_hide_result", { p_id: s.id, p_ok: true, p_error: null });
      out.push({ id: s.id, ok: true });
    } catch (e) {
      const message = short(e);
      await supabase.rpc("estimate_hide_result", { p_id: s.id, p_ok: false, p_error: message });
      out.push({ id: s.id, ok: false, error: message });
    }
  }
  return out;
}

// ── The customer's answers ─────────────────────────────────────────────────
export interface ResponseRow {
  id: number; send_id: number; number: number; revision: number; kind: "accept" | "question" | "changes" | "pricing";
  name: string; message: string; at: string; hs_state: "pending" | "sent" | "skipped"; hs_attempts: number; hs_last_error: string | null;
}
const KIND_WORDS: Record<Exclude<ResponseRow["kind"], "accept">, string> = {
  question: "a question", changes: "a request for changes", pricing: "a request for updated pricing",
};

/** Each answer pending for Help Scout, written into its conversation. Never throws. */
export async function deliverResponses(opts: { id?: number; limit?: number } = {}): Promise<{ id: number; ok: boolean; error?: string }[]> {
  if (!helpScoutConfigured()) return [];
  const { data, error } = await supabase.rpc("estimate_response_lease", { p_id: opts.id ?? null, p_limit: opts.limit ?? 10 });
  if (error || !Array.isArray(data)) return [];
  const out: { id: number; ok: boolean; error?: string }[] = [];
  for (const r of data as ResponseRow[]) {
    try {
      const s = await readSend(r.send_id);
      if (!s?.conversation_id) throw new Error("the email has no conversation");
      const conv = await conversationDetail(s.conversation_id);
      if (!conv) throw new Error(`Help Scout has no conversation ${s.conversation_id}`);
      const ref = estimateRef(r.number, r.revision);
      let thread = 0;
      if (r.kind === "accept") {
        const rev = await supabase.from("estimate_revisions").select("total_cents").eq("number", r.number).eq("revision", r.revision).maybeSingle();
        const { data: e } = await supabase.from("estimates").select("job_id").eq("number", r.number).maybeSingle();
        const jobId = (e?.job_id as string | null) ?? null;
        const job = jobId ? await supabase.from("orders").select("estimate_followup").eq("id", jobId).maybeSingle() : null;
        const assignee = (job?.data?.estimate_followup as { assignee?: string | null } | null)?.assignee ?? s.by_id;
        const who = await supabase.from("team_members").select("name, email").eq("id", assignee).maybeSingle();
        const total = rev.data ? money(Number(rev.data.total_cents)) : "";
        await addNote(conv.id, `<p>Accepted online by ${esc(r.name)}: ${ref}${total ? ` for ${total}` : ""}.</p>`
          + `<p>Follow-up for ${esc(String(who.data?.name ?? s.by_name))}: review the project and move it to its next stage${jobId ? ` (custom quote ${esc(jobId)})` : ""}. Measurements, the contract and payment are handled separately.</p>`);
        const hsUser = who.data?.email ? await userByEmail(String(who.data.email)) : null;
        await assignConversation(conv.id, hsUser?.id ?? s.hs_user_id);
        await setStatus(conv.id, "active");
      } else {
        if (!conv.customer) throw new Error(`conversation ${conv.id} has no customer`);
        const name = r.name.trim();
        thread = await addCustomerThread(conv.id, conv.customer.id,
          `<p>${esc(r.message).replace(/\r?\n/g, "<br>")}</p><p>(${KIND_WORDS[r.kind]} about estimate ${ref}, from the estimate page${name ? `, signed ${esc(name)}` : ""})</p>`);
      }
      await supabase.rpc("estimate_response_result", { p_id: r.id, p_ok: true, p_error: null, p_thread: thread || null });
      out.push({ id: r.id, ok: true });
    } catch (e) {
      const message = short(e);
      await supabase.rpc("estimate_response_result", { p_id: r.id, p_ok: false, p_error: message, p_thread: null });
      out.push({ id: r.id, ok: false, error: message });
    }
  }
  return out;
}

/**
 * ⚠ ACCEPTED: THE JOB'S OWNER HEARS OF IT (§6.33 point 8) -- a Teams card
 * naming the estimate, the amount, who accepted and whose follow-up it is. The
 * follow-up itself is the database's (the job's row, My work). Never throws.
 */
export async function notifyAccepted(a: { number: number; revision: number; by: "customer" | "staff"; name: string }): Promise<void> {
  try {
    const ref = estimateRef(a.number, a.revision);
    const [rev, est] = await Promise.all([
      supabase.from("estimate_revisions").select("total_cents, customer_name").eq("number", a.number).eq("revision", a.revision).maybeSingle(),
      supabase.from("estimates").select("job_id").eq("number", a.number).maybeSingle(),
    ]);
    const jobId = (est.data?.job_id as string | null) ?? null;
    const job = jobId ? await supabase.from("orders").select("name, estimate_followup").eq("id", jobId).maybeSingle() : null;
    const assignee = (job?.data?.estimate_followup as { assignee?: string | null } | null)?.assignee ?? null;
    const who = assignee ? await supabase.from("team_members").select("name").eq("id", assignee).maybeSingle() : null;
    const base = (process.env.NEXTAUTH_URL || "https://www.ordersjkcabinets2you.com").replace(/\/+$/, "");
    const facts = [
      { title: "Estimate", value: ref },
      { title: "Total", value: rev.data ? money(Number(rev.data.total_cents)) : "" },
      { title: "Customer", value: String(rev.data?.customer_name ?? "") },
      { title: "Accepted by", value: a.by === "customer" ? `${a.name} (online)` : `${a.name} (marked in the OMS)` },
      ...(jobId ? [{ title: "Custom quote", value: `${jobId}${job?.data?.name ? ` · ${String(job.data.name)}` : ""}` }] : []),
      { title: "Follow-up", value: who?.data?.name ? String(who.data.name) : "nobody yet" },
    ].filter((f) => f.value);
    const r = await postTeamsCard({
      $schema: "http://adaptivecards.io/schemas/adaptive-card.json", type: "AdaptiveCard", version: "1.4",
      body: [
        { type: "TextBlock", text: `Estimate accepted: ${ref}`, weight: "Bolder", size: "Medium", wrap: true },
        { type: "TextBlock", text: "Review the project and move it to its next stage.", wrap: true },
        { type: "FactSet", facts },
      ],
      actions: [{ type: "Action.OpenUrl", title: "Open the estimate", url: `${base}/estimates/${estimatePath(a.number, a.revision)}` }],
    });
    if (!r.ok && !r.skipped) console.error(`[estimates] Teams was not told ${ref} was accepted: ${r.reason}`);
  } catch (e) {
    console.error(`[estimates] Teams card failed: ${short(e)}`);
  }
}

/**
 * ⚠ CANCELED: the team hears of it (2026-12-22, part 1d, §6.38 point 2) -- a Teams
 * card with who, why, what was accepted before, and the job's stage. The customer
 * is not told by it: the revised copy's email tells them. Never throws.
 */
export async function notifyCanceled(a: { number: number; revision: number; by: string; reason: string; next: "copy" | "none" }): Promise<void> {
  try {
    const ref = estimateRef(a.number, a.revision);
    const [rev, est] = await Promise.all([
      supabase.from("estimate_revisions").select("total_cents, customer_name, decided_at, decided_by, decided_by_name").eq("number", a.number).eq("revision", a.revision).maybeSingle(),
      supabase.from("estimates").select("job_id").eq("number", a.number).maybeSingle(),
    ]);
    const jobId = (est.data?.job_id as string | null) ?? null;
    const job = jobId ? await supabase.from("orders").select("name, stage").eq("id", jobId).maybeSingle() : null;
    const accepted = rev.data?.decided_at && rev.data.decided_by_name ? `${deciderName(String(rev.data.decided_by_name))}${rev.data.decided_by === null ? " (online)" : ""}` : "";
    const base = (process.env.NEXTAUTH_URL || "https://www.ordersjkcabinets2you.com").replace(/\/+$/, "");
    const facts = [
      { title: "Estimate", value: ref },
      { title: "Total", value: rev.data ? money(Number(rev.data.total_cents)) : "" },
      { title: "Customer", value: String(rev.data?.customer_name ?? "") },
      { title: "Decided by", value: accepted },
      { title: "Canceled by", value: a.by },
      { title: "Why", value: a.reason },
      ...(jobId ? [{ title: "Custom quote", value: `${jobId}${job?.data?.name ? ` · ${String(job.data.name)}` : ""}${job?.data?.stage ? ` · ${String(job.data.stage)}` : ""}` }] : []),
    ].filter((f) => f.value);
    const r = await postTeamsCard({
      $schema: "http://adaptivecards.io/schemas/adaptive-card.json", type: "AdaptiveCard", version: "1.4",
      body: [
        { type: "TextBlock", text: `Estimate canceled: ${ref}`, weight: "Bolder", size: "Medium", wrap: true },
        { type: "TextBlock", text: a.next === "copy" ? "A revised copy is in progress. The customer's link shows it is canceled until the copy is sent." : "The customer's link shows it is canceled.", wrap: true },
        { type: "FactSet", facts },
      ],
      actions: [{ type: "Action.OpenUrl", title: "Open the estimate", url: `${base}/estimates/${estimatePath(a.number, a.revision)}` }],
    });
    if (!r.ok && !r.skipped) console.error(`[estimates] Teams was not told ${ref} was canceled: ${r.reason}`);
  } catch (e) {
    console.error(`[estimates] Teams card failed: ${short(e)}`);
  }
}

// ── What the cron and the health panel read ────────────────────────────────
/** Emails, answers and hides still not in Help Scout after four attempts, in words. A failed read says so. */
export async function stuckEstimates(): Promise<string[]> {
  const [s, r, h] = await Promise.all([
    supabase.from("estimate_sends").select("id, number, revision, attempts, last_error").eq("state", "pending").gte("attempts", ALARM_AFTER_ATTEMPTS),
    supabase.from("estimate_responses").select("id, number, revision, kind, hs_attempts, hs_last_error").eq("hs_state", "pending").gte("hs_attempts", ALARM_AFTER_ATTEMPTS),
    supabase.from("estimate_sends").select("id, number, revision, hide_attempts, hide_error").eq("hide_state", "pending").gte("hide_attempts", ALARM_AFTER_ATTEMPTS),
  ]);
  const out: string[] = [];
  if (s.error) out.push(`Could not read the estimate emails, so stuck ones could not be checked: ${s.error.message}`);
  if (r.error) out.push(`Could not read the estimate answers, so stuck ones could not be checked: ${r.error.message}`);
  if (h.error) out.push(`Could not read the estimate emails to hide, so stuck ones could not be checked: ${h.error.message}`);
  for (const x of s.data ?? []) out.push(`${estimateRef(x.number, x.revision)}: email ${x.id} not sent after ${x.attempts} attempts. Last: ${x.last_error ?? "no reason recorded"}`);
  for (const x of r.data ?? []) out.push(`${estimateRef(x.number, x.revision)}: the customer's ${x.kind === "accept" ? "acceptance" : KIND_WORDS[x.kind as Exclude<ResponseRow["kind"], "accept">]} not in Help Scout after ${x.hs_attempts} attempts. Last: ${x.hs_last_error ?? "no reason recorded"}`);
  for (const x of h.data ?? []) out.push(`${estimateRef(x.number, x.revision)}: an earlier email (${x.id}) not hidden after ${x.hide_attempts} attempts. Last: ${x.hide_error ?? "no reason recorded"}`);
  return out;
}
