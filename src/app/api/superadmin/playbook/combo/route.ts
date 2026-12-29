import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const code = (v: unknown) => (typeof v === "string" && v.trim() && v.length <= 40 ? v.trim() : null);

/** POST saves a combination, PATCH changes its note or done flag, DELETE removes it. Always scoped to the current user. */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  const angle = code(b.angle_code), format = code(b.format_code), hook = code(b.hook_code);
  const level = Number(b.level);
  if (!angle || !format || !hook || !Number.isInteger(level) || level < 1 || level > 5) return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  const { data, error } = await supabaseAdmin
    .from("playbook_combos")
    .insert({ user_email: auth.user.email ?? "", angle_code: angle, format_code: format, hook_code: hook, level })
    .select("id,angle_code,format_code,hook_code,level,note,done")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function PATCH(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  if (typeof b.id !== "string" || !UUID.test(b.id)) return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  const patch: { note?: string; done?: boolean } = {};
  if (typeof b.note === "string") patch.note = b.note.slice(0, 500);
  if (typeof b.done === "boolean") patch.done = b.done;
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Nimic de schimbat" }, { status: 400 });
  const { error } = await supabaseAdmin.from("playbook_combos").update(patch).eq("id", b.id).eq("user_email", auth.user.email ?? "");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  if (typeof b.id !== "string" || !UUID.test(b.id)) return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  const { error } = await supabaseAdmin.from("playbook_combos").delete().eq("id", b.id).eq("user_email", auth.user.email ?? "");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
