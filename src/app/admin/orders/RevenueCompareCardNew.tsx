"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiCard from "@/components/ui-new/Card";

interface RevenueData {
  period: string;
  totalRevenue: number;
  orderCount: number;
}

interface Props {
  data: RevenueData[];
  yesterdayData?: RevenueData[];
  /** "YYYY-MM-DD" of the selected single day; a day before today is finished, so it is compared whole with the day before */
  selectedDate?: string | null;
  granularity: "hourly" | "daily" | "monthly";
  loading?: boolean;
  hideRevenue?: boolean;
}

const money = (n: number, digits = 2) => n.toLocaleString("ro-RO", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Revenue of the selected day against the day before. Same numbers as the classic chart card, drawn as in the approved mockup. */
export default function RevenueCompareCardNew({ data, yesterdayData, selectedDate, granularity, loading, hideRevenue }: Props) {
  const yesterdayMap = new Map<string, number>();
  const yesterdayOrdersMap = new Map<string, number>();
  yesterdayData?.forEach((item) => {
    yesterdayMap.set(item.period, item.totalRevenue);
    yesterdayOrdersMap.set(item.period, item.orderCount);
  });

  const formattedData = data.map((item) => {
    let displayLabel = item.period;
    if (granularity === "daily") {
      const date = new Date(item.period);
      displayLabel = `${date.getUTCDate()} ${date.toLocaleString("en-US", { month: "short", timeZone: "UTC" })}`;
    } else if (granularity === "monthly") {
      const [year, month] = item.period.split("-");
      const date = new Date(parseInt(year), parseInt(month) - 1);
      displayLabel = date.toLocaleString("en-US", { month: "short", year: "numeric" });
    }
    return { ...item, displayLabel, yesterdayRevenue: yesterdayMap.get(item.period) ?? null, yesterdayOrders: yesterdayOrdersMap.get(item.period) ?? null };
  });

  const todayTotal = data.reduce((s, d) => s + d.totalRevenue, 0);
  const todayOrders = data.reduce((s, d) => s + d.orderCount, 0);
  const yesterdayTotal = yesterdayData ? yesterdayData.reduce((s, d) => s + d.totalRevenue, 0) : 0;
  const yesterdayOrders = yesterdayData ? yesterdayData.reduce((s, d) => s + d.orderCount, 0) : 0;
  const hasYesterday = !!yesterdayData && yesterdayData.length > 0;

  // Only the current day is still running: for it, the previous day is cut at the current hour. A finished day is compared whole.
  const todayKey = new Date().toLocaleDateString("en-CA");
  const isLive = !selectedDate || selectedDate >= todayKey;
  const partial = granularity === "hourly" && isLive;
  const shortDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("ro-RO", { day: "numeric", month: "short", timeZone: "UTC" });
  const prevKey = selectedDate ? new Date(new Date(`${selectedDate}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10) : null;
  const curLabel = isLive || !selectedDate ? "Azi" : shortDate(selectedDate);
  const prevLabel = isLive || !prevKey ? "Ieri" : shortDate(prevKey);

  const currentHourKey = `${String(new Date().getHours()).padStart(2, "0")}:00`;
  const yesterdaySameTime = yesterdayData ? yesterdayData.filter((d) => d.period <= currentHourKey).reduce((s, d) => s + d.totalRevenue, 0) : 0;
  const yesterdaySameTimeOrders = yesterdayData ? yesterdayData.filter((d) => d.period <= currentHourKey).reduce((s, d) => s + d.orderCount, 0) : 0;

  const diffPercent =
    partial && yesterdaySameTime > 0
      ? ((todayTotal - yesterdaySameTime) / yesterdaySameTime) * 100
      : yesterdayTotal > 0
      ? ((todayTotal - yesterdayTotal) / yesterdayTotal) * 100
      : null;
  const isUp = diffPercent !== null && diffPercent >= 0;
  const gap = yesterdayTotal - todayTotal; // positive = still to recover, negative = passed

  const mainKey = hideRevenue ? "orderCount" : "totalRevenue";
  const yestKey = hideRevenue ? "yesterdayOrders" : "yesterdayRevenue";
  const prevValue = partial ? yesterdaySameTime : yesterdayTotal;
  const prevOrders = partial ? yesterdaySameTimeOrders : yesterdayOrders;

  if (loading) {
    return (
      <UiCard className="flex min-h-60 items-center justify-center p-5">
        <p className="text-sm text-ui-t3">Se încarcă...</p>
      </UiCard>
    );
  }

  return (
    <UiCard className="flex min-w-0 flex-col gap-3.5 p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ui-t1">{hideRevenue ? "Comenzi" : "Venituri"} {isLive ? "azi" : curLabel}</h3>
          <p className="mt-0.5 text-xs text-ui-t3">
            {partial ? "Azi vs. ieri la aceeași oră" : isLive ? "Azi vs. ieri" : `${curLabel} vs. ${prevLabel}, zile complete`}
          </p>
        </div>
        <div className="flex gap-4 text-xs text-ui-t2">
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-3.5 rounded bg-ui-accent" />{curLabel}</span>
          {hasYesterday && <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-3.5 rounded bg-ui-t3" />{prevLabel}</span>}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div>
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">{curLabel}{partial ? ` · ${currentHourKey}` : ""}</div>
          {hideRevenue ? (
            <div className="text-2xl font-bold leading-tight tracking-tight tabular-nums text-ui-t1">{todayOrders} <small className="text-xs font-semibold text-ui-t3">comenzi</small></div>
          ) : (
            <>
              <div className="text-2xl font-bold leading-tight tracking-tight tabular-nums text-ui-t1">{money(todayTotal)} <small className="text-xs font-semibold text-ui-t3">RON</small></div>
              <div className="text-[12.5px] text-ui-t3 tabular-nums">{todayOrders} comenzi</div>
            </>
          )}
        </div>
        {hasYesterday && diffPercent !== null && !hideRevenue ? (
          <UiBadge tone={isUp ? "green" : "red"}>
            {isUp ? <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />}
            {isUp ? "+" : ""}{diffPercent.toFixed(1)}%
          </UiBadge>
        ) : <span />}
        {hasYesterday ? (
          <div className="text-right">
            <div className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">{partial ? `Ieri · ${currentHourKey}` : prevLabel}</div>
            {hideRevenue ? (
              <div className="text-base font-bold tabular-nums text-ui-t2">{prevOrders} <small className="text-xs font-normal text-ui-t3">comenzi</small></div>
            ) : (
              <>
                <div className="text-base font-bold tabular-nums text-ui-t2">{money(prevValue)} RON</div>
                <div className="text-[12.5px] text-ui-t3 tabular-nums">{prevOrders} comenzi</div>
              </>
            )}
          </div>
        ) : <span />}
      </div>

      {hasYesterday && partial && !hideRevenue && yesterdayTotal > 0 && (
        <div className="text-[12.5px] text-ui-t3 tabular-nums">
          Ieri total: {money(yesterdayTotal, 0)} RON{" · "}
          {gap > 0 ? (
            <>de recuperat: <b className="font-semibold text-ui-red-fg">{money(gap, 0)} RON ({(-(gap / yesterdayTotal) * 100).toFixed(1)}%)</b></>
          ) : (
            <b className="font-semibold text-ui-green-fg">Ai depășit ziua de ieri cu {money(Math.abs(gap), 0)} RON (+{((Math.abs(gap) / yesterdayTotal) * 100).toFixed(1)}%)</b>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1">
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={formattedData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="ordersTodayGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--ui-accent)" stopOpacity={0.25} />
                <stop offset="95%" stopColor="var(--ui-accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-line)" vertical={false} />
            <XAxis dataKey="displayLabel" stroke="var(--ui-line)" tick={{ fill: "var(--ui-t3)", fontSize: 11 }} tickLine={false} interval={granularity === "hourly" ? 3 : "preserveStartEnd"} />
            <YAxis
              stroke="var(--ui-line)"
              tick={{ fill: "var(--ui-t3)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              allowDecimals={!hideRevenue}
              tickFormatter={(v) => (hideRevenue ? v : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v)}
            />
            <Tooltip
              contentStyle={{ backgroundColor: "var(--ui-surface)", border: "1px solid var(--ui-line2)", borderRadius: "10px", color: "var(--ui-t1)", fontSize: "12px" }}
              labelFormatter={(label) => `${label}`}
              formatter={(value, name) => {
                const label = name === yestKey ? prevLabel : curLabel;
                if (value === null || value === undefined) return ["-", label];
                return hideRevenue ? [`${Number(value)} comenzi`, label] : [`${money(Number(value))} RON`, label];
              }}
            />
            {hasYesterday && (
              <Area type="monotone" dataKey={yestKey} stroke="var(--ui-t3)" strokeWidth={1.8} strokeDasharray="4 4" fill="none" dot={false} connectNulls={false} isAnimationActive={false} />
            )}
            <Area type="monotone" dataKey={mainKey} stroke="var(--ui-accent)" strokeWidth={2.4} fill="url(#ordersTodayGrad)" dot={false} connectNulls={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </UiCard>
  );
}
