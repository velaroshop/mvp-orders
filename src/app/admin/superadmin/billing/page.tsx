"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import BillingListClassic from "./BillingListClassic";
import BillingListNew from "./BillingListNew";

/** Billing list: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function BillingPage() {
  return useUiVersion() === "new" ? <BillingListNew /> : <BillingListClassic />;
}
