"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import AdsDashboardClassic from "./AdsDashboardClassic";
import AdsDashboardNew from "./AdsDashboardNew";

/** Ads dashboard: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function AdsDashboardPage() {
  return useUiVersion() === "new" ? <AdsDashboardNew /> : <AdsDashboardClassic />;
}
