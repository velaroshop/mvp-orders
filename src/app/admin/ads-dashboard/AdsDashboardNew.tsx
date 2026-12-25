"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronsUpDown, Clock, Lightbulb, Link2, Loader2, RefreshCw, Search, TriangleAlert, X } from "lucide-react";
import type { AdsKPIs, AdsCampaignRow } from "@/lib/types";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import {
  formatCompact,
  formatNumber,
  getDateRange,
  guessProductForCampaigns,
  type DatePreset,
  type Product,
  type SortKey,
} from "./AdsDashboardClassic";

// ROAS tiers (same thresholds as before): red < 2.5, orange < 3.5, green < 5, gold from 5
function roasTier(roas: number | null): { text: string; box: string; label: string } {
  if (roas === null) return { text: "text-ui-t3", box: "", label: "" };
  if (roas < 2.5) return { text: "text-ui-red-fg", box: "border-ui-red-fg/45 bg-ui-red-bg/40", label: "POOR" };
  if (roas < 3.5) return { text: "text-ui-orange-fg", box: "border-ui-orange-fg/45 bg-ui-orange-bg/40", label: "MODERATE" };
  if (roas < 5) return { text: "text-ui-green-fg", box: "border-ui-green-fg/45 bg-ui-green-bg/40", label: "TARGET" };
  return { text: "text-ui-amber-fg", box: "border-ui-amber-fg/45 bg-ui-amber-bg/40", label: "MONSTER" };
}

const PRESETS: [DatePreset, string][] = [["today", "Azi"], ["yesterday", "Ieri"], ["last3days", "3 zile"], ["last7days", "7 zile"], ["last30days", "30 zile"], ["custom", "Custom"]];

const COLUMNS: { key: SortKey | null; label: string; align: "left" | "center" | "right" }[] = [
  { key: "campaignName", label: "Campanie", align: "left" },
  { key: null, label: "Status", align: "center" },
  { key: "spend", label: "Cheltuieli", align: "right" },
  { key: "impressions", label: "Impresii", align: "right" },
  { key: "linkClicks", label: "Clicuri", align: "right" },
  { key: "cpm", label: "CPM", align: "right" },
  { key: "ctr", label: "CTR", align: "right" },
  { key: "cpc", label: "CPA", align: "right" },
  { key: "metaPurchases", label: "Achiziții", align: "right" },
  { key: "metaPurchaseValue", label: "Venit Meta", align: "right" },
  { key: "metaRoas", label: "ROAS", align: "right" },
];

