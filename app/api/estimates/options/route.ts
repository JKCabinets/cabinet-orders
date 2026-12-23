import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { storedDoc } from "@/lib/estimateDoc";
import { addedMakers } from "@/lib/estimateServer";
import { MAKER_KEYS, makerOfText, type Maker } from "@/lib/estimateMakers";

/**
 * GET /api/estimates/options (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 3) -- the door styles and finishes
 * a finish's dropdowns SUGGEST, by manufacturer:
 *   - Select Cabinets / Waypoint, J&K, HCI: the catalogue's, as a custom job's
 *     style groups have them (/api/sku-options -- coded, active, not
 *     discontinued names), the vendor matched to the manufacturer by name;
 *   - the rest (and any with none in the catalogue): what earlier estimates
 *     typed for that manufacturer.
 * Suggestions, not rules: the fields stay free text ("Other" typed).
 *
 * And `added`: the manufacturers added on Manufacturers & Spec Books (2026-12-22, Import
 * A), for the Manufacturer list itself. ⚠ Asked for again each time: one just added is
 * there on the next estimate opened.
 */
type Opts = { door_styles: string[]; finishes: string[]; from: "catalogue" | "estimates" | "none" };
const RECENT = 200;

export async function GET(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:options");
  if (limited) return limited;

  const [maps, added] = await Promise.all([supabase.from("sku_mappings").select("vendor, kind, avis_name, sku_code, active, discontinued_at"), addedMakers()]);
  if ("error" in added) return NextResponse.json({ error: added.error }, { status: 500 });
  const keys: Maker[] = [...MAKER_KEYS, ...added.map((m) => m.key)];
  if (maps.error) return NextResponse.json({ error: maps.error.message }, { status: 500 });
  const cat = new Map<Maker, { door_styles: Set<string>; finishes: Set<string> }>();
  for (const r of (maps.data ?? []) as { vendor: string | null; kind: string | null; avis_name: string | null; sku_code: string | null; active: boolean | null; discontinued_at: string | null }[]) {
    if (!r.sku_code || !r.avis_name || !r.vendor || r.active === false || r.discontinued_at) continue;
    const m = makerOfText(r.vendor).maker;
    if (!m || m === "other") continue;
    const name = r.avis_name.trim();
    if (!name) continue;
    // Select Cabinets is Waypoint's storefront name: one line, one set of choices.
    for (const key of (m === "waypoint" || m === "select") ? (["select", "waypoint"] as Maker[]) : [m]) {
      const b = cat.get(key) ?? { door_styles: new Set<string>(), finishes: new Set<string>() };
      cat.set(key, b);
      if (r.kind === "door_style") b.door_styles.add(name);
      if (r.kind === "color") b.finishes.add(name);
    }
  }

  const typed = new Map<Maker, { door_styles: Set<string>; finishes: Set<string> }>();
  const needTyped = keys.some((m) => !cat.get(m)?.door_styles.size && !cat.get(m)?.finishes.size);
  if (needTyped) {
    const revs = await supabase.from("estimate_revisions").select("doc").order("saved_at", { ascending: false }).limit(RECENT);
    if (revs.error) return NextResponse.json({ error: revs.error.message }, { status: 500 });
    for (const r of (revs.data ?? []) as { doc: unknown }[]) {
      let d;
      try { d = storedDoc(r.doc); } catch { continue; }
      for (const room of d.rooms) for (const f of room.finishes) {
        if (!f.maker) continue;
        const b = typed.get(f.maker) ?? { door_styles: new Set<string>(), finishes: new Set<string>() };
        typed.set(f.maker, b);
        if (f.door_style.trim()) b.door_styles.add(f.door_style.trim());
        if (f.finish.trim()) b.finishes.add(f.finish.trim());
      }
    }
  }

  const byMaker = {} as Record<Maker, Opts>;
  for (const m of keys) {
    const c = cat.get(m), t = typed.get(m);
    const sorted = (s: Set<string> | undefined) => [...(s ?? [])].sort((a, b) => a.localeCompare(b));
    byMaker[m] = c && (c.door_styles.size || c.finishes.size)
      ? { door_styles: sorted(c.door_styles), finishes: sorted(c.finishes), from: "catalogue" }
      : t && (t.door_styles.size || t.finishes.size)
        ? { door_styles: sorted(t.door_styles), finishes: sorted(t.finishes), from: "estimates" }
        : { door_styles: [], finishes: [], from: "none" };
  }
  return NextResponse.json({ byMaker, added: added.filter((m) => m.active) }, { headers: { "Cache-Control": "private, no-cache" } });
}
