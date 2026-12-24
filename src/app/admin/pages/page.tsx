"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import OwnPagesClassic from "./OwnPagesClassic";
import OwnPagesNew from "./OwnPagesNew";

/** Own pages list: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function OwnPagesPage() {
  return useUiVersion() === "new" ? <OwnPagesNew /> : <OwnPagesClassic />;
}
