"use client";

/**
 * Submitted Website Preferences -- what the customer asked for on the quote
 * form, read-only (2026-10-28, item 8 step 4a; Garrett's mockup).
 *
 * THE MOCKUP'S THREE COLUMNS: chips for Preferred Door Styles, Preferred Colors
 * and Rooms Requested; Budget Range, Project Type and Timeline; the customer's
 * files and notes. VIEW FORM opens the WHOLE submission in place (Garrett):
 * contact, address, home type, design help, finish notes -- everything it
 * carried. Contact and address are on the details card already, so the summary
 * leaves them out; nothing is dropped, only folded.
 *
 * ⚠ ROOMS AND FILE KINDS COME FROM THE WEBSITE FORM, which sends them from
 * 2026-10-28's contract (docs: oms-to-website-rooms-and-file-kinds-2026-10-28.md):
 *   rooms / rooms_label        stored as choices.rooms, like door_style
 *   files_meta[].kind          "inspiration" | "layout"
 * Until it does, Rooms Requested is absent and the files are one "Files" list --
 * nothing is invented.
 *
 * A file chip OPENS THE FILE: the customer's uploads are on this job, filed in
 * "Customer uploads" with the name they were sent with. Matched by that name
 * from the same cached list the Files tab shows; one not found is plain text.
 *
 * Every shape is tolerated, as before: a null column, a string, no choices,
 * keys without labels (the key shows), numbers among labels, files_meta as text.
 * (2026-11-24, item 7a) The reading is lib/quoteSubmission's now, shared with
 * the Help Scout conversation; and the header says where the request is in
 * Help Scout -- the claims card's words.
 */
import { useState } from "react";
import { ClipboardList, FileText, Image as ImageIcon, File as FileIcon } from "lucide-react";
import type { Order } from "@/lib/data";
import { useAttachments, downloadAttachment } from "@/lib/attachments";
import { readQuoteSubmission, type SentFile } from "@/lib/quoteSubmission";

const LABEL = "text-[10px] uppercase tracking-[0.14em] text-cream/45 mb-1.5";
const CHIP = "px-2.5 py-0.5 rounded-full text-[11px] bg-white/5 border border-white/12 text-cream/80";

