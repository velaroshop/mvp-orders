import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/billing-server";
import { parseNicheBrief, parseProductBrief } from "@/lib/playbook/brief";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** PUT { nicheId, productId?, brief } saves the facts the AI may use. Existing ideas are not touched. */
export async function PUT(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  const productId = typeof b.productId === "string" && b.productId ? b.productId : null;
  if (typeof b.nicheId !== "string" || !UUID.test(b.nicheId) || (productId && !UUID.test(productId))) return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  const { error } = productId
    ? await supabaseAdmin.from("playbook_products").update({ brief: parseProductBrief(b.brief), updated_at: new Date().toISOString() }).eq("id", productId).eq("niche_id", b.nicheId)
    : await supabaseAdmin.from("playbook_niches").update({ brief: parseNicheBrief(b.brief), updated_at: new Date().toISOString() }).eq("id", b.nicheId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
