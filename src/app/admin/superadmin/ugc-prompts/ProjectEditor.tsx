"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { UgcPresetRow, UgcProjectRow, UgcShotRow } from "@/lib/ugc-data";
import { applySuggestion, suggestAll, type ShotSuggestion } from "@/lib/ugc/suggest";
import { defaultShotSettings } from "@/lib/ugc/defaults";
import { calibrateWpm, computeDuration } from "@/lib/ugc/duration";
import { mergeLibrary } from "@/lib/ugc/library";
import { DEFAULT_WPM, MAX_WPM, MIN_WPM, profileFor } from "@/lib/ugc/modelProfiles";
import { validateAcross, validateShot } from "@/lib/ugc/validate";
import type { CustomOption, GlobalSettings, ModelProfile, ProjectInput, ShotInput } from "@/lib/ugc/types";
import ExportPanel from "./ExportPanel";
import ShotCard, { type ShotState } from "./ShotCard";
import { PickSelect, api, inputCls, labelCls } from "./shared";

type Props = { projectId: string; customOptions: CustomOption[]; presets: UgcPresetRow[]; onPresetsChanged: () => void; onBack: () => void; onRenamed: () => void; onOpen: (id: string) => void };

const toShotState = (r: UgcShotRow, profile: ModelProfile): ShotState => ({
  idx: r.idx,
  line_text: r.line_text,
  // Auto durations follow the current speech-rate calibration, not the value saved earlier
  duration_s: r.touched?.duration ? r.duration_s : computeDuration(r.line_text, profile).durationS,
  settings: { ...defaultShotSettings(r.idx), ...r.settings },
  touched: r.touched ?? {},
});

