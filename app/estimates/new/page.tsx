import { AppShell } from "@/components/AppShell";
import { EstimateBuilder } from "../EstimateBuilder";

export const metadata = { title: "New estimate \u2014 JK Cabinets" };

/**
 * /estimates/new[?job=CUS-1001] — a new estimate (2026-12-17, item 18 part 1a):
 * blank, or filled from a custom job once. Its number comes at its first save.
 */
export default async function NewEstimatePage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { job } = await searchParams;
  const j = typeof job === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(job) ? job : null;
  return (
    <AppShell>
      <EstimateBuilder key={j ?? "blank"} refParam={null} job={j} />
    </AppShell>
  );
}
