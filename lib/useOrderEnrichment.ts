"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Order } from "@/lib/data";
import type { AttentionEnrichment } from "@/lib/attention";

/**
 * The joined facts a screen's rows need, fetched once.
 *
 * ⚠ THIS IS THE MISSING CALLER. `attentionFor` has taken an `enrich` argument
 * since it was written, and nothing ever passed one -- so
 * `acknowledgment missing` and `receipt missing` were built, documented, and
 * unreachable. Not because the reasons were wrong, but because answering them
 * meant a query per row and nobody was going to make a work queue do that.
 *
 * `POST /api/orders/enrichment` answers for many rows in five queries. This
 * hook is the piece that calls it.
 *
 * ── What it deliberately does not do ───────────────────────────────────────
 *
 * ⚠ IT NEVER HOLDS A SCREEN BACK. A row whose enrichment has not arrived
 * reports UNKNOWN, and unknown produces no reason. So a screen renders
 * immediately with its row-only reasons and gains the two join-backed ones a
 * moment later. The alternative -- blocking the queue on a fetch -- would make
 * the whole board wait for a fact that concerns a handful of rows.
 *
 * ⚠ IT NEVER REPORTS A REASON IT IS NOT SURE OF. On a failed fetch the map is
 * EMPTIED, every row reads unknown, and the screen shows exactly what it
 * showed before this existed. A queue that invents work during an outage is
 * worse than one that misses some.
 *
 * ⚠ BUT A FAILURE IS SAID (2026-11-30, item 13; Garrett: "Couldn't check --
 * reopen the order." with Try again, and a line on the three lists).
 * useOrderEnrichmentState gives the same `enrich`, where the check stands --
 * waiting, answered or failed -- and `retry`. A failure is a refusal, no answer
 * within ENRICHMENT_TIMEOUT_MS, or an answer not of its shape. The map was
 * KEPT on a failure, so after an upload a refused refetch left the old answer
 * saying a line still needed what it now had; it is dropped. Silence was
 * deliberate too, and wrong in one way: unknown reads as "nothing to do" on a
 * queue, so a check that never came back looked like a clear board.
 */

/** No answer in this long is a failure: the fetch is abandoned and the check says so. */
export const ENRICHMENT_TIMEOUT_MS = 20_000;

/** Matches MAX_IDS in the route. Asking for more is refused there. */
const MAX_IDS = 300;

/**
 * ⚠ THE KEY BELOW CHANGES ONLY WHEN THE ID LIST DOES, so an upload that
 * satisfies a join-backed requirement -- an acknowledgment, a signed receipt
 * -- leaves every subscriber holding the old answer. On a queue that is a
 * stale badge; in the modal it is a checklist still reading "unmet" beside a
 * disabled button, on the row the person has just fixed.
 *
 * Same shape as invalidateAck in lib/ackStatus: a module-level version that
 * every mounted hook subscribes to. Bumping it refetches them all. Called by
 * the two upload paths that can change the answer; a stage move changes the
 * row, which the requirement reads directly, so it needs nothing here.
 */
let version = 0;
const listeners = new Set<() => void>();

export function invalidateEnrichment(): void {
  version++;
  for (const l of listeners) l();
}

/** Where a screen's check stands. */
export type EnrichmentStatus = "waiting" | "answered" | "failed";

export interface EnrichmentState {
  /** A row's joined facts, or undefined: not asked, not answered, or failed. */
  enrich: (order: Order) => AttentionEnrichment | undefined;
  status: EnrichmentStatus;
  /**
   * Did the check fail for THIS row? Only a row the hook asks about can fail
   * -- a cabinet group, not archived, within the first MAX_IDS -- so a sample,
   * hardware or custom row never reads as failed (the design, point 1).
   */
  failedFor: (order: Order) => boolean;
  /** Ask again, this screen only, without closing anything. */
  retry: () => void;
}

const ACK_LINE_STATES = new Set(["met", "failed", "stale", "missing"]);
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const optionalBoolean = (v: unknown) => v === undefined || typeof v === "boolean";

