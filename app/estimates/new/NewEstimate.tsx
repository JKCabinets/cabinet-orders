"use client";

/**
 * Makes the estimate, then opens it (2026-12-17, item 18 part 1b). Once per
 * visit: a second render never makes a second estimate (React may run an effect
 * twice in development; a reload makes a new one -- an untouched blank is
 * discarded when its maker leaves it).
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/AppShell";
import { PILL_NEUTRAL } from "@/components/pill";

let making: { key: string; at: number; p: Promise<{ ok: boolean; path?: string; message?: string }> } | null = null;

export function NewEstimate({ job }: { job: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const key = job ?? "blank";
    if (!making || making.key !== key || Date.now() - making.at > 5000) {
      making = { key, at: Date.now(), p: (async () => {
        try {
          const res = await fetch("/api/estimates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(job ? { job } : { blank: true }) });
          const body = await res.json().catch(() => null);
          return res.status === 201 && body?.path ? { ok: true, path: String(body.path) } : { ok: false, message: body?.message ?? `The estimate could not be made (${res.status}).` };
        } catch { return { ok: false, message: "The estimate could not be made. Check your connection and try again." }; }
      })() };
    }
    void making.p.then((r) => { if (r.ok) router.replace(`/estimates/${r.path}`); else setError(r.message ?? "The estimate could not be made."); });
  }, [job, router]);
  return (
    <>
      <PageHeader eyebrow="Estimates" title="New estimate" />
      <div className="px-6 lg:px-8 flex flex-col gap-3 items-start">
        {error ? (
          <>
            <div className="glass rounded-brand p-4 text-[13px]" style={{ color: "#e89090" }}>{error}</div>
            <Link href="/estimates" className={PILL_NEUTRAL}><ChevronLeft className="w-3.5 h-3.5" />All estimates</Link>
          </>
        ) : <p className="text-[13px] text-cream/60">Making the estimate{job ? ` from ${job}` : ""}…</p>}
      </div>
    </>
  );
}
