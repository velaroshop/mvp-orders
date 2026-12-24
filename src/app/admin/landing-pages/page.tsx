"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import LandingPagesClassic from "./LandingPagesClassic";
import LandingPagesNew from "./LandingPagesNew";

/** Landing pages: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function LandingPagesPage() {
  return useUiVersion() === "new" ? <LandingPagesNew /> : <LandingPagesClassic />;
}
