import { useUiVersion } from "@/lib/ui-version-context";

/**
 * Class names of the statistics page. "classic" is exactly what the page always had; "next" is for organizations on the new interface.
 * Only styling differs: the numbers and behavior come from the same code.
 */
const LOOK = {
  classic: {
    panel: "rounded-lg border border-zinc-700 bg-zinc-800",
    inner: "rounded border border-zinc-700 bg-zinc-900",
    back: "text-sm text-zinc-400 hover:text-zinc-200",
    h1: "mt-1 text-3xl font-bold text-white",
    sub: "mt-2 text-zinc-400",
    seg: "flex gap-1 rounded-md border border-zinc-700 bg-zinc-800 p-1",
    segBtn: "rounded px-3 py-1.5 text-sm",
    segOn: "bg-zinc-600 text-white",
    segOff: "text-zinc-300 hover:bg-zinc-700",
    select: "rounded-md border border-zinc-600 bg-zinc-900 px-3 py-2 text-sm text-white",
    btn: "rounded-md border border-zinc-600 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-700",
    filterBtn: "rounded-md border px-3 py-1.5 text-sm",
    filterOn: "border-zinc-400 bg-zinc-600 text-white",
    filterOff: "border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700",
    error: "rounded-md border border-red-800 bg-red-900/20 p-3 text-sm text-red-400",
    warn: "rounded-md border border-amber-800 bg-amber-900/20 p-3 text-sm text-amber-200",
    warnPanel: "rounded-lg border border-amber-800 bg-amber-900/20 p-4 text-sm text-amber-200",
    note: "rounded-md border border-zinc-600 bg-zinc-800 p-3 text-sm text-zinc-300",
    notePanel: "rounded-lg border border-zinc-700 bg-zinc-800 p-4 text-sm text-zinc-300",
    verdictBadge: "rounded border px-2 py-0.5 text-xs font-semibold",
  },
  next: {
    panel: "rounded-[14px] border border-ui-line bg-ui-surface",
    inner: "rounded-xl border border-ui-line bg-ui-raised",
    back: "text-[13px] text-ui-t3 hover:text-ui-t1",
    h1: "mt-1 text-[22px] font-bold text-ui-t1",
    sub: "mt-0.5 text-sm text-ui-t3",
    seg: "flex flex-wrap gap-1 rounded-[10px] bg-ui-raised p-1",
    segBtn: "rounded-lg px-3 py-1.5 text-[13px] font-semibold",
    segOn: "bg-ui-surface text-ui-t1 shadow-sm",
    segOff: "text-ui-t3 hover:text-ui-t1",
    select: "h-[38px] rounded-[10px] border border-ui-line2 bg-ui-surface px-3 text-sm text-ui-t1",
    btn: "h-[38px] rounded-[9px] bg-ui-raised px-3.5 text-[13px] font-semibold text-ui-t1 hover:bg-ui-line",
    filterBtn: "rounded-full border px-3 py-1.5 text-[13px] font-semibold",
    filterOn: "border-ui-accent bg-ui-accent-bg text-ui-accent-fg",
    filterOff: "border-ui-line bg-ui-surface text-ui-t2 hover:bg-ui-raised",
    error: "rounded-xl border border-ui-red-fg/30 bg-ui-red-bg p-3 text-sm text-ui-red-fg",
    warn: "rounded-xl border border-ui-amber-fg/30 bg-ui-amber-bg p-3 text-sm text-ui-amber-fg",
    warnPanel: "rounded-xl border border-ui-amber-fg/30 bg-ui-amber-bg p-4 text-sm text-ui-amber-fg",
    note: "rounded-xl border border-ui-line bg-ui-raised p-3 text-sm text-ui-t2",
    notePanel: "rounded-[14px] border border-ui-line bg-ui-surface p-4 text-sm text-ui-t2",
    verdictBadge: "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
  },
} as const;

export function useStatsLook() {
  return LOOK[useUiVersion() === "new" ? "next" : "classic"];
}

export type VerdictLook = { badge: string; border: string };
/** Verdict colors per code: classic = the original utility classes, next = the tokens of the new interface */
export const VERDICT_TONES_NEXT = {
  scale: { badge: "bg-ui-green-bg text-ui-green-fg border-transparent", border: "border-l-ui-ok" },
  watch: { badge: "bg-ui-amber-bg text-ui-amber-fg border-transparent", border: "border-l-ui-amber-fg" },
  stop: { badge: "bg-ui-red-bg text-ui-red-fg border-transparent", border: "border-l-ui-danger" },
  reduce: { badge: "bg-ui-orange-bg text-ui-orange-fg border-transparent", border: "border-l-ui-orange-fg" },
  early: { badge: "bg-ui-gray-bg text-ui-gray-fg border-transparent", border: "border-l-ui-line2" },
  paused: { badge: "bg-ui-gray-bg text-ui-gray-fg border-transparent", border: "border-l-ui-line2" },
  cooldown: { badge: "bg-ui-blue-bg text-ui-blue-fg border-transparent", border: "border-l-ui-blue-fg" },
  nospend: { badge: "bg-ui-gray-bg text-ui-gray-fg border-transparent", border: "border-l-ui-line2" },
  noprice: { badge: "bg-ui-gray-bg text-ui-gray-fg border-transparent", border: "border-l-ui-line2" },
} as const;
