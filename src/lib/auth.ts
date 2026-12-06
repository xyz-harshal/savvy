import crypto from "crypto";
import { cookies } from "next/headers";
import { getUserById } from "./db";
import type { UserRecord } from "./types";

export const SESSION_COOKIE_NAME = "vestron_session";

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.SITE_PIN || "dev-fallback-secret-change-me";
}

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
}

export function createSessionToken(userId: number): string {
  const payload = `${userId}.${Date.now()}`;
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [userIdStr, issuedAt, sig] = parts;
  if (!userIdStr || !issuedAt || !sig) return null;

  const userId = Number(userIdStr);
  if (!Number.isInteger(userId) || userId <= 0) return null;

  const payload = `${userIdStr}.${issuedAt}`;
  const expected = signPayload(payload);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return null;

  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return userId;
}

export async function getCurrentUser(): Promise<UserRecord | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return null;

  try {
    return await getUserById(userId);
  } catch {
    return null;
  }
}

export async function requireActiveUser(): Promise<UserRecord | null> {
  const user = await getCurrentUser();
  if (!user || user.must_change_pin) return null;
  return user;
}
