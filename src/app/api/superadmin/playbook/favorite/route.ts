import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST { ideaId, on } adds or removes the idea from the favorites of the current user */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const ideaId = typeof body.ideaId === "string" ? body.ideaId : "";
  if (!UUID.test(ideaId) || typeof body.on !== "boolean") return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  const email = auth.user.email ?? "";
  const { error } = body.on
    ? await supabaseAdmin.from("playbook_favorites").upsert({ user_email: email, idea_id: ideaId })
    : await supabaseAdmin.from("playbook_favorites").delete().eq("user_email", email).eq("idea_id", ideaId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
