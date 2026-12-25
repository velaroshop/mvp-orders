"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import CustomerDetailClassic from "./CustomerDetailClassic";
import CustomerDetailNew from "./CustomerDetailNew";

/** Customer details: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function CustomerDetailsPage() {
  return useUiVersion() === "new" ? <CustomerDetailNew /> : <CustomerDetailClassic />;
}
