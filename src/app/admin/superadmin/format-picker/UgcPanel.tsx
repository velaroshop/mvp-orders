"use client";

import { useMemo, useState } from "react";
import { Copy, Lightbulb } from "lucide-react";
import { HOOKS, IDEAS, wordCount } from "@/lib/format-video-prompt";
import type { Avatar, RefOptions, Setup } from "@/lib/format-video-prompt";
import { CAM_LABEL, LIGHT_LABEL, UGC_BEATS, buildUgc } from "@/lib/ugc-prompt";
import type { LightKey, MotionLevel, SkinLevel, UgcModel, UgcOptions } from "@/lib/ugc-prompt";

interface Props {
  product: string;
  problem: string;
  audience: string;
  location: string;
  onLocation: (value: string) => void;
  copy: (text: string, message: string) => void;
}

const SECONDS: Record<UgcModel, number[]> = {
  omniflash: [8, 10, 12, 13, 14, 15],
  magi2: [10, 15, 20, 24, 25, 30],
};

const DEFAULTS: Record<UgcModel, { clips: 1 | 2 | 3; seconds: number }> = {
  omniflash: { clips: 2, seconds: 12 },
  magi2: { clips: 1, seconds: 24 },
};

// Idea bank for the four beats (the older bank had three)
const IDEAS4: string[][] = [IDEAS[0], IDEAS[1].slice(0, 2), IDEAS[1].slice(2), IDEAS[2]];

// Where and how the person is filmed (the filming settings of the engine that make sense for a person talking about a product)
const PLACES = [
  { value: "La birou", label: "La o masă, acasă" },
  { value: "Selfie, stând pe loc", label: "În picioare, într-o cameră" },
  { value: "Selfie, în mers", label: "În mers, pe stradă sau prin curte" },
  { value: "În mașină", label: "În mașină" },
  { value: "Cu obiect în mână", label: "Cu produsul în mână, de aproape" },
  { value: "Din spatele scenei", label: "Filmat natural, de altcineva" },
] as const;

const CAM_OPTIONS = ["SELFIE", "CLOSE", "STATIC", "HANDHELD", "FOLLOW", "HANDS"] as const;
const MOTION_LABEL: Record<MotionLevel, string> = { calm: "Calmă", natural: "Naturală", lively: "Vioaie" };
const SKIN_LABEL: Record<SkinLevel, string> = { standard: "Standard", max: "Maxim realism" };

function fill(text: string, problem: string, product: string): string {
  return text.replace(/\{problema\}/g, problem.trim() || "problema").replace(/\{produs\}/g, product.trim() || "produsul");
}

