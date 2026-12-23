import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { addedMakers, loadContext } from "@/lib/estimateServer";
import { CATEGORY_KINDS, isDate, type CategoryKind, type Maker } from "@/lib/estimateDoc";
import { MAKER_KEYS } from "@/lib/estimateMakers";

/**
 * /api/estimates/settings (2026-12-17, item 18; part 1a, revised for parts 1b and
 * 1c -- SESSION-HANDOFF-2026-11-06.md §6.28 points 4 and 5, §6.33 point 2).
 *
 * GET  the settings, the tax rates and the promotions (Estimates access: the
 *      builder settles every draft against them), and the caller's access -- so
 *      the page shows a Manager's controls by what the database holds now.
 * PUT  one change, a Manager's -- { settings: {...} }, { rate: {...} } or
 *      { promotion: {...} } -- recorded in audit_log. A later change alters only
 *      drafts (their next save); a sent revision keeps what it was sent with.
 *
 * A promotion (1b): its words as printed ("First order" -> "First order ·
 * 5%"), its percent or the customer's trade tier, what it counts (the Cabinets
 * or every category), who may have it (retail and trade, retail only, trade
 * accounts only), its qualifying MANUFACTURERS -- each of the eight its own
 * choice (1c; 1b's four brand groups are no longer written), and each added on
 * Manufacturers & Spec Books (Import A) -- minimum, dates,
 * first-time question, whether it combines with other offers, and whether it
 * is on.
 *
 * ⚠ The accountant's confirmation is GONE (Garrett, 2026-12-17): its columns
 * stay in the database, unread and never written (migrations/2026-12-18).
 */

const fail = (status: number, message: string) => NextResponse.json({ error: "invalid", message }, { status });
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= lo && v <= hi;

async function fresh(access: string) {
  const ctx = await loadContext(null);
  if ("error" in ctx) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the estimate settings. Try again." }, { status: 500 });
  return NextResponse.json({ settings: ctx.settings, rates: ctx.rates, promotions: ctx.promotions, makers: ctx.makers ?? [], me: { access } });
}

export async function GET(req: NextRequest) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:settings");
  if (limited) return limited;
  return fresh(auth.me.access);
}

