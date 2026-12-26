import type { NichePreset } from "./prompt";
import seedJson from "./seed.json";

// Initial content of the Creative Playbook (written by hand: 2 niches with ideas, 4 niches waiting for generation).
// Loaded into the database once, when the tables are empty. Later edits live in the database, never here.

type SeedIdea = { why: string; hooks: string[]; head: string; text: string; scene: string };
type SeedProduct = { n: string; ready: boolean; ideas?: Record<string, SeedIdea> };
type SeedNiche = { n: string; ready: boolean; pre: { person: string; setting: string; light: string; prod: string }; ideas?: Record<string, SeedIdea>; prods: Record<string, SeedProduct> };
const data = seedJson as unknown as {
  N: Record<string, SeedNiche>;
  PRE_RO: Record<string, { person: string; setting: string; light: string; prod: string }>;
  AMB_RO: Record<string, string>;
  AMB_EN: Record<string, string>;
};

export type SeedIdeaRow = { angle_code: string; why: string; hooks: string[]; headline: string; body: string; scene: string };
export type SeedProductRow = { slug: string; name: string; ready: boolean; ideas: SeedIdeaRow[] };
export type SeedNicheRow = { slug: string; name: string; ready: boolean; sort: number; preset: NichePreset; ideas: SeedIdeaRow[]; products: SeedProductRow[] };

const toIdeas = (m?: Record<string, SeedIdea>): SeedIdeaRow[] =>
  Object.entries(m ?? {}).map(([code, v]) => ({ angle_code: code, why: v.why, hooks: v.hooks, headline: v.head, body: v.text, scene: v.scene }));

export function buildSeed(): SeedNicheRow[] {
  return Object.entries(data.N).map(([slug, n], index) => {
    const en = { person: n.pre.person, setting: n.pre.setting, prod: n.pre.prod };
    const r = data.PRE_RO[slug];
    return {
      slug,
      name: n.n,
      ready: n.ready,
      sort: index,
      preset: { en, ro: { person: r.person, setting: r.setting, prod: r.prod }, amb_ro: data.AMB_RO[slug], amb_en: data.AMB_EN[slug] },
      ideas: toIdeas(n.ideas),
      products: Object.entries(n.prods).map(([pslug, p]) => ({ slug: pslug, name: p.n, ready: p.ready, ideas: toIdeas(p.ideas) })),
    };
  });
}
