"use client";

import { ReactNode, useEffect, useId } from "react";
import { X } from "lucide-react";

const widths = { md: "sm:max-w-[460px]", lg: "sm:max-w-[560px]", xl: "sm:max-w-[680px]", "2xl": "sm:max-w-[920px]" } as const;

/**
 * Window for forms and longer content. Centered on desktop, a bottom sheet on phones; the body scrolls, header and footer stay.
 * Escape and a click on the backdrop close it, unless `busy`. Put the buttons in `footer`.
 */
const iconTones = {
  blue: "bg-ui-blue-bg text-ui-blue-fg", red: "bg-ui-red-bg text-ui-red-fg", orange: "bg-ui-orange-bg text-ui-orange-fg", cyan: "bg-ui-cyan-bg text-ui-cyan-fg",
  amber: "bg-ui-amber-bg text-ui-amber-fg", green: "bg-ui-green-bg text-ui-green-fg", purple: "bg-ui-purple-bg text-ui-purple-fg", accent: "bg-ui-accent-bg text-ui-accent-fg",
} as const;

export default function UiModal({ title, subtitle, onClose, busy = false, size = "lg", footer, children, icon, iconTone = "accent" }: {
  title: ReactNode; subtitle?: ReactNode; onClose: () => void; busy?: boolean; size?: keyof typeof widths; footer?: ReactNode; children: ReactNode;
  /** Colored tile before the title (order windows) */
  icon?: ReactNode; iconTone?: keyof typeof iconTones;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[20px] border border-ui-line bg-ui-surface text-ui-t1 shadow-ui sm:max-h-[88vh] sm:rounded-2xl ${widths[size]}`}>
        <div className="flex items-start justify-between gap-3 border-b border-ui-line px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <span className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] ${iconTones[iconTone]}`} aria-hidden="true">{icon}</span>}
            <div className="min-w-0">
              <h3 id={titleId} className="text-base font-bold">{title}</h3>
              {subtitle && <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-ui-t3">{subtitle}</div>}
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Închide fereastra" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised hover:text-ui-t1 disabled:opacity-50">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-ui-line px-5 pb-[calc(16px+env(safe-area-inset-bottom,0px))] pt-4 sm:flex-row sm:justify-end sm:pb-4">{footer}</div>}
      </div>
    </div>
  );
}
