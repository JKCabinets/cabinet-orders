import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { EstimateBuilder } from "../EstimateBuilder";

export const metadata = { title: `Estimate — ${BRAND.name}` };

/** /estimates/JK-EST-1042[-R1] — one estimate, in the builder (2026-12-17, item 18; parts 1a and 1b). */
export default async function EstimatePage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const r = decodeURIComponent(ref);
  return (
    <AppShell>
      <EstimateBuilder key={r} refParam={r} />
    </AppShell>
  );
}
