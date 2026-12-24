"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ProductsListClassic from "./ProductsListClassic";
import ProductsListNew from "./ProductsListNew";

/** Products list: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function ProductsPage() {
  return useUiVersion() === "new" ? <ProductsListNew /> : <ProductsListClassic />;
}
