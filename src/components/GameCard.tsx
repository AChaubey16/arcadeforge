"use client";

import React from "react";
import Link from "next/link";
import { Clock, Play } from "lucide-react";
import type { GameItem } from "@/data/games";
import { GameCoverArt } from "./GameCoverArt";

const BADGE_STYLES: Record<NonNullable<GameItem["badge"]>, string> = {
  HOT: "bg-gradient-to-r from-rose-500 to-orange-500 text-white shadow-rose-500/40",
  NEW: "bg-gradient-to-r from-cyan-400 to-indigo-500 text-white shadow-cyan-500/40",
  TOP: "bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 shadow-amber-400/40",
};

/**
 * Pure thumbnail-first Poki & CrazyGames game card:
 * - Unobstructed, full-bleed 3D key art at rest
 * - Crisp tiny corner badge (HOT/NEW/TOP) only
 * - Smooth lift, glow ring, glossy sheen, and slide-up title reveal on hover
 */
export function GameCard({
  game,
  forceCompact = false,
  priority = false,
  showHeroOverlay = false,
}: {
  game: GameItem;
  forceCompact?: boolean;
  priority?: boolean;
  showHeroOverlay?: boolean;
}) {
  const spanClass = forceCompact
    ? "aspect-[4/3]"
    : game.featuredSize === "2x2"
    ? "bento-2x2"
    : game.featuredSize === "2x1"
    ? "bento-2x1"
    : "bento-1x1";

  const isHero = showHeroOverlay || (!forceCompact && game.featuredSize === "2x2");

  return (
    <Link
      href={`/play/${game.slug}/`}
      prefetch={false}
      className={`game-card group block ${spanClass}`}
      aria-label={`Play ${game.title}`}
    >
      {/* Full-bleed crisp 3D key art */}
      <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-105">
        <GameCoverArt game={game} priority={priority} />
      </div>

      {/* Tiny glossy corner badge (no clutter!) */}
      <div className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1">
        {game.badge && (
          <span
            className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider shadow-md ${BADGE_STYLES[game.badge]}`}
          >
            {game.badge}
          </span>
        )}
        {!game.playable && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-black/65 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-100 backdrop-blur-md">
            <Clock className="h-2.5 w-2.5" />
            Soon
          </span>
        )}
      </div>

      {/* Subtle hover-only title bar on standard cards (TRUE Poki/CrazyGames style!) */}
      {isHero ? (
        <>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05070E]/90 via-transparent to-transparent opacity-95" />
          <div className="absolute right-0 bottom-0 left-0 z-10 flex items-end justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-200 backdrop-blur-md">
                Featured · {game.category}
              </span>
              <h3 className="font-display mt-1 text-xl font-black leading-tight text-white drop-shadow-md sm:text-3xl">
                {game.title}
              </h3>
            </div>
            <span
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider text-white shadow-xl shadow-indigo-500/40 transition-transform duration-300 group-hover:scale-110"
              style={{ background: "linear-gradient(135deg, #6366F1, #06B6D4)" }}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Play
            </span>
          </div>
        </>
      ) : (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 bg-gradient-to-t from-[#05070E]/95 via-[#05070E]/55 to-transparent px-3 pt-10 pb-2.5 opacity-0 translate-y-1.5 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
          <h3 className="font-display truncate text-xs font-extrabold text-white drop-shadow sm:text-[13px]">
            {game.title}
          </h3>
          {game.playable && (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white shadow-md">
              <Play className="h-3 w-3 fill-current ml-0.5" />
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
