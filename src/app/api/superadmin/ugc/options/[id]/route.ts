import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";
import { parseCustomOption } from "@/lib/ugc-data";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH: any of label_ro, prompt_en, tags, meta, archived (archiving hides it from pickers, projects that used it keep working as free text is not stored) */
export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const parsed = parseCustomOption(await request.json().catch(() => ({})), true);
  if (!parsed.value) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { data, error } = await supabaseAdmin.from("ugc_custom_options").update({ ...parsed.value, updated_at: new Date().toISOString() }).eq("id", id).select("*").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Opțiune negăsită." }, { status: 404 });
  return NextResponse.json({ option: data });
}

/** Soft delete: the option is archived, never removed */
export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const { error } = await supabaseAdmin.from("ugc_custom_options").update({ archived: true, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