export default function ProjectEditor({ projectId, customOptions, presets, onPresetsChanged, onBack, onRenamed, onOpen }: Props) {
  const [project, setProject] = useState<UgcProjectRow | null>(null);
  const [shots, setShots] = useState<ShotState[]>([]);
  const [reasons, setReasons] = useState<Record<number, Record<string, string>>>({});
  const [mentioned, setMentioned] = useState<Record<number, string[]>>({});
  const [error, setError] = useState("");
  const [calShot, setCalShot] = useState(1);
  const [calEnd, setCalEnd] = useState("");
  const [saving, setSaving] = useState(0);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const lib = useMemo(() => mergeLibrary(customOptions), [customOptions]);
  const profile = useMemo(() => profileFor(project?.global ?? {}), [project?.global]);

  useEffect(() => {
    api<{ project: UgcProjectRow; shots: UgcShotRow[] }>(`/api/superadmin/ugc/projects/${projectId}`)
      .then((d) => {
        setProject(d.project);
        setShots(d.shots.map((r) => toShotState(r, profileFor(d.project.global))));
      })
      .catch((e) => setError(e.message));
  }, [projectId]);

  // Debounced autosave: one timer per saved thing
  const schedule = useCallback((key: string, run: () => Promise<unknown>) => {
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(async () => {
      setSaving((n) => n + 1);
      try {
        await run();
        setError("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Nu am putut salva.");
      } finally {
        setSaving((n) => n - 1);
      }
    }, 600);
  }, []);

  const saveShot = useCallback(
    (s: ShotState) =>
      schedule(`shot${s.idx}`, () => api(`/api/superadmin/ugc/projects/${projectId}/shots/${s.idx}`, "PATCH", { line_text: s.line_text, duration_s: s.duration_s, settings: s.settings, touched: s.touched })),
    [projectId, schedule],
  );

  const updateShot = (next: ShotState) => {
    setShots((all) => all.map((s) => (s.idx === next.idx ? next : s)));
    saveShot(next);
  };

  const patchProject = (patch: Partial<UgcProjectRow>) => {
    setProject((p) => (p ? { ...p, ...patch } : p));
    schedule("project", async () => {
      await api(`/api/superadmin/ugc/projects/${projectId}`, "PATCH", patch);
      if (patch.name !== undefined) onRenamed();
    });
  };

  const patchGlobal = (patch: Partial<GlobalSettings>) => project && patchProject({ global: { ...project.global, ...patch } });

  // A new pace changes the auto durations of every shot whose duration was not fixed by hand
  const setWpm = (wpm: number) => {
    if (!project) return;
    const next = profileFor({ speechWpm: wpm });
    patchGlobal({ speechWpm: wpm });
    const updated = shots.map((s) => (s.touched.duration ? s : { ...s, duration_s: computeDuration(s.line_text, next).durationS }));
    setShots(updated);
    updated.forEach((s, i) => s !== shots[i] && saveShot(s));
  };

  const projectInput: ProjectInput | null = useMemo(
    () => (project ? { productName: project.product_name, landingUrl: project.landing_url ?? undefined, packagingName: project.packaging_name ?? undefined, global: project.global } : null),
    [project],
  );

  const crossIssues = useMemo(() => {
    if (!projectInput) return [];
    const inputs: ShotInput[] = shots.map((s) => ({ idx: s.idx, lineText: s.line_text, durationS: s.duration_s, settings: s.settings }));
    return validateAcross(projectInput, inputs, lib);
  }, [projectInput, shots, lib]);

  const summary = useMemo(() => {
    if (!projectInput) return [];
    return shots.map((s) => {
      const input: ShotInput = { idx: s.idx, lineText: s.line_text, durationS: s.duration_s, settings: s.settings };
      const issues = [...validateShot(projectInput, input, lib, profile), ...crossIssues.filter((i) => (i as { shot?: number }).shot === s.idx)];
      return { idx: s.idx, empty: !s.line_text.trim(), errors: issues.filter((i) => i.level === "error").length, warnings: issues.filter((i) => i.level === "warning").length, seconds: s.duration_s };
    });
  }, [projectInput, shots, lib, crossIssues, profile]);

  const duplicate = async () => {
    try {
      const d = await api<{ project: UgcProjectRow }>(`/api/superadmin/ugc/projects/${projectId}/duplicate`, "POST");
      onOpen(d.project.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nu am putut duplica.");
    }
  };

  const calibrated = (() => {
    const line = shots.find((s) => s.idx === calShot)?.line_text ?? "";
    const end = Number(calEnd.replace(",", "."));
    return calEnd && line ? calibrateWpm(line, end) : null;
  })();

  const suggestAllShots = () => {
    if (!projectInput) return;
    const sorted = [...shots].sort((a, b) => a.idx - b.idx);
    const sugg: ShotSuggestion[] = suggestAll(projectInput, sorted.map((s) => s.line_text), lib, profile, sorted.map((s) => (s.touched.duration ? s.duration_s : undefined)));
    const nextReasons: Record<number, Record<string, string>> = {};
    const nextMentioned: Record<number, string[]> = {};
    const next = sorted.map((s, i) => {
      const touched = Object.keys(s.touched).filter((k) => s.touched[k]);
      nextReasons[s.idx] = sugg[i].reasons;
      nextMentioned[s.idx] = sugg[i].mentioned;
      const settings = applySuggestion(s.settings, touched, sugg[i]);
      const duration_s = s.touched.duration ? s.duration_s : computeDuration(s.line_text, profile).durationS;
      return { ...s, settings, duration_s };
    });
    setReasons(nextReasons);
    setMentioned(nextMentioned);
    setShots(next);
    next.forEach(saveShot);
  };

  if (error && !project) return <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">{error}</div>;
  if (!project || !projectInput) return <div className="text-sm text-zinc-300">Se încarcă…</div>;
  const g = project.global;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button className="text-sm text-zinc-300 hover:text-white" onClick={onBack}>
          ← Proiecte
        </button>
        <button className="text-sm text-zinc-300 hover:text-white" onClick={duplicate}>
          Duplică proiectul
        </button>
        <span className="ml-auto text-xs text-zinc-400">{saving > 0 ? "Se salvează…" : "Salvat"}</span>
      </div>
      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">{error}</div>}

      <div className="card p-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Nume proiect</label>
            <input className={inputCls} value={project.name} onChange={(e) => patchProject({ name: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Numele produsului (cum îl spune personajul)</label>
            <input className={inputCls} value={project.product_name} onChange={(e) => patchProject({ product_name: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Numele de pe ambalaj (dacă diferă)</label>
            <input className={inputCls} value={project.packaging_name ?? ""} onChange={(e) => patchProject({ packaging_name: e.target.value })} />
          </div>
          <div>
            <label className={labelCls}>Landing page (pentru tine, nu intră în prompt)</label>
            <input className={inputCls} value={project.landing_url ?? ""} onChange={(e) => patchProject({ landing_url: e.target.value })} placeholder="https://…" />
          </div>
          <div>
            <label className={labelCls}>Personajul (Image {g.references.character.slot})</label>
            <select className={inputCls} value={g.references.character.label} onChange={(e) => patchGlobal({ references: { ...g.references, character: { ...g.references.character, label: e.target.value as "woman" | "man" } } })}>
              <option value="woman">Femeie</option>
              <option value="man">Bărbat</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Vârsta personajului</label>
            <select className={inputCls} value={g.characterAge} onChange={(e) => patchGlobal({ characterAge: e.target.value as GlobalSettings["characterAge"] })}>
              <option value="young">Tânăr</option>
              <option value="middle">Mijlociu</option>
              <option value="senior">În vârstă (nu filmează selfie)</option>
            </select>
          </div>
          <PickSelect label="Vocea" category="voice" lib={lib} pick={g.voice} onChange={(p) => patchGlobal({ voice: p })} />
          <PickSelect label="Stilul video" category="look" lib={lib} pick={g.look} onChange={(p) => patchGlobal({ look: p })} />
        </div>
        <div>
          <label className={labelCls}>
            Viteza vorbirii: {profile.wordsPerSecond * 60 | 0} cuvinte/minut <span className="text-zinc-400 font-normal">· ≈ {profile.wordsPerSecond.toFixed(1)} cuvinte/s</span>
          </label>
          <input type="range" min={MIN_WPM} max={MAX_WPM} step={5} value={g.speechWpm ?? DEFAULT_WPM} onChange={(e) => setWpm(Number(e.target.value))} className="w-full max-w-md" />
          <p className="text-xs text-zinc-300 mt-1">Mai repede = mai multe cuvinte în aceeași durată și mai puține pauze. Modelul nu respectă exact cifra: o reglezi după cât durează vorbirea în clipurile generate.</p>
        </div>
        <div className="rounded-lg border border-zinc-800 p-3 space-y-2">
          <label className={labelCls}>Potrivește viteza după un clip generat</label>
          <div className="flex flex-wrap items-end gap-2 text-sm text-zinc-200">
            <select className={`${inputCls} w-28`} value={calShot} onChange={(e) => setCalShot(Number(e.target.value))}>
              {shots.map((s) => (
                <option key={s.idx} value={s.idx}>
                  Cadrul C{s.idx}
                </option>
              ))}
            </select>
            <span>ultimul cuvânt se termină la secunda</span>
            <input className={`${inputCls} w-24`} inputMode="decimal" placeholder="ex. 6,5" value={calEnd} onChange={(e) => setCalEnd(e.target.value)} />
            {calibrated !== null && (
              <>
                <span>→ {calibrated} cuvinte/minut{calibrated < MIN_WPM || calibrated > MAX_WPM ? ` (în afara intervalului ${MIN_WPM}-${MAX_WPM}, se va rotunji)` : ""}</span>
                <button className="rounded-lg bg-zinc-800 px-3 py-2 text-zinc-100 hover:bg-zinc-700" onClick={() => setWpm(Math.min(MAX_WPM, Math.max(MIN_WPM, calibrated)))}>
                  Aplică
                </button>
              </>
            )}
          </div>
          <p className="text-xs text-zinc-300">Folosește replica cadrului scrisă în aplicație. Secunda o iei din clip, de la început până când se termină ultimul cuvânt.</p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-200">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={g.lockLocation} onChange={(e) => patchGlobal({ lockLocation: e.target.checked })} /> Aceeași locație în toate cadrele
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={g.lockLight} onChange={(e) => patchGlobal({ lockLight: e.target.checked })} /> Aceeași lumină
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={g.lockFilming} onChange={(e) => patchGlobal({ lockFilming: e.target.checked })} /> Același mod de filmare
          </label>
        </div>
        <p className="text-xs text-zinc-300">Atașează în Flow: Image {g.references.character.slot} = avatarul, Image {g.references.product.slot} = produsul (doar în cadrele unde apare).</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500" onClick={suggestAllShots}>
          Sugerează setările din replici
        </button>
        <span className="text-xs text-zinc-300">Nu atinge ce ai schimbat tu de mână.</span>
      </div>

      <div className="card p-3 flex flex-wrap items-center gap-2 text-sm">
        {summary.map((x) => (
          <a key={x.idx} href={`#cadru-${x.idx}`} className={`rounded-lg border px-3 py-1.5 ${x.empty ? "border-zinc-700 text-zinc-300" : x.errors ? "border-red-500/40 bg-red-500/10 text-red-300" : x.warnings ? "border-amber-500/40 bg-amber-500/10 text-amber-300" : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"}`}>
            C{x.idx} · {x.seconds} s · {x.empty ? "fără replică" : x.errors ? `${x.errors} erori` : x.warnings ? `${x.warnings} atenționări` : "gata"}
          </a>
        ))}
        <span className="ml-auto text-zinc-300">Total {summary.reduce((n, x) => n + x.seconds, 0)} s montat</span>
      </div>

      {shots.map((s) => (
        <ShotCard key={s.idx} project={projectInput} shot={s} lib={lib} reasons={reasons[s.idx] ?? {}} mentioned={mentioned[s.idx] ?? []} crossIssues={crossIssues.filter((i) => (i as { shot?: number }).shot === s.idx)} presets={presets} onPresetsChanged={onPresetsChanged} onChange={updateShot} />
      ))}

      <ExportPanel
        project={projectInput}
        shots={shots.map((s) => ({ idx: s.idx, lineText: s.line_text, durationS: s.duration_s, settings: s.settings }))}
        lib={lib}
        fileName={project.name}
      />
    </div>
  );
}
