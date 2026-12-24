"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import EditLandingPageClassic from "./EditLandingPageClassic";

/** EditLandingPage: same page for both interfaces; the new one only gets the new colors for now. */
export default function EditLandingPagePage() {
  return (
    <ClassicSkin>
      <EditLandingPageClassic />
    </ClassicSkin>
  );
}
