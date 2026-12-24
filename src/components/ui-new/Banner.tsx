import { ReactNode } from "react";

const tones = {
  error: "bg-ui-red-bg text-ui-red-fg border-ui-red-fg/30",
  success: "bg-ui-green-bg text-ui-green-fg border-ui-green-fg/30",
  warning: "bg-ui-amber-bg text-ui-amber-fg border-ui-amber-fg/30",
  info: "bg-ui-raised text-ui-t2 border-ui-line",
};

/** Inline message bar. Pass onDismiss to show a close button. */
export default function UiBanner({ tone = "info", onDismiss, children, className = "" }: { tone?: keyof typeof tones; onDismiss?: () => void; children: ReactNode; className?: string }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-[13.5px] ${tones[tone]} ${className}`}>
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && <button type="button" onClick={onDismiss} aria-label="Închide mesajul" className="shrink-0 rounded px-1 text-lg leading-none opacity-70 hover:opacity-100">×</button>}
    </div>
  );
}
