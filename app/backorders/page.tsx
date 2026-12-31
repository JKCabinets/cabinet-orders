import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { BackordersClient } from "./BackordersClient";

export const metadata = { title: `Backorders — ${BRAND.name}` };

export default function BackordersPage() {
  return (
    <AppShell>
      <BackordersClient />
    </AppShell>
  );
}