/**
 * The route's answer as a map, or null when it is not of its shape: `data`
 * an object of rows, each with its four facts boolean (or absent, from an
 * older server) and its two per-line maps of the states the server gives.
 * Exported for the proof.
 */
export function enrichmentOf(json: unknown): Record<string, AttentionEnrichment> | null {
  if (!isPlainObject(json) || !isPlainObject(json.data)) return null;
  for (const row of Object.values(json.data)) {
    if (!isPlainObject(row)) return null;
    if (![row.ackGreen, row.hasAttachment, row.ackRequirementMet, row.hasProofOfDelivery].every(optionalBoolean)) return null;
    if (row.ackLines !== undefined
        && (!isPlainObject(row.ackLines) || !Object.values(row.ackLines).every((s) => ACK_LINE_STATES.has(s as string)))) return null;
    if (row.proofLines !== undefined
        && (!isPlainObject(row.proofLines) || !Object.values(row.proofLines).every((b) => typeof b === "boolean"))) return null;
  }
  return json.data as Record<string, AttentionEnrichment>;
}

export function useOrderEnrichmentState(orders: Order[]): EnrichmentState {
  const [map, setMap] = useState<Record<string, AttentionEnrichment>>({});
  const [status, setStatus] = useState<EnrichmentStatus>("waiting");
  // Re-runs the fetch effect when invalidateEnrichment() fires.
  const [tick, setTick] = useState(version);
  // Re-runs it when this screen's Try again is pressed.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const l = () => setTick(version);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  /**
   * ⚠ THE KEY IS THE SORTED ID LIST, NOT THE ARRAY IDENTITY. `allOrders` is a
   * new array on every store update -- a stage move, a realtime message, a
   * claim -- and keying on it would refetch on each one, which for a busy
   * board is a request per keystroke elsewhere in the app.
   *
   * Only the rows that CAN have a join-backed requirement are asked about.
   * Today that is cabinet groups: samples and hardware carry neither an
   * acknowledgment nor a delivery receipt, so including them would be a longer
   * `in` list for guaranteed-empty answers.
   */
  const key = useMemo(() => {
    return orders
      .filter((o) => !o.archived && o.type === "order")
      .map((o) => o.id)
      .sort()
      .slice(0, MAX_IDS)
      .join(",");
  }, [orders]);

  // Survives across renders so a stale response cannot overwrite a fresh one.
  const latest = useRef(0);

  useEffect(() => {
    if (!key) { setMap({}); setStatus("answered"); return; }
    const ids = key.split(",");
    const ticket = ++latest.current;
    let cancelled = false;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ENRICHMENT_TIMEOUT_MS);
    setStatus("waiting");

    (async () => {
      let data: Record<string, AttentionEnrichment> | null = null;
      try {
        const res = await fetch("/api/orders/enrichment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
          signal: ctl.signal,
        });
        if (res.ok) data = enrichmentOf(await res.json());
      } catch {
        // A refusal, a network failure, or ENRICHMENT_TIMEOUT_MS passed: no
        // console line per board refresh during an outage -- the screen says it.
        data = null;
      } finally {
        clearTimeout(timer);
      }
      // ⚠ Two guards, not one. `cancelled` covers unmount; the ticket covers
      // an earlier request landing AFTER a later one, which is what happens
      // when the board changes twice while the first fetch is in flight.
      if (cancelled || ticket !== latest.current) return;
      if (data) { setMap(data); setStatus("answered"); }
      else { setMap({}); setStatus("failed"); }
    })();

    return () => { cancelled = true; clearTimeout(timer); ctl.abort(); };
  }, [key, tick, attempt]);

  const asked = useMemo(() => new Set(key ? key.split(",") : []), [key]);
  const enrich = useMemo(() => (order: Order) => map[order.id], [map]);
  const failedFor = useCallback((order: Order) => status === "failed" && asked.has(order.id), [status, asked]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { enrich, status, failedFor, retry };
}

/**
 * The joined facts alone, for a caller that does not say where the check
 * stands. The same request, and the same rule on failure: nothing kept.
 */
export function useOrderEnrichment(
  orders: Order[],
): (order: Order) => AttentionEnrichment | undefined {
  return useOrderEnrichmentState(orders).enrich;
}
