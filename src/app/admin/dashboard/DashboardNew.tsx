"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Banknote, Package, ShoppingCart, TrendingUp } from "lucide-react";
import MonthlyRevenueCardNew from "./MonthlyRevenueCardNew";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSegmented from "@/components/ui-new/Segmented";

interface ProductRevenue {
  name: string;
  revenue: number;
  unitsSold: number;
  orders: number;
  partialOrders: number;
}

interface UpsellSplit {
  name: string;
  presale: number;
  postsale: number;
  total: number;
  presaleRevenue: number;
  postsaleRevenue: number;
  totalRevenue: number;
}

interface ProductStockAnalysis {
  name: string;
  totalSold: number;
  dailyAverage: number;
  daysInPeriod: number;
  currentStock?: number | null;
  daysUntilStockout?: number | null;
  stockValue?: number | null;
}

interface DashboardStats {
  totalRevenue: number;
  avgOrderValue: number;
  orderCount: number;
  productsSold: number;
  upsellRate: number;
  ordersByStatus: Record<string, number>;
  revenueByProduct: ProductRevenue[];
  upsellsSplit: UpsellSplit[];
  productStockAnalysis: ProductStockAnalysis[];
}

interface LandingPage {
  id: string;
  name: string;
  slug?: string;
}

interface Product {
  id: string;
  name: string;
  sku?: string;
  is_virtual?: boolean;
}

type QuickFilter = "today" | "yesterday" | "last3days" | "wtd" | "mtd" | "all";

import PullToRefresh from "@/components/ui-new/PullToRefresh";
import { staleTodayRange } from "@/lib/refresh-range";

