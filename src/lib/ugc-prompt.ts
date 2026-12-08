// "Mega realistic" UGC prompt engine of the Format Video tool (superadmin).
//
// It sits on top of format-video-prompt.ts: resolveSetup() settles the combination (who is in the scene, where, how the camera
// is held) and this module turns it into prompts for one model at a time:
//  - OmniFlash (Google Flow): up to 15 s per clip, so the ad is cut in 2 (or 3) clips; negatives go in a separate field
//  - MAGI-2: one clip of 20-30 s; there is no negative field, so every "avoid" becomes a visible target state in the prompt
// The ad is told in four beats (pain, recognition, the solution appears, product + CTA); the beats are laid over the clips by
// weight, the spoken lines are timed from their word count, and every beat gets a few small body actions (motion realism).
// Light, skin and motion are options, and the filming mode can be forced (selfie, close vlog, static, handheld, follow, hands).

import { AMBIENT, FILMING_TRAITS, FORMAT_TRAITS, pronouns, resolveSetup, sceneOf, wordCount } from "./format-video-prompt";
import type { Avatar, Ctx, RefOptions, Setup } from "./format-video-prompt";

export type UgcModel = "omniflash" | "magi2";
export type UgcCam = "SELFIE" | "CLOSE" | "STATIC" | "HANDHELD" | "FOLLOW" | "HANDS" | "TRIPOD" | "NONE";
export type LightKey = "auto" | "window" | "overcast" | "lamp" | "ceiling" | "outdoor" | "car" | "blitz";
export type SkinLevel = "standard" | "max";
export type MotionLevel = "calm" | "natural" | "lively";

export interface UgcOptions {
  model: UgcModel;
  clips: 1 | 2 | 3;
  seconds: number; // per clip
  camera: "auto" | Exclude<UgcCam, "NONE" | "TRIPOD">;
  light: LightKey;
  skin: SkinLevel;
  motion: MotionLevel;
}

// One list of lines (and one optional question) per beat
export interface UgcScript {
  lines: string[][];
  questions: string[];
}

// The four beats follow AIDA (Atenție, Interes, Dorință, Acțiune); the beat index drives the video logic (product, hands, body actions)
export const UGC_BEATS = [
  { name: "Atenție", hint: "Primele 2 secunde: un hook care oprește scroll-ul. Alege unul din șabloane.", weight: 0.22 },
  { name: "Interes", hint: "„Ți se întâmplă și ție.” Omul se recunoaște și vrea să afle mai departe.", weight: 0.26 },
  { name: "Dorință", hint: "Apare soluția, produsul intră în mână și se vede ce se schimbă.", weight: 0.32 },
  { name: "Acțiune", hint: "Produsul în mână, apoi o singură frază de final.", weight: 0.2 },
] as const;

// Which beats go in which clip
const LAYOUT: Record<1 | 2 | 3, number[][]> = {
  1: [[0, 1, 2, 3]],
  2: [[0, 1], [2, 3]],
  3: [[0], [1, 2], [3]],
};

// Speech timing (Romanian, unhurried): words per second, pause between lines, start of the first line, room kept at the end
export const WORDS_PER_SECOND = 2.0;
const GAP = 0.7;
const FIRST_START = 0.5;
const END_MARGIN = 1.0;

export const CAM_LABEL: Record<UgcCam, string> = {
  SELFIE: "selfie la braț (cameră frontală)",
  CLOSE: "selfie apropiat, stil vlog",
  STATIC: "cameră statică, fixă",
  HANDHELD: "cameră în mână, ținută de un prieten",
  FOLLOW: "merge și vorbește, camera o urmărește",
  HANDS: "POV mâini (se văd doar mâinile)",
  TRIPOD: "trepied (cameră pro)",
  NONE: "fără cameră (prompt simplu)",
};

export const LIGHT_LABEL: Record<LightKey, string> = {
  auto: "Automat (după loc)",
  window: "Lumină de zi din fereastră",
  overcast: "Zi înnorată, lumină difuză",
  lamp: "Lampă caldă, seara",
  ceiling: "Lumină de tavan, plată",
  outdoor: "Afară, umbră ușoară",
  car: "Lumina zilei prin geamurile mașinii",
  blitz: "Blitz, noaptea",
};

const LIGHT_TEXT: Record<Exclude<LightKey, "auto">, string> = {
  window: "soft daylight from the window beside {o}; the side of {p} face toward the window is brighter, soft shadows fall to the other side and across the surface in front of {o}",
  overcast: "even overcast daylight from a large window, low contrast, soft shadows without hard edges, no bright highlights on the skin",
  lamp: "warm light from a small lamp beside {o}, a warm glow on one side of {p} face, the rest of the room slightly darker but readable",
  ceiling: "plain ceiling light of the room, slightly flat and neutral, soft shadows under the chin and nose",
  outdoor: "open daylight outdoors in light shade, even light on the face, soft ground shadows",
  car: "daylight through the car windows, brighter on the windshield side, soft reflections on the skin, the same level of light throughout",
  blitz: "the phone's LED flash is on for the whole video: hard on-axis white light, sharp-edged shadows right behind {o}, small hotspots on forehead and nose, quick falloff so the background stays dim but readable",
};

const MAGI_SIZE = "1080 x 1920";

function speechSeconds(text: string): number {
  return Math.max(1.0, wordCount(text) / WORDS_PER_SECOND);
}

function fmt(t: number): string {
  const total = Math.max(0, t);
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
}

