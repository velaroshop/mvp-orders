"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { ReactNode } from "react";

/** Page buttons: first, last, and the pages around the current one */
export function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total));
  const sorted = Array.from(set).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

/** Footer of a list: what is shown on the left, numbered pages on the right. */
export default function UiPagination({ current, total, onPage, children, className = "" }: { current: number; total: number; onPage: (page: number) => void; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 text-[13px] text-ui-t3 ${className}`}>
      <span className="tabular-nums">{children}</span>
      {total > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagini">
          <button type="button" aria-label="Înapoi" onClick={() => onPage(current - 1)} disabled={current === 1} className="grid h-8 min-w-8 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          {pageNumbers(current, total).map((n, i) =>
            n === "…" ? (
              <span key={`gap-${i}`} className="px-1">…</span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === current ? "page" : undefined}
                className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[13px] font-medium tabular-nums ${n === current ? "bg-ui-accent text-white" : "text-ui-t2 hover:bg-ui-raised"}`}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" aria-label="Înainte" onClick={() => onPage(current + 1)} disabled={current === total} className="grid h-8 min-w-8 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised disabled:opacity-40">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
