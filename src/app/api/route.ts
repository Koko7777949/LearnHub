import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/**
 * GET /api — platform health check.
 * Verifies DB connectivity and reports live entity counts.
 */
export async function GET() {
  const started = Date.now();
  try {
    const [users, courses, enrollments, reviews] = await Promise.all([
      db.user.count(),
      db.course.count(),
      db.enrollment.count(),
      db.review.count(),
    ]);
    return NextResponse.json({
      status: "ok",
      service: "LearnHub",
      db: "connected",
      latencyMs: Date.now() - started,
      counts: { users, courses, enrollments, reviews },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        service: "LearnHub",
        db: "unreachable",
        error: err instanceof Error ? err.name : "DB_ERROR",
        timestamp: new Date().toISOString(),
      },
      { status: 503 },
    );
  }
}
