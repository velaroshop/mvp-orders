"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Ban, Calculator, PackageSearch, Truck, Calendar, Check, ChevronDown, ExternalLink, PackageCheck, Pause, ShoppingCart, Banknote, Star } from "lucide-react";
import type { Customer, Order } from "@/lib/types";
import { getTrackingUrl } from "@/lib/tracking-url";
import ConfirmOrderModal from "../../components/new-order-modals/ConfirmOrderModalNew";
import { CancelOrderModalNew as CancelOrderModal } from "../../components/new-order-modals/NoteLinesModal";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField, UiTextarea } from "@/components/ui-new/Field";
import UiModal from "@/components/ui-new/Modal";
import OrderChip from "../../components/new-order-modals/OrderChip";
import UiToast from "@/components/ui-new/Toast";

const th = "px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ui-t3 text-left";
const thR = th.replace("text-left", "text-right");
const td = "px-3 py-3";

const ORDER_STATUS_TONE: Record<string, UiTone> = {
  queue: "purple",
  testing: "blue",
  confirmed: "green",
  scheduled: "cyan",
  cancelled: "gray",
  hold: "orange",
  sync_error: "red",
  pending: "amber",
};

const ORDER_STATUS_LABEL: Record<string, string> = {
  queue: "Coadă",
  testing: "Testare",
  pending: "În așteptare",
  scheduled: "Programată",
  cancelled: "Anulată",
  hold: "Hold",
  sync_error: "Eroare sync",
  confirmed: "Confirmată",
};

function orderStatusLabel(status: string) {
  return ORDER_STATUS_LABEL[status] ?? "Confirmată";
}

/** First line of an order note: the ready-made notes get a colored chip, anything else a soft yellow one */
const NOTE_CHIP: Record<string, UiTone> = { OK: "green", "TRY 1": "amber", "TRY 2": "orange", "TRY 3": "red", ANULEAZA: "red", "NR. INCORECT": "red", "NR. GRESIT": "red", DUPLICAT: "purple" };

function NoteChips({ orderNote, cancelledNote }: { orderNote?: string; cancelledNote?: string }) {
  if (!orderNote && !cancelledNote) return <span className="text-xs text-ui-t3">—</span>;
  const soft = (text: string, tone: UiTone, key?: string | number) => (
    <UiBadge key={key} tone={tone} className="!h-auto min-h-[22px] !whitespace-normal !rounded-md !px-2 !py-0.5 !text-[11.5px]">{text}</UiBadge>
  );
  const lines = (orderNote || "").split("\n").filter(Boolean);
  const first = lines[0]?.trim() || "";
  return (
    <div className="flex max-w-52 flex-wrap gap-1">
      {cancelledNote && cancelledNote.split("\n").map((l, i) => soft(l, "red", `c${i}`))}
      {lines.length > 0 && (NOTE_CHIP[first] ? <>{soft(first, NOTE_CHIP[first], "f")}{lines.slice(1).map((l, i) => soft(l, "amber", `l${i}`))}</> : lines.map((l, i) => soft(l, "amber", `n${i}`)))}
    </div>
  );
}

