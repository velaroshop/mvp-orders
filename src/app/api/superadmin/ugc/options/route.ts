import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";
import { isMissingTable, listCustomOptions, parseCustomOption } from "@/lib/ugc-data";

export async function GET() {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { data, error } = await listCustomOptions();
  if (error) return NextResponse.json({ error: isMissingTable(error) ? "Tabelele UGC lipsesc: rulează migrarea 119." : error.message }, { status: 500 });
  return NextResponse.json({ options: data });
}

/** POST { category, label_ro, prompt_en, tags?, meta? } */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const parsed = parseCustomOption(await request.json().catch(() => ({})));
  if (!parsed.value) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { data, error } = await supabaseAdmin.from("ugc_custom_options").insert({ ...parsed.value, created_by: auth.user.email ?? null }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ option: data }, { status: 201 });
}
