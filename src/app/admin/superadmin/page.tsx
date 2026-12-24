"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import OrganizationsClassic from "./OrganizationsClassic";
import OrganizationsNew from "./OrganizationsNew";

/** Superadmin organizations: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function SuperadminPage() {
  return useUiVersion() === "new" ? <OrganizationsNew /> : <OrganizationsClassic />;
}
