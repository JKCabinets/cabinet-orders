import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { NewEstimate } from "./NewEstimate";

export const metadata = { title: `New estimate — ${BRAND.name}` };

/**
 * /estimates/new[?job=CUS-1001] — a new estimate, MADE AT ONCE (2026-12-17, item
 * 18; part 1a, revised for part 1b -- SESSION-HANDOFF-2026-11-06.md §6.28 point
 * 1): its number now, blank -- or linked to the custom job with its customer,
 * rooms, finishes, booking and SKU lines imported -- then opened in the builder.
 */
export default async function NewEstimatePage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { job } = await searchParams;
  const j = typeof job === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(job) ? job : null;
  return (
    <AppShell>
      <NewEstimate job={j} />
    </AppShell>
  );
}
