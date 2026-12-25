"use client";

import { useEffect, useState } from "react";
import UiCard from "@/components/ui-new/Card";
import UiSegmented from "@/components/ui-new/Segmented";
import { PARTIAL_PERIODS, type PartialPeriod } from "@/lib/partial-period";

/** Period buttons shared by both cards (same options as the classic filter). */
function PeriodFilter({ value, onChange }: { value: PartialPeriod; onChange: (value: PartialPeriod) => void }) {
  return (
    <div className="max-w-full overflow-x-auto">
      <UiSegmented<PartialPeriod> label="Perioadă" value={value} onChange={onChange} options={PARTIAL_PERIODS.map((p) => ({ value: p.value, label: p.label }))} />
    </div>
  );
}

function Bar({ pct, className }: { pct: number; className: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-ui-raised">
      <div className={`h-full rounded-full transition-all duration-700 ${className}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

interface StatusRow {
  status: string;
  count: number;
}

interface PartialStats {
  total: number;
  statusBreakdown: StatusRow[];
}

const STATUS_META: Record<string, { label: string; text: string; bar: string }> = {
  pending: { label: "În așteptare", text: "text-ui-blue-fg", bar: "bg-ui-blue-fg" },
  accepted: { label: "Acceptate", text: "text-ui-green-fg", bar: "bg-ui-green-fg" },
  refused: { label: "Refuzate", text: "text-ui-red-fg", bar: "bg-ui-red-fg" },
  unanswered: { label: "Fără răspuns", text: "text-ui-orange-fg", bar: "bg-ui-orange-fg" },
  call_later: { label: "Sună mai târziu", text: "text-ui-purple-fg", bar: "bg-ui-purple-fg" },
  duplicate: { label: "Duplicate", text: "text-ui-amber-fg", bar: "bg-ui-amber-fg" },
};

const CAPTURED_LABEL: Record<PartialPeriod, string> = {
  today: "parțiale capturate astăzi",
  yesterday: "parțiale capturate ieri",
  "3": "parțiale capturate în ultimele 3 zile",
  "7": "parțiale capturate în ultimele 7 zile",
  "30": "parțiale capturate în ultimele 30 de zile",
  all: "parțiale capturate în total",
};

const EMPTY_LABEL: Record<PartialPeriod, string> = {
  today: "Nicio parțială azi încă.",
  yesterday: "Nicio parțială ieri.",
  "3": "Nicio parțială în această perioadă.",
  "7": "Nicio parțială în această perioadă.",
  "30": "Nicio parțială în această perioadă.",
  all: "Nicio parțială.",
};

export function PartialStatsCardNew() {
  const [stats, setStats] = useState<PartialStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PartialPeriod>("today");

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetch(`/api/partial-orders/stats?period=${period}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  return (
    <UiCard className="space-y-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ui-t1">Parțiale</h3>
          <p className="mt-0.5 text-xs text-ui-t3">Distribuție pe statusuri</p>
        </div>
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm text-ui-t3">Se încarcă...</p>
        </div>
      ) : stats ? (
        <>
          <div>
            <p className="text-5xl font-bold leading-none tabular-nums text-ui-t1">{stats.total}</p>
            <p className="mt-1.5 text-xs text-ui-t3">{CAPTURED_LABEL[period]}</p>
          </div>

          <div className="space-y-3 border-t border-ui-line pt-4">
            {stats.statusBreakdown.map(({ status, count }) => {
              const meta = STATUS_META[status];
              if (!meta) return null;
              const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
              return (
                <div key={status}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-xs text-ui-t2">{meta.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-ui-t3">{pct.toFixed(0)}%</span>
                      <span className={`w-6 text-right text-xs font-semibold ${meta.text}`}>{count}</span>
                    </div>
                  </div>
                  <Bar pct={pct} className={meta.bar} />
                </div>
              );
            })}
          </div>

          {stats.total === 0 && <p className="py-2 text-center text-sm text-ui-t3">{EMPTY_LABEL[period]}</p>}
        </>
      ) : (
        <p className="py-4 text-center text-sm text-ui-t3">Nu s-au putut încărca datele.</p>
      )}
    </UiCard>
  );
}

interface AgentStat {
  id: string;
  name: string;
  email: string;
  converted: number;
}

interface ReturnRate {
  final: number;
  returned: number;
  rate: number;
}

interface ConversionStats {
  totalPartials: number;
  totalConverted: number;
  conversionRate: number;
  returns: { partial: ReturnRate; direct: ReturnRate } | null;
  agentBreakdown: AgentStat[];
  period: string;
}

const AGENT_BARS = ["bg-ui-accent", "bg-ui-purple-fg", "bg-ui-cyan-fg", "bg-ui-green-fg", "bg-ui-amber-fg"];

