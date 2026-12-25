"use client";

import { useEffect, useState } from "react";
import UiCard from "@/components/ui-new/Card";
import { PARTIAL_PERIODS, type PartialPeriod } from "@/lib/partial-period";

interface StatusRow {
  status: string;
  count: number;
}

interface PartialStats {
  total: number;
  statusBreakdown: StatusRow[];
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

const STATUS_META: Record<string, { label: string; bar: string }> = {
  pending: { label: "În așteptare", bar: "bg-ui-blue-fg" },
  accepted: { label: "Acceptat", bar: "bg-ui-green-fg" },
  refused: { label: "Refuzat", bar: "bg-ui-red-fg" },
  unanswered: { label: "Fără răspuns", bar: "bg-ui-orange-fg" },
  call_later: { label: "Sună mai târziu", bar: "bg-ui-purple-fg" },
  duplicate: { label: "Duplicat", bar: "bg-ui-amber-fg" },
};

const CAPTURED_LABEL: Record<PartialPeriod, string> = {
  today: "capturate astăzi",
  yesterday: "capturate ieri",
  "3": "capturate în ultimele 3 zile",
  "7": "capturate în ultimele 7 zile",
  "30": "capturate în ultimele 30 de zile",
  all: "capturate în total",
};

const AGENT_BARS = ["bg-ui-accent", "bg-ui-purple-fg", "bg-ui-cyan-fg", "bg-ui-green-fg", "bg-ui-amber-fg"];
const nf = (n: number) => n.toLocaleString("ro-RO");

/**
 * The three cards above the partial orders list. One period for all of them (chosen in the page header).
 * Same two requests as the classic cards (status distribution, conversion + returns + agents), now for a single period.
 */
export default function PartialCardsNew({ period, isOwner }: { period: PartialPeriod; isOwner: boolean }) {
  const [stats, setStats] = useState<PartialStats | null>(null);
  const [conv, setConv] = useState<ConversionStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    Promise.all([
      fetch(`/api/partial-orders/stats?period=${period}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/partial-orders/conversion-stats?period=${period}`).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([s, c]) => {
        if (cancelled) return;
        setStats(s);
        setConv(c);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  const periodLabel = PARTIAL_PERIODS.find((o) => o.value === period)?.label.toLowerCase() || "";
  const loadingCard = (
    <UiCard className="flex min-h-48 items-center justify-center p-5">
      <p className="text-sm text-ui-t3">Se încarcă...</p>
    </UiCard>
  );
  const failedCard = (
    <UiCard className="flex min-h-48 items-center justify-center p-5">
      <p className="text-sm text-ui-t3">Nu s-au putut încărca datele.</p>
    </UiCard>
  );

  return (
    <>
      {/* Status distribution */}
      {loading ? loadingCard : !stats ? failedCard : (
        <UiCard className="flex min-w-0 flex-col gap-3.5 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ui-t1">Parțiale pe status</h3>
            <span className="text-xs tabular-nums text-ui-t3">{nf(stats.total)} în total</span>
          </div>
          <div>
            <p className="text-4xl font-bold leading-none tabular-nums tracking-tight text-ui-t1">{nf(stats.total)}</p>
            <p className="mt-1.5 text-xs text-ui-t3">{stats.total === 0 ? "Nicio parțială în această perioadă." : `parțiale ${CAPTURED_LABEL[period]}`}</p>
          </div>
          <div className="flex h-3.5 gap-[3px]" role="img" aria-label="Distribuția parțialelor pe status">
            {stats.total === 0 && <i className="flex-1 rounded bg-ui-raised" />}
            {stats.statusBreakdown.map(({ status, count }) => {
              const meta = STATUS_META[status];
              return meta && count > 0 ? <i key={status} className={`min-w-1.5 rounded ${meta.bar}`} style={{ flex: count }} title={`${meta.label}: ${count}`} /> : null;
            })}
          </div>
          <ul className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2">
            {stats.statusBreakdown.map(({ status, count }) => {
              const meta = STATUS_META[status];
              if (!meta) return null;
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              return (
                <li key={status} className={`flex items-center gap-2 text-[13px] ${count === 0 ? "text-ui-t3" : "text-ui-t2"}`}>
                  <i className={`h-[9px] w-[9px] shrink-0 rounded-[3px] ${meta.bar}`} aria-hidden="true" />
                  <span className="flex-1">{meta.label}</span>
                  <em className="text-xs not-italic text-ui-t3 tabular-nums">{pct}%</em>
                  <b className="w-7 text-right tabular-nums text-ui-t1">{count}</b>
                </li>
              );
            })}
          </ul>
        </UiCard>
      )}

      {/* Conversion */}
      {loading ? loadingCard : !conv ? failedCard : (
        <UiCard className="flex min-w-0 flex-col gap-3.5 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h3 className="text-sm font-bold text-ui-t1">Rată de conversie</h3>
            <span className="text-xs text-ui-t3">Parțiale convertite în comenzi</span>
          </div>
          <div>
            <p className="text-4xl font-bold leading-none tabular-nums tracking-tight text-ui-t1">
              {conv.conversionRate.toLocaleString("ro-RO")}<small className="text-2xl text-ui-t3">%</small>
            </p>
            <p className="mt-1.5 text-xs tabular-nums text-ui-t3">
              {conv.totalConverted} convertite din {conv.totalPartials} parțiale{period !== "all" && ` · ${periodLabel}`}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col gap-0.5 rounded-xl bg-ui-green-bg px-3 py-2.5 text-xs font-medium text-ui-green-fg"><b className="text-xl tabular-nums">{conv.totalConverted}</b><span>Convertite</span></div>
            <div className="flex flex-col gap-0.5 rounded-xl bg-ui-gray-bg px-3 py-2.5 text-xs font-medium text-ui-gray-fg"><b className="text-xl tabular-nums">{conv.totalPartials - conv.totalConverted}</b><span>Neconvertite</span></div>
            <div className="flex flex-col gap-0.5 rounded-xl bg-ui-blue-bg px-3 py-2.5 text-xs font-medium text-ui-blue-fg"><b className="text-xl tabular-nums">{conv.totalPartials}</b><span>Total</span></div>
          </div>
          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ui-raised">
              <div className="h-full rounded-full bg-ui-accent transition-all duration-700" style={{ width: `${Math.min(conv.conversionRate, 100)}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-ui-t3"><span>0%</span><span>100%</span></div>
          </div>
          <p className="text-xs text-ui-t3">Parțialele mai vechi de 30 de zile se șterg, deci „Tot” înseamnă ultimele ~30 de zile.</p>
        </UiCard>
      )}

      {/* Returns and agents */}
      {loading ? loadingCard : !conv ? failedCard : (
        <UiCard className="flex min-w-0 flex-col gap-3.5 p-5">
          <h3 className="text-sm font-bold text-ui-t1">Retur și agenți</h3>
          {conv.returns ? (
            <>
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">Rată de retur</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-2xl font-bold leading-none tabular-nums text-ui-t1">{conv.returns.partial.rate.toLocaleString("ro-RO")}<small className="text-lg text-ui-t3">%</small></div>
                  <div className="mt-1.5 text-xs text-ui-t2">Comenzi din parțiale</div>
                  <div className="text-[11.5px] tabular-nums text-ui-t3">{conv.returns.partial.returned} din {conv.returns.partial.final} colete finalizate</div>
                </div>
                <div>
                  <div className="text-2xl font-bold leading-none tabular-nums text-ui-t2">{conv.returns.direct.rate.toLocaleString("ro-RO")}<small className="text-lg text-ui-t3">%</small></div>
                  <div className="mt-1.5 text-xs text-ui-t2">Comenzi directe</div>
                  <div className="text-[11.5px] tabular-nums text-ui-t3">{conv.returns.direct.returned} din {conv.returns.direct.final} colete finalizate</div>
                </div>
              </div>
              <p className="text-xs text-ui-t3">Doar coletele livrate sau returnate. Cele aflate încă în livrare nu intră în calcul.</p>
            </>
          ) : (
            <p className="text-xs text-ui-t3">Rata de retur se arată doar pentru 30 de zile sau „Tot”: coletele ultimelor săptămâni nu au încă un status final.</p>
          )}
          {isOwner && conv.agentBreakdown.length > 0 && (
            <>
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-ui-t3">Conversii pe agent</p>
              <div className="space-y-2.5">
                {conv.agentBreakdown.map((agent, i) => {
                  const pct = conv.totalPartials > 0 ? Math.round((agent.converted / conv.totalPartials) * 100 * 10) / 10 : 0;
                  const barPct = conv.totalConverted > 0 ? (agent.converted / conv.totalConverted) * 100 : 0;
                  return (
                    <div key={agent.id}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ui-raised text-[10px] font-bold text-ui-t2">{agent.name.charAt(0).toUpperCase()}</span>
                          <span className="truncate text-xs text-ui-t2">{agent.name}</span>
                        </div>
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-ui-t1">{agent.converted} <small className="font-normal text-ui-t3">comenzi · {pct}%</small></span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-ui-raised"><div className={`h-full rounded-full ${AGENT_BARS[i % AGENT_BARS.length]}`} style={{ width: `${barPct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-ui-t3">* Bara fiecărui agent reprezintă contribuția sa din totalul conversiilor.</p>
            </>
          )}
          {isOwner && conv.agentBreakdown.length === 0 && conv.totalConverted > 0 && <p className="text-xs text-ui-t3">Nu există date de agent disponibile.</p>}
        </UiCard>
      )}
    </>
  );
}
