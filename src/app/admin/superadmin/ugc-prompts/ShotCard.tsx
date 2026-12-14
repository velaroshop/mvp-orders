"use client";

import { useMemo, useState } from "react";
import { appendNegativeToPrompt, buildNegative } from "@/lib/ugc/buildNegative";
import { buildPrompt } from "@/lib/ugc/buildPrompt";
import { buildSummary, summaryToText } from "@/lib/ugc/buildSummary";
import { BEAT_LABEL_RO } from "@/lib/ugc/defaults";
import { computeDuration } from "@/lib/ugc/duration";
import { profileFor } from "@/lib/ugc/modelProfiles";
import { validateShot } from "@/lib/ugc/validate";
import type { Beat, Issue, Library, ProjectInput, ShotInput, ShotSettings } from "@/lib/ugc/types";
import AdvancedPanel from "./AdvancedPanel";
import HookPicker from "./HookPicker";
import PresetBar from "./PresetBar";
import type { UgcPresetRow } from "@/lib/ugc-data";
import { PickSelect, copyText, inputCls, labelCls } from "./shared";

const BEATS: Beat[] = ["hook", "pain", "demo", "cta"];

export type ShotState = { idx: number; line_text: string; duration_s: number; settings: ShotSettings; touched: Record<string, boolean> };

