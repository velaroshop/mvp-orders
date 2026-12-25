import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import type { UserRole } from "@/lib/types";
import { filterNav } from "@/app/admin/components/new-shell/menu-config";
import { sanitizeTabs } from "@/app/admin/components/new-shell/mobile-tabs";

/** Shortcuts of the phone's bottom bar, saved per user (new admin interface). */

async function currentUser() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; activeRole?: UserRole; isSuperadminOrg?: boolean } | undefined;
  if (!user?.id) return null;
  return { id: user.id, role: user.activeRole, isSuperadminOrg: user.isSuperadminOrg === true };
}

/** GET: { tabs: string[] | null }. A missing column (migration 122 not run yet) reads as "nothing saved". */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data, error } = await supabaseAdmin.from("users").select("mobile_tabs").eq("id", user.id).single();
  if (error || !data || !Array.isArray(data.mobile_tabs)) return NextResponse.json({ tabs: null });
  return NextResponse.json({ tabs: data.mobile_tabs });
}

/** PUT { tabs: string[] | null }: up to 4 pages the user may see, or null to go back to the defaults. */
export async function PUT(request: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  let tabs: string[] | null = null;
  if (body.tabs !== null) {
    const allowed = filterNav(user.role, user.isSuperadminOrg).flatMap((g) => g.items.map((it) => it.href));
    tabs = sanitizeTabs(body.tabs, allowed);
    if (!tabs) return NextResponse.json({ error: "Alege între 1 și 4 pagini, la care ai acces." }, { status: 400 });
  }

  const { error } = await supabaseAdmin.from("users").update({ mobile_tabs: tabs }).eq("id", user.id);
  if (error) {
    console.error("Error saving mobile tabs:", error);
    return NextResponse.json({ error: "Nu am putut salva scurtăturile. Verifică dacă migrarea 122 a fost rulată." }, { status: 500 });
  }
  return NextResponse.json({ tabs });
}
