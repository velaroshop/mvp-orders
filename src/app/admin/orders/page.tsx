"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSession } from "next-auth/react";
import type { Order } from "@/lib/types";
import { getTrackingUrl } from "@/lib/tracking-url";
import ConfirmOrderModal from "../components/ConfirmOrderModal";
import HoldOrderModal from "../components/HoldOrderModal";
import OrderNoteModal from "../components/OrderNoteModal";
import CancelOrderModal from "../components/CancelOrderModal";
import DuplicateOrderWarningModal from "../components/DuplicateOrderWarningModal";
import ConfirmModal from "../components/ConfirmModal";
import ConfirmScheduledOrderModal from "../components/ConfirmScheduledOrderModal";
import SyncStatusModal from "../components/SyncStatusModal";
import CallOrderModal from "../components/CallOrderModal";
import CallHistoryModal from "../components/CallHistoryModal";
import ChangeOrderModal from "../components/ChangeOrderModal";
import type { ChangeOrderData } from "../components/ChangeOrderModal";
import Toast from "../components/Toast";
import WhatsAppIcon from "../components/WhatsAppIcon";
import WhatsAppInfoModal, { type WhatsAppInfo } from "../components/WhatsAppInfoModal";
import CompactRevenueChart from "../components/CompactRevenueChart";

