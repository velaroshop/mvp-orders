"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import ImageCompressClassic from "./ImageCompressClassic";
import ImageCompressNew from "./ImageCompressNew";

/** WebP converter: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function ImageCompressPage() {
  return useUiVersion() === "new" ? <ImageCompressNew /> : <ImageCompressClassic />;
}
