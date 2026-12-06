import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import {
  getLatestRecentReelBySender,
  getReelByIgMessageId,
  insertReel,
  listCategories,
  updateReelCategorization,
} from "@/lib/db";
import { categorizeReel } from "@/lib/gemini";
import { fetchBestThumbnailDataUrl, normalizeInstagramPermalink } from "@/lib/media";

interface MetaAttachment {
  type?: string;
  payload?: {
    url?: string;
    title?: string;
    reel_video_id?: string;
    ig_post_media_id?: string;
    id?: string;
  };
}

interface MetaMessagingEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
    reply_to?: { mid?: string };
    attachments?: MetaAttachment[];
  };
}

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    id?: string;
    time?: number;
    messaging?: MetaMessagingEvent[];
  }>;
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.META_APP_SECRET;
  if (!appSecret) return true; // Skip check if not configured yet
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");

  const sigBuf = Buffer.from(signatureHeader);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

function extractUrlFromText(text: string | undefined): string | null {
  if (!text) return null;
  const match = text.match(/https?:\/\/(?:www\.)?instagram\.com\/[^\s]+/i);
  return match ? match[0] : null;
}

async function processWebhookPayload(body: MetaWebhookBody): Promise<void> {
  const entries = body.entry || [];

  for (const entry of entries) {
    const events = entry.messaging || [];
    for (const event of events) {
      const msg = event.message;
      if (!msg || msg.is_echo) continue;

      const senderId = event.sender?.id ?? null;
      const igMessageId = msg.mid ?? null;
      const rawText = (msg.text || "").trim();
      const attachments = msg.attachments || [];

      const supportedTypes = new Set([
        "ig_reel",
        "reel",
        "ig_post",
        "share",
        "video",
        "image",
        "ig_story",
        "story_mention",
      ]);

      // Look for any supported Instagram post/reel/media attachment (or any attachment with a URL/title)
      const mediaAttachment =
        attachments.find((att) => att.type && supportedTypes.has(att.type)) ||
        attachments.find((att) => Boolean(att.payload?.url || att.payload?.title));

      const textUrl = extractUrlFromText(rawText);
      const mediaId =
        mediaAttachment?.payload?.ig_post_media_id ||
        mediaAttachment?.payload?.reel_video_id ||
        mediaAttachment?.payload?.id;

      const reelUrl =
        mediaAttachment?.payload?.url ||
        textUrl ||
        (mediaId ? `https://www.instagram.com/` : null);

      if (!reelUrl) {
        // Instagram often sends a Reel's "Write a message..." note as a separate text DM
        // right after the attachment, or the user may swipe-reply to an earlier Reel DM.
        if (rawText && senderId) {
          const replyMid = msg.reply_to?.mid;
          const targetReel = replyMid
            ? await getReelByIgMessageId(replyMid)
            : await getLatestRecentReelBySender(senderId, 120);

          if (targetReel) {
            const combinedNote =
              targetReel.user_note && !replyMid
                ? `${targetReel.user_note} — ${rawText}`
                : rawText;
            const existingCategories = (await listCategories()).map((c) => c.category);
            const aiResult = await categorizeReel({
              caption: targetReel.caption,
              userNote: combinedNote,
              reelUrl: targetReel.permalink || targetReel.reel_url,
              thumbnailDataUrl: targetReel.thumbnail_data_url,
              existingCategories,
            });
            await updateReelCategorization(targetReel.id, {
              ...aiResult,
              userNote: combinedNote,
            });
          }
        }
        continue;
      }

      const caption = (mediaAttachment?.payload?.title || "").trim();
      const userNote = textUrl ? rawText.replace(textUrl, "").trim() : rawText;
      const permalink =
        normalizeInstagramPermalink(reelUrl) ||
        (textUrl ? normalizeInstagramPermalink(textUrl) : null);

      const thumbnailDataUrl = await fetchBestThumbnailDataUrl(
        mediaAttachment?.payload?.url,
        permalink
      );
      const existingCategories = (await listCategories()).map((c) => c.category);

      const aiResult = await categorizeReel({
        caption,
        userNote,
        reelUrl: permalink || reelUrl,
        thumbnailDataUrl,
        existingCategories,
      });

      await insertReel({
        igMessageId,
        senderId,
        reelUrl: permalink || reelUrl,
        permalink,
        caption,
        userNote,
        category: aiResult.category,
        tags: aiResult.tags,
        summary: aiResult.summary,
        thumbnailDataUrl,
      });
    }
  }
}

/**
 * GET /api/webhook
 * Meta one-time verification handshake.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.META_VERIFY_TOKEN;

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

/**
 * POST /api/webhook
 * Receives incoming Instagram DM events from Meta and responds 200 OK immediately.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let body: MetaWebhookBody;
  try {
    body = JSON.parse(rawBody) as MetaWebhookBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const work = processWebhookPayload(body).catch((err) => {
    console.error("Webhook background processing error:", err);
  });

  try {
    waitUntil(work);
  } catch {
    // Fallback outside Vercel runtime
    void work;
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
