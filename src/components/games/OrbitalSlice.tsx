"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Shield } from "lucide-react";
import { arcadeAudio } from "@/lib/audio";
import type { GameShellRenderProps } from "../GameShell";

interface EnergyCore {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vrot: number;
  kind: "cyan" | "emerald" | "indigo" | "gold" | "mine";
  sliced: boolean;
}

interface CoreHalf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vrot: number;
  color: string;
  side: -1 | 1;
  life: number;
}

interface TrailPt {
  x: number;
  y: number;
  life: number;
}

interface SliceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

const CORE_COLORS: Record<EnergyCore["kind"], string> = {
  cyan: "#06B6D4",
  emerald: "#10B981",
  indigo: "#6366F1",
  gold: "#FDE047",
  mine: "#F43F5E",
};

export function OrbitalSlice({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const [shields, setShields] = useState(3);

  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const pointerDownRef = useRef(false);
  const simRef = useRef({
    cores: [] as EnergyCore[],
    halves: [] as CoreHalf[],
    trail: [] as TrailPt[],
    particles: [] as SliceParticle[],
    popups: [] as { x: number; y: number; text: string; color: string; life: number }[],
    nextId: 1,
    spawnTimer: 0.4,
    score: 0,
    shields: 3,
    sweepCombo: 0,
    sweepTimer: 0,
    shake: 0,
  });

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    pausedRef.current = api.paused;
  }, [api.paused]);

  const resetRun = useCallback(() => {
    simRef.current = {
      cores: [],
      halves: [],
      trail: [],
      particles: [],
      popups: [],
      nextId: 1,
      spawnTimer: 0.35,
      score: 0,
      shields: 3,
      sweepCombo: 0,
      sweepTimer: 0,
      shake: 0,
    };
    setScore(0);
    setShields(3);
    api.setScore(0);
    api.setExtraStat("3 SHIELDS");
  }, [api]);

  useEffect(() => {
    resetRun();
    setPhase("ready");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api.restartKey]);

  const start = useCallback(() => {
    arcadeAudio.unlock();
    arcadeAudio.playClick();
    resetRun();
    setPhase("playing");
  }, [resetRun]);

  const sliceAt = useCallback(
    (clientX: number, clientY: number) => {
      if (phaseRef.current !== "playing" || pausedRef.current) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * canvas.width;
      const y = ((clientY - rect.top) / rect.height) * canvas.height;

      const sim = simRef.current;
      sim.trail.push({ x, y, life: 0.22 });
      if (sim.trail.length > 26) sim.trail.shift();

      for (const c of sim.cores) {
        if (c.sliced) continue;
        if (Math.hypot(x - c.x, y - c.y) <= c.r + 16) {
          c.sliced = true;
          if (c.kind === "mine") {
            sim.shields -= 1;
            sim.shake = 14;
            setShields(sim.shields);
            api.setExtraStat(`${Math.max(0, sim.shields)} SHIELDS`);
            arcadeAudio.playCrash();
            sim.popups.push({ x: c.x, y: c.y, text: "MINE HIT!", color: "#F43F5E", life: 0.9 });
            for (let i = 0; i < 16; i++) {
              const a = Math.random() * Math.PI * 2;
              sim.particles.push({ x: c.x, y: c.y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, color: "#F43F5E", life: 0.55 });
            }
            if (sim.shields <= 0) {
              setPhase("gameover");
              api.reportFinalScore(sim.score);
            }
          } else {
            sim.sweepCombo += 1;
            sim.sweepTimer = 0.45;
            const pts = (c.kind === "gold" ? 50 : 10) * Math.min(5, sim.sweepCombo);
            sim.score += pts;
            setScore(sim.score);
            api.setScore(sim.score);
            arcadeAudio.playSlice(sim.sweepCombo);
            sim.popups.push({
              x: c.x,
              y: c.y,
              text: sim.sweepCombo >= 2 ? `${sim.sweepCombo}X +${pts}` : `+${pts}`,
              color: CORE_COLORS[c.kind],
              life: 0.7,
            });
            // Split into 2 tumbling halves
            for (const side of [-1, 1] as const) {
              sim.halves.push({
                x: c.x + side * 6,
                y: c.y,
                vx: c.vx + side * 120,
                vy: c.vy - 40,
                r: c.r,
                rot: c.rot,
                vrot: side * 4.5,
                color: CORE_COLORS[c.kind],
                side,
                life: 1.0,
              });
            }
            for (let i = 0; i < 10; i++) {
              const a = Math.random() * Math.PI * 2;
              sim.particles.push({
                x: c.x,
                y: c.y,
                vx: Math.cos(a) * 140,
                vy: Math.sin(a) * 140,
                color: CORE_COLORS[c.kind],
                life: 0.45,
              });
            }
          }
        }
      }
    },
    [api]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const w = canvas.width;
      const h = canvas.height;
      const sim = simRef.current;

      if (!pausedRef.current && phaseRef.current === "playing") {
        sim.spawnTimer -= dt;
        if (sim.spawnTimer <= 0) {
          const waveSize = Math.min(4, 1 + Math.floor(Math.random() * 2 + sim.score / 250));
          for (let i = 0; i < waveSize; i++) {
            const roll = Math.random();
            const kind: EnergyCore["kind"] =
              roll < 0.16 ? "mine" : roll < 0.28 ? "gold" : roll < 0.55 ? "cyan" : roll < 0.8 ? "emerald" : "indigo";
            const x = 110 + Math.random() * (w - 220);
            const targetCenter = (w / 2 - x) * 0.48;
            sim.cores.push({
              id: sim.nextId++,
              x,
              y: h + 30,
              vx: targetCenter + (Math.random() - 0.5) * 90,
              vy: -(485 + Math.random() * 115),
              r: kind === "gold" ? 20 : kind === "mine" ? 24 : 26,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 3.5,
              kind,
              sliced: false,
            });
          }
          sim.spawnTimer = Math.max(0.75, 1.55 - sim.score / 900);
        }

        if (sim.sweepTimer > 0) {
          sim.sweepTimer -= dt;
          if (sim.sweepTimer <= 0) sim.sweepCombo = 0;
        }
        sim.shake = Math.max(0, sim.shake - dt * 32);

        for (const c of sim.cores) {
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.vy += 490 * dt;
          c.rot += c.vrot * dt;
        }
        sim.cores = sim.cores.filter((c) => !c.sliced && c.y < h + 80);

        for (const hf of sim.halves) {
          hf.x += hf.vx * dt;
          hf.y += hf.vy * dt;
          hf.vy += 520 * dt;
          hf.rot += hf.vrot * dt;
          hf.life -= dt * 1.1;
        }
        sim.halves = sim.halves.filter((hf) => hf.life > 0);

        for (const t of sim.trail) t.life -= dt;
        sim.trail = sim.trail.filter((t) => t.life > 0);

        for (const p of sim.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 260 * dt;
          p.life -= dt;
        }
        sim.particles = sim.particles.filter((p) => p.life > 0);

        for (const pop of sim.popups) {
          pop.y -= 44 * dt;
          pop.life -= dt;
        }
        sim.popups = sim.popups.filter((pop) => pop.life > 0);
      }

      // Render
      const bg = ctx.createRadialGradient(w / 2, h * 0.3, 40, w / 2, h / 2, w * 0.72);
      bg.addColorStop(0, "#0F2F2B");
      bg.addColorStop(1, "#080B13");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      if (sim.shake > 0) {
        ctx.translate((Math.random() - 0.5) * sim.shake, (Math.random() - 0.5) * sim.shake);
      }

      // Ambient orbital rings
      ctx.strokeStyle = "rgba(16,185,129,0.12)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 175, 0, Math.PI * 2);
      ctx.stroke();

      // Halves
      for (const hf of sim.halves) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, hf.life);
        ctx.translate(hf.x, hf.y);
        ctx.rotate(hf.rot);
        ctx.fillStyle = hf.color;
        ctx.beginPath();
        ctx.arc(0, 0, hf.r, hf.side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5, hf.side === -1 ? Math.PI * 1.5 : Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Cores
      for (const c of sim.cores) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        const col = CORE_COLORS[c.kind];
        if (c.kind === "mine") {
          ctx.fillStyle = "#2A0F1A";
          ctx.strokeStyle = col;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-9, -9);
          ctx.lineTo(9, 9);
          ctx.moveTo(9, -9);
          ctx.lineTo(-9, 9);
          ctx.stroke();
        } else if (c.kind === "gold") {
          ctx.fillStyle = col;
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -c.r);
          ctx.lineTo(c.r, 0);
          ctx.lineTo(0, c.r);
          ctx.lineTo(-c.r, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = col;
          ctx.strokeStyle = "#E0F2FE";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.globalAlpha = 0.4;
          ctx.beginPath();
          ctx.arc(-c.r * 0.3, -c.r * 0.3, c.r * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Particles
      for (const p of sim.particles) {
        ctx.globalAlpha = Math.max(0, p.life / 0.5);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Glowing plasma blade trail
      if (sim.trail.length > 1) {
        for (let i = 1; i < sim.trail.length; i++) {
          const prev = sim.trail[i - 1];
          const curr = sim.trail[i];
          const alpha = Math.max(0, curr.life / 0.22);
          ctx.strokeStyle = `rgba(34,211,238,${alpha * 0.75})`;
          ctx.lineWidth = 12 * alpha;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
          ctx.lineWidth = 4 * alpha;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      // Floating popups
      ctx.textAlign = "center";
      ctx.font = "900 18px system-ui, sans-serif";
      for (const pop of sim.popups) {
        ctx.globalAlpha = Math.max(0, pop.life / 0.7);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerDown={(e) => {
        pointerDownRef.current = true;
        arcadeAudio.unlock();
        sliceAt(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        // Allow silky hover-slicing on desktop mouse or active touch drag
        if (pointerDownRef.current || e.pointerType === "mouse") {
          sliceAt(e.clientX, e.clientY);
        }
      }}
      onPointerUp={() => {
        pointerDownRef.current = false;
      }}
    >
      <canvas ref={canvasRef} width={800} height={500} className="block h-full w-full object-contain cursor-crosshair" />

      {phase === "playing" && (
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 backdrop-blur">
          {Array.from({ length: 3 }).map((_, i) => (
            <Shield key={i} className={`h-4 w-4 ${i < shields ? "text-emerald-400 fill-emerald-400/30" : "text-slate-600"}`} />
          ))}
        </div>
      )}

      {phase === "ready" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/45 p-4 text-center backdrop-blur-[2px]">
          <h2 className="font-display text-3xl font-black text-white sm:text-4xl">ORBITAL SLICE</h2>
          <p className="mt-1.5 max-w-sm text-xs text-slate-200 sm:text-sm">
            Sweep across glowing energy cores to split them into combos. Dodge pulsing crimson mines!
          </p>
          <button
            type="button"
            onClick={start}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl px-7 py-3 text-sm font-black uppercase tracking-wider text-white shadow-lg transition hover:scale-105"
            style={{ background: "linear-gradient(135deg, #10B981, #06B6D4)" }}
          >
            <Play className="h-4 w-4 fill-current" />
            Start Slicing
          </button>
        </div>
      )}

      {phase === "gameover" && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-2xl border border-emerald-400/40 bg-[#121626] p-6 text-center shadow-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-400">Shields Depleted</p>
            <h2 className="font-display mt-1 text-3xl font-black text-white font-mono-num">{score.toLocaleString()}</h2>
            <p className="mt-1 text-xs text-slate-400">Best: {Math.max(api.bestScore, score).toLocaleString()}</p>
            <button
              type="button"
              onClick={start}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg, #10B981, #06B6D4)" }}
            >
              <RotateCcw className="h-4 w-4" />
              Slice Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
