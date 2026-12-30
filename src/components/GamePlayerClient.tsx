"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Gamepad2, Keyboard, Smartphone, Sparkles, Star, Trophy } from "lucide-react";
import type { GameItem } from "@/data/games";
import { getHighScore, setHighScore } from "@/lib/storage";
import { AdSlot } from "./AdSlot";
import { GameCard } from "./GameCard";
import { GameShell, type GameShellRenderProps } from "./GameShell";
import { BlockyNeonBlast } from "./games/BlockyNeonBlast";
import { NeonDriftSkyline } from "./games/NeonDriftSkyline";
import { OrbitalSlice } from "./games/OrbitalSlice";
import { TrollTrapDash } from "./games/TrollTrapDash";
import {
  CyberSnakeArena,
  DinoSurvivorWave,
  PlasmaPongOverdrive,
  TerritoryTurfIo,
  VoidHoleIo,
} from "./games/packs/ActionIoGames";
import {
  HighwayRushNitro,
  LaneSwitchRacer,
  MonsterRampJump,
  ParkMasterDrift,
  TurboDriftTouge,
} from "./games/packs/CarDriftGames";
import {
  BubblePopStorm,
  HexMergePulse,
  JuicyFruitMerge,
  Prism2048Slide,
  QuantumBrickBreaker,
} from "./games/packs/PuzzleMergeGames";
import {
  GravityFlipRunner,
  OrbitJumpPulse,
  SnowballRush3D,
  StarFighterNova,
  SubwayDashNeon,
  VelocityTunnel3D,
} from "./games/packs/RunnerGames";
import {
  BowDuelMaster,
  ChaosHoopsDunk,
  FlappyJetRush,
  RooftopParkourX,
  SkyStackTower,
} from "./games/packs/SkillPlatformGames";

function renderGameBySlug(slug: string, api: GameShellRenderProps) {
  switch (slug) {
    // Flagships / Core 4
    case "neon-drift-skyline": return <NeonDriftSkyline api={api} />;
    case "blocky-neon-blast": return <BlockyNeonBlast api={api} />;
    case "troll-trap-dash": return <TrollTrapDash api={api} />;
    case "orbital-slice": return <OrbitalSlice api={api} />;
    // Car & Drift (5 more)
    case "turbo-drift-touge": return <TurboDriftTouge api={api} />;
    case "highway-rush-nitro": return <HighwayRushNitro api={api} />;
    case "monster-ramp-jump": return <MonsterRampJump api={api} />;
    case "lane-switch-racer": return <LaneSwitchRacer api={api} />;
    case "park-master-drift": return <ParkMasterDrift api={api} />;
    // Puzzle & Merge (5 more)
    case "hex-merge-pulse": return <HexMergePulse api={api} />;
    case "quantum-brick-breaker": return <QuantumBrickBreaker api={api} />;
    case "juicy-fruit-merge": return <JuicyFruitMerge api={api} />;
    case "bubble-pop-storm": return <BubblePopStorm api={api} />;
    case "prism-2048-slide": return <Prism2048Slide api={api} />;
    // Skill & Platform (5 more)
    case "rooftop-parkour-x": return <RooftopParkourX api={api} />;
    case "sky-stack-tower": return <SkyStackTower api={api} />;
    case "flappy-jet-rush": return <FlappyJetRush api={api} />;
    case "bow-duel-master": return <BowDuelMaster api={api} />;
    case "chaos-hoops-dunk": return <ChaosHoopsDunk api={api} />;
    // Endless Runner (6)
    case "velocity-tunnel-3d": return <VelocityTunnel3D api={api} />;
    case "gravity-flip-runner": return <GravityFlipRunner api={api} />;
    case "subway-dash-neon": return <SubwayDashNeon api={api} />;
    case "snowball-rush-3d": return <SnowballRush3D api={api} />;
    case "orbit-jump-pulse": return <OrbitJumpPulse api={api} />;
    case "star-fighter-nova": return <StarFighterNova api={api} />;
    // .io & Action (5 more)
    case "cyber-snake-arena": return <CyberSnakeArena api={api} />;
    case "plasma-pong-overdrive": return <PlasmaPongOverdrive api={api} />;
    case "void-hole-io": return <VoidHoleIo api={api} />;
    case "dino-survivor-wave": return <DinoSurvivorWave api={api} />;
    case "territory-turf-io": return <TerritoryTurfIo api={api} />;
    default: return <NeonDriftSkyline api={api} />;
  }
}