export default function DashboardNew() {
  const { data: session } = useSession();
  const firstName = (session?.user?.name || "").trim().split(/\s+/)[0];

  const [stats, setStats] = useState<DashboardStats>({
    totalRevenue: 0,
    avgOrderValue: 0,
    orderCount: 0,
    productsSold: 0,
    upsellRate: 0,
    ordersByStatus: {},
    revenueByProduct: [],
    upsellsSplit: [],
    productStockAnalysis: [],
  });
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [showAllUpsells, setShowAllUpsells] = useState(false);
  const [upsellFilter, setUpsellFilter] = useState<"all" | "pre" | "post">("all");
  const [loading, setLoading] = useState(true);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("today");
  const todayAppliedDay = useRef("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [selectedLandingPage, setSelectedLandingPage] = useState("all");
  const [landingPages, setLandingPages] = useState<LandingPage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Stock Analysis independent filters
  const [selectedProduct, setSelectedProduct] = useState<string>("");
  const [stockAnalysisPeriod, setStockAnalysisPeriod] = useState<1 | 3 | 7 | 14>(7);
  const [stockAnalysisLoading, setStockAnalysisLoading] = useState(false);
  const [stockAnalysisData, setStockAnalysisData] = useState<ProductStockAnalysis | null>(null);

  // Monthly revenue comparison
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [thisMonthData, setThisMonthData] = useState<Array<{ period: string; totalRevenue: number; orderCount: number }>>([]);
  const [lastMonthData, setLastMonthData] = useState<Array<{ period: string; totalRevenue: number; orderCount: number }>>([]);
  const [thisMonthLabel, setThisMonthLabel] = useState("");
  const [lastMonthLabel, setLastMonthLabel] = useState("");


  // Helper to format date in local timezone as YYYY-MM-DD
  const formatLocalDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Calculate date ranges for quick filters (using local timezone)
  const getDateRange = (filter: QuickFilter): { start: string; end: string } => {
    const today = new Date();
    const todayStr = formatLocalDate(today);

    switch (filter) {
      case "today":
        return { start: todayStr, end: todayStr };

      case "yesterday": {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = formatLocalDate(yesterday);
        return { start: yesterdayStr, end: yesterdayStr };
      }

      case "last3days": {
        const threeDaysAgo = new Date(today);
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 2);
        const threeDaysAgoStr = formatLocalDate(threeDaysAgo);
        return { start: threeDaysAgoStr, end: todayStr };
      }

      case "wtd": {
        const weekStart = new Date(today);
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
        const weekStartStr = formatLocalDate(weekStart);
        return { start: weekStartStr, end: todayStr };
      }

      case "mtd": {
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const monthStartStr = formatLocalDate(monthStart);
        return { start: monthStartStr, end: todayStr };
      }

      case "all":
        return { start: "2000-01-01", end: todayStr };

      default:
        return { start: todayStr, end: todayStr };
    }
  };

  // Fetch landing pages
  useEffect(() => {
    const fetchLandingPages = async () => {
      try {
        const response = await fetch("/api/landing-pages");
        if (response.ok) {
          const data = await response.json();
          setLandingPages(data.landingPages || []);
        }
      } catch (error) {
        console.error("Error fetching landing pages:", error);
      }
    };
    fetchLandingPages();
  }, []);

  // Fetch active products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch("/api/products/active");
        if (response.ok) {
          const data = await response.json();
          // Virtual products have no physical stock: they stay out of the stock analysis list
          // Nothing is selected at first, so opening the dashboard makes no stock request
          setProducts((data.products || []).filter((p: Product) => !p.is_virtual));
        } else {
          console.error("Failed to fetch products, using fallback");
          // Fallback: use productStockAnalysis from stats if available
          if (stats.productStockAnalysis.length > 0) {
            const fallbackProducts = stats.productStockAnalysis.map(p => ({
              id: p.name,
              name: p.name
            }));
            setProducts(fallbackProducts);
          }
        }
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };
    fetchProducts();
  }, [stats.productStockAnalysis]);

  // Fetch stats when filters change
  const fetchStats = async (start?: string, end?: string, landingPage?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("startDate", start || startDate);
      params.set("endDate", end || endDate);
      params.set("landingPage", landingPage || selectedLandingPage);


      const response = await fetch(`/api/dashboard/stats?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      } else {
        console.error("Failed to fetch stats:", response.status, await response.text());
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch stock analysis for selected product
  const fetchStockAnalysis = async (product: string, period: number) => {
    if (!product) return;

    setStockAnalysisLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("productName", product);
      params.set("days", period.toString());

      const response = await fetch(`/api/dashboard/stock-analysis?${params.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setStockAnalysisData(data);
      } else {
        console.error("Failed to fetch stock analysis:", response.status);
      }
    } catch (error) {
      console.error("Error fetching stock analysis:", error);
    } finally {
      setStockAnalysisLoading(false);
    }
  };

  // Fetch monthly revenue comparison (independent of quick filter)
  const fetchMonthlyComparison = async () => {
    setMonthlyLoading(true);
    try {
      const today = new Date();
      const thisStart = formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 1));
      const thisEnd = formatLocalDate(today);
      const lastStart = formatLocalDate(new Date(today.getFullYear(), today.getMonth() - 1, 1));
      const lastEnd = formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 0));

      const monthNames = ["Ianuarie","Februarie","Martie","Aprilie","Mai","Iunie","Iulie","August","Septembrie","Octombrie","Noiembrie","Decembrie"];
      setThisMonthLabel(`${monthNames[today.getMonth()]} ${today.getFullYear()}`);
      const lastMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      setLastMonthLabel(`${monthNames[lastMonthDate.getMonth()]} ${lastMonthDate.getFullYear()}`);

      const [thisRes, lastRes] = await Promise.all([
        fetch(`/api/dashboard/revenue-growth?startDate=${thisStart}&endDate=${thisEnd}&granularity=daily`),
        fetch(`/api/dashboard/revenue-growth?startDate=${lastStart}&endDate=${lastEnd}&granularity=daily`),
      ]);

      if (thisRes.ok) {
        const d = await thisRes.json();
        setThisMonthData(d.data || []);
      }
      if (lastRes.ok) {
        const d = await lastRes.json();
        setLastMonthData(d.data || []);
      }
    } catch (error) {
      console.error("Error fetching monthly comparison:", error);
    } finally {
      setMonthlyLoading(false);
    }
  };

  // Auto-apply quick filters
  useEffect(() => {
    const { start, end } = getDateRange(quickFilter);
    if (quickFilter === "today") todayAppliedDay.current = start;
    setStartDate(start);
    setEndDate(end);
    fetchStats(start, end, selectedLandingPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickFilter]);

  // Fetch monthly comparison on mount (independent of quick filter)
  useEffect(() => {
    fetchMonthlyComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle manual Apply Filters
  const handleApplyFilters = () => {
    fetchStats(startDate, endDate, selectedLandingPage);
  };

  // Pull-to-refresh: „Azi" rămas din ziua anterioară se mută pe ziua curentă
  const refreshAll = () => {
    const fresh = staleTodayRange(quickFilter, startDate, endDate, todayAppliedDay.current, getDateRange("today").start);
    let start = startDate;
    let end = endDate;
    if (fresh) {
      start = fresh.start;
      end = fresh.end;
      todayAppliedDay.current = start;
      setStartDate(start);
      setEndDate(end);
    }
    return Promise.all([fetchStats(start, end, selectedLandingPage), fetchMonthlyComparison()]);
  };

  // Handle quick filter button click
  const handleQuickFilterClick = (filter: QuickFilter) => {
    setQuickFilter(filter);
  };

  // Fetch stock analysis when product or period changes
  useEffect(() => {
    if (selectedProduct) {
      fetchStockAnalysis(selectedProduct, stockAnalysisPeriod);
    } else {
      setStockAnalysisData(null);
    }
  }, [selectedProduct, stockAnalysisPeriod]);

  const palette = ["bg-indigo-500", "bg-purple-500", "bg-emerald-500", "bg-orange-500", "bg-cyan-500", "bg-pink-500", "bg-yellow-500", "bg-red-500", "bg-blue-500", "bg-teal-500"];
  const upsellCount = (u: UpsellSplit) => (upsellFilter === "all" ? u.total : upsellFilter === "pre" ? u.presale : u.postsale);
  const upsellRevenue = (u: UpsellSplit) => (upsellFilter === "all" ? u.totalRevenue : upsellFilter === "pre" ? u.presaleRevenue : u.postsaleRevenue);
  const stockTone = (days: number) => (days <= 7 ? "text-ui-red-fg" : days <= 14 ? "text-ui-amber-fg" : "text-ui-green-fg");
  const kpi = (value: string) => (loading ? "…" : value);

  const money = (n: number) => n.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const todayLong = new Date().toLocaleDateString("ro-RO", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <PullToRefresh onRefresh={refreshAll} />
      <div>
        <h1 className="text-[22px] font-bold text-ui-t1">Dashboard</h1>
        <p className="mt-0.5 text-sm text-ui-t3">
          {firstName ? `Bună, ${firstName}. ` : "Bună. "}Așa arată magazinul azi, {todayLong}.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Filters + indicators */}
        <UiCard className="flex flex-col gap-3.5 p-5">
          <h3 className="text-sm font-bold text-ui-t1">Filtre și indicatori</h3>
          <div className="overflow-x-auto">
            <UiSegmented<QuickFilter>
              fill
              label="Perioadă"
              value={quickFilter}
              onChange={handleQuickFilterClick}
              options={[
                { value: "today", label: "Azi" },
                { value: "yesterday", label: "Ieri" },
                { value: "last3days", label: "3 zile" },
                { value: "wtd", label: "Săptămâna" },
                { value: "mtd", label: "Luna" },
                { value: "all", label: "Tot" },
              ]}
            />
          </div>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.3fr_auto]">
            <UiField label="De la">
              <UiInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </UiField>
            <UiField label="Până la">
              <UiInput type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </UiField>
            <UiField label="Landing Page">
              <UiSelect value={selectedLandingPage} onChange={(e) => setSelectedLandingPage(e.target.value)}>
                <option value="all">Toate</option>
                {landingPages.map((lp) => (
                  <option key={lp.id} value={lp.id}>{lp.name}</option>
                ))}
              </UiSelect>
            </UiField>
            <UiButton variant="primary" size="lg" className="sm:!h-[42px]" onClick={handleApplyFilters}>Aplică</UiButton>
          </div>

          <div aria-busy={loading} className="flex flex-col gap-3 border-t border-ui-line pt-3.5">
            <div className="flex items-center gap-3.5 rounded-xl bg-ui-raised p-3.5">
              <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-ui-green-bg text-ui-green-fg" aria-hidden="true"><Banknote className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-ui-t3">Total venituri</div>
                <div className="text-[26px] font-bold leading-tight tracking-tight tabular-nums text-ui-green-fg">{kpi(money(stats.totalRevenue))} <small className="text-xs font-semibold text-ui-t3">RON</small></div>
              </div>
              <div className="text-right">
                <div className="text-xs text-ui-t3">Valoare medie</div>
                <div className="text-[17px] font-bold tabular-nums text-ui-t1">{kpi(money(stats.avgOrderValue))}</div>
                <div className="text-xs text-ui-t3">RON / comandă</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Comenzi", value: kpi(String(stats.orderCount)), icon: <ShoppingCart className="h-[15px] w-[15px]" />, cls: "bg-ui-blue-bg text-ui-blue-fg" },
                { label: "Produse vândute", value: kpi(String(stats.productsSold)), icon: <Package className="h-[15px] w-[15px]" />, cls: "bg-ui-purple-bg text-ui-purple-fg" },
                { label: "Upsell rate", value: kpi(`${stats.upsellRate.toLocaleString("ro-RO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`), icon: <TrendingUp className="h-[15px] w-[15px]" />, cls: "bg-ui-green-bg text-ui-green-fg" },
              ].map((tile) => (
                <div key={tile.label} className={`flex flex-col gap-0.5 rounded-xl px-3 py-2.5 text-xs font-medium ${tile.cls}`}>
                  <span className="mb-1 grid h-[26px] w-[26px] place-items-center rounded-lg bg-current/15" aria-hidden="true">{tile.icon}</span>
                  <b className="text-[21px] tabular-nums tracking-tight">{tile.value}</b>
                  <span>{tile.label}</span>
                </div>
              ))}
            </div>
          </div>
        </UiCard>

        {/* Monthly revenue with forecast */}
        <MonthlyRevenueCardNew
          thisMonthData={thisMonthData}
          lastMonthData={lastMonthData}
          thisMonthLabel={thisMonthLabel}
          lastMonthLabel={lastMonthLabel}
          loading={monthlyLoading}
          today={new Date()}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue by product */}
        <UiCard className="p-5">
          <h2 className="mb-4 text-[15px] font-bold text-ui-t1">Venituri pe produs</h2>
          {loading ? (
            <p className="py-8 text-center text-sm text-ui-t3">Se încarcă...</p>
          ) : (
            <div className="space-y-3.5">
              {(showAllProducts ? stats.revenueByProduct : stats.revenueByProduct.slice(0, 6)).map((product, index) => {
                const maxRevenue = stats.revenueByProduct[0]?.revenue || 1;
                const widthPercentage = (product.revenue / maxRevenue) * 100;
                return (
                  <div key={product.name} className="space-y-1">
                    <div className="truncate text-sm font-medium text-ui-t1">{product.name}</div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-ui-t3">
                        {product.orders} comenzi · {product.unitsSold} buc
                        {product.partialOrders > 0 && <span className="text-ui-accent-fg"> · {product.partialOrders} parțiale</span>}
                      </span>
                      <span className="shrink-0 font-semibold text-ui-t2">{product.revenue.toFixed(2)} RON</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-ui-raised">
                      <div className={`${palette[index % palette.length]} h-1.5 rounded-full transition-all duration-500`} style={{ width: `${widthPercentage}%` }} />
                    </div>
                  </div>
                );
              })}
              {stats.revenueByProduct.length > 6 && (
                <button type="button" onClick={() => setShowAllProducts(!showAllProducts)} className="text-xs font-semibold text-ui-accent-fg hover:underline">
                  {showAllProducts ? "Arată mai puțin" : `Arată toate (${stats.revenueByProduct.length})`}
                </button>
              )}
              {stats.revenueByProduct.length === 0 && <p className="py-4 text-center text-sm text-ui-t3">Niciun produs</p>}
            </div>
          )}
        </UiCard>

        {/* Upsells split */}
        <UiCard className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-ui-t1">Upsell-uri</h2>
            <UiSegmented<"all" | "pre" | "post">
              label="Tip upsell"
              value={upsellFilter}
              onChange={setUpsellFilter}
              options={[{ value: "all", label: "Toate" }, { value: "pre", label: "Pre" }, { value: "post", label: "Post" }]}
            />
          </div>

          {!loading && stats.upsellsSplit.length > 0 && (
            <p className="mb-3 text-xs text-ui-t3">
              Total:{" "}
              <span className="font-semibold text-ui-green-fg">
                {stats.upsellsSplit.reduce((sum, u) => sum + upsellRevenue(u), 0).toFixed(2)} RON
              </span>
            </p>
          )}

          {loading ? (
            <p className="py-8 text-center text-sm text-ui-t3">Se încarcă...</p>
          ) : (
            <div className="space-y-3.5">
              {(showAllUpsells ? stats.upsellsSplit : stats.upsellsSplit.slice(0, 6)).map((upsell, index) => {
                const count = upsellCount(upsell);
                const revenue = upsellRevenue(upsell);
                if (count === 0) return null;
                const maxCount = stats.upsellsSplit.reduce((max, u) => Math.max(max, upsellCount(u)), 1);
                return (
                  <div key={upsell.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="max-w-[55%] truncate font-medium text-ui-t1">{upsell.name}</span>
                      <span className="text-xs font-semibold text-ui-t2">{count} · {revenue.toFixed(2)} RON</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-ui-raised">
                      <div className={`${palette[index % palette.length]} h-1.5 rounded-full transition-all duration-500`} style={{ width: `${(count / maxCount) * 100}%` }} />
                    </div>
                  </div>
                );
              }).filter(Boolean)}
              {stats.upsellsSplit.length > 6 && (
                <button type="button" onClick={() => setShowAllUpsells(!showAllUpsells)} className="text-xs font-semibold text-ui-accent-fg hover:underline">
                  {showAllUpsells ? "Arată mai puțin" : `Arată toate (${stats.upsellsSplit.length})`}
                </button>
              )}
              {stats.upsellsSplit.length === 0 && <p className="py-4 text-center text-sm text-ui-t3">Niciun upsell</p>}
            </div>
          )}
        </UiCard>

        {/* Stock analysis */}
        <UiCard className="p-5">
          <h2 className="mb-4 text-[15px] font-bold text-ui-t1">Analiză stoc</h2>

          <div className="mb-5 space-y-3">
            <UiField label="Produs">
              <UiSelect value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)} disabled={products.length === 0}>
                {products.length === 0 ? (
                  <option value="">Niciun produs disponibil</option>
                ) : (
                  <>
                    <option value="">Alege un produs</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.name}>{product.name}</option>
                    ))}
                  </>
                )}
              </UiSelect>
            </UiField>
            <div>
              <p className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Perioadă analiză</p>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 3, 7, 14].map((period) => (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={stockAnalysisPeriod === period}
                    onClick={() => setStockAnalysisPeriod(period as 1 | 3 | 7 | 14)}
                    disabled={!selectedProduct}
                    className={`h-9 rounded-[9px] text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      stockAnalysisPeriod === period ? "bg-ui-accent text-white" : "bg-ui-raised text-ui-t2 hover:bg-ui-line"
                    }`}
                  >
                    {period} {period === 1 ? "zi" : "zile"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {stockAnalysisLoading ? (
            <p className="py-8 text-center text-sm text-ui-t3">Se încarcă...</p>
          ) : stockAnalysisData ? (
            <div className="space-y-3 rounded-xl border border-ui-line bg-ui-bg p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm font-semibold text-ui-t1">{stockAnalysisData.name}</p>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] text-ui-t3">Vândut total</p>
                  <p className="text-xl font-bold leading-tight text-ui-green-fg">{stockAnalysisData.totalSold}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-ui-surface px-3 py-2">
                  <p className="text-[11px] text-ui-t3">Medie zilnică</p>
                  <p className="text-base font-semibold text-ui-t1">
                    {stockAnalysisData.dailyAverage.toFixed(2)} <span className="text-xs font-normal text-ui-t3">buc/zi</span>
                  </p>
                </div>
                <div className="rounded-lg bg-ui-surface px-3 py-2">
                  <p className="text-[11px] text-ui-t3">Estimat / săpt</p>
                  <p className="text-base font-semibold text-ui-t1">
                    {(stockAnalysisData.dailyAverage * 7).toFixed(0)} <span className="text-xs font-normal text-ui-t3">buc/săpt</span>
                  </p>
                </div>
              </div>

              {stockAnalysisData.currentStock !== null && stockAnalysisData.currentStock !== undefined ? (
                <div className="rounded-lg border border-ui-line bg-ui-surface px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-ui-t3">Stoc curent</p>
                      <p className="text-xl font-bold leading-tight text-ui-t1">
                        {stockAnalysisData.currentStock} <span className="text-xs font-normal text-ui-t3">buc disponibile</span>
                      </p>
                      {stockAnalysisData.stockValue !== null && stockAnalysisData.stockValue !== undefined && (
                        <p className="mt-0.5 text-xs text-ui-t3">
                          Valoare stoc: <span className="font-semibold text-ui-t1">{stockAnalysisData.stockValue.toLocaleString("ro-RO", { maximumFractionDigits: 0 })} Lei</span>
                        </p>
                      )}
                    </div>
                    {stockAnalysisData.daysUntilStockout !== null && stockAnalysisData.daysUntilStockout !== undefined && (
                      <div className="shrink-0 text-right">
                        <p className="text-[11px] text-ui-t3">Zile rămase</p>
                        <p className={`text-xl font-bold leading-tight ${stockTone(stockAnalysisData.daysUntilStockout)}`}>{stockAnalysisData.daysUntilStockout}</p>
                      </div>
                    )}
                  </div>
                  {stockAnalysisData.daysUntilStockout !== null && stockAnalysisData.daysUntilStockout !== undefined && (
                    <p className={`mt-1 text-xs ${stockTone(stockAnalysisData.daysUntilStockout)}`}>
                      {stockAnalysisData.daysUntilStockout <= 7
                        ? `Critic: stoc în ${stockAnalysisData.daysUntilStockout} zile. Comandă urgent!`
                        : stockAnalysisData.daysUntilStockout <= 14
                        ? `Atenție: stoc în ${stockAnalysisData.daysUntilStockout} zile.`
                        : `Stoc suficient pentru ${stockAnalysisData.daysUntilStockout} zile.`}
                    </p>
                  )}
                </div>
              ) : (
                <p className="py-2 text-center text-xs text-ui-t3">Date stoc indisponibile</p>
              )}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-ui-t3">Alege un produs din listă</p>
          )}
        </UiCard>
      </div>
    </div>
  );
}
