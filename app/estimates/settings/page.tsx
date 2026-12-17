import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "./SettingsClient";

export const metadata = { title: "Estimate settings \u2014 JK Cabinets" };

/** /estimates/settings — promotions, tax rates and treatment, the accountant's switch, the defaults (Managers; 2026-12-17, item 18 part 1a). */
export default function EstimateSettingsPage() {
  return (
    <AppShell>
      <SettingsClient />
    </AppShell>
  );
}
