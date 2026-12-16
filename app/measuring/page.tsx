import { AppShell } from "@/components/AppShell";
import { MeasuringClient } from "./MeasuringClient";

export const metadata = { title: "Measuring \u2014 JK Cabinets" };

/**
 * /measuring — the in-home measuring visits booked in Shopify (2026-12-16,
 * item 19). A booking has no work order, so no queue lists it; this does.
 */
export default function MeasuringPage() {
  return (
    <AppShell>
      <MeasuringClient />
    </AppShell>
  );
}
