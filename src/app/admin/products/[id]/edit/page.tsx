"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import EditProductClassic from "./EditProductClassic";
import EditProductNew from "./EditProductNew";

/** Edit product: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function EditProductPage() {
  return useUiVersion() === "new" ? <EditProductNew /> : <EditProductClassic />;
}
