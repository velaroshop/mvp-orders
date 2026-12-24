"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Ban, CircleAlert, FileDown, HandCoins, Mail, Receipt, Search, Trash2, TriangleAlert } from "lucide-react";
import {
  addDays,
  daysBetween,
  effectivePrice,
  formatMoney,
  invoiceState,
  nextInvoiceDate,
  PAYMENT_TERM_DAYS,
} from "@/lib/billing";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField, UiSelect, UiTextarea } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";

interface Form {
  company_name: string;
  cui: string;
  is_vat_payer: boolean;
  address: string;
  city: string;
  county: string;
  postal_code: string;
  billing_email: string;
  contact_name: string;
  contact_phone: string;
  invoice_plan: string;
  monthly_price: string;
  discount_percent: string;
  vat_rate: string;
  currency: string;
  billing_enabled: boolean;
  paused: boolean;
  billing_timing: string;
  billing_start_date: string;
  billing_day: string;
  free_until: string;
  notes: string;
}

interface Invoice {
  id: string;
  series: string | null;
  number: string | null;
  period_start: string | null;
  period_end: string | null;
  amount: number;
  currency: string;
  issued_at: string;
  due_date: string;
  status: "issued" | "paid" | "cancelled";
  paid_at: string | null;
  paid_method: string | null;
  source: string;
  external_id: string | null;
  emailed_at: string | null;
  note: string | null;
}

interface IssuePreview {
  configured: boolean;
  missing: string[];
  series: string;
  nextNumber: number | null;
  seriesError: string | null;
  warnings: string[];
  today?: string;
  client?: { name: string; cui: string; isVatPayer: boolean; address: string; city: string; county: string };
  product?: { code: string; name: string; unit: string };
  emailTo?: string[];
  defaults?: { issue_date: string; period_start: string; period_end: string; amount: number | null; due_date: string; currency: string };
}

interface OrgInfo {
  id: string;
  name: string;
  plan: string;
  isActive: boolean;
  isPending: boolean;
  createdAt: string;
}

type Dlg = { k: "issue" } | { k: "mail" | "cancel" | "del"; id: string } | null;

const PAY_METHODS = ["Transfer bancar", "Card", "Numerar", "Altă metodă"];
const EMPTY_INV = { series: "", number: "", period_start: "", period_end: "", amount: "", issued_at: "", due_date: "", note: "" };

function toForm(b: Record<string, unknown>): Form {
  const s = (v: unknown) => (v == null ? "" : String(v));
  return {
    company_name: s(b.company_name),
    cui: s(b.cui),
    is_vat_payer: !!b.is_vat_payer,
    address: s(b.address),
    city: s(b.city),
    county: s(b.county),
    postal_code: s(b.postal_code),
    billing_email: s(b.billing_email),
    contact_name: s(b.contact_name),
    contact_phone: s(b.contact_phone),
    invoice_plan: (b.invoice_plan as string) || "pro",
    monthly_price: s(b.monthly_price),
    discount_percent: s(b.discount_percent ?? 0),
    vat_rate: s(b.vat_rate ?? 0),
    currency: (b.currency as string) || "RON",
    billing_enabled: !!b.billing_enabled,
    paused: !!b.paused,
    billing_timing: (b.billing_timing as string) || "end",
    billing_start_date: s(b.billing_start_date),
    billing_day: s(b.billing_day),
    free_until: s(b.free_until),
    notes: s(b.notes),
  };
}

