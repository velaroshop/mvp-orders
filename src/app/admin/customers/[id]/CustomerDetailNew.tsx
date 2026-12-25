"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Ban, ChevronDown, ExternalLink, Star } from "lucide-react";
import type { Customer, Order } from "@/lib/types";
import { getTrackingUrl } from "@/lib/tracking-url";
import ConfirmOrderModal from "../../components/ConfirmOrderModal";
import CancelOrderModal from "../../components/CancelOrderModal";
import OrderNotes from "../../components/OrderNotes";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiModal from "@/components/ui-new/Modal";
import UiToast from "@/components/ui-new/Toast";

const th = "px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ui-t3 text-left";
const td = "px-3 py-3";

const ORDER_STATUS_TONE: Record<string, UiTone> = {
  queue: "purple",
  testing: "blue",
  confirmed: "green",
  scheduled: "cyan",
  cancelled: "red",
  hold: "orange",
  sync_error: "red",
};

function orderStatusLabel(status: string) {
  return status === "queue"
    ? "Queue"
    : status === "testing"
    ? "🧪 Testing"
    : status === "pending"
    ? "Pending"
    : status === "scheduled"
    ? "Scheduled"
    : status === "cancelled"
    ? "Cancelled"
    : status === "hold"
    ? "Hold"
    : status === "sync_error"
    ? "Sync Error"
    : "Confirmed";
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
      if (!confirm("Sigur vrei să pui comanda pe hold?")) return;
      try {
        const res = await fetch(`/api/orders/${orderId}/hold`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        setToast({ isOpen: true, type: "success", message: "Comanda a fost pusă pe hold" });
        fetchCustomerDetails();
      } catch (error) {
        setToast({ isOpen: true, type: "error", message: error instanceof Error ? error.message : "Eroare" });
      }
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

  async function handleToggleBlacklist() {
    const reason = customer?.isBlacklisted ? undefined : prompt(`Motiv blacklist (opțional):`);
    if (!customer?.isBlacklisted && reason === null) return; // user cancelled prompt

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

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div>
        <Link href="/admin/customers" className="mb-2 inline-block text-sm font-medium text-ui-accent-fg hover:underline">
          ← Înapoi la listă
        </Link>
        <h1 className="text-[22px] font-bold text-ui-t1">Detalii Client</h1>
      </div>

      {/* Blacklist Banner */}
      {customer.isBlacklisted && (
        <div className="flex flex-col gap-3 rounded-xl border border-ui-red-fg/30 bg-ui-red-bg p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-ui-red-fg">
            <p className="flex items-center gap-2 font-semibold"><Ban className="h-4 w-4" aria-hidden="true" /> Client pe Blacklist</p>
            {customer.blacklistedReason && <p className="mt-1 text-sm">Motiv: {customer.blacklistedReason}</p>}
            {customer.blacklistedAt && <p className="mt-1 text-xs opacity-80">Din: {formatDate(customer.blacklistedAt)}</p>}
          </div>
          <UiButton variant="success" size="sm" onClick={handleToggleBlacklist} className={secondaryBtn}>
            Scoate de pe Blacklist
          </UiButton>
        </div>
      )}

      {/* Loyal customer banner */}
      {customer.isLoyal && (
        <div className="flex flex-col gap-3 rounded-xl border border-ui-green-fg/30 bg-ui-green-bg p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-ui-green-fg">
            <p className="flex items-center gap-2 font-semibold"><Star className="h-4 w-4" aria-hidden="true" /> CLIENT FIDEL</p>
            <p className="mt-1 text-sm">
              {customer.deliveredCount ?? 0} livrate · {customer.returnedCount ?? 0} returnate
              {customer.loyalOverride === true ? " · marcat manual" : ""}
            </p>
            {customer.loyalSince && <p className="mt-1 text-xs opacity-80">Din: {formatDate(customer.loyalSince)}</p>}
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

      {/* Customer Info Card */}
      <UiCard className="p-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-1 text-[12.5px] text-ui-t3">Telefon</div>
            <div className="text-lg font-semibold text-ui-t1">{customer.phone}</div>
          </div>
          <div>
            <div className="mb-1 text-[12.5px] text-ui-t3">Total Comenzi</div>
            <div className="text-lg font-semibold text-ui-t1">{customer.totalOrders}</div>
          </div>
          <div>
            <div className="mb-1 text-[12.5px] text-ui-t3">Valoare Totală</div>
            <div className="text-lg font-semibold text-ui-green-fg">{formatPrice(customer.totalSpent)} RON</div>
          </div>
          <div>
            <div className="mb-1 text-[12.5px] text-ui-t3">Valoare Medie/Comandă</div>
            <div className="text-lg font-semibold text-ui-t1">
              {customer.totalOrders > 0 ? formatPrice(customer.totalSpent / customer.totalOrders) : "0.00"} RON
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 border-t border-ui-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 text-[12.5px] text-ui-t3">Prima Comandă</div>
              <div className="text-sm text-ui-t2">{customer.firstOrderDate ? formatDate(customer.firstOrderDate) : "-"}</div>
            </div>
            <div>
              <div className="mb-1 text-[12.5px] text-ui-t3">Ultima Comandă</div>
              <div className="text-sm text-ui-t2">{customer.lastOrderDate ? formatDate(customer.lastOrderDate) : "-"}</div>
            </div>
          </div>
          {!customer.isBlacklisted && (
            <div className="flex flex-wrap gap-2">
              {!customer.isLoyal && (
                <UiButton variant="success" onClick={() => handleLoyal("mark")} className={secondaryBtn}>
                  <Star className="h-4 w-4" aria-hidden="true" /> Marchează fidel
                </UiButton>
              )}
              <UiButton variant="danger" onClick={handleToggleBlacklist} className={secondaryBtn}>
                <Ban className="h-4 w-4" aria-hidden="true" /> Blacklist
              </UiButton>
            </div>
          )}
        </div>
      </UiCard>

      {/* Orders Section */}
      <h2 className="text-lg font-bold text-ui-t1">Comenzi ({orders.length})</h2>

      {orders.length === 0 ? (
        <UiCard className="p-8 text-center">
          <p className="text-ui-t3">Acest client nu are comenzi încă.</p>
        </UiCard>
      ) : (
        <UiCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="bg-ui-raised">
                <tr>
                  <th className={th}>Order ID</th>
                  <th className={th}>Nume</th>
                  <th className={th}>Adresă</th>
                  <th className={th}>Total</th>
                  <th className={th}>Status</th>
                  <th className={th}>Notițe</th>
                  <th className={th}>Dată</th>
                  <th className={th}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ui-line">
                {orders.map((order) => {
                  const blocked = order.status === "queue" || order.status === "testing" || order.status === "confirmed" || order.status === "cancelled" || order.status === "sync_error";
                  return (
                    <tr
                      key={order.id}
                      className="cursor-pointer transition-colors hover:bg-ui-raised/60"
                      onClick={() => {
                        setSelectedOrder(order);
                        setIsOrderModalOpen(true);
                      }}
                    >
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-xs font-semibold text-ui-cyan-fg">
                          {formatOrderNumber(order.orderNumber, order.orderSeries, order.id)}
                        </div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-xs text-ui-t2">{order.fullName}</div>
                      </td>
                      <td className={td}>
                        <div className="max-w-[11rem] truncate text-xs text-ui-t2" title={`${order.address}, ${order.city}`}>
                          {order.address}, {order.city}
                        </div>
                        <div className="text-[11px] text-ui-t3">{order.county}</div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-xs font-semibold text-ui-t1">{formatPrice(order.total)} RON</div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <UiBadge tone={ORDER_STATUS_TONE[order.status] ?? "amber"}>{orderStatusLabel(order.status)}</UiBadge>
                      </td>
                      <td className={td}>
                        <div className="classic-skin">
                          <OrderNotes orderNote={order.orderNote} cancelledNote={order.cancelledNote} />
                        </div>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>
                        <div className="text-xs text-ui-t2">{formatDate(order.createdAt)}</div>
                      </td>
                      <td className={td}>
                        <div className="flex flex-col items-start gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <UiButton
                            size="sm"
                            variant={order.status === "scheduled" ? "primary" : "success"}
                            onClick={() => handleOrderAction(order.id, "confirm")}
                            disabled={blocked || confirming === order.id}
                            className="!h-6 !px-2 !text-[11px] uppercase"
                          >
                            {confirming === order.id ? "..." : order.status === "confirmed" ? "✓" : order.status === "queue" ? "QUEUE" : order.status === "testing" ? "🧪" : order.status === "cancelled" ? "✕" : order.status === "sync_error" ? "⚠" : order.status === "scheduled" ? "NOW" : "CONFIRM"}
                          </UiButton>
                          <div className="actions-dropdown relative">
                            <UiButton
                              size="sm"
                              onClick={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setDropdownPos({ top: rect.bottom + 4, left: rect.right - 176 });
                                setOpenDropdown(openDropdown === order.id ? null : order.id);
                              }}
                              aria-haspopup="menu"
                              aria-expanded={openDropdown === order.id}
                              className="!h-6 !px-2 !text-[11px]"
                            >
                              Actions <ChevronDown className="h-3 w-3" aria-hidden="true" />
                            </UiButton>
                            {openDropdown === order.id && (
                              <div
                                role="menu"
                                style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left }}
                                className="z-50 w-44 rounded-xl border border-ui-line bg-ui-surface py-1 shadow-ui"
                              >
                                {order.status !== "testing" && order.status !== "cancelled" && order.status !== "sync_error" && (
                                  <button role="menuitem" onClick={() => handleOrderAction(order.id, "confirm")} disabled={order.status === "queue"} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:opacity-50">
                                    Order Confirm
                                  </button>
                                )}
                                <button role="menuitem" onClick={() => handleOrderAction(order.id, "cancel")} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised">
                                  Order Cancel
                                </button>
                                <button role="menuitem" onClick={() => handleOrderAction(order.id, "uncancel")} disabled={order.status !== "cancelled"} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:text-ui-t3 disabled:hover:bg-transparent">
                                  Order Uncancel
                                </button>
                                <button role="menuitem" onClick={() => handleOrderAction(order.id, "hold")} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised">
                                  Order Hold
                                </button>
                                <button role="menuitem" onClick={() => handleOrderAction(order.id, "unhold")} disabled={order.status !== "hold"} className="w-full px-3 py-2 text-left text-xs text-ui-t1 hover:bg-ui-raised disabled:cursor-not-allowed disabled:text-ui-t3 disabled:hover:bg-transparent">
                                  Order Unhold
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </UiCard>
      )}

      {/* Tracking Details Modal */}
      {isTrackingModalOpen && trackingModalOrder && (
        <UiModal
          size="md"
          title="Detalii Tracking"
          onClose={closeTrackingModal}
          footer={<UiButton onClick={closeTrackingModal}>Închide</UiButton>}
        >
          <div className="space-y-4">
            <div className="text-sm text-ui-t3">
              Comandă: <span className="font-medium text-ui-t1">{trackingModalOrder.orderNumber || trackingModalOrder.id.substring(0, 8)}</span>
            </div>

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
          title={`Comandă ${formatOrderNumber(selectedOrder.orderNumber, selectedOrder.orderSeries, selectedOrder.id)}`}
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

      {/* Confirm / Cancel order modals are shared with the Orders page; they get the new colors until that page is redesigned */}
      <div className="classic-skin">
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
        />
      </div>

      <UiToast isOpen={toast.isOpen} onClose={closeToast} type={toast.type} message={toast.message} />
    </div>
  );
}
