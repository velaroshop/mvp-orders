"use client";

import { useState } from "react";
import type { UgcPresetRow } from "@/lib/ugc-data";
import type { ShotSettings } from "@/lib/ugc/types";
import { api, inputCls } from "./shared";

/** Presets keep the look of a shot (place, light, filming, camera, emotion, ...), never the line */
const KEEP: (keyof ShotSettings)[] = [
  "beat", "location", "light", "filming", "cameraMove", "intensity", "emotion", "timeline", "gestures",
  "secondaryCharacters", "backgroundElement", "product", "ambient", "voiceTone", "ending", "extraText", "negativeExtra", "negativeRemoved",
];

export default function PresetBar({ presets, settings, onApply, onChanged }: { presets: UgcPresetRow[]; settings: ShotSettings; onApply: (patch: Partial<ShotSettings>) => void; onChanged: () => void }) {
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const chosen = presets.find((p) => p.id === id);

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
    <div className="rounded-lg border border-zinc-800 p-3 space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs font-medium text-zinc-300 mb-1">Presetări salvate</label>
          <select className={inputCls} value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">— alege —</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <button disabled={!chosen} className="rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-700 disabled:opacity-40" onClick={() => chosen && onApply(chosen.settings)}>
          Aplică
        </button>
        <button
          disabled={!chosen}
          className="rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-700 disabled:opacity-40"
          onClick={() => chosen && window.confirm(`Suprascrii presetarea „${chosen.name}” cu setările acestui cadru?`) && run(() => api(`/api/superadmin/ugc/presets/${chosen.id}`, "PATCH", { settings: pick(settings) }))}
        >
          Suprascrie
        </button>
        <button
          disabled={!chosen}
          className="rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-700 disabled:opacity-40"
          onClick={() =>
            chosen &&
            window.confirm(`Ștergi presetarea „${chosen.name}”?`) &&
            run(async () => {
              await api(`/api/superadmin/ugc/presets/${chosen.id}`, "DELETE");
              setId("");
            })
          }
        >
          Șterge
        </button>
      </div>
      <div className="flex gap-2">
        <input className={inputCls} placeholder="Nume pentru o presetare nouă din cadrul acesta" value={name} onChange={(e) => setName(e.target.value)} />
        <button
          disabled={!name.trim()}
          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
          onClick={() =>
            run(async () => {
              await api("/api/superadmin/ugc/presets", "POST", { name, beat: settings.beat, settings: pick(settings) });
              setName("");
            })
          }
        >
          Salvează
        </button>
      </div>
      {error && <div className="text-sm text-red-300">{error}</div>}
    </div>
  );
}

function pick(settings: ShotSettings): Partial<ShotSettings> {
  const out: Record<string, unknown> = {};
  for (const k of KEEP) out[k] = settings[k];
  return out as Partial<ShotSettings>;
}
