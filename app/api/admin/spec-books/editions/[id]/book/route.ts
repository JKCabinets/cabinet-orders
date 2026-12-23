import { NextRequest, NextResponse } from "next/server";
import { BOOKS_BUCKET, admin, editionId, fail } from "@/lib/specBooks/server";
import { supabase } from "@/lib/supabase";

/**
 * GET /api/admin/spec-books/editions/[id]/book?page=288 (2026-12-22, item 22, Import A), admins only: the book itself, at a page. A
 * private file, so it is answered with an address of storage's that lasts ten minutes.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await admin(req, 60, "book");
  if (me instanceof NextResponse) return me;
  const id = editionId((await params).id);
  const { data, error } = id === null ? { data: null, error: null } : await supabase.from("catalog_editions").select("file_path, file_name").eq("id", id).maybeSingle();
  if (error) return fail(500, "unavailable", "The book could not be read. Try again.");
  if (!data?.file_path) return fail(404, "not_found", "That edition has no file.");
  const signed = await supabase.storage.from(BOOKS_BUCKET).createSignedUrl(data.file_path, 600, data.file_path.endsWith(".pdf") ? undefined : { download: data.file_name ?? true });
  if (signed.error || !signed.data) return fail(502, "storage", "Storage did not give the file. Try again.");
  const page = req.nextUrl.searchParams.get("page");
  return NextResponse.redirect(`${signed.data.signedUrl}${page && /^\d{1,4}$/.test(page) ? `#page=${page}` : ""}`, { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
