import { supabaseAdmin } from "@/lib/supabase";
import { buildSeed } from "@/lib/playbook/seed";
import type { NichePreset } from "@/lib/playbook/prompt";

// Server-side data layer of the Creative Playbook (superadmin only, service role)

export type PlaybookNiche = { id: string; slug: string; name: string; preset: NichePreset; ready: boolean; sort: number };
export type PlaybookProduct = { id: string; niche_id: string; slug: string; name: string; ready: boolean };
export type PlaybookIdea = { id: string; niche_id: string; product_id: string | null; angle_code: string; why: string; hooks: string[]; headline: string; body: string; scene: string };
export type PlaybookData = { niches: PlaybookNiche[]; products: PlaybookProduct[]; ideas: PlaybookIdea[]; favorites: string[] };

/** Missing tables mean migration 124 was not run yet */
export const isMissingTable = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === "42P01" || error.code === "PGRST205" || /relation .* does not exist|schema cache/i.test(error.message ?? ""));

/** Loads the starting content once, when there are no niches at all. Never overwrites anything. */
export async function ensureSeed() {
  const { count, error } = await supabaseAdmin.from("playbook_niches").select("id", { count: "exact", head: true });
  if (error) return { error };
  if ((count ?? 0) > 0) return { error: null };

  for (const n of buildSeed()) {
    const { data: niche, error: e1 } = await supabaseAdmin.from("playbook_niches").insert({ slug: n.slug, name: n.name, preset: n.preset, ready: n.ready, sort: n.sort }).select("id").single();
    if (e1 || !niche) return { error: e1 };
    if (n.ideas.length) {
      const { error: e2 } = await supabaseAdmin.from("playbook_ideas").insert(n.ideas.map((i) => ({ ...i, niche_id: niche.id, product_id: null })));
      if (e2) return { error: e2 };
    }
    for (const p of n.products) {
      const { data: prod, error: e3 } = await supabaseAdmin.from("playbook_products").insert({ niche_id: niche.id, slug: p.slug, name: p.name, ready: p.ready }).select("id").single();
      if (e3 || !prod) return { error: e3 };
      if (p.ideas.length) {
        const { error: e4 } = await supabaseAdmin.from("playbook_ideas").insert(p.ideas.map((i) => ({ ...i, niche_id: niche.id, product_id: prod.id })));
        if (e4) return { error: e4 };
      }
    }
  }
  return { error: null };
}

export async function loadPlaybook(email: string): Promise<{ data: PlaybookData | null; error: { code?: string; message: string } | null }> {
  const seeded = await ensureSeed();
  if (seeded.error) return { data: null, error: seeded.error };
  const [n, p, i, f] = await Promise.all([
    supabaseAdmin.from("playbook_niches").select("id,slug,name,preset,ready,sort").eq("archived", false).order("sort"),
    supabaseAdmin.from("playbook_products").select("id,niche_id,slug,name,ready").eq("archived", false).order("created_at"),
    supabaseAdmin.from("playbook_ideas").select("id,niche_id,product_id,angle_code,why,hooks,headline,body,scene"),
    supabaseAdmin.from("playbook_favorites").select("idea_id").eq("user_email", email),
  ]);
  const err = n.error || p.error || i.error || f.error;
  if (err) return { data: null, error: err };
  return {
    data: {
      niches: (n.data ?? []) as PlaybookNiche[],
      products: (p.data ?? []) as PlaybookProduct[],
      ideas: (i.data ?? []) as PlaybookIdea[],
      favorites: (f.data ?? []).map((r) => r.idea_id as string),
    },
    error: null,
  };
}
