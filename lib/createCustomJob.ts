/**
 * ⚠ ONE CREATE PATH FOR A CUSTOM JOB (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 4). POST /api/orders (Add Custom
 * Order) and an estimate's "Create custom quote" both make the job here, so the
 * two cannot drift -- the lesson lib/createWarranty records for claims.
 *
 *   - the id CST-<time>, stage New, source Manual (or as given), today's date in
 *     Arizona, the fields trimmed;
 *   - claimed when `claimedBy` is given (an estimate's custom quote is its
 *     creator's; Add Custom Order leaves the job unclaimed, as before);
 *   - the trail's first line, `activityText`;
 *   - specs, when given, saved ROOM BY ROOM through custom_specs_save_area --
 *     the specs panel's own function, which makes each room's file group in the
 *     same transaction. A room that cannot be saved is said, never fatal: the
 *     job exists, and its specs can be finished in the panel.
 */
import { supabase } from "@/lib/supabase";
import { ID_PREFIX_BY_TYPE, activityDate, newSpecId, type CustomSpecSet } from "@/lib/data";

export interface NewCustomJob {
  name: string;
  detail?: string;
  source?: string;
  member?: string;
  sku?: string;
  notes?: string;
  internal_notes?: string;
  door_style?: string;
  color?: string;
  sku_items?: unknown;
  vendor?: string;
  ship_to?: string;
  customer_phone?: string;
  customer_email?: string;
  delivery_method?: string;
  total_price: number | null;
}

/** A room to save: its name and its style groups (ids made here). */
export interface NewRoom { name: string; sets: Omit<CustomSpecSet, "id">[] }

export type CreatedCustomJob =
  | { ok: true; order: Record<string, unknown>; activity: { text: string; time: string; at: string }[]; roomProblems: string[] }
  | { ok: false; status: number; error: string };

const clean = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export async function createCustomJob(job: NewCustomJob, opts: {
  createdBy: string; claimedBy?: string | null; activityText: string; rooms?: NewRoom[];
}): Promise<CreatedCustomJob> {
  const today = activityDate();
  const id = `${ID_PREFIX_BY_TYPE.custom}-${Date.now()}`;
  const row = {
    id,
    type: "custom",
    name: clean(job.name),
    source: job.source ?? "Manual",
    detail: clean(job.detail),
    // A custom job starts at "New".
    stage: "New",
    member: job.member ?? "AX",
    date: today,
    sku: clean(job.sku),
    notes: clean(job.notes),
    internal_notes: clean(job.internal_notes),
    archived: false,
    door_style: clean(job.door_style),
    color: clean(job.color),
    // sku_items is a complex JSON value -- the caller passes structured objects.
    // The export route HTML-escapes everything before rendering and React
    // handles the rest, so nothing is encoded at write time.
    sku_items: job.sku_items ?? [],
    vendor: clean(job.vendor),
    ship_to: clean(job.ship_to),
    customer_phone: clean(job.customer_phone),
    customer_email: clean(job.customer_email),
    delivery_method: clean(job.delivery_method),
    // Who made it -- for audit and for the checks in /api/orders/[id] DELETE.
    created_by: opts.createdBy,
    // Hand-entered job total. Every row made here is standalone, so the
    // orders_total_price_standalone_only CHECK is satisfied by construction.
    total_price: job.total_price,
    ...(opts.claimedBy ? { claimed_by: opts.claimedBy } : {}),
  };
  const { data: inserted, error } = await supabase.from("orders").insert(row).select().single();
  if (error || !inserted) return { ok: false, status: 500, error: error?.message ?? "the job was not saved" };

  await supabase.from("order_activity").insert({ order_id: id, text: opts.activityText, time: today });
  const activity = [{ text: opts.activityText, time: today, at: (inserted as { created_at?: string }).created_at ?? new Date().toISOString() }];

  const roomProblems: string[] = [];
  let order = inserted as Record<string, unknown>;
  for (const r of opts.rooms ?? []) {
    const area = { id: newSpecId("area"), name: r.name.slice(0, 200), sets: r.sets.slice(0, 50).map((s) => ({ id: newSpecId("set"),
      name: (s.name ?? "").slice(0, 200), manufacturer: (s.manufacturer ?? "").slice(0, 200), door_style: (s.door_style ?? "").slice(0, 200),
      color: (s.color ?? "").slice(0, 200), notes: (s.notes ?? "").slice(0, 4000) })) };
    const { data, error: e } = await supabase.rpc("custom_specs_save_area", { p_order_id: id, p_area: area, p_base_rev: null });
    const res = data as { result?: string; problem?: string; specs?: unknown } | null;
    if (e || !res || res.result !== "ok") roomProblems.push(`${r.name || "A room"}: ${e?.message ?? res?.problem ?? res?.result ?? "not saved"}`);
    else order = { ...order, custom_specs: res.specs };
  }
  return { ok: true, order, activity, roomProblems };
}

