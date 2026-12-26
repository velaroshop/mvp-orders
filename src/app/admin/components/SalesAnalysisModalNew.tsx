"use client";

import { useState, useEffect } from "react";
import { ChartColumn } from "lucide-react";
import UiModal from "@/components/ui-new/Modal";
import UiSegmented from "@/components/ui-new/Segmented";
import UiKpiTile from "@/components/ui-new/KpiTile";

interface SalesAnalysisModalProps {
  pageId: string;
  pageName: string;
  onClose: () => void;
}

interface OfferStat { code: string; label: string; count: number; pct: number; confirmedCount: number; confirmedPct: number; aov: number }
interface SalesData {
  totalOrders: number; totalConfirmed: number; totalTesting: number; totalRevenue: number; globalAov: number;
  includeTesting: boolean; offerStats: OfferStat[];
}

const PERIODS = [0, 1, 3, 7, 30, 60];
const periodLabel = (p: number) => (p === 0 ? "Azi" : p === 1 ? "Ieri" : `${p} zile`);
const lei = (n: number) => `${n.toLocaleString("ro-RO", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} lei`;

/** Sales analysis of a landing page, new look. Same endpoint and same logic as SalesAnalysisModal. */
export default function SalesAnalysisModalNew({ pageId, pageName, onClose }: SalesAnalysisModalProps) {
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesPeriod, setSalesPeriod] = useState(7);
  const [salesIncludeTesting, setSalesIncludeTesting] = useState(false);

  async function fetchData(period: number, includeTesting: boolean) {
    setSalesLoading(true);
    setSalesData(null);
    try {
      const res = await fetch(`/api/landing-pages/${pageId}/sales-analysis?period=${period}&includeTesting=${includeTesting}`);
      if (!res.ok) throw new Error("Failed to fetch");
      setSalesData(await res.json());
    } catch {
      setSalesData(null);
    } finally {
      setSalesLoading(false);
    }
  }

  useEffect(() => {
    fetchData(salesPeriod, salesIncludeTesting);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const message = (text: string) => <p className="py-8 text-center text-sm text-ui-t3">{text}</p>;

  return (
    <UiModal
      title="Analiză vânzări"
      subtitle={pageName}
      icon={<ChartColumn className="h-5 w-5" aria-hidden="true" />}
      iconTone="blue"
      size="xl"
      onClose={onClose}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ui-line pb-3">
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
          <span className="shrink-0 text-xs text-ui-t3">Perioadă:</span>
          <UiSegmented
            label="Perioadă"
            options={PERIODS.map((p) => ({ value: String(p), label: periodLabel(p) }))}
            value={String(salesPeriod)}
            onChange={(v) => { const p = Number(v); setSalesPeriod(p); fetchData(p, salesIncludeTesting); }}
          />
        </div>
        <button
          type="button"
          aria-pressed={salesIncludeTesting}
          onClick={() => { const next = !salesIncludeTesting; setSalesIncludeTesting(next); fetchData(salesPeriod, next); }}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${salesIncludeTesting ? "border-ui-amber-fg/40 bg-ui-amber-bg text-ui-amber-fg" : "border-ui-line2 bg-ui-surface text-ui-t2 hover:text-ui-t1"}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${salesIncludeTesting ? "bg-ui-amber-fg" : "bg-ui-t3"}`} />
          Testing
        </button>
      </div>

      <div className="pt-4">
        {salesLoading ? message("Se încarcă datele...")
          : !salesData ? message("Nu s-au putut încărca datele.")
          : salesData.totalOrders === 0 ? message("Nicio comandă în această perioadă.")
          : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <UiKpiTile
                  label="Total comenzi"
                  value={salesData.totalOrders}
                  note={<>din care confirmate: <span className="text-ui-green-fg">{salesData.totalConfirmed}</span>{salesData.totalTesting > 0 && <span className="ml-2 text-ui-amber-fg">· testing: {salesData.totalTesting}</span>}</>}
                />
                <UiKpiTile label="Revenue total" value={lei(salesData.totalRevenue)} note="toate statusurile" />
                <UiKpiTile label="AOV global" value={lei(salesData.globalAov)} note="valoare medie / comandă" />
              </div>

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ui-t3">Distribuție oferte</h4>
                <div className="space-y-2">
                  {salesData.offerStats.filter((o) => o.count > 0).map((offer) => (
                    <div key={offer.code} className="rounded-xl border border-ui-line bg-ui-raised p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-ui-t1">{offer.label}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-medium text-ui-t2">{offer.count} comenzi</span>
                          <span className="min-w-[38px] text-right text-xs font-bold text-ui-t1">{offer.pct.toFixed(1)}%</span>
                        </div>
                      </div>
                      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-ui-line2">
                        <div className="h-full rounded-full bg-ui-accent transition-all" style={{ width: `${offer.pct}%` }} />
                      </div>
                      <div className="flex items-center gap-4 text-[11px] text-ui-t2">
                        <span>Confirmate: <span className="text-ui-green-fg">{offer.confirmedCount}</span>{offer.count > 0 && <span className="text-ui-t3"> ({offer.confirmedPct.toFixed(0)}%)</span>}</span>
                        <span>AOV: <span className="text-ui-t1">{lei(offer.aov)}</span></span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-[11px] text-ui-t3">
                {salesData.includeTesting
                  ? "Afișează exclusiv comenzile cu status Testing."
                  : "Include toate comenzile (queue, pending, confirmed, cancelled etc.), excl. testing."}
              </p>
            </div>
          )}
      </div>
    </UiModal>
  );
}
