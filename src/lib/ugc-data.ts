import { supabaseAdmin } from "@/lib/supabase";
import { computeDuration } from "@/lib/ugc/duration";
import { defaultGlobalSettings, defaultShotSettings } from "@/lib/ugc/defaults";
import { OMNIFLASH_1_2 } from "@/lib/ugc/modelProfiles";
import type { Category, CustomOption, GlobalSettings, ShotSettings } from "@/lib/ugc/types";
import { OPTIONS } from "@/lib/ugc/library";

// Server-side data layer of the UGC prompt generator (superadmin only, service role)

export const SHOTS_PER_PROJECT = 4;

export type UgcProjectRow = {
  id: string;
  name: string;
  product_name: string;
  packaging_name: string | null;
  landing_url: string | null;
  model_key: string;
  global: GlobalSettings;
  archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type UgcShotRow = {
  id: string;
  project_id: string;
  idx: number;
  line_text: string;
  duration_s: number;
  settings: ShotSettings;
  touched: Record<string, boolean>;
  created_at: string;
  updated_at: string;
};

export type UgcPresetRow = { id: string; name: string; beat: string | null; settings: Partial<ShotSettings>; created_by: string | null; created_at: string; updated_at: string };

const CATEGORIES = new Set(Object.keys(OPTIONS));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Missing tables mean migration 119 was not run yet */
export const isMissingTable = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === "42P01" || error.code === "PGRST205" || /relation .* does not exist|schema cache/i.test(error.message ?? ""));

export async function listProjects(includeArchived = false) {
  let q = supabaseAdmin.from("ugc_projects").select("*").order("updated_at", { ascending: false });
  if (!includeArchived) q = q.eq("archived", false);
  return q;
}

export async function getProject(id: string) {
  const { data: project, error } = await supabaseAdmin.from("ugc_projects").select("*").eq("id", id).maybeSingle();
  if (error || !project) return { error, project: null, shots: [] as UgcShotRow[] };
  const { data: shots, error: shotsError } = await supabaseAdmin.from("ugc_shots").select("*").eq("project_id", id).order("idx");
  return { error: shotsError, project: project as UgcProjectRow, shots: (shots ?? []) as UgcShotRow[] };
}

function shotRows(projectId: string) {
  return Array.from({ length: SHOTS_PER_PROJECT }, (_, i) => ({
    project_id: projectId,
    idx: i + 1,
    line_text: "",
    duration_s: OMNIFLASH_1_2.minDurationS,
    settings: defaultShotSettings(i + 1),
    touched: {},
  }));
}

export async function createProject(input: { name?: unknown; product_name?: unknown; packaging_name?: unknown; landing_url?: unknown }, email: string | null) {
  const { data: project, error } = await supabaseAdmin
    .from("ugc_projects")
    .insert({
      name: str(input.name, 120) || "Proiect nou",
      product_name: str(input.product_name, 120),
      packaging_name: str(input.packaging_name, 120) || null,
      landing_url: str(input.landing_url, 500) || null,
      global: defaultGlobalSettings(),
      created_by: email,
    })
    .select("*")
    .single();
  if (error || !project) return { error, project: null, shots: [] as UgcShotRow[] };
  const { data: shots, error: shotsError } = await supabaseAdmin.from("ugc_shots").insert(shotRows(project.id)).select("*").order("idx");
  return { error: shotsError, project: project as UgcProjectRow, shots: (shots ?? []) as UgcShotRow[] };
}

export async function updateProject(id: string, body: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.name !== undefined) patch.name = str(body.name, 120) || "Proiect";
  if (body.product_name !== undefined) patch.product_name = str(body.product_name, 120);
  if (body.packaging_name !== undefined) patch.packaging_name = str(body.packaging_name, 120) || null;
  if (body.landing_url !== undefined) patch.landing_url = str(body.landing_url, 500) || null;
  if (body.archived !== undefined) patch.archived = body.archived === true;
  if (isObject(body.global)) patch.global = body.global;
  return supabaseAdmin.from("ugc_projects").update(patch).eq("id", id).select("*").maybeSingle();
}

