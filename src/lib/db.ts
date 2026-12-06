import { neon } from "@neondatabase/serverless";
import type { ReelRecord } from "./types";

let schemaPromise: Promise<void> | null = null;

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

/**
 * Ensures the reels table and indexes exist on first run.
 * Deduplicates concurrent calls so Postgres doesn't hit a SERIAL sequence race.
 */
export async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = getSql();
      try {
        await sql`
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
          )
        `;
      } catch (err: unknown) {
        // Ignore Postgres race if another serverless instance created the table simultaneously
        const code = (err as { code?: string })?.code;
        if (code !== "23505" && code !== "42P07") {
          throw err;
        }
      }
      await sql`CREATE INDEX IF NOT EXISTS idx_reels_category ON reels (category)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_reels_created_at ON reels (created_at DESC)`;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

export interface NewReelInput {
  igMessageId?: string | null;
  senderId?: string | null;
  reelUrl: string;
  permalink?: string | null;
  caption?: string;
  userNote?: string;
  category: string;
  tags: string[];
  summary: string;
  thumbnailDataUrl?: string | null;
}

export async function insertReel(input: NewReelInput): Promise<ReelRecord> {
  await ensureSchema();
  const sql = getSql();

  const rows = await sql`
    INSERT INTO reels (
      ig_message_id,
      sender_id,
      reel_url,
      permalink,
      caption,
      user_note,
      category,
      tags,
      summary,
      thumbnail_data_url
    )
    VALUES (
      ${input.igMessageId ?? null},
      ${input.senderId ?? null},
      ${input.reelUrl},
      ${input.permalink ?? null},
      ${input.caption ?? ""},
      ${input.userNote ?? ""},
      ${input.category},
      ${input.tags},
      ${input.summary},
      ${input.thumbnailDataUrl ?? null}
    )
    ON CONFLICT (ig_message_id) DO UPDATE SET
      category = EXCLUDED.category,
      tags = EXCLUDED.tags,
      summary = EXCLUDED.summary
    RETURNING *
  `;

  return rows[0] as ReelRecord;
}

export async function listReels(options?: {
  category?: string;
  query?: string;
}): Promise<ReelRecord[]> {
  await ensureSchema();
  const sql = getSql();

  const category = options?.category?.trim();
  const query = options?.query?.trim();

  if (category && category !== "All" && query) {
    const pattern = `%${query}%`;
    const rows = await sql`
      SELECT * FROM reels
      WHERE category = ${category}
        AND (
          caption ILIKE ${pattern}
          OR summary ILIKE ${pattern}
          OR user_note ILIKE ${pattern}
          OR EXISTS (SELECT 1 FROM unnest(tags) t WHERE t ILIKE ${pattern})
        )
      ORDER BY created_at DESC
      LIMIT 200
    `;
    return rows as ReelRecord[];
  }

  if (category && category !== "All") {
    const rows = await sql`
      SELECT * FROM reels
      WHERE category = ${category}
      ORDER BY created_at DESC
      LIMIT 200
    `;
    return rows as ReelRecord[];
  }

  if (query) {
    const pattern = `%${query}%`;
    const rows = await sql`
      SELECT * FROM reels
      WHERE caption ILIKE ${pattern}
        OR summary ILIKE ${pattern}
        OR user_note ILIKE ${pattern}
        OR category ILIKE ${pattern}
        OR EXISTS (SELECT 1 FROM unnest(tags) t WHERE t ILIKE ${pattern})
      ORDER BY created_at DESC
      LIMIT 200
    `;
    return rows as ReelRecord[];
  }

  const rows = await sql`
    SELECT * FROM reels
    ORDER BY created_at DESC
    LIMIT 200
  `;
  return rows as ReelRecord[];
}

export async function listCategories(): Promise<{ category: string; count: number }[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT category, COUNT(*)::int AS count
    FROM reels
    GROUP BY category
    ORDER BY count DESC, category ASC
  `;
  return rows as { category: string; count: number }[];
}

export async function getReelById(id: number): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM reels
    WHERE id = ${id}
    LIMIT 1
  `;
  return (rows[0] as ReelRecord) ?? null;
}

export async function getReelByIgMessageId(igMessageId: string): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM reels
    WHERE ig_message_id = ${igMessageId}
    LIMIT 1
  `;
  return (rows[0] as ReelRecord) ?? null;
}

export async function getLatestRecentReelBySender(
  senderId: string,
  windowSeconds = 120
): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM reels
    WHERE sender_id = ${senderId}
      AND created_at >= NOW() - (${windowSeconds} * INTERVAL '1 second')
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return (rows[0] as ReelRecord) ?? null;
}

export async function updateReelCategory(id: number, category: string): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE reels
    SET category = ${category}
    WHERE id = ${id}
    RETURNING *
  `;
  return (rows[0] as ReelRecord) ?? null;
}

export async function updateReelCategorization(
  id: number,
  input: {
    category: string;
    tags: string[];
    summary: string;
    thumbnailDataUrl?: string | null;
    userNote?: string;
  }
): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE reels
    SET category = ${input.category},
        tags = ${input.tags},
        summary = ${input.summary},
        user_note = COALESCE(${input.userNote ?? null}, user_note),
        thumbnail_data_url = COALESCE(${input.thumbnailDataUrl ?? null}, thumbnail_data_url)
    WHERE id = ${id}
    RETURNING *
  `;
  return (rows[0] as ReelRecord) ?? null;
}

export async function deleteReel(id: number): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    DELETE FROM reels
    WHERE id = ${id}
    RETURNING id
  `;
  return rows.length > 0;
}
