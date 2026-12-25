import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { getUserTheme } from "@/lib/ui-theme";

/** Light or dark theme of the new admin interface, per user. Only the owner of the superadmin organization may choose for now. */

async function currentUser() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; activeRole?: string; isSuperadminOrg?: boolean } | undefined;
  if (!user?.id) return null;
  return { id: user.id, canChoose: user.activeRole === "owner" && user.isSuperadminOrg === true };
}

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ theme: user.canChoose ? await getUserTheme(user.id) : "dark" });
}

/** PUT { theme: "dark" | "light" } */
export async function PUT(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.canChoose) return NextResponse.json({ error: "Alegerea temei nu e disponibilă încă pentru contul tău." }, { status: 403 });

  const body = await request.json().catch(() => ({}));
  if (body.theme !== "dark" && body.theme !== "light") return NextResponse.json({ error: "Temă invalidă." }, { status: 400 });

  const { error } = await supabaseAdmin.from("users").update({ ui_theme: body.theme }).eq("id", user.id);
  if (error) {
    console.error("Error saving theme:", error);
    return NextResponse.json({ error: "Nu am putut salva tema. Verifică dacă migrarea 123 a fost rulată." }, { status: 500 });
  }
  return NextResponse.json({ theme: body.theme });
}
