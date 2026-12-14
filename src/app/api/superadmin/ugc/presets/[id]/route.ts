import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH { name? , settings? } */
export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim().slice(0, 80);
  if (body.settings && typeof body.settings === "object" && !Array.isArray(body.settings)) patch.settings = body.settings;
  const { data, error } = await supabaseAdmin.from("ugc_presets").update(patch).eq("id", id).select("*").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Preset negăsit." }, { status: 404 });
  return NextResponse.json({ preset: data });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const { error } = await supabaseAdmin.from("ugc_presets").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
