import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import { cleanInput, checkRateLimit } from "@/lib/auth";
import {
  SNIFF_BYTES, sniffMagicBytes,
  PUBLIC_UPLOAD_TYPES, PUBLIC_UPLOAD_LABEL,
} from "@/lib/fileValidation";
import { stripImageMetadata } from "@/lib/stripExif";
import { verifyTurnstile } from "@/lib/turnstile";
import { fileGroupForRole } from "@/lib/fileGroups";
import { TIMED_OUT, afterAnswer, requestBudget, uploadWithRetry } from "@/lib/publicForms";
import { pushQuotes } from "@/lib/quoteHelpScout";
import { STOREFRONT_ORIGINS } from "@/lib/storefront";

/**
 * Origins allowed to call this endpoint from a browser.
 *
 * Was "*", which let any site post to it. A PLAIN form POST sends no Origin
 * header and is unaffected by CORS either way, so requests without an
 * Origin are still served -- this only constrains scripted cross-site calls.
 *
 * The store's websites are lib/storefront's list, and that is what runs (2026-12-31,
 * the rebrand). ⚠ QUOTE_ALLOWED_ORIGINS (comma-separated) replaces the WHOLE list,
 * and is not in config/deploy.yml, so it has never been set.
 */
const ALLOWED_ORIGINS = (process.env.QUOTE_ALLOWED_ORIGINS ?? STOREFRONT_ORIGINS.join(","))
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

function corsFor(req: NextRequest): Record<string, string> {
  const base = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
  const origin = (req.headers.get("origin") ?? "").toLowerCase();
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    return { ...base, "Access-Control-Allow-Origin": origin };
  }
  // No Origin (plain form post, server-to-server) or a disallowed one:
  // send no ACAO header. The request still runs; a browser XHR from an
  // unlisted origin simply cannot read the response.
  return base;
}

const STORAGE_BUCKET = "order-attachments";
// ⚠ MATCHED TO THE FORM 2026-09-24: it allows 5 files at 10 MB. Ours were 10 at
// 20 MB, so an accepted submission could carry 200 MB from a sender who never
// touched the page. The browser's limits are a convenience; these are the rule.
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
const MAX_FILES = 5;                     // CWE-770: cap attachments per submission
const MAX_TOTAL_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB total
const MAX_BODY_LEN = 100_000;            // text payload cap for JSON/text submissions
const MAX_FIELD_LEN = 4_000;             // per-field cap on form values

// Allow-list of hostnames we trust to embed as a legacy attachment URL. Any
// other host is rejected. Prevents the public form from being used to seed
// arbitrary external links into the order_attachments table.
const LEGACY_URL_HOST_ALLOWLIST = (process.env.QUOTE_LEGACY_URL_HOSTS ?? "")
  .split(",")
  .map(s => s.trim().toLowerCase())
  .filter(Boolean);

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsFor(req) });
}

function extractField(text: string, ...fieldNames: string[]): string {
  for (const fieldName of fieldNames) {
    const regexNewline = new RegExp(`${fieldName}\\s*:\\s*([^\\n\\r]+)`, "i");
    const matchNewline = text.match(regexNewline);
    if (matchNewline) {
      const value = matchNewline[1].trim();
      const nextField = value.match(/^(.*?)\s+(?:Phone|Email|Address|Name|More Details|Cabinet|Door|Color)\s*:/i);
      return (nextField ? nextField[1].trim() : value).slice(0, MAX_FIELD_LEN);
    }
  }
  return "";
}

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/td>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#\d+;/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// (2026-10-20) sanitizeFileName is gone: unused, and obsolete -- a stored
// file's path is `${orderId}/${Date.now()}-${uuid}.${ext}`, so the customer's
// file name never reaches storage; it is kept, cleaned, only as the name shown.

