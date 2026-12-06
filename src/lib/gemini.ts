import { GoogleGenAI } from "@google/genai";
import { STARTER_CATEGORIES, type CategorizationResult } from "./types";

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function fallbackCategorize(caption: string, userNote: string): CategorizationResult {
  const text = `${caption} ${userNote}`.toLowerCase();
  const rules: [string, RegExp][] = [
    ["Coding", /\b(code|coding|react|next\.?js|typescript|javascript|python|ai|dev|api|git|css)\b/],
    ["Design", /\b(design|ui|ux|figma|typography|branding|logo|aesthetic|css)\b/],
    ["Cooking", /\b(recipe|cook|pasta|chicken|bake|food|kitchen|meal|protein|dinner)\b/],
    ["Fitness", /\b(gym|workout|fitness|squat|cardio|lift|exercise|abs|running)\b/],
    ["Travel", /\b(travel|trip|flight|hotel|beach|city|vacation|itinerary|explore)\b/],
    ["Finance", /\b(money|invest|stock|crypto|budget|tax|finance|saving|wealth)\b/],
    ["Comedy", /\b(funny|meme|joke|comedy|lol|lmao|skit|prank)\b/],
    ["Learning", /\b(learn|tip|tutorial|guide|how to|study|book|science|history)\b/],
    ["Music", /\b(music|song|guitar|piano|beat|playlist|concert|producer)\b/],
  ];

  for (const [category, pattern] of rules) {
    if (pattern.test(text)) {
      return {
        category,
        tags: [category.toLowerCase()],
        summary: (userNote || caption || "Saved Instagram Reel").slice(0, 140),
      };
    }
  }

  return {
    category: "Other",
    tags: ["reel"],
    summary: (userNote || caption || "Saved Instagram Reel").slice(0, 140),
  };
}

export async function categorizeReel(input: {
  caption?: string;
  userNote?: string;
  reelUrl?: string;
  thumbnailDataUrl?: string | null;
}): Promise<CategorizationResult> {
  const caption = (input.caption || "").trim();
  const userNote = (input.userNote || "").trim();
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return fallbackCategorize(caption, userNote);
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const prompt = [
      "You organize saved Instagram Reels into a clean personal library.",
      `Preferred starter categories: ${STARTER_CATEGORIES.join(", ")}.`,
      "Pick the single best matching category from that list. Only create a new concise 1-2 word Title-Case category if none of the starter categories fit well.",
      "If the user provided a personal note, prioritize its intent.",
      "Return ONLY valid JSON with this exact shape:",
      '{"category": "string", "tags": ["tag1", "tag2"], "summary": "1 short sentence"}',
      "",
      `User Note: ${userNote || "(none)"}`,
      `Reel Caption: ${caption || "(none)"}`,
      `Reel URL: ${input.reelUrl || "(none)"}`,
    ].join("\n");

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
      { text: prompt },
    ];

    if (input.thumbnailDataUrl) {
      const imagePart = parseDataUrl(input.thumbnailDataUrl);
      if (imagePart) {
        parts.push({ inlineData: imagePart });
      }
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const raw = response.text?.trim() || "";
    const parsed = JSON.parse(raw) as Partial<CategorizationResult>;

    const category =
      typeof parsed.category === "string" && parsed.category.trim()
        ? parsed.category.trim().slice(0, 32)
        : "Other";

    const tags = Array.isArray(parsed.tags)
      ? parsed.tags
          .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
          .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
          .slice(0, 5)
      : [];

    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 200)
        : (userNote || caption || "Saved Instagram Reel").slice(0, 200);

    return { category, tags, summary };
  } catch (error) {
    console.error("Gemini categorization failed, using fallback:", error);
    return fallbackCategorize(caption, userNote);
  }
}
