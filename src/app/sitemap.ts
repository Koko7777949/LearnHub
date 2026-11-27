import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://learnhub-three-jet.vercel.app";
  const staticEntries: MetadataRoute.Sitemap = [
    { url: base, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
  ];
  try {
    const courses = await db.course.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, updatedAt: true },
    });
    return [
      ...staticEntries,
      ...courses.map((c) => ({
        url: `${base}/?course=${c.id}`,
        lastModified: c.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      })),
    ];
  } catch {
    return staticEntries;
  }
}