export default function UgcPanel({ product, problem, audience, location, onLocation, copy }: Props) {
  const [place, setPlace] = useState<string>(PLACES[0].value);
  const [model, setModel] = useState<UgcModel>("omniflash");
  const [clipCount, setClipCount] = useState<1 | 2 | 3>(DEFAULTS.omniflash.clips);
  const [seconds, setSeconds] = useState(DEFAULTS.omniflash.seconds);
  const [camera, setCamera] = useState<UgcOptions["camera"]>("auto");
  const [light, setLight] = useState<LightKey>("auto");
  const [skin, setSkin] = useState<SkinLevel>("standard");
  const [motion, setMotion] = useState<MotionLevel>("natural");
  const [avatar, setAvatar] = useState<Avatar>({ gender: "woman", age: "older" });
  const [refOpts, setRefOpts] = useState<RefOptions>({ location: false, other: false });
  const [lines, setLines] = useState<string[]>(["", "", "", ""]);
  const [ideasOpen, setIdeasOpen] = useState<number | null>(null);

  function changeModel(next: UgcModel) {
    setModel(next);
    setClipCount(DEFAULTS[next].clips);
    setSeconds(DEFAULTS[next].seconds);
  }

  const setup: Setup = useMemo(
    () => ({ title: "UGC", camera: "Telefon", format: "UGC", filming: place, editing: "" }),
    [place],
  );
  const result = useMemo(
    () =>
      buildUgc(
        setup,
        avatar,
        refOpts,
        { product, problem, audience, location },
        { lines: lines.map((t) => t.split("\n").map((l) => l.trim()).filter(Boolean)), questions: ["", "", "", ""] },
        { model, clips: clipCount, seconds, camera, light, skin, motion },
      ),
    [setup, avatar, refOpts, product, problem, audience, location, lines, model, clipCount, seconds, camera, light, skin, motion],
  );
  const totalSeconds = clipCount * seconds;

  function copyAll() {
    const text = result.clips
      .map((c, i) => `=== CLIP ${i + 1}/${result.clips.length} (${c.seconds} s) ===\n${c.prompt}${c.negative ? `\n\nNEGATIVE: ${c.negative}` : ""}`)
      .join("\n\n");
    copy(text, `Cele ${result.clips.length} prompturi copiate`);
  }

  return (
    <>
      <div className="fp-card">
        <div className="fp-eyebrow">Cum se filmează</div>
        <div className="fp-row">
          <div className="fp-field">
            <label>Unde și cum</label>
            <select className="fp-select" value={place} onChange={(e) => setPlace(e.target.value)}>
              {PLACES.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="fp-note">Mod de cameră folosit: <b>{result.modeLabel}</b>. Îl poți schimba mai jos, la „Mod de filmare”.</p>
        {result.notes.map((n) => (
          <p className="fp-note" key={n}>• {n}</p>
        ))}
      </div>

      <div className="fp-card">
        <div className="fp-eyebrow">Model și durată</div>
        <div className="fp-row">
          <div className="fp-field">
            <label>Model</label>
            <select className="fp-select" value={model} onChange={(e) => changeModel(e.target.value as UgcModel)}>
              <option value="omniflash">OmniFlash (Flow), tăieturi</option>
              <option value="magi2">MAGI-2, clip lung</option>
            </select>
          </div>
          <div className="fp-field">
            <label>Număr de clipuri</label>
            <select className="fp-select" value={clipCount} onChange={(e) => setClipCount(Number(e.target.value) as 1 | 2 | 3)}>
              <option value={1}>1 clip, fără tăieturi</option>
              <option value={2}>2 clipuri, o tăietură</option>
              <option value={3}>3 clipuri, două tăieturi</option>
            </select>
          </div>
          <div className="fp-field">
            <label>Durata unui clip</label>
            <select className="fp-select" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
              {SECONDS[model].map((s) => (
                <option key={s} value={s}>{s} secunde</option>
              ))}
            </select>
          </div>
          <div className="fp-field">
            <label>Total reclamă</label>
            <div className="fp-input" style={{ display: "flex", alignItems: "center" }}>~{totalSeconds} secunde</div>
          </div>
        </div>
        <p className="fp-note">
          {model === "omniflash"
            ? "OmniFlash generează acum până la 15 secunde. Reclama se taie în clipuri, iar negative-ul merge în câmpul separat."
            : "MAGI-2 nu are câmp de negative: tot ce vrei să eviți e scris ca stare vizibilă în prompt. Textul e mai lung, dar modelul e antrenat pe descrieri structurate."}
        </p>
      </div>

      <div className="fp-card">
        <div className="fp-eyebrow">Realism: cameră, lumină, piele, mișcare</div>
        <div className="fp-row">
          <div className="fp-field">
            <label>Mod de filmare</label>
            <select className="fp-select" value={camera} onChange={(e) => setCamera(e.target.value as UgcOptions["camera"])}>
              <option value="auto">Automat (din setup)</option>
              {CAM_OPTIONS.map((c) => (
                <option key={c} value={c}>{CAM_LABEL[c]}</option>
              ))}
            </select>
          </div>
          <div className="fp-field">
            <label>Lumină</label>
            <select className="fp-select" value={light} onChange={(e) => setLight(e.target.value as LightKey)}>
              {(Object.keys(LIGHT_LABEL) as LightKey[]).map((k) => (
                <option key={k} value={k}>{LIGHT_LABEL[k]}</option>
              ))}
            </select>
          </div>
          <div className="fp-field">
            <label>Piele</label>
            <select className="fp-select" value={skin} onChange={(e) => setSkin(e.target.value as SkinLevel)}>
              {(Object.keys(SKIN_LABEL) as SkinLevel[]).map((k) => (
                <option key={k} value={k}>{SKIN_LABEL[k]}</option>
              ))}
            </select>
          </div>
          <div className="fp-field">
            <label>Mișcare</label>
            <select className="fp-select" value={motion} onChange={(e) => setMotion(e.target.value as MotionLevel)}>
              {(Object.keys(MOTION_LABEL) as MotionLevel[]).map((k) => (
                <option key={k} value={k}>{MOTION_LABEL[k]}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="fp-note">
          Mișcarea controlează cât de des face corpul câte o acțiune mică (respirație, privit în altă parte, gest, schimbat greutatea).
          „Maxim realism” adaugă descrierea pielii (pori, roșeață, puf fin, ton neuniform) și, la OmniFlash, interzice pielea lucioasă.
        </p>
      </div>

      <div className="fp-card">
        <div className="fp-eyebrow">Avatar și referințe</div>
        <div className="fp-row">
          <div className="fp-field">
            <label>Avatar</label>
            <select className="fp-select" value={avatar.gender} onChange={(e) => setAvatar((a) => ({ ...a, gender: e.target.value as Avatar["gender"] }))}>
              <option value="woman">Femeie</option>
              <option value="man">Bărbat</option>
            </select>
          </div>
          <div className="fp-field">
            <label>Vârsta avatarului</label>
            <select className="fp-select" value={avatar.age} onChange={(e) => setAvatar((a) => ({ ...a, age: e.target.value as Avatar["age"] }))}>
              <option value="young">Tânăr</option>
              <option value="older">În vârstă</option>
            </select>
          </div>
          <label className="fp-check">
            <input type="checkbox" checked={refOpts.location} onChange={(e) => setRefOpts((r) => ({ ...r, location: e.target.checked }))} />
            Referință de locație
          </label>
          <label className="fp-check">
            <input type="checkbox" checked={refOpts.other} onChange={(e) => setRefOpts((r) => ({ ...r, other: e.target.checked }))} />
            Al doilea personaj
          </label>
        </div>
        {!refOpts.location && (
          <div className="fp-field" style={{ marginTop: 10 }}>
            <label>Locația (descriere scurtă, doar dacă n-ai poză de referință)</label>
            <input className="fp-input" value={location} onChange={(e) => onLocation(e.target.value)} placeholder="ex: bucătărie de casă la țară, lumină de zi de la fereastră" />
          </div>
        )}
        <p className="fp-note">
          Încarci în generator, în ordine: avatarul primul, apoi produsul (doar în clipurile unde apare), apoi locația și al doilea personaj.
          Avatarul și produsul <b>nu sunt descrise în prompt</b>, vin exact din pozele de referință, deci fiecare poză trebuie să arate exact ce
          vrei pe ecran, inclusiv ținuta. Nu pune în scenă obiecte care aduc un telefon în cadru (încărcător, suport).
        </p>
      </div>

      <div className="fp-card">
        <div className="fp-eyebrow">Scriptul, pe cele 4 momente ale reclamei</div>
        <p className="fp-note" style={{ marginTop: 6 }}>
          Replicile se așază automat pe timeline, cu momentul de start calculat din numărul de cuvinte (~2 cuvinte pe secundă).
        </p>
        {UGC_BEATS.map((beat, b) => {
          const lineList = lines[b].split("\n").map((l) => l.trim()).filter(Boolean);
          const words = wordCount(lines[b]);
          return (
            <div className="fp-field" style={{ marginTop: 14 }} key={beat.name}>
              <label>
                {b + 1}. {beat.name}: {beat.hint}
              </label>
              <textarea
                className="fp-textarea"
                value={lines[b]}
                onChange={(e) => setLines((prev) => prev.map((t, i) => (i === b ? e.target.value : t)))}
                placeholder="Replicile, câte una pe rând, în română, cu diacritice"
              />
              <div className="fp-counter">{lineList.length} replici · {words} cuvinte · ~{(words / 2).toFixed(1)} s de vorbit</div>
              <div className="fp-out">
                <button className="fp-mini" onClick={() => setIdeasOpen(ideasOpen === b ? null : b)}>
                  <Lightbulb className="w-3 h-3" /> {b === 0 ? "Hook-uri" : "Idei de replici"}
                </button>
              </div>
              {ideasOpen === b && b === 0 && (
                <div>
                  {HOOKS.map((group) => (
                    <div key={group.type} style={{ marginTop: 8 }}>
                      <p className="fp-note">{group.type}</p>
                      <div className="fp-ideas">
                        {group.hooks.map((hook) => (
                          <button
                            key={hook}
                            className="fp-idea"
                            onClick={() => setLines((prev) => prev.map((t, i) => (i === 0 ? (t.trim() ? `${fill(hook, problem, product)}\n${t.trim()}` : fill(hook, problem, product)) : t)))}
                          >
                            {fill(hook, problem, product)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {ideasOpen === b && b !== 0 && (
                <div className="fp-ideas">
                  {IDEAS4[b].map((idea) => (
                    <button
                      key={idea}
                      className="fp-idea"
                      onClick={() => setLines((prev) => prev.map((t, i) => (i === b ? (t.trim() ? `${t.trim()}\n${fill(idea, problem, product)}` : fill(idea, problem, product)) : t)))}
                    >
                      {fill(idea, problem, product)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {result.clips.map((clip, i) => (
        <article className="fp-card" key={clip.index}>
          <div className="fp-card-head">
            <div>
              <div className="fp-num">Clipul {i + 1} din {result.clips.length} · {clip.seconds} secunde</div>
              <div className="fp-title">{clip.beats.map((b) => UGC_BEATS[b].name).join(" + ")}</div>
            </div>
          </div>
          <div className={`fp-counter ${clip.warnings.length ? "bad" : ""}`}>
            Replici: ~{clip.speechNeeded.toFixed(1)} s din {clip.seconds} s
          </div>
          {clip.warnings.map((w) => (
            <div className="fp-counter bad" key={w}>⚠ {w}</div>
          ))}
          <div className="fp-note">
            {clip.settings.map((s) => (
              <div key={s}>• {s}</div>
            ))}
          </div>
          <div className="fp-out">
            <button className="fp-mini prompt" onClick={() => copy(JSON.stringify(clip.json, null, 2), `JSON copiat: clipul ${i + 1}`)}>
              <Copy className="w-3 h-3" /> Copiază JSON
            </button>
            <button className="fp-mini" onClick={() => copy(clip.prompt, `Prompt copiat: clipul ${i + 1}`)}>
              <Copy className="w-3 h-3" /> Copiază prompt
            </button>
            {clip.negative && (
              <button className="fp-mini" onClick={() => copy(clip.negative, `Negative copiat: clipul ${i + 1}`)}>
                <Copy className="w-3 h-3" /> Copiază negative
              </button>
            )}
          </div>
          <details className="fp-details">
            <summary>Vezi promptul ({clip.prompt.length} caractere)</summary>
            <pre className="fp-pre">{clip.prompt}{clip.negative ? `\n\nNEGATIVE: ${clip.negative}` : ""}</pre>
          </details>
          <details className="fp-details">
            <summary>Ce verifici după generare</summary>
            <div className="fp-note">
              {clip.qc.map((q) => (
                <div key={q}>☐ {q}</div>
              ))}
            </div>
          </details>
        </article>
      ))}

      <div className="fp-actions">
        <button className="fp-btn primary" onClick={copyAll}>
          <Copy className="w-4 h-4" /> Copiază toate prompturile
        </button>
      </div>
      <p className="fp-note">
        Sunt ciorne de testat, nu rezultate garantate. La mai multe clipuri verifică același avatar, aceeași voce și produsul neschimbat;
        tăieturile dintre clipuri se văd, e normal pentru UGC. Schimbă câte o singură variabilă pe fiecare reîncercare.
        {model === "magi2" ? " La MAGI-2 încearcă și cu prompt enhancement oprit, apoi pornit, cu același seed." : ""}
      </p>
    </>
  );
}
