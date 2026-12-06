CREATE TABLE IF NOT EXISTS reels (
  id SERIAL PRIMARY KEY,
  ig_message_id TEXT UNIQUE,
  sender_id TEXT,
  reel_url TEXT NOT NULL,
  permalink TEXT,
  caption TEXT NOT NULL DEFAULT '',
  user_note TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Other',
  tags TEXT[] NOT NULL DEFAULT '{}',
  summary TEXT NOT NULL DEFAULT '',
  thumbnail_data_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reels_category ON reels (category);
CREATE INDEX IF NOT EXISTS idx_reels_created_at ON reels (created_at DESC);
