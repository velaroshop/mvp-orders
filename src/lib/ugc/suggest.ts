import { BEAT_BY_IDX, BEAT_LABEL_RO, defaultShotSettings } from "./defaults";
import { computeDuration } from "./duration";
import { KEYWORDS } from "./library/keywords";
import { normalize } from "./normalize";
import { maxBodyActions } from "./timeline";
import type { Beat, Library, ModelProfile, Option, ProjectInput, ShotSettings, TimelineSegment } from "./types";

// Deterministic suggestions from the lines (no AI): keyword tags + beat + compatibility scoring.
// Suggestions only preselect fields; applySuggestion never touches a field the user changed by hand.

export type ShotSuggestion = {
  settings: Partial<ShotSettings>;
  /** Short Romanian reason per field, shown in the "sugerat" badge tooltip */
  reasons: Record<string, string>;
  beat: Beat;
  /** Tags found in the line, with the fragment that triggered each */
  tags: Record<string, string>;
  /** People named in the line: reported, never added to the frame automatically */
  mentioned: string[];
};

type Ctx = {
  tags: Set<string>;
  beat: Beat;
  productPresent: boolean;
  senior: boolean;
  exclude: Set<string>;
};

/** Gestures that are the same movement as a main action: never suggested together in one shot */
const SAME_AS_ACTION: Record<string, string[]> = {
  glance_aside: ["look_away_back", "distracted_offscreen"],
  lean_back_briefly: ["sit_back", "settle_back_exhale"],
  small_shrug: ["shrug"],
  distracted_offscreen_g: ["distracted_offscreen"],
  half_smile_own_words: ["half_smile"],
  shake_head_g: ["head_shake"],
  hand_to_chest_g: ["hand_on_chest"],
  voice_lower_lean: ["lower_voice_lean"],
  turn_slowly: ["turn_in_place"],
};

const DEFAULT_TONE: Record<Beat, string> = { hook: "calm_matter_of_fact", pain: "calm_matter_of_fact", demo: "warm_confident", cta: "warm_confident" };

/** Tags of a line, each with the keyword fragment that matched (for the reason text) */
export function extractTags(line: string, productName: string): Record<string, string> {
  const n = normalize(line);
  const found: Record<string, string> = {};
  for (const [tag, fragments] of Object.entries(KEYWORDS)) {
    const hit = fragments.find((f) => n.includes(normalize(f)));
    if (hit) found[tag] = hit;
  }
  const name = normalize(productName);
  if (name.length >= 3 && n.includes(name)) found.product_mention = productName;
  return found;
}

function score(o: Option, ctx: Ctx): number {
  if (o.meta?.needsProduct && !ctx.productPresent) return -Infinity;
  if (ctx.senior && o.meta?.seniorOk === false) return -Infinity;
  if (ctx.exclude.has(o.key)) return -Infinity;
  const overlap = o.tags.filter((t) => ctx.tags.has(t)).length;
  return overlap * 2 + (o.meta?.beats?.includes(ctx.beat) ? 3 : 0);
}

/** Best options, highest score first; ties keep the library order. Retries without the exclusion if it empties the list. */
function best(options: Option[], ctx: Ctx, n = 1): Option[] {
  const run = (c: Ctx) =>
    options
      .map((o, i) => ({ o, i, s: score(o, c) }))
      .filter((x) => x.s > -Infinity)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .slice(0, n)
      .map((x) => x.o);
  const picked = run(ctx);
  return picked.length >= Math.min(n, 1) ? picked : run({ ...ctx, exclude: new Set() });
}

const reasonFor = (o: Option | undefined, ctx: Ctx, tags: Record<string, string>): string => {
  if (!o) return "";
  const hit = o.tags.find((t) => tags[t]);
  if (hit) return `replica conține «${tags[hit]}»`;
  if (o.meta?.beats?.includes(ctx.beat)) return `se potrivește cadrului ${BEAT_LABEL_RO[ctx.beat]}`;
  return "valoare implicită";
};

/**
 * Suggestions for the four shots. `forcedDurations` are the durations the user set by hand (undefined = from the line).
 */