function isAllowedLegacyUrl(url: string): boolean {
  if (LEGACY_URL_HOST_ALLOWLIST.length === 0) return false;
  let parsed: URL;
  try { parsed = new URL(url); } catch { return false; }
  if (parsed.protocol !== "https:") return false;
  return LEGACY_URL_HOST_ALLOWLIST.includes(parsed.hostname.toLowerCase());
}

const TRY_AGAIN = { error: "try_again", message: "This is taking longer than it should. Please try again in a moment." };

/**
 * The whole handler, under a catch that still answers with CORS (2026-11-04,
 * feature 12; SESSION-HANDOFF-2026-11-03.md §7.3, lib/publicForms): the answer
 * comes once the order is SAVED, inside one budget well under the gateway's
 * 30 s, and the files follow it. New answers, which the website's form already
 * handles (their note of 2026-11-04): 503 try_again -- the save ran too long,
 * and the form retries once with the same submission_id; and the 201 says
 * `attachments_received`, since what is saved is only known after it.
 */
export async function POST(req: NextRequest) {
  try {
    return await handleQuote(req);
  } catch (e) {
    console.error(`[quote-form] unexpected: ${(e as Error)?.message ?? String(e)}`);
    return NextResponse.json({ error: "server_error", message: "We could not record your request. Please try again, or call us." },
      { status: 500, headers: corsFor(req) });
  }
}

