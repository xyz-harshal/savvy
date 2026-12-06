CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  must_change_pin BOOLEAN NOT NULL DEFAULT TRUE,
  ig_sender_id TEXT UNIQUE,
  pair_code TEXT UNIQUE,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reels (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_reels_user_id ON reels (user_id);
CREATE INDEX IF NOT EXISTS idx_reels_category ON reels (category);
CREATE INDEX IF NOT EXISTS idx_reels_created_at ON reels (created_at DESC);
