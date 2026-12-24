"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import RefundDetailClassic from "./RefundDetailClassic";
import RefundDetailNew from "./RefundDetailNew";

/** Refund detail: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function RefundDetailPage(props: { params: Promise<{ id: string }> }) {
  return useUiVersion() === "new" ? <RefundDetailNew {...props} /> : <RefundDetailClassic {...props} />;
}
