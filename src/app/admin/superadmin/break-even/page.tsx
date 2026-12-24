"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import BreakEvenClassic from "./BreakEvenClassic";
import BreakEvenNew from "./BreakEvenNew";

/** CPA break-even: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function BreakEvenPage() {
  return useUiVersion() === "new" ? <BreakEvenNew /> : <BreakEvenClassic />;
}
