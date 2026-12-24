"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import StatsClassic from "./StatsClassic";

/** Stats: same page for both interfaces; the new one only gets the new colors for now. */
export default function StatsPage() {
  return (
    <ClassicSkin>
      <StatsClassic />
    </ClassicSkin>
  );
}
