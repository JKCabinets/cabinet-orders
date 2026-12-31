import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { DashboardClient } from "./DashboardClient";

export const metadata = { title: `Dashboard — ${BRAND.name}` };

export default function DashboardPage() {
  return (
    <AppShell>
      <DashboardClient />
    </AppShell>
  );
}
