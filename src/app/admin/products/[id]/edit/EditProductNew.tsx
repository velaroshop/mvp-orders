"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Image as ImageIcon, Palette, Plus, Trash2 } from "lucide-react";
import ImageUploadInput from "@/app/admin/components/ImageUploadInput";
import UiBadge from "@/components/ui-new/Badge";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import UiConfirmDialog from "@/components/ui-new/Dialog";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";
import UiToast from "@/components/ui-new/Toast";
import { defaultNewVariation, type NewVariationForm, type Product, type Variation } from "./EditProductClassic";

const isValidColorHex = (value: string) => /^#[0-9A-Fa-f]{6}$/.test(value);
const skuNeedsWarning = (sku: string) => (!sku || sku.endsWith("-") ? false : !/^[A-Za-z]+-\d+-[A-Za-z]+$/.test(sku));

export default function EditProductNew() {
  const router = useRouter();
  const params = useParams();
  const productId = params.id as string;

  const [formData, setFormData] = useState<Product | null>(null);
  // Sent only when changed, so saving works the same before migration 107 (the column) is run
  const [initialVirtual, setInitialVirtual] = useState(false);
  const [initialReturnRate, setInitialReturnRate] = useState<number | null>(null);
  const [variations, setVariations] = useState<Variation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showAddVariation, setShowAddVariation] = useState(false);
  const [newVariation, setNewVariation] = useState<NewVariationForm>(defaultNewVariation());
  const [isSavingVariation, setIsSavingVariation] = useState(false);
  const [variationError, setVariationError] = useState<string | null>(null);

  const [editingVariationId, setEditingVariationId] = useState<string | null>(null);
  const [editingVariationData, setEditingVariationData] = useState<Partial<Variation>>({});
  const [isSavingEditVariation, setIsSavingEditVariation] = useState(false);
  const [editVariationError, setEditVariationError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Variation | null>(null);
  const [variationsLabel, setVariationsLabel] = useState<string>("");
  const [isSavingLabel, setIsSavingLabel] = useState(false);
  const [selectionMode, setSelectionMode] = useState<"multi" | "single">("single");
  const [isSavingMode, setIsSavingMode] = useState(false);
  const [toast, setToast] = useState<{ isOpen: boolean; message: string }>({ isOpen: false, message: "" });

  const fail = (message: string) => setToast({ isOpen: true, message });

  async function fetchProduct() {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/products/${productId}`);
      if (!res.ok) throw new Error("Eroare la încărcarea produsului");
      const data = await res.json();
      if (!data.product) throw new Error("Produsul nu a fost găsit");
      setFormData(data.product);
      setInitialVirtual(!!data.product.is_virtual);
      setInitialReturnRate(data.product.manual_return_rate ?? null);
      setVariations(data.product.variations || []);
      setVariationsLabel(data.product.variations_label || "");
      setSelectionMode(data.product.variation_selection_mode || "single");
      setNewVariation((v) => ({ ...v, sku: (data.product.sku || "") + "-" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la încărcarea produsului");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (productId) fetchProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData) return;
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          sku: formData.sku,
          status: formData.status,
          import_price: formData.import_price ?? null,
          ...(!!formData.is_virtual !== initialVirtual ? { is_virtual: !!formData.is_virtual } : {}),
          ...((formData.manual_return_rate ?? null) !== initialReturnRate ? { manual_return_rate: formData.manual_return_rate ?? null } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Eroare la salvarea produsului");
      router.push("/admin/products");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la salvarea produsului");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAddVariation() {
    if (!formData) return;
    setIsSavingVariation(true);
    setVariationError(null);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newVariation.name,
          sku: newVariation.sku,
          status: newVariation.status,
          parent_product_id: productId,
          variation_visual_type: newVariation.variation_visual_type,
          variation_visual_value: newVariation.variation_visual_value || null,
          variation_display_order: variations.length,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Eroare la adăugarea variației");
      setVariations((v) => [...v, { ...data.product, in_stock: true }]);
      setNewVariation({ ...defaultNewVariation(), sku: (formData.sku || "") + "-" });
      setShowAddVariation(false);
    } catch (err) {
      setVariationError(err instanceof Error ? err.message : "Eroare la adăugarea variației");
    } finally {
      setIsSavingVariation(false);
    }
  }

  async function handleSaveVariation(variationId: string) {
    setIsSavingEditVariation(true);
    setEditVariationError(null);
    try {
      const res = await fetch(`/api/products/${variationId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editingVariationData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Eroare la salvarea variației");
      setVariations((v) => v.map((variation) => (variation.id === variationId ? { ...variation, ...editingVariationData } : variation)));
      setEditingVariationId(null);
      setEditingVariationData({});
    } catch (err) {
      setEditVariationError(err instanceof Error ? err.message : "Eroare la salvarea variației");
    } finally {
      setIsSavingEditVariation(false);
    }
  }

  async function handleDeleteVariation(variationId: string) {
    try {
      const res = await fetch(`/api/products/${variationId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Eroare la ștergerea variației");
      }
      setVariations((v) => v.filter((variation) => variation.id !== variationId));
    } catch (err) {
      fail(err instanceof Error ? err.message : "Eroare la ștergerea variației");
    }
  }

  async function handleToggleInStock(variation: Variation) {
    try {
      const res = await fetch(`/api/products/${variation.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ in_stock: !variation.in_stock }) });
      if (!res.ok) throw new Error("Eroare");
      setVariations((v) => v.map((vr) => (vr.id === variation.id ? { ...vr, in_stock: !vr.in_stock } : vr)));
    } catch {
      fail("Eroare la actualizarea stocului");
    }
  }

  async function handleToggleVariationStatus(variation: Variation) {
    const newStatus = variation.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/products/${variation.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: newStatus }) });
      if (!res.ok) throw new Error("Eroare");
      setVariations((v) => v.map((vr) => (vr.id === variation.id ? { ...vr, status: newStatus } : vr)));
    } catch {
      fail("Eroare la actualizarea statusului");
    }
  }

  async function handleSaveVariationsLabel(value: string) {
    setIsSavingLabel(true);
    try {
      await fetch(`/api/products/${productId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variationsLabel: value }) });
    } catch {
      // Non-critical: silent fail
    } finally {
      setIsSavingLabel(false);
    }
  }

  async function handleSaveSelectionMode(mode: "multi" | "single") {
    setSelectionMode(mode);
    setIsSavingMode(true);
    try {
      await fetch(`/api/products/${productId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variationSelectionMode: mode }) });
    } catch {
      // Non-critical: silent fail
    } finally {
      setIsSavingMode(false);
    }
  }

  if (isLoading) return <UiCard className="mx-auto max-w-[920px] p-8 text-center text-sm text-ui-t3">Se încarcă produsul...</UiCard>;

  if (!formData) {
    return (
      <div className="mx-auto max-w-[920px]">
        <UiBanner tone="error">{error || "Produsul nu a fost găsit."} <Link href="/admin/products" className="ml-2 font-semibold underline">← Înapoi la produse</Link></UiBanner>
      </div>
    );
  }

  const visualType = (v: Variation) => editingVariationData.variation_visual_type ?? v.variation_visual_type;
  const visualValue = (v: Variation) => editingVariationData.variation_visual_value ?? v.variation_visual_value ?? "";
  const toggleBtn = (on: boolean) => `rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${on ? "bg-ui-accent text-white" : "bg-ui-raised text-ui-t2 hover:text-ui-t1"}`;

  const visualPicker = (type: "image" | "color" | null | undefined, value: string, setType: (t: "image" | "color") => void, setValue: (v: string) => void, placeholder: string) => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Vizual</div>
        <div className="flex gap-2">
          <button type="button" aria-pressed={type === "image"} onClick={() => setType("image")} className={`inline-flex items-center gap-1.5 ${toggleBtn(type === "image")}`}><ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />Imagine</button>
          <button type="button" aria-pressed={type === "color"} onClick={() => setType("color")} className={`inline-flex items-center gap-1.5 ${toggleBtn(type === "color")}`}><Palette className="h-3.5 w-3.5" aria-hidden="true" />Culoare</button>
        </div>
      </div>
      <div>
        <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">{type === "color" ? "Culoare" : "URL imagine"}</div>
        {type === "color" ? (
          <div className="flex items-center gap-2">
            <input type="color" aria-label="Alege culoarea" value={isValidColorHex(value) ? value : "#000000"} onChange={(e) => setValue(e.target.value)} className="h-10 w-10 cursor-pointer rounded-lg border border-ui-line2 bg-transparent p-0.5" />
            <span className="font-mono text-xs text-ui-t2">{value || "#000000"}</span>
          </div>
        ) : (
          <div className="classic-skin"><ImageUploadInput value={value} onChange={setValue} uploadContext={`variations/${productId}`} maxWidth={400} maxHeight={400} quality={0.7} placeholder={placeholder} /></div>
        )}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-4">
      <div>
        <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ui-link hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Înapoi la produse</Link>
        <h1 className="mt-2 text-[22px] font-bold tracking-tight text-ui-t1">Editează produsul</h1>
        <p className="mt-0.5 font-mono text-xs text-ui-t3">{formData.sku}</p>
      </div>

      <UiCard className="max-w-2xl p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <UiField label="Nume *" hint="Maxim 50 de caractere."><UiInput type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="ex. Ruj mat rezistent" maxLength={50} required /></UiField>
          <UiField label="SKU *" hint="Identificator unic, convertit automat la majuscule. Maxim 10 caractere." className="max-w-xs"><UiInput type="text" value={formData.sku || ""} onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })} className="font-mono" placeholder="ex. RUJ-001" maxLength={10} required /></UiField>
          <UiField label="Preț import / bucată" hint="Opțional. Pre-completează costul produsului în Calculatorul ROAS." className="max-w-xs">
            <div className="flex items-center gap-2"><UiInput type="number" min="0" step="0.01" value={formData.import_price ?? ""} onChange={(e) => setFormData({ ...formData, import_price: e.target.value === "" ? null : parseFloat(e.target.value) })} placeholder="ex. 24.50" /><span className="shrink-0 text-sm text-ui-t3">RON</span></div>
          </UiField>
          <UiField label="Rată retur manuală" hint="Opțional. Dacă e completată, înlocuiește rata de retur calculată din comenzi în Break-even (CPA maxim). Gol = se folosește rata calculată (18% dacă nu există încă comenzi cu status final)." className="max-w-md">
            <div className="flex max-w-xs items-center gap-2"><UiInput type="number" min="0" max="100" step="0.1" value={formData.manual_return_rate ?? ""} onChange={(e) => setFormData({ ...formData, manual_return_rate: e.target.value === "" ? null : parseFloat(e.target.value) })} placeholder="ex. 18" /><span className="shrink-0 text-sm text-ui-t3">%</span></div>
          </UiField>
          <div>
            <UiSwitch checked={!!formData.is_virtual} onChange={(v) => setFormData({ ...formData, is_virtual: v })}>Produs virtual (fără stoc fizic)</UiSwitch>
            <p className="mt-1 text-xs text-ui-t3">Nu apare în lista din cardul „Analiză stoc” de pe dashboard.</p>
          </div>
          <UiField label="Status *" className="max-w-md">
            <UiSelect value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as "active" | "testing" | "inactive" })} required>
              <option value="active">Activ — produs live, sincronizat cu Helpship</option>
              <option value="testing">Test — comenzile nu se sincronizează</option>
              <option value="inactive">Inactiv — dezactivat</option>
            </UiSelect>
          </UiField>
          {error && <UiBanner tone="error">{error}</UiBanner>}
          <div className="flex items-center justify-between border-t border-ui-line pt-4">
            <Link href="/admin/products" className="inline-flex h-11 items-center rounded-[9px] bg-ui-raised px-5 text-sm font-semibold text-ui-t1 no-underline hover:bg-ui-line">Anulează</Link>
            <UiButton type="submit" variant="primary" size="lg" loading={isSaving}>{isSaving ? "Se salvează..." : "Salvează modificările"}</UiButton>
          </div>
        </form>
      </UiCard>

      {/* Variations */}
      <UiCard className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ui-line px-5 py-4">
          <div><h2 className="text-sm font-bold text-ui-t1">Variații produs</h2><p className="mt-0.5 text-xs text-ui-t3">Culori, mărimi sau modele. Fiecare variație are SKU propriu în Helpship.</p></div>
          {variations.length < 6 ? (
            <UiButton variant="primary" size="sm" onClick={() => { setShowAddVariation(true); setVariationError(null); }}><Plus className="h-3.5 w-3.5" aria-hidden="true" />Adaugă variație</UiButton>
          ) : <span className="text-xs text-ui-t3">Limită atinsă (6/6)</span>}
        </div>

        {variations.length === 0 && !showAddVariation ? (
          <div className="px-5 py-8 text-center"><p className="text-xs text-ui-t2">Nicio variație adăugată.</p><p className="mt-1 text-xs text-ui-t3">Apasă „Adaugă variație” pentru a adăuga culori, mărimi sau modele.</p></div>
        ) : (
          <div>
            {variations.map((variation) => (
              <div key={variation.id} className="border-t border-ui-line px-5 py-3.5 first:border-0">
                {editingVariationId === variation.id ? (
                  <div className="flex flex-col gap-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <UiField label="Nume"><UiInput type="text" value={editingVariationData.name ?? variation.name} onChange={(e) => setEditingVariationData((d) => ({ ...d, name: e.target.value }))} maxLength={50} /></UiField>
                      <UiField label="SKU"><UiInput type="text" value={editingVariationData.sku ?? variation.sku} onChange={(e) => setEditingVariationData((d) => ({ ...d, sku: e.target.value.toUpperCase() }))} className="font-mono" maxLength={30} /></UiField>
                    </div>
                    {visualPicker(visualType(variation), visualValue(variation), (t) => setEditingVariationData((d) => ({ ...d, variation_visual_type: t, variation_visual_value: "" })), (v) => setEditingVariationData((d) => ({ ...d, variation_visual_value: v })), "https://...")}
                    {skuNeedsWarning(editingVariationData.sku ?? variation.sku) && <p className="text-xs text-ui-amber-fg">Formatul recomandat: LITERE-CIFRE-LITERE (ex: ABC-123-VERDE). Poți folosi orice format.</p>}
                    {editVariationError && <p className="text-xs text-ui-red-fg">{editVariationError}</p>}
                    <div className="flex gap-2">
                      <UiButton size="sm" variant="primary" onClick={() => handleSaveVariation(variation.id)} loading={isSavingEditVariation}>{isSavingEditVariation ? "Se salvează..." : "Salvează"}</UiButton>
                      <UiButton size="sm" onClick={() => { setEditingVariationId(null); setEditingVariationData({}); setEditVariationError(null); }}>Anulează</UiButton>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-ui-line bg-ui-raised">
                      {variation.variation_visual_type === "image" && variation.variation_visual_value ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={variation.variation_visual_value} alt={variation.name} className="h-full w-full object-cover" />
                      ) : variation.variation_visual_type === "color" && variation.variation_visual_value ? (
                        <div className="h-full w-full" style={{ backgroundColor: variation.variation_visual_value }} />
                      ) : <span className="text-xs text-ui-t3">—</span>}
                    </div>
                    <div className="min-w-0 flex-1 basis-[140px]"><p className="text-sm font-semibold text-ui-t1">{variation.name}</p><p className="font-mono text-xs text-ui-t3">{variation.sku}</p></div>
                    <button type="button" onClick={() => handleToggleInStock(variation)} title={variation.in_stock ? "În stoc — apasă pentru a marca lipsă stoc" : "Lipsă stoc — apasă pentru a marca în stoc"} aria-pressed={variation.in_stock}>
                      <UiBadge tone={variation.in_stock ? "green" : "gray"} dot>{variation.in_stock ? "În stoc" : "Lipsă stoc"}</UiBadge>
                    </button>
                    <button type="button" onClick={() => handleToggleVariationStatus(variation)} title={variation.status === "active" ? "Activ — apasă pentru dezactivare" : "Inactiv — apasă pentru activare"} aria-pressed={variation.status === "active"}>
                      <UiBadge tone={variation.status === "active" ? "blue" : "gray"} dot>{variation.status === "active" ? "Activ" : "Inactiv"}</UiBadge>
                    </button>
                    <UiButton size="sm" variant="ghost" onClick={() => { setEditingVariationId(variation.id); setEditingVariationData({}); setEditVariationError(null); }}>Editează</UiButton>
                    <button type="button" onClick={() => setDeleteTarget(variation)} title="Șterge variația" aria-label={`Șterge variația ${variation.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-ui-t3 hover:bg-ui-red-bg hover:text-ui-red-fg"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {showAddVariation && (
          <div className="flex flex-col gap-4 border-t border-ui-line bg-ui-bg px-5 py-4">
            <p className="text-xs font-bold text-ui-t1">Variație nouă</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <UiField label="Nume *"><UiInput type="text" value={newVariation.name} onChange={(e) => setNewVariation((v) => ({ ...v, name: e.target.value }))} placeholder="ex. Verde" maxLength={50} /></UiField>
              <UiField label="SKU *" hint="Maxim 30 caractere."><UiInput type="text" value={newVariation.sku} onChange={(e) => setNewVariation((v) => ({ ...v, sku: e.target.value.toUpperCase() }))} className="font-mono" placeholder={`${formData.sku}-VERDE`} maxLength={30} /></UiField>
            </div>
            {visualPicker(newVariation.variation_visual_type, newVariation.variation_visual_value, (t) => setNewVariation((v) => ({ ...v, variation_visual_type: t, variation_visual_value: "" })), (val) => setNewVariation((v) => ({ ...v, variation_visual_value: val })), "https://imagedelivery.net/...")}
            {skuNeedsWarning(newVariation.sku) && <p className="text-xs text-ui-amber-fg">Formatul recomandat: LITERE-CIFRE-LITERE (ex: ABC-123-VERDE). Poți folosi orice format.</p>}
            {variationError && <p className="text-xs text-ui-red-fg">{variationError}</p>}
            <div className="flex gap-2">
              <UiButton size="sm" variant="primary" onClick={handleAddVariation} disabled={!newVariation.name.trim() || !newVariation.sku.trim()} loading={isSavingVariation}>{isSavingVariation ? "Se adaugă..." : "Adaugă variația"}</UiButton>
              <UiButton size="sm" onClick={() => { setShowAddVariation(false); setVariationError(null); }}>Anulează</UiButton>
            </div>
            {variations.length >= 5 && <p className="text-xs text-ui-amber-fg">Notă: poți adăuga maxim 6 variații per produs.</p>}
          </div>
        )}

        {variations.length > 0 && (
          <div className="flex flex-col gap-4 border-t border-ui-line bg-ui-bg px-5 py-4">
            <UiField label="Titlu selector variații" hint={<>Afișat în widget deasupra selectorului de variații. Maxim 50 caractere.{isSavingLabel && <span className="ml-2">Se salvează...</span>}</>}>
              <UiInput type="text" value={variationsLabel} onChange={(e) => setVariationsLabel(e.target.value)} onBlur={(e) => handleSaveVariationsLabel(e.target.value)} placeholder='ex. "Alege culoarea dorită"' maxLength={50} disabled={isSavingLabel} />
            </UiField>
            <div>
              <div className="mb-[5px] text-[12.5px] font-semibold text-ui-t2">Mod selecție variante</div>
              <div role="group" aria-label="Mod selecție variante" className="inline-flex gap-0.5 rounded-[10px] bg-ui-raised p-[3px]">
                {([["multi", "Selecție multiplă"], ["single", "Selecție unică"]] as const).map(([m, label]) => (
                  <button key={m} type="button" aria-pressed={selectionMode === m} onClick={() => handleSaveSelectionMode(m)} disabled={isSavingMode} className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${selectionMode === m ? "bg-ui-surface font-semibold text-ui-t1 shadow-sm" : "text-ui-t2 hover:text-ui-t1"}`}>{label}</button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-ui-t3">{selectionMode === "multi" ? "Clientul distribuie unitățile ofertei între variante (ex: 1x Roșu + 2x Verde)." : "Clientul alege o singură variantă și primește toate unitățile ofertei din acea variantă."}</p>
            </div>
          </div>
        )}
      </UiCard>

      {deleteTarget && (
        <UiConfirmDialog tone="red" icon={<Trash2 className="h-5 w-5" />} title="Ștergi variația?" message={`Variația „${deleteTarget.name}" (${deleteTarget.sku}) va fi ștearsă. Nu se poate anula.`} confirmLabel="Șterge variația"
          onCancel={() => setDeleteTarget(null)} onConfirm={() => { const id = deleteTarget.id; setDeleteTarget(null); void handleDeleteVariation(id); }} />
      )}
      <UiToast isOpen={toast.isOpen} onClose={() => setToast((t) => ({ ...t, isOpen: false }))} type="error" message={toast.message} duration={5000} />
    </div>
  );
}
