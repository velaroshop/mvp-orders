import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";

/** POST { mark: "fav" | "done", code, on } adds or removes a mark of the current user */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if ((body.mark !== "fav" && body.mark !== "done") || !code || code.length > 40 || typeof body.on !== "boolean") {
    return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  }
  const email = auth.user.email ?? "";
  const { error } = body.on
    ? await supabaseAdmin.from("playbook_marks").upsert({ user_email: email, mark: body.mark, code })
    : await supabaseAdmin.from("playbook_marks").delete().eq("user_email", email).eq("mark", body.mark).eq("code", code);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
