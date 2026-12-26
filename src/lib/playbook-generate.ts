import OpenAI from "openai";
import { supabaseAdmin } from "@/lib/supabase";
import { anglesOfLevel, type Angle } from "@/lib/playbook/angles";
import { nicheBriefFor, productBriefFor } from "@/lib/playbook/brief";
import { buildBatchMessages, buildPresetMessages, buildRepairMessages, type Example } from "@/lib/playbook/generate-prompt";
import { buildSeed } from "@/lib/playbook/seed";
import { checkIdea, toDraft, type IdeaDraft } from "@/lib/playbook/voice";
import type { NichePreset } from "@/lib/playbook/prompt";

// Server side generation of the Creative Playbook ideas (OpenAI, key and model from the environment)

export const BATCH_SIZE = 8;
type Msg = { system: string; user: string };
export type Usage = { prompt: number; completion: number };

function client() {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY lipsește din mediul serverului.");
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

async function callJson(m: Msg): Promise<{ json: unknown; usage: Usage }> {
  const res = await client().chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o",
    messages: [{ role: "system", content: m.system }, { role: "user", content: m.user }],
    response_format: { type: "json_object" },
    max_completion_tokens: 9000,
  });
  const text = res.choices[0]?.message?.content ?? "";
  let json: unknown = null;
  try { json = JSON.parse(text); } catch { /* handled by caller */ }
  return { json, usage: { prompt: res.usage?.prompt_tokens ?? 0, completion: res.usage?.completion_tokens ?? 0 } };
}

const draftsFrom = (json: unknown): Map<string, IdeaDraft> => {
  const out = new Map<string, IdeaDraft>();
  const arr = json && typeof json === "object" ? (json as { ideas?: unknown }).ideas : null;
  if (Array.isArray(arr)) for (const r of arr) { const d = toDraft(r); if (d) out.set(d.angle_code, d); }
  return out;
};

/** Tone examples from the hand-written content (other niches, so the model catches the voice without copying) */
function examplesFor(level: "niche" | "product"): Example[] {
  const seed = buildSeed();
  const pick = (slug: string, code: string): Example | null => {
    const n = seed.find((x) => x.slug === slug);
    const list = level === "niche" ? n?.ideas : n?.products.flatMap((p) => p.ideas);
    return list?.find((i) => i.angle_code === code) ? { ...list.find((i) => i.angle_code === code)! } : null;
  };
  const wanted = level === "niche" ? [pick("slabit", "V01"), pick("somn", "V03")] : [pick("slabit", "V21"), pick("somn", "V54")];
  return wanted.filter((e): e is Example => !!e);
}

export type BatchResult = { saved: string[]; failed: { code: string; problems: string[] }[]; remaining: number; usage: Usage };

/** Generates the next batch of missing ideas for a niche (productId null) or a product. Never overwrites an existing idea. */
export async function generateBatch(args: { nicheId: string; productId: string | null; skip: string[] }): Promise<BatchResult> {
  const { data: niche, error: ne } = await supabaseAdmin.from("playbook_niches").select("id,slug,name,brief").eq("id", args.nicheId).single();
  if (ne || !niche) throw new Error("Nișa nu există.");
  let product: { id: string; slug: string; name: string; brief: unknown } | null = null;
  if (args.productId) {
    const { data, error } = await supabaseAdmin.from("playbook_products").select("id,slug,name,brief").eq("id", args.productId).eq("niche_id", niche.id).single();
    if (error || !data) throw new Error("Produsul nu există în această nișă.");
    product = data;
  }
  const level = product ? "product" : "niche";

  let q = supabaseAdmin.from("playbook_ideas").select("angle_code").eq("niche_id", niche.id);
  q = product ? q.eq("product_id", product.id) : q.is("product_id", null);
  const { data: existing, error: ee } = await q;
  if (ee) throw new Error(ee.message);
  const have = new Set((existing ?? []).map((r) => r.angle_code as string));
  const missing = anglesOfLevel(level).filter((a) => !have.has(a.code) && !args.skip.includes(a.code));
  const batch: Angle[] = missing.slice(0, BATCH_SIZE);
  const usage: Usage = { prompt: 0, completion: 0 };
  if (!batch.length) return { saved: [], failed: [], remaining: 0, usage };

  const nicheBrief = nicheBriefFor(niche.slug, niche.brief);
  const productBrief = product ? productBriefFor(niche.slug, product.slug, product.brief) : undefined;
  const base = buildBatchMessages({ level, nicheName: niche.name, nicheBrief, productName: product?.name, productBrief, angles: batch, examples: examplesFor(level) });

  const add = (u: Usage) => { usage.prompt += u.prompt; usage.completion += u.completion; };
  const first = await callJson(base);
  add(first.usage);
  const drafts = draftsFrom(first.json);

  const verdict = (codes: string[]) =>
    codes.map((code) => {
      const d = drafts.get(code);
      return { code, problems: !d ? ["lipsește din răspuns"] : d.skip ? [`fapte lipsă în brief: ${d.skip}`] : checkIdea(d) };
    });
  let results = verdict(batch.map((a) => a.code));
  let bad = results.filter((r) => r.problems.length);
  // one rewrite pass for the ideas that broke the voice rules (an angle without facts in the brief is not rewritten)
  const fixable = bad.filter((b) => !drafts.get(b.code)?.skip);
  if (fixable.length) {
    const fix = await callJson(buildRepairMessages(base, fixable));
    add(fix.usage);
    for (const [code, d] of draftsFrom(fix.json)) if (fixable.some((b) => b.code === code)) drafts.set(code, d);
    results = verdict(batch.map((a) => a.code));
    bad = results.filter((r) => r.problems.length);
  }

  const good = results.filter((r) => !r.problems.length).map((r) => drafts.get(r.code)!);
  if (good.length) {
    const rows = good.map((d) => ({ niche_id: niche.id, product_id: product?.id ?? null, angle_code: d.angle_code, why: d.why, hooks: d.hooks, headline: d.headline, body: d.body, scene: d.scene }));
    const { error } = await supabaseAdmin.from("playbook_ideas").insert(rows);
    if (error) throw new Error(error.message);
    const table = product ? "playbook_products" : "playbook_niches";
    await supabaseAdmin.from(table).update({ ready: true, updated_at: new Date().toISOString() }).eq("id", product?.id ?? niche.id);
  }
  const saved = good.map((d) => d.angle_code);
  const remaining = missing.length - saved.length - bad.length;
  return { saved, failed: bad, remaining, usage };
}

/** Visual preset (person, place, ambient light) for a new niche, in Romanian and English */
export async function generatePreset(nicheName: string, who: string): Promise<NichePreset> {
  const { json } = await callJson(buildPresetMessages({ nicheName, who }));
  const r = (json ?? {}) as { ro?: { person?: string; setting?: string }; en?: { person?: string; setting?: string }; amb_ro?: string; amb_en?: string };
  const t = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  if (![r.ro?.person, r.ro?.setting, r.en?.person, r.en?.setting, r.amb_ro, r.amb_en].every((v) => t(v))) throw new Error("Modelul nu a întors setările vizuale complete. Încearcă din nou.");
  return {
    ro: { person: t(r.ro?.person), setting: t(r.ro?.setting), prod: "ambalajul produsului" },
    en: { person: t(r.en?.person), setting: t(r.en?.setting), prod: "the product package" },
    amb_ro: t(r.amb_ro),
    amb_en: t(r.amb_en),
  };
}
