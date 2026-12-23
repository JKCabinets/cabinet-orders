"use client";

/**
 * Makes the estimate, then opens it (2026-12-17, item 18 part 1b). Once per
 * visit: a second render never makes a second estimate (React may run an effect
 * twice in development; a reload makes a new one -- an untouched blank is
 * discarded when its maker leaves it).
 *
 * ⚠ ONE CUSTOM QUOTE, ONE NUMBER (2026-12-22, §6.43 point 5): a quote that has an
 * estimate is refused with it, and this asks: replace it -- its next revision, made
 * from the quote's rooms -- or go back.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PILL_NEUTRAL } from "@/components/pill";
import type { ExistingEstimate } from "@/lib/estimateRevisions";
import { ReplaceDialog } from "../ReplaceDialog";

type Made = { ok: boolean; path?: string; message?: string; existing?: ExistingEstimate | null };
let making: { key: string; at: number; p: Promise<Made> } | null = null;
async function make(body: Record<string, unknown>): Promise<Made> {
  try {
    const res = await fetch("/api/estimates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const b = await res.json().catch(() => null);
    return res.status === 201 && b?.path ? { ok: true, path: String(b.path) }
      : { ok: false, message: b?.message ?? `The estimate could not be made (${res.status}).`, ...(b && "existing" in b ? { existing: b.existing as ExistingEstimate | null } : {}) };
  } catch { return { ok: false, message: "The estimate could not be made. Check your connection and try again." }; }
}

export function NewEstimate({ job }: { job: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingEstimate | null>(null);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const key = job ?? "blank";
    if (!making || making.key !== key || Date.now() - making.at > 5000) making = { key, at: Date.now(), p: make(job ? { job } : { blank: true }) };
    void making.p.then((r) => {
      if (r.ok) router.replace(`/estimates/${r.path}`);
      else if (r.existing) setExisting(r.existing);
      else setError(r.message ?? "The estimate could not be made.");
    });
  }, [job, router]);
  const replace = async (reason: string) => {
    if (!existing || busy) return;
    setBusy(true); setRefused(null);
    const r = await make({ job, replace: { number: existing.number, seen: existing.seen, reason } });
    setBusy(false);
    if (r.ok) { router.replace(`/estimates/${r.path}`); return; }
    setRefused(r.message ?? "Nothing was replaced.");
    if (r.existing) setExisting(r.existing);
    else if (r.existing === null) { setExisting(null); setError(r.message ?? null); }
  };
  return (
    <>
      <PageHeader eyebrow="Estimates" title="New estimate" />
      <div className="px-6 lg:px-8 flex flex-col gap-3 items-start">
        {error || existing ? (
          <>
            {error && <div className="glass rounded-brand p-4 text-[13px]" style={{ color: "#e89090" }}>{error}</div>}
            <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All estimates</Link>
          </>
        ) : <p className="text-[13px] text-cream/60">Making the estimate{job ? ` from ${job}` : ""}…</p>}
      </div>
      {existing && (
        <ReplaceDialog existing={existing} who="" yours="A new one, made from the quote’s rooms," busy={busy} error={refused}
          onClose={() => { if (window.history.length > 1) router.back(); else router.push("/estimates"); }} onReplace={(reason) => void replace(reason)} />
      )}
    </>
  );
}
