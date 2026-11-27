import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, hashPassword, rateLimit, clientIp } from "@/lib/auth";

/**
 * POST /api/auth/password — change password for the logged-in account.
 * Body: { userId, currentPassword, newPassword }
 * Works for both hashed (scrypt) and legacy seeded plaintext passwords —
 * after a successful change the account always stores a scrypt hash.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const { userId, currentPassword, newPassword } = body ?? {};
    if (!userId || !currentPassword || !newPassword) {
      return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
    }

    // brute-force guard: 5 attempts per user+IP per 5 minutes
    if (!rateLimit(`pwchange:${userId}:${clientIp(req)}`, 5, 5 * 60_000)) {
      return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
    }

    const user = await db.user.findUnique({ where: { id: String(userId) } });
    if (!user) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    if (!verifyPassword(String(currentPassword), user.password)) {
      return NextResponse.json({ error: "WRONG_PASSWORD" }, { status: 403 });
    }

    const next = String(newPassword);
    if (next.length < 6 || next.length > 100) {
      return NextResponse.json({ error: "WEAK_PASSWORD" }, { status: 400 });
    }
    if (next === String(currentPassword)) {
      return NextResponse.json({ error: "SAME_PASSWORD" }, { status: 400 });
    }

    await db.user.update({
      where: { id: user.id },
      data: { password: hashPassword(next) },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
