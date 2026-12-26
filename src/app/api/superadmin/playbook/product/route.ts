import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";
import { parseProductBrief } from "@/lib/playbook/brief";
import { slugify } from "@/lib/playbook/slug";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST { nicheId, name, what, facts, usage, sales, objections, avoid } adds a product to a niche */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 80) : "";
  const brief = parseProductBrief(b);
  if (typeof b.nicheId !== "string" || !UUID.test(b.nicheId) || !name || !brief.what || brief.facts.length === 0) {
    return NextResponse.json({ error: "Scrie numele, ce este produsul și cel puțin un fapt despre el." }, { status: 400 });
  }
  const base = slugify(name);
  const { data: taken } = await supabaseAdmin.from("playbook_products").select("slug").eq("niche_id", b.nicheId).like("slug", `${base}%`);
  const used = new Set((taken ?? []).map((r) => r.slug as string));
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  const { data, error } = await supabaseAdmin.from("playbook_products").insert({ niche_id: b.nicheId, slug, name, brief, ready: false }).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ id: data.id }, { status: 201 });
}
