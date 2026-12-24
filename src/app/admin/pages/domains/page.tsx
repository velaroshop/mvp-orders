"use client";

import ClassicSkin from "@/components/ui-new/ClassicSkin";
import DomainsClassic from "./DomainsClassic";

/** Domains: same page for both interfaces; the new one only gets the new colors for now. */
export default function DomainsPage() {
  return (
    <ClassicSkin>
      <DomainsClassic />
    </ClassicSkin>
  );
}
