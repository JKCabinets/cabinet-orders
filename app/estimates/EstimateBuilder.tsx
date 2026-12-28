"use client";

/**
 * The estimate builder (2026-12-17, item 18; part 1a, reworked for part 1b, and
 * 1c -- SESSION-HANDOFF-2026-11-06.md §6.28 and §6.33; the mockup's pages 1-9
 * and 12).
 *
 * ⚠ AN ESTIMATE HAS ITS NUMBER FROM THE START (§6.28 point 1): /estimates/new
 * makes it at once and opens it here. Left untouched by its maker, it is
 * discarded on leaving (its number skipped, on its trail).
 *
 * ⚠ SAVING IS AUTOMATIC: two seconds after the last change, and on leaving;
 * "Saved ✓" in the header. ONE EDITOR AT A TIME: the edit lease, renewed every
 * 30 s, judged by the database's clock; anyone else reads it, with Take over.
 * A save names the version it started from: a newer save is a conflict -- load
 * theirs, or save yours over theirs.
 *
 * The layout: the header -- number, status, Saved; Editor | Split view |
 * Preview; Print view; Send estimate (1c); More. The main column -- Customer &
 * project, Rooms, Notes & scope; the right column, kept in view -- the summary,
 * Discount / Delivery / Measuring / Est. tax, Before sending. Split view puts the
 * customer's PDF beside the editor; Preview shows the three print views side by
 * side. The PDF is the server's, from the saved estimate, refreshed after each
 * autosave ("Updating…" meanwhile).
 *
 * The totals are lib/estimateMath's, live, and the server's on every save; the
 * terms the server owns are settled here the same way (lib/estimateDoc settle);
 * retail or trade is the server's alone (it asks Shopify).
 *
 * ⚠ DOWNLOAD AND PRINT NEVER CHANGE THE STATUS (2026-12-18, §6.31 point 4;
 * Garrett: "Downloading or printing should leave the estimate's status under
 * the control of Send Estimate and Mark as Sent"). The PDF carries no Draft
 * mark, so a draft can go out by hand: while Before sending has a required
 * item open, Download and Print ask first; after a draft is downloaded, a
 * reminder offers Mark as sent -- a reminder only.
 *
 * ⚠ SEND ESTIMATE (1c, §6.33 point 5): the Review (SendDialog), then the
 * email through Help Scout -- the draft frozen as Mark as sent freezes it. A
 * sent revision can be sent again. Every email of this revision shows under
 * its banner: emailed, or NOT EMAILED with Retry. Both Send and Mark as sent
 * need a custom quote linked: "Create custom quote" makes one from here.
 *
 * ⚠ A DRAFT NEVER COVERS WHAT THE CUSTOMER HAS (2026-12-21, part 1d; §6.36 points
 * 6 and 7). Every request and link names its revision (`path`: "…-R0" is the
 * Original). A draft revision says what the customer has and the difference in
 * price ("Original accepted Dec 21 by … for $2,450.00. R1 is an unsent draft
 * totaling $2,675.00 (+$225.00)."); while a revision is ACCEPTED no other can be
 * sent, the draft kept. The latest SENT revision is accepted, declined, put back
 * or archived with a draft in progress or not.
 *
 * ⚠ ACCEPTED IS FINAL (2026-12-22, Deploy 2; §6.38 point 2): no Revise, no Mark
 * declined; a team member's own Mark accepted can be put Back to sent (asked
 * first), the customer's own never. The one way on is CANCEL (CancelDialog), for
 * any sent estimate, with a reason -- and then a revised copy: the next revision.
 * What the customer accepted is shown as it was recorded (AcceptanceRecord). Each
 * emailed line shows its link -- live to its 90th day, expired, or revoked -- with
 * Revoke link.
 *
 * ⚠ A DRAFT KEPT AT AN OLDER VERSION IS SAVED AGAIN when its editor opens it, so
 * what is sent is always this version's document (§6.38 point 6).
 *
 * ⚠ AN ACTION WAITS FOR THE SAVE UNDER WAY (2026-12-22, §6.43 point 4; Garrett: "took
 * too attempts to actually create"). Every action first saves what is typed (`flush`);
 * while the autosave was still asking Shopify, it answered "no" at once and the action
 * stopped without a word. It waits, saves what is left, and what cannot go on says why.
 *
 * ⚠ SEND IS NEVER GREYED FOR SOMETHING MISSING (§6.43 point 3): pressed, it lists what,
 * each opening its field -- or says why it cannot be sent at all.
 *
 * ⚠ ONE CUSTOM QUOTE, ONE NUMBER (§6.43 point 5): linking a quote that has an estimate
 * makes this draft that estimate's next revision (CustomerCard asks). A draft with a
 * later revision was REPLACED: kept, read only, never sent.
 *
 * ⚠ IMPORT 2020 DESIGN (2026-12-23, §6.46, §6.47): 2020's Quote into a draft (ImportDesign),
 * a revised export in place of the last, and a draft's prices recalculated when asked
 * (DesignCards). Each first saves what is typed, and brings back the saved document.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock,
  AlertTriangle, Archive, ArchiveRestore, Ban, Check, ChevronLeft, ChevronRight, Copy, Download, Eye, FileText, History, MoreHorizontal, PencilLine, Printer, RotateCcw, Send, SplitSquareHorizontal,
  ThumbsDown, ThumbsUp, Trash2, Unlink,
} from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { EstimateStatus } from "@/components/EstimateStatus";
import { PILL, PILL_MAIN, PILL_MAIN_HELD, PILL_NEUTRAL, PILL_STOP, PILL_STOP_ASK, STOP_WORDS, pillToggle } from "@/components/pill";
import { estimatePath, estimateRef, settle, unknownKind, type EstimateContext, type EstimateDoc } from "@/lib/estimateDoc";
import { arizonaDateOf, estimateTotals, longDate, money } from "@/lib/estimateMath";
import type { DesignInfo } from "@/lib/design2020/record";
import { beforeSending } from "@/lib/estimateChecklist";
import { STATUS_LABEL } from "@/lib/estimateStanding";
import { acceptedOther, deciderName, draftOver, draftWords, holdText, replacedDraft, revisionName, standingRevision, standingWords, type ExistingEstimate, type RevisionFacts } from "@/lib/estimateRevisions";
import { SendDialog, type SendResult } from "./SendDialog";
import { CustomerCard, type LinkResult, type Replacing } from "./CustomerCard";
import { CUSTOM_STAGES } from "@/lib/data";
import { AcceptanceRecord, type AcceptAnswer } from "./AcceptanceRecord";
import { CancelDialog } from "./CancelDialog";
import type { EstimateEvent } from "@/lib/estimateTimeline";
import { NotesScope } from "./NotesScope";
import { PdfPages } from "./PdfPreview";
import { DesignCard, MoneyCard, RepriceDialog, ReviewCard, type Costs } from "./DesignCards";
import { ImportDesign, type Imported } from "./ImportDesign";
import { RoomsEditor, type MakerOptions, type Reveal } from "./RoomsEditor";
import { ChecklistCard, SummaryCard, TermsCard, type BuilderContext, type CustomerBooking, type Purchase } from "./SidePanels";
import { MENU_ITEM, Menu, Modal } from "./ui";

const PHOENIX = "America/Phoenix";
const clock = (at: string | null | undefined) => (at ? new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: PHOENIX }) : "");
const when = (at: string) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: PHOENIX });
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: PHOENIX });
/** A moment's day in Arizona, in full -- never its UTC date, which is tomorrow's after 5 PM. */
const longDay = (at: string) => longDate(arizonaDateOf(at));
const RENEW_MS = 30_000;
const AUTOSAVE_MS = 2_000;
const KEEPALIVE_MAX = 60_000;
const VIEWS = [["summary", "Category summary"], ["rooms", "Room totals"], ["itemized", "Itemized"]] as const;

type Member = { id: string; name: string; active: boolean };
type Me = { id: string; name: string; access: "estimates" | "manager" };
type Revision = RevisionFacts & { saved_at: string; ref: string; path: string };
/** One email of the estimate (1c). */
type SendInfo = { id: number; revision: number; ref: string; to: string; cc: string[]; state: "pending" | "sent" | "stopped"; attempts: number; last_error: string | null;
  created_at: string; sent_at: string | null; by_name: string; conversation_url: string | null; new_conversation: boolean;
  hide_state: "pending" | "done" | null; hide_error: string | null;
  link: { state: "live" | "expired" | "revoked"; until: string; revoked_at: string | null; revoked_by_name: string | null } | null };
