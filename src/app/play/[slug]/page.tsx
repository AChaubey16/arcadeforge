import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayerClient } from "@/components/GamePlayerClient";
import { GAMES, getGameBySlug, getRelatedGames, SITE_NAME, SITE_URL } from "@/data/games";

export function generateStaticParams() {
  return GAMES.map((game) => ({ slug: game.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) {
    return { title: "Game Not Found" };
  }

  const canonicalUrl = `${SITE_URL}/play/${game.slug}/`;
  return {
    title: `${game.title} — Play Free Online`,
    description: game.description,
    keywords: [game.title, game.category, ...game.tags, "html5 game", "play free online"],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      url: canonicalUrl,
      siteName: SITE_NAME,
      title: `${game.title} | Play Free on ${SITE_NAME}`,
      description: game.description,
      images: [
        {
          url: `${SITE_URL}/images/games/${game.slug}.jpg`,
          alt: game.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${game.title} — Play Free on ${SITE_NAME}`,
      description: game.shortTagline,
      images: [`${SITE_URL}/images/games/${game.slug}.jpg`],
    },
  };
}

export default async function PlayGamePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) {
    notFound();
  }

  const relatedGames = getRelatedGames(game, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.description,
    url: `${SITE_URL}/play/${game.slug}/`,
    genre: game.category,
    applicationCategory: "Game",
    operatingSystem: "Any (Web Browser)",
    gamePlatform: ["Web Browser", "Desktop", "Mobile"],
    playMode: "SinglePlayer",
    inLanguage: "en",
    isAccessibleForFree: true,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    author: {
      "@type": "Organization",
      name: SITE_NAME,
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: game.rating,
      bestRating: "5",
      worstRating: "1",
      ratingCount: "1240",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GamePlayerClient game={game} relatedGames={relatedGames} />
    </>
  );
}
