import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { CabinetPricing } from "./CabinetPricing";

export const metadata = { title: `Cabinet Pricing — ${BRAND.name}` };

/** /estimates/cabinet-pricing (2026-12-23, item 22; §6.46). ⚠ An Estimates Manager's: its one route answers nobody else, so the page has nothing to show them. */
export default function CabinetPricingPage() {
  return <AppShell><CabinetPricing /></AppShell>;
}
