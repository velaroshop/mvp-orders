"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import type { Store } from "./StoreListClassic";

const formatDate = (d: string) => new Date(d).toLocaleDateString("ro-RO", { year: "numeric", month: "short", day: "numeric" });
const linkBtn = "inline-flex items-center gap-2 rounded-[9px] bg-ui-accent px-3.5 py-2 text-[13px] font-semibold text-white no-underline hover:bg-ui-accent-h";

export default function StoreListNew() {
  const [stores, setStores] = useState<Store[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Store | null>(null);

  async function fetchStores() {
    try {
      setIsLoading(true);
      const response = await fetch("/api/stores");
      if (!response.ok) throw new Error("Failed to fetch stores");
      const data = await response.json();
      setStores(data.stores || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stores");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchStores();
  }, []);

  async function handleDelete(storeId: string) {
    try {
      const response = await fetch(`/api/stores/${storeId}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete store");
      fetchStores();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete store");
    }
  }

  const inUse = (s: Store) => !!s.landing_pages_count && s.landing_pages_count > 0;
  const swatches = (s: Store) => (
    <span className="flex items-center gap-1.5">
      {[["Primary", s.primary_color], ["Accent", s.accent_color], ["Background", s.background_color], ["Text on Dark", s.text_on_dark_color]].map(([l, c]) => <i key={l} className="h-5 w-5 rounded border border-ui-line2" style={{ backgroundColor: c }} title={`${l}: ${c}`} />)}
    </span>
  );
  const tracking = (s: Store) => (
    <span className="flex items-center gap-1.5">
      {s.client_side_tracking && <UiBadge tone="blue">Pixel</UiBadge>}
      {s.server_side_tracking && <UiBadge tone="purple">API</UiBadge>}
      {!s.client_side_tracking && !s.server_side_tracking && <span className="text-xs text-ui-t3">—</span>}
    </span>
  );
  const actions = (s: Store) => (
    <span className="flex items-center justify-end gap-1">
      <Link href={`/admin/store/${s.id}/edit`} title="Editează" aria-label={`Editează ${s.url}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"><Pencil className="h-4 w-4" aria-hidden="true" /></Link>
      {inUse(s) ? (
        <span title={`Nu poți șterge: ${s.landing_pages_count} landing page-uri folosesc magazinul`} aria-label="Ștergerea nu e posibilă cât timp magazinul are landing page-uri" className="grid h-9 w-9 cursor-not-allowed place-items-center rounded-lg text-ui-t3 opacity-40"><Trash2 className="h-4 w-4" aria-hidden="true" /></span>
      ) : (
        <button type="button" onClick={() => setDeleteTarget(s)} title="Șterge" aria-label={`Șterge ${s.url}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-red-bg hover:text-ui-red-fg"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
      )}
    </span>
  );

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Magazine</h1>
          <p className="mt-1 text-sm text-ui-t2">Gestionează magazinele și configurațiile acestora</p>
        </div>
        <Link href="/admin/store/new" className={linkBtn}><Plus className="h-4 w-4" aria-hidden="true" />Magazin nou</Link>
      </div>

      {error && <UiBanner tone="error" onDismiss={() => setError(null)}>{error}</UiBanner>}

      {isLoading ? (
        <UiCard className="p-8 text-center text-sm text-ui-t3">Se încarcă magazinele...</UiCard>
      ) : stores.length === 0 && !error ? (
        <UiCard className="flex flex-col items-center gap-4 p-10 text-center"><p className="text-ui-t2">Niciun magazin găsit.</p><Link href="/admin/store/new" className={linkBtn}>Creează primul magazin</Link></UiCard>
      ) : stores.length > 0 ? (
        <>
          <UiCard className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead><tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">{["URL", "Serie comenzi", "Culori", "Tracking", "Landing pages", "Creat", "Acțiuni"].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold ${i === 6 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody>
                {stores.map((s) => (
                  <tr key={s.id} className="border-b border-ui-line last:border-0 hover:bg-ui-raised/50">
                    <td className="px-4 py-3 font-semibold text-ui-t1">{s.url}</td>
                    <td className="px-4 py-3 text-ui-t2">{s.order_series}</td>
                    <td className="px-4 py-3">{swatches(s)}</td>
                    <td className="px-4 py-3">{tracking(s)}</td>
                    <td className="px-4 py-3 tabular-nums text-ui-t2">{s.landing_pages_count ?? 0}</td>
                    <td className="px-4 py-3 text-ui-t2">{formatDate(s.created_at)}</td>
                    <td className="px-4 py-3">{actions(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </UiCard>
          <div className="flex flex-col gap-2.5 md:hidden">
            {stores.map((s) => (
              <UiCard key={s.id} className="flex flex-col gap-2 p-3.5">
                <div className="flex items-start justify-between gap-2"><b className="break-all text-ui-t1">{s.url}</b><span className="shrink-0 text-xs text-ui-t3">Serie {s.order_series}</span></div>
                <div className="flex flex-wrap items-center justify-between gap-2">{swatches(s)}{tracking(s)}</div>
                <div className="flex items-center justify-between text-xs text-ui-t3"><span>{s.landing_pages_count ?? 0} landing page-uri · creat {formatDate(s.created_at)}</span>{actions(s)}</div>
              </UiCard>
            ))}
          </div>
        </>
      ) : null}

      {deleteTarget && (
        <UiConfirmDialog tone="red" icon={<Trash2 className="h-5 w-5" />} title="Ștergi magazinul?"
          message={`Ești sigur că vrei să ștergi acest magazin (${deleteTarget.url})?`}
          confirmLabel="Șterge magazinul" onCancel={() => setDeleteTarget(null)} onConfirm={() => { const id = deleteTarget.id; setDeleteTarget(null); void handleDelete(id); }} />
      )}
    </div>
  );
}
