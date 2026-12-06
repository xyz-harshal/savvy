import { GoogleGenAI } from "@google/genai";
import { STARTER_CATEGORIES, type CategorizationResult } from "./types";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function extractHashtags(text: string): string[] {
  const matches = text.match(/#([A-Za-z0-9_]+)/g) || [];
  return Array.from(
    new Set(matches.map((tag) => tag.slice(1).toLowerCase()))
  ).slice(0, 5);
}

function fallbackCategorize(caption: string, userNote: string): CategorizationResult {
  const text = `${caption} ${userNote}`.toLowerCase();
  const hashtags = extractHashtags(`${caption} ${userNote}`);

  const rules: [string, RegExp][] = [
    ["Anime", /\b(anime|manga|otaku|berserk|naruto|onepiece|jujutsu|myheroacademia|shonen|seinen)\b/],
    ["Gaming", /\b(game|gaming|ps5|xbox|nintendo|valorant|minecraft|gta|esports|steam)\b/],
    ["Movies & TV", /\b(movie|film|cinema|netflix|series|trailer|actor|show|kdrama)\b/],
    ["Coding", /\b(code|coding|react|next\.?js|typescript|javascript|python|dev|api|git|css|programming)\b/],
    ["Tech & AI", /\b(tech|ai|chatgpt|gemini|gadget|iphone|android|laptop|software|robot)\b/],
    ["Design", /\b(design|ui|ux|figma|typography|branding|logo|aesthetic)\b/],
    ["Photography", /\b(photo|photography|camera|lens|lightroom|preset|cinematography)\b/],
    ["Cooking", /\b(recipe|cook|cooking|pasta|chicken|bake|food|kitchen|meal|protein|dinner)\b/],
    ["Fitness", /\b(gym|workout|fitness|squat|cardio|lift|exercise|abs|running|calisthenics)\b/],
    ["Fashion", /\b(outfit|fashion|style|streetwear|sneakers|fitcheck|ootd|skincare)\b/],
    ["Travel", /\b(travel|trip|flight|hotel|beach|city|vacation|itinerary|explore)\b/],
    ["Finance", /\b(money|invest|stock|crypto|budget|tax|finance|saving|wealth)\b/],
    ["Productivity", /\b(productivity|notion|habit|routine|focus|time management|desk setup)\b/],
    ["Comedy", /\b(funny|meme|joke|comedy|lol|lmao|skit|prank)\b/],
    ["Learning", /\b(learn|tip|tutorial|guide|how to|study|book|science|history)\b/],
    ["Music", /\b(music|song|guitar|piano|beat|playlist|concert|producer)\b/],
    ["Art", /\b(art|drawing|sketch|paint|illustration|digital art|3d)\b/],
    ["Sports", /\b(football|soccer|basketball|nba|cricket|f1|ufc|tennis|athlete)\b/],
    ["Cars & Bikes", /\b(car|cars|supercar|motorcycle|bike|drift|engine|jdm)\b/],
  ];

  for (const [category, pattern] of rules) {
    if (pattern.test(text)) {
      return {
        category,
        tags: hashtags.length > 0 ? hashtags : [category.toLowerCase()],
        summary: (userNote || caption || "Saved Instagram Reel").slice(0, 140),
      };
    }
  }

  return {
    category: "Other",
    tags: hashtags.length > 0 ? hashtags : ["reel"],
    summary: (userNote || caption || "Saved Instagram Reel").slice(0, 140),
  };
}

export async function categorizeReel(input: {
  caption?: string;
  userNote?: string;
  reelUrl?: string;
  thumbnailDataUrl?: string | null;
  existingCategories?: string[];
}): Promise<CategorizationResult> {
  const caption = (input.caption || "").trim();
  const userNote = (input.userNote || "").trim();
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return fallbackCategorize(caption, userNote);
  }

  const knownCategories = Array.from(
    new Set([
      ...(input.existingCategories || []).filter((c) => c && c !== "Other"),
      ...STARTER_CATEGORIES.filter((c) => c !== "Other"),
    ])
  );

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

    const prompt = [
      "You organize saved Instagram Reels into a clean, smart personal library.",
      `Existing categories in the user's library: ${knownCategories.join(", ")}.`,
      "Pick the single best matching category from that list, OR invent a new concise 1-2 word Title-Case category (like 'Anime', 'Skincare', 'Pets', 'DIY', 'History') whenever a more specific category fits better.",
      "Avoid using 'Other' unless there is genuinely zero clue about the topic.",
      "If the user provided a personal note, prioritize its intent.",
      "Generate 2-5 concise lowercase tags (without #) and write a helpful 1-sentence summary (do NOT just copy raw hashtags verbatim).",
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
      model,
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