export function QuoteSubmissionPanel({ order }: { order: Order }) {
  // Hooks first: the panel may render nothing below.
  const list = useAttachments(order.id);
  const [full, setFull] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);

  const q = readQuoteSubmission(order.quote_submission);
  if (!q) return null;
  const {
    styles, colors, rooms, budget, projectType, homeType, timeline, wantsDesignHelp,
    notes, finishNotes, files, contactName, phone, email, address, submitted,
  } = q;
  const inspiration = files.filter((f) => f.kind === "inspiration");
  const layout = files.filter((f) => f.kind === "layout");
  const otherFiles = files.filter((f) => f.kind !== "inspiration" && f.kind !== "layout");
  const hs = order.helpscout_state ?? null;

  const submittedLabel = submitted
    ? new Date(submitted).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Phoenix" })
    : "";

  // The customer's own file on this job, by the name it was sent with.
  const uploaded = (list.files ?? []).filter((a) => a.kind === "customer_upload");
  const fileFor = (name: string) => uploaded.find((a) => a.file_name === name);
  async function open(name: string) {
    const a = fileFor(name);
    if (!a) return;
    setOpenError(null);
    const r = await downloadAttachment(a);
    if (!r.ok) setOpenError(`${name}: ${r.message}`);
  }

  const chips = (title: string, values: string[]) => values.length > 0 && (
    <div key={title}>
      <p className={LABEL}>{title}</p>
      <div className="flex flex-wrap gap-1.5">{values.map((v) => <span key={v} className={CHIP}>{v}</span>)}</div>
    </div>
  );
  const fact = (title: string, value: string) => value !== "" && (
    <div key={title}>
      <p className={LABEL}>{title}</p>
      <p className="text-[13px] text-cream/90">{value}</p>
    </div>
  );
  const fileChips = (title: string, list_: SentFile[]) => list_.length > 0 && (
    <div key={title}>
      <p className={LABEL}>{title}</p>
      <div className="flex flex-col gap-1.5">
        {list_.map((f) => {
          const found = !!fileFor(f.name);
          const Icon = /\.(png|jpe?g|gif|webp|heic)$/i.test(f.name) ? ImageIcon : /\.pdf$/i.test(f.name) ? FileText : FileIcon;
          return found ? (
            <button key={f.name} onClick={() => void open(f.name)} title={`Open ${f.name}`}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all hover:brightness-125 min-w-0"
              style={{ background: "rgba(255,255,255,0.04)", border: "0.5px solid rgba(255,255,255,0.12)" }}>
              <Icon className="w-3.5 h-3.5 flex-shrink-0 text-cream/60" />
              <span className="text-[11px] text-cream/85 truncate">{f.name}</span>
            </button>
          ) : (
            <span key={f.name} title="Not among this job's files" className="flex items-center gap-2 px-2.5 py-1.5 min-w-0">
              <Icon className="w-3.5 h-3.5 flex-shrink-0 text-cream/35" />
              <span className="text-[11px] text-cream/55 truncate">{f.name}</span>
            </span>
          );
        })}
      </div>
    </div>
  );

  const nothing = !styles.length && !colors.length && !rooms.length && !budget && !projectType && !timeline && !files.length && !notes;

  // The whole submission, for View Form.
  const row = (label: string, value: string) => value !== "" && (
    <div key={label} className="flex items-baseline justify-between gap-3">
      <span className="text-[10px] uppercase tracking-wider text-cream/40">{label}</span>
      <span className="text-[11px] text-cream/80 text-right min-w-0 break-words">{value}</span>
    </div>
  );

  return (
    <div className="glass-sage rounded-panel px-4 py-3.5">
      <div className="flex items-start gap-2.5">
        <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: "rgba(184,130,106,0.14)", border: "0.5px solid rgba(184,130,106,0.40)" }}>
          <ClipboardList className="w-4 h-4" style={{ color: "#d9a888" }} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] text-cream/90">Submitted Website Preferences</p>
          <p className="text-[11px] text-cream/50">
            Information collected from the customer’s website form submission{submittedLabel ? `, ${submittedLabel}` : ""}.
          </p>
          {/* Where the request is in Help Scout (2026-11-24, item 7a), in the
              claims card's words. Nothing for a job saved before it. */}
          {hs === "sent" && order.helpscout_last_error && (
            <p className="text-[11px] mt-1" style={{ color: "#d4922a" }}>In Help Scout, but: {order.helpscout_last_error}</p>
          )}
          {hs === "pending" && (
            <p className="text-[11px] mt-1" style={{ color: order.helpscout_last_error ? "#d4922a" : "rgba(232,227,218,0.45)" }}>
              {order.helpscout_last_error
                ? `Not in Help Scout yet (tried ${order.helpscout_attempts ?? 0} times): ${order.helpscout_last_error}`
                : "On its way to Help Scout."}
            </p>
          )}
          {hs === "skipped" && (
            <p className="text-[11px] mt-1" style={{ color: "#d4922a" }}>Not sent to Help Scout: {order.helpscout_last_error || "no reason recorded"}.</p>
          )}
        </div>
        {hs === "sent" && (
          <a href={order.helpscout_url || `https://secure.helpscout.net/conversation/${order.helpscout_conversation_id}`}
            target="_blank" rel="noopener noreferrer"
            className="text-[10px] uppercase tracking-wider px-3 py-1 rounded-full transition-all flex-shrink-0 bg-white/5 border border-cream/20 text-cream/75 hover:bg-white/10 hover:text-cream">
            In Help Scout
          </a>
        )}
        <button onClick={() => setFull((v) => !v)} aria-expanded={full}
          className="text-[10px] uppercase tracking-wider px-3 py-1 rounded-full transition-all flex-shrink-0 bg-white/5 border border-cream/20 text-cream/75 hover:bg-white/10 hover:text-cream">
          {full ? "Hide form" : "View Form"}
        </button>
      </div>

      {nothing ? (
        <p className="mt-3 text-[11px] text-cream/40">This submission carried no preferences — it may predate the current form.</p>
      ) : (
        <div className="mt-3.5 grid grid-cols-1 md:grid-cols-3 gap-x-5 gap-y-3">
          <div className="flex flex-col gap-3 min-w-0">
            {chips("Preferred Door Styles", styles)}
            {chips("Preferred Colors", colors)}
            {chips("Rooms Requested", rooms)}
          </div>
          <div className="flex flex-col gap-3 min-w-0">
            {fact("Budget Range", budget)}
            {fact("Project Type", projectType)}
            {fact("Timeline", timeline)}
          </div>
          <div className="flex flex-col gap-3 min-w-0">
            {fileChips("Inspiration Files", inspiration)}
            {fileChips("Layout Files", layout)}
            {fileChips(inspiration.length || layout.length ? "Other Files" : "Files", otherFiles)}
            {notes && (
              <div>
                <p className={LABEL}>Customer Notes</p>
                <p className="text-[12px] text-cream/80 italic whitespace-pre-wrap">“{notes}”</p>
              </div>
            )}
          </div>
        </div>
      )}
      {openError && <p role="alert" className="mt-2 text-[11px] text-red-400">{openError}</p>}

      {full && (
        <div role="region" aria-label="The full submission" className="mt-3.5 rounded-lg px-3 py-3 space-y-3"
          style={{ background: "rgba(255,255,255,0.025)", border: "0.5px solid rgba(255,255,255,0.10)" }}>
          {(contactName || phone || email) && (
            <div className="space-y-1">
              <p className={LABEL}>Contact</p>
              {contactName && <p className="text-[12px] text-cream/85">{contactName}</p>}
              {row("Phone", phone)}
              {row("Email", email)}
            </div>
          )}
          {(address || budget || projectType || homeType || timeline || wantsDesignHelp) && (
            <div className="space-y-1">
              <p className={LABEL}>Project</p>
              {address && <p className="text-[12px] text-cream/85">{address}</p>}
              {row("Budget", budget)}
              {row("Project type", projectType)}
              {row("Home type", homeType)}
              {row("Timeline", timeline)}
              {wantsDesignHelp && <p className="text-[11px]" style={{ color: "#b8d0bd" }}>Asked for design assistance</p>}
            </div>
          )}
          {(styles.length > 0 || colors.length > 0 || rooms.length > 0 || finishNotes) && (
            <div className="space-y-2">
              <p className={LABEL}>Style and finish</p>
              {chips("Door styles", styles)}
              {chips("Colors", colors)}
              {chips("Rooms", rooms)}
              {finishNotes && (
                <div>
                  <p className={LABEL}>Finish notes</p>
                  <p className="text-[11px] text-cream/75 whitespace-pre-wrap">{finishNotes}</p>
                </div>
              )}
            </div>
          )}
          {(files.length > 0 || notes) && (
            <div className="space-y-1.5">
              <p className={LABEL}>Files and notes</p>
              {files.map((f) => (
                <p key={f.name} className="text-[11px] text-cream/70 truncate" title={f.name}>
                  {f.name}{f.kind ? ` · ${f.kind}` : ""}
                </p>
              ))}
              {notes && <p className="text-[11px] text-cream/75 whitespace-pre-wrap">{notes}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
