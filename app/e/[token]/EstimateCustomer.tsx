"use client";

/**
 * The customer's estimate page, in the browser (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 6). The light look of the email and
 * the PDF: paper ground, the brand's green, Cormorant and DM Sans. Mobile first.
 *
 *   Accept    their name typed and "I accept JK-EST-1042-R1 for $16,605.60"
 *             ticked; measurements, the contract and payment are handled
 *             separately, and the page says so.
 *   Ask       a question or a change request (an expired or declined estimate:
 *             a request for updated pricing) -- it reaches the team's inbox.
 *   Viewed    counted once the page has been visible for three seconds.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ESTIMATE_LOGO } from "@/lib/estimateLogo";

export type CustomerView = {
  token: string; ref: string; linkRef: string; revision: number; superseded: boolean;
  state: "open" | "accepted" | "expired" | "declined"; changesRequested: boolean;
  acceptedName: string | null; decidedOn: string | null;
  name: string; total: string; totalLabel: string; validThrough: string; hasPdf: boolean;
};

const GREEN = "#3A4239", SAGE = "#576257", INK = "#1A1A18", BODY = "#4A4F48", MUTED = "#6B6F69";
const SERIF = { fontFamily: "var(--font-serif), 'Cormorant Garamond', Georgia, serif" };
const CARD = "bg-[#FBFAF7] rounded-[10px] border border-[#E4DDD2]";
const FIELD = "w-full rounded-[8px] border border-[#CFC7BB] bg-white px-3 py-2.5 text-[15px] text-[#1A1A18] outline-none focus:border-[#576257] focus:ring-2 focus:ring-[#576257]/20";
const BUTTON = "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[13px] tracking-[0.18em] uppercase disabled:opacity-50";

function Logo() {
  return (
    <svg viewBox={ESTIMATE_LOGO.viewBox} width="44" height="64" role="img" aria-label="JK Cabinets 2 You">
      {ESTIMATE_LOGO.items.map((it, i) => <g key={i} transform={it.t}><path d={it.d} fill={it.f} /></g>)}
    </svg>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen px-4 py-6 sm:py-10" style={{ color: INK }}>
      <div className="mx-auto w-full max-w-[560px] flex flex-col gap-4">
        <header className="flex items-center gap-3 px-1">
          <Logo />
          <span className="text-[12px] tracking-[0.2em] uppercase" style={{ color: GREEN }}>JK Cabinets 2 You</span>
        </header>
        {children}
        <footer className="px-1 pt-2 text-[12.5px] leading-relaxed" style={{ color: MUTED }}>
          <p>Questions? Reply to the email we sent you, or write to <a className="underline" href="mailto:info@jkcabinets2you.com">info@jkcabinets2you.com</a>.</p>
          <p className="mt-1">This is an estimate, not a contract or purchase order.</p>
        </footer>
      </div>
    </main>
  );
}

export function Unavailable() {
  return (
    <Frame>
      <section className={`${CARD} p-6`}>
        <h1 className="text-[30px] leading-tight mb-2" style={SERIF}>This estimate is not available</h1>
        <p className="text-[15px] leading-relaxed" style={{ color: BODY }}>The link may be out of date, or the estimate has been withdrawn. Please reply to our email or contact us, and we&rsquo;ll send you the current one.</p>
      </section>
    </Frame>
  );
}

async function post(token: string, body: Record<string, unknown>): Promise<{ ok: boolean; message?: string; error?: string }> {
  try {
    const res = await fetch(`/api/public/estimate/${encodeURIComponent(token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), referrerPolicy: "no-referrer",
    });
    const b = await res.json().catch(() => null);
    return res.ok ? { ok: true } : { ok: false, message: b?.message ?? "That did not go through. Please try again.", error: b?.error };
  } catch {
    return { ok: false, message: "That did not go through: check your connection and try again." };
  }
}

export function EstimateCustomer({ v }: { v: CustomerView }) {
  const router = useRouter();
  const [form, setForm] = useState<"none" | "accept" | "ask">("none");
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [kind, setKind] = useState<"question" | "changes" | "pricing">(v.state === "open" ? "question" : "pricing");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const beacon = useRef(false);

  // ⚠ VIEWED: counted once the page has been visible for three seconds -- a link scanner never shows it.
  useEffect(() => {
    let shown = 0, since = document.visibilityState === "visible" ? Date.now() : 0;
    const tick = () => {
      if (beacon.current) return;
      const total = shown + (since ? Date.now() - since : 0);
      if (total >= 3000) { beacon.current = true; void post(v.token, { action: "view", visible_ms: total }); }
    };
    const onVis = () => {
      if (document.visibilityState === "visible") since = Date.now();
      else if (since) { shown += Date.now() - since; since = 0; }
    };
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(tick, 500);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [v.token]);

  useEffect(() => { if (window.location.hash === "#ask") setForm("ask"); }, []);

  const accept = async () => {
    setBusy(true); setError(null);
    const r = await post(v.token, { action: "accept", revision: v.revision, name, confirm });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? null); if (r.error === "superseded" || r.error === "expired" || r.error === "declined") router.refresh(); return; }
    setForm("none");
    router.refresh();
  };
  const ask = async () => {
    // An expired or declined estimate takes a request for updated pricing only.
    const k = v.state === "open" ? kind : "pricing";
    setBusy(true); setError(null);
    const r = await post(v.token, { action: "message", revision: v.revision, kind: k, name, message });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? null); return; }
    setSent(k === "changes" ? "Thank you: your change request is with our team. We\u2019ll send you an updated estimate."
      : k === "pricing" ? "Thank you: we\u2019ll send you updated pricing."
      : "Thank you: your question is with our team. We\u2019ll reply by email.");
    setMessage(""); setForm("none");
    router.refresh();
  };

  const open = v.state === "open";
  const acceptLine = `I accept ${v.ref} for ${v.total}`;
  return (
    <Frame>
      {v.superseded && (
        <div className="rounded-[10px] px-4 py-3 text-[14px] leading-relaxed bg-[#E6EAE2] border border-[#A7AFA6]" style={{ color: GREEN }} data-banner="superseded">
          This estimate was updated. You&rsquo;re viewing <strong>{v.ref}</strong>, which replaces {v.linkRef}.
        </div>
      )}
      <section className={`${CARD} p-5 sm:p-7`} data-estimate={v.ref}>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[11px] tracking-[0.24em] uppercase whitespace-nowrap" style={{ color: GREEN }}>Estimate {v.ref}</span>
          <span className="flex-1 border-t border-[#A7AFA6]" />
        </div>
        <h1 className="text-[34px] sm:text-[38px] leading-[1.1] mb-1" style={SERIF}>Your cabinet estimate</h1>
        {v.name && <p className="text-[15px] mb-4" style={{ color: BODY }}>Prepared for {v.name}</p>}

        <div className="rounded-[10px] bg-[#F3EEE8] px-4 py-3.5 mb-4">
          <div className="flex items-baseline justify-between gap-3 py-1 text-[14px]" style={{ color: BODY }}>
            <span>Valid through</span><span style={{ color: INK }}>{v.validThrough}</span>
          </div>
          <div className="border-t border-[#CFC7BB] my-1.5" />
          <div className="flex items-baseline justify-between gap-3 py-1">
            <span className="text-[14px]" style={{ color: BODY }}>{v.totalLabel}</span>
            <span className="text-[24px] font-semibold tabular-nums" data-total>{v.total}</span>
          </div>
        </div>

        {v.state === "accepted" && (
          <div className="rounded-[10px] px-4 py-3.5 mb-4 bg-[#E6EAE2] border border-[#A7AFA6] text-[14.5px] leading-relaxed" style={{ color: GREEN }} data-state="accepted">
            <strong>Accepted{v.acceptedName ? ` by ${v.acceptedName}` : ""}{v.decidedOn ? ` on ${v.decidedOn}` : ""}.</strong> Thank you! We&rsquo;ll be in touch to confirm the final layout and measurements. The contract and payment are handled separately.
          </div>
        )}
        {v.state === "expired" && (
          <div className="rounded-[10px] px-4 py-3.5 mb-4 bg-[#F6EBDD] border border-[#E2C9A6] text-[14.5px] leading-relaxed" style={{ color: "#6B4A1E" }} data-state="expired">
            This estimate expired on {v.validThrough}. Ask us for updated pricing and we&rsquo;ll send you a current estimate.
          </div>
        )}
        {v.state === "declined" && (
          <div className="rounded-[10px] px-4 py-3.5 mb-4 bg-[#F3EEE8] border border-[#CFC7BB] text-[14.5px] leading-relaxed" style={{ color: BODY }} data-state="declined">
            This estimate is no longer open. If you&rsquo;d like an updated one, ask us below.
          </div>
        )}
        {open && v.changesRequested && (
          <p className="text-[14px] mb-4 leading-relaxed" style={{ color: BODY }} data-state="changes">You asked us for changes. We&rsquo;ll send you an updated estimate; you can still accept this one as it is.</p>
        )}
        {sent && <p className="text-[14.5px] mb-4 leading-relaxed" style={{ color: GREEN }} role="status">{sent}</p>}

        <div className="flex flex-col gap-2.5">
          {open && form !== "accept" && (
            <button type="button" className={`${BUTTON} text-white`} style={{ background: SAGE }} onClick={() => { setForm("accept"); setError(null); }} data-action="accept">Accept estimate &rarr;</button>
          )}
          {v.hasPdf && (
            <a className={`${BUTTON} border`} style={{ borderColor: SAGE, color: GREEN }} href={`/api/public/estimate/${encodeURIComponent(v.token)}/pdf`} rel="noreferrer" data-action="pdf">Download PDF</a>
          )}
          {form !== "ask" && v.state !== "accepted" && (
            <button type="button" className="text-[12px] tracking-[0.16em] uppercase font-bold underline py-2" style={{ color: GREEN }}
              onClick={() => { setForm("ask"); setError(null); }} data-action="ask">
              {open ? "Ask a question or request changes" : v.state === "expired" ? "Request updated pricing" : "Ask for an updated estimate"} &rarr;
            </button>
          )}
        </div>

        {form === "accept" && open && (
          <div className="mt-5 pt-5 border-t border-[#DDD6CC] flex flex-col gap-3" data-form="accept">
            <h2 className="text-[24px] leading-tight" style={SERIF}>Accept this estimate</h2>
            <label className="flex flex-col gap-1.5 text-[13px]" style={{ color: BODY }}>Your name
              <input className={FIELD} value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} aria-label="Your name" />
            </label>
            <label className="flex items-start gap-2.5 text-[15px] leading-snug cursor-pointer">
              <input type="checkbox" className="mt-1 w-4 h-4 accent-[#576257]" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} aria-label={acceptLine} />
              <span>{acceptLine}</span>
            </label>
            <p className="text-[13px] leading-relaxed" style={{ color: MUTED }}>We&rsquo;ll confirm the final layout and measurements with you before placing the order. Measurements, the contract and payment are handled separately.</p>
            {error && <p className="text-[14px]" style={{ color: "#9B3B2E" }} role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${BUTTON} text-white`} style={{ background: SAGE }} disabled={busy || !name.trim() || !confirm} onClick={() => void accept()}>{busy ? "Sending…" : "Accept estimate"}</button>
              <button type="button" className={`${BUTTON}`} style={{ color: GREEN }} onClick={() => setForm("none")}>Cancel</button>
            </div>
          </div>
        )}

        {form === "ask" && (
          <div id="ask" className="mt-5 pt-5 border-t border-[#DDD6CC] flex flex-col gap-3" data-form="ask">
            <h2 className="text-[24px] leading-tight" style={SERIF}>{open ? "Ask us, or request changes" : "Ask for updated pricing"}</h2>
            {open && (
              <div className="flex gap-2" role="radiogroup" aria-label="What is it?">
                {([["question", "A question"], ["changes", "Request changes"]] as const).map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                    className="rounded-full px-4 py-2 text-[13px] border" style={kind === k ? { background: SAGE, color: "#fff", borderColor: SAGE } : { borderColor: "#CFC7BB", color: BODY }}>{l}</button>
                ))}
              </div>
            )}
            <label className="flex flex-col gap-1.5 text-[13px]" style={{ color: BODY }}>Your message
              <textarea className={`${FIELD} min-h-[120px]`} value={message} maxLength={4000} onChange={(e) => setMessage(e.target.value)} aria-label="Your message"
                placeholder={kind === "changes" ? "What would you like changed?" : kind === "pricing" ? "Anything we should know for the updated estimate?" : "What would you like to know?"} />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px]" style={{ color: BODY }}>Your name (optional)
              <input className={FIELD} value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} aria-label="Your name (optional)" />
            </label>
            {error && <p className="text-[14px]" style={{ color: "#9B3B2E" }} role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${BUTTON} text-white`} style={{ background: SAGE }} disabled={busy || !message.trim()} onClick={() => void ask()}>{busy ? "Sending…" : "Send"}</button>
              <button type="button" className={`${BUTTON}`} style={{ color: GREEN }} onClick={() => setForm("none")}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    </Frame>
  );
}
