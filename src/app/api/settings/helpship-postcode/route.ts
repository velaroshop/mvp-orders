import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

/**
 * PUT /api/settings/helpship-postcode
 * Show or hide the post code suggested by Helpship in the order confirm modal (owner or admin of the organization).
 */
export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const organizationId = (session.user as any).activeOrganizationId;
    const role = (session.user as any).activeRole;
    if (!organizationId) return NextResponse.json({ error: "No active organization" }, { status: 400 });
    if (!["owner", "admin"].includes(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { enabled } = await request.json();
    if (typeof enabled !== "boolean") return NextResponse.json({ error: "enabled must be a boolean" }, { status: 400 });

    const { data: existing } = await supabaseAdmin.from("settings").select("id").eq("organization_id", organizationId).maybeSingle();
    const updateData = { show_helpship_postcode: enabled, updated_at: new Date().toISOString() };
    const { error } = existing
      ? await supabaseAdmin.from("settings").update(updateData).eq("organization_id", organizationId)
      : await supabaseAdmin.from("settings").insert({ organization_id: organizationId, ...updateData });
    if (error) throw new Error(error.message);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving Helpship post code setting:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
