"use client";

/**
 * Upload a spec book, or a new edition of one (2026-12-22, item 22, Import A): choose the
 * file, it is read here, what was found is said, and only then is it sent and kept -- as a
 * draft. A manufacturer whose book has no reader yet: a price sheet, a CSV or pasted cells.
 */
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { PILL, PILL_MAIN, pillToggle } from "@/components/pill";
import type { Book, Manufacturer } from "@/lib/specBooks/server";
import { FIELD, LABEL, Modal } from "@/app/estimates/ui";
import { ask, num } from "./api";
import { readPdfBook, readSheetBook, sendFile, type ReadFile } from "./readFile";

export function UploadDialog({ maker, books, bookId, onClose, onKept }: { maker: Manufacturer; books: Book[]; bookId: number | null; onClose: () => void; onKept: (edition: number) => void }) {
  const [how, setHow] = useState<"pdf" | "sheet">(maker.reader ? "pdf" : "sheet");
  const [book, setBook] = useState<number | "new">(bookId ?? books[0]?.id ?? "new"), [name, setName] = useState(books.length ? "" : `${maker.label} price book`), [label, setLabel] = useState("");
  const [text, setText] = useState(""), [busy, setBusy] = useState<string | null>(null), [error, setError] = useState<string | null>(null), [got, setGot] = useState<ReadFile | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const take = async (reading: Promise<ReadFile | { problem: string }>) => {
    setError(null); setGot(null); setBusy("Reading…");
    const r = await reading.catch(() => ({ problem: "The file could not be read. Try again." }));
    setBusy(null);
    if ("problem" in r) { setError(r.problem); return; }
    setGot(r); setLabel((l) => l || r.edition);
  };
  const chosen = (f: File | undefined) => {
    if (!f) return;
    if (how === "pdf") void take(readPdfBook(maker.key, f, (n, of) => setBusy(`Reading page ${n} of ${of}`)));
    else void take(f.text().then((t) => readSheetBook(maker.key, f.name, t)));
  };
  const keep = async () => {
    if (!got) { setError(how === "pdf" ? "Choose the book's PDF first." : "Choose a file, or paste the cells."); return; }
    if (book === "new" && !name.trim()) { setError("Name the book."); return; }
    if (!label.trim()) { setError("Name the edition, as the book does: “March 2025”."); return; }
    setError(null); setBusy("Sending the file");
    const at = await ask<{ url: string }>("/upload", "POST", { file: got.ask });
    if (!at.ok) { setBusy(null); setError(at.refusal.message); return; }
    const sent = await sendFile(at.data.url, got.file, (p) => setBusy(`Sending the file, ${Math.round(p * 100)}%`));
    if ("problem" in sent) { setBusy(null); setError(sent.problem); return; }
    setBusy("Keeping what was read");
    const r = await ask<{ edition: number }>("/editions", "POST", { file: got.ask, ...(book === "new" ? { book_name: name.trim() } : { book_id: book }), label: label.trim(), read: got.read });
    setBusy(null);
    if (!r.ok) { setError(r.refusal.message); return; }
    onKept(r.data.edition);
  };
  const review = got ? got.read.rows.filter((r) => r.flags.length).length : 0;
  return (
    <Modal title={bookId ? "Upload a new edition" : "Upload a spec book"} kicker={maker.label} onClose={busy ? () => undefined : onClose} footer={<>
      <button type="button" className={PILL} disabled={!!busy} onClick={onClose}>Cancel</button>
      <button type="button" className={PILL_MAIN} disabled={!!busy} onClick={() => void keep()}>{busy ?? "Save as a draft"}</button></>}>
      <div className="flex flex-col gap-4">
        {maker.reader && (
          <div className="flex gap-1.5" role="group" aria-label="What to upload">
            <button type="button" className={pillToggle(how === "pdf")} disabled={!!busy} onClick={() => { setHow("pdf"); setGot(null); setError(null); }}>The book’s PDF</button>
            <button type="button" className={pillToggle(how === "sheet")} disabled={!!busy} onClick={() => { setHow("sheet"); setGot(null); setError(null); }}>A price sheet</button>
          </div>
        )}
        {how === "sheet" && (
          <p className="text-[13px] text-cream/75">{!maker.reader && `The OMS cannot read ${maker.label}'s PDF yet, so its prices come in as a sheet. `}A CSV file, or cells copied from Excel or Google Sheets. The first row names the columns: SKU, then each price column. A Description column is optional.</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <input ref={input} type="file" className="hidden" accept={how === "pdf" ? "application/pdf,.pdf" : ".csv,.tsv,.txt,text/csv,text/plain"} aria-label={how === "pdf" ? "The book's PDF" : "The price sheet"} onChange={(e) => { chosen(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className={PILL} disabled={!!busy} onClick={() => input.current?.click()}><FileUp className="w-3.5 h-3.5" />{got ? "Choose another file" : "Choose the file"}</button>
          <span className="text-[13px] text-cream/75" aria-live="polite">{busy ?? got?.ask.name ?? ""}</span>
        </div>
        {how === "sheet" && (
          <label><span className={LABEL}>Or paste the cells</span>
            <textarea className={`${FIELD} w-full h-[110px] font-mono text-[12px]`} value={text} disabled={!!busy} placeholder={"SKU\tPainted\tStained\nB12\t587.00\t540.00"} aria-label="Pasted cells" onChange={(e) => setText(e.target.value)} />
            {text.trim() && <button type="button" className={`${PILL} mt-1.5`} disabled={!!busy} onClick={() => void take(readSheetBook(maker.key, "Pasted price sheet.csv", text))}>Read the pasted cells</button>}</label>
        )}
        {got && (
          <p className="text-[13.5px] text-cream border-y border-white/10 py-2.5" data-found>
            {got.read.price_pages ? `${num(got.read.pages)} pages, ${num(got.read.price_pages)} of prices. ` : ""}{num(got.read.rows_read)} price rows read{got.read.rows.length !== got.read.rows_read ? `, ${num(got.read.rows.length)} different items` : ""}. {review ? `${num(review)} to review before it is published.` : "Nothing looks wrong."}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {books.length > 0 ? (
            <label><span className={LABEL}>Book</span>
              <select className={`${FIELD} w-full`} value={String(book)} disabled={!!busy} aria-label="Book" onChange={(e) => setBook(e.target.value === "new" ? "new" : Number(e.target.value))}>
                {books.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}<option value="new">Another book</option>
              </select></label>
          ) : <label><span className={LABEL}>Book</span><input className={`${FIELD} w-full`} value={name} maxLength={120} disabled={!!busy} aria-label="Book name" onChange={(e) => setName(e.target.value)} /></label>}
          <label><span className={LABEL}>Edition</span><input className={`${FIELD} w-full`} value={label} maxLength={80} disabled={!!busy} placeholder="March 2025" aria-label="Edition" onChange={(e) => setLabel(e.target.value)} /></label>
          {books.length > 0 && book === "new" && <label><span className={LABEL}>Its name</span><input className={`${FIELD} w-full`} value={name} maxLength={120} disabled={!!busy} aria-label="Book name" onChange={(e) => setName(e.target.value)} /></label>}
        </div>
        {error && <p className="text-[13px]" role="alert" style={{ color: "#e89090" }}>{error}</p>}
      </div>
    </Modal>
  );
}
