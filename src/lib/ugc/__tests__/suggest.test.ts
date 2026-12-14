import { describe, expect, it } from "vitest";
import { buildPrompt } from "../buildPrompt";
import { defaultShotSettings } from "../defaults";
import { computeDuration } from "../duration";
import { applySuggestion, extractTags, suggestAll } from "../suggest";
import { countBodyActions, maxBodyActions, planTimeline } from "../timeline";
import { validateAcross, validateShot } from "../validate";
import { GOLDEN_LINE, lib, profile, project, shot } from "./fixtures";

const LINES = [
  GOLDEN_LINE,
  "Mi-am tot pus speranța în alte lucruri și m-am săturat să arunc banii degeaba.",
  "Uite, asta e NovaLift. O ții așa, o folosești dimineața și seara.",
  "Comand-o chiar acum, vine cu curierul și plătești la livrare.",
];

describe("tags", () => {
  it("reads stems without diacritics", () => {
    expect(extractTags("Nepoata m-a întrebat", "NovaLift")).toHaveProperty("person_granddaughter");
    expect(extractTags("Cearcănele mele", "X")).toEqual({});
    expect(extractTags("Îmi e greu să vorbesc despre asta.", "NovaLift")).toHaveProperty("hook_k5");
  });
  it("does not take a generic 'asta' for the product", () => {
    expect(extractTags("Îmi e greu să vorbesc despre asta.", "NovaLift")).not.toHaveProperty("product_mention");
  });
  it("takes the project's product name as a product mention", () => {
    expect(extractTags("Uite, NovaLift e la mine", "NovaLift")).toHaveProperty("product_mention");
  });
});

describe("suggestAll", () => {
  const sug = suggestAll(project(), LINES, lib, profile);

  it("a line about the granddaughter suggests embarrassed and does not add her to the frame", () => {
    expect(sug[0].settings.emotion?.key).toBe("embarrassed");
    expect(sug[0].settings.secondaryCharacters).toEqual([]);
    expect(sug[0].mentioned).toContain("granddaughter");
    expect(sug[0].reasons.secondaryCharacters).toMatch(/nepoata|granddaughter/);
  });
  it("beats by position, and the order line is a call to action", () => {
    expect(sug.map((x) => x.beat)).toEqual(["hook", "pain", "demo", "cta"]);
    const early = suggestAll(project(), ["Comand-o chiar acum.", "x", "y", "z"], lib, profile);
    expect(early[0].beat).toBe("hook");
  });
  it("shows the product where it is named or in the solution/CTA shots, only as shown", () => {
    expect(sug.map((x) => x.settings.product?.present)).toEqual([false, false, true, true]);
    expect(sug[2].settings.product?.placement.key).toBe("in_hand_tilted");
  });
  it("never suggests selfie for a senior avatar, whatever the lines", () => {
    for (const l of [["Selfie.", "x", "y", "z"], LINES]) {
      for (const x of suggestAll(project({ characterAge: "senior" }), l, lib, profile)) {
        expect(x.settings.filming?.key).not.toBe("selfie_close");
      }
    }
  });
  it("gives the four shots different gestures and different background elements", () => {
    const gestures = sug.map((x) => x.settings.gestures?.map((g) => g.key).join("|"));
    expect(new Set(gestures).size).toBe(4);
    const bgs = sug.map((x) => x.settings.backgroundElement?.key);
    expect(new Set(bgs).size).toBe(4);
  });
  it("does not repeat the main action in two consecutive shots", () => {
    for (let i = 1; i < sug.length; i++) {
      const a = new Set(sug[i - 1].settings.timeline?.map((s) => s.action?.key));
      for (const s of sug[i].settings.timeline ?? []) expect(a.has(s.action?.key), `C${i + 1} ${s.action?.key}`).toBe(false);
    }
  });
  it("locks location, light and filming to C1", () => {
    for (const x of sug) {
      expect(x.settings.location?.key).toBe(sug[0].settings.location?.key);
      expect(x.settings.light?.key).toBe(sug[0].settings.light?.key);
      expect(x.settings.filming?.key).toBe(sug[0].settings.filming?.key);
    }
  });
  it("films from the driver's seat when the location is a car", () => {
    const car = suggestAll(project({ lockLocation: false }), ["Stau în mașină și vă spun ceva."], lib, profile);
    expect(car[0].settings.filming?.key === "companion_car_driver" || car[0].settings.location?.key !== "car_parked").toBe(true);
  });
  it("is deterministic", () => {
    expect(suggestAll(project(), LINES, lib, profile)).toEqual(sug);
  });
  it("keeps every suggested shot inside the rules: no errors, actions within the limit", () => {
    const shots = sug.map((x, i) => {
      const d = computeDuration(LINES[i], profile).durationS;
      return shot(i + 1, LINES[i], d, { ...defaultShotSettings(i + 1), ...(x.settings as object) });
    });
    for (const s of shots) {
      const issues = validateShot(project(), s, lib, profile);
      expect(issues.filter((i) => i.level === "error"), `C${s.idx}`).toEqual([]);
      expect(countBodyActions(planTimeline(s, lib))).toBeLessThanOrEqual(maxBodyActions(s.durationS, 4));
      expect(buildPrompt(project(), s, lib, profile)).not.toMatch(/\b(no music|silent|muted)\b/i);
    }
    expect(validateAcross(project(), shots, lib)).toEqual([]);
  });
});

describe("applySuggestion", () => {
  it("never overwrites a field the user changed by hand", () => {
    const sug = suggestAll(project(), LINES, lib, profile);
    const current = { ...defaultShotSettings(1), emotion: { key: "curious" }, location: { key: "garden" } };
    const next = applySuggestion(current, ["emotion", "location"], sug[0]);
    expect(next.emotion.key).toBe("curious");
    expect(next.location.key).toBe("garden");
    expect(next.filming.key).toBe(sug[0].settings.filming?.key);
  });
  it("fills everything when nothing was touched", () => {
    const sug = suggestAll(project(), LINES, lib, profile);
    expect(applySuggestion(defaultShotSettings(1), [], sug[0]).emotion.key).toBe("embarrassed");
  });
});

describe("suggestions and realism", () => {
  it("never pairs a gesture with the same movement as an action in the same shot", () => {
    const sug = suggestAll(project(), LINES, lib, profile);
    const same: Record<string, string> = { shake_head_g: "head_shake", small_shrug: "shrug", glance_aside: "look_away_back", hand_to_chest_g: "hand_on_chest" };
    for (const x of sug) {
      const actions = new Set(x.settings.timeline?.map((t) => t.action?.key));
      for (const g of x.settings.gestures ?? []) expect(actions.has(same[g.key!])).toBe(false);
    }
  });
  it("does not suggest a fast push-in or a whip pan by default (they look like an operator, not a phone)", () => {
    for (const x of suggestAll(project(), LINES, lib, profile)) expect(["crash_push_in", "whip_pan"]).not.toContain(x.settings.cameraMove?.key);
  });
});
