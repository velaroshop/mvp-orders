"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import UiCard from "@/components/ui-new/Card";

interface DailyRevenue {
  period: string; // YYYY-MM-DD
  totalRevenue: number;
  orderCount: number;
}

interface MonthlyRevenueChartProps {
  thisMonthData: DailyRevenue[];
  lastMonthData: DailyRevenue[];
  thisMonthLabel: string; // e.g. "Octombrie 2026"
  lastMonthLabel: string; // e.g. "Septembrie 2026"
  loading?: boolean;
  // Pass current date so the component knows how many days have elapsed
  today?: Date;
}

export default function MonthlyRevenueCardNew({
  thisMonthData,
  lastMonthData,
  thisMonthLabel,
  lastMonthLabel,
  loading,
  today: todayProp,
}: MonthlyRevenueChartProps) {
  const today = todayProp ?? new Date();
  const daysElapsed = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysRemaining = daysInMonth - daysElapsed;
  const isMonthComplete = daysRemaining === 0;

  // Totals
  const thisTotal = thisMonthData.reduce((s, d) => s + d.totalRevenue, 0);
  const lastTotal = lastMonthData.reduce((s, d) => s + d.totalRevenue, 0);
  const thisOrders = thisMonthData.reduce((s, d) => s + d.orderCount, 0);
  const lastOrders = lastMonthData.reduce((s, d) => s + d.orderCount, 0);
  const diffPct = lastTotal > 0 ? ((thisTotal - lastTotal) / lastTotal) * 100 : null;
  const isUp = diffPct !== null && diffPct >= 0;

  // Prediction — use only fully completed days (exclude today which is incomplete)
  const completedDays = daysElapsed - 1;
  const recentDays = Math.min(7, completedDays);
  // Exclude today's entry (last item) from the slice so we only average complete days
  const completedData = thisMonthData.slice(0, -1);
  const recentData = completedData.slice(-recentDays);
  const recentTotal = recentData.reduce((s, d) => s + d.totalRevenue, 0);
  const dailyAvgRecent = recentDays > 0 ? recentTotal / recentDays : 0;
  // Also compute simple average for display (on completed days only)
  const completedTotal = completedData.reduce((s, d) => s + d.totalRevenue, 0);
  const dailyAvgSimple = completedDays > 0 ? completedTotal / completedDays : 0;
  // Use recent trend for projection (more responsive, but only if we have ≥3 completed days)
  const dailyAvg = completedDays >= 3 ? dailyAvgRecent : dailyAvgSimple;
  const projectedTotal = thisTotal + dailyAvg * daysRemaining;
  const projectedVsLast = lastTotal > 0 ? ((projectedTotal - lastTotal) / lastTotal) * 100 : null;
  const projectedIsUp = projectedVsLast !== null && projectedVsLast >= 0;

  // Confidence: more days elapsed = more reliable
  const confidenceLabel =
    daysElapsed <= 3 ? "estimare timpurie" :
    daysElapsed <= 10 ? "estimare moderată" :
    daysElapsed <= 20 ? "estimare bună" : "estimare solidă";

  // Merge by day-of-month so both lines align on the X axis
  const thisMap = new Map<number, { rev: number; orders: number }>();
  thisMonthData.forEach((d) => {
    const day = new Date(d.period + "T12:00:00Z").getUTCDate();
    thisMap.set(day, { rev: d.totalRevenue, orders: d.orderCount });
  });
  const lastMap = new Map<number, { rev: number; orders: number }>();
  lastMonthData.forEach((d) => {
    const day = new Date(d.period + "T12:00:00Z").getUTCDate();
    lastMap.set(day, { rev: d.totalRevenue, orders: d.orderCount });
  });

  const maxDay = Math.max(
    thisMonthData.length > 0
      ? new Date(thisMonthData[thisMonthData.length - 1].period + "T12:00:00Z").getUTCDate()
      : 0,
    lastMonthData.length > 0
      ? new Date(lastMonthData[lastMonthData.length - 1].period + "T12:00:00Z").getUTCDate()
      : 0,
    isMonthComplete ? daysInMonth : Math.max(daysInMonth, 28)
  );

  const chartData = Array.from({ length: maxDay }, (_, i) => {
    const day = i + 1;
    // Projected: from today (inclusive) to end of month, as a running cumulative
    // We show the projected *daily* value as a flat line = dailyAvg, only for future days
    const isPastOrToday = day <= daysElapsed;
    const isFuture = day > daysElapsed;
    return {
      day,
      thisMonth: thisMap.get(day)?.rev ?? null,
      lastMonth: lastMap.get(day)?.rev ?? null,
      // Anchor the projected line at today's last actual value, then extend with dailyAvg
      projected: !isMonthComplete && isFuture && dailyAvg > 0 ? dailyAvg : null,
      // Connection point: at daysElapsed, show daily avg so line connects smoothly
      projectedAnchor: !isMonthComplete && day === daysElapsed && dailyAvg > 0 ? (thisMap.get(day)?.rev ?? dailyAvg) : null,
    };
  });

  // Merge projectedAnchor into projected so the line is continuous from today
  const mergedChartData = chartData.map((d) => ({
    ...d,
    projected: d.projectedAnchor !== null ? d.projectedAnchor : d.projected,
  }));

  const money = (n: number, d = 2) => n.toLocaleString("ro-RO", { minimumFractionDigits: d, maximumFractionDigits: d });
  const showProjection = !isMonthComplete && dailyAvg > 0;
  const badge = (value: number, estimate = false) => (
    <span className={`inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-bold ${value >= 0 ? "bg-ui-green-bg text-ui-green-fg" : "bg-ui-red-bg text-ui-red-fg"}`}>
      {value >= 0 ? <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />}
      {value >= 0 ? "+" : ""}{value.toFixed(1)}%{estimate && <span className="text-[11px] font-medium opacity-80">est.</span>}
    </span>
  );

  if (loading) {
    return (
      <UiCard className="flex min-h-60 items-center justify-center p-5">
        <p className="text-sm text-ui-t3">Se încarcă...</p>
      </UiCard>
    );
  }

  return (
    <UiCard className="flex h-full min-w-0 flex-col gap-3.5 p-5">
      <div>
        <h3 className="text-sm font-bold text-ui-t1">Venituri lunare</h3>
        <p className="mt-0.5 text-xs text-ui-t3">Luna curentă vs luna trecută</p>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">{thisMonthLabel}</div>
          <div className="text-2xl font-bold leading-tight tracking-tight tabular-nums text-ui-t1">{money(thisTotal)} <small className="text-xs font-semibold text-ui-t3">RON</small></div>
          <div className="text-[12.5px] tabular-nums text-ui-t3">{thisOrders} comenzi</div>
        </div>
        {diffPct !== null ? badge(diffPct) : <span />}
        <div className="text-right">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">{lastMonthLabel}</div>
          <div className="text-base font-bold tabular-nums text-ui-t2">{money(lastTotal)} <small className="text-xs font-normal text-ui-t3">RON</small></div>
          <div className="text-[12.5px] tabular-nums text-ui-t3">{lastOrders} comenzi</div>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={mergedChartData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="monthThisGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--ui-accent)" stopOpacity={0.28} />
                <stop offset="95%" stopColor="var(--ui-accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-line)" vertical={false} />
            <XAxis dataKey="day" stroke="var(--ui-line)" tick={{ fill: "var(--ui-t3)", fontSize: 11 }} tickLine={false} interval={4} />
            <YAxis stroke="var(--ui-line)" tick={{ fill: "var(--ui-t3)", fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)} />
            <Tooltip
              contentStyle={{ backgroundColor: "var(--ui-surface)", border: "1px solid var(--ui-line2)", borderRadius: "10px", color: "var(--ui-t1)", fontSize: "12px" }}
              labelFormatter={(label) => `Ziua ${label}`}
              formatter={(value, name) => {
                if (value === null || value === undefined) return ["-", String(name)];
                const formatted = `${money(Number(value))} RON`;
                if (name === "thisMonth") return [formatted, thisMonthLabel];
                if (name === "lastMonth") return [formatted, lastMonthLabel];
                if (name === "projected") return [formatted, "Prognoză zi"];
                return [formatted, String(name)];
              }}
            />
            <Area type="monotone" dataKey="lastMonth" stroke="var(--ui-t3)" strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="4 4" fill="none" dot={false} connectNulls={false} isAnimationActive={false} />
            <Area type="monotone" dataKey="thisMonth" stroke="var(--ui-accent)" strokeWidth={2.2} fill="url(#monthThisGrad)" dot={false} connectNulls={false} />
            {showProjection && (
              <Area type="monotone" dataKey="projected" stroke="var(--ui-accent)" strokeOpacity={0.6} strokeWidth={1.6} strokeDasharray="3 4" fill="none" dot={false} connectNulls={false} isAnimationActive={false} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ui-t2">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-4 rounded bg-ui-accent" />{thisMonthLabel}</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-ui-t3" />{lastMonthLabel}</span>
        {showProjection && <span className="inline-flex items-center gap-1.5"><i className="inline-block h-0 w-4 border-t-[1.5px] border-dotted border-ui-accent/60" />Prognoză zilnică</span>}
      </div>

      {showProjection && (
        <div className="flex items-start justify-between gap-3 border-t border-ui-line pt-3.5">
          <div>
            <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">Prognoză finală lună</div>
            <div className="text-xl font-bold leading-tight tracking-tight tabular-nums text-ui-accent-fg">{money(projectedTotal)} <small className="text-xs font-semibold text-ui-t3">RON</small></div>
            <div className="mt-0.5 text-xs tabular-nums text-ui-t3">~{money(dailyAvg, 0)} RON/zi · {daysRemaining} zile rămase · {confidenceLabel}</div>
          </div>
          {projectedVsLast !== null && badge(projectedVsLast, true)}
        </div>
      )}
    </UiCard>
  );
}
