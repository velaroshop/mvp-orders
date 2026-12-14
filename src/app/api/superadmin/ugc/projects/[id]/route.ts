import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/billing-server";
import { deleteProject, getProject, updateProject } from "@/lib/ugc-data";

type Ctx = { params: Promise<{ id: string }> };

/** GET: project + its shots */
export async function GET(_req: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const { error, project, shots } = await getProject(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!project) return NextResponse.json({ error: "Proiect negăsit." }, { status: 404 });
  return NextResponse.json({ project, shots });
}

/** PATCH: { name?, product_name?, packaging_name?, landing_url?, archived?, global? } */
export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { data, error } = await updateProject(id, body);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Proiect negăsit." }, { status: 404 });
  return NextResponse.json({ project: data });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const { error } = await deleteProject(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
