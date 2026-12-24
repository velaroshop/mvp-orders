"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import type { RefundRequest } from "./RefundsListClassic";

const STATUS_TONE: Record<RefundRequest["status"], UiTone> = { new: "red", in_progress: "orange", completed: "green" };
const STATUS_LABEL: Record<RefundRequest["status"], string> = { new: "Nou", in_progress: "În lucru", completed: "Finalizat" };
const TABS = [["all", "Toate"], ["new", "Noi"], ["in_progress", "În lucru"], ["completed", "Finalizate"]] as const;

const dateTime = (d: string) => new Date(d).toLocaleDateString("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const detailsBtn = "inline-flex h-8 items-center justify-center rounded-[9px] bg-ui-raised px-3 text-[12.5px] font-semibold text-ui-t1 no-underline hover:bg-ui-line";

export default function RefundsListNew() {
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  async function loadRefunds() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search) params.set("search", search);
      const res = await fetch(`/api/refunds?${params}`);
      if (!res.ok) throw new Error("Failed to load refunds");
      const data = await res.json();
      setRefunds(data.refunds);
    } catch (error) {
      console.error("Error loading refunds:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRefunds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, search]);

  async function updateStatus(id: string, newStatus: string) {
    try {
      const res = await fetch(`/api/refunds/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: newStatus }) });
      if (!res.ok) throw new Error("Failed to update");
      loadRefunds();
    } catch (error) {
      console.error("Error updating refund:", error);
    }
  }

  const newCount = refunds.filter((r) => r.status === "new").length;

  const actions = (r: RefundRequest) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {r.status === "new" && <UiButton size="sm" variant="primary" onClick={() => updateStatus(r.id, "in_progress")}>Preia cererea</UiButton>}
      {r.status === "in_progress" && <UiButton size="sm" variant="success" onClick={() => updateStatus(r.id, "completed")}>Finalizează</UiButton>}
      <Link href={`/admin/refunds/${r.id}`} className={detailsBtn}>Detalii</Link>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Returnări</h1>
        <p className="mt-1 text-sm text-ui-t2">Gestionează cererile de returnare produse</p>
      </div>

      <UiCard className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div role="group" aria-label="Status" className="flex flex-wrap gap-1.5">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={statusFilter === key} onClick={() => setStatusFilter(key)}
              className={`inline-flex items-center rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${statusFilter === key ? "bg-ui-accent text-white" : "bg-ui-raised text-ui-t2 hover:text-ui-t1"}`}>
              {label}
              {key === "new" && newCount > 0 && <span className="ml-1.5 rounded-full bg-ui-danger px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{newCount}</span>}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setSearch(searchInput); }} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
            <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Caută după nume, email, telefon, tichet..." aria-label="Caută cereri"
              className="h-[42px] w-full rounded-[10px] border border-ui-line2 bg-ui-surface pl-10 pr-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent" />
          </div>
          <UiButton type="submit" className="!h-[42px]">Caută</UiButton>
          {search && <UiButton aria-label="Șterge căutarea" className="!h-[42px]" onClick={() => { setSearch(""); setSearchInput(""); }}><X className="h-4 w-4" aria-hidden="true" /></UiButton>}
        </form>
      </UiCard>

      {loading ? (
        <UiCard className="p-8 text-center text-sm text-ui-t3">Se încarcă returnările...</UiCard>
      ) : refunds.length === 0 ? (
        <UiCard className="p-10 text-center text-ui-t2">{search ? "Nicio cerere găsită pentru căutarea ta." : "Nicio cerere de returnare."}</UiCard>
      ) : (
        <>
          <UiCard className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead><tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">{["Tichet", "Client", "Produs", "Motiv", "Status", "Data", "Acțiuni"].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold ${i === 6 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody>
                {refunds.map((r) => (
                  <tr key={r.id} className="border-b border-ui-line align-top last:border-0 hover:bg-ui-raised/50">
                    <td className="px-4 py-3"><Link href={`/admin/refunds/${r.id}`} className="font-mono text-xs font-semibold text-ui-link hover:underline">{r.ticket_number}</Link></td>
                    <td className="px-4 py-3"><div className="font-semibold text-ui-t1">{r.full_name}</div><div className="text-xs text-ui-t3">{r.email}</div>{r.phone && <div className="text-xs text-ui-t3">{r.phone}</div>}</td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-ui-t1" title={r.product_name}>{r.product_name}</td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-xs text-ui-t2" title={r.motive}>{r.motive}</td>
                    <td className="px-4 py-3"><UiBadge tone={STATUS_TONE[r.status]} dot>{STATUS_LABEL[r.status]}</UiBadge></td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ui-t2">{dateTime(r.created_at)}</td>
                    <td className="px-4 py-3">{actions(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </UiCard>
          <div className="flex flex-col gap-2.5 md:hidden">
            {refunds.map((r) => (
              <UiCard key={r.id} className="flex flex-col gap-2 p-3.5">
                <div className="flex items-start justify-between gap-2"><Link href={`/admin/refunds/${r.id}`} className="font-mono text-xs font-semibold text-ui-link">{r.ticket_number}</Link><UiBadge tone={STATUS_TONE[r.status]} dot>{STATUS_LABEL[r.status]}</UiBadge></div>
                <div><div className="font-semibold text-ui-t1">{r.full_name}</div><div className="break-all text-xs text-ui-t3">{r.email}{r.phone ? ` · ${r.phone}` : ""}</div></div>
                <div className="text-[13px] text-ui-t1">{r.product_name}</div>
                <div className="text-xs text-ui-t2">{r.motive}</div>
                <div className="flex items-center justify-between gap-2"><span className="text-xs tabular-nums text-ui-t3">{dateTime(r.created_at)}</span>{actions(r)}</div>
              </UiCard>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
