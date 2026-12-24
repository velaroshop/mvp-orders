"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import OwnPageEditorClassic from "./OwnPageEditorClassic";

/** OwnPageEditor: same page for both interfaces; the new one only gets the new colors for now. */
export default function OwnPageEditorPage() {
  return (
    <ClassicSkin>
      <OwnPageEditorClassic />
    </ClassicSkin>
  );
}
