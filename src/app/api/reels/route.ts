import { NextRequest, NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth";
import { insertReel, listCategories, listReels } from "@/lib/db";
import { categorizeReel } from "@/lib/gemini";
import { fetchBestThumbnailDataUrl, normalizeInstagramPermalink } from "@/lib/media";

export async function GET(req: NextRequest) {
  const user = await requireActiveUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || undefined;
  const query = searchParams.get("q") || undefined;

  try {
    const [reels, categories] = await Promise.all([
      listReels({ userId: user.id, category, query }),
      listCategories(user.id),
    ]);
    return NextResponse.json({ reels, categories });
  } catch (error) {
    console.error("Failed to fetch reels:", error);
    return NextResponse.json({ error: "Database error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await requireActiveUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { url?: string; caption?: string; userNote?: string };
  try {
    body = (await req.json()) as { url?: string; caption?: string; userNote?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const rawUrl = (body.url || "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "Reel URL is required" }, { status: 400 });
  }

  try {
    new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Please enter a valid URL" }, { status: 400 });
  }

  const permalink = normalizeInstagramPermalink(rawUrl);
  const caption = (body.caption || "").trim();
  const userNote = (body.userNote || "").trim();

  try {
    const [existingCategoriesResult, thumbnailDataUrl] = await Promise.all([
      listCategories(user.id),
      fetchBestThumbnailDataUrl(rawUrl, permalink),
    ]);
    const existingCategories = existingCategoriesResult.map((c) => c.category);
    const aiResult = await categorizeReel({
      caption,
      userNote,
      reelUrl: permalink || rawUrl,
      thumbnailDataUrl,
      existingCategories,
    });

    const reel = await insertReel({
      userId: user.id,
      reelUrl: permalink || rawUrl,
      permalink,
      caption,
      userNote,
      category: aiResult.category,
      tags: aiResult.tags,
      summary: aiResult.summary,
      thumbnailDataUrl,
    });

    return NextResponse.json({ reel }, { status: 201 });
  } catch (error) {
    console.error("Failed to add reel:", error);
    return NextResponse.json({ error: "Failed to save reel" }, { status: 500 });
  }
}
