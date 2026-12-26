"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSession } from "next-auth/react";
import type { Order } from "@/lib/types";
import { getTrackingUrl } from "@/lib/tracking-url";
import ConfirmOrderModal from "../components/new-order-modals/ConfirmOrderModalNew";
import { HoldOrderModalNew as HoldOrderModal, OrderNoteModalNew as OrderNoteModal, CancelOrderModalNew as CancelOrderModal } from "../components/new-order-modals/NoteLinesModal";
import DuplicateOrderWarningModal from "../components/new-order-modals/DuplicateOrderWarningModalNew";
import ConfirmScheduledOrderModal from "../components/new-order-modals/ConfirmScheduledOrderModalNew";
import SyncStatusModal from "../components/new-order-modals/SyncStatusModalNew";
import CallOrderModal from "../components/CallOrderModal";
import CallHistoryModal from "../components/CallHistoryModal";
import ChangeOrderModal from "../components/new-order-modals/ChangeOrderModalNew";
import type { ChangeOrderData } from "../components/ChangeOrderModal";
import WhatsAppIcon from "../components/WhatsAppIcon";
import { type WhatsAppInfo } from "../components/WhatsAppInfoModal";
import WhatsAppInfoModal from "../components/new-order-modals/WhatsAppInfoModalNew";
import RevenueCompareCardNew from "./RevenueCompareCardNew";

import { replyHasMedia, replyMediaKinds } from "../components/WhatsAppMediaList";
import { Banknote, Check, ChevronDown, ChevronLeft, ChevronRight, FlaskConical, Image as ImageIcon, ListFilter, Mic, Package, RotateCw, Search, ShoppingCart, Trash2, TrendingUp, Truck, X, Zap } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiKpiTile from "@/components/ui-new/KpiTile";
import UiModal from "@/components/ui-new/Modal";
import OrderChip from "../components/new-order-modals/OrderChip";
import UiSegmented from "@/components/ui-new/Segmented";
import UiToast from "@/components/ui-new/Toast";
import { displayPhone } from "@/lib/display-phone";
type QuickFilter = "today" | "yesterday" | "last3days" | "wtd" | "mtd" | "all";

type UpsellLine = { price?: number; quantity?: number; type?: string };

const STATUS_TONE: Record<string, UiTone> = {
  queue: "purple",
  testing: "blue",
  confirmed: "green",
  scheduled: "cyan",
  cancelled: "gray",
  hold: "orange",
  sync_error: "red",
  pending: "amber",
};

const STATUS_LABEL: Record<string, string> = {
  queue: "Coadă",
  testing: "🧪 Testare",
  pending: "În așteptare",
  scheduled: "Programată",
  cancelled: "Anulată",
  hold: "Hold",
  sync_error: "Eroare sync",
  confirmed: "Confirmată",
};

// Order of the status legend and the colors of the stacked bar
const STATUS_ORDER = ["queue", "pending", "confirmed", "cancelled", "hold", "scheduled", "testing", "sync_error"];
const STATUS_LEGEND: Record<string, string> = {
  queue: "Coadă", pending: "În așteptare", confirmed: "Confirmată", cancelled: "Anulată", hold: "Hold", scheduled: "Programată", testing: "Testare", sync_error: "Eroare sync",
};
const STATUS_BAR: Record<string, string> = {
  queue: "bg-ui-purple-fg", pending: "bg-ui-amber-fg", confirmed: "bg-ui-green-fg", cancelled: "bg-ui-gray-fg", hold: "bg-ui-orange-fg", scheduled: "bg-ui-cyan-fg", testing: "bg-ui-blue-fg", sync_error: "bg-ui-red-fg",
};
const STATUS_FILTER_OPTIONS = [
  { value: "queue", label: "Coadă" },
  { value: "testing", label: "Testare" },
  { value: "pending", label: "În așteptare" },
  { value: "confirmed", label: "Confirmată" },
  { value: "scheduled", label: "Programată" },
  { value: "hold", label: "Hold" },
  { value: "cancelled", label: "Anulată" },
  { value: "sync_error", label: "Eroare sync" },
];

const TRACKING_TONE: Record<string, UiTone> = {
  Delivered: "green", InTransit: "blue", OnDelivery: "cyan", Returned: "red", Returning: "orange", WrongAddress: "amber", Disruptions: "red", Cancelled: "gray",
};
const TRACKING_LABEL: Record<string, string> = {
  InTransit: "În tranzit", Delivered: "Livrat", Returned: "Returnat", Returning: "În retur", OnDelivery: "La livrare", WrongAddress: "Adresă greșită", Disruptions: "Probleme", Cancelled: "Anulat",
};

// First line of the note chosen from the predefined list
const NOTE_TONE: Record<string, UiTone> = {
  OK: "green", "TRY 1": "amber", "TRY 2": "orange", "TRY 3": "red", ANULEAZA: "red", "NR. INCORECT": "red", DUPLICAT: "purple",
};

const money = (n: number) => n.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Page buttons: first, last, and the pages around the current one */
function pageNumbers(current: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total));
  const sorted = Array.from(set).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

function trafficLabel(order: Order): string {
  // Determine traffic source
  let trafficSource = "Organic";
  const fromPartial = order.source === "partial" || !!order.fromPartialId;

  // Check for paid traffic sources (priority order)
  if (order.fbclid || order.trackingData?.utm_source === "facebook") {
    trafficSource = "Facebook";
  } else if (order.gclid || order.trackingData?.utm_source === "google") {
    trafficSource = "Google";
  } else if (order.ttclid || order.trackingData?.utm_source === "tiktok") {
    trafficSource = "TikTok";
  } else if (order.trackingData?.utm_source === "thank-you") {
    trafficSource = "Thank you";
  } else if (order.trackingData?.utm_source === "reduxio-home") {
    trafficSource = "Homepage";
  } else if (order.trackingData?.utm_source) {
    trafficSource = order.trackingData.utm_source.charAt(0).toUpperCase() + order.trackingData.utm_source.slice(1);
  }

  // Add order type modifiers
  const modifiers = [];
  if (order.promotedFromTesting) modifiers.push("Testare");
  if (order.source === "partial" || order.fromPartialId) modifiers.push("Parțial");

  // A partial order saved no source before tracking was stored on partials: "Organic" would be a guess
  if (fromPartial && trafficSource === "Organic" && !order.trackingData?.utm_source && !order.landingUrl) {
    return "Parțial";
  }

  // Combine: "Facebook" or "Facebook + Partial" or "Organic + Testing"
  return modifiers.length > 0 ? `${trafficSource} + ${modifiers.join(" + ")}` : trafficSource;
}

import PullToRefresh from "@/components/ui-new/PullToRefresh";
import { staleTodayRange } from "@/lib/refresh-range";

