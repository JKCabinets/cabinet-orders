import { BRAND } from "@/lib/brand";
import { AppShell } from "@/components/AppShell";
import { ProjectsClient } from "./ProjectsClient";

export const metadata = { title: `Projects — ${BRAND.name}` };

export default function ProjectsPage() {
  return (
    <AppShell>
      <ProjectsClient />
    </AppShell>
  );
}
