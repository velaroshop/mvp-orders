"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import TutorialClassic from "./TutorialClassic";
import TutorialNew from "./TutorialNew";

/** Tutorial: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function TutorialPage() {
  return useUiVersion() === "new" ? <TutorialNew /> : <TutorialClassic />;
}
