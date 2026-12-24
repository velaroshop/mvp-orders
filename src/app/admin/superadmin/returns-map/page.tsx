"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ReturnsMapClassic from "./ReturnsMapClassic";
import ReturnsMapNew from "./ReturnsMapNew";

/** Returns map: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function ReturnsMapPage() {
  return useUiVersion() === "new" ? <ReturnsMapNew /> : <ReturnsMapClassic />;
}