export function GamePlayerClient({ game, relatedGames }: { game: GameItem; relatedGames: GameItem[] }) {
  const [bestScore, setBestScore] = useState(0);

  useEffect(() => {
    setBestScore(getHighScore(game.slug));
  }, [game.slug]);

  const handleSaveScore = (score: number) => {
    if (setHighScore(game.slug, score)) {
      setBestScore(score);
    }
  };

  return (
    <div className="relative mx-auto max-w-[1440px]">
      {/* Subtle Ambient Blurred Glow Behind Stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 right-0 left-0 -z-10 h-[520px] overflow-hidden opacity-28 blur-3xl"
      >
        <img src={`/images/games/${game.slug}.jpg`} alt="" className="h-full w-full scale-110 object-cover" />
      </div>

      {/* Compact Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
        <Link href="/" prefetch={false} className="transition hover:text-cyan-400">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span style={{ color: "var(--text-secondary)" }}>{game.category}</span>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>{game.title}</span>
      </nav>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_328px]">
        <div>
          <GameShell game={game} bestScore={bestScore} onSaveScore={handleSaveScore}>
            {(api) => renderGameBySlug(game.slug, api)}
          </GameShell>

          {/* Policy-Compliant Non-Clickable 160px Safety Margin Buffer */}
          <div className="ad-safety-buffer flex min-h-[160px] flex-col items-center justify-center" aria-hidden="true">
            <div className="flex items-center gap-2 text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
              <span className="h-px w-12" style={{ backgroundColor: "var(--border-subtle)" }} />
              <span>160px Safe Margin · Accidental-Click Protection</span>
              <span className="h-px w-12" style={{ backgroundColor: "var(--border-subtle)" }} />
            </div>
          </div>

          <div className="flex justify-center">
            <AdSlot format="leaderboard" slotId="1001001001" label="Advertisement" />
          </div>
        </div>

        {/* Right: Desktop Up-Next Thumbnail Rail + Safe Ad Slots */}
        <div className="hidden xl:flex flex-col gap-5 xl:pl-3">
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

          <AdSlot format="rectangle" slotId="2002002002" label="Sponsored Ad" />

          <div>
            <p className="font-display mb-2 text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
              Up Next
            </p>
            <div className="grid grid-cols-2 gap-2">
              {relatedGames.slice(0, 6).map((rel) => (
                <GameCard key={rel.id} game={rel} forceCompact />
              ))}
            </div>
          </div>

          <div className="ad-safety-buffer h-4" aria-hidden="true" />
          <AdSlot format="rectangle" slotId="3003003003" label="Advertisement" />
        </div>
      </div>

      {/* Rich SEO Guide */}
      <article
        className="mt-10 rounded-2xl border p-6 sm:p-8"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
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
                style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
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
          {game.overviewParagraphs.map((para, i) => <p key={i}>{para}</p>)}
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border p-4" style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}>
            <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider" style={{ color: "var(--accent-cyan)" }}>
              <Keyboard className="h-4 w-4" />
              Desktop Controls
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {game.controls.desktop.map((item) => (
                <li key={item.key} className="flex items-start justify-between gap-3">
                  <kbd className="font-mono-num shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold" style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-strong)", color: "var(--text-primary)" }}>
                    {item.key}
                  </kbd>
                  <span className="text-right" style={{ color: "var(--text-secondary)" }}>{item.action}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border p-4" style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}>
            <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider" style={{ color: "var(--accent-indigo)" }}>
              <Smartphone className="h-4 w-4" />
              Mobile &amp; Touch Controls
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm">
              {game.controls.mobile.map((item) => (
                <li key={item.gesture} className="flex items-start justify-between gap-3">
                  <span className="font-bold" style={{ color: "var(--text-primary)" }}>{item.gesture}</span>
                  <span className="text-right" style={{ color: "var(--text-secondary)" }}>{item.action}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mt-8">
          <h3 className="font-display flex items-center gap-2 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            <Sparkles className="h-5 w-5 text-amber-400" />
            Pro Tips for High Scores
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {game.proTips.map((tip, i) => (
              <li key={i} className="rounded-xl border p-3.5 text-xs leading-relaxed sm:text-sm" style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
                <span className="font-bold text-amber-400 mr-1.5">Tip #{i + 1}:</span>
                {tip}
              </li>
            ))}
          </ul>
        </section>
      </article>

      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-black" style={{ color: "var(--text-primary)" }}>More Games Like This</h2>
          <Link href="/" prefetch={false} className="text-xs font-semibold transition hover:underline" style={{ color: "var(--accent-cyan)" }}>
            View All 30 Games →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {relatedGames.slice(0, 8).map((rel) => <GameCard key={rel.id} game={rel} forceCompact />)}
        </div>
      </section>
    </div>
  );
}
