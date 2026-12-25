"use client";

import { CalendarClock } from "lucide-react";
import type { Order } from "@/lib/types";
import UiButton from "@/components/ui-new/Button";
import UiModal from "@/components/ui-new/Modal";

interface Props {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isConfirming: boolean;
}

function formatOrderNumber(orderNumber: number | undefined, orderSeries: string | undefined, orderId: string): string {
  if (orderNumber && orderSeries) {
    return `${orderSeries}${String(orderNumber).padStart(5, "0")}`;
  }
  return orderId.substring(0, 8);
}

/** Confirm a scheduled order now, before its delivery date. */
export default function ConfirmScheduledOrderModalNew({ order, isOpen, onClose, onConfirm, isConfirming }: Props) {
  if (!isOpen || !order) return null;

  const scheduledDateFormatted = order.scheduledDate
    ? (() => {
        // Parse YYYY-MM-DD format correctly (add time to avoid timezone issues)
        const dateStr = order.scheduledDate.includes("T") ? order.scheduledDate : `${order.scheduledDate}T12:00:00`;
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return order.scheduledDate; // Fallback to raw string
        return date.toLocaleDateString("ro-RO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      })()
    : "N/A";

  return (
    <UiModal
      size="md"
      title="Confirmă comanda programată"
      onClose={onClose}
      busy={isConfirming}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={isConfirming}>Renunță</UiButton>
          <UiButton size="lg" className="sm:!h-9" variant="success" onClick={() => onConfirm()} loading={isConfirming}>
            {isConfirming ? "Se confirmă..." : "Confirmă acum"}
          </UiButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-ui-cyan-bg p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ui-cyan-fg text-ui-surface" aria-hidden="true">
            <CalendarClock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-medium text-ui-t1">
              Comandă: <span className="text-ui-cyan-fg">{formatOrderNumber(order.orderNumber, order.orderSeries, order.id)}</span>
            </p>
            <p className="mt-1 text-sm text-ui-t2">
              Programată pentru: <span className="font-medium text-ui-t1">{scheduledDateFormatted}</span>
            </p>
          </div>
        </div>

        <p className="text-sm text-ui-t2">
          Sigur vrei să confirmi această comandă acum? Va fi procesată imediat, fără să mai aștepte data programată.
        </p>

        {order.fullName && (
          <div className="space-y-1 rounded-xl bg-ui-raised p-3">
            <p className="text-xs text-ui-t3">Detalii client:</p>
            <p className="text-sm font-medium text-ui-t1">{order.fullName}</p>
            {order.phone && <p className="text-sm text-ui-t2">{order.phone}</p>}
            {order.city && order.county && <p className="text-sm text-ui-t2">{order.city}, {order.county}</p>}
          </div>
        )}
      </div>
    </UiModal>
  );
}