export async function PUT(req: NextRequest) {
  const auth = await requireEstimates("manager");
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 30, 60_000, "estimates:settings:put");
  if (limited) return limited;
  let body: { settings?: Record<string, unknown>; rate?: Record<string, unknown>; promotion?: Record<string, unknown> };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const now = new Date().toISOString();
  const by = auth.me.name;
  let event = "", details: Record<string, unknown> = {};

  if (body.settings && typeof body.settings === "object") {
    const s = body.settings, up: Record<string, unknown> = {};
    if ("taxable_categories" in s) {
      const v = s.taxable_categories;
      if (!Array.isArray(v) || !v.every((k) => (CATEGORY_KINDS as string[]).includes(String(k))) || new Set(v).size !== v.length) return fail(422, "Taxable categories: some of the six, each once.");
      up.taxable_categories = v as CategoryKind[];
    }
    for (const k of ["delivery_taxed", "discount_before_tax", "credit_before_tax"] as const) {
      if (k in s) { if (typeof s[k] !== "boolean") return fail(422, `${k}: yes or no.`); up[k] = s[k]; }
    }
    if ("default_tax_rate_id" in s) {
      if (!whole(s.default_tax_rate_id, 1, Number.MAX_SAFE_INTEGER)) return fail(422, "The default tax rate: one of the rates.");
      const { data } = await supabase.from("estimate_tax_rates").select("id, active").eq("id", s.default_tax_rate_id).maybeSingle();
      if (!data || !data.active) return fail(422, "The default tax rate must be an active rate.");
      up.default_tax_rate_id = s.default_tax_rate_id;
    }
    if ("next_step_default" in s) {
      if (typeof s.next_step_default !== "string" || s.next_step_default.length > 4000) return fail(422, "Next step: at most 4,000 characters.");
      up.next_step_default = s.next_step_default;
    }
    if ("valid_days_default" in s) { if (!whole(s.valid_days_default, 1, 365)) return fail(422, "Valid for: 1 to 365 days."); up.valid_days_default = s.valid_days_default; }
    if ("measuring_credit_cents" in s) { if (!whole(s.measuring_credit_cents, 0, 10000000)) return fail(422, "The measuring credit: an amount."); up.measuring_credit_cents = s.measuring_credit_cents; }
    if ("measuring_credit_min_cents" in s) { if (!whole(s.measuring_credit_min_cents, 0, 100000000000)) return fail(422, "The credit's minimum: an amount."); up.measuring_credit_min_cents = s.measuring_credit_min_cents; }
    if ("measuring_credit_days" in s) { if (!whole(s.measuring_credit_days, 1, 365)) return fail(422, "The credit's days: 1 to 365."); up.measuring_credit_days = s.measuring_credit_days; }
    if (Object.keys(up).length === 0) return fail(422, "Nothing to change.");
    const { error } = await supabase.from("estimate_settings").update({ ...up, updated_by: by, updated_at: now }).eq("id", 1);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    event = "estimate_settings_changed"; details = up;
  } else if (body.rate && typeof body.rate === "object") {
    const r = body.rate;
    const name = typeof r.name === "string" ? r.name.trim() : "";
    if (!name || name.length > 120) return fail(422, "A rate needs its name (a city), at most 120 characters.");
    if (!whole(r.rate_milli, 0, 30000)) return fail(422, "A rate is 0% to 30%, to three places.");
    if (typeof r.active !== "boolean") return fail(422, "Active: yes or no.");
    const row = { name, rate_milli: r.rate_milli, active: r.active, updated_by: by, updated_at: now };
    if (r.id === undefined || r.id === null) {
      const { error } = await supabase.from("estimate_tax_rates").insert(row);
      if (error) return NextResponse.json({ error: error.code === "23505" ? "A rate of that name is already there." : error.message }, { status: error.code === "23505" ? 409 : 500 });
    } else {
      if (!whole(r.id, 1, Number.MAX_SAFE_INTEGER)) return fail(422, "Which rate?");
      if (!r.active) {
        const { data: st } = await supabase.from("estimate_settings").select("default_tax_rate_id").eq("id", 1).maybeSingle();
        if (st && Number(st.default_tax_rate_id) === r.id) return fail(409, "That rate is the default; choose another default first.");
      }
      const { data, error } = await supabase.from("estimate_tax_rates").update(row).eq("id", r.id).select("id");
      if (error) return NextResponse.json({ error: error.code === "23505" ? "A rate of that name is already there." : error.message }, { status: error.code === "23505" ? 409 : 500 });
      if (!data || data.length === 0) return fail(404, "That rate is not there.");
    }
    event = "estimate_tax_rate_saved"; details = { ...row, id: r.id ?? null };
  } else if (body.promotion && typeof body.promotion === "object") {
    const p = body.promotion;
    const name = typeof p.name === "string" ? p.name.trim() : "";
    if (!name || name.length > 120) return fail(422, "A promotion needs its name, at most 120 characters.");
    const label = typeof p.label === "string" ? p.label.trim() : "";
    if (label.length > 120) return fail(422, "The words it prints as: at most 120 characters.");
    if (typeof p.tier !== "boolean") return fail(422, "The customer's trade tier, or a percent of its own: yes or no.");
    if (!whole(p.percent_bp, 1, 10000)) return fail(422, "Its percent: 0.01% to 100%.");
    if (!whole(p.minimum_cents, 0, 100000000000)) return fail(422, "Its minimum: an amount.");
    if (p.counts !== "cabinets" && p.counts !== "all") return fail(422, "What it counts: the Cabinets, or every category.");
    if (p.customers !== "all" && p.customers !== "retail" && p.customers !== "trade") return fail(422, "Eligible customers: retail and trade, retail only, or trade accounts only.");
    if (p.tier && p.customers !== "trade") return fail(422, "A promotion at the customer's trade tier is for trade accounts only.");
    const makers = p.eligible_makers, added = await addedMakers();
    if ("error" in added) return NextResponse.json({ error: "settings_unavailable", message: "Could not read the manufacturers, so nothing was saved. Try again." }, { status: 500 });
    const keys: Maker[] = [...MAKER_KEYS, ...added.map((m) => m.key)];
    if (!Array.isArray(makers) || makers.length === 0 || !makers.every((m) => keys.includes(String(m))) || new Set(makers).size !== makers.length) return fail(422, "Which manufacturers qualify: at least one.");
    if (typeof p.first_time_only !== "boolean" || typeof p.active !== "boolean" || typeof p.combinable !== "boolean") return fail(422, "First-time only, combines with other offers and active: yes or no.");
    if (!(p.starts_on === null || isDate(p.starts_on))) return fail(422, "Starts: a date, or none.");
    if (!(p.ends_on === null || isDate(p.ends_on))) return fail(422, "Ends: a date, or none.");
    if (p.starts_on && p.ends_on && String(p.ends_on) < String(p.starts_on)) return fail(422, "It ends before it starts.");
    // Its last day, to 11:59:59 p.m. in Arizona (UTC-7 all year).
    // In the list's order, so the same choice is always stored the same way.
    const row = { name, label, percent_bp: p.percent_bp, tier: p.tier, minimum_cents: p.minimum_cents,
      eligible_makers: keys.filter((k) => (makers as string[]).includes(k)),
      counts: p.counts, customers: p.customers, first_time_only: p.first_time_only, combinable: p.combinable,
      starts_on: p.starts_on ?? null, ends_at: p.ends_on ? `${p.ends_on}T23:59:59-07:00` : null, active: p.active, updated_by: by, updated_at: now };
    if (p.id === undefined || p.id === null) {
      const { error } = await supabase.from("estimate_promotions").insert(row);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      if (!whole(p.id, 1, Number.MAX_SAFE_INTEGER)) return fail(422, "Which promotion?");
      const { data, error } = await supabase.from("estimate_promotions").update(row).eq("id", p.id).select("id");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      if (!data || data.length === 0) return fail(404, "That promotion is not there.");
    }
    event = "estimate_promotion_saved"; details = { ...row, id: p.id ?? null };
  } else return fail(422, "One of settings, rate or promotion.");

  try { await supabase.from("audit_log").insert({ event, username: auth.session.user.username, details: { ...details, by } }); } catch { /* non-critical */ }
  return fresh(auth.me.access);
}
