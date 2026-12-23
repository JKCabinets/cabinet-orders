"use client";

/**
 * Send estimate -- the Review (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 5; the mockup's page 12): To, Cc,
 * Subject, From, the email as the customer will read it, the PDF (name, view,
 * pages, View PDF), the sending details, and where it goes -- then Send.
 *
 *   - In the custom quote's conversation, To is its customer and the Subject
 *     its own; a new conversation's are typed here (the Subject keeps the
 *     estimate's number).
 *   - From: the Help Scout user with your OMS email; none matched, it says so
 *     and nothing is sent until one is chosen. The From name is the inbox's
 *     ("JK Cabinets 2 You"); the card signs with your name and title, and Help
 *     Scout adds the company's phone and hours.
 *   - ⚠ The email carries no estimate (1d, §6.36 point 3): no attachment, no
 *     amount. The PDF is made and kept; the customer has it on their page.
 *   - Sending: a draft is frozen and its PDF kept, exactly as Mark as sent; then
 *     Help Scout is asked. Not emailed: the estimate says so with Retry.
 *   - ⚠ Send is never greyed for something missing (§6.43 point 3): pressed, it says
 *     what.
 */
import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, FileText, Send } from "lucide-react";
import { PILL, PILL_MAIN } from "@/components/pill";
import { FIELD, LABEL, Modal } from "./ui";

type Review = {
  ref: string; path: string; number: number; revision: number; draft: boolean; version: number; held: string | null;
  where: { kind: "conversation"; id: number; number: number; url: string | null; subject: string; status: string; customer_email: string; to_hide: number }
    | { kind: "new"; note: string | null } | { kind: "pending"; message: string } | { kind: "no_job" };
  to: string; to_fixed: boolean; subject: string; subject_fixed: boolean; first_name: string;
  from: { name: string; title: string; email: string; hs_user: { id: number; name: string; email: string } | null; users: { id: number; name: string; email: string }[] };
  from_name: string; email_html: string; pdf: { name: string; url: string; kept: boolean; view: string; pages: number | null };
  details: { prepared_by: string; valid_through: string; view: string; total_label: string; total: string };
};
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export type SendResult = { state: "sent" | "pending" | "stopped"; error: string | null; send_id: number; froze: boolean };

/**
 * `path`: the revision's address, naming it (1d) -- the Original's Review is never a later draft's. `onClose(true)`: the
 * server refused the send (someone accepted or sent another revision after this opened), so the page behind reads it again.
 */
