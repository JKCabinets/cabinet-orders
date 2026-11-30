import { supabase } from "@/lib/supabase";
import { readQuoteSubmission, type SentFile } from "@/lib/quoteSubmission";
import {
  createConversation, customerThreadId, escapeHtml as esc, findConversationByRef, helpScoutConfigured,
  helpScoutTime, mailboxId, nameParts, uploadAttachment, type Conversation,
} from "@/lib/helpscout";

/**
 * A website quote request, sent to Help Scout as a conversation (2026-11-24,
 * item 7a; the design: SESSION-HANDOFF-2026-11-06.md §6.18). The website team
 * asked for it (2026-11-09): a conversation for each, as for claims, tagged
 * exactly `quote-request` -- their Custom Quote Request view shows only those.
 *
 * ⚠ THE OMS FIRST, THEN HELP SCOUT, as for claims (lib/claimHelpScout). The
 * job is saved by the quote route -- its answer to the form unchanged -- and
 * queued by that same insert (`helpscout_state = 'pending'`, its lease held
 * until the files are stored). Help Scout down, slow or not configured: the
 * job is already safe, and /api/cron/helpscout-sync sends it.
 *
 * ⚠ THE CLAIMS' SHAPE, which the website built its workflow on: the customer
 * as the conversation's customer and the type `email`, so a reply goes to
 * them; autoReply off, or the inbox's own auto reply would be a second email
 * (a confirmation, if any, is the website's workflow); the form's words and
 * plain punctuation wherever the customer can read -- the first thread.
 *
 * ⚠ NEVER TWO CONVERSATIONS FOR ONE QUOTE. A sender gets a job only through
 * quote_helpscout_lease() (the 2026-11-24 migration), and searches the inbox
 * for the reference before creating anything. A retried form submission is
 * the same job (its submission_id), so it is never sent twice either.
 *
 * Only quotes saved from the deploy on are sent (Garrett, 2026-11-30): older
 * jobs carry no state. A job deleted in the OMS leaves its conversation as it
 * is -- the customer's correspondence is Help Scout's (Garrett, 2026-11-30).
 */

export const QUOTE_TAG = "quote-request";

export function quoteSubject(ref: string): string {
  return `Quote request received, reference ${ref}`;
}

/** The fields a send reads. quote_helpscout_lease() returns whole rows. */
export interface QuoteToSend {
  id: string;
  created_at: string;
  name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  ship_to: string | null;
  quote_submission: unknown;
}

/** One stored file of the customer's: `kind = 'customer_upload'` on the job. */
export interface StoredUpload { file_name: string; file_path: string; file_type: string | null }

/**
 * The customer's name for Help Scout: the form's first and last, or else the
 * job's name -- unless that is the route's stand-in for no name at all.
 */
function customerName(q: QuoteToSend): string {
  const r = readQuoteSubmission(q.quote_submission);
  const fromForm = r?.contactName ?? "";
  if (fromForm) return fromForm;
  const name = (q.name ?? "").trim();
  return name === "Quote Request" ? "" : name;
}

/**
 * The first thread: the customer's own words, then what they told the form, in
 * the words they read. The customer may read this, so plain punctuation only.
 * The address and phone are the job's own -- staff may have corrected them --
 * with the form's as they arrived when the job has none.
 */
export function quoteThreadHtml(q: QuoteToSend): string {
  const r = readQuoteSubmission(q.quote_submission);
  const lines: string[] = [];
  const add = (label: string, value: string) => { if (value) lines.push(`${label}: ${value}`); };
  add("Project type", r?.projectType ?? "");
  add("Home type", r?.homeType ?? "");
  add("Rooms", (r?.rooms ?? []).join(", "));
  add("Door styles", (r?.styles ?? []).join(", "));
  add("Colors", (r?.colors ?? []).join(", "));
  add("Finish notes", r?.finishNotes ?? "");
  add("Budget", r?.budget ?? "");
  add("Timeline", r?.timeline ?? "");
  if (r?.wantsDesignHelp) lines.push("Design help: Yes");
  add("Address", (q.ship_to ?? "").trim() || (r?.address ?? ""));
  add("Phone", (q.customer_phone ?? "").trim() || (r?.phone ?? ""));
  lines.push(`Reference: ${q.id}`);
  const message = r?.notes || "No message given.";
  const html = (s: string) => esc(s).replace(/\r?\n/g, "<br>");
  return `<p>${html(message)}</p>\n<p>${lines.map(html).join("<br>")}</p>`;
}

/**
 * The files the form listed that are not among the job's stored uploads,
 * counting duplicates -- two files named plan.pdf are two. The panel's own
 * test ("Not among this job's files"), by the name they were sent with. A form
 * that lists no files (files_meta absent) lists nothing missing.
 */
export function quoteFilesNeverArrived(listed: SentFile[], stored: StoredUpload[]): string[] {
  const have = new Map<string, number>();
  for (const s of stored) have.set(s.file_name, (have.get(s.file_name) ?? 0) + 1);
  const missing: string[] = [];
  for (const f of listed) {
    const n = have.get(f.name) ?? 0;
    if (n > 0) have.set(f.name, n - 1);
    else missing.push(f.name);
  }
  return missing;
}

