"use client";

/**
 * What a customer accepted, for the team (2026-12-22, item 18 part 1d;
 * SESSION-HANDOFF-2026-11-06.md §6.36 point 2): the name typed, when, the amount,
 * Valid through, the terms' full words as shown, the line ticked, the kept PDF's
 * hash, the link it came through, the device and the network address. ⚠ As it was
 * recorded: a later change of the terms, or a cancel, touches nothing here. A name
 * that differs from the estimate's customer is marked, not refused.
 */
import { useState } from "react";
import { ChevronDown, ThumbsUp } from "lucide-react";
import { longDate, money } from "@/lib/estimateMath";

export interface AcceptAnswer {
  id: number; name: string; at: string; amount_cents: number | null; valid_until: string | null; pdf_sha256: string | null;
  terms_version: number | null; terms_text: string | null; accepted_line: string | null; sent_to: string | null; device: string; address: string;
}
const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });
const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");

export function AcceptanceRecord({ a, customer }: { a: AcceptAnswer; customer: string }) {
  const [open, setOpen] = useState(false);
  const row = (k: string, v: string) => (v ? <div key={k} className="flex flex-wrap gap-x-2"><span className="text-cream/55 w-[110px] shrink-0">{k}</span><span className="min-w-0 break-all">{v}</span></div> : null);
  return (
    <div data-acceptance={a.id}>
      <button type="button" className="w-full flex items-center gap-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <ThumbsUp className="w-3.5 h-3.5 shrink-0" style={{ color: "#a6d896" }} />
        <span className="flex-1">Accepted online by {a.name}{a.amount_cents !== null ? ` for ${money(a.amount_cents)}` : ""} · {when(a.at)}
          {customer.trim() && !same(a.name, customer) && <span style={{ color: "#e8b56a" }} data-other-name> · not the estimate&rsquo;s customer ({customer.trim()})</span>}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-cream/55 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="mt-2 ml-5 flex flex-col gap-1 text-[12px] text-cream/80" data-record>
          {a.terms_text === null
            ? <p className="text-cream/60">Accepted before acceptance terms were shown: only the name, the time and the device were recorded.</p>
            : <>
              {row("They ticked", a.accepted_line ?? "")}
              {row("Valid through", a.valid_until ? longDate(a.valid_until) : "")}
              {row("Emailed to", a.sent_to ?? "")}
            </>}
          {row("Device", a.device)}{row("Address", a.address)}{row("PDF", a.pdf_sha256 ? `sha256 ${a.pdf_sha256}` : "")}
          {a.terms_text !== null && (
            <div className="mt-1 rounded-lg border border-white/10 px-3 py-2">
              <p className="text-cream/55 mb-1">The terms they accepted (version {a.terms_version})</p>
              {a.terms_text.split("\n\n").map((p, i) => <p key={i} className="mb-1.5 last:mb-0">{p}</p>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
