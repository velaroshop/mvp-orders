"use client";

import { NEGATIVE_BASE } from "@/lib/ugc/buildNegative";
import type { Library, SecondaryCharacter, ShotSettings, TimelineSegment } from "@/lib/ugc/types";
import { PickSelect, inputCls, labelCls } from "./shared";

type SetField = <K extends keyof ShotSettings>(key: K, value: ShotSettings[K]) => void;

const num = (v: string, fallback: number) => (v === "" || Number.isNaN(Number(v)) ? fallback : Number(v));
const btn = "rounded-lg bg-zinc-800 px-3 py-1.5 text-sm text-zinc-100 hover:bg-zinc-700 disabled:opacity-40";

function TimeInputs({ from, to, max, onChange }: { from: number; to: number; max: number; onChange: (from: number, to: number) => void }) {
  const clamp = (n: number) => Math.min(max, Math.max(0, Math.round(n * 10) / 10));
  return (
    <div className="flex items-end gap-2">
      <div>
        <label className={labelCls}>De la (s)</label>
        <input type="number" step={0.5} min={0} max={max} className={`${inputCls} w-24`} value={from} onChange={(e) => onChange(clamp(num(e.target.value, from)), to)} />
      </div>
      <div>
        <label className={labelCls}>Până la (s)</label>
        <input type="number" step={0.5} min={0} max={max} className={`${inputCls} w-24`} value={to} onChange={(e) => onChange(from, clamp(num(e.target.value, to)))} />
      </div>
    </div>
  );
}

