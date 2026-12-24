"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, GripVertical, Plus, X } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";

function SortableMotiveItem({ id, motive, index, count, onRemove, onMove }: { id: string; motive: string; index: number; count: number; onRemove: () => void; onMove: (dir: -1 | 1) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const small = "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised hover:text-ui-t1 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-1.5">
      <button type="button" {...attributes} {...listeners} className="grid h-8 w-8 shrink-0 cursor-grab place-items-center rounded-lg text-ui-t3 hover:bg-ui-raised hover:text-ui-t1 active:cursor-grabbing" title="Trage pentru a reordona" aria-label={`Trage pentru a reordona: ${motive}`}><GripVertical className="h-4 w-4" aria-hidden="true" /></button>
      <span className="min-w-0 flex-1 rounded-[10px] border border-ui-line2 bg-ui-bg px-3 py-2 text-sm text-ui-t1">{motive}</span>
      <button type="button" className={small} disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Mută mai sus: ${motive}`} title="Mai sus"><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
      <button type="button" className={small} disabled={index === count - 1} onClick={() => onMove(1)} aria-label={`Mută mai jos: ${motive}`} title="Mai jos"><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
      <button type="button" onClick={onRemove} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ui-t3 hover:bg-ui-red-bg hover:text-ui-red-fg" title="Șterge" aria-label={`Șterge motivul: ${motive}`}><X className="h-4 w-4" aria-hidden="true" /></button>
    </div>
  );
}

export default function RefundSettingsNew() {
  const [refundTicketPrefix, setRefundTicketPrefix] = useState("RET");
  const [refundFormTitle, setRefundFormTitle] = useState("Formular Returnare Produs");
  const [refundFormSubtitle, setRefundFormSubtitle] = useState("");
  const [refundMotives, setRefundMotives] = useState<string[]>(["Produs defect", "Produs greșit livrat", "Nu corespunde descrierii", "M-am răzgândit"]);
  const [motiveIds, setMotiveIds] = useState<string[]>([]);
  const [newMotive, setNewMotive] = useState("");
  const [refundTermsUrl, setRefundTermsUrl] = useState("");
  const [refundPrimaryColor, setRefundPrimaryColor] = useState("#000000");
  const [refundLogoUrl, setRefundLogoUrl] = useState("");
  const [nextTicketPreview, setNextTicketPreview] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [iframeCopied, setIframeCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/settings/refund");
        if (!response.ok) return;
        const data = await response.json();
        const s = data.settings;
        setRefundTicketPrefix(s.refund_ticket_prefix || "RET");
        setRefundFormTitle(s.refund_form_title || "Formular Returnare Produs");
        setRefundFormSubtitle(s.refund_form_subtitle || "");
        const motives = s.refund_motives || [];
        setRefundMotives(motives);
        setMotiveIds(motives.map((_: string, i: number) => `motive-${i}`));
        setRefundTermsUrl(s.refund_terms_url || "");
        setRefundPrimaryColor(s.refund_primary_color || "#000000");
        setRefundLogoUrl(s.refund_logo_url || "");
        setNextTicketPreview(s.next_ticket_preview || "");
        setOrgSlug(s.org_slug || "");
      } catch (error) {
        console.error("Error loading refund settings:", error);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  async function handleSave() {
    setIsSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/refund", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          refund_ticket_prefix: refundTicketPrefix,
          refund_form_title: refundFormTitle,
          refund_form_subtitle: refundFormSubtitle,
          refund_motives: refundMotives,
          refund_terms_url: refundTermsUrl,
          refund_primary_color: refundPrimaryColor,
          refund_logo_url: refundLogoUrl,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save");
      }
      setMessage({ type: "success", text: "Setările de returnare au fost salvate!" });
      const reloadRes = await fetch("/api/settings/refund");
      if (reloadRes.ok) {
        const reloadData = await reloadRes.json();
        setNextTicketPreview(reloadData.settings.next_ticket_preview || "");
      }
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Eroare la salvare" });
    } finally {
      setIsSaving(false);
    }
  }

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = motiveIds.indexOf(active.id as string);
    const newIndex = motiveIds.indexOf(over.id as string);
    setMotiveIds(arrayMove(motiveIds, oldIndex, newIndex));
    setRefundMotives(arrayMove(refundMotives, oldIndex, newIndex));
  }

  function moveMotive(index: number, dir: -1 | 1) {
    const to = index + dir;
    if (to < 0 || to >= refundMotives.length) return;
    setMotiveIds(arrayMove(motiveIds, index, to));
    setRefundMotives(arrayMove(refundMotives, index, to));
  }

  function addMotive() {
    if (!newMotive.trim()) return;
    setRefundMotives([...refundMotives, newMotive.trim()]);
    setMotiveIds([...motiveIds, `motive-${Date.now()}`]);
    setNewMotive("");
  }

  if (loading) return <UiCard className="p-8 text-center text-sm text-ui-t3">Se încarcă setările...</UiCard>;

  const embedCode = (origin: string) => `<iframe id="refund-form" src="${origin}/widget/refund?org=${orgSlug}" width="100%" frameborder="0" style="border:none;overflow:hidden;" scrolling="no"></iframe>\n<script>window.addEventListener("message",function(e){if(e.data&&e.data.type==="refund-form-resize"){document.getElementById("refund-form").style.height=e.data.height+"px"}});</script>`;

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/refunds" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ui-link hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Înapoi la returnări</Link>
          <h1 className="mt-2 text-[22px] font-bold tracking-tight text-ui-t1">Setări returnări</h1>
          <p className="mt-1 text-sm text-ui-t2">Configurează formularul, motivele și codul embed</p>
        </div>
        <UiButton variant="primary" size="lg" onClick={handleSave} loading={isSaving}>{isSaving ? "Se salvează..." : "Salvează setările"}</UiButton>
      </div>

      {message && <UiBanner tone={message.type}>{message.text}</UiBanner>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <UiCard className="flex flex-col gap-4 p-5">
            <h2 className="text-[15px] font-bold text-ui-t1">Număr tichet</h2>
            <div className="flex items-end gap-3">
              <UiField label="Prefix (3 litere)" className="w-28">
                <UiInput type="text" value={refundTicketPrefix} onChange={(e) => setRefundTicketPrefix(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3))} maxLength={3} className="text-center font-mono" placeholder="RET" />
              </UiField>
              <span className="pb-2.5 font-mono text-ui-t3">-{new Date().getFullYear()}-0001</span>
            </div>
            {nextTicketPreview && <p className="text-xs text-ui-t3">Următorul tichet: <span className="font-mono text-ui-t1">{nextTicketPreview}</span></p>}
          </UiCard>

          <UiCard className="flex flex-col gap-4 p-5">
            <h2 className="text-[15px] font-bold text-ui-t1">Formular</h2>
            <UiField label="Titlu formular"><UiInput type="text" value={refundFormTitle} onChange={(e) => setRefundFormTitle(e.target.value)} /></UiField>
            <UiField label="Subtitlu formular"><UiInput type="text" value={refundFormSubtitle} onChange={(e) => setRefundFormSubtitle(e.target.value)} placeholder="Text descriptiv sub titlu (opțional)" /></UiField>
            <UiField label="Link politică returnare"><UiInput type="url" value={refundTermsUrl} onChange={(e) => setRefundTermsUrl(e.target.value)} placeholder="https://site.ro/politica-returnare (opțional)" /></UiField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <UiField label="Culoare accent" htmlFor="rf-color">
                <div className="flex items-center gap-2">
                  <input type="color" aria-label="Alege culoarea accent" value={refundPrimaryColor} onChange={(e) => setRefundPrimaryColor(e.target.value)} className="h-[42px] w-14 shrink-0 cursor-pointer rounded-[10px] border border-ui-line2 bg-ui-surface p-1" />
                  <UiInput id="rf-color" type="text" value={refundPrimaryColor} onChange={(e) => setRefundPrimaryColor(e.target.value)} className="font-mono" placeholder="#000000" />
                </div>
              </UiField>
              <UiField label="Logo URL"><UiInput type="url" value={refundLogoUrl} onChange={(e) => setRefundLogoUrl(e.target.value)} placeholder="https://site.ro/logo.png (opțional)" /></UiField>
            </div>
          </UiCard>

          <UiCard className="flex flex-col gap-4 p-5">
            <div><h2 className="text-[15px] font-bold text-ui-t1">Motive returnare</h2><p className="mt-1 text-xs text-ui-t3">Trage pentru a reordona motivele, sau folosește săgețile.</p></div>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={motiveIds} strategy={verticalListSortingStrategy}>
                <div className="flex flex-col gap-2">
                  {refundMotives.map((m, i) => (
                    <SortableMotiveItem key={motiveIds[i]} id={motiveIds[i]} motive={m} index={i} count={refundMotives.length}
                      onMove={(dir) => moveMotive(i, dir)}
                      onRemove={() => { setRefundMotives(refundMotives.filter((_, j) => j !== i)); setMotiveIds(motiveIds.filter((_, j) => j !== i)); }} />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            <div className="flex gap-2">
              <UiInput type="text" aria-label="Motiv nou" value={newMotive} onChange={(e) => setNewMotive(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && newMotive.trim()) { e.preventDefault(); addMotive(); } }} placeholder="Adaugă motiv nou..." />
              <UiButton onClick={addMotive} className="!h-[42px] shrink-0"><Plus className="h-4 w-4" aria-hidden="true" />Adaugă</UiButton>
            </div>
          </UiCard>

          {orgSlug && (
            <UiCard className="flex flex-col gap-3 p-5">
              <h2 className="text-[15px] font-bold text-ui-t1">Cod Embed (iframe)</h2>
              <p className="text-xs text-ui-t3">Copiază codul de mai jos și lipește-l în pagina Shopify. Iframe-ul se redimensionează automat, fără scroll.</p>
              <div className="overflow-x-auto rounded-xl border border-ui-line bg-ui-bg p-3"><pre className="whitespace-pre-wrap break-all text-xs text-ui-accent-fg">{embedCode(typeof window !== "undefined" ? window.location.origin : "")}</pre></div>
              <div><UiButton onClick={() => { navigator.clipboard.writeText(embedCode(window.location.origin)); setIframeCopied(true); setTimeout(() => setIframeCopied(false), 2000); }}><Copy className="h-4 w-4" aria-hidden="true" />{iframeCopied ? "Copiat!" : "Copiază codul iframe"}</UiButton></div>
            </UiCard>
          )}
        </div>

        <aside className="lg:sticky lg:top-[72px]">
          <UiCard className="flex flex-col gap-3 p-4">
            <h2 className="text-sm font-bold text-ui-t1">Previzualizare orientativă</h2>
            <div className="overflow-hidden rounded-xl border border-ui-line bg-white text-[#14161a]">
              <div className="h-1.5" style={{ backgroundColor: refundPrimaryColor }} />
              <div className="flex flex-col gap-2 p-3.5">
                <p className="text-[15px] font-bold">{refundFormTitle || "Formular Returnare Produs"}</p>
                {refundFormSubtitle && <p className="text-xs text-[#5d6472]">{refundFormSubtitle}</p>}
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5d6472]">Motive</p>
                <ul className="flex flex-col gap-1">{refundMotives.map((m, i) => <li key={`${m}-${i}`} className="rounded-md border border-[#e3e6ec] px-2.5 py-1.5 text-xs">{m}</li>)}</ul>
                <span className="mt-1 inline-block self-start rounded-md px-3 py-1.5 text-xs font-bold text-white" style={{ backgroundColor: refundPrimaryColor }}>Trimite cererea</span>
              </div>
            </div>
            <p className="text-[11.5px] text-ui-t3">Doar culorile, titlurile și motivele. Nu e aspectul real al formularului.</p>
          </UiCard>
        </aside>
      </div>
    </div>
  );
}
