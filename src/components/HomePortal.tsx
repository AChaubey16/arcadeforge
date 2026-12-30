"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { Car, Flame, Gamepad2, Play, Puzzle, Sparkles, Star, Swords, Zap } from "lucide-react";
import { CATEGORIES, GAMES, type SidebarFilter } from "@/data/games";
import { GameCard } from "./GameCard";
import { GameCoverArt } from "./GameCoverArt";
import { usePortal } from "./ThemeProvider";

const GENRE_ACCENTS: Record<SidebarFilter, { icon: React.ComponentType<{ className?: string }>; grad: string }> = {
  all: { icon: Gamepad2, grad: "from-indigo-500 to-blue-600" },
  trending: { icon: Flame, grad: "from-rose-500 to-orange-500" },
  "Car & Drift": { icon: Car, grad: "from-amber-400 to-orange-600" },
  "Skill & Platform": { icon: Sparkles, grad: "from-purple-500 to-fuchsia-600" },
  "Puzzle & Merge": { icon: Puzzle, grad: "from-emerald-400 to-teal-600" },
  "Endless Runner": { icon: Zap, grad: "from-cyan-400 to-blue-600" },
  ".io & Action": { icon: Swords, grad: "from-orange-500 to-rose-600" },
};

export function HomePortal() {
  const { searchQuery, selectedCategory, setSelectedCategory, setSearchQuery } = usePortal();

  const isDefaultView = selectedCategory === "all" && searchQuery.trim() === "";

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAMES.filter((game) => {
      if (selectedCategory === "trending" && !game.trending) return false;
      if (selectedCategory !== "all" && selectedCategory !== "trending" && game.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.shortTagline.toLowerCase().includes(q) ||
        game.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, selectedCategory]);

  const flagship = GAMES[0]; // Neon Drift: Skyline
  const quickHits = [
    GAMES.find((g) => g.slug === "juicy-fruit-merge")!,
    GAMES.find((g) => g.slug === "void-hole-io")!,
    GAMES.find((g) => g.slug === "subway-dash-neon")!,
    GAMES.find((g) => g.slug === "monster-ramp-jump")!,
  ];
  const playableGames = GAMES.filter((g) => g.playable);
  const activeCategoryMeta = CATEGORIES.find((c) => c.id === selectedCategory) || CATEGORIES[0];

  return (
    <div className="space-y-6">
      {isDefaultView ? (
        <>
          {/* ABOVE-THE-FOLD CRAZYGAMES SPOTLIGHT HERO + 2x2 QUICK PLAYABLE GRID */}
          <section aria-label="Featured spotlight" className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            {/* Cinematic Hero Spotlight Banner */}
            <Link
              href={`/play/${flagship.slug}/`}
              prefetch={false}
              className="game-card group relative block min-h-[290px] sm:min-h-[340px] lg:min-h-[390px]"
            >
              <div className="absolute inset-0 transition-transform duration-700 ease-out group-hover:scale-105">
                <GameCoverArt game={flagship} priority objectPosition="center 62%" />
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060811]/95 via-[#060811]/35 to-transparent" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#060811]/85 via-[#060811]/25 to-transparent" />

              <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                <span className="rounded-md bg-gradient-to-r from-rose-500 to-orange-500 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg">
                  HOT · #1 PLAYED
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-md">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {flagship.rating}
                </span>
              </div>

              <div className="absolute right-5 bottom-5 left-5 flex flex-col justify-end gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-md">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-cyan-300">
                    {flagship.category} · 4 Unlockable Skins
                  </p>
                  <h1 className="font-display mt-1 text-3xl font-black leading-[1.02] tracking-tight text-white drop-shadow-lg sm:text-4xl lg:text-5xl">
                    {flagship.title}
                  </h1>
                  <p className="mt-2 line-clamp-2 text-xs text-slate-200/95 sm:text-sm">
                    {flagship.shortTagline}
                  </p>
                </div>

                <span
                  className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-6 py-3 text-sm font-black uppercase tracking-wider text-white shadow-xl shadow-indigo-500/40 transition-transform duration-300 group-hover:scale-105"
                  style={{ background: "linear-gradient(135deg, #6366F1, #06B6D4)" }}
                >
                  <Play className="h-4 w-4 fill-current" />
                  Play Now
                </span>
              </div>
            </Link>

            {/* Right 2x2 Lush Thumbnail Grid */}
            <div className="grid grid-cols-2 gap-3">
              {quickHits.map((game) => (
                <Link
                  key={game.id}
                  href={`/play/${game.slug}/`}
                  prefetch={false}
                  className="game-card group relative block aspect-[16/11] lg:aspect-auto lg:min-h-[188px]"
                  aria-label={`Play ${game.title}`}
                >
                  <div className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-105">
                    <GameCoverArt game={game} priority />
                  </div>
                  <div className="pointer-events-none absolute top-2 left-2 flex items-center gap-1">
                    {game.badge && (
                      <span
                        className={`rounded-md px-2 py-0.5 text-[9px] font-black uppercase tracking-wider shadow-md ${
                          game.badge === "HOT"
                            ? "bg-gradient-to-r from-rose-500 to-orange-500 text-white"
                            : game.badge === "NEW"
                            ? "bg-gradient-to-r from-cyan-400 to-indigo-500 text-white"
                            : "bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950"
                        }`}
                      >
                        {game.badge}
                      </span>
                    )}
                    {!game.playable && (
                      <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-100 backdrop-blur">
                        Soon
                      </span>
                    )}
                  </div>
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#05070E]/95 via-[#05070E]/50 to-transparent px-3 pt-9 pb-2.5 opacity-0 translate-y-1 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="font-display truncate text-xs font-extrabold text-white">{game.title}</span>
                    {game.playable && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-white">
                        <Play className="h-3 w-3 fill-current ml-0.5" />
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* FULL ASYMMETRIC POKI-STYLE BENTO WALL */}
          <section aria-label="Trending and featured games">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display flex items-center gap-2 text-lg font-black tracking-tight sm:text-xl" style={{ color: "var(--text-primary)" }}>
                <Flame className="h-5 w-5 text-rose-500" />
                Top Picks &amp; Arcade Bento
              </h2>
              <span className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                {playableGames.length} games · all playable now
              </span>
            </div>

            <div className="bento-grid">
              {GAMES.map((game) => (
                <GameCard key={game.id} game={game} />
              ))}
            </div>
          </section>

          {/* VIBRANT GENRE DISCOVERY TILES (CrazyGames Style!) */}
          <section aria-label="Browse by genre">
            <h2 className="font-display mb-2.5 text-lg font-black tracking-tight sm:text-xl" style={{ color: "var(--text-primary)" }}>
              Explore by Genre
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {CATEGORIES.filter((c) => c.id !== "all").map((cat) => {
                const accent = GENRE_ACCENTS[cat.id];
                const Icon = accent.icon;
                const count =
                  cat.id === "trending"
                    ? GAMES.filter((g) => g.trending).length
                    : GAMES.filter((g) => g.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`group flex items-center gap-3 rounded-2xl bg-gradient-to-br ${accent.grad} p-3.5 text-left text-white shadow-lg transition hover:-translate-y-1 hover:brightness-110`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/20 backdrop-blur-sm transition group-hover:scale-110">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display truncate text-sm font-extrabold leading-tight">{cat.shortLabel}</p>
                      <p className="text-[11px] font-medium text-white/85">{count} games</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* COMPACT SEO & ADSENSE EDITORIAL FOOTNOTE */}
          <section
            className="rounded-2xl border p-5 sm:p-6"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <h2 className="font-display text-base font-black" style={{ color: "var(--text-primary)" }}>
              Free Instant HTML5 Games — Zero Downloads
            </h2>
            <p className="mt-1.5 max-w-4xl text-xs leading-relaxed sm:text-sm" style={{ color: "var(--text-secondary)" }}>
              Welcome to <strong>ArcadeForge</strong>, a fast, original browser gaming portal built for desktop and mobile play. Master floating synthwave sky-bridges in{" "}
              <Link href="/play/neon-drift-skyline/" prefetch={false} className="font-semibold text-cyan-400 hover:underline">
                Neon Drift: Skyline
              </Link>
              , trigger explosive cross-blasts in{" "}
              <Link href="/play/blocky-neon-blast/" prefetch={false} className="font-semibold text-cyan-400 hover:underline">
                Blocky Neon Blast
              </Link>
              , dodge mischievous traps in{" "}
              <Link href="/play/troll-trap-dash/" prefetch={false} className="font-semibold text-cyan-400 hover:underline">
                Troll Trap Dash
              </Link>
              , or carve glowing cores in{" "}
              <Link href="/play/orbital-slice/" prefetch={false} className="font-semibold text-cyan-400 hover:underline">
                Orbital Slice
              </Link>
              —all running natively with local high-score saves and zero sign-ups.
            </p>
          </section>
        </>
      ) : (
        /* FILTERED / SEARCH RESULTS VIEW */
        <section>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="font-display text-2xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
                {searchQuery ? `Results for "${searchQuery}"` : activeCategoryMeta.label}
              </h1>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                {filteredGames.length} {filteredGames.length === 1 ? "game" : "games"} found
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="rounded-full border px-3.5 py-1.5 text-xs font-semibold transition hover:brightness-110"
              style={{
                backgroundColor: "var(--bg-surface-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              Reset Filter
            </button>
          </div>

          {filteredGames.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredGames.map((game) => (
                <GameCard key={game.id} game={game} forceCompact />
              ))}
            </div>
          ) : (
            <div
              className="rounded-2xl border p-12 text-center"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              <p className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                No games matched your search
              </p>
              <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                Try searching for drift, neon, block, trap, or slice.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
