import { buildNegative } from "./buildNegative";
import { buildPrompt, spokenSentences } from "./buildPrompt";
import { computeDuration } from "./duration";
import { normalize } from "./normalize";
import { resolve } from "./library";
import { countBodyActions, maxBodyActions, planTimeline } from "./timeline";
import type { Issue, Library, ModelProfile, Pick, ProjectInput, ShotInput } from "./types";

const AUDIO_WORDS = /\b(no music|silent|muted)\b/i;
const AI_TESTIMONIAL = /(folosesc de|de cateva saptamani|mi a disparut|mi au disparut|nu se mai vad|am slabit|mi a trecut)/;
const RO_WORDS = new Set(["si", "cu", "pe", "la", "de", "care", "este", "sunt", "nu", "mai", "din", "pentru", "cand", "dupa"]);
const RO_DIACRITICS = /[ăâîșşțţ]/i;

const looksRomanian = (text: string) => {
  if (RO_DIACRITICS.test(text)) return true;
  const hits = normalize(text).split(" ").filter((w) => RO_WORDS.has(w)).length;
  return hits >= 2;
};

const picks = (shot: ShotInput): [string, Pick][] => {
  const s = shot.settings;
  const out: [string, Pick][] = [
    ["location", s.location],
    ["light", s.light],
    ["filming", s.filming],
    ["cameraMove", s.cameraMove],
    ["emotion", s.emotion],
    ["backgroundElement", s.backgroundElement],
    ["ambient", s.ambient],
    ["voiceTone", s.voiceTone],
    ["ending", s.ending],
    ["product", s.product.placement],
  ];
  s.timeline.forEach((seg) => seg.action && out.push(["timeline", seg.action]));
  s.gestures.forEach((g) => out.push(["gestures", g]));
  return out;
};

/** Checks one shot. Errors block copying; warnings only inform. */
export function validateShot(project: ProjectInput, shot: ShotInput, lib: Library, profile: ModelProfile): Issue[] {
  const issues: Issue[] = [];
  const s = shot.settings;
  const g = project.global;
  const add = (level: Issue["level"], field: string, message_ro: string) => issues.push({ level, field, message_ro });

  // --- the line ---
  const dur = computeDuration(shot.lineText, profile);
  if (dur.tooLong) {
    add("error", "lineText", `Replica e prea lungă pentru ${profile.maxDurationS} s (modelul taie la ${profile.maxDurationS} s): are ${dur.words} cuvinte, ținta e ≈ ${dur.targetWords}. Scurteaz-o sau mut-o parțial în alt cadru.`);
  }
  const sentences = spokenSentences(shot, profile);
  const selfie = s.filming.key === "selfie_close";
  const maxSentences = selfie ? profile.maxSpokenSentencesSelfie : profile.maxSpokenSentencesPer10s;
  if (sentences.length > maxSentences) {
    add("warning", "lineText", `${sentences.length} propoziții rostite (maxim recomandat: ${maxSentences}${selfie ? " la selfie" : ""}).`);
  }
  const last = sentences[sentences.length - 1];
  if (last && last.to > shot.durationS - 1 + 1e-9) {
    add("warning", "lineText", "Ultima propoziție se termină cu mai puțin de 1 s înainte de final: modelul taie replica de la final.");
  }
  if (AI_TESTIMONIAL.test(normalize(shot.lineText))) {
    add("warning", "lineText", "Personaj AI care descrie rezultate personale: risc de respingere pe Meta și de reclamații. Decizia e a ta.");
  }
  if (project.packagingName && normalize(project.packagingName) !== normalize(project.productName) && normalize(shot.lineText).includes(normalize(project.productName))) {
    add("warning", "lineText", `Replica spune „${project.productName}”, dar pe ambalajul din referință scrie „${project.packagingName}”.`);
  }

  // --- who may film how ---
  if (g.characterAge === "senior" && selfie) {
    add("error", "filming", "Avatarele în vârstă nu filmează selfie. Alege «O filmează soțul/fiica» sau «Telefon sprijinit».");
  }
  const cam = resolve(lib, "cameraMove", s.cameraMove)?.option;
  const film = resolve(lib, "filming", s.filming)?.option;
  if (cam?.meta?.staticOnly && film && !film.meta?.staticMount) {
    add("error", "cameraMove", "Camera fixă merge doar cu «Telefon sprijinit pe masă» sau «Prin oglindă».");
  }
  if (film?.meta?.staticMount && cam && !cam.meta?.staticOnly && cam.key !== "breathing_sway") {
    add("warning", "cameraMove", "Telefonul e sprijinit, deci camera nu se poate mișca: alege «Fixă».");
  }

  if (cam?.meta?.forbiddenWith && film && cam.meta.forbiddenWith.includes(film.key)) {
    add("error", "cameraMove", `«${cam.label_ro}» nu se potrivește cu «${film.label_ro}»: alege altă mișcare de cameră.`);
  }

  // --- the product is only shown ---
  const entries = planTimeline(shot, lib);
  if (!s.product.present && (entries.some((e) => e.option?.meta?.needsProduct) || cam?.meta?.needsProduct)) {
    add("error", "product", "O acțiune sau o mișcare de cameră cere produsul, dar produsul nu e în cadru.");
  }

  // --- hands ---
  const placement = resolve(lib, "productPlacement", s.product.placement)?.option;
  const productHands = s.product.present && placement?.meta?.inHand ? (s.product.hand === "both" ? 2 : 1) : 0;
  const baseHands = (film?.meta?.needsHands ?? 0) + productHands;
  for (const e of entries) {
    if (e.kind === "ending") continue;
    const secondaryHands = s.secondaryCharacters.filter((c) => resolve(lib, "secondaryAction", c.action)?.option?.meta?.occupiesHand && c.timing.from < e.to && c.timing.to > e.from).length;
    const hands = baseHands + (e.option?.meta?.needsHands ?? 0) + secondaryHands;
    if (hands > 2) {
      add("error", "timeline", `Mâinile sunt supra-ocupate între ${e.from} și ${e.to} s (selfie, produs în mână și încă o acțiune cu mâna).`);
    }
  }

  // --- number of actions ---
  const actions = countBodyActions(entries);
  const maxActions = maxBodyActions(shot.durationS, profile.maxBodyActionsPer10s);
  if (actions > maxActions) {
    add("warning", "timeline", `${actions} acțiuni corporale la ${shot.durationS} s (maxim recomandat: ${maxActions}). Modelul le amestecă sau le sare.`);
  }
  if (s.secondaryCharacters.length >= 2) {
    add("warning", "secondaryCharacters", "Două personaje secundare într-un cadru: crește riscul de fețe amestecate.");
  }

  // --- secondary characters talking over the main one ---
  for (const sec of s.secondaryCharacters) {
    if (!sec.speaks) continue;
    if (sentences.some((x) => sec.timing.from < x.to && sec.timing.to > x.from)) {
      add("warning", "secondaryCharacters", "Un personaj secundar vorbește în același timp cu personajul principal (vorbește un singur om odată).");
    }
  }

  // --- words that break the audio ---
  const prompt = buildPrompt(project, shot, lib, profile);
  if (AUDIO_WORDS.test(prompt) || AUDIO_WORDS.test(Object.values(s.extraText).join(" "))) {
    add("error", "extraText", "Promptul conține «no music», «silent» sau «muted». Scoate-le: opresc sunetul din Flow.");
  }

  // --- free text that looks Romanian (the prompt is English) ---
  const freeTexts = [...picks(shot).map(([field, p]) => [field, p.custom] as const), ...Object.entries(s.extraText)];
  for (const [field, text] of freeTexts) {
    if (text && looksRomanian(text)) add("warning", field === "free" ? "extraText" : field, "Textul pare în română; promptul e în engleză.");
  }

  // --- negative ---
  const neg = buildNegative(project, shot, lib);
  if (neg.truncated) add("warning", "negative", "Negativul a fost scurtat la 20 de termeni.");
  if (neg.removedAudio.length) add("warning", "negative", `Am scos din negativ: ${neg.removedAudio.join(", ")} (cuvintele de sunet strică audio).`);

  return issues;
}

