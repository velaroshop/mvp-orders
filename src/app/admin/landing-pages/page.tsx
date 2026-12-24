"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import LandingPagesClassic from "./LandingPagesClassic";

/** LandingPages: same page for both interfaces; the new one only gets the new colors for now. */
export default function LandingPagesPage() {
  return (
    <ClassicSkin>
      <LandingPagesClassic />
    </ClassicSkin>
  );
}
