"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import CustomersClassic from "./CustomersClassic";
import CustomersNew from "./CustomersNew";

/** Customers list: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function CustomersPage() {
  return useUiVersion() === "new" ? <CustomersNew /> : <CustomersClassic />;
}
