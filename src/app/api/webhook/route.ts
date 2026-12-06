import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { insertReel, listCategories } from "@/lib/db";
import { categorizeReel } from "@/lib/gemini";
import { fetchThumbnailDataUrl, normalizeInstagramPermalink } from "@/lib/media";

interface MetaAttachment {
  type?: string;
  payload?: {
    url?: string;
    title?: string;
    reel_video_id?: string;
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

      // Look for a shared Reel/post attachment first
      const reelAttachment = attachments.find(
        (att) =>
          att.type === "ig_reel" ||
          att.type === "share" ||
          att.type === "video" ||
          att.type === "image"
      );

      const textUrl = extractUrlFromText(rawText);
      const reelUrl = reelAttachment?.payload?.url || textUrl;

      if (!reelUrl) {
        continue; // Ignore plain chat messages without a Reel or link
      }

      const caption = (reelAttachment?.payload?.title || "").trim();
      const userNote = textUrl ? rawText.replace(textUrl, "").trim() : rawText;
      const permalink =
        normalizeInstagramPermalink(reelUrl) ||
        (textUrl ? normalizeInstagramPermalink(textUrl) : null);

      const thumbnailDataUrl = await fetchThumbnailDataUrl(reelAttachment?.payload?.url);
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
