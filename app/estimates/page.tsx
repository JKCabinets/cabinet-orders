import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { EstimatesClient } from "./EstimatesClient";

export const metadata = { title: `Estimates — ${BRAND.name}` };

/**
 * /estimates — every estimate (2026-12-17, item 18 part 1a; §6.24 point 11).
 * Estimates access only: the route refuses anyone else, and the page says so.
 */
export default function EstimatesPage() {
  return (
    <AppShell>
      <EstimatesClient />
    </AppShell>
  );
}
