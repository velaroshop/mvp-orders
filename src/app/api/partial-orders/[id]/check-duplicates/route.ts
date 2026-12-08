import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeOrganizationId = (session.user as any).activeOrganizationId;

    if (!activeOrganizationId) {
      return NextResponse.json(
        { error: "No active organization" },
        { status: 400 }
      );
    }

    const { id } = await params;

    // Get the partial order to check (including landing_key for store lookup)
    const { data: partialOrder, error: partialError } = await supabaseAdmin
      .from("partial_orders")
      .select("phone, landing_key")
      .eq("id", id)
      .eq("organization_id", activeOrganizationId)
      .single();

    if (partialError || !partialOrder) {
      return NextResponse.json(
        { error: "Partial order not found" },
        { status: 404 }
      );
    }

    // The agent can check a corrected number before (or without) saving it: ?phone=... overrides the saved one
    const phoneOverride = new URL(request.url).searchParams.get("phone")?.replace(/\D/g, "");
    const phone = phoneOverride || partialOrder.phone;

    if (!phone) {
      return NextResponse.json({
        hasOrders: false,
        hasPartials: false,
        ordersCount: 0,
        partialsCount: 0,
      });
    }

    // Get duplicate check days from organization setting
    const { data: orgData } = await supabaseAdmin
      .from("organizations")
      .select("duplicate_check_days")
      .eq("id", activeOrganizationId)
      .single();

    const duplicateCheckDays = (orgData as any)?.duplicate_check_days || 14;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - duplicateCheckDays);

    // Check for existing orders with same phone in last X days
    const { data: orders, error: ordersError } = await supabaseAdmin
      .from("orders")
      .select("id, created_at, status, order_number")
      .eq("organization_id", activeOrganizationId)
      .eq("phone", phone)
      .gte("created_at", cutoffDate.toISOString())
      .order("created_at", { ascending: false });

    return NextResponse.json({
      hasOrders: (orders?.length || 0) > 0,
      ordersCount: orders?.length || 0,
      orders: orders || [],
      duplicateCheckDays,
    });
  } catch (error) {
    console.error("Error in GET /api/partial-orders/[id]/check-duplicates:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
