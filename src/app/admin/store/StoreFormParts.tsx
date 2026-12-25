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

/** Live preview of the chosen colors: the order summary of the form and, when given, the thank-you button. It follows the approved design. */
export function StorePreview({ primary, accent, background, text, thankYou }: {
  primary: string; accent: string; background: string; text: string;
  thankYou?: { message: string; buttonText: string; buttonColor: string; buttonTextColor: string };
}) {
  return (
    <div className="flex flex-col gap-4 lg:sticky lg:top-20">
      <div className="rounded-[14px] border border-ui-line bg-ui-surface p-4">
        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ui-t3">Previzualizare formular</div>
        <div className="overflow-hidden rounded-xl border border-ui-line bg-white text-[#14161a]">
          <div className="flex items-center justify-between px-3.5 py-3 text-[13px] font-semibold" style={{ backgroundColor: background, color: text }}>
            <span>Rezumat comandă</span>
            <span>149,00 RON</span>
          </div>
          <div className="space-y-2 p-3.5 text-[13px]">
            <div className="flex items-center justify-between"><span>SlimGel Gel de slăbit</span><b style={{ color: accent }}>149,00 RON</b></div>
            <div className="flex items-center justify-between"><span>Transport</span><span className="rounded px-1.5 py-0.5 text-[11px] font-bold text-white" style={{ backgroundColor: accent }}>GRATUIT</span></div>
            <div className="rounded-lg py-2.5 text-center text-[13px] font-bold text-white" style={{ backgroundColor: primary }}>Trimite comanda</div>
          </div>
        </div>
      </div>
      {thankYou && (
        <div className="rounded-[14px] border border-ui-line bg-ui-surface p-4">
          <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-ui-t3">Pagina de mulțumire</div>
          <p className="mb-3 text-[13.5px] text-ui-t2">
            {thankYou.message || "Comanda ta este înregistrată. Un coleg te va suna în curând pentru confirmare. Dacă vrei, să vezi și alte produse pe care le vindem, apasă butonul de mai jos:"}
          </p>
          <div className="rounded-xl border border-ui-line bg-white p-3.5">
            <div className="rounded-[9px] py-2.5 text-center text-[13px] font-bold" style={{ backgroundColor: thankYou.buttonColor || primary, color: thankYou.buttonTextColor || "#ffffff" }}>
              {thankYou.buttonText || "Vezi și alte produse la ofertă"}
            </div>
          </div>
        </div>
      )}
      <p className="text-xs text-ui-t3">Exemplu orientativ al culorilor, nu aspectul exact al formularului.</p>
    </div>
  );
}
