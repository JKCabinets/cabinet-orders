import { NextRequest, NextResponse } from "next/server";
import { arizonaToday } from "@/lib/estimateMath";
import { isDate } from "@/lib/estimateDoc";
import { compareEditions } from "@/lib/specBooks/review";
import { COUNTS_AS, LIMITS } from "@/lib/specBooks/types";
import { BOOKS_BUCKET, admin, bodyOf, editionId, fail, itemsOf, overview, run, tablesOf, type Edition } from "@/lib/specBooks/server";
import { supabase } from "@/lib/supabase";

/**
 * /api/admin/spec-books/editions/[id] (2026-12-22, item 22, Import A), admins only.
 * GET     its price tables, every row, and what changed since the edition before it.
 * PATCH   { do: "answer", item, answer, code?, prices? } | { do: "counts", section, counts_as } -- in a draft;
 *         { do: "publish", starts_on } | { do: "retire" } | { do: "copy", label }.
 * DELETE  a draft, with its file when no other edition has it.
 */
type Ctx = { params: Promise<{ id: string }> };

/** The edition this one is compared with: the one it corrects; else, of the same book, the published one before it. */
function before(e: Edition, all: Edition[]): Edition | null {
  if (e.copied_from !== null) return all.find((x) => x.id === e.copied_from) ?? null;
  const when = (x: Edition) => `${x.starts_on} ${x.published_at}`;
  const older = all.filter((x) => x.book_id === e.book_id && x.id !== e.id && x.status === "published" && (e.status === "draft" || when(x) < when(e)));
  return older.sort((a, b) => (when(a) < when(b) ? 1 : -1))[0] ?? null;
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const me = await admin(req, 60, "edition");
  if (me instanceof NextResponse) return me;
  const id = editionId((await params).id), o = id === null ? null : await overview(arizonaToday());
  if (o && "error" in o) return fail(500, "unavailable", "The edition could not be read. Try again.");
  const e = o?.editions.find((x) => x.id === id);
  if (!o || !e) return fail(404, "not_found", "That edition is not there.");
  const prev = before(e, o.editions);
  const [tables, items, was] = await Promise.all([tablesOf(e.id), itemsOf(e.id), prev ? itemsOf(prev.id) : null]);
  if ("error" in tables || "error" in items || (was && "error" in was)) return fail(500, "unavailable", "The edition could not be read. Try again.");
  const kept = (rows: typeof items) => rows.filter((r) => r.answer !== "left_out");
  return NextResponse.json({ edition: e, tables, items, compared: prev && was ? { with: { id: prev.id, label: prev.label }, ...compareEditions(kept(was), kept(items)) } : null },
    { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const me = await admin(req, 240, "change");
  if (me instanceof NextResponse) return me;
  const id = editionId((await params).id), b = await bodyOf(req), by = { p_by: me.id, p_by_name: me.name };
  if (id === null || !b) return fail(404, "not_found", "That edition is not there.");
  const done = async (fn: string, args: Record<string, unknown>) => { const r = await run(fn, { ...args, ...by }); return r instanceof NextResponse ? r : NextResponse.json(r); };
  switch (b.do) {
    case "answer": {
      if (typeof b.item !== "number" || !Number.isSafeInteger(b.item) || !(b.answer === null || ["as_printed", "corrected", "left_out"].includes(String(b.answer)))) return fail(422, "invalid", "The answer could not be read.");
      // ⚠ The row must be this edition's: the address says which one is being changed.
      const { data, error } = await supabase.from("catalog_items").select("id").eq("id", b.item).eq("edition_id", id).maybeSingle();
      if (error) return fail(500, "unavailable", "The row could not be read, so nothing was changed. Try again.");
      if (!data) return fail(404, "not_found", "That row is not in this edition.");
      if (b.answer !== "corrected") return done("catalog_item_answer", { p_item: b.item, p_answer: b.answer, p_code: null, p_prices: null });
      const code = typeof b.code === "string" ? b.code.replace(/\s+/g, " ").trim() : "";
      if (!code || code.length > LIMITS.code) return fail(422, "code", `Enter its code, at most ${LIMITS.code} characters.`);
      if (!Array.isArray(b.prices) || b.prices.length > LIMITS.groups || !b.prices.every((p) => p === null || (typeof p === "number" && Number.isSafeInteger(p) && p >= 0 && p <= LIMITS.cents))) return fail(422, "prices", "A price is an amount in dollars and cents.");
      return done("catalog_item_answer", { p_item: b.item, p_answer: "corrected", p_code: code, p_prices: b.prices });
    }
    case "counts":
      if (typeof b.section !== "string" || b.section.length > LIMITS.text || !COUNTS_AS.some((c) => c.key === b.counts_as)) return fail(422, "invalid", "What it counts as could not be read.");
      return done("catalog_section_counts", { p_edition: id, p_section: b.section, p_counts_as: b.counts_as });
    case "publish":
      if (!isDate(b.starts_on)) return fail(422, "starts_on", "Choose the date it is in effect from.");
      return done("catalog_publish", { p_edition: id, p_starts_on: b.starts_on });
    case "retire": return done("catalog_retire", { p_edition: id });
    case "copy": {
      const label = typeof b.label === "string" ? b.label.replace(/\s+/g, " ").trim() : "";
      if (!label || label.length > 80) return fail(422, "label", "Name the corrected edition, at most 80 characters.");
      return done("catalog_edition_copy", { p_edition: id, p_label: label });
    }
    default: return fail(422, "invalid", "What to do could not be read.");
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const me = await admin(req, 20, "delete");
  if (me instanceof NextResponse) return me;
  const id = editionId((await params).id);
  if (id === null) return fail(404, "not_found", "That edition is not there.");
  const r = await run("catalog_edition_delete", { p_edition: id, p_by: me.id, p_by_name: me.name });
  if (r instanceof NextResponse) return r;
  // The draft is gone whatever storage says; a file left behind is private and is written over if the same one comes again.
  if (typeof r.file === "string") { try { await supabase.storage.from(BOOKS_BUCKET).remove([r.file]); } catch { /* as above */ } }
  return NextResponse.json({ ok: true });
}
