import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { BRAND, fromBefore } from "@/lib/brand";
import { hostOf } from "@/lib/customerHost";
import { supabase } from "@/lib/supabase";
import { readLinkToken } from "@/lib/estimateLinks";
import { estimateRef, storedDoc } from "@/lib/estimateDoc";
import { longDate, money } from "@/lib/estimateMath";
import { deciderName } from "@/lib/estimateRevisions";
import { currentTerms } from "@/lib/estimateTerms";
import { estimateView, shortName } from "@/lib/estimateView";
import { Canceled, EstimateCustomer, LinkExpired, Outdated, Unavailable, type CustomerView } from "./EstimateCustomer";

/**
 * THE CUSTOMER'S ESTIMATE PAGE (2026-12-19, item 18 part 1c; the whole estimate from
 * 2026-12-22, part 1d -- SESSION-HANDOFF-2026-11-06.md §6.36 points 1, 2 and 5, §6.38
 * points 4 to 6, §6.39 points 2 to 4): the customer host (lib/customerHost)/e/<link>, the link
 * in their email. One tap, no sign-in. Laid out for a phone.
 *
 * ⚠ A LINK SHOWS ITS OWN REVISION, ALWAYS -- what it says is the database's one
 * answer (estimate_link_open), asked before anything of the estimate is read:
 *   unknown, revoked, archived, deleted   "not available", all alike;
 *   past its 90 days                      "This link has expired", nothing else;
 *   canceled                              the notice, nothing else;
 *   outdated (a newer one was sent)       the notice, naming the newer -- never its
 *                                         amount, never a link to it;
 *   open, expired pricing, accepted, declined   the estimate itself.
 *
 * ⚠ WHAT IS SENT TO THE BROWSER is lib/estimateView's model: "Prepared for Garrett
 * B.", never the full name, address, email or phone; SKUs only in Itemized. An
 * estimate SENT BEFORE DEPLOY 2 (its document stored at version 3 or earlier) keeps
 * the page it was sent with: the name and the total as they received them, and its
 * kept PDF.
 *
 * Every opening is kept (not counted); the page's own beacon counts a view once a
 * person has touched the page and seen it for a few seconds. noindex; no referrer;
 * nothing of the OMS on this host (proxy.ts, app/layout.tsx).
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: `Your estimate · ${BRAND.name}`,
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};
// ⚠ ZOOM ALLOWED for the customer (the staff app's root layout stops it): their own name and the total to read.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, userScalable: true };

type Link = {
  ok: boolean; reason?: string; state: "open" | "expired" | "accepted" | "declined" | "canceled" | "outdated"; number: number; revision: number;
  newer?: number | null; newer_emailed_at?: string | null;
  doc_v: number; valid_until: string | null; total_cents: number; changes_requested: boolean; accepted_name: string | null; decided_at: string | null; has_pdf: boolean;
};
const PHOENIX = "America/Phoenix";
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: PHOENIX });
/** "Dec 21, 2026 at 12:16 PM" */
const moment = (at: string) => `${new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: PHOENIX })} at ${new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: PHOENIX })}`;

export default async function EstimatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // ⚠ FROM BEFORE THE NAME CHANGED (2026-12-31; Garrett, R2): an estimate numbered then, or a link at the old
  // address -- all that is known where the page says nothing of an estimate. One line above it says who we are now.
  const h = await headers(), oldAddress = hostOf(h.get("host")) === "estimates.jkcabinets2you.com";
  const sendId = readLinkToken(token);
  if (sendId === null) return <Unavailable former={oldAddress} />;
  const { data, error } = await supabase.rpc("estimate_link_open", { p_send: sendId });
  const st = data as Link | null;
  if (error || !st) return <Unavailable former={oldAddress} />;
  if (!st.ok) return st.reason === "link_expired" ? <LinkExpired former={oldAddress} /> : <Unavailable former={oldAddress} />;

  // Every opening is kept -- not counted: a link scanner opens it too.
  await supabase.rpc("estimate_link_view", { p_send: sendId, p_counted: false, p_reason: "opened", p_device: (h.get("user-agent") ?? "").slice(0, 300) });

  const ref = estimateRef(st.number, st.revision), former = oldAddress || fromBefore(st.number);
  if (st.state === "canceled") return <Canceled refText={ref} former={former} />;
  if (st.state === "outdated") {
    return <Outdated refText={ref} newer={st.newer == null ? null : estimateRef(st.number, st.newer)} emailedOn={st.newer_emailed_at ? day(st.newer_emailed_at) : null} former={former} />;
  }

  const rv = await supabase.from("estimate_revisions").select("doc").eq("number", st.number).eq("revision", st.revision).maybeSingle();
  if (rv.error || !rv.data) return <Unavailable former={former} />;
  const doc = storedDoc(rv.data.doc), legacy = st.doc_v < 4;
  const estimate = estimateView(doc, { number: st.number, revision: st.revision, legacy });
  const who = deciderName(st.accepted_name);
  const view: CustomerView = {
    token, ref, former, revision: st.revision, state: st.state, changesRequested: st.changes_requested,
    // As it was sent: the name in full, on an estimate sent before Deploy 2 only.
    name: legacy ? doc.customer.name : estimate.preparedFor,
    acceptedWords: st.state !== "accepted" ? null
      : legacy ? `Accepted${who ? ` by ${who}` : ""}${st.decided_at ? ` on ${day(st.decided_at)}` : ""}.`
      // "… by Jordan E." ends in the name's own period.
      : `Accepted${st.decided_at ? ` ${moment(st.decided_at)}` : ""}${who ? ` by ${shortName(who)}` : ""}.`.replace(/\.\.$/, "."),
    total: money(Number(st.total_cents)), totalLabel: estimate.totalLabel,
    validThrough: st.valid_until ? longDate(st.valid_until) : "", hasPdf: st.has_pdf,
    estimate: legacy ? null : estimate,
    // What the confirmation names: each room, its selections and its total; what is included and not. Only while it can be accepted.
    scope: st.state !== "open" ? null : { rooms: estimate.rooms.map((r) => ({ name: r.name, total: r.total, selections: r.selections, quantities: r.quantities })), words: estimate.scope },
    terms: st.state !== "open" ? null : currentTerms(),
  };
  return <EstimateCustomer v={view} />;
}
