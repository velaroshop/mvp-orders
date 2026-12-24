"use client";

import { UiField } from "@/components/ui-new/Field";
import UiInput from "@/components/ui-new/Input";

export const isValidEmail = (email: string): boolean => (!email ? true : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));

/** The four ready-made palettes of the edit form (same colors as before) */
export const PRESETS = [
  { name: "Urgență & Încredere", note: "Amazon style", primary: "#ff6b35", accent: "#00d68f", background: "#1a1f36", text: "#f8f9fa" },
  { name: "Roșu Pasional", note: "Vânzări agresive", primary: "#dc2626", accent: "#16a34a", background: "#1c1917", text: "#fafaf9" },
  { name: "Albastru Încredere", note: "Tech & profesional", primary: "#2563eb", accent: "#f97316", background: "#0f172a", text: "#f1f5f9" },
  { name: "Verde Sănătate", note: "Produse naturale", primary: "#059669", accent: "#ea580c", background: "#14532d", text: "#ecfdf5" },
];

/** Color picker + hex field. The hex field and the swatch edit the same value. */
export function ColorField({ label, value, onChange, placeholder, pickerValue }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; pickerValue?: string }) {
  return (
    <UiField label={label}>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label}: alege culoarea`} value={pickerValue ?? value} onChange={(e) => onChange(e.target.value)} className="h-[42px] w-14 shrink-0 cursor-pointer rounded-[10px] border border-ui-line2 bg-ui-surface p-1" />
        <UiInput value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder ?? "#000000"} className="font-mono" />
      </div>
    </UiField>
  );
}

export function PresetPicker({ onPick }: { onPick: (p: (typeof PRESETS)[number]) => void }) {
  return (
    <div>
      <p className="mb-2 text-[12.5px] font-semibold text-ui-t2">Palete predefinite (click pentru a aplica)</p>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {PRESETS.map((p) => (
          <button key={p.name} type="button" onClick={() => onPick(p)} className="rounded-xl border border-ui-line2 bg-ui-bg p-3 text-center transition-colors hover:border-ui-accent">
            <div className="mb-2 text-xs font-semibold text-ui-t1">{p.name}</div>
            <div className="mb-2 flex justify-center gap-1.5">
              {[["Buton", p.primary], ["Accent", p.accent], ["Fundal", p.background], ["Text", p.text]].map(([t, c]) => <i key={t} title={t} className="h-6 w-6 rounded-full border border-ui-line2" style={{ backgroundColor: c }} />)}
            </div>
            <div className="text-[11px] text-ui-t3">{p.note}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A small sample of the chosen colors. It only shows the four colors together; it is not how the order form looks. */
export function ColorSample({ primary, accent, background, text }: { primary: string; accent: string; background: string; text: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-ui-line">
      <div className="px-3.5 py-3 text-[13px] font-semibold" style={{ backgroundColor: background, color: text }}>Fundal și text: antet și rezumat</div>
      <div className="flex flex-wrap items-center gap-3 bg-white px-3.5 py-3">
        <span className="rounded-md px-3.5 py-2 text-[13px] font-bold text-white" style={{ backgroundColor: primary }}>Buton de comandă</span>
        <span className="text-[13px] font-bold" style={{ color: accent }}>Accent: preț, bife</span>
      </div>
      <p className="border-t border-ui-line bg-ui-surface px-3.5 py-2 text-[11.5px] text-ui-t3">Exemplu orientativ, nu aspectul real al formularului.</p>
    </div>
  );
}
