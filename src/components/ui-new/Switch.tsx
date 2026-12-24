"use client";

import { ReactNode } from "react";

/** On/off switch with a visible label. Real checkbox underneath, so keyboard and screen readers work. */
export default function UiSwitch({ checked, onChange, children, disabled = false }: { checked: boolean; onChange: (checked: boolean) => void; children?: ReactNode; disabled?: boolean }) {
  return (
    <label className={`flex min-h-[42px] cursor-pointer items-center gap-2.5 text-sm text-ui-t1 ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-6 w-[42px] shrink-0 rounded-xl bg-ui-line2 transition-colors after:absolute after:left-[3px] after:top-[3px] after:h-[18px] after:w-[18px] after:rounded-full after:bg-white after:shadow after:transition-all peer-checked:bg-ui-ok peer-checked:after:left-[21px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ui-accent"
      />
      {children}
    </label>
  );
}
