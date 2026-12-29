"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  HelpCircle,
  Trophy,
  X,
  Sparkles,
  Tv,
} from "lucide-react";
import type { GameItem } from "@/data/games";
import { arcadeAudio } from "@/lib/audio";
import { registerMockAdListener, type MockAdRequest } from "@/lib/h5ads";
import { usePortal } from "./ThemeProvider";

export interface GameShellRenderProps {
  paused: boolean;
  setPaused: (paused: boolean) => void;
  restartKey: number;
  triggerRestart: () => void;
  score: number;
  setScore: (score: number) => void;
  bestScore: number;
  reportFinalScore: (score: number) => void;
  extraStat?: string;
  setExtraStat: (val: string | undefined) => void;
  muted: boolean;
}

interface GameShellProps {
  game: GameItem;
  children: (api: GameShellRenderProps) => React.ReactNode;
  bestScore: number;
  onSaveScore: (score: number) => void;
  accentLabel?: string;
}

export function GameShell({ game, children, bestScore, onSaveScore }: GameShellProps) {
  const { muted, toggleMute } = usePortal();
  const containerRef = useRef<HTMLDivElement>(null);

  const [paused, setPaused] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [restartKey, setRestartKey] = useState(0);
  const [score, setScore] = useState(0);
  const [extraStat, setExtraStat] = useState<string | undefined>(undefined);
  const [mockAd, setMockAd] = useState<MockAdRequest | null>(null);
  const [adCountdown, setAdCountdown] = useState(3);

  useEffect(() => {
    const unsub = registerMockAdListener((req) => {
      setMockAd(req);
      setAdCountdown(3);
      if (req) {
        setPaused(true);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!mockAd) return;
    if (adCountdown <= 0) return;
    const t = window.setTimeout(() => setAdCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [mockAd, adCountdown]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    arcadeAudio.playClick();
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      void el.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }, []);

  const triggerRestart = useCallback(() => {
    arcadeAudio.playClick();
    setPaused(false);
    setScore(0);
    setRestartKey((k) => k + 1);
  }, []);

  const reportFinalScore = useCallback(
    (finalScore: number) => {
      onSaveScore(finalScore);
    },
    [onSaveScore]
  );

  // Global keyboard shortcuts (P for Pause, M for Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "KeyP" && !mockAd && !showHelp) {
        setPaused((p) => !p);
      } else if (e.code === "KeyM") {
        toggleMute();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleMute, mockAd, showHelp]);

  return (
    <div
      ref={containerRef}
      className="flex w-full flex-col overflow-hidden rounded-2xl border shadow-2xl"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-strong)",
      }}
    >
      {/* Unified Top Utility Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          backgroundColor: "var(--bg-surface-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: game.palette.secondary, boxShadow: `0 0 10px ${game.palette.secondary}` }}
          />
          <h1 className="font-display truncate text-sm font-bold sm:text-base" style={{ color: "var(--text-primary)" }}>
            {game.title}
          </h1>
          <span
            className="hidden rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-block"
            style={{ backgroundColor: "rgba(99, 102, 241, 0.16)", color: "var(--accent-indigo)" }}
          >
            {game.category}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {extraStat && (
            <div
              className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
              style={{ backgroundColor: "rgba(6, 182, 212, 0.14)", color: "var(--accent-cyan)" }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="font-mono-num">{extraStat}</span>
            </div>
          )}

          <div
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Score
            </span>
            <span className="font-mono-num font-bold" style={{ color: "var(--text-primary)" }}>
              {score.toLocaleString()}
            </span>
          </div>

          <div
            className="hidden items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs sm:flex"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono-num font-bold text-amber-400">{bestScore.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute game audio" : "Mute game audio"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border transition hover:brightness-110"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: muted ? "var(--accent-rose)" : "var(--text-primary)",
            }}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Playable Game Stage */}
      <div className="relative aspect-[16/10] w-full min-h-[360px] max-h-[68vh] overflow-hidden bg-[#070910] sm:min-h-[460px]">
        {children({
          paused,
          setPaused,
          restartKey,
          triggerRestart,
          score,
          setScore,
          bestScore,
          reportFinalScore,
          extraStat,
          setExtraStat,
          muted,
        })}

        {/* Pause Overlay */}
        {paused && !mockAd && !showHelp && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070910]/75 p-4 backdrop-blur-sm">
            <div
              className="w-full max-w-sm rounded-2xl border p-6 text-center shadow-2xl"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-strong)" }}
            >
              <h2 className="font-display text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
                Paused
              </h2>
              <p className="mt-1.5 text-xs" style={{ color: "var(--text-secondary)" }}>
                {game.controls.summary}
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    arcadeAudio.playClick();
                    setPaused(false);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
                  style={{ background: "linear-gradient(135deg, var(--accent-indigo), var(--accent-cyan))" }}
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume Game
                </button>
                <button
                  type="button"
                  onClick={triggerRestart}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition hover:opacity-90"
                  style={{
                    backgroundColor: "var(--bg-surface-elevated)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart Run
                </button>
              </div>
            </div>
          </div>
        )}

        {/* How to Play Modal */}
        {showHelp && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#070910]/82 p-4 backdrop-blur-sm">
            <div
              className="max-h-[90%] w-full max-w-lg overflow-y-auto rounded-2xl border p-5 shadow-2xl sm:p-6"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-strong)" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                  How to Play {game.title}
                </h2>
                <button
                  type="button"
                  aria-label="Close help modal"
                  onClick={() => {
                    setShowHelp(false);
                    setPaused(false);
                  }}
                  className="rounded-lg p-1.5"
                  style={{ backgroundColor: "var(--bg-surface-elevated)", color: "var(--text-secondary)" }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-xs sm:text-sm">
                <div>
                  <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--accent-cyan)" }}>
                    Desktop Controls
                  </h3>
                  <div className="space-y-1.5">
                    {game.controls.desktop.map((c) => (
                      <div
                        key={c.key}
                        className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                        style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
                      >
                        <kbd className="font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-primary)" }}>
                          {c.key}
                        </kbd>
                        <span className="text-right text-xs" style={{ color: "var(--text-secondary)" }}>
                          {c.action}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--accent-indigo)" }}>
                    Mobile &amp; Touch
                  </h3>
                  <div className="space-y-1.5">
                    {game.controls.mobile.map((c) => (
                      <div
                        key={c.gesture}
                        className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                        style={{ backgroundColor: "var(--bg-surface-elevated)", borderColor: "var(--border-subtle)" }}
                      >
                        <span className="font-semibold text-xs" style={{ color: "var(--text-primary)" }}>
                          {c.gesture}
                        </span>
                        <span className="text-right text-xs" style={{ color: "var(--text-secondary)" }}>
                          {c.action}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowHelp(false);
                    setPaused(false);
                  }}
                  className="mt-2 w-full rounded-xl py-2.5 text-sm font-bold text-white"
                  style={{ background: "linear-gradient(135deg, var(--accent-indigo), var(--accent-cyan))" }}
                >
                  Got It — Play!
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mock Google H5 Games Ads Preview Modal */}
        {mockAd && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04060B]/92 p-4 backdrop-blur-md">
            <div className="w-full max-w-md rounded-2xl border border-indigo-500/40 bg-[#121626] p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/20 text-indigo-400">
                <Tv className="h-6 w-6" />
              </div>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">
                Google H5 Ads Preview · {mockAd.type}
              </p>
              <h3 className="font-display mt-1 text-xl font-bold text-white">
                {mockAd.type === "rewarded" ? mockAd.rewardLabel || "Rewarded Ad" : "Interstitial Ad Break"}
              </h3>
              <p className="mt-2 text-xs text-slate-400">
                Simulated <code className="text-cyan-300">window.adBreak</code> placement ({mockAd.name}). Set{" "}
                <code className="text-slate-200">NEXT_PUBLIC_ADSENSE_PUB_ID</code> in production to activate live video ads.
              </p>

              <div className="mt-5 flex items-center justify-center gap-3">
                {mockAd.type === "rewarded" && (
                  <button
                    type="button"
                    onClick={() => {
                      setPaused(false);
                      mockAd.onComplete(false);
                    }}
                    className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Skip
                  </button>
                )}
                <button
                  type="button"
                  disabled={adCountdown > 0}
                  onClick={() => {
                    setPaused(false);
                    mockAd.onComplete(true);
                  }}
                  className="rounded-xl px-5 py-2.5 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ background: "linear-gradient(135deg, #6366F1, #06B6D4)" }}
                >
                  {adCountdown > 0
                    ? `Ready in ${adCountdown}s...`
                    : mockAd.type === "rewarded"
                    ? "Claim Reward"
                    : "Continue Game"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Unified Bottom Utility Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5"
        style={{
          backgroundColor: "var(--bg-surface-elevated)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              arcadeAudio.playClick();
              setPaused((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {paused ? "Resume" : "Pause"}
          </button>

          <button
            type="button"
            onClick={triggerRestart}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            onClick={() => {
              arcadeAudio.playClick();
              setPaused(true);
              setShowHelp(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            How to Play
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] sm:inline" style={{ color: "var(--text-muted)" }}>
            100% HTML5 · Zero Downloads
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:brightness-110"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isFullscreen ? "Exit" : "Fullscreen"}
          </button>
        </div>
      </div>
    </div>
  );
}
