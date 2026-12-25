"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import StatsClassic from "./StatsClassic";
import StatsNew from "./StatsNew";

/** Statistics: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function StatsPage() {
  return useUiVersion() === "new" ? <StatsNew /> : <StatsClassic />;
}