export default function ShotCard({
  project,
  shot,
  lib,
  reasons,
  mentioned,
  crossIssues,
  presets,
  onPresetsChanged,
  onChange,
}: {
  project: ProjectInput;
  shot: ShotState;
  lib: Library;
  reasons: Record<string, string>;
  mentioned: string[];
  crossIssues: Issue[];
  presets: UgcPresetRow[];
  onPresetsChanged: () => void;
  onChange: (next: ShotState) => void;
}) {
  const [withNegative, setWithNegative] = useState(false);
  const [showSummary, setShowSummary] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [copied, setCopied] = useState("");

  const input: ShotInput = useMemo(() => ({ idx: shot.idx, lineText: shot.line_text, durationS: shot.duration_s, settings: shot.settings }), [shot]);
  const profile = useMemo(() => profileFor(project.global), [project.global]);
  const dur = useMemo(() => computeDuration(shot.line_text, profile), [shot.line_text, profile]);
  const out = useMemo(() => {
    const prompt = buildPrompt(project, input, lib, profile);
    const negative = buildNegative(project, input, lib);
    return {
      prompt,
      negative,
      summary: buildSummary(project, input, lib, profile),
      issues: [...validateShot(project, input, lib, profile), ...crossIssues],
    };
  }, [project, input, lib, crossIssues, profile]);

  const errors = out.issues.filter((i) => i.level === "error");
  const hasLine = shot.line_text.trim().length > 0;
  const finalPrompt = withNegative ? appendNegativeToPrompt(out.prompt, out.negative) : out.prompt;

  // A hand edit marks the field as touched: suggestions never overwrite it again
  const setField = <K extends keyof ShotSettings>(key: K, value: ShotSettings[K]) =>
    onChange({ ...shot, settings: { ...shot.settings, [key]: value }, touched: { ...shot.touched, [key]: true } });

  const setLine = (text: string) => {
    const auto = shot.touched.duration ? shot.duration_s : computeDuration(text, profile).durationS;
    onChange({ ...shot, line_text: text, duration_s: auto });
  };

  const copy = async (what: string, text: string) => {
    await copyText(text);
    setCopied(what);
    setTimeout(() => setCopied(""), 1500);
  };

  return (
    <div id={`cadru-${shot.idx}`} className="card p-4 space-y-4 scroll-mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-base font-bold text-white">C{shot.idx}</h3>
        <select className="rounded-lg bg-zinc-900 border border-zinc-700 px-2 py-1 text-sm text-zinc-100" value={shot.settings.beat} onChange={(e) => setField("beat", e.target.value as Beat)}>
          {BEATS.map((b) => (
            <option key={b} value={b}>
              {BEAT_LABEL_RO[b]}
            </option>
          ))}
        </select>
        {reasons.beat && <span className="text-xs text-emerald-300">sugerat: {reasons.beat}</span>}
        <div className="ml-auto flex items-center gap-2 text-sm text-zinc-300">
          <span>Durată</span>
          <select
            className="rounded-lg bg-zinc-900 border border-zinc-700 px-2 py-1 text-sm text-zinc-100"
            value={shot.touched.duration ? String(shot.duration_s) : "auto"}
            onChange={(e) => {
              if (e.target.value === "auto") onChange({ ...shot, duration_s: dur.durationS, touched: { ...shot.touched, duration: false } });
              else onChange({ ...shot, duration_s: Number(e.target.value), touched: { ...shot.touched, duration: true } });
            }}
          >
            <option value="auto">Auto ({dur.durationS} s)</option>
            {[6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n} s
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelCls}>
          Replica (română) <span className="text-zinc-400 font-normal" title="Câte cuvinte încap într-un clip de 10 s (maximul modelului), la viteza setată, lăsând 0,5 s la început și 1 s liber la final">· {dur.words} cuvinte · încap cel mult {dur.targetWords} într-un clip de {profile.maxDurationS} s</span>
        </label>
        <textarea className={`${inputCls} min-h-[84px]`} value={shot.line_text} onChange={(e) => setLine(e.target.value)} placeholder="Scrie replica pe care o spune personajul în acest cadru" />
        <div className="mt-2">
          <HookPicker productName={project.productName} onInsert={(t) => setLine(shot.line_text.trim() ? `${t} ${shot.line_text}` : t)} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <PickSelect label="Locație" category="location" lib={lib} pick={shot.settings.location} suggested={reasons.location} onChange={(p) => setField("location", p)} />
        <PickSelect label="Lumină" category="light" lib={lib} pick={shot.settings.light} suggested={reasons.light} onChange={(p) => setField("light", p)} />
        <PickSelect label="Cum e filmat" category="filming" lib={lib} pick={shot.settings.filming} suggested={reasons.filming} onChange={(p) => setField("filming", p)} />
        <PickSelect label="Mișcarea camerei" category="cameraMove" lib={lib} pick={shot.settings.cameraMove} suggested={reasons.cameraMove} onChange={(p) => setField("cameraMove", p)} />
        <PickSelect label="Emoție" category="emotion" lib={lib} pick={shot.settings.emotion} optional suggested={reasons.emotion} onChange={(p) => setField("emotion", p)} />
        <PickSelect label="Sunet de fundal" category="ambient" lib={lib} pick={shot.settings.ambient} optional suggested={reasons.ambient} onChange={(p) => setField("ambient", p)} />
      </div>

      <div className="rounded-lg border border-zinc-800 p-3 space-y-2">
        <label className="flex items-center gap-2 text-sm text-zinc-200">
          <input
            type="checkbox"
            checked={shot.settings.product.present}
            onChange={(e) => setField("product", { ...shot.settings.product, present: e.target.checked })}
          />
          Produsul apare în cadru
          {reasons.product && <span className="text-xs text-emerald-300">sugerat: {reasons.product}</span>}
        </label>
        {shot.settings.product.present && (
          <div className="grid gap-3 sm:grid-cols-2">
            <PickSelect label="Cum apare produsul" category="productPlacement" lib={lib} pick={shot.settings.product.placement} onChange={(p) => setField("product", { ...shot.settings.product, placement: p })} />
            <div>
              <label className={labelCls}>Mâna</label>
              <select className={inputCls} value={shot.settings.product.hand} onChange={(e) => setField("product", { ...shot.settings.product, hand: e.target.value as ShotSettings["product"]["hand"] })}>
                <option value="right">Dreapta</option>
                <option value="left">Stânga</option>
                <option value="both">Ambele</option>
                <option value="none">Nu ține în mână</option>
              </select>
            </div>
          </div>
        )}
      </div>

      <div>
        <button className="text-sm text-zinc-300 hover:text-white" onClick={() => setShowAdvanced((v) => !v)}>
          {showAdvanced ? "▾" : "▸"} Control fin (timeline, gesturi, personaje secundare, negativ)
        </button>
        {Object.values(shot.touched).some(Boolean) && (
          <button className="ml-3 text-xs text-zinc-300 underline" onClick={() => onChange({ ...shot, touched: {} })}>
            Lasă sugestiile să suprascrie tot
          </button>
        )}
        {showAdvanced && (
          <div className="mt-2 space-y-3">
            <PresetBar
              presets={presets}
              settings={shot.settings}
              onChanged={onPresetsChanged}
              onApply={(patch) =>
                onChange({
                  ...shot,
                  settings: { ...shot.settings, ...patch },
                  touched: { ...shot.touched, ...Object.fromEntries(Object.keys(patch).map((k) => [k, true])) },
                })
              }
            />
            <AdvancedPanel settings={shot.settings} durationS={shot.duration_s} lib={lib} reasons={reasons} mentioned={mentioned} setField={setField} />
          </div>
        )}
      </div>

      {out.issues.length > 0 && (
        <ul className="space-y-1">
          {out.issues.map((i, n) => (
            <li key={n} className={`text-sm rounded-lg border px-3 py-1.5 ${i.level === "error" ? "bg-red-500/10 border-red-500/30 text-red-300" : "bg-amber-500/10 border-amber-500/30 text-amber-300"}`}>
              {i.level === "error" ? "Eroare" : "Atenție"}: {i.message_ro}
            </li>
          ))}
        </ul>
      )}

      <div>
        <button className="text-sm text-zinc-300 hover:text-white" onClick={() => setShowSummary((v) => !v)}>
          {showSummary ? "▾" : "▸"} Ce se întâmplă în cadru
        </button>
        {showSummary && (
          <div className="mt-2 rounded-lg bg-zinc-900 border border-zinc-800 p-3 text-sm text-zinc-200 space-y-0.5">
            <div className="font-semibold text-white">{out.summary.header}</div>
            {out.summary.lines.map((l, n) => (
              <div key={n}>{l}</div>
            ))}
            {out.summary.footer.map((l, n) => (
              <div key={n} className="text-zinc-300">
                {l}
              </div>
            ))}
            <button className="mt-2 text-xs text-zinc-300 underline" onClick={() => copy("summary", summaryToText(out.summary))}>
              {copied === "summary" ? "Copiat" : "Copiază rezumatul"}
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className={labelCls}>Prompt (engleză, de lipit în Flow)</label>
          <label className="flex items-center gap-2 text-xs text-zinc-300">
            <input type="checkbox" checked={withNegative} onChange={(e) => setWithNegative(e.target.checked)} />
            Adaugă negativul la sfârșitul promptului
          </label>
        </div>
        <textarea readOnly className={`${inputCls} min-h-[220px] font-mono text-xs`} value={hasLine ? finalPrompt : "Scrie întâi replica."} />
        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={errors.length > 0 || !hasLine}
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
            onClick={() => copy("prompt", finalPrompt)}
          >
            {copied === "prompt" ? "Copiat" : "Copiază promptul"}
          </button>
          {errors.length > 0 && <span className="text-xs text-red-300">Corectează erorile ca să poți copia.</span>}
        </div>
        <div>
          <label className={labelCls}>Negativ ({out.negative.terms.length} termeni)</label>
          <div className="flex gap-2">
            <input readOnly className={inputCls} value={out.negative.text} />
            <button className="rounded-lg bg-zinc-800 px-3 text-sm text-zinc-100 hover:bg-zinc-700" onClick={() => copy("negative", out.negative.text)}>
              {copied === "negative" ? "Copiat" : "Copiază"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
