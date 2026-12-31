"use client";

/**
 * The customer's estimate page, in the browser (2026-12-19, item 18 part 1c; the
 * whole estimate and a deliberate acceptance from 2026-12-22, part 1d --
 * SESSION-HANDOFF-2026-11-06.md §6.36 points 1, 2 and 9, §6.38 points 1 and 4 to 6,
 * §6.39 points 2 and 3). The light look of the email and the PDF: paper ground, the
 * brand's green, Cormorant and DM Sans. Mobile first: rooms are cards.
 *
 *   The estimate  every word and figure is lib/estimateView's, the PDF's own model.
 *   Accept        opens a confirmation screen: the revision, the total, Valid
 *                 through, the scope and the terms' full words; the customer types
 *                 their full name and ticks "I accept JK-EST-1042-R1 for
 *                 $16,605.60". ⚠ Nothing is accepted by opening a link.
 *   Ask           a question or a change request (an expired or declined estimate:
 *                 a request for updated pricing) -- it reaches the team's inbox.
 *   Viewed        counted once a PERSON has touched, scrolled, moved a pointer or
 *                 pressed a key on the page, and it has been visible for three
 *                 seconds -- never by a browser that says it is automated.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND, FORMER_LINE } from "@/lib/brand";
import { BRAND_LOGO } from "@/lib/brandLogo";
import { acceptLine as lineOf, isFullName, type Terms } from "@/lib/estimateTerms";
import type { EstimateView, ViewRoom } from "@/lib/estimateView";

export type CustomerView = {
  token: string; ref: string; revision: number;
  /** Made, or opened at an address, from before the name changed. */
  former: boolean;
  state: "open" | "accepted" | "expired" | "declined"; changesRequested: boolean;
  acceptedWords: string | null;
  name: string; total: string; totalLabel: string; validThrough: string; hasPdf: boolean;
  /** The whole estimate; null on one sent before Deploy 2, which keeps the page it was sent with. */
  estimate: EstimateView | null;
  /** What the confirmation names; null when it cannot be accepted. */
  scope: { rooms: { name: string; total: string; selections: string[]; quantities: string[] }[]; words: string } | null;
  terms: Terms | null;
};

const GREEN = "#3A4239", SAGE = "#576257", INK = "#1A1A18", BODY = "#4A4F48", MUTED = "#5F645D";
const SERIF = { fontFamily: "var(--font-serif), 'Cormorant Garamond', Georgia, serif" };
const CARD = "bg-[#FBFAF7] rounded-[10px] border border-[#E4DDD2]";
const FIELD = "w-full rounded-[8px] border border-[#CFC7BB] bg-white px-3 py-2.5 text-[16px] text-[#1A1A18] outline-none focus:border-[#576257] focus:ring-2 focus:ring-[#576257]/20";
const BUTTON = "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-[13px] tracking-[0.18em] uppercase disabled:opacity-50";
const RULE = "border-t border-[#DDD6CC]";

function Logo() {
  return (
    <svg viewBox={BRAND_LOGO.viewBox} width="164" height="54" role="img" aria-label={BRAND.name}>
      {BRAND_LOGO.items.map((it, i) => <g key={i} transform={it.t}><path d={it.d} fill={it.f} /></g>)}
    </svg>
  );
}

/** `former`: one line for whoever opens an estimate, or a link, from before the name changed (Garrett, R2). */
function Frame({ former, children }: { former: boolean; children: React.ReactNode }) {
  return (
    <main className="min-h-screen px-4 py-6 sm:py-10" style={{ color: INK }}>
      <div className="mx-auto w-full max-w-[560px] flex flex-col gap-4">
        <header className="px-1">
          <Logo />
          {former && <p className="mt-3 text-[13.5px] leading-snug" style={{ color: GREEN }} data-former>{FORMER_LINE}</p>}
        </header>
        {children}
        <footer className="px-1 pt-2 text-[12.5px] leading-relaxed" style={{ color: MUTED }}>
          <p>Questions? Reply to the email we sent you, or write to <a className="underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a>.</p>
          <p className="mt-1">This is an estimate, not a contract or purchase order.</p>
        </footer>
      </div>
    </main>
  );
}

