import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

const ROLES = ["STUDENT", "INSTRUCTOR", "ADMIN"];

export async function GET() {
  const users = await db.user.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { courses: true, enrollments: true } },
    },
  });
  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      avatarColor: u.avatarColor,
      country: u.country,
      createdAt: u.createdAt.toISOString(),
      courseCount: u._count.courses,
      enrollmentCount: u._count.enrollments,
    })),
  });
}

/**
 * PATCH /api/admin/users — change a user's role.
 * Body: { adminId, userId, role }
 * Guards: requester must be ADMIN, cannot change their own role,
 * cannot demote another ADMIN (only self-service demotion is blocked entirely,
 * so an admin can never lock themselves or peers out by accident).
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const { adminId, userId, role } = body ?? {};
    if (!adminId || !userId || !role) {
      return NextResponse.json({ error: "MISSING_FIELDS" }, { status: 400 });
    }
    if (!ROLES.includes(role)) {
      return NextResponse.json({ error: "INVALID_ROLE" }, { status: 400 });
    }

    const admin = await db.user.findUnique({ where: { id: String(adminId) } });
    if (!admin || admin.role !== "ADMIN") {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (admin.id === String(userId)) {
      return NextResponse.json({ error: "CANNOT_CHANGE_OWN_ROLE" }, { status: 400 });
    }

    const target = await db.user.findUnique({ where: { id: String(userId) } });
    if (!target) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (target.role === "ADMIN") {
      return NextResponse.json({ error: "CANNOT_MODIFY_ADMIN" }, { status: 403 });
    }
    if (target.role === role) {
      return NextResponse.json({ error: "SAME_ROLE" }, { status: 400 });
    }

    const updated = await db.user.update({
      where: { id: target.id },
      data: { role },
    });

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        avatarColor: updated.avatarColor,
        country: updated.country,
      },
    });
  } catch {
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
