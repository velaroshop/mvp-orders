"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AlarmClock, CircleCheck, HandCoins, Repeat, Search } from "lucide-react";
import { formatMoney } from "@/lib/billing";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiCard from "@/components/ui-new/Card";

interface OrgRow {
  id: string;
  name: string;
  isActive: boolean;
  isPending: boolean;
  invoicePlan: string;
  hasBilling: boolean;
  billingEnabled: boolean;
  paused: boolean;
  freeUntil: string | null;
  currency: string;
  price: number | null;
  discountPercent: number;
  nextInvoiceDate: string | null;
  lastInvoice: { series: string | null; number: string | null; amount: number; currency: string; issuedAt: string; status: string } | null;
  paymentState: "overdue" | "due_soon" | "ok" | "none";
  overdueDays: number;
  daysToDue: number | null;
  outstanding: number;
}

interface Summary {
  overdueCount: number;
  overdueSum: number;
  outstandingSum: number;
  paidThisMonth: number;
  recurring: number;
}

function fmtDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function BillingState({ org }: { org: OrgRow }) {
  let tone: UiTone = "green", text = "Activă";
  if (!org.billingEnabled) { tone = "gray"; text = "Oprită"; }
  else if (org.paused) { tone = "amber"; text = "În pauză"; }
  else if (org.freeUntil && org.nextInvoiceDate && org.freeUntil >= new Date().toISOString().slice(0, 10)) { tone = "cyan"; text = `Gratuit până ${fmtDate(org.freeUntil)}`; }
  return <UiBadge tone={tone} dot>{text}</UiBadge>;
}

function PaymentState({ org }: { org: OrgRow }) {
  if (org.paymentState === "overdue") return <span className="inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full bg-ui-danger px-[9px] text-xs font-semibold text-white"><i className="h-1.5 w-1.5 rounded-full bg-current" />Restantă {plural(org.overdueDays, "zi", "zile")}</span>;
  if (org.paymentState === "due_soon") return <UiBadge tone="amber" dot>{org.daysToDue === 0 ? "Scadentă azi" : `Scadentă în ${plural(org.daysToDue ?? 0, "zi", "zile")}`}</UiBadge>;
  if (org.paymentState === "ok") return <UiBadge tone="green" dot>{org.outstanding > 0 ? "Emisă" : "La zi"}</UiBadge>;
  return <span className="text-ui-t3">—</span>;
}

function OrgTags({ org }: { org: OrgRow }) {
  if (org.isPending) return <UiBadge tone="amber" className="ml-2 !h-5 !text-[10.5px]">NOU</UiBadge>;
  if (!org.isActive) return <UiBadge tone="gray" className="ml-2 !h-5 !text-[10.5px]">SUSPENDAT</UiBadge>;
  return null;
}

