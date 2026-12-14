"use client";

import { useState } from "react";
import { OPTIONS } from "@/lib/ugc/library";
import type { Category, CustomOption } from "@/lib/ugc/types";
import { api, inputCls, labelCls } from "./shared";

const CATEGORY_LABEL: Partial<Record<Category, string>> = {
  location: "Locație", light: "Lumină", ambient: "Sunet de fundal", filming: "Cum e filmat", cameraMove: "Mișcarea camerei", action: "Acțiune",
  gesture: "Gest", emotion: "Emoție", background: "Element în fundal", secondaryWho: "Personaj secundar: cine", secondaryPosition: "Personaj secundar: unde",
  secondaryAction: "Personaj secundar: ce face", sfx: "Sunet pe segment", voiceTone: "Tonul vocii", productPlacement: "Cum apare produsul", ending: "Final de cadru", look: "Stil video", voice: "Voce",
};
const CATEGORIES = Object.keys(OPTIONS).filter((c) => CATEGORY_LABEL[c as Category]) as Category[];

/** The user's own library options: they show up in the pickers with "(al meu)" */
export default function CustomOptionsManager({ options, onChanged }: { options: CustomOption[]; onChanged: () => void }) {
  const [category, setCategory] = useState<Category>("action");
  const [label, setLabel] = useState("");
  const [prompt, setPrompt] = useState("");
  const [tags, setTags] = useState("");
  const [error, setError] = useState("");

  const run = async (fn: () => Promise<unknown>) => {
    try {
      setError("");
      await fn();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eroare");
    }
  };

  return (
    <div className="card p-4 space-y-3">
      <h2 className="text-base font-bold text-white">Opțiunile mele</h2>
      <p className="text-xs text-zinc-300">Adaugă variante proprii în orice listă. Textul pentru prompt e în engleză; poți folosi {"{she}"}, {"{her}"}, {"{subj}"}, {"{product}"}. Etichetele (tags) ajută sugestiile: separate prin virgulă.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Lista</label>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Eticheta (română)</label>
          <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Text pentru prompt (engleză)</label>
          <input className={inputCls} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Tag-uri (opțional)</label>
          <input className={inputCls} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="embarrassed, hook_k5" />
        </div>
      </div>
      <button
        disabled={!label.trim() || !prompt.trim()}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
        onClick={() =>
          run(async () => {
            await api("/api/superadmin/ugc/options", "POST", { category, label_ro: label, prompt_en: prompt, tags: tags.split(",").map((t) => t.trim()).filter(Boolean) });
            setLabel("");
            setPrompt("");
            setTags("");
          })
        }
      >
        Adaugă opțiunea
      </button>
      {error && <div className="text-sm text-red-300">{error}</div>}
      {options.length > 0 && (
        <ul className="divide-y divide-zinc-800">
          {options.map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-44 shrink-0 text-zinc-300">{CATEGORY_LABEL[o.category] ?? o.category}</span>
              <span className="flex-1 text-zinc-100">
                {o.label_ro} <span className="text-zinc-400">· {o.prompt_en}</span>
              </span>
              <button className="text-zinc-300 hover:text-red-400" onClick={() => window.confirm(`Arhivezi „${o.label_ro}”? Dispare din liste.`) && run(() => api(`/api/superadmin/ugc/options/${o.id}`, "DELETE"))}>
                Arhivează
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
