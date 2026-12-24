"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiSelect } from "@/components/ui-new/Field";
import { ACTION_LABELS, ENTITY_LABELS, type AuditEntry } from "./ActivityLogClassic";

const ENTITY_TONE: Record<string, UiTone> = { landing_page: "blue", product: "purple", upsell: "orange", store: "green", team_member: "gray", settings: "orange" };
const ACTION_COLOR: Record<string, string> = { create: "text-ui-green-fg", update: "text-ui-amber-fg", delete: "text-ui-red-fg", status_change: "text-ui-accent-fg", toggle_active: "text-ui-orange-fg" };

const LIMIT = 30;

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("ro-RO", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "boolean") return val ? "Da" : "Nu";
  return String(val);
}

function getEntityName(entry: AuditEntry): string {
  return entry.metadata?.name || entry.metadata?.title || entry.metadata?.email || entry.entity_id.substring(0, 8);
}

export default function ActivityLogNew() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totalPages = Math.ceil(total / LIMIT);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({ page: page.toString(), limit: LIMIT.toString() });
        if (entityFilter) params.append("entity_type", entityFilter);
        const response = await fetch(`/api/activity-logs?${params}`);
        if (!response.ok) throw new Error("Failed to fetch");
        const data = await response.json();
        if (cancelled) return;
        setLogs(data.logs || []);
        setTotal(data.total || 0);
      } catch (err) {
        console.error("Error fetching activity logs:", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [page, entityFilter]);

  const toggle = (id: string) => setExpandedId(expandedId === id ? null : id);

  const changesTable = (entry: AuditEntry) => (
    <div className="overflow-x-auto rounded-xl border border-ui-line bg-ui-bg p-3">
      <table className="w-full text-xs">
        <thead><tr className="text-left text-ui-t3"><th className="py-1 pr-4 font-medium">Câmp</th><th className="py-1 pr-4 font-medium">Valoare veche</th><th className="py-1 font-medium">Valoare nouă</th></tr></thead>
        <tbody>
          {Object.entries(entry.changes).map(([field, change]) => (
            <tr key={field} className="border-t border-ui-line">
              <td className="py-1.5 pr-4 font-medium text-ui-t2">{field}</td>
              <td className="py-1.5 pr-4 text-ui-red-fg">{formatValue(change.old)}</td>
              <td className="py-1.5 text-ui-green-fg">{formatValue(change.new)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Activity Log</h1>
        <p className="mt-1 text-sm text-ui-t2">Istoric modificări în aplicație</p>
      </div>

      <UiCard className="flex flex-wrap items-center gap-4 p-4">
        <UiSelect aria-label="Zona" className="!w-52" value={entityFilter} onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}>
          <option value="">Toate zonele</option>
          <option value="landing_page">Landing Pages</option>
          <option value="product">Produse</option>
          <option value="upsell">Upsells</option>
          <option value="store">Magazin</option>
          <option value="team_member">Echipă</option>
          <option value="settings">Setări</option>
        </UiSelect>
        <span className="text-sm text-ui-t3">{total} {total === 1 ? "înregistrare" : "înregistrări"}</span>
      </UiCard>

      {isLoading ? (
        <UiCard className="p-8 text-center text-sm text-ui-t3">Se încarcă...</UiCard>
      ) : logs.length === 0 ? (
        <UiCard className="p-8 text-center text-ui-t3">Nu există înregistrări.</UiCard>
      ) : (
        <>
          {/* Desktop */}
          <UiCard className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">
                  <th className="w-40 px-4 py-3 font-semibold">Dată</th>
                  <th className="w-52 px-4 py-3 font-semibold">Utilizator</th>
                  <th className="w-32 px-4 py-3 font-semibold">Zonă</th>
                  <th className="w-40 px-4 py-3 font-semibold">Acțiune</th>
                  <th className="px-4 py-3 font-semibold">Entitate</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => {
                  const n = Object.keys(entry.changes).length;
                  const open = expandedId === entry.id;
                  return (
                    <React.Fragment key={entry.id}>
                      <tr tabIndex={n > 0 ? 0 : undefined} aria-expanded={n > 0 ? open : undefined} className={`border-b border-ui-line hover:bg-ui-raised/50 ${n > 0 ? "cursor-pointer" : ""}`}
                        onClick={() => n > 0 && toggle(entry.id)} onKeyDown={(e) => { if (n > 0 && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(entry.id); } }}>
                        <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ui-t2">{formatDate(entry.created_at)}</td>
                        <td className="max-w-[13rem] truncate px-4 py-3 text-xs text-ui-t1" title={entry.user_email}>{entry.user_email}</td>
                        <td className="px-4 py-3"><UiBadge tone={ENTITY_TONE[entry.entity_type] || "gray"}>{ENTITY_LABELS[entry.entity_type] || entry.entity_type}</UiBadge></td>
                        <td className={`px-4 py-3 text-xs font-semibold ${ACTION_COLOR[entry.action] || "text-ui-t2"}`}>{ACTION_LABELS[entry.action] || entry.action}</td>
                        <td className="px-4 py-3 text-xs text-ui-t2">
                          <span className="flex items-center justify-between gap-3">
                            <span className="min-w-0 truncate">{getEntityName(entry)}</span>
                            {n > 0 && <span className="inline-flex shrink-0 items-center gap-1 text-ui-t3">{open ? <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}{n} câmpuri</span>}
                          </span>
                        </td>
                      </tr>
                      {open && n > 0 && <tr><td colSpan={5} className="bg-ui-bg px-4 py-3">{changesTable(entry)}</td></tr>}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </UiCard>

          {/* Mobile */}
          <UiCard className="overflow-hidden md:hidden">
            {logs.map((entry) => {
              const n = Object.keys(entry.changes).length;
              const open = expandedId === entry.id;
              return (
                <div key={entry.id} className="border-t border-ui-line first:border-0">
                  <button type="button" disabled={n === 0} aria-expanded={n > 0 ? open : undefined} onClick={() => toggle(entry.id)} className="flex w-full flex-col gap-1.5 px-3.5 py-3 text-left">
                    <span className="flex flex-wrap items-center justify-between gap-2"><UiBadge tone={ENTITY_TONE[entry.entity_type] || "gray"}>{ENTITY_LABELS[entry.entity_type] || entry.entity_type}</UiBadge><span className="text-xs tabular-nums text-ui-t3">{formatDate(entry.created_at)}</span></span>
                    <span className="text-[13.5px] font-semibold text-ui-t1">{getEntityName(entry)}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs"><b className={ACTION_COLOR[entry.action] || "text-ui-t2"}>{ACTION_LABELS[entry.action] || entry.action}</b><span className="truncate text-ui-t3">{entry.user_email}</span>{n > 0 && <span className="text-ui-t3">· {n} câmpuri</span>}</span>
                  </button>
                  {open && n > 0 && <div className="px-3.5 pb-3">{changesTable(entry)}</div>}
                </div>
              );
            })}
          </UiCard>
        </>
      )}

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-ui-t3">Pagina {page} din {totalPages}</span>
          <div className="flex gap-1.5">
            <UiButton size="sm" aria-label="Prima pagină" onClick={() => setPage(1)} disabled={page === 1}>«</UiButton>
            <UiButton size="sm" onClick={() => setPage(page - 1)} disabled={page === 1}>← Anterior</UiButton>
            <UiButton size="sm" onClick={() => setPage(page + 1)} disabled={page === totalPages}>Următor →</UiButton>
            <UiButton size="sm" aria-label="Ultima pagină" onClick={() => setPage(totalPages)} disabled={page === totalPages}>»</UiButton>
          </div>
        </div>
      )}
    </div>
  );
}
