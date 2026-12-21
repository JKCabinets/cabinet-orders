import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { supabase } from "@/lib/supabase";
import { readLinkToken } from "@/lib/estimateLinks";
import { estimateRef, storedDoc } from "@/lib/estimateDoc";
import { longDate, money } from "@/lib/estimateMath";
import { EstimateCustomer, Unavailable, type CustomerView } from "./EstimateCustomer";

/**
 * THE CUSTOMER'S ESTIMATE PAGE (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 6): estimates.jkcabinets2you.com/e/<link>,
 * the link in their email. Mobile first: the estimate's number and revision,
 * their name, the total, Valid through, Download PDF (the kept file), Accept,
 * Ask a question or request changes.
 *
 *   accepted     thanked, with who and when;
 *   expired      no Accept -- "Request updated pricing";
 *   declined     no Accept -- "Ask for an updated estimate";
 *   superseded   a later revision was sent: THAT one is shown, said above it;
 *   archived or deleted   not available.
 *
 * Every opening is kept (not counted); the page's own beacon counts a view once
 * a person's browser has shown it for a few seconds. noindex; no referrer;
 * nothing of the OMS on this host (proxy.ts, app/layout.tsx).
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your estimate · JK Cabinets 2 You",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};
// ⚠ ZOOM ALLOWED for the customer (the staff app's root layout stops it): their own name and the total to read.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, userScalable: true };

type LinkState = {
  ok: boolean; reason?: string; number: number; link_revision: number; revision: number; superseded: boolean; status: string;
  valid_until: string | null; expired: boolean; changes_requested: boolean; accepted_name: string | null; decided_at: string | null;
  customer_name: string; first_name: string; total_cents: number; pdf_path: string | null;
};

export default async function EstimatePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sendId = readLinkToken(token);
  if (sendId === null) return <Unavailable />;
  const { data, error } = await supabase.rpc("estimate_link_state", { p_send: sendId });
  const st = data as LinkState | null;
  if (error || !st?.ok) return <Unavailable />;

  // Every opening is kept -- not counted: a link scanner opens it too.
  const h = await headers();
  await supabase.rpc("estimate_view_record", { p_send: sendId, p_counted: false, p_reason: "opened", p_device: (h.get("user-agent") ?? "").slice(0, 300) });

  const rv = await supabase.from("estimate_revisions").select("doc").eq("number", st.number).eq("revision", st.revision).maybeSingle();
  const doc = rv.data ? storedDoc(rv.data.doc) : null;
  const view: CustomerView = {
    token,
    ref: estimateRef(st.number, st.revision),
    linkRef: estimateRef(st.number, st.link_revision),
    revision: st.revision,
    superseded: st.superseded,
    state: st.status === "approved" ? "accepted" : st.status === "declined" ? "declined" : st.expired ? "expired" : "open",
    changesRequested: st.changes_requested,
    acceptedName: st.accepted_name ? st.accepted_name.replace(/ \(customer\)$/, "") : null,
    decidedOn: st.decided_at ? new Date(st.decided_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }) : null,
    name: st.customer_name,
    total: money(Number(st.total_cents)),
    totalLabel: doc?.delivery.mode === "pending" ? "Total before delivery" : "Estimate total",
    validThrough: st.valid_until ? longDate(st.valid_until) : "",
    hasPdf: !!st.pdf_path,
  };
  return <EstimateCustomer v={view} />;
}
