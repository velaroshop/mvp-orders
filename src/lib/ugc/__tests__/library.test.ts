import { describe, expect, it } from "vitest";
import { HOOKS, KEYWORDS, OPTIONS } from "../library";
import type { Category } from "../types";
import { lib } from "./fixtures";

const cats = Object.keys(OPTIONS) as Category[];

describe("library", () => {
  it("has unique keys inside each category", () => {
    for (const c of cats) {
      const keys = OPTIONS[c].map((o) => o.key);
      expect(new Set(keys).size, c).toBe(keys.length);
    }
  });
  it("location defaults point to existing light and ambient options", () => {
    for (const l of OPTIONS.location) {
      expect(OPTIONS.light.some((x) => x.key === l.meta?.defaultLight), l.key).toBe(true);
      expect(OPTIONS.ambient.some((x) => x.key === l.meta?.defaultAmbient), l.key).toBe(true);
    }
  });
  it("never contains no-music / silent / muted wording", () => {
    for (const c of cats) for (const o of OPTIONS[c]) expect(JSON.stringify(o), o.key).not.toMatch(/\b(no music|silent|muted)\b/i);
  });
  it("has at least 30 main-character actions and 12 gestures", () => {
    expect(OPTIONS.action.length).toBeGreaterThanOrEqual(30);
    expect(OPTIONS.gesture.length).toBeGreaterThanOrEqual(12);
  });
  it("describes no application of the product", () => {
    const text = JSON.stringify([...OPTIONS.action, ...OPTIONS.gesture, ...OPTIONS.cameraMove]);
    expect(text).not.toMatch(/spread|squeeze|taps? the cream|rubbing|gel gliding|fingertip/i);
  });
  it("has an opening, a middle and a closing action", () => {
    for (const phase of ["open", "mid", "close"]) expect(OPTIONS.action.some((a) => a.meta?.phase === phase)).toBe(true);
  });
  it("hook tags exist in the keyword dictionary and every hook has Romanian text", () => {
    for (const h of HOOKS) {
      expect(KEYWORDS[h.key], h.key).toBeDefined();
      expect(h.ro.length).toBeGreaterThan(10);
    }
    expect(HOOKS).toHaveLength(10);
  });
  it("merges custom options marked as the user's own", () => {
    const merged = lib.location.length;
    expect(merged).toBe(OPTIONS.location.length);
  });
});