import { replyHasMedia, replyMediaKinds } from "../components/WhatsAppMediaList";
import { Image as ImageIcon, Mic } from "lucide-react";
import { displayPhone } from "@/lib/display-phone";
export default function AdminPage() {
  const { data: session } = useSession();
  const userRole = (session?.user as any)?.activeRole;
  const isSuperadmin = useMemo(() => {
    const isSuperadminOrg = (session?.user as any)?.isSuperadminOrg;
    return userRole === "owner" && isSuperadminOrg === true;
  }, [session]);
  const isStoreManager = userRole === "store_manager";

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
  type QuickFilter = "today" | "yesterday" | "last3days" | "wtd" | "mtd" | "all";
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("today");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [selectedLandingPage, setSelectedLandingPage] = useState("all");
  const [landingPages, setLandingPages] = useState<Array<{ id: string; name: string }>>([]);

  // Status configuration for Orders by Status card
  const statusConfig = [
    { key: "queue",      label: "Coadă",          bar: "from-violet-600 to-indigo-500",  text: "text-violet-400" },
    { key: "pending",    label: "În așteptare",   bar: "from-indigo-600 to-blue-500",    text: "text-indigo-400" },
    { key: "confirmed",  label: "Confirmată",     bar: "from-emerald-600 to-emerald-400", text: "text-emerald-400" },
    { key: "scheduled",  label: "Programată",     bar: "from-cyan-600 to-cyan-400",      text: "text-cyan-400" },
    { key: "hold",       label: "Hold",           bar: "from-orange-600 to-orange-400",  text: "text-orange-400" },
    { key: "testing",    label: "Testare",        bar: "from-blue-600 to-blue-400",      text: "text-blue-400" },
    { key: "cancelled",  label: "Anulată",        bar: "from-zinc-600 to-zinc-500",      text: "text-zinc-400" },
    { key: "sync_error", label: "Eroare sync",    bar: "from-red-600 to-rose-500",       text: "text-red-400" },
  ];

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
    setFilterStartDate(start);
    setFilterEndDate(end);
    fetchKpiData(start, end, selectedLandingPage);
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
      upsells: changes.upsells as any,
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

    updateOrderLocally(orderToMarkTest, { status: "testing" as any });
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

  return (
    <div className="max-w-7xl mx-auto space-y-5 overflow-x-hidden">
        <header className="mb-6">
          <div className="flex items-start gap-4">
            <div>
              <h1 className="page-title">Comenzi</h1>
              <p className="page-subtitle">
                {totalOrders} comenzi{searchQuery && ` (${orders.length} rezultate)`}{totalPages > 1 && ` • Pagina ${currentPage} din ${totalPages}`}
              </p>
            </div>
          </div>

          {/* KPI Card + Orders by Status + Revenue Chart */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            {/* Filters & KPIs Card - exact like dashboard */}
            <div className="card p-4 space-y-3">
              {/* Filters Section */}
              <div className="mb-3">
                <h3 className="label mb-2">Filtre</h3>

                {/* Quick Filters */}
                <div className="flex flex-wrap gap-1 mb-2">
                  {[
                    { key: "today", label: "Azi" },
                    { key: "yesterday", label: "Ieri" },
                    { key: "last3days", label: "3 zile" },
                    { key: "wtd", label: "Săptămâna" },
                    { key: "mtd", label: "Luna" },
                    { key: "all", label: "Tot" },
                  ].map((filter) => (
                    <button
                      key={filter.key}
                      onClick={() => handleQuickFilterClick(filter.key as QuickFilter)}
                      className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                        quickFilter === filter.key
                          ? "bg-indigo-600 text-white"
                          : "bg-zinc-700/60 text-zinc-300 hover:bg-zinc-700"
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {/* Date Filters + Apply Button */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="label mb-1">
                      De la
                    </label>
                    <input
                      type="date"
                      value={filterStartDate}
                      onChange={(e) => setFilterStartDate(e.target.value)}
                      className="input min-w-0 w-full text-[10px] py-1"
                    />
                  </div>
                  <div>
                    <label className="label mb-1">
                      Până la
                    </label>
                    <input
                      type="date"
                      value={filterEndDate}
                      onChange={(e) => setFilterEndDate(e.target.value)}
                      className="input min-w-0 w-full text-[10px] py-1"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      onClick={handleApplyFilters}
                      className="btn btn-primary btn-sm w-full"
                    >
                      Aplică
                    </button>
                  </div>
                </div>
              </div>

              {/* KPIs Section */}
              <div className="border-t border-zinc-700 pt-3">
                <h3 className="label mb-3">Indicatori</h3>

                {statsLoading ? (
                  <div className="text-center py-4">
                    <p className="text-muted text-sm">Se încarcă...</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Row 1: Revenue metrics */}
                    <div className="grid grid-cols-2 gap-4">
                      {/* Total Revenue */}
                      <div>
                        <p className="text-[10px] text-zinc-400 mb-0.5">Total venituri</p>
                        <p className={`text-lg font-bold text-emerald-400 ${isStoreManager ? "blur-sm select-none" : ""}`}>
                          {kpiStats.totalRevenue.toFixed(2)} <span className="text-xs text-zinc-500">RON</span>
                        </p>
                      </div>

                      {/* Average Order Value */}
                      <div>
                        <p className="text-[10px] text-zinc-400 mb-0.5">Valoare medie</p>
                        <p className={`text-lg font-bold text-white ${isStoreManager ? "blur-sm select-none" : ""}`}>
                          {kpiStats.avgOrderValue.toFixed(2)} <span className="text-xs text-zinc-500">RON</span>
                        </p>
                      </div>
                    </div>

                    {/* Row 2: Count metrics */}
                    <div className="grid grid-cols-3 gap-3">
                      {/* Orders */}
                      <div className="text-center">
                        <p className="text-[10px] text-zinc-400 mb-0.5">Comenzi</p>
                        <p className="text-lg font-bold text-white">{kpiStats.orderCount}</p>
                      </div>

                      {/* Products Sold */}
                      <div className="text-center">
                        <p className="text-[10px] text-zinc-400 mb-0.5">Produse vândute</p>
                        <p className="text-lg font-bold text-white">{kpiStats.productsSold}</p>
                      </div>

                      {/* Upsell Rate */}
                      <div className="text-center">
                        <p className="text-[10px] text-zinc-400 mb-0.5">Upsell rate</p>
                        <p className="text-lg font-bold text-white">{kpiStats.upsellRate.toFixed(1)}%</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Refresh button */}
              <div className="border-t border-zinc-700 pt-3">
                <button
                  onClick={() => { fetchOrders(searchQuery); fetchKpiData(); }}
                  disabled={isSearching}
                  className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <svg className={`w-4 h-4 ${isSearching ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  {isSearching ? "Se încarcă..." : "Actualizare comenzi"}
                </button>
              </div>
            </div>

            {/* Orders by Status Card */}
            <div className="card p-4 space-y-3">
              <h3 className="text-sm font-semibold text-white">Comenzi pe status</h3>
              {statsLoading ? (
                <div className="text-center py-6">
                  <p className="text-zinc-500 text-sm">Se încarcă...</p>
                </div>
              ) : (() => {
                const maxCount = Math.max(1, ...statusConfig.map(s => kpiStats.ordersByStatus[s.key] || 0));
                const syncErrorCount = kpiStats.ordersByStatus["sync_error"] || 0;
                return (
                  <>
                    {/* Sync Error alert banner */}
                    {syncErrorCount > 0 && (
                      <div className="flex items-center gap-2 px-3 py-2 bg-red-950/60 border border-red-700/60 rounded-lg">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
                        <span className="text-sm font-semibold text-red-400">
                          {syncErrorCount} Eroare sync{syncErrorCount > 1 ? "" : ""}
                        </span>
                        <span className="text-xs text-red-500 ml-auto">necesită atenție</span>
                      </div>
                    )}
                    <div className="space-y-2.5">
                      {statusConfig.map((status) => {
                        const count = kpiStats.ordersByStatus[status.key] || 0;
                        const isZero = count === 0;
                        const pct = (count / maxCount) * 100;
                        const isSyncError = status.key === "sync_error";
                        return (
                          <div key={status.key}>
                            <div className="flex items-center justify-between mb-1">
                              <span className={`text-sm ${isZero ? "text-zinc-400" : "text-zinc-300"}`}>
                                {status.label}
                              </span>
                              <span className={`text-sm font-bold ${isZero ? "text-zinc-400" : isSyncError && count > 0 ? "text-red-400" : status.text}`}>
                                {count}
                              </span>
                            </div>
                            <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
                              {!isZero && (
                                <div
                                  className={`h-full rounded-full bg-linear-to-r ${status.bar} transition-all duration-700`}
                                  style={{ width: `${pct}%` }}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Revenue Chart */}
            <div className="card overflow-hidden">
              <CompactRevenueChart
                data={todayRevenueData.data}
                yesterdayData={yesterdayRevenueData}
                selectedDate={revenueDay}
                granularity={todayRevenueData.granularity}
                loading={revenueLoading}
                hideRevenue={isStoreManager}
              />
            </div>
          </div>

          {/* Search and Filter Bar */}
          <div className="flex items-center gap-2">

            {/* Search input */}
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <svg
                  className="w-5 h-5 text-zinc-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Caută după ID, telefon, nume, județ, oraș..."
                className="input !pl-10 !pr-10 py-3 w-full"
              />
              {searchQuery && (
                <button
                  onClick={handleClearSearch}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-400 hover:text-white"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
              {isSearching && (
                <div className="absolute inset-y-0 right-10 flex items-center pr-3">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-500"></div>
                </div>
              )}
            </div>

            {/* Status Filter Dropdown */}
            <div className="relative status-filter-dropdown shrink-0">
              <button
                onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
                className={`btn btn-secondary flex items-center justify-center w-10 h-10 p-0 relative ${
                  selectedStatuses.length > 0 ? "ring-2 ring-indigo-500" : ""
                }`}
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                  />
                </svg>
                {selectedStatuses.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-indigo-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                    {selectedStatuses.length}
                  </span>
                )}
              </button>

              {isStatusDropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 shadow-xl z-50 bg-zinc-900 border border-zinc-700/60 rounded-xl overflow-hidden">
                  <div className="p-3">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-semibold text-white">Filtrează după status</span>
                      {selectedStatuses.length > 0 && (
                        <button
                          onClick={clearStatusFilters}
                          className="text-xs text-indigo-400 hover:text-indigo-300"
                        >
                          Șterge toate
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {[
                        { value: "queue", label: "Coadă", color: "bg-violet-600" },
                        { value: "testing", label: "Testare", color: "bg-blue-600" },
                        { value: "pending", label: "În așteptare", color: "bg-yellow-600" },
                        { value: "confirmed", label: "Confirmată", color: "bg-emerald-600" },
                        { value: "scheduled", label: "Programată", color: "bg-cyan-600" },
                        { value: "hold", label: "Hold", color: "bg-orange-600" },
                        { value: "cancelled", label: "Anulată", color: "bg-red-600" },
                        { value: "sync_error", label: "Eroare sync", color: "bg-rose-600" },
                      ].map((status) => (
                        <label
                          key={status.value}
                          className="flex items-center gap-2 cursor-pointer hover:bg-zinc-700 p-2 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={selectedStatuses.includes(status.value)}
                            onChange={() => toggleStatus(status.value)}
                            className="w-4 h-4 rounded border-zinc-600 bg-zinc-700 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className={`inline-block w-2 h-2 rounded-full ${status.color}`}></span>
                          <span className="text-sm text-white">{status.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Product Filter Dropdown */}
            <div className="relative product-filter-dropdown shrink-0">
              <button
                onClick={() => setIsProductDropdownOpen(!isProductDropdownOpen)}
                className={`btn btn-secondary flex items-center justify-center w-10 h-10 p-0 relative ${
                  selectedProductSkus.length > 0 ? "ring-2 ring-indigo-500" : ""
                }`}
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                  />
                </svg>
                {selectedProductSkus.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-indigo-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {selectedProductSkus.length}
                  </span>
                )}
              </button>

              {isProductDropdownOpen && (
                <div className="absolute right-0 mt-2 w-72 shadow-xl z-50 bg-zinc-900 border border-zinc-700/60 rounded-xl overflow-hidden">
                  <div className="p-3">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-semibold text-white">Filtrează după produs</span>
                      {selectedProductSkus.length > 0 && (
                        <button
                          onClick={clearProductFilters}
                          className="text-xs text-indigo-400 hover:text-indigo-300"
                        >
                          Șterge toate
                        </button>
                      )}
                    </div>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {productsList.map((product) => (
                        <label
                          key={product.id}
                          className="flex items-center gap-2 cursor-pointer hover:bg-zinc-700 p-2 rounded"
                        >
                          <input
                            type="checkbox"
                            checked={selectedProductSkus.includes(product.sku)}
                            onChange={() => toggleProduct(product.sku)}
                            className="w-4 h-4 rounded border-zinc-600 bg-zinc-700 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm text-white truncate">{product.name}</span>
                            <span className="text-xs text-zinc-400">{product.sku}</span>
                          </div>
                        </label>
                      ))}
                      {productsList.length === 0 && (
                        <p className="text-sm text-zinc-400 text-center py-2">Nu sunt produse</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>{/* end Search and Filter Bar */}
        </header>

        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm table-dark">
            <thead>
              <tr>
                <th className="pl-3 pr-1 py-2">Comandă</th>
                <th className="px-1 py-2">Status</th>
                <th className="px-1 py-2">Client</th>
                <th className="px-2 py-2 hidden md:table-cell">Notă</th>
                <th className="px-1 py-2 hidden lg:table-cell">Sursă</th>
                <th className="px-1 py-2">Preț</th>
                <th className="px-1 py-2 hidden sm:table-cell">Dată</th>
                <th className="px-1 py-2">Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {currentOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-3 py-6 text-center text-sm text-zinc-400"
                  >
                    {orders.length === 0 ? "Nu există comenzi încă." : "Nu există comenzi pe această pagină."}
                  </td>
                </tr>
              ) : (
                currentOrders.map((order, orderIndex) => (
                  <tr
                    key={order.id}
                    className="border-t border-zinc-700 text-xs text-zinc-300 last:border-b hover:bg-zinc-700/50 cursor-pointer"
                    onClick={async () => {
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
                    }}
                  >
                    {/* Order ID */}
                    <td className="pl-3 pr-1 py-1.5">
                      <button
                        className="font-medium text-white text-xs hover:text-emerald-400 cursor-pointer transition-colors"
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
                    </td>

                    {/* Status */}
                    <td className="px-1 py-1.5">
                      <div className="flex flex-col gap-0.5">
                        {/* Tracking Status - shown for confirmed orders, clickable */}
                        {order.status === "confirmed" && order.helpshipOrderId && (
                          <button
                            onClick={() => openTrackingModal(order)}
                            className={`inline-flex w-fit rounded px-1 py-0.5 text-[9px] font-medium uppercase tracking-tight whitespace-nowrap cursor-pointer hover:opacity-80 transition-opacity ${
                              order.trackingStatus === "Delivered"
                                ? "bg-green-900/50 text-green-300 border border-green-700"
                                : order.trackingStatus === "InTransit"
                                ? "bg-blue-900/50 text-blue-300 border border-blue-700"
                                : order.trackingStatus === "OnDelivery"
                                ? "bg-cyan-900/50 text-cyan-300 border border-cyan-700"
                                : order.trackingStatus === "Returned"
                                ? "bg-red-900/50 text-red-300 border border-red-700"
                                : order.trackingStatus === "Returning"
                                ? "bg-orange-900/50 text-orange-300 border border-orange-700"
                                : order.trackingStatus === "WrongAddress"
                                ? "bg-amber-900/50 text-amber-300 border border-amber-700"
                                : order.trackingStatus === "Disruptions"
                                ? "bg-rose-900/50 text-rose-300 border border-rose-700"
                                : order.trackingStatus === "Cancelled"
                                ? "bg-zinc-800 text-zinc-400 border border-zinc-600"
                                : "bg-purple-900/50 text-purple-300 border border-purple-700"
                            }`}
                            title="Click pentru detalii tracking"
                          >
                            {order.trackingStatus
                              ? (order.trackingStatus === "InTransit" ? "În tranzit" :
                                 order.trackingStatus === "Delivered" ? "Livrat" :
                                 order.trackingStatus === "Returned" ? "Returnat" :
                                 order.trackingStatus === "Returning" ? "În retur" :
                                 order.trackingStatus === "OnDelivery" ? "La livrare" :
                                 order.trackingStatus === "WrongAddress" ? "Adresă greșită" :
                                 order.trackingStatus === "Disruptions" ? "Probleme" :
                                 order.trackingStatus === "Cancelled" ? "Anulat" :
                                 order.trackingStatus)
                              : "📦 Urmărire"}
                          </button>
                        )}
                        <span
                          className={`badge ${
                            order.status === "queue" ? "badge-purple" :
                            order.status === "testing" ? "badge-blue" :
                            order.status === "confirmed" ? "badge-green" :
                            order.status === "scheduled" ? "badge-blue" :
                            order.status === "cancelled" ? "badge-red" :
                            order.status === "hold" ? "badge-orange" :
                            order.status === "sync_error" ? "badge-red" :
                            "badge-yellow"
                          }`}
                        >
                          {order.status === "queue"
                            ? "Coadă"
                            : order.status === "testing"
                            ? "🧪 Testare"
                            : order.status === "pending"
                            ? "În așteptare"
                            : order.status === "scheduled"
                            ? "Programată"
                            : order.status === "cancelled"
                            ? "Anulată"
                            : order.status === "hold"
                            ? "Hold"
                            : order.status === "sync_error"
                            ? "Eroare sync"
                            : "Confirmată"}
                        </span>
                        {/* Show metadata (hidden on mobile) */}
                        {order.status === "pending" && (order.fromPartialId || order.promotedFromTesting) && (
                          <span className="text-[9px] font-medium hidden sm:inline-block">
                            {order.fromPartialId ? (
                              <span className="text-emerald-400">Parțial</span>
                            ) : (
                              <span className="text-amber-400">Test</span>
                            )}
                          </span>
                        )}
                        {order.status === "confirmed" && (
                          <span className="text-[9px] text-zinc-400 hidden sm:inline-block truncate max-w-24">
                            {order.confirmerName}
                            {(order.source === "partial" || order.fromPartialId) && (
                              <span className="text-emerald-400 ml-0.5">(Parțial)</span>
                            )}
                          </span>
                        )}
                        {order.status === "cancelled" && order.cancellerName && (
                          <span className="text-[9px] text-zinc-400 hidden sm:inline-block truncate max-w-20">
                            {order.cancellerName}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Customer */}
                    <td className="px-1 py-1.5">
                      <div className="flex items-start gap-1.5">
                        <div>
                          <div className="flex items-center gap-1">
                            {order.customerIsLoyal && (
                              <span className="shrink-0 text-emerald-400 text-sm leading-none" title="Client fidel">★</span>
                            )}
                            <p className="font-medium text-white text-sm truncate max-w-36">{order.fullName}</p>
                            {order.whatsappConfirmedAt && (
                              <button
                                type="button"
                                className="shrink-0 text-[#25D366] hover:brightness-125"
                                title={order.fromPartialId ? "Finalizată de client pe WhatsApp" : "Confirmat pe WhatsApp"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWhatsAppInfo({
                                    title: order.fromPartialId ? "Finalizată de client pe WhatsApp" : "Confirmat pe WhatsApp",
                                    color: "text-[#25D366]",
                                    date: new Date(order.whatsappConfirmedAt!).toLocaleString("ro-RO"),
                                    message: order.fromPartialId
                                      ? "Clientul a început comanda pe site, nu a trimis-o, iar pe WhatsApp a apăsat „Da, finalizez comanda”. Comanda trebuie confirmată telefonic ca oricare alta."
                                      : "Clientul a apăsat butonul Confirm comanda.",
                                  });
                                }}
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {order.whatsappRescheduleAt && (
                              <button
                                type="button"
                                className="shrink-0 text-fuchsia-400 hover:brightness-125"
                                title="Vrea livrare în altă zi"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWhatsAppInfo({
                                    title: "Vrea livrare în altă zi",
                                    color: "text-fuchsia-400",
                                    date: new Date(order.whatsappRescheduleAt!).toLocaleString("ro-RO"),
                                    message: "Clientul vrea livrarea în altă zi decât cea comunicată.",
                                    hint: "Sună-l ca să nu renunțe la comandă.",
                                  });
                                }}
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {order.whatsappModifyAt && (
                              <button
                                type="button"
                                className="shrink-0 text-cyan-400 hover:brightness-125"
                                title="Vrea să modifice comanda"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWhatsAppInfo({
                                    title: "Vrea să modifice comanda",
                                    color: "text-cyan-400",
                                    date: new Date(order.whatsappModifyAt!).toLocaleString("ro-RO"),
                                    message: "Clientul vrea să modifice comanda.",
                                    hint: "Verifică dacă a scris ce anume și sună-l pentru confirmare.",
                                  });
                                }}
                              >
                                <WhatsAppIcon className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {order.whatsappReply && (
                              <button
                                type="button"
                                className="shrink-0 flex items-center gap-0.5 text-orange-400 hover:text-orange-300"
                                title={
                                  replyMediaKinds(order.whatsappReply).image && replyMediaKinds(order.whatsappReply).audio
                                    ? "Imagine și mesaj vocal de la client pe WhatsApp"
                                    : replyMediaKinds(order.whatsappReply).image
                                    ? "Imagine de la client pe WhatsApp"
                                    : replyMediaKinds(order.whatsappReply).audio
                                    ? "Mesaj vocal de la client pe WhatsApp"
                                    : "Mesaj de la client pe WhatsApp"
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWhatsAppInfo({
                                    title: "Mesaj de la client",
                                    color: "text-orange-400",
                                    date: new Date(order.whatsappReplyAt || order.createdAt).toLocaleString("ro-RO"),
                                    message: order.whatsappReply!,
                                    mediaTarget: replyHasMedia(order.whatsappReply) ? { kind: "order", id: order.id } : undefined,
                                  });
                                }}
                              >
                                {replyHasMedia(order.whatsappReply) ? (
                                  <>
                                    {replyMediaKinds(order.whatsappReply).image && <ImageIcon className="w-3.5 h-3.5" />}
                                    {replyMediaKinds(order.whatsappReply).audio && <Mic className="w-3.5 h-3.5" />}
                                  </>
                                ) : (
                                  <WhatsAppIcon className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          <p className="text-zinc-400 text-sm">{displayPhone(order.phone)}</p>
                          {order.customerIsLoyal && (
                            <p className="text-emerald-400 text-[10px] font-semibold">
                              FIDEL · {order.customerDeliveredCount} {order.customerDeliveredCount === 1 ? "livrată" : "livrate"}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Order Note */}
                    <td className="px-2 py-1.5 hidden md:table-cell">
                      <div className="flex flex-col gap-1">
                        {/* Loyal customer - Green styling */}
                        {order.customerIsLoyal && (
                          <div className="bg-emerald-500/20 border border-emerald-500/50 rounded px-1.5 py-0.5 w-fit">
                            <p className="text-emerald-300 text-[10px] font-medium">
                              CLIENT FIDEL · {order.customerDeliveredCount} {order.customerDeliveredCount === 1 ? "livrată" : "livrate"}
                            </p>
                          </div>
                        )}
                        {/* Cancel Note - Red styling */}
                        {order.cancelledNote && (
                          <div className="bg-red-500/20 border border-red-500/50 rounded px-1.5 py-0.5 w-fit">
                            {order.cancelledNote.split("\n").map((line, idx) => (
                              <p key={idx} className="text-red-300 text-[10px] font-medium">
                                {line}
                              </p>
                            ))}
                          </div>
                        )}
                        {/* Regular Order Note */}
                        {order.orderNote && (() => {
                          const lines = order.orderNote.split("\n");
                          const firstLine = lines[0]?.trim() || "";
                          const remainingLines = lines.slice(1).filter(Boolean);
                          const isOK = firstLine === "OK";
                          const isTry1 = firstLine === "TRY 1";
                          const isTry2 = firstLine === "TRY 2";
                          const isTry3 = firstLine === "TRY 3";
                          const isAnuleaza = firstLine === "ANULEAZA";
                          const isNrIncorect = firstLine === "NR. INCORECT" || firstLine === "NR. GRESIT";
                          const isDuplicat = firstLine === "DUPLICAT";
                          const isPredefined = isOK || isTry1 || isTry2 || isTry3 || isAnuleaza || isNrIncorect || isDuplicat;

                          if (!isPredefined) {
                            return (
                              <div className="bg-yellow-500/20 border border-yellow-500/50 rounded px-1.5 py-0.5 w-fit">
                                {lines.map((line, idx) => (
                                  <p key={idx} className="text-yellow-300 text-[10px] font-medium">{line}</p>
                                ))}
                              </div>
                            );
                          }

                          return (
                            <div className="flex flex-col gap-1 items-start">
                              {isOK && <span className="bg-emerald-600 text-white rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {isTry1 && <span className="bg-yellow-400 text-yellow-950 rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {isTry2 && <span className="bg-orange-500 text-white rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {isTry3 && <span className="bg-red-500 text-white rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {isAnuleaza && <span className="bg-red-600 text-white rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {isNrIncorect && <span className="bg-red-600 text-white rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {isDuplicat && <span className="bg-purple-500 text-white rounded px-1.5 py-0.5 text-[10px] font-semibold w-fit">{firstLine}</span>}
                              {remainingLines.map((line, idx) => (
                                <div key={idx} className="bg-yellow-500/20 border border-yellow-500/50 rounded px-1.5 py-0.5 w-fit">
                                  <p className="text-yellow-300 text-[10px] font-medium">{line}</p>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                        {/* Show dash if no notes */}
                        {!order.orderNote && !order.cancelledNote && (
                          <span className="text-zinc-500 text-[10px]">—</span>
                        )}
                      </div>
                    </td>

                    {/* Order Source */}
                    <td className="px-1 py-1.5 hidden lg:table-cell">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-zinc-300 font-medium uppercase">
                          {order.landingKey}
                        </span>
                        <span className="text-zinc-400 text-[10px]">
                          {(() => {
                            // Determine traffic source
                            let trafficSource = "Organic";
                            const fromPartial = order.source === "partial" || !!order.fromPartialId;

                            // Check for paid traffic sources (priority order)
                            if (order.fbclid || order.trackingData?.utm_source === 'facebook') {
                              trafficSource = "Facebook";
                            } else if (order.gclid || order.trackingData?.utm_source === 'google') {
                              trafficSource = "Google";
                            } else if (order.ttclid || order.trackingData?.utm_source === 'tiktok') {
                              trafficSource = "TikTok";
                            } else if (order.trackingData?.utm_source === 'thank-you') {
                              trafficSource = "Thank you";
                            } else if (order.trackingData?.utm_source === 'reduxio-home') {
                              trafficSource = "Homepage";
                            } else if (order.trackingData?.utm_source) {
                              trafficSource = order.trackingData.utm_source.charAt(0).toUpperCase() +
                                            order.trackingData.utm_source.slice(1);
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
                            return modifiers.length > 0
                              ? `${trafficSource} + ${modifiers.join(" + ")}`
                              : trafficSource;
                          })()}
                        </span>
                      </div>
                    </td>

                    {/* Price */}
                    <td className="px-1 py-1.5">
                      {(() => {
                        const productSubtotal = order.subtotal || 0;
                        const shipping = order.shippingCost || 0;
                        const upsellsTotal = order.upsells?.reduce((sum: number, upsell: any) => {
                          return sum + ((upsell.price || 0) * (upsell.quantity || 1));
                        }, 0) || 0;
                        const total = productSubtotal + shipping + upsellsTotal;

                        const upsellsArray = Array.isArray(order.upsells) ? order.upsells : [];
                        const preTotal = upsellsArray
                          .filter((upsell: any) => !upsell.type || upsell.type === "presale")
                          .reduce((sum: number, upsell: any) => sum + ((upsell.price || 0) * (upsell.quantity || 1)), 0);
                        const postTotal = upsellsArray
                          .filter((upsell: any) => upsell.type === "postsale")
                          .reduce((sum: number, upsell: any) => sum + ((upsell.price || 0) * (upsell.quantity || 1)), 0);

                        return (
                          <div className="space-y-0.5">
                            <p className="font-bold text-white text-xs whitespace-nowrap">
                              {total.toFixed(2)} RON
                            </p>
                            <div className="text-[10px] text-zinc-400 space-y-0.5 hidden md:block">
                              <p>Prod: {order.subtotal.toFixed(2)} ({order.productQuantity || 1}x)</p>
                              {preTotal > 0 && (
                                <p className="font-semibold text-emerald-400">
                                  PRE: {preTotal.toFixed(2)}
                                </p>
                              )}
                              {postTotal > 0 && (
                                <p className="font-semibold text-purple-400">
                                  POST: {postTotal.toFixed(2)}
                                </p>
                              )}
                              <p>Transp: {order.shippingCost.toFixed(2)}</p>
                            </div>
                          </div>
                        );
                      })()}
                    </td>

                    {/* Date */}
                    <td className="px-1 py-1.5 hidden sm:table-cell">
                      <div className="flex flex-col">
                        <span className="text-zinc-300 text-[10px]">{new Date(order.createdAt).toLocaleDateString("ro-RO", { year: "numeric", month: "2-digit", day: "2-digit" })}</span>
                        <span className="text-zinc-300 text-[10px]">{new Date(order.createdAt).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-1 py-1.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-col gap-1">
                        {/* CONFIRM Button - Compact icon on mobile, text on desktop */}
                        {/* Disabled for: queue, testing, confirmed, cancelled, sync_error */}
                        <button
                          onClick={() => handleActionClick(order.id, "confirm")}
                          disabled={order.status === "queue" || order.status === "testing" || order.status === "confirmed" || order.status === "cancelled" || order.status === "sync_error" || confirming === order.id}
                          title={order.status === "confirmed" ? "✓ CONFIRMATĂ" : order.status === "queue" ? "COADĂ" : order.status === "testing" ? "TESTARE" : order.status === "cancelled" ? "ANULATĂ" : order.status === "sync_error" ? "EROARE SYNC" : order.status === "scheduled" ? "CONFIRMĂ ACUM" : "CONFIRMĂ"}
                          className={`rounded px-1.5 py-0.5 text-[10px] sm:text-[10px] font-bold uppercase tracking-wide transition-all whitespace-nowrap w-fit ${
                            order.status === "queue"
                              ? "bg-zinc-700 text-zinc-500 cursor-not-allowed"
                              : order.status === "testing"
                              ? "bg-zinc-700 text-zinc-500 cursor-not-allowed"
                              : order.status === "confirmed"
                              ? "bg-zinc-700 text-zinc-500 cursor-not-allowed"
                              : order.status === "cancelled"
                              ? "bg-zinc-700 text-zinc-500 cursor-not-allowed"
                              : order.status === "sync_error"
                              ? "bg-zinc-700 text-zinc-500 cursor-not-allowed"
                              : order.status === "scheduled"
                              ? "bg-cyan-600 text-white hover:bg-cyan-700"
                              : "bg-indigo-600 text-white hover:bg-indigo-700"
                          }`}
                        >
                          <span className="hidden sm:inline">{confirming === order.id ? "..." : order.status === "confirmed" ? "✓" : order.status === "queue" ? "COADĂ" : order.status === "testing" ? "🧪" : order.status === "cancelled" ? "✕" : order.status === "sync_error" ? "⚠" : order.status === "scheduled" ? "ACUM" : "CONFIRMĂ"}</span>
                          <span className="sm:hidden">✓</span>
                        </button>

                        {/* Actions Dropdown - Compact */}
                        <div className="relative actions-dropdown">
                          <button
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
                            title="Acțiuni"
                            className="rounded bg-zinc-700/60 px-1.5 py-0.5 text-[10px] sm:text-[10px] font-medium text-white hover:bg-zinc-700"
                          >
                            <span className="hidden sm:inline">Acțiuni ▼</span>
                            <span className="sm:hidden">⋮</span>
                          </button>
                          {openDropdown === order.id && (
                            <div
                              style={{
                                position: 'fixed',
                                top: dropdownPos.openUp ? undefined : dropdownPos.top,
                                bottom: dropdownPos.openUp ? (window.innerHeight - dropdownPos.top) + 4 : undefined,
                                left: Math.max(4, dropdownPos.left),
                              }}
                              className="w-48 bg-zinc-700 border border-zinc-600 rounded-md shadow-lg z-50"
                            >
                              <div className="py-1">
                                {/* Hide Order Confirm for testing, cancelled, sync_error orders */}
                                {order.status !== "testing" && order.status !== "cancelled" && order.status !== "sync_error" && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "confirm")}
                                    disabled={order.status === "queue" || confirming === order.id}
                                    className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-600 disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    {confirming === order.id ? "Confirmă..." : "Confirmă"}
                                  </button>
                                )}
                                {/* "Suna clientul" button — HIDDEN: AI phone calls feature disabled temporarily */}
                                <button
                                  onClick={() => handleActionClick(order.id, "cancel")}
                                  className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-600"
                                >
                                  Anulează
                                </button>
                                <button
                                  onClick={() => handleActionClick(order.id, "uncancel")}
                                  disabled={order.status !== "cancelled"}
                                  className={`w-full text-left px-3 py-2 text-xs ${
                                    order.status !== "cancelled"
                                      ? "text-zinc-500 cursor-not-allowed"
                                      : "text-zinc-200 hover:bg-zinc-600"
                                  }`}
                                >
                                  Restabilește
                                </button>
                                <button
                                  onClick={() => handleActionClick(order.id, "hold")}
                                  className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-600"
                                >
                                  Pune Hold
                                </button>
                                <button
                                  onClick={() => handleActionClick(order.id, "unhold")}
                                  disabled={order.status !== "hold"}
                                  className={`w-full text-left px-3 py-2 text-xs ${
                                    order.status !== "hold"
                                      ? "text-zinc-500 cursor-not-allowed"
                                      : "text-zinc-200 hover:bg-zinc-600"
                                  }`}
                                >
                                  Scoate Hold
                                </button>
                                <button
                                  onClick={() => handleActionClick(order.id, "note")}
                                  className="w-full text-left px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-600"
                                >
                                  Notă
                                </button>
                                {order.customerId && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "blacklist")}
                                    className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-red-900/30 font-medium border-t border-zinc-600"
                                  >
                                    🚫 Blacklist Client
                                  </button>
                                )}
                                {(order.status === "pending" || order.status === "confirmed" || order.status === "hold") && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "change")}
                                    className="w-full text-left px-3 py-2 text-xs text-amber-400 hover:bg-amber-900/30 font-medium border-t border-zinc-600"
                                  >
                                    Modifică Comanda
                                  </button>
                                )}
                                {order.helpshipOrderId && (
                                  <>
                                    <button
                                      onClick={() => handleActionClick(order.id, "sync-status")}
                                      className="w-full text-left px-3 py-2 text-xs text-blue-400 hover:bg-blue-900/30 font-medium border-t border-zinc-600"
                                    >
                                      Sync from Helpship
                                    </button>
                                    {order.status === "confirmed" && (
                                      <button
                                        onClick={() => handleActionClick(order.id, "sync-tracking")}
                                        className="w-full text-left px-3 py-2 text-xs text-cyan-400 hover:bg-cyan-900/30 font-medium"
                                      >
                                        📦 Sync Tracking
                                      </button>
                                    )}
                                  </>
                                )}
                                {order.status === "queue" && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "finalize")}
                                    className="w-full text-left px-3 py-2 text-xs text-violet-400 hover:bg-violet-900/30 font-medium border-t border-zinc-600"
                                  >
                                    ⚡ Finalize Queue
                                  </button>
                                )}
                                {order.status === "testing" && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "promote")}
                                    className="w-full text-left px-3 py-2 text-xs text-indigo-400 hover:bg-indigo-900/30 font-medium border-t border-zinc-600"
                                  >
                                    🚀 Make Real Order
                                  </button>
                                )}
                                {order.status === "sync_error" && (
                                  <>
                                    {order.syncErrorMessage && (
                                      <div className="px-3 py-2 text-xs text-rose-400 bg-rose-900/20 border-t border-zinc-600">
                                        <span className="font-medium">Eroare:</span> {order.syncErrorMessage}
                                      </div>
                                    )}
                                    <button
                                      onClick={() => handleActionClick(order.id, "resync")}
                                      className="w-full text-left px-3 py-2 text-xs text-indigo-400 hover:bg-indigo-900/30 font-medium border-t border-zinc-600"
                                    >
                                      🔄 Resync to Helpship
                                    </button>
                                  </>
                                )}
                                {isSuperadmin && order.status !== "testing" && order.status !== "confirmed" && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "mark-test")}
                                    className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-red-900/30 font-medium border-t border-zinc-600"
                                  >
                                    🧪 Mark as Test
                                  </button>
                                )}
                                {isSuperadmin && order.status === "testing" && (
                                  <button
                                    onClick={() => handleActionClick(order.id, "delete-test")}
                                    className="w-full text-left px-3 py-2 text-xs text-red-400 hover:bg-red-900/30 font-medium border-t border-zinc-600"
                                  >
                                    🗑️ Delete Test Order
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Order count when no pagination needed */}
        {totalPages <= 1 && totalOrders > 0 && (
          <div className="mt-4 text-sm text-zinc-400 text-center">
            {totalOrders} {totalOrders === 1 ? "comandă" : "comenzi"}
          </div>
        )}

        {/* Pagination Controls - Simple Previous/Next */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between">
            <div className="text-sm text-zinc-400">
              Afișare {(currentPage - 1) * ordersPerPage + 1}-{Math.min(currentPage * ordersPerPage, totalOrders)} din {totalOrders} comenzi
            </div>

            <div className="flex gap-2">
              {/* First page button */}
              <button
                onClick={() => goToPage(1)}
                disabled={currentPage === 1}
                className="btn btn-secondary btn-sm"
              >
                «
              </button>

              {/* Previous button */}
              <button
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="btn btn-secondary btn-sm"
              >
                ← Anterior
              </button>

              {/* Next button */}
              <button
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="btn btn-secondary btn-sm"
              >
                Următor →
              </button>

              {/* Last page button */}
              <button
                onClick={() => goToPage(totalPages)}
                disabled={currentPage === totalPages}
                className="btn btn-secondary btn-sm"
              >
                »
              </button>
            </div>
          </div>
        )}

              {/* Duplicate Warning Modal */}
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

              {/* Confirm Order Modal */}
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

              {/* Hold Order Modal */}
              <HoldOrderModal
                isOpen={isHoldModalOpen}
                onClose={() => {
                  setIsHoldModalOpen(false);
                  setHoldOrderId(null);
                }}
                onConfirm={handleHoldConfirm}
                orderId={holdOrderId || ""}
              />

              <WhatsAppInfoModal info={whatsAppInfo} onClose={() => setWhatsAppInfo(null)} />

              {/* Order Note Modal */}
              <OrderNoteModal
                isOpen={isNoteModalOpen}
                onClose={() => {
                  setIsNoteModalOpen(false);
                  setNoteOrderId(null);
                  setNoteOrderCurrentNote("");
                }}
                onConfirm={handleNoteConfirm}
                orderId={noteOrderId || ""}
                currentNote={noteOrderCurrentNote}
              />

              {/* Cancel Order Modal */}
              <CancelOrderModal
                isOpen={isCancelModalOpen}
                onClose={() => {
                  setIsCancelModalOpen(false);
                  setCancelOrderId(null);
                }}
                onConfirm={handleCancelConfirm}
                orderId={cancelOrderId || ""}
              />

              {/* Change Order Modal */}
              <ChangeOrderModal
                order={changeOrderSelected}
                isOpen={isChangeOrderModalOpen}
                onClose={() => {
                  setIsChangeOrderModalOpen(false);
                  setChangeOrderSelected(null);
                }}
                onConfirm={handleChangeOrderConfirm}
              />

              {/* Finalize Queue Modal */}
              <ConfirmModal
                isOpen={isFinalizeModalOpen}
                onClose={() => {
                  setIsFinalizeModalOpen(false);
                  setOrderToFinalize(null);
                }}
                onConfirm={handleFinalizeQueue}
                title="Finalize Queue Order"
                message="Are you sure you want to finalize this order without postsale? The order will be synced to Helpship."
                confirmText="Finalize"
                cancelText="Cancel"
                confirmButtonClass="bg-violet-600 hover:bg-violet-700"
                isProcessing={isFinalizing}
              />

              {/* Mark as Test Modal */}
              <ConfirmModal
                isOpen={isMarkTestModalOpen}
                onClose={() => {
                  setIsMarkTestModalOpen(false);
                  setOrderToMarkTest(null);
                }}
                onConfirm={handleMarkTest}
                title="Mark as Test"
                message="Sigur vrei să marchezi această comandă ca test? Va fi anulată în Helpship și nu va mai fi procesată."
                confirmText="Mark as Test"
                cancelText="Cancel"
                confirmButtonClass="bg-red-600 hover:bg-red-700"
                isProcessing={isMarkingTest}
              />

              {/* Delete Test Order Modal */}
              <ConfirmModal
                isOpen={isDeleteTestModalOpen}
                onClose={() => {
                  setIsDeleteTestModalOpen(false);
                  setOrderToDeleteTest(null);
                }}
                onConfirm={handleDeleteTest}
                title="Delete Test Order"
                message="Sigur vrei să ștergi permanent această comandă de test? Acțiunea este ireversibilă."
                confirmText="Delete"
                cancelText="Cancel"
                confirmButtonClass="bg-red-600 hover:bg-red-700"
                isProcessing={isDeletingTest}
              />

              {/* Confirm Scheduled Order Modal */}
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

              {/* Sync Status Modal */}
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
                  updateOrderLocally(syncStatusOrderId, { status: newStatus as any });
                  setToast({
                    isOpen: true,
                    type: "success",
                    message: `Status sincronizat cu succes: ${newStatus}`,
                  });
                }}
                orderId={syncStatusOrderId || ""}
              />

              {/* Call modals — HIDDEN: AI phone calls feature disabled temporarily */}

              {/* Tracking Details Modal */}
              {isTrackingModalOpen && trackingModalOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
                  <div className="bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl w-full max-w-md mx-4">
                    <div className="flex items-center justify-between p-4 border-b border-zinc-700">
                      <h3 className="text-lg font-semibold text-white">Detalii Tracking</h3>
                      <button
                        onClick={() => {
                          setIsTrackingModalOpen(false);
                          setTrackingModalOrder(null);
                          setTrackingModalData(null);
                        }}
                        className="text-zinc-400 hover:text-white transition-colors"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div className="p-4 space-y-4">
                      {/* Order Info */}
                      <div className="text-sm text-zinc-400">
                        Comandă: <span className="text-white font-medium">{formatOrderNumber(trackingModalOrder.orderNumber, trackingModalOrder.orderSeries, trackingModalOrder.id)}</span>
                      </div>

                      {trackingModalLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
                          <span className="ml-3 text-zinc-400">Se încarcă...</span>
                        </div>
                      ) : trackingModalData ? (
                        <div className="space-y-3">
                          {/* Tracking Status */}
                          <div className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg">
                            <span className="text-zinc-400 text-sm">Status</span>
                            <span className={`px-2 py-1 rounded text-xs font-medium uppercase ${
                              trackingModalData.trackingStatus === "Delivered"
                                ? "bg-green-900/50 text-green-300"
                                : trackingModalData.trackingStatus === "InTransit"
                                ? "bg-blue-900/50 text-blue-300"
                                : trackingModalData.trackingStatus === "OnDelivery"
                                ? "bg-cyan-900/50 text-cyan-300"
                                : trackingModalData.trackingStatus === "Returned"
                                ? "bg-red-900/50 text-red-300"
                                : trackingModalData.trackingStatus === "Returning"
                                ? "bg-orange-900/50 text-orange-300"
                                : trackingModalData.trackingStatus === "WrongAddress"
                                ? "bg-amber-900/50 text-amber-300"
                                : trackingModalData.trackingStatus === "Disruptions"
                                ? "bg-rose-900/50 text-rose-300"
                                : "bg-zinc-700 text-zinc-300"
                            }`}>
                              {trackingModalData.trackingStatus || "Necunoscut"}
                            </span>
                          </div>

                          {/* Tracking Number */}
                          <div className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg">
                            <span className="text-zinc-400 text-sm">AWB / Tracking</span>
                            {trackingModalData.trackingNumber ? (
                              (() => {
                                const trackingUrl = getTrackingUrl(trackingModalData.deliveryService, trackingModalData.trackingNumber);
                                return trackingUrl ? (
                                  <a
                                    href={trackingUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-cyan-400 hover:text-cyan-300 font-mono text-sm flex items-center gap-1 transition-colors"
                                  >
                                    {trackingModalData.trackingNumber}
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                  </a>
                                ) : (
                                  <span className="text-white font-mono text-sm">{trackingModalData.trackingNumber}</span>
                                );
                              })()
                            ) : (
                              <span className="text-white font-mono text-sm">-</span>
                            )}
                          </div>

                          {/* Postal Code */}
                          {trackingModalOrder.postalCode && (
                            <div className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg">
                              <span className="text-zinc-400 text-sm">Cod poștal</span>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(trackingModalOrder.postalCode || "");
                                  setToast({
                                    isOpen: true,
                                    type: "success",
                                    message: "Cod poștal copiat!",
                                  });
                                }}
                                className="text-white font-mono text-sm hover:text-cyan-400 transition-colors cursor-pointer flex items-center gap-1"
                                title="Click pentru a copia"
                              >
                                {trackingModalOrder.postalCode}
                                <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                </svg>
                              </button>
                            </div>
                          )}

                          {/* Delivery Service */}
                          <div className="flex items-center justify-between p-3 bg-zinc-800 rounded-lg">
                            <span className="text-zinc-400 text-sm">Curier</span>
                            <span className="text-white text-sm">
                              {trackingModalData.deliveryService || "-"}
                            </span>
                          </div>

                          {/* Tracking History (live from Helpship, not stored) */}
                          <div className="p-3 bg-zinc-800 rounded-lg">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-zinc-400 text-sm">Istoric tracking</span>
                              {trackingModalData.trackingEvents && trackingModalData.trackingEvents.length > 0 && (
                                <span className="text-xs text-zinc-400">{trackingModalData.trackingEvents.length} evenimente</span>
                              )}
                            </div>
                            {trackingModalData.trackingEvents === null ? (
                              <div className="text-sm text-zinc-400">Istoricul nu a putut fi încărcat</div>
                            ) : trackingModalData.trackingEvents.length === 0 ? (
                              <div className="text-sm text-zinc-400">Fără istoric încă</div>
                            ) : (
                              <ul className="max-h-64 overflow-y-auto space-y-2 pr-1">
                                {trackingModalData.trackingEvents.map((event, i) => (
                                  <li
                                    key={`${event.recordedOn}-${i}`}
                                    className={`pl-3 border-l-2 ${i === 0 ? "border-cyan-500" : "border-zinc-600"}`}
                                  >
                                    <div className={`text-sm ${i === 0 ? "text-white font-medium" : "text-zinc-300"}`}>
                                      {event.description || "-"}
                                    </div>
                                    {event.location && <div className="text-xs text-zinc-400">{event.location}</div>}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* Last Updated */}
                          {trackingModalOrder.trackingUpdatedAt && (
                            <div className="text-xs text-zinc-500 text-center pt-2">
                              Ultima actualizare în DB: {new Date(trackingModalOrder.trackingUpdatedAt).toLocaleString("ro-RO")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-8 text-zinc-400">
                          Nu s-au putut obține datele de tracking
                        </div>
                      )}
                    </div>
                    <div className="flex justify-end gap-2 p-4 border-t border-zinc-700">
                      <button
                        onClick={() => {
                          setIsTrackingModalOpen(false);
                          setTrackingModalOrder(null);
                          setTrackingModalData(null);
                        }}
                        className="px-4 py-2 text-sm font-medium text-zinc-300 bg-zinc-800 border border-zinc-600 rounded-lg hover:bg-zinc-700 transition-colors"
                      >
                        Închide
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Toast Notifications */}
              <Toast
                isOpen={toast.isOpen}
                onClose={() => setToast({ ...toast, isOpen: false })}
                type={toast.type}
                message={toast.message}
                duration={3000}
              />
        </div>
        );
      }

