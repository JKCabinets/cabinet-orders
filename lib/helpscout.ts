/**
 * Help Scout's Inbox API, as far as the OMS uses it (2026-10-05).
 *
 * Every customer reply goes through Help Scout (Garrett, 2026-10-01), so each
 * claim the website sends becomes a conversation there -- after the OMS has
 * recorded it, never instead (lib/claimHelpScout.ts says why the order is that
 * way round) -- and, from 2026-11-24, each quote request (lib/quoteHelpScout.ts),
 * and from 2026-12-19 each estimate emailed and each customer's answer to one
 * (lib/estimateSend.ts). This file is the client: credentials, the calls, their
 * errors, and the format the senders write in.
 *
 * ⚠ CLIENT CREDENTIALS, from an app under Your Profile > My Apps, acting as the
 * Help Scout user who created it -- who must stay an active user, or every call
 * answers 401. The token lasts two days and is fetched again only when it
 * expires or a call answers 401, as Help Scout asks.
 *
 * Configuration -- all three, or Help Scout is "not configured" and nothing is
 * sent (claims and quote requests stay `pending` and are sent once it is):
 *   HELPSCOUT_APP_ID, HELPSCOUT_APP_SECRET   secrets, .env.kamal
 *   HELPSCOUT_MAILBOX_ID                     not secret, config/deploy.yml
 */

import { otherCompanyEmails } from "@/lib/storefront";

const API = "https://api.helpscout.net/v2";

export class HelpScoutError extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

function config(): { id: string; secret: string; mailbox: number } | null {
  const id = process.env.HELPSCOUT_APP_ID ?? "";
  const secret = process.env.HELPSCOUT_APP_SECRET ?? "";
  const mailbox = Number(process.env.HELPSCOUT_MAILBOX_ID ?? "");
  if (!id || !secret || !Number.isInteger(mailbox) || mailbox <= 0) return null;
  return { id, secret, mailbox };
}

export function helpScoutConfigured(): boolean {
  return config() !== null;
}

function need(): { id: string; secret: string; mailbox: number } {
  const c = config();
  if (!c) throw new HelpScoutError("Help Scout is not configured (HELPSCOUT_APP_ID, HELPSCOUT_APP_SECRET, HELPSCOUT_MAILBOX_ID)");
  return c;
}

export function mailboxId(): number {
  return need().mailbox;
}

// ── The format both senders write in (2026-11-24, item 7a) ──────────────────
// Moved here from lib/claimHelpScout.ts, word for word, when quote requests
// became the second sender: one copy, so the two cannot drift apart.

/** Text into a thread or a note, which Help Scout reads as HTML. */
export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Help Scout takes 1 to 40 characters for each, or neither. */
export function nameParts(full: string): { firstName?: string; lastName?: string } {
  const words = full.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return {};
  const first = words[0].slice(0, 40);
  const last = words.slice(1).join(" ").slice(0, 40);
  return last ? { firstName: first, lastName: last } : { firstName: first };
}

/** createdAt without milliseconds, as Help Scout's own examples write it. */
export function helpScoutTime(t: string): string {
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? new Date().toISOString().replace(/\.\d{3}Z$/, "Z") : d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

let cached: { token: string; expires: number } | null = null;

async function token(fresh: boolean): Promise<string> {
  if (!fresh && cached && cached.expires > Date.now() + 60_000) return cached.token;
  const c = need();
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: c.id, client_secret: c.secret }).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HelpScoutError(`Help Scout refused the app's credentials (${res.status})`, res.status);
  const body = (await res.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new HelpScoutError("Help Scout's token answer had no access_token");
  }
  cached = { token: body.access_token, expires: Date.now() + (Number(body.expires_in) || 3600) * 1000 };
  return cached.token;
}

