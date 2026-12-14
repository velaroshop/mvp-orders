import { it, expect } from "vitest";
import { buildPrompt } from "../buildPrompt";
import { buildSummary } from "../buildSummary";
import { validateShot } from "../validate";
import { mergeLibrary } from "../library";
import { OMNIFLASH_1_2 } from "../modelProfiles";
import { defaultGlobalSettings, defaultShotSettings } from "../defaults";

it("empty picks from the advanced panel do not crash", () => {
  const lib = mergeLibrary([]);
  const s = defaultShotSettings(2);
  s.timeline = [{ from: 0.5, to: 3, action: {}, sfx: {} }];
  s.gestures = [{}];
  s.secondaryCharacters = [{ who: {}, hasReference: false, position: {}, action: {}, speaks: true, timing: { from: 0.5, to: 3 } }];
  const project = { productName: "X", global: defaultGlobalSettings() };
  const shot = { idx: 2, lineText: "Salut, sunt eu.", durationS: 6, settings: s };
  expect(() => buildPrompt(project, shot, lib, OMNIFLASH_1_2)).not.toThrow();
  expect(() => buildSummary(project, shot, lib, OMNIFLASH_1_2)).not.toThrow();
  expect(() => validateShot(project, shot, lib, OMNIFLASH_1_2)).not.toThrow();
});
