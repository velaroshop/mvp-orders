import type { Beat, GlobalSettings, ShotSettings } from "./types";

export const BEAT_BY_IDX: Beat[] = ["hook", "pain", "demo", "cta"];

export const BEAT_LABEL_RO: Record<Beat, string> = {
  hook: "Hook",
  pain: "Problemă",
  demo: "Soluție",
  cta: "Apel la acțiune",
};

export function defaultGlobalSettings(): GlobalSettings {
  return {
    references: {
      character: { enabled: true, label: "woman", slot: 1 },
      product: { enabled: true, slot: 2 },
    },
    characterAge: "senior",
    voice: { key: "senior_woman_warm" },
    look: { key: "phone_raw" },
    lockLocation: true,
    lockLight: true,
    lockFilming: true,
    speechWpm: 170,
  };
}

export function defaultShotSettings(idx: number): ShotSettings {
  return {
    beat: BEAT_BY_IDX[Math.min(Math.max(idx, 1), 4) - 1],
    location: { key: "kitchen_home" },
    light: { key: "window_beside_table" },
    filming: { key: "companion_husband" },
    cameraMove: { key: "breathing_sway" },
    intensity: "normal",
    emotion: {},
    timeline: [],
    gestures: [],
    secondaryCharacters: [],
    backgroundElement: { key: "none" },
    product: { present: false, hand: "right", placement: { key: "in_hand_tilted" } },
    ambient: { key: "kitchen_tone" },
    voiceTone: {},
    ending: {},
    extraText: {},
    negativeExtra: [],
    negativeRemoved: [],
  };
}
