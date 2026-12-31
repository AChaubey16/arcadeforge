"use client";
import Link from "@/components/Link";
import { Heart } from "lucide-react";
import { useState } from "react";
import { cover, preview, type GameItem } from "@/data/games";
import { K, NONE, useStored } from "@/lib/store";

/** Game cover that plays a short clip of the real game on hover. */
export function Tile({ game, className = "", eager = false }: { game: GameItem; className?: string; eager?: boolean }) {
  const [hover, setHover] = useState(false);
  const [on, setOn] = useState(false);
  const fav = useStored(K.favs, NONE).includes(game.slug);
  return (
    <Link
      href={`/play/${game.slug}/`}
      className={`tile ${className}`}
      style={{ "--c": game.color } as React.CSSProperties}
      onPointerEnter={(e) => e.pointerType === "mouse" && !matchMedia("(prefers-reduced-motion: reduce)").matches && setHover(true)}
      onPointerLeave={() => {
        setHover(false);
        setOn(false);
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, already sized */}
      <img src={cover(game.slug)} alt="" width={640} height={640} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} />
      {hover && <video src={preview(game.slug)} muted loop playsInline autoPlay data-on={on} onPlaying={() => setOn(true)} />}
      {fav && <Heart className="fav" size={20} aria-label="Favourite" />}
      <span className="name">{game.title}</span>
    </Link>
  );
}
