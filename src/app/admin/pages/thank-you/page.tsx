"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import ThankYouClassic from "./ThankYouClassic";

/** ThankYou: same page for both interfaces; the new one only gets the new colors for now. */
export default function ThankYouPage() {
  return (
    <ClassicSkin>
      <ThankYouClassic />
    </ClassicSkin>
  );
}
