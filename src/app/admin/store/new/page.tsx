"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import NewStoreClassic from "./NewStoreClassic";
import NewStoreNew from "./NewStoreNew";

/** New store: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function NewStorePage() {
  return useUiVersion() === "new" ? <NewStoreNew /> : <NewStoreClassic />;
}
