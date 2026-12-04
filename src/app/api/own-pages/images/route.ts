import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/superadmin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUCKET = "landing-pages";
const PAGE_SIZE = 48;
// The storage list call returns at most 1000 entries per request; the library is far from that today
const LIST_LIMIT = 1000;

/**
 * GET /api/own-pages/images?q=&offset= (superadmin only)
 * Images uploaded to the organization's folder of the "landing-pages" bucket, newest first. q filters by file name
 * (substring). Share-preview images live in a subfolder and are not listed.
 */
export async function GET(request: NextRequest) {
  const guard = await requireSuperadmin();
  if (!guard.ok) return guard.response;

  const q = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const offset = Math.max(0, Number(request.nextUrl.searchParams.get("offset")) || 0);

  const { data, error } = await supabaseAdmin.storage.from(BUCKET).list(guard.organizationId, {
    limit: LIST_LIMIT,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error) {
    console.error("[Own Pages] image list failed:", error.message);
    return NextResponse.json({ error: "Nu am putut citi imaginile" }, { status: 500 });
  }

  // Folders come back without an id; domain favicons share the folder and are not page images
  const files = (data ?? []).filter((f) => f.id && !f.name.startsWith("favicon-") && /\.(webp|jpe?g|png|gif|avif)$/i.test(f.name) && (!q || f.name.toLowerCase().includes(q)));
  const items = files.slice(offset, offset + PAGE_SIZE).map((f) => ({
    name: f.name,
    url: supabaseAdmin.storage.from(BUCKET).getPublicUrl(`${guard.organizationId}/${f.name}`).data.publicUrl,
    createdAt: f.created_at,
    bytes: (f.metadata as { size?: number } | null)?.size ?? null,
  }));
  return NextResponse.json({ items, total: files.length, hasMore: offset + PAGE_SIZE < files.length });
}
