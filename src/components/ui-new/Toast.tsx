"use client";

import { useEffect } from "react";
import { Check, CircleAlert, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info";

const tones: Record<ToastType, { icon: React.ReactNode; box: string }> = {
  success: { icon: <Check className="h-4 w-4" />, box: "bg-ui-green-bg text-ui-green-fg" },
  error: { icon: <CircleAlert className="h-4 w-4" />, box: "bg-ui-red-bg text-ui-red-fg" },
  info: { icon: <Info className="h-4 w-4" />, box: "bg-ui-blue-bg text-ui-blue-fg" },
};

/** Short message that closes itself (3 s by default). Sits above the bottom tab bar on phones. */
export default function UiToast({ isOpen, onClose, type, message, duration = 3000 }: { isOpen: boolean; onClose: () => void; type: ToastType; message: string; duration?: number }) {
  useEffect(() => {
    if (!isOpen || duration <= 0) return;
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [isOpen, duration, onClose]);

  if (!isOpen) return null;
  const t = tones[type];
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom,0px))] z-[110] flex justify-center px-4 lg:bottom-6">
      <div role={type === "error" ? "alert" : "status"} className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-xl border border-ui-line bg-ui-surface py-2.5 pl-2.5 pr-2 text-[13.5px] font-medium text-ui-t1 shadow-ui">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${t.box}`}>{t.icon}</span>
        <span className="min-w-0">{message}</span>
        <button type="button" onClick={onClose} aria-label="Închide mesajul" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised"><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
    </div>
  );
}
