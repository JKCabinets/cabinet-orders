import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { MAKER_LABEL, makerKeyOf, makerOfText } from "@/lib/estimateMakers";
import { LINE_COLUMNS, type LineRow } from "@/lib/design2020/server";
import { RATE_LIMITS, rateDoubts } from "@/lib/design2020/pricing";

/**
 * /api/estimates/cabinet-pricing (2026-12-23, item 22; SESSION-HANDOFF-2026-11-06.md §6.46).
 * ⚠ AN ESTIMATES MANAGER'S, all of it: the multipliers and markups are nobody else's to see
 * (Garrett, 2026-12-23). Not under /api/admin, whose proxy rule would refuse a Manager who
 * is not an admin.
 *
 * GET     the manufacturers, their cabinet lines, every past save, and the answers remembered.
 * PUT     { line } -- a cabinet line added (id null) or changed, over the version shown.
 * POST    { manufacturer } -- a manufacturer added to the list.
 * DELETE  { answer } -- a remembered answer taken off: the next import asks again.
 */
const say = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error, message, ...extra }, { status });
const NO_STORE = { headers: { "Cache-Control": "private, no-store" } };
async function manager(req: NextRequest, max: number, key: string) {
  const auth = await requireEstimates("manager");
  if (auth instanceof NextResponse) return auth;
  return (await rateLimitOr429(req, max, 60_000, `estimates:cabinet-pricing:${key}`)) ?? auth.me;
}
async function bodyOf(req: NextRequest): Promise<Record<string, unknown>> {
  try { const b = await req.json(); return b && typeof b === "object" && !Array.isArray(b) ? b as Record<string, unknown> : {}; } catch { return {}; }
}

export async function GET(req: NextRequest) {
  const me = await manager(req, 120, "get");
  if (me instanceof NextResponse) return me;
  const [makers, lines, versions, kept] = await Promise.all([
    supabase.from("manufacturers").select("key, label, active").order("sort").order("label"),
    supabase.from("cabinet_lines").select(LINE_COLUMNS).order("id"),
    supabase.from("cabinet_line_versions").select("line_id, version, manufacturer, name, catalogs, groups, multiplier_e4, markup_bp, active, saved_by_name, saved_at").order("line_id").order("version", { ascending: false }).limit(1000),
    supabase.from("design_code_answers").select("id, kind, manufacturer, catalog, code, answer, saved_by_name, saved_at").is("removed_at", null).order("manufacturer").order("code").limit(1000),
  ]);
  const failed = makers.error ?? lines.error ?? versions.error ?? kept.error;
  if (failed) return say(500, "unavailable", "Cabinet Pricing could not be read. Try again.");
  return NextResponse.json({ manufacturers: makers.data ?? [], lines: ((lines.data ?? []) as LineRow[]).map((l) => ({ ...l, id: Number(l.id) })), versions: versions.data ?? [], remembered: kept.data ?? [] }, NO_STORE);
}

const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;
const words = (v: unknown, max: number): v is string[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "string" && x.trim() === x && x.length >= 1 && x.length <= 120);

