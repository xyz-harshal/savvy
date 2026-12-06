export const STARTER_CATEGORIES = [
  "Coding",
  "Design",
  "Cooking",
  "Fitness",
  "Travel",
  "Finance",
  "Comedy",
  "Learning",
  "Music",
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
