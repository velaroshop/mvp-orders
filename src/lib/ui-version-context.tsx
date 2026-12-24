"use client";

import { createContext, useContext } from "react";
import type { UiVersion } from "@/lib/ui-version";

const UiVersionContext = createContext<UiVersion>("classic");

/** Gives every admin page the interface version of the active organization (decided on the server in the admin layout). */
export function UiVersionProvider({ value, children }: { value: UiVersion; children: React.ReactNode }) {
  return <UiVersionContext.Provider value={value}>{children}</UiVersionContext.Provider>;
}

export function useUiVersion(): UiVersion {
  return useContext(UiVersionContext);
}