/** Cross-shot checks: repeated elements, locks and the product between neighbouring shots */
export function validateAcross(project: ProjectInput, shots: ShotInput[], lib: Library): Issue[] {
  const issues: (Issue & { shot: number })[] = [];
  const add = (shot: number, field: string, message_ro: string) => issues.push({ level: "warning", field, message_ro, shot });
  const sorted = [...shots].sort((a, b) => a.idx - b.idx);
  const g = project.global;
  const first = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    const bg = cur.settings.backgroundElement.key;
    if (bg && bg !== "none" && sorted.slice(0, i).some((x) => x.settings.backgroundElement.key === bg)) {
      add(cur.idx, "backgroundElement", `Același element de fundal ca într-un cadru anterior (C${cur.idx}).`);
    }
    const pair = [...cur.settings.gestures.map((x) => x.key)].sort().join("|");
    if (pair && sorted.slice(0, i).some((x) => [...x.settings.gestures.map((y) => y.key)].sort().join("|") === pair)) {
      add(cur.idx, "gestures", `Aceeași pereche de gesturi ca într-un cadru anterior (C${cur.idx}).`);
    }
    if (prev.settings.product.present && cur.settings.product.present && prev.settings.product.placement.key !== cur.settings.product.placement.key) {
      add(cur.idx, "product", `Verifică trecerea C${prev.idx}→C${cur.idx}: produsul își schimbă locul între cadre.`);
    }
    if (g.lockLocation && cur.settings.location.key !== first.settings.location.key) add(cur.idx, "location", "Locația diferă de C1, deși e activă blocarea locației.");
    if (g.lockLight && cur.settings.light.key !== first.settings.light.key) add(cur.idx, "light", "Lumina diferă de C1, deși e activă blocarea luminii.");
    if (g.lockFilming && cur.settings.filming.key !== first.settings.filming.key) add(cur.idx, "filming", "Modul de filmare diferă de C1, deși e activă blocarea.");
  }
  void lib;
  return issues;
}
