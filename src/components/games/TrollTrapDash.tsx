"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Trophy } from "lucide-react";
import { arcadeAudio } from "@/lib/audio";
import type { GameShellRenderProps } from "../GameShell";

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  fake?: boolean;
  falling?: boolean;
  vy?: number;
}

interface Spike {
  x: number;
  y: number;
  w: number;
  h: number;
  ambush?: boolean;
  triggerX?: number;
  active?: boolean;
}

interface StageDef {
  title: string;
  hint: string;
  platforms: Platform[];
  spikes: Spike[];
  door: { x: number; y: number; w: number; h: number; dodgesLeft: number };
}

const WORLD_W = 800;
const WORLD_H = 500;

function makeStages(): StageDef[] {
  return [
    {
      title: "Stage 1 · Trust Issues",
      hint: "That middle tile looks super solid...",
      platforms: [
        { x: 30, y: 370, w: 210, h: 32 },
        { x: 270, y: 370, w: 120, h: 32, fake: true },
        { x: 420, y: 345, w: 140, h: 32 },
        { x: 595, y: 320, w: 175, h: 32 },
      ],
      spikes: [{ x: 485, y: 317, w: 28, h: 28 }],
      door: { x: 706, y: 256, w: 38, h: 64, dodgesLeft: 0 },
    },
    {
      title: "Stage 2 · Ambush Alley",
      hint: "Walk lightly near open floor space.",
      platforms: [
        { x: 30, y: 380, w: 240, h: 32 },
        { x: 300, y: 380, w: 210, h: 32 },
        { x: 545, y: 350, w: 225, h: 32 },
      ],
      spikes: [
        { x: 185, y: 352, w: 28, h: 28, ambush: true, triggerX: 135, active: false },
        { x: 390, y: 352, w: 28, h: 28 },
        { x: 615, y: 322, w: 28, h: 28, ambush: true, triggerX: 550, active: false },
      ],
      door: { x: 710, y: 286, w: 38, h: 64, dodgesLeft: 0 },
    },
    {
      title: "Stage 3 · Shy Portal",
      hint: "The exit is feeling nervous today.",
      platforms: [
        { x: 30, y: 380, w: 190, h: 32 },
        { x: 255, y: 340, w: 140, h: 32 },
        { x: 430, y: 305, w: 130, h: 32, fake: true },
        { x: 545, y: 365, w: 225, h: 32 },
      ],
      spikes: [{ x: 325, y: 312, w: 28, h: 28 }],
      door: { x: 690, y: 301, w: 38, h: 64, dodgesLeft: 1 },
    },
    {
      title: "Stage 4 · Final Prank",
      hint: "One last gauntlet. Bait first, leap second.",
      platforms: [
        { x: 30, y: 385, w: 165, h: 32 },
        { x: 225, y: 355, w: 110, h: 32, fake: true },
        { x: 365, y: 325, w: 135, h: 32 },
        { x: 530, y: 355, w: 240, h: 32 },
      ],
      spikes: [
        { x: 135, y: 357, w: 28, h: 28, ambush: true, triggerX: 92, active: false },
        { x: 418, y: 297, w: 28, h: 28 },
        { x: 625, y: 327, w: 28, h: 28, ambush: true, triggerX: 565, active: false },
      ],
      door: { x: 705, y: 291, w: 38, h: 64, dodgesLeft: 1 },
    },
  ];
}

