import crypto from "crypto";
import { cookies } from "next/headers";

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

export function createSessionToken(): string {
  const issuedAt = Date.now().toString();
  const sig = signPayload(issuedAt);
  return `${issuedAt}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [issuedAt, sig] = parts;
  if (!issuedAt || !sig) return false;

  const expected = signPayload(issuedAt);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

export async function isAuthenticated(): Promise<boolean> {
  // If SITE_PIN is explicitly blank, allow open access in local dev
  if (!process.env.SITE_PIN) {
    return true;
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
