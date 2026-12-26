import { describe, expect, it } from "vitest";
import { buildImagePrompt, type NichePreset } from "../prompt";
import { buildSeed } from "../seed";
import { ANGLES, angleLevel } from "../angles";

const preset: NichePreset = {
  ro: { person: "o femeie", setting: "o baie", prod: "ambalajul X" },
  en: { person: "a woman", setting: "a bathroom", prod: "the X package" },
  amb_ro: "becul băii",
  amb_en: "the bathroom bulb",
};
const base = { preset, angleCode: "V54", headline: "Plătești la curier", scene: "Curier la poartă.", withProduct: true };

describe("buildImagePrompt", () => {
  it("keeps the headline exactly, in both languages", () => {
    for (const lang of ["ro", "en"] as const) expect(buildImagePrompt({ ...base, lang })).toContain('"Plătești la curier"');
  });
  it("adds the badge only for the COD angle", () => {
    expect(buildImagePrompt({ ...base, lang: "ro" })).toContain('"Plată la livrare"');
    expect(buildImagePrompt({ ...base, lang: "ro", angleCode: "V01" })).not.toContain("insignă");
  });
  it("leaves the product out when asked", () => {
    const text = buildImagePrompt({ ...base, lang: "en", withProduct: false });
    expect(text).toContain("No product in the frame");
    expect(text).not.toContain("the X package");
  });
  it("uses the flash style and never asks for soft light or a blurred background", () => {
    const text = buildImagePrompt({ ...base, lang: "en" });
    expect(text).toContain("on-camera phone flash");
    expect(text).toContain("do not blur the background");
    expect(text).toContain("the bathroom bulb");
  });
  it("is always 4:5", () => {
    expect(buildImagePrompt({ ...base, lang: "ro" })).toContain("4:5");
  });
});

describe("seed", () => {
  const seed = buildSeed();
  it("has the 6 niches and the products from the mockup", () => {
    expect(seed.map((n) => n.slug)).toEqual(["slabit", "somn", "cellu", "antiage", "riduri", "cearcane"]);
    expect(seed.find((n) => n.slug === "riduri")?.products[0].name).toBe("NOVALIFT");
    expect(seed.find((n) => n.slug === "cearcane")?.products[0].name).toBe("NOVALIFT");
  });
  it("puts Problemă and General ideas on the niche, the rest on the product", () => {
    for (const n of seed) {
      for (const i of n.ideas) expect(angleLevel(i.angle_code)).toBe("niche");
      for (const p of n.products) for (const i of p.ideas) expect(angleLevel(i.angle_code)).toBe("product");
    }
  });
  it("covers the 8 hand-written angles for the two written niches, all present in the library", () => {
    for (const slug of ["slabit", "somn"]) {
      const n = seed.find((x) => x.slug === slug)!;
      const codes = [...n.ideas, ...n.products.flatMap((p) => p.ideas)].map((i) => i.angle_code).sort();
      expect(codes).toEqual(["V01", "V02", "V03", "V05", "V21", "V39", "V54", "V70"]);
      for (const c of codes) expect(ANGLES.some((a) => a.code === c)).toBe(true);
    }
  });
});
