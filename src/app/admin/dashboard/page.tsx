"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import DashboardClassic from "./DashboardClassic";
import DashboardNew from "./DashboardNew";

/** Dashboard: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function DashboardPage() {
  return useUiVersion() === "new" ? <DashboardNew /> : <DashboardClassic />;
}
