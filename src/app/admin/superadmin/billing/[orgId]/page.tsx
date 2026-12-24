"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import OrgBillingClassic from "./OrgBillingClassic";
import OrgBillingNew from "./OrgBillingNew";

/** Billing of one organization: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function OrgBillingPage() {
  return useUiVersion() === "new" ? <OrgBillingNew /> : <OrgBillingClassic />;
}