async function handleQuote(req: NextRequest): Promise<NextResponse> {
  // Per-request, because the allowed origin is echoed back.
  const CORS = corsFor(req);
  // ⚠ ONE BUDGET FOR EVERYTHING BEFORE THE ANSWER (feature 12).
  const budget = requestBudget(20_000);

  // ── Rate limit by IP (this is a public, unauthenticated endpoint) ─────────
  // Capped (feature 12): an Upstash that does not answer in time lets the
  // request through; Turnstile, below, is the control.
  const allowed = await budget.within(checkRateLimit(req, 10, 60_000, "quote-form"), 4_000);
  if (allowed === false) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: { ...CORS, "Retry-After": "60" } }
    );
  }

  // ── Pre-emptive size check on the raw request ──────────────────────────────
  const declaredLen = Number(req.headers.get("content-length") ?? 0);
  if (declaredLen > MAX_TOTAL_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "Payload too large" },
      { status: 413, headers: CORS }
    );
  }

  let body: Record<string, string> = {};
  const incomingFiles: File[] = [];

  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const raw = await req.text();
      if (raw.length > MAX_BODY_LEN) {
        return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: CORS });
      }
      const cleaned = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ");
      body = JSON.parse(cleaned);
    } else if (contentType.includes("form")) {
      const fd = await req.formData();
      let totalBytes = 0;
      fd.forEach((v, k) => {
        if (v instanceof File) {
          if (v.size > 0) {
            incomingFiles.push(v);
            totalBytes += v.size;
          }
        } else {
          // Per-field length cap to prevent megabyte-strings DoS
          body[k] = String(v).slice(0, MAX_FIELD_LEN);
        }
      });
      if (incomingFiles.length > MAX_FILES) {
        return NextResponse.json(
          { error: `Too many files (max ${MAX_FILES})` },
          { status: 413, headers: CORS }
        );
      }
      if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: "Total upload size exceeds limit" },
          { status: 413, headers: CORS }
        );
      }
    } else {
      const raw = await req.text();
      if (raw.length > MAX_BODY_LEN) {
        return NextResponse.json({ error: "Payload too large" }, { status: 413, headers: CORS });
      }
      try {
        const cleaned = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ");
        body = JSON.parse(cleaned);
      } catch {
        body = { notes: raw };
      }
    }
  } catch {
    return NextResponse.json({ error: "Could not parse body" }, { status: 400, headers: CORS });
  }

 // ── Honeypot check ────────────────────────────────────────────────────────
  // The public form has a hidden "website" field. Real humans never see it
  // (CSS hides it off-screen). Bots scrape the HTML and dutifully fill it in.
  // If it has any value, drop the submission silently — fake success so the
  // bot thinks it worked and doesn't retry. Don't write to the DB.
  if (body.website && body.website.trim() !== "") {
    return NextResponse.json(
      { ok: true, order_id: `QUO-${Date.now()}` },
      { status: 201, headers: CORS }
    );
  }

  // A human cannot fill this form in under two seconds. Same treatment
  // as the honeypot: fake success, no database write, so the bot does
  // not retry with a slower script.
  //
  // FRICTION, NOT A CONTROL. elapsed_ms is client-supplied and trivially
  // forged -- it raises the cost of a naive bot and nothing more. It is
  // a no-op until the form starts sending the field, which is
  // deliberate: absent means skip, so this can land before the
  // storefront changes.
  const elapsedRaw = body.elapsed_ms;
  if (elapsedRaw !== undefined && elapsedRaw !== null) {
    const elapsed = Number(elapsedRaw);
    if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 2000) {
      return NextResponse.json(
        { ok: true, order_id: `QUO-${Date.now()}` },
        { status: 201, headers: CORS },
      );
    }
  }

  // ── Optional shared-secret check (constant-time) ──────────────────────────
  const secret = process.env.QUOTE_WEBHOOK_SECRET;
  if (secret) {
    const provided = body.secret ?? "";
    // constant-time compare to avoid timing side channel
    const a = Buffer.from(provided);
    const b = Buffer.from(secret);
    let equal = false;
    if (a.length === b.length) {
      try { equal = crypto.timingSafeEqual(a, b); } catch { equal = false; }
    }
    if (!equal) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: CORS });
    }
  }

  // ── Cloudflare Turnstile ──────────────────────────────────────────────────
  //
  // ⚠ THIS IS THE CONTROL; `secret` above is a speed bump. That value sits in
  // JavaScript on a public page, so it authenticates nobody -- the website team
  // said so on 2026-09-24 and they were right. A Turnstile token is single-use,
  // short-lived and bound to the site key, so a scripted sender cannot replay
  // one.
  //
  // ⚠ FAIL CLOSED, DELIBERATELY. The check above is written `if (secret)`, and
  // QUOTE_WEBHOOK_SECRET sat EMPTY in production, so it verified nothing for
  // weeks and nobody could see that from outside. A missing key here REFUSES
  // submissions rather than waving them through.
  //
  // Verified BEFORE any validation, any upload and any row: a submission that
  // cannot prove itself never touches storage or the database.
  // (2026-10-01) The check itself is lib/turnstile now, shared with the claims
  // endpoint: the same answers, word for word, and the same log lines.
  const turnstile = await budget.within(verifyTurnstile({
    secret: process.env.TURNSTILE_SECRET_KEY,
    secretName: "TURNSTILE_SECRET_KEY",
    token: body["cf-turnstile-response"],
    req,
    label: "quote-form",
  }), 9_000);
  if (turnstile === TIMED_OUT) {
    return NextResponse.json({ error: "turnstile_unavailable", message: "Verification is unavailable. Please try again shortly." }, { status: 503, headers: CORS });
  }
  if (!turnstile.ok) {
    return NextResponse.json(turnstile.body, { status: turnstile.status, headers: CORS });
  }

  // Belt-and-braces per-file checks, plus type validation.
  //
  // The type is taken from the file's OWN BYTES, never from file.type --
  // that is the browser's claim, and this endpoint is anonymous. An SVG or
  // HTML file with an embedded script, uploaded with a chosen MIME, would
  // otherwise execute when a staff member opened it via a signed URL.
  const sniffedTypes = new Map<File, string>();
  for (const file of incomingFiles) {
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        // The limit from the constant, not typed out: this said "max 20 MB"
        // for eleven days after the limit became 10 (fixed 2026-10-05).
        { error: `File "${file.name}" is too large (max ${MAX_FILE_BYTES / (1024 * 1024)} MB)` },
        { status: 413, headers: CORS },
      );
    }
    const head = new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer());
    const mime = sniffMagicBytes(head);
    if (!mime || !PUBLIC_UPLOAD_TYPES.has(mime)) {
      return NextResponse.json(
        {
          error: `"${cleanInput(file.name)}" is not an accepted file type.`
            + ` Please attach ${PUBLIC_UPLOAD_LABEL}.`,
        },
        { status: 415, headers: CORS },
      );
    }
    sniffedTypes.set(file, mime);
  }

  const rawBody = body.notes || body.html || body.text || "";
  const fullText = rawBody.includes("<") ? stripHtml(rawBody) : rawBody;

  let plainText = fullText.slice(0, MAX_BODY_LEN);
  const moreInfoMatch = fullText.match(/More information\s*([\s\S]+?)(?:If you have any questions|Click here to unsubscribe|$)/i);
  if (moreInfoMatch) {
    plainText = moreInfoMatch[1].trim().slice(0, MAX_BODY_LEN);
  }

  const extractedName    = extractField(plainText, "Name");
  const extractedEmail   = extractField(plainText, "Email");
  const extractedPhone   = extractField(plainText, "Phone");
  const extractedAddress = extractField(plainText, "Address");
  // (2026-10-20) Budget, door style and colour are not copied into locals any
  // more: nothing read them. What the customer chose is kept in
  // `quote_submission` below, as it arrived; the form asks no cabinet line.
  const extractedDetails = extractField(plainText, "More Details", "Details", "Additional Details", "Notes");

  // Trimmed and length-capped. NOT escaped: cleanInput only trims. Anything
  // templating these into HTML (the PDF export) must call escapeHtml at the
  // point of output -- see the note on cleanInput in lib/auth.ts.
  const name    = cleanInput((body.name    || extractedName    || "Quote Request").slice(0, MAX_FIELD_LEN));
  const email   = cleanInput((body.email   || extractedEmail   || "").slice(0, MAX_FIELD_LEN));
  const phone   = cleanInput((body.phone   || extractedPhone   || "").slice(0, MAX_FIELD_LEN));
  const address = cleanInput((body.address || extractedAddress || "").slice(0, MAX_FIELD_LEN));
  const today = new Date().toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "America/Phoenix",
  });
  const orderId = `QUO-${Date.now()}`;

  // Legacy attachment URL — only accept if it matches the allow-list. This
  // prevents the public endpoint from being used to store attacker-controlled
  // URLs that later get presented to authenticated staff.
  const legacyAttachmentUrlCandidate = body.attachment_url || (() => {
    const urlMatch = plainText.match(/https?:\/\/[^\s\n]+\.(?:pdf|png|jpg|jpeg|heic)/i);
    return urlMatch ? urlMatch[0] : "";
  })();
  const legacyAttachmentUrl =
    legacyAttachmentUrlCandidate && isAllowedLegacyUrl(legacyAttachmentUrlCandidate)
      ? legacyAttachmentUrlCandidate
      : "";

  // ⚠ THE CUSTOMER NOTE IS FOR THE CUSTOMER (2026-09-28). This built a prose
  // dump of the whole submission -- name, phone, address, the budget KEY, the
  // raw door_style array -- and wrote it into `notes`, the field the modal
  // labels "visible to the customer, written to the Shopify order", and the one
  // a designer writes their message in. Every quote job therefore arrived with
  // that field already full of the customer's own answers, badly formatted.
  //
  // Everything the prose held is in `quote_submission`, and the preferences
  // panel shows it in the words the customer read. What survives here is the
  // customer's own message and nothing else. The attachment line went too: the
  // files are in the Files tab, where they can actually be opened.
  const rawNotes = body.notes || "";
  const customerNotesFinal = cleanInput((rawNotes || extractedDetails || "").slice(0, MAX_BODY_LEN));
  const notes = customerNotesFinal;

  // ── The submission, kept as it arrived ────────────────────────────────────
  //
  // ⚠ THE CUSTOMER'S REQUEST IS NOT THE DESIGNER'S RECORD. Everything here is
  // what was ASKED FOR: stable keys with the words the customer actually read,
  // both multi-selects, the version and the file metadata. Written once, at
  // ingest; nothing in the OMS updates it afterwards. The designer's own
  // selections live in the ordinary columns.
  //
  // Until 2026-09-24 all of this was flattened into `notes`, so "Budget: 5k_10k"
  // was stored where the customer had read "$5,000 to $10,000", and project
  // type, home type, timeline and design assistance were dropped entirely.
  const jsonField = (raw: string | undefined): unknown => {
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return raw; }
  };
  const quoteSubmission = {
    form_version: body.form_version ?? null,
    submitted_at: new Date().toISOString(),
    customer: {
      first_name: cleanInput(body.first_name ?? ""),
      last_name: cleanInput(body.last_name ?? ""),
      email,
      phone,
    },
    project: {
      street: cleanInput(body.street ?? ""),
      city: cleanInput(body.city ?? ""),
      state: cleanInput(body.state ?? ""),
      zip: cleanInput(body.zip ?? ""),
      address,
    },
    choices: {
      project_type:      { key: body.project_type ?? null, label: body.project_type_label ?? null },
      home_type:         { key: body.home_type ?? null,    label: body.home_type_label ?? null },
      timeline:          { key: body.timeline ?? null,     label: body.timeline_label ?? null },
      budget:            { key: body.budget ?? null,       label: body.budget_label ?? null },
      design_assistance: body.design_assistance ?? null,
      door_style:        { keys: jsonField(body.door_style), labels: jsonField(body.door_style_label) },
      color:             { keys: jsonField(body.color),      labels: jsonField(body.color_label) },
      // Rooms Requested (2026-10-28, Garrett; the website team's contract in
      // oms-to-website-rooms-and-file-kinds-2026-10-28.md): the same shape as
      // door_style -- keys from kitchen, bathroom, pantry, laundry_room, other,
      // and their labels. Absent until the form sends it.
      rooms:             { keys: jsonField(body.rooms),      labels: jsonField(body.rooms_label) },
    },
    text: {
      finish_notes: cleanInput((body.finish_notes ?? "").slice(0, MAX_BODY_LEN)),
      notes: customerNotesFinal,
    },
    files_meta: jsonField(body.files_meta),
    elapsed_ms: body.elapsed_ms ?? null,
  };

  // ⚠ A RETRY IS THE SAME REQUEST. The form mints submission_id on page load and
  // keeps it across retries of one attempt, so a send that failed AFTER the row
  // was written must not open a second job. The partial unique index makes that
  // hold even if two retries arrive together.
  const submissionId = cleanInput(body.submission_id ?? "").slice(0, 100) || null;
  // Capped (feature 12); a lookup that runs out of time is not an answer, and
  // the unique index still decides at the insert.
  const existingOrder = async (): Promise<string | null> => {
    if (!submissionId) return null;
    const found = await budget.within(
      supabase.from("orders").select("id").eq("submission_id", submissionId).maybeSingle(), 5_000);
    return found === TIMED_OUT ? null : ((found.data as { id?: string } | null)?.id ?? null);
  };
  const already = await existingOrder();
  if (already) {
    return NextResponse.json(
      { ok: true, order_id: already, duplicate: true },
      { status: 201, headers: CORS },
    );
  }

  // ⚠ THE FILES FOLLOW THE ANSWER (feature 12), started the moment the order
  // lands -- even if that is after this request has stopped waiting for it.
  const saving = Promise.resolve(supabase.from("orders").insert({
    id: orderId,
    // A quote request IS a custom order at stage New -- the same thing a
    // staff member creates by hand on /custom, arriving through a different
    // door. It lands in Alternate Orders -> Custom Orders rather than the
    // standard New queue.
    //
    // Custom orders do NOT sync to Shopify, which is correct here: this
    // order has no Shopify counterpart to sync to.
    type: "custom",
    name,
    source: "Manual",
    detail: "Custom quote request",
    stage: "New",
    member: "",
    date: today,
    sku: "—",
    notes,
    archived: false,
    // ⚠ NOT door_style / color. Those columns are the DESIGNER'S selection, made
    // after talking to the customer. The form sends PREFERENCES -- on the first
    // real submission, two door styles and four colours -- and writing a JSON
    // array into a single-value column made a wish look like a decision. The
    // preferences live in quote_submission and are shown as their own panel;
    // these columns stay empty until a designer fills them.
    quote_submission: quoteSubmission,
    submission_id: submissionId,
    sku_items: [],
    vendor: "",
    ship_to: address,
    customer_phone: phone,
    customer_email: email,
    delivery_method: "",
    // ⚠ QUEUED FOR HELP SCOUT BY THIS SAME INSERT (2026-11-24, item 7a;
    // lib/quoteHelpScout): no moment where a saved request is not queued. Its
    // lease is HELD until the files are stored (settleQuote), so the retry job
    // cannot send it first; a restart before then, and the lease expires in
    // ten minutes. Help Scout cannot make a customer conversation without an
    // email, so a request with none is `skipped`, and the job says why.
    helpscout_state: email ? "pending" : "skipped",
    helpscout_last_error: email ? null : "the request has no email address",
    helpscout_leased_at: email ? new Date().toISOString() : null,
  }));

  const filesToSave = incomingFiles.map((file) => ({ file, mime: sniffedTypes.get(file) ?? "application/octet-stream" }));
  saving.then(({ error }) => {
    if (!error) afterAnswer(`quote-form ${orderId}`, () => settleQuote(orderId, today, filesToSave, legacyAttachmentUrl));
  }, () => {});

  const result = await budget.within(saving, 8_000);
  if (result === TIMED_OUT) return NextResponse.json(TRY_AGAIN, { status: 503, headers: CORS });
  const { error } = result as { error: { code?: string; message: string } | null };
  if (error) {
    // ⚠ A RACE (feature 12). The unique index on submission_id lets one save;
    // the others answer as the duplicate they are. A 23505 with NO such order
    // is the id itself -- QUO-<millisecond> -- shared with someone else's
    // submission: retried, it gets a new one.
    if (error.code === "23505") {
      const winner = await existingOrder();
      return winner
        ? NextResponse.json({ ok: true, order_id: winner, duplicate: true }, { status: 201, headers: CORS })
        : NextResponse.json(TRY_AGAIN, { status: 503, headers: CORS });
    }
    return NextResponse.json({ error: error.message }, { status: 500, headers: CORS });
  }

  return NextResponse.json(
    {
      ok: true,
      order_id: orderId,
      // What arrived; what is SAVED is known only after the answer (feature 12),
      // and the order's trail says if a file could not be.
      attachments_received: incomingFiles.length,
    },
    { status: 201, headers: CORS },
  );
}

