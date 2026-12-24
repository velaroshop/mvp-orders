"use client";

import { ReactNode } from "react";
import { useUiVersion } from "@/lib/ui-version-context";

/**
 * Shows a classic page unchanged, but with the new interface colors when the organization is on the new interface.
 * Used for pages whose logic is too risky to rewrite just for looks (domains, page editors); they are redesigned later.
 */
export default function ClassicSkin({ children }: { children: ReactNode }) {
  return useUiVersion() === "new" ? <div className="classic-skin">{children}</div> : <>{children}</>;
}
