"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import TeamClassic from "./TeamClassic";
import TeamNew from "./TeamNew";

/** Team: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function TeamPage() {
  return useUiVersion() === "new" ? <TeamNew /> : <TeamClassic />;
}
