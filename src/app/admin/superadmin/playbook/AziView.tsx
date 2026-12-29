"use client";

import { Dices, Plus, RefreshCw } from "lucide-react";
import UiButton from "@/components/ui-new/Button";
import { LEVELS, type PlaybookData } from "@/lib/playbook/types";
import type { ComboPart, ComboPick } from "@/lib/playbook/combo";
import { CAT_COLOR, FORMAT_COLOR, HOOK_COLOR, LEVEL_COLOR, Label } from "./Common";

export type ViewKey = "azi" | "ung" | "fmt" | "hook" | "psy" | "test" | "lista";

const HOME_LINKS: { view: ViewKey; title: string; text: string }[] = [
  { view: "ung", title: "78 de unghiuri", text: "Motive pentru care cineva cumpără, cu filtru pe cât știe omul." },
  { view: "fmt", title: "22 de formate", text: "Statice, video și text, cu structură și exemplu." },
  { view: "hook", title: "8 formule de hook", text: "Primele cuvinte care opresc derularea." },
  { view: "psy", title: "Psihologia cumpărătoarei", text: "Frici, tehnici de întărit, pași și factori." },
  { view: "test", title: "Cum testezi", text: "4 moduri simple de a afla ce merge." },
  { view: "lista", title: "Lista mea", text: "Combinațiile salvate și ce ai făcut deja." },
];

/** "Ce reclamă faci azi?": one combination (angle, format, hook, level) with a button to change only one part */
export default function AziView({ data, combo, onReroll, onNew, onSave, onGo, onView }: {
  data: PlaybookData;
  combo: ComboPick;
  onReroll: (part: ComboPart) => void;
  onNew: () => void;
  onSave: () => void;
  onGo: (view: ViewKey, code?: string) => void;
  onView: (view: ViewKey) => void;
}) {
  const angle = data.angles.find((a) => a.code === combo.angle);
  const format = data.formats.find((f) => f.code === combo.format);
  const hook = data.hooks.find((h) => h.code === combo.hook);
  const level = LEVELS[combo.level - 1];
  if (!angle || !format || !hook || !level) return null;

  const tiles: { part: ComboPart; label: string; color: string; title: string; text: string; link?: { text: string; view: ViewKey; code: string } }[] = [
    { part: "angle", label: "Unghi", color: CAT_COLOR[angle.category], title: angle.title, text: angle.definition, link: { text: "Vezi unghiul", view: "ung", code: angle.code } },
    { part: "format", label: "Format", color: FORMAT_COLOR, title: format.name, text: format.what, link: { text: "Vezi formatul", view: "fmt", code: format.code } },
    { part: "hook", label: "Hook", color: HOOK_COLOR, title: hook.name, text: hook.def, link: { text: "Vezi formula", view: "hook", code: hook.code } },
    { part: "level", label: "Omul", color: LEVEL_COLOR, title: level.name, text: level.hint },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-ui-t1">Ce reclamă faci <span className="text-ui-accent">azi?</span></h1>
        <p className="mt-1.5 max-w-[66ch] text-sm text-ui-t2">O combinație gata de pornit: un unghi, un format, un hook și cât știe omul. Dacă ți se potrivește, o salvezi. Dacă nu, schimbi doar o parte.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.part} className="relative flex min-h-[150px] flex-col gap-1.5 rounded-[14px] border border-ui-line bg-ui-surface p-3.5" style={{ borderTop: `5px solid ${t.color}` }}>
            <Label color={t.color}>{t.label}</Label>
            <h2 className="pr-8 text-[19px] font-extrabold leading-tight text-ui-t1">{t.title}</h2>
            <p className="text-[13px] text-ui-t2">{t.text}</p>
            {t.link && (
              <button type="button" className="mt-auto self-start text-[13px] text-ui-t1 underline underline-offset-4" onClick={() => onGo(t.link!.view, t.link!.code)}>{t.link.text} →</button>
            )}
            <button type="button" aria-label={`Schimbă doar ${t.label.toLowerCase()}`} title="Schimbă doar asta" className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-ui-raised text-ui-t2 hover:text-ui-t1" onClick={() => onReroll(t.part)}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>

      <div className="rounded-[16px] border border-ui-line bg-ui-surface p-4">
        <Label>Cum ar suna, în cuvinte simple</Label>
        <p className="mt-2 border-l-[3px] border-ui-accent pl-3.5 text-[18px] leading-relaxed text-ui-t1">„{angle.general}”</p>
        <p className="mt-3 text-[13.5px] text-ui-t2"><b className="text-ui-t1">Format:</b> {format.example}</p>
        <p className="mt-1 text-[13.5px] text-ui-t2"><b className="text-ui-t1">Hook:</b> {hook.examples[0]}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <UiButton variant="primary" size="lg" onClick={onNew}><Dices className="h-4 w-4" aria-hidden="true" />Altă combinație</UiButton>
        <UiButton size="lg" onClick={onSave}><Plus className="h-4 w-4" aria-hidden="true" />Salvează în lista mea</UiButton>
      </div>

      <h2 className="mt-4 text-xl font-bold text-ui-t1">Răsfoiește</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HOME_LINKS.map((l) => (
          <button key={l.view} type="button" className="flex flex-col gap-1 rounded-[14px] border border-ui-line bg-ui-surface p-3.5 text-left transition-colors hover:border-ui-t2" onClick={() => onView(l.view)}>
            <b className="text-[15.5px] text-ui-t1">{l.title}</b>
            <span className="text-[13.5px] text-ui-t2">{l.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
