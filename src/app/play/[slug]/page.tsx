import type { Metadata } from "next";
import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { GameFrame } from "@/components/GameFrame";
import { Tile } from "@/components/Tile";
import { CATEGORIES, GAMES, SITE_NAME, SITE_URL, getGame, related, wide } from "@/data/games";
import { GUIDES } from "@/data/guides";

export const dynamicParams = false;
export const generateStaticParams = () => GAMES.map((g) => ({ slug: g.slug }));
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = getGame((await params).slug);
  if (!g) return {};
  const title = `${g.title}: play free online`;
  const description = `${g.tagline} Free in your browser on phone or computer, no download.`;
  const url = `/play/${g.slug}/`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, images: [{ url: wide(g.slug), width: 1200, height: 630 }] } };
}

export default async function PlayPage({ params }: Props) {
  const g = getGame((await params).slug);
  if (!g) notFound();
  const url = `${SITE_URL}/play/${g.slug}/`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: g.title,
    description: g.tagline,
    url,
    image: SITE_URL + wide(g.slug),
    genre: g.cats.map((c) => CATEGORIES.find((q) => q.id === c)!.name),
    playMode: g.duo ? ["SinglePlayer", "MultiPlayer"] : "SinglePlayer",
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  };
  const home = CATEGORIES.find((q) => q.id === g.cats[0])!;
  const crumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: `${home.name} games`, item: `${SITE_URL}/c/${home.id}/` },
      { "@type": "ListItem", position: 3, name: g.title, item: url },
    ],
  };
  const [how, more, q1, a1, q2, a2] = GUIDES[g.slug];
  const others = related(g, 12);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([ld, crumbs]).replace(/</g, "\\u003c") }} />
      <div className="play">
        <GameFrame key={g.slug} game={g} />
        <aside className="side" aria-label="More games">
          {others.slice(0, 10).map((o) => (
            <Tile key={o.slug} game={o} />
          ))}
        </aside>
      </div>
      <div className="mt-8 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="prose">
          <h2 style={{ marginTop: 0 }}>{g.tagline}</h2>
          {g.about.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <p className="flex flex-wrap gap-2">
            {g.cats.map((c) => (
              <Link key={c} href={`/c/${c}/`} className="chip" style={{ background: "var(--card)", textDecoration: "none" }}>
                {CATEGORIES.find((q) => q.id === c)!.name}
              </Link>
            ))}
          </p>
        </section>
        <section className="prose">
          <h2 style={{ marginTop: 0 }}>Controls</h2>
          <dl className="mb-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 font-medium">
            {g.controls.map((c) => (
              <div key={c.keys} className="contents">
                <dt>
                  <kbd>{c.keys}</kbd>
                </dt>
                <dd>{c.does}</dd>
              </div>
            ))}
            <dt>
              <kbd>Touch</kbd>
            </dt>
            <dd>{g.touch}</dd>
          </dl>
          {g.duo && (
            <>
              <h2>Two players</h2>
              <p>{g.duo.how}</p>
              {g.duo.keys && (
                <p>
                  Player 1 uses <kbd>WASD</kbd>, <kbd>F</kbd> and <kbd>G</kbd>. Player 2 uses the arrow keys, <kbd>L</kbd> and <kbd>K</kbd>. {g.duo.touch}
                </p>
              )}
            </>
          )}
          <h2>Tips</h2>
          <ul>
            {g.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      </div>
      <section className="guide prose mt-10">
        <div>
          <h2>How to play {g.title}</h2>
          <p>{how}</p>
          <p>{more}</p>
        </div>
        <div>
          <h2>Good to know</h2>
          <h3>{q1}</h3>
          <p>{a1}</p>
          <h3>{q2}</h3>
          <p>{a2}</p>
        </div>
      </section>
      <h2 className="mb-4 mt-10 text-3xl">Play next</h2>
      <div className="shelf">
        {others.map((o) => (
          <Tile key={o.slug} game={o} />
        ))}
      </div>
    </>
  );
}
