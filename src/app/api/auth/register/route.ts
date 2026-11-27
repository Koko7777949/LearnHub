import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword, rateLimit, clientIp, isValidEmail, randomAvatarColor } from "@/lib/auth";

/**
 * POST /api/auth/register
 * Body: { name, email, password, role?: "STUDENT" | "INSTRUCTOR", country? }
 *
 * Creates a real account (salted scrypt password hash). Seeded demo accounts
 * keep their legacy plaintext passwords and continue to work via /api/auth/login.
 */
export async function POST(req: NextRequest) {
  try {
    // best-effort rate limit: 30 registrations per IP per 5 minutes
    if (!rateLimit(`register:${clientIp(req)}`, 30, 5 * 60_000)) {
      return NextResponse.json({ error: "TOO_MANY_REQUESTS" }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body) return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });

    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").toLowerCase().trim();
    const password = String(body.password ?? "");
    const role = body.role === "INSTRUCTOR" ? "INSTRUCTOR" : "STUDENT";
    const country = body.country ? String(body.country).trim().slice(0, 60) : null;

    if (name.length < 2 || name.length > 60) {
      return NextResponse.json({ error: "INVALID_NAME" }, { status: 400 });
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "INVALID_EMAIL" }, { status: 400 });
    }
    if (password.length < 6 || password.length > 100) {
      return NextResponse.json({ error: "WEAK_PASSWORD" }, { status: 400 });
    }

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: "EMAIL_TAKEN" }, { status: 409 });
    }

    const user = await db.user.create({
      data: {
        name,
        email,
        password: hashPassword(password),
        role,
        country,
        avatarColor: randomAvatarColor(),
      },
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          avatarColor: user.avatarColor,
          headline: user.headline,
          country: user.country,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
