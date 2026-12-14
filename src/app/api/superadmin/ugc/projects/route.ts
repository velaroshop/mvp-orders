import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/billing-server";
import { createProject, isMissingTable, listProjects } from "@/lib/ugc-data";

const fail = (error: { code?: string; message?: string }) =>
  NextResponse.json({ error: isMissingTable(error) ? "Tabelele UGC lipsesc: rulează migrarea 119." : error.message }, { status: 500 });

/** GET /api/superadmin/ugc/projects?archived=1 */
export async function GET(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { data, error } = await listProjects(new URL(request.url).searchParams.get("archived") === "1");
  if (error) return fail(error);
  return NextResponse.json({ projects: data });
}

/** POST /api/superadmin/ugc/projects  { name, product_name, packaging_name?, landing_url? } (creates the 4 shots) */
export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const { error, project, shots } = await createProject(body, auth.user.email ?? null);
  if (error || !project) return fail(error ?? { message: "Nu am putut crea proiectul." });
  return NextResponse.json({ project, shots }, { status: 201 });
}
