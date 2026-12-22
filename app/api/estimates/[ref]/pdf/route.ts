import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { rateLimitOr429 } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { requireEstimates } from "@/lib/estimateAccess";
import { PDF_BUCKET, loadEstimate, pdfFileName } from "@/lib/estimateServer";
import { parseEstimateRef } from "@/lib/estimateDoc";
import { renderEstimatePdf } from "@/lib/estimatePdf";

/**
 * GET /api/estimates/JK-EST-1042[-R1]/pdf[?view=summary|rooms|itemized][&download=1]
 * (-R0: the Original; no revision named: what the customer has -- 1d, §6.36 point 7)
 * (2026-12-17, item 18 part 1b; SESSION-HANDOFF-2026-11-06.md §6.28 point 8).
 *
 * The customer's PDF -- ONE module, lib/estimatePdf -- from the SAVED revision:
 *   - a draft: made now (the builder's preview after each autosave, Download,
 *     Print) -- exactly what the customer would receive: no Draft mark on it
 *     (2026-12-18, §6.31 point 4; the OMS's header shows the status). Serving
 *     it changes nothing: only Mark as sent (and 1c's Send) set the status;
 *   - a sent revision: the KEPT file, the bytes marked sent (its sha256 checked
 *     before it is served); `view` other than its own makes that view from its
 *     frozen document (Preview's three views side by side) -- ⚠ one sent before
 *     1d's Deploy 2 drawn as it was sent then (`legacy`, §6.38 point 6).
 * Inline unless `download=1`. Its name is the customer's: "JK-EST-1042.pdf".
 *
 * ⚠ The page's own content-security policy forbids framing (X-Frame-Options
 * DENY, frame-ancestors 'none'), so the builder draws these pages itself
 * (pdf.js); Print opens this URL in a tab of its own.
 */
type Ctx = { params: Promise<{ ref: string }> };
const VIEWS = ["summary", "rooms", "itemized"] as const;

export const runtime = "nodejs";

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireEstimates();
  if (auth instanceof NextResponse) return auth;
  const limited = await rateLimitOr429(req, 60, 60_000, "estimates:pdf");
  if (limited) return limited;
  const { ref: raw } = await ctx.params;
  const ref = parseEstimateRef(decodeURIComponent(raw));
  if (!ref) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const q = req.nextUrl.searchParams;
  const viewParam = q.get("view");
  if (viewParam !== null && !(VIEWS as readonly string[]).includes(viewParam)) return NextResponse.json({ error: "view: summary, rooms or itemized" }, { status: 422 });
  const view = viewParam as (typeof VIEWS)[number] | null;
  const got = await loadEstimate(ref.number, ref.revision ?? "standing");
  if (got && "error" in got) return NextResponse.json({ error: got.error }, { status: 500 });
  if (!got || !got.rev || got.estimate.deleted_at) return NextResponse.json({ error: "not_found", message: "That estimate is not there." }, { status: 404 });
  const rev = got.rev;
  const name = pdfFileName(ref.number, rev.revision);

  let bytes: Buffer;
  if (rev.status !== "draft" && rev.pdf_path && (view === null || view === rev.doc.view)) {
    const { data, error } = await supabase.storage.from(PDF_BUCKET).download(rev.pdf_path);
    if (error || !data) return NextResponse.json({ error: "pdf_unavailable", message: "The kept PDF could not be read. Try again." }, { status: 502 });
    bytes = Buffer.from(await data.arrayBuffer());
    if (createHash("sha256").update(bytes).digest("hex") !== rev.pdf_sha256) {
      return NextResponse.json({ error: "pdf_mismatch", message: "The kept PDF is not the one marked sent, so it was not shown." }, { status: 500 });
    }
  } else {
    try {
      bytes = await renderEstimatePdf({ doc: rev.doc, number: ref.number, revision: rev.revision, view: view ?? undefined,
        legacy: rev.status !== "draft" && rev.stored_v < 4 });
    } catch (e) {
      return NextResponse.json({ error: "pdf_failed", message: "The PDF could not be made. Try again.", detail: e instanceof Error ? e.message.slice(0, 200) : "" }, { status: 500 });
    }
  }
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(bytes.length),
      "Content-Disposition": `${q.get("download") === "1" ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
