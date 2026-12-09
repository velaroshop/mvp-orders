import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { logAudit } from "@/lib/audit-log";
import { vatConfirmationMatches } from "@/lib/vat-confirmation";

/**
 * PUT /api/settings/vat
 * Update VAT settings (vat_enabled). Owner only, and the typed confirmation phrase must match the new state.
 */
export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeOrganizationId = (session.user as any).activeOrganizationId;
    const userId = (session.user as any).id;

    if (!activeOrganizationId) {
      return NextResponse.json(
        { error: "No active organization" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { vatEnabled, confirmText } = body;

    if (typeof vatEnabled !== "boolean") {
      return NextResponse.json(
        { error: "vatEnabled must be a boolean" },
        { status: 400 }
      );
    }

    // Only the owner of the organization may change the VAT status
    const { data: member } = await supabaseAdmin
      .from("organization_members")
      .select("role")
      .eq("organization_id", activeOrganizationId)
      .eq("user_id", userId)
      .single();

    if (!member || member.role !== "owner") {
      return NextResponse.json(
        { error: "Doar proprietarul organizației poate modifica statutul de TVA." },
        { status: 403 }
      );
    }

    if (!vatConfirmationMatches(vatEnabled, confirmText)) {
      return NextResponse.json(
        { error: "Textul de confirmare nu este corect." },
        { status: 400 }
      );
    }

    // Check if settings exist (and what the value was)
    const { data: existingSettings } = await supabaseAdmin
      .from("settings")
      .select("id, vat_enabled")
      .eq("organization_id", activeOrganizationId)
      .maybeSingle();

    const oldValue = existingSettings?.vat_enabled ?? false;
    if (existingSettings && oldValue === vatEnabled) {
      return NextResponse.json({ success: true, unchanged: true });
    }

    const updateData = {
      vat_enabled: vatEnabled,
      updated_at: new Date().toISOString(),
    };

    if (existingSettings) {
      const { error } = await supabaseAdmin
        .from("settings")
        .update(updateData)
        .eq("organization_id", activeOrganizationId);

      if (error) {
        throw new Error(`Failed to update VAT settings: ${error.message}`);
      }
    } else {
      const { error } = await supabaseAdmin
        .from("settings")
        .insert({
          organization_id: activeOrganizationId,
          ...updateData,
        });

      if (error) {
        throw new Error(`Failed to create VAT settings: ${error.message}`);
      }
    }

    await logAudit({
      organizationId: activeOrganizationId,
      userId,
      userEmail: (session.user as any).email,
      entityType: "settings",
      entityId: activeOrganizationId,
      action: "update",
      changes: { vat_enabled: { old: oldValue, new: vatEnabled } },
      metadata: { name: "Setări TVA" },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving VAT settings:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
