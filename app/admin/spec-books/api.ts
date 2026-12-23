"use client";
/** The page's calls (2026-12-22, item 22, Import A): the answer, or the refusal's own words. */
export type Refusal = { error: string; message: string; [k: string]: unknown };
export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; refusal: Refusal };
export async function ask<T = Record<string, unknown>>(path: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown): Promise<Answer<T>> {
  try {
    const res = await fetch(`/api/admin/spec-books${path}`, { method, cache: "no-store", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    const j = await res.json().catch(() => null) as Record<string, unknown> | null;
    if (res.ok && j) return { ok: true, data: j as T };
    return { ok: false, status: res.status, refusal: { ...(j ?? {}), error: String(j?.error ?? "failed"), message: String(j?.message ?? j?.error ?? `The OMS did not answer (${res.status}). Try again.`) } };
  } catch { return { ok: false, status: 0, refusal: { error: "offline", message: "The connection failed, so nothing was changed. Try again." } }; }
}
export const when = (iso: string): string => new Date(iso).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
export const day = (iso: string): string => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("en-US", { timeZone: iso.length === 10 ? "UTC" : "America/Phoenix", month: "short", day: "numeric", year: "numeric" });
export const usd = (cents: number | null): string => (cents === null ? "–" : `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
export const num = (n: number): string => n.toLocaleString("en-US");
/** "12.50", "$1,234.5" -> cents; "" -> null (not offered); undefined when it is not an amount. */
export function readUsd(t: string): number | null | undefined {
  const s = t.replace(/[$,\s]/g, "");
  if (s === "" || s === "–" || s === "-") return null;
  if (!/^\d{1,7}(\.\d{0,2})?$|^\.\d{1,2}$/.test(s)) return undefined;
  return Math.round(Number(s) * 100);
}
