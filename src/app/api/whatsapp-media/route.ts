import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { authorizedTarget, listCustomerMedia } from "@/lib/whatsapp-media";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * GET /api/whatsapp-media?kind=order|partial&id=... - the images and voice notes the customer sent on WhatsApp, read live from Twilio
 * (nothing is stored here). Opened only when somebody looks at the reply of an order or partial order.
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const organizationId = (session?.user as { activeOrganizationId?: string } | undefined)?.activeOrganizationId;
  if (!session?.user || !organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  const allowed = await authorizedTarget(url.searchParams.get("kind"), url.searchParams.get("id"), organizationId);
  if (!allowed) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const items = await listCustomerMedia(allowed.kind, allowed.id, allowed.target);
    return NextResponse.json({ items });
  } catch (err) {
    console.error("[WhatsApp Media] Lookup failed:", err);
    return NextResponse.json({ error: "Nu s-au putut citi fișierele de la Twilio." }, { status: 502 });
  }
}
