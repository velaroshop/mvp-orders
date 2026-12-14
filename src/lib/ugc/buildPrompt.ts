import { timeSentences } from "./duration";
import { resolve } from "./library";
import { splitSentences } from "./normalize";
import { planTimeline } from "./timeline";
import { cap, clause, fmt, makeFiller, sentence, speakerLabel } from "./text";
import type { Library, ModelProfile, ProjectInput, ShotInput } from "./types";
import { paceWording } from "./modelProfiles";

/** The sentences the main character says, with their estimated time (the user may have edited the split) */
export function spokenSentences(shot: ShotInput, profile: ModelProfile) {
  const texts = shot.settings.linesSplit?.length ? shot.settings.linesSplit : splitSentences(shot.lineText);
  return timeSentences(texts, profile);
}

const INTENSITY: Record<"subtle" | "normal" | "strong", string> = {
  subtle: "The camera movement stays subtle.",
  normal: "",
  strong: "The camera movement is pronounced.",
};

/**
 * Assembles the final English prompt from the shot's choices. Pure: same choices, same prompt.
 * Fixed block order; empty blocks are left out. See the spec (§10) for the rules.
 */
export function buildPrompt(project: ProjectInput, shot: ShotInput, lib: Library, profile: ModelProfile): string {
  const g = project.global;
  const s = shot.settings;
  const fill = makeFiller(project, shot);
  const blocks: string[] = [];
  const pick = (cat: Parameters<typeof resolve>[1], p?: Parameters<typeof resolve>[2]) => {
    const r = resolve(lib, cat, p);
    return r ? fill(r.text) : "";
  };

  // look: the opening sentence, no block tag
  const look = pick("look", g.look);
  if (look) blocks.push(sentence(look));

  // references: never describe what a reference image already shows
  const refs: string[] = [];
  if (g.references.character.enabled) {
    const her = g.references.character.label === "man" ? "him" : "her";
    refs.push(`Image ${g.references.character.slot}: the ${g.references.character.label}, reproduce ${her} exactly as shown: face, hair, accessories and outfit. Take only ${her} identity from it; the framing, pose, distance and background come from this prompt, not from the image.`);
  }
  if (g.references.product.enabled && s.product.present) {
    refs.push(`Image ${g.references.product.slot}: the product, reproduce it exactly as shown.`);
  }
  for (const sec of s.secondaryCharacters) {
    const who = resolve(lib, "secondaryWho", sec.who);
    if (sec.hasReference && sec.refSlot && who) {
      refs.push(`Image ${sec.refSlot}: the ${who.option?.meta?.noun ?? "person"}, reproduce exactly as shown.`);
    }
  }
  if (refs.length) blocks.push(`[REFERENCES] ${refs.join(" ")}`);

  // camera
  const camera = [
    sentence(pick("filming", s.filming)),
    sentence(pick("cameraMove", s.cameraMove)),
    INTENSITY[s.intensity],
    sentence(s.extraText.camera ?? ""),
  ].filter(Boolean);
  if (camera.length) blocks.push(`[CAMERA] ${camera.join(" ")}`);

  // product: only shown, never applied
  if (s.product.present) {
    const placement = pick("productPlacement", s.product.placement);
    const subj = cap(fill("{subj}"));
    const parts = ["Only one product."];
    if (placement) parts.push(sentence(`${subj} ${placement}`));
    parts.push("The product's packaging, colors, logo and printed text stay exactly unchanged.");
    blocks.push(`[PRODUCT] ${parts.join(" ")}`);
  }

  // creator
  const creator = [sentence(pick("emotion", s.emotion)), sentence(s.extraText.creator ?? "")].filter(Boolean);
  if (creator.length) blocks.push(`[CREATOR] ${creator.join(" ")}`);

  // secondary characters
  const secondary: string[] = [];
  for (const sec of s.secondaryCharacters) {
    const who = resolve(lib, "secondaryWho", sec.who);
    if (!who) continue;
    const subject = sec.hasReference && sec.refSlot ? `the ${who.option?.meta?.noun ?? "person"} from image ${sec.refSlot}` : fill(who.text);
    const where = pick("secondaryPosition", sec.position);
    const does = pick("secondaryAction", sec.action);
    const sentenceText = [subject, where, does].filter(Boolean);
    const main = sentenceText.length > 1 ? `${sentenceText[0]}, ${sentenceText.slice(1).join(", ")}` : sentenceText[0];
    secondary.push(`${fmt(sec.timing.from)}-${fmt(sec.timing.to)}s: ${clause(main)}`);
  }
  if (secondary.length) blocks.push(`[SECONDARY] ${secondary.join(" ")}`);

  // timeline: what the main character does, second by second
  const entries = planTimeline(shot, lib);
  if (entries.length) {
    blocks.push(`[TIMELINE] ${entries.map((e) => `${fmt(e.from)}-${fmt(e.to)}s: ${clause(fill(e.text))}`).join(" ")}`);
  }

  const background = pick("background", s.backgroundElement);
  if (background) blocks.push(`[BACKGROUND] ${sentence(background)}`);

  // scene
  const scene = [sentence(pick("location", s.location))];
  const lightText = pick("light", s.light);
  if (lightText) scene.push(`Light: ${lightText}.`);
  if (s.extraText.scene) scene.push(sentence(s.extraText.scene));
  if (scene.join("").trim()) blocks.push(`[SCENE] ${scene.filter(Boolean).join(" ")}`);

  // audio
  const sentences = spokenSentences(shot, profile);
  const speaks = sentences.length > 0;
  const audio: string[] = [];
  const ambient = pick("ambient", s.ambient);
  if (ambient) audio.push(`Ambient: ${ambient}.`);
  const sfxLines = s.timeline
    .map((seg) => {
      const r = seg.sfx ? resolve(lib, "sfx", seg.sfx) : null;
      return r ? `${fill(r.text)} at ${fmt(seg.from)}s` : "";
    })
    .filter(Boolean);
  if (sfxLines.length) audio.push(`SFX: ${sfxLines.join(", ")}.`);
  if (speaks) {
    const voice = pick("voice", g.voice);
    const tone = pick("voiceTone", s.voiceTone);
    const voiceParts = [voice, g.dialect ?? "", tone, paceWording(profile.wordsPerSecond)].filter(Boolean).join(", ");
    audio.push(`Voice: ${voiceParts ? `${voiceParts}, ` : ""}clear natural lip sync, first line at 0.5s, a short natural pause between lines, one person speaks at a time.`);
  }
  if (audio.length) blocks.push(`[AUDIO] ${audio.join(" ")}`);

  // spoken lines: the only quoted text; main character and speaking secondary characters, in time order
  const label = speakerLabel(project);
  const spoken: { from: number; text: string }[] = sentences.map((x) => ({ from: x.from, text: `${label}: "${x.text}"` }));
  for (const sec of s.secondaryCharacters) {
    if (!sec.speaks || !sec.line?.trim()) continue;
    const who = resolve(lib, "secondaryWho", sec.who);
    spoken.push({ from: sec.timing.from, text: `The ${who?.option?.meta?.noun ?? "person"}: "${sec.line.trim()}"` });
  }
  spoken.sort((a, b) => a.from - b.from);
  const tail: string[] = [];
  if (spoken.length) {
    blocks.push(["[SPOKEN LINES]", ...spoken.map((x, i) => `${i + 1}. ${x.text}`)].join("\n"));
  } else {
    tail.push(`${cap(fill("{her}"))} mouth stays closed.`);
  }
  for (const sec of s.secondaryCharacters) {
    if (sec.speaks && sec.line?.trim()) continue;
    const who = resolve(lib, "secondaryWho", sec.who);
    tail.push(`The ${who?.option?.meta?.noun ?? "person"} keeps their mouth closed.`);
  }

  tail.push(sentence(fill("Hair and fabric lag slightly when {she} moves, then settle back naturally")));
  if (profile.requiresNeverStill) tail.push("Never completely still after the last line.");
  tail.push("Stable smooth footage, natural light, one continuous single take.");
  if (s.extraText.free) tail.push(sentence(s.extraText.free));
  blocks.push(tail.join(" "));

  return blocks.join("\n");
}
