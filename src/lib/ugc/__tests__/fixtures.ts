import { defaultGlobalSettings, defaultShotSettings } from "../defaults";
import { mergeLibrary } from "../library";
import { OMNIFLASH_1_2 } from "../modelProfiles";
import type { GlobalSettings, ProjectInput, ShotInput, ShotSettings } from "../types";

export const lib = mergeLibrary();
export const profile = OMNIFLASH_1_2;

export const project = (over: Partial<GlobalSettings> = {}, productName = "NovaLift"): ProjectInput => ({
  productName,
  global: { ...defaultGlobalSettings(), ...over },
});

export const shot = (idx: number, lineText: string, durationS: number, over: Partial<ShotSettings> = {}): ShotInput => ({
  idx,
  lineText,
  durationS,
  settings: { ...defaultShotSettings(idx), ...over },
});

// The reference shot of the spec: senior woman, filmed by her husband from the driver's seat
export const GOLDEN_LINE = "Îmi e greu să vorbesc despre asta. Nepoata m-a întrebat de ce arăt mereu supărată.";
export const goldenShot = (): ShotInput =>
  shot(1, GOLDEN_LINE, 10, {
    beat: "hook",
    location: { key: "car_parked" },
    light: { key: "windshield_daylight" },
    filming: { key: "companion_car_driver" },
    cameraMove: { key: "breathing_sway" },
    emotion: { key: "embarrassed" },
    timeline: [
      { from: 0, to: 0.5, action: { key: "turn_from_window" } },
      { from: 4, to: 6.5, action: { key: "look_away_back" } },
      { from: 8.5, to: 10, action: { key: "still_breathing" } },
    ],
    backgroundElement: { key: "person_passes_blur" },
    ambient: { key: "car_tone" },
    voiceTone: { key: "low_embarrassed" },
  });
