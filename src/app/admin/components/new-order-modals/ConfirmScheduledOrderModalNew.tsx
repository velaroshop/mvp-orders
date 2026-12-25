"use client";

import { CalendarClock, Check } from "lucide-react";
import type { Order } from "@/lib/types";
import UiButton from "@/components/ui-new/Button";
import UiModal from "@/components/ui-new/Modal";
import OrderChip from "./OrderChip";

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
      icon={<CalendarClock className="h-5 w-5" />}
      iconTone="cyan"
      subtitle={<OrderChip label={formatOrderNumber(order.orderNumber, order.orderSeries, order.id)} status="scheduled" />}
      onClose={onClose}
      busy={isConfirming}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={isConfirming}>Renunță</UiButton>
          <UiButton size="lg" className="sm:!h-9 !bg-ui-cyan-fg !text-ui-surface hover:brightness-110" onClick={() => onConfirm()} loading={isConfirming}>
            {!isConfirming && <Check className="h-4 w-4" aria-hidden="true" />}
            {isConfirming ? "Se confirmă..." : "Confirmă acum"}
          </UiButton>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-xl bg-ui-cyan-bg px-3.5 py-3 text-sm text-ui-cyan-fg">
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Programată pentru <b>{scheduledDateFormatted}</b></span>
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
