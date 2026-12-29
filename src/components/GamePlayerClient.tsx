"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2, ChevronRight, Clock, Gamepad2, Keyboard, Smartphone, Sparkles, Star, Trophy, Zap } from "lucide-react";
import type { GameItem } from "@/data/games";
import { getHighScore, getNotifyOptIn, setHighScore, setNotifyOptIn } from "@/lib/storage";
import { AdSlot } from "./AdSlot";
import { GameCard } from "./GameCard";
import { GameCoverArt } from "./GameCoverArt";
import { GameShell } from "./GameShell";
import { BlockyNeonBlast } from "./games/BlockyNeonBlast";
import { NeonDriftSkyline } from "./games/NeonDriftSkyline";
import { OrbitalSlice } from "./games/OrbitalSlice";
import { TrollTrapDash } from "./games/TrollTrapDash";

export function GamePlayerClient({ game, relatedGames }: { game: GameItem; relatedGames: GameItem[] }) {
  const [bestScore, setBestScore] = useState(0);
  const [notified, setNotified] = useState(false);

  useEffect(() => {
    setBestScore(getHighScore(game.slug));
    setNotified(getNotifyOptIn(game.slug));
  }, [game.slug]);

  const handleSaveScore = (score: number) => {
    if (setHighScore(game.slug, score)) {
      setBestScore(score);
    }
  };

  const renderGame = (api: Parameters<React.ComponentProps<typeof GameShell>["children"]>[0]) => {
    switch (game.slug) {
      case "neon-drift-skyline":
        return <NeonDriftSkyline api={api} />;
      case "blocky-neon-blast":
        return <BlockyNeonBlast api={api} />;
      case "troll-trap-dash":
        return <TrollTrapDash api={api} />;
      case "orbital-slice":
        return <OrbitalSlice api={api} />;
      default:
        return null;
    }
  };

  return (
    <div className="relative mx-auto max-w-[1440px]">
      {/* Subtle Ambient Blurred Glow Behind Stage (CrazyGames Theater Mode Feel) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 right-0 left-0 -z-10 h-[520px] overflow-hidden opacity-25 blur-3xl"
      >
        <img src={`/images/games/${game.slug}.jpg`} alt="" className="h-full w-full object-cover scale-110" />
      </div>

      {/* Compact Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
        <Link href="/" className="transition hover:text-cyan-400">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span style={{ color: "var(--text-secondary)" }}>{game.category}</span>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>{game.title}</span>
      </nav>

      {/* Theater Stage Layout with Safe Ad Sidebar */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_328px]">
        {/* Left: Theater Mode Game Canvas */}
        <div>
          {game.playable ? (
            <GameShell game={game} bestScore={bestScore} onSaveScore={handleSaveScore}>
              {renderGame}
            </GameShell>
          ) : (
            <div
              className="relative overflow-hidden rounded-2xl border shadow-2xl"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-strong)" }}
            >
              <div className="relative aspect-[16/10] w-full min-h-[340px]">
                <GameCoverArt game={game} priority />
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060811]/72 p-6 text-center backdrop-blur-sm">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-200">
                    <Clock className="h-3.5 w-3.5" />
                    In Development · {game.releaseLabel || "Coming Soon"}
                  </span>
                  <h1 className="font-display mt-3 text-3xl font-black text-white drop-shadow sm:text-4xl">
                    {game.title}
                  </h1>
                  <p className="mt-2 max-w-md text-sm text-slate-200">{game.shortTagline}</p>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !notified;
                        setNotified(next);
                        setNotifyOptIn(game.slug, next);
                      }}
                      className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
                      style={{
                        background: notified
                          ? "#10B981"
                          : "linear-gradient(135deg, var(--accent-indigo), var(--accent-cyan))",
                      }}
                    >
                      {notified ? <CheckCircle2 className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                      {notified ? "Launch Reminder Saved" : "Notify Me on Launch"}
                    </button>
                    <Link
                      href="/play/neon-drift-skyline/"
                      className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
                    >
                      <Zap className="h-4 w-4 text-cyan-300" />
                      Play Neon Drift Now
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Policy-Compliant Non-Clickable 160px Safety Margin Buffer Before Bottom Leaderboard Ad */}
          <div
            className="ad-safety-buffer flex min-h-[160px] flex-col items-center justify-center"
            aria-hidden="true"
          >
            <div className="flex items-center gap-2 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
              <span className="h-px w-12" style={{ backgroundColor: "var(--border-subtle)" }} />
              <span>160px Safe Margin · Accidental-Click Protection</span>
              <span className="h-px w-12" style={{ backgroundColor: "var(--border-subtle)" }} />
            </div>
          </div>

          {/* 728x90 Leaderboard AdSense Zone */}
          <div className="flex justify-center">
            <AdSlot format="leaderboard" slotId="1001001001" label="Advertisement" />
          </div>
        </div>

        {/* Right: Desktop Up-Next Thumbnail Rail + Safe Ad Slots */}
        <div className="hidden xl:flex flex-col gap-5 xl:pl-3">
          {/* Quick Play Stats Pill Box */}
          <div
            className="flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-semibold"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <span className="inline-flex items-center gap-1 text-amber-400">
              <Star className="h-3.5 w-3.5 fill-amber-400" />
              {game.rating}
            </span>
            <span style={{ color: "var(--text-secondary)" }}>{game.plays} plays</span>
            <span className="inline-flex items-center gap-1 font-mono-num text-cyan-400">
              <Trophy className="h-3.5 w-3.5" />
              {bestScore.toLocaleString()}
            </span>
          </div>

          {/* Policy-Compliant 300x250 Sidebar Ad Unit */}
          <AdSlot format="rectangle" slotId="2002002002" label="Sponsored Ad" />

          {/* Up Next Thumbnail Grid */}
          <div>
            <p className="font-display mb-2 text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
              Up Next
            </p>
            <div className="grid grid-cols-2 gap-2">
              {relatedGames.slice(0, 4).map((rel) => (
                <GameCard key={rel.id} game={rel} forceCompact />
              ))}
            </div>
          </div>

          <div className="ad-safety-buffer h-4" aria-hidden="true" />

          <AdSlot format="rectangle" slotId="3003003003" label="Advertisement" />
        </div>
      </div>

      {/* Rich SEO Guide Section */}
      <article
        className="mt-10 rounded-2xl border p-6 sm:p-8"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5" style={{ borderColor: "var(--border-subtle)" }}>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em]" style={{ color: "var(--accent-cyan)" }}>
              Official ArcadeForge Game Guide
            </p>
            <h2 className="font-display mt-1 text-2xl font-black sm:text-3xl" style={{ color: "var(--text-primary)" }}>
              About {game.title}
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {game.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  backgroundColor: "var(--bg-surface-elevated)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        <section className="mt-6 space-y-3 text-sm leading-relaxed sm:text-[15px]" style={{ color: "var(--text-secondary)" }}>
          <h3 className="font-display flex items-center gap-2 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            <Gamepad2 className="h-5 w-5" style={{ color: "var(--accent-indigo)" }} />
            Game Overview
          </h3>
          {game.overviewParagraphs.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div
            className="rounded-xl border p-4"
            style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
          >
            <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider" style={{ color: "var(--accent-cyan)" }}>
              <Keyboard className="h-4 w-4" />
              Desktop Controls
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {game.controls.desktop.map((item) => (
                <li key={item.key} className="flex items-start justify-between gap-3">
                  <kbd
                    className="font-mono-num shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
                  >
                    {item.key}
                  </kbd>
                  <span className="text-right" style={{ color: "var(--text-secondary)" }}>
                    {item.action}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="rounded-xl border p-4"
            style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
          >
            <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider" style={{ color: "var(--accent-indigo)" }}>
              <Smartphone className="h-4 w-4" />
              Mobile &amp; Touch Controls
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {game.controls.mobile.map((item) => (
                <li key={item.gesture} className="flex items-start justify-between gap-3">
                  <span className="font-bold" style={{ color: "var(--text-primary)" }}>
                    {item.gesture}
                  </span>
                  <span className="text-right" style={{ color: "var(--text-secondary)" }}>
                    {item.action}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-8">
          <h3 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            How to Play
          </h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {game.howToPlay.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="mt-8">
          <h3 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Scoring &amp; Multiplier Mechanics
          </h3>
          <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
            {game.mechanics.map((m) => (
              <div
                key={m.title}
                className="rounded-xl border p-4"
                style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
              >
                <h4 className="font-display text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  {m.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {m.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-8">
          <h3 className="font-display flex items-center gap-2 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            <Sparkles className="h-5 w-5 text-amber-400" />
            Pro Tips for High Scores
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {game.proTips.map((tip, i) => (
              <li
                key={i}
                className="rounded-xl border p-3.5 text-xs leading-relaxed sm:text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-elevated)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <span className="font-bold text-amber-400 mr-1.5">Tip #{i + 1}:</span>
                {tip}
              </li>
            ))}
          </ul>
        </section>
      </article>

      {/* More Games Like This */}
      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-black" style={{ color: "var(--text-primary)" }}>
            More Games Like This
          </h2>
          <Link href="/" className="text-xs font-semibold transition hover:underline" style={{ color: "var(--accent-cyan)" }}>
            View All Games →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {relatedGames.map((rel) => (
            <GameCard key={rel.id} game={rel} forceCompact />
          ))}
        </div>
      </section>
    </div>
  );
}
