import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/billing-server";
import { generateBatch } from "@/lib/playbook-generate";
import { isMissingTable } from "@/lib/playbook-data";

export const maxDuration = 120;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST { nicheId, productId?, skip?: string[] } generates the next batch of missing ideas (8 angles) and returns what is left */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const b = await request.json().catch(() => ({}));
  const productId = typeof b.productId === "string" && b.productId ? b.productId : null;
  if (typeof b.nicheId !== "string" || !UUID.test(b.nicheId) || (productId && !UUID.test(productId))) return NextResponse.json({ error: "Date invalide" }, { status: 400 });
  const skip = Array.isArray(b.skip) ? b.skip.filter((x: unknown): x is string => typeof x === "string" && /^V\d{2}$/.test(x)) : [];
  try {
    return NextResponse.json(await generateBatch({ nicheId: b.nicheId, productId, skip }));
  } catch (e) {
    const message = e instanceof Error ? e.message : "Eroare la generare";
    return NextResponse.json({ error: isMissingTable({ message }) ? "Lipsește migrarea 125 (coloanele brief). Rulează-o în Supabase și încearcă din nou." : message }, { status: 500 });
  }
}
