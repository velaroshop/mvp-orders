"use client";

import { useUiVersion } from "@/lib/ui-version-context";
import VideoConvertClassic from "./VideoConvertClassic";
import VideoConvertNew from "./VideoConvertNew";

/** Video converter: the classic page is kept untouched; organizations on the new interface get the redesigned one. */
export default function VideoConvertPage() {
  return useUiVersion() === "new" ? <VideoConvertNew /> : <VideoConvertClassic />;
}
