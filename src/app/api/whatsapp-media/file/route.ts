import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { authorizedTarget, fetchTwilioMedia, validMediaSignature } from "@/lib/whatsapp-media";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * GET /api/whatsapp-media/file?kind&id&m&s&t - one image or voice note. The file stays at Twilio: it is read there with the account
 * credentials and streamed to the browser, so the Twilio link is never exposed and nothing is copied to our own storage.
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const organizationId = (session?.user as { activeOrganizationId?: string } | undefined)?.activeOrganizationId;
  if (!session?.user || !organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const kind = q.get("kind");
  const id = q.get("id");
  const messageSid = q.get("m") || "";
  const mediaSid = q.get("s") || "";
  const allowed = await authorizedTarget(kind, id, organizationId);
  if (!allowed || !validMediaSignature(allowed.kind, allowed.id, messageSid, mediaSid, q.get("t") || "")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const upstream = await fetchTwilioMedia(messageSid, mediaSid, request.headers.get("range"));
  if (!upstream) return NextResponse.json({ error: "Twilio not configured" }, { status: 503 });
  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json({ error: "File no longer available" }, { status: upstream.status === 404 ? 404 : 502 });
  }

  const out = new Headers({ "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
  for (const name of ["content-type", "content-length", "content-range"]) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers: out });
}
