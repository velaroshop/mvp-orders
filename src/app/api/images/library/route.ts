import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Bucket used by the upsell, product and variation image uploads (/api/upload-image); every file sits under <orgId>/...
const BUCKET = "images";
const PAGE_SIZE = 48;
const MAX_DEPTH = 3;
const LIST_LIMIT = 1000;

interface Found {
  path: string;
  createdAt: string | null;
  bytes: number | null;
}

async function listFolder(folder: string, depth: number): Promise<Found[]> {
  const { data } = await supabaseAdmin.storage.from(BUCKET).list(folder, { limit: LIST_LIMIT });
  const found: Found[] = [];
  const subfolders: string[] = [];
  for (const item of data ?? []) {
    const path = `${folder}/${item.name}`;
    if (!item.id) subfolders.push(path);
    else if (/\.(webp|jpe?g|png|gif|avif)$/i.test(item.name)) {
      found.push({ path, createdAt: item.created_at ?? null, bytes: (item.metadata as { size?: number } | null)?.size ?? null });
    }
  }
  if (depth < MAX_DEPTH) {
    const nested = await Promise.all(subfolders.map((sub) => listFolder(sub, depth + 1)));
    for (const files of nested) found.push(...files);
  }
  return found;
}

/**
 * GET /api/images/library?q=&offset= (any member of the active organization)
 * Images of the ACTIVE organization only (its own folder of the "images" bucket, subfolders included), newest first.
 * q filters by path (substring). The organization comes from the session, never from the request.
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const organizationId = session?.user?.activeOrganizationId;
  if (!organizationId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const q = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const offset = Math.max(0, Number(request.nextUrl.searchParams.get("offset")) || 0);

  const all = await listFolder(organizationId, 0);
  const files = all
    .map((f) => ({ ...f, name: f.path.slice(organizationId.length + 1) }))
    .filter((f) => !q || f.name.toLowerCase().includes(q))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));

  const items = files.slice(offset, offset + PAGE_SIZE).map((f) => ({
    name: f.name,
    url: supabaseAdmin.storage.from(BUCKET).getPublicUrl(f.path).data.publicUrl,
    createdAt: f.createdAt,
    bytes: f.bytes,
  }));
  return NextResponse.json({ items, total: files.length, hasMore: offset + PAGE_SIZE < files.length });
}
