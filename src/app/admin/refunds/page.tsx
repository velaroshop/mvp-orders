"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import RefundsListClassic from "./RefundsListClassic";
import RefundsListNew from "./RefundsListNew";

/** Refunds list: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function RefundsPage() {
  return useUiVersion() === "new" ? <RefundsListNew /> : <RefundsListClassic />;
}