type Answer = AcceptAnswer & { revision: number; kind: "accept" | "question" | "changes" | "pricing"; message: string; hs_state: string; hs_last_error: string | null };
type Loaded = {
  ctx: BuilderContext; booking: EstimateContext["booking"];
  team: Member[]; me: Me; today: string; number: number; ref: string; path: string; revision: number; latest: number; status: string; storedStatus: string;
  storedV: number; canceledAt: string | null; canceledBy: string | null; cancelReason: string | null; eventsMore: boolean;
  job: { id: string; name: string; stage: string } | null; events: EstimateEvent[]; revisions: Revision[]; blank: boolean; archived: boolean;
  sentAt: string | null; sentBy: string | null; decidedAt: string | null; decidedBy: string | null;
  sends: SendInfo[]; answers: Answer[]; viewedAt: string | null; lastIssued: number;
};
type Holder = { name: string; since: string | null; lost: boolean };
type Conflict = { doc: EstimateDoc; version: number; saved_by_name: string | null; saved_at: string | null };
type Mode = "editor" | "split" | "preview";
/** A Manager has looked at a price: it is off the list (lib/estimateDoc keptReviews). */
function reviewed(d: EstimateDoc, id: string): void {
  d.reviews = (d.reviews ?? []).filter((r) => r.id !== id);
  if (d.reviews.length === 0) delete d.reviews;
}

/** Send, or Mark as sent, pressed before it can be: what is missing, or why it cannot. */
type NotReady = { how: "send" | "mark"; why: string | null };

