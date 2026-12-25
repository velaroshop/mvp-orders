"use client";

import { useEffect, useState } from "react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import { RefreshCw } from "lucide-react";
import UiModal from "@/components/ui-new/Modal";
import OrderChip from "./OrderChip";

interface Props {
  orderLabel?: string;
  orderStatus?: string;
  isOpen: boolean;
  onClose: () => void;
  onSync: (newStatus: string) => Promise<void>;
  orderId: string;
}

interface SyncData {
  currentMvpStatus: string;
  helpshipStatus: string;
  suggestedMvpStatus: string | null;
  needsSync: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "În așteptare",
  confirmed: "Confirmată",
  cancelled: "Anulată",
  hold: "Hold",
  queue: "Coadă",
  testing: "Testare",
  sync_error: "Eroare sync",
  scheduled: "Programată",
};

const STATUS_TONES: Record<string, UiTone> = {
  pending: "amber",
  confirmed: "green",
  cancelled: "gray",
  hold: "orange",
  queue: "purple",
  testing: "blue",
  sync_error: "red",
  scheduled: "cyan",
};

/** Compares the status here with the one in Helpship and offers to align it. */
export default function SyncStatusModalNew({ isOpen, onClose, onSync, orderId, orderLabel, orderStatus }: Props) {
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncData, setSyncData] = useState<SyncData | null>(null);

  useEffect(() => {
    if (isOpen && orderId) {
      fetchStatus();
    }
    if (!isOpen) {
      setSyncData(null);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, orderId]);

  async function fetchStatus() {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/orders/${orderId}/sync-status`);
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to check status");
      }
      const data = await response.json();
      setSyncData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check status");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSync() {
    if (!syncData?.suggestedMvpStatus) return;
    setIsSyncing(true);
    setError(null);
    try {
      await onSync(syncData.suggestedMvpStatus);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync status");
    } finally {
      setIsSyncing(false);
    }
  }

  if (!isOpen) return null;

  return (
    <UiModal
      size="md"
      title="Sincronizare cu Helpship"
      icon={<RefreshCw className="h-5 w-5" />}
      iconTone="blue"
      subtitle={<OrderChip label={orderLabel} status={orderStatus} />}
      onClose={onClose}
      busy={isSyncing}
      footer={
        <>
          <UiButton size="lg" className="sm:!h-9" onClick={onClose} disabled={isSyncing}>Închide</UiButton>
          {syncData?.needsSync && syncData.suggestedMvpStatus && (
            <UiButton size="lg" className="sm:!h-9" variant="primary" onClick={handleSync} loading={isSyncing}>
              {isSyncing ? "Se sincronizează..." : "Sincronizează statusul"}
            </UiButton>
          )}
        </>
      }
    >
      {isLoading && (
        <div className="py-8 text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-ui-line2 border-t-ui-accent" />
          <p className="mt-3 text-sm text-ui-t3">Se verifică statusul din Helpship...</p>
        </div>
      )}

      {error && !isLoading && (
        <UiBanner tone="error">
          <p>{error}</p>
          <button onClick={fetchStatus} className="mt-2 text-sm underline">Încearcă din nou</button>
        </UiBanner>
      )}

      {syncData && !isLoading && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 text-center">
              <p className="mb-2 text-xs text-ui-t3">Status aici</p>
              <UiBadge tone={STATUS_TONES[syncData.currentMvpStatus] ?? "gray"}>
                {STATUS_LABELS[syncData.currentMvpStatus] || syncData.currentMvpStatus}
              </UiBadge>
            </div>
            <div className="text-2xl text-ui-t3" aria-hidden="true">{syncData.needsSync ? "→" : "="}</div>
            <div className="flex-1 text-center">
              <p className="mb-2 text-xs text-ui-t3">Status în Helpship</p>
              <UiBadge tone={STATUS_TONES[syncData.suggestedMvpStatus || ""] ?? "gray"}>{syncData.helpshipStatus}</UiBadge>
            </div>
          </div>

          {syncData.needsSync ? (
            <UiBanner tone="warning">
              Statusurile sunt diferite. Vrei să actualizezi statusul local de la{" "}
              <strong>{STATUS_LABELS[syncData.currentMvpStatus]}</strong> la{" "}
              <strong>{STATUS_LABELS[syncData.suggestedMvpStatus || ""]}</strong>?
            </UiBanner>
          ) : (
            <UiBanner tone="success">Statusurile sunt deja sincronizate. Nu e nevoie de nicio acțiune.</UiBanner>
          )}

          {!syncData.suggestedMvpStatus && syncData.helpshipStatus === "Error" && (
            <UiBanner tone="error">Comanda are statusul „Error” în Helpship. Verifică manual în dashboard-ul Helpship.</UiBanner>
          )}
        </div>
      )}
    </UiModal>
  );
}
