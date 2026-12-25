"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ColorField, PresetPicker, StorePreview, isValidEmail } from "../StoreFormParts";

type Colors = "primaryColor" | "accentColor" | "backgroundColor" | "textOnDarkColor";
const COLOR_FIELDS: { key: Colors; label: string }[] = [
  { key: "primaryColor", label: "Culoare primară (Buton Submit)" },
  { key: "accentColor", label: "Culoare accent (Badge, Iconițe, Prețuri)" },
  { key: "backgroundColor", label: "Culoare fundal (Header & Rezumat)" },
  { key: "textOnDarkColor", label: "Text pe fundal închis (Header & Rezumat)" },
];

export default function NewStoreNew() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    url: "",
    orderSeries: "",
    orderEmail: "",
    primaryColor: "#FF6B00",
    accentColor: "#00A854",
    backgroundColor: "#2C3E50",
    textOnDarkColor: "#FFFFFF",
    duplicateOrderDays: 14,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  function handleEmailChange(email: string) {
    setFormData({ ...formData, orderEmail: email });
    setEmailError(email && !isValidEmail(email) ? "Adresa de email nu este validă" : null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (formData.orderEmail && !isValidEmail(formData.orderEmail)) {
      setEmailError("Adresa de email nu este validă");
      return;
    }
    setIsSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/stores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(formData) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to create store");
      setMessage({ type: "success", text: "Magazin creat cu succes!" });
      setTimeout(() => router.push("/admin/store"), 1000);
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Failed to create store" });
    } finally {
      setIsSaving(false);
    }
  }

  const emailValid = !!formData.orderEmail && !emailError;
  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/store" className="inline-flex items-center gap-1.5 text-[13px] text-ui-t3 hover:text-ui-t1"><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Înapoi la magazine</Link>
          <h1 className="mt-1.5 text-[22px] font-bold tracking-tight text-ui-t1">Magazin nou</h1>
          <p className="mt-0.5 text-sm text-ui-t3">Creează un magazin nou</p>
        </div>
        <div className="flex gap-2">
          <UiButton onClick={() => router.back()}>Renunță</UiButton>
          <UiButton type="submit" form="store-form" variant="primary" disabled={!!emailError} loading={isSaving}>{isSaving ? "Se salvează..." : "Creează magazin"}</UiButton>
        </div>
      </div>

      {message && <UiBanner tone={message.type}>{message.text}</UiBanner>}

      <form id="store-form" onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <UiCard className="flex flex-col gap-4 p-5">
            <h2 className="text-[15px] font-bold text-ui-t1">Detalii magazin</h2>
            <UiField label="URL *" hint="Adresa unică a acestui magazin (ex. yoursite.com)."><UiInput type="text" value={formData.url} onChange={(e) => setFormData({ ...formData, url: e.target.value })} placeholder="ex: yourstore.com" required /></UiField>
            <UiField label="Serie comenzi *" hint="Se folosește la numerotarea comenzilor (ex. RDX-12345)." className="max-w-xs"><UiInput type="text" value={formData.orderSeries} onChange={(e) => setFormData({ ...formData, orderSeries: e.target.value })} placeholder="ex: ABC" className="font-mono font-bold" required /></UiField>
            <UiField label="E-mail comenzi" error={emailError} hint="Adresa de email folosită la trimiterea comenzilor în Helpship." className="max-w-md">
              <UiInput type="email" value={formData.orderEmail} onChange={(e) => handleEmailChange(e.target.value)} invalid={!!emailError} className={emailValid ? "!border-ui-green-fg" : ""} placeholder="ex: comenzi@store.com" />
            </UiField>
            <UiField label="Zile detectare comenzi duplicate *" hint="Numărul de zile înapoi pentru detectarea comenzilor duplicate de la același client (implicit: 14 zile)." className="max-w-xs">
              <div className="flex items-center gap-2">
                <UiInput type="number" min="1" max="365" value={formData.duplicateOrderDays} onChange={(e) => setFormData({ ...formData, duplicateOrderDays: parseInt(e.target.value) || 14 })} placeholder="14" required className="w-24" />
                <span className="text-sm text-ui-t3">zile</span>
              </div>
            </UiField>
          </UiCard>

          <UiCard className="flex flex-col gap-4 p-5">
            <h2 className="text-[15px] font-bold text-ui-t1">Schema de culori</h2>
            <PresetPicker onPick={(p) => setFormData({ ...formData, primaryColor: p.primary, accentColor: p.accent, backgroundColor: p.background, textOnDarkColor: p.text })} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {COLOR_FIELDS.map(({ key, label }) => <ColorField key={key} label={label} value={formData[key]} onChange={(v) => setFormData({ ...formData, [key]: v })} />)}
            </div>
            <p className="text-xs text-ui-t3">Modificările pot dura câteva minute să se aplice. Pe landing page, reîncarcă forțat (Cmd/Ctrl + Shift + R).</p>
          </UiCard>
        </div>

        <StorePreview primary={formData.primaryColor} accent={formData.accentColor} background={formData.backgroundColor} text={formData.textOnDarkColor} />
      </form>
    </div>
  );
}
