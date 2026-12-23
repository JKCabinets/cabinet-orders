"use client";

/**
 * The customer's PDF, drawn in the page (2026-12-17, item 18 part 1b;
 * SESSION-HANDOFF-2026-11-06.md §6.28 point 8). The server makes the PDF from
 * the SAVED estimate (/api/estimates/[ref]/pdf -- the one module Download,
 * Print and 1c's attachment also use); this draws its pages with pdf.js.
 *
 * ⚠ WHY NOT AN IFRAME: the OMS forbids framing itself (next.config's
 * X-Frame-Options DENY and frame-ancestors 'none'), so a framed PDF of its own
 * would be refused. pdf.js draws each page to a canvas instead (pdf.js 6 needs
 * no eval, which the content-security policy forbids).
 */
import { useEffect, useRef, useState } from "react";

type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;
export function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return m;
  }).catch((e) => { pdfjsPromise = null; throw e; });
  return pdfjsPromise;
}

/** Every page of the PDF at `url`, fitted to the width it is given. */
export function PdfPages({ url, busy, label }: { url: string | null; busy?: boolean; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [pages, setPages] = useState(0);
  useEffect(() => {
    if (!url || !host.current) return;
    let live = true;
    const el = host.current;
    (async () => {
      try {
        setState((s) => (s === "ready" ? s : "loading"));
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`the PDF answered ${res.status}`);
        const data = new Uint8Array(await res.arrayBuffer());
        const pdfjs = await loadPdfJs();
        const task = pdfjs.getDocument({ data });
        const doc = await task.promise;
        const width = Math.max(280, el.clientWidth);
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const canvases: HTMLCanvasElement[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const vp = page.getViewport({ scale: (width / base.width) * ratio });
          const c = document.createElement("canvas");
          c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          c.style.width = "100%"; c.style.height = "auto"; c.className = "block rounded-md shadow-lg bg-white";
          c.setAttribute("aria-label", `${label}, page ${i} of ${doc.numPages}`);
          await page.render({ canvas: c, canvasContext: c.getContext("2d")!, viewport: vp }).promise;
          canvases.push(c);
        }
        void task.destroy();
        if (!live) return;
        el.replaceChildren(...canvases);
        setPages(doc.numPages);
        setState("ready");
      } catch {
        if (live) setState("failed");
      }
    })();
    return () => { live = false; };
  }, [url, label]);
  return (
    <div className="relative" data-pdf-pages={pages} data-pdf-state={state}>
      <div ref={host} className="flex flex-col gap-3" />
      {(state === "loading" || busy) && (
        <div className="absolute top-2 right-2 text-[11px] px-2 py-1 rounded-full bg-black/55 text-cream/85">Updating…</div>
      )}
      {state === "failed" && url && (
        <p className="text-[12.5px] text-cream/70 p-4">The preview could not be drawn here. <a className="underline" href={url.replace(/[?&]v=\d+/, "")} target="_blank" rel="noreferrer">Open the PDF</a>.</p>
      )}
    </div>
  );
}
