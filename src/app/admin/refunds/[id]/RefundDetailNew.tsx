"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import UiBadge, { type UiTone } from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiTextarea } from "@/components/ui-new/Field";
import type { RefundRequest } from "./RefundDetailClassic";

const STATUS_TONE: Record<RefundRequest["status"], UiTone> = { new: "red", in_progress: "orange", completed: "green" };
const STATUS_LABEL: Record<RefundRequest["status"], string> = { new: "Nou", in_progress: "În lucru", completed: "Finalizat" };
const STEPS: RefundRequest["status"][] = ["new", "in_progress", "completed"];
const longDate = (d: string) => new Date(d).toLocaleDateString("ro-RO", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><p className="mb-0.5 text-[11.5px] uppercase tracking-wide text-ui-t3">{label}</p><div className="text-sm text-ui-t1">{children}</div></div>
);

export default function RefundDetailNew({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [refund, setRefund] = useState<RefundRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminNotes, setAdminNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesMessage, setNotesMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/refunds/${id}`);
        if (!res.ok) throw new Error("Not found");
        const data = await res.json();
        setRefund(data.refund);
        setAdminNotes(data.refund.admin_notes || "");
      } catch (error) {
        console.error("Error loading refund:", error);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  async function updateStatus(newStatus: string) {
    try {
      const res = await fetch(`/api/refunds/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: newStatus }) });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setRefund(data.refund);
    } catch (error) {
      console.error("Error updating status:", error);
    }
  }

  async function saveNotes() {
    setSavingNotes(true);
    setNotesMessage(null);
    try {
      const res = await fetch(`/api/refunds/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ admin_notes: adminNotes }) });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setRefund(data.refund);
      setNotesMessage({ type: "success", text: "Notele au fost salvate." });
    } catch (error) {
      console.error("Error saving notes:", error);
      setNotesMessage({ type: "error", text: "Eroare la salvarea notelor." });
    } finally {
      setSavingNotes(false);
    }
  }

  if (loading) return <UiCard className="p-8 text-center text-sm text-ui-t3">Se încarcă...</UiCard>;

  if (!refund) {
    return (
      <UiCard className="mx-auto flex max-w-xl flex-col items-center gap-4 p-10 text-center">
        <p className="text-ui-t2">Cererea de returnare nu a fost găsită.</p>
        <Link href="/admin/refunds" className="inline-flex h-10 items-center rounded-[9px] bg-ui-raised px-4 text-sm font-semibold text-ui-t1 no-underline hover:bg-ui-line">Înapoi la listă</Link>
      </UiCard>
    );
  }

  const at = STEPS.indexOf(refund.status);

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-4">
      <div>
        <Link href="/admin/refunds" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ui-link hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Înapoi la returnări</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3"><h1 className="font-mono text-[22px] font-bold tracking-tight text-ui-t1">{refund.ticket_number}</h1><UiBadge tone={STATUS_TONE[refund.status]} dot>{STATUS_LABEL[refund.status]}</UiBadge></div>
        <p className="mt-1 text-sm text-ui-t2">Creat pe {longDate(refund.created_at)}</p>
      </div>

      <UiCard className="flex flex-col gap-3 p-4">
        <ol aria-label="Pașii cererii" className="flex items-center gap-2 text-[13px]">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at ? "step" : undefined} className="flex flex-1 items-center gap-2">
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i <= at ? "bg-ui-accent text-white" : "bg-ui-raised text-ui-t3"}`}>{i + 1}</span>
              <span className={i === at ? "font-semibold text-ui-t1" : "text-ui-t3"}>{STATUS_LABEL[s]}</span>
              {i < STEPS.length - 1 && <i className={`h-0.5 flex-1 rounded ${i < at ? "bg-ui-accent" : "bg-ui-line2"}`} />}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-3 border-t border-ui-line pt-3">
          <span className="text-sm text-ui-t3">Schimbă status:</span>
          {refund.status === "new" && <UiButton variant="primary" onClick={() => updateStatus("in_progress")}>Preia cererea</UiButton>}
          {refund.status === "in_progress" && (<><UiButton variant="success" onClick={() => updateStatus("completed")}>Finalizează</UiButton><UiButton onClick={() => updateStatus("new")}>Înapoi la Nou</UiButton></>)}
          {refund.status === "completed" && <UiButton onClick={() => updateStatus("in_progress")}>Redeschide</UiButton>}
        </div>
        {refund.resolved_at && <p className="text-xs text-ui-t3">Rezolvat la {longDate(refund.resolved_at)}</p>}
      </UiCard>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <UiCard className="flex flex-col gap-3 p-5">
          <h2 className="text-[15px] font-bold text-ui-t1">Date client</h2>
          <Fact label="Nume">{refund.full_name}</Fact>
          <Fact label="Email"><a href={`mailto:${refund.email}`} className="text-ui-link hover:underline">{refund.email}</a></Fact>
          {refund.phone && <Fact label="Telefon"><a href={`tel:${refund.phone}`} className="text-ui-link hover:underline">{refund.phone}</a></Fact>}
          {refund.order_number && <Fact label="Nr. comandă">{refund.order_number}</Fact>}
        </UiCard>
        <UiCard className="flex flex-col gap-3 p-5">
          <h2 className="text-[15px] font-bold text-ui-t1">Detalii returnare</h2>
          <Fact label="Produs">{refund.product_name}</Fact>
          <Fact label="Motiv">{refund.motive}</Fact>
          {refund.description && <Fact label="Descriere"><span className="whitespace-pre-wrap text-ui-t2">{refund.description}</span></Fact>}
        </UiCard>
      </div>

      <UiCard className="flex flex-col gap-3 p-5">
        <h2 className="text-[15px] font-bold text-ui-t1">Note interne</h2>
        <UiTextarea aria-label="Note interne" rows={4} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Adaugă note interne..." />
        {notesMessage && <UiBanner tone={notesMessage.type}>{notesMessage.text}</UiBanner>}
        <div className="flex justify-end"><UiButton variant="primary" size="lg" onClick={saveNotes} loading={savingNotes}>{savingNotes ? "Se salvează..." : "Salvează notele"}</UiButton></div>
      </UiCard>

      <p className="text-xs text-ui-t3">IP: {refund.ip_address || "N/A"} · Ultima actualizare: {new Date(refund.updated_at).toLocaleString("ro-RO")}</p>
    </div>
  );
}