function numOrNull(v: string): number | null {
  const n = parseFloat(v.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function fmtDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("ro-RO", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function OrgBillingNew() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams<{ orgId: string }>();
  const orgId = params.orgId;

  const [org, setOrg] = useState<OrgInfo | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [initial, setInitial] = useState("");
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [saved, setSaved] = useState(false);
  const [today, setToday] = useState("");
  const [needsMigration, setNeedsMigration] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupNote, setLookupNote] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invForm, setInvForm] = useState(EMPTY_INV);
  const [showIssue, setShowIssue] = useState(false);
  const [issuePreview, setIssuePreview] = useState<IssuePreview | null>(null);
  const [issueLoading, setIssueLoading] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueForm, setIssueForm] = useState({ issue_date: "", period_start: "", period_end: "", amount: "", due_date: "", send_email: true });
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payDate, setPayDate] = useState("");
  const [payMethod, setPayMethod] = useState(PAY_METHODS[0]);
  const [dlg, setDlg] = useState<Dlg>(null);

  const isSuperadmin = session?.user?.activeRole === "owner" && session?.user?.isSuperadminOrg === true;

  useEffect(() => {
    if (status === "loading") return;
    if (!isSuperadmin) router.replace("/admin/orders");
  }, [status, isSuperadmin, router]);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/superadmin/billing/${orgId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Eroare la încărcare");
      if (json.needsMigration) {
        setNeedsMigration(true);
        return;
      }
      const f = toForm(json.billing);
      setOrg(json.organization);
      setForm(f);
      setInitial(JSON.stringify(f));
      setInvoices(json.invoices || []);
      setSaved(!!json.saved);
      setToday(json.today);
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare la încărcare" });
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    if (isSuperadmin) load();
  }, [isSuperadmin, load]);

  async function call(url: string, method: string, body?: unknown) {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Eroare");
    return json;
  }

  function changed() {
    window.dispatchEvent(new Event("billing:changed"));
  }

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f));
  }

  const dirty = useMemo(() => !!form && initial !== "" && JSON.stringify(form) !== initial, [form, initial]);

  async function handleSave() {
    if (!form) return;
    setSaving(true);
    setMessage(null);
    try {
      await call(`/api/superadmin/billing/${orgId}`, "PUT", {
        company_name: form.company_name,
        cui: form.cui,
        is_vat_payer: form.is_vat_payer,
        address: form.address,
        city: form.city,
        county: form.county,
        postal_code: form.postal_code,
        billing_email: form.billing_email,
        contact_name: form.contact_name,
        contact_phone: form.contact_phone,
        invoice_plan: form.invoice_plan,
        monthly_price: numOrNull(form.monthly_price),
        discount_percent: numOrNull(form.discount_percent) ?? 0,
        vat_rate: numOrNull(form.vat_rate) ?? 0,
        currency: form.currency,
        billing_enabled: form.billing_enabled,
        paused: form.paused,
        billing_mode: "manual",
        billing_timing: form.billing_timing,
        billing_start_date: form.billing_start_date || null,
        billing_day: form.billing_day === "" ? null : Number(form.billing_day),
        free_until: form.free_until || null,
        notes: form.notes,
      });
      setMessage({ type: "success", text: "Datele au fost salvate." });
      await load();
      changed();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare la salvare" });
    } finally {
      setSaving(false);
    }
  }

  async function handleLookup() {
    if (!form) return;
    setLookingUp(true);
    setLookupNote(null);
    setMessage(null);
    try {
      const json = await call(`/api/superadmin/anaf?cui=${encodeURIComponent(form.cui)}`, "GET");
      if (!json.found) {
        setMessage({ type: "error", text: "CUI-ul nu a fost găsit la ANAF." });
        return;
      }
      setForm((f) =>
        f
          ? {
              ...f,
              cui: json.cui,
              company_name: json.companyName || f.company_name,
              address: json.address || f.address,
              city: json.city || f.city,
              county: json.county || f.county,
              postal_code: json.postalCode || f.postal_code,
              is_vat_payer: json.isVatPayer,
            }
          : f
      );
      const notes = [
        json.regCom ? `Reg. Com.: ${json.regCom}` : "",
        json.isVatPayer ? "plătitor de TVA" : "neplătitor de TVA",
        json.isInactive ? "ATENȚIE: firma figurează inactivă la ANAF" : "",
      ].filter(Boolean);
      setLookupNote(notes.join(" · "));
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Nu s-au putut prelua datele de la ANAF." });
    } finally {
      setLookingUp(false);
    }
  }

  async function handleAddInvoice() {
    setMessage(null);
    try {
      await call(`/api/superadmin/billing/${orgId}/invoices`, "POST", {
        series: invForm.series,
        number: invForm.number,
        period_start: invForm.period_start || null,
        period_end: invForm.period_end || null,
        amount: numOrNull(invForm.amount),
        issued_at: invForm.issued_at,
        due_date: invForm.due_date || undefined,
        note: invForm.note,
      });
      setShowInvoiceForm(false);
      setInvForm(EMPTY_INV);
      setMessage({ type: "success", text: "Factura a fost adăugată." });
      await load();
      changed();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare" });
    }
  }

  async function invoiceAction(id: string, action: "pay" | "unpay" | "cancel", extra?: Record<string, string>) {
    setMessage(null);
    try {
      await call(`/api/superadmin/billing/invoices/${id}`, "PATCH", { action, ...extra });
      setPayingId(null);
      await load();
      changed();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare" });
    }
  }

  async function openIssue() {
    if (showIssue) {
      setShowIssue(false);
      return;
    }
    setShowIssue(true);
    setIssueLoading(true);
    setIssuePreview(null);
    setMessage(null);
    try {
      const preview: IssuePreview = await call(`/api/superadmin/billing/${orgId}/issue`, "GET");
      setIssuePreview(preview);
      if (preview.defaults) {
        setIssueForm({
          issue_date: preview.defaults.issue_date,
          period_start: preview.defaults.period_start,
          period_end: preview.defaults.period_end,
          amount: preview.defaults.amount != null ? String(preview.defaults.amount) : "",
          due_date: "",
          send_email: (preview.emailTo || []).length > 0,
        });
      }
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare" });
      setShowIssue(false);
    } finally {
      setIssueLoading(false);
    }
  }

  // The confirmation is a dialog now; this runs only after the user confirmed it (same request as before).
  async function submitIssue() {
    if (!issuePreview) return;
    setIssuing(true);
    setMessage(null);
    try {
      const json = await call(`/api/superadmin/billing/${orgId}/issue`, "POST", {
        issue_date: issueForm.issue_date,
        period_start: issueForm.period_start,
        period_end: issueForm.period_end,
        amount: numOrNull(issueForm.amount),
        due_date: issueForm.due_date || undefined,
        send_email: issueForm.send_email,
      });
      const issued = `${json.invoice.series || ""}${json.invoice.number || ""}`;
      let text = `Factura ${issued} a fost emisă în SmartBill.`;
      if (json.email) text += json.email.ok ? " Emailul a fost trimis clientului." : ` Emailul nu s-a trimis: ${json.email.error}`;
      setMessage({ type: json.email && !json.email.ok ? "error" : "success", text });
      setShowIssue(false);
      await load();
      changed();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare" });
    } finally {
      setIssuing(false);
    }
  }

  async function resendEmail(id: string) {
    setMessage(null);
    try {
      await call(`/api/superadmin/billing/invoices/${id}/email`, "POST");
      setMessage({ type: "success", text: "Emailul cu factura a fost trimis." });
      await load();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare" });
    }
  }

  async function deleteInvoice(id: string) {
    setMessage(null);
    try {
      await call(`/api/superadmin/billing/invoices/${id}`, "DELETE");
      await load();
      changed();
    } catch (e) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Eroare" });
    }
  }

  function confirmDialog() {
    const d = dlg;
    setDlg(null);
    if (!d) return;
    if (d.k === "issue") void submitIssue();
    else if (d.k === "mail") void resendEmail(d.id);
    else if (d.k === "cancel") void invoiceAction(d.id, "cancel");
    else void deleteInvoice(d.id);
  }

  if (!isSuperadmin) return null;

  if (needsMigration) {
    return (
      <div className="mx-auto max-w-[1280px]">
        <UiBanner tone="warning">Tabelele de facturare nu există încă. Rulează migrarea 110 în Supabase, apoi reîncarcă pagina.</UiBanner>
      </div>
    );
  }

  if (loading || !form || !org) {
    return <p className="text-ui-t3">{loading ? "Se încarcă..." : "Organizația nu a fost găsită."}</p>;
  }

  const finalPrice = effectivePrice(numOrNull(form.monthly_price), numOrNull(form.discount_percent) ?? 0);
  const next = nextInvoiceDate(
    {
      billing_enabled: form.billing_enabled,
      paused: form.paused,
      billing_start_date: form.billing_start_date || null,
      billing_day: form.billing_day === "" ? null : Number(form.billing_day),
      free_until: form.free_until || null,
    },
    org.createdAt,
    today
  );
  const issuedPreview = invForm.issued_at || today;
  const outstanding = invoices.filter((i) => i.status === "issued").reduce((a, i) => a + i.amount, 0);
  const overdueCount = invoices.filter((i) => invoiceState(i, today) === "overdue").length;
  const billingLabel = !form.billing_enabled ? "Oprită" : form.paused ? "În pauză" : form.free_until && form.free_until >= today ? "Gratuită" : "Activă";

  const issueNumber = issuePreview && (issuePreview.nextNumber != null ? `${issuePreview.series}${String(issuePreview.nextNumber).padStart(4, "0")}` : issuePreview.series);
  const dlgInvoice = dlg && dlg.k !== "issue" ? invoices.find((i) => i.id === dlg.id) : undefined;
  const dlgInvName = dlgInvoice ? `${dlgInvoice.series || ""}${dlgInvoice.number || ""}` || "factura" : "";

  const Save = ({ className = "" }: { className?: string }) => (
    <UiButton variant="primary" size="lg" onClick={handleSave} loading={saving} className={className}>{saving ? "Se salvează…" : "Salvează"}</UiButton>
  );

  const invoicePill = (inv: Invoice) => {
    const state = invoiceState(inv, today);
    const daysLeft = daysBetween(today, inv.due_date);
    if (state === "paid") return <UiBadge tone="green" dot>Achitată{inv.paid_at ? ` ${fmtDate(inv.paid_at)}` : ""}{inv.paid_method ? ` · ${inv.paid_method}` : ""}</UiBadge>;
    if (state === "cancelled") return <UiBadge tone="gray" dot>Anulată</UiBadge>;
    if (state === "overdue") return <span className="inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full bg-ui-danger px-[9px] text-xs font-semibold text-white"><i className="h-1.5 w-1.5 rounded-full bg-current" />Restantă {plural(-daysLeft, "zi", "zile")}</span>;
    if (state === "due_soon") return <UiBadge tone="amber" dot>{daysLeft === 0 ? "Scadentă azi" : `Scadentă în ${plural(daysLeft, "zi", "zile")}`}</UiBadge>;
    return <UiBadge tone="gray" dot>Emisă</UiBadge>;
  };

  const invoiceActions = (inv: Invoice) => (
    <div className="flex flex-wrap gap-1.5 md:justify-end">
      {inv.status === "issued" && (
        <UiButton size="sm" onClick={() => { setPayingId(payingId === inv.id ? null : inv.id); setPayDate(today); setPayMethod(PAY_METHODS[0]); }}>
          <HandCoins className="h-3.5 w-3.5" aria-hidden="true" />Marchează achitată
        </UiButton>
      )}
      {inv.source === "smartbill" && (
        <>
          <a href={`/api/superadmin/billing/invoices/${inv.id}/pdf`} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-8 items-center justify-center gap-2 whitespace-nowrap rounded-[9px] bg-ui-raised px-3 text-[12.5px] font-semibold text-ui-t1 hover:bg-ui-line">
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />PDF
          </a>
          <UiButton size="sm" title={inv.emailed_at ? `Trimis la ${new Date(inv.emailed_at).toLocaleString("ro-RO")}` : "Nu a fost trimis"} onClick={() => setDlg({ k: "mail", id: inv.id })}>
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />{inv.emailed_at ? "Retrimite email" : "Trimite email"}
          </UiButton>
        </>
      )}
      {inv.status === "paid" && inv.source !== "smartbill" && <UiButton size="sm" onClick={() => invoiceAction(inv.id, "unpay")}>Neachitată</UiButton>}
      {inv.status === "issued" && <UiButton size="sm" onClick={() => setDlg({ k: "cancel", id: inv.id })}>Anulează</UiButton>}
      {inv.source === "manual" && <UiButton size="sm" variant="soft-danger" onClick={() => setDlg({ k: "del", id: inv.id })}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Șterge</UiButton>}
    </div>
  );

  const payPanel = (inv: Invoice) =>
    payingId === inv.id ? (
      <div className="mt-2 flex flex-wrap items-center gap-2 md:justify-end">
        <UiInput type="date" aria-label="Data plății" className="!h-[34px] !w-[150px] !text-[13px]" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
        <UiSelect aria-label="Metoda de plată" className="!h-[34px] !w-[170px] !text-[13px]" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
          {PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </UiSelect>
        <UiButton size="sm" variant="success" onClick={() => invoiceAction(inv.id, "pay", { paid_at: payDate, paid_method: payMethod })}>Confirmă</UiButton>
      </div>
    ) : null;

  const sbPill = <span className="ml-1.5 rounded-[5px] bg-ui-accent-bg px-1.5 py-0.5 align-[1px] text-[10.5px] font-bold tracking-[.04em] text-ui-accent-fg">SmartBill</span>;
  const invName = (inv: Invoice) => `${inv.series || ""}${inv.number || ""}` || "—";

  const grid2 = "grid grid-cols-1 gap-4 md:grid-cols-2";

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-[18px] pb-16">
      <div>
        <Link href="/admin/superadmin/billing" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ui-link hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Înapoi la Billing</Link>
        <h1 className="mt-2 text-[22px] font-bold tracking-tight text-ui-t1 lg:text-[26px]">{org.name}</h1>
        <p className="mt-0.5 text-[13px] text-ui-t3">
          Organizație din {fmtDate(org.createdAt.slice(0, 10))} · plan platformă {org.plan.toUpperCase()}
          {org.isPending ? " · în așteptarea activării" : !org.isActive ? " · suspendată" : ""}
        </p>
      </div>

      {message && <UiBanner tone={message.type} onDismiss={() => setMessage(null)}>{message.text}</UiBanner>}

      {!saved && <UiBanner tone="info">Nu sunt date de facturare salvate pentru această organizație. Denumirea și CUI-ul au fost preluate din înregistrare. Verifică-le și salvează.</UiBanner>}

      <div className="grid grid-cols-1 items-start gap-[18px] lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Summary: first on phones, sticky on the right on desktop */}
        <aside className="lg:sticky lg:top-[72px] lg:order-2">
          <UiCard className="flex flex-col gap-3.5 p-[18px]">
            <div>
              <div className="text-[12.5px] text-ui-t3">Preț final / lună</div>
              <div className="text-[30px] font-bold leading-[1.1] tracking-tight tabular-nums text-ui-t1">{finalPrice != null ? formatMoney(finalPrice, form.currency) : "—"}</div>
              {(numOrNull(form.discount_percent) ?? 0) > 0 && <div className="text-[12.5px] text-ui-t3">{form.monthly_price} {form.currency} − {form.discount_percent}% reducere</div>}
            </div>
            <div className="flex justify-between gap-2.5 border-t border-ui-line pt-2.5 text-[13.5px]"><span className="text-ui-t3">Facturare</span><b className="text-ui-t1">{billingLabel}</b></div>
            <div className="flex justify-between gap-2.5 border-t border-ui-line pt-2.5 text-[13.5px]"><span className="text-ui-t3">Următoarea factură</span><b className="tabular-nums text-ui-t1">{next ? fmtDate(next) : "—"}</b></div>
            <div className="flex justify-between gap-2.5 border-t border-ui-line pt-2.5 text-[13.5px]">
              <span className="text-ui-t3">De încasat</span>
              <b className={`text-right tabular-nums ${overdueCount ? "text-ui-red-fg" : "text-ui-t1"}`}>{formatMoney(outstanding, form.currency)}{overdueCount > 0 && <span className="block text-xs font-medium">{overdueCount} restantă</span>}</b>
            </div>
            {dirty && <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ui-amber-fg"><CircleAlert className="h-4 w-4" aria-hidden="true" />Modificări nesalvate</span>}
            <Save />
          </UiCard>
        </aside>

        <div className="flex min-w-0 flex-col gap-4 lg:order-1">
          {/* Invoicing data */}
          <UiCard className="flex flex-col gap-4 p-[18px]">
            <h2 className="text-[15px] font-bold text-ui-t1">Date de facturare</h2>
            <div className={grid2}>
              <UiField label="CUI" htmlFor="bill-cui" hint={lookupNote ? `Date ANAF: ${lookupNote}` : undefined}>
                <div className="flex gap-2">
                  <UiInput id="bill-cui" value={form.cui} onChange={(e) => set("cui", e.target.value)} placeholder="ex: 25011510" />
                  <UiButton onClick={handleLookup} loading={lookingUp} disabled={!form.cui.trim()} className="!h-[42px] shrink-0">
                    {!lookingUp && <Search className="h-4 w-4" aria-hidden="true" />}{lookingUp ? "Se caută…" : "Completează din CUI"}
                  </UiButton>
                </div>
              </UiField>
              <div className="flex items-end"><UiSwitch checked={form.is_vat_payer} onChange={(v) => set("is_vat_payer", v)}>Firma este plătitoare de TVA <span className="text-ui-t3">(CUI cu prefix RO pe factură)</span></UiSwitch></div>
              <UiField label="Denumire firmă" className="md:col-span-2"><UiInput value={form.company_name} onChange={(e) => set("company_name", e.target.value)} /></UiField>
              <UiField label="Adresă" className="md:col-span-2"><UiInput value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Stradă, număr, bloc, apartament" /></UiField>
              <UiField label="Localitate"><UiInput value={form.city} onChange={(e) => set("city", e.target.value)} /></UiField>
              <UiField label="Județ"><UiInput value={form.county} onChange={(e) => set("county", e.target.value)} /></UiField>
              <UiField label="Cod poștal"><UiInput value={form.postal_code} onChange={(e) => set("postal_code", e.target.value)} /></UiField>
              <UiField label="Email facturare"><UiInput value={form.billing_email} onChange={(e) => set("billing_email", e.target.value)} placeholder="mai multe adrese, separate prin virgulă" /></UiField>
              <UiField label="Persoană de contact"><UiInput value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} /></UiField>
              <UiField label="Telefon contact"><UiInput value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} /></UiField>
            </div>
          </UiCard>

          {/* Subscription */}
          <UiCard className="flex flex-col gap-4 p-[18px]">
            <h2 className="text-[15px] font-bold text-ui-t1">Abonament</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <UiField label="Plan pe factură" hint="Doar informativ, apare pe factură. Nu schimbă funcțiile contului.">
                <UiSelect value={form.invoice_plan} onChange={(e) => set("invoice_plan", e.target.value)}><option value="pro">PRO</option><option value="ultra">ULTRA</option></UiSelect>
              </UiField>
              <UiField label="Preț lunar"><UiInput inputMode="decimal" value={form.monthly_price} onChange={(e) => set("monthly_price", e.target.value)} placeholder="ex: 650" /></UiField>
              <UiField label="Monedă"><UiSelect value={form.currency} onChange={(e) => set("currency", e.target.value)}><option value="RON">RON</option><option value="EUR">EUR</option></UiSelect></UiField>
              <UiField label="Reducere (%)"><UiInput inputMode="decimal" value={form.discount_percent} onChange={(e) => set("discount_percent", e.target.value)} /></UiField>
              <UiField label="TVA (%)" hint="0 cât timp furnizorul e neplătitor de TVA."><UiInput inputMode="decimal" value={form.vat_rate} onChange={(e) => set("vat_rate", e.target.value)} /></UiField>
              <div className="min-w-0">
                <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Preț final / lună</div>
                <div className="flex min-h-[42px] items-center rounded-[10px] bg-ui-raised px-3.5 text-xl font-bold tabular-nums text-ui-t1">{finalPrice != null ? formatMoney(finalPrice, form.currency) : "—"}</div>
              </div>
            </div>
          </UiCard>

          {/* Schedule */}
          <UiCard className="flex flex-col gap-4 p-[18px]">
            <h2 className="text-[15px] font-bold text-ui-t1">Program de facturare</h2>
            <div className={grid2}>
              <UiSwitch checked={form.billing_enabled} onChange={(v) => set("billing_enabled", v)}>Facturare pornită</UiSwitch>
              <UiSwitch checked={form.paused} onChange={(v) => set("paused", v)}>Pauză de facturare</UiSwitch>
              <UiField label="Mod">
                <UiSelect value="manual" onChange={() => undefined}><option value="manual">Manual</option><option value="auto" disabled>Automat (disponibil după integrarea SmartBill)</option></UiSelect>
              </UiField>
              <UiField label="Momentul facturării">
                <UiSelect value={form.billing_timing} onChange={(e) => set("billing_timing", e.target.value)}><option value="end">La sfârșitul perioadei (postplată)</option><option value="start">La începutul perioadei (în avans)</option></UiSelect>
              </UiField>
              <UiField label="Începutul abonamentului" hint={`Gol = data înregistrării organizației (${fmtDate(org.createdAt.slice(0, 10))}).`}>
                <UiInput type="date" value={form.billing_start_date} onChange={(e) => set("billing_start_date", e.target.value)} />
              </UiField>
              <UiField label="Ziua facturării">
                <UiSelect value={form.billing_day} onChange={(e) => set("billing_day", e.target.value)}>
                  <option value="">Automat (ziua dinaintea începutului)</option>
                  <option value="0">Ultima zi a lunii</option>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={String(d)}>{d} ale lunii</option>)}
                </UiSelect>
              </UiField>
              <UiField label="Gratuit până la" hint="Nu se facturează nimic până la această dată.">
                <UiInput type="date" value={form.free_until} onChange={(e) => set("free_until", e.target.value)} />
              </UiField>
              <div className="min-w-0">
                <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Următoarea factură</div>
                <div className="flex min-h-[42px] items-center rounded-[10px] bg-ui-raised px-3.5 text-xl font-bold tabular-nums text-ui-t1">{next ? fmtDate(next) : "—"}</div>
                {!next && <div className="mt-[5px] text-xs text-ui-t3">Facturarea este oprită sau în pauză.</div>}
              </div>
              <UiField label="Notițe interne" className="md:col-span-2"><UiTextarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} /></UiField>
            </div>
            <p className="text-[12.5px] text-ui-t3">Pentru a porni facturarea trebuie completate denumirea, CUI-ul, adresa, email-ul de facturare și prețul lunar. Nicio factură nu se emite automat în această etapă.</p>
          </UiCard>

          <div className="flex items-center justify-end gap-3 lg:hidden">
            {dirty && <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ui-amber-fg"><CircleAlert className="h-4 w-4" aria-hidden="true" />Modificări nesalvate</span>}
            <Save />
          </div>
        </div>
      </div>

      {/* Invoices */}
      <UiCard className="flex flex-col gap-4 p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="text-[15px] font-bold text-ui-t1">Facturi</h2>
          <div className="flex flex-wrap gap-2">
            <UiButton variant="primary" size="sm" onClick={openIssue}>{showIssue ? "Închide" : "Emite factura în SmartBill"}</UiButton>
            <UiButton size="sm" onClick={() => { setShowInvoiceForm((v) => !v); setInvForm((f) => ({ ...f, amount: f.amount || (finalPrice != null ? String(finalPrice) : ""), issued_at: f.issued_at || today })); }}>{showInvoiceForm ? "Închide" : "Adaugă manual"}</UiButton>
          </div>
        </div>

        {showIssue && (
          <div className="flex flex-col gap-3.5 rounded-[14px] border border-ui-accent/40 bg-ui-bg p-4">
            <h3 className="text-sm font-bold text-ui-t1">Emite factura în SmartBill</h3>
            {issueLoading && <p className="text-sm text-ui-t3">Se verifică SmartBill...</p>}
            {issuePreview && (
              <>
                {!issuePreview.configured && <UiBanner tone="error"><TriangleAlert className="mr-1.5 inline h-4 w-4 align-[-3px]" aria-hidden="true" />SmartBill nu este configurat (lipsesc variabilele SMARTBILL_*).</UiBanner>}
                {issuePreview.missing.length > 0 && <UiBanner tone="error">Completează și salvează datele de facturare: {issuePreview.missing.join(", ")}.</UiBanner>}
                {issuePreview.seriesError && <UiBanner tone="error">{issuePreview.seriesError}</UiBanner>}
                {issuePreview.warnings.map((w) => <UiBanner key={w} tone="warning">{w}</UiBanner>)}

                {issuePreview.configured && issuePreview.missing.length === 0 && !issuePreview.seriesError && issuePreview.defaults && (
                  <>
                    <div className="flex flex-col gap-0.5 rounded-[10px] border border-ui-line bg-ui-surface px-3.5 py-3 text-[13.5px] text-ui-t2">
                      <p>Serie <b className="text-ui-t1">{issuePreview.series}</b>{issuePreview.nextNumber != null && <> · următorul număr <b className="text-ui-t1">{issueNumber}</b></>}</p>
                      <p>Client: <b className="text-ui-t1">{issuePreview.client?.name}</b> · CUI {issuePreview.client?.isVatPayer ? "RO" : ""}{issuePreview.client?.cui}</p>
                      <p>Linie: {issuePreview.product?.name} · 1 {issuePreview.product?.unit} · cod {issuePreview.product?.code}</p>
                      <p>Întocmit de: Lucian Marculescu</p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      <UiField label="Perioadă de la"><UiInput type="date" value={issueForm.period_start} onChange={(e) => setIssueForm({ ...issueForm, period_start: e.target.value })} /></UiField>
                      <UiField label="Perioadă până la"><UiInput type="date" value={issueForm.period_end} onChange={(e) => setIssueForm({ ...issueForm, period_end: e.target.value })} /></UiField>
                      <UiField label="Emisă la"><UiInput type="date" value={issueForm.issue_date} onChange={(e) => setIssueForm({ ...issueForm, issue_date: e.target.value })} /></UiField>
                      <UiField label="Scadență"><UiInput type="date" value={issueForm.due_date || (issueForm.issue_date ? addDays(issueForm.issue_date, PAYMENT_TERM_DAYS) : "")} onChange={(e) => setIssueForm({ ...issueForm, due_date: e.target.value })} /></UiField>
                      <UiField label={`Sumă (${issuePreview.defaults.currency})`}><UiInput inputMode="decimal" value={issueForm.amount} onChange={(e) => setIssueForm({ ...issueForm, amount: e.target.value })} /></UiField>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <UiSwitch checked={issueForm.send_email} disabled={(issuePreview.emailTo || []).length === 0} onChange={(v) => setIssueForm({ ...issueForm, send_email: v })}>
                        {(issuePreview.emailTo || []).length > 0 ? `Trimite emailul clientului (${(issuePreview.emailTo || []).join(", ")})` : "Nu există email de facturare, emailul nu se poate trimite"}
                      </UiSwitch>
                      <UiButton variant="primary" size="lg" onClick={() => setDlg({ k: "issue" })} loading={issuing}>{issuing ? "Se emite…" : "Emite factura"}</UiButton>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {showInvoiceForm && (
          <div className="flex flex-col gap-3.5 rounded-[14px] border border-ui-line2 bg-ui-bg p-4">
            <p className="text-[13px] text-ui-t3">Înregistrează o factură emisă deja în SmartBill. Scadența implicită este emiterea plus {PAYMENT_TERM_DAYS} zile.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <UiField label="Serie"><UiInput value={invForm.series} onChange={(e) => setInvForm({ ...invForm, series: e.target.value })} /></UiField>
              <UiField label="Număr"><UiInput value={invForm.number} onChange={(e) => setInvForm({ ...invForm, number: e.target.value })} /></UiField>
              <UiField label="Perioadă de la"><UiInput type="date" value={invForm.period_start} onChange={(e) => setInvForm({ ...invForm, period_start: e.target.value })} /></UiField>
              <UiField label="Perioadă până la"><UiInput type="date" value={invForm.period_end} onChange={(e) => setInvForm({ ...invForm, period_end: e.target.value })} /></UiField>
              <UiField label={`Sumă (${form.currency})`}><UiInput inputMode="decimal" value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} /></UiField>
              <UiField label="Emisă la"><UiInput type="date" value={invForm.issued_at} onChange={(e) => setInvForm({ ...invForm, issued_at: e.target.value })} /></UiField>
              <UiField label="Scadență"><UiInput type="date" value={invForm.due_date || (issuedPreview ? addDays(issuedPreview, PAYMENT_TERM_DAYS) : "")} onChange={(e) => setInvForm({ ...invForm, due_date: e.target.value })} /></UiField>
              <UiField label="Notă"><UiInput value={invForm.note} onChange={(e) => setInvForm({ ...invForm, note: e.target.value })} /></UiField>
            </div>
            <div className="flex justify-end"><UiButton variant="primary" size="sm" onClick={handleAddInvoice}>Salvează factura</UiButton></div>
          </div>
        )}

        {/* Desktop table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-ui-line text-left text-[11px] uppercase tracking-[.06em] text-ui-t3">
                {["Factură", "Perioadă", "Sumă", "Emisă", "Scadență", "Status", "Acțiuni"].map((h, i) => <th key={h} className={`whitespace-nowrap px-3 py-3 font-semibold ${i === 2 || i === 6 ? "text-right" : ""}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 && <tr><td colSpan={7} className="py-9 text-center text-ui-t3">Nu există facturi.</td></tr>}
              {invoices.map((inv) => (
                <tr key={inv.id} className={`border-b border-ui-line align-middle last:border-0 ${inv.status === "cancelled" ? "opacity-60" : ""}`}>
                  <td className="whitespace-nowrap px-3 py-3 font-semibold text-ui-t1">{invName(inv)}{inv.source === "smartbill" && sbPill}{inv.note && <span className="block text-xs font-normal text-ui-t3">{inv.note}</span>}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-ui-t2">{inv.period_start && inv.period_end ? `${fmtDate(inv.period_start)} – ${fmtDate(inv.period_end)}` : "—"}</td>
                  <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums text-ui-t1">{formatMoney(inv.amount, inv.currency)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-ui-t2">{fmtDate(inv.issued_at)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-ui-t2">{fmtDate(inv.due_date)}</td>
                  <td className="px-3 py-3">{invoicePill(inv)}</td>
                  <td className="px-3 py-3 text-right">{invoiceActions(inv)}{payPanel(inv)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <div className="flex flex-col gap-2.5 md:hidden">
          {invoices.length === 0 && <p className="py-6 text-center text-ui-t3">Nu există facturi.</p>}
          {invoices.map((inv) => (
            <div key={inv.id} className={`flex flex-col gap-2 rounded-[14px] border border-ui-line bg-ui-bg p-3 ${inv.status === "cancelled" ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2"><b className="text-ui-t1">{invName(inv)}{inv.source === "smartbill" && sbPill}</b>{invoicePill(inv)}</div>
              <div className="flex justify-between text-[13px] text-ui-t2"><span className="tabular-nums">{inv.period_start && inv.period_end ? `${fmtDate(inv.period_start)} – ${fmtDate(inv.period_end)}` : "—"}</span><b className="tabular-nums text-ui-t1">{formatMoney(inv.amount, inv.currency)}</b></div>
              <div className="flex justify-between text-[12.5px] text-ui-t3"><span>Emisă {fmtDate(inv.issued_at)}</span><span>Scadență {fmtDate(inv.due_date)}</span></div>
              {inv.note && <div className="text-[12.5px] text-ui-t3">{inv.note}</div>}
              {invoiceActions(inv)}
              {payPanel(inv)}
            </div>
          ))}
        </div>
      </UiCard>

      {dlg?.k === "issue" && (
        <UiConfirmDialog tone="blue" icon={<Receipt className="h-5 w-5" />} title="Emite factura în SmartBill"
          message={`Se emite o factură fiscală în SmartBill (${issueNumber}) pentru ${numOrNull(issueForm.amount) ?? "?"} ${issuePreview?.defaults?.currency || "RON"}. Continui?`}
          confirmLabel="Emite factura" onConfirm={confirmDialog} onCancel={() => setDlg(null)} />
      )}
      {dlg?.k === "mail" && (
        <UiConfirmDialog tone="blue" icon={<Mail className="h-5 w-5" />} title="Trimite emailul cu factura"
          message={`Trimiți emailul cu factura ${dlgInvName} către adresele de facturare ale clientului?`}
          confirmLabel="Trimite emailul" onConfirm={confirmDialog} onCancel={() => setDlg(null)} />
      )}
      {dlg?.k === "cancel" && (
        <UiConfirmDialog tone="red" icon={<Ban className="h-5 w-5" />} title="Anulează factura"
          message={`Anulezi factura ${dlgInvName}?`}
          confirmLabel="Anulează factura" onConfirm={confirmDialog} onCancel={() => setDlg(null)} />
      )}
      {dlg?.k === "del" && (
        <UiConfirmDialog tone="red" icon={<Trash2 className="h-5 w-5" />} title="Șterge înregistrarea"
          message={`Ștergi înregistrarea ${dlgInvName}? Acțiunea nu poate fi anulată.`}
          confirmLabel="Șterge înregistrarea" onConfirm={confirmDialog} onCancel={() => setDlg(null)} />
      )}
    </div>
  );
}