export function EstimateBuilder({ refParam }: { refParam: string }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<{ text: string; discarded: boolean; moved: { ref: string; path: string } | null } | null>(null);
  const [doc, setDocState] = useState<EstimateDoc | null>(null);
  const [dirty, setDirtyState] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "info" } | null>(null);
  const [lease, setLease] = useState<"mine" | "none" | Holder>("none");
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [bookings, setBookings] = useState<CustomerBooking[] | null>(null);
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [options, setOptions] = useState<MakerOptions | null>(null);
  const [mode, setMode] = useState<Mode>("editor");
  const [fold, setFold] = useState<string | null>(null);
  const [pdfVersion, setPdfVersion] = useState(1);
  const [confirmSent, setConfirmSent] = useState(false);
  const [guard, setGuard] = useState<"download" | "print" | null>(null);
  const [reminder, setReminder] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [undo, setUndo] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [revoking, setRevoking] = useState<SendInfo | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [notReady, setNotReady] = useState<NotReady | null>(null);
  const [designs, setDesigns] = useState<DesignInfo[]>([]);
  /** The 2020 design being imported: a new one, or in place of `replaces`. */
  const [importing, setImporting] = useState<{ replaces: DesignInfo | null; check?: boolean } | null>(null);
  /** What items cost, typed by a Manager (§6.47): by the line. Null: there is one, and it is not this person's to see. */
  const [costs, setCosts] = useState<Costs>({});
  const [repricing, setRepricing] = useState<DesignInfo | null>(null);

  const docRef = useRef<EstimateDoc | null>(null);
  const dirtyRef = useRef(false);
  const editedRef = useRef(false);
  const versionRef = useRef<number | null>(null);
  /** The save under way, and why the last one was not made (null: it was). */
  const runningRef = useRef<Promise<boolean> | null>(null);
  const saveWhyRef = useRef<string | null>(null);
  const leaseMineRef = useRef(false);
  const bookingsRef = useRef<CustomerBooking[] | null>(null);
  const loadedRef = useRef<Loaded | null>(null);
  const leftRef = useRef(false);
  const setDoc = (d: EstimateDoc) => { docRef.current = d; setDocState(d); };
  const setDirty = (v: boolean) => { dirtyRef.current = v; setDirtyState(v); };
  useEffect(() => { loadedRef.current = loaded; }, [loaded]);
  useEffect(() => { leaseMineRef.current = lease === "mine"; }, [lease]);

  /** The context a document is settled against: the settings, and the booking it names. */
  const ctxFor = useCallback((d: EstimateDoc) => {
    const l = loadedRef.current!;
    const b = (bookingsRef.current ?? []).find((x) => x.id === d.measuring.booking_id)?.snapshot
      ?? (l.booking && l.booking.id === d.measuring.booking_id ? l.booking : null);
    return { ...l.ctx, booking: b };
  }, []);

  // ── Loading ──────────────────────────────────────────────────────────────
  const takeLease = useCallback(async (ref: string, take = false): Promise<boolean> => {
    try {
      const res = await fetch(`/api/estimates/${ref}/lease`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ take }) });
      const body = await res.json().catch(() => null);
      if (res.ok && body?.ok) { setLease("mine"); return true; }
      if (res.status === 409 && body?.reason === "held") { setLease({ name: body.holder_name ?? "Someone else", since: body.since ?? null, lost: false }); return false; }
      setLease("none");
      return false;
    } catch { return false; }
  }, []);

  const load = useCallback(async (target: string = refParam) => {
    try {
      const res = await fetch(`/api/estimates/${encodeURIComponent(target)}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.context) {
        setLoadError({ text: body?.message ?? `The estimate could not be read (${res.status}).`, discarded: body?.error === "discarded",
          moved: body?.error === "moved" && body.path ? { ref: String(body.ref), path: String(body.path) } : null });
        return null;
      }
      const l: Loaded = {
        ctx: { settings: body.context.settings, rates: body.context.rates, promotions: body.context.promotions }, booking: body.context.booking ?? null,
        team: body.team, me: body.me, today: body.today, number: body.number, ref: body.ref, path: body.path, revision: body.revision, latest: body.latest_revision,
        status: body.rev.status, storedStatus: body.rev.stored_status, job: body.estimate.job, events: body.events, revisions: body.revisions,
        blank: !!body.rev.blank, archived: !!body.estimate.archived_at, sentAt: body.rev.sent_at, sentBy: body.rev.sent_by_name,
        decidedAt: body.rev.decided_at, decidedBy: body.rev.decided_by_name,
        storedV: Number(body.rev.stored_v ?? 4), canceledAt: body.rev.canceled_at ?? null, canceledBy: body.rev.canceled_by_name ?? null, cancelReason: body.rev.cancel_reason ?? null,
        eventsMore: !!body.events_more,
        sends: body.sends ?? [], answers: body.answers ?? [], viewedAt: body.viewed?.[body.revision] ?? null,
        lastIssued: Math.max(-1, ...(body.revisions as Revision[]).filter((r) => r.status !== "draft").map((r) => r.revision)),
      };
      loadedRef.current = l;
      setLoaded(l);
      setLoadError(null);
      versionRef.current = body.rev.version;
      setSavedAt(body.rev.saved_at);
      setDesigns(body.designs ?? []);
      setCosts(body.costs ?? {});
      setDoc(body.rev.doc);
      setDirty(false);
      setConflict(null);
      setPdfVersion((v) => v + 1);
      return l;
    } catch {
      setLoadError({ text: "The estimate could not be read. Check your connection and reload.", discarded: false, moved: null });
      return null;
    }
  }, [refParam]);

  useEffect(() => {
    let live = true;
    (async () => {
      const l = await load();
      if (live && l && l.storedStatus === "draft" && l.revision === l.latest && await takeLease(l.path)) {
        // ⚠ Kept at an older version: saved again in this one (nothing changes but its shape), so it can be sent.
        if (l.storedV < 4 && !l.blank) setDirty(true);
      }
    })();
    return () => { live = false; };
  }, [load, takeLease]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await fetch("/api/estimates/options");
        const body = await res.json().catch(() => null);
        if (live && res.ok && body?.byMaker) setOptions({ by: body.byMaker as MakerOptions["by"], added: Array.isArray(body.added) ? body.added as MakerOptions["added"] : [] });
      } catch { /* suggestions only */ }
    })();
    return () => { live = false; };
  }, []);

  // ── The customer's bookings and earlier purchases ────────────────────────
  const email = doc?.customer.email ?? "", phone = doc?.customer.phone ?? "";
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(async () => {
      try {
        const q = new URLSearchParams({ email, phone, estimate: estimateRef(loaded.number) });
        const res = await fetch(`/api/estimates/customer?${q}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (!res.ok) return;
        bookingsRef.current = body.bookings ?? [];
        setBookings(body.bookings ?? []);
        setPurchases(body.purchases ?? []);
      } catch { /* "Looking…" until the next change */ }
    }, 600);
    return () => clearTimeout(t);
  }, [loaded, email, phone]);

  // ── Editing ──────────────────────────────────────────────────────────────
  const issued = !!loaded && loaded.storedStatus !== "draft";
  const readOnly = !loaded || !doc || issued || loaded.revision !== loaded.latest || lease !== "mine" || conflict !== null;
  const edit = useCallback((fn: (d: EstimateDoc) => void) => {
    const cur = docRef.current;
    if (!cur || !loadedRef.current) return;
    const next = structuredClone(cur);
    fn(next);
    // New contact details: retail or trade is the server's to ask Shopify, at this save -- not the old answer's.
    if (next.customer.kind.source !== "manager" && (next.customer.email.trim() !== cur.customer.email.trim() || next.customer.phone.trim() !== cur.customer.phone.trim())) {
      next.customer.kind = unknownKind("asked of Shopify when this is saved");
    }
    setDoc(settle(next, ctxFor(next)));
    setDirty(true);
    editedRef.current = true;
    setNotice(null);
  }, [ctxFor]);

  // ── Saving ───────────────────────────────────────────────────────────────
  const adoptServer = (sent: EstimateDoc, server: EstimateDoc) => {
    const cur = docRef.current;
    if (cur === sent) { setDoc(server); setDirty(false); return; }
    // Edited meanwhile: keep the edits; take the server's answer on retail or trade if asked for the same details.
    if (cur && cur.customer.email === sent.customer.email && cur.customer.phone === sent.customer.phone && cur.customer.kind.source !== "manager") {
      setDoc({ ...cur, customer: { ...cur.customer, kind: server.customer.kind } });
    }
  };
  const refusal = (body: { error?: string; message?: string } | null, status: number) => {
    const text = body?.message ?? body?.error ?? `Not saved (${status}).`;
    if (body?.error && body.error.startsWith("credit_")) {
      const cur = docRef.current;
      if (cur?.measuring.apply_credit) edit((d) => { d.measuring.apply_credit = false; });
    }
    setNotice({ text, tone: "error" });
    saveWhyRef.current = text;
    // A later revision replaced it, made in another tab or by someone else: read only from here.
    if (body?.error === "replaced" && loadedRef.current) {
      const next = { ...loadedRef.current, latest: Math.max(loadedRef.current.latest, Number((body as { by?: unknown }).by ?? 0)) };
      loadedRef.current = next; setLoaded(next); setLease("none");
    }
  };

  const saveNow = async (opts: { over?: number; recheck?: boolean }): Promise<boolean> => {
    const l = loadedRef.current;
    const sent = docRef.current;
    if (!l || !sent) return false;
    setSaving(true);
    saveWhyRef.current = null;
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(`/api/estimates/${l.path}`, { method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ base_version: opts.over ?? versionRef.current, doc: sent, ...(opts.recheck ? { recheck_kind: true } : {}) }) });
        const body = await res.json().catch(() => null);
        if (res.ok) {
          versionRef.current = body.version;
          setSavedAt(body.saved_at);
          adoptServer(sent, body.doc);
          setPdfVersion((v) => v + 1);
          return true;
        }
        if (res.status === 409 && body?.error === "conflict") {
          setConflict({ doc: body.doc, version: body.version, saved_by_name: body.saved_by_name ?? null, saved_at: body.saved_at ?? null });
          saveWhyRef.current = `${body.saved_by_name ?? "Someone"} saved this after you opened it. Choose whose to keep, at the top.`;
          return false;
        }
        if (res.status === 409 && body?.error === "lease") {
          if (!body.live && attempt === 0 && await takeLease(l.path)) continue;   // our own lapsed: take it again, once
          setLease({ name: body.holder_name ?? "Someone else", since: body.since ?? null, lost: true });
          saveWhyRef.current = `${body.holder_name ?? "Someone else"} is editing this now, so your last changes are not saved.`;
          return false;
        }
        refusal(body, res.status);
        return false;
      }
      return false;
    } catch {
      setNotice({ text: "Not saved: the connection failed. It will try again at your next change.", tone: "error" });
      saveWhyRef.current = "Not saved: the connection failed. Try again.";
      return false;
    } finally {
      setSaving(false);
    }
  };
  /** One save at a time: asked while one is under way, it waits its turn. */
  const save = useCallback((opts: { over?: number; recheck?: boolean } = {}): Promise<boolean> => {
    const before = runningRef.current;
    const p: Promise<boolean> = (async () => { if (before) await before; return saveNow(opts); })().finally(() => { if (runningRef.current === p) runningRef.current = null; });
    runningRef.current = p;
    return p;
  }, [takeLease]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!dirty || readOnly || saving) return;
    const t = setTimeout(() => { void save(); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [doc, dirty, readOnly, saving, save]);

  /**
   * ⚠ EVERYTHING TYPED SAVED FIRST (an action works on the saved estimate): the save
   * under way waited for, then what is left saved -- typed while it ran, or refused
   * once. Null when all of it is; else why not, for the action to say.
   */
  const flush = async (): Promise<string | null> => {
    if (runningRef.current) await runningRef.current;
    for (let i = 0; i < 3 && dirtyRef.current; i++) if (!(await save())) return saveWhyRef.current ?? "Your last changes could not be saved. Try again.";
    return dirtyRef.current ? "You are still typing. Try again in a moment." : null;
  };
  /** An action that could not go on: said at the top, where the page is brought to. */
  const say = (text: string, tone: "error" | "info" = "error") => {
    setNotice({ text, tone });
    if (tone === "error") setTimeout(() => document.querySelector('[data-banner="notice"]')?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  // The lease, renewed while the page is open; lost, said plainly.
  useEffect(() => {
    if (lease !== "mine" || !loaded?.path) return;
    const ref = loaded.path;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/estimates/${ref}/lease`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const body = await res.json().catch(() => null);
        if (res.status === 409 && body?.reason === "held") setLease({ name: body.holder_name ?? "Someone else", since: body.since ?? null, lost: true });
      } catch { /* the next renewal tries again */ }
    }, RENEW_MS);
    return () => clearInterval(t);
  }, [lease, loaded?.path]);

  // Leaving: an untouched blank discarded; else what is unsaved saved and the lease let go -- ONE request.
  useEffect(() => {
    const leave = (keepalive: boolean) => {
      const l = loadedRef.current;
      if (!l || leftRef.current) return;
      if (!leaseMineRef.current) return;
      leftRef.current = true;
      if (l.blank && !editedRef.current) {
        void fetch(`/api/estimates/${l.path}/discard`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", keepalive }).catch(() => {});
        return;
      }
      if (dirtyRef.current && docRef.current && versionRef.current !== null) {
        const body = JSON.stringify({ base_version: versionRef.current, doc: docRef.current, release: true });
        if (!keepalive || body.length < KEEPALIVE_MAX) {
          void fetch(`/api/estimates/${l.path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body, keepalive }).catch(() => {});
          return;
        }
      }
      void fetch(`/api/estimates/${l.path}/lease`, { method: "DELETE", keepalive }).catch(() => {});
    };
    const beforeUnload = (e: BeforeUnloadEvent) => { if (dirtyRef.current) e.preventDefault(); };
    const pageHide = () => leave(true);
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", pageHide);
      leave(false);
    };
  }, []);

  // ── Actions ──────────────────────────────────────────────────────────────
  const post = async (path: string, body: unknown, method = "POST"): Promise<{ res: { ok: boolean; status: number }; body: any }> => { // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { res, body: await res.json().catch(() => null) };
    } catch { return { res: { ok: false, status: 0 }, body: { error: "network", message: "The connection failed, so this may not have been done. Reload to see, then try again." } }; }
  };
  const takeOver = async (h: Holder) => {
    if (!loaded) return;
    if (!window.confirm(`${h.name} is editing this${h.since ? ` (since ${clock(h.since)})` : ""}. Take over? Anything they have not saved yet is lost, and they are told.`)) return;
    if (await takeLease(loaded.path, true)) { await load(loaded.path); setLease("mine"); }
  };
  const loadTheirs = async () => { const l = await load(loaded?.path); if (l) await takeLease(l.path); };
  const saveOverTheirs = async () => { const c = conflict; if (!c) return; setConflict(null); await save({ over: c.version }); };
  const act = async (fn: () => Promise<void>) => { if (busy) return; setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const duplicate = () => act(async () => {
    if (!loaded) return;
    const why = await flush();
    if (why) { say(`Not duplicated. ${why}`); return; }
    const { res, body } = await post("/api/estimates", { duplicate: loaded.path });
    if (res.status !== 201) { say(body?.message ?? `Not duplicated (${res.status}).`); return; }
    router.push(`/estimates/${body.path}`);
  });
  const remove = () => act(async () => {
    if (!loaded) return;
    setDeleting(false);
    const { res, body } = await post(`/api/estimates/${loaded.path}`, {}, "DELETE");
    if (!res.ok) { say(body?.message ?? `Not deleted (${res.status}).`); return; }
    dirtyRef.current = false; leaseMineRef.current = false;
    router.push(body?.estimate_deleted ? "/estimates" : `/estimates/${estimateRef(loaded.number)}`);
  });
  const status = (action: string, after?: (b: Record<string, unknown>) => void) => act(async () => {
    if (!loaded) return;
    const decides = action === "approve" || action === "decline" || action === "undecide";
    const { res, body } = await post(`/api/estimates/${loaded.path}/status`, { action, ...(action === "mark_sent" ? { base_version: versionRef.current } : {}), ...(decides ? { was: loaded.storedStatus } : {}) });
    if (!res.ok) {
      // Decided, accepted or sent by someone meanwhile: what it is now, shown with why nothing was done.
      if (["changed", "accepted_exists", "customer_accepted", "not_latest", "archived"].includes(String(body?.error))) await load(loaded.path);
      setNotice({ text: body?.message ?? body?.error ?? `Not done (${res.status}).`, tone: "error" });
      return;
    }
    if (after) after(body); else await load(loaded.path);
  });
  const markSent = async () => {
    setConfirmSent(false);
    const why = await flush();
    if (why) { say(`Not marked sent. ${why}`); return; }
    await status("mark_sent", async () => { leaseMineRef.current = false; setLease("none"); await load(loadedRef.current!.path); setNotice({ text: "Marked sent. Its PDF is kept as it is now.", tone: "info" }); });
  };
  const revise = () => status("revise", (b) => router.push(`/estimates/${String(b.path)}`));
  /** Cancel (§6.38 point 2): alone, or with the revised copy -- the draft in progress, or the next revision made now. */
  const cancel = (reason: string, copy: boolean) => act(async () => {
    const l = loadedRef.current;
    if (!l) return;
    const { res, body } = await post(`/api/estimates/${l.path}/status`, { action: "cancel", reason, was: l.storedStatus, copy });
    setCanceling(false);
    if (!res.ok) {
      if (["changed", "canceled", "not_latest", "archived"].includes(String(body?.error))) await load(l.path);
      setNotice({ text: body?.message ?? body?.error ?? `Not canceled (${res.status}).`, tone: "error" });
      return;
    }
    if (body?.path) { router.push(`/estimates/${String(body.path)}`); return; }
    await load(l.path);
    setNotice(body?.copy_error ? { text: String(body.copy_error), tone: "error" } : { text: `${l.ref} is canceled. The customer's link says so from now on.`, tone: "info" });
  });
  /** Revoke one email's link (§6.36 point 5). */
  const revoke = (x: SendInfo) => act(async () => {
    const l = loadedRef.current;
    if (!l) return;
    const { res, body } = await post(`/api/estimates/${l.path}/links`, { action: "revoke", send_id: x.id });
    setRevoking(null);
    await load(l.path);
    setNotice(res.ok ? { text: `The link emailed to ${x.to} no longer works.`, tone: "info" } : { text: body?.message ?? `Not revoked (${res.status}).`, tone: "error" });
  });
  /** The whole activity history, on request. */
  const allHistory = async () => {
    const l = loadedRef.current;
    if (!l) return;
    try {
      const res = await fetch(`/api/estimates/${l.path}/history`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok || !Array.isArray(body?.events)) { setNotice({ text: body?.message ?? "The earlier entries could not be read. Try again.", tone: "error" }); return; }
      const next = { ...loadedRef.current!, events: body.events as EstimateEvent[], eventsMore: false };
      loadedRef.current = next; setLoaded(next);
    } catch { setNotice({ text: "The earlier entries could not be read. Check your connection.", tone: "error" }); }
  };
  const archive = () => {
    if (loaded?.storedStatus === "approved" && !window.confirm(`${loaded.ref} is accepted. Archive it? It leaves the list and its custom quote, and the customer's link stops working, until it is restored.`)) return;
    void status("archive");
  };
  /** Link to a quote -- with its rooms (Link & import), or replacing the estimate it has: then this draft is that number's next revision. */
  const link = async (jobId: string, importIt: boolean, replaceCustomer: boolean, replace: Replacing | null): Promise<LinkResult> => {
    if (!loaded) return { ok: false, message: "It is still loading." };
    const why = await flush();
    if (why) return { ok: false, message: `Not linked. ${why}` };
    const { res, body } = await post(`/api/estimates/${loaded.path}`, { job: jobId, ...(importIt || replace ? { base_version: versionRef.current } : {}),
      ...(importIt ? { import: true, replace_customer: replaceCustomer } : {}), ...(replace ? { replace } : {}) }, "PATCH");
    // Answered twice: it is there already.
    const there = res.ok && body?.replaced ? String(body.path) : body?.error === "moved" && body.path ? String(body.path) : null;
    if (there) { dirtyRef.current = false; leaseMineRef.current = false; leftRef.current = true; router.push(`/estimates/${there}`); return { ok: true }; }
    if (!res.ok) {
      const message = body?.message ?? body?.error ?? `Not linked (${res.status}).`;
      if (body?.error === "conflict" || body?.error === "lease" || body?.error === "not_draft") await load(loaded.path);
      return { ok: false, message, ...(body && "existing" in body ? { existing: body.existing as ExistingEstimate | null } : {}) };
    }
    await load(loaded.path);
    return { ok: true };
  };
  const unlink = async () => {
    if (!loaded || busy || !window.confirm(`Unlink ${loaded.ref} from ${loaded.job?.id}? Nothing on the estimate changes.`)) return;
    const { res, body } = await post(`/api/estimates/${loaded.path}`, { job: null }, "PATCH");
    if (!res.ok) { setNotice({ text: body?.message ?? `Not unlinked (${res.status}).`, tone: "error" }); return; }
    await load(loaded.path);
  };
  /** ⚠ SAVE & CREATE CUSTOM QUOTE, one press (§6.43 point 4): what is typed saved, the quote made of it and linked. Null when done; else why not. */
  const createJob = async (now: (what: "saving" | "creating") => void): Promise<string | null> => {
    if (!loaded) return "It is still loading.";
    now("saving");
    const why = await flush();
    if (why) return `No custom quote was made. ${why}`;
    now("creating");
    const { res, body } = await post(`/api/estimates/${estimateRef(loaded.number)}/job`, {});
    if (res.status !== 201) {
      // Linked meanwhile (another tab, someone else), or made but not linked: shown as it is.
      if (body?.error === "linked" || body?.job_id) await load(loaded.path);
      return body?.message ?? `The custom quote was not made (${res.status}).`;
    }
    await load(loaded.path);
    const problems = Array.isArray(body?.room_problems) && body.room_problems.length ? ` Some rooms were not added to its specs: ${body.room_problems.join("; ")}.` : "";
    say(`Saved, and custom quote ${body.job_id} made from this estimate, claimed by you and linked.${problems}`, problems ? "error" : "info");
    return null;
  };
  /** Send estimate: what holds it said first; else everything typed saved, then the Review. */
  const openSend = async (why: string | null, missing: boolean) => {
    if (why || missing) { setNotReady({ how: "send", why }); return; }
    const refused = await flush();
    if (refused) { say(`Not sent. ${refused}`); return; }
    setSending(true);
  };
  /** A 2020 design, or a recalculation: what is typed saved first, then its window. */
  const openDesign = async (go: () => void) => {
    const why = await flush();
    if (why) { say(`Not opened. ${why}`); return; }
    go();
  };
  const designDone = (r: Imported, words: string) => {
    setImporting(null); setRepricing(null);
    versionRef.current = r.version;
    setSavedAt(r.saved_at); setDoc(r.doc); setDirty(false); setDesigns(r.designs); setPdfVersion((v) => v + 1);
    editedRef.current = true;
    say(words, "info");
    if (loadedRef.current) { const next = { ...loadedRef.current, blank: false }; loadedRef.current = next; setLoaded(next); }
    // Its first group opened, to look over; and what was done, on the activity history.
    const id = r.designs[r.designs.length - 1]?.id, of = (c: EstimateDoc["rooms"][number]["categories"][number]) => c.lines.some((l) => l.source.kind === "design" && l.source.import_id === id);
    const room = r.doc.rooms.find((x) => x.categories.some(of));
    if (room) { setReveal((v) => ({ room: room.id, category: room.categories.find(of)!.id, n: (v?.n ?? 0) + 1 })); setTimeout(() => document.querySelector(`[data-panel="room.${room.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }
    void allHistory();
  };
  const designRefused = () => { void (async () => { const l = await load(loadedRef.current?.path); if (l && l.storedStatus === "draft") await takeLease(l.path); })(); };
  const sendDone = async (r: SendResult) => {
    setSending(false);
    if (r.froze) { leaseMineRef.current = false; setLease("none"); }
    await load(loadedRef.current!.path);
    setNotice(r.state === "sent"
      ? { text: "Emailed through Help Scout. Its PDF is kept as it was sent.", tone: "info" }
      : { text: `Sent, but NOT EMAILED yet: ${r.error ?? "Help Scout did not take it"}. Retry below; the OMS also tries again every 15 minutes.`, tone: "error" });
  };
  const retry = (id: number) => act(async () => {
    if (!loaded) return;
    const { res, body } = await post(`/api/estimates/${loaded.path}/send`, { action: "retry", send_id: id });
    await load(loaded.path);
    if (!res.ok) { setNotice({ text: body?.message ?? `Not retried (${res.status}).`, tone: "error" }); return; }
    setNotice(body.state === "sent" ? { text: "Emailed through Help Scout.", tone: "info" }
      : { text: body.busy ? "It is being sent right now; look again in a minute." : `Still not emailed: ${body.error ?? "Help Scout did not take it"}.`, tone: "error" });
  });
  const recheck = async () => {
    setRechecking(true);
    try { if (!(await save({ recheck: true })) && saveWhyRef.current) say(saveWhyRef.current); } finally { setRechecking(false); }
  };
  const pdfUrl = (view?: string) => (loaded ? `/api/estimates/${loaded.path}/pdf${view ? `?view=${view}` : ""}` : "");
  /** Download or Print the saved estimate -- asked first while a draft is not ready to send (it may go to a customer by hand). */
  const takePdf = async (how: "download" | "print", asked = false) => {
    const l = loadedRef.current, d = docRef.current;
    if (!l || !d) return;
    const draft = l.storedStatus === "draft";
    if (draft && !asked && beforeSending(d, estimateTotals(d), { forSend: false, linked: !!l.job }).some((i) => i.level === "required")) { setGuard(how); return; }
    setGuard(null);
    const why = await flush();
    if (why) { say(`${how === "print" ? "Not printed" : "Not downloaded"}. ${why}`); return; }
    if (how === "print") { window.open(pdfUrl(), "_blank", "noopener"); return; }
    window.location.href = `${pdfUrl()}?download=1`;
    if (draft && l.revision === l.latest) setReminder(true);
  };
  /** To the field a Before-sending item is about; its room and category opened first when they are folded. */
  const jump = (target: string) => {
    const [what, id] = target.split(".");
    const room = !["room", "quantity", "finish", "category", "groupdiscount", "line"].includes(what) ? undefined : docRef.current?.rooms.find((r) => r.id === id
      || r.finishes.some((f) => f.id === id) || r.categories.some((c) => c.id === id || c.lines.some((l) => l.id === id)));
    if (!room) { land(target); return; }
    const cat = room.categories.find((c) => c.id === id || c.lines.some((l) => l.id === id));
    setReveal((v) => ({ room: room.id, category: cat?.id ?? null, n: (v?.n ?? 0) + 1 }));
    setTimeout(() => land(target), 60);
  };
  const land = (target: string) => {
    const fold0 = target.split(".")[0];
    // The customer card's own fields are not on the page while it is folded: opened first.
    const folded = ["customer", "job", "prepared_by"].includes(fold0) ? document.querySelector('[data-panel="customer"][data-folded]') : null;
    if (folded instanceof HTMLElement) { folded.click(); setTimeout(() => land(target), 80); return; }
    if (["discount", "delivery", "measuring", "tax"].includes(fold0)) { setFold(fold0); document.querySelector(`[data-panel="terms"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    const sel = ["room", "finish", "line", "category", "groupdiscount", "quantity"].includes(fold0)
      ? `[data-field^="${target.split(".").slice(0, 2).join(".")}"]` : `[data-field="${target}"], [data-panel="${fold0 === "customer" ? "customer" : fold0}"]`;
    const el = document.querySelector(sel) ?? document.querySelector(`[data-panel="${fold0}"]`) ?? document.querySelector("[data-rooms]");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    const input = el instanceof HTMLInputElement || el instanceof HTMLSelectElement ? el : el?.querySelector("input, select, textarea");
    if (input instanceof HTMLElement) setTimeout(() => input.focus(), 350);
  };

  // ── Rendering ────────────────────────────────────────────────────────────
  const totals = useMemo(() => (doc ? estimateTotals(doc) : null), [doc]);
  const linked = !!loaded?.job;
  const checklist = useMemo(() => (doc && totals ? beforeSending(doc, totals, { forSend: false, linked }) : []), [doc, totals, linked]);
  if (loadError) {
    return (
      <>
        <PageHeader eyebrow="Estimates" title={refParam} />
        <div className="px-6 lg:px-8 flex flex-col gap-3 items-start">
          <div className="glass rounded-brand p-4 text-[13px]" style={{ color: loadError.discarded ? "rgba(240,236,228,0.85)" : "#e89090" }} data-load-error>{loadError.text}</div>
          <div className="flex gap-2">
            {loadError.discarded && <Link href="/estimates/new" className={PILL_MAIN}>New estimate</Link>}
            {loadError.moved && <Link href={`/estimates/${loadError.moved.path}`} className={PILL_MAIN}>Open {loadError.moved.ref}</Link>}
            <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All estimates</Link>
          </div>
        </div>
      </>
    );
  }
  if (!loaded || !doc || !totals) return <div className="px-6 lg:px-8 pt-8 text-[13px] text-cream/60">Loading the estimate…</div>;

  const manager = loaded.me.access === "manager";
  const holder = typeof lease === "object" ? lease : null;
  const latest = loaded.revision === loaded.latest;
  const stateText = saving ? "Saving…" : dirty ? "Unsaved" : savedAt ? "Saved" : "";
  const pdfBusy = dirty || saving;
  const sent = loaded.storedStatus;
  // ⚠ What the customer has, the draft in progress over it, and the accepted revision that holds any other (lib/estimateRevisions).
  const standing = standingRevision(loaded.revisions), draft = draftOver(loaded.revisions), accepted = acceptedOther(loaded.revisions, loaded.revision);
  const isStanding = issued && loaded.revision === loaded.lastIssued;
  const hold = accepted ? holdText(loaded.number, accepted.revision) : null;
  // ⚠ A draft a later revision replaced (§6.43 point 5): kept, read only, never sent.
  const replaced = replacedDraft({ revision: loaded.revision, status: sent }, [...loaded.revisions, { revision: loaded.latest, status: "" }]);
  // ⚠ Send (the latest draft, yours to edit; or the latest sent revision again) and Mark as sent are never greyed:
  // why it cannot be sent at all -- in words -- or what is still missing, each opening its field (§6.43 point 3).
  const barred = loaded.archived ? "It is archived. Restore it first (More)."
    : hold ?? (sent === "canceled" ? "It is canceled. Make a revised copy, and send that."
    : replaced ? `${revisionName(loaded.latest)} replaced this draft, so it is not sent. Open that one.`
    : issued ? (isStanding ? null : `${estimateRef(loaded.number, loaded.lastIssued)} was sent after it. Send that one again.`)
    : conflict ? `${conflict.saved_by_name ?? "Someone"} saved this after you opened it. Choose whose to keep, at the top.`
    : holder ? `${holder.name} is editing this. Take over to send it, or ask them to.`
    : readOnly ? "It is read-only here. Reload the page to edit it." : null);
  // ⚠ Prices a Manager is to look at hold both, and the buttons look it (Garrett, 2026-12-23, §6.47). Pressed, they still say why.
  const reviews = issued ? 0 : doc.reviews?.length ?? 0, reviewWords = reviews === 1 ? "1 price to review" : `${reviews} prices to review`;
  const missing = issued ? (loaded.job ? [] : checklist.filter((i) => i.key === "job")) : checklist.filter((i) => i.level === "required");
  // ⚠ ACCEPTED IS FINAL: a team member's own mark goes back to sent; the customer's own acceptance never does (the database holds it).
  const mine = loaded.revisions.find((r) => r.revision === loaded.revision);
  const canceled = sent === "canceled", decided = deciderName(loaded.decidedBy);
  const cancelable = isStanding && !canceled && !loaded.archived;
  const reviseName = `R${loaded.latest + 1}`;
  const jobLate = !!loaded.job && CUSTOM_STAGES.indexOf(loaded.job.stage as (typeof CUSTOM_STAGES)[number]) >= CUSTOM_STAGES.indexOf("Ordered");
  const cancelWords = sent === "approved"
    ? `${decided || "Someone"} ${mine?.online ? "accepted" : "marked"} ${loaded.ref}${mine?.online ? " online" : " accepted"}${loaded.decidedAt ? ` on ${longDay(loaded.decidedAt)}` : ""}, for ${money(mine?.total_cents ?? totals.total)}.`
    : `${loaded.ref} was sent${loaded.sentAt ? ` on ${longDay(loaded.sentAt)}` : ""} for ${money(mine?.total_cents ?? totals.total)}${sent === "declined" ? " and declined" : ", and is not accepted"}.`;
  const mySends = loaded.sends.filter((x) => x.revision === loaded.revision);

  /** What a draft still waits for, said under its total. */
  const unsent = { reviews: sent === "draft" ? reviews : 0, missing: sent === "draft" && missing.length > 0 };

  const editorMain = (
    <div className="flex flex-col gap-3 min-w-0">
      <CustomerCard doc={doc} edit={edit} readOnly={readOnly} team={loaded.team} me={loaded.me} job={loaded.job}
        issued={issued} ownRef={estimateRef(loaded.number)} onLink={link} onUnlink={() => void unlink()} onRecheck={() => void recheck()} rechecking={rechecking} onCreateJob={createJob}
        kept={loaded.revisions.some((r) => r.status === "approved") ? estimateRef(loaded.number, loaded.revisions.find((r) => r.status === "approved")!.revision) : null} />
      <RoomsEditor doc={doc} edit={edit} readOnly={readOnly} manager={manager} options={options} costs={costs} reveal={reveal} onImport={() => void openDesign(() => setImporting({ replaces: null }))}
        onNotes={() => document.getElementById("estimate-notes")?.scrollIntoView({ behavior: "smooth" })} />
      <NotesScope doc={doc} edit={edit} readOnly={readOnly} events={loaded.events} number={loaded.number} revision={loaded.revision} more={loaded.eventsMore} onMore={allHistory} />
    </div>
  );
  const sideColumn = (
    <div className="flex flex-col gap-3 xl:sticky xl:top-4 xl:self-start">
      <SummaryCard doc={doc} totals={totals} held={unsent} />
      <TermsCard doc={doc} edit={edit} readOnly={readOnly} manager={manager} ctx={loaded.ctx} totals={totals} bookings={bookings} purchases={purchases}
        ownRef={estimateRef(loaded.number)} job={loaded.job} open={fold} setOpen={setFold} />
      <ReviewCard doc={doc} manager={manager} readOnly={readOnly}
        onUse={(r, cents) => edit((d) => { for (const l of d.rooms.flatMap((x) => x.categories.flatMap((c) => c.lines))) if (l.id === r.id) l.unit_cents = cents; reviewed(d, r.id); })} onDone={(r) => edit((d) => reviewed(d, r.id))} />
      {manager && <MoneyCard doc={doc} totals={totals} designs={designs} costs={costs} path={loaded.path} onCosts={setCosts} beforeCost={flush} />}
      <DesignCard designs={designs} path={loaded.path} readOnly={readOnly} onCheck={(d) => void openDesign(() => setImporting({ replaces: d, check: true }))} onRevise={(d) => void openDesign(() => setImporting({ replaces: d }))} onReprice={(d) => void openDesign(() => setRepricing(d))} />
      <ChecklistCard items={checklist} onJump={jump} />
    </div>
  );

  return (
    <>
      <PageHeader eyebrow="Estimates" title={loaded.ref} whole right={
        <div className="flex flex-wrap items-center gap-2">
          <EstimateStatus status={loaded.archived ? "archived" : loaded.status} />
          <span className="text-[12px] text-cream/65 min-w-[64px] inline-flex items-center gap-1" data-save-state title={savedAt ? `Saved ${clock(savedAt)}` : undefined}>
            {stateText}{stateText === "Saved" && <Check className="w-3.5 h-3.5" />}
          </span>
          <div className="flex gap-1 rounded-full border border-white/12 p-0.5" role="group" aria-label="Editor, split view or preview">
            <button type="button" aria-pressed={mode === "editor"} onClick={() => setMode("editor")} className={pillToggle(mode === "editor")}><PencilLine className="w-3.5 h-3.5 mr-1" />Editor</button>
            <button type="button" aria-pressed={mode === "split"} onClick={() => setMode("split")} className={pillToggle(mode === "split")}><SplitSquareHorizontal className="w-3.5 h-3.5 mr-1" />Split view</button>
            <button type="button" aria-pressed={mode === "preview"} onClick={() => setMode("preview")} className={pillToggle(mode === "preview")}><Eye className="w-3.5 h-3.5 mr-1" />Preview</button>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] text-cream/60">Print view
            <select className="bg-white/5 border border-white/14 rounded-full px-2.5 py-1 text-[12px] text-cream" value={doc.view} disabled={readOnly} aria-label="Print view"
              onChange={(e) => { const v = e.target.value as EstimateDoc["view"]; edit((d) => { d.view = v; }); }}>
              {VIEWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></label>
          {reviews > 0 && <button type="button" className="inline-flex items-center gap-1.5 text-[12px] rounded-full border px-2.5 py-1 whitespace-nowrap" style={{ color: "#e8b56a", borderColor: "#e8b56a66" }} data-action="to-reviews" onClick={() => { setMode("editor"); setTimeout(() => jump("reviews"), 60); }}><AlertTriangle className="w-3.5 h-3.5" />{reviewWords}</button>}
          <button type="button" className={reviews > 0 ? PILL_MAIN_HELD : PILL_MAIN} disabled={busy} aria-disabled={reviews > 0 || undefined} title={reviews > 0 ? "A Manager reviews the prices first." : undefined} data-action="send" onClick={() => void openSend(barred, missing.length > 0)}>
            {reviews > 0 ? <Lock className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}{issued ? "Send again" : "Send estimate"}
          </button>
          <Menu label="More" button={<button type="button" className={PILL} aria-label="More"><MoreHorizontal className="w-3.5 h-3.5" /></button>}>
            {(close) => (
              <>
                <button type="button" className={MENU_ITEM} onClick={() => { close(); void takePdf("download"); }}><Download className="w-4 h-4" />Download PDF</button>
                <button type="button" className={MENU_ITEM} onClick={() => { close(); void takePdf("print"); }}><Printer className="w-4 h-4" />Print</button>
                <button type="button" className={MENU_ITEM} onClick={() => { close(); void duplicate(); }}><Copy className="w-4 h-4" />Duplicate estimate</button>
                <button type="button" className={MENU_ITEM} onClick={() => { close(); document.getElementById("estimate-history")?.scrollIntoView({ behavior: "smooth" }); setMode("editor"); }}><History className="w-4 h-4" />Activity history</button>
                {sent === "draft" && latest && (
                  <button type="button" className={MENU_ITEM} aria-disabled={reviews > 0 || undefined} data-action="mark-sent" onClick={() => { close(); if (barred || missing.length) setNotReady({ how: "mark", why: barred }); else setConfirmSent(true); }}>
                    {reviews > 0 ? <Lock className="w-4 h-4 text-cream/60" /> : <Check className="w-4 h-4" />}{reviews > 0 ? <span><span className="text-cream/60">Mark as sent</span><span className="block text-[11.5px]" style={{ color: "#e8b56a" }}>After the Manager review</span></span> : "Mark as sent"}</button>
                )}
                {isStanding && (
                  <>
                    {(sent === "sent" || sent === "declined") && <button type="button" className={MENU_ITEM} onClick={() => { close(); void status("approve"); }}><ThumbsUp className="w-4 h-4" />Mark accepted</button>}
                    {sent === "sent" && <button type="button" className={MENU_ITEM} onClick={() => { close(); void status("decline"); }}><ThumbsDown className="w-4 h-4" />Mark declined</button>}
                    {(sent === "declined" || (sent === "approved" && !mine?.online)) && <button type="button" className={MENU_ITEM} onClick={() => { close(); if (sent === "approved") setUndo(true); else void status("undecide"); }}><RotateCcw className="w-4 h-4" />Back to sent</button>}
                    {latest && sent !== "approved" && <button type="button" className={MENU_ITEM} data-action="revise" onClick={() => { close(); void revise(); }}><FileText className="w-4 h-4" />{canceled ? `Make a revised copy (${reviseName})` : `Revise (${reviseName})`}</button>}
                    {cancelable && <button type="button" className={MENU_ITEM} style={{ color: STOP_WORDS }} data-action="cancel" onClick={() => { close(); setCanceling(true); }}><Ban className="w-4 h-4" />Cancel estimate</button>}
                    {loaded.archived
                      ? <button type="button" className={MENU_ITEM} onClick={() => { close(); void status("restore"); }}><ArchiveRestore className="w-4 h-4" />Restore</button>
                      : <button type="button" className={MENU_ITEM} onClick={() => { close(); archive(); }}><Archive className="w-4 h-4" />Archive</button>}
                  </>
                )}
                {manager && sent === "draft" && latest && (
                  <button type="button" className={`${MENU_ITEM} border-t border-white/10 mt-1`} style={{ color: STOP_WORDS }} data-action="delete-draft" onClick={() => { close(); setDeleting(true); }}><Trash2 className="w-4 h-4" />Delete draft</button>
                )}
              </>
            )}
          </Menu>
          <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All</Link>
        </div>
      } />
      <div className="px-6 lg:px-8 pb-12 flex flex-col gap-3">
        {loaded.revisions.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-cream/65" data-revisions>
            <span>Revisions:</span>
            {loaded.revisions.map((r) => (
              <Link key={r.path} href={`/estimates/${r.path}`} className={pillToggle(r.revision === loaded.revision)} data-revision={r.path}>{revisionName(r.revision)} · {STATUS_LABEL[r.shown] ?? r.status}</Link>
            ))}
          </div>
        )}
        {holder && (
          <div className="glass rounded-brand px-4 py-2.5 text-[13px] flex items-center gap-3" style={{ color: "#e8b56a" }} data-banner="lease">
            <span className="flex-1">{holder.lost
              ? `${holder.name} took this over${holder.since ? ` at ${clock(holder.since)}` : ""}. Your changes since your last save were not saved; it is read-only here now.`
              : `${holder.name} is editing this${holder.since ? ` (since ${clock(holder.since)})` : ""}. It is read-only here.`}</span>
            {sent === "draft" && <button type="button" onClick={() => void takeOver(holder)} className={PILL_MAIN}>Take over</button>}
          </div>
        )}
        {conflict && (
          <div className="glass rounded-brand px-4 py-2.5 text-[13px] flex flex-wrap items-center gap-3" style={{ color: "#e8b56a" }} data-banner="conflict">
            <span className="flex-1">{conflict.saved_by_name ?? "Someone"} saved this{conflict.saved_at ? ` at ${clock(conflict.saved_at)}` : ""}, after you opened it. Your changes are not saved.</span>
            <button type="button" onClick={() => void loadTheirs()} className={PILL}>Load theirs (yours dropped)</button>
            <button type="button" onClick={() => void saveOverTheirs()} className={PILL}>Save yours over theirs</button>
          </div>
        )}
        {replaced && (
          <div className="glass rounded-brand px-4 py-2.5 text-[13px] text-cream/85 flex flex-wrap items-center gap-3" data-banner="replaced">
            <span className="flex-1">{revisionName(loaded.latest)} replaced this draft. It was never sent, and is kept as it was.</span>
            <Link className={PILL} href={`/estimates/${estimatePath(loaded.number, loaded.latest)}`}>Open {revisionName(loaded.latest)}</Link>
          </div>
        )}
        {!issued && !replaced && standing && standing.status !== "draft" && (
          <div className="glass rounded-brand px-4 py-2.5 text-[13px] text-cream/85 flex flex-wrap items-center gap-3" data-banner="standing">
            <span className="flex-1">{standingWords(standing, loaded.today)}. {draftWords(loaded.revision, totals.total, standing.total_cents)}.
              {hold && <span className="block text-[12.5px] mt-0.5" style={{ color: "#e8b56a" }} data-hold>An accepted estimate is not replaced: cancel it first, and this draft becomes the revised copy.</span>}</span>
            <Link className={PILL} href={`/estimates/${standing.path}`}>Open {standing.revision === 0 ? "the Original" : revisionName(standing.revision)}</Link>
          </div>
        )}
        {issued && (
          <div className="glass rounded-brand px-4 py-2.5 text-[13px] text-cream/80 flex flex-wrap items-center gap-3" data-banner="issued">
            <span className="flex-1">
              {loaded.status === "expired" ? "Expired: " : loaded.status === "superseded" ? "Outdated: " : ""}{`Sent${loaded.sentAt ? ` ${longDay(loaded.sentAt)}` : ""}${loaded.sentBy ? ` by ${loaded.sentBy}` : ""}`}
              {loaded.viewedAt ? ` · viewed ${day(loaded.viewedAt)}` : ""}
              {loaded.decidedAt ? ` · ${mine?.online ? "accepted" : sent === "declined" ? "declined" : canceled ? "decided" : "marked accepted"} ${longDay(loaded.decidedAt)}${decided ? ` by ${decided}` : ""}${mine?.online ? ", online" : ""}` : ""}
              {canceled ? ` · canceled${loaded.canceledAt ? ` ${longDay(loaded.canceledAt)}` : ""}${loaded.canceledBy ? ` by ${loaded.canceledBy}` : ""}` : ""}. This revision is kept as it was sent and cannot change.
              {canceled && <span className="block text-[12.5px] text-cream/65 mt-0.5" data-cancel-reason>Why: {loaded.cancelReason}</span>}
              {sent === "approved" && isStanding && <span className="block text-[12.5px] text-cream/65 mt-0.5" data-final>Accepted is final. Small changes go on the purchase order or contract; cancel it if the project needs a new estimate.</span>}
              {isStanding && draft && <span className="block text-[12.5px] text-cream/65 mt-0.5" data-draft-over>{draftWords(draft.revision, draft.total_cents, mine?.total_cents ?? 0)}. {canceled ? "Send it, and the customer has their revised estimate." : "The customer still has this one."}</span>}
            </span>
            {isStanding && draft && <Link className={PILL} href={`/estimates/${draft.path}`}>Open {revisionName(draft.revision)}</Link>}
            {cancelable && sent === "approved" && <button type="button" className={PILL_STOP_ASK} disabled={busy} data-action="cancel-banner" onClick={() => setCanceling(true)}><Ban className="w-3.5 h-3.5" />Cancel estimate</button>}
            {latest && sent !== "approved" && <button type="button" className={PILL_MAIN} data-action="revise-banner" onClick={() => void revise()} disabled={busy}><FileText className="w-3.5 h-3.5" />{canceled ? "Make a revised copy" : "Revise"}</button>}
          </div>
        )}
        {(mySends.length > 0 || loaded.answers.some((a) => a.revision === loaded.revision)) && (
          <div className="glass rounded-brand px-4 py-2.5 text-[12.5px] text-cream/80 flex flex-col gap-1.5" data-banner="emails">
            {mySends.slice(0, 5).map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-2" data-send={x.id} data-send-state={x.state}>
                {/* ⚠ FIRST on its line, never under Revise (1d): the line goes when the email is sent, and a click meant for it made a revision. */}
                {x.state === "pending" && <button type="button" className={PILL} disabled={busy} onClick={() => void retry(x.id)}>Retry</button>}
                {x.state === "sent"
                  ? <span className="flex-1">Emailed to {x.to}{x.cc.length ? ` (cc ${x.cc.join(", ")})` : ""} {x.sent_at ? when(x.sent_at) : ""} by {x.by_name}{x.new_conversation ? ", a new conversation" : ""}
                      {x.conversation_url && <> · <a className="underline" href={x.conversation_url} target="_blank" rel="noreferrer">Help Scout</a></>}
                      {x.hide_state === "done" ? " · hidden from later emails" : ""}</span>
                  : x.state === "stopped" ? <span className="flex-1 text-cream/65">Never emailed to {x.to}: {canceled ? "it was canceled" : "a newer revision was sent"} first.</span>
                  : <span className="flex-1" style={{ color: "#e89090" }}>Not emailed to {x.to} yet{x.last_error ? `: ${x.last_error}` : ""}. The OMS tries again every 15 minutes.</span>}
                {x.link && (
                  <span className="inline-flex items-center gap-2 text-[11.5px] text-cream/60" data-link-state={x.link.state}>
                    {x.link.state === "live" ? (canceled ? "Its link says it is canceled" : !isStanding ? "Its link says it is outdated" : `Link works through ${day(`${x.link.until}T19:00:00Z`)}`) : x.link.state === "expired" ? "Link expired after 90 days"
                      : `Link revoked${x.link.revoked_at ? ` ${day(x.link.revoked_at)}` : ""}${x.link.revoked_by_name ? ` by ${x.link.revoked_by_name}` : ""}`}
                    {x.link.state === "live" && isStanding && !canceled && <button type="button" className={PILL_STOP_ASK} disabled={busy} data-action="revoke" onClick={() => setRevoking(x)}><Unlink className="w-3 h-3" />Revoke link</button>}
                  </span>
                )}
                {x.hide_state === "pending" && x.hide_error && <span className="w-full text-[11.5px]" style={{ color: "#e8b56a" }}>Not hidden from later emails yet: {x.hide_error}. Retried every 15 minutes.</span>}
              </div>
            ))}
            {loaded.answers.filter((a) => a.revision === loaded.revision).slice(0, 5).map((a) => a.kind === "accept" ? (
              <div key={`a${a.id}`} data-answer="accept"><AcceptanceRecord a={a} customer={doc.customer.name} />
                {a.hs_state === "pending" && a.hs_last_error ? <span className="ml-5 text-[11.5px]" style={{ color: "#e8b56a" }}>Not in Help Scout yet ({a.hs_last_error})</span> : null}</div>
            ) : (
              <div key={`a${a.id}`} className="flex flex-wrap gap-2" data-answer={a.kind}>
                <span className="flex-1">{`${a.name || "The customer"} ${a.kind === "changes" ? "requested changes" : a.kind === "pricing" ? "asked for updated pricing" : "asked a question"}: “${a.message.slice(0, 200)}”`} · {when(a.at)}
                  {a.hs_state === "pending" && a.hs_last_error ? <span style={{ color: "#e8b56a" }}> · not in Help Scout yet ({a.hs_last_error})</span> : ""}</span>
              </div>
            ))}
          </div>
        )}
        {issued && !isStanding && <div className="glass rounded-brand px-4 py-2.5 text-[13px] text-cream/75" data-banner="earlier">An earlier revision: {estimateRef(loaded.number, loaded.lastIssued)} was sent after it. <Link className="underline" href={`/estimates/${estimatePath(loaded.number, loaded.lastIssued)}`}>Open it</Link>.</div>}
        {notice && <div className="glass rounded-brand px-4 py-2.5 text-[13px]" style={{ color: notice.tone === "error" ? "#e89090" : "rgba(240,236,228,0.85)" }} data-banner="notice">{notice.text}</div>}
        {reminder && sent === "draft" && latest && (
          <div className="glass rounded-brand px-4 py-2.5 text-[13px] text-cream/85 flex flex-wrap items-center gap-3" data-banner="reminder">
            <span className="flex-1">Sending it yourself? Mark as sent keeps this PDF and locks the revision.</span>
            <button type="button" className={PILL_MAIN} onClick={() => { if (barred || missing.length) { setNotReady({ how: "mark", why: barred }); return; } setReminder(false); setConfirmSent(true); }}><Check className="w-3.5 h-3.5" />Mark as sent</button>
            <button type="button" className={PILL} onClick={() => setReminder(false)}>Not now</button>
          </div>
        )}

        {mode === "editor" && (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-3 items-start">{editorMain}{sideColumn}</div>
        )}
        {mode === "split" && (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3 items-start">
            <div className="flex flex-col gap-3 min-w-0">{editorMain}<SummaryCard doc={doc} totals={totals} held={unsent} /></div>
            <div className="xl:sticky xl:top-4 xl:self-start" data-split-preview>
              <PdfPages url={`${pdfUrl(doc.view)}&v=${pdfVersion}`} busy={pdfBusy} label={`${loaded.ref}, ${VIEWS.find(([v]) => v === doc.view)?.[1]}`} />
            </div>
          </div>
        )}
        {mode === "preview" && (
          <div data-preview>
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="font-display text-[24px] text-cream">Customer print views</h2>
              <span className="text-[13px] text-cream/65">{loaded.ref}  ·  {doc.customer.name}</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {VIEWS.map(([v, l]) => (
                <section key={v} className="glass-sage rounded-panel px-4 py-3.5" data-print-view={v}>
                  <div className="flex items-center justify-between mb-2.5">
                    <h3 className="font-display text-[19px] text-cream">{l}</h3>
                    {doc.view === v ? <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-cream/85">Default</span>
                      : !readOnly && <button type="button" className="text-[11px] text-cream/60 hover:text-cream" onClick={() => edit((d) => { d.view = v; })}>Make default</button>}
                  </div>
                  <PdfPages url={`${pdfUrl(v)}&v=${pdfVersion}`} busy={pdfBusy} label={`${loaded.ref}, ${l}`} />
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
      {importing && <ImportDesign path={loaded.path} refText={loaded.ref} version={() => versionRef.current} rooms={doc.rooms.map((r) => r.name)} check={!!importing.check} canImport={!readOnly} replaces={importing.replaces ? { id: importing.replaces.id, file_name: importing.replaces.file_name } : null}
        onClose={() => setImporting(null)} onDone={designDone} onRefused={designRefused} />}
      {repricing && <RepriceDialog design={repricing} path={loaded.path} version={() => versionRef.current} onClose={() => setRepricing(null)} onDone={designDone} onRefused={designRefused} />}
      {notReady && (
        <Modal title={notReady.why ? (notReady.how === "send" ? "This cannot be sent" : "This cannot be marked sent") : "Not ready to send yet"} kicker={loaded.ref} onClose={() => setNotReady(null)} footer={
          <button type="button" className={PILL} onClick={() => setNotReady(null)}>Close</button>
        }>
          {notReady.why ? <p className="text-[13.5px] text-cream/85" data-not-sendable>{notReady.why}</p> : (
            <>
              <ul className="flex flex-col" data-not-ready>
                {missing.map((i) => (
                  <li key={i.key} className="border-b border-white/10">
                    <button type="button" onClick={() => { setNotReady(null); setMode((m) => (m === "preview" || i.target === "reviews" ? "editor" : m)); setTimeout(() => jump(i.target), 60); }} className="w-full flex items-center gap-2.5 py-2 text-left text-[14px] text-cream hover:bg-white/5" data-missing={i.key}>
                      <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: "#e8b56a" }} /><span className="flex-1">{i.text}</span><ChevronRight className="w-4 h-4 text-cream/55" /></button>
                  </li>
                ))}
              </ul>
              <p className="text-[12.5px] text-cream/65 mt-2.5">{missing.length ? "Press one to go to it." : "Nothing is missing now. Close this, and send it."}</p>
            </>
          )}
        </Modal>
      )}
      {guard && (
        <Modal title="Not ready to send" kicker={loaded.ref} onClose={() => setGuard(null)} footer={
          <>
            <button type="button" className={PILL} onClick={() => setGuard(null)}>Cancel</button>
            <button type="button" className={PILL_MAIN} onClick={() => void takePdf(guard, true)}>
              {guard === "print" ? <><Printer className="w-3.5 h-3.5" />Print anyway</> : <><Download className="w-3.5 h-3.5" />Download anyway</>}
            </button>
          </>
        }>
          <p className="text-[13.5px] text-cream/85 mb-2">Before sending still needs:</p>
          <ul className="flex flex-col gap-1 mb-2" data-guard-items>
            {checklist.filter((i) => i.level === "required").map((i) => (
              <li key={i.key} className="text-[13px] flex items-start gap-2" style={{ color: "#e8b56a" }}><span aria-hidden="true">•</span>{i.text}</li>
            ))}
          </ul>
          <p className="text-[12.5px] text-cream/65">The PDF is exactly what a customer would receive. {guard === "print" ? "Printing" : "Downloading"} changes nothing on the estimate.</p>
        </Modal>
      )}
      {sending && <SendDialog refText={loaded.ref} path={loaded.path} onClose={(refused) => { setSending(false); if (refused) void load(loaded.path); }} onDone={(r) => void sendDone(r)} />}
      {undo && (
        <Modal title="Back to sent" kicker={loaded.ref} onClose={() => setUndo(false)} footer={
          <>
            <button type="button" className={PILL} onClick={() => setUndo(false)}>Keep it accepted</button>
            <button type="button" className={PILL_STOP} disabled={busy} data-action="undo-acceptance" onClick={() => { setUndo(false); void status("undecide"); }}>
              <RotateCcw className="w-3.5 h-3.5" />Back to sent</button>
          </>
        }>
          <p className="text-[13.5px] text-cream/85 mb-2">{decided || "Someone"} marked {loaded.ref} accepted{loaded.decidedAt ? ` on ${longDay(loaded.decidedAt)}` : ""}, for {money(mine?.total_cents ?? totals.total)}. If that was a mistake, put it back to sent.</p>
          <p className="text-[12.5px] text-cream/65">Who marked it and when stay on the activity history. The job&rsquo;s follow-up closes. If the project needs a new estimate, cancel this one instead.</p>
        </Modal>
      )}
      {canceling && (
        <CancelDialog refText={loaded.ref} standing={cancelWords} accepted={sent === "approved"} job={loaded.job} late={jobLate} draft={draft ? revisionName(draft.revision) : null}
          busy={busy} onClose={() => setCanceling(false)} onCancel={(reason, copy) => void cancel(reason, copy)} />
      )}
      {deleting && (
        <Modal title="Delete draft" kicker={loaded.ref} onClose={() => setDeleting(false)} footer={
          <>
            <button type="button" className={PILL} onClick={() => setDeleting(false)}>Keep it</button>
            <button type="button" className={PILL_STOP} disabled={busy} data-action="delete-confirm" onClick={() => void remove()}><Trash2 className="w-3.5 h-3.5" />Delete draft</button>
          </>
        }>
          <p className="text-[13.5px] text-cream/85">Delete {loaded.ref}, a draft of {money(totals.total)}? It cannot be undone.{loaded.revisions.length === 1 ? " Its number is not used again."
            : loaded.revisions.some((r) => r.revision === loaded.revision - 1 && r.status === "draft") ? ` ${revisionName(loaded.revision - 1)}, the draft it replaced, is the draft again.` : ""}</p>
        </Modal>
      )}
      {revoking && (
        <Modal title="Revoke link" kicker={loaded.ref} onClose={() => setRevoking(null)} footer={
          <>
            <button type="button" className={PILL} onClick={() => setRevoking(null)}>Keep it</button>
            <button type="button" className={PILL_STOP} disabled={busy} data-action="revoke-confirm" onClick={() => void revoke(revoking)}><Unlink className="w-3.5 h-3.5" />Revoke link</button>
          </>
        }>
          <p className="text-[13.5px] text-cream/85 mb-2">Revoke the link emailed to {revoking.to}? It stops working at once. Send again makes a new one.</p>
          <p className="text-[12.5px] text-cream/65">The email itself stays in their inbox; it shows no amounts and has no file.{sent === "approved" ? " The acceptance stays." : ""}</p>
        </Modal>
      )}
      {confirmSent && (
        <Modal title="Mark as sent" kicker={loaded.ref} onClose={() => setConfirmSent(false)} footer={
          <>
            <button type="button" className={PILL} onClick={() => setConfirmSent(false)}>Cancel</button>
            <button type="button" className={PILL_MAIN} disabled={busy} onClick={() => void markSent()}><Check className="w-3.5 h-3.5" />Mark as sent</button>
          </>
        }>
          <p className="text-[13.5px] text-cream/85">Mark {loaded.ref} as sent to {doc.customer.name || "the customer"}? Its PDF ({VIEWS.find(([v]) => v === doc.view)?.[1]}) is made and kept as it is now, and this revision can no longer change — Revise makes the next one.</p>
        </Modal>
      )}
    </>
  );
}
