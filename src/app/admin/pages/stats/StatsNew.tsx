"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RotateCw } from "lucide-react";
import { bucharestDateKey, shiftDateKey } from "@/lib/romania-time";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiSelect } from "@/components/ui-new/Field";
import UiSegmented from "@/components/ui-new/Segmented";
import AdsSectionNew from "./AdsSectionNew";
import type { AdsPayload } from "./AdsSection";

interface Counts {
  visits: number;
  formSeen: number;
  started: number;
  ordered: number;
}
type Row = Counts & { key: string };
interface Stats {
  ads: AdsPayload;
  total: Counts;
  byPage: Row[];
  byDay: Row[];
  bySource: Row[];
  byCampaign: Row[];
  byDevice: Row[];
  byHour: (Counts & { hour: number })[];
  errors: { message: string; count: number; browsers: string[] }[];
  speed: { fcpMedianMs: number | null; formMedianMs: number | null; timeMedianS: number | null; scrollMedian: number | null; visitsWithErrors: number };
  truncated: boolean;
}

const pct = (part: number, whole: number) => (whole > 0 ? `${((part / whole) * 100).toFixed(1).replace(".0", "").replace(".", ",")}%` : "–");
const seconds = (ms: number | null) => (ms === null ? "–" : `${(ms / 1000).toFixed(1).replace(".", ",")} s`);

const PRESETS = [
  { id: "today", label: "Azi", days: 0 },
  { id: "yesterday", label: "Ieri", days: 1 },
  { id: "3", label: "3 zile", days: 2 },
  { id: "7", label: "Ultimele 7 zile", days: 6 },
  { id: "30", label: "Ultimele 30 de zile", days: 29 },
] as const;
type PresetId = (typeof PRESETS)[number]["id"];

