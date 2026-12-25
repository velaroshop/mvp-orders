"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiTextarea } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import { ArrowLeft } from "lucide-react";
import { ColorField, PresetPicker, StorePreview, isValidEmail } from "../../StoreFormParts";
import type { Store } from "./EditStoreClassic";

export default function EditStoreNew() {
  const router = useRouter();
  const params = useParams();
  const storeId = params.id as string;

  const [formData, setFormData] = useState<Store | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  function handleEmailChange(email: string) {
    if (!formData) return;
    setFormData({ ...formData, order_email: email });
    setEmailError(email && !isValidEmail(email) ? "Adresa de email nu este validă" : null);
  }

  useEffect(() => {
    if (!storeId) return;
    (async () => {
      try {
        setIsLoading(true);
        const response = await fetch("/api/stores");
        if (!response.ok) throw new Error("Failed to fetch stores");
        const data = await response.json();
        const store = data.stores?.find((s: Store) => s.id === storeId);
        if (!store) throw new Error("Store not found");
        setFormData(store);
      } catch (err) {
        console.error("Error fetching store:", err);
        setMessage({ type: "error", text: err instanceof Error ? err.message : "Failed to load store" });
      } finally {
        setIsLoading(false);
      }
    })();
  }, [storeId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData) return;
    if (formData.order_email && !isValidEmail(formData.order_email)) {
      setEmailError("Adresa de email nu este validă");
      return;
    }
    setIsSaving(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/stores/${storeId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: formData.url,
          orderSeries: formData.order_series,
          orderEmail: formData.order_email,
          primaryColor: formData.primary_color,
          accentColor: formData.accent_color,
          backgroundColor: formData.background_color,
          textOnDarkColor: formData.text_on_dark_color,
          duplicateOrderDays: formData.duplicate_order_days,
          thankYouCtaMessage: formData.thank_you_cta_message || "",
          thankYouCtaButtonText: formData.thank_you_cta_button_text || "",
          thankYouCtaButtonColor: formData.thank_you_cta_button_color || "",
          thankYouCtaButtonTextColor: formData.thank_you_cta_button_text_color || "",
          thankYouCtaUrl: formData.thank_you_cta_url || "",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to update store");
      setMessage({ type: "success", text: "Magazinul a fost salvat." });
      setTimeout(() => router.push("/admin/store"), 1000);
    } catch (error) {
      console.error("Error updating store:", error);
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to update store" });
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) return <UiCard className="mx-auto max-w-[920px] p-8 text-center text-ui-t3">Se încarcă magazinul...</UiCard>;

  if (!formData) {
    return (
      <div className="mx-auto max-w-[920px]">
        <UiBanner tone="error">Magazinul nu a fost găsit. <Link href="/admin/store" className="ml-2 font-semibold underline">← Înapoi la Magazine</Link></UiBanner>
      </div>
    );
  }

  const set = (patch: Partial<Store>) => setFormData({ ...formData, ...patch });

  const emailValid = !!formData.order_email && !emailError;
  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/store" className="inline-flex items-center gap-1.5 text-[13px] text-ui-t3 hover:text-ui-t1"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Înapoi la magazine</Link>
          <h1 className="mt-1.5 text-[22px] font-bold tracking-tight text-ui-t1">Editează magazinul</h1>
          <p className="mt-0.5 text-sm text-ui-t3">Actualizează detaliile și personalizările magazinului</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/store" className="inline-flex h-9 items-center rounded-[9px] bg-ui-raised px-3.5 text-[13px] font-semibold text-ui-t1 no-underline hover:bg-ui-line">Renunță</Link>
          <UiButton type="submit" form="store-form" variant="primary" disabled={!!emailError} loading={isSaving}>{isSaving ? "Se salvează..." : "Salvează modificările"}</UiButton>
        </div>
      </div>

      {message && <UiBanner tone={message.type}>{message.text}</UiBanner>}

      <form id="store-form" onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
        <UiCard className="flex flex-col gap-4 p-5">
          <h2 className="text-[15px] font-bold text-ui-t1">Detalii magazin</h2>
          <UiField label="URL *" hint="URL-ul unic pentru acest magazin (ex: yoursite.com)"><UiInput type="text" value={formData.url} onChange={(e) => set({ url: e.target.value })} placeholder="ex: yourstore.com" required /></UiField>
          <UiField label="Serie comenzi *" hint="Se folosește la numerotarea comenzilor (ex. RDX-12345)." className="max-w-xs"><UiInput type="text" value={formData.order_series} onChange={(e) => set({ order_series: e.target.value })} placeholder="ex: ABC" className="font-mono font-bold" required /></UiField>
          <UiField label="E-mail comenzi" error={emailError} hint="Adresa de email folosită la trimiterea comenzilor în Helpship." className="max-w-md">
            <UiInput type="email" value={formData.order_email || ""} onChange={(e) => handleEmailChange(e.target.value)} invalid={!!emailError} className={emailValid ? "!border-ui-green-fg" : ""} placeholder="ex: comenzi@store.com" />
          </UiField>
        </UiCard>

        <UiCard className="flex flex-col gap-4 p-5">
          <h2 className="text-[15px] font-bold text-ui-t1">Schema de culori</h2>
          <PresetPicker onPick={(p) => set({ primary_color: p.primary, accent_color: p.accent, background_color: p.background, text_on_dark_color: p.text })} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ColorField label="Culoare primară (Buton Submit)" value={formData.primary_color} onChange={(v) => set({ primary_color: v })} />
            <ColorField label="Culoare accent (Badge, Iconițe, Prețuri)" value={formData.accent_color} onChange={(v) => set({ accent_color: v })} />
            <ColorField label="Culoare fundal (Header & Rezumat)" value={formData.background_color} onChange={(v) => set({ background_color: v })} />
            <ColorField label="Text pe fundal închis (Header & Rezumat)" value={formData.text_on_dark_color} onChange={(v) => set({ text_on_dark_color: v })} />
          </div>
          <p className="text-xs text-ui-t3">Modificările pot dura câteva minute să se aplice. Refresh cu CMD/CTRL + SHIFT + R după salvare.</p>
        </UiCard>

        <UiCard className="flex flex-col gap-4 p-5">
          <div>
            <h2 className="text-[15px] font-bold text-ui-t1">Pagina de mulțumire: buton spre toate produsele</h2>
            <p className="mt-1 text-xs text-ui-t3">Apare sub informațiile de livrare, doar pe landing page-urile unde ai pornit comutatorul „Buton spre homepage”. Lasă câmpurile goale pentru valorile implicite.</p>
          </div>
          <UiField label="Mesaj"><UiTextarea rows={3} maxLength={400} value={formData.thank_you_cta_message || ""} onChange={(e) => set({ thank_you_cta_message: e.target.value })} placeholder="Comanda ta este înregistrată. Un coleg te va suna în curând pentru confirmare. Dacă vrei, să vezi și alte produse pe care le vindem, apasă butonul de mai jos:" /></UiField>
          <UiField label="Text buton" className="max-w-md"><UiInput type="text" maxLength={40} value={formData.thank_you_cta_button_text || ""} onChange={(e) => set({ thank_you_cta_button_text: e.target.value })} placeholder="Vezi și alte produse la ofertă" /></UiField>
          <UiField label="Adresa butonului" hint="Dacă e gol, se folosește adresa magazinului de mai sus. Se adaugă automat ?utm_source=thank-you." className="max-w-md"><UiInput type="text" value={formData.thank_you_cta_url || ""} onChange={(e) => set({ thank_you_cta_url: e.target.value })} placeholder={formData.url ? `Implicit: ${formData.url}` : "https://magazinul-tau.ro"} /></UiField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ColorField label="Culoare buton" value={formData.thank_you_cta_button_color || ""} pickerValue={formData.thank_you_cta_button_color || formData.primary_color} onChange={(v) => set({ thank_you_cta_button_color: v })} placeholder={`Implicit: ${formData.primary_color}`} />
            <ColorField label="Culoare text buton" value={formData.thank_you_cta_button_text_color || ""} pickerValue={formData.thank_you_cta_button_text_color || "#ffffff"} onChange={(v) => set({ thank_you_cta_button_text_color: v })} placeholder="Implicit: #ffffff" />
          </div>
        </UiCard>

        </div>

        <StorePreview
          primary={formData.primary_color}
          accent={formData.accent_color}
          background={formData.background_color}
          text={formData.text_on_dark_color}
          thankYou={{ message: formData.thank_you_cta_message || "", buttonText: formData.thank_you_cta_button_text || "", buttonColor: formData.thank_you_cta_button_color || "", buttonTextColor: formData.thank_you_cta_button_text_color || "" }}
        />
      </form>
    </div>
  );
}
