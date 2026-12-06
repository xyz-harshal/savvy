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

export interface PublicVaultInfo {
  username: string;
  display_name: string;
}

export interface UserRecord {
  id: number;
  username: string;
  display_name: string;
  must_change_pin: boolean;
  ig_sender_id: string | null;
  pair_code: string | null;
  is_admin: boolean;
  created_at: string;
}

export interface ReelRecord {
  id: number;
  user_id: number | null;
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