export function PartialConversionCardNew({ isOwner }: { isOwner: boolean }) {
  const [stats, setStats] = useState<ConversionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<PartialPeriod>("30");

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetch(`/api/partial-orders/conversion-stats?period=${period}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  const periodLabel = PARTIAL_PERIODS.find((o) => o.value === period)?.label || "";

  return (
    <UiCard className="space-y-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ui-t1">Rată de conversie parțiale</h3>
          <p className="mt-0.5 text-xs text-ui-t3">Parțiale convertite în comenzi</p>
        </div>
        <PeriodFilter value={period} onChange={setPeriod} />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <p className="text-sm text-ui-t3">Se încarcă...</p>
        </div>
      ) : stats ? (
        <>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="text-4xl font-bold leading-none tabular-nums text-ui-t1">
                {stats.conversionRate}
                <span className="text-2xl text-ui-t3">%</span>
              </p>
              <p className="mt-1.5 text-xs text-ui-t3">
                {stats.totalConverted} convertite din {stats.totalPartials} parțiale
                {period !== "all" && ` · ${periodLabel.toLowerCase()}`}
              </p>
            </div>

            <div className="flex gap-4 pb-1">
              <div>
                <p className="text-xl font-bold tabular-nums text-ui-green-fg">{stats.totalConverted}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-ui-t3">Convertite</p>
              </div>
              <div className="w-px bg-ui-line" />
              <div>
                <p className="text-xl font-bold tabular-nums text-ui-t2">{stats.totalPartials - stats.totalConverted}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-ui-t3">Neconvertite</p>
              </div>
              <div className="w-px bg-ui-line" />
              <div>
                <p className="text-xl font-bold tabular-nums text-ui-t1">{stats.totalPartials}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-ui-t3">Total</p>
              </div>
            </div>
          </div>

          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ui-raised">
              <div className="h-full rounded-full bg-ui-accent transition-all duration-700" style={{ width: `${Math.min(stats.conversionRate, 100)}%` }} />
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-[10px] text-ui-t3">0%</span>
              <span className="text-[10px] text-ui-t3">100%</span>
            </div>
            <p className="mt-2 text-xs text-ui-t2">Parțialele mai vechi de 30 de zile se șterg, deci „Tot” înseamnă de fapt ultimele ~30 de zile.</p>
          </div>

          {/* Return rate — only over long periods, parcels of the last weeks have no final status yet */}
          {stats.returns && (
            <div className="space-y-3 border-t border-ui-line pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ui-t2">Rată de retur</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-2xl font-bold leading-none tabular-nums text-ui-t1">
                    {stats.returns.partial.rate}
                    <span className="text-lg text-ui-t3">%</span>
                  </p>
                  <p className="mt-1.5 text-xs text-ui-t2">Comenzi din parțiale</p>
                  <p className="text-[10px] text-ui-t3">
                    {stats.returns.partial.returned} returnate din {stats.returns.partial.final} colete finalizate
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold leading-none tabular-nums text-ui-t2">
                    {stats.returns.direct.rate}
                    <span className="text-lg text-ui-t3">%</span>
                  </p>
                  <p className="mt-1.5 text-xs text-ui-t2">Comenzi directe</p>
                  <p className="text-[10px] text-ui-t3">
                    {stats.returns.direct.returned} returnate din {stats.returns.direct.final} colete finalizate
                  </p>
                </div>
              </div>
              <p className="text-[10px] text-ui-t3">* Doar coletele livrate sau returnate; cele aflate încă în livrare nu intră în calcul.</p>
            </div>
          )}

          {isOwner && stats.agentBreakdown.length > 0 && (
            <div className="space-y-3 border-t border-ui-line pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ui-t2">Conversii pe agent</p>
              <div className="space-y-2.5">
                {stats.agentBreakdown.map((agent, i) => {
                  const pct = stats.totalPartials > 0 ? Math.round((agent.converted / stats.totalPartials) * 100 * 10) / 10 : 0;
                  const barPct = stats.totalConverted > 0 ? (agent.converted / stats.totalConverted) * 100 : 0;
                  return (
                    <div key={agent.id}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ui-raised">
                            <span className="text-[10px] font-bold text-ui-t2">{agent.name.charAt(0).toUpperCase()}</span>
                          </div>
                          <span className="truncate text-xs text-ui-t2">{agent.name}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-xs text-ui-t3">{agent.converted} comenzi</span>
                          <span className="w-10 text-right text-xs font-semibold text-ui-t1">{pct}%</span>
                        </div>
                      </div>
                      <Bar pct={barPct} className={AGENT_BARS[i % AGENT_BARS.length]} />
                    </div>
                  );
                })}
              </div>
              <p className="pt-1 text-[10px] text-ui-t3">* Bara fiecărui agent reprezintă contribuția sa din totalul conversiilor.</p>
            </div>
          )}

          {isOwner && stats.agentBreakdown.length === 0 && stats.totalConverted > 0 && (
            <div className="border-t border-ui-line pt-4">
              <p className="text-xs text-ui-t3">Nu există date de agent disponibile.</p>
            </div>
          )}
        </>
      ) : (
        <p className="py-4 text-center text-sm text-ui-t3">Nu s-au putut încărca datele.</p>
      )}
    </UiCard>
  );
}
