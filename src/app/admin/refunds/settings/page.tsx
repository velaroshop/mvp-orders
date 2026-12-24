"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import RefundSettingsClassic from "./RefundSettingsClassic";
import RefundSettingsNew from "./RefundSettingsNew";

/** Refund settings: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function RefundSettingsPage() {
  return useUiVersion() === "new" ? <RefundSettingsNew /> : <RefundSettingsClassic />;
}
