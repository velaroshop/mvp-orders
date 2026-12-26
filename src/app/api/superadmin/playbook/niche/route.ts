import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";
import { parseNicheBrief } from "@/lib/playbook/brief";
import { slugify } from "@/lib/playbook/slug";
import { generatePreset } from "@/lib/playbook-generate";

export const maxDuration = 60;

/** POST { name, who, problems?: string[], avoid?: string[] } creates a niche; the visual preset is written by the model */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 80) : "";
  const brief = parseNicheBrief({ who: b.who, problems: b.problems, avoid: b.avoid });
  if (!name || !brief.who) return NextResponse.json({ error: "Scrie numele nișei și cui i se adresează." }, { status: 400 });
  try {
    const preset = await generatePreset(name, brief.who);
    const base = slugify(name);
    const { data: taken } = await supabaseAdmin.from("playbook_niches").select("slug").like("slug", `${base}%`);
    const used = new Set((taken ?? []).map((r) => r.slug as string));
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    const { data: last } = await supabaseAdmin.from("playbook_niches").select("sort").order("sort", { ascending: false }).limit(1);
    const { data, error } = await supabaseAdmin.from("playbook_niches").insert({ slug, name, preset, brief, ready: false, sort: (last?.[0]?.sort ?? 0) + 1 }).select("id").single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ id: data.id }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Eroare" }, { status: 500 });
  }
}
