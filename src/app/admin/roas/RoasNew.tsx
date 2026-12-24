"use client";

import { useState, useEffect, useRef } from "react";
import { BarChart3, Info, Loader2, Package, Trash2, Upload } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiModal from "@/components/ui-new/Modal";
import UiSegmented from "@/components/ui-new/Segmented";
import UiSwitch from "@/components/ui-new/Switch";

interface Product {
  id: string;
  name: string;
  sku?: string;
}

interface RoasDataRow {
  date: string;
  adSpend: number;
  revenue: number;
  roas: number | null;
  orders: number;
  productsSold: number;
  avgOrderValue: number;
  metaPurchases: number;
  metaPurchaseValue: number;
}

interface ProductRoasRow {
  id: string;
  name: string;
  adSpend: number;
  revenue: number;
  roas: number;
  orders: number;
}

interface RoasResponse {
  product: { id: string; name: string; sku: string };
  month: string;
  includeUpsells: boolean;
  data: RoasDataRow[];
  byProduct?: ProductRoasRow[];
  totals: {
    adSpend: number;
    revenue: number;
    roas: number | null;
    orders: number;
    productsSold: number;
    avgOrderValue: number;
    metaPurchases: number;
    metaPurchaseValue: number;
  };
}

interface UploadedDate {
  date: string;
  amountSpent: number;
  metaPurchases: number;
  metaPurchaseValue: number;
  updatedAt: string;
}

interface ManualEntryModalData {
  date: string;
  amountSpent: string;
  existingData?: UploadedDate;
}

type TabType = "upload" | "report";


// Colors by ROAS level, from the tokens of the new interface
function getRoasColor(roas: number | null): string {
  if (roas === null) return "text-ui-t3";
  if (roas < 2.5) return "text-ui-red-fg";
  if (roas < 3.5) return "text-ui-orange-fg";
  if (roas < 5) return "text-ui-green-fg";
  return "text-ui-amber-fg";
}

function getRoasRowClass(roas: number | null): string {
  if (roas === null) return "";
  if (roas < 2.5) return "bg-ui-red-bg/30";
  if (roas < 3.5) return "bg-ui-orange-bg/30";
  if (roas < 5) return "bg-ui-green-bg/30";
  return "bg-ui-amber-bg/40";
}

function getRoasBarColor(roas: number | null): string {
  if (roas === null) return "bg-ui-line2";
  if (roas < 2.5) return "bg-ui-danger";
  if (roas < 3.5) return "bg-ui-orange-fg";
  if (roas < 5) return "bg-ui-ok";
  return "bg-ui-amber-fg";
}

function getRoasBadge(roas: number | null): { text: string; className: string } | null {
  if (roas === null) return null;
  if (roas >= 5) return { text: "MONSTER", className: "bg-ui-amber-bg text-ui-amber-fg font-bold" };
  if (roas >= 3.5) return { text: "TARGET", className: "bg-ui-green-bg text-ui-green-fg" };
  if (roas >= 2.5) return { text: "MODERATE", className: "bg-ui-orange-bg text-ui-orange-fg" };
  return { text: "POOR", className: "bg-ui-red-bg text-ui-red-fg" };
}

function getCalendarCell(hasData: boolean, roas: number | null | undefined): string {
  if (!hasData) return "bg-ui-surface border-ui-line";
  if (roas === null || roas === undefined) return "bg-ui-raised border-ui-line2";
  if (roas >= 5) return "bg-ui-amber-bg border-ui-amber-fg/50";
  if (roas >= 3.5) return "bg-ui-green-bg border-ui-green-fg/50";
  if (roas >= 2.5) return "bg-ui-orange-bg border-ui-orange-fg/50";
  return "bg-ui-red-bg border-ui-red-fg/50";
}

function Badge({ roas, small = false }: { roas: number | null; small?: boolean }) {
  const badge = getRoasBadge(roas);
  if (!badge) return null;
  return <span className={`rounded px-1.5 py-0.5 ${small ? "text-[8px]" : "text-[10px]"} ${badge.className}`}>{badge.text}</span>;
}

const th = "px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-ui-t3";
const td = "px-3 py-2.5 text-sm text-ui-t2";

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("ro-RO", {
    style: "decimal",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value) + " RON";
}

