import { supabaseAdmin } from "@/lib/supabase";
import { COPY_RULES } from "@/lib/playbook/content";
import { seedRows } from "@/lib/playbook/seed";
import type { PlaybookData, Combo } from "@/lib/playbook/types";
import type { ItemKind } from "@/lib/playbook/types";

// Server-side data layer of the Creative Playbook (superadmin only, service role)

/** Missing tables mean migration 126 was not run yet */
export const isMissingTable = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === "42P01" || error.code === "PGRST205" || /relation .* does not exist|schema cache/i.test(error.message ?? ""));

/** Inserts only the items that are missing, so edits made in the database are never overwritten and new library items appear by themselves */
export async function ensureItems() {
  const { data, error } = await supabaseAdmin.from("playbook_items").select("kind,code").range(0, 999);
  if (error) return { error };
  const have = new Set((data ?? []).map((r) => `${r.kind}:${r.code}`));
  const missing = seedRows().filter((r) => !have.has(`${r.kind}:${r.code}`));
  if (!missing.length) return { error: null };
  const { error: e2 } = await supabaseAdmin.from("playbook_items").upsert(missing, { onConflict: "kind,code", ignoreDuplicates: true });
  return { error: e2 };
}

export async function loadPlaybook(email: string): Promise<{ data: PlaybookData | null; error: { code?: string; message: string } | null }> {
  const seeded = await ensureItems();
  if (seeded.error) return { data: null, error: seeded.error };
  const [items, marks, combos] = await Promise.all([
    supabaseAdmin.from("playbook_items").select("kind,code,sort,data").order("sort").range(0, 999),
    supabaseAdmin.from("playbook_marks").select("mark,code").eq("user_email", email).range(0, 999),
    supabaseAdmin.from("playbook_combos").select("id,angle_code,format_code,hook_code,level,note,done").eq("user_email", email).order("created_at").range(0, 999),
  ]);
  const err = items.error || marks.error || combos.error;
  if (err) return { data: null, error: err };
  const of = <T,>(kind: ItemKind) => (items.data ?? []).filter((r) => r.kind === kind).map((r) => r.data as T);
  const rule = (items.data ?? []).find((r) => r.kind === "rule" && r.code === "copy");
  return {
    data: {
      angles: of("angle"),
      formats: of("format"),
      hooks: of("hook"),
      fears: of("fear"),
      techniques: of("technique"),
      steps: of("step"),
      effects: of("effect"),
      tests: of("test"),
      copyRules: (rule?.data as { text?: string } | undefined)?.text ?? COPY_RULES,
      favorites: (marks.data ?? []).filter((m) => m.mark === "fav").map((m) => m.code as string),
      done: (marks.data ?? []).filter((m) => m.mark === "done").map((m) => m.code as string),
      combos: (combos.data ?? []) as Combo[],
    },
    error: null,
  };
}
