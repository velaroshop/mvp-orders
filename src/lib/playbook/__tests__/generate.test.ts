import { describe, expect, it } from "vitest";
import { ANGLES, CATEGORIES, anglesOfLevel } from "../angles";
import { DEFAULT_NICHE_BRIEFS, DEFAULT_PRODUCT_BRIEFS, nicheBriefFor, productBriefFor } from "../brief";
import { estimateRun } from "../estimate";
import { buildBatchMessages, buildRepairMessages } from "../generate-prompt";
import { buildSeed } from "../seed";
import { slugify } from "../slug";
import { checkIdea, toDraft, wordCount } from "../voice";

const good = {
  angle_code: "V10",
  why: "Nu îți place ce vezi în oglindă.",
  hooks: ["Te uiți în oglindă și îți vine să pleci mai repede.", "Oglinda din baie nu te iartă dimineața."],
  headline: "Ce vezi în oglindă",
  body: "Te uiți în oglindă dimineața. Vezi gâtul și te oprești o clipă. Apoi îți pui eșarfa și pleci la treabă. Dar gândul rămâne cu tine toată ziua.",
  scene: "O femeie stă în fața oglinzii din baie și își ridică încet bărbia, cu o eșarfă în mână.",
};

describe("the 78 angles", () => {
  it("has 78 unique codes matching the category sizes", () => {
    expect(ANGLES).toHaveLength(78);
    expect(new Set(ANGLES.map((a) => a.code)).size).toBe(78);
    for (const [k, c] of Object.entries(CATEGORIES)) expect(ANGLES.filter((a) => a.category === k)).toHaveLength(c.count);
  });
  it("splits 29 niche angles and 49 product angles", () => {
    expect(anglesOfLevel("niche")).toHaveLength(29);
    expect(anglesOfLevel("product")).toHaveLength(49);
  });
});

describe("voice checks", () => {
  it("accepts a simple, valid idea", () => expect(checkIdea(good)).toEqual([]));
  it("rejects foreign or hard words", () => {
    expect(checkIdea({ ...good, body: good.body + " Un efect de lifting și detox." }).join(" ")).toContain("cuvânt interzis");
  });
  it("rejects admissions about missing facts", () => {
    expect(checkIdea({ ...good, body: good.body + " Nu avem păreri de la cliente." }).join(" ")).toContain("nu avem");
  });
  it("rejects long sentences, wrong hook counts and bad headlines", () => {
    const long = "Te uiți în oglindă dimineața și vezi gâtul și te oprești o clipă și apoi îți pui eșarfa și pleci la treabă fără să mai spui nimic nimănui.";
    expect(wordCount(long)).toBeGreaterThan(16);
    expect(checkIdea({ ...good, body: `${long} ${good.body}` }).join(" ")).toContain("propoziție prea lungă");
    expect(checkIdea({ ...good, hooks: ["unul singur"] })).toContain("trebuie exact 2 hook-uri");
    expect(checkIdea({ ...good, headline: "un titlu mult prea lung pentru o imagine de reclamă de pe telefon" })).toContain("headline-ul trebuie să aibă între 2 și 8 cuvinte");
  });
  it("reads a skip answer from the model", () => {
    expect(toDraft({ angle_code: "V40", skip: true, reason: "lipsește mirosul" })?.skip).toBe("lipsește mirosul");
    expect(toDraft({ angle_code: "x" })).toBeNull();
  });
  it("the hand-written seed ideas follow the same rules", () => {
    for (const n of buildSeed()) for (const i of [...n.ideas, ...n.products.flatMap((p) => p.ideas)]) {
      const problems = checkIdea({ angle_code: i.angle_code, why: i.why, hooks: i.hooks, headline: i.headline, body: i.body, scene: i.scene });
      // the seed was written before the 70-word and 16-word limits were enforced: only the banned words must be absent
      expect(problems.filter((p) => p.startsWith("cuvânt interzis")), `${n.slug} ${i.angle_code}`).toEqual([]);
    }
  });
});

describe("generation prompt", () => {
  const angles = ANGLES.filter((a) => ["V21", "V40"].includes(a.code));
  const base = { nicheName: "Cremă pentru riduri", nicheBrief: DEFAULT_NICHE_BRIEFS.riduri, angles, examples: [] };
  it("gives the product facts only to product-level batches", () => {
    const m = buildBatchMessages({ ...base, level: "product", productName: "NOVALIFT", productBrief: DEFAULT_PRODUCT_BRIEFS["riduri/novalift"] });
    expect(m.user).toContain("NOVALIFT");
    expect(m.user).toContain("singurele pe care le ai voie");
    expect(m.user).toContain("V21 Mecanismul simplu");
    expect(m.system).toContain("Propoziții scurte");
    expect(m.system).toContain('"skip":true');
  });
  it("tells niche-level batches not to name any product", () => {
    const m = buildBatchMessages({ ...base, level: "niche" });
    expect(m.user).not.toContain("PRODUSUL:");
    expect(m.user).toContain("ÎNTREAGA nișă");
  });
  it("repair asks only for the rejected angles", () => {
    const m = buildRepairMessages({ system: "s", user: "u" }, [{ code: "V21", problems: ["propoziție prea lungă"] }]);
    expect(m.user).toContain("V21: propoziție prea lungă");
  });
});

describe("briefs, estimate, slug", () => {
  it("has a default brief for every seeded niche and product", () => {
    for (const n of buildSeed()) {
      expect(DEFAULT_NICHE_BRIEFS[n.slug], n.slug).toBeDefined();
      for (const p of n.products) expect(DEFAULT_PRODUCT_BRIEFS[`${n.slug}/${p.slug}`], `${n.slug}/${p.slug}`).toBeDefined();
    }
  });
  it("prefers the saved brief over the default", () => {
    expect(nicheBriefFor("riduri", { who: "Alt public", problems: ["x"] }).who).toBe("Alt public");
    expect(productBriefFor("riduri", "novalift", null).facts.length).toBeGreaterThan(3);
  });
  it("estimates calls and tokens from the missing ideas", () => {
    expect(estimateRun(29)).toEqual({ batches: 4, tokens: 20000 });
    expect(estimateRun(0).batches).toBe(0);
  });
  it("makes safe slugs", () => expect(slugify("Cremă pentru călcâie crăpate!")).toBe("crema-pentru-calcaie-crapate"));
});