// ── The notices: nothing of an estimate on any of them ─────────────────────
function Notice({ kind, refText, title, former, children }: { kind: string; refText?: string; title: string; former: boolean; children: React.ReactNode }) {
  return (
    <Frame former={former}>
      <section className={`${CARD} p-6`} data-notice={kind}>
        {refText && <p className="text-[13px] mb-1" style={{ color: MUTED }}>{refText}</p>}
        <h1 className="text-[30px] leading-tight mb-2" style={SERIF}>{title}</h1>
        <div className="text-[15px] leading-relaxed flex flex-col gap-3" style={{ color: BODY }}>{children}</div>
      </section>
    </Frame>
  );
}
export function Unavailable({ former }: { former: boolean }) {
  return (
    <Notice kind="unavailable" former={former} title="This estimate is not available">
      <p>The link may be out of date, or the estimate has been withdrawn. Please reply to our email or contact us, and we&rsquo;ll send you the current one.</p>
    </Notice>
  );
}
export function LinkExpired({ former }: { former: boolean }) {
  return (
    <Notice kind="link-expired" former={former} title="This link has expired">
      <p>For your security, estimate links work for 90 days. Reply to our email or contact us and we&rsquo;ll send a new one.</p>
    </Notice>
  );
}
/** Garrett's sentence, exactly (§6.38 point 4). */
export function Canceled({ refText, former }: { refText: string; former: boolean }) {
  return (
    <Notice kind="canceled" former={former} refText={refText} title="Estimate canceled">
      <p>This estimate has been canceled and is no longer available for acceptance. Please refer to your most recent estimate email.</p>
    </Notice>
  );
}
/** ⚠ Names the newer estimate; never links to it, never shows its amount: whoever holds an old link would be given the new one. */
export function Outdated({ refText, newer, emailedOn, former }: { refText: string; newer: string | null; emailedOn: string | null; former: boolean }) {
  return (
    <Notice kind="outdated" former={former} refText={refText} title="This estimate is outdated">
      <p>It has been replaced and can no longer be accepted.</p>
      {newer ? (
        <div className="rounded-[10px] px-4 py-3.5 bg-[#E6EAE2] border border-[#A7AFA6]" style={{ color: GREEN }} data-newer={newer}>
          <p className="text-[13px]">Your current estimate</p>
          <p className="text-[18px] font-semibold">{newer}</p>
          <p className="text-[14px]">{emailedOn ? `Emailed to you on ${emailedOn}. Please open the link in that email.` : "Please contact us for it."}</p>
        </div>
      ) : <p>Please contact us for your current estimate.</p>}
    </Notice>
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
/** What the estimate has become since the page opened: read again, so the page says it. */
const MOVED_ON = ["canceled", "outdated", "expired", "declined", "link_expired", "unavailable", "terms_changed"];

// ── The estimate's parts ───────────────────────────────────────────────────
const Pair = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-4 py-1 text-[14.5px] ${strong ? "font-semibold" : ""}`} style={{ color: strong ? INK : BODY }}>
    <span>{label}</span><span className="tabular-nums whitespace-nowrap" style={{ color: INK }}>{value}</span>
  </div>
);
const Title = ({ children }: { children: React.ReactNode }) => <h2 className="text-[24px] leading-tight" style={SERIF}>{children}</h2>;

function RoomCard({ r, e }: { r: ViewRoom; e: EstimateView }) {
  return (
    <section className={`${CARD} p-5`} data-room={r.name}>
      <div className="flex items-baseline justify-between gap-4">
        <Title>{r.name}</Title>
        <span className="text-[17px] font-semibold tabular-nums whitespace-nowrap" data-room-total>{r.total}</span>
      </div>
      {r.selections.length > 0 && <div className="mt-1.5 text-[14px] leading-relaxed" style={{ color: BODY }} data-selections>{r.selections.map((t, i) => <p key={i}>{t}</p>)}</div>}
      {r.quantities.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[14px]" style={{ color: INK }} data-quantities>{r.quantities.map((t) => <li key={t}>{t}</li>)}</ul>
      )}
      {e.format === "summary" && r.cells.length > 0 && (
        <div className={`mt-3 pt-2 ${RULE}`} data-cells>
          {r.cells.map((c, i) => (c === "$0.00" ? null : <Pair key={e.columns[i].key} label={e.columns[i].name} value={c} />))}
        </div>
      )}
      {r.discounts.length > 0 && <div className="mt-2 text-[13.5px] leading-relaxed" style={{ color: GREEN }} data-discounts>{r.discounts.map((t) => <p key={t}>{t}</p>)}</div>}
      {r.groups.map((g) => (
        <div key={g.id} className={`mt-3 pt-3 ${RULE}`} data-group={g.name}>
          <Pair label={g.under ? `${g.name} · ${g.under}` : g.name} value={g.amount} strong />
          {g.discounts.map((t) => <p key={t} className="text-[13.5px]" style={{ color: GREEN }}>{t}</p>)}
          <ul className="flex flex-col">
            {/* A category priced as one amount, with no items: its line above says it all. */}
            {g.items.filter((i) => i.qty || i.unit).map((i, n) => (
              <li key={n} className="py-2 border-b border-[#EDE8DF] last:border-b-0 text-[14px]" data-item>
                <div className="flex justify-between gap-4">
                  <span className="min-w-0 break-words">{i.no && <span className="tabular-nums mr-2" style={{ color: MUTED }} data-no>{i.no}</span>}{i.description || i.sku}</span>
                  {i.amount && <span className="tabular-nums whitespace-nowrap">{i.amount}</span>}
                </div>
                <div className="text-[13px] flex flex-wrap gap-x-3" style={{ color: MUTED }}>
                  {i.description && i.sku && i.sku !== "—" && <span className="break-all">{i.sku}</span>}
                  {i.qty && <span>{i.unit?.includes(" for ") ? i.unit : `Qty ${i.qty}${i.unit ? ` × ${i.unit}` : ""}`}</span>}
                  {i.note && <span>{i.note}</span>}
                </div>
                {/* What it was priced with, by 2020's own numbers: its one price holds them. */}
                {i.mods.length > 0 && (
                  <ul className="mt-1.5 pl-3 border-l border-[#E3DDD2] flex flex-col gap-1 text-[13px]" style={{ color: BODY }} data-mods>
                    {i.mods.map((m, k) => (
                      <li key={k} className="flex justify-between gap-4" data-mod={m.no}>
                        <span className="min-w-0 break-words"><span className="tabular-nums mr-2" style={{ color: MUTED }}>{m.no}</span>{m.description || m.sku}{m.description && <span className="break-all" style={{ color: MUTED }}> {m.sku}</span>}{m.qty && <span style={{ color: MUTED }}>, qty {m.qty}</span>}</span>
                        <span className="whitespace-nowrap" style={{ color: MUTED }}>Included</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function WholeEstimate({ e }: { e: EstimateView }) {
  return (
    <>
      {(e.makers.length > 0 || e.measuredBy) && (
        <section className={`${CARD} p-5`} data-part="selections">
          <Title>Cabinet selections</Title>
          <div className="mt-1.5 flex flex-col gap-2 text-[14.5px] leading-relaxed" style={{ color: BODY }}>
            {e.makers.map((g, i) => (
              <div key={i}>
                {g.maker && <p className="font-medium" style={{ color: INK }}>{g.maker}</p>}
                {g.combos.filter((c) => c.text || c.where).map((c, n) => <p key={n}>{c.text}{c.where && <span style={{ color: MUTED }}>{c.text ? " — " : ""}{c.where}</span>}</p>)}
              </div>
            ))}
            {e.measuredBy && <p>{e.measuredBy}</p>}
          </div>
        </section>
      )}
      {e.rooms.map((r) => <RoomCard key={r.id} r={r} e={e} />)}
      {(e.scope || e.note) && (
        <section className={`${CARD} p-5 text-[14.5px] leading-relaxed`} style={{ color: BODY }} data-part="scope">
          {e.scope && <><Title>Scope</Title><p className="mt-1.5">{e.scope}</p></>}
          {e.note && <div className={e.scope ? "mt-4" : ""}><Title>A note for you</Title><p className="mt-1.5 whitespace-pre-line">{e.note}</p></div>}
        </section>
      )}
      <section className={`${CARD} p-5`} data-part="totals">
        <Title>Totals</Title>
        <div className="mt-1.5">{e.lines.map((l) => <Pair key={l.label} label={l.label} value={l.value} />)}</div>
        <div className="mt-2 rounded-[10px] px-4 py-3 flex items-baseline justify-between gap-4" style={{ background: GREEN, color: "#F0ECE4" }}>
          <span className="text-[14.5px]">{e.totalLabel}</span><span className="text-[24px] font-semibold tabular-nums" data-estimate-total>{e.total}</span>
        </div>
        {e.pendingNote && <p className="mt-2 text-[13px]" style={{ color: MUTED }}>{e.pendingNote}</p>}
        <p className="mt-2 text-[13px]" style={{ color: MUTED }}>{e.taxNote}</p>
      </section>
      {e.nextStep && (
        <section className="rounded-[10px] bg-[#F3EEE8] border border-[#E4DDD2] p-5" data-part="next">
          <Title>Your next step</Title>
          <p className="mt-1.5 text-[14.5px] leading-relaxed whitespace-pre-line" style={{ color: BODY }}>{e.nextStep}</p>
        </section>
      )}
      <p className="px-1 text-[13px]" style={{ color: MUTED }} data-part="dates">Valid through {e.validThrough}{e.validWhy ? `. ${e.validWhy.replace(/\.$/, "")}` : ""}. Issued {e.issued}.</p>
    </>
  );
}

/** ⚠ THE CONFIRMATION (§6.36 point 2): what is accepted, in full, then the name and the tick. */
function Confirm({ v, onBack, onDone }: { v: CustomerView; onBack: () => void; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [tick, setTick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { window.scrollTo(0, 0); top.current?.focus({ preventScroll: true }); }, []);
  // New words while this was open: read and ticked again, never carried over.
  useEffect(() => { setTick(false); }, [v.terms?.version]);
  const line = lineOf(v.ref, v.total);
  const accept = async () => {
    setBusy(true); setError(null);
    const r = await post(v.token, { action: "accept", revision: v.revision, name, confirm: tick, terms_version: v.terms!.version });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? null); if (r.error && MOVED_ON.includes(r.error)) router.refresh(); return; }
    onDone();
  };
  return (
    <section className={`${CARD} p-5 sm:p-7`} data-form="accept">
      <button type="button" onClick={onBack} className="text-[13px] underline mb-3" style={{ color: GREEN }} data-action="back">&larr; Back to the estimate</button>
      <h1 ref={top} tabIndex={-1} className="text-[32px] leading-[1.1] outline-none" style={SERIF}>Accept your estimate</h1>
      <div className="mt-4 rounded-[10px] bg-[#F3EEE8] px-4 py-3" data-confirm-facts>
        <Pair label="Estimate" value={v.ref} /><Pair label="Valid through" value={v.validThrough} />
        <div className="border-t border-[#CFC7BB] my-1.5" />
        <div className="flex items-baseline justify-between gap-3 py-1"><span className="text-[14px]" style={{ color: BODY }}>{v.totalLabel}</span>
          <span className="text-[24px] font-semibold tabular-nums">{v.total}</span></div>
      </div>
      {v.scope && (
        <div className="mt-5" data-confirm-scope>
          <Title>What it covers</Title>
          <ul className="mt-1.5 flex flex-col">
            {v.scope.rooms.map((r, i) => (
              <li key={i} className="py-2.5 border-b border-[#EDE8DF] text-[14px]" style={{ color: BODY }}>
                <div className="flex justify-between gap-4 text-[15px] font-medium" style={{ color: INK }}><span>{r.name}</span><span className="tabular-nums whitespace-nowrap">{r.total}</span></div>
                {r.selections.map((t, n) => <p key={n}>{t}</p>)}
                {r.quantities.length > 0 && <p>{r.quantities.join(", ")}</p>}
              </li>
            ))}
          </ul>
          {v.scope.words && <p className="mt-2.5 text-[14px] leading-relaxed" style={{ color: BODY }}>{v.scope.words}</p>}
        </div>
      )}
      <div className="mt-5" data-terms={v.terms?.version}>
        <Title>Please read</Title>
        <div className="mt-1.5 flex flex-col gap-3 text-[14.5px] leading-relaxed" style={{ color: INK }}>{v.terms!.paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
      </div>
      <div className={`mt-5 pt-5 ${RULE} flex flex-col gap-3.5`}>
        <label className="flex flex-col gap-1.5 text-[14px]" style={{ color: BODY }}>Your full name
          <input className={FIELD} value={name} maxLength={120} autoComplete="name" placeholder="First and last name" onChange={(e) => setName(e.target.value)} aria-label="Your full name" />
        </label>
        <label className="flex items-start gap-3 text-[15.5px] leading-snug cursor-pointer py-1">
          <input type="checkbox" className="mt-0.5 w-5 h-5 shrink-0 accent-[#576257]" checked={tick} onChange={(e) => setTick(e.target.checked)} aria-label={line} />
          <span>{line}</span>
        </label>
        {error && <p className="text-[14px]" style={{ color: "#9B3B2E" }} role="alert">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${BUTTON} text-white`} style={{ background: SAGE }} disabled={busy || !isFullName(name) || !tick} onClick={() => void accept()} data-action="confirm">{busy ? "Sending…" : "Accept estimate"}</button>
          <button type="button" className={BUTTON} style={{ color: GREEN }} onClick={onBack}>Not yet</button>
        </div>
      </div>
    </section>
  );
}

