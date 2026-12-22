"use client";

/**
 * ⚠ A CUSTOM JOB'S ESTIMATE, AT A GLANCE (2026-12-19, item 18 part 1c;
 * SESSION-HANDOFF-2026-11-06.md §6.33 point 8; Garrett: "a color-coded status
 * with a clickable estimate number"). On the Custom Jobs list and on the job.
 *
 *   ⚪ Draft · 🔵 Estimate sent · 🟣 Estimate viewed · 🟠 Changes requested ·
 *   🟢 Estimate accepted · 🔴 Estimate declined, expired or canceled (1d)
 *
 * Which estimate shows, and "+N" for the others: lib/estimateStanding's
 * jobChip, from the job's own row (orders.estimate_standing, kept by the
 * database) -- live with the row. ⚠ FOR THOSE WITH ESTIMATES ACCESS (§6.33
 * point 8): anyone else sees nothing here, the list and the job as before; the
 * number opens the estimate.
 */
import Link from "next/link";
import type { Order } from "@/lib/data";
import { arizonaToday } from "@/lib/dates";
import { CHIP, jobChip } from "@/lib/estimateStanding";
import { useEstimatesAccess } from "@/lib/useEstimatesAccess";

export function EstimateChip({ order, size = "sm", empty = "—", className = "" }: { order: Pick<Order, "estimate_standing">; size?: "sm" | "md"; empty?: string; className?: string }) {
  const access = useEstimatesAccess();
  if (!access) return null;
  const chip = jobChip(order.estimate_standing, arizonaToday());
  if (!chip) return <span className={`text-[10px] text-cream/35 italic ${className}`} data-estimate-chip="none">{empty}</span>;
  const c = CHIP[chip.kind];
  const text = size === "md" ? "text-[11.5px]" : "text-[10px]";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 whitespace-nowrap ${text} ${className}`} data-estimate-chip={chip.kind}
      style={{ background: c.bg, border: `0.5px solid ${c.border}`, color: c.color }} title={chip.label}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: c.dot }} aria-hidden="true" />
      <span>{chip.label}</span>
      <Link href={`/estimates/${chip.path}`} className="font-mono underline decoration-dotted hover:decoration-solid" onClick={(e) => e.stopPropagation()}>{chip.ref}</Link>
      {chip.more > 0 && <span className="opacity-75" title={`${chip.more} more estimate${chip.more > 1 ? "s" : ""} on this job`}>+{chip.more}</span>}
    </span>
  );
}
