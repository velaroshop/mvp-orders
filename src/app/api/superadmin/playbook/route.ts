import { NextResponse } from "next/server";
import { requireSuperadmin } from "@/lib/billing-server";
import { isMissingTable, loadPlaybook } from "@/lib/playbook-data";

export async function GET() {
  const auth = await requireSuperadmin();
  if ("error" in auth) return auth.error;
  const { data, error } = await loadPlaybook(auth.user.email ?? "");
  if (error) return NextResponse.json({ error: isMissingTable(error) ? "Lipsesc tabele sau coloane Playbook: rulează migrările 124 și 125." : error.message }, { status: 500 });
  return NextResponse.json(data);
}
