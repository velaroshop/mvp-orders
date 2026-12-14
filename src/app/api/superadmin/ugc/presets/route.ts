import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";
import { listPresets } from "@/lib/ugc-data";

export async function GET() {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { data, error } = await listPresets();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ presets: data });
}

/** POST { name, beat?, settings } */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  if (!name) return NextResponse.json({ error: "Numele presetului e obligatoriu." }, { status: 400 });
  const beat = ["hook", "pain", "demo", "cta"].includes(body.beat) ? body.beat : null;
  const settings = body.settings && typeof body.settings === "object" && !Array.isArray(body.settings) ? body.settings : {};
  const { data, error } = await supabaseAdmin.from("ugc_presets").insert({ name, beat, settings, created_by: auth.user.email ?? null }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ preset: data }, { status: 201 });
}