export default function AdsDashboardNew() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // Superadmin-only guard
  useEffect(() => {
    if (status === "loading") return;
    const ok = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg;
    if (!ok) router.push("/admin/dashboard");
  }, [session, status, router]);

  const [isConfigured, setIsConfigured] = useState<boolean | null>(null);
  const [adAccounts, setAdAccounts] = useState<Array<{ id: string; name: string; currency: string }>>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [datePreset, setDatePreset] = useState<DatePreset>("today");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [kpis, setKpis] = useState<AdsKPIs | null>(null);
  const [campaigns, setCampaigns] = useState<AdsCampaignRow[]>([]);
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("spend");
  const [sortAsc, setSortAsc] = useState(false);
  const [tokenExpired, setTokenExpired] = useState(false);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<string | null>(null);

  const [landingPages, setLandingPages] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [selectedLandingKey, setSelectedLandingKey] = useState<string>("");

  const [products, setProducts] = useState<Product[]>([]);
  const [showAttributeModal, setShowAttributeModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [isAttributing, setIsAttributing] = useState(false);
  const [attributeMessage, setAttributeMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const dateRange = useMemo(() => {
    if (datePreset === "custom" && customStart && customEnd) return { startDate: customStart, endDate: customEnd };
    return getDateRange(datePreset);
  }, [datePreset, customStart, customEnd]);

  const isSingleDayNotToday = useMemo(() => {
    if (dateRange.startDate !== dateRange.endDate) return false;
    return dateRange.startDate !== new Date().toISOString().split("T")[0];
  }, [dateRange]);

  useEffect(() => {
    async function fetchLandingPages() {
      try {
        const res = await fetch("/api/landing-pages?limit=100");
        if (!res.ok) return;
        const data = await res.json();
        setLandingPages((data.landingPages || []).map((lp: { id: string; name: string; slug: string }) => ({ id: lp.id, name: lp.name, slug: lp.slug })));
      } catch { /* silent */ }
    }
    fetchLandingPages();
  }, []);

  useEffect(() => {
    async function fetchProducts() {
      try {
        const res = await fetch("/api/products");
        if (!res.ok) return;
        const data = await res.json();
        setProducts((data.products || []).filter((p: Product) => p.status === "active"));
      } catch { /* silent */ }
    }
    fetchProducts();
  }, []);

  useEffect(() => {
    async function checkConfig() {
      try {
        const res = await fetch("/api/settings");
        if (!res.ok) return;
        const data = await res.json();
        const hasToken = !!data.settings.meta_ads_access_token;
        setTokenExpiresAt(data.settings.meta_ads_token_expires_at || null);
        if (!hasToken) { setIsConfigured(false); return; }
        const accRes = await fetch("/api/ads/accounts");
        if (accRes.ok) {
          const accData = await accRes.json();
          const accounts = accData.accounts || [];
          setAdAccounts(accounts);
          setTokenExpired(false);
          const savedAccount = data.settings.meta_ads_account_id;
          if (savedAccount && accounts.some((a: { id: string }) => a.id === savedAccount)) setSelectedAccountId(savedAccount);
          else if (accounts.length > 0) setSelectedAccountId(accounts[0].id);
          setIsConfigured(accounts.length > 0);
        } else {
          setTokenExpired(true);
          const savedId = data.settings.meta_ads_account_id;
          if (savedId) { setAdAccounts([{ id: savedId, name: savedId, currency: "" }]); setSelectedAccountId(savedId); }
          setIsConfigured(!!savedId);
        }
      } catch { setIsConfigured(false); }
    }
    checkConfig();
  }, []);

  useEffect(() => {
    if (isConfigured !== true || !selectedAccountId) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigured, selectedAccountId, dateRange.startDate, dateRange.endDate, selectedLandingKey]);

  async function loadData() {
    setIsLoadingData(true);
    setError(null);
    try {
      const lpParam = selectedLandingKey ? `&landingKey=${encodeURIComponent(selectedLandingKey)}` : "";
      const res = await fetch(`/api/ads/campaigns?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}&adAccountId=${encodeURIComponent(selectedAccountId)}${lpParam}`);
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Failed to load data"); }
      const data = await res.json();
      setKpis(data.kpis);
      setCampaigns(data.campaigns || []);
      setLastFetchedAt(data.lastFetchedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally { setIsLoadingData(false); }
  }

  async function handleRefresh() {
    setIsRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/ads/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: dateRange.startDate, endDate: dateRange.endDate, adAccountId: selectedAccountId }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Failed to refresh"); }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh data");
    } finally { setIsRefreshing(false); }
  }

  async function handleAnalyze() {
    setIsAnalyzing(true);
    setShowAnalysis(true);
    setAiAnalysis(null);
    try {
      const res = await fetch("/api/ads/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kpis: filteredKpis, campaigns: filteredCampaigns, dateRange }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Failed to analyze"); }
      const data = await res.json();
      setAiAnalysis(data.analysis);
    } catch (err) {
      setAiAnalysis(`Eroare: ${err instanceof Error ? err.message : "Failed to analyze"}`);
    } finally { setIsAnalyzing(false); }
  }

  async function handleAttributeSpend() {
    if (!selectedProductId || !filteredKpis) return;
    setIsAttributing(true);
    setAttributeMessage(null);
    try {
      const res = await fetch("/api/roas/dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: selectedProductId, date: dateRange.startDate, amountSpent: filteredKpis.adSpend }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || "Failed to attribute spend"); }
      const product = products.find((p) => p.id === selectedProductId);
      setAttributeMessage({ type: "success", text: `${formatNumber(filteredKpis.adSpend, 2)} RON atribuit la ${product?.name || "produs"} pentru ${dateRange.startDate}` });
      setTimeout(() => { setShowAttributeModal(false); setAttributeMessage(null); setSelectedProductId(""); setIsAttributing(false); }, 2000);
    } catch (err) {
      setAttributeMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to attribute spend" });
      setIsAttributing(false);
    }
  }

  const filteredCampaigns = useMemo(() => {
    let filtered = campaigns;
    if (searchQuery.trim()) filtered = campaigns.filter((c) => c.campaignName.toLowerCase().includes(searchQuery.toLowerCase()));
    return [...filtered].sort((a, b) => {
      const aVal = a[sortKey], bVal = b[sortKey];
      if (typeof aVal === "string" && typeof bVal === "string") return sortAsc ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      return sortAsc ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
  }, [campaigns, searchQuery, sortKey, sortAsc]);

  const filteredKpis = useMemo((): AdsKPIs | null => {
    if (!kpis) return null;
    if (!searchQuery.trim()) return kpis;
    const totalSpend = filteredCampaigns.reduce((s, c) => s + c.spend, 0);
    const totalImpressions = filteredCampaigns.reduce((s, c) => s + c.impressions, 0);
    const totalClicks = filteredCampaigns.reduce((s, c) => s + c.linkClicks, 0);
    const totalMetaRevenue = filteredCampaigns.reduce((s, c) => s + c.metaPurchaseValue, 0);
    return {
      adSpend: totalSpend, revenue: kpis.revenue,
      roas: totalSpend > 0 ? kpis.revenue / totalSpend : null,
      metaRevenue: totalMetaRevenue,
      metaRoas: totalSpend > 0 ? totalMetaRevenue / totalSpend : null,
      cpa: kpis.orders > 0 ? totalSpend / kpis.orders : null,
      cpm: totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0,
      ctr: totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0,
      cpc: totalClicks > 0 ? totalSpend / totalClicks : 0,
      impressions: totalImpressions, linkClicks: totalClicks, orders: kpis.orders,
    };
  }, [kpis, filteredCampaigns, searchQuery]);

  function handleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  }

  const lastSyncedText = useMemo(() => {
    if (!lastFetchedAt) return null;
    const mins = Math.floor((Date.now() - new Date(lastFetchedAt).getTime()) / 60000);
    if (mins < 1) return "acum";
    if (mins < 60) return `acum ${mins} min`;
    return `acum ${Math.floor(mins / 60)} h`;
  }, [lastFetchedAt]);

  // Token chip: gray normally, amber at 7 days or less, red when expired (there is no renew button: it never worked)
  const tokenExpiryInfo = useMemo(() => {
    if (!tokenExpiresAt) return null;
    const diffMs = new Date(tokenExpiresAt).getTime() - Date.now();
    if (diffMs <= 0) return { text: "Token expirat", tone: "red" as const, isExpired: true };
    const daysLeft = Math.floor(diffMs / 86400000);
    return { text: `${daysLeft}z rămase`, tone: daysLeft <= 7 ? ("amber" as const) : ("gray" as const), isExpired: false };
  }, [tokenExpiresAt]);

  if (isConfigured === null) return <p className="py-16 text-center text-ui-t3">Se încarcă...</p>;

  if (isConfigured === false) {
    return (
      <div className="mx-auto mt-12 max-w-xl">
        <UiCard className="flex flex-col items-center gap-3 p-10 text-center">
          <h2 className="text-lg font-bold text-ui-t1">Meta Ads neconectat</h2>
          <p className="text-ui-t2">Conectează contul tău Meta Ads din Setări pentru a vizualiza performanța campaniilor.</p>
          <Link href="/admin/settings" className="mt-2 inline-flex h-10 items-center rounded-[9px] bg-ui-accent px-4 text-sm font-semibold text-white no-underline hover:bg-ui-accent-h">Mergi la Setări</Link>
        </UiCard>
      </div>
    );
  }

  const tile = (label: string, value: string, o?: { color?: string; tier?: { text: string; box: string; label: string } }) => (
    <div className={`rounded-[14px] border bg-ui-surface px-3.5 py-3 ${o?.tier?.box || "border-ui-line"}`}>
      <div className="flex items-center justify-between gap-2 text-[12.5px] text-ui-t3"><span>{label}</span>{o?.tier?.label && <span className={`text-[10px] font-bold tracking-wide ${o.tier.text}`}>{o.tier.label}</span>}</div>
      <div className={`mt-0.5 text-xl font-bold tabular-nums tracking-tight ${o?.tier?.text || o?.color || "text-ui-t1"}`}>{value}</div>
    </div>
  );

  const metaTier = filteredKpis ? roasTier(filteredKpis.metaRoas) : roasTier(null);
  const shopTier = filteredKpis ? roasTier(filteredKpis.roas) : roasTier(null);
  const lpName = landingPages.find((lp) => lp.slug === selectedLandingKey)?.name ?? selectedLandingKey;
  const totals = {
    spend: filteredCampaigns.reduce((s, c) => s + c.spend, 0),
    impressions: filteredCampaigns.reduce((s, c) => s + c.impressions, 0),
    clicks: filteredCampaigns.reduce((s, c) => s + c.linkClicks, 0),
    purchases: filteredCampaigns.reduce((s, c) => s + c.metaPurchases, 0),
    value: filteredCampaigns.reduce((s, c) => s + c.metaPurchaseValue, 0),
  };
  const statusBadge = (st: string) => <UiBadge tone={st === "ACTIVE" ? "green" : st === "PAUSED" ? "gray" : "red"} dot>{st}</UiBadge>;
  const closeAttribute = () => { setShowAttributeModal(false); setAttributeMessage(null); setSelectedProductId(""); };
  const attributeIcon = isSingleDayNotToday && products.length > 0 ? (
    <button type="button" title="Atribuie cheltuielile unui produs pentru ROAS" aria-label="Atribuie cheltuielile unui produs pentru ROAS"
      onClick={() => {
        if (!showAttributeModal) {
          const guessed = guessProductForCampaigns(filteredCampaigns, products);
          if (guessed) setSelectedProductId(guessed);
        }
        setShowAttributeModal(!showAttributeModal);
        setAttributeMessage(null);
      }}
      className="grid h-6 w-6 place-items-center rounded-md text-ui-accent-fg hover:bg-ui-raised"><Link2 className="h-3.5 w-3.5" aria-hidden="true" /></button>
  ) : null;

  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Dashboard Ads</h1>
          <p className="mt-1 text-sm text-ui-t2">Performanța campaniilor Meta Ads{lastSyncedText && <span className="ml-2 text-ui-t3">· Actualizat {lastSyncedText}</span>}</p>
        </div>
        <UiButton onClick={handleRefresh} disabled={isRefreshing}><RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />{isRefreshing ? "Se actualizează..." : "Actualizează"}</UiButton>
      </div>

      {/* Filters */}
      <UiCard className="flex flex-col gap-3 p-4">
        {adAccounts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <UiSelect aria-label="Cont Meta Ads" className="!w-auto min-w-[220px]" value={selectedAccountId} onChange={(e) => setSelectedAccountId(e.target.value)}>
              {adAccounts.map((acc) => <option key={acc.id} value={acc.id}>{acc.name} {acc.currency ? `(${acc.currency})` : ""}</option>)}
            </UiSelect>
            {tokenExpiryInfo && (
              <>
                <span title={tokenExpiresAt ? `Expiră: ${new Date(tokenExpiresAt).toLocaleDateString("ro-RO")}` : ""}><UiBadge tone={tokenExpiryInfo.tone}><Clock className="h-3 w-3" aria-hidden="true" />{tokenExpiryInfo.text}</UiBadge></span>
                {tokenExpiryInfo.isExpired && <Link href="/admin/settings" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ui-amber-bg px-3 text-[12.5px] font-semibold text-ui-amber-fg no-underline"><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />Setări</Link>}
              </>
            )}
            {tokenExpired && !tokenExpiryInfo && <Link href="/admin/settings" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-ui-amber-bg px-3 text-[12.5px] font-semibold text-ui-amber-fg no-underline"><TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />Token expirat</Link>}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Perioadă" className="inline-flex flex-wrap gap-0.5 rounded-[10px] bg-ui-raised p-[3px]">
            {PRESETS.map(([preset, label]) => (
              <button key={preset} type="button" aria-pressed={datePreset === preset} onClick={() => setDatePreset(preset)}
                className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${datePreset === preset ? "bg-ui-surface font-semibold text-ui-t1 shadow-sm" : "text-ui-t2 hover:text-ui-t1"}`}>{label}</button>
            ))}
          </div>
          {datePreset === "custom" && (
            <div className="flex flex-wrap items-center gap-2">
              <UiInput type="date" aria-label="De la" className="!h-9 !w-auto" value={customStart} onChange={(e) => { const v = e.target.value; setCustomStart(v); if (v && (!customEnd || v > customEnd)) setCustomEnd(v); }} />
              <span className="text-ui-t3">–</span>
              <UiInput type="date" aria-label="Până la" className="!h-9 !w-auto" value={customEnd} onChange={(e) => { const v = e.target.value; setCustomEnd(v); if (v && (!customStart || v < customStart)) setCustomStart(v); }} />
            </div>
          )}
        </div>

        {filteredKpis && landingPages.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="ads-lp" className="whitespace-nowrap text-[12.5px] font-semibold text-ui-t2">Revenue produs</label>
            <UiSelect id="ads-lp" className="!w-auto min-w-[200px]" value={selectedLandingKey} onChange={(e) => setSelectedLandingKey(e.target.value)}>
              <option value="">Toate LP-urile</option>
              {landingPages.map((lp) => <option key={lp.id} value={lp.slug}>{lp.name}</option>)}
            </UiSelect>
            {selectedLandingKey && <button type="button" onClick={() => setSelectedLandingKey("")} aria-label="Șterge filtrul" className="grid h-8 w-8 place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised hover:text-ui-t1"><X className="h-4 w-4" aria-hidden="true" /></button>}
          </div>
        )}
      </UiCard>

      {error && <UiBanner tone="error">{error}</UiBanner>}
      {isLoadingData && !kpis && <UiCard className="p-10 text-center text-sm text-ui-t3">Se încarcă datele campaniilor...</UiCard>}

      {filteredKpis && (
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[.06em] text-ui-t3">Rezultate</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {tile("Cheltuieli", `${formatNumber(filteredKpis.adSpend, 2)} RON`)}
              {tile("Revenue Meta", `${formatNumber(filteredKpis.metaRevenue, 2)} RON`, { color: "text-ui-green-fg" })}
              {tile("ROAS Meta", filteredKpis.metaRoas !== null ? `${filteredKpis.metaRoas.toFixed(2)}x` : "N/A", { tier: metaTier })}
              {tile(selectedLandingKey ? `Revenue (${lpName})` : "Revenue magazin", `${formatNumber(filteredKpis.revenue, 2)} RON`, { color: "text-ui-green-fg" })}
              {tile(selectedLandingKey ? "ROAS produs" : "ROAS magazin", filteredKpis.roas !== null ? `${filteredKpis.roas.toFixed(2)}x` : "N/A", { tier: shopTier })}
            </div>
          </div>
          <div>
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[.06em] text-ui-t3">Trafic și comenzi</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {tile("CTR", `${filteredKpis.ctr.toFixed(2)}%`)}
              {tile("CPC", `${formatNumber(filteredKpis.cpc, 2)} RON`)}
              {tile("Impresii", formatCompact(filteredKpis.impressions))}
              {tile("Clicuri", formatCompact(filteredKpis.linkClicks))}
              {tile("Comenzi", filteredKpis.orders.toString(), { color: "text-ui-green-fg" })}
            </div>
          </div>
        </div>
      )}

      {campaigns.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Caută campanii..." aria-label="Caută campanii"
              className="h-[42px] w-full rounded-[10px] border border-ui-line2 bg-ui-surface pl-10 pr-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent" />
          </div>
          <UiButton onClick={handleAnalyze} disabled={isAnalyzing || !filteredKpis} className="!h-[42px] !bg-ui-blue-bg !text-ui-blue-fg hover:!brightness-95">
            {isAnalyzing ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Se analizează...</> : <><Lightbulb className="h-4 w-4" aria-hidden="true" />AI Analysis</>}
          </UiButton>
        </div>
      )}

      {filteredCampaigns.length > 0 && (
        <>
          {/* Desktop table */}
          <UiCard className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-ui-line text-[11px] uppercase tracking-[.06em] text-ui-t3">
                  {COLUMNS.map((c) => (
                    <th key={c.label} aria-sort={c.key && sortKey === c.key ? (sortAsc ? "ascending" : "descending") : undefined} className={`whitespace-nowrap px-3 py-3 font-semibold ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"}`}>
                      {c.key ? (
                        <button type="button" onClick={() => handleSort(c.key as SortKey)} className="inline-flex items-center gap-1 font-semibold uppercase tracking-[.06em] hover:text-ui-t1">
                          {c.label}
                          {sortKey === c.key ? (sortAsc ? <ArrowUp className="h-3 w-3 text-ui-accent-fg" aria-hidden="true" /> : <ArrowDown className="h-3 w-3 text-ui-accent-fg" aria-hidden="true" />) : <ChevronsUpDown className="h-3 w-3 opacity-50" aria-hidden="true" />}
                        </button>
                      ) : c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredCampaigns.map((c) => (
                  <tr key={c.campaignId} className="border-b border-ui-line hover:bg-ui-raised/50">
                    <td className="max-w-[250px] truncate px-3 py-2.5 font-semibold text-ui-t1" title={c.campaignName}>{c.campaignName}</td>
                    <td className="px-3 py-2.5 text-center">{statusBadge(c.campaignStatus)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(c.spend, 2)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCompact(c.impressions)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCompact(c.linkClicks)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(c.cpm, 2)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.ctr.toFixed(2)}%</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.metaPurchases > 0 ? formatNumber(c.spend / c.metaPurchases, 2) : "—"}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{c.metaPurchases}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(c.metaPurchaseValue, 2)}</td>
                    <td className={`px-3 py-2.5 text-right font-bold tabular-nums ${roasTier(c.metaRoas).text}`}>{c.metaRoas !== null ? `${c.metaRoas.toFixed(2)}x` : "—"}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-ui-line2 bg-ui-raised/60 font-semibold text-ui-t1">
                  <td className="px-3 py-3">TOTAL ({filteredCampaigns.length} campanii)</td>
                  <td />
                  <td className="px-3 py-3 text-right tabular-nums"><span className="inline-flex items-center justify-end gap-1.5">{formatNumber(totals.spend, 2)}{attributeIcon}</span></td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatCompact(totals.impressions)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatCompact(totals.clicks)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{filteredKpis ? formatNumber(filteredKpis.cpm, 2) : "–"}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{filteredKpis ? `${filteredKpis.ctr.toFixed(2)}%` : "–"}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{filteredKpis ? (filteredKpis.cpa !== null ? formatNumber(filteredKpis.cpa, 2) : "—") : "–"}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{totals.purchases}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatNumber(totals.value, 2)}</td>
                  <td className={`px-3 py-3 text-right font-bold tabular-nums ${filteredKpis ? metaTier.text : ""}`}>{filteredKpis?.metaRoas != null ? `${filteredKpis.metaRoas.toFixed(2)}x` : "—"}</td>
                </tr>
              </tbody>
            </table>
          </UiCard>

          {/* Mobile cards */}
          <div className="flex flex-col gap-2.5 md:hidden">
            <div className="flex items-center gap-2">
              <UiSelect aria-label="Sortează după" className="!h-10 flex-1" value={sortKey} onChange={(e) => { setSortKey(e.target.value as SortKey); setSortAsc(false); }}>
                {COLUMNS.filter((c) => c.key).map((c) => <option key={c.key} value={c.key as string}>Sortează: {c.label}</option>)}
              </UiSelect>
              <UiButton aria-label={sortAsc ? "Crescător" : "Descrescător"} onClick={() => setSortAsc(!sortAsc)} className="!h-10 !w-10 !p-0">{sortAsc ? <ArrowUp className="h-4 w-4" aria-hidden="true" /> : <ArrowDown className="h-4 w-4" aria-hidden="true" />}</UiButton>
            </div>
            {filteredCampaigns.map((c) => {
              const t = roasTier(c.metaRoas);
              return (
                <div key={c.campaignId} className={`flex flex-col gap-2 rounded-[14px] border bg-ui-surface p-3 ${t.box || "border-ui-line"}`}>
                  <div className="flex items-start justify-between gap-2"><span className="min-w-0 break-words text-[14px] font-semibold text-ui-t1">{c.campaignName}</span>{statusBadge(c.campaignStatus)}</div>
                  <div className="flex items-baseline justify-between"><span className="text-[13px] text-ui-t3">Cheltuieli</span><b className="tabular-nums text-ui-t1">{formatNumber(c.spend, 2)} RON</b></div>
                  <div className="flex items-baseline justify-between"><span className="text-[13px] text-ui-t3">ROAS</span><b className={`tabular-nums ${t.text}`}>{c.metaRoas !== null ? `${c.metaRoas.toFixed(2)}x` : "—"}{t.label && <span className="ml-1.5 text-[10px] tracking-wide">{t.label}</span>}</b></div>
                  <div className="grid grid-cols-3 gap-2 text-xs text-ui-t2">
                    <span>Impresii<br /><b className="text-ui-t1">{formatCompact(c.impressions)}</b></span>
                    <span>Clicuri<br /><b className="text-ui-t1">{formatCompact(c.linkClicks)}</b></span>
                    <span>CTR<br /><b className="text-ui-t1">{c.ctr.toFixed(2)}%</b></span>
                    <span>CPM<br /><b className="text-ui-t1">{formatNumber(c.cpm, 2)}</b></span>
                    <span>CPA<br /><b className="text-ui-t1">{c.metaPurchases > 0 ? formatNumber(c.spend / c.metaPurchases, 2) : "—"}</b></span>
                    <span>Achiziții<br /><b className="text-ui-t1">{c.metaPurchases}</b></span>
                  </div>
                  <div className="text-xs text-ui-t3">Venit Meta: <b className="text-ui-t1">{formatNumber(c.metaPurchaseValue, 2)}</b></div>
                </div>
              );
            })}
            <UiCard className="flex flex-col gap-1.5 !bg-ui-raised/60 p-3 text-[13px]">
              <div className="flex items-center justify-between"><b className="text-ui-t1">TOTAL ({filteredCampaigns.length} campanii)</b>{attributeIcon}</div>
              <div className="flex justify-between"><span className="text-ui-t3">Cheltuieli</span><b className="tabular-nums text-ui-t1">{formatNumber(totals.spend, 2)} RON</b></div>
              <div className="flex justify-between"><span className="text-ui-t3">ROAS Meta</span><b className={`tabular-nums ${metaTier.text}`}>{filteredKpis?.metaRoas != null ? `${filteredKpis.metaRoas.toFixed(2)}x` : "—"}</b></div>
              <div className="flex justify-between"><span className="text-ui-t3">Achiziții · Venit Meta</span><b className="tabular-nums text-ui-t1">{totals.purchases} · {formatNumber(totals.value, 2)}</b></div>
            </UiCard>
          </div>
        </>
      )}

      {!isLoadingData && kpis && campaigns.length === 0 && (
        <UiCard className="p-8 text-center text-sm text-ui-t2">Nicio campanie pentru perioada selectată. Apasă <b className="text-ui-t1">Actualizează</b> pentru a prelua date din Meta.</UiCard>
      )}

      {showAnalysis && (
        <UiCard className="overflow-hidden !border-ui-blue-fg/40">
          <div className="flex items-center justify-between border-b border-ui-blue-fg/30 bg-ui-blue-bg/50 px-4 py-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ui-blue-fg"><Lightbulb className="h-4 w-4" aria-hidden="true" />AI Analysis</h3>
            <button type="button" onClick={() => setShowAnalysis(false)} className="text-xs text-ui-t3 hover:text-ui-t1">Închide</button>
          </div>
          <div className="p-4">
            {isAnalyzing ? (
              <div className="flex items-center gap-2 text-sm text-ui-t3"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Se analizează datele campaniei...</div>
            ) : aiAnalysis ? (
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-ui-t2">{aiAnalysis}</div>
            ) : null}
          </div>
        </UiCard>
      )}

      {showAttributeModal && isSingleDayNotToday && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) closeAttribute(); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="attr-title" className="w-full max-w-sm rounded-t-[20px] border border-ui-line bg-ui-surface p-5 text-ui-t1 shadow-ui sm:rounded-2xl">
            <h3 id="attr-title" className="mb-1 text-base font-bold">Atribuie cheltuieli</h3>
            <p className="mb-3 text-[13px] text-ui-t2">Atribuie <b className="text-ui-t1">{filteredKpis ? formatNumber(filteredKpis.adSpend, 2) : "0"} RON</b> unui produs pentru <b className="text-ui-t1">{dateRange.startDate}</b></p>
            <UiSelect aria-label="Produs" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} className="mb-3">
              <option value="">Selectează produsul...</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ""}</option>)}
            </UiSelect>
            <div className="flex gap-2">
              <UiButton variant="primary" className="flex-1" size="lg" onClick={handleAttributeSpend} disabled={!selectedProductId} loading={isAttributing}>{isAttributing ? "Se salvează..." : "Atribuie"}</UiButton>
              <UiButton className="flex-1" size="lg" onClick={closeAttribute}>Anulează</UiButton>
            </div>
            {attributeMessage && <p role="status" className={`mt-2.5 text-xs ${attributeMessage.type === "success" ? "text-ui-green-fg" : "text-ui-red-fg"}`}>{attributeMessage.text}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
