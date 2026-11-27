import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword, rateLimit, clientIp } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const { email, password } = body ?? {};
    if (!email || !password) {
      return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
    }

    // best-effort brute-force guard: 10 attempts per email+IP per 5 minutes
    const key = `login:${String(email).toLowerCase().trim()}:${clientIp(req)}`;
    if (!rateLimit(key, 10, 5 * 60_000)) {
      return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
    }

    const user = await db.user.findUnique({ where: { email: String(email).toLowerCase().trim() } });
    if (!user || !verifyPassword(String(password), user.password)) {
      return NextResponse.json({ error: "INVALID_CREDENTIALS" }, { status: 401 });
    }
    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        avatarColor: user.avatarColor,
        headline: user.headline,
        country: user.country,
      },
    });
  } catch {
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
