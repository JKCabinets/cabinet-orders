"use client";

/**
 * The signed-in member's Estimates access, for what a screen SHOWS (2026-12-17,
 * item 18 part 1a): the sidebar's entry and a custom job's Estimates section
 * appear only with it. Fetched once per page from /api/estimates/access/me and
 * shared, as lib/skuOptions is; a failed read is not cached.
 *
 * ⚠ SHOWING IS NOT ALLOWING: every estimates route reads the access from the
 * database again itself (lib/estimateAccess).
 */
import { useEffect, useState } from "react";

export type EstimatesAccessLevel = "estimates" | "manager" | null;
export const ESTIMATES_ACCESS_LABEL: Record<"none" | "estimates" | "manager", string> = {
  none: "No access", estimates: "Estimates", manager: "Manager",
};

let cache: { access: EstimatesAccessLevel } | null = null;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function load(): Promise<void> {
  inflight ??= (async () => {
    try {
      const res = await fetch("/api/estimates/access/me", { cache: "no-store" });
      if (!res.ok) return;
      const b = await res.json() as { access?: unknown };
      cache = { access: b.access === "estimates" || b.access === "manager" ? b.access : null };
      listeners.forEach((fn) => fn());
    } catch { /* not cached: the next screen asks again */ } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** undefined while unknown; then null (none), "estimates" or "manager". */
export function useEstimatesAccess(): EstimatesAccessLevel | undefined {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    if (!cache) void load();
    return () => { listeners.delete(fn); };
  }, []);
  return cache ? cache.access : undefined;
}
