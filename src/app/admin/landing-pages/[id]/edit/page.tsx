"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import EditLandingPageClassic from "./EditLandingPageClassic";
import EditLandingPageNew from "./EditLandingPageNew";

/** Edit landing page: the classic form is kept untouched; organizations on the new interface get the redesigned one. */
export default function EditLandingPagePage() {
  return useUiVersion() === "new" ? <EditLandingPageNew /> : <EditLandingPageClassic />;
}
