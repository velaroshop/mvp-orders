import { describe, it, expect } from "vitest";
import { staleTodayRange } from "../refresh-range";

describe("staleTodayRange", () => {
  it("recalculates when Azi was applied on an earlier day", () => {
    expect(staleTodayRange("today", "2026-12-25", "2026-12-25", "2026-12-25", "2026-12-26")).toEqual({ start: "2026-12-26", end: "2026-12-26" });
  });
  it("keeps when still the same day", () => {
    expect(staleTodayRange("today", "2026-12-26", "2026-12-26", "2026-12-26", "2026-12-26")).toBeNull();
  });
  it("keeps manually edited dates", () => {
    expect(staleTodayRange("today", "2026-12-20", "2026-12-24", "2026-12-25", "2026-12-26")).toBeNull();
  });
  it("ignores other presets", () => {
    expect(staleTodayRange("yesterday", "2026-12-24", "2026-12-24", "2026-12-25", "2026-12-26")).toBeNull();
  });
});
