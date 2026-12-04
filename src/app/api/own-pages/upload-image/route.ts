import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { requireSuperadmin } from "@/lib/superadmin-guard";
import { processPageImage, processShareImage } from "@/lib/process-page-image";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Dedicated public bucket for own landing pages (migration 091): WebP only, small files
const BUCKET = "landing-pages";

/** File name from the original one: lowercase, no diacritics, only a-z 0-9 and dashes, max 60 chars ("Before After!.jpg" -> "before-after") */
function slugifyName(original: string): string {
  const base = original.replace(/\.[^./\\]+$/, "");
  const slug = base
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "imagine";
}

/** First free name in the folder: "name.webp", then "name-1.webp", "name-2.webp", ... */
async function freeFileName(folder: string, slug: string, ext: string): Promise<string> {
  const taken = new Set<string>();
  const { data } = await supabaseAdmin.storage.from(BUCKET).list(folder, { search: slug, limit: 1000 });
  for (const item of data ?? []) taken.add(item.name);
  let name = `${slug}.${ext}`;
  for (let n = 1; taken.has(name); n++) name = `${slug}-${n}.${ext}`;
  return name;
}

/**
 * POST /api/own-pages/upload-image (superadmin only)
 * multipart/form-data: file (jpg/png/webp/gif/avif), maxWidth (optional, default 800), share (optional "1": share-preview
 * image, cropped to 1200x630 and stored as JPEG)
 * The image is shrunk and re-encoded as WebP, stored in the public "landing-pages" bucket under the
 * organization's folder, and the public URL plus the final size are returned (so image blocks can reserve their space).
 */
export async function POST(request: NextRequest) {
  const guard = await requireSuperadmin();
  if (!guard.ok) return guard.response;

  try {
    const form = (await request.formData()) as unknown as globalThis.FormData;
    const file = form.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Lipsește fișierul" }, { status: 400 });
    }
    const maxWidth = Number(form.get("maxWidth")) || 800;
    const share = form.get("share") === "1";

    const original = Buffer.from(await (file as File).arrayBuffer());
    let processed;
    try {
      processed = share ? await processShareImage(original) : await processPageImage(original, maxWidth);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Imagine invalidă" }, { status: 400 });
    }

    // Share-preview images live in their own subfolder so they stay out of the image library
    const folder = share ? `${guard.organizationId}/share` : guard.organizationId;
    const ext = share ? "jpg" : "webp";
    const slug = slugifyName((file as File).name || "");
    let path = `${folder}/${await freeFileName(folder, slug, ext)}`;
    let uploadError: { message: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await supabaseAdmin.storage.from(BUCKET).upload(path, processed.buffer, {
        contentType: share ? "image/jpeg" : "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
      uploadError = result.error;
      if (!uploadError || !/already exists|duplicate/i.test(uploadError.message)) break;
      // Lost a race for the same name: fall back to a unique suffix
      path = `${folder}/${slug}-${randomUUID().slice(0, 6)}.${ext}`;
    }
    if (uploadError) {
      console.error("[Own Pages] image upload failed:", uploadError.message);
      const missingBucket = /bucket not found/i.test(uploadError.message);
      return NextResponse.json(
        { error: missingBucket ? "Bucket-ul „landing-pages” nu există încă: rulează migrarea 091 în Supabase." : "Încărcarea a eșuat" },
        { status: 500 },
      );
    }

    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);

    return NextResponse.json({
      url: publicUrl,
      width: processed.width,
      height: processed.height,
      animated: processed.animated,
      bytes: processed.buffer.length,
      originalBytes: original.length,
    });
  } catch (error) {
    console.error("[Own Pages] image upload error:", error);
    return NextResponse.json({ error: "Eroare la procesarea imaginii" }, { status: 500 });
  }
}
