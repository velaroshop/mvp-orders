import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

/**
 * PATCH /api/partial-orders/[id]/phone - the agent corrects the phone number of a partial order (typos from the customer)
 */
export async function PATCH(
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
      return NextResponse.json({ error: "No active organization" }, { status: 400 });
    }

    const { id } = await params;
    const body = await request.json();
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    if (phone.length !== 10 || !phone.startsWith("07")) {
      return NextResponse.json({ error: "Invalid phone number format" }, { status: 400 });
    }

    const { data, error } = await supabaseAdmin
      .from("partial_orders")
      .update({ phone, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("organization_id", activeOrganizationId)
      .is("converted_to_order_id", null)
      .select("id, phone")
      .maybeSingle();

    if (error) {
      console.error("Error updating partial order phone:", error);
      return NextResponse.json({ error: "Failed to update phone number" }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Partial order not found or already converted to an order" }, { status: 404 });
    }

    return NextResponse.json({ partialOrder: data });
  } catch (error) {
    console.error("Error in PATCH /api/partial-orders/[id]/phone:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
