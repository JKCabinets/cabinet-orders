import { NextRequest, NextResponse } from "next/server";
import { bookPath, readFileAsk } from "@/lib/specBooks/files";
import { readBookRead } from "@/lib/specBooks/types";
import { BOOKS_BUCKET, admin, bodyOf, fail, run } from "@/lib/specBooks/server";
import { supabase } from "@/lib/supabase";

/**
 * POST /api/admin/spec-books/editions { file, book_id | book_name, label, read } (2026-12-22, item 22, Import A), admins only: a book
 * as the browser read it, kept as a draft. ⚠ What was read is checked strictly here (lib/specBooks/types readBookRead), and the file it
 * was read from must be in storage, whole: an edition can always be looked up in its book.
 */
export async function POST(req: NextRequest) {
  const me = await admin(req, 20, "make");
  if (me instanceof NextResponse) return me;
  const body = await bodyOf(req), file = readFileAsk(body?.file);
  if (!body || !file) return fail(422, "file", "The file could not be read.");
  const label = typeof body.label === "string" ? body.label.replace(/\s+/g, " ").trim() : "", name = typeof body.book_name === "string" ? body.book_name.replace(/\s+/g, " ").trim() : "";
  const book = typeof body.book_id === "number" && Number.isSafeInteger(body.book_id) && body.book_id > 0 ? body.book_id : null;
  if (!label || label.length > 80) return fail(422, "label", "Name the edition, as the book does: “March 2025”.");
  if (book === null && (!name || name.length > 120)) return fail(422, "book", "Name the book, at most 120 characters.");
  const read = readBookRead(body.read);
  if ("problem" in read) return fail(422, "read", read.problem);
  const path = bookPath(file), slash = path.lastIndexOf("/");
  const kept = await supabase.storage.from(BOOKS_BUCKET).list(path.slice(0, slash), { search: path.slice(slash + 1), limit: 10 });
  const at = (kept.data ?? []).find((o) => o.name === path.slice(slash + 1)), size = Number((at?.metadata as { size?: number } | null)?.size ?? -1);
  if (kept.error || !at || size !== file.bytes) return fail(409, "not_uploaded", "The file did not reach storage whole, so nothing was kept. Try again.");
  const r = await run("catalog_edition_make", { p_manufacturer: file.manufacturer, p_book_id: book, p_book_name: name || null, p_label: label,
    p_file: { name: file.name, path, bytes: file.bytes, sha256: file.sha256 }, p_read: read, p_by: me.id, p_by_name: me.name });
  return r instanceof NextResponse ? r : NextResponse.json({ ok: true, edition: r.edition });
}