/** One call, with the token; on a 401, once more with a fresh one. */
async function call(path: string, init: { method?: string; json?: unknown } = {}): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${await token(attempt > 0)}`,
        ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 401 && attempt === 0) { cached = null; continue; }
    return res;
  }
}

async function refused(res: Response, what: string): Promise<never> {
  let detail = "";
  try { detail = (await res.text()).replace(/\s+/g, " ").slice(0, 300); } catch { /* the status is enough */ }
  throw new HelpScoutError(`Help Scout answered ${res.status} ${what}${detail ? `: ${detail}` : ""}`, res.status);
}

export interface Conversation { id: number; url: string | null }

/**
 * The conversation in our inbox, of ANY status, whose subject carries `ref`
 * as a whole reference -- CR-1003 and never CR-10030. Help Scout's search is
 * by words, so it narrows and this decides.
 */
export async function findConversationByRef(ref: string): Promise<Conversation | null> {
  const query = encodeURIComponent(`(subject:"${ref}")`);
  const res = await call(`/conversations?mailbox=${mailboxId()}&status=all&query=${query}`);
  if (!res.ok) await refused(res, "to a search");
  const body = (await res.json()) as { _embedded?: { conversations?: Array<{ id?: unknown; subject?: unknown; _links?: { web?: { href?: unknown } } }> } };
  const whole = new RegExp(`(^|[^A-Za-z0-9-])${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![0-9A-Za-z])`);
  const hit = (body._embedded?.conversations ?? []).find((c) => typeof c.subject === "string" && whole.test(c.subject));
  if (!hit) return null;
  const href = hit._links?.web?.href;
  return { id: Number(hit.id), url: typeof href === "string" ? href : null };
}

/** POST /v2/conversations. The id comes back in Resource-ID, the page in Web-Location. */
export async function createConversation(payload: Record<string, unknown>): Promise<Conversation> {
  const res = await call("/conversations", { method: "POST", json: payload });
  if (res.status !== 201) await refused(res, "creating the conversation");
  const id = Number(res.headers.get("Resource-ID"));
  if (!Number.isInteger(id) || id <= 0) throw new HelpScoutError("Help Scout created the conversation but sent no Resource-ID");
  return { id, url: res.headers.get("Web-Location") };
}

/** The id of the conversation's first customer thread -- where its photos belong. */
export async function customerThreadId(conversationId: number): Promise<number> {
  const res = await call(`/conversations/${conversationId}?embed=threads`);
  if (!res.ok) await refused(res, "reading the conversation");
  const body = (await res.json()) as { _embedded?: { threads?: Array<{ id?: unknown; type?: unknown }> } };
  const threads = body._embedded?.threads ?? [];
  const customer = threads.filter((t) => t.type === "customer");
  const first = customer[customer.length - 1] ?? customer[0];   // newest first; the claim is the oldest
  if (!first) throw new HelpScoutError("the conversation has no customer thread to attach photos to");
  return Number(first.id);
}

export async function uploadAttachment(
  conversationId: number, threadId: number, fileName: string, mimeType: string, bytes: ArrayBuffer,
): Promise<void> {
  const res = await call(`/conversations/${conversationId}/threads/${threadId}/attachments`, {
    method: "POST",
    json: { fileName, mimeType, data: Buffer.from(bytes).toString("base64") },
  });
  if (!res.ok) await refused(res, `attaching ${fileName}`);
}

export interface ConversationInfo { id: number; mailboxId: number; tags: string[]; url: string | null }

/**
 * GET /v2/conversations/{id}, or null if Help Scout has no such conversation.
 * A conversation merged into another answers 301 for 60 days, which fetch
 * follows -- so `id` here is the conversation AS IT IS NOW, perhaps not the
 * one asked for.
 */
export async function getConversation(id: number): Promise<ConversationInfo | null> {
  const res = await call(`/conversations/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) await refused(res, "reading the conversation");
  const body = (await res.json()) as {
    id?: unknown; mailboxId?: unknown; tags?: Array<{ tag?: unknown } | string>; _links?: { web?: { href?: unknown } };
  };
  const tags = (body.tags ?? [])
    .map((t) => (typeof t === "string" ? t : typeof t?.tag === "string" ? t.tag : ""))
    .filter(Boolean);
  const href = body._links?.web?.href;
  return { id: Number(body.id), mailboxId: Number(body.mailboxId), tags, url: typeof href === "string" ? href : null };
}

/** PATCH /v2/conversations/{id}: replace the subject. */
export async function setSubject(id: number, subject: string): Promise<void> {
  const res = await call(`/conversations/${id}`, { method: "PATCH", json: { op: "replace", path: "/subject", value: subject } });
  if (!res.ok) await refused(res, "changing the subject");
}

/**
 * PUT /v2/conversations/{id}/tags. ⚠ THE WHOLE LIST: any tag not sent is
 * removed. Callers send the tags the conversation already has plus the new
 * one; a tag an agent adds in the instant between that read and this write is
 * lost -- the API offers no add-one-tag call.
 */
export async function setTags(id: number, tags: string[]): Promise<void> {
  const res = await call(`/conversations/${id}/tags`, { method: "PUT", json: { tags } });
  if (!res.ok) await refused(res, "setting the tags");
}

/** POST /v2/conversations/{id}/notes: an internal note, never seen by the customer. */
export async function addNote(id: number, text: string): Promise<void> {
  const res = await call(`/conversations/${id}/notes`, { method: "POST", json: { text } });
  if (!res.ok) await refused(res, "adding the note");
}

/**
 * PATCH /v2/conversations/{id}: replace the status (2026-10-07). The OMS only
 * ever CLOSES -- when a claim is deleted -- and never deletes a conversation.
 */
