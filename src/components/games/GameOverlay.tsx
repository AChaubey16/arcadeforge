"use client";

import React from "react";
import { Play, RotateCcw, Trophy } from "lucide-react";

interface StartOverlayProps {
  slug: string;
  title: string;
  tagline: string;
  controlHint: string;
  accent?: string;
  onStart: () => void;
  extra?: React.ReactNode;
}

/**
 * Poki / CrazyGames-grade cinematic title overlay using the game's actual
 * 3D key-art cover softly blurred behind a crisp Play CTA.
 */
export function GameStartOverlay({
  slug,
  title,
  tagline,
  controlHint,
  accent = "linear-gradient(135deg, #6366F1, #06B6D4)",
  onStart,
  extra,
}: StartOverlayProps) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden p-4 text-center">
      {/* Crisp ambient cover art backdrop */}
      <img
        src={`/images/games/${slug}.jpg`}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-55"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#060811]/92 via-[#060811]/55 to-[#060811]/65 backdrop-blur-[2px]" />

      <div className="relative z-10 flex max-w-lg flex-col items-center">
        <h2 className="font-display text-3xl font-black tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)] sm:text-5xl">
          {title}
        </h2>
        <p className="mt-2 max-w-md text-xs font-medium text-slate-100/95 drop-shadow sm:text-sm">
          {tagline}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full px-8 py-3 text-sm font-black uppercase tracking-wider text-white shadow-2xl shadow-indigo-500/40 transition hover:scale-105 hover:brightness-110 active:scale-95"
            style={{ background: accent }}
          >
            <Play className="h-4 w-4 fill-current" />
            Play Now
          </button>
          {extra}
        </div>

        <p className="mt-4 rounded-full border border-white/15 bg-black/45 px-4 py-1 text-[11px] font-semibold text-cyan-200 backdrop-blur-md">
          {controlHint}
        </p>
      </div>
    </div>
  );
}

interface GameOverOverlayProps {
  title?: string;
  score: number;
  bestScore: number;
  statLabel?: string;
  statValue?: string;
  accent?: string;
  onRestart: () => void;
  extra?: React.ReactNode;
}

export function GameOverOverlay({
  title = "Run Complete",
  score,
  bestScore,
  statLabel,
  statValue,
  accent = "linear-gradient(135deg, #6366F1, #06B6D4)",
  onRestart,
  extra,
}: GameOverOverlayProps) {
  const isNewBest = score > 0 && score >= bestScore;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060812]/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#121628]/95 p-6 text-center shadow-2xl">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-cyan-300">
          {isNewBest ? "🏆 New Best Score!" : title}
        </p>
        <h3 className="font-display font-mono-num mt-1 text-4xl font-black text-white">
          {score.toLocaleString()}
        </h3>

        <div className="mt-4 flex items-center justify-center gap-3 text-xs">
          <div className="flex items-center gap-1 rounded-lg bg-white/5 px-3 py-1.5 text-amber-300 font-bold">
            <Trophy className="h-3.5 w-3.5" />
            {Math.max(bestScore, score).toLocaleString()}
          </div>
          {statLabel && statValue && (
            <div className="rounded-lg bg-white/5 px-3 py-1.5 text-slate-200 font-semibold">
              {statLabel}: <span className="text-cyan-300 font-bold">{statValue}</span>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {extra}
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full py-3 text-sm font-black uppercase tracking-wider text-white shadow-lg transition hover:scale-[1.03] hover:brightness-110 active:scale-95"
            style={{ background: accent }}
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