function formatRoas(roas: number | null): string {
  if (roas === null) return "-";
  return roas.toFixed(2);
}

function getAvailableMonths(): { value: string; label: string }[] {
  const months = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleDateString("ro-RO", { month: "long", year: "numeric" });
    months.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
  }
  return months;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("ro-RO", { day: "2-digit", month: "short" });
}

function formatFullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("ro-RO", { day: "2-digit", month: "long", year: "numeric" });
}

function getDaysInMonth(month: string): number {
  const [year, monthNum] = month.split("-").map(Number);
  return new Date(year, monthNum, 0).getDate();
}

function getFirstDayOfWeek(month: string): number {
  const [year, monthNum] = month.split("-").map(Number);
  const day = new Date(year, monthNum - 1, 1).getDay();
  return day === 0 ? 6 : day - 1;
}


export default function RoasNew() {
  const [activeTab, setActiveTab] = useState<TabType>("report");
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [includeUpsells, setIncludeUpsells] = useState(true);

  // Upload tab state
  const [uploadedDates, setUploadedDates] = useState<UploadedDate[]>([]);
  const [isLoadingDates, setIsLoadingDates] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ success: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Calendar ROAS data
  const [calendarRoasData, setCalendarRoasData] = useState<RoasDataRow[]>([]);
  const [isLoadingCalendarRoas, setIsLoadingCalendarRoas] = useState(false);

  // Manual entry modal
  const [manualEntryModal, setManualEntryModal] = useState<ManualEntryModalData | null>(null);
  const [isSavingManual, setIsSavingManual] = useState(false);

  // Report tab state
  const [roasData, setRoasData] = useState<RoasResponse | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const availableMonths = getAvailableMonths();

  useEffect(() => {
    async function fetchProducts() {
      try {
        const response = await fetch("/api/products");
        if (!response.ok) throw new Error("Failed to fetch products");
        const data = await response.json();
        setProducts(data.products || []);
        if (data.products?.length > 0 && !selectedProductId) {
          setSelectedProductId(data.products[0].id);
        }
      } catch {
        setError("Failed to load products");
      } finally {
        setIsLoadingProducts(false);
      }
    }
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedProductId || selectedProductId === "all" || activeTab !== "upload") return;

    async function fetchUploadedDates() {
      setIsLoadingDates(true);
      try {
        const params = new URLSearchParams({ productId: selectedProductId, month: selectedMonth });
        const response = await fetch(`/api/roas/dates?${params}`);
        if (!response.ok) throw new Error("Failed to fetch dates");
        const data = await response.json();
        setUploadedDates(data.dates || []);
      } catch (err) {
        console.error("Error fetching dates:", err);
      } finally {
        setIsLoadingDates(false);
      }
    }

    async function fetchCalendarRoasData() {
      setIsLoadingCalendarRoas(true);
      try {
        const params = new URLSearchParams({ productId: selectedProductId, month: selectedMonth, includeUpsells: "true" });
        const response = await fetch(`/api/roas/data?${params}`);
        if (!response.ok) throw new Error("Failed to fetch ROAS data");
        const data = await response.json();
        setCalendarRoasData(data.data || []);
      } catch {
        setCalendarRoasData([]);
      } finally {
        setIsLoadingCalendarRoas(false);
      }
    }

    fetchUploadedDates();
    fetchCalendarRoasData();
  }, [selectedProductId, selectedMonth, activeTab]);

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !selectedProductId) return;
    setIsUploading(true);
    setUploadResult(null);
    try {
      const csvContent = await file.text();
      const response = await fetch("/api/roas/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvContent, productId: selectedProductId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload eșuat");
      setUploadResult({
        success: true,
        message: `Importate ${result.summary.rowsImported} zile (${result.summary.dateRange.start} - ${result.summary.dateRange.end}). Total: ${formatCurrency(result.summary.totalSpent)}`,
      });
      const params = new URLSearchParams({ productId: selectedProductId, month: selectedMonth });
      const [datesResponse, roasResponse] = await Promise.all([
        fetch(`/api/roas/dates?${params}`),
        fetch(`/api/roas/data?${params.toString()}&includeUpsells=true`),
      ]);
      if (datesResponse.ok) setUploadedDates((await datesResponse.json()).dates || []);
      if (roasResponse.ok) setCalendarRoasData((await roasResponse.json()).data || []);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: unknown) {
      setUploadResult({ success: false, message: (err instanceof Error && err.message) || "Upload eșuat" });
    } finally {
      setIsUploading(false);
    }
  }

  function handleDayClick(day: number) {
    const dateStr = `${selectedMonth}-${String(day).padStart(2, "0")}`;
    const existingData = uploadedDatesMap.get(dateStr);
    setManualEntryModal({ date: dateStr, amountSpent: existingData ? existingData.amountSpent.toString() : "", existingData });
  }

  async function handleSaveManualEntry() {
    if (!selectedProductId || !manualEntryModal) return;
    const amountSpent = parseFloat(manualEntryModal.amountSpent);
    if (isNaN(amountSpent) || amountSpent < 0) { alert("Introdu o sumă validă"); return; }
    setIsSavingManual(true);
    try {
      const response = await fetch("/api/roas/dates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: selectedProductId, date: manualEntryModal.date, amountSpent }),
      });
      if (!response.ok) throw new Error((await response.json()).error || "Failed to save");
      const result = await response.json();
      setUploadedDates((prev) => {
        const filtered = prev.filter((d) => d.date !== manualEntryModal.date);
        return [...filtered, result.data].sort((a, b) => a.date.localeCompare(b.date));
      });
      const params = new URLSearchParams({ productId: selectedProductId, month: selectedMonth, includeUpsells: "true" });
      const roasResponse = await fetch(`/api/roas/data?${params}`);
      if (roasResponse.ok) setCalendarRoasData((await roasResponse.json()).data || []);
      setManualEntryModal(null);
      setUploadResult({ success: true, message: `Salvat ${formatCurrency(amountSpent)} pentru ${formatFullDate(manualEntryModal.date)}` });
    } catch (err: unknown) {
      alert((err instanceof Error && err.message) || "Eroare la salvare");
    } finally {
      setIsSavingManual(false);
    }
  }

  async function handleDeleteDate(date: string) {
    if (!selectedProductId || !confirm(`Ștergi datele pentru ${formatFullDate(date)}?`)) return;
    try {
      const response = await fetch("/api/roas/dates", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: selectedProductId, dates: [date] }),
      });
      if (!response.ok) throw new Error("Delete failed");
      setUploadedDates((prev) => prev.filter((d) => d.date !== date));
    } catch (err) {
      console.error("Error deleting date:", err);
    }
  }

  async function handleShowReport() {
    if (!selectedProductId || !selectedMonth) return;
    setIsLoadingReport(true);
    setError(null);
    setShowReport(false);
    try {
      const params = new URLSearchParams({
        productId: selectedProductId,
        month: selectedMonth,
        includeUpsells: includeUpsells.toString(),
      });
      const response = await fetch(`/api/roas/data?${params}`);
      if (!response.ok) throw new Error((await response.json()).error || "Failed to fetch ROAS data");
      setRoasData(await response.json());
      setShowReport(true);
    } catch (err: unknown) {
      setError((err instanceof Error && err.message) || "Eroare la încărcarea datelor ROAS");
      setRoasData(null);
    } finally {
      setIsLoadingReport(false);
    }
  }

  useEffect(() => {
    if (uploadResult) {
      const timer = setTimeout(() => setUploadResult(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [uploadResult]);

  const hasAutoLoaded = useRef(false);
  useEffect(() => {
    if (activeTab === "report" && selectedMonth && !hasAutoLoaded.current && !isLoadingProducts) {
      hasAutoLoaded.current = true;
      handleShowReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedMonth, isLoadingProducts]);

  const daysInMonth = getDaysInMonth(selectedMonth);
  const firstDayOfWeek = getFirstDayOfWeek(selectedMonth);
  const uploadedDatesSet = new Set(uploadedDates.map((d) => d.date));
  const uploadedDatesMap = new Map(uploadedDates.map((d) => [d.date, d]));
  const calendarRoasMap = new Map(calendarRoasData.map((d) => [d.date, d]));

  const monthLabel = availableMonths.find((m) => m.value === selectedMonth)?.label;
  const calTotals = (() => {
    const totalSpend = calendarRoasData.reduce((sum, d) => sum + d.adSpend, 0);
    const totalOrders = calendarRoasData.reduce((sum, d) => sum + d.orders, 0);
    const totalRevenue = calendarRoasData.reduce((sum, d) => sum + d.revenue, 0);
    return { totalSpend, totalOrders, totalRevenue, monthRoas: totalSpend > 0 ? totalRevenue / totalSpend : null };
  })();

  const emptyCard = (icon: React.ReactNode, title: string, text: string) => (
    <UiCard className="p-10 text-center">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-ui-raised text-ui-t3" aria-hidden="true">{icon}</div>
      <h3 className="mb-1 text-[15px] font-bold text-ui-t1">{title}</h3>
      <p className="text-sm text-ui-t3">{text}</p>
    </UiCard>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-[22px] font-bold text-ui-t1">Calculator ROAS</h1>
        <p className="mt-0.5 text-sm text-ui-t3">Urmărește rentabilitatea reală a cheltuielilor publicitare</p>
      </div>

      <UiSegmented<TabType>
        label="Secțiune"
        value={activeTab}
        onChange={(tab) => {
          setActiveTab(tab);
          if (tab === "upload" && selectedProductId === "all") setSelectedProductId("");
          if (tab === "report" && !selectedProductId) setSelectedProductId("all");
        }}
        options={[{ value: "upload", label: "Încarcă" }, { value: "report", label: "Raport" }]}
      />

      {/* Filters */}
      <UiCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-end gap-4">
          <UiField label="Produs" className="min-w-[200px] flex-1">
            <UiSelect
              value={selectedProductId}
              onChange={(e) => { setSelectedProductId(e.target.value); setShowReport(false); }}
              disabled={isLoadingProducts}
            >
              {activeTab === "upload" ? <option value="">Selectează produsul</option> : <option value="all">Toate produsele</option>}
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} {product.sku ? `(${product.sku})` : ""}
                </option>
              ))}
            </UiSelect>
          </UiField>

          <UiField label="Lună" className="min-w-[180px]">
            <UiSelect value={selectedMonth} onChange={(e) => { setSelectedMonth(e.target.value); setShowReport(false); }}>
              {availableMonths.map((month) => (
                <option key={month.value} value={month.value}>{month.label}</option>
              ))}
            </UiSelect>
          </UiField>

          {activeTab === "upload" && (
            <>
              <input type="file" ref={fileInputRef} accept=".csv" onChange={handleFileUpload} className="hidden" disabled={!selectedProductId || isUploading} />
              <UiButton variant="primary" size="lg" className="sm:!h-[42px]" onClick={() => fileInputRef.current?.click()} disabled={!selectedProductId || isUploading}>
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Se încarcă...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Încarcă CSV
                  </>
                )}
              </UiButton>
            </>
          )}

          {activeTab === "report" && (
            <>
              <UiSwitch checked={includeUpsells} onChange={setIncludeUpsells}>Include upsell-uri</UiSwitch>
              <UiButton variant="primary" size="lg" className="sm:!h-[42px]" onClick={handleShowReport} disabled={!selectedProductId || isLoadingReport}>
                {isLoadingReport ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Se încarcă...
                  </>
                ) : "Generează Raport"}
              </UiButton>
            </>
          )}
        </div>

        {uploadResult && (
          <UiBanner tone={uploadResult.success ? "success" : "error"} className="mt-4">{uploadResult.message}</UiBanner>
        )}
      </UiCard>

      {error && <UiBanner tone="error">{error}</UiBanner>}

      {/* Upload tab */}
      {activeTab === "upload" && !selectedProductId &&
        emptyCard(<Package className="h-6 w-6" />, "Selectează un produs", "Alege un produs din meniu pentru a încărca date publicitare.")}

      {activeTab === "upload" && selectedProductId && (
        <UiCard className="p-4 sm:p-6">
          <h2 className="mb-5 text-[15px] font-bold text-ui-t1">Date publicitare — {monthLabel}</h2>

          {isLoadingDates ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-ui-accent" aria-label="Se încarcă" />
            </div>
          ) : (
            <>
              <div className="mb-6 overflow-x-auto">
                <div className="min-w-[560px]">
                  <div className="mb-2 grid grid-cols-7 gap-1">
                    {["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"].map((day) => (
                      <div key={day} className="py-1 text-center text-xs font-semibold text-ui-t3">{day}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-2">
                    {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                      <div key={`empty-${i}`} className="min-h-[100px]" />
                    ))}
                    {Array.from({ length: daysInMonth }).map((_, i) => {
                      const day = i + 1;
                      const dateStr = `${selectedMonth}-${String(day).padStart(2, "0")}`;
                      const hasData = uploadedDatesSet.has(dateStr);
                      const dateData = uploadedDatesMap.get(dateStr);
                      const roasRow = calendarRoasMap.get(dateStr);
                      const cell = getCalendarCell(hasData, roasRow ? roasRow.roas : null);

                      return (
                        <div
                          key={day}
                          onClick={() => handleDayClick(day)}
                          className={`group relative flex min-h-[100px] cursor-pointer flex-col items-center justify-between rounded-xl border px-1 py-2 transition hover:ring-2 hover:ring-ui-accent/40 ${cell}`}
                          title="Clic pentru editare"
                        >
                          <span className="text-sm font-bold text-ui-t1">{day}</span>

                          {hasData && roasRow ? (
                            <>
                              <div className="flex flex-col items-center text-[9px] leading-tight text-ui-t3">
                                <span>Chelt: <span className="text-ui-t2">{Math.round(roasRow.adSpend)}</span></span>
                                <span>Ven: <span className="text-ui-t2">{Math.round(roasRow.revenue).toLocaleString("ro-RO")}</span></span>
                                <span>Cmd: <span className="text-ui-t2">{roasRow.orders}</span></span>
                                {roasRow.orders > 0 && <span>CPA: <span className="text-ui-t2">{Math.round(roasRow.adSpend / roasRow.orders)} lei</span></span>}
                              </div>
                              <div className="flex flex-col items-center gap-0.5">
                                <span className={`text-base font-bold ${getRoasColor(roasRow.roas)}`}>{formatRoas(roasRow.roas)}</span>
                                <Badge roas={roasRow.roas} small />
                              </div>
                            </>
                          ) : hasData && dateData ? (
                            <>
                              <div className="flex flex-col items-center text-[9px] text-ui-t3">
                                <span>Chelt: <span className="text-ui-t2">{Math.round(dateData.amountSpent)}</span></span>
                                <span>Fără comenzi</span>
                              </div>
                              <span className="text-sm text-ui-t3">-</span>
                            </>
                          ) : (
                            <>
                              <span className="text-[9px] text-ui-t3 opacity-0 transition-opacity group-hover:opacity-100">+ Adaugă</span>
                              <span className="text-sm text-ui-line2">-</span>
                            </>
                          )}

                          {hasData && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleDeleteDate(dateStr); }}
                              className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ui-danger text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                              title="Șterge"
                              aria-label={`Șterge datele din ${day}`}
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Legend */}
              <div className="mb-5 flex flex-wrap gap-4 text-[11px]">
                {[
                  { cls: "bg-ui-red-bg border-ui-red-fg/50", label: "POOR (<2.5)" },
                  { cls: "bg-ui-orange-bg border-ui-orange-fg/50", label: "MODERATE (2.5–3.5)" },
                  { cls: "bg-ui-green-bg border-ui-green-fg/50", label: "TARGET (3.5–5)" },
                  { cls: "bg-ui-amber-bg border-ui-amber-fg/50", label: "MONSTER (>5)" },
                  { cls: "bg-ui-raised border-ui-line2", label: "Fără comenzi" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-1.5">
                    <span className={`h-3 w-3 rounded border ${item.cls}`} />
                    <span className="text-ui-t3">{item.label}</span>
                  </div>
                ))}
              </div>

              {/* Summary */}
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-ui-line bg-ui-bg p-4 md:grid-cols-5">
                <div>
                  <span className="mb-1 block text-xs text-ui-t3">Zile cu date</span>
                  <span className="font-semibold text-ui-t1">{uploadedDates.length} / {daysInMonth}</span>
                </div>
                <div>
                  <span className="mb-1 block text-xs text-ui-t3">Chelt. totale</span>
                  <span className="font-semibold text-ui-t1">{formatCurrency(uploadedDates.reduce((sum, d) => sum + d.amountSpent, 0))}</span>
                </div>
                <div>
                  <span className="mb-1 block text-xs text-ui-t3">Venituri totale</span>
                  <span className="font-semibold text-ui-t1">
                    {isLoadingCalendarRoas ? <span className="text-ui-t3">Se încarcă...</span> : formatCurrency(calTotals.totalRevenue)}
                  </span>
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1">
                    <span className="text-xs text-ui-t3">CPA mediu</span>
                    <span
                      className="cursor-default text-ui-t3"
                      title="Cost Per Achiziție — calculat pe toate comenzile intrate (exclusiv anulate și testing). Comenzile pending sunt incluse, deci CPA-ul real după confirmare poate fi ușor mai mare."
                    >
                      <Info className="h-3 w-3" aria-label="Informații CPA mediu" />
                    </span>
                  </div>
                  {isLoadingCalendarRoas ? (
                    <span className="font-semibold text-ui-t3">Se încarcă...</span>
                  ) : calTotals.totalOrders === 0 ? (
                    <span className="font-semibold text-ui-t3">-</span>
                  ) : (
                    <span className="text-lg font-bold text-ui-t1">{Math.round(calTotals.totalSpend / calTotals.totalOrders)} lei</span>
                  )}
                </div>
                <div>
                  <span className="mb-1 block text-xs text-ui-t3">ROAS lunar</span>
                  {isLoadingCalendarRoas ? (
                    <span className="font-semibold text-ui-t3">Se încarcă...</span>
                  ) : (
                    <span className={`text-lg font-bold ${getRoasColor(calTotals.monthRoas)}`}>{formatRoas(calTotals.monthRoas)}</span>
                  )}
                </div>
              </div>

              {uploadedDates.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 text-[15px] font-bold text-ui-t1">Date detaliate</h3>
                  <div className="max-h-64 overflow-auto rounded-xl border border-ui-line">
                    <table className="w-full min-w-[520px]">
                      <thead className="sticky top-0 bg-ui-raised">
                        <tr>
                          <th className={`${th} text-left`}>Data</th>
                          <th className={`${th} text-right`}>Chelt. pub.</th>
                          <th className={`${th} text-right`}>Achiziții Meta</th>
                          <th className={`${th} text-right`}>Valoare Meta</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ui-line">
                        {uploadedDates.map((row) => (
                          <tr key={row.date}>
                            <td className={`${td} text-ui-t1`}>{formatFullDate(row.date)}</td>
                            <td className={`${td} text-right`}>{formatCurrency(row.amountSpent)}</td>
                            <td className={`${td} text-right`}>{row.metaPurchases}</td>
                            <td className={`${td} text-right`}>{formatCurrency(row.metaPurchaseValue)}</td>
                            <td className={`${td} text-right`}>
                              <button type="button" onClick={() => handleDeleteDate(row.date)} className="text-xs font-semibold text-ui-red-fg hover:underline">Șterge</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {uploadedDates.length === 0 && (
                <div className="mt-4 py-8 text-center">
                  <p className="text-sm text-ui-t3">Nicio dată publiciatară încărcată pentru această lună.</p>
                  <p className="mt-1 text-xs text-ui-t3">Încarcă un CSV Meta Ads pentru a începe.</p>
                </div>
              )}
            </>
          )}
        </UiCard>
      )}

      {/* Report tab */}
      {activeTab === "report" && (
        <>
          {!showReport && !isLoadingReport &&
            emptyCard(<BarChart3 className="h-6 w-6" />, "Selectează filtrele și apasă „Generează Raport\"", "Alege un produs și o lună, apoi generează raportul ROAS.")}

          {isLoadingReport && (
            <UiCard className="p-10 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-ui-accent" aria-hidden="true" />
              <p className="mt-3 text-sm text-ui-t3">Se încarcă datele ROAS...</p>
            </UiCard>
          )}

          {showReport && roasData && roasData.data.length === 0 &&
            emptyCard(<BarChart3 className="h-6 w-6" />, "Nicio cheltuială publicitară", "Mergi la tab-ul „Încarcă\" pentru a importa date Meta Ads pentru această lună.")}

          {showReport && roasData && roasData.data.length > 0 && (
            <>
              {roasData.product.id === "all" && roasData.byProduct && roasData.byProduct.length > 0 && (() => {
                const barScale = Math.max(5, ...roasData.byProduct.map((p) => p.roas));
                return (
                  <UiCard className="p-4 sm:p-5">
                    <h3 className="mb-3 text-[15px] font-bold text-ui-t1">ROAS pe produs</h3>
                    <div className="space-y-3">
                      {roasData.byProduct.map((p) => (
                        <div key={p.id} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
                          <span className="truncate text-sm font-semibold text-ui-t1" title={p.name}>{p.name}</span>
                          <div className="h-5 overflow-hidden rounded bg-ui-raised">
                            <div className={`h-full rounded ${getRoasBarColor(p.roas)}`} style={{ width: `${Math.max((p.roas / barScale) * 100, 2)}%` }} />
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-ui-t3 sm:justify-end">
                            <span className={`text-base font-bold ${getRoasColor(p.roas)}`}>{formatRoas(p.roas)}</span>
                            <Badge roas={p.roas} />
                            <span>Chelt. {formatCurrency(p.adSpend)}</span>
                            <span>Venit {formatCurrency(p.revenue)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </UiCard>
                );
              })()}

              <UiCard className="overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="bg-ui-raised">
                    <tr>
                      <th className={`${th} text-left`}>Data</th>
                      <th className={`${th} text-right`}>Chelt. pub.</th>
                      <th className={`${th} text-right`}>Venituri</th>
                      <th className={`${th} text-right`}>Medie coș</th>
                      <th className={`${th} text-center`}>ROAS</th>
                      <th className={`${th} text-right`}>Comenzi</th>
                      <th className={`${th} text-right`}>CPA</th>
                      <th className={`${th} text-right`}>Produse</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ui-line">
                    {roasData.data.map((row) => {
                      const ordersDiff = row.orders - row.metaPurchases;
                      return (
                        <tr key={row.date} className={getRoasRowClass(row.roas)}>
                          <td className={`${td} font-semibold text-ui-t1`}>{formatDate(row.date)}</td>
                          <td className={`${td} text-right`}>{formatCurrency(row.adSpend)}</td>
                          <td className={`${td} text-right font-semibold text-ui-t1`}>{formatCurrency(row.revenue)}</td>
                          <td className={`${td} text-right`}>{formatCurrency(row.avgOrderValue)}</td>
                          <td className={`${td} text-center`}>
                            <div className="flex items-center justify-center gap-2">
                              <span className={`font-bold ${getRoasColor(row.roas)}`}>{formatRoas(row.roas)}</span>
                              <Badge roas={row.roas} />
                            </div>
                          </td>
                          <td className={`${td} text-right`}>
                            <span className="font-semibold text-ui-t1">{row.orders}</span>
                            {row.metaPurchases > 0 && (
                              <span className="ml-1 text-xs text-ui-t3">
                                (vs {row.metaPurchases}{" "}
                                <span className={ordersDiff >= 0 ? "text-ui-green-fg" : "text-ui-red-fg"}>{ordersDiff >= 0 ? "+" : ""}{ordersDiff}</span>)
                              </span>
                            )}
                          </td>
                          <td className={`${td} text-right`}>
                            {row.orders > 0 ? `${Math.round(row.adSpend / row.orders)} lei` : <span className="text-ui-t3">-</span>}
                          </td>
                          <td className={`${td} text-right`}>{row.productsSold}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-ui-line2 bg-ui-raised">
                    {/* Averages of the month: per day over the days in the table, plus order value, ROAS and CPA */}
                    {(() => {
                      const days = roasData.data.length;
                      const perDay = (value: number) => (days > 0 ? value / days : 0);
                      const perDayCount = (value: number) => (days > 0 ? perDay(value).toLocaleString("ro-RO", { maximumFractionDigits: 1 }) : "-");
                      return (
                        <tr>
                          <td className={`${td} font-bold text-ui-t1`} title={`Medie pe zi, din ${days} zile`}>MEDII</td>
                          <td className={`${td} text-right font-bold text-ui-t1`}>{days > 0 ? formatCurrency(perDay(roasData.totals.adSpend)) : "-"}</td>
                          <td className={`${td} text-right font-bold text-ui-t1`}>{days > 0 ? formatCurrency(perDay(roasData.totals.revenue)) : "-"}</td>
                          <td className={`${td} text-right font-bold text-ui-t1`}>{formatCurrency(roasData.totals.avgOrderValue)}</td>
                          <td className={`${td} text-center`}>
                            <div className="flex items-center justify-center gap-2">
                              <span className={`font-bold ${getRoasColor(roasData.totals.roas)}`}>{formatRoas(roasData.totals.roas)}</span>
                              <Badge roas={roasData.totals.roas} />
                            </div>
                          </td>
                          <td className={`${td} text-right font-bold text-ui-t1`}>{perDayCount(roasData.totals.orders)}</td>
                          <td className={`${td} text-right font-bold text-ui-t1`}>
                            {roasData.totals.orders > 0 ? `${Math.round(roasData.totals.adSpend / roasData.totals.orders)} lei` : "-"}
                          </td>
                          <td className={`${td} text-right font-bold text-ui-t1`}>{perDayCount(roasData.totals.productsSold)}</td>
                        </tr>
                      );
                    })()}
                    {/* Totals of the month: sums only */}
                    <tr className="border-t border-ui-line">
                      <td className={`${td} font-bold text-ui-t1`}>TOTAL</td>
                      <td className={`${td} text-right font-bold text-ui-t1`}>{formatCurrency(roasData.totals.adSpend)}</td>
                      <td className={`${td} text-right font-bold text-ui-t1`}>{formatCurrency(roasData.totals.revenue)}</td>
                      <td />
                      <td />
                      <td className={`${td} text-right`}>
                        <span className="font-bold text-ui-t1">{roasData.totals.orders}</span>
                        {roasData.totals.metaPurchases > 0 && (
                          <span className="ml-1 text-xs text-ui-t3">
                            (vs {roasData.totals.metaPurchases}{" "}
                            <span className={roasData.totals.orders - roasData.totals.metaPurchases >= 0 ? "text-ui-green-fg" : "text-ui-red-fg"}>
                              {roasData.totals.orders - roasData.totals.metaPurchases >= 0 ? "+" : ""}
                              {roasData.totals.orders - roasData.totals.metaPurchases}
                            </span>)
                          </span>
                        )}
                      </td>
                      <td />
                      <td className={`${td} text-right font-bold text-ui-t1`}>{roasData.totals.productsSold}</td>
                    </tr>
                  </tfoot>
                </table>
              </UiCard>

              <UiCard className="p-4 sm:p-5">
                <h3 className="mb-3 text-[15px] font-bold text-ui-t1">Legendă ROAS</h3>
                <div className="flex flex-wrap gap-4 text-xs">
                  {[
                    { cls: "bg-ui-danger", label: "< 2.5 — Slab" },
                    { cls: "bg-ui-orange-fg", label: "2.5–3.5 — Moderat" },
                    { cls: "bg-ui-ok", label: "3.5–5 — Bun (Target)" },
                    { cls: "bg-ui-amber-fg", label: "> 5 — Excepțional" },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center gap-2">
                      <span className={`h-3 w-3 rounded ${item.cls}`} />
                      <span className="text-ui-t3">{item.label}</span>
                    </div>
                  ))}
                </div>
              </UiCard>
            </>
          )}
        </>
      )}

      {/* Manual entry */}
      {manualEntryModal && (
        <UiModal
          title={`${manualEntryModal.existingData ? "Editează" : "Adaugă"} cheltuieli`}
          subtitle={formatFullDate(manualEntryModal.date)}
          size="md"
          onClose={() => setManualEntryModal(null)}
          busy={isSavingManual}
          footer={
            <>
              <UiButton size="lg" className="sm:!h-[38px]" onClick={() => setManualEntryModal(null)} disabled={isSavingManual}>Anulează</UiButton>
              <UiButton variant="primary" size="lg" className="sm:!h-[38px]" onClick={handleSaveManualEntry} disabled={isSavingManual || !manualEntryModal.amountSpent}>
                {isSavingManual ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Se salvează...
                  </>
                ) : "Salvează"}
              </UiButton>
            </>
          }
        >
          <UiField label="Sumă cheltuită (RON)" hint={manualEntryModal.existingData ? `Actual: ${formatCurrency(manualEntryModal.existingData.amountSpent)}` : undefined}>
            <UiInput
              type="number"
              step="0.01"
              min="0"
              value={manualEntryModal.amountSpent}
              onChange={(e) => setManualEntryModal({ ...manualEntryModal, amountSpent: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveManualEntry();
              }}
              autoFocus
              placeholder="0.00"
              className="!h-12 text-lg"
            />
          </UiField>
        </UiModal>
      )}
    </div>
  );
}