function Funnel({ counts }: { counts: Counts }) {
  const steps = [
    { label: "Vizitatori", value: counts.visits, color: "bg-ui-blue-fg" },
    { label: "Au văzut formularul", value: counts.formSeen, color: "bg-ui-accent" },
    { label: "Au început formularul", value: counts.started, color: "bg-ui-purple-fg" },
    { label: "Au trimis comanda", value: counts.ordered, color: "bg-ui-ok" },
  ];
  return (
    <div className="space-y-3.5">
      {steps.map((step, i) => (
        <div key={step.label}>
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="text-ui-t2">{step.label}</span>
            <span>
              <b className="tabular-nums text-ui-t1">{step.value}</b>
              <span className="ml-2 text-[12.5px] text-ui-t3">
                {pct(step.value, counts.visits)}
                {i > 0 && ` din vizitatori · ${pct(step.value, steps[i - 1].value)} din pasul de dinainte`}
              </span>
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-md bg-ui-raised">
            <div className={`h-full rounded-md ${step.color}`} style={{ width: `${counts.visits > 0 ? Math.max(1, (step.value / counts.visits) * 100) : 0}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

const BAR_AREA = 100; // px available for the tallest bar

/** Visits per hour (blue) with the orders of that hour (green) inside the bar; the numbers are readable without hovering. */
function HoursChart({ hours }: { hours: (Counts & { hour: number })[] }) {
  const maxVisits = Math.max(1, ...hours.map((h) => h.visits));
  const busiest = hours.reduce((best, h) => (h.visits > best.visits ? h : best), hours[0] ?? { hour: 0, visits: 0, formSeen: 0, started: 0, ordered: 0 });
  const bestOrders = hours.reduce((best, h) => (h.ordered > best.ordered ? h : best), hours[0] ?? busiest);
  const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return (
    <UiCard className="space-y-3 p-5">
      <h2 className="text-[15px] font-bold text-ui-t1">Vizite și comenzi pe ore (ora României)</h2>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ui-t3">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-ui-blue-fg" />Vizite</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-ui-ok" />Comenzi</span>
        {busiest.visits > 0 && <span>Cea mai aglomerată oră: <b className="text-ui-t1">{hourLabel(busiest.hour)}</b> ({busiest.visits} vizite)</span>}
        {bestOrders.ordered > 0 && <span>Cele mai multe comenzi: <b className="text-ui-green-fg">{hourLabel(bestOrders.hour)}</b> ({bestOrders.ordered})</span>}
      </div>
      <div className="flex items-end gap-0.5 sm:gap-1">
        {hours.map((h) => {
          const barHeight = h.visits > 0 ? Math.max(3, Math.round((h.visits / maxVisits) * BAR_AREA)) : 0;
          const orderHeight = h.ordered > 0 ? Math.max(3, Math.round((h.ordered / maxVisits) * BAR_AREA)) : 0;
          return (
            <div
              key={h.hour}
              className="flex min-w-0 flex-1 flex-col items-center justify-end"
              style={{ height: BAR_AREA + 20 }}
              title={`${hourLabel(h.hour)} – ${h.visits} vizite, ${h.formSeen} au văzut formularul, ${h.started} au început formularul, ${h.ordered} comenzi`}
            >
              {h.visits > 0 && <span className="mb-0.5 text-[10px] leading-none text-ui-blue-fg">{h.visits}</span>}
              <div className="relative w-full overflow-hidden rounded-t bg-ui-blue-fg" style={{ height: barHeight }}>
                {orderHeight > 0 && <div className="absolute inset-x-0 bottom-0 bg-ui-ok" style={{ height: orderHeight }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-0.5 sm:gap-1">
        {hours.map((h) => (
          <div key={h.hour} className="min-w-0 flex-1 text-center">
            <div className={`text-[10px] text-ui-t3 ${h.hour % 3 === 0 ? "" : "max-sm:invisible"}`}>{h.hour}</div>
            <div className="h-3 text-[10px] font-bold leading-3 text-ui-green-fg">{h.ordered > 0 ? h.ordered : ""}</div>
          </div>
        ))}
      </div>
      <p className="text-xs text-ui-t3">Cifra albastră de deasupra barei = vizite. Cifra verde de sub oră = comenzi.</p>
    </UiCard>
  );
}

type TableKey = "page" | "day" | "source" | "campaign" | "device";

export default function StatsNew() {
  const today = useMemo(() => bucharestDateKey(new Date()), []);
  const [preset, setPreset] = useState<PresetId>("today");
  const [slug, setSlug] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [pageOptions, setPageOptions] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TableKey>("page");

  const range = useMemo(() => {
    const p = PRESETS.find((x) => x.id === preset)!;
    if (preset === "yesterday") return { from: shiftDateKey(today, -1), to: shiftDateKey(today, -1) };
    return { from: shiftDateKey(today, -p.days), to: today };
  }, [preset, today]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ from: range.from, to: range.to });
      if (slug) qs.set("slug", slug);
      const res = await fetch(`/api/pages-stats?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Eroare");
      setStats(data);
      // The page list comes from the unfiltered view, so choosing one page does not empty the selector
      if (!slug) setPageOptions((data.byPage as Row[]).map((r) => r.key).sort());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare");
    } finally {
      setLoading(false);
    }
  }, [range, slug]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const tables: { key: TableKey; tab: string; first: string; rows: Row[] }[] = stats
    ? [
        ...(slug ? [] : [{ key: "page" as const, tab: "Pe pagină", first: "Pagină", rows: stats.byPage }]),
        { key: "day", tab: "Pe zi", first: "Zi", rows: stats.byDay },
        { key: "source", tab: "Pe sursă", first: "Sursă", rows: stats.bySource },
        { key: "campaign", tab: "Pe campanie", first: "Sursă / campanie / reclamă", rows: stats.byCampaign },
        { key: "device", tab: "Pe dispozitiv", first: "Dispozitiv · sistem · browser", rows: stats.byDevice },
      ]
    : [];
  const current = tables.find((t) => t.key === tab) ?? tables[0];

  return (
    <div className="mx-auto max-w-[1200px] space-y-5">
      <div>
        <Link href="/admin/pages" className="inline-flex items-center gap-1.5 text-[13px] text-ui-t3 hover:text-ui-t1">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Pagini proprii
        </Link>
        <h1 className="mt-1.5 text-[22px] font-bold text-ui-t1">Statistici pagini proprii</h1>
        <p className="mt-0.5 max-w-[92ch] text-[13px] text-ui-t3">
          Vizitele anonime de pe paginile publicate pe domeniile tale. Zilele și orele sunt în ora României. Nu se numără vizitele cu <code className="font-mono text-ui-t2">?notrack=1</code>, roboții și previzualizările din editor.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="max-w-full overflow-x-auto">
          <UiSegmented<PresetId> label="Perioadă" value={preset} onChange={setPreset} options={PRESETS.map((p) => ({ value: p.id, label: p.label }))} />
        </div>
        <UiSelect aria-label="Pagină" value={slug} onChange={(e) => setSlug(e.target.value)} className="!h-[38px] w-auto">
          <option value="">Toate paginile</option>
          {pageOptions.map((s) => (
            <option key={s} value={s}>/{s}</option>
          ))}
        </UiSelect>
        <UiButton onClick={load} className="!h-[38px]">
          <RotateCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" /> Reîncarcă
        </UiButton>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}
      {loading && !stats && <p className="text-ui-t3">Se încarcă…</p>}

      {stats && (
        <div className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          {stats.truncated && <UiBanner tone="warning">Perioada are foarte multe vizite: sunt luate în calcul primele 50.000.</UiBanner>}

          <AdsSectionNew ads={stats.ads} slugFiltered={slug !== ""} decide={preset === "3" || preset === "7"} />

          <UiCard className="space-y-4 p-5">
            <h2 className="text-[15px] font-bold text-ui-t1">Pâlnia de conversie</h2>
            <Funnel counts={stats.total} />
            <p className="text-[12.5px] text-ui-t3">„Au început” = au atins un câmp al formularului. „Comenzi” = comenzi trimise din pagină, inclusiv cele de test (marchează-le cu <code className="font-mono text-ui-t2">?notrack=1</code> ca să nu apară).</p>
          </UiCard>

          <div className="flex snap-x gap-3 overflow-x-auto sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5 [&>*]:shrink-0 [&>*]:basis-[44%] [&>*]:snap-start sm:[&>*]:basis-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { label: "Prima afișare (mediană)", value: seconds(stats.speed.fcpMedianMs) },
              { label: "Formular vizibil după (mediană)", value: seconds(stats.speed.formMedianMs) },
              { label: "Timp pe pagină (mediană)", value: stats.speed.timeMedianS === null ? "–" : `${stats.speed.timeMedianS} s` },
              { label: "Derulare (mediană)", value: stats.speed.scrollMedian === null ? "–" : `${stats.speed.scrollMedian}%` },
              { label: "Vizite cu erori JS", value: String(stats.speed.visitsWithErrors) },
            ].map((item) => (
              <UiCard key={item.label} className="px-4 py-3.5">
                <div className="text-xs text-ui-t3">{item.label}</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-ui-t1">{item.value}</div>
              </UiCard>
            ))}
          </div>

          {current && (
            <UiCard className="overflow-hidden">
              <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-ui-line px-3 pt-2">
                {tables.map((t) => (
                  <button
                    key={t.key}
                    role="tab"
                    type="button"
                    aria-selected={current.key === t.key}
                    onClick={() => setTab(t.key)}
                    className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-[13px] font-semibold ${current.key === t.key ? "border-ui-accent text-ui-accent-fg" : "border-transparent text-ui-t3 hover:text-ui-t1"}`}
                  >
                    {t.tab}
                  </button>
                ))}
              </div>
              {current.rows.length === 0 ? (
                <p className="p-5 text-sm text-ui-t3">Nicio vizită în perioada aleasă.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead className="bg-ui-raised">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-ui-t3">{current.first}</th>
                        {["Vizitatori", "Au văzut formularul", "Au început", "Comenzi", "Conversie"].map((h) => (
                          <th key={h} className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-ui-t3">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ui-line">
                      {current.rows.map((row) => (
                        <tr key={row.key} className="text-ui-t2">
                          <td className="px-4 py-3 font-medium text-ui-t1">{row.key}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{row.visits}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{row.formSeen}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{row.started}</td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums text-ui-t1">{row.ordered}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{pct(row.ordered, row.visits)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </UiCard>
          )}

          {stats.errors.length > 0 && (
            <UiCard className="space-y-3 p-5">
              <div>
                <h2 className="text-[15px] font-bold text-ui-t1">Erori JavaScript</h2>
                <p className="mt-0.5 text-[12.5px] text-ui-t3">Prima eroare a fiecărei vizite. „Script error” fără detalii vine de obicei din browserul aplicațiilor (Facebook, Instagram) sau din extensii, nu din pagină.</p>
              </div>
              <div className="space-y-2">
                {stats.errors.map((e) => (
                  <div key={e.message} className="rounded-xl border border-ui-line bg-ui-bg px-3.5 py-2.5">
                    <div className="break-words font-mono text-xs text-ui-t1">{e.message}</div>
                    <div className="mt-0.5 text-xs text-ui-t3">{e.count} {e.count === 1 ? "vizită" : "vizite"} · {e.browsers.join(", ")}</div>
                  </div>
                ))}
              </div>
            </UiCard>
          )}

          <HoursChart hours={stats.byHour} />
        </div>
      )}
    </div>
  );
}
