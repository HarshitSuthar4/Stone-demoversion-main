import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.stoneclubthailand.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/collection`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/palette`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/clearance`, changeFrequency: "weekly", priority: 0.6 },
  ];

  // Only published stones belong in the sitemap — drafts aren't live pages yet.
  const stones = await prisma.stone
    .findMany({
      where: { isDeleted: false, status: "published" },
      select: { slug: true, updatedAt: true },
    })
    .catch(() => []);

  const stoneRoutes: MetadataRoute.Sitemap = stones.map((s) => ({
    url: `${SITE_URL}/product/${s.slug}`,
    lastModified: s.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  return [...staticRoutes, ...stoneRoutes];
}
