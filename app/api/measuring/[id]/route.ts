import { NextRequest, NextResponse } from "next/server";
import { requireAuth, rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { BOOKING_COLUMNS } from "@/lib/measuring";

/**
 * PATCH /api/measuring/[id] — a visit marked measured, or the mark taken back
 * (2026-12-16, item 19). Body: { measured: boolean }.
 *
 * The design keeps who measured and the visit's state (booked, measured,
 * cancelled) on the booking; Shopify knows nothing of a visit, so a person
 * records it. Any signed-in member, recorded by name.
 *
 * ⚠ A CANCELLED BOOKING IS NOT MARKED MEASURED (409): its order is gone from
 * Shopify. Taking a mark back is always allowed. Marking twice changes nothing
 * -- the first mark, and its name, stand.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "measuring:patch");
  if (limited) return limited;

  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  let body: { measured?: unknown };
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body?.measured !== "boolean") {
    return NextResponse.json({ error: "measured (boolean) required" }, { status: 422 });
  }

  const now = new Date().toISOString();
  const who = auth.session.user.name || auth.session.user.username;
  const write = body.measured
    ? supabase.from("measuring_bookings")
      .update({ measured_at: now, measured_by: who, updated_at: now })
      .eq("id", id).is("measured_at", null).is("cancelled_at", null)
    : supabase.from("measuring_bookings")
      .update({ measured_at: null, measured_by: null, updated_at: now })
      .eq("id", id);
  const { data: written, error } = await write.select(BOOKING_COLUMNS);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (written && written.length === 1) return NextResponse.json({ data: written[0] });

  // Nothing written: no such booking, already measured, or cancelled.
  const { data: row, error: readErr } = await supabase.from("measuring_bookings")
    .select(BOOKING_COLUMNS).eq("id", id).maybeSingle();
  if (readErr) return NextResponse.json({ error: readErr.message }, { status: 500 });
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if ((row as { cancelled_at: string | null }).cancelled_at && body.measured) {
    return NextResponse.json({ error: "cancelled", message: "This booking was cancelled in Shopify.", data: row }, { status: 409 });
  }
  return NextResponse.json({ data: row });
}
