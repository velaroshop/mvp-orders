"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import StoreListClassic from "./StoreListClassic";
import StoreListNew from "./StoreListNew";

/** Stores list: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function StorePage() {
  return useUiVersion() === "new" ? <StoreListNew /> : <StoreListClassic />;
}
