import type { MetadataRoute } from "next";
import { GAMES, SITE_URL } from "@/data/games";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date("2026-12-29T00:00:00.000Z");

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${SITE_URL}/about/`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacy-policy/`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/terms/`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/contact/`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  const gameRoutes: MetadataRoute.Sitemap = GAMES.map((game) => ({
    url: `${SITE_URL}/play/${game.slug}/`,
    lastModified: now,
    changeFrequency: game.playable ? "weekly" : "monthly",
    priority: game.featuredSize === "2x2" ? 0.95 : game.playable ? 0.9 : 0.7,
  }));

  return [...staticRoutes, ...gameRoutes];
}
