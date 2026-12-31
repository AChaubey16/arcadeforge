import Link from "@/components/Link";
import { Tile } from "@/components/Tile";
import { GAMES } from "@/data/games";

export const metadata = { title: "Page not found" };
export default function NotFound() {
  return (
    <div className="py-8 text-center">
      <h1 className="text-5xl">This page fell in a hole</h1>
      <p className="mt-3 text-lg font-medium" style={{ color: "var(--soft)" }}>
        Pick a game instead, or go <Link href="/" className="underline">home</Link>.
      </p>
      <div className="shelf mx-auto mt-8 max-w-4xl">
        {GAMES.slice(0, 5).map((g) => (
          <Tile key={g.slug} game={g} />
        ))}
      </div>
    </div>
  );
}
