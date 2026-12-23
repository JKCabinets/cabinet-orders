"use client";
/**
 * A book read in the admin's own browser (2026-12-22, item 22, Import A; §6.40): a few
 * seconds for 380 pages, and nothing heavy on the server. Its fingerprint, then its words
 * with their places (pdf.js), then its manufacturer's reader.
 */
import { loadPdfJs } from "@/app/estimates/PdfPreview";
import { readSheet } from "@/lib/specBooks/sheet";
import { readWaypoint, type PageWords } from "@/lib/specBooks/waypoint";
import type { BookRead } from "@/lib/specBooks/types";
import type { FileAsk } from "@/lib/specBooks/files";

export type ReadFile = { file: Blob; ask: FileAsk; read: BookRead; edition: string };
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const MONTH = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(20\d\d)\b/i;
/** "March 2025": the month and year the book prints most. */
function editionIn(pages: PageWords[]): string {
  const n = new Map<string, number>();
  for (const p of pages) for (const w of p.words) { const m = MONTH.exec(w.s); if (m) { const k = `${m[1].charAt(0).toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}`; n.set(k, (n.get(k) ?? 0) + 1); } }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}
const askOf = async (manufacturer: string, name: string, bytes: ArrayBuffer, kind: FileAsk["kind"]): Promise<FileAsk> =>
  ({ manufacturer, name: name.slice(0, 240), bytes: bytes.byteLength, sha256: hex(await crypto.subtle.digest("SHA-256", bytes)), kind });

export async function readPdfBook(manufacturer: string, file: File, onPage: (n: number, of: number) => void): Promise<ReadFile | { problem: string }> {
  const bytes = await file.arrayBuffer(), ask = await askOf(manufacturer, file.name, bytes, "pdf");
  const pdfjs = await loadPdfJs(), pages: PageWords[] = [];
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 });   // (pdf.js takes the bytes for itself)
  try {
    const doc = await task.promise;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), text = await page.getTextContent();
      pages.push({ page: n, words: text.items.flatMap((i) => ("str" in i && i.str.trim() ? [{ s: i.str, x: i.transform[4] as number, y: i.transform[5] as number, w: i.width, up: Math.abs(i.transform[1] as number) > Math.abs(i.transform[0] as number) }] : [])) });
      page.cleanup();
      if (n % 5 === 0 || n === doc.numPages) onPage(n, doc.numPages);
    }
  } catch { return { problem: `${file.name} could not be opened as a PDF.` }; } finally { void task.destroy(); }
  const read = readWaypoint(pages);
  if (!read.rows.length) return { problem: `No price page like Waypoint's was found in ${file.name}. It reads the Waypoint Pricing Guide; for another book, use a price sheet.` };
  return { file, ask, read, edition: editionIn(pages) };
}
export async function readSheetBook(manufacturer: string, name: string, text: string): Promise<ReadFile | { problem: string }> {
  const read = readSheet(text);
  if ("problem" in read) return read;
  const file = new Blob([text], { type: "text/csv" });
  return { file, ask: await askOf(manufacturer, name, await file.arrayBuffer(), "sheet"), read, edition: "" };
}

/** ⚠ Straight to storage, on the one-time address: as supabase-js sends one (a form, `x-upsert`), with how far it has got. */
export function sendFile(url: string, file: Blob, onSent: (part: number) => void): Promise<{ ok: true } | { problem: string }> {
  return new Promise((done) => {
    const x = new XMLHttpRequest(), form = new FormData();
    form.append("cacheControl", "3600"); form.append("", file);
    x.open("PUT", url); x.setRequestHeader("x-upsert", "true");
    x.upload.onprogress = (e) => { if (e.lengthComputable) onSent(e.loaded / e.total); };
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) { done({ ok: true }); return; }
      const mb = (file.size / 1048576).toFixed(1), big = x.status === 413 || /exceeded the maximum|too large/i.test(x.responseText);
      done({ problem: big ? `The file is ${mb} MB, more than storage takes. Raise the limit in Supabase, Storage, Settings, “Global file size limit”, then try again.` : `Storage did not take the file (${x.status}). Nothing was kept. Try again.` });
    };
    x.onerror = () => done({ problem: "The connection failed while the file was being sent. Nothing was kept. Try again." });
    x.send(form);
  });
}
