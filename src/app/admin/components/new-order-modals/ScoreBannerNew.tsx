"use client";

import { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";

interface ScoreData {
  score: number | null;
  level: "NEW" | "PERFECT" | "GOOD" | "POOR" | "BAD";
  totalOrders?: number;
  ordersLast12Months?: number;
  resolvedLast12Months?: number;
  returnedLast12Months?: number;
  returnRatePercent?: number;
  firstOrderOn?: string | null;
  lastOrderOn?: string | null;
  phone?: string;
}

const LEVEL = {
  NEW: { dot: "bg-ui-t3", text: "text-ui-t2", box: "border-ui-line bg-ui-raised", label: "NEW" },
  PERFECT: { dot: "bg-ui-green-fg", text: "text-ui-green-fg", box: "border-ui-line bg-ui-raised", label: "PERFECT" },
  GOOD: { dot: "bg-ui-blue-fg", text: "text-ui-blue-fg", box: "border-ui-line bg-ui-raised", label: "GOOD" },
  POOR: { dot: "bg-ui-amber-fg", text: "text-ui-amber-fg", box: "border-ui-amber-fg/40 bg-ui-amber-bg", label: "POOR" },
  BAD: { dot: "bg-ui-red-fg", text: "text-ui-red-fg", box: "border-ui-red-fg/40 bg-ui-red-bg", label: "BAD" },
};

/** Customer score of an order (order windows, new look). Same endpoint and logic as ScoreBanner. */
export function ScoreBannerNew({ orderId }: { orderId: string }) {
  const [data, setData] = useState<ScoreData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/orders/${orderId}/customer-score`);
        if (res.ok && !cancelled) setData(await res.json());
      } catch {}
      if (!cancelled) setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [orderId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-ui-raised px-3 py-2">
        <div className="h-3 w-3 animate-pulse rounded-full bg-ui-line2" />
        <span className="text-xs text-ui-t3">Se încarcă scorul...</span>
      </div>
    );
  }
  if (!data) return null;

  const config = LEVEL[data.level] || LEVEL.NEW;
  const isNew = data.level === "NEW";
  const row = (label: string, value: React.ReactNode, className = "text-ui-t1") => (
    <div className="flex justify-between"><span className="text-ui-t3">{label}</span><span className={className}>{value}</span></div>
  );

  return (
    <div>
      <button
        type="button"
        aria-expanded={isNew ? undefined : expanded}
        onClick={() => !isNew && setExpanded(!expanded)}
        className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left ${config.box} ${isNew ? "cursor-default" : "cursor-pointer hover:brightness-95"}`}
      >
        <span className={`inline-block h-3 w-3 shrink-0 rounded-full ${config.dot}`} />
        <span className={`text-xs font-semibold ${config.text}`}>{config.label}</span>
        {isNew ? (
          <span className="ml-1 text-xs text-ui-t3">Client nou, fără istoric</span>
        ) : (
          <span className="ml-1 text-xs text-ui-t2">Retur: {data.returnRatePercent}% ({data.returnedLast12Months} din {data.resolvedLast12Months} expediate, 12 luni)</span>
        )}
        {!isNew && <ChevronDown className={`ml-auto h-3.5 w-3.5 shrink-0 text-ui-t3 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />}
      </button>

      {expanded && !isNew && (
        <div className="mt-1 space-y-1 rounded-xl border border-ui-line bg-ui-surface px-3 py-2 text-xs">
          {row("Total comenzi (all time)", data.totalOrders)}
          {row("Comenzi 12 luni", data.ordersLast12Months)}
          {row("Expediate", data.resolvedLast12Months)}
          {row("Livrate cu succes", (data.resolvedLast12Months || 0) - (data.returnedLast12Months || 0), "text-ui-green-fg")}
          {row("Returnate", data.returnedLast12Months, "text-ui-red-fg")}
          <div className="border-t border-ui-line pt-1">{row("Rata retur", `${data.returnRatePercent}%`, `font-semibold ${config.text}`)}</div>
          {data.firstOrderOn && row("Prima comandă", new Date(data.firstOrderOn).toLocaleDateString("ro-RO"), "text-ui-t2")}
          {data.lastOrderOn && row("Ultima comandă", new Date(data.lastOrderOn).toLocaleDateString("ro-RO"), "text-ui-t2")}
        </div>
      )}
    </div>
  );
}