/**
 * After the answer (feature 12): the trail's first line, the files -- all at
 * once, each upload retried -- and the legacy URL. A file that cannot be saved
 * after every attempt is named on the order's trail, as before; staff ask the
 * customer for it. The group is found once, after the uploads, and only if a
 * file was saved, as before. Then (2026-11-24, item 7a) the hold on Help Scout
 * released and the request sent on, as a claim is (settleClaim).
 */
async function settleQuote(
  orderId: string,
  today: string,
  files: { file: File; mime: string }[],
  legacyAttachmentUrl: string,
): Promise<void> {
  await supabase.from("order_activity").insert({
    order_id: orderId,
    text: "Quote request received from website form",
    time: today,
  });

  // === Save uploaded files ===
  const uploads = await Promise.all(files.map(async ({ file, mime }) => {
    // ⚠ GENERATED, NOT THE SENDER'S NAME. The original is kept as the label in
    // file_name, where it is data. In the path it would be an instruction, and
    // this endpoint is anonymous.
    // Exact since 2026-10-05: PUBLIC_UPLOAD_TYPES is JPEG, PNG and PDF, so the
    // last branch is a PDF. (While GIF, WEBP and HEIC were accepted, they were
    // stored under a .pdf name too.)
    const ext = mime === "image/jpeg" ? "jpg" : mime === "image/png" ? "png" : "pdf";
    const filePath = `${orderId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    // ⚠ METADATA OUT BEFORE IT IS STORED. A phone photo of a kitchen carries the
    // GPS of the house it is in. See lib/stripExif.
    const bytes = stripImageMetadata(await file.arrayBuffer(), mime);
    // The sniffed type, never file.type. Validated before the answer.
    const { error, attempts } = await uploadWithRetry(STORAGE_BUCKET, filePath, bytes, mime, { attempts: 3 });
    return { file, mime, filePath, error, attempts };
  }));

  let customerGroup: number | null | undefined;
  for (const { file, mime, filePath, error: uploadError, attempts } of uploads) {
    if (uploadError) {
      await supabase.from("order_activity").insert({
        order_id: orderId,
        text: `⚠️ Failed to save attachment "${cleanInput(file.name)}": ${cleanInput(uploadError)}${attempts > 1 ? ` (after ${attempts} attempts)` : ""}`,
        time: today,
      });
      continue;
    }

    // ⚠ INTO "Customer uploads" (2026-10-27, item 8 step 5), found by role.
    // No group, no row: treated as a failed save -- warned, and skipped.
    customerGroup ??= await fileGroupForRole(orderId, "customer_uploads");
    const { error: dbError } = customerGroup === null
      ? { error: { message: "no \u201cCustomer uploads\u201d group" } }
      : await supabase.from("order_attachments").insert({
      group_id: customerGroup,
      order_id: orderId,
      file_name: cleanInput(file.name),
      file_path: filePath,
      file_size: file.size,
      file_type: mime,
      uploaded_by: "Customer (form submission)",
      // ⚠ THE CUSTOMER PUT THIS HERE, NOT THE TEAM (2026-09-28). The Files tab
      // splits on this value, and it was not set at all before -- so a photo
      // that came with the request sat among the designer's drawings, packing
      // slips and delivery receipts with nothing to tell them apart.
      kind: "customer_upload",
    });

    if (dbError) {
      // ⚠ THE FILE GOES WITH ITS FAILED ROW (2026-10-13). It was left in
      // storage with nothing pointing at it -- the leak the handoff named.
      await supabase.storage.from(STORAGE_BUCKET).remove([filePath]).then(() => {}, () => {});
      await supabase.from("order_activity").insert({
        order_id: orderId,
        text: `⚠️ File "${cleanInput(file.name)}" could not be saved: ${cleanInput(dbError.message)}`,
        time: today,
      });
    }
  }

  // === Legacy URL-only path (allow-listed hosts only) ===
  if (legacyAttachmentUrl && files.length === 0) {
    const fileName = legacyAttachmentUrl.split("/").pop()?.split("?")[0] || "Customer Attachment";
    customerGroup ??= await fileGroupForRole(orderId, "customer_uploads");
    if (customerGroup !== null) await supabase.from("order_attachments").insert({
      group_id: customerGroup,
      order_id: orderId,
      file_name: cleanInput(fileName),
      file_path: legacyAttachmentUrl,
      file_size: 0,
      file_type: legacyAttachmentUrl.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/jpeg",
      uploaded_by: "Customer (form submission, legacy URL)",
      kind: "customer_upload",
    });
  }

  // === Then Help Scout (2026-11-24, item 7a) ===
  // Only a `pending` job carries the hold: a `skipped` one (no email) is left
  // as it is, and pushQuotes leases only what is pending.
  const { error: releaseError } = await supabase.from("orders")
    .update({ helpscout_leased_at: null }).eq("id", orderId).eq("helpscout_state", "pending");
  if (releaseError) console.error(`[quote-form] ${orderId}: the Help Scout hold not released (${releaseError.message}); the retry job sends it within 25 minutes`);
  await pushQuotes({ id: orderId });
}
