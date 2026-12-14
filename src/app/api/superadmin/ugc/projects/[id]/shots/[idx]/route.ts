import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/billing-server";
import { SHOTS_PER_PROJECT, updateShot } from "@/lib/ugc-data";

/** PATCH: { line_text?, duration_s?, settings?, touched? } (a new line recomputes the duration unless duration_s is sent) */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; idx: string }> }) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id, idx } = await params;
  const n = Number(idx);
  if (!Number.isInteger(n) || n < 1 || n > SHOTS_PER_PROJECT) return NextResponse.json({ error: "Cadru invalid." }, { status: 400 });
  const body = await request.json().catch(() => ({}));
  const { data, error } = await updateShot(id, n, body);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Cadru negăsit." }, { status: 404 });
  return NextResponse.json({ shot: data });
}
