"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import LegalEditClassic from "./LegalEditClassic";

/** LegalEdit: same page for both interfaces; the new one only gets the new colors for now. */
export default function LegalEditPage() {
  return (
    <ClassicSkin>
      <LegalEditClassic />
    </ClassicSkin>
  );
}
