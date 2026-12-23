import { NextRequest, NextResponse } from "next/server";
import { bookPath, readFileAsk } from "@/lib/specBooks/files";
import { BOOKS_BUCKET, admin, bodyOf, fail, refused } from "@/lib/specBooks/server";
import { supabase } from "@/lib/supabase";

/**
 * POST /api/admin/spec-books/upload { file } (2026-12-22, item 22, Import A), admins only: a one-time address to send a book's file to,
 * straight from the browser to storage -- a book is larger than what the app takes (§6.40). ⚠ A file that is an edition already is
 * said so BEFORE it is sent.
 */
export async function POST(req: NextRequest) {
  const me = await admin(req, 20, "upload");
  if (me instanceof NextResponse) return me;
  const file = readFileAsk((await bodyOf(req))?.file);
  if (!file) return fail(422, "file", "The file could not be read.");
  const had = await supabase.from("catalog_editions").select("id, label, status, book_id").eq("file_sha256", file.sha256).is("copied_from", null).neq("status", "retired");
  const books = await supabase.from("spec_books").select("id").eq("manufacturer", file.manufacturer);
  if (had.error || books.error) return fail(500, "unavailable", "The books could not be read, so nothing was sent. Try again.");
  const mine = new Set((books.data ?? []).map((b) => Number(b.id))), same = (had.data ?? []).find((e) => mine.has(Number(e.book_id)));
  if (same) return refused({ reason: "same_file", edition: Number(same.id), label: same.label, status: same.status });
  const path = bookPath(file);
  const { data, error } = await supabase.storage.from(BOOKS_BUCKET).createSignedUploadUrl(path, { upsert: true });
  if (error || !data) return fail(502, "storage", `Storage did not give an address for the file: ${error?.message ?? "no answer"}. Nothing was sent.`);
  return NextResponse.json({ url: data.signedUrl, path });
}
