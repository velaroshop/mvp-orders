"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import FooterEditClassic from "./FooterEditClassic";

/** FooterEdit: same page for both interfaces; the new one only gets the new colors for now. */
export default function FooterEditPage() {
  return (
    <ClassicSkin>
      <FooterEditClassic />
    </ClassicSkin>
  );
}
