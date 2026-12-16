"use client";

/**
 * Subscribes to realtime INSERT/UPDATE/DELETE events on the orders table.
 *
 * Hands each event to the handlers the caller passes in -- the store's
 * insert, update, delete and activity-entry handlers. (This named the store's
 * setOrders / setWarranties, which no longer exist; corrected 2026-10-20.) The hook owns the subscription lifecycle:
 * opens on mount, closes on unmount.
 *
 * The hook is intentionally generic — it doesn't know about React state
 * or the StoreProvider. It just emits events. The caller decides what to
 * do with them. This makes the hook easy to test and easy to reuse if we
 * later split orders/warranties into separate channels.
 */

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { RealtimeChannel } from "@supabase/supabase-js";
import { getRealtimeClient } from "./realtimeClient";
import { Order, shapeOrder } from "./data";

interface RealtimeOrdersHandlers {
  /** Called when an order is INSERTed. Decide based on `type` whether
   *  it's an order or a warranty. */
  onInsert: (row: Order) => void;
  /** Called when an order is UPDATEd. The full new row is provided
   *  thanks to REPLICA IDENTITY FULL on the table. */
  onUpdate: (row: Order) => void;
  /** Called when an order is DELETEd. Only `id` is reliable; other
   *  fields may be present (REPLICA IDENTITY FULL) but treat them as
   *  best-effort. */
  onDelete: (id: string) => void;
  /** Called when the subscription connects (or reconnects). Useful for
   *  refetching to catch up on missed events during a network blip. */
  onReconnect?: () => void;
}

interface RealtimeProjectsHandlers {
  /** INSERT and UPDATE both land here -- the store keys projects by id, so
   *  there is nothing for the two cases to do differently. */
  onUpsert: (row: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}

export function useRealtimeOrders(handlers: RealtimeOrdersHandlers) {
  const { status } = useSession();
  // Stash handlers in a ref so we don't re-subscribe every render
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;
    let channel: RealtimeChannel | null = null;

    (async () => {
      try {
        const client = await getRealtimeClient();
        if (cancelled) return;

        channel = client
          .channel("orders-realtime")
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "orders" },
            (payload) => {
              try {
                const shaped = shapeOrder(payload.new as Record<string, unknown>);
                handlersRef.current.onInsert(shaped);
              } catch (err) {
                console.warn("[realtime] insert handler failed", err);
              }
            },
          )
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "orders" },
            (payload) => {
              try {
                const shaped = shapeOrder(payload.new as Record<string, unknown>);
                handlersRef.current.onUpdate(shaped);
              } catch (err) {
                console.warn("[realtime] update handler failed", err);
              }
            },
          )
          .on(
            "postgres_changes",
            { event: "DELETE", schema: "public", table: "orders" },
            (payload) => {
              try {
                const id = (payload.old as { id?: string })?.id;
                if (id) handlersRef.current.onDelete(id);
              } catch (err) {
                console.warn("[realtime] delete handler failed", err);
              }
            },
          )
          .subscribe((subscribeStatus) => {
            if (subscribeStatus === "SUBSCRIBED") {
              // Note: this also fires on RECONNECT after a network blip.
              // Refetching here is cheap insurance against events missed
              // during the disconnect window.
              handlersRef.current.onReconnect?.();
            }
          });
      } catch (err) {
        // Realtime is best-effort. If it can't connect, the app still
        // works — initial load is REST, mutations are REST, just no
        // live updates. Log and move on.
        console.warn("[realtime] could not establish subscription", err);
      }
    })();

    return () => {
      cancelled = true;
      if (channel) {
        void channel.unsubscribe();
      }
    };
  }, [status]);
}

// (2026-09-30) useRealtimeProjects' doc comment stood here, above the wrong
// declaration; it moved to the function it describes.
interface RealtimeActivityHandlers {
  /**
   * A new trail entry, with the order it belongs to.
   *
   * ⚠ INSERT ONLY. Nothing in the app updates or deletes an activity row --
   * it is an append-only record by design -- so there is no update or
   * delete handler here. Adding one would imply those events can happen.
   */
  onEntry: (orderId: string, entry: { text: string; time: string; at?: string | null }) => void;
}

