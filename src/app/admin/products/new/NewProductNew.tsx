"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import UiBanner from "@/components/ui-new/Banner";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiSelect } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import UiSwitch from "@/components/ui-new/Switch";

export default function NewProductNew() {
  const router = useRouter();
  const [formData, setFormData] = useState({ name: "", sku: "", status: "active" as "active" | "testing", is_virtual: false });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(formData) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Eroare la crearea produsului");
      router.push("/admin/products");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eroare la crearea produsului");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-[920px] flex-col gap-4">
      <div>
        <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ui-link hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Înapoi la produse</Link>
        <h1 className="mt-2 text-[22px] font-bold tracking-tight text-ui-t1">Produs nou</h1>
        <p className="mt-1 text-sm text-ui-t2">Adaugă un produs în catalogul tău</p>
      </div>

      <UiCard className="max-w-xl p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <UiField label="Nume *" hint="Maxim 50 de caractere."><UiInput type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="ex. Ruj mat rezistent" maxLength={50} required /></UiField>
          <UiField label="SKU *" hint="Identificator unic, convertit automat la majuscule. Maxim 10 caractere." className="max-w-xs"><UiInput type="text" value={formData.sku} onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })} className="font-mono" placeholder="ex. RUJ-001" maxLength={10} required /></UiField>
          <div>
            <UiSwitch checked={formData.is_virtual} onChange={(v) => setFormData({ ...formData, is_virtual: v })}>Produs virtual (fără stoc fizic)</UiSwitch>
            <p className="mt-1 text-xs text-ui-t3">Nu apare în lista din cardul „Analiză stoc” de pe dashboard.</p>
          </div>
          <UiField label="Status *">
            <UiSelect value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as "active" | "testing" })} required>
              <option value="active">Activ — produs live, sincronizat cu Helpship</option>
              <option value="testing">Test — comenzile nu se sincronizează</option>
            </UiSelect>
          </UiField>
          {error && <UiBanner tone="error">{error}</UiBanner>}
          <div className="flex items-center justify-between border-t border-ui-line pt-4">
            <UiButton size="lg" onClick={() => router.back()}>Anulează</UiButton>
            <UiButton type="submit" variant="primary" size="lg" loading={isSaving}>{isSaving ? "Se creează..." : "Creează produsul"}</UiButton>
          </div>
        </form>
      </UiCard>
    </div>
  );
}
