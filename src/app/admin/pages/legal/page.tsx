"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import LegalClassic from "./LegalClassic";
import LegalNew from "./LegalNew";

/** Legal pages: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function LegalPage() {
  return useUiVersion() === "new" ? <LegalNew /> : <LegalClassic />;
}
