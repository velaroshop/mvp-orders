import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { syncOrderToHelpship } from "@/lib/helpship-sync";
import { convertPartialToOrder, type PartialConversionInput } from "@/lib/partial-conversion";

export async function POST(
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
    const body = (await request.json()) as PartialConversionInput;

    const result = await convertPartialToOrder(id, activeOrganizationId, body, {
      confirmedBy: (session.user as any).id,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    const order = result.order;

    // Sync order to Helpship (will update status to 'pending' on success)
    console.log("[Partial Confirm] Syncing order to Helpship:", order.id);
    const syncResult = await syncOrderToHelpship(order.id);

    if (!syncResult.success) {
      console.error("[Partial Confirm] Failed to sync to Helpship:", syncResult.error);
      // Don't fail the request, order is created but Helpship sync failed
      // User can manually retry sync later
    } else {
      console.log("[Partial Confirm] ✓ Order synced to Helpship successfully:", {
        orderId: order.id,
        helpshipOrderId: syncResult.helpshipOrderId,
      });
    }

    return NextResponse.json({
      order,
      message: "Partial order confirmed and converted to order",
    });
  } catch (error) {
    console.error("Error in POST /api/partial-orders/[id]/confirm:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
