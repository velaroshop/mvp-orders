"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { EllipsisVertical, Filter, RefreshCw, Search } from "lucide-react";
import type { PartialOrder, PartialOrderStatus } from "@/lib/types";
import ConfirmPartialOrderModal, { type ConfirmPartialData } from "../components/ConfirmPartialOrderModal";
import { PartialConversionCardNew, PartialStatsCardNew } from "./PartialCardsNew";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiToast from "@/components/ui-new/Toast";
import { displayPhone } from "@/lib/display-phone";

const STATUS_TONE: Record<string, UiTone> = {
  pending: "blue",
  accepted: "green",
  refused: "red",
  unanswered: "orange",
  call_later: "purple",
  duplicate: "amber",
};

function partialStatusLabel(status: string) {
  const labels: Record<string, string> = {
    pending: "În așteptare",
    accepted: "Acceptat",
    refused: "Refuzat",
    unanswered: "Fără răspuns",
    call_later: "Sună mai târziu",
    duplicate: "Duplicat",
  };
  return labels[status] || status;
}

const STATUS_OPTIONS = [
  { value: "pending", label: "În așteptare", dot: "bg-ui-blue-fg" },
  { value: "accepted", label: "Acceptat", dot: "bg-ui-green-fg" },
  { value: "refused", label: "Refuzat", dot: "bg-ui-red-fg" },
  { value: "unanswered", label: "Fără răspuns", dot: "bg-ui-orange-fg" },
  { value: "call_later", label: "Sună mai târziu", dot: "bg-ui-purple-fg" },
  { value: "duplicate", label: "Duplicat", dot: "bg-ui-amber-fg" },
];

const MENU_ITEMS: { status: PartialOrderStatus; label: string }[] = [
  { status: "call_later", label: "Sună mai târziu" },
  { status: "refused", label: "Refuză" },
  { status: "unanswered", label: "Fără răspuns" },
  { status: "duplicate", label: "Duplicat" },
];

const th = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-ui-t3 text-left";
const td = "px-4 py-3.5 align-top text-sm text-ui-t2";

