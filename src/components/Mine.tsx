"use client";
import { GAMES, getGame, type GameItem } from "@/data/games";
import { K, NONE, useStored } from "@/lib/store";
import { Tile } from "./Tile";

/** Favourites and recently played, read from this browser. */
export function Mine() {
  const recent = useStored(K.recent, NONE);
  const favs = useStored(K.favs, NONE);
  const list = [...new Set([...favs, ...recent])].map(getGame).filter((g): g is GameItem => !!g).slice(0, 8);
  if (!list.length || list.length === GAMES.length) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-3xl">Jump back in</h2>
      <div className="shelf">
        {list.map((g) => (
          <Tile key={g.slug} game={g} />
        ))}
      </div>
    </section>
  );
}
