"use client";

import { ReactNode, useEffect, useId } from "react";
import { TriangleAlert } from "lucide-react";
import UiButton from "./Button";
import UiInput from "./Input";

/** Destructive confirmation where the user has to type a word. Centered on desktop, bottom sheet on phones. */
export default function UiTypedConfirmDialog({ title, message, word, value, onChange, confirmLabel, busy = false, onConfirm, onCancel }: {
  title: string; message: ReactNode; word: string; value: string; onChange: (v: string) => void;
  confirmLabel: string; busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel, busy]);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="w-full overflow-hidden rounded-t-[20px] border border-ui-line bg-ui-surface text-ui-t1 shadow-ui sm:max-w-[460px] sm:rounded-2xl">
        <div className="flex gap-3.5 px-[22px] pb-1.5 pt-5">
          <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-ui-red-bg text-ui-red-fg" aria-hidden="true"><TriangleAlert className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1 space-y-3">
            <h3 id={titleId} className="text-base font-bold">{title}</h3>
            <div className="text-sm text-ui-t2">{message} Scrie <strong className="text-ui-t1">{word}</strong> ca să confirmi.</div>
            <UiInput autoFocus value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onConfirm()} placeholder={word} aria-label={`Scrie ${word}`} />
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 px-[22px] pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-4 sm:flex-row sm:justify-end sm:gap-2.5 sm:pb-5">
          <UiButton size="lg" className="sm:!h-[38px]" onClick={onCancel} disabled={busy}>Anulează</UiButton>
          <UiButton variant="danger" size="lg" className="sm:!h-[38px]" onClick={onConfirm} disabled={busy || value.trim().toUpperCase() !== word}>{confirmLabel}</UiButton>
        </div>
      </div>
    </div>
  );
}