export default function PartialsNew() {
  const { data: session } = useSession();
  const userRole = (session?.user as { activeRole?: string } | undefined)?.activeRole;
  const isOwner = userRole === "owner";

  const [partialOrders, setPartialOrders] = useState<PartialOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, openUp: false });
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPartial, setSelectedPartial] = useState<PartialOrder | null>(null);
  const [toast, setToast] = useState<{ isOpen: boolean; message: string }>({ isOpen: false, message: "" });
  const closeToast = useCallback(() => setToast((t) => ({ ...t, isOpen: false })), []);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const partialsPerPage = 25;

  // Status filter state
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchDateRange, setSearchDateRange] = useState<number | "all">(30);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchPartialOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, selectedStatuses, debouncedSearch]);

  // Close status dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest(".status-filter-dropdown")) {
        setIsStatusDropdownOpen(false);
      }
    }
    if (isStatusDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isStatusDropdownOpen]);

  // silent: refresh the rows in place after an action, without replacing the page with the loading skeleton (keeps the scroll position)
  async function fetchPartialOrders(silent = false) {
    try {
      if (debouncedSearch && !silent) setIsSearching(true);
      if (!silent) setIsLoading(true);
      const offset = (currentPage - 1) * partialsPerPage;
      const params = new URLSearchParams({
        limit: partialsPerPage.toString(),
        offset: offset.toString(),
      });
      if (selectedStatuses.length > 0) {
        params.append("statuses", selectedStatuses.join(","));
      }
      if (debouncedSearch.trim()) {
        params.append("q", debouncedSearch.trim());
        if (searchDateRange !== "all") {
          params.append("dateRange", searchDateRange.toString());
        }
      }
      const response = await fetch(`/api/partial-orders/list?${params}`);
      if (!response.ok) throw new Error("Failed to fetch partial orders");
      const data = await response.json();
      setPartialOrders(data.partialOrders || []);
      setTotalCount(data.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  }

  function formatFullDateTime(dateString: string) {
    return new Date(dateString).toLocaleString("ro-RO", {
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  }

  function formatRelativeTime(dateString: string) {
    const diffInMs = new Date().getTime() - new Date(dateString).getTime();
    const m = Math.floor(diffInMs / 60000);
    const h = Math.floor(diffInMs / 3600000);
    const d = Math.floor(diffInMs / 86400000);
    if (m < 60) return `${m} min ago`;
    if (h < 24) return `${h}h ago`;
    return `${d}d ago`;
  }

  function isPartialTooNew(createdAt: string): boolean {
    return (new Date().getTime() - new Date(createdAt).getTime()) / 60000 < 10;
  }

  function getMinutesUntilConfirmable(createdAt: string): number {
    return Math.max(0, Math.ceil(10 - (new Date().getTime() - new Date(createdAt).getTime()) / 60000));
  }

  function formatPrice(price?: number) {
    if (!price) return "—";
    return `${price.toFixed(2)} RON`;
  }

  function toggleStatus(status: string) {
    setSelectedStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
    setCurrentPage(1);
  }

  function clearStatusFilters() {
    setSelectedStatuses([]);
    setCurrentPage(1);
  }

  function handleConfirm(partialId: string) {
    const partial = partialOrders.find((p) => p.id === partialId);
    if (partial) {
      setSelectedPartial(partial);
      setIsModalOpen(true);
    }
  }

  async function handleModalConfirm(data: ConfirmPartialData) {
    if (!selectedPartial) return;
    try {
      setConfirmingId(selectedPartial.id);
      const response = await fetch(`/api/partial-orders/${selectedPartial.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const responseData = await response.json();
        throw new Error(responseData.error || "Failed to confirm partial order");
      }
      setIsModalOpen(false);
      setSelectedPartial(null);
      await fetchPartialOrders(true);
    } catch (err) {
      setToast({ isOpen: true, message: err instanceof Error ? err.message : "Failed to confirm partial order" });
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleStatusChange(partialId: string, newStatus: PartialOrderStatus): Promise<boolean> {
    try {
      const response = await fetch(`/api/partial-orders/${partialId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to update status");
      }
      await fetchPartialOrders(true);
      setOpenDropdown(null);
      return true;
    } catch (err) {
      setToast({ isOpen: true, message: err instanceof Error ? err.message : "Failed to update status" });
      return false;
    }
  }

  async function handleModalStatusChange(newStatus: PartialOrderStatus) {
    if (!selectedPartial) return;
    const ok = await handleStatusChange(selectedPartial.id, newStatus);
    if (ok) {
      setIsModalOpen(false);
      setSelectedPartial(null);
    }
  }

  const header = (subtitle: string, withReload: boolean) => (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-[22px] font-bold text-ui-t1">Comenzi Parțiale</h1>
        <p className="mt-0.5 text-sm text-ui-t3">{subtitle}</p>
      </div>
      {withReload && (
        <UiButton size="sm" onClick={() => fetchPartialOrders()} disabled={isLoading} className="shrink-0">
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} aria-hidden="true" />
          Reîncarcă
        </UiButton>
      )}
    </div>
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        {header("Se încarcă...", false)}
        <UiCard className="p-6 text-center">
          <p className="text-sm text-ui-t3">Se încarcă comenzile parțiale...</p>
        </UiCard>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        <h1 className="text-[22px] font-bold text-ui-t1">Comenzi Parțiale</h1>
        <UiBanner tone="error">{error}</UiBanner>
      </div>
    );
  }

  const totalPages = Math.ceil(totalCount / partialsPerPage);

  const confirmButton = (partial: PartialOrder) =>
    isPartialTooNew(partial.createdAt) ? (
      <UiButton
        size="sm"
        disabled
        title={`Clientul probabil completează formularul. Mai așteaptă ${getMinutesUntilConfirmable(partial.createdAt)} min.`}
        className="!bg-ui-orange-bg !text-ui-orange-fg"
      >
        ⏳ {getMinutesUntilConfirmable(partial.createdAt)}m
      </UiButton>
    ) : (
      <UiButton
        size="sm"
        variant="primary"
        onClick={() => handleConfirm(partial.id)}
        disabled={confirmingId === partial.id}
        title="Confirmă — au trecut 10 minute de la creare"
      >
        {confirmingId === partial.id ? "..." : "Confirmă"}
      </UiButton>
    );

  const actionsMenu = (partial: PartialOrder) => (
    <div className="relative">
      <button
        type="button"
        aria-label="Mai multe acțiuni"
        aria-haspopup="menu"
        aria-expanded={openDropdown === partial.id}
        onClick={(e) => {
          if (openDropdown === partial.id) {
            setOpenDropdown(null);
          } else {
            const rect = e.currentTarget.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const openUp = spaceBelow < 250;
            setDropdownPos({
              top: openUp ? rect.top : rect.bottom + 4,
              left: rect.right - 176,
              openUp,
            });
            setOpenDropdown(partial.id);
          }
        }}
        className="grid h-8 w-8 place-items-center rounded-lg text-ui-t3 transition-colors hover:bg-ui-raised hover:text-ui-t1"
      >
        <EllipsisVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      {openDropdown === partial.id && (
        <div
          role="menu"
          style={{
            position: "fixed",
            top: dropdownPos.openUp ? undefined : dropdownPos.top,
            bottom: dropdownPos.openUp ? window.innerHeight - dropdownPos.top + 4 : undefined,
            left: Math.max(4, dropdownPos.left),
          }}
          className="z-50 w-44 rounded-xl border border-ui-line bg-ui-surface py-1 shadow-ui"
        >
          {MENU_ITEMS.map((item) => (
            <button
              key={item.status}
              role="menuitem"
              onClick={() => handleStatusChange(partial.id, item.status)}
              className="w-full px-3 py-2 text-left text-xs text-ui-t1 transition-colors hover:bg-ui-raised"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const addressLine = (label: string, value?: string) => (
    <div>
      <span className="text-ui-t3">{label}:</span>{" "}
      <span className={value ? "text-ui-t2" : "text-ui-red-fg"}>{value || "?"}</span>
    </div>
  );

  const phoneLink = (partial: PartialOrder) =>
    partial.phone ? (
      <a href={`/admin/customers?phone=${partial.phone}`} className="text-sm text-ui-accent-fg hover:underline">
        {displayPhone(partial.phone)}
      </a>
    ) : (
      <span className="text-xs text-ui-t3">—</span>
    );

  return (
    <div className="mx-auto max-w-7xl space-y-5 overflow-x-hidden">
      {header(`${totalCount} total${selectedStatuses.length > 0 ? ` · ${partialOrders.length} filtrate` : ""}`, true)}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <PartialStatsCardNew />
        <PartialConversionCardNew isOwner={isOwner} />
      </div>

      {/* Search & Filters */}
      <UiCard className="p-4">
        <div className="flex flex-wrap gap-2">
          <div className="relative w-full min-w-0 flex-1 sm:w-auto">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
            <UiInput
              type="text"
              placeholder="Caută telefon, nume, județ, localitate, adresă..."
              aria-label="Caută parțiale"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
            {isSearching && (
              <span className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-ui-accent border-t-transparent" aria-hidden="true" />
            )}
          </div>

          {/* Date range — shown only when searching */}
          {searchQuery && (
            <UiSelect
              aria-label="Perioadă căutare"
              value={searchDateRange}
              onChange={(e) => {
                setSearchDateRange(e.target.value === "all" ? "all" : parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="w-auto"
            >
              <option value={7}>Ultimele 7 zile</option>
              <option value={30}>Ultimele 30 zile</option>
              <option value={90}>Ultimele 90 zile</option>
              <option value="all">Tot istoricul</option>
            </UiSelect>
          )}

          {/* Status filter */}
          <div className="status-filter-dropdown relative">
            <UiButton
              className="h-[42px]"
              aria-haspopup="true"
              aria-expanded={isStatusDropdownOpen}
              onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
            >
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Status
              {selectedStatuses.length > 0 && (
                <span className="rounded-full bg-ui-accent px-1.5 py-0.5 text-[10px] leading-none text-white">{selectedStatuses.length}</span>
              )}
            </UiButton>

            {isStatusDropdownOpen && (
              <UiCard className="absolute left-0 z-50 mt-1.5 w-56 p-2 shadow-ui">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-ui-t2">Filtrează după status</span>
                  {selectedStatuses.length > 0 && (
                    <button onClick={clearStatusFilters} className="text-[11px] text-ui-accent-fg hover:underline">
                      Șterge tot
                    </button>
                  )}
                </div>
                <div className="space-y-0.5">
                  {STATUS_OPTIONS.map((s) => (
                    <label key={s.value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ui-raised">
                      <input
                        type="checkbox"
                        checked={selectedStatuses.includes(s.value)}
                        onChange={() => toggleStatus(s.value)}
                        className="h-3.5 w-3.5 accent-ui-accent"
                      />
                      <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.dot}`} />
                      <span className="text-xs text-ui-t1">{s.label}</span>
                    </label>
                  ))}
                </div>
              </UiCard>
            )}
          </div>
        </div>
      </UiCard>

      {/* Table / Empty state */}
      {partialOrders.length === 0 ? (
        <UiCard className="p-8 text-center">
          <p className="text-sm text-ui-t3">
            {debouncedSearch
              ? `Nicio comandă parțială pentru "${debouncedSearch}"${searchDateRange !== "all" ? ` în ultimele ${searchDateRange} zile` : ""}.`
              : "Nicio comandă parțială găsită."}
          </p>
          {debouncedSearch && (
            <button
              onClick={() => { setSearchQuery(""); setSearchDateRange(30); }}
              className="mt-3 text-xs text-ui-accent-fg hover:underline"
            >
              Șterge căutarea
            </button>
          )}
        </UiCard>
      ) : (
        <>
          {/* Desktop table */}
          <UiCard className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead className="bg-ui-raised">
                  <tr>
                    <th className={th}>Client</th>
                    <th className={th}>Produs</th>
                    <th className={th}>Valoare</th>
                    <th className={th}>Landing Page</th>
                    <th className={th}>Adresă</th>
                    <th className={th}>Data</th>
                    <th className={th}>Status</th>
                    <th className={`${th} text-right`}>Acțiuni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-line">
                  {partialOrders.map((partial) => (
                    <tr key={partial.id} className="hover:bg-ui-raised/50">
                      <td className={td}>
                        <div className="text-sm font-medium text-ui-t1">{partial.fullName || "—"}</div>
                        {phoneLink(partial)}
                        <div className="mt-0.5 text-[11px] text-ui-t3">#{partial.partialNumber || "—"}</div>
                      </td>
                      <td className={td}>
                        <div className="text-sm font-medium text-ui-t1">{partial.productName || "—"}</div>
                        {partial.productSku && <div className="text-xs font-medium text-ui-orange-fg">{partial.productSku}</div>}
                        <div className="text-xs text-ui-t3">Qty: {partial.productQuantity || "—"}</div>
                      </td>
                      <td className={td}>
                        <div className="text-sm font-medium text-ui-t1">{formatPrice(partial.total)}</div>
                        <div className="text-xs text-ui-t3">{formatPrice(partial.subtotal)} + {formatPrice(partial.shippingCost)}</div>
                        {partial.upsells && partial.upsells.length > 0 && (
                          <div className="mt-0.5 text-xs font-medium text-ui-green-fg">
                            +{partial.upsells.length} upsell{partial.upsells.length > 1 ? "s" : ""}
                          </div>
                        )}
                      </td>
                      <td className={td}>
                        <div className="text-xs text-ui-blue-fg">{partial.storeUrl || "—"}</div>
                      </td>
                      <td className={td}>
                        <div className="space-y-0.5 text-xs">
                          {addressLine("J", partial.county)}
                          {addressLine("L", partial.city)}
                          {addressLine("S", partial.address)}
                        </div>
                      </td>
                      <td className={td}>
                        <div className="text-sm text-ui-t2">{formatFullDateTime(partial.createdAt)}</div>
                        <div className="mt-0.5 text-xs text-ui-t3">{formatRelativeTime(partial.createdAt)}</div>
                        <div className="mt-0.5 text-xs text-ui-t3">{partial.completionPercentage}% completat</div>
                      </td>
                      <td className={td}>
                        <UiBadge tone={STATUS_TONE[partial.status] ?? "gray"}>{partialStatusLabel(partial.status)}</UiBadge>
                      </td>
                      <td className={`${td} text-right`}>
                        <div className="flex flex-col items-end gap-1">
                          {confirmButton(partial)}
                          {actionsMenu(partial)}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </UiCard>

          {/* Phone cards */}
          <div className="space-y-3 md:hidden">
            {partialOrders.map((partial) => (
              <UiCard key={partial.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-ui-t1">{partial.fullName || "—"}</div>
                    {phoneLink(partial)}
                    <div className="text-[11px] text-ui-t3">#{partial.partialNumber || "—"}</div>
                  </div>
                  <UiBadge tone={STATUS_TONE[partial.status] ?? "gray"}>{partialStatusLabel(partial.status)}</UiBadge>
                </div>
                <div className="mt-3 text-sm">
                  <div className="font-medium text-ui-t1">{partial.productName || "—"}{partial.productSku && <span className="ml-2 text-xs text-ui-orange-fg">{partial.productSku}</span>}</div>
                  <div className="text-xs text-ui-t3">Qty: {partial.productQuantity || "—"} · {formatPrice(partial.total)}
                    {partial.upsells && partial.upsells.length > 0 && <span className="text-ui-green-fg"> · +{partial.upsells.length} upsell{partial.upsells.length > 1 ? "s" : ""}</span>}
                  </div>
                </div>
                <div className="mt-2 space-y-0.5 text-xs">
                  {addressLine("J", partial.county)}
                  {addressLine("L", partial.city)}
                  {addressLine("S", partial.address)}
                </div>
                <div className="mt-2 text-xs text-ui-t3">
                  {formatFullDateTime(partial.createdAt)} · {formatRelativeTime(partial.createdAt)} · {partial.completionPercentage}% completat
                </div>
                <div className="mt-3 flex items-center justify-end gap-2">
                  {confirmButton(partial)}
                  {actionsMenu(partial)}
                </div>
              </UiCard>
            ))}
          </div>

          {/* Pagination */}
          {totalCount > partialsPerPage && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-ui-t3">
                {(currentPage - 1) * partialsPerPage + 1}–{Math.min(currentPage * partialsPerPage, totalCount)} din {totalCount}
              </span>
              <div className="flex gap-2">
                <UiButton size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>
                  ← Anterior
                </UiButton>
                <UiButton size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages}>
                  Următor →
                </UiButton>
              </div>
            </div>
          )}
        </>
      )}

      {/* Confirm Modal: the long order-confirmation form keeps its layout and gets the new colors for now */}
      <div className="classic-skin">
        <ConfirmPartialOrderModal
          isOpen={isModalOpen}
          onClose={() => { setIsModalOpen(false); setSelectedPartial(null); }}
          onConfirm={handleModalConfirm}
          onStatusChange={handleModalStatusChange}
          onPhoneSaved={() => fetchPartialOrders(true)}
          statusLabel={selectedPartial ? partialStatusLabel(selectedPartial.status) : undefined}
          partialOrder={selectedPartial}
          isConfirming={confirmingId === selectedPartial?.id}
        />
      </div>

      <UiToast isOpen={toast.isOpen} onClose={closeToast} type="error" message={toast.message} />
    </div>
  );
}
