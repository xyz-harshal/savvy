import { NextRequest, NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth";
import {
  deleteReel,
  getReelById,
  listCategories,
  updateReelCategorization,
  updateReelCategory,
} from "@/lib/db";
import { categorizeReel } from "@/lib/gemini";
import { fetchBestThumbnailDataUrl } from "@/lib/media";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireActiveUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  let body: { category?: string; recategorize?: boolean };
  try {
    body = (await req.json()) as { category?: string; recategorize?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.recategorize) {
    const existing = await getReelById(numericId, user.id);
    if (!existing) {
      return NextResponse.json({ error: "Reel not found" }, { status: 404 });
    }

    const categories = await listCategories(user.id);
    const thumbnailDataUrl =
      existing.thumbnail_data_url ||
      (await fetchBestThumbnailDataUrl(existing.reel_url, existing.permalink));

    const aiResult = await categorizeReel({
      caption: existing.caption,
      userNote: existing.user_note,
      reelUrl: existing.permalink || existing.reel_url,
      thumbnailDataUrl,
      existingCategories: categories.map((c) => c.category),
    });

    const updated = await updateReelCategorization(numericId, user.id, {
      ...aiResult,
      thumbnailDataUrl,
    });
    return NextResponse.json({ reel: updated });
  }

  const category = (body.category || "").trim();
  if (!category) {
    return NextResponse.json({ error: "Category is required" }, { status: 400 });
  }

  const updated = await updateReelCategory(numericId, user.id, category.slice(0, 32));
  if (!updated) {
    return NextResponse.json({ error: "Reel not found" }, { status: 404 });
  }

  return NextResponse.json({ reel: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await requireActiveUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const deleted = await deleteReel(numericId, user.id);
  if (!deleted) {
    return NextResponse.json({ error: "Reel not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