export function suggestAll(
  project: ProjectInput,
  lines: string[],
  lib: Library,
  profile: ModelProfile,
  forcedDurations: (number | undefined)[] = [],
): ShotSuggestion[] {
  const g = project.global;
  const senior = g.characterAge === "senior";
  const out: ShotSuggestion[] = [];
  const usedGestures = new Set<string>();
  const usedBackgrounds = new Set<string>();
  let prevActions = new Set<string>();
  let prevCamera = "";

  for (let i = 0; i < lines.length; i++) {
    const idx = i + 1;
    const line = lines[i] ?? "";
    const found = extractTags(line, project.productName);
    const tags = new Set(Object.keys(found));

    // beat: by position, unless the line clearly says otherwise
    let beat: Beat = BEAT_BY_IDX[Math.min(i, 3)];
    if (found.cta && idx >= 2) beat = "cta";
    else if (idx === 1) beat = "hook";

    const productPresent = g.references.product.enabled && (!!found.product_mention || beat === "demo" || beat === "cta");
    const base: Ctx = { tags, beat, productPresent, senior, exclude: new Set() };
    const settings: Partial<ShotSettings> = { beat, intensity: "normal", ending: {}, secondaryCharacters: [] };
    const reasons: Record<string, string> = {};
    const first = out[0];

    // location, light, ambient (locked to C1 when the lock is on)
    let locationOpt: Option | undefined;
    if (i > 0 && g.lockLocation && first?.settings.location?.key) {
      locationOpt = lib.location.find((o) => o.key === first.settings.location!.key);
      reasons.location = "la fel ca în C1 (locație blocată)";
    } else {
      locationOpt = best(lib.location, base)[0];
      reasons.location = reasonFor(locationOpt, base, found);
    }
    settings.location = { key: locationOpt?.key };
    const env = locationOpt?.meta?.env;
    for (const t of locationOpt?.tags ?? []) tags.add(t);
    if (env) tags.add(`env:${env}`);

    if (i > 0 && g.lockLight && first?.settings.light) {
      settings.light = first.settings.light;
      reasons.light = "la fel ca în C1 (lumină blocată)";
    } else {
      settings.light = { key: locationOpt?.meta?.defaultLight };
      reasons.light = "lumina obișnuită pentru locația aleasă";
    }
    settings.ambient = { key: locationOpt?.meta?.defaultAmbient };
    reasons.ambient = "sunetul obișnuit pentru locația aleasă";

    // filming: car shots film from the driver's seat, mirror only in the bathroom
    let filmingOpt: Option | undefined;
    if (i > 0 && g.lockFilming && first?.settings.filming?.key) {
      filmingOpt = lib.filming.find((o) => o.key === first.settings.filming!.key);
      reasons.filming = "la fel ca în C1 (filmare blocată)";
    } else {
      const fits = lib.filming.filter((o) => {
        const car = o.tags.includes("car");
        if (env === "car" ? !car : car) return false;
        if (o.key === "mirror_pov" && !(locationOpt?.key === "bathroom_mirror")) return false;
        return true;
      });
      filmingOpt = best(fits, base)[0];
      reasons.filming = senior ? "o persoană în vârstă nu filmează selfie" : "valoare implicită";
    }
    settings.filming = { key: filmingOpt?.key };

    // camera move
    const moves = filmingOpt?.meta?.staticMount
      ? lib.cameraMove.filter((o) => o.meta?.staticOnly)
      : lib.cameraMove.filter((o) => !o.meta?.staticOnly);
    const cameraOpt = best(moves, { ...base, exclude: new Set(prevCamera ? [prevCamera] : []) })[0];
    settings.cameraMove = { key: cameraOpt?.key };
    reasons.cameraMove = reasonFor(cameraOpt, base, found);
    prevCamera = cameraOpt?.key ?? "";

    // emotion and voice tone
    const emotionOpt = best(lib.emotion, base)[0];
    settings.emotion = { key: emotionOpt?.key, variant: 0 };
    reasons.emotion = reasonFor(emotionOpt, base, found);
    const toneCtx: Ctx = { ...base, tags: new Set([...tags, ...(emotionOpt?.tags ?? [])]) };
    const toneOpts = lib.voiceTone.map((o, k) => ({ o, k, s: score(o, toneCtx) })).sort((a, b) => b.s - a.s || a.k - b.k);
    const toneKey = toneOpts[0] && toneOpts[0].s > 0 ? toneOpts[0].o.key : DEFAULT_TONE[beat];
    settings.voiceTone = { key: toneKey };
    reasons.voiceTone = toneOpts[0] && toneOpts[0].s > 0 ? "se potrivește emoției" : "tonul obișnuit pentru acest cadru";

    // product: shown only, same placement as in the previous shot
    const prev = out[i - 1]?.settings.product;
    settings.product = {
      present: productPresent,
      hand: "right",
      placement: prev?.present ? prev.placement : { key: "in_hand_tilted" },
    };
    reasons.product = productPresent ? (found.product_mention ? `replica pomenește produsul («${found.product_mention}»)` : "cadrul cere produsul în față") : "replica nu pomenește produsul";

    // timeline: opening, optional middle action, closing; gestures are placed later in the free gaps
    const dur = computeDuration(line, profile, forcedDurations[i]).durationS;
    const budget = maxBodyActions(dur, profile.maxBodyActionsPer10s);
    const actionCtx: Ctx = { ...base, exclude: prevActions };
    const ofPhase = (phase: "open" | "mid" | "close") => lib.action.filter((o) => o.meta?.phase === phase);
    const chosen = new Set<string>();
    const timeline: TimelineSegment[] = [];
    const openOpt = best(ofPhase("open"), actionCtx)[0];
    if (openOpt) {
      timeline.push({ from: 0, to: 0.5, action: { key: openOpt.key } });
      chosen.add(openOpt.key);
    }
    const remaining = Math.max(0, budget - 2);
    const gestureCount = remaining >= 1 ? 1 : 0;
    const midCount = Math.min(1, Math.max(0, remaining - gestureCount));
    if (midCount > 0) {
      const midOpt = best(ofPhase("mid"), { ...actionCtx, exclude: new Set([...prevActions, ...chosen]) })[0];
      const freeEnd = dur - 1.5;
      const len = Math.min(2, (freeEnd - 0.5) / 2);
      if (midOpt && len >= 1) {
        timeline.push({ from: Math.round((freeEnd - len - 0.2) * 10) / 10, to: Math.round((freeEnd - 0.2) * 10) / 10, action: { key: midOpt.key } });
        chosen.add(midOpt.key);
      }
    }
    const closeOpt = best(ofPhase("close"), actionCtx)[0];
    if (closeOpt) {
      timeline.push({ from: dur - 1.5, to: dur, action: { key: closeOpt.key } });
      chosen.add(closeOpt.key);
    }
    settings.timeline = timeline.sort((a, b) => a.from - b.from);
    reasons.timeline = `${timeline.length} acțiuni, în limita de ${budget} la ${dur} s`;
    prevActions = chosen;

    // gestures: never the same ones twice across the four shots
    const gestures = gestureCount
      ? best(lib.gesture, { ...base, exclude: new Set([...usedGestures, ...Object.keys(SAME_AS_ACTION).filter((k) => SAME_AS_ACTION[k].some((a) => chosen.has(a)))]) }, gestureCount)
      : [];
    gestures.forEach((o) => usedGestures.add(o.key));
    settings.gestures = gestures.map((o) => ({ key: o.key }));
    reasons.gestures = gestures.length ? reasonFor(gestures[0], base, found) : "cadru scurt: fără gest suplimentar";

    // background: one living element, never repeated
    const bgTags = new Set([...tags]);
    const bgOpts = lib.background.filter((o) => o.key !== "none");
    const bgOpt = best(bgOpts, { ...base, tags: bgTags, exclude: usedBackgrounds })[0];
    if (bgOpt) usedBackgrounds.add(bgOpt.key);
    settings.backgroundElement = { key: bgOpt?.key ?? "none" };
    reasons.backgroundElement = "se potrivește locației";

    const mentioned = Object.keys(found).filter((t) => t.startsWith("person_")).map((t) => t.slice(7));
    if (mentioned.length) reasons.secondaryCharacters = `replica pomenește: ${mentioned.join(", ")}. Nu e adăugat în cadru; adaugă-l tu dacă vrei să apară.`;

    out.push({ settings, reasons, beat, tags: found, mentioned });
  }
  return out;
}

/** The top-level settings fields a suggestion can fill (the same names go in `touched`) */
export const SUGGESTIBLE: (keyof ShotSettings)[] = [
  "beat", "location", "light", "ambient", "filming", "cameraMove", "emotion", "voiceTone",
  "product", "timeline", "gestures", "backgroundElement", "intensity", "ending", "secondaryCharacters",
];

/** Applies a suggestion without ever overwriting a field in `touched` (changed by hand) */
export function applySuggestion(current: ShotSettings, touched: string[], suggestion: ShotSuggestion): ShotSettings {
  const next: ShotSettings = { ...current };
  const target = next as unknown as Record<string, unknown>;
  for (const key of SUGGESTIBLE) {
    if (touched.includes(key)) continue;
    const value = suggestion.settings[key];
    if (value !== undefined) target[key] = value;
  }
  return next;
}

/** A fresh shot filled only from suggestions, for the "Generează" button */
export function shotFromSuggestion(idx: number, suggestion: ShotSuggestion): ShotSettings {
  return applySuggestion(defaultShotSettings(idx), [], suggestion);
}

