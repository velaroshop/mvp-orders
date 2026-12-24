import { supabaseAdmin } from "@/lib/supabase";

export type UiVersion = "classic" | "new";

/**
 * Which admin interface an organization sees while the redesign is rolled out (organizations.ui_version).
 * Anything unexpected (no organization, column not created yet, query error) falls back to 'classic',
 * so the current interface is what everybody gets unless an organization was explicitly moved.
 */
export async function getUiVersion(organizationId: string | undefined | null): Promise<UiVersion> {
  if (!organizationId) return "classic";
  try {
    const { data, error } = await supabaseAdmin
      .from("organizations")
      .select("ui_version")
      .eq("id", organizationId)
      .maybeSingle();
    if (error) return "classic";
    return data?.ui_version === "new" ? "new" : "classic";
  } catch {
    return "classic";
  }
}