export default function BillingListNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [organizations, setOrganizations] = useState<OrgRow[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [query, setQuery] = useState("");

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  useEffect(() => {
    if (!isSuperadmin) return;
    (async () => {
      try {
        const res = await fetch("/api/superadmin/billing");
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Eroare la încărcare");
        setNeedsMigration(!!json.needsMigration);
        setOrganizations(json.organizations || []);
        setSummary(json.summary || null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Eroare la încărcare");
      } finally {
        setLoading(false);
      }
    })();
  }, [isSuperadmin]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return organizations.filter((o) => (!onlyOverdue || o.paymentState === "overdue") && (!q || o.name.toLowerCase().includes(q)));
  }, [organizations, onlyOverdue, query]);

  if (!isSuperadmin) return null;

  const kpi = (icon: React.ReactNode, label: string, value: React.ReactNode, sub?: string, danger = false) => (
    <UiCard className={`flex flex-col gap-1 px-[18px] py-4 ${danger ? "!border-ui-red-fg/50 !bg-ui-red-bg" : ""}`}>
      <div className={`flex items-center gap-2 text-[12.5px] ${danger ? "text-ui-red-fg" : "text-ui-t3"}`}>{icon}{label}</div>
      <div className={`text-[26px] font-bold leading-[1.15] tracking-tight tabular-nums ${danger ? "text-ui-red-fg" : "text-ui-t1"}`}>{value}</div>
      {sub && <div className="text-xs text-ui-t3">{sub}</div>}
    </UiCard>
  );

  return (
    <div className="flex flex-col gap-[18px]">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight text-ui-t1">Billing</h1>
        <p className="mt-1 text-sm text-ui-t2">Abonamentele organizațiilor, facturile emise și încasările.</p>
      </div>

      {error && <UiBanner tone="error">{error}</UiBanner>}
      {needsMigration && <UiBanner tone="warning">Tabelele de facturare nu există încă. Rulează migrarea 110 în Supabase, apoi reîncarcă pagina.</UiBanner>}

      {summary && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5">
          {kpi(<AlarmClock className="h-4 w-4" aria-hidden="true" />, "Restante", summary.overdueCount, formatMoney(summary.overdueSum), summary.overdueCount > 0)}
          {kpi(<HandCoins className="h-4 w-4" aria-hidden="true" />, "De încasat", formatMoney(summary.outstandingSum), "facturi emise, neachitate")}
          {kpi(<CircleCheck className="h-4 w-4" aria-hidden="true" />, "Încasat luna aceasta", <span className="text-ui-green-fg">{formatMoney(summary.paidThisMonth)}</span>)}
          {kpi(<Repeat className="h-4 w-4" aria-hidden="true" />, "Venit lunar recurent", formatMoney(summary.recurring), "organizații cu facturare activă")}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ui-t3" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută organizație…" aria-label="Caută organizație"
            className="h-[42px] w-full rounded-[10px] border border-ui-line2 bg-ui-surface pl-10 pr-3 text-sm text-ui-t1 placeholder:text-ui-t3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ui-accent" />
        </div>
        <button type="button" onClick={() => setOnlyOverdue((v) => !v)} aria-pressed={onlyOverdue}
          className={`inline-flex h-[42px] items-center gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors ${onlyOverdue ? "bg-ui-red-bg text-ui-red-fg ring-1 ring-ui-red-fg/40" : "bg-ui-raised text-ui-t1 hover:bg-ui-line"}`}>
          <AlarmClock className="h-4 w-4" aria-hidden="true" />Doar restante
        </button>
        <span className="ml-auto text-[13px] text-ui-t3">{plural(rows.length, "organizație", "organizații")}</span>
      </div>

      {/* Desktop table */}
      <UiCard className="hidden overflow-x-auto md:block">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">
              {["Organizație", "Plan", "Preț / lună", "Facturare", "Următoarea factură", "Ultima factură", "Plată"].map((h) => <th key={h} className="whitespace-nowrap px-3.5 py-3 font-semibold first:pl-4">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7} className="px-4 py-9 text-center text-ui-t3">Se încarcă…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={7} className="px-4 py-9 text-center text-ui-t3">{onlyOverdue ? "Nu există facturi restante." : query ? "Nicio organizație nu se potrivește căutării." : "Nu există organizații."}</td></tr>}
            {rows.map((org) => (
              <tr key={org.id} className="cursor-pointer border-b border-ui-line last:border-0 hover:bg-ui-raised/60" onClick={() => router.push(`/admin/superadmin/billing/${org.id}`)}>
                <td className="px-3.5 py-3.5 pl-4">
                  <Link href={`/admin/superadmin/billing/${org.id}`} onClick={(e) => e.stopPropagation()} className="text-sm font-semibold text-ui-t1 hover:underline">{org.name}</Link>
                  <OrgTags org={org} />
                </td>
                <td className="px-3.5 py-3.5">{org.hasBilling ? <UiBadge tone={org.invoicePlan === "ultra" ? "purple" : "blue"}>{org.invoicePlan.toUpperCase()}</UiBadge> : <span className="text-ui-t3">—</span>}</td>
                <td className="whitespace-nowrap px-3.5 py-3.5 tabular-nums text-ui-t1">
                  {org.price != null ? formatMoney(org.price, org.currency) : "—"}
                  {org.discountPercent > 0 && <span className="ml-1 text-xs text-ui-t3">(−{org.discountPercent}%)</span>}
                </td>
                <td className="px-3.5 py-3.5"><BillingState org={org} /></td>
                <td className="whitespace-nowrap px-3.5 py-3.5 tabular-nums text-ui-t2">{org.nextInvoiceDate ? fmtDate(org.nextInvoiceDate) : "—"}</td>
                <td className="px-3.5 py-3.5 text-ui-t1">
                  {org.lastInvoice ? (
                    <>
                      <span className="whitespace-nowrap font-medium">{`${org.lastInvoice.series || ""}${org.lastInvoice.number || ""}` || "factură"}</span>
                      <span className="block text-xs text-ui-t3">{formatMoney(org.lastInvoice.amount, org.lastInvoice.currency)} · {fmtDate(org.lastInvoice.issuedAt)}</span>
                    </>
                  ) : "—"}
                </td>
                <td className="whitespace-nowrap px-3.5 py-3.5"><PaymentState org={org} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </UiCard>

      {/* Mobile cards */}
      <div className="flex flex-col gap-2.5 md:hidden">
        {loading && <UiCard className="px-4 py-8 text-center text-ui-t3">Se încarcă…</UiCard>}
        {!loading && rows.length === 0 && <UiCard className="px-4 py-8 text-center text-ui-t3">{onlyOverdue ? "Nu există facturi restante." : query ? "Nicio organizație nu se potrivește căutării." : "Nu există organizații."}</UiCard>}
        {rows.map((org) => (
          <Link key={org.id} href={`/admin/superadmin/billing/${org.id}`} className="block rounded-[14px] border border-ui-line bg-ui-surface p-3 text-ui-t1">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-[14.5px] font-semibold">{org.name}<OrgTags org={org} /></span>
              {org.hasBilling && <UiBadge tone={org.invoicePlan === "ultra" ? "purple" : "blue"}>{org.invoicePlan.toUpperCase()}</UiBadge>}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2.5 text-[13px] text-ui-t2">
              <span className="tabular-nums">{org.price != null ? formatMoney(org.price, org.currency) : "—"}{org.discountPercent > 0 && <span className="ml-1 text-xs text-ui-t3">(−{org.discountPercent}%)</span>}</span>
              <BillingState org={org} />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2.5 text-[13px] text-ui-t2">
              <span>{org.nextInvoiceDate ? `Următoarea: ${fmtDate(org.nextInvoiceDate)}` : "Fără factură programată"}</span>
              <PaymentState org={org} />
            </div>
            {org.lastInvoice && <div className="mt-1.5 text-xs text-ui-t3">Ultima: {`${org.lastInvoice.series || ""}${org.lastInvoice.number || ""}` || "factură"} · {formatMoney(org.lastInvoice.amount, org.lastInvoice.currency)} · {fmtDate(org.lastInvoice.issuedAt)}</div>}
          </Link>
        ))}
      </div>
    </div>
  );
}