/** An internal note: the team sees it, the customer never does. */
export function quoteNoteHtml(q: QuoteToSend, missing: string[]): string {
  const parts = [`From the OMS: quote request ${esc(q.id)}, under Custom Orders at https://www.ordersjkcabinets2you.com/custom.`];
  // ⚠ FILES THAT NEVER ARRIVED, as for a claim's photos (feature 12): stored
  // after the answer, a file can be lost -- Storage failing every attempt, or a
  // restart mid-upload. Then whoever answers asks the customer.
  if (missing.length > 0) {
    parts.push(`⚠ ${missing.length === 1 ? "1 file" : `${missing.length} files`} the customer sent never arrived: ${missing.map(esc).join(", ")}. Ask the customer to send ${missing.length === 1 ? "it" : "them"} again, and tell them ${missing.length === 1 ? "it was" : "they were"} lost on our side.`);
  }
  return parts.map((p) => `<p>${p}</p>`).join("\n");
}

export function quotePayload(q: QuoteToSend, missing: string[]): Record<string, unknown> {
  const email = (q.customer_email ?? "").trim();
  return {
    subject: quoteSubject(q.id),
    customer: { email, ...nameParts(customerName(q)) },
    mailboxId: mailboxId(),
    type: "email",
    status: "active",
    // When the request ARRIVED, not when Help Scout heard of it.
    createdAt: helpScoutTime(q.created_at),
    // autoReply and imported deliberately absent, as for claims: both default
    // to false (lib/claimHelpScout says why).
    threads: [
      { type: "customer", customer: { email }, text: quoteThreadHtml(q) },
      { type: "note", text: quoteNoteHtml(q, missing) },
    ],
    tags: [QUOTE_TAG],
  };
}

const FILE_BUCKET = "order-attachments";

/** The job's stored uploads, oldest first. A failed read throws: retried, never guessed. */
async function storedUploads(orderId: string): Promise<StoredUpload[]> {
  const { data, error } = await supabase
    .from("order_attachments")
    .select("file_name, file_path, file_type")
    .eq("order_id", orderId)
    .eq("kind", "customer_upload")
    .order("id", { ascending: true });
  if (error) throw new Error(`could not read the job's files: ${error.message}`);
  return (data ?? []) as StoredUpload[];
}

/** Sends one quote. Returns the conversation, and what could not be attached. */
async function send(q: QuoteToSend): Promise<{ conversation: Conversation; notes: string[] }> {
  const files = await storedUploads(q.id);
  const found = await findConversationByRef(q.id);
  if (found) {
    // An earlier attempt created it and died before recording the id. Its
    // files may or may not have gone; sending them again could double them.
    return { conversation: found, notes: files.length
      ? ["Found the conversation from an earlier attempt; its files were not sent again. They are in the OMS."]
      : [] };
  }
  const listed = readQuoteSubmission(q.quote_submission)?.files ?? [];
  const conversation = await createConversation(quotePayload(q, quoteFilesNeverArrived(listed, files)));
  const notes: string[] = [];
  if (files.length > 0) {
    // ⚠ A FILE THAT DOES NOT ATTACH NEVER UNDOES THE CONVERSATION. The request
    // is in Help Scout and the file is still in the OMS; the job says which.
    try {
      const threadId = await customerThreadId(conversation.id);
      for (const f of files) {
        try {
          // A legacy link (an allow-listed URL, not a stored file) has nothing to download.
          if (/^https?:\/\//i.test(f.file_path)) throw new Error("it is a link, not a stored file");
          const { data, error } = await supabase.storage.from(FILE_BUCKET).download(f.file_path);
          if (error || !data) throw new Error(error?.message ?? "not found");
          // Already scrubbed of location: the quote route strips it before storing.
          await uploadAttachment(conversation.id, threadId, f.file_name, f.file_type || data.type || "application/octet-stream", await data.arrayBuffer());
        } catch (e) {
          notes.push(`${f.file_name} was not attached: ${(e as Error).message}`.slice(0, 300));
        }
      }
    } catch (e) {
      notes.push(`No files were attached: ${(e as Error).message}`.slice(0, 300));
    }
  }
  return { conversation, notes };
}

export interface QuotePushResult { ref: string; sent: boolean; conversation?: Conversation; error?: string }

/**
 * Sends what is due: the quote named by `id`, or up to `limit` pending quotes,
 * each leased first so no two senders ever hold one. Records the outcome on
 * the job. Never throws -- a failure is recorded and retried.
 */
export async function pushQuotes(opts: { id?: string; limit?: number } = {}): Promise<QuotePushResult[]> {
  if (!helpScoutConfigured()) return [];
  const { data, error } = await supabase.rpc("quote_helpscout_lease", { p_id: opts.id ?? null, p_limit: opts.limit ?? 10 });
  if (error || !Array.isArray(data)) {
    console.error(`[helpscout] could not lease quote requests: ${error?.message ?? "no rows array"}`);
    return [];
  }
  const results: QuotePushResult[] = [];
  for (const q of data as QuoteToSend[]) {
    try {
      const { conversation, notes } = await send(q);
      const { error: saveError } = await supabase
        .from("orders")
        .update({
          helpscout_state: "sent",
          helpscout_conversation_id: conversation.id,
          helpscout_url: conversation.url,
          helpscout_sent_at: new Date().toISOString(),
          helpscout_leased_at: null,
          helpscout_last_error: notes.length ? notes.join(" ") : null,
        })
        .eq("id", q.id);
      // If the save fails the lease expires, the next sweep searches, finds
      // this conversation and records it: no second one is created.
      if (saveError) throw new Error(`sent as conversation ${conversation.id}, but recording it failed: ${saveError.message}`);
      results.push({ ref: q.id, sent: true, conversation });
    } catch (e) {
      const message = ((e as Error).message || "unknown error").slice(0, 500);
      console.error(`[helpscout] ${q.id} not sent: ${message}`);
      await supabase
        .from("orders")
        .update({ helpscout_leased_at: null, helpscout_last_error: message })
        .eq("id", q.id);
      results.push({ ref: q.id, sent: false, error: message });
    }
  }
  return results;
}
