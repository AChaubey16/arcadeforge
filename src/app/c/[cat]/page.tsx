import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatIcon } from "@/components/CatIcon";
import { Tile } from "@/components/Tile";
import { CATEGORIES, GAMES, inCategory, wide } from "@/data/games";
import { CATEGORY_TEXT } from "@/data/guides";

export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map((c) => ({ cat: c.id }));
type Props = { params: Promise<{ cat: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cat } = await params;
  const hit = CATEGORIES.find((q) => q.id === cat);
  if (!hit) return {};
  const title = `${hit.name} games`;
  return { title, description: hit.blurb, alternates: { canonical: `/c/${cat}/` }, openGraph: { title, description: hit.blurb, url: `/c/${cat}/`, images: [wide(inCategory(cat)[0].slug)] } };
}

export default async function CategoryPage({ params }: Props) {
  const { cat } = await params;
  const c = CATEGORIES.find((q) => q.id === cat);
  if (!c) notFound();
  const list = inCategory(cat);
  return (
    <>
      <div className="mb-5 mt-4 flex items-center gap-4">
        <span style={{ color: c.color }}>
          <CatIcon id={c.id} size={52} />
        </span>
        <div>
          <h1 className="text-4xl">{c.name} games</h1>
          <p className="mt-1 max-w-prose font-medium" style={{ color: "var(--soft)" }}>
            {c.blurb}
          </p>
        </div>
      </div>
      <div className="shelf" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(clamp(150px, 19vw, 270px), 1fr))" }}>
        {list.map((g) => (
          <Tile key={g.slug} game={g} eager />
        ))}
      </div>
      <section className="prose mt-10">
        <h2>Which one should you play?</h2>
        {CATEGORY_TEXT[c.id].map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>
      <h2 className="mb-4 mt-12 text-3xl">Something else</h2>
      <div className="shelf">
        {GAMES.filter((g) => !list.includes(g)).map((g) => (
          <Tile key={g.slug} game={g} />
        ))}
      </div>
    </>
  );
}
