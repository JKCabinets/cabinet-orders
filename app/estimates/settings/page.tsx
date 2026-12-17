import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "./SettingsClient";

export const metadata = { title: "Estimate settings \u2014 JK Cabinets" };

/** /estimates/settings — Promotions, Estimated tax, Defaults (2026-12-17, item 18; 1a, reworked for 1b): a Manager changes them; anyone with Estimates access reads them. */
export default function EstimateSettingsPage() {
  return (
    <AppShell>
      <SettingsClient />
    </AppShell>
  );
}
