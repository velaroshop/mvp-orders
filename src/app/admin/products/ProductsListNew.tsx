"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Package, Pencil, Plus, Rocket, Search, Trash2, X } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiSelect } from "@/components/ui-new/Field";
import UiToast, { type ToastType } from "@/components/ui-new/Toast";
import type { Product } from "./ProductsListClassic";

const STATUS_TONE: Record<string, UiTone> = { active: "green", testing: "orange", inactive: "gray" };
const STATUS_LABEL: Record<string, string> = { active: "Activ", testing: "Test", inactive: "Inactiv" };

type Action = { k: "promote" | "cancel" | "delete"; product: Product };

const formatDate = (d: string) => new Date(d).toLocaleDateString("ro-RO", { year: "numeric", month: "short", day: "numeric" });
const linkBtn = "inline-flex items-center gap-2 rounded-[9px] bg-ui-accent px-3.5 py-2 text-[13px] font-semibold text-white no-underline hover:bg-ui-accent-h";

export default function ProductsListNew() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [toast, setToast] = useState<{ isOpen: boolean; type: ToastType; message: string }>({ isOpen: false, type: "success", message: "" });

  async function fetchProducts() {
    try {
      setIsLoading(true);
      const res = await fetch("/api/products");
      if (!res.ok) throw new Error("Eroare la încărcarea produselor");
      const data = await res.json();
      setProducts(data.products || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Nu s-au putut încărca produsele");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
  }, []);

  const say = (type: ToastType, message: string) => setToast({ isOpen: true, type, message });

  async function run(a: Action) {
    const { k, product } = a;
    try {
      if (k === "delete") {
        const res = await fetch(`/api/products/${product.id}`, { method: "DELETE" });
        if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Eroare"); }
        say("success", `Produsul „${product.name}" a fost șters.`);
      } else {
        const res = await fetch(`/api/products/${product.id}/${k === "promote" ? "promote-testing-orders" : "cancel-testing-orders"}`, { method: "POST" });
        if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Eroare"); }
        const result = await res.json();
        say("success", k === "promote" ? `${result.count} ${result.count === 1 ? "comandă promovată" : "comenzi promovate"} cu succes!` : `${result.count} ${result.count === 1 ? "comandă anulată" : "comenzi anulate"} cu succes!`);
      }
      await fetchProducts();
    } catch (e) {
      say("error", e instanceof Error ? e.message : k === "delete" ? "Eroare la ștergere" : k === "promote" ? "Eroare la promovare" : "Eroare la anulare");
    }
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => (!statusFilter || p.status === statusFilter) && (!q || p.name.toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q)));
  }, [products, query, statusFilter]);

  const totalTest = products.reduce((a, p) => a + (p.testing_orders_count || 0), 0);
  const kpi = (l: string, v: number, sub?: string) => (
    <UiCard className="px-[18px] py-3.5"><div className="text-[12.5px] text-ui-t3">{l}</div><div className="text-2xl font-bold tabular-nums tracking-tight text-ui-t1">{v}</div>{sub && <div className="text-xs text-ui-t3">{sub}</div>}</UiCard>
  );

  const badges = (p: Product) => (
    <>
      <UiBadge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</UiBadge>
    </>
  );
  const testCell = (p: Product) =>
    (p.testing_orders_count || 0) > 0 ? (
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-semibold text-ui-blue-fg">{p.testing_orders_count} {p.testing_orders_count === 1 ? "comandă" : "comenzi"}</span>
        <UiButton size="sm" variant="success" onClick={() => setAction({ k: "promote", product: p })}><Rocket className="h-3.5 w-3.5" aria-hidden="true" />Promovează toate</UiButton>
        <UiButton size="sm" variant="soft-danger" onClick={() => setAction({ k: "cancel", product: p })}><X className="h-3.5 w-3.5" aria-hidden="true" />Anulează toate</UiButton>
      </div>
    ) : <span className="text-xs italic text-ui-t3">Nicio comandă de test.</span>;
  const rowActions = (p: Product) => (
    <span className="flex items-center justify-end gap-1">
      <Link href={`/admin/products/${p.id}/edit`} title="Editează" aria-label={`Editează ${p.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-raised hover:text-ui-t1"><Pencil className="h-4 w-4" aria-hidden="true" /></Link>
      {p.is_in_use ? (
        <span title="Produsul e folosit într-o pagină de landing sau într-un upsell, așa că nu poate fi șters." aria-label="Ștergerea nu e posibilă: produsul e folosit" className="grid h-9 w-9 cursor-not-allowed place-items-center rounded-lg text-ui-t3 opacity-40"><Trash2 className="h-4 w-4" aria-hidden="true" /></span>
      ) : (
        <button type="button" onClick={() => setAction({ k: "delete", product: p })} title="Șterge" aria-label={`Șterge ${p.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t2 hover:bg-ui-red-bg hover:text-ui-red-fg"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
      )}
    </span>
  );
  const nameCell = (p: Product) => (
    <span className="flex min-w-0 flex-wrap items-center gap-2"><b className="truncate text-ui-t1">{p.name}</b>{p.is_virtual && <UiBadge tone="gray">Virtual</UiBadge>}{(p.variations_count || 0) > 0 && <UiBadge tone="gray">{p.variations_count} var.</UiBadge>}</span>
  );

  const dlg = action && {
    promote: { tone: "green" as const, icon: <Rocket className="h-5 w-5" />, title: "Promovează comenzile de test", ok: "Promovează", msg: (n: number) => `Ești sigur că vrei să promovezi ${n} ${n === 1 ? "comandă de test" : "comenzi de test"} în comenzi reale? Vor fi sincronizate cu Helpship.` },
    cancel: { tone: "red" as const, icon: <X className="h-5 w-5" />, title: "Anulează comenzile de test", ok: "Anulează comenzile", msg: (n: number) => `Ești sigur că vrei să anulezi ${n} ${n === 1 ? "comandă de test" : "comenzi de test"}? Această acțiune nu poate fi anulată.` },
    delete: { tone: "red" as const, icon: <Trash2 className="h-5 w-5" />, title: "Șterge produsul", ok: "Șterge produsul", msg: () => `Ești sigur că vrei să ștergi „${action.product.name}"? Această acțiune nu poate fi anulată.` },
  }[action.k];

  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Produse</h1><p className="mt-1 text-sm text-ui-t2">Gestionează catalogul de produse</p></div>
        <Link href="/admin/products/new" className={linkBtn}><Plus className="h-4 w-4" aria-hidden="true" />Produs nou</Link>
      </div>

      {isLoading ? (
        <UiCard className="p-8 text-center text-sm text-ui-t3">Se încarcă produsele...</UiCard>
      ) : error ? (
        <UiBanner tone="error">{error}</UiBanner>
      ) : products.length === 0 ? (
        <UiCard className="flex flex-col items-center gap-3 p-12 text-center"><Package className="h-10 w-10 text-ui-t3" aria-hidden="true" /><p className="text-sm text-ui-t2">Niciun produs adăugat încă.</p><Link href="/admin/products/new" className={linkBtn}><Plus className="h-4 w-4" aria-hidden="true" />Creează primul produs</Link></UiCard>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {kpi("Produse", products.length)}
            {kpi("Active", products.filter((p) => p.status === "active").length)}
            {kpi("Comenzi de test", totalTest, "în așteptare, la toate produsele")}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută după nume sau SKU…" aria-label="Caută produs" className="h-[42px] w-full rounded-[10px] border border-ui-line2 bg-ui-surface pl-10 pr-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent" />
            </div>
            <UiSelect aria-label="Status" className="!w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Toate statusurile</option><option value="active">Activ</option><option value="testing">Test</option><option value="inactive">Inactiv</option>
            </UiSelect>
            <span className="ml-auto text-[13px] text-ui-t3">{shown.length} {shown.length === 1 ? "produs" : "produse"}</span>
          </div>

          <UiCard className="hidden overflow-x-auto md:block">
            <table className="w-full text-[13px]">
              <thead><tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">{["Nume", "SKU", "Status", "Comenzi de test", "Creat", "Acțiuni"].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold ${i === 5 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody>
                {shown.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-ui-t3">Niciun produs nu se potrivește filtrelor.</td></tr>}
                {shown.map((p) => (
                  <tr key={p.id} className="border-b border-ui-line align-middle last:border-0 hover:bg-ui-raised/50">
                    <td className="px-4 py-3">{nameCell(p)}{p.is_in_use && <span className="mt-0.5 block text-[11.5px] text-ui-t3">Folosit în landing pages sau upsell-uri</span>}</td>
                    <td className="px-4 py-3 font-mono text-ui-t2">{p.sku || "—"}</td>
                    <td className="px-4 py-3">{badges(p)}</td>
                    <td className="px-4 py-3">{testCell(p)}</td>
                    <td className="px-4 py-3 text-ui-t2">{formatDate(p.created_at)}</td>
                    <td className="px-4 py-3">{rowActions(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </UiCard>

          <div className="flex flex-col gap-2.5 md:hidden">
            {shown.length === 0 && <UiCard className="p-8 text-center text-ui-t3">Niciun produs nu se potrivește filtrelor.</UiCard>}
            {shown.map((p) => (
              <UiCard key={p.id} className="flex flex-col gap-2.5 p-3.5">
                <div className="flex items-start justify-between gap-2"><div className="min-w-0">{nameCell(p)}<span className="font-mono text-xs text-ui-t3">{p.sku || "—"}</span></div>{badges(p)}</div>
                {p.is_in_use && <span className="text-[11.5px] text-ui-t3">Folosit în landing pages sau upsell-uri</span>}
                <div>{testCell(p)}</div>
                <div className="flex items-center justify-between text-xs text-ui-t3"><span>Creat {formatDate(p.created_at)}</span>{rowActions(p)}</div>
              </UiCard>
            ))}
          </div>
        </>
      )}

      {action && dlg && (
        <UiConfirmDialog tone={dlg.tone} icon={dlg.icon} title={dlg.title} message={dlg.msg(action.product.testing_orders_count || 0)} confirmLabel={dlg.ok}
          onCancel={() => setAction(null)} onConfirm={() => { const a = action; setAction(null); void run(a); }} />
      )}
      <UiToast isOpen={toast.isOpen} onClose={() => setToast((t) => ({ ...t, isOpen: false }))} type={toast.type} message={toast.message} />
    </div>
  );
}
