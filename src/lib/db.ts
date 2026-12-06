import crypto from "crypto";
import { neon } from "@neondatabase/serverless";
import { hashPin } from "./pin";
import type { PublicVaultInfo, ReelRecord, UserRecord } from "./types";

let schemaPromise: Promise<void> | null = null;

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return neon(url);
}

function generatePairCode(): string {
  const code = crypto.randomInt(1000, 9999);
  return `LINK-${code}`;
}

/**
 * Ensures users & reels tables exist, migrates older single-vault rows,
 * and seeds 2 starter vaults (both starting with PIN 0000).
 */
export async function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const sql = getSql();
      try {
        await sql`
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
          )
        `;
        await sql`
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
          )
        `;
        await sql`
          ALTER TABLE reels
          ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE
        `;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code !== "23505" && code !== "42P07") {
          throw err;
        }
      }

      await sql`CREATE INDEX IF NOT EXISTS idx_reels_user_id ON reels (user_id)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_reels_category ON reels (category)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_reels_created_at ON reels (created_at DESC)`;

      // Seed the 2 initial vaults only when no users exist yet
      const existingCount = await sql`SELECT COUNT(*)::int AS count FROM users`;
      const count = (existingCount[0] as { count: number })?.count ?? 0;

      if (count === 0) {
        const defaultHash = hashPin("0000");

        // Auto-claim the primary sender_id from existing single-user reels if any exist
        const topSenderRows = await sql`
          SELECT sender_id, COUNT(*)::int AS cnt
          FROM reels
          WHERE sender_id IS NOT NULL
          GROUP BY sender_id
          ORDER BY cnt DESC
          LIMIT 1
        `;
        const primarySenderId = (topSenderRows[0] as { sender_id: string } | undefined)?.sender_id ?? null;

        const insertedAdmin = await sql`
          INSERT INTO users (username, display_name, pin_hash, must_change_pin, ig_sender_id, pair_code, is_admin)
          VALUES ('vault1', 'Harshal', ${defaultHash}, TRUE, ${primarySenderId}, ${generatePairCode()}, TRUE)
          ON CONFLICT (username) DO NOTHING
          RETURNING id
        `;

        const adminId = (insertedAdmin[0] as { id: number } | undefined)?.id;
        if (adminId) {
          await sql`
            UPDATE reels
            SET user_id = ${adminId}
            WHERE user_id IS NULL
          `;
        }

        await sql`
          INSERT INTO users (username, display_name, pin_hash, must_change_pin, ig_sender_id, pair_code, is_admin)
          VALUES ('vault2', 'Tester 2', ${defaultHash}, TRUE, NULL, ${generatePairCode()}, FALSE)
          ON CONFLICT (username) DO NOTHING
        `;
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

export async function listPublicVaults(): Promise<PublicVaultInfo[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT username, display_name
    FROM users
    ORDER BY id ASC
  `;
  return rows as PublicVaultInfo[];
}

export async function listAllUsers(): Promise<UserRecord[]> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
    FROM users
    ORDER BY id ASC
  `;
  return rows as UserRecord[];
}

export async function getUserById(id: number): Promise<UserRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
    FROM users
    WHERE id = ${id}
    LIMIT 1
  `;
  return (rows[0] as UserRecord) ?? null;
}

export async function getUserWithHashByUsername(
  username: string
): Promise<(UserRecord & { pin_hash: string }) | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, username, display_name, pin_hash, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
    FROM users
    WHERE username = ${username.trim().toLowerCase()}
    LIMIT 1
  `;
  return (rows[0] as (UserRecord & { pin_hash: string })) ?? null;
}