function slug(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

function cap(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

interface SpeechEvent {
  who: "q" | "a";
  text: string;
  beat: number;
  start: number;
  end: number;
}

export interface UgcClip {
  index: number;
  seconds: number;
  beats: number[];
  prompt: string;
  negative: string; // empty for MAGI-2 (it has no negative field)
  json: Record<string, unknown>;
  settings: string[];
  warnings: string[];
  speechNeeded: number; // seconds the lines need, margin included
  qc: string[];
}

export interface UgcResult {
  mode: UgcCam;
  modeLabel: string;
  notes: string[];
  clips: UgcClip[];
}

interface Phase {
  productVisible: boolean;
  onSurface: boolean; // sits on a surface from the first frame (picked up in the solution beat) instead of being held
}

export function buildUgc(
  setup: Setup,
  avatar: Avatar,
  refOpts: RefOptions,
  ctx: Ctx,
  script: UgcScript,
  options: UgcOptions,
): UgcResult {
  const r = resolveSetup(setup, avatar, ctx);
  const f = FORMAT_TRAITS[r.format] ?? FORMAT_TRAITS["Vorbit direct la cameră"];
  const trait = FILMING_TRAITS[r.filming];
  const p = pronouns(avatar);
  const magi = options.model === "magi2";
  const notes = [...r.notes];

  // ---- Filming mode -------------------------------------------------------
  let mode: UgcCam =
    r.mode === "NONE" ? "NONE" : r.mode === "TRIPOD" ? "TRIPOD" : r.mode === "SELFIE" ? "SELFIE" : r.mode === "PROPPED" ? "STATIC" : "HANDHELD";
  if (mode !== "NONE" && mode !== "TRIPOD" && options.camera !== "auto" && options.camera !== mode) {
    let want: Exclude<UgcCam, "NONE" | "TRIPOD"> = options.camera;
    const someoneElse = r.cast === "interviewed" || r.cast === "pair" || r.cast === "voiceover";
    if ((want === "SELFIE" || want === "CLOSE") && (someoneElse || avatar.age === "older")) {
      notes.push(avatar.age === "older" && !someoneElse ? "Avatarele în vârstă nu filmează selfie, deci modul ales a devenit „cameră în mână”." : "La acest format altcineva ține camera, deci modul ales a devenit „cameră în mână”.");
      want = "HANDHELD";
    }
    if (want === "FOLLOW" && trait.kind === "car") {
      notes.push("În mașină nu se merge, deci „merge și vorbește” a devenit „cameră statică”.");
      want = "STATIC";
    }
    if (want === "HANDS" && (r.cast === "interviewed" || r.cast === "pair")) {
      notes.push("La un format cu două persoane nu se poate POV mâini, deci modul ales a devenit „cameră în mână”.");
      want = "HANDHELD";
    }
    mode = want;
  } else if (mode === "TRIPOD" && options.camera !== "auto") {
    notes.push("Cu „Cameră pro / studio” clipul e pe trepied, deci modul de filmare ales nu se aplică.");
  }

  const faceless = r.cast === "faceless";
  const talksToLens = r.cast !== "voiceover" && !faceless && mode !== "HANDS";
  const outdoors = r.placeClass === "street" || r.placeClass === "outdoor";
  const askerOnScreen = r.asker === "onscreen";
  const phoneMode = mode !== "NONE" && mode !== "TRIPOD";
  const seconds = options.seconds;

  // ---- Per-beat text ------------------------------------------------------
  const problem = ctx.problem.trim() || "[PROBLEMA CLIENTULUI]";
  const product = ctx.product.trim() || "[PRODUS]";
  const placeholderLine = "[REPLICA]";
  const lineSets = UGC_BEATS.map((_, b) => {
    const l = (script.lines[b] ?? []).map((x) => x.trim()).filter(Boolean);
    return l;
  });
  const questions = UGC_BEATS.map((_, b) => (r.asksQuestion ? (script.questions[b] ?? "").trim() : ""));
  if (r.asksQuestion && !questions[0]) questions[0] = "[ÎNTREBAREA]";

  const layout = LAYOUT[options.clips];
  const clips: UgcClip[] = layout.map((beats, ci) => {
    const warnings: string[] = [];
    const first = ci === 0;
    const last = ci === layout.length - 1;
    const wTotal = beats.reduce((s, b) => s + UGC_BEATS[b].weight, 0);

    // Beat windows
    const windows: { beat: number; start: number; end: number }[] = [];
    let cursorT = 0;
    for (const b of beats) {
      const len = (seconds * UGC_BEATS[b].weight) / wTotal;
      windows.push({ beat: b, start: cursorT, end: cursorT + len });
      cursorT += len;
    }

    // Product phases: absent until the solution beat; visible from the first frame of the clip that contains it
    const hasSolution = beats.includes(2);
    const hasCta = beats.includes(3);
    const hasProduct = hasSolution || hasCta;
    const startsAtCta = beats[0] === 3;
    const phase: Phase = {
      productVisible: hasProduct,
      onSurface: hasSolution && !outdoors,
    };
    const productHeldAtStart = hasProduct && (startsAtCta || (hasSolution && outdoors));

    // References, face first. The avatar and the product are never described, only their role
    const refs: { file: string; use: string; line: string }[] = [];
    const slotOf: Record<string, number> = {};
    const addRef = (key: string, file: string, use: string, line: (n: number) => string) => {
      slotOf[key] = refs.length + 1;
      refs.push({ file, use, line: line(refs.length + 1) });
    };
    if (!faceless) {
      if (mode === "HANDS") {
        addRef("avatar", "[AVATAR]", "hands, skin tone and sleeves: ALWAYS FIRST", (n) =>
          magi
            ? `Image ${n} is the ${p.noun}: only ${p.p} hands, forearms and clothing are ever visible; keep them exactly as in Image ${n}.`
            : `Image ${n}: the ${p.noun}, only ${p.p} hands, forearms and clothing are ever visible, reproduce them exactly as shown.`);
      } else {
        addRef("avatar", "[AVATAR]", "character identity: ALWAYS FIRST", (n) =>
          magi
            ? `Image ${n} is the ${p.noun}: keep ${p.p} face, hair, glasses, jewelry and outfit exactly as in Image ${n}, strictly consistent in every frame, also when ${p.s} turns ${p.p} head.`
            : `Image ${n}: the ${p.noun}, reproduce ${p.o} exactly as shown: face, hair, glasses, jewelry and outfit.`);
      }
    }
    if (hasProduct) {
      addRef("product", "[PRODUS]", "the product", (n) =>
        magi
          ? `Image ${n} is the product: keep its shape, proportions, colors and label exactly as in Image ${n}. Only the product comes from Image ${n}; the room and the light come from this text.`
          : `Image ${n}: the product, reproduce it exactly as shown.`);
    }
    if (refOpts.location) {
      addRef("location", "[LOCAȚIE]", "the location", (n) =>
        magi ? `Image ${n} is the location: keep the room and its objects as in Image ${n}.` : `Image ${n}: the location, reproduce the setting as shown.`);
    }
    if (refOpts.other) {
      addRef("other", "[ALT PERSONAJ]", "second person", (n) =>
        magi ? `Image ${n} is the second person: keep them exactly as in Image ${n}.` : `Image ${n}: the second person, reproduce them exactly as shown.`);
    }

    const avatarRef = faceless ? "the narrator" : `the ${p.noun} from image ${slotOf.avatar}`;
    const productRef = hasProduct ? `the product from image ${slotOf.product}` : "";
    const second = refOpts.other ? `the second person from image ${slotOf.other}` : "the second person";
    const secondWord = askerOnScreen ? "the host" : second;
    const freeHand = mode === "SELFIE" || mode === "CLOSE" ? "free hand" : "right hand";
    const selfMic = r.mic === "self";
    const productHand = selfMic ? `${p.p} right hand` : `${p.p} ${freeHand}`;
    const lookAt = talksToLens ? "the lens" : "what " + p.s + " is doing";
    const toward = talksToLens ? "to the lens" : "to what " + p.s + " was doing";

    // ---- Speech events, timed from the word count ---------------------------
    const events: SpeechEvent[] = [];
    let cursor = 0;
    windows.forEach((w, wi) => {
      const hookDelay = first && wi === 0 && setup.editing === "Hook vizual de 3 secunde" ? 2.0 : FIRST_START;
      cursor = Math.max(cursor, w.start + (wi === 0 ? hookDelay : 0.2));
      const items: { who: "q" | "a"; text: string }[] = [];
      if (questions[w.beat] && r.asksQuestion) items.push({ who: "q", text: questions[w.beat] });
      const lines = lineSets[w.beat];
      (lines.length > 0 ? lines : [placeholderLine]).forEach((text) => items.push({ who: "a", text }));
      for (const it of items) {
        const dur = speechSeconds(it.text);
        events.push({ who: it.who, text: it.text, beat: w.beat, start: cursor, end: cursor + dur });
        cursor += dur + GAP;
      }
    });
    const lastEnd = events.length ? events[events.length - 1].end : 0;
    const speechNeeded = lastEnd + END_MARGIN;
    if (speechNeeded > seconds + 0.05) {
      warnings.push(`Replicile au nevoie de ~${speechNeeded.toFixed(1)} s, iar clipul are ${seconds} s. Scurtează replicile sau mărește durata.`);
    }
    if (mode === "SELFIE" || mode === "CLOSE") {
      const spokenCount = events.filter((e) => e.who === "a").length;
      if (spokenCount > 4) warnings.push("În modul selfie, peste 4 replici într-un clip ies înghesuite. Împarte pe mai multe clipuri.");
    }

    // ---- Body actions per beat (motion realism) ----------------------------
    const stepLen = { calm: 4.2, natural: 3.2, lively: 2.6 }[options.motion];
    const partner = !r.secondPerson ? "" : askerOnScreen
      ? `${cap(secondWord)} listens, small nods.`
      : `${cap(secondWord)} reacts silently with a small nod or a look, never speaking.`;
    const askLead = (b: number): string => {
      if (!questions[b] || !r.asksQuestion) return "";
      return askerOnScreen
        ? `${cap(secondWord)} asks the question${r.mic === "desk" ? " across the table" : ""}.`
        : `The interviewer's off-screen voice asks the question${r.mic === "interviewer-hand" ? " while the microphone moves toward " + p.o : ""}.`;
    };

    const bank = (b: number): string[] => {
      // POV hands: only hands, forearms and the product are in the picture
      if (mode === "HANDS") {
        if (b === 0) {
          return [
            `${cap(p.p)} hands are already in the middle of an everyday moment of the problem (${problem}), the voice starts at about half a second`,
            `${p.P} fingers pause, then pinch and smooth the spot where the problem shows`,
            `${p.P} free hand rests and drums its fingers lightly while ${p.p} breathing moves the frame`,
            `${p.P} hands drop a little, a small tired shift of the grip`,
          ];
        }
        if (b === 1) {
          return [
            `${cap(p.p)} hands pause on the problem, the thumb brushing over it`,
            `${p.P} hands open slightly in a small "yes, that one" gesture`,
            `${p.P} hands settle calmly`,
            `a short pause, the grip loosens`,
          ];
        }
        if (b === 2) {
          return [
            `${cap(p.p)} free hand reaches toward ${productRef || "the product"} on the nearest surface`,
            `${p.P} fingers close around ${productRef || "the product"} before it moves, then lift it into the frame`,
            `${p.P} hand turns it slowly, the label angled away and partly covered by ${p.p} fingers`,
            `${p.P} hand holds it steady for a moment`,
          ];
        }
        return [
          `${cap(p.p)} hand brings ${productRef || "the product"} a little closer to the camera and back`,
          `${p.P} other hand makes a small downward gesture, as if toward where to order`,
          `${p.P} hand turns the product once more`,
          `${p.P} hand lowers the product and moves away from the frame`,
        ];
      }
      if (b === 0 && mode === "FOLLOW") {
        return [
          talksToLens
            ? `${cap(avatarRef)} is already walking and talking mid-sentence about the problem (${problem}), tired and a little annoyed`
            : `${cap(avatarRef)} is already walking through an everyday moment of the problem (${problem}), lips closed`,
          `a small head shake while walking, ${p.p} ${freeHand} gestures as if describing the problem`,
          `${p.s} slows down, looks away for a moment, then comes back ${toward}`,
          `${p.s} comes to a stop, shoulders dropping slightly, and turns toward the camera`,
        ];
      }
      if (b === 0) {
        return [
          questions[0] && r.asksQuestion
            ? `${cap(avatarRef)} listens, already inside the problem (${problem}), tired and a little annoyed, mouth just starting to open`
            : talksToLens
              ? `${cap(avatarRef)} is already inside the problem (${problem}), speaking mid-sentence, tired and a little annoyed`
              : `${cap(avatarRef)} is already inside an everyday moment of the problem (${problem}), lips closed`,
          `a small head shake and a short exasperated exhale, ${p.p} ${freeHand} gestures as if describing the problem`,
          `${p.s} looks away for a moment, then comes back ${toward}`,
          `${p.s} shifts weight to the other leg, shoulders dropping slightly`,
        ];
      }
      if (b === 1) {
        return [
          `${cap(avatarRef)} looks at ${lookAt}, eyebrows lift in recognition, a small nod`,
          `${p.s} nods slowly, a knowing half-smile`,
          `${p.s} leans slightly toward the camera, voice dropping a little as if sharing something`,
          `a short relieved exhale, ${p.p} shoulders loosen`,
        ];
      }
      if (b === 2) {
        return phase.onSurface && !productHeldAtStart
          ? [
              `${cap(p.s)} glances at ${productRef} sitting on the nearest surface, a light smile`,
              `${p.p} fingers close around ${productRef} before it moves, then ${p.s} picks it up with ${p.p} ${freeHand}`,
              `${p.s} holds it loosely at chest height, slightly tilted, the label angled away and partly covered by ${p.p} fingers`,
              `${p.s} looks at ${lookAt} again with a small nod`,
            ]
          : [
              `${cap(p.s)} glances down at ${productRef} in ${productHand}`,
              `${p.s} lifts it a little higher, slightly tilted`,
              `${p.s} holds it loosely at chest height, the label angled away and partly covered by ${p.p} fingers`,
              `${p.s} looks at ${lookAt} again with a small nod`,
            ];
      }
      return [
        `${cap(p.s)} turns ${productRef} slightly toward the lens and back, a small natural gesture`,
        `${p.s} holds the product a little closer to the lens, a small warm smile`,
        `a small warm smile and a nod`,
        `${p.s} lowers the product and glances away`,
      ];
    };

    const steps: string[] = [];
    windows.forEach((w, wi) => {
      const len = w.end - w.start;
      // The solution beat needs at least two steps so the product is picked up, not only looked at
      const n = Math.max(w.beat === 2 ? 2 : 1, Math.min(4, Math.round(len / stepLen)));
      const actions = bank(w.beat);
      for (let i = 0; i < n; i++) {
        const t0 = w.start + (len * i) / n;
        const t1 = w.start + (len * (i + 1)) / n;
        const idx = w.beat === 2 ? i : n === 1 ? 0 : Math.round((i * (actions.length - 1)) / (n - 1));
        let text = actions[idx];
        const isClipEnd = wi === windows.length - 1 && i === n - 1;
        if (i === 0) {
          const lead = askLead(w.beat);
          if (lead) text = `${lead} ${cap(text)}`;
        }
        if (w.beat === 0 && wi === 0 && i === 0 && talksToLens && first && !(questions[0] && r.asksQuestion)) text = `The video starts mid-sentence: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
        if (partner && i === 0) text = `${text}. ${partner}`;
        const spokenHere = events
          .filter((e) => e.start >= t0 && e.start < t1)
          .map((e) => `${e.who === "q" ? "the question (line" : "line"} ${events.indexOf(e) + 1}${e.who === "q" ? ")" : ""} starts at ${fmt(e.start)}`);
        let line = `[${fmt(t0)}-${fmt(t1)}] ${cap(text.replace(/\.$/, ""))}.`;
        if (spokenHere.length) line += ` ${cap(spokenHere.join("; "))}.`;
        if (isClipEnd) line += last ? " The clip ends abruptly in the middle of a movement." : " The clip ends mid-movement.";
        steps.push(line);
      }
    });

    // ---- Blocks -------------------------------------------------------------
    const lightKey: Exclude<LightKey, "auto"> =
      options.light !== "auto"
        ? options.light
        : r.placeClass === "car" ? "car" : outdoors ? "outdoor" : "window";
    const lightText = LIGHT_TEXT[lightKey].replace(/\{o\}/g, p.o).replace(/\{p\}/g, p.p);

    const scene = refOpts.location
      ? `the location from image ${slotOf.location}`
      : sceneOf(r.format, r.filming, ctx.location) || "an ordinary everyday place";
    const ambient = AMBIENT[r.placeClass];
    const hasQuestion = r.asksQuestion && questions.some(Boolean);

    const look = mode === "TRIPOD"
      ? `Clean vertical video, 9:16, ${seconds} seconds, one continuous take, filmed on a professional camera on a tripod. One constant soft light source, the light never changes. Natural colors, natural skin, a live feel and not a polished commercial.`
      : `Raw vertical phone video, 9:16, ${seconds} seconds, one continuous take with zero cuts, filmed on ${mode === "SELFIE" || mode === "CLOSE" ? "an older iPhone front camera" : "a recent iPhone rear camera"}. Straight-from-phone colors with no grade, auto-exposure, light compression, faint digital noise in the shadows, wide-angle phone lens perspective, most of the background in focus. It looks like an ordinary person's clip posted to TikTok, not an advertisement.`;

    const audioOn = hasQuestion ? `${ambient}, ${p.p} voice and the questioner's voice` : talksToLens ? `${ambient} and ${p.p} voice` : `${ambient} and ${p.p} voice-over`;

    const micLine = ({
      "interviewer-hand": `A hand of the unseen interviewer holds a handheld microphone toward ${p.o}, entering the frame from the lower edge. Only the hand and the microphone are ever visible, the interviewer is never seen.`,
      desk: "Two table microphones on small stands sit between them, fixed in place.",
      self: `${cap(p.s)} holds a handheld microphone in ${p.p} left hand near ${p.p} chin and speaks toward it naturally, ${p.p} ${freeHand} stays free.`,
    } as Record<string, string>)[r.mic ?? ""] ?? "";

    // Camera
    const filmer = r.cast === "interviewed" && r.asker === "offscreen"
      ? "Filmed by a friend about one meter away, camera at chest height, reframing a beat late. The interviewer stands next to the friend, just out of frame. Handheld, never smooth. Nobody who is filming or interviewing is ever seen."
      : "Filmed by a friend about one meter away, camera at chest height, reframing a beat late. The frame breathes and drifts a few centimeters, the horizon slightly tilted, small shakes with each step of the person filming. Handheld, never smooth. The person filming is never seen.";
    const cameraBlock = ({
      SELFIE: `${cap(p.s)} films ${p.r} with the front camera held at arm's length slightly above eye level, elbow bent. ${p.P} elbow keeps bending and straightening, ${p.p} wrist rotates and the frame swings, small overshoot when ${p.s} stops, then corrects. Handheld, never smooth. Horizon tilted a few degrees and wobbling, autofocus hunts for a moment when the product comes close to the lens.`,
      CLOSE: `CLOSE SELFIE VLOG: ${p.s} films ${p.r} with the front camera held very close, about 30 to 40 centimeters from ${p.p} face. The face fills most of the frame, the top of the head is cut off by the top edge, only the neck and shoulders below. The filming arm is out of frame and never visible. The camera is slightly below and to one side of the face, so the view looks a little up at ${p.o} from a three-quarter angle, never straight-on, with the horizon tilted a few degrees and the ceiling visible above the head. Wide-angle front lens with slight distortion near the edges. The framing moves only with ${p.p} hand and body: the face drifts from one side of the frame to the other as ${p.s} talks, and the framing corrects a beat late. The product, when shown, comes close to the lens in one corner of the frame and is lowered again.`,
      STATIC: `The picture comes from a fixed camera position about 70 cm in front of ${p.o}, slightly below eye level and tilted a few degrees. The camera itself is never part of the scene: the table and shelves hold only the objects named in the scene map, with no phone, stand, tripod, cable or recording screen anywhere in the picture. ${r.secondPerson ? "Both people are" : `Both of ${p.p} hands are`} free. The frame shivers slightly when ${p.s} touches the table, and the exposure adjusts a little when ${p.s} leans toward the light. A faint hand-placed tilt, never a smooth glide.`,
      HANDHELD: filmer,
      FOLLOW: `The camera travels alongside ${p.o} at ${p.p} pace, about 1.5 meters away and slightly in front, bobbing with every step, swaying left and right, slightly tilted, reframing a beat late when ${p.s} changes pace. ${cap(p.s)} walks only a short stretch of about five meters, slows down and stops at the end of it, and keeps talking in place; the destination ahead is visible from the first frame. Nobody holding the camera is ever seen.`,
      HANDS: `HANDS POV: the camera is ${p.p} own point of view looking down at ${p.p} hands, held at chest height by one hand while the other hand handles the product. ${cap(p.p)} face is never in the frame. The frame bobs with ${p.p} breathing, tilts when ${p.s} turns the product, and autofocus hunts briefly when the product comes close.`,
      TRIPOD: `Locked-off tripod shot at eye level, ${r.secondPerson ? "both people" : p.s} framed from the chest up, steady frame, a very slight settle in the first second, no push-ins and no glides.`,
      NONE: "",
    } as Record<UgcCam, string>)[mode];

    // Body and motion realism
    const motionLevel = {
      calm: "calm and unhurried",
      natural: "natural and relaxed",
      lively: "lively, always doing something small with the body",
    }[options.motion];
    const motionBlock = [
      `${cap(p.s)} is ${motionLevel}: breathing is visible in ${p.p} shoulders and upper chest, ${p.s} blinks every few seconds, makes small natural head movements and shifts weight from one foot to the other. Clothing and hair move with the body and settle after each turn.`,
      `${cap(p.s)} is never completely still, not even while listening or pausing.`,
      mode === "HANDS" ? "" : `${cap(p.p)} free hand always has a job: a small gesture, touching ${p.p} hair or sleeve, or handling the product.`,
      "Natural real-time body motion, nothing slowed down, no choreography.",
    ].filter(Boolean).join(" ");

    // Skin
    const skinLine = faceless || mode === "HANDS"
      ? "Real skin on the hands with visible creases, natural nails and small imperfections."
      : options.skin === "max"
        ? `Natural matte skin with visible pores, faint redness around the nose and cheeks, fine peach fuzz catching the light and slightly uneven tone; natural shine only on the nose and forehead. No retouching and no makeup filter; skin and age read exactly as in image ${slotOf.avatar}.`
        : `Real skin with visible pores and small natural imperfections; age reads exactly as in image ${slotOf.avatar}.`;
    const showSkin = magi || options.skin === "max";

    // Creator state per clip
    const startBeat = beats[0];
    const expression = [
      `${cap(p.s)} is tired and a little annoyed, caught in the middle of the problem. Casual unposed posture, weight on one leg, messy human movement.`,
      `${cap(p.s)} looks at ${lookAt}, recognition then relief on ${p.p} face, a small natural smile. Casual unposed posture.`,
      `${cap(p.s)} is warm and relaxed, speaking plainly like to a neighbor, a small natural smile. Casual unposed posture.`,
      `${cap(p.s)} is warm and relaxed, speaking plainly like to a neighbor, a small natural smile. Casual unposed posture.`,
    ][startBeat];
    const handsExpression = `Only ${p.p} hands and forearms are visible. The hands move like a tired, then relieved person's would: natural grip, skin creases, natural nails, small unposed adjustments.`;
    const arc = mode === "HANDS" ? "" : beats.length > 1
      ? ` Over the clip the mood moves from ${startBeat === 0 ? "tired and annoyed" : "recognition"} to ${beats.includes(3) ? "warm and confident" : "recognition and relief"}.`
      : "";

    // Product
    const productBlock = !hasProduct
      ? (r.filming === "Cu obiect în mână" ? `No product in this clip: ${p.s} holds an ordinary everyday object such as a mug in one hand.` : "")
      : (phase.onSurface && !productHeldAtStart
          ? `${cap(productRef)} sits on the nearest surface, visible from the first frame, at its real size relative to ${p.p} hand. There is exactly one product in the whole video. ${p.P} hands touch it only in the solution beat.`
          : `${cap(productRef)} is in ${productHand} from the first frame, held loosely at chest height. ${selfMic ? "The microphone stays in the other hand." : `${p.P} other hand is empty.`} There is exactly one product in the whole video.`);

    // Background
    const secondAction = trait.kind === "walk" ? `walks next to ${avatarRef} at the same pace` : "stays in the same spot, doing one small continuous action";
    const bgLines: string[] = [];
    if (refOpts.other) bgLines.push(`The second person from image ${slotOf.other} ${secondAction}. Nobody is frozen, nobody steps between the camera and ${avatarRef}.`);
    else if (r.secondPerson) bgLines.push(`${cap(secondWord)} (plain everyday clothing, not described further) ${secondAction}. Nobody else is in the picture.`);
    if (outdoors) bgLines.push(`Real but unremarkable surroundings. A few passers-by far behind ${p.o}, out of focus, walk past without looking at the lens; nobody steps between the camera and ${avatarRef}.`);
    else if (!refOpts.other && !r.secondPerson) bgLines.push(`Lived-in but believable, not staged, with two or three everyday objects. No other people are in view${r.mic === "interviewer-hand" ? ", apart from the hand with the microphone" : ""}.`);

    const sceneMap = outdoors
      ? `Setting: ${scene}. The place stays the same for the whole video; only distant passers-by move, and nothing is added, removed or rearranged near ${avatarRef}.`
      : `Setting: ${scene}. These same people and objects stay in the same places for the whole video; nothing is added, removed or rearranged.${r.placeClass === "car" ? "" : " Doors stay closed."}`;

    // Physics
    const physics = `Solid objects stay solid: hands, product${r.mic ? ", microphones" : ""} and furniture keep their volume and touch at real contact points. ${hasProduct ? "The hand closes around the product before it moves." : ""}`.trim();

    // Audio
    const sfx = [
      "soft fabric rustle, small hand sounds",
      hasProduct ? "a light tap as the product is touched" : "",
      r.mic === "interviewer-hand" || r.mic === "self" ? "a faint touch sound as the microphone moves" : "",
    ].filter(Boolean).join(", ");
    const questionVoice = askerOnScreen ? `The host's voice, a different voice from ${p.pp},` : `The interviewer's off-screen voice, a different voice from ${p.pp},`;
    const voices = [
      `Voices: ${avatarRef} speaks in warm, casual, normal speaking volume, ${talksToLens ? "close to the phone microphone" : "heard from just behind the camera"}, slightly compressed phone-mic sound, natural breaths between phrases, no studio polish; the same voice in every clip of this ad.`,
      hasQuestion ? `The ${askerOnScreen ? "host" : "interviewer"} asks in a different voice, also the same in every clip.` : "",
      talksToLens ? "" : `${p.P} lips stay closed or out of view; the voice is heard over the scene.`,
      "One person speaks at a time.",
    ].filter(Boolean).join(" ");

    // Spoken lines
    const spokenLines = events.map((e, i) => {
      const t = `At ${fmt(e.start)} `;
      if (e.who === "q") return `${i + 1}. ${t}${questionVoice} asks in natural Romanian: "${e.text}"`;
      return talksToLens
        ? `${i + 1}. ${t}the ${p.noun} ${hasQuestion ? "answers" : "says to the camera"} in natural, casual Romanian: "${e.text}"`
        : `${i + 1}. ${t}the ${p.noun}'s calm voice, lips closed or out of view, says in natural Romanian: "${e.text}"`;
    }).join("\n");
    const lipSync = talksToLens ? "Clear natural lip sync and a small reaction (a smile or a nod) after each line. " : "";
    const spokenFoot = `${lipSync}The picture carries only the scene; all speech is heard as audio.`;

    // MAGI-2 states instead of negatives
    const stateLines: string[] = [
      "One continuous take. One fixed wide-angle focal length the whole time; any change in size comes only from the camera or the person physically moving.",
      "Plain clothing with zero prints; smooth, bare, unmarked skin on the arms, wrists and hands.",
      "The picture carries only the scene; all speech is heard as audio.",
      phoneMode ? "The filming device stays out of the picture: no phone, stand, cable or recording screen is visible." : "",
      mode === "SELFIE" || mode === "CLOSE" ? "The filming arm stays out of the frame." : "",
      hasProduct ? "There is exactly one product in the whole video; it keeps a fixed shape, size, color and markings, the label angled slightly away and partly covered by fingers." : "",
      avatar.age === "older" ? `Age reads exactly as in image ${slotOf.avatar}.` : "",
      "Normal speaking volume, close to the microphone.",
      mode === "TRIPOD" ? "" : mode === "STATIC" ? "Raw phone footage from a fixed viewpoint, straight-from-phone colors, nothing cinematic." : "Raw handheld phone look, straight-from-phone colors, nothing cinematic.",
    ].filter(Boolean);

    const topCheck = hasProduct
      ? "The product keeps one fixed shape, size, color and markings from the first to the last frame, and the hand closes around it before it moves."
      : `The same ${faceless ? "scene" : p.noun}, the same room and the same light in every frame.`;

    const briefLine = `${cap(avatarRef)} ${beats.map((b) => ["is caught in the problem", "recognizes it", "finds the solution", "shows the product and closes with one short line"][b]).join(", then ")}.`;

    const blocks: (string | false)[] = [
      `[FORMAT & LOOK]\nAUDIO ON: ${audioOn}, from the first frame to the last. ${look} Format: ${f.style}.`,
      `[REFERENCES]\n${refs.map((x) => x.line).join("\n")}`,
      magi && `[BRIEF]\n${briefLine}`,
      `[CREATOR]\n${mode === "HANDS" ? handsExpression : expression}${arc}${showSkin ? ` ${skinLine}` : ""}${faceless || mode === "HANDS" ? "" : ` ${p.P} face matches image ${slotOf.avatar} exactly in every frame.`}`,
      `[BODY & MOTION]\n${motionBlock}`,
      !!productBlock && `[PRODUCT]\n${productBlock}`,
      !!micLine && `[PROPS]\n${micLine}${trait.kind === "screen" ? " The screen in view never shows readable text." : ""}`,
      `[CAMERA]\n${cameraBlock} The lens never zooms.${mode === "TRIPOD" ? " The camera is never seen." : mode === "STATIC" ? "" : " The filming device is never seen."}`,
      `[SCENE MAP]\n${sceneMap}`,
      `[BACKGROUND]\n${bgLines.join(" ")}`,
      `[LIGHT]\nOne main light source: ${lightText}. The light stays constant from the first frame to the last, and every shadow agrees with that source.`,
      `[OBJECTS & PHYSICS]\n${physics}`,
      `[TIMELINE]\n${steps.join("\n")}`,
      `[AUDIO]\nAmbient noise: ${ambient}\nSFX: ${sfx}\n${voices}`,
      `[SPOKEN LINES]\n${spokenLines}\n${spokenFoot}`,
      magi && `[THROUGHOUT]\n${stateLines.join(" ")}`,
      magi && `[TOP CHECK]\n${topCheck}`,
    ];
    let prompt = blocks.filter(Boolean).join("\n\n");

    // Camera-free formats: one simple paragraph per beat instead of the phone blocks
    if (mode === "NONE") {
      const stage = refOpts.location ? `the location from image ${slotOf.location}` : ctx.location.trim() || f.stage || scene;
      const parts = windows.map((w) => {
        const text = faceless
          ? ["The scene opens right on the problem, shown as a clear visual metaphor.", "The scene shows the viewer recognising the problem.", "The solution enters the frame.", "The product from the reference image is shown clearly and used, then the closing line tells the viewer how to order."][w.beat]
          : [`${cap(avatarRef)} is already inside the problem (${problem}).`, `${cap(avatarRef)} shows recognition.`, `${cap(avatarRef)} reaches the solution, relief on ${p.p} face.`, `${cap(avatarRef)} uses the product from the reference image, clearly visible, then the closing line tells the viewer how to order.`][w.beat];
        return `[${fmt(w.start)}-${fmt(w.end)}] ${text}`;
      });
      prompt = [
        `Vertical 9:16 video, ${seconds} seconds. Style: ${f.style}.`,
        `Setting: ${stage}.`,
        `Topic: ${product}, which helps with ${problem}. Viewer: ${ctx.audience.trim() || "[PUBLIC]"}.`,
        refs.map((x) => x.line).join(" "),
        micLine,
        r.secondPerson && !faceless ? `${cap(secondWord)} is in the scene${refOpts.other ? "" : ", in plain everyday clothing"}${askerOnScreen ? ", asking the question" : ", reacting naturally"}.` : "",
        parts.join("\n"),
        `Voice: warm, normal speaking volume, unhurried, the same voice in every clip of this ad. Spoken lines in Romanian, plain everyday words:\n${spokenLines}`,
        `Ambient sound: ${ambient}.`,
        "Smooth natural motion, consistent look from the first frame to the last.",
        magi ? `Throughout: the picture carries only the scene and all speech is heard as audio; hands look natural; text on products is never rewritten.` : "",
      ].filter(Boolean).join("\n");
    }

    // ---- Negatives (OmniFlash) ----------------------------------------------
    const negParts = [
      "subtitles", "on-screen text", "watermark", "invented logo", "tattoos", "zoom", "jump cut",
      "cinematic look", "gimbal glide", "beauty filter", "plastic skin", "morphing",
    ];
    if (options.skin === "max") negParts.push("airbrushed skin", "glossy oily skin");
    if (phoneMode && trait.kind !== "screen") negParts.push("visible phone", "recording screen");
    if (hasProduct) negParts.push("second product", "duplicate product", "melting label", "garbled text on the label");
    if (mode === "SELFIE" || mode === "CLOSE") negParts.push("outstretched arm", "visible arm");
    if (mode === "HANDHELD") negParts.push("operator's hands or knees");
    if (mode === "FOLLOW") negParts.push("person in the foreground", "walking toward the camera");
    if (mode === "TRIPOD") negParts.push("handheld shake");
    if (r.mic) negParts.push("second microphone", "microphone melting into the hand");
    if (outdoors) negParts.push("people staring at the camera");
    if (avatar.age === "older") negParts.push("younger face");
    const negative = magi ? "" : (mode === "NONE" ? ["subtitles", "on-screen text", "watermark", "invented logo", "morphing", "garbled text", "distorted hands"] : negParts).slice(0, 20).join(", ");

    // ---- Settings, warnings, QC ---------------------------------------------
    if (magi && prompt.length > 15000) warnings.push(`Promptul are ${prompt.length} de caractere, peste limita de ~15.000 a MAGI-2.`);
    if (!magi && seconds > 15) warnings.push("OmniFlash generează maximum 15 secunde într-un clip.");
    if (/\bno music\b|\bsilent\b|\bmuted\b/i.test(prompt + " " + negative)) warnings.push("Promptul conține „no music”, „silent” sau „muted”, care pot scoate tot sunetul.");
    if (phase.productVisible && !refs.some((x) => x.file === "[PRODUS]")) warnings.push("Produsul apare în clip, dar nu are referință.");

    const settings = magi
      ? [`Model: MAGI-2 · mod cu imagini de referință (A)`, `Dimensiune: ${MAGI_SIZE} (9:16) · durată: ${seconds} s · audio: pornit`, `Seed fix cât timp compari variante · prompt enhancement: OFF la primul test, apoi ON cu același seed`, `Cost estimat: ~${(seconds * 0.08).toFixed(2)} $ la 0,08 $/s (preț declarat de vendor)`]
      : [`Model: Omni 1.2 Flash (Google Flow) · mod Ingredients`, `Format: 9:16 · rezoluție: 720p · durată: ${seconds} s · x1`, `Referințe în ordine: ${refs.map((x, i) => `${i + 1}. ${x.file}`).join(", ")}`, "Negative-ul se pune în câmpul separat"];

    const qc = [
      mode === "TRIPOD" ? "Cadru fix pe trepied, fără mișcare lină de dolly" : "Pare filmat cu telefonul: tremur ușor, fără zoom, fără mișcare lină de dolly",
      "Aceeași persoană ca în referință, cu piele cu pori, fără filtru și fără luciu de ceară",
      "Lumina rămâne aceeași, iar umbrele sunt coerente cu sursa",
      "Se vede respirația, pleoapele clipesc, capul se mișcă ușor: nimic nu e înghețat",
      hasProduct ? "Un singur produs, aceeași formă, eticheta nu se topește, mâna se închide pe el înainte să-l miște" : "Niciun produs în cadru în acest clip",
      "Mâini normale, fiecare cu o treabă",
      "Replicile exacte, buzele sincronizate, ultima replică se termină cu cel puțin 1 secundă înainte de final",
      ...(phoneMode ? ["Niciun telefon, trepied sau ecran de înregistrare nu apare în cadru"] : []),
      "Final în mișcare, nu înghețat",
    ];

    return {
      index: ci,
      seconds,
      beats,
      prompt,
      negative,
      settings,
      warnings,
      speechNeeded,
      qc,
      json: {
        project: "[BRAND]",
        asset_type: mode === "NONE" ? "video_ad_clip" : "video_ugc",
        episode_id: `${slug(product)}_${slug(r.format)}_clip${ci + 1}`,
        version: "2.0",
        clip: `${ci + 1}/${layout.length}`,
        beats: beats.map((b) => UGC_BEATS[b].name),
        target_model: magi ? "MAGI-2" : "Omniflash",
        duration_seconds: seconds,
        aspect_ratio: "9:16 vertical",
        camera_mode: mode,
        reference_upload_order: refs.map((x, i) => ({ slot: i + 1, file: x.file, use: x.use })),
        final_prompt: prompt,
        ...(magi ? {} : { negative_prompt: negative }),
        settings,
        qc_checklist: qc,
      },
    };
  });

  return { mode, modeLabel: CAM_LABEL[mode], notes, clips };
}
