/**
 * MANUFACTURERS & SPEC BOOKS, ON THE SERVER (2026-12-22, item 22, Import A;
 * SESSION-HANDOFF-2026-11-06.md §6.40, §6.41 B, as built §6.45). The routes under
 * /api/admin/spec-books, all admins only, go through here: each change is one function of
 * the database (migrations/2026-12-23-spec-books.sql), which keeps the rules and the history.
 *
 * ⚠ COSTS ARE HERE: nothing of this is answered to anyone but an admin, and nothing of it
 * is imported by a page or route the customer's host serves.
 */
import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429, requireAdmin } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import type { Pricing } from "@/lib/catalogPricing";
import type { CountsAs, Flag, PriceTable } from "./types";

export const BOOKS_BUCKET = "spec-books";
export type Admin = { id: string; name: string };
export const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}) => NextResponse.json({ error, message, ...extra }, { status });

/** An admin, within the rate -- or the response to return. */
export async function admin(req: NextRequest, max: number, key: string): Promise<Admin | NextResponse> {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, max, 60_000, `spec-books:${key}`);
  if (limited) return limited;
  return { id: auth.session.user.id, name: auth.session.user.name || auth.session.user.username };
}
export async function bodyOf(req: NextRequest): Promise<Record<string, unknown> | null> {
  try { const b = await req.json(); return b && typeof b === "object" && !Array.isArray(b) ? b as Record<string, unknown> : null; } catch { return null; }
}

// ── What the page shows ────────────────────────────────────────────────────
export type SavedPricing = Pricing & { version: number; saved_by_name: string; saved_at: string };
export type Manufacturer = { key: string; label: string; built_in: boolean; active: boolean; reader: "waypoint" | null; pricing: SavedPricing | null };
export type Book = { id: number; manufacturer: string; name: string; current: number | null };
export type Edition = {
  id: number; book_id: number; label: string; status: "draft" | "published" | "retired"; reader: string; pages: number; price_pages: number; rows_read: number;
  file_name: string | null; file_bytes: number | null; copied_from: number | null; starts_on: string | null; created_by_name: string; created_at: string;
  published_by_name: string | null; published_at: string | null; retired_by_name: string | null; retired_at: string | null;
  items: number; flagged: number; review: number; left_out: number;
};
export type Overview = { manufacturers: Manufacturer[]; books: Book[]; editions: Edition[] };
export type Item = {
  id: number; seq: number; page: string; pdf_page: number | null; section: string; table: string; code: string; prices: (number | null)[]; counts_as: CountsAs; flags: Flag[];
  answer: "as_printed" | "corrected" | "left_out" | null; left_for: number | null; answered_by_name: string | null; answered_at: string | null; printed_code: string; printed_prices: (number | null)[];
};

export async function overview(day: string): Promise<Overview | { error: string }> {
  const { data, error } = await supabase.rpc("catalog_overview", { p_day: day });
  return error ? { error: error.message } : data as Overview;
}
/** Every row of an edition, a thousand at a time (PostgREST answers no more at once). */
export async function itemsOf(edition: number): Promise<Item[] | { error: string }> {
  const out: Item[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await supabase.from("catalog_items")
      .select("id, seq, page, pdf_page, section, table_key, code, prices, counts_as, flags, answer, left_for, answered_by_name, answered_at, printed_code, printed_prices")
      .eq("edition_id", edition).order("seq", { ascending: true }).range(page * 1000, page * 1000 + 999);
    if (error) return { error: error.message };
    for (const r of (data ?? []) as (Omit<Item, "table"> & { table_key: string })[]) { const { table_key, ...x } = r; out.push({ ...x, id: Number(x.id), table: table_key }); }
    if (!data || data.length < 1000) break;
  }
  return out;
}
export async function tablesOf(edition: number): Promise<PriceTable[] | { error: string }> {
  const { data, error } = await supabase.from("catalog_price_groups").select("table_key, table_label, position, label").eq("edition_id", edition).order("table_key", { ascending: true }).order("position", { ascending: true });
  if (error) return { error: error.message };
  const out: PriceTable[] = [];
  for (const g of (data ?? []) as { table_key: string; table_label: string; position: number; label: string }[]) {
    let t = out.find((x) => x.key === g.table_key);
    if (!t) { t = { key: g.table_key, label: g.table_label, groups: [] }; out.push(t); }
    t.groups.push({ key: `g${g.position}`, label: g.label });
  }
  return out;
}

// ── A refusal of the database's, in words ──────────────────────────────────
export function refused(r: Record<string, unknown>): NextResponse {
  const reason = String(r.reason ?? "");
  switch (reason) {
    case "not_found": return fail(404, reason, "That is not there any more. Reload the page.");
    case "built_in": return fail(409, reason, "This manufacturer's name is part of the OMS, so it is not changed here.");
    case "there": return fail(409, reason, `${String(r.label)} is on the list already${r.active === false ? ", taken off it: put it back from its own page" : ""}.`, r);
    case "stale": return fail(409, reason, `${String(r.by ?? "Someone")} saved this pricing after you opened the page. Look at theirs, then save yours.`, r);
    case "same": return fail(409, reason, "That is the pricing already saved.");
    case "same_file": return fail(409, reason, `This file is in the OMS already: ${String(r.label)}${r.status === "draft" ? ", a draft" : ""}.`, r);
    case "frozen": return fail(409, reason, "This edition is published, so it never changes. Correct it in a new edition.");
    case "not_published": return fail(409, reason, "This edition is not in use.");
    case "draft": return fail(409, reason, "This edition is a draft: correct it here.");
    case "needs_code": return fail(422, reason, "This row has no code in the book. Enter one, or leave the row out.");
    case "needs_price": return fail(422, reason, "One of its prices could not be read. Enter it, or leave the row out.");
    case "prices": return fail(422, reason, "Enter at least one price. An empty one means it is not offered in that column.");
    case "code_taken": return fail(409, reason, `${String(r.code)} is in this book already, on ${String(r.page)}. Enter another code, or leave this row out.`, r);
    case "review": return fail(409, reason, `${String(r.review)} row${r.review === 1 ? " is" : "s are"} still to review.`, r);
    case "twice": return fail(409, reason, `In the book twice: ${String(r.codes)}. Correct or leave out one of each.`, r);
    case "empty": return fail(409, reason, "Every row is left out, so there is nothing to publish.");
    case "starts_on": return fail(422, reason, "Choose the date it is in effect from.");
    default: return fail(500, "refused", `The database refused the change (${reason || "no reason given"}).`);
  }
}
/** One function of the database; its answer when it did it, else the response to return. */
export async function run(fn: string, args: Record<string, unknown>): Promise<Record<string, unknown> | NextResponse> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return fail(500, "not_done", `Nothing was changed: ${error.message}. Try again.`);
  const r = (data ?? {}) as Record<string, unknown>;
  return r.ok === true ? r : refused(r);
}
export const editionId = (s: string): number | null => (/^\d{1,15}$/.test(s) ? Number(s) : null);
