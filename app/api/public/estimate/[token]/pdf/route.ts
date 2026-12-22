import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { readLinkToken } from "@/lib/estimateLinks";
import { PDF_BUCKET, pdfFileName } from "@/lib/estimateServer";

/**
 * GET /api/public/estimate/<link>/pdf (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 6; from part 1d, §6.38 point 4) -- the
 * customer's PDF: the KEPT file of the LINK'S OWN revision, exactly the bytes it
 * was sent with (its sha256 checked), one tap, no check -- while the link shows that
 * estimate: a canceled, outdated, revoked or 90-day-old link has none. The first
 * download through each link is on the estimate's trail. ⚠ PUBLIC: no session; served only on
 * estimates.jkcabinets2you.com; rate limited, refusing when the limiter fails.
 */
type Ctx = { params: Promise<{ token: string }> };
export const runtime = "nodejs";
const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const notFound = () => new NextResponse("This estimate is not available.", { status: 404, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(req: NextRequest, ctx: Ctx) {
  if (!(await checkRateLimit(req, 20, 60_000, "estimate-page:pdf", { failClosed: true }))) {
    return new NextResponse("Too many tries. Wait a minute and try again.", { status: 429, headers: { ...HEADERS, "Retry-After": "60" } });
  }
  const { token } = await ctx.params;
  const sendId = readLinkToken(token);
  if (sendId === null) return notFound();
  const { data, error } = await supabase.rpc("estimate_link_pdf", { p_send: sendId, p_device: (req.headers.get("user-agent") ?? "").slice(0, 300) });
  const st = data as { ok: boolean; number?: number; revision?: number; pdf_path?: string | null; pdf_sha256?: string | null } | null;
  if (error || !st?.ok || !st.pdf_path || !st.pdf_sha256) return notFound();
  const file = await supabase.storage.from(PDF_BUCKET).download(st.pdf_path);
  if (file.error || !file.data) return new NextResponse("The PDF could not be read. Please try again.", { status: 502, headers: HEADERS });
  const bytes = Buffer.from(await file.data.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== st.pdf_sha256) return new NextResponse("The PDF could not be read. Please contact us.", { status: 500, headers: HEADERS });
  return new NextResponse(new Uint8Array(bytes), {
    headers: { ...HEADERS, "Content-Type": "application/pdf", "Content-Length": String(bytes.length),
      "Content-Disposition": `attachment; filename="${pdfFileName(Number(st.number), Number(st.revision))}"` },
  });
}
