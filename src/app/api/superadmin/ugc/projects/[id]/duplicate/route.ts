import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/billing-server";
import { duplicateProject } from "@/lib/ugc-data";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const { error, project, shots } = await duplicateProject(id, auth.user.email ?? null);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!project) return NextResponse.json({ error: "Proiect negăsit." }, { status: 404 });
  return NextResponse.json({ project, shots }, { status: 201 });
}
