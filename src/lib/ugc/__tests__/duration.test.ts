import { describe, expect, it } from "vitest";
import { calibrateWpm, computeDuration } from "../duration";
import { countWords, normalize, splitSentences } from "../normalize";
import { profileFor } from "../modelProfiles";
import { GOLDEN_LINE, profile } from "./fixtures";

describe("normalize", () => {
  it("strips diacritics and punctuation", () => {
    expect(normalize("Nepoata m-a întrebat, ȘI ce?")).toBe("nepoata m a intrebat si ce");
  });
  it("counts hyphenated words as one", () => {
    expect(countWords("dacă-s la fel, n-o să crezi")).toBe(6);
  });
  it("splits sentences and keeps the punctuation", () => {
    expect(splitSentences("Prima. A doua! A treia?")).toEqual(["Prima.", "A doua!", "A treia?"]);
  });
});

describe("computeDuration", () => {
  it("is 6 s without a line", () => {
    expect(computeDuration("", profile).durationS).toBe(6);
  });
  it("gives 8 s for the 15-word reference line (170 words per minute)", () => {
    const d = computeDuration(GOLDEN_LINE, profile);
    expect(d.words).toBe(15);
    expect(d.durationS).toBe(8);
    expect(d.tooLong).toBe(false);
  });
  it("times the sentences from 0.5 s with a 0.4 s pause", () => {
    const d = computeDuration(GOLDEN_LINE, profile);
    expect(d.sentences.map((s) => [s.from, s.to])).toEqual([[0.5, 3], [3.4, 6.2]]);
  });
  it("flags a line that cannot fit in 10 s", () => {
    const long = Array(26).fill("cuvânt").join(" ") + ".";
    const d = computeDuration(long, profile);
    expect(d.tooLong).toBe(true);
    expect(d.targetWords).toBe(24);
  });
  it("keeps a forced duration inside the model range", () => {
    expect(computeDuration("Scurt.", profile, 15).durationS).toBe(10);
    expect(computeDuration("Scurt.", profile, 3).durationS).toBe(6);
  });
  it("the 17-word line measured by ear (spoken in 6-7 s) gets 8 s, not 10", () => {
    const d = computeDuration("Cea mai mare greșeală a fost să cred că pungile de sub ochi apar de la oboseală.", profile);
    expect(d.words).toBe(17);
    expect(d.durationS).toBe(8);
  });
  it("short line: 6 s", () => {
    expect(computeDuration("Am ajuns acasă.", profile).durationS).toBe(6);
  });
});

describe("speaking pace", () => {
  const line = Array(24).fill("cuvânt").join(" ") + ".";
  it("clamps the pace to 150-200 words per minute", () => {
    expect(profileFor({ speechWpm: 400 }).wordsPerSecond * 60).toBeCloseTo(200);
    expect(profileFor({ speechWpm: 10 }).wordsPerSecond * 60).toBeCloseTo(150);
    expect(profileFor({}).wordsPerSecond * 60).toBeCloseTo(170);
  });
  it("a faster pace fits a longer line in the same clip", () => {
    expect(computeDuration(line, profileFor({ speechWpm: 150 })).tooLong).toBe(true);
    expect(computeDuration(line, profileFor({ speechWpm: 200 })).tooLong).toBe(false);
    expect(computeDuration(line, profileFor({ speechWpm: 200 })).durationS).toBeLessThan(computeDuration(line, profileFor({ speechWpm: 170 })).durationS);
  });
  it("the pace is worded in the voice line", async () => {
    const { buildPrompt } = await import("../buildPrompt");
    const { goldenShot, project, lib } = await import("./fixtures");
    expect(buildPrompt(project(), goldenShot(), lib, profileFor({ speechWpm: 200 }))).toContain("fast energetic pace");
    expect(buildPrompt(project(), goldenShot(), lib, profileFor({ speechWpm: 150 }))).toContain("unhurried natural pace");
  });
});

describe("calibrateWpm", () => {
  const line = "Cea mai mare greșeală a fost să cred că pungile de sub ochi apar de la oboseală.";
  it("finds the pace that matches the measured end of the speech", () => {
    expect(calibrateWpm(line, 6.5)).toBe(170);
  });
  it("is null for nonsense", () => {
    expect(calibrateWpm("", 5)).toBeNull();
    expect(calibrateWpm(line, 0.7)).toBeNull();
  });
});
