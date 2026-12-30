import type { MetadataRoute } from "next";
import { CATEGORIES, GAMES, SITE_URL, wide } from "@/data/games";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, priority: 1 },
    ...GAMES.map((g) => ({ url: `${SITE_URL}/play/${g.slug}/`, priority: 0.9, images: [SITE_URL + wide(g.slug)] })),
    ...CATEGORIES.map((c) => ({ url: `${SITE_URL}/c/${c.id}/`, priority: 0.7 })),
    ...["about", "contact", "privacy-policy", "terms"].map((p) => ({ url: `${SITE_URL}/${p}/`, priority: 0.3 })),
  ];
}
