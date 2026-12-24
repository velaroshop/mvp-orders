"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import AddUpsellClassic from "./AddUpsellClassic";

/** AddUpsell: same page for both interfaces; the new one only gets the new colors for now. */
export default function AddUpsellPage() {
  return (
    <ClassicSkin>
      <AddUpsellClassic />
    </ClassicSkin>
  );
}