/**
 * The same subscription, for `order_activity`.
 *
 * ⚠ WHY THIS EXISTS. The trail only ever arrived by refetch -- see the
 * merge in store.tsx, whose comment has said so since the realtime payload
 * was found to blank it. A stage move by a colleague, an admin override or
 * a cron advance wrote a row that nobody's open tab ever showed.
 *
 * It matters more since the overrides added on 2026-09-15 began recording
 * themselves there: writing a record nobody sees is not accountability.
 *
 * Its own channel, like projects: independent lifecycles, and one failing
 * to subscribe should not take the others down.
 *
 * ⚠ PUBLISHED IS NOT DELIVERED. Realtime sends a row only to a subscriber whose
 * ROLE MAY SELECT IT, and this client subscribes as `authenticated` (the JWT
 * from /api/realtime-token). order_activity was published on 2026-09-15 with no
 * read policy for that role, so this handler received nothing for two weeks.
 * Stage moves and archiving add their row locally; every other trail row waited
 * for a refresh, which came to look normal. Readable since
 * 2026-09-30 (authenticated_read_all_activity). Any table added here needs its
 * read policy too, and the test is a SECOND TAB, not the publication list.
 */
export function useRealtimeActivity(handlers: RealtimeActivityHandlers) {
  const { status } = useSession();
  const handlersRef = useRef(handlers);
  useEffect(() => { handlersRef.current = handlers; }, [handlers]);

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;
    let channel: RealtimeChannel | null = null;

    (async () => {
      try {
        const client = await getRealtimeClient();
        if (cancelled) return;

        channel = client
          .channel("order-activity-realtime")
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "order_activity" },
            (payload) => {
              try {
                const row = payload.new as {
                  order_id?: string; text?: string; time?: string; created_at?: string;
                };
                // A row missing either field cannot be displayed, and a
                // half-rendered entry is worse than none.
                if (!row?.order_id || !row.text) return;
                handlersRef.current.onEntry(row.order_id, {
                  text: row.text, time: row.time ?? "", at: row.created_at ?? null,
                });
              } catch (err) {
                console.warn("[realtime] activity handler failed", err);
              }
            },
          )
          .subscribe();
      } catch (err) {
        // Best-effort, same as the others: the trail still loads by REST.
        console.warn("[realtime] could not subscribe to order_activity", err);
      }
    })();

    return () => {
      cancelled = true;
      if (channel) void channel.unsubscribe();
    };
  }, [status]);
}

/**
 * The same subscription, for the `projects` table.
 *
 * ⚠ WHY THIS EXISTS AT ALL. `payment_status` and the four money columns live
 * on `projects`. Without this, a refund arriving from Shopify does not reach an
 * open browser until the next full refetch -- and the payment hold exists
 * precisely to stop an order moving forward after a refund. A control that
 * arrives on reload is not the control that was designed.
 *
 * Its own channel rather than more `.on()` calls on the orders channel: the two
 * tables have independent lifecycles, and one failing to subscribe should not
 * take the other down with it.
 */
export function useRealtimeProjects(handlers: RealtimeProjectsHandlers) {
  const { status } = useSession();
  const handlersRef = useRef(handlers);
  useEffect(() => { handlersRef.current = handlers; }, [handlers]);

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;
    let channel: RealtimeChannel | null = null;

    (async () => {
      try {
        const client = await getRealtimeClient();
        if (cancelled) return;

        channel = client
          .channel("projects-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "projects" },
            (payload) => {
              try {
                if (payload.eventType === "DELETE") {
                  const id = (payload.old as { id?: string })?.id;
                  if (id) handlersRef.current.onDelete(id);
                  return;
                }
                // ⚠ A MEASURING BOOKING IS NOT A PURCHASE ON THE BOARD (2026-12-16,
                // item 19): /api/projects leaves it out, and so does this -- else
                // the next booking would appear on the Projects page live and
                // vanish on reload. Its kind never changes.
                if ((payload.new as { kind?: unknown })?.kind === "measuring") return;
                handlersRef.current.onUpsert(payload.new as Record<string, unknown>);
              } catch (err) {
                console.warn("[realtime] project handler failed", err);
              }
            },
          )
          .subscribe();
      } catch (err) {
        // Best-effort, same as orders: initial load is REST and mutations are
        // REST, so a failed subscription costs live updates, not function.
        console.warn("[realtime] could not subscribe to projects", err);
      }
    })();

    return () => {
      cancelled = true;
      if (channel) void channel.unsubscribe();
    };
  }, [status]);
}

