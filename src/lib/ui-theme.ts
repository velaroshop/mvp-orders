import { supabaseAdmin } from "@/lib/supabase";

export type UiTheme = "dark" | "light";

/** Anything that is not "light" is dark: the default, also when the column does not exist yet */
export function parseTheme(value: unknown): UiTheme {
  return value === "light" ? "light" : "dark";
}

/** Theme the user chose for the new admin interface (server side) */
export async function getUserTheme(userId: string | undefined | null): Promise<UiTheme> {
  if (!userId) return "dark";
  try {
    const { data } = await supabaseAdmin.from("users").select("ui_theme").eq("id", userId).single();
    return parseTheme(data?.ui_theme);
  } catch {
    return "dark";
  }
}