export default function OrdersNew() {
  const { data: session } = useSession();
  const userRole = (session?.user as { activeRole?: string } | undefined)?.activeRole;
  const isSuperadmin = useMemo(() => {
    const isSuperadminOrg = (session?.user as { isSuperadminOrg?: boolean } | undefined)?.isSuperadminOrg;
    return userRole === "owner" && isSuperadminOrg === true;
  }, [session]);

  const [orders, setOrders] = useState<Order[]>([]);
  const [whatsAppInfo, setWhatsAppInfo] = useState<WhatsAppInfo | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);
  const [viewDuplicateInfo, setViewDuplicateInfo] = useState<{ count: number; days: number } | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0, openUp: false });
  const [holdOrderId, setHoldOrderId] = useState<string | null>(null);
  const [isHoldModalOpen, setIsHoldModalOpen] = useState(false);

  // Note modal state
  const [noteOrderId, setNoteOrderId] = useState<string | null>(null);
  const [noteOrderCurrentNote, setNoteOrderCurrentNote] = useState<string>("");
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);

  // Cancel modal state
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  // Duplicate detection state
  const [duplicateOrders, setDuplicateOrders] = useState<Order[]>([]);
  const [duplicateOrderDays, setDuplicateOrderDays] = useState(14);
  const [isDuplicateWarningOpen, setIsDuplicateWarningOpen] = useState(false);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);

  // Copy to clipboard state
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [totalOrders, setTotalOrders] = useState(0);
  const debounceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Status filter state
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);

  // Product filter state
  const [selectedProductSkus, setSelectedProductSkus] = useState<string[]>([]);
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [productsList, setProductsList] = useState<{ id: string; name: string; sku: string }[]>([]);

  // Tracking Details Modal state
  const [trackingModalOrder, setTrackingModalOrder] = useState<Order | null>(null);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingModalLoading, setTrackingModalLoading] = useState(false);
  const [trackingModalData, setTrackingModalData] = useState<{
    trackingStatus: string | null;
    trackingNumber: string | null;
    deliveryService: string | null;
    trackingEvents: { recordedOn: string; location: string | null; description: string | null }[] | null;
  } | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ordersPerPage = 25;

  // Finalize Queue Modal state
  const [isFinalizeModalOpen, setIsFinalizeModalOpen] = useState(false);
  const [orderToFinalize, setOrderToFinalize] = useState<string | null>(null);
  const [isFinalizing, setIsFinalizing] = useState(false);

  // Confirm Scheduled Order Modal state
  const [isScheduledModalOpen, setIsScheduledModalOpen] = useState(false);
  const [scheduledOrderToConfirm, setScheduledOrderToConfirm] = useState<Order | null>(null);

  // Sync Status Modal state
  const [syncStatusOrderId, setSyncStatusOrderId] = useState<string | null>(null);
  const [isSyncStatusModalOpen, setIsSyncStatusModalOpen] = useState(false);

  // Mark Test / Delete Test Modal state
  const [isMarkTestModalOpen, setIsMarkTestModalOpen] = useState(false);
  const [orderToMarkTest, setOrderToMarkTest] = useState<string | null>(null);
  const [isMarkingTest, setIsMarkingTest] = useState(false);
  const [isDeleteTestModalOpen, setIsDeleteTestModalOpen] = useState(false);
  const [orderToDeleteTest, setOrderToDeleteTest] = useState<string | null>(null);
  const [isDeletingTest, setIsDeletingTest] = useState(false);

  // Change Order Modal state
  const [isChangeOrderModalOpen, setIsChangeOrderModalOpen] = useState(false);
  const [changeOrderSelected, setChangeOrderSelected] = useState<Order | null>(null);

  // Call Order Modal state
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [callOrderSelected, setCallOrderSelected] = useState<Order | null>(null);

  // Call History Modal state
  const [isCallHistoryOpen, setIsCallHistoryOpen] = useState(false);
  const [callHistoryOrder, setCallHistoryOrder] = useState<Order | null>(null);

  // Toast state
  const [toast, setToast] = useState<{ isOpen: boolean; type: "success" | "error" | "info"; message: string }>({
    isOpen: false,
    type: "success",
    message: "",
  });

  // Helper function for optimistic local state updates
  const updateOrderLocally = useCallback((orderId: string, updates: Partial<Order>) => {
    setOrders(prevOrders =>
      prevOrders.map(order =>
        order.id === orderId ? { ...order, ...updates } : order
      )
    );
  }, []);

  // Revenue chart state (today only)
  const [todayRevenueData, setTodayRevenueData] = useState<{
    data: Array<{
      period: string;
      totalRevenue: number;
      orderCount: number;
    }>;
    granularity: 'hourly' | 'daily' | 'monthly';
  }>({
    data: [],
    granularity: 'hourly',
  });
  const [yesterdayRevenueData, setYesterdayRevenueData] = useState<
    Array<{ period: string; totalRevenue: number; orderCount: number }>
  >([]);
  // Day the chart data was fetched for (single-day filters only), so the card knows whether that day is finished
  const [revenueDay, setRevenueDay] = useState<string | null>(null);
  const [revenueLoading, setRevenueLoading] = useState(false);

  // KPI state
  const [kpiStats, setKpiStats] = useState({
    totalRevenue: 0,
    avgOrderValue: 0,
    orderCount: 0,
    productsSold: 0,
    upsellRate: 0,
    ordersByStatus: {} as Record<string, number>,
    partialsByStatus: {} as Record<string, number>,
  });
  const [statsLoading, setStatsLoading] = useState(false);

  // KPI Filters state
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("today");
  const todayAppliedDay = useRef("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [selectedLandingPage, setSelectedLandingPage] = useState("all");
  const [landingPages, setLandingPages] = useState<Array<{ id: string; name: string }>>([]);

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

  async function fetchOrders(query: string = "", { silent = false } = {}) {
    if (!silent) setIsSearching(true);
    const params = new URLSearchParams({
      q: query,
      limit: ordersPerPage.toString(),
      offset: ((currentPage - 1) * ordersPerPage).toString(),
    });

    // Add status filters if any are selected
    if (selectedStatuses.length > 0) {
      params.append("statuses", selectedStatuses.join(","));
    }

    // Add product filters if any are selected
    if (selectedProductSkus.length > 0) {
      params.append("products", selectedProductSkus.join(","));
    }


    const response = await fetch(`/api/orders/list?${params}`);
    if (!response.ok) {
      if (!silent) setIsSearching(false);
      return;
    }
    const data = await response.json();
    setOrders(data.orders ?? []);
    setTotalOrders(data.total ?? 0);
    if (!silent) setIsSearching(false);
  }

  // Fetch KPI stats and revenue data
  async function fetchKpiData(start?: string, end?: string, landingPage?: string) {
    const startDate = start || filterStartDate || formatLocalDate(new Date());
    const endDate = end || filterEndDate || formatLocalDate(new Date());
    const lp = landingPage || selectedLandingPage;

    const params = new URLSearchParams({
      startDate,
      endDate,
      landingPage: lp,
    });

    // Compute yesterday's date range for comparison
    const isSingleDay = startDate === endDate;
    let yesterdayParams: URLSearchParams | null = null;
    if (isSingleDay) {
      const prevDay = new Date(startDate + 'T00:00:00');
      prevDay.setDate(prevDay.getDate() - 1);
      const prevDayStr = formatLocalDate(prevDay);
      yesterdayParams = new URLSearchParams({
        startDate: prevDayStr,
        endDate: prevDayStr,
        landingPage: lp,
      });
    }

    // Fetch all in parallel
    setRevenueLoading(true);
    setStatsLoading(true);

    try {
      const fetches: Promise<Response>[] = [
        fetch(`/api/dashboard/revenue-growth?${params}`),
        fetch(`/api/dashboard/stats?${params}`),
      ];
      if (yesterdayParams) {
        fetches.push(fetch(`/api/dashboard/revenue-growth?${yesterdayParams}`));
      }

      const responses = await Promise.all(fetches);
      const [revenueResponse, statsResponse] = responses;
      const yesterdayResponse = responses[2];

      if (revenueResponse.ok) {
        const result = await revenueResponse.json();
        setTodayRevenueData({
          data: result.data || [],
          granularity: result.granularity || 'hourly',
        });
        setRevenueDay(isSingleDay ? startDate : null);
      } else {
        console.error("Failed to fetch revenue data");
      }

      if (statsResponse.ok) {
        const data = await statsResponse.json();
        setKpiStats(data);
      } else {
        console.error("Failed to fetch stats");
      }

      if (yesterdayResponse?.ok) {
        const result = await yesterdayResponse.json();
        setYesterdayRevenueData(result.data || []);
      } else {
        setYesterdayRevenueData([]);
      }
    } catch (error) {
      console.error("Error fetching KPI data:", error);
    } finally {
      setRevenueLoading(false);
      setStatsLoading(false);
    }
  }

  // Handle quick filter click
  function handleQuickFilterClick(filter: QuickFilter) {
    setQuickFilter(filter);
    const { start, end } = getDateRange(filter);
    if (filter === "today") todayAppliedDay.current = start;
    setFilterStartDate(start);
    setFilterEndDate(end);
    fetchKpiData(start, end, selectedLandingPage);
  }

  // Pull-to-refresh: „Azi" rămas din ziua anterioară se mută pe ziua curentă
  function refreshAll() {
    const fresh = staleTodayRange(quickFilter, filterStartDate, filterEndDate, todayAppliedDay.current, getDateRange("today").start);
    let start = filterStartDate;
    let end = filterEndDate;
    if (fresh) {
      start = fresh.start;
      end = fresh.end;
      todayAppliedDay.current = start;
      setFilterStartDate(start);
      setFilterEndDate(end);
    }
    return Promise.all([fetchOrders(searchQuery, { silent: true }), fetchKpiData(start, end, selectedLandingPage)]);
  }

  // Handle Apply Filters button
  function handleApplyFilters() {
    fetchKpiData(filterStartDate, filterEndDate, selectedLandingPage);
  }

  // Debounced search
  const debouncedSearch = useCallback((query: string) => {
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }

    debounceTimeout.current = setTimeout(() => {
      setCurrentPage(1); // Reset to first page on new search
      fetchOrders(query);
    }, 300);
  }, [currentPage]);

  // Handle search input change
  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setSearchQuery(value);
    debouncedSearch(value);
  }

  // Clear search
  function handleClearSearch() {
    setSearchQuery("");
    setCurrentPage(1);
    fetchOrders("");
  }

  // Toggle status filter
  function toggleStatus(status: string) {
    setSelectedStatuses((prev) => {
      if (prev.includes(status)) {
        return prev.filter((s) => s !== status);
      } else {
        return [...prev, status];
      }
    });
    setCurrentPage(1);
  }

  // Clear all status filters
  function clearStatusFilters() {
    setSelectedStatuses([]);
    setCurrentPage(1);
  }

  // Toggle product filter
  function toggleProduct(sku: string) {
    setSelectedProductSkus((prev) => {
      if (prev.includes(sku)) {
        return prev.filter((s) => s !== sku);
      } else {
        return [...prev, sku];
      }
    });
    setCurrentPage(1);
  }

  // Clear all product filters
  function clearProductFilters() {
    setSelectedProductSkus([]);
    setCurrentPage(1);
  }

  // Open tracking details modal
  async function openTrackingModal(order: Order) {
    setTrackingModalOrder(order);
    setIsTrackingModalOpen(true);
    setTrackingModalLoading(true);
    setTrackingModalData(null);

    try {
      // Fetch live tracking data from Helpship
      const response = await fetch(`/api/orders/${order.id}/sync-tracking`, {
        method: "POST",
      });

      if (response.ok) {
        const result = await response.json();
        setTrackingModalData({
          trackingStatus: result.trackingStatus,
          trackingNumber: result.trackingNumber,
          deliveryService: result.deliveryService,
          trackingEvents: result.trackingEvents ?? null,
        });
        // Update local order state if status changed
        if (result.changed) {
          updateOrderLocally(order.id, { trackingStatus: result.trackingStatus });
        }
      }
    } catch (error) {
      console.error("Error fetching tracking data:", error);
    } finally {
      setTrackingModalLoading(false);
    }
  }

  useEffect(() => {
    fetchOrders(searchQuery);
  }, [currentPage, selectedStatuses, selectedProductSkus]);

  // Fetch landing pages on mount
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


  // Initialize filters and fetch KPI data on mount
  useEffect(() => {
    const { start, end } = getDateRange("today");
    todayAppliedDay.current = start;
    setFilterStartDate(start);
    setFilterEndDate(end);
    fetchKpiData(start, end, "all");
  }, []);

  // Închide dropdown-ul când se face click în afara lui
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest(".actions-dropdown")) {
        setOpenDropdown(null);
      }
    }

    if (openDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [openDropdown]);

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
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [isStatusDropdownOpen]);

  // Close product dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (!target.closest(".product-filter-dropdown")) {
        setIsProductDropdownOpen(false);
      }
    }

    if (isProductDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [isProductDropdownOpen]);

  // Fetch products list on mount
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch("/api/products/active");
        if (response.ok) {
          const data = await response.json();
          setProductsList(data.products || []);
        }
      } catch (err) {
        console.error("Error fetching products:", err);
      }
    };
    fetchProducts();
  }, []);

  async function handleConfirmClick(order: Order) {
    setSelectedOrder(order);
    setIsViewMode(false);

    // For scheduled orders, show beautiful modal
    if (order.status === "scheduled") {
      setScheduledOrderToConfirm(order);
      setIsScheduledModalOpen(true);
      return;
    }

    // Open modal immediately for snappy UX
    setIsModalOpen(true);

    // Check duplicates in parallel (non-blocking)
    setIsCheckingDuplicates(true);

    try {
      const params = new URLSearchParams({
        customerId: order.customerId,
        currentOrderId: order.id,
      });

      const response = await fetch(`/api/orders/check-duplicates?${params.toString()}`);

      if (response.ok) {
        const data = await response.json();

        if (data.hasDuplicates && data.orders.length > 0) {
          // Close confirm modal and show duplicate warning instead
          setIsModalOpen(false);
          setDuplicateOrders(data.orders);
          setDuplicateOrderDays(data.duplicateOrderDays);
          setIsDuplicateWarningOpen(true);
        }
        // If no duplicates, modal is already open - nothing to do
      }
    } catch (error) {
      console.error("Error checking duplicates:", error);
      // On error, modal is already open - proceed with confirmation
    } finally {
      setIsCheckingDuplicates(false);
    }
  }

  function handleDuplicateWarningProceed() {
    // Close duplicate warning and open confirm modal
    setIsDuplicateWarningOpen(false);
    setIsModalOpen(true);
  }

  async function handleHoldConfirm(note: string): Promise<void> {
    if (!holdOrderId) return;

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === holdOrderId);
    if (!originalOrder) return;

    // Optimistic update - immediately update UI
    updateOrderLocally(holdOrderId, {
      status: "hold",
      orderNote: note || undefined,
    });

    // Close modal immediately for snappy UX
    setIsHoldModalOpen(false);
    const savedHoldOrderId = holdOrderId;
    setHoldOrderId(null);

    try {
      const response = await fetch(`/api/orders/${savedHoldOrderId}/hold`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to hold order");
      }

      setToast({
        isOpen: true,
        type: "success",
        message: "Comanda a fost pusă în hold cu succes",
      });
    } catch (error) {
      console.error("Error holding order:", error);
      // Rollback on error
      updateOrderLocally(savedHoldOrderId, {
        status: originalOrder.status,
        orderNote: originalOrder.orderNote,
      });
      const errorMessage = error instanceof Error ? error.message : "Eroare la punerea comenzii în hold";
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    }
  }

  async function handleNoteConfirm(note: string): Promise<void> {
    if (!noteOrderId) return;

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === noteOrderId);
    if (!originalOrder) return;

    // Optimistic update - immediately update UI
    updateOrderLocally(noteOrderId, {
      orderNote: note || undefined,
    });

    // Close modal immediately for snappy UX
    setIsNoteModalOpen(false);
    const savedNoteOrderId = noteOrderId;
    setNoteOrderId(null);
    setNoteOrderCurrentNote("");

    try {
      const response = await fetch(`/api/orders/${savedNoteOrderId}/note`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to save note");
      }

      setToast({
        isOpen: true,
        type: "success",
        message: "Notița a fost salvată cu succes",
      });
    } catch (error) {
      console.error("Error saving note:", error);
      // Rollback on error
      updateOrderLocally(savedNoteOrderId, {
        orderNote: originalOrder.orderNote,
      });
      const errorMessage = error instanceof Error ? error.message : "Eroare la salvarea notiței";
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    }
  }

  async function handleChangeOrderConfirm(changes: ChangeOrderData): Promise<void> {
    if (!changeOrderSelected) return;

    const orderId = changeOrderSelected.id;
    const originalOrder = orders.find(o => o.id === orderId);
    if (!originalOrder) return;

    // Optimistic update
    updateOrderLocally(orderId, {
      productQuantity: changes.productQuantity,
      subtotal: changes.subtotal,
      shippingCost: changes.shippingCost,
      total: changes.total,
      upsells: changes.upsells as unknown as Order["upsells"],
      selectedVariations: changes.selectedVariations,
    });

    // Close modal
    setIsChangeOrderModalOpen(false);
    setChangeOrderSelected(null);

    try {
      const response = await fetch(`/api/orders/${orderId}/change`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to change order");
      }

      let message = "Comanda a fost modificată cu succes";
      if (data.helpshipWarning) {
        message += ` (Atenție: ${data.helpshipWarning})`;
      }
      if (data.newHelpshipOrderId) {
        updateOrderLocally(orderId, { helpshipOrderId: data.newHelpshipOrderId });
      }

      setToast({ isOpen: true, type: "success", message });
    } catch (error) {
      console.error("Error changing order:", error);
      // Rollback
      updateOrderLocally(orderId, {
        productQuantity: originalOrder.productQuantity,
        subtotal: originalOrder.subtotal,
        shippingCost: originalOrder.shippingCost,
        total: originalOrder.total,
        upsells: originalOrder.upsells,
        selectedVariations: originalOrder.selectedVariations,
      });
      setToast({
        isOpen: true,
        type: "error",
        message: error instanceof Error ? error.message : "Eroare la modificarea comenzii",
      });
    }
  }

  async function handleCancelConfirm(note: string): Promise<void> {
    if (!cancelOrderId) return;

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === cancelOrderId);
    if (!originalOrder) return;

    // Optimistic update - immediately update UI
    updateOrderLocally(cancelOrderId, {
      status: "cancelled",
      cancelledNote: note || undefined,
    });

    // Close modal immediately for snappy UX
    setIsCancelModalOpen(false);
    const savedCancelOrderId = cancelOrderId;
    setCancelOrderId(null);

    try {
      const response = await fetch(`/api/orders/${savedCancelOrderId}/cancel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to cancel order");
      }

      setToast({
        isOpen: true,
        type: "success",
        message: "Comanda a fost anulată cu succes",
      });
    } catch (error) {
      console.error("Error canceling order:", error);
      // Rollback on error
      updateOrderLocally(savedCancelOrderId, {
        status: originalOrder.status,
        cancelledNote: originalOrder.cancelledNote,
      });
      const errorMessage = error instanceof Error ? error.message : "Eroare la anularea comenzii";
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    }
  }

  async function handleModalConfirm(updatedOrder: Partial<Order>): Promise<void> {
    if (!selectedOrder) return;

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === selectedOrder.id);
    if (!originalOrder) return;

    // Optimistic update - update with new data and status
    const optimisticUpdate: Partial<Order> = {
      status: updatedOrder.scheduledDate ? "scheduled" : "confirmed",
      fullName: updatedOrder.fullName,
      phone: updatedOrder.phone,
      county: updatedOrder.county,
      city: updatedOrder.city,
      address: updatedOrder.address,
      addressDetails: updatedOrder.addressDetails,
      postalCode: updatedOrder.postalCode,
      scheduledDate: updatedOrder.scheduledDate,
    };
    updateOrderLocally(selectedOrder.id, optimisticUpdate);

    // Close modal immediately for snappy UX
    setIsModalOpen(false);
    const savedSelectedOrder = selectedOrder;
    setSelectedOrder(null);

    setConfirming(savedSelectedOrder.id);

    try {
      // Trimite datele actualizate la endpoint-ul de confirmare
      const response = await fetch(`/api/orders/${savedSelectedOrder.id}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updatedOrder),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.error || "Failed to confirm order";
        throw new Error(errorMessage);
      }

      setToast({
        isOpen: true,
        type: "success",
        message: updatedOrder.scheduledDate ? "Comanda a fost programată cu succes" : "Comanda a fost confirmată cu succes",
      });

      // Refresh orders list silently (no loading state) and KPI data
      fetchOrders(searchQuery, { silent: true });
      fetchKpiData();
    } catch (error) {
      console.error("Error confirming order:", error);
      // Rollback on error
      updateOrderLocally(savedSelectedOrder.id, {
        status: originalOrder.status,
        fullName: originalOrder.fullName,
        phone: originalOrder.phone,
        county: originalOrder.county,
        city: originalOrder.city,
        address: originalOrder.address,
        addressDetails: originalOrder.addressDetails,
        postalCode: originalOrder.postalCode,
        scheduledDate: originalOrder.scheduledDate,
      });
      const errorMessage = error instanceof Error ? error.message : "Eroare la confirmarea comenzii";
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    } finally {
      setConfirming(null);
    }
  }

  async function handleCallOrder(orderId: string): Promise<void> {
    // Optimistic update
    updateOrderLocally(orderId, { callStatus: "calling" });

    try {
      const response = await fetch(`/api/orders/${orderId}/call`, {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        // Rollback
        updateOrderLocally(orderId, { callStatus: undefined });
        throw new Error(data.error || "Eroare la inițierea apelului");
      }

      setToast({
        isOpen: true,
        type: "success",
        message: "Apelul a fost inițiat cu succes",
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Eroare la inițierea apelului";
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    }
  }

  async function handleConfirmScheduledOrder(): Promise<void> {
    if (!scheduledOrderToConfirm) return;

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === scheduledOrderToConfirm.id);
    if (!originalOrder) return;

    // Optimistic update - change status to confirmed and clear scheduled date
    updateOrderLocally(scheduledOrderToConfirm.id, {
      status: "confirmed",
      scheduledDate: undefined,
    });

    // Close modal immediately for snappy UX
    setIsScheduledModalOpen(false);
    const savedScheduledOrder = scheduledOrderToConfirm;
    setScheduledOrderToConfirm(null);

    setConfirming(savedScheduledOrder.id);

    try {
      const response = await fetch(`/api/orders/${savedScheduledOrder.id}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: savedScheduledOrder.fullName,
          phone: savedScheduledOrder.phone,
          county: savedScheduledOrder.county,
          city: savedScheduledOrder.city,
          address: savedScheduledOrder.address,
          addressDetails: savedScheduledOrder.addressDetails,
          postalCode: savedScheduledOrder.postalCode,
          scheduledDate: "", // Empty to confirm immediately
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.error || "Failed to confirm order";
        throw new Error(errorMessage);
      }

      setToast({
        isOpen: true,
        type: "success",
        message: "Scheduled order confirmed successfully! ✓",
      });
    } catch (error) {
      console.error("Error confirming scheduled order:", error);
      // Rollback on error
      updateOrderLocally(savedScheduledOrder.id, {
        status: originalOrder.status,
        scheduledDate: originalOrder.scheduledDate,
      });
      const errorMessage = error instanceof Error ? error.message : "Failed to confirm order";
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    } finally {
      setConfirming(null);
    }
  }

  // Format order number using store's order_series (e.g., "JMR-TEST-00076", "VELARO-00123")
  function formatOrderNumber(orderNumber?: number, orderSeries?: string, orderId?: string) {
    if (orderNumber && orderSeries) {
      // Ensure order_series ends with a hyphen
      const series = orderSeries.endsWith('-') ? orderSeries : `${orderSeries}-`;
      return `${series}${String(orderNumber).padStart(5, "0")}`;
    }
    if (orderNumber) {
      // Fallback to default series if not provided
      return `VLR-${String(orderNumber).padStart(5, "0")}`;
    }
    return orderId ? orderId.substring(0, 8) : "-";
  }

  // Format date

  async function handleActionClick(orderId: string, action: string) {
    if (action === "blacklist") {
      const order = orders.find((o) => o.id === orderId);
      if (!order?.customerId) return;
      const reason = prompt("Motiv blacklist (opțional):");
      if (reason === null) { setOpenDropdown(null); return; }
      try {
        const res = await fetch(`/api/customers/${order.customerId}/blacklist`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason || undefined }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        setToast({ isOpen: true, type: "success", message: "Client adăugat pe blacklist" });
        fetchOrders(searchQuery, { silent: true });
      } catch (error) {
        setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
      }
      setOpenDropdown(null);
      return;
    }

    if (action === "confirm") {
      const order = orders.find((o) => o.id === orderId);
      if (order) {
        handleConfirmClick(order);
      }
      setOpenDropdown(null);
      return;
    }

    if (action === "call") {
      const order = orders.find((o) => o.id === orderId);
      if (order) {
        setCallOrderSelected(order);
        setIsCallModalOpen(true);
      }
      setOpenDropdown(null);
      return;
    }

    if (action === "cancel") {
      setCancelOrderId(orderId);
      setIsCancelModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    if (action === "uncancel") {
      // Save original state for rollback
      const originalOrder = orders.find(o => o.id === orderId);
      if (!originalOrder) {
        setOpenDropdown(null);
        return;
      }

      // Optimistic update - restore to pending (previous status stored on server)
      updateOrderLocally(orderId, {
        status: "pending",
        cancelledNote: undefined,
        cancellerName: undefined,
      });
      setOpenDropdown(null);

      try {
        const response = await fetch(`/api/orders/${orderId}/uncancel`, {
          method: "POST",
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to uncancel order");
        }

        setToast({
          isOpen: true,
          type: "success",
          message: "Comanda a fost restabilită cu succes",
        });
      } catch (error) {
        console.error("Error uncanceling order:", error);
        // Rollback on error
        updateOrderLocally(orderId, {
          status: originalOrder.status,
          cancelledNote: originalOrder.cancelledNote,
          cancellerName: originalOrder.cancellerName,
        });
        const errorMessage = error instanceof Error ? error.message : "Eroare la restabilirea comenzii";
        setToast({
          isOpen: true,
          type: "error",
          message: errorMessage,
        });
      }
      return;
    }

    if (action === "hold") {
      setHoldOrderId(orderId);
      setIsHoldModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    if (action === "unhold") {
      // Save original state for rollback
      const originalOrder = orders.find(o => o.id === orderId);
      if (!originalOrder) {
        setOpenDropdown(null);
        return;
      }

      // Optimistic update - restore to pending (previous status stored on server)
      updateOrderLocally(orderId, {
        status: "pending",
        orderNote: undefined, // Hold note is cleared on unhold
      });
      setOpenDropdown(null);

      try {
        const response = await fetch(`/api/orders/${orderId}/unhold`, {
          method: "POST",
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to unhold order");
        }

        setToast({
          isOpen: true,
          type: "success",
          message: "Comanda a fost scoasă din hold cu succes",
        });
      } catch (error) {
        console.error("Error unholding order:", error);
        // Rollback on error
        updateOrderLocally(orderId, {
          status: originalOrder.status,
          orderNote: originalOrder.orderNote,
        });
        const errorMessage = error instanceof Error ? error.message : "Eroare la scoaterea comenzii din hold";
        setToast({
          isOpen: true,
          type: "error",
          message: errorMessage,
        });
      }
      return;
    }

    if (action === "resync") {
      if (!confirm("Sigur vrei să re-sincronizezi această comandă cu Helpship?")) {
        setOpenDropdown(null);
        return;
      }

      // Save original state for rollback
      const originalOrder = orders.find(o => o.id === orderId);
      if (!originalOrder) {
        setOpenDropdown(null);
        return;
      }

      // Optimistic update - change status to pending (synced but not confirmed yet)
      updateOrderLocally(orderId, {
        status: "pending",
        syncErrorMessage: undefined,
      });
      setOpenDropdown(null);

      setConfirming(orderId);
      try {
        const response = await fetch(`/api/orders/${orderId}/resync`, {
          method: "POST",
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.details || errorData.error || "Failed to resync order");
        }

        const result = await response.json();

        // Update with actual helpshipOrderId from response
        updateOrderLocally(orderId, {
          status: "pending",
          helpshipOrderId: result.helpshipOrderId,
          syncErrorMessage: undefined,
        });

        setToast({
          isOpen: true,
          type: "success",
          message: `Comanda a fost sincronizată cu succes! Helpship ID: ${result.helpshipOrderId}`,
        });
      } catch (error) {
        console.error("Error resyncing order:", error);
        // Rollback on error
        updateOrderLocally(orderId, {
          status: originalOrder.status,
          syncErrorMessage: originalOrder.syncErrorMessage,
        });
        const errorMessage = error instanceof Error ? error.message : "Eroare la re-sincronizarea comenzii";
        setToast({
          isOpen: true,
          type: "error",
          message: errorMessage,
        });
      } finally {
        setConfirming(null);
      }
      return;
    }

    if (action === "finalize") {
      // Open elegant confirmation modal
      setOrderToFinalize(orderId);
      setIsFinalizeModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    if (action === "promote") {
      handlePromoteTestingOrder(orderId);
      setOpenDropdown(null);
      return;
    }

    if (action === "sync-status") {
      setSyncStatusOrderId(orderId);
      setIsSyncStatusModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    if (action === "sync-tracking") {
      setOpenDropdown(null);
      // Sync tracking status from Helpship
      try {
        const response = await fetch(`/api/orders/${orderId}/sync-tracking`, {
          method: "POST",
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to sync tracking");
        }

        const result = await response.json();

        // Update local state with new tracking status
        updateOrderLocally(orderId, {
          trackingStatus: result.trackingStatus,
          trackingUpdatedAt: new Date().toISOString(),
        });

        setToast({
          isOpen: true,
          type: result.changed ? "success" : "info",
          message: result.changed
            ? `Tracking actualizat: ${result.trackingStatus || "Unknown"}`
            : `Tracking neschimbat: ${result.trackingStatus || "Unknown"}`,
        });
      } catch (error) {
        console.error("Error syncing tracking:", error);
        const errorMessage = error instanceof Error ? error.message : "Eroare la sincronizarea tracking-ului";
        setToast({
          isOpen: true,
          type: "error",
          message: errorMessage,
        });
      }
      return;
    }

    if (action === "mark-test") {
      setOrderToMarkTest(orderId);
      setIsMarkTestModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    if (action === "delete-test") {
      setOrderToDeleteTest(orderId);
      setIsDeleteTestModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    if (action === "change") {
      const order = orders.find((o) => o.id === orderId);
      if (order) {
        setChangeOrderSelected(order);
        setIsChangeOrderModalOpen(true);
      }
      setOpenDropdown(null);
      return;
    }

    if (action === "note") {
      const order = orders.find((o) => o.id === orderId);
      setNoteOrderId(orderId);
      setNoteOrderCurrentNote(order?.orderNote || "");
      setIsNoteModalOpen(true);
      setOpenDropdown(null);
      return;
    }

    // Pentru restul acțiunilor, nu facem nimic momentan
    setOpenDropdown(null);
  }

  async function handleFinalizeQueue() {
    if (!orderToFinalize) return;

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === orderToFinalize);
    if (!originalOrder) return;

    // Optimistic update - change status to pending
    updateOrderLocally(orderToFinalize, {
      status: "pending",
    });

    // Close modal immediately for snappy UX
    setIsFinalizeModalOpen(false);
    const savedOrderToFinalize = orderToFinalize;
    setOrderToFinalize(null);

    setIsFinalizing(true);
    try {
      const response = await fetch(`/api/orders/${savedOrderToFinalize}/finalize`, {
        method: "POST",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to finalize order");
      }

      // Show success toast
      setToast({
        isOpen: true,
        type: "success",
        message: `Order finalized successfully! ✓`,
      });
    } catch (error) {
      console.error("Error finalizing order:", error);
      // Rollback on error
      updateOrderLocally(savedOrderToFinalize, {
        status: originalOrder.status,
      });
      const errorMessage = error instanceof Error ? error.message : "Failed to finalize order";

      // Show error toast
      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    } finally {
      setIsFinalizing(false);
    }
  }

  async function handleMarkTest() {
    if (!orderToMarkTest) return;
    const originalOrder = orders.find(o => o.id === orderToMarkTest);
    if (!originalOrder) return;

    updateOrderLocally(orderToMarkTest, { status: "testing" as Order["status"] });
    setIsMarkTestModalOpen(false);
    const savedId = orderToMarkTest;
    setOrderToMarkTest(null);
    setIsMarkingTest(true);

    try {
      const response = await fetch(`/api/orders/${savedId}/mark-test`, { method: "POST" });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to mark as test");
      }
      setToast({ isOpen: true, type: "success", message: "Comanda a fost marcată ca test" });
    } catch (error) {
      updateOrderLocally(savedId, { status: originalOrder.status });
      const msg = error instanceof Error ? error.message : "Eroare la marcarea ca test";
      setToast({ isOpen: true, type: "error", message: msg });
    } finally {
      setIsMarkingTest(false);
    }
  }

  async function handleDeleteTest() {
    if (!orderToDeleteTest) return;
    setIsDeleteTestModalOpen(false);
    const savedId = orderToDeleteTest;
    setOrderToDeleteTest(null);
    setIsDeletingTest(true);

    try {
      const response = await fetch(`/api/orders/${savedId}/delete-test`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to delete test order");
      }
      setOrders(prev => prev.filter(o => o.id !== savedId));
      setToast({ isOpen: true, type: "success", message: "Comanda de test a fost ștearsă" });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Eroare la ștergerea comenzii";
      setToast({ isOpen: true, type: "error", message: msg });
    } finally {
      setIsDeletingTest(false);
    }
  }

  async function handlePromoteTestingOrder(orderId: string) {
    if (!confirm("Are you sure you want to promote this testing order to a real order? It will be synced to Helpship.")) {
      return;
    }

    // Save original state for rollback
    const originalOrder = orders.find(o => o.id === orderId);
    if (!originalOrder) return;

    // Optimistic update - change status to confirmed and mark as promoted
    updateOrderLocally(orderId, {
      status: "confirmed",
      promotedFromTesting: true,
    });

    try {
      const response = await fetch(`/api/orders/${orderId}/promote`, {
        method: "POST",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to promote order");
      }

      setToast({
        isOpen: true,
        type: "success",
        message: "Testing order promoted to real order successfully! ✓",
      });
    } catch (error) {
      console.error("Error promoting order:", error);
      // Rollback on error
      updateOrderLocally(orderId, {
        status: originalOrder.status,
        promotedFromTesting: originalOrder.promotedFromTesting,
      });
      const errorMessage = error instanceof Error ? error.message : "Failed to promote order";

      setToast({
        isOpen: true,
        type: "error",
        message: errorMessage,
      });
    }
  }

  // Calculate pagination (server-side now)
  const totalPages = Math.ceil(totalOrders / ordersPerPage);
  const currentOrders = orders; // No slicing needed, API returns paginated data

  const goToPage = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };


  const closeToast = useCallback(() => setToast((t) => ({ ...t, isOpen: false })), []);

  const orderMeta = (id: string | null) => {
    const o = orders.find((x) => x.id === id);
    return o ? { orderLabel: formatOrderNumber(o.orderNumber, o.orderSeries, o.id), orderStatus: o.status } : {};
  };

  // Row click: open the order read-only and look for duplicates in the background
  async function openViewMode(order: Order) {
    setSelectedOrder(order);
    setIsViewMode(true);
    setViewDuplicateInfo(null);
    setIsModalOpen(true);
    // Check duplicates in background
    if (order.customerId) {
      try {
        const res = await fetch(`/api/orders/check-duplicates?customerId=${order.customerId}&currentOrderId=${order.id}`);
        if (res.ok) {
          const data = await res.json();
          if (data.hasDuplicates && data.orders.length > 0) {
            setViewDuplicateInfo({ count: data.orders.length, days: data.duplicateOrderDays });
          }
        }
      } catch {}
    }
  }

  const closeTrackingModal = () => {
    setIsTrackingModalOpen(false);
    setTrackingModalOrder(null);
    setTrackingModalData(null);
  };

  const confirmDisabled = (o: Order) =>
    o.status === "queue" || o.status === "testing" || o.status === "confirmed" || o.status === "cancelled" || o.status === "sync_error" || confirming === o.id;

  const confirmLabel = (o: Order) =>
    confirming === o.id ? "..." : o.status === "confirmed" ? "Confirmată" : o.status === "queue" ? "În coadă" : o.status === "testing" ? "Testare" : o.status === "cancelled" ? "Anulată" : o.status === "sync_error" ? "Eroare" : o.status === "scheduled" ? "Confirmă acum" : "Confirmă";

  const confirmTitle = (o: Order) =>
    o.status === "confirmed" ? "✓ CONFIRMATĂ" : o.status === "queue" ? "COADĂ" : o.status === "testing" ? "TESTARE" : o.status === "cancelled" ? "ANULATĂ" : o.status === "sync_error" ? "EROARE SYNC" : o.status === "scheduled" ? "CONFIRMĂ ACUM" : "CONFIRMĂ";

  type MenuItem = { key: string; label: string; tone?: string; disabled?: boolean; divider?: boolean };
  const menuItems = (o: Order): MenuItem[] => {
    const items: MenuItem[] = [];
    if (o.status !== "testing" && o.status !== "cancelled" && o.status !== "sync_error") {
      items.push({ key: "confirm", label: confirming === o.id ? "Confirmă..." : "Confirmă", disabled: o.status === "queue" || confirming === o.id });
    }
    items.push({ key: "cancel", label: "Anulează" });
    items.push({ key: "uncancel", label: "Restabilește", disabled: o.status !== "cancelled" });
    items.push({ key: "hold", label: "Pune Hold" });
    items.push({ key: "unhold", label: "Scoate Hold", disabled: o.status !== "hold" });
    items.push({ key: "note", label: "Notă" });
    if (o.customerId) items.push({ key: "blacklist", label: "Blacklist Client", tone: "text-ui-red-fg", divider: true });
    if (o.status === "pending" || o.status === "confirmed" || o.status === "hold") items.push({ key: "change", label: "Modifică Comanda", tone: "text-ui-amber-fg", divider: true });
    if (o.helpshipOrderId) {
      items.push({ key: "sync-status", label: "Sync from Helpship", tone: "text-ui-blue-fg", divider: true });
      if (o.status === "confirmed") items.push({ key: "sync-tracking", label: "Sync Tracking", tone: "text-ui-cyan-fg" });
    }
    if (o.status === "queue") items.push({ key: "finalize", label: "Finalize Queue", tone: "text-ui-purple-fg", divider: true });
    if (o.status === "testing") items.push({ key: "promote", label: "Make Real Order", tone: "text-ui-accent-fg", divider: true });
    if (o.status === "sync_error") items.push({ key: "resync", label: "Resync to Helpship", tone: "text-ui-accent-fg", divider: true });
    if (isSuperadmin && o.status !== "testing" && o.status !== "confirmed") items.push({ key: "mark-test", label: "Mark as Test", tone: "text-ui-red-fg", divider: true });
    if (isSuperadmin && o.status === "testing") items.push({ key: "delete-test", label: "Delete Test Order", tone: "text-ui-red-fg", divider: true });
    return items;
  };

  const actionsCell = (order: Order, row = false) => (
    <div className={row ? "flex w-full items-center gap-2" : "ml-auto flex w-32 flex-col gap-1.5"} onClick={(e) => e.stopPropagation()}>
      <UiButton
        size="sm"
        variant={confirmDisabled(order) || order.status === "scheduled" ? "secondary" : "success"}
        onClick={() => handleActionClick(order.id, "confirm")}
        disabled={confirmDisabled(order)}
        title={confirmTitle(order)}
        className={row ? "!h-10 flex-1 !text-[13.5px]" : "w-full"}
      >
        {!confirmDisabled(order) && order.status !== "scheduled" && <Check className="h-4 w-4" aria-hidden="true" />}
        {confirmLabel(order)}
      </UiButton>

      <div className="actions-dropdown relative">
        <UiButton
          size="sm"
          title="Acțiuni"
          aria-haspopup="menu"
          aria-expanded={openDropdown === order.id}
          className={row ? "!h-10 !px-3.5 !text-[13.5px]" : "w-full"}
          onClick={(e) => {
            if (openDropdown === order.id) {
              setOpenDropdown(null);
            } else {
              const rect = e.currentTarget.getBoundingClientRect();
              const spaceBelow = window.innerHeight - rect.bottom;
              const openUp = spaceBelow < 300;
              setDropdownPos({
                top: openUp ? rect.top : rect.bottom + 4,
                left: rect.right - 192,
                openUp,
              });
              setOpenDropdown(order.id);
            }
          }}
        >
          Acțiuni <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </UiButton>
        {openDropdown === order.id && (
          <div
            role="menu"
            style={{
              position: "fixed",
              top: dropdownPos.openUp ? undefined : dropdownPos.top,
              bottom: dropdownPos.openUp ? window.innerHeight - dropdownPos.top + 4 : undefined,
              left: Math.max(4, dropdownPos.left),
            }}
            className="z-50 w-52 rounded-xl border border-ui-line bg-ui-surface py-1 shadow-ui"
          >
            {menuItems(order).map((item) => (
              <button
                key={item.key}
                role="menuitem"
                onClick={() => handleActionClick(order.id, item.key)}
                disabled={item.disabled}
                className={`w-full px-3 py-2 text-left text-xs font-medium hover:bg-ui-raised disabled:cursor-not-allowed disabled:text-ui-t3 disabled:opacity-60 disabled:hover:bg-transparent ${item.divider ? "border-t border-ui-line" : ""} ${item.tone ?? "text-ui-t1"}`}
              >
                {item.label}
              </button>
            ))}
            {order.status === "sync_error" && order.syncErrorMessage && (
              <div className="border-t border-ui-line bg-ui-red-bg px-3 py-2 text-xs text-ui-red-fg">
                <span className="font-semibold">Eroare:</span> {order.syncErrorMessage}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const statusCell = (order: Order) => (
    <div className="flex flex-col items-start gap-1">
      {order.status === "confirmed" && order.helpshipOrderId && (
        <button
          onClick={(e) => { e.stopPropagation(); openTrackingModal(order); }}
          className="cursor-pointer transition-opacity hover:opacity-80"
          title="Click pentru detalii tracking"
        >
          <UiBadge tone={TRACKING_TONE[order.trackingStatus ?? ""] ?? "purple"} className="!h-5 !px-2 !text-[10px] uppercase">
            <Truck className="h-3 w-3" aria-hidden="true" />
            {order.trackingStatus ? TRACKING_LABEL[order.trackingStatus] ?? order.trackingStatus : "Urmărire"}
          </UiBadge>
        </button>
      )}
      <UiBadge tone={STATUS_TONE[order.status] ?? "amber"} dot>
        {STATUS_LABEL[order.status] ?? "Confirmată"}
      </UiBadge>
      {order.status === "pending" && (order.fromPartialId || order.promotedFromTesting) && (
        <span className="text-[11px] font-medium">
          {order.fromPartialId ? <span className="text-ui-green-fg">Comandă parțială</span> : <span className="text-ui-amber-fg">Test</span>}
        </span>
      )}
      {order.status === "confirmed" && (order.confirmerName || order.source === "partial" || order.fromPartialId) && (
        <span className="max-w-32 truncate text-[11px] text-ui-t3">
          {order.confirmerName}
          {(order.source === "partial" || order.fromPartialId) && <span className="ml-0.5 text-ui-green-fg">(Parțial)</span>}
        </span>
      )}
      {order.status === "cancelled" && order.cancellerName && (
        <span className="max-w-32 truncate text-[11px] text-ui-t3">{order.cancellerName}</span>
      )}
    </div>
  );

  const waButton = (order: Order, kind: "confirmed" | "reschedule" | "modify" | "reply") => {
    if (kind === "confirmed" && order.whatsappConfirmedAt) {
      const title = order.fromPartialId ? "Finalizată de client pe WhatsApp" : "Confirmat pe WhatsApp";
      return (
        <button
          key="wa-confirmed"
          type="button"
          className="shrink-0 text-[#25D366] hover:brightness-125"
          title={title}
          onClick={(e) => {
            e.stopPropagation();
            setWhatsAppInfo({
              title,
              color: "text-[#25D366]",
              date: new Date(order.whatsappConfirmedAt!).toLocaleString("ro-RO"),
              message: order.fromPartialId
                ? "Clientul a început comanda pe site, nu a trimis-o, iar pe WhatsApp a apăsat „Da, finalizez comanda”. Comanda trebuie confirmată telefonic ca oricare alta."
                : "Clientul a apăsat butonul Confirm comanda.",
            });
          }}
        >
          <WhatsAppIcon className="h-3.5 w-3.5" />
        </button>
      );
    }
    if (kind === "reschedule" && order.whatsappRescheduleAt) {
      return (
        <button
          key="wa-reschedule"
          type="button"
          className="shrink-0 text-ui-purple-fg hover:brightness-125"
          title="Vrea livrare în altă zi"
          onClick={(e) => {
            e.stopPropagation();
            setWhatsAppInfo({
              title: "Vrea livrare în altă zi",
              color: "text-ui-purple-fg",
              date: new Date(order.whatsappRescheduleAt!).toLocaleString("ro-RO"),
              message: "Clientul vrea livrarea în altă zi decât cea comunicată.",
              hint: "Sună-l ca să nu renunțe la comandă.",
            });
          }}
        >
          <WhatsAppIcon className="h-3.5 w-3.5" />
        </button>
      );
    }
    if (kind === "modify" && order.whatsappModifyAt) {
      return (
        <button
          key="wa-modify"
          type="button"
          className="shrink-0 text-ui-cyan-fg hover:brightness-125"
          title="Vrea să modifice comanda"
          onClick={(e) => {
            e.stopPropagation();
            setWhatsAppInfo({
              title: "Vrea să modifice comanda",
              color: "text-ui-cyan-fg",
              date: new Date(order.whatsappModifyAt!).toLocaleString("ro-RO"),
              message: "Clientul vrea să modifice comanda.",
              hint: "Verifică dacă a scris ce anume și sună-l pentru confirmare.",
            });
          }}
        >
          <WhatsAppIcon className="h-3.5 w-3.5" />
        </button>
      );
    }
    if (kind === "reply" && order.whatsappReply) {
      const kinds = replyMediaKinds(order.whatsappReply);
      return (
        <button
          key="wa-reply"
          type="button"
          className="flex shrink-0 items-center gap-0.5 text-ui-orange-fg hover:brightness-125"
          title={
            kinds.image && kinds.audio
              ? "Imagine și mesaj vocal de la client pe WhatsApp"
              : kinds.image
              ? "Imagine de la client pe WhatsApp"
              : kinds.audio
              ? "Mesaj vocal de la client pe WhatsApp"
              : "Mesaj de la client pe WhatsApp"
          }
          onClick={(e) => {
            e.stopPropagation();
            setWhatsAppInfo({
              title: "Mesaj de la client",
              color: "text-ui-orange-fg",
              date: new Date(order.whatsappReplyAt || order.createdAt).toLocaleString("ro-RO"),
              message: order.whatsappReply!,
              mediaTarget: replyHasMedia(order.whatsappReply) ? { kind: "order", id: order.id } : undefined,
            });
          }}
        >
          {replyHasMedia(order.whatsappReply) ? (
            <>
              {kinds.image && <ImageIcon className="h-3.5 w-3.5" />}
              {kinds.audio && <Mic className="h-3.5 w-3.5" />}
            </>
          ) : (
            <WhatsAppIcon className="h-3.5 w-3.5" />
          )}
        </button>
      );
    }
    return null;
  };

  const customerCell = (order: Order, phoneCls = "text-ui-t2") => (
    <div>
      <div className="flex items-center gap-1.5">
        {order.customerIsLoyal && <span className="shrink-0 text-sm leading-none text-ui-green-fg" title="Client fidel">★</span>}
        <p className="max-w-40 truncate text-sm font-semibold text-ui-t1">{order.fullName}</p>
        {waButton(order, "confirmed")}
        {waButton(order, "reschedule")}
        {waButton(order, "modify")}
        {waButton(order, "reply")}
      </div>
      <p className={`text-[13px] tabular-nums ${phoneCls}`}>{displayPhone(order.phone)}</p>
      {order.customerIsLoyal && (
        <p className="text-[11px] font-semibold text-ui-green-fg">
          FIDEL · {order.customerDeliveredCount} {order.customerDeliveredCount === 1 ? "livrată" : "livrate"}
        </p>
      )}
    </div>
  );

  const noteBox = (lines: string[], tone: "green" | "red" | "amber") => {
    const cls = { green: "bg-ui-green-bg text-ui-green-fg", red: "bg-ui-red-bg text-ui-red-fg", amber: "bg-ui-amber-bg text-ui-amber-fg" }[tone];
    return (
      <div className={`w-fit rounded-md px-2 py-0.5 ${cls}`}>
        {lines.map((line, idx) => (
          <p key={idx} className="text-[11px] font-medium">{line}</p>
        ))}
      </div>
    );
  };

  const noteCell = (order: Order) => {
    const hasNote = !!order.orderNote || !!order.cancelledNote;
    return (
      <div className="flex flex-col items-start gap-1">
        {order.customerIsLoyal && noteBox([`CLIENT FIDEL · ${order.customerDeliveredCount} ${order.customerDeliveredCount === 1 ? "livrată" : "livrate"}`], "green")}
        {order.cancelledNote && noteBox(order.cancelledNote.split("\n"), "red")}
        {order.orderNote && (() => {
          const lines = order.orderNote.split("\n");
          const firstLine = lines[0]?.trim() || "";
          const remainingLines = lines.slice(1).filter(Boolean);
          const tone = NOTE_TONE[firstLine === "NR. GRESIT" ? "NR. INCORECT" : firstLine];
          if (!tone) return noteBox(lines, "amber");
          return (
            <div className="flex flex-col items-start gap-1">
              <UiBadge tone={tone} className="!h-5 !px-2 !text-[11px]">{firstLine}</UiBadge>
              {remainingLines.map((line, idx) => <div key={idx}>{noteBox([line], "amber")}</div>)}
            </div>
          );
        })()}
        {!hasNote && <span className="text-[11px] text-ui-t3">—</span>}
      </div>
    );
  };

  const sourceCell = (order: Order) => (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-semibold uppercase text-ui-t1">{order.landingKey}</span>
      <span className="text-[11px] text-ui-t3">{trafficLabel(order)}</span>
    </div>
  );

  const priceCell = (order: Order, compact = false) => {
    const upsellsArray = (Array.isArray(order.upsells) ? order.upsells : []) as unknown as UpsellLine[];
    const upsellsTotal = upsellsArray.reduce((sum, u) => sum + (u.price || 0) * (u.quantity || 1), 0);
    const total = (order.subtotal || 0) + (order.shippingCost || 0) + upsellsTotal;
    const preTotal = upsellsArray.filter((u) => !u.type || u.type === "presale").reduce((sum, u) => sum + (u.price || 0) * (u.quantity || 1), 0);
    const postTotal = upsellsArray.filter((u) => u.type === "postsale").reduce((sum, u) => sum + (u.price || 0) * (u.quantity || 1), 0);
    const qty = order.productQuantity || 1;
    return (
      <div>
        <p className="whitespace-nowrap text-sm font-bold tabular-nums text-ui-t1">{money(total)} RON</p>
        {!compact && (
          <div className="mt-0.5 text-xs leading-[1.55] tabular-nums text-ui-t3">
            <p className="whitespace-nowrap">{money(order.subtotal)} ({qty === 1 ? "o bucată" : `${qty} bucăți`})</p>
            {preTotal > 0 && <p className="font-semibold text-ui-green-fg">PRE: {money(preTotal)}</p>}
            {postTotal > 0 && <p className="font-semibold text-ui-purple-fg">POST: {money(postTotal)}</p>}
            <p>Transp: {money(order.shippingCost)}</p>
          </div>
        )}
      </div>
    );
  };

  const dateCell = (order: Order) => (
    <div className="flex flex-col text-[13px] tabular-nums text-ui-t1">
      <span>{new Date(order.createdAt).toLocaleDateString("ro-RO", { year: "numeric", month: "2-digit", day: "2-digit" })}</span>
      <span className="text-xs text-ui-t3">{new Date(order.createdAt).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}</span>
    </div>
  );

  const orderIdButton = (order: Order) => (
    <button
      className="cursor-pointer text-xs font-semibold text-ui-t1 transition-colors hover:text-ui-accent-fg"
      title="Click to copy"
      onClick={(e) => {
        e.stopPropagation();
        const orderLabel = formatOrderNumber(order.orderNumber, order.orderSeries, order.id);
        navigator.clipboard.writeText(orderLabel);
        setCopiedOrderId(order.id);
        setTimeout(() => setCopiedOrderId(null), 2000);
      }}
    >
      {copiedOrderId === order.id ? "Copiat!" : formatOrderNumber(order.orderNumber, order.orderSeries, order.id)}
    </button>
  );

  const th = "px-3 py-3 text-left text-xs font-semibold uppercase tracking-wider text-ui-t3";
  const td = "px-3 py-3 align-top";

  // Orders by status: stacked bar + legend
  const statusTotal = STATUS_ORDER.reduce((sum, k) => sum + (kpiStats.ordersByStatus[k] || 0), 0);
  const syncErrorCount = kpiStats.ordersByStatus["sync_error"] || 0;

  const checkboxFilter = (
    open: boolean,
    toggleOpen: () => void,
    count: number,
    icon: React.ReactNode,
    wrapperClass: string,
    label: string,
    text: string,
    panel: React.ReactNode,
  ) => (
    <div className={`relative shrink-0 ${wrapperClass}`}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={toggleOpen}
        className={`inline-flex h-[42px] items-center gap-2 rounded-[10px] border px-3.5 text-[13px] font-medium transition-colors sm:px-3.5 ${
          count > 0 ? "border-ui-accent bg-ui-accent-bg text-ui-accent-fg" : "border-ui-line2 bg-ui-surface text-ui-t2 hover:border-ui-t3 hover:text-ui-t1"
        }`}
      >
        {icon}
        <span className="hidden sm:inline">{text}</span>
        {count > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ui-accent px-1 text-[11px] font-bold text-white">{count}</span>}
      </button>
      {open && panel}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-5 overflow-x-hidden">
      <PullToRefresh onRefresh={refreshAll} />
      <header className="space-y-5">
        <div>
          <h1 className="text-[22px] font-bold text-ui-t1">Comenzi</h1>
          <p className="mt-0.5 text-sm tabular-nums text-ui-t3">
            {totalOrders.toLocaleString("ro-RO")} comenzi{searchQuery && ` (${orders.length} rezultate)`}{totalPages > 1 && ` · pagina ${currentPage} din ${totalPages.toLocaleString("ro-RO")}`}
          </p>
        </div>

        {/* KPI card + orders by status + revenue chart: a row on phones that scrolls sideways, three columns on desktop */}
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-[1.1fr_1fr_1.2fr] md:gap-4 md:overflow-visible md:pb-0 [&>*]:shrink-0 [&>*]:basis-[90%] [&>*]:snap-start md:[&>*]:basis-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <UiCard className="flex min-w-0 flex-col gap-3.5 p-5">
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
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-2 [&_input]:w-full [&_input]:min-w-0 [&_input]:max-w-full">
              <UiField label="De la">
                <UiInput type="date" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} className="min-w-0 !h-[34px] !text-[12.5px]" />
              </UiField>
              <UiField label="Până la">
                <UiInput type="date" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} className="min-w-0 !h-[34px] !text-[12.5px]" />
              </UiField>
              <UiButton variant="primary" size="sm" onClick={handleApplyFilters} className="col-span-2 !h-[38px] w-full">Aplică</UiButton>
            </div>

            {statsLoading ? (
              <div className="py-6 text-center"><p className="text-sm text-ui-t3">Se încarcă...</p></div>
            ) : (
              <>
                <div className="flex items-center gap-3.5 rounded-xl bg-ui-raised p-3.5">
                  <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-ui-green-bg text-ui-green-fg" aria-hidden="true"><Banknote className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-ui-t3">Total venituri</div>
                    <div className={`text-[26px] font-bold leading-tight tracking-tight tabular-nums text-ui-green-fg`}>
                      {kpiStats.totalRevenue.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <small className="text-xs font-semibold text-ui-t3">RON</small>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-ui-t3">Valoare medie</div>
                    <div className={`text-[17px] font-bold tabular-nums text-ui-t1`}>
                      {kpiStats.avgOrderValue.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Comenzi", value: kpiStats.orderCount, icon: <ShoppingCart className="h-[15px] w-[15px]" />, cls: "bg-ui-blue-bg text-ui-blue-fg" },
                    { label: "Produse vândute", value: kpiStats.productsSold, icon: <Package className="h-[15px] w-[15px]" />, cls: "bg-ui-purple-bg text-ui-purple-fg" },
                    { label: "Upsell rate", value: `${kpiStats.upsellRate.toLocaleString("ro-RO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`, icon: <TrendingUp className="h-[15px] w-[15px]" />, cls: "bg-ui-amber-bg text-ui-amber-fg" },
                  ].map((tile) => (
                    <div key={tile.label} className={`flex flex-col gap-0.5 rounded-xl px-3 py-2.5 text-xs font-medium ${tile.cls}`}>
                      <span className="mb-1 grid h-[26px] w-[26px] place-items-center rounded-lg bg-current/15" aria-hidden="true">{tile.icon}</span>
                      <b className="text-[21px] tabular-nums tracking-tight">{tile.value}</b>
                      <span>{tile.label}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            <UiButton
              variant="success"
              size="lg"
              className="w-full"
              onClick={() => { fetchOrders(searchQuery); fetchKpiData(); }}
              disabled={isSearching}
            >
              <RotateCw className={`h-4 w-4 ${isSearching ? "animate-spin" : ""}`} aria-hidden="true" />
              {isSearching ? "Se încarcă..." : "Actualizare comenzi"}
            </UiButton>
          </UiCard>

          <UiCard className="flex min-w-0 flex-col gap-3.5 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ui-t1">Comenzi pe status</h3>
              <span className="text-xs tabular-nums text-ui-t3">{statusTotal} în total</span>
            </div>
            {statsLoading ? (
              <div className="py-6 text-center"><p className="text-sm text-ui-t3">Se încarcă...</p></div>
            ) : (
              <>
                {syncErrorCount > 0 && (
                  <div className="flex items-center gap-2 rounded-[10px] bg-ui-red-bg px-3 py-2 text-[13px] font-semibold text-ui-red-fg">
                    <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-current" />
                    {syncErrorCount} Eroare sync
                    <small className="ml-auto text-xs font-medium">necesită atenție</small>
                  </div>
                )}
                <div className="flex h-3.5 gap-[3px]" role="img" aria-label="Distribuția comenzilor pe status">
                  {statusTotal === 0 && <i className="flex-1 rounded bg-ui-raised" />}
                  {STATUS_ORDER.map((key) => {
                    const count = kpiStats.ordersByStatus[key] || 0;
                    return count > 0 ? <i key={key} className={`min-w-1.5 rounded ${STATUS_BAR[key]}`} style={{ flex: count }} title={`${STATUS_LEGEND[key]}: ${count}`} /> : null;
                  })}
                </div>
                <ul className="grid grid-cols-2 gap-x-5 gap-y-2">
                  {STATUS_ORDER.map((key) => {
                    const count = kpiStats.ordersByStatus[key] || 0;
                    return (
                      <li key={key} className={`flex items-center gap-2 text-[13px] ${count === 0 ? "text-ui-t3" : "text-ui-t2"}`}>
                        <i className={`h-[9px] w-[9px] shrink-0 rounded-[3px] ${STATUS_BAR[key]}`} aria-hidden="true" />
                        <span className="flex-1">{STATUS_LEGEND[key]}</span>
                        <b className={`tabular-nums ${count === 0 ? "text-ui-t3" : key === "sync_error" ? "text-ui-red-fg" : "text-ui-t1"}`}>{count}</b>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </UiCard>

          <RevenueCompareCardNew
            data={todayRevenueData.data}
            yesterdayData={yesterdayRevenueData}
            selectedDate={revenueDay}
            granularity={todayRevenueData.granularity}
            loading={revenueLoading}
          />
        </div>
        <div className="-mt-3 flex justify-center gap-1.5 md:hidden" aria-hidden="true">
          <i className="h-1.5 w-4 rounded-[3px] bg-ui-accent" /><i className="h-1.5 w-1.5 rounded-full bg-ui-line2" /><i className="h-1.5 w-1.5 rounded-full bg-ui-line2" />
        </div>

        {/* Search and filter bar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ui-t3" aria-hidden="true" />
            <UiInput
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Caută după ID, telefon, nume, județ, oraș..."
              aria-label="Caută comenzi"
              className="pl-10 pr-16"
            />
            {isSearching && <span className="absolute right-10 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-ui-accent border-t-transparent" aria-hidden="true" />}
            {searchQuery && (
              <button onClick={handleClearSearch} aria-label="Șterge căutarea" className="absolute inset-y-0 right-0 grid w-10 place-items-center text-ui-t3 hover:text-ui-t1">
                <X className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            )}
          </div>

          {checkboxFilter(
            isStatusDropdownOpen,
            () => setIsStatusDropdownOpen(!isStatusDropdownOpen),
            selectedStatuses.length,
            <ListFilter className="h-4 w-4" aria-hidden="true" />,
            "status-filter-dropdown",
            "Filtrează după status",
            "Status",
            <UiCard className="absolute right-0 z-50 mt-2 w-64 p-3 shadow-ui">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-ui-t1">Filtrează după status</span>
                {selectedStatuses.length > 0 && (
                  <button onClick={clearStatusFilters} className="text-xs text-ui-accent-fg hover:underline">Șterge toate</button>
                )}
              </div>
              <div className="space-y-0.5">
                {STATUS_FILTER_OPTIONS.map((status) => (
                  <label key={status.value} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-ui-raised">
                    <input type="checkbox" checked={selectedStatuses.includes(status.value)} onChange={() => toggleStatus(status.value)} className="h-4 w-4 accent-ui-accent" />
                    <span className={`inline-block h-2 w-2 rounded-full ${STATUS_BAR[status.value]}`} />
                    <span className="flex-1 text-sm text-ui-t1">{status.label}</span>
                    <span className="text-xs tabular-nums text-ui-t3">{kpiStats.ordersByStatus[status.value] || 0}</span>
                  </label>
                ))}
              </div>
            </UiCard>,
          )}

          {checkboxFilter(
            isProductDropdownOpen,
            () => setIsProductDropdownOpen(!isProductDropdownOpen),
            selectedProductSkus.length,
            <Package className="h-4 w-4" aria-hidden="true" />,
            "product-filter-dropdown",
            "Filtrează după produs",
            "Produs",
            <UiCard className="absolute right-0 z-50 mt-2 w-72 p-3 shadow-ui">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-ui-t1">Filtrează după produs</span>
                {selectedProductSkus.length > 0 && (
                  <button onClick={clearProductFilters} className="text-xs text-ui-accent-fg hover:underline">Șterge toate</button>
                )}
              </div>
              <div className="max-h-64 space-y-0.5 overflow-y-auto">
                {productsList.map((product) => (
                  <label key={product.id} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 hover:bg-ui-raised">
                    <input type="checkbox" checked={selectedProductSkus.includes(product.sku)} onChange={() => toggleProduct(product.sku)} className="h-4 w-4 accent-ui-accent" />
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-sm text-ui-t1">{product.name}</span>
                      <span className="text-xs text-ui-t3">{product.sku}</span>
                    </div>
                  </label>
                ))}
                {productsList.length === 0 && <p className="py-2 text-center text-sm text-ui-t3">Nu sunt produse</p>}
              </div>
            </UiCard>,
          )}
        </div>
      </header>

      {/* Desktop table */}
      <UiCard className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-ui-raised">
              <tr>
                <th className={th}>Comandă</th>
                <th className={th}>Status</th>
                <th className={th}>Client</th>
                <th className={th}>Notă</th>
                <th className={th}>Sursă</th>
                <th className={th}>Preț</th>
                <th className={th}>Dată</th>
                <th className={th}>Acțiuni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ui-line">
              {currentOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-sm text-ui-t3">
                    {orders.length === 0 ? "Nu există comenzi încă." : "Nu există comenzi pe această pagină."}
                  </td>
                </tr>
              ) : (
                currentOrders.map((order) => (
                  <tr key={order.id} className="cursor-pointer transition-colors hover:bg-ui-raised/60" onClick={() => openViewMode(order)}>
                    <td className={td}>{orderIdButton(order)}</td>
                    <td className={td}>{statusCell(order)}</td>
                    <td className={td}>{customerCell(order)}</td>
                    <td className={td}>{noteCell(order)}</td>
                    <td className={td}>{sourceCell(order)}</td>
                    <td className={td}>{priceCell(order)}</td>
                    <td className={td}>{dateCell(order)}</td>
                    <td className={td} onClick={(e) => e.stopPropagation()}>{actionsCell(order)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </UiCard>

      {/* Phone cards */}
      <div className="space-y-3 md:hidden">
        {currentOrders.length === 0 ? (
          <UiCard className="p-6 text-center text-sm text-ui-t3">
            {orders.length === 0 ? "Nu există comenzi încă." : "Nu există comenzi pe această pagină."}
          </UiCard>
        ) : (
          currentOrders.map((order) => (
            <UiCard key={order.id} className="flex cursor-pointer flex-col gap-1.5 px-3 py-2.5" onClick={() => openViewMode(order)}>
              <div className="flex items-center gap-1.5">
                {orderIdButton(order)}
                <UiBadge tone={STATUS_TONE[order.status] ?? "amber"} dot className="!h-5 shrink-0 !px-2 !text-[11.5px]">{STATUS_LABEL[order.status] ?? "Confirmată"}</UiBadge>
                {order.status === "confirmed" && order.helpshipOrderId && (
                  <button onClick={(e) => { e.stopPropagation(); openTrackingModal(order); }} className="min-w-0 cursor-pointer" title="Click pentru detalii tracking">
                    <UiBadge tone={TRACKING_TONE[order.trackingStatus ?? ""] ?? "purple"} className="!h-5 max-w-full !px-2 !text-[10px] uppercase">
                      <span className="truncate">{order.trackingStatus ? TRACKING_LABEL[order.trackingStatus] ?? order.trackingStatus : "Urmărire"}</span>
                    </UiBadge>
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">{customerCell(order, "text-ui-blue-fg")}</div>
                {priceCell(order, true)}
              </div>
              <div className="flex items-center gap-2 text-xs text-ui-t3">
                <span className="min-w-0 truncate">{order.landingKey} · {trafficLabel(order)}</span>
                <span className="ml-auto shrink-0 tabular-nums">{new Date(order.createdAt).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
              {(order.orderNote || order.cancelledNote || order.customerIsLoyal) && noteCell(order)}
              <div className="mt-0.5">{actionsCell(order, true)}</div>
            </UiCard>
          ))
        )}
      </div>

      {totalOrders > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ui-t3">
          <span className="tabular-nums">Afișate {Math.min((currentPage - 1) * ordersPerPage + 1, totalOrders).toLocaleString("ro-RO")}–{Math.min(currentPage * ordersPerPage, totalOrders).toLocaleString("ro-RO")} din {totalOrders.toLocaleString("ro-RO")}</span>
          {totalPages > 1 && (
            <nav className="flex items-center gap-1" aria-label="Pagini">
              <button aria-label="Înapoi" onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1} className="grid h-8 min-w-8 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              {pageNumbers(currentPage, totalPages).map((n, i) =>
                n === "…" ? (
                  <span key={`gap-${i}`} className="px-1">…</span>
                ) : (
                  <button
                    key={n}
                    onClick={() => goToPage(n)}
                    aria-current={n === currentPage ? "page" : undefined}
                    className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[13px] font-medium tabular-nums ${n === currentPage ? "bg-ui-accent text-white" : "text-ui-t2 hover:bg-ui-raised"}`}
                  >
                    {n}
                  </button>
                ),
              )}
              <button aria-label="Înainte" onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages} className="grid h-8 min-w-8 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised disabled:opacity-40">
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      )}

      {/* Order windows redesigned for the new interface */}
      <DuplicateOrderWarningModal
        isOpen={isDuplicateWarningOpen}
        onClose={() => {
          setIsDuplicateWarningOpen(false);
          setSelectedOrder(null);
          setDuplicateOrders([]);
        }}
        onProceed={handleDuplicateWarningProceed}
        duplicateOrders={duplicateOrders}
        duplicateOrderDays={duplicateOrderDays}
        customerId={selectedOrder?.customerId || ""}
      />

      <HoldOrderModal
        isOpen={isHoldModalOpen}
        onClose={() => {
          setIsHoldModalOpen(false);
          setHoldOrderId(null);
        }}
        onConfirm={handleHoldConfirm}
        orderId={holdOrderId || ""}
        {...orderMeta(holdOrderId)}
      />

      <WhatsAppInfoModal info={whatsAppInfo} onClose={() => setWhatsAppInfo(null)} />

      <OrderNoteModal
        isOpen={isNoteModalOpen}
        onClose={() => {
          setIsNoteModalOpen(false);
          setNoteOrderId(null);
          setNoteOrderCurrentNote("");
        }}
        onConfirm={handleNoteConfirm}
        orderId={noteOrderId || ""}
        {...orderMeta(noteOrderId)}
        currentNote={noteOrderCurrentNote}
      />

      <CancelOrderModal
        isOpen={isCancelModalOpen}
        onClose={() => {
          setIsCancelModalOpen(false);
          setCancelOrderId(null);
        }}
        onConfirm={handleCancelConfirm}
        orderId={cancelOrderId || ""}
        {...orderMeta(cancelOrderId)}
      />

      <ConfirmScheduledOrderModal
        order={scheduledOrderToConfirm}
        isOpen={isScheduledModalOpen}
        onClose={() => {
          setIsScheduledModalOpen(false);
          setScheduledOrderToConfirm(null);
        }}
        onConfirm={handleConfirmScheduledOrder}
        isConfirming={confirming === scheduledOrderToConfirm?.id}
      />

      <SyncStatusModal
        isOpen={isSyncStatusModalOpen}
        onClose={() => {
          setIsSyncStatusModalOpen(false);
          setSyncStatusOrderId(null);
        }}
        onSync={async (newStatus: string) => {
          if (!syncStatusOrderId) return;
          const response = await fetch(`/api/orders/${syncStatusOrderId}/sync-status`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ newStatus }),
          });
          if (!response.ok) {
            const data = await response.json();
            throw new Error(data.error || "Failed to sync status");
          }
          updateOrderLocally(syncStatusOrderId, { status: newStatus as Order["status"] });
          setToast({
            isOpen: true,
            type: "success",
            message: `Status sincronizat cu succes: ${newStatus}`,
          });
        }}
        orderId={syncStatusOrderId || ""}
        {...orderMeta(syncStatusOrderId)}
      />

      <ConfirmOrderModal
        order={selectedOrder}
        isOpen={isModalOpen}
        readOnly={isViewMode}
        duplicateInfo={isViewMode ? viewDuplicateInfo : undefined}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedOrder(null);
          setIsViewMode(false);
          setViewDuplicateInfo(null);
        }}
        onConfirm={handleModalConfirm}
        onNoteSaved={() => fetchOrders(searchQuery, { silent: true })}
      />

      <ChangeOrderModal
        order={changeOrderSelected}
        isOpen={isChangeOrderModalOpen}
        onClose={() => {
          setIsChangeOrderModalOpen(false);
          setChangeOrderSelected(null);
        }}
        onConfirm={handleChangeOrderConfirm}
      />

      {/* Finalize / mark as test / delete test confirmations */}
      {isFinalizeModalOpen && (
        <UiConfirmDialog
          tone="blue"
          icon={<Zap className="h-5 w-5" />}
          title="Finalizează comanda din coadă"
          message="Sigur vrei să finalizezi această comandă fără postsale? Va fi trimisă în Helpship."
          confirmLabel="Finalizează"
          onConfirm={handleFinalizeQueue}
          onCancel={() => {
            setIsFinalizeModalOpen(false);
            setOrderToFinalize(null);
          }}
        />
      )}
      {isMarkTestModalOpen && (
        <UiConfirmDialog
          tone="red"
          icon={<FlaskConical className="h-5 w-5" />}
          title="Marchează ca test"
          message="Sigur vrei să marchezi această comandă ca test? Va fi anulată în Helpship și nu va mai fi procesată."
          confirmLabel="Marchează ca test"
          onConfirm={handleMarkTest}
          onCancel={() => {
            setIsMarkTestModalOpen(false);
            setOrderToMarkTest(null);
          }}
        />
      )}
      {isDeleteTestModalOpen && (
        <UiConfirmDialog
          tone="red"
          icon={<Trash2 className="h-5 w-5" />}
          title="Șterge comanda de test"
          message="Sigur vrei să ștergi permanent această comandă de test? Acțiunea este ireversibilă."
          confirmLabel="Șterge"
          onConfirm={handleDeleteTest}
          onCancel={() => {
            setIsDeleteTestModalOpen(false);
            setOrderToDeleteTest(null);
          }}
        />
      )}

      {/* Tracking details */}
      {isTrackingModalOpen && trackingModalOrder && (
        <UiModal
          size="md"
          title="Detalii tracking"
          icon={<Truck className="h-5 w-5" />}
          iconTone="cyan"
          subtitle={<OrderChip label={formatOrderNumber(trackingModalOrder.orderNumber, trackingModalOrder.orderSeries, trackingModalOrder.id)} status={trackingModalOrder.status} />}
          onClose={closeTrackingModal}
          footer={<UiButton onClick={closeTrackingModal}>Închide</UiButton>}
        >
          <div className="space-y-4">

            {trackingModalLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-ui-accent" />
                <span className="ml-3 text-ui-t3">Se încarcă...</span>
              </div>
            ) : trackingModalData ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl bg-ui-raised p-3">
                  <span className="text-sm text-ui-t3">Status</span>
                  <UiBadge tone={TRACKING_TONE[trackingModalData.trackingStatus ?? ""] ?? "gray"} className="uppercase">
                    {trackingModalData.trackingStatus || "Necunoscut"}
                  </UiBadge>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-ui-raised p-3">
                  <span className="text-sm text-ui-t3">AWB / Tracking</span>
                  {trackingModalData.trackingNumber ? (
                    (() => {
                      const trackingUrl = getTrackingUrl(trackingModalData.deliveryService, trackingModalData.trackingNumber);
                      return trackingUrl ? (
                        <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="font-mono text-sm text-ui-accent-fg hover:underline">
                          {trackingModalData.trackingNumber}
                        </a>
                      ) : (
                        <span className="font-mono text-sm text-ui-t1">{trackingModalData.trackingNumber}</span>
                      );
                    })()
                  ) : (
                    <span className="font-mono text-sm text-ui-t1">-</span>
                  )}
                </div>

                {trackingModalOrder.postalCode && (
                  <div className="flex items-center justify-between rounded-xl bg-ui-raised p-3">
                    <span className="text-sm text-ui-t3">Cod poștal</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(trackingModalOrder.postalCode || "");
                        setToast({ isOpen: true, type: "success", message: "Cod poștal copiat!" });
                      }}
                      className="cursor-pointer font-mono text-sm text-ui-t1 transition-colors hover:text-ui-accent-fg"
                      title="Click pentru a copia"
                    >
                      {trackingModalOrder.postalCode}
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl bg-ui-raised p-3">
                  <span className="text-sm text-ui-t3">Curier</span>
                  <span className="text-sm text-ui-t1">{trackingModalData.deliveryService || "-"}</span>
                </div>

                {/* Tracking history (live from Helpship, not stored) */}
                <div className="rounded-xl bg-ui-raised p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-ui-t3">Istoric tracking</span>
                    {trackingModalData.trackingEvents && trackingModalData.trackingEvents.length > 0 && (
                      <span className="text-xs text-ui-t3">{trackingModalData.trackingEvents.length} evenimente</span>
                    )}
                  </div>
                  {trackingModalData.trackingEvents === null ? (
                    <div className="text-sm text-ui-t3">Istoricul nu a putut fi încărcat</div>
                  ) : trackingModalData.trackingEvents.length === 0 ? (
                    <div className="text-sm text-ui-t3">Fără istoric încă</div>
                  ) : (
                    <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                      {trackingModalData.trackingEvents.map((event, i) => (
                        <li key={`${event.recordedOn}-${i}`} className={`border-l-2 pl-3 ${i === 0 ? "border-ui-accent" : "border-ui-line2"}`}>
                          <div className={`text-sm ${i === 0 ? "font-medium text-ui-t1" : "text-ui-t2"}`}>{event.description || "-"}</div>
                          {event.location && <div className="text-xs text-ui-t3">{event.location}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {trackingModalOrder.trackingUpdatedAt && (
                  <div className="pt-2 text-center text-xs text-ui-t3">
                    Ultima actualizare în DB: {new Date(trackingModalOrder.trackingUpdatedAt).toLocaleString("ro-RO")}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-ui-t3">Nu s-au putut obține datele de tracking</div>
            )}
          </div>
        </UiModal>
      )}

      <UiToast isOpen={toast.isOpen} onClose={closeToast} type={toast.type} message={toast.message} duration={3000} />
    </div>
  );
}
