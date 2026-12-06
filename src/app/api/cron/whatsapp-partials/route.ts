import { NextRequest, NextResponse } from "next/server";
import { sendPartialFinalizeMessages } from "@/lib/whatsapp-partial";

export const maxDuration = 60;

/**
 * Cron (every minute): sends the WhatsApp "finish your order?" message for complete partial orders
 * that are 10+ minutes old and still unanswered. Does nothing while the switch in Settings is off.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const run = await sendPartialFinalizeMessages();
    return NextResponse.json({ success: true, ...run });
  } catch (error) {
    console.error("[Cron] WhatsApp partials failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
