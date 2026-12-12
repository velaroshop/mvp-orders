import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { HelpshipClient } from "@/lib/helpship";
import { getHelpshipCredentials } from "@/lib/helpship-credentials";

export const dynamic = "force-dynamic";

/**
 * Post code suggested by Helpship for the address of the order, as sent to Helpship.
 * Read only: the search never changes the address in Helpship.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const [session, { id: orderId }] = await Promise.all([getServerSession(authOptions), params]);
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const organizationId = (session.user as any).activeOrganizationId;
    if (!organizationId) return NextResponse.json({ error: "No active organization" }, { status: 400 });

    // Off by default: each organization turns it on in Settings, and when off Helpship is not called at all
    const { data: setting } = await supabaseAdmin.from("settings").select("show_helpship_postcode").eq("organization_id", organizationId).maybeSingle();
    if (setting?.show_helpship_postcode !== true) return NextResponse.json({ suggestions: [], isConfident: false, disabled: true });

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("helpship_order_id, organization_id")
      .eq("id", orderId)
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    if (!order.helpship_order_id) return NextResponse.json({ suggestions: [], isConfident: false });

    const client = new HelpshipClient(await getHelpshipCredentials(organizationId));
    const hsOrder = await client.getOrder(order.helpship_order_id);
    const addressId = hsOrder?.mailingAddress?.id;
    if (!addressId) return NextResponse.json({ suggestions: [], isConfident: false });

    const found = await client.searchPostCode(addressId);
    // The address Helpship searched on, so the modal can tell when it was edited since
    const a = hsOrder.mailingAddress;
    return NextResponse.json({ ...found, searchedAddress: { address: a.addressLine1 ?? a.street ?? "", city: a.city ?? "", county: a.province ?? "" } });
  } catch (error) {
    console.error("[Helpship postcode] failed:", error);
    // A suggestion is only a help: the modal works without it
    return NextResponse.json({ suggestions: [], isConfident: false, error: "Helpship nu a răspuns" });
  }
}
