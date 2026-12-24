"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import NewProductClassic from "./NewProductClassic";
import NewProductNew from "./NewProductNew";

/** New product: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function NewProductPage() {
  return useUiVersion() === "new" ? <NewProductNew /> : <NewProductClassic />;
}