/**
 * ⚠ FILES ON REALTIME (2026-10-21, item 6). order_attachments joins the
 * publication with a read policy for signed-in sessions
 * (migrations/2026-10-21-attachments-realtime.sql). An event is a SIGNAL TO
 * REFETCH, never the data: lib/attachments refetches the lists on screen.
 *
 * ⚠ A DELETE CARRIES ONLY THE FILE'S id. With row-level security on, Supabase
 * sends a DELETE's old record as the primary key alone, whatever the replica
 * identity -- so the order is found from the lists on screen (onRemoved), not
 * from the event. INSERT and UPDATE carry the whole row, order_id included.
 *
 * SUBSCRIBED fires on the first connect AND on every reconnect after a blip;
 * events in the gap are lost, so onReconnect refetches every list on screen.
 */
interface RealtimeAttachmentsHandlers {
  onChange: (orderId: string) => void;
  onRemoved: (fileId: number) => void;
  /** A file group deleted elsewhere (2026-10-27): its id only, as for a file. */
  onGroupRemoved: (groupId: number) => void;
  onReconnect: () => void;
}

export function useRealtimeAttachments(handlers: RealtimeAttachmentsHandlers) {
  const { status } = useSession();
  const handlersRef = useRef(handlers);
  useEffect(() => { handlersRef.current = handlers; }, [handlers]);

  useEffect(() => {
    if (status !== "authenticated") return;
    let cancelled = false;
    let channel: RealtimeChannel | null = null;
    (async () => {
      try {
        const client = await getRealtimeClient();
        if (cancelled) return;
        channel = client
          .channel("order-attachments-realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "order_attachments" },
            (payload) => {
              try {
                if (payload.eventType === "DELETE") {
                  const id = Number((payload.old as { id?: number | string })?.id);
                  if (Number.isFinite(id)) handlersRef.current.onRemoved(id);
                  return;
                }
                const orderId = (payload.new as { order_id?: string })?.order_id;
                if (orderId) handlersRef.current.onChange(orderId);
              } catch (err) {
                console.warn("[realtime] attachment handler failed", err);
              }
            },
          )
          // ⚠ FILE GROUPS TOO (2026-10-27, item 8 step 5), on the same channel and
          // read the same way: a group made or renamed elsewhere refetches its
          // order's list if it is on screen; a deleted one carries its id only.
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "order_file_groups" },
            (payload) => {
              try {
                if (payload.eventType === "DELETE") {
                  const id = Number((payload.old as { id?: number | string })?.id);
                  if (Number.isFinite(id)) handlersRef.current.onGroupRemoved(id);
                  return;
                }
                const orderId = (payload.new as { order_id?: string })?.order_id;
                if (orderId) handlersRef.current.onChange(orderId);
              } catch (err) {
                console.warn("[realtime] file group handler failed", err);
              }
            },
          )
          .subscribe((subscribeStatus) => {
            if (subscribeStatus === "SUBSCRIBED") handlersRef.current.onReconnect();
          });
      } catch (err) {
        // Best-effort, as for the other tables: a failed subscription costs
        // live updates, not function -- each view still refetches on mounting.
        console.warn("[realtime] could not subscribe to order_attachments", err);
      }
    })();

    return () => {
      cancelled = true;
      if (channel) void channel.unsubscribe();
    };
  }, [status]);
}
