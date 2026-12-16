import { NextRequest, NextResponse } from "next/server";
import { requireAuth, rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { BOOKING_COLUMNS } from "@/lib/measuring";

/**
 * GET /api/measuring — the in-home measuring visits booked in Shopify
 * (2026-12-16, item 19; the design: SESSION-HANDOFF-2026-11-06.md §6.25).
 *
 * The webhook keeps one `measuring_bookings` row per booking (lib/measuring);
 * this hands them to the Measuring page, every one, cancelled included -- the
 * page sorts them into upcoming, done and cancelled. Any signed-in member: a
 * booking's customer details are what every order already shows them.
 *
 * ⚠ THE COLUMN LIST IS WHAT LEAVES (lib/measuring's BOOKING_COLUMNS): Shopify's
 * ids and the line ids stay in the database.
 */

export async function GET(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "measuring:get");
  if (limited) return limited;

  const { data, error } = await supabase
    .from("measuring_bookings")
    .select(BOOKING_COLUMNS)
    .order("appointment_at", { ascending: true })
    .limit(2000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data: data ?? [] });
}