export async function getUserBySenderId(senderId: string): Promise<UserRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
    FROM users
    WHERE ig_sender_id = ${senderId}
    LIMIT 1
  `;
  return (rows[0] as UserRecord) ?? null;
}

export async function updateUserPinAndName(
  userId: number,
  newPinHash: string,
  displayName?: string
): Promise<UserRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const trimmedName = displayName?.trim();
  const rows = trimmedName
    ? await sql`
        UPDATE users
        SET pin_hash = ${newPinHash},
            must_change_pin = FALSE,
            display_name = ${trimmedName.slice(0, 32)}
        WHERE id = ${userId}
        RETURNING id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
      `
    : await sql`
        UPDATE users
        SET pin_hash = ${newPinHash},
            must_change_pin = FALSE
        WHERE id = ${userId}
        RETURNING id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
      `;
  return (rows[0] as UserRecord) ?? null;
}

export async function resetUserPin(userId: number): Promise<UserRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const defaultHash = hashPin("0000");
  const rows = await sql`
    UPDATE users
    SET pin_hash = ${defaultHash},
        must_change_pin = TRUE
    WHERE id = ${userId}
    RETURNING id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
  `;
  return (rows[0] as UserRecord) ?? null;
}

export async function createVaultUser(displayName: string): Promise<UserRecord> {
  await ensureSchema();
  const sql = getSql();
  const cleanName = displayName.trim().slice(0, 32);
  const slugBase =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 16) || "vault";
  const username = `${slugBase}${crypto.randomInt(10, 99)}`;
  const defaultHash = hashPin("0000");

  const rows = await sql`
    INSERT INTO users (username, display_name, pin_hash, must_change_pin, pair_code, is_admin)
    VALUES (${username}, ${cleanName}, ${defaultHash}, TRUE, ${generatePairCode()}, FALSE)
    RETURNING id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
  `;
  return rows[0] as UserRecord;
}

export async function linkSenderIdByPairCode(
  pairCode: string,
  senderId: string
): Promise<UserRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const normalized = pairCode.trim().toUpperCase();

  // Clear this sender_id from any previous user if re-linking
  await sql`
    UPDATE users
    SET ig_sender_id = NULL
    WHERE ig_sender_id = ${senderId}
  `;

  const rows = await sql`
    UPDATE users
    SET ig_sender_id = ${senderId},
        pair_code = ${generatePairCode()}
    WHERE UPPER(pair_code) = ${normalized}
    RETURNING id, username, display_name, must_change_pin, ig_sender_id, pair_code, is_admin, created_at
  `;

  const linkedUser = (rows[0] as UserRecord) ?? null;
  if (linkedUser) {
    // Claim any unclaimed reels sent earlier from this sender_id
    await sql`
      UPDATE reels
      SET user_id = ${linkedUser.id}
      WHERE sender_id = ${senderId}
        AND user_id IS NULL
    `;
  }

  return linkedUser;
}

export interface NewReelInput {
  userId?: number | null;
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
      user_id,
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
      ${input.userId ?? null},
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

export async function listReels(options: {
  userId: number;
  category?: string;
  query?: string;
}): Promise<ReelRecord[]> {
  await ensureSchema();
  const sql = getSql();

  const category = options.category?.trim();
  const query = options.query?.trim();

  if (category && category !== "All" && query) {
    const pattern = `%${query}%`;
    const rows = await sql`
      SELECT * FROM reels
      WHERE user_id = ${options.userId}
        AND category = ${category}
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
      WHERE user_id = ${options.userId}
        AND category = ${category}
      ORDER BY created_at DESC
      LIMIT 200
    `;
    return rows as ReelRecord[];
  }

  if (query) {
    const pattern = `%${query}%`;
    const rows = await sql`
      SELECT * FROM reels
      WHERE user_id = ${options.userId}
        AND (
          caption ILIKE ${pattern}
          OR summary ILIKE ${pattern}
          OR user_note ILIKE ${pattern}
          OR category ILIKE ${pattern}
          OR EXISTS (SELECT 1 FROM unnest(tags) t WHERE t ILIKE ${pattern})
        )
      ORDER BY created_at DESC
      LIMIT 200
    `;
    return rows as ReelRecord[];
  }

  const rows = await sql`
    SELECT * FROM reels
    WHERE user_id = ${options.userId}
    ORDER BY created_at DESC
    LIMIT 200
  `;
  return rows as ReelRecord[];
}

export async function listCategories(
  userId?: number | null
): Promise<{ category: string; count: number }[]> {
  await ensureSchema();
  const sql = getSql();
  const rows =
    typeof userId === "number"
      ? await sql`
          SELECT category, COUNT(*)::int AS count
          FROM reels
          WHERE user_id = ${userId}
          GROUP BY category
          ORDER BY count DESC, category ASC
        `
      : await sql`
          SELECT category, COUNT(*)::int AS count
          FROM reels
          GROUP BY category
          ORDER BY count DESC, category ASC
        `;
  return rows as { category: string; count: number }[];
}

export async function getReelById(id: number, userId: number): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT * FROM reels
    WHERE id = ${id} AND user_id = ${userId}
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

export async function updateReelCategory(
  id: number,
  userId: number,
  category: string
): Promise<ReelRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    UPDATE reels
    SET category = ${category}
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING *
  `;
  return (rows[0] as ReelRecord) ?? null;
}

export async function updateReelCategorization(
  id: number,
  userId: number | null,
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
  const rows =
    typeof userId === "number"
      ? await sql`
          UPDATE reels
          SET category = ${input.category},
              tags = ${input.tags},
              summary = ${input.summary},
              user_note = COALESCE(${input.userNote ?? null}, user_note),
              thumbnail_data_url = COALESCE(${input.thumbnailDataUrl ?? null}, thumbnail_data_url)
          WHERE id = ${id} AND user_id = ${userId}
          RETURNING *
        `
      : await sql`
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

export async function deleteReel(id: number, userId: number): Promise<boolean> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    DELETE FROM reels
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING id
  `;
  return rows.length > 0;
}
