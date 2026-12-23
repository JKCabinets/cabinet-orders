"use client";

import { AppShell } from "@/components/AppShell";
import { SpecBooksClient } from "./SpecBooksClient";

/**
 * /admin/spec-books -- Manufacturers & Spec Books (2026-12-22, item 22, Import A;
 * SESSION-HANDOFF-2026-11-06.md §6.40, §6.41 B, as built §6.45).
 *
 * SECURITY: every route it asks is requireAdmin's; what is shown here is what they answered.
 */
export default function SpecBooksPage() {
  return <AppShell><SpecBooksClient /></AppShell>;
}
