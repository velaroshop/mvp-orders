"use client";

import { useState } from "react";
import UiButton from "@/components/ui-new/Button";
import UiCard from "@/components/ui-new/Card";
import { UiField, UiTextarea } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";
import type { NicheBrief, ProductBrief } from "@/lib/playbook/brief";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const join = (a: string[]) => a.join("\n");

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `Eroare ${r.status}`);
  return j as { id?: string };
}

/** Create a niche (name + who + problems) or edit the niche brief */
export function NicheForm({ mode, nicheId, initial, onDone, onCancel }: { mode: "create" | "edit"; nicheId?: string; initial?: NicheBrief; onDone: (id?: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [who, setWho] = useState(initial?.who ?? "");
  const [problems, setProblems] = useState(join(initial?.problems ?? []));
  const [avoid, setAvoid] = useState(join(initial?.avoid ?? []));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true);
    setErr("");
    try {
      const brief = { who, problems: lines(problems), avoid: lines(avoid) };
      if (mode === "create") onDone((await send("/api/superadmin/playbook/niche", "POST", { name, ...brief })).id);
      else {
        await send("/api/superadmin/playbook/brief", "PUT", { nicheId, brief });
        onDone();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Eroare");
      setBusy(false);
    }
  };
  return (
    <UiCard className="flex flex-col gap-3 p-[18px]">
      <h2 className="text-[15px] font-bold text-ui-t1">{mode === "create" ? "Nișă nouă" : "Faptele nișei"}</h2>
      {mode === "create" && <UiField label="Numele nișei"><UiInput value={name} onChange={(e) => setName(e.target.value)} placeholder="de ex. Cremă pentru călcâie crăpate" /></UiField>}
      <UiField label="Cui i se adresează"><UiInput value={who} onChange={(e) => setWho(e.target.value)} placeholder="Femei de 45–60 de ani din România, mediul rural și orașe mici" /></UiField>
      <UiField label="Probleme și situații ale ei (câte una pe rând)"><UiTextarea rows={4} value={problems} onChange={(e) => setProblems(e.target.value)} /></UiField>
      <UiField label="Ce să NU se spună (opțional, câte una pe rând)"><UiTextarea rows={2} value={avoid} onChange={(e) => setAvoid(e.target.value)} /></UiField>
      {err && <p className="text-sm text-ui-red-fg" role="alert">{err}</p>}
      <div className="flex gap-2">
        <UiButton variant="primary" loading={busy} onClick={submit}>{mode === "create" ? "Creează nișa" : "Salvează"}</UiButton>
        <UiButton onClick={onCancel} disabled={busy}>Renunță</UiButton>
      </div>
      {mode === "create" && <p className="text-xs text-ui-t3">La creare, AI-ul scrie și setările vizuale ale nișei (persoană, loc, lumină) pentru prompturile de imagine.</p>}
    </UiCard>
  );
}

/** Create a product inside a niche or edit its brief */
export function ProductForm({ mode, nicheId, productId, initial, onDone, onCancel }: { mode: "create" | "edit"; nicheId: string; productId?: string; initial?: ProductBrief; onDone: (id?: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [what, setWhat] = useState(initial?.what ?? "");
  const [facts, setFacts] = useState(join(initial?.facts ?? []));
  const [usage, setUsage] = useState(initial?.usage ?? "");
  const [sales, setSales] = useState(join(initial?.sales ?? ["Plată la livrare, fără card. Livrare rapidă prin curier."]));
  const [objections, setObjections] = useState(join(initial?.objections ?? []));
  const [avoid, setAvoid] = useState(join(initial?.avoid ?? []));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true);
    setErr("");
    try {
      const brief = { what, facts: lines(facts), usage, sales: lines(sales), objections: lines(objections), avoid: lines(avoid) };
      if (mode === "create") onDone((await send("/api/superadmin/playbook/product", "POST", { nicheId, name, ...brief })).id);
      else {
        await send("/api/superadmin/playbook/brief", "PUT", { nicheId, productId, brief });
        onDone();
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Eroare");
      setBusy(false);
    }
  };
  return (
    <UiCard className="flex flex-col gap-3 p-[18px]">
      <h2 className="text-[15px] font-bold text-ui-t1">{mode === "create" ? "Produs nou în nișă" : "Faptele produsului"}</h2>
      {mode === "create" && <UiField label="Numele produsului"><UiInput value={name} onChange={(e) => setName(e.target.value)} /></UiField>}
      <UiField label="Ce este, în 1–2 propoziții simple"><UiInput value={what} onChange={(e) => setWhat(e.target.value)} placeholder="de ex. cremă pentru fermitatea pielii feței și gâtului, 70 g" /></UiField>
      <UiField label="Fapte despre produs (câte unul pe rând)" hint="AI-ul folosește doar aceste fapte. Ce nu scrii aici nu apare în idei."><UiTextarea rows={6} value={facts} onChange={(e) => setFacts(e.target.value)} /></UiField>
      <UiField label="Cum se folosește"><UiInput value={usage} onChange={(e) => setUsage(e.target.value)} /></UiField>
      <UiField label="Plată, livrare, ofertă (câte unul pe rând)"><UiTextarea rows={3} value={sales} onChange={(e) => setSales(e.target.value)} /></UiField>
      <UiField label="Obiecții frecvente (opțional, câte una pe rând)"><UiTextarea rows={2} value={objections} onChange={(e) => setObjections(e.target.value)} /></UiField>
      <UiField label="Ce să NU se spună (opțional, câte una pe rând)"><UiTextarea rows={2} value={avoid} onChange={(e) => setAvoid(e.target.value)} /></UiField>
      {err && <p className="text-sm text-ui-red-fg" role="alert">{err}</p>}
      <div className="flex gap-2">
        <UiButton variant="primary" loading={busy} onClick={submit}>{mode === "create" ? "Adaugă produsul" : "Salvează"}</UiButton>
        <UiButton onClick={onCancel} disabled={busy}>Renunță</UiButton>
      </div>
    </UiCard>
  );
}