/** Copy of a project with its shots (lines, settings and touched marks), named "<name> (copie)" */
export async function duplicateProject(id: string, email: string | null) {
  const src = await getProject(id);
  if (!src.project) return { error: src.error, project: null, shots: [] as UgcShotRow[] };
  const { data: project, error } = await supabaseAdmin
    .from("ugc_projects")
    .insert({
      name: `${src.project.name} (copie)`.slice(0, 120),
      product_name: src.project.product_name,
      packaging_name: src.project.packaging_name,
      landing_url: src.project.landing_url,
      model_key: src.project.model_key,
      global: src.project.global,
      created_by: email,
    })
    .select("*")
    .single();
  if (error || !project) return { error, project: null, shots: [] as UgcShotRow[] };
  const rows = src.shots.map((s) => ({ project_id: project.id, idx: s.idx, line_text: s.line_text, duration_s: s.duration_s, settings: s.settings, touched: s.touched }));
  const { data: shots, error: shotsError } = await supabaseAdmin.from("ugc_shots").insert(rows).select("*").order("idx");
  return { error: shotsError, project: project as UgcProjectRow, shots: (shots ?? []) as UgcShotRow[] };
}

export const deleteProject = (id: string) => supabaseAdmin.from("ugc_projects").delete().eq("id", id);

/** A change of the line recomputes the duration, unless the caller sends one (a manual choice) */
export async function updateShot(projectId: string, idx: number, body: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.line_text === "string") {
    patch.line_text = body.line_text.slice(0, 2000);
    if (body.duration_s === undefined) patch.duration_s = computeDuration(patch.line_text as string, OMNIFLASH_1_2).durationS;
  }
  if (typeof body.duration_s === "number") {
    patch.duration_s = Math.min(OMNIFLASH_1_2.maxDurationS, Math.max(OMNIFLASH_1_2.minDurationS, Math.round(body.duration_s)));
  }
  if (isObject(body.settings)) patch.settings = body.settings;
  if (isObject(body.touched)) patch.touched = body.touched;
  return supabaseAdmin.from("ugc_shots").update(patch).eq("project_id", projectId).eq("idx", idx).select("*").maybeSingle();
}

// --- custom library options ---

export const listCustomOptions = () => supabaseAdmin.from("ugc_custom_options").select("*").eq("archived", false).order("created_at");

/** Rows as the engine's CustomOption */
export const toCustomOption = (r: CustomOption): CustomOption => ({ id: r.id, category: r.category, label_ro: r.label_ro, prompt_en: r.prompt_en, tags: r.tags ?? [], meta: r.meta ?? {}, archived: r.archived });

export function parseCustomOption(body: Record<string, unknown>, partial = false): { value?: Record<string, unknown>; error?: string } {
  const out: Record<string, unknown> = {};
  if (!partial || body.category !== undefined) {
    if (typeof body.category !== "string" || !CATEGORIES.has(body.category)) return { error: "Categorie invalidă." };
    out.category = body.category as Category;
  }
  if (!partial || body.label_ro !== undefined) {
    const v = str(body.label_ro, 80);
    if (!v) return { error: "Eticheta (RO) e obligatorie." };
    out.label_ro = v;
  }
  if (!partial || body.prompt_en !== undefined) {
    const v = str(body.prompt_en, 500);
    if (!v) return { error: "Textul pentru prompt (EN) e obligatoriu." };
    out.prompt_en = v;
  }
  if (body.tags !== undefined) out.tags = Array.isArray(body.tags) ? body.tags.map((t) => str(t, 40)).filter(Boolean).slice(0, 20) : [];
  if (body.meta !== undefined) out.meta = isObject(body.meta) ? body.meta : {};
  if (body.archived !== undefined) out.archived = body.archived === true;
  return { value: out };
}

// --- presets ---

export const listPresets = () => supabaseAdmin.from("ugc_presets").select("*").order("created_at");
