import { describe, expect, it } from "vitest";
import { buildNegative, appendNegativeToPrompt } from "../buildNegative";
import { buildPrompt } from "../buildPrompt";
import { buildSummary } from "../buildSummary";
import { goldenShot, lib, profile, project, shot } from "./fixtures";

const GOLDEN = `UGC-style phone-camera footage, raw ungraded phone look, natural colors with slight white-balance drift, mild compression, casual slightly off-center framing.
[REFERENCES] Image 1: the woman, reproduce her exactly as shown: face, hair, accessories and outfit. Take only her identity from it; the framing, pose, distance and background come from this prompt, not from the image.
[CAMERA] Her husband sits in the driver's seat of the parked car and films the woman from image 1 in the passenger seat with a phone, face and shoulders, slight side angle, small handheld reframes. She does not hold the phone; it is held only by her husband and never appears in the picture. The camera only moves with the filmer's breathing.
[CREATOR] Her gaze drops for a moment before she finds the lens again, a small nervous breath.
[TIMELINE] 0-0.5s: she is looking out of the window, then turns slowly toward the lens. 4-6.5s: she glances away mid-sentence and comes back to the lens. 8.5-10s: she stays in place, small breathing movements, never completely still.
[BACKGROUND] A person walks past in the background without pulling focus.
[SCENE] Inside a parked car on a quiet street. Light: daylight through the windshield, the same light throughout.
[AUDIO] Ambient: inside-car room tone, muffled street sounds. Voice: warm, slightly husky voice of a woman in her late fifties, natural Romanian, normal speaking volume, low, a little embarrassed, unhurried, natural conversational pace, clear natural lip sync, first line at 0.5s, a short natural pause between lines, one person speaks at a time.
[SPOKEN LINES]
1. The woman: "Îmi e greu să vorbesc despre asta."
2. The woman: "Nepoata m-a întrebat de ce arăt mereu supărată."
Hair and fabric lag slightly when she moves, then settle back naturally. Never completely still after the last line. Stable smooth footage, natural light, one continuous single take.`;

describe("buildPrompt", () => {
  it("matches the reference prompt exactly", () => {
    expect(buildPrompt(project(), goldenShot(), lib, profile)).toBe(GOLDEN);
  });

  it("is deterministic", () => {
    expect(buildPrompt(project(), goldenShot(), lib, profile)).toBe(buildPrompt(project(), goldenShot(), lib, profile));
  });

  it("shows the product held and tilted, with image 2, and never describes applying it", () => {
    const s = shot(3, "Uite, asta e NovaLift. O ții așa, în mână.", 6, {
      beat: "demo",
      product: { present: true, hand: "left", placement: { key: "in_hand_tilted" } },
      timeline: [{ from: 1, to: 3, action: { key: "show_product_lens" } }],
    });
    const p = buildPrompt(project(), s, lib, profile);
    expect(p).toContain("Image 2: the product, reproduce it exactly as shown.");
    expect(p).toContain("[PRODUCT] Only one product. The woman from image 1 holds the product from image 2 in her left hand, tilted, fingers partly covering the front.");
    expect(p).toContain("1-3s: she brings the product from image 2 briefly toward the lens, tilted, then lowers it.");
    expect(p).not.toMatch(/spread|squeeze|rub/i);
  });

  it("leaves image 2 out when the product is not in the frame", () => {
    const p = buildPrompt(project(), goldenShot(), lib, profile);
    expect(p).not.toContain("Image 2");
    expect(p).not.toContain("[PRODUCT]");
  });

  it("a speaking secondary character gets its own line; a silent one keeps the mouth closed", () => {
    const s = goldenShot();
    s.settings.secondaryCharacters = [
      { who: { key: "granddaughter" }, hasReference: false, position: { key: "background_blur" }, action: { key: "walks_through" }, speaks: false, timing: { from: 2, to: 4 } },
      { who: { key: "husband" }, hasReference: false, position: { key: "behind_camera" }, action: { key: "nods" }, speaks: true, line: "Zi-i tot.", timing: { from: 8.5, to: 9.5 } },
    ];
    const p = buildPrompt(project(), s, lib, profile);
    expect(p).toContain("[SECONDARY] 2-4s: a young granddaughter around ten years old, in the blurred background, walks through the frame without drawing attention.");
    expect(p).toContain('3. The husband: "Zi-i tot."');
    expect(p).toContain("The granddaughter keeps their mouth closed.");
  });

  it("describes nobody who has a reference image", () => {
    const s = goldenShot();
    s.settings.secondaryCharacters = [
      { who: { key: "neighbour_woman" }, hasReference: true, refSlot: 3, position: { key: "at_fence" }, action: { key: "nods" }, speaks: false, timing: { from: 1, to: 3 } },
    ];
    const p = buildPrompt(project(), s, lib, profile);
    expect(p).toContain("Image 3: the neighbour, reproduce exactly as shown.");
    expect(p).toContain("the neighbour from image 3");
    expect(p).not.toContain("cardigan");
  });

  it("keeps the main character's mouth closed when there is no line", () => {
    const p = buildPrompt(project(), shot(2, "", 6), lib, profile);
    expect(p).toContain("Her mouth stays closed.");
    expect(p).not.toContain("[SPOKEN LINES]");
  });

  it("uses male pronouns and speaker for a man", () => {
    const p = buildPrompt(project({ references: { character: { enabled: true, label: "man", slot: 1 }, product: { enabled: true, slot: 2 } }, voice: { key: "senior_man_warm" } }), goldenShot(), lib, profile);
    expect(p).toContain('The man: "');
    expect(p).toContain("His wife sits in the driver's seat");
    expect(p).toContain("when he moves");
  });

  it("puts free text in its block and never produces no-music wording", () => {
    const s = goldenShot();
    s.settings.extraText = { camera: "slight dutch angle", free: "kitchen towel on the chair" };
    const p = buildPrompt(project(), s, lib, profile);
    expect(p).toContain("Slight dutch angle.");
    expect(p.endsWith("Kitchen towel on the chair.")).toBe(true);
    expect(p).not.toMatch(/\b(no music|silent|muted)\b/i);
  });

  it("places a gesture in a free gap, never over an action", () => {
    const s = goldenShot();
    s.settings.gestures = [{ key: "small_shrug" }];
    const p = buildPrompt(project(), s, lib, profile);
    const m = p.match(/(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)s: she gives a small shrug/);
    expect(m).not.toBeNull();
    const [from, to] = [Number(m![1]), Number(m![2])];
    expect(to <= 4 || from >= 6.5).toBe(true);
  });
});