export async function setStatus(id: number, status: "active" | "pending" | "closed"): Promise<void> {
  const res = await call(`/conversations/${id}`, { method: "PATCH", json: { op: "replace", path: "/status", value: status } });
  if (!res.ok) await refused(res, "changing the status");
}

// ── Estimates (2026-12-19, item 18 part 1c; §6.33 points 5 and 6) ─────────────

/** A Help Scout user: who a reply is from, who a conversation is assigned to. */
export interface HelpScoutUser { id: number; firstName: string; lastName: string; email: string }

const readUser = (u: { id?: unknown; firstName?: unknown; lastName?: unknown; email?: unknown }): HelpScoutUser =>
  ({ id: Number(u.id), firstName: String(u.firstName ?? ""), lastName: String(u.lastName ?? ""), email: String(u.email ?? "") });

/** Every user of the account (at most ten pages). */
export async function listUsers(): Promise<HelpScoutUser[]> {
  const out: HelpScoutUser[] = [];
  for (let page = 1; page <= 10; page++) {
    const res = await call(`/users?page=${page}`);
    if (!res.ok) await refused(res, "listing the users");
    const body = (await res.json()) as { _embedded?: { users?: Array<Record<string, unknown>> }; page?: { totalPages?: unknown } };
    out.push(...(body._embedded?.users ?? []).map(readUser));
    if (page >= Number(body.page?.totalPages ?? 1)) break;
  }
  return out.filter((u) => Number.isInteger(u.id) && u.id > 0);
}

/**
 * The one user with this email (any case), or null -- none, or more than one.
 *
 * ⚠ A PERSON UNDER EITHER COMPANY EMAIL (2026-12-31, the rebrand). The team's
 * addresses move from jkcabinets2you.com to sagewoodbrass.com in Help Scout and on
 * their OMS profiles on different days; until both have, the exact address finds
 * nobody. So when nobody has it, the same name at the company's other domains is
 * looked for (lib/storefront). An exact match always wins, and an address that is
 * not the company's is only ever matched exactly.
 */
export function userFor(users: readonly HelpScoutUser[], email: string): HelpScoutUser | null {
  const want = email.trim().toLowerCase();
  if (!want) return null;
  const having = (wanted: readonly string[]) => users.filter((u) => wanted.includes(u.email.trim().toLowerCase()));
  const exact = having([want]);
  const hits = exact.length > 0 ? exact : having(otherCompanyEmails(want));
  return hits.length === 1 ? hits[0] : null;
}
export async function userByEmail(email: string): Promise<HelpScoutUser | null> {
  if (!email.trim()) return null;
  return userFor(await listUsers(), email);
}

