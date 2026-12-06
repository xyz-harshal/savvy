export const STARTER_CATEGORIES = [
  "Anime",
  "Movies & TV",
  "Gaming",
  "Tech & AI",
  "Coding",
  "Design",
  "Photography",
  "Cooking",
  "Fitness",
  "Fashion",
  "Travel",
  "Finance",
  "Productivity",
  "Learning",
  "Comedy",
  "Music",
  "Art",
  "Sports",
  "Cars & Bikes",
  "Lifestyle",
  "Other",
] as const;

export interface ReelRecord {
  id: number;
  ig_message_id: string | null;
  sender_id: string | null;
  reel_url: string;
  permalink: string | null;
  caption: string;
  user_note: string;
  category: string;
  tags: string[];
  summary: string;
  thumbnail_data_url: string | null;
  created_at: string;
}

export interface CategorizationResult {
  category: string;
  tags: string[];
  summary: string;
}