describe("buildNegative", () => {
  it("is the base, as nouns separated by commas", () => {
    const n = buildNegative(project(), shot(1, "", 6, { filming: {} }), lib);
    expect(n.terms).toHaveLength(13);
    expect(n.text).toContain("subtitles, on-screen text, watermark");
    expect(n.text).not.toMatch(/\b(no|don't|avoid)\b/i);
  });
  it("adds product terms, filming terms and the CTA smile", () => {
    const s = shot(4, "", 6, { beat: "cta", filming: { key: "companion_husband" }, product: { present: true, hand: "right", placement: { key: "in_hand_tilted" } } });
    const n = buildNegative(project(), s, lib);
    expect(n.terms).toEqual(expect.arrayContaining(["duplicate product", "melting label", "selfie framing", "phone in her hand", "posing", "big smile"]));
    expect(n.terms.length).toBeLessThanOrEqual(20);
  });
  it("blocks a phone drawn in the frame when the phone is propped", () => {
    const n = buildNegative(project(), shot(1, "", 6, { filming: { key: "propped_table" } }), lib);
    expect(n.terms).toContain("visible recording phone");
  });
  it("never lets audio words in, and cuts to 20 terms", () => {
    const s = shot(1, "", 6, { negativeExtra: ["background music", "silent room", ...Array.from({ length: 12 }, (_, i) => `extra ${i}`)] });
    const n = buildNegative(project(), s, lib);
    expect(n.removedAudio).toEqual(["background music", "silent room"]);
    expect(n.terms.length).toBe(20);
    expect(n.truncated).toBe(true);
    expect(n.terms.slice(0, 13)).toContain("different face");
  });
  it("can drop a base term, and appends to the prompt only on request", () => {
    const s = shot(1, "", 6, { negativeRemoved: ["zoom"] });
    const n = buildNegative(project(), s, lib);
    expect(n.terms).not.toContain("zoom");
    expect(appendNegativeToPrompt("P", n)).toMatch(/^P\nAvoid in the video: subtitles/);
  });
});

describe("buildSummary", () => {
  it("lists speech and actions in time order, in Romanian", () => {
    const x = buildSummary(project(), goldenShot(), lib, profile);
    expect(x.header).toBe("C1 · Hook · 10 s · Mașină parcată, Lumină prin parbriz · Filmată de pe scaunul șoferului · Emoție: jenată");
    expect(x.lines[0]).toBe("0-0,5 s — Se întoarce de la geam spre cameră");
    expect(x.lines[1]).toBe("0,5-3 s — Spune: „Îmi e greu să vorbesc despre asta.”");
    expect(x.footer).toContain("Produs: nu apare (nu atașa imaginea produsului)");
  });
});