/** The conversation as an estimate's send reads it, or null when Help Scout has none. Follows a merge. */
export interface ConversationDetail {
  id: number; number: number; mailboxId: number; subject: string; status: string; threads: number; url: string | null;
  customer: { id: number; email: string; first: string; last: string } | null;
}
export async function conversationDetail(id: number): Promise<ConversationDetail | null> {
  const res = await call(`/conversations/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) await refused(res, "reading the conversation");
  const b = (await res.json()) as {
    id?: unknown; number?: unknown; mailboxId?: unknown; subject?: unknown; status?: unknown; threads?: unknown;
    primaryCustomer?: { id?: unknown; email?: unknown; first?: unknown; last?: unknown } | null; _links?: { web?: { href?: unknown } };
  };
  const c = b.primaryCustomer;
  const href = b._links?.web?.href;
  return {
    id: Number(b.id), number: Number(b.number), mailboxId: Number(b.mailboxId), subject: String(b.subject ?? ""), status: String(b.status ?? ""),
    threads: Number(b.threads ?? 0), url: typeof href === "string" ? href : null,
    customer: c && Number(c.id) > 0 ? { id: Number(c.id), email: String(c.email ?? ""), first: String(c.first ?? ""), last: String(c.last ?? "") } : null,
  };
}

/** A conversation's threads, newest first (at most five pages): id, type, state and body. */
export interface ThreadInfo { id: number; type: string; state: string; body: string }
export async function threadsOf(conversationId: number): Promise<ThreadInfo[]> {
  const out: ThreadInfo[] = [];
  for (let page = 1; page <= 5; page++) {
    const res = await call(`/conversations/${conversationId}/threads?page=${page}`);
    if (!res.ok) await refused(res, "listing the threads");
    const b = (await res.json()) as { _embedded?: { threads?: Array<{ id?: unknown; type?: unknown; state?: unknown; body?: unknown }> }; page?: { totalPages?: unknown } };
    out.push(...(b._embedded?.threads ?? []).map((t) => ({ id: Number(t.id), type: String(t.type ?? ""), state: String(t.state ?? ""), body: String(t.body ?? "") })));
    if (page >= Number(b.page?.totalPages ?? 1)) break;
  }
  return out;
}

/** Every conversation of our inbox, any status, whose subject carries `ref` as a whole reference. */
export async function findConversationsByRef(ref: string): Promise<Conversation[]> {
  const query = encodeURIComponent(`(subject:"${ref}")`);
  const res = await call(`/conversations?mailbox=${mailboxId()}&status=all&query=${query}`);
  if (!res.ok) await refused(res, "to a search");
  const body = (await res.json()) as { _embedded?: { conversations?: Array<{ id?: unknown; subject?: unknown; _links?: { web?: { href?: unknown } } }> } };
  const whole = new RegExp(`(^|[^A-Za-z0-9-])${ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![0-9A-Za-z-])`);
  return (body._embedded?.conversations ?? [])
    .filter((c) => typeof c.subject === "string" && whole.test(c.subject))
    .map((c) => ({ id: Number(c.id), url: typeof c._links?.web?.href === "string" ? c._links.web.href as string : null }));
}

/** A file for a reply: its name and its bytes. ⚠ An estimate email carries none (2026-12-22, item 18 part 1d, §6.36 point 3). */
export interface ReplyFile { fileName: string; mimeType: string; bytes: Uint8Array }
const attachment = (f: ReplyFile) => ({ fileName: f.fileName, mimeType: f.mimeType, data: Buffer.from(f.bytes).toString("base64") });

/**
 * POST /v2/conversations/{id}/reply -- Help Scout EMAILS it. From `userId`, to
 * the conversation's customer, the conversation assigned to them and left as
 * `status`. Returns the new thread's id (Resource-ID).
 */
export async function replyToConversation(conversationId: number, r: {
  customerId: number; html: string; userId: number; cc: string[]; file?: ReplyFile; status: "active" | "pending" | "closed";
}): Promise<number> {
  const res = await call(`/conversations/${conversationId}/reply`, { method: "POST", json: {
    customer: { id: r.customerId }, text: r.html, user: r.userId, assignTo: r.userId, status: r.status,
    ...(r.cc.length ? { cc: r.cc } : {}), ...(r.file ? { attachments: [attachment(r.file)] } : {}),
  } });
  if (res.status !== 201) await refused(res, "to the reply");
  const id = Number(res.headers.get("Resource-ID"));
  if (!Number.isInteger(id) || id <= 0) throw new HelpScoutError("Help Scout took the reply but sent no Resource-ID");
  return id;
}

/**
 * POST /v2/conversations with ONE REPLY THREAD -- Help Scout EMAILS it, a new
 * conversation from `userId` to `to`, assigned to them, `status`.
 */
export async function startConversation(r: {
  subject: string; to: string; name: string; html: string; userId: number; cc: string[]; file?: ReplyFile; status: "active" | "pending" | "closed"; tags: string[];
}): Promise<Conversation> {
  return createConversation({
    subject: r.subject, customer: { email: r.to, ...nameParts(r.name) }, mailboxId: mailboxId(), type: "email", status: r.status,
    user: r.userId, assignTo: r.userId, tags: r.tags,
    threads: [{ type: "reply", customer: { email: r.to }, text: r.html, ...(r.cc.length ? { cc: r.cc } : {}), ...(r.file ? { attachments: [attachment(r.file)] } : {}) }],
  });
}

/**
 * PATCH /v2/conversations/{id}/threads/{thread}: hide a thread (2026-12-19). A
 * hidden thread is left out of the history quoted under later emails; the team
 * still sees it. Needs an administrator's app, or thread editing allowed.
 */
export async function hideThread(conversationId: number, threadId: number): Promise<void> {
  const res = await call(`/conversations/${conversationId}/threads/${threadId}`, { method: "PATCH", json: { op: "replace", path: "/hidden", value: true } });
  if (!res.ok) await refused(res, "hiding the thread");
}

/** POST /v2/conversations/{id}/customer: a thread from the customer -- it reopens the conversation. Returns its id. */
export async function addCustomerThread(conversationId: number, customerId: number, html: string): Promise<number> {
  const res = await call(`/conversations/${conversationId}/customer`, { method: "POST", json: { customer: { id: customerId }, text: html } });
  if (res.status !== 201) await refused(res, "adding the customer's message");
  const id = Number(res.headers.get("Resource-ID"));
  return Number.isInteger(id) && id > 0 ? id : 0;
}

/** PATCH /v2/conversations/{id}: assign it to a user. */
export async function assignConversation(id: number, userId: number): Promise<void> {
  const res = await call(`/conversations/${id}`, { method: "PATCH", json: { op: "replace", path: "/assignTo", value: userId } });
  if (!res.ok) await refused(res, "assigning the conversation");
}

/** For tests: forget the cached token. */
export function _forgetToken(): void { cached = null; }
