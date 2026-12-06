import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateUserPinAndName } from "@/lib/db";
import { hashPin, isValidFourDigitPin } from "@/lib/pin";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { newPin?: string; displayName?: string };
  try {
    body = (await req.json()) as { newPin?: string; displayName?: string };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const newPin = (body.newPin || "").trim();
  if (!isValidFourDigitPin(newPin)) {
    return NextResponse.json({ error: "PIN must be exactly 4 digits" }, { status: 400 });
  }

  if (newPin === "0000") {
    return NextResponse.json(
      { error: "Please choose a private 4-digit PIN other than 0000" },
      { status: 400 }
    );
  }

  const updated = await updateUserPinAndName(user.id, hashPin(newPin), body.displayName);
  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, user: updated });
}
