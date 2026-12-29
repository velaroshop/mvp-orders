import { describe, expect, it } from "vitest";
import { ANGLES, BUY_STEPS, COPY_RULES, EFFECTS, FEARS, FORMATS, HOOKS, TECHNIQUES, TESTS } from "../content";
import { compatFears, compatFormats, compatHooks, FEAR_ANGLES } from "../compat";
import { comboForAngle, randomCombo, reroll } from "../combo";
import { CATEGORIES } from "../types";
import { seedRows } from "../seed";

const unique = (xs: string[]) => new Set(xs).size === xs.length;
/** every text inside an object, so array brackets of the JSON are not mistaken for placeholders */
const texts = (x: unknown): string[] => (typeof x === "string" ? [x] : Array.isArray(x) ? x.flatMap(texts) : x && typeof x === "object" ? Object.values(x).flatMap(texts) : []);
/** a deterministic "random" sequence, so the tests do not depend on luck */
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };

describe("playbook content", () => {
  it("has the 78 angles, split into the five categories", () => {
    expect(ANGLES).toHaveLength(78);
    expect(unique(ANGLES.map((a) => a.code))).toBe(true);
    for (const k of Object.keys(CATEGORIES) as (keyof typeof CATEGORIES)[]) {
      expect(ANGLES.filter((a) => a.category === k)).toHaveLength(CATEGORIES[k].total);
    }
  });

  it("has three anchors in each category", () => {
    for (const k of Object.keys(CATEGORIES)) expect(ANGLES.filter((a) => a.category === k && a.anchor)).toHaveLength(3);
  });

  it("gives every angle valid levels and a neutral text without placeholders", () => {
    for (const a of ANGLES) {
      expect(a.levels.length).toBeGreaterThan(0);
      expect(a.levels.every((l) => l >= 1 && l <= 5)).toBe(true);
      expect(a.general.length).toBeGreaterThan(10);
      expect(`${a.general} ${a.example} ${a.definition}`).not.toMatch(/\[[^\]]+\]/);
    }
  });

  it("keeps every other list free of placeholders and with unique codes", () => {
    const all = [...FORMATS, ...HOOKS, ...FEARS, ...TECHNIQUES, ...BUY_STEPS, ...EFFECTS, ...TESTS];
    for (const x of all) for (const t of texts(x)) expect(t).not.toMatch(/\[[^\]]+\]/);
    for (const list of [FORMATS, HOOKS, FEARS, TECHNIQUES, BUY_STEPS, EFFECTS, TESTS]) expect(unique(list.map((x) => x.code))).toBe(true);
    expect(COPY_RULES.length).toBeGreaterThan(50);
  });

  it("seeds every item once, with a unique kind and code", () => {
    const rows = seedRows();
    expect(unique(rows.map((r) => `${r.kind}:${r.code}`))).toBe(true);
    expect(rows.filter((r) => r.kind === "angle")).toHaveLength(78);
    expect(rows.filter((r) => r.kind === "rule")).toHaveLength(1);
  });
});

describe("compatibility suggestions", () => {
  it("only points to formats, hooks and angles that exist", () => {
    const formats = new Set(FORMATS.map((f) => f.code));
    const hooks = new Set(HOOKS.map((h) => h.code));
    const angles = new Set(ANGLES.map((a) => a.code));
    for (const a of ANGLES) {
      expect(compatFormats(a).length).toBeGreaterThan(0);
      expect(compatFormats(a).every((c) => formats.has(c))).toBe(true);
      expect(compatHooks(a).every((c) => hooks.has(c))).toBe(true);
    }
    for (const [fear, list] of Object.entries(FEAR_ANGLES)) {
      expect(FEARS.some((f) => f.code === fear)).toBe(true);
      expect(list.every((c) => angles.has(c))).toBe(true);
    }
  });

  it("lists the fears that an angle answers", () => {
    const a = ANGLES.find((x) => x.code === "V54")!;
    expect(compatFears(a)).toContain("fear-fin");
  });
});

describe("combination of the day", () => {
  it("never picks a list angle", () => {
    for (let i = 0; i < 200; i++) {
      const code = randomCombo(ANGLES).angle;
      expect(ANGLES.find((a) => a.code === code)?.list).toBe(false);
    }
  });

  it("builds a valid combination around a chosen angle", () => {
    const a = ANGLES.find((x) => x.code === "V10")!;
    const c = comboForAngle(a, seq(0, 0, 0));
    expect(c.angle).toBe("V10");
    expect(compatFormats(a)).toContain(c.format);
    expect(compatHooks(a)).toContain(c.hook);
    expect(a.levels).toContain(c.level);
  });

  it("changes only the part that was asked for", () => {
    const base = randomCombo(ANGLES, seq(0.3, 0.1, 0.5, 0.2));
    const f = reroll(base, "format", ANGLES, seq(0.9));
    expect(f.angle).toBe(base.angle);
    expect(f.hook).toBe(base.hook);
    expect(f.level).toBe(base.level);
    expect(f.format).not.toBe(base.format);
    const h = reroll(base, "hook", ANGLES, seq(0.9));
    expect(h.format).toBe(base.format);
    expect(h.hook).not.toBe(base.hook);
  });

  it("keeps the other parts valid when the angle changes", () => {
    let c = randomCombo(ANGLES, seq(0.5, 0.5, 0.5, 0.5));
    for (let i = 0; i < 100; i++) {
      const before = c.angle;
      c = reroll(c, "angle", ANGLES);
      const a = ANGLES.find((x) => x.code === c.angle)!;
      expect(c.angle).not.toBe(before);
      expect(a.list).toBe(false);
      expect(compatFormats(a)).toContain(c.format);
      expect(compatHooks(a)).toContain(c.hook);
      expect(a.levels).toContain(c.level);
    }
  });
});