export async function PUT(req: NextRequest) {
  const me = await manager(req, 30, "save");
  if (me instanceof NextResponse) return me;
  const body = await bodyOf(req), l = (body.line ?? {}) as Record<string, unknown>;
  const name = typeof l.name === "string" ? l.name.replace(/\s+/g, " ").trim() : "";
  if (!name || name.length > 80) return say(422, "name", "Name the cabinet line, in at most 80 characters.");
  if (!words(l.catalogs, 20) || l.catalogs.length === 0 || !l.catalogs.every((c) => /^[A-Z0-9][A-Z0-9 ._-]{0,39}$/.test(c))) return say(422, "catalogs", "Enter how this line’s 2020 catalogs start, such as WPT.");
  if (!words(l.groups, 40)) return say(422, "groups", "The door styles or price groups could not be read.");
  const none = l.multiplier_e4 === null && l.markup_bp === null;
  if (!none && !whole(l.multiplier_e4, 1, RATE_LIMITS.multiplier_e4)) return say(422, "multiplier", "Enter the multiplier as a number: 0.40 is 40% of the list price.");
  if (!none && !whole(l.markup_bp, 0, RATE_LIMITS.markup_bp)) return say(422, "markup", "Enter the markup as a percent: 45.");
  if (typeof l.manufacturer !== "string" || typeof l.active !== "boolean" || !(l.id === null || whole(l.id, 1, Number.MAX_SAFE_INTEGER)) || !(l.id === null || whole(l.version, 1, 1_000_000))) return say(422, "line", "That could not be read. Reload the page and try again.");
  const doubts = none ? [] : rateDoubts({ multiplier_e4: l.multiplier_e4 as number, markup_bp: l.markup_bp as number });
  if (doubts.length && body.confirmed !== true) return say(409, "doubts", doubts.join(" "), { doubts });
  const { data, error } = await supabase.rpc("cabinet_line_save", { p_line: l.id, p_base: l.id === null ? 0 : l.version, p_manufacturer: l.manufacturer, p_name: name, p_catalogs: l.catalogs, p_groups: l.groups,
    p_multiplier_e4: none ? null : l.multiplier_e4, p_markup_bp: none ? null : l.markup_bp, p_active: l.active, p_by: me.id, p_by_name: me.name });
  if (error) return say(500, "not_saved", `Nothing was saved: ${error.message}. Try again.`);
  const r = data as { ok: boolean; reason?: string; by?: string; name?: string; manufacturer?: string; catalog?: string; id?: number };
  if (r.ok) return NextResponse.json({ ok: true, id: r.id }, NO_STORE);
  switch (r.reason) {
    case "stale": return say(409, "stale", `${r.by || "Someone"} saved this line after you opened it. Look at theirs, then save yours.`);
    case "same": return say(409, "same", "That is what is saved already.");
    case "name_taken": return say(409, "name_taken", "This manufacturer has a cabinet line with that name already.");
    case "needs_pricing": return say(422, "needs_pricing", "An active line needs a multiplier and a markup. Enter them, or make it inactive.");
    case "overlap": { const m = await supabase.from("manufacturers").select("label").eq("key", r.manufacturer ?? "").maybeSingle();
      return say(409, "overlap", `${m.data?.label ?? "Another manufacturer"}, ${r.name}, already takes 2020 catalogs that start with ${r.catalog}. Limit one of them to its own door styles or price groups, or make one inactive.`); }
    default: return say(404, r.reason ?? "refused", "That is not there any more. Reload the page.");
  }
}

export async function POST(req: NextRequest) {
  const me = await manager(req, 20, "add");
  if (me instanceof NextResponse) return me;
  const b = await bodyOf(req), label = typeof b.manufacturer === "string" ? b.manufacturer.replace(/\s+/g, " ").trim() : "";
  if (!label || label.length > 80) return say(422, "label", "Enter the manufacturer’s name, at most 80 characters.");
  // "Waypoint" is Waypoint Cabinetry: the list's own are known by their words.
  const known = makerOfText(label).maker;
  if (known && known !== "other") return say(409, "there", `${MAKER_LABEL[known as keyof typeof MAKER_LABEL]} is on the list already.`);
  const base = makerKeyOf(label);
  if (!base || label.toLowerCase() === "other") return say(422, "label", "A manufacturer’s name has a letter in it.");
  const { data, error } = await supabase.from("manufacturers").select("key");
  if (error) return say(500, "unavailable", "The manufacturers could not be read, so nothing was added. Try again.");
  const taken = new Set([...(data ?? []).map((m) => String(m.key)), "other"]);
  let key = base;
  for (let i = 2; taken.has(key); i++) key = `${base}_${i}`;
  const r = await supabase.rpc("catalog_manufacturer_add", { p_key: key, p_label: label, p_by: me.id, p_by_name: me.name });
  if (r.error) return say(500, "not_added", `Nothing was added: ${r.error.message}. Try again.`);
  const a = r.data as { ok: boolean; label?: string };
  return a.ok ? NextResponse.json({ ok: true, key }, NO_STORE) : say(409, "there", `${a.label ?? "That manufacturer"} is on the list already.`);
}

export async function DELETE(req: NextRequest) {
  const me = await manager(req, 60, "forget");
  if (me instanceof NextResponse) return me;
  const b = await bodyOf(req);
  if (!whole(b.answer, 1, Number.MAX_SAFE_INTEGER)) return say(422, "answer", "Reload the page and try again.");
  const { data, error } = await supabase.rpc("design_answer_remove", { p_id: b.answer, p_by: me.id, p_by_name: me.name });
  if (error) return say(500, "not_removed", `Nothing was changed: ${error.message}. Try again.`);
  return (data as { ok: boolean }).ok ? NextResponse.json({ ok: true }, NO_STORE) : say(404, "not_found", "It is not there any more. Reload the page.");
}
