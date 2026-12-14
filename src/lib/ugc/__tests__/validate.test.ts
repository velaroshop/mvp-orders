import { describe, expect, it } from "vitest";
import { validateAcross, validateShot } from "../validate";
import { goldenShot, lib, profile, project, shot } from "./fixtures";

const fields = (issues: { level: string; field: string }[], level: string) => issues.filter((i) => i.level === level).map((i) => i.field);

describe("validateShot", () => {
  it("the reference shot has no errors", () => {
    expect(fields(validateShot(project(), goldenShot(), lib, profile), "error")).toEqual([]);
  });
  it("a line that is too long is an error with the word count", () => {
    const long = shot(1, Array(30).fill("cuvânt").join(" ") + ".", 10);
    const i = validateShot(project(), long, lib, profile).find((x) => x.field === "lineText" && x.level === "error");
    expect(i?.message_ro).toMatch(/30 cuvinte/);
  });
  it("selfie with a senior avatar is an error", () => {
    const s = shot(1, "Scurt.", 6, { filming: { key: "selfie_close" } });
    expect(fields(validateShot(project({ characterAge: "senior" }), s, lib, profile), "error")).toContain("filming");
    expect(fields(validateShot(project({ characterAge: "middle" }), s, lib, profile), "error")).not.toContain("filming");
  });
  it("a fixed camera only works with a propped phone", () => {
    const bad = shot(1, "Scurt.", 6, { filming: { key: "companion_husband" }, cameraMove: { key: "static_propped" } });
    expect(fields(validateShot(project(), bad, lib, profile), "error")).toContain("cameraMove");
    const ok = shot(1, "Scurt.", 6, { filming: { key: "propped_table" }, cameraMove: { key: "static_propped" } });
    expect(fields(validateShot(project(), ok, lib, profile), "error")).not.toContain("cameraMove");
  });
  it("selfie + product in hand + a hand gesture over-occupies the hands", () => {
    const s = shot(1, "Scurt.", 8, {
      filming: { key: "selfie_close" },
      product: { present: true, hand: "right", placement: { key: "in_hand_tilted" } },
      timeline: [{ from: 2, to: 4, action: { key: "hand_on_chest" } }],
    });
    expect(fields(validateShot(project({ characterAge: "middle" }), s, lib, profile), "error")).toContain("timeline");
  });
  it("an action that needs the product is an error when the product is absent", () => {
    const s = shot(1, "Scurt.", 6, { timeline: [{ from: 1, to: 3, action: { key: "show_product_lens" } }] });
    expect(fields(validateShot(project(), s, lib, profile), "error")).toContain("product");
  });
  it("no-music wording in free text is an error", () => {
    const s = goldenShot();
    s.settings.extraText = { free: "no music, only voice" };
    expect(fields(validateShot(project(), s, lib, profile), "error")).toContain("extraText");
  });
  it("warns about too many body actions", () => {
    const s = goldenShot();
    s.settings.gestures = [{ key: "small_shrug" }, { key: "shake_head_g" }];
    expect(fields(validateShot(project(), s, lib, profile), "warning")).toContain("timeline");
  });
  it("warns when the last sentence ends too close to the end", () => {
    const s = shot(1, "Una două trei patru cinci șase șapte opt nouă zece unsprezece doisprezece treisprezece paisprezece.", 6);
    expect(fields(validateShot(project(), s, lib, profile), "warning")).toContain("lineText");
  });
  it("warns about AI testimonials and about Romanian free text", () => {
    const s = shot(1, "De trei luni mi-au dispărut cearcănele.", 6, { extraText: { free: "pe masă este o cană" } });
    const w = validateShot(project(), s, lib, profile).filter((x) => x.level === "warning");
    expect(w.some((x) => /rezultate personale/.test(x.message_ro))).toBe(true);
    expect(w.some((x) => /română/.test(x.message_ro))).toBe(true);
  });
  it("warns when a secondary character talks over the main one", () => {
    const s = goldenShot();
    s.settings.secondaryCharacters = [{ who: { key: "husband" }, hasReference: false, position: { key: "behind_camera" }, action: { key: "nods" }, speaks: true, line: "Da.", timing: { from: 1, to: 3 } }];
    expect(validateShot(project(), s, lib, profile).some((x) => /același timp/.test(x.message_ro))).toBe(true);
  });
  it("warns when the product name differs from the packaging", () => {
    const p = { ...project(), packagingName: "NovaLift Pro" };
    const s = shot(1, "Se numește NovaLift.", 6);
    expect(validateShot(p, s, lib, profile).some((x) => /ambalajul/.test(x.message_ro))).toBe(true);
  });
});

describe("validateAcross", () => {
  it("flags repeated backgrounds, gestures, broken locks and a moved product", () => {
    const a = shot(1, "", 6, { backgroundElement: { key: "hens_in_yard" }, gestures: [{ key: "small_shrug" }], product: { present: true, hand: "right", placement: { key: "in_lap" } } });
    const b = shot(2, "", 6, { location: { key: "garden" }, backgroundElement: { key: "hens_in_yard" }, gestures: [{ key: "small_shrug" }], product: { present: true, hand: "right", placement: { key: "on_table" } } });
    const msgs = validateAcross(project(), [a, b], lib).map((x) => x.message_ro).join(" | ");
    expect(msgs).toMatch(/fundal/);
    expect(msgs).toMatch(/gesturi/);
    expect(msgs).toMatch(/Locația/);
    expect(msgs).toMatch(/trecerea C1→C2/);
  });
});

describe("camera move vs who films", () => {
  it("rejects a top-down table view when someone else films the person", () => {
    const s = goldenShot();
    s.settings.filming = { key: "companion_daughter" };
    s.settings.cameraMove = { key: "top_down" };
    const issues = validateShot(project(), s, lib, profile);
    expect(issues.some((i) => i.level === "error" && i.field === "cameraMove")).toBe(true);
  });
});
