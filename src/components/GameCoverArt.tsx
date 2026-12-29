"use client";

import React from "react";
import type { GameItem } from "@/data/games";

/**
 * Full-bleed studio-grade game key-art stored locally in /public/images/games/.
 * Zero external image dependencies — works seamlessly with Next.js static export.
 */
export function GameCoverArt({
  game,
  priority = false,
  objectPosition = "center",
}: {
  game: GameItem;
  priority?: boolean;
  objectPosition?: string;
}) {
  return (
    <img
      src={`/images/games/${game.slug}.jpg`}
      alt={`${game.title} — ${game.category} browser game`}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      draggable={false}
      style={{ objectPosition }}
      className="h-full w-full object-cover select-none"
    />
  );
}
