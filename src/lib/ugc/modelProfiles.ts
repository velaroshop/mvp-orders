import type { ModelProfile } from "./types";

/** Everything that depends on the video model lives here, so another model is one more profile. */
export const OMNIFLASH_1_2: ModelProfile = {
  key: "omniflash_1_2",
  label: "OmniFlash 1.2 (Google Flow)",
  maxDurationS: 10,
  minDurationS: 6,
  wordsPerSecond: 170 / 60, // default pace; the project overrides it with speechWpm
  maxSpokenSentencesPer10s: 4,
  maxSpokenSentencesSelfie: 2,
  maxBodyActionsPer10s: 4,
  supportsNegativeField: true,
  diacriticsInDialogue: true,
  requiresNeverStill: true,
  volumeRampInEdit: true,
  referenceSlots: 3,
};

export const MIN_WPM = 150;
export const MAX_WPM = 200;
export const DEFAULT_WPM = 170;

/** The model profile with the project's speaking pace (words per minute, kept inside 150-200) */
export function profileFor(global: { speechWpm?: number }, base: ModelProfile = OMNIFLASH_1_2): ModelProfile {
  const wpm = Math.min(MAX_WPM, Math.max(MIN_WPM, Math.round(global.speechWpm ?? DEFAULT_WPM)));
  return { ...base, wordsPerSecond: wpm / 60 };
}

/** How the voice is asked to pace itself, from the words-per-minute value */
export function paceWording(wordsPerSecond: number): string {
  const wpm = wordsPerSecond * 60;
  if (wpm < 160) return "unhurried natural pace";
  if (wpm < 180) return "natural conversational pace";
  if (wpm < 192) return "brisk pace with short pauses";
  return "fast energetic pace, no long pauses";
}
