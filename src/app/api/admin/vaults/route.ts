import { NextRequest, NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth";
import { createVaultUser, listAllUsers, resetUserPin } from "@/lib/db";

export async function GET() {
  const user = await requireActiveUser();
  if (!user || !user.is_admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await listAllUsers();
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const user = await requireActiveUser();
  if (!user || !user.is_admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { action?: string; displayName?: string; userId?: number };
  try {
    body = (await req.json()) as { action?: string; displayName?: string; userId?: number };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.action === "create") {
    const displayName = (body.displayName || "").trim();
    if (!displayName) {
      return NextResponse.json({ error: "Vault name is required" }, { status: 400 });
    }
    const created = await createVaultUser(displayName);
    return NextResponse.json({ user: created }, { status: 201 });
  }

  if (body.action === "reset_pin" && Number.isInteger(body.userId)) {
    const updated = await resetUserPin(Number(body.userId));
    if (!updated) {
      return NextResponse.json({ error: "Vault not found" }, { status: 404 });
    }
    return NextResponse.json({ user: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
