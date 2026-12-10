import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { authorizedTarget, transcribeVoice, validMediaSignature } from "@/lib/whatsapp-media";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST /api/whatsapp-media/transcribe?kind&id&m&s&t - transcribes one voice note, only when somebody presses the button. Nothing is stored. */
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const organizationId = (session?.user as { activeOrganizationId?: string } | undefined)?.activeOrganizationId;
  if (!session?.user || !organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = new URL(request.url).searchParams;
  const messageSid = q.get("m") || "";
  const mediaSid = q.get("s") || "";
  const allowed = await authorizedTarget(q.get("kind"), q.get("id"), organizationId);
  if (!allowed || !validMediaSignature(allowed.kind, allowed.id, messageSid, mediaSid, q.get("t") || "")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    return NextResponse.json({ transcript: await transcribeVoice(messageSid, mediaSid) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Transcrierea nu a reușit." }, { status: 502 });
  }
}
