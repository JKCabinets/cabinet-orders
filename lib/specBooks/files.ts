/** Where a book's file is kept, and what is taken (2026-12-22, item 22, Import A). By its fingerprint: the same file is one file. */
export type FileAsk = { manufacturer: string; name: string; bytes: number; sha256: string; kind: "pdf" | "sheet" };
export const MAX_BOOK_BYTES = 500 * 1024 * 1024;   // ours; the project's own limit in Supabase is lower, and says so
export const bookPath = (a: Pick<FileAsk, "manufacturer" | "sha256" | "kind">): string => `${a.manufacturer}/${a.sha256}.${a.kind === "pdf" ? "pdf" : "csv"}`;
export function readFileAsk(v: unknown): FileAsk | null {
  const f = v as Record<string, unknown> | null;
  if (!f || typeof f !== "object" || typeof f.manufacturer !== "string" || !/^[a-z][a-z0-9_]{0,39}$/.test(f.manufacturer) || typeof f.name !== "string" || !f.name.trim() || f.name.length > 240
      || typeof f.bytes !== "number" || !Number.isSafeInteger(f.bytes) || f.bytes < 1 || f.bytes > MAX_BOOK_BYTES || typeof f.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(f.sha256) || (f.kind !== "pdf" && f.kind !== "sheet")) return null;
  return { manufacturer: f.manufacturer, name: f.name.replace(/[\u0000-\u001f]/g, " ").trim(), bytes: f.bytes, sha256: f.sha256, kind: f.kind };
}
