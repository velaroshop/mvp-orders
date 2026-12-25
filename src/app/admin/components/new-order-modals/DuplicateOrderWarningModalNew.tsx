"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import type { Order } from "@/lib/types";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiButton from "@/components/ui-new/Button";
import UiModal from "@/components/ui-new/Modal";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onProceed: () => void;
  duplicateOrders: Order[];
  duplicateOrderDays: number;
  customerId: string;
}

const STATUS_TONES: Record<string, UiTone> = {
  completed: "green", confirmed: "blue", pending: "amber", cancelled: "gray", hold: "orange", sync_error: "red",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "În așteptare", confirmed: "Confirmată", processing: "În procesare", shipped: "Expediată", completed: "Finalizată", cancelled: "Anulată", hold: "Hold", sync_error: "Eroare sync",
};

function formatDate(dateString: string) {
  const diffInDays = Math.floor((new Date().getTime() - new Date(dateString).getTime()) / (1000 * 60 * 60 * 24));
  if (diffInDays === 0) return "azi";
  if (diffInDays === 1) return "ieri";
  return `acum ${diffInDays} zile`;
}

function formatOrderNumber(order: Order) {
  if (order.orderNumber && order.orderSeries) {
    const series = order.orderSeries.endsWith("-") ? order.orderSeries : `${order.orderSeries}-`;
    return `${series}${String(order.orderNumber).padStart(5, "0")}`;
  }
  if (order.orderNumber) return `#${order.orderNumber}`;
  return `#${order.id.substring(0, 8)}`;
}

/** Shown before confirming an order whose customer ordered recently. */
export default function DuplicateOrderWarningModalNew({ isOpen, onClose, onProceed, duplicateOrders, duplicateOrderDays, customerId }: Props) {
  if (!isOpen) return null;

  // Show only first 3 orders
  const displayOrders = duplicateOrders.slice(0, 3);
  const remainingCount = duplicateOrders.length - 3;

  return (
    <UiModal
      size="md"
      title={
        <span className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-ui-amber-bg text-ui-amber-fg" aria-hidden="true"><TriangleAlert className="h-4 w-4" /></span>
          Comenzi duplicate detectate
        </span>
      }
      onClose={onClose}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose}>Renunță</UiButton>
          <UiButton size="lg" className="sm:!h-9" variant="success" onClick={onProceed}>Confirmă oricum</UiButton>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-ui-t2">
          Clientul are <span className="font-bold text-ui-amber-fg">{duplicateOrders.length}</span>{" "}
          {duplicateOrders.length === 1 ? "comandă" : "comenzi"} în ultimele {duplicateOrderDays} zile:
        </p>

        <div className="space-y-2">
          {displayOrders.map((order) => (
            <div key={order.id} className="rounded-xl bg-ui-raised p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <span className="whitespace-nowrap text-xs font-semibold text-ui-t1">{formatOrderNumber(order)}</span>
                  <UiBadge tone={STATUS_TONES[order.status] ?? "gray"} className="!h-5 !px-2 !text-[11px]">{STATUS_LABELS[order.status] || order.status}</UiBadge>
                  <span className="whitespace-nowrap text-[11px] text-ui-t3">{formatDate(order.createdAt)}</span>
                </div>
                <span className="whitespace-nowrap text-xs font-bold text-ui-green-fg">{order.total.toFixed(2)} RON</span>
              </div>
              <div className="mt-1 truncate text-[11px] text-ui-t3">{order.fullName} • {order.city}, {order.county}</div>
            </div>
          ))}
        </div>

        {remainingCount > 0 && (
          <p className="text-center text-[11px] text-ui-t3">+{remainingCount} {remainingCount === 1 ? "altă comandă" : "alte comenzi"}</p>
        )}

        <Link
          href={`/admin/customers/${customerId}`}
          onClick={onClose}
          className="block w-full rounded-lg bg-ui-blue-bg px-3 py-2 text-center text-xs font-semibold text-ui-blue-fg hover:brightness-95"
        >
          Vezi toate comenzile clientului →
        </Link>
      </div>
    </UiModal>
  );
}
