"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import UgcPromptsClassic from "./UgcPromptsClassic";
import UgcPromptsNew from "./UgcPromptsNew";

/** UGC prompt generator: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function UgcPromptsPage() {
  return useUiVersion() === "new" ? <UgcPromptsNew /> : <UgcPromptsClassic />;
}
