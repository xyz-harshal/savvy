const MAX_THUMBNAIL_BYTES = 450 * 1024; // 450 KB cap to keep Neon DB lean

/**
 * Downloads an image URL and encodes it as a base64 data URL.
 * Skips non-image responses (like .mp4 video streams) and oversized files.
 */
export async function fetchThumbnailDataUrl(url: string | undefined | null): Promise<string | null> {
  if (!url) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; VestronBot/1.0)",
      },
    });
    clearTimeout(timer);

    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      return null;
    }

    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > MAX_THUMBNAIL_BYTES) {
      return null;
    }

    const arrayBuffer = await res.arrayBuffer();
    if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_THUMBNAIL_BYTES) {
      return null;
    }

    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const mime = contentType.split(";")[0].trim();
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  }
}

/**
 * Extracts a clean Instagram permalink (e.g. https://www.instagram.com/reel/XYZ/)
 * if the URL points to an Instagram Reel or Post.
 */
export function normalizeInstagramPermalink(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes("instagram.com")) return null;
    const match = parsed.pathname.match(/^\/(reel|reels|p)\/([A-Za-z0-9_-]+)/);
    if (!match) return null;
    const kind = match[1] === "reels" ? "reel" : match[1];
    return `https://www.instagram.com/${kind}/${match[2]}/`;
  } catch {
    return null;
  }
}

/**
 * Builds the official Instagram /embed/ URL for iframe playback when a permalink exists.
 */
export function getInstagramEmbedUrl(url: string): string | null {
  const permalink = normalizeInstagramPermalink(url);
  if (!permalink) return null;
  return `${permalink}embed/`;
}