export function TrollTrapDash({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stageIdx, setStageIdx] = useState(0);
  const [deaths, setDeaths] = useState(0);
  const [won, setWon] = useState(false);

  const keysRef = useRef({ left: false, right: false, jump: false });
  const stageRef = useRef<StageDef[]>(makeStages());
  const stageIdxRef = useRef(0);
  const deathsRef = useRef(0);
  const wonRef = useRef(false);
  const pausedRef = useRef(api.paused);
  const playerRef = useRef({ x: 70, y: 310, w: 26, h: 26, vx: 0, vy: 0, grounded: false });
  const msgRef = useRef<{ text: string; timer: number }>({ text: "", timer: 0 });
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number; life: number; color: string }[]>([]);

  useEffect(() => {
    pausedRef.current = api.paused;
  }, [api.paused]);

  const respawnPlayer = useCallback((incDeath = false) => {
    const fresh = makeStages();
    stageRef.current[stageIdxRef.current] = fresh[stageIdxRef.current];
    playerRef.current = { x: 70, y: 310, w: 26, h: 26, vx: 0, vy: 0, grounded: false };
    if (incDeath) {
      deathsRef.current += 1;
      setDeaths(deathsRef.current);
      api.setExtraStat(`${deathsRef.current} FAILS`);
      arcadeAudio.playCrash();
    }
  }, [api]);

  const resetAll = useCallback(() => {
    stageRef.current = makeStages();
    stageIdxRef.current = 0;
    deathsRef.current = 0;
    wonRef.current = false;
    setStageIdx(0);
    setDeaths(0);
    setWon(false);
    playerRef.current = { x: 70, y: 310, w: 26, h: 26, vx: 0, vy: 0, grounded: false };
    api.setScore(1000);
    api.setExtraStat("0 FAILS");
  }, [api]);

  useEffect(() => {
    resetAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api.restartKey]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keysRef.current.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") keysRef.current.right = true;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        e.preventDefault();
        keysRef.current.jump = true;
      }
      if (e.code === "KeyR") respawnPlayer(false);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keysRef.current.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keysRef.current.right = false;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keysRef.current.jump = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [respawnPlayer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const spawnBurst = (x: number, y: number, color: string) => {
      for (let i = 0; i < 14; i++) {
        particlesRef.current.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 260,
          vy: (Math.random() - 0.7) * 260,
          life: 0.45,
          color,
        });
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      const stage = stageRef.current[stageIdxRef.current];
      const p = playerRef.current;

      if (!pausedRef.current && !wonRef.current && stage) {
        const moveSpeed = 245;
        p.vx = keysRef.current.left ? -moveSpeed : keysRef.current.right ? moveSpeed : 0;
        if (keysRef.current.jump && p.grounded) {
          arcadeAudio.unlock();
          arcadeAudio.playJump();
          p.vy = -445;
          p.grounded = false;
        }

        p.vy += 1080 * dt;
        p.x = Math.max(8, Math.min(WORLD_W - p.w - 8, p.x + p.vx * dt));
        p.y += p.vy * dt;
        p.grounded = false;

        // Platform collisions & fake falling floor trigger
        for (const plat of stage.platforms) {
          if (plat.falling) {
            plat.vy = (plat.vy || 0) + 720 * dt;
            plat.y += plat.vy * dt;
            continue;
          }
          if (
            p.x + p.w > plat.x &&
            p.x < plat.x + plat.w &&
            p.y + p.h >= plat.y &&
            p.y + p.h - p.vy * dt <= plat.y + 12 &&
            p.vy >= 0
          ) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.grounded = true;
            if (plat.fake) {
              plat.falling = true;
              plat.vy = 60;
              msgRef.current = { text: "NOPE! FAKE FLOOR!", timer: 1.0 };
            }
          }
        }

        // Ambush spike triggers & hits
        for (const sp of stage.spikes) {
          if (sp.ambush && !sp.active && sp.triggerX !== undefined && p.x > sp.triggerX) {
            sp.active = true;
            msgRef.current = { text: "SURPRISE!", timer: 0.7 };
          }
          if (sp.ambush && !sp.active) continue;
          if (p.x + p.w - 5 > sp.x + 4 && p.x + 5 < sp.x + sp.w - 4 && p.y + p.h - 4 > sp.y + 6 && p.y + 4 < sp.y + sp.h) {
            spawnBurst(p.x + p.w / 2, p.y + p.h / 2, "#F43F5E");
            respawnPlayer(true);
            break;
          }
        }

        // Fall off screen
        if (p.y > WORLD_H + 30) {
          spawnBurst(p.x + p.w / 2, WORLD_H - 10, "#F59E0B");
          respawnPlayer(true);
        }

        // Fleeing Troll Door
        const d = stage.door;
        if (d.dodgesLeft > 0 && Math.abs(p.x - d.x) < 76 && Math.abs(p.y - d.y) < 75) {
          d.dodgesLeft -= 1;
          d.x = Math.max(520, d.x - 108);
          msgRef.current = { text: "PSYCH! OVER HERE!", timer: 1.0 };
          arcadeAudio.playJump();
        }

        // Enter Exit Portal
        if (p.x + p.w > d.x && p.x < d.x + d.w && p.y + p.h > d.y && p.y < d.y + d.h) {
          arcadeAudio.playWin();
          spawnBurst(d.x + d.w / 2, d.y + d.h / 2, "#22D3EE");
          if (stageIdxRef.current + 1 < stageRef.current.length) {
            stageIdxRef.current += 1;
            setStageIdx(stageIdxRef.current);
            playerRef.current = { x: 70, y: 310, w: 26, h: 26, vx: 0, vy: 0, grounded: false };
            api.setScore(Math.max(100, 1000 + stageIdxRef.current * 250 - deathsRef.current * 45));
          } else {
            wonRef.current = true;
            setWon(true);
            const finalScore = Math.max(200, 2000 - deathsRef.current * 60);
            api.setScore(finalScore);
            api.reportFinalScore(finalScore);
          }
        }

        if (msgRef.current.timer > 0) msgRef.current.timer -= dt;
        for (const pt of particlesRef.current) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 420 * dt;
          pt.life -= dt;
        }
        particlesRef.current = particlesRef.current.filter((pt) => pt.life > 0);
      }

      // Render
      const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      bg.addColorStop(0, "#1E0E24");
      bg.addColorStop(1, "#0B0D14");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Subtle background grid
      ctx.strokeStyle = "rgba(244,63,94,0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= WORLD_W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, WORLD_H);
        ctx.stroke();
      }
      for (let y = 0; y <= WORLD_H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WORLD_W, y);
        ctx.stroke();
      }

      if (stage) {
        // Stage Title & Hint
        ctx.fillStyle = "#F8FAFC";
        ctx.font = "800 18px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(stage.title, 28, 38);
        ctx.fillStyle = "#94A3B8";
        ctx.font = "500 13px system-ui, sans-serif";
        ctx.fillText(stage.hint, 28, 60);

        // Platforms
        for (const plat of stage.platforms) {
          ctx.fillStyle = plat.fake ? "#2B1D36" : "#1B2138";
          ctx.strokeStyle = plat.fake ? "#F59E0B" : "#6366F1";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 8);
          ctx.fill();
          ctx.stroke();
        }

        // Spikes
        for (const sp of stage.spikes) {
          if (sp.ambush && !sp.active) continue;
          ctx.fillStyle = "#F43F5E";
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y + sp.h);
          ctx.lineTo(sp.x + sp.w / 2, sp.y);
          ctx.lineTo(sp.x + sp.w, sp.y + sp.h);
          ctx.closePath();
          ctx.fill();
        }

        // Exit Portal
        const d = stage.door;
        ctx.fillStyle = "rgba(6,182,212,0.22)";
        ctx.strokeStyle = "#22D3EE";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(d.x, d.y, d.w, d.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#E0F2FE";
        ctx.beginPath();
        ctx.arc(d.x + d.w / 2, d.y + d.h / 2, 6, 0, Math.PI * 2);
        ctx.fill();

        // Player cube
        ctx.fillStyle = "#F59E0B";
        ctx.strokeStyle = "#FEF08A";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.arc(p.x + 9, p.y + 10, 2.6, 0, Math.PI * 2);
        ctx.arc(p.x + 18, p.y + 10, 2.6, 0, Math.PI * 2);
        ctx.fill();

        // Particles
        for (const pt of particlesRef.current) {
          ctx.globalAlpha = Math.max(0, pt.life / 0.45);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
        }
        ctx.globalAlpha = 1;

        if (msgRef.current.timer > 0) {
          ctx.fillStyle = "#FDE047";
          ctx.textAlign = "center";
          ctx.font = "900 22px system-ui, sans-serif";
          ctx.fillText(msgRef.current.text, WORLD_W / 2, 130);
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [api, respawnPlayer]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0D14] select-none touch-none">
      <canvas ref={canvasRef} width={WORLD_W} height={WORLD_H} className="block h-full w-full object-contain" />

      {/* Mobile Touch Controls */}
      {!won && (
        <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between md:opacity-60 hover:opacity-100 transition">
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Move left"
              onPointerDown={() => (keysRef.current.left = true)}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black/55 text-white backdrop-blur"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Move right"
              onPointerDown={() => (keysRef.current.right = true)}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black/55 text-white backdrop-blur"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
          <span className="hidden rounded-full bg-black/50 px-3 py-1 text-[11px] font-semibold text-slate-300 sm:inline">
            Stage {stageIdx + 1}/4 · Fails: {deaths}
          </span>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={() => (keysRef.current.jump = true)}
            onPointerUp={() => (keysRef.current.jump = false)}
            onPointerLeave={() => (keysRef.current.jump = false)}
            className="flex h-11 w-16 items-center justify-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/25 text-xs font-black text-amber-200 backdrop-blur"
          >
            <ArrowUp className="h-4 w-4" />
            JUMP
          </button>
        </div>
      )}

      {won && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-emerald-400/40 bg-[#121626] p-6 text-center shadow-2xl">
            <Trophy className="mx-auto h-10 w-10 text-amber-400" />
            <h2 className="font-display mt-2 text-2xl font-black text-white">Prank Master!</h2>
            <p className="mt-1 text-xs text-slate-300">
              All 4 stages cleared in <strong className="text-amber-300">{deaths}</strong> fails.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg, #F59E0B, #F43F5E)" }}
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
