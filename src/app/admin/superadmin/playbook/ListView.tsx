"use client";

import { useState } from "react";
import { Check, Copy, Trash2 } from "lucide-react";
import UiButton from "@/components/ui-new/Button";
import UiInput from "@/components/ui-new/Input";
import { LEVELS, type Combo, type PlaybookData } from "@/lib/playbook/types";
import { CAT_COLOR, FORMAT_COLOR, HOOK_COLOR, LEVEL_COLOR, PageHead } from "./Common";

export function comboLine(data: PlaybookData, c: Combo): string {
  const a = data.angles.find((x) => x.code === c.angle_code)?.title ?? c.angle_code;
  const f = data.formats.find((x) => x.code === c.format_code)?.name ?? c.format_code;
  const h = data.hooks.find((x) => x.code === c.hook_code)?.name ?? c.hook_code;
  return `${a} · ${f} · hook: ${h} · omul: ${LEVELS[c.level - 1]?.name ?? c.level}`;
}

/** "Lista mea": saved combinations with a note and a done flag */
export default function ListView({ data, onNote, onDone, onRemove, onCopy }: {
  data: PlaybookData;
  onNote: (id: string, note: string) => void;
  onDone: (id: string, done: boolean) => void;
  onRemove: (id: string) => void;
  onCopy: () => void;
}) {
  const tag = (color: string, text: string) => <span className="rounded-full border px-2.5 py-0.5 text-xs" style={{ color, borderColor: color }}>{text}</span>;
  return (
    <div className="flex flex-col gap-4">
      <PageHead title="Lista" accent="mea." text="Combinațiile salvate. Bifează ce ai făcut, adaugă o notă, copiază lista când ești gata." />
      {data.combos.length === 0 && <div className="rounded-2xl border border-dashed border-ui-line p-8 text-center text-sm text-ui-t3">Lista e goală. Salvează o combinație din prima pagină.</div>}
      {data.combos.map((c) => {
        const a = data.angles.find((x) => x.code === c.angle_code);
        const f = data.formats.find((x) => x.code === c.format_code);
        const h = data.hooks.find((x) => x.code === c.hook_code);
        return (
          <div key={c.id} className={`grid grid-cols-1 gap-3 rounded-[14px] border border-ui-line bg-ui-surface p-3.5 sm:grid-cols-[1fr_auto] ${c.done ? "opacity-60" : ""}`}>
            <div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {tag(a ? CAT_COLOR[a.category] : "#999", a?.title ?? c.angle_code)}
                {tag(FORMAT_COLOR, f?.name ?? c.format_code)}
                {tag(HOOK_COLOR, h?.name ?? c.hook_code)}
                {tag(LEVEL_COLOR, LEVELS[c.level - 1]?.name ?? String(c.level))}
              </div>
              <NoteInput key={c.id} value={c.note} onSave={(v) => onNote(c.id, v)} />
            </div>
            <div className="flex items-start gap-2">
              <UiButton size="sm" onClick={() => onDone(c.id, !c.done)}>{c.done ? <><Check className="h-3.5 w-3.5" aria-hidden="true" />Făcută</> : "Bifează"}</UiButton>
              <UiButton size="sm" variant="ghost" aria-label="Șterge" onClick={() => onRemove(c.id)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></UiButton>
            </div>
          </div>
        );
      })}
      {data.combos.length > 0 && <div><UiButton variant="primary" onClick={onCopy}><Copy className="h-4 w-4" aria-hidden="true" />Copiază lista</UiButton></div>}
    </div>
  );
}


/** Saves the note when the field loses focus, so there is one request per edit and not one per keystroke */
function NoteInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return <UiInput placeholder="Notă (de ex. pentru adsetul de joi)" aria-label="Notă" maxLength={500} value={v} onChange={(e) => setV(e.target.value)} onBlur={() => { if (v !== value) onSave(v); }} />;
}
