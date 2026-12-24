"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import RoasClassic from "./RoasClassic";
import RoasNew from "./RoasNew";

/** ROAS calculator: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function RoasPage() {
  return useUiVersion() === "new" ? <RoasNew /> : <RoasClassic />;
}
