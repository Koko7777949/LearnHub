import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

const CATEGORIES = ["Development", "Business", "Design", "Data Science", "Marketing", "IT & Software"];
const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

function getUserId(body: Record<string, unknown> | null, req: NextRequest): string | null {
  return (body?.userId as string) || req.nextUrl.searchParams.get("userId");
}

/** GET /api/instructor/courses/[id]?userId=... — fetch own course with lessons (owner or admin). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const userId = req.nextUrl.searchParams.get("userId");

  const course = await db.course.findUnique({
    where: { id },
    include: { lessons: { orderBy: { order: "asc" } } },
  });
  if (!course) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  if (userId) {
    const requester = await db.user.findUnique({ where: { id: userId } });
    const allowed = requester && (requester.id === course.instructorId || requester.role === "ADMIN");
    if (!allowed) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  return NextResponse.json({ course });
}

/** PATCH /api/instructor/courses/[id] — owner updates course fields (edit / publish / unpublish). */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const body = await req.json().catch(() => null);
    const userId = getUserId(body, req);
    if (!userId) return NextResponse.json({ error: "MISSING_USER" }, { status: 400 });

    const requester = await db.user.findUnique({ where: { id: userId } });
    if (!requester) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const course = await db.course.findUnique({ where: { id } });
    if (!course) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (course.instructorId !== userId && requester.role !== "ADMIN") {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const data: Record<string, unknown> = {};

    if (body.title !== undefined) {
      const title = String(body.title).trim().slice(0, 200);
      if (!title) return NextResponse.json({ error: "TITLE_REQUIRED" }, { status: 400 });
      data.title = title;
    }
    if (body.subtitle !== undefined) {
      data.subtitle = String(body.subtitle).trim().slice(0, 300) || course.subtitle;
    }
    if (body.description !== undefined) {
      data.description = String(body.description).trim().slice(0, 5000) || course.description;
    }
    if (body.category !== undefined && CATEGORIES.includes(body.category)) {
      data.category = body.category;
    }
    if (body.level !== undefined && LEVELS.includes(body.level)) {
      data.level = body.level;
    }
    if (body.price !== undefined) {
      const priceNum = Number(body.price);
      if (!Number.isFinite(priceNum) || priceNum < 0 || priceNum > 999) {
        return NextResponse.json({ error: "INVALID_PRICE" }, { status: 400 });
      }
      data.price = Math.round(priceNum * 100) / 100;
    }
    if (body.status !== undefined) {
      const status = String(body.status);
      if (status !== "PUBLISHED" && status !== "DRAFT") {
        return NextResponse.json({ error: "INVALID_STATUS" }, { status: 400 });
      }
      data.status = status;
    }

    if (!Object.keys(data).length) {
      return NextResponse.json({ error: "NOTHING_TO_UPDATE" }, { status: 400 });
    }

    const updated = await db.course.update({
      where: { id },
      data,
      include: { instructor: { select: { id: true, name: true, headline: true, avatarColor: true, country: true } } },
    });

    return NextResponse.json({ course: updated });
  } catch {
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}

/** DELETE /api/instructor/courses/[id] — owner deletes a course. Blocked when students are enrolled. */
export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const userId = req.nextUrl.searchParams.get("userId");
    if (!userId) return NextResponse.json({ error: "MISSING_USER" }, { status: 400 });

    const requester = await db.user.findUnique({ where: { id: userId } });
    if (!requester) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const course = await db.course.findUnique({
      where: { id },
      include: { _count: { select: { enrollments: true, coupons: true } } },
    });
    if (!course) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (course.instructorId !== userId && requester.role !== "ADMIN") {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    if (course._count.enrollments > 0) {
      return NextResponse.json({ error: "HAS_ENROLLMENTS" }, { status: 409 });
    }

    // delete children first (SQLite has no cascade configured on Lesson/Coupon relations)
    await db.lesson.deleteMany({ where: { courseId: id } });
    await db.coupon.updateMany({ where: { courseId: id }, data: { courseId: null, active: false } });
    await db.course.delete({ where: { id } });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "SERVER_ERROR" }, { status: 500 });
  }
}
