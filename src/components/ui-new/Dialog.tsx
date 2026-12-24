"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import UiButton from "./Button";

export type DialogTone = "blue" | "red" | "amber" | "green";

const tones: Record<DialogTone, string> = {
  blue: "bg-ui-blue-bg text-ui-blue-fg",
  red: "bg-ui-red-bg text-ui-red-fg",
  amber: "bg-ui-amber-bg text-ui-amber-fg",
  green: "bg-ui-green-bg text-ui-green-fg",
};

interface UiConfirmDialogProps {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** red = irreversible action, green = promote/confirm, blue = neutral action */
  tone?: DialogTone;
  icon: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * "Are you sure?" dialog. Centered on desktop, a bottom sheet with large buttons on phones.
 * Escape and a click on the backdrop cancel. The cancel button is focused first, so an accidental Enter never confirms.
 */
export default function UiConfirmDialog({ title, message, confirmLabel, cancelLabel = "Renunță", tone = "blue", icon, onConfirm, onCancel }: UiConfirmDialogProps) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const confirmVariant = tone === "red" ? "danger" : tone === "green" ? "success" : "primary";

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="w-full overflow-hidden rounded-t-[20px] border border-ui-line bg-ui-surface text-ui-t1 shadow-ui sm:max-w-[460px] sm:rounded-2xl">
        <div className="flex gap-3.5 px-[22px] pb-1.5 pt-5">
          <span className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl ${tones[tone]}`} aria-hidden="true">{icon}</span>
          <div className="min-w-0">
            <h3 id={titleId} className="mb-1 text-base font-bold">{title}</h3>
            <div className="text-sm text-ui-t2">{message}</div>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 px-[22px] pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4 sm:flex-row sm:justify-end sm:gap-2.5 sm:pb-5">
          <button ref={cancelRef} type="button" onClick={onCancel} className="inline-flex h-11 items-center justify-center rounded-[9px] bg-ui-raised px-4 text-sm font-semibold text-ui-t1 hover:bg-ui-line sm:h-[38px]">{cancelLabel}</button>
          <UiButton variant={confirmVariant} size="lg" className="sm:!h-[38px]" onClick={onConfirm}>{confirmLabel}</UiButton>
        </div>
      </div>
    </div>
  );
}
