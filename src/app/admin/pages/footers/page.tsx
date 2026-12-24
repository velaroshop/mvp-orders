"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import FootersClassic from "./FootersClassic";
import FootersNew from "./FootersNew";

/** Footers: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function FootersPage() {
  return useUiVersion() === "new" ? <FootersNew /> : <FootersClassic />;
}