function InfoBox({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-ui-raised p-3 ${className}`}>{children}</div>;
}

export default function CustomerDetailNew() {
  const params = useParams();
  const customerId = params.id as string;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tracking Modal state
  const [trackingModalOrder, setTrackingModalOrder] = useState<Order | null>(null);
  const [isTrackingModalOpen, setIsTrackingModalOpen] = useState(false);
  const [trackingModalLoading, setTrackingModalLoading] = useState(false);
  const [trackingModalData, setTrackingModalData] = useState<{
    trackingStatus: string | null;
    trackingNumber: string | null;
    deliveryService: string | null;
    trackingEvents: { recordedOn: string; location: string | null; description: string | null }[] | null;
  } | null>(null);

  // Order Details Modal state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{ isOpen: boolean; type: "success" | "error"; message: string }>({
    isOpen: false,
    type: "success",
    message: "",
  });
  const closeToast = useCallback(() => setToast((t) => ({ ...t, isOpen: false })), []);

  // Actions state
  const [confirming, setConfirming] = useState<string | null>(null);
  const [blacklistDialogOpen, setBlacklistDialogOpen] = useState(false);
  const [blacklistReason, setBlacklistReason] = useState("");
  const [holdConfirmId, setHoldConfirmId] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [confirmModalOrder, setConfirmModalOrder] = useState<Order | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  useEffect(() => {
    fetchCustomerDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  async function fetchCustomerDetails() {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/customers/${customerId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch customer details");
      }

      setCustomer(data.customer);
      setOrders(data.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("ro-RO", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatPrice(price: number) {
    return price.toFixed(2);
  }

  function formatOrderNumber(
    orderNumber: number | string | undefined | null,
    orderSeries: string | undefined | null,
    orderId: string
  ): string {
    if (orderNumber && orderSeries) {
      return `${orderSeries}-${String(orderNumber).padStart(5, "0")}`;
    }
    return orderId.substring(0, 8);
  }

  function getStatusTone(status: string): UiTone {
    switch (status) {
      case "completed":
        return "green";
      case "confirmed":
        return "blue";
      case "pending":
        return "amber";
      case "cancelled":
        return "red";
      default:
        return "gray";
    }
  }

  function getStatusLabel(status: string) {
    const labels: Record<string, string> = {
      pending: "În așteptare",
      confirmed: "Confirmat",
      processing: "În procesare",
      shipped: "Expediat",
      completed: "Livrat",
      cancelled: "Anulat",
    };
    return labels[status] || status;
  }

  function getTrackingStatusTone(trackingStatus: string | null | undefined): UiTone {
    if (!trackingStatus) return "gray";
    switch (trackingStatus.toLowerCase()) {
      case "delivered":
        return "green";
      case "intransit":
      case "in_transit":
        return "blue";
      case "returned":
        return "red";
      case "cancelled":
        return "gray";
      default:
        return "amber";
    }
  }

  function getTrackingStatusLabel(trackingStatus: string | null | undefined): string {
    if (!trackingStatus) return "Necunoscut";
    const labels: Record<string, string> = {
      unknown: "Necunoscut",
      intransit: "În tranzit",
      in_transit: "În tranzit",
      delivered: "Livrat",
      returned: "Returnat",
      cancelled: "Anulat",
    };
    return labels[trackingStatus.toLowerCase()] || trackingStatus;
  }

  function getTrackingModalTone(status: string | null): UiTone {
    switch (status) {
      case "Delivered":
        return "green";
      case "InTransit":
        return "blue";
      case "OnDelivery":
        return "cyan";
      case "Returned":
        return "red";
      case "Returning":
        return "orange";
      case "WrongAddress":
        return "amber";
      case "Disruptions":
        return "red";
      default:
        return "gray";
    }
  }

  async function openTrackingModal(order: Order) {
    setTrackingModalOrder(order);
    setIsTrackingModalOpen(true);
    setTrackingModalLoading(true);
    setTrackingModalData(null);

    try {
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
        // Update local order state if tracking status changed
        if (result.changed) {
          setOrders(prev => prev.map(o =>
            o.id === order.id ? { ...o, trackingStatus: result.trackingStatus } : o
          ));
        }
      } else {
        console.error("Failed to fetch tracking data");
      }
    } catch (error) {
      console.error("Error fetching tracking data:", error);
    } finally {
      setTrackingModalLoading(false);
    }
  }

  function closeTrackingModal() {
    setIsTrackingModalOpen(false);
    setTrackingModalOrder(null);
    setTrackingModalData(null);
  }

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (openDropdown && !(e.target as Element)?.closest(".actions-dropdown")) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openDropdown]);

  async function handleConfirmOrder(updatedOrder: Partial<Order> & { streetNumber?: string }) {
    if (!confirmModalOrder) return;
    setConfirming(confirmModalOrder.id);
    try {
      const response = await fetch(`/api/orders/${confirmModalOrder.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedOrder),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to confirm order");
      }
      setToast({ isOpen: true, type: "success", message: "Comanda a fost confirmată cu succes" });
      fetchCustomerDetails();
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Eroare la confirmarea comenzii";
      setToast({ isOpen: true, type: "error", message: msg });
    } finally {
      setConfirming(null);
    }
  }

  async function handleOrderAction(orderId: string, action: string) {
    setOpenDropdown(null);

    if (action === "confirm") {
      const order = orders.find(o => o.id === orderId);
      if (order) {
        setConfirmModalOrder(order);
        setIsConfirmModalOpen(true);
      }
      return;
    }

    if (action === "cancel") {
      setCancelOrderId(orderId);
      setIsCancelModalOpen(true);
      return;
    }

    if (action === "uncancel") {
      try {
        const res = await fetch(`/api/orders/${orderId}/uncancel`, { method: "POST" });
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        setToast({ isOpen: true, type: "success", message: "Comanda a fost restabilită" });
        fetchCustomerDetails();
      } catch (error) {
        setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
      }
      return;
    }

    if (action === "hold") {
      setHoldConfirmId(orderId);
      return;
    }

    if (action === "unhold") {
      try {
        const res = await fetch(`/api/orders/${orderId}/unhold`, { method: "POST" });
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        setToast({ isOpen: true, type: "success", message: "Comanda a fost scoasă din hold" });
        fetchCustomerDetails();
      } catch (error) {
        setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
      }
      return;
    }
  }

  async function doHold(orderId: string) {
    try {
      const res = await fetch(`/api/orders/${orderId}/hold`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      setToast({ isOpen: true, type: "success", message: "Comanda a fost pusă pe hold" });
      fetchCustomerDetails();
    } catch (error) {
      setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
    }
  }

  async function handleCancelConfirm(note: string): Promise<void> {
    if (!cancelOrderId) return;
    try {
      const res = await fetch(`/api/orders/${cancelOrderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to cancel order");
      setToast({ isOpen: true, type: "success", message: "Comanda a fost anulată" });
      fetchCustomerDetails();
    } catch (error) {
      setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare la anularea comenzii" });
    } finally {
      setIsCancelModalOpen(false);
      setCancelOrderId(null);
    }
  }

  // Adding to the blacklist asks for an optional reason in a window; taking off needs no question
  function handleToggleBlacklist() {
    if (customer?.isBlacklisted) {
      submitBlacklist(undefined);
    } else {
      setBlacklistReason("");
      setBlacklistDialogOpen(true);
    }
  }

  async function submitBlacklist(reason: string | undefined) {
    try {
      const res = await fetch(`/api/customers/${customerId}/blacklist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason || undefined }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      setToast({ isOpen: true, type: "success", message: `Client ${customer?.isBlacklisted ? "scos de pe" : "adăugat pe"} blacklist` });
      fetchCustomerDetails();
    } catch (error) {
      setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
    }
  }

  async function handleLoyal(action: "mark" | "unmark" | "auto") {
    try {
      const res = await fetch(`/api/customers/${customerId}/loyal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      const message =
        action === "mark" ? "Client marcat ca fidel" : action === "unmark" ? "Client scos din fideli" : "Clientul urmează din nou regula automată";
      setToast({ isOpen: true, type: "success", message });
      fetchCustomerDetails();
    } catch (error) {
      setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl">
        <UiCard className="p-8 text-center">
          <p className="text-ui-t3">Se încarcă detaliile clientului...</p>
        </UiCard>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="mx-auto max-w-7xl space-y-4">
        <UiBanner tone="error">{error || "Client negăsit"}</UiBanner>
        <Link href="/admin/customers" className="inline-block text-sm font-medium text-ui-accent-fg hover:underline">
          ← Înapoi la listă
        </Link>
      </div>
    );
  }

  const secondaryBtn = "whitespace-nowrap";
  const initials = (customer.name || customer.phone || "?").split(/\s+/).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const money = (n: number) => n.toLocaleString("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const shortDate = (d: string) => new Date(d).toLocaleDateString("ro-RO", { day: "2-digit", month: "short", year: "numeric" });
  const canConfirm = (o: Order) => o.status === "pending" || o.status === "hold" || o.status === "scheduled";
  const kpiCards = [
    { icon: <ShoppingCart className="h-4 w-4" />, label: "Total comenzi", value: <>{customer.totalOrders}</> },
    { icon: <Banknote className="h-4 w-4" />, label: "Valoare totală", value: <><span className="text-ui-green-fg">{money(customer.totalSpent)}</span> <small className="text-xs font-semibold text-ui-t3">RON</small></> },
    { icon: <Calculator className="h-4 w-4" />, label: "Valoare medie / comandă", value: <>{customer.totalOrders > 0 ? money(customer.totalSpent / customer.totalOrders) : "0,00"} <small className="text-xs font-semibold text-ui-t3">RON</small></> },
    { icon: <PackageCheck className="h-4 w-4" />, label: "Livrate · Returnate", value: <>{customer.deliveredCount ?? 0} · <span className={(customer.returnedCount ?? 0) > 0 ? "text-ui-red-fg" : ""}>{customer.returnedCount ?? 0}</span></> },
    { icon: <Calendar className="h-4 w-4" />, label: "Prima / Ultima comandă", value: <span className="block text-sm font-semibold leading-snug">{customer.firstOrderDate ? shortDate(customer.firstOrderDate) : "-"}<br />{customer.lastOrderDate ? shortDate(customer.lastOrderDate) : "-"}</span> },
  ];

  const orderActions = (order: Order) => {
    const ok = canConfirm(order);
    return (
      <div className="ml-auto flex w-32 flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
        <UiButton
          size="sm"
          variant={ok ? (order.status === "scheduled" ? "secondary" : "success") : "secondary"}
          onClick={() => handleOrderAction(order.id, "confirm")}
          disabled={!ok || confirming === order.id}
          className="w-full"
        >
          {ok && order.status !== "scheduled" && <Check className="h-4 w-4" aria-hidden="true" />}
          {confirming === order.id ? "..." : order.status === "confirmed" ? "Confirmată" : order.status === "scheduled" ? "Confirmă acum" : "Confirmă"}
        </UiButton>
        <div className="actions-dropdown relative">
          <UiButton
            size="sm"
            className="w-full"
            aria-haspopup="menu"
            aria-expanded={openDropdown === order.id}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setDropdownPos({ top: rect.bottom + 4, left: rect.right - 176 });
              setOpenDropdown(openDropdown === order.id ? null : order.id);
            }}
          >
            Acțiuni <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </UiButton>
          {openDropdown === order.id && (
            <div role="menu" style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left }} className="z-50 w-44 rounded-xl border border-ui-line bg-ui-surface py-1 shadow-ui">
              {order.status !== "testing" && order.status !== "cancelled" && order.status !== "sync_error" && (
                <button role="menuitem" onClick={() => handleOrderAction(order.id, "confirm")} disabled={order.status === "queue"} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:opacity-50">
                  Confirmă
                </button>
              )}
              <button role="menuitem" onClick={() => handleOrderAction(order.id, "cancel")} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised">Anulează</button>
              <button role="menuitem" onClick={() => handleOrderAction(order.id, "uncancel")} disabled={order.status !== "cancelled"} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:text-ui-t3 disabled:hover:bg-transparent">Restabilește</button>
              <button role="menuitem" onClick={() => handleOrderAction(order.id, "hold")} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised">Pune pe hold</button>
              <button role="menuitem" onClick={() => handleOrderAction(order.id, "unhold")} disabled={order.status !== "hold"} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:text-ui-t3 disabled:hover:bg-transparent">Scoate din hold</button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const openOrder = (order: Order) => {
    setSelectedOrder(order);
    setIsOrderModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <Link href="/admin/customers" className="inline-block text-sm font-medium text-ui-accent-fg hover:underline">
        ← Înapoi la listă
      </Link>

      {/* Customer header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ui-accent text-base font-bold text-white" aria-hidden="true">{initials}</span>
          <div className="min-w-0">
            <h1 className="flex flex-wrap items-center gap-2 text-[22px] font-bold text-ui-t1">
              {customer.name || "Detalii client"}
              {customer.isBlacklisted && <UiBadge tone="red">BLACKLIST</UiBadge>}
              {customer.isLoyal && <UiBadge tone="green"><Star className="h-3 w-3" aria-hidden="true" />FIDEL</UiBadge>}
            </h1>
            <p className="text-[15px] tabular-nums text-ui-t2">{customer.phone}</p>
          </div>
        </div>
        {!customer.isBlacklisted && (
          <div className="flex gap-2">
            {!customer.isLoyal && (
              <UiButton size="lg" className="flex-1 !bg-ui-green-bg !text-ui-green-fg sm:!h-9 sm:flex-none" onClick={() => handleLoyal("mark")}>
                <Star className="h-4 w-4" aria-hidden="true" /> Marchează fidel
              </UiButton>
            )}
            <UiButton size="lg" variant="soft-danger" className="flex-1 sm:!h-9 sm:flex-none" onClick={handleToggleBlacklist}>
              <Ban className="h-4 w-4" aria-hidden="true" /> Blacklist
            </UiButton>
          </div>
        )}
      </div>

      {/* Blacklist Banner */}
      {customer.isBlacklisted && (
        <div className="flex flex-col gap-3 rounded-xl border border-ui-red-fg/30 bg-ui-red-bg p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-ui-red-fg">
            <p className="flex items-center gap-2 font-semibold"><Ban className="h-4 w-4" aria-hidden="true" /> Client pe blacklist</p>
            <p className="mt-1 text-sm">
              {customer.blacklistedReason ? `Motiv: ${customer.blacklistedReason}` : "Fără motiv"}
              {customer.blacklistedAt ? ` · Din ${formatDate(customer.blacklistedAt)}` : ""}
            </p>
          </div>
          <UiButton variant="success" size="sm" onClick={handleToggleBlacklist} className={secondaryBtn}>
            Scoate de pe blacklist
          </UiButton>
        </div>
      )}

      {/* Loyal customer banner */}
      {customer.isLoyal && (
        <div className="flex flex-col gap-3 rounded-xl border border-ui-green-fg/30 bg-ui-green-bg p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-ui-green-fg">
            <p className="flex items-center gap-2 font-semibold"><Star className="h-4 w-4" aria-hidden="true" /> Client fidel</p>
            <p className="mt-1 text-sm">
              {customer.deliveredCount ?? 0} livrate · {customer.returnedCount ?? 0} returnate
              {customer.loyalOverride === true ? " · marcat manual" : ""}
              {customer.loyalSince ? ` · Din ${formatDate(customer.loyalSince)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {customer.loyalOverride === true && (
              <UiButton size="sm" onClick={() => handleLoyal("auto")} className={secondaryBtn}>
                Revino la regula automată
              </UiButton>
            )}
            <UiButton size="sm" onClick={() => handleLoyal("unmark")} className={secondaryBtn}>
              Scoate din fideli
            </UiButton>
          </div>
        </div>
      )}
      {!customer.isLoyal && !customer.isBlacklisted && customer.loyalOverride === false && (
        <UiCard className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ui-t2">Scos manual din fideli ({customer.deliveredCount ?? 0} livrate · {customer.returnedCount ?? 0} returnate).</p>
          <UiButton size="sm" onClick={() => handleLoyal("auto")} className={secondaryBtn}>
            Revino la regula automată
          </UiButton>
        </UiCard>
      )}

      {/* Five figures */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5 [&>*]:shrink-0 [&>*]:basis-[44%] [&>*]:snap-start sm:[&>*]:basis-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {kpiCards.map((k) => (
          <UiCard key={k.label} className="px-4 py-3.5">
            <div className="flex items-center gap-1.5 text-[12.5px] text-ui-t3"><span aria-hidden="true">{k.icon}</span>{k.label}</div>
            <div className="mt-1 text-xl font-bold tabular-nums tracking-tight text-ui-t1">{k.value}</div>
          </UiCard>
        ))}
      </div>

      {/* Orders Section */}
      <h2 className="text-lg font-bold text-ui-t1">Comenzi ({orders.length})</h2>

      {orders.length === 0 ? (
        <UiCard className="p-8 text-center">
          <p className="text-ui-t3">Acest client nu are comenzi încă.</p>
        </UiCard>
      ) : (
        <>
          <UiCard className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="bg-ui-raised">
                  <tr>
                    <th className={th}>Comandă</th>
                    <th className={th}>Nume</th>
                    <th className={th}>Adresă</th>
                    <th className={`${thR}`}>Total</th>
                    <th className={th}>Status</th>
                    <th className={th}>Notițe</th>
                    <th className={th}>Dată</th>
                    <th className={`${thR}`}>Acțiuni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ui-line">
                  {orders.map((order) => (
                    <tr key={order.id} className="cursor-pointer transition-colors hover:bg-ui-raised/60" onClick={() => openOrder(order)}>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-[13px] font-semibold text-ui-t1">{formatOrderNumber(order.orderNumber, order.orderSeries, order.id)}</div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-[13px] font-medium text-ui-t1">{order.fullName}</div>
                      </td>
                      <td className={td}>
                        <div className="max-w-[13.75rem] truncate text-[13px] text-ui-t2" title={`${order.address}, ${order.city}`}>
                          {order.address}, {order.city}
                        </div>
                        <div className="text-xs text-ui-t3">{order.county}</div>
                      </td>
                      <td className={`${td} whitespace-nowrap text-right`}>
                        <div className="text-[13px] font-bold tabular-nums text-ui-t1">{money(order.total)} RON</div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <UiBadge tone={ORDER_STATUS_TONE[order.status] ?? "amber"} dot>{orderStatusLabel(order.status)}</UiBadge>
                      </td>
                      <td className={td}><NoteChips orderNote={order.orderNote} cancelledNote={order.cancelledNote} /></td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-[12.5px] tabular-nums text-ui-t3">{formatDate(order.createdAt)}</div>
                      </td>
                      <td className={td}>{orderActions(order)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </UiCard>

          <div className="space-y-3 md:hidden">
            {orders.map((order) => (
              <UiCard key={order.id} className="flex cursor-pointer flex-col gap-1.5 px-3.5 py-3" onClick={() => openOrder(order)}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ui-t1">{formatOrderNumber(order.orderNumber, order.orderSeries, order.id)}</span>
                  <UiBadge tone={ORDER_STATUS_TONE[order.status] ?? "amber"} dot>{orderStatusLabel(order.status)}</UiBadge>
                </div>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="min-w-0 truncate text-ui-t2">{order.address}, {order.city}</span>
                  <b className="shrink-0 tabular-nums text-ui-t1">{money(order.total)} RON</b>
                </div>
                <div className="text-xs text-ui-t3">{order.county} · {formatDate(order.createdAt)}</div>
                {(order.orderNote || order.cancelledNote) && <NoteChips orderNote={order.orderNote} cancelledNote={order.cancelledNote} />}
                <div className="mt-1" onClick={(e) => e.stopPropagation()}>{orderActions(order)}</div>
              </UiCard>
            ))}
          </div>
        </>
      )}

      {/* Why this customer goes on the blacklist (optional) */}
      {blacklistDialogOpen && (
        <UiModal
          size="md"
          title="Adaugă pe blacklist"
          subtitle={customer.name || customer.phone}
          onClose={() => setBlacklistDialogOpen(false)}
          footer={
            <>
              <UiButton size="lg" className="sm:!h-9" onClick={() => setBlacklistDialogOpen(false)}>Renunță</UiButton>
              <UiButton
                size="lg"
                className="sm:!h-9"
                variant="danger"
                onClick={() => {
                  setBlacklistDialogOpen(false);
                  submitBlacklist(blacklistReason);
                }}
              >
                Adaugă pe blacklist
              </UiButton>
            </>
          }
        >
          <UiField label="Motiv (opțional)">
            <UiTextarea value={blacklistReason} onChange={(e) => setBlacklistReason(e.target.value)} placeholder="ex. refuză colete repetat" autoFocus />
          </UiField>
        </UiModal>
      )}

      {holdConfirmId && (
        <UiConfirmDialog
          tone="blue"
          icon={<Pause className="h-5 w-5" />}
          title="Pune comanda pe hold"
          message="Sigur vrei să pui comanda pe hold?"
          confirmLabel="Pune pe hold"
          onConfirm={() => {
            const id = holdConfirmId;
            setHoldConfirmId(null);
            doHold(id);
          }}
          onCancel={() => setHoldConfirmId(null)}
        />
      )}

      {/* Tracking Details Modal */}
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
                <InfoBox className="flex items-center justify-between">
                  <span className="text-sm text-ui-t3">Status</span>
                  <UiBadge tone={getTrackingModalTone(trackingModalData.trackingStatus)} className="uppercase">
                    {trackingModalData.trackingStatus || "Necunoscut"}
                  </UiBadge>
                </InfoBox>

                <InfoBox className="flex items-center justify-between">
                  <span className="text-sm text-ui-t3">AWB / Tracking</span>
                  {trackingModalData.trackingNumber ? (
                    (() => {
                      const trackingUrl = getTrackingUrl(trackingModalData.deliveryService, trackingModalData.trackingNumber);
                      return trackingUrl ? (
                        <a
                          href={trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 font-mono text-sm text-ui-accent-fg hover:underline"
                        >
                          {trackingModalData.trackingNumber}
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="font-mono text-sm text-ui-t1">{trackingModalData.trackingNumber}</span>
                      );
                    })()
                  ) : (
                    <span className="font-mono text-sm text-ui-t1">-</span>
                  )}
                </InfoBox>

                {trackingModalOrder.postalCode && (
                  <InfoBox className="flex items-center justify-between">
                    <span className="text-sm text-ui-t3">Cod poștal</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(trackingModalOrder.postalCode || "");
                        setToast({
                          isOpen: true,
                          type: "success",
                          message: "Cod poștal copiat!",
                        });
                      }}
                      className="cursor-pointer font-mono text-sm text-ui-t1 transition-colors hover:text-ui-accent-fg"
                      title="Click pentru a copia"
                    >
                      {trackingModalOrder.postalCode}
                    </button>
                  </InfoBox>
                )}

                <InfoBox className="flex items-center justify-between">
                  <span className="text-sm text-ui-t3">Curier</span>
                  <span className="text-sm text-ui-t1">{trackingModalData.deliveryService || "-"}</span>
                </InfoBox>

                {/* Tracking History (live from Helpship, not stored) */}
                <InfoBox>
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
                        <li
                          key={`${event.recordedOn}-${i}`}
                          className={`border-l-2 pl-3 ${i === 0 ? "border-ui-accent" : "border-ui-line2"}`}
                        >
                          <div className={`text-sm ${i === 0 ? "font-medium text-ui-t1" : "text-ui-t2"}`}>
                            {event.description || "-"}
                          </div>
                          {event.location && <div className="text-xs text-ui-t3">{event.location}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </InfoBox>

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

      {/* Order Details Modal */}
      {isOrderModalOpen && selectedOrder && (
        <UiModal
          size="md"
          title="Detalii comandă"
          icon={<PackageSearch className="h-5 w-5" />}
          iconTone="accent"
          subtitle={<OrderChip label={formatOrderNumber(selectedOrder.orderNumber, selectedOrder.orderSeries, selectedOrder.id)} status={selectedOrder.status} />}
          onClose={() => {
            setIsOrderModalOpen(false);
            setSelectedOrder(null);
          }}
          footer={
            <UiButton
              onClick={() => {
                setIsOrderModalOpen(false);
                setSelectedOrder(null);
              }}
            >
              Închide
            </UiButton>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <UiBadge tone={getStatusTone(selectedOrder.status)}>{getStatusLabel(selectedOrder.status)}</UiBadge>
              <span className="text-xs text-ui-t3">{formatDate(selectedOrder.createdAt)}</span>
            </div>

            <InfoBox className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-ui-t3">Nume</span>
                <span className="text-sm font-medium text-ui-t1">{selectedOrder.fullName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-ui-t3">Telefon</span>
                <span className="font-mono text-sm text-ui-t1">{selectedOrder.phone}</span>
              </div>
            </InfoBox>

            <InfoBox className="space-y-1">
              <div className="mb-1 text-sm text-ui-t3">Adresă</div>
              <div className="text-sm text-ui-t1">{selectedOrder.address}</div>
              <div className="text-sm text-ui-t2">
                {selectedOrder.city}, {selectedOrder.county}
              </div>
              {selectedOrder.postalCode && (
                <div className="text-sm text-ui-t3">
                  Cod poștal: <span className="font-mono text-ui-t1">{selectedOrder.postalCode}</span>
                </div>
              )}
            </InfoBox>

            <InfoBox className="space-y-2">
              <div className="mb-1 text-sm text-ui-t3">Produse</div>
              {selectedOrder.productName && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-ui-t1">
                    {selectedOrder.productName}
                    {selectedOrder.productQuantity && selectedOrder.productQuantity > 1 && (
                      <span className="text-ui-t3"> x{selectedOrder.productQuantity}</span>
                    )}
                  </span>
                </div>
              )}
              {selectedOrder.upsells && selectedOrder.upsells.length > 0 && (
                <div className="mt-2 border-t border-ui-line pt-2">
                  <div className="mb-1 text-xs text-ui-t3">Upsells:</div>
                  {(selectedOrder.upsells as unknown as { name?: string; productName?: string; quantity?: number }[]).map((upsell, idx) => (
                    <div key={idx} className="text-sm text-ui-t2">
                      {upsell.name || upsell.productName}
                      {upsell.quantity && upsell.quantity > 1 && (
                        <span className="text-ui-t3"> x{upsell.quantity}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </InfoBox>

            <InfoBox className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-ui-t3">Subtotal</span>
                <span className="text-sm text-ui-t1">{formatPrice(selectedOrder.subtotal)} RON</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-ui-t3">Transport</span>
                <span className="text-sm text-ui-t1">{formatPrice(selectedOrder.shippingCost)} RON</span>
              </div>
              <div className="flex items-center justify-between border-t border-ui-line pt-2">
                <span className="text-sm font-medium text-ui-t1">Total</span>
                <span className="text-sm font-semibold text-ui-green-fg">{formatPrice(selectedOrder.total)} RON</span>
              </div>
            </InfoBox>

            {selectedOrder.orderNote && (
              <InfoBox>
                <div className="mb-1 text-sm text-ui-t3">Notă comandă</div>
                <div className="text-sm text-ui-t1">{selectedOrder.orderNote}</div>
              </InfoBox>
            )}

            {selectedOrder.status === "confirmed" && selectedOrder.helpshipOrderId && (
              <InfoBox>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-ui-t3">Tracking</span>
                  <button
                    onClick={() => {
                      setIsOrderModalOpen(false);
                      openTrackingModal(selectedOrder);
                    }}
                    className="cursor-pointer transition-opacity hover:opacity-80"
                  >
                    <UiBadge tone={getTrackingStatusTone(selectedOrder.trackingStatus)} className="uppercase">
                      📦 {selectedOrder.trackingStatus ? getTrackingStatusLabel(selectedOrder.trackingStatus) : "Vezi tracking"}
                    </UiBadge>
                  </button>
                </div>
              </InfoBox>
            )}
          </div>
        </UiModal>
      )}

      <ConfirmOrderModal
        order={confirmModalOrder}
        isOpen={isConfirmModalOpen}
        onClose={() => {
          setIsConfirmModalOpen(false);
          setConfirmModalOrder(null);
        }}
        onConfirm={handleConfirmOrder}
        onNoteSaved={() => fetchCustomerDetails()}
      />

      <CancelOrderModal
        isOpen={isCancelModalOpen}
        onClose={() => {
          setIsCancelModalOpen(false);
          setCancelOrderId(null);
        }}
        onConfirm={handleCancelConfirm}
        orderId={cancelOrderId || ""}
        orderLabel={(() => { const o = orders.find((x) => x.id === cancelOrderId); return o ? formatOrderNumber(o.orderNumber, o.orderSeries, o.id) : undefined; })()}
        orderStatus={orders.find((x) => x.id === cancelOrderId)?.status}
      />

      <UiToast isOpen={toast.isOpen} onClose={closeToast} type={toast.type} message={toast.message} />
    </div>
  );
}
