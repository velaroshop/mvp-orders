"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import PartialsClassic from "./PartialsClassic";
import PartialsNew from "./PartialsNew";

/** Partial orders: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function PartialsPage() {
  return useUiVersion() === "new" ? <PartialsNew /> : <PartialsClassic />;
}
