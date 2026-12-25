"use client";

import { useState } from "react";
import { COUNTY_PATHS, COUNTY_NAMES } from "./county-data";
import { normalizeToId } from "./RomaniaMap";
import type { CountyStat } from "@/app/api/admin/returns-map/route";

interface Props {
  stats: CountyStat[];
  selectedId?: string | null;
  onCountyClick?: (countyId: string, name: string) => void;
}

/** Same map as before (same county shapes and color scale), with a selected county and theme colors for the tooltip and legend. */
export default function RomaniaMapNew({ stats, selectedId, onCountyClick }: Props) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number; name: string; stat: CountyStat | null } | null>(null);

  const statById = new Map<string, CountyStat>();
  for (const s of stats) {
    const id = normalizeToId(s.county);
    if (id) statById.set(id, s);
  }

  function getColor(id: string): string {
    const s = statById.get(id);
    if (!s) return "var(--ui-raised)"; // no data
    const rate = s.returnRate;
    if (rate === 0) return "#166534";
    if (rate < 5) return "#15803d";
    if (rate < 10) return "#16a34a";
    if (rate < 15) return "#ca8a04";
    if (rate < 20) return "#d97706";
    if (rate < 25) return "#ea580c";
    if (rate < 35) return "#dc2626";
    return "#991b1b";
  }

  function handleMouseMove(e: React.MouseEvent<SVGElement>, id: string) {
    const rect = (e.currentTarget as SVGElement).closest("svg")!.getBoundingClientRect();
    setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, name: COUNTY_NAMES[id] ?? id, stat: statById.get(id) ?? null });
  }

  const rateTone = (r: number) => (r > 20 ? "text-ui-red-fg" : r > 10 ? "text-ui-amber-fg" : "text-ui-green-fg");

  return (
    <div className="relative w-full select-none">
      <svg viewBox="0 0 613 433" className="h-auto w-full" style={{ maxHeight: 460 }} role="group" aria-label="Harta județelor">
        {Object.entries(COUNTY_PATHS).map(([id, d]) => (
          <path
            key={id}
            d={d}
            fill={getColor(id)}
            stroke={selectedId === id ? "var(--ui-t1)" : "var(--ui-bg)"}
            strokeWidth={selectedId === id ? 2 : 0.6}
            className="cursor-pointer transition-opacity hover:opacity-80"
            tabIndex={0}
            role="button"
            aria-label={COUNTY_NAMES[id] ?? id}
            aria-pressed={selectedId === id}
            onMouseMove={(e) => handleMouseMove(e, id)}
            onMouseLeave={() => setTooltip(null)}
            onClick={() => onCountyClick?.(id, COUNTY_NAMES[id] ?? id)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onCountyClick?.(id, COUNTY_NAMES[id] ?? id); } }}
          />
        ))}
      </svg>

      {tooltip && (
        <div className="pointer-events-none absolute z-10 rounded-lg border border-ui-line bg-ui-surface px-3 py-2 text-xs shadow-ui" style={{ left: tooltip.x + 12, top: tooltip.y - 8 }}>
          <p className="mb-1 font-semibold text-ui-t1">{tooltip.name}</p>
          {tooltip.stat ? (
            <>
              <p className="text-ui-t2">Rată retur: <b className={rateTone(tooltip.stat.returnRate)}>{tooltip.stat.returnRate.toFixed(1)}%</b></p>
              <p className="text-ui-t2">{tooltip.stat.returnedOrders} / {tooltip.stat.totalOrders} colete finalizate</p>
              {tooltip.stat.returnedValue > 0 && <p className="text-ui-t2">{tooltip.stat.returnedValue.toLocaleString("ro-RO", { maximumFractionDigits: 0 })} RON pierdut</p>}
            </>
          ) : (
            <p className="text-ui-t3">Date insuficiente</p>
          )}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        {[["#166534", "0%"], ["#16a34a", "5%"], ["#ca8a04", "15%"], ["#ea580c", "25%"], ["#991b1b", "35%+"], ["var(--ui-raised)", "N/A"]].map(([color, label]) => (
          <span key={label} className="flex items-center gap-1 text-[11px] text-ui-t3"><i className="h-3 w-3 rounded-sm" style={{ backgroundColor: color }} />{label}</span>
        ))}
      </div>
    </div>
  );
}
