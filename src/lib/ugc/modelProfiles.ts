import type { ModelProfile } from "./types";

/** Everything that depends on the video model lives here, so another model is one more profile. */
export const OMNIFLASH_1_2: ModelProfile = {
  key: "omniflash_1_2",
  label: "OmniFlash 1.2 (Google Flow)",
  maxDurationS: 10,
  minDurationS: 6,
  wordsPerSecond: 2.8, // measured: a 17-word Romanian line is spoken in 6-7 s
  maxSpokenSentencesPer10s: 4,
  maxSpokenSentencesSelfie: 2,
  maxBodyActionsPer10s: 4,
  supportsNegativeField: true,
  diacriticsInDialogue: true,
  requiresNeverStill: true,
  volumeRampInEdit: true,
  referenceSlots: 3,
};
