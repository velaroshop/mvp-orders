"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import AddUpsellClassic from "./AddUpsellClassic";
import AddUpsellNew from "./AddUpsellNew";

/** Add upsell: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function AddUpsellPage() {
  return useUiVersion() === "new" ? <AddUpsellNew /> : <AddUpsellClassic />;
}
