import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { cleanProfileName } from "@/lib/profile-name";

/** PUT { name } - the logged-in user changes their own display name (the email cannot be changed here) */
export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const cleaned = cleanProfileName(body.name);
  if ("error" in cleaned) return NextResponse.json({ error: cleaned.error }, { status: 400 });

  const { error } = await supabaseAdmin.from("users").update({ name: cleaned.name }).eq("id", userId);
  if (error) {
    console.error("Error saving profile name:", error);
    return NextResponse.json({ error: "Nu am putut salva numele." }, { status: 500 });
  }
  return NextResponse.json({ name: cleaned.name });
}
