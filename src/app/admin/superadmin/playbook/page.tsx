"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import PlaybookNew from "./PlaybookNew";

/** Creative Playbook (superadmin tool). Built for the new interface only. */
export default function PlaybookPage() {
  if (useUiVersion() !== "new") {
    return <div className="p-6 text-sm text-zinc-300">Creative Playbook este disponibil doar în interfața nouă.</div>;
  }
  return <PlaybookNew />;
}
