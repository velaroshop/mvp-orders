import { describe, expect, it } from "vitest";
import { buildExport } from "../export";
import { goldenShot, lib, profile, project, shot } from "./fixtures";

describe("buildExport", () => {
  it("joins the prompts of the shots that are ready and reports the others", () => {
    const ready = goldenShot();
    const empty = shot(2, "", 6);
    const out = buildExport(project(), [empty, ready], lib, profile, { withNegative: false });
    expect(out.blocked).toEqual([{ idx: 2, reason: "fără replică" }]);
    expect(out.prompts).toContain("===== C1 · Hook · 10 s =====");
    expect(out.prompts).toContain("NEGATIVE: subtitles");
    expect(out.summary).toContain("Image 1 = avatarul");
    expect(out.totalSeconds).toBe(16);
  });
  it("can put the negative inside the prompt", () => {
    const out = buildExport(project(), [goldenShot()], lib, profile, { withNegative: true });
    expect(out.prompts).toContain("Avoid in the video:");
    expect(out.prompts).not.toContain("NEGATIVE:");
  });
  it("blocks a shot with a validation error", () => {
    const bad = goldenShot();
    bad.lineText = Array(30).fill("cuvânt").join(" ") + ".";
    const out = buildExport(project(), [bad], lib, profile, { withNegative: false });
    expect(out.blocked[0].idx).toBe(1);
    expect(out.prompts).toBe("");
  });
});
