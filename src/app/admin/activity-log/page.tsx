"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ActivityLogClassic from "./ActivityLogClassic";
import ActivityLogNew from "./ActivityLogNew";

/** Activity log: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function ActivityLogPage() {
  return useUiVersion() === "new" ? <ActivityLogNew /> : <ActivityLogClassic />;
}
