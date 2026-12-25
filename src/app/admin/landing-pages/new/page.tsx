"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import NewLandingPageClassic from "./NewLandingPageClassic";
import NewLandingPageNew from "./NewLandingPageNew";

/** New landing page: the classic form is kept untouched; organizations on the new interface get the redesigned one. */
export default function NewLandingPagePage() {
  return useUiVersion() === "new" ? <NewLandingPageNew /> : <NewLandingPageClassic />;
}
