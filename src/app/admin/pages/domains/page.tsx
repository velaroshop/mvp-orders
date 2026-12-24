"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import DomainsClassic from "./DomainsClassic";
import DomainsNew from "./DomainsNew";

/** Domains: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function DomainsPage() {
  return useUiVersion() === "new" ? <DomainsNew /> : <DomainsClassic />;
}
