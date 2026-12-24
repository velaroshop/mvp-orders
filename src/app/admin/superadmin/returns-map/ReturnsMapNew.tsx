"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CircleCheck, RefreshCw, Search, TriangleAlert } from "lucide-react";
import type { CountyStat } from "@/app/api/admin/returns-map/route";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiSelect } from "@/components/ui-new/Field";
import RomaniaMapNew from "./RomaniaMapNew";
import { normalizeToId } from "./RomaniaMap";
import { COUNTY_NAMES } from "./county-data";
import { MONTHS_SHOWN, currentMonthKey, monthLabel, recentMonths, type Summary } from "./ReturnsMapClassic";

type SortKey = "county" | "totalOrders" | "returnedOrders" | "returnRate" | "returnedValue";

const rateTone = (r: number) => (r > 20 ? "text-ui-red-fg" : r > 10 ? "text-ui-amber-fg" : "text-ui-green-fg");

export default function ReturnsMapNew() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [month, setMonth] = useState<string>(currentMonthKey);
  const [isPartial, setIsPartial] = useState(false);
  const [minOrders, setMinOrders] = useState(5);
  const [productName, setProductName] = useState("");
  const [productNames, setProductNames] = useState<string[]>([]);
  const [stats, setStats] = useState<CountyStat[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{ synced: number; errors: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("returnRate");
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.user) router.replace("/admin/orders");
  }, [status, session, router]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ month, minOrders: String(minOrders) });
      if (productName) params.set("productName", productName);
      const res = await fetch(`/api/admin/returns-map?${params}`);
      const data = await res.json();
      if (res.ok) {
        setStats(data.stats);
        setSummary(data.summary);
        setIsPartial(data.isPartial === true);
        if (data.productNames) setProductNames(data.productNames);
      }
    } finally {
      setLoading(false);
    }
  }, [month, minOrders, productName]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleBulkSync() {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch("/api/admin/bulk-sync-tracking", { method: "POST" });
      const data = await res.json();
      setSyncResult({ synced: data.synced ?? 0, errors: data.errors ?? 0 });
      await fetchData();
    } finally {
      setSyncing(false);
    }
  }

  // Sorted best → worst (ascending rate), like before
  const best = useMemo(() => [...stats].sort((a, b) => a.returnRate - b.returnRate).slice(0, 5), [stats]);
  const worst = useMemo(() => [...stats].sort((a, b) => b.returnRate - a.returnRate).slice(0, 5), [stats]);
  const ranked = useMemo(() => [...stats].sort((a, b) => b.returnRate - a.returnRate), [stats]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = stats.filter((s) => !q || s.county.toLowerCase().includes(q));
    return list.sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      const cmp = typeof av === "string" && typeof bv === "string" ? av.localeCompare(bv, "ro") : (av as number) - (bv as number);
      return sortAsc ? cmp : -cmp;
    });
  }, [stats, query, sortKey, sortAsc]);

  const selected = useMemo(() => (selectedId ? stats.find((s) => normalizeToId(s.county) === selectedId) ?? null : null), [stats, selectedId]);
  const selectCounty = (countyName: string) => { const id = normalizeToId(countyName); if (id) setSelectedId(id === selectedId ? null : id); };

  if (status === "loading" || !session?.user) return null;

  const header = (key: SortKey, label: string, right = true) => (
    <th aria-sort={sortKey === key ? (sortAsc ? "ascending" : "descending") : undefined} className={`px-3 py-2.5 font-semibold ${right ? "text-right" : "text-left"}`}>
      <button type="button" onClick={() => { if (sortKey === key) setSortAsc(!sortAsc); else { setSortKey(key); setSortAsc(key === "county"); } }} className="inline-flex items-center gap-1 font-semibold uppercase tracking-[.06em] hover:text-ui-t1">
        {label}{sortKey === key && (sortAsc ? <ArrowUp className="h-3 w-3" aria-hidden="true" /> : <ArrowDown className="h-3 w-3" aria-hidden="true" />)}
      </button>
    </th>
  );

  const countyRow = (rank: number, s: CountyStat, mode: "best" | "worst") => (
    <button key={s.county} type="button" onClick={() => selectCounty(s.county)} className="flex w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-left hover:bg-ui-raised">
      <span className="w-4 shrink-0 text-xs text-ui-t3">{rank}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ui-t1">{s.county}</span>
        <span className="block text-[11px] text-ui-t3">{s.returnedOrders} / {s.totalOrders} colete finalizate{s.pendingOrders > 0 && <> · +{s.pendingOrders} în livrare</>}</span>
      </span>
      <b className={`shrink-0 text-sm ${mode === "best" ? "text-ui-green-fg" : s.returnRate > 25 ? "text-ui-red-fg" : "text-ui-amber-fg"}`}>{s.returnRate.toFixed(1)}%</b>
    </button>
  );

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Hartă Retururi</h1>
          <p className="mt-1 text-sm text-ui-t2">Rata de retur per județ și lună — returnate / (livrate + returnate), din statusul coletului în Helpship</p>
        </div>
        <UiButton onClick={handleBulkSync} disabled={syncing} title="Sincronizează tracking pentru toate comenzile (rulează o singură dată pentru date istorice)">
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />{syncing ? "Se sincronizează..." : "Import date istorice"}
        </UiButton>
      </div>

      {syncResult && (
        <UiBanner tone="info"><CircleCheck className="mr-1.5 inline h-4 w-4 align-[-3px] text-ui-green-fg" aria-hidden="true" />Sincronizare completă: <b className="text-ui-t1">{syncResult.synced}</b> comenzi actualizate{syncResult.errors > 0 && <span className="ml-2 text-ui-red-fg">· {syncResult.errors} erori</span>}</UiBanner>
      )}

      <UiCard className="flex flex-wrap items-end gap-4 p-3.5">
        <div><label htmlFor="rm-month" className="mb-1 block text-xs text-ui-t3">Luna</label>
          <UiSelect id="rm-month" className="!h-9 !w-48 !text-[13px]" value={month} onChange={(e) => setMonth(e.target.value)}>
            {recentMonths(MONTHS_SHOWN).map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}
            <option value="all">{monthLabel("all")}</option>
          </UiSelect></div>
        <div className="ml-auto flex flex-wrap items-end gap-4">
          {productNames.length > 0 && (
            <div><label htmlFor="rm-prod" className="mb-1 block text-xs text-ui-t3">Produs</label>
              <UiSelect id="rm-prod" className="!h-9 !w-48 !text-[13px]" value={productName} onChange={(e) => setProductName(e.target.value)}>
                <option value="">Toate produsele</option>
                {productNames.map((p) => <option key={p} value={p}>{p}</option>)}
              </UiSelect></div>
          )}
          <div><label htmlFor="rm-min" className="mb-1 block text-xs text-ui-t3">Min. colete</label>
            <UiSelect id="rm-min" className="!h-9 !w-24 !text-[13px]" value={minOrders} onChange={(e) => setMinOrders(Number(e.target.value))}>
              {[1, 5, 10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </UiSelect></div>
        </div>
      </UiCard>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <UiCard className="p-3.5"><p className="text-[11px] uppercase tracking-wide text-ui-t3">Colete finalizate</p><p className="mt-0.5 text-xl font-bold tabular-nums text-ui-t1">{summary.totalOrders.toLocaleString("ro-RO")}</p><p className="text-[11px] text-ui-t3">livrate + returnate</p></UiCard>
          <UiCard className="p-3.5"><p className="text-[11px] uppercase tracking-wide text-ui-t3">Total retururi</p><p className="mt-0.5 text-xl font-bold tabular-nums text-ui-red-fg">{summary.totalReturned.toLocaleString("ro-RO")}</p></UiCard>
          <UiCard className="p-3.5"><p className="text-[11px] uppercase tracking-wide text-ui-t3">Rată generală</p><p className={`mt-0.5 text-xl font-bold tabular-nums ${rateTone(summary.overallRate)}`}>{summary.overallRate.toFixed(1)}%</p></UiCard>
          <UiCard className="p-3.5"><p className="text-[11px] uppercase tracking-wide text-ui-t3">Valoare pierdută</p><p className="mt-0.5 text-xl font-bold tabular-nums text-ui-t1">{summary.totalReturnedValue.toLocaleString("ro-RO", { maximumFractionDigits: 0 })}<span className="ml-1 text-sm font-normal text-ui-t3">RON</span></p></UiCard>
        </div>
      )}

      {summary && isPartial && (
        <UiBanner tone="warning"><TriangleAlert className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden="true" /><b>Date parțiale.</b> {month === "all" ? "Include luna în curs, " : "Luna în curs, "}cu <b>{summary.pendingOrders.toLocaleString("ro-RO")}</b> colete încă în livrare. Rata se poate schimba până se închid toate coletele.</UiBanner>
      )}

      {summary && summary.unmappedOrders > 0 && (
        <p className="text-xs text-ui-t3">{summary.unmappedOrders.toLocaleString("ro-RO")} colete expediate nu au putut fi încadrate într-un județ (județ scris neclar) și nu apar pe hartă.</p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <UiCard className="p-4">
          {loading ? <div className="flex h-64 items-center justify-center text-sm text-ui-t3">Se încarcă...</div> : (
            <RomaniaMapNew stats={stats} selectedId={selectedId} onCountyClick={(id) => setSelectedId(id === selectedId ? null : id)} />
          )}
        </UiCard>

        <UiCard className="p-4">
          {selectedId ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-start justify-between gap-2"><h2 className="text-base font-bold text-ui-t1">{COUNTY_NAMES[selectedId] ?? selectedId}</h2><button type="button" onClick={() => setSelectedId(null)} className="text-xs text-ui-t3 hover:text-ui-t1">Închide</button></div>
              {selected ? (
                <>
                  <div className={`text-3xl font-bold tabular-nums ${rateTone(selected.returnRate)}`}>{selected.returnRate.toFixed(1)}%</div>
                  {summary && <p className="text-[13px] text-ui-t2">{selected.returnRate > summary.overallRate ? "Peste" : selected.returnRate < summary.overallRate ? "Sub" : "La nivelul"} media națională ({summary.overallRate.toFixed(1)}%), {Math.abs(selected.returnRate - summary.overallRate).toFixed(1)} puncte {selected.returnRate >= summary.overallRate ? "mai mult" : "mai puțin"}.</p>}
                  <p className="text-[13px] text-ui-t2">Locul <b className="text-ui-t1">{ranked.findIndex((s) => s.county === selected.county) + 1}</b> din {ranked.length} județe, de la cea mai mare rată.</p>
                  <p className="text-[13px] text-ui-t2">{selected.returnedOrders} / {selected.totalOrders} colete finalizate{selected.pendingOrders > 0 && <> · +{selected.pendingOrders} în livrare</>}</p>
                  <p className="text-[13px] text-ui-t2">Valoare pierdută: <b className="text-ui-t1">{selected.returnedValue.toLocaleString("ro-RO", { maximumFractionDigits: 0 })} RON</b></p>
                </>
              ) : <p className="text-[13px] text-ui-t3">Date insuficiente pentru acest județ în perioada aleasă.</p>}
            </div>
          ) : <p className="text-[13px] text-ui-t3">Apasă un județ pe hartă sau în liste, ca să-i vezi detaliile.</p>}
        </UiCard>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <UiCard className="p-4"><h2 className="mb-2 text-sm font-bold text-ui-green-fg">Top 5 — Rată mică de retur</h2>{best.length === 0 ? <p className="text-xs text-ui-t3">Date insuficiente</p> : best.map((s, i) => countyRow(i + 1, s, "best"))}</UiCard>
        <UiCard className="p-4"><h2 className="mb-2 text-sm font-bold text-ui-red-fg">Top 5 — Rată mare de retur</h2>{worst.length === 0 ? <p className="text-xs text-ui-t3">Date insuficiente</p> : worst.map((s, i) => countyRow(i + 1, s, "worst"))}</UiCard>
      </div>

      <UiCard className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-line px-4 py-3">
          <h2 className="text-sm font-bold text-ui-t1">Toate județele ({rows.length})</h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută județ…" aria-label="Caută județ" className="h-9 w-full rounded-[10px] border border-ui-line2 bg-ui-surface pl-9 pr-3 text-[13px] text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead><tr className="border-b border-ui-line text-[11px] uppercase tracking-[.06em] text-ui-t3">{header("county", "Județ", false)}{header("totalOrders", "Colete")}{header("returnedOrders", "Retururi")}{header("returnRate", "Rată")}{header("returnedValue", "Valoare pierdută")}</tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-ui-t3">{stats.length === 0 ? "Date insuficiente" : "Niciun județ nu se potrivește căutării."}</td></tr>}
              {rows.map((s) => (
                <tr key={s.county} tabIndex={0} aria-selected={normalizeToId(s.county) === selectedId} onClick={() => selectCounty(s.county)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectCounty(s.county); } }}
                  className={`cursor-pointer border-b border-ui-line last:border-0 hover:bg-ui-raised/60 ${normalizeToId(s.county) === selectedId ? "bg-ui-accent-bg/40" : ""}`}>
                  <td className="px-3 py-2.5 text-ui-t1"><span className="mr-2 inline-block w-5 text-xs text-ui-t3">{ranked.indexOf(s) + 1}</span>{s.county}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-ui-t2">{s.totalOrders}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-ui-t2">{s.returnedOrders}</td>
                  <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${rateTone(s.returnRate)}`}>{s.returnRate.toFixed(1)}%</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-ui-t2">{s.returnedValue.toLocaleString("ro-RO", { maximumFractionDigits: 0 })} RON</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </UiCard>
    </div>
  );
}
