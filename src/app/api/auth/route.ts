import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getUserWithHashByUsername } from "@/lib/db";
import { verifyPin } from "@/lib/pin";

export async function POST(req: NextRequest) {
  let body: { username?: string; pin?: string };
  try {
    body = (await req.json()) as { username?: string; pin?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const username = (body.username || "").trim().toLowerCase();
  const pin = (body.pin || "").trim();

  if (!username || !pin) {
    return NextResponse.json({ error: "Vault and PIN are required" }, { status: 400 });
  }

  try {
    const user = await getUserWithHashByUsername(username);
    if (!user || !verifyPin(pin, user.pin_hash)) {
      return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
    }

    const token = createSessionToken(user.id);
    const res = NextResponse.json({ ok: true, mustChangePin: user.must_change_pin });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