export function EstimateCustomer({ v }: { v: CustomerView }) {
  const router = useRouter();
  const [form, setForm] = useState<"none" | "accept" | "ask">("none");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"question" | "changes" | "pricing">(v.state === "open" ? "question" : "pricing");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const beacon = useRef(false);

  // ⚠ VIEWED: a person's touch, scroll, pointer or key, and three seconds in view. A sandbox that loads the page and waits does none.
  useEffect(() => {
    let shown = 0, since = document.visibilityState === "visible" ? Date.now() : 0, touched = false;
    const KINDS = ["pointerdown", "pointermove", "touchstart", "touchmove", "wheel", "keydown"] as const;
    const touch = (e: Event) => { if (e.isTrusted) touched = true; };
    const tick = () => {
      if (beacon.current || !touched) return;
      const total = shown + (since ? Date.now() - since : 0);
      if (total >= 3000) { beacon.current = true; void post(v.token, { action: "view", visible_ms: total, touched, automated: navigator.webdriver === true }); }
    };
    const onVis = () => {
      if (document.visibilityState === "visible") since = Date.now();
      else if (since) { shown += Date.now() - since; since = 0; }
    };
    for (const k of KINDS) window.addEventListener(k, touch, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(tick, 500);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); for (const k of KINDS) window.removeEventListener(k, touch); };
  }, [v.token]);

  useEffect(() => { if (window.location.hash === "#ask") setForm("ask"); }, []);
  // The form opens where the button was pressed for: brought into view.
  const askBox = useRef<HTMLDivElement>(null);
  useEffect(() => { if (form === "ask") askBox.current?.scrollIntoView({ block: "nearest" }); }, [form]);

  const ask = async () => {
    // An expired or declined estimate takes a request for updated pricing only.
    const k = v.state === "open" ? kind : "pricing";
    setBusy(true); setError(null);
    const r = await post(v.token, { action: "message", kind: k, name, message });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? null); if (r.error && MOVED_ON.includes(r.error)) router.refresh(); return; }
    setSent(k === "changes" ? "Thank you: your change request is with our team. We\u2019ll send you an updated estimate."
      : k === "pricing" ? "Thank you: we\u2019ll send you updated pricing."
      : "Thank you: your question is with our team. We\u2019ll reply by email.");
    setMessage(""); setForm("none");
    router.refresh();
  };

  const open = v.state === "open", e = v.estimate;
  if (form === "accept" && open && v.terms) {
    return <Frame former={v.former}><Confirm v={v} onBack={() => setForm("none")} onDone={() => { setForm("none"); window.scrollTo(0, 0); router.refresh(); }} /></Frame>;
  }
  const acceptButton = (where: "top" | "foot") => (
    <button type="button" className={`${BUTTON} text-white`} style={{ background: SAGE }} data-action={where === "top" && e ? "accept-top" : "accept"}
      onClick={() => {
        // At the top it goes to the end of the estimate first: what is accepted is read before it is accepted.
        if (where === "top" && e) { document.getElementById("accept")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        setForm("accept"); setError(null);
      }}>Accept estimate {where === "top" && e ? "↓" : "→"}</button>
  );
  const askWords = open ? "Ask a question or request changes" : v.state === "expired" ? "Request updated pricing" : "Ask for an updated estimate";
  const askButton = form !== "ask" && v.state !== "accepted" && (
    <button type="button" className="text-[12px] tracking-[0.16em] uppercase font-bold underline py-2" style={{ color: GREEN }}
      onClick={() => { setForm("ask"); setError(null); }} data-action="ask">{askWords} &rarr;</button>
  );
  const askForm = form === "ask" && (
    <div id="ask" ref={askBox} className={`mt-5 pt-5 ${RULE} flex flex-col gap-3`} data-form="ask">
      <Title>{open ? "Ask us, or request changes" : "Ask for updated pricing"}</Title>
      {open && (
        <div className="flex gap-2" role="radiogroup" aria-label="What is it?">
          {([["question", "A question"], ["changes", "Request changes"]] as const).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
              className="rounded-full px-4 py-2 text-[13px] border" style={kind === k ? { background: SAGE, color: "#fff", borderColor: SAGE } : { borderColor: "#CFC7BB", color: BODY }}>{l}</button>
          ))}
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-[13px]" style={{ color: BODY }}>Your message
        <textarea className={`${FIELD} min-h-[120px]`} value={message} maxLength={4000} onChange={(x) => setMessage(x.target.value)} aria-label="Your message"
          placeholder={kind === "changes" ? "What would you like changed?" : kind === "pricing" ? "Anything we should know for the updated estimate?" : "What would you like to know?"} />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px]" style={{ color: BODY }}>Your name (optional)
        <input className={FIELD} value={name} maxLength={120} autoComplete="name" onChange={(x) => setName(x.target.value)} aria-label="Your name (optional)" />
      </label>
      {error && <p className="text-[14px]" style={{ color: "#9B3B2E" }} role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${BUTTON} text-white`} style={{ background: SAGE }} disabled={busy || !message.trim()} onClick={() => void ask()}>{busy ? "Sending…" : "Send"}</button>
        <button type="button" className={BUTTON} style={{ color: GREEN }} onClick={() => setForm("none")}>Cancel</button>
      </div>
    </div>
  );
  return (
    <Frame former={v.former}>
      <section className={`${CARD} p-5 sm:p-7`} data-estimate={v.ref}>
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[11px] tracking-[0.24em] uppercase whitespace-nowrap" style={{ color: GREEN }}>Estimate {v.ref}</span>
          <span className="flex-1 border-t border-[#A7AFA6]" />
        </div>
        <h1 className="text-[34px] sm:text-[38px] leading-[1.1] mb-1" style={SERIF}>Your cabinet estimate</h1>
        {v.name && <p className="text-[15px] mb-4" style={{ color: BODY }} data-prepared-for>Prepared for {v.name}</p>}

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
            <strong>{v.acceptedWords}</strong> Thank you! We&rsquo;ll be in touch to confirm the final layout and measurements. The contract and payment are handled separately.
          </div>
        )}
        {v.state === "expired" && (
          <div className="rounded-[10px] px-4 py-3.5 mb-4 bg-[#F6EBDD] border border-[#E2C9A6] text-[14.5px] leading-relaxed" style={{ color: "#6B4A1E" }} data-state="expired">
            The pricing in this estimate expired on {v.validThrough}. Ask us for updated pricing and we&rsquo;ll send you a current estimate.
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
          {open && acceptButton("top")}
          {v.hasPdf && (
            <a className={`${BUTTON} border`} style={{ borderColor: SAGE, color: GREEN }} href={`/api/public/estimate/${encodeURIComponent(v.token)}/pdf`} rel="noreferrer" data-action="pdf">Download PDF</a>
          )}
          {askButton}
        </div>
        {askForm}
      </section>

      {e && <WholeEstimate e={e} />}

      {e && open && form !== "ask" && (
        <section id="accept" className={`${CARD} p-5 flex flex-col gap-2.5`} data-part="accept">
          <Title>Ready to move forward?</Title>
          <p className="text-[14.5px] leading-relaxed" style={{ color: BODY }}>The next screen shows what you&rsquo;re accepting before you confirm.</p>
          {acceptButton("foot")}
          {askButton}
        </section>
      )}
    </Frame>
  );
}
