import { resolve } from "./library";
import type { Library, ProjectInput, ShotInput } from "./types";

export const NEGATIVE_BASE = [
  "subtitles",
  "on-screen text",
  "watermark",
  "invented logo",
  "zoom",
  "jump cut",
  "cinematic look",
  "gimbal glide",
  "beauty filter",
  "plastic skin",
  "younger face",
  "morphing",
  "different face",
];
const PRODUCT_TERMS = ["duplicate product", "melting label", "garbled text on the label"];
export const MAX_NEGATIVE_TERMS = 20;

/** Audio words never go into the negative: they make the model drop the voice or the room sound */
const FORBIDDEN = /\b(music|silent|silence|muted|audio|sound)\b/i;

export type NegativeResult = {
  terms: string[];
  text: string;
  /** Terms removed because they were audio words, or cut because of the 20-term limit */
  removedAudio: string[];
  truncated: boolean;
};

/**
 * Nouns only, no "no"/"avoid". Priority when cutting to 20: base > product > filming and other options > the user's own.
 */
export function buildNegative(_project: ProjectInput, shot: ShotInput, lib: Library): NegativeResult {
  const s = shot.settings;
  const removed = new Set(s.negativeRemoved.map((t) => t.toLowerCase()));
  const base = NEGATIVE_BASE.filter((t) => !removed.has(t.toLowerCase()));
  const product = s.product.present ? PRODUCT_TERMS : [];

  // The beat's smile term goes first among the options so the 20-term cut never drops it
  const fromOptions: string[] = s.beat === "cta" ? ["big smile"] : [];
  const chosen: [Parameters<typeof resolve>[1], Parameters<typeof resolve>[2]][] = [
    ["filming", s.filming],
    ["cameraMove", s.cameraMove],
    ["location", s.location],
    ["emotion", s.emotion],
    ["background", s.backgroundElement],
  ];
  for (const [cat, p] of chosen) {
    const r = resolve(lib, cat, p);
    for (const t of r?.option?.meta?.negativeAdds ?? []) fromOptions.push(t);
  }

  const own = s.negativeExtra.map((t) => t.trim()).filter(Boolean);

  const removedAudio: string[] = [];
  const seen = new Set<string>();
  const terms: string[] = [];
  let truncated = false;
  for (const t of [...base, ...product, ...fromOptions, ...own]) {
    if (FORBIDDEN.test(t)) {
      removedAudio.push(t);
      continue;
    }
    const k = t.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    if (terms.length >= MAX_NEGATIVE_TERMS) {
      truncated = true;
      continue;
    }
    terms.push(t);
  }
  return { terms, text: terms.join(", "), removedAudio, truncated };
}

/** For when the video tool has no negative field: the only allowed negative wording, and optional */
export function appendNegativeToPrompt(prompt: string, negative: NegativeResult): string {
  return negative.terms.length ? `${prompt}\nAvoid in the video: ${negative.text}.` : prompt;
}
