"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import NewLandingPageClassic from "./NewLandingPageClassic";

/** NewLandingPage: same page for both interfaces; the new one only gets the new colors for now. */
export default function NewLandingPagePage() {
  return (
    <ClassicSkin>
      <NewLandingPageClassic />
    </ClassicSkin>
  );
}
