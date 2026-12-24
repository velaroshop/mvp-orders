"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import EditStoreClassic from "./EditStoreClassic";
import EditStoreNew from "./EditStoreNew";

/** Edit store: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function EditStorePage() {
  return useUiVersion() === "new" ? <EditStoreNew /> : <EditStoreClassic />;
}
