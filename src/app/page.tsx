import Link from "@/components/Link";
import { CatIcon } from "@/components/CatIcon";
import { Mine } from "@/components/Mine";
import { Tile } from "@/components/Tile";
import { CATEGORIES, GAMES, SITE_NAME, SITE_URL, inCategory, type CategoryId, type GameItem } from "@/data/games";

function CatTile({ id }: { id: CategoryId }) {
  const c = CATEGORIES.find((q) => q.id === id)!;
  return (
    <Link href={`/c/${id}/`} className="cat-tile s1" style={{ "--c": c.color } as React.CSSProperties}>
      <CatIcon id={id} />
      {c.name}
    </Link>
  );
}

/** One big tile and two small ones. Stacks of these always fill the grid exactly. */
function Trio({ games: [big, a, b], flip, eager, last }: { games: GameItem[]; flip?: boolean; eager?: boolean; last?: boolean }) {
  return (
    <div className={`${flip ? "flip" : ""} ${last ? "last" : ""}`}>
      <Tile game={big} className="s2" eager={eager} />
      {/* When the games run out, a category fills the gap. */}
      {a ? <Tile game={a} className="s1" eager={eager} /> : <CatTile id="sports" />}
      {b ? <Tile game={b} className="s1" eager={eager} /> : <CatTile id="casual" />}
    </div>
  );
}

export default function HomePage() {
  const [hero, ...rest] = GAMES;
  const ld = { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: SITE_URL };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <h1 className="sr-only">Free online games on {SITE_NAME}</h1>
      <div className="mosaic">
        <div>
          <Tile game={hero} className="s3" eager />
          {(["duo", "cards", "puzzle"] as const).map((id) => (
            <CatTile key={id} id={id} />
          ))}
        </div>
        {Array.from({ length: Math.ceil(rest.length / 3) }, (_, i) => (
          <Trio key={i} games={rest.slice(i * 3, i * 3 + 3)} flip={i % 3 === 1 || i === 2} eager={i < 7} last={i * 3 + 3 >= rest.length} />
        ))}
        {/* On a wide screen six categories fill the last corner and the rest make one more row. */}
        <nav className="all-cats" aria-label="Browse by type">
          {[CATEGORIES.slice(0, 6), CATEGORIES.slice(6)].map((row, i) => (
            <div key={i} style={{ "--n": i ? row.length : 3 } as React.CSSProperties}>
              {row.map((c) => (
                <CatTile key={c.id} id={c.id} />
              ))}
            </div>
          ))}
        </nav>
      </div>
      <Mine />
      <nav className="few-cats mt-10 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" aria-label="Browse by type">
        {CATEGORIES.map((c) => (
          <Link key={c.id} href={`/c/${c.id}/`} className="cat-row" style={{ "--c": c.color } as React.CSSProperties}>
            <CatIcon id={c.id} size={26} />
            {c.name}
            <span>{inCategory(c.id).length}</span>
          </Link>
        ))}
      </nav>
      <section className="prose mt-12">
        <h2>Open a tile, press play</h2>
        <p>
          Every game on {SITE_NAME} runs in the browser on phones, tablets and computers. There is nothing to install and no account to make. Coins you pick up in one game spend in all of them, and your scores stay on your own device.
        </p>
      </section>
    </>
  );
}
