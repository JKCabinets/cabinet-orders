import { BRAND } from "@/lib/brand";
import { Metadata } from "next";
import { SLAClient } from "./SLAClient";

export const metadata: Metadata = { title: `SLA · ${BRAND.name}` };

export default function Page() {
  return <SLAClient />;
}