/** Fine control of one shot: timeline, gestures, secondary characters, background, ending, voice, extra text, negative */
export default function AdvancedPanel({ settings, durationS, lib, reasons, mentioned, setField }: { settings: ShotSettings; durationS: number; lib: Library; reasons: Record<string, string>; mentioned: string[]; setField: SetField }) {
  const s = settings;

  const setSeg = (i: number, patch: Partial<TimelineSegment>) => setField("timeline", s.timeline.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const addSeg = () => {
    const last = s.timeline.reduce((m, x) => Math.max(m, x.to), 0.5);
    const from = Math.min(last, Math.max(0.5, durationS - 2.5));
    setField("timeline", [...s.timeline, { from, to: Math.min(durationS - 1, from + 2.5), action: {} }]);
  };

  const setSec = (i: number, patch: Partial<SecondaryCharacter>) => setField("secondaryCharacters", s.secondaryCharacters.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const addSec = () =>
    setField("secondaryCharacters", [
      ...s.secondaryCharacters,
      { who: {}, hasReference: false, position: {}, action: {}, speaks: false, timing: { from: 0.5, to: Math.max(1.5, durationS - 1) } },
    ]);

  return (
    <div className="space-y-5 rounded-lg border border-zinc-800 p-3">
      {mentioned.length > 0 && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sm text-sky-200">
          În replică apar: {mentioned.join(", ")}. Nu le adaug singur în cadru: dacă vrei să apară, adaugă-le mai jos ca personaje secundare.
        </div>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-white">Ce face personajul pe secunde</h4>
          <button className={btn} onClick={addSeg}>+ Segment</button>
        </div>
        {s.timeline.length === 0 && <p className="text-xs text-zinc-300">Fără segmente: vocea duce cadrul, iar gesturile se pun singure în pauze.</p>}
        {s.timeline.map((seg, i) => (
          <div key={i} className="grid gap-3 rounded-lg bg-zinc-900/60 p-3 sm:grid-cols-[auto_1fr_1fr_auto] items-end">
            <TimeInputs from={seg.from} to={seg.to} max={durationS} onChange={(from, to) => setSeg(i, { from, to })} />
            <PickSelect label="Acțiune" category="action" lib={lib} pick={seg.action ?? {}} optional suggested={reasons.timeline} onChange={(p) => setSeg(i, { action: p })} />
            <PickSelect label="Sunet (opțional)" category="sfx" lib={lib} pick={seg.sfx ?? {}} optional onChange={(p) => setSeg(i, { sfx: p })} />
            <button className={btn} onClick={() => setField("timeline", s.timeline.filter((_, n) => n !== i))}>Șterge</button>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-white">Gesturi</h4>
          <button className={btn} disabled={s.gestures.length >= 3} onClick={() => setField("gestures", [...s.gestures, {}])}>+ Gest</button>
        </div>
        {s.gestures.map((g, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[1fr_auto] items-end">
            <PickSelect label={`Gest ${i + 1}`} category="gesture" lib={lib} pick={g} suggested={reasons.gestures} onChange={(p) => setField("gestures", s.gestures.map((x, n) => (n === i ? p : x)))} />
            <button className={btn} onClick={() => setField("gestures", s.gestures.filter((_, n) => n !== i))}>Șterge</button>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold text-white">Personaje secundare</h4>
          <button className={btn} onClick={addSec}>+ Personaj</button>
        </div>
        {s.secondaryCharacters.map((c, i) => (
          <div key={i} className="space-y-3 rounded-lg bg-zinc-900/60 p-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <PickSelect label="Cine" category="secondaryWho" lib={lib} pick={c.who} onChange={(p) => setSec(i, { who: p })} />
              <PickSelect label="Unde e" category="secondaryPosition" lib={lib} pick={c.position} onChange={(p) => setSec(i, { position: p })} />
              <PickSelect label="Ce face" category="secondaryAction" lib={lib} pick={c.action} onChange={(p) => setSec(i, { action: p })} />
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <TimeInputs from={c.timing.from} to={c.timing.to} max={durationS} onChange={(from, to) => setSec(i, { timing: { from, to } })} />
              <label className="flex items-center gap-2 text-sm text-zinc-200">
                <input type="checkbox" checked={c.speaks} onChange={(e) => setSec(i, { speaks: e.target.checked })} /> Vorbește
              </label>
              <label className="flex items-center gap-2 text-sm text-zinc-200">
                <input type="checkbox" checked={c.hasReference} onChange={(e) => setSec(i, { hasReference: e.target.checked, refSlot: e.target.checked ? c.refSlot ?? 3 + i : undefined })} /> Are imagine de referință
              </label>
              {c.hasReference && (
                <div>
                  <label className={labelCls}>Image nr.</label>
                  <input type="number" min={3} max={10} className={`${inputCls} w-20`} value={c.refSlot ?? 3} onChange={(e) => setSec(i, { refSlot: num(e.target.value, 3) })} />
                </div>
              )}
              <button className={`${btn} ml-auto`} onClick={() => setField("secondaryCharacters", s.secondaryCharacters.filter((_, n) => n !== i))}>Șterge</button>
            </div>
            {c.speaks && <input className={inputCls} placeholder="Ce spune (română)" value={c.line ?? ""} onChange={(e) => setSec(i, { line: e.target.value })} />}
          </div>
        ))}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <PickSelect label="Element în fundal" category="background" lib={lib} pick={s.backgroundElement} optional suggested={reasons.backgroundElement} onChange={(p) => setField("backgroundElement", p)} />
        <PickSelect label="Cum se termină cadrul" category="ending" lib={lib} pick={s.ending} optional suggested={reasons.ending} onChange={(p) => setField("ending", p)} />
        <PickSelect label="Tonul vocii" category="voiceTone" lib={lib} pick={s.voiceTone} optional suggested={reasons.voiceTone} onChange={(p) => setField("voiceTone", p)} />
        <div>
          <label className={labelCls}>Intensitatea mișcării camerei</label>
          <select className={inputCls} value={s.intensity} onChange={(e) => setField("intensity", e.target.value as ShotSettings["intensity"])}>
            <option value="subtle">Discretă</option>
            <option value="normal">Normală</option>
            <option value="strong">Puternică</option>
          </select>
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-white">Text în plus în prompt (engleză)</h4>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["camera", "Cameră"],
              ["creator", "Personaj"],
              ["scene", "Scenă"],
              ["free", "Liber (la sfârșit)"],
            ] as const
          ).map(([k, label]) => (
            <div key={k}>
              <label className={labelCls}>{label}</label>
              <input className={inputCls} value={s.extraText[k] ?? ""} onChange={(e) => setField("extraText", { ...s.extraText, [k]: e.target.value })} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold text-white">Negativ</h4>
        <p className="text-xs text-zinc-300">Bifat = rămâne în negativ. Debifează ce nu vrei.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {NEGATIVE_BASE.map((t) => (
            <label key={t} className="flex items-center gap-1.5 text-sm text-zinc-200">
              <input
                type="checkbox"
                checked={!s.negativeRemoved.includes(t)}
                onChange={(e) => setField("negativeRemoved", e.target.checked ? s.negativeRemoved.filter((x) => x !== t) : [...s.negativeRemoved, t])}
              />
              {t}
            </label>
          ))}
        </div>
        <div>
          <label className={labelCls}>Termeni în plus (engleză, separați prin virgulă)</label>
          <input className={inputCls} value={s.negativeExtra.join(", ")} onChange={(e) => setField("negativeExtra", e.target.value.split(",").map((x) => x.trimStart()))} onBlur={(e) => setField("negativeExtra", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} />
        </div>
      </section>
    </div>
  );
}
