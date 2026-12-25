"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import OrdersClassic from "./OrdersClassic";
import OrdersNew from "./OrdersNew";

/** Orders: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function OrdersPage() {
  return useUiVersion() === "new" ? <OrdersNew /> : <OrdersClassic />;
}
