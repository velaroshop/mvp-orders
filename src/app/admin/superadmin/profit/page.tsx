"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ProfitClassic from "./ProfitClassic";
import ProfitNew from "./ProfitNew";

/** Net profit: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function ProfitPage() {
  return useUiVersion() === "new" ? <ProfitNew /> : <ProfitClassic />;
}