export function SendDialog({ refText, path, onClose, onDone }: { refText: string; path: string; onClose: (refused: boolean) => void; onDone: (r: SendResult) => void }) {
  const [rv, setRv] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState("");
  const [first, setFirst] = useState("");
  const [user, setUser] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(false);
  const close = () => onClose(refused);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch(`/api/estimates/${encodeURIComponent(path)}/send`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!live) return;
        if (!res.ok || !body?.ref) { setError(body?.message ?? `The review could not be made (${res.status}).`); return; }
        const r = body as Review;
        setRv(r); setTo(r.to); setSubject(r.subject); setFirst(r.first_name); setUser(r.from.hs_user?.id ?? null);
      } catch {
        if (live) setError("The review could not be made. Check your connection.");
      }
    })();
    return () => { live = false; };
  }, [path]);

  const ccList = cc.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  const badCc = ccList.some((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)) || ccList.length > 10;
  const badTo = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to.trim());
  const badSubject = !!rv && !rv.subject_fixed && (!subject.trim() || !subject.includes(rv.ref) || subject.length > 200);
  /** What is still missing, in words; null when it can go. */
  const missing = !rv ? "It is still getting ready." : rv.held ? `Not ready to send: ${rv.held}` : badTo ? "Add the customer's email address in To." : badCc ? "Cc takes up to 10 email addresses, separated by commas."
    : badSubject ? `Keep ${rv.ref} in the subject.` : user === null ? "Choose the Help Scout user it is from." : null;

  const send = async () => {
    if (!rv || missing) { setError(missing); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/estimates/${encodeURIComponent(rv.path)}/send`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: rv.revision, base_version: rv.version, to: to.trim(), cc: ccList, subject: subject.trim(), first_name: first.trim(), hs_user_id: user }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) { if (res.status === 409) setRefused(true); setError(body?.message ?? body?.error ?? `Not sent (${res.status}).`); return; }
      onDone(body as SendResult);
    } catch {
      setError("Not sent: the connection failed. Nothing was emailed; try again.");
    } finally { setBusy(false); }
  };

  const w = rv?.where;
  return (
    <Modal title={rv && !rv.draft ? "Send again" : "Send estimate"} kicker={refText} onClose={close} wide footer={
      <>
        {error && rv && <span className="flex-1 min-w-[220px] text-[13px]" style={{ color: "#e89090" }} role="alert" data-send-error>{error}</span>}
        <button type="button" className={PILL} onClick={close}>{refused ? "Close" : "Cancel"}</button>
        <button type="button" className={PILL_MAIN} disabled={!rv || busy} onClick={() => void send()} data-action="send">
          <Send className="w-3.5 h-3.5" />{busy ? "Sending…" : rv && !rv.draft ? "Send again" : "Send estimate"}
        </button>
      </>
    }>
      {!rv && !error && <p className="text-[13px] text-cream/65">Getting it ready…</p>}
      {error && !rv && <p className="text-[13px] mb-3" style={{ color: "#e89090" }} role="alert" data-send-error>{error}</p>}
      {rv && (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-5" data-send-review>
          <div className="flex flex-col gap-3 min-w-0">
            {rv.held && (
              <p className="text-[13px] flex items-start gap-2 rounded-lg border px-3 py-2" style={{ color: "#e8b56a", borderColor: "rgba(232,181,106,0.45)" }} data-held>
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />Not ready to send: {rv.held}</p>
            )}
            <div className="rounded-lg border border-white/12 px-3 py-2.5 text-[12.5px] text-cream/80" data-where={w?.kind}>
              <p className={LABEL}>Where it goes</p>
              {w?.kind === "conversation" && (
                <>
                  <p>A reply in the custom quote&rsquo;s Help Scout conversation #{w.number} (&ldquo;{w.subject}&rdquo;, {w.status}){w.url && <> · <a className="underline inline-flex items-center gap-1" href={w.url} target="_blank" rel="noreferrer">open<ExternalLink className="w-3 h-3" /></a></>}.</p>
                  <p className="text-cream/60 mt-1">Assigned to you and left Pending.{w.to_hide > 0 ? ` ${w.to_hide === 1 ? "The earlier email" : `The ${w.to_hide} earlier emails`} of this estimate there will be hidden from the history quoted to the customer.` : ""}</p>
                </>
              )}
              {w?.kind === "new" && <p>A new Help Scout conversation, saved on the custom quote; assigned to you and left Pending.{w.note ? ` ${w.note}` : ""}</p>}
              {w?.kind === "pending" && <p style={{ color: "#e8b56a" }}>{w.message}</p>}
              {w?.kind === "no_job" && <p style={{ color: "#e8b56a" }}>Link this estimate to a custom quote first.</p>}
            </div>
            <label><span className={LABEL}>To</span>
              <input className={`${FIELD} w-full`} value={to} disabled={rv.to_fixed} onChange={(e) => setTo(e.target.value)} aria-label="To" maxLength={320} />
              {rv.to_fixed && <span className="text-[11.5px] text-cream/55">The conversation&rsquo;s customer.</span>}
              {!rv.to_fixed && badTo && <span className="text-[11.5px]" style={{ color: "#e8b56a" }}>An email address.</span>}
            </label>
            <label><span className={LABEL}>Cc</span>
              <input className={`${FIELD} w-full`} value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Cc" placeholder="Optional — separate with commas" />
              {badCc && <span className="text-[11.5px]" style={{ color: "#e8b56a" }}>Up to 10 email addresses.</span>}
            </label>
            <label><span className={LABEL}>Subject</span>
              <input className={`${FIELD} w-full`} value={subject} disabled={rv.subject_fixed} onChange={(e) => setSubject(e.target.value)} aria-label="Subject" maxLength={200} />
              {rv.subject_fixed ? <span className="text-[11.5px] text-cream/55">The conversation keeps its own subject.</span>
                : badSubject && <span className="text-[11.5px]" style={{ color: "#e8b56a" }}>Keep {rv.ref} in the subject.</span>}
            </label>
            <div>
              <span className={LABEL}>From</span>
              <p className="text-[12.5px] text-cream/80 mb-1.5">{rv.from_name} (the inbox), signed {rv.from.name}{rv.from.title ? `, ${rv.from.title}` : ""}.</p>
              {!rv.from.hs_user && (
                <p className="text-[12.5px] mb-1.5 flex items-start gap-1.5" style={{ color: "#e8b56a" }} data-no-hs-user>
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />No Help Scout user has your OMS email{rv.from.email ? ` (${rv.from.email})` : ""}. Choose who it is from before sending.</p>
              )}
              <select className={`${FIELD} w-full`} value={user ?? ""} onChange={(e) => setUser(e.target.value ? Number(e.target.value) : null)} aria-label="Help Scout user it is from">
                <option value="">Choose a Help Scout user</option>
                {rv.from.users.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.email}</option>)}
              </select>
            </div>
            <label><span className={LABEL}>Greeting</span>
              <div className="flex items-center gap-1.5 text-[13px] text-cream/80">Hi <input className={`${FIELD} flex-1`} value={first} maxLength={60} onChange={(e) => setFirst(e.target.value)} aria-label="Greeting name" placeholder="there" />,</div>
            </label>
            <div className="text-[12.5px] text-cream/80 flex flex-wrap items-center gap-x-2 gap-y-1" data-pdf>
              <FileText className="w-4 h-4 text-cream/60" />
              <span>{rv.pdf.name} · {rv.pdf.view}{rv.pdf.pages ? ` · ${rv.pdf.pages} page${rv.pdf.pages > 1 ? "s" : ""}` : ""}</span>
              <a className="underline inline-flex items-center gap-1" href={rv.pdf.url} target="_blank" rel="noreferrer">View PDF<ExternalLink className="w-3 h-3" /></a>
              <span className="w-full text-cream/55">{rv.pdf.kept ? "Kept as it was sent; not attached." : "Made and kept when you send; not attached."} The customer views and downloads it on their estimate page.</span>
            </div>
            <div className="rounded-lg border border-white/12 px-3 py-2.5 text-[12.5px]" data-details>
              <p className={LABEL}>Sending details</p>
              {([["Prepared by", rv.details.prepared_by || "—"], ["Valid through", rv.details.valid_through], ["PDF format", rv.details.view], [rv.details.total_label, rv.details.total]] as const).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-0.5"><span className="text-cream/60">{k}</span><span className="text-cream text-right">{v}</span></div>
              ))}
            </div>
            <p className="text-[11.5px] text-cream/50">{rv.draft ? "Sending marks this revision sent and locks it, as Mark as sent does; Revise makes the next one." : "The same estimate goes again, with a new link; the revision does not change."} The email shows no amounts. Its button opens the customer&rsquo;s own estimate page; the link works for 90 days.</p>
          </div>
          <div className="min-w-0">
            <p className={LABEL}>The email</p>
            <div className="rounded-lg overflow-auto max-h-[68vh] border border-white/12" style={{ background: "#F0ECE4" }} data-email-preview
              // The OMS's own template, every value escaped on the server (lib/estimateEmail).
              dangerouslySetInnerHTML={{ __html: rv.email_html.replace(`Hi ${esc(rv.first_name.trim() || "there")},`, `Hi ${esc(first.trim() || "there")},`) }} />
          </div>
        </div>
      )}
    </Modal>
  );
}
