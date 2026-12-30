"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { arcadeAudio } from "@/lib/audio";
import {
  clamp,
  drawGlossyBall,
  lerp,
  spawnBurst,
  spawnPopup,
  spawnRing,
  updateAndDrawJuice,
  type FloatingPopup,
  type JuiceParticle,
  type Shockwave,
} from "@/lib/canvasJuice";
import type { GameShellRenderProps } from "../../GameShell";
import { GameOverOverlay, GameStartOverlay } from "../GameOverlay";

const W = 800;
const H = 500;

/* -------------------------------------------------------------------------- */
/* 1. CYBER SNAKE ARENA — Slither-style .io Arena with AI Rivals               */
/* -------------------------------------------------------------------------- */
interface SnakeBody {
  pts: { x: number; y: number }[];
  ang: number;
  color: string;
  name: string;
  ai: boolean;
  len: number;
  turnT: number;
}
export function CyberSnakeArena({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const targetRef = useRef({ x: W / 2 + 80, y: H / 2, boost: false });
  const sim = useRef({
    snakes: [] as SnakeBody[],
    orbs: [] as { x: number; y: number; r: number; color: string }[],
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    score: 0,
    kills: 0,
  });
  const WORLD = 1400;

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);

  const spawnSnake = (ai: boolean, color: string, name: string): SnakeBody => {
    const x = 180 + Math.random() * (WORLD - 360);
    const y = 180 + Math.random() * (WORLD - 360);
    return {
      pts: Array.from({ length: 14 }, (_, i) => ({ x: x - i * 8, y })),
      ang: Math.random() * Math.PI * 2,
      color,
      name,
      ai,
      len: 14,
      turnT: 0,
    };
  };

  const reset = useCallback(() => {
    const player = { pts: Array.from({ length: 16 }, (_, i) => ({ x: WORLD / 2 - i * 8, y: WORLD / 2 })), ang: 0, color: "#22D3EE", name: "YOU", ai: false, len: 16, turnT: 0 };
    const rivals = [
      spawnSnake(true, "#F43F5E", "Viper"),
      spawnSnake(true, "#F59E0B", "Nova"),
      spawnSnake(true, "#A855F7", "Pulse"),
      spawnSnake(true, "#10B981", "Byte"),
      spawnSnake(true, "#EC4899", "Kairo"),
    ];
    const orbColors = ["#22D3EE", "#FDE047", "#34D399", "#F472B6", "#A78BFA"];
    const orbs = Array.from({ length: 95 }, () => ({ x: 60 + Math.random() * (WORLD - 120), y: 60 + Math.random() * (WORLD - 120), r: 5 + Math.random() * 4, color: orbColors[Math.floor(Math.random() * orbColors.length)] }));
    sim.current = { snakes: [player, ...rivals], orbs, particles: [], rings: [], popups: [], score: 0, kills: 0 };
    setScore(0); api.setScore(0); api.setExtraStat("LEN 16");
  }, [api]);

  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      const player = s.snakes[0];
      if (!pausedRef.current && phaseRef.current === "playing" && player) {
        const hd = player.pts[0];
        // Update snakes
        for (const sn of s.snakes) {
          if (!sn.ai) {
            const want = Math.atan2(targetRef.current.y - H / 2, targetRef.current.x - W / 2);
            const diff = Math.atan2(Math.sin(want - sn.ang), Math.cos(want - sn.ang));
            sn.ang += diff * Math.min(1, dt * 6.5);
          } else {
            sn.turnT -= dt;
            if (sn.turnT <= 0) {
              const near = s.orbs.find((o) => Math.hypot(o.x - sn.pts[0].x, o.y - sn.pts[0].y) < 190);
              if (near) sn.ang = lerp(sn.ang, Math.atan2(near.y - sn.pts[0].y, near.x - sn.pts[0].x), 0.35);
              else sn.ang += (Math.random() - 0.5) * 1.1;
              sn.turnT = 0.25 + Math.random() * 0.4;
            }
          }
          const boost = !sn.ai && targetRef.current.boost && sn.len > 14;
          const sp = boost ? 260 : sn.ai ? 155 : 185;
          const nx = clamp(sn.pts[0].x + Math.cos(sn.ang) * sp * dt, 30, WORLD - 30);
          const ny = clamp(sn.pts[0].y + Math.sin(sn.ang) * sp * dt, 30, WORLD - 30);
          sn.pts.unshift({ x: nx, y: ny });
          if (sn.pts.length > sn.len) sn.pts.pop();

          // Eat orbs
          for (const o of s.orbs) {
            if (Math.hypot(nx - o.x, ny - o.y) < 18 + o.r) {
              sn.len = Math.min(120, sn.len + 1);
              o.x = 60 + Math.random() * (WORLD - 120); o.y = 60 + Math.random() * (WORLD - 120);
              if (!sn.ai) {
                s.score += 12; arcadeAudio.playOrb(1 + (sn.len % 6));
                api.setScore(s.score); api.setExtraStat(`LEN ${sn.len}`);
              }
            }
          }
        }

        // Collisions against rival bodies
        for (let i = 0; i < s.snakes.length; i++) {
          const a = s.snakes[i];
          const ah = a.pts[0];
          for (let j = 0; j < s.snakes.length; j++) {
            if (i === j) continue;
            const b = s.snakes[j];
            for (let k = 2; k < b.pts.length; k += 2) {
              if (Math.hypot(ah.x - b.pts[k].x, ah.y - b.pts[k].y) < 15) {
                if (i === 0) {
                  arcadeAudio.playCrash();
                  setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover");
                } else {
                  // Rival burst into glowing orbs!
                  for (let m = 0; m < b.pts.length; m += 3) {
                    if (s.orbs.length < 150) s.orbs.push({ x: a.pts[m]?.x || ah.x, y: a.pts[m]?.y || ah.y, r: 8, color: a.color });
                  }
                  if (j === 0) { s.score += 100; s.kills += 1; arcadeAudio.playWin(); spawnPopup(s.popups, W / 2, H / 2 - 40, "KO +100!", "#FDE047", 1.25); api.setScore(s.score); }
                  s.snakes[i] = spawnSnake(true, a.color, a.name);
                }
                break;
              }
            }
          }
        }
        // Keep camera centered on player
        void hd;
      }

      const camX = player ? player.pts[0].x : WORLD / 2;
      const camY = player ? player.pts[0].y : WORLD / 2;
      ctx.fillStyle = "#080D1B"; ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(W / 2 - camX, H / 2 - camY);

      // Hex-feel glowing grid
      ctx.strokeStyle = "rgba(6,182,212,0.12)"; ctx.lineWidth = 1.5;
      for (let gx = 0; gx <= WORLD; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, WORLD); ctx.stroke(); }
      for (let gy = 0; gy <= WORLD; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(WORLD, gy); ctx.stroke(); }
      ctx.strokeStyle = "#F43F5E"; ctx.lineWidth = 6; ctx.strokeRect(0, 0, WORLD, WORLD);

      for (const o of s.orbs) drawGlossyBall(ctx, o.x, o.y, o.r, o.color, "#FFFFFF");

      for (const sn of s.snakes) {
        for (let i = sn.pts.length - 1; i >= 0; i--) {
          const p = sn.pts[i];
          const r = i === 0 ? 14 : Math.max(8, 12.5 - i * 0.03);
          drawGlossyBall(ctx, p.x, p.y, r, sn.color, i === 0 ? "#FFFFFF" : sn.color);
        }
        const hd = sn.pts[0];
        ctx.fillStyle = "#0F172A";
        ctx.beginPath(); ctx.arc(hd.x + Math.cos(sn.ang - 0.5) * 6, hd.y + Math.sin(sn.ang - 0.5) * 6, 3, 0, Math.PI * 2);
        ctx.arc(hd.x + Math.cos(sn.ang + 0.5) * 6, hd.y + Math.sin(sn.ang + 0.5) * 6, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); targetRef.current.x = ((e.clientX - r.left) / r.width) * W; targetRef.current.y = ((e.clientY - r.top) / r.height) * H; }}
      onPointerDown={() => { targetRef.current.boost = true; }}
      onPointerUp={() => { targetRef.current.boost = false; }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-crosshair" />
      {phase === "ready" && (
        <GameStartOverlay slug="cyber-snake-arena" title="CYBER SNAKE ARENA" tagline="Gobble neon energy orbs, boost to cut off rival serpents, and rule the glowing grid!" controlHint="Move Mouse / Touch · Hold to Boost" accent="linear-gradient(135deg, #06B6D4, #10B981)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #06B6D4, #10B981)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. PLASMA PONG OVERDRIVE — Neon Curve Air Hockey vs Smart AI                */
/* -------------------------------------------------------------------------- */
export function PlasmaPongOverdrive({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    py: H / 2,
    ay: H / 2,
    bx: W / 2,
    by: H / 2,
    vx: 360,
    vy: 140,
    ps: 0,
    as: 0,
    trail: [] as { x: number; y: number }[],
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    shake: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { py: H / 2, ay: H / 2, bx: W / 2, by: H / 2, vx: 370, vy: (Math.random() - 0.5) * 260, ps: 0, as: 0, trail: [], particles: [], rings: [], popups: [], shake: 0 };
    setScore(0); api.setScore(0); api.setExtraStat("0 - 0");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const PAD_H = 92;
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.bx += s.vx * dt; s.by += s.vy * dt;
        s.ay = lerp(s.ay, s.by, dt * 4.9);
        s.trail.push({ x: s.bx, y: s.by }); if (s.trail.length > 14) s.trail.shift();
        if (s.by < 18 || s.by > H - 18) { s.by = clamp(s.by, 18, H - 18); s.vy *= -1; arcadeAudio.playClick(); spawnBurst(s.particles, s.bx, s.by, "#38BDF8", 6, 120, 0); }
        // Player paddle
        if (s.vx < 0 && s.bx < 56 && s.bx > 26 && Math.abs(s.by - s.py) < PAD_H / 2 + 12) {
          s.bx = 56; s.vx = Math.min(720, Math.abs(s.vx) * 1.07); s.vy = (s.by - s.py) * 6.5;
          s.shake = 5; arcadeAudio.playOrb(2); spawnRing(s.rings, s.bx, s.by, "#38BDF8", 48, 0.25);
        }
        // AI paddle
        if (s.vx > 0 && s.bx > W - 56 && s.bx < W - 26 && Math.abs(s.by - s.ay) < PAD_H / 2 + 12) {
          s.bx = W - 56; s.vx = -Math.min(720, Math.abs(s.vx) * 1.05); s.vy = (s.by - s.ay) * 5.8;
          arcadeAudio.playClick(); spawnRing(s.rings, s.bx, s.by, "#F43F5E", 48, 0.25);
        }
        if (s.bx > W + 16) {
          s.ps += 1; s.bx = W / 2; s.by = H / 2; s.vx = -360; s.vy = (Math.random() - 0.5) * 240;
          arcadeAudio.playWin(); spawnPopup(s.popups, W / 2, H / 2 - 40, "GOAL!", "#38BDF8", 1.3);
          api.setScore(s.ps * 100); setScore(s.ps * 100); api.setExtraStat(`${s.ps} - ${s.as}`);
          if (s.ps >= 7) { api.reportFinalScore(s.ps * 100); setPhase("gameover"); }
        } else if (s.bx < -16) {
          s.as += 1; s.bx = W / 2; s.by = H / 2; s.vx = 360; s.vy = (Math.random() - 0.5) * 240;
          arcadeAudio.playCrash(); api.setExtraStat(`${s.ps} - ${s.as}`);
          if (s.as >= 5) { api.reportFinalScore(s.ps * 100); setPhase("gameover"); }
        }
        s.shake = Math.max(0, s.shake - dt * 24);
      }

      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#0A1A36"); bg.addColorStop(0.5, "#0B0D18"); bg.addColorStop(1, "#2A0F22");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.save(); if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.setLineDash([10, 10]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 68, 0, Math.PI * 2); ctx.stroke();

      for (let i = 1; i < s.trail.length; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${i / s.trail.length * 0.55})`;
        ctx.lineWidth = (i / s.trail.length) * 16; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(s.trail[i - 1].x, s.trail[i - 1].y); ctx.lineTo(s.trail[i].x, s.trail[i].y); ctx.stroke();
      }
      ctx.fillStyle = "#38BDF8"; ctx.beginPath(); ctx.roundRect(30, s.py - PAD_H / 2, 16, PAD_H, 8); ctx.fill();
      ctx.fillStyle = "#F43F5E"; ctx.beginPath(); ctx.roundRect(W - 46, s.ay - PAD_H / 2, 16, PAD_H, 8); ctx.fill();
      drawGlossyBall(ctx, s.bx, s.by, 14, "#A855F7", "#FFFFFF");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); sim.current.py = clamp(((e.clientY - r.top) / r.height) * H, 46, H - 46); }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-none" />
      {phase === "ready" && (
        <GameStartOverlay slug="plasma-pong-overdrive" title="PLASMA PONG OVERDRIVE" tagline="Whip curve-spin plasma shots past the rival AI paddle to score 7 goals first!" controlHint="Move Mouse / Drag Vertically" accent="linear-gradient(135deg, #38BDF8, #F43F5E)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Match Complete" accent="linear-gradient(135deg, #38BDF8, #F43F5E)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. VOID HOLE.IO — Devour City Black Hole Arena                              */
/* -------------------------------------------------------------------------- */
export function VoidHoleIo({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const target = useRef({ x: W / 2, y: H / 2 });
  const sim = useRef({
    hx: 500, hy: 350, r: 22, timer: 60, score: 0,
    props: [] as { x: number; y: number; size: number; color: string; pts: number; kind: string; eaten?: boolean }[],
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });
  const WORLD = 1000;

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    const props: typeof sim.current.props = [];
    for (let i = 0; i < 45; i++) props.push({ x: 60 + Math.random() * 880, y: 60 + Math.random() * 680, size: 10, color: "#F97316", pts: 10, kind: "cone" });
    for (let i = 0; i < 28; i++) props.push({ x: 60 + Math.random() * 880, y: 60 + Math.random() * 680, size: 18, color: i % 2 === 0 ? "#F43F5E" : "#FACC15", pts: 25, kind: "car" });
    for (let i = 0; i < 20; i++) props.push({ x: 60 + Math.random() * 880, y: 60 + Math.random() * 680, size: 28, color: "#10B981", pts: 50, kind: "tree" });
    for (let i = 0; i < 12; i++) props.push({ x: 90 + Math.random() * 820, y: 90 + Math.random() * 620, size: 42, color: "#60A5FA", pts: 120, kind: "tower" });
    sim.current = { hx: 500, hy: 350, r: 22, timer: 60, score: 0, props, particles: [], rings: [], popups: [] };
    setScore(0); api.setScore(0); api.setExtraStat("60s");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.timer = Math.max(0, s.timer - dt);
        const ang = Math.atan2(target.current.y - H / 2, target.current.x - W / 2);
        const dist = Math.hypot(target.current.x - W / 2, target.current.y - H / 2);
        const sp = clamp(dist * 2.2, 0, 235);
        s.hx = clamp(s.hx + Math.cos(ang) * sp * dt, 30, WORLD - 30);
        s.hy = clamp(s.hy + Math.sin(ang) * sp * dt, 30, 770);
        for (const p of s.props) {
          if (p.eaten) continue;
          if (p.size <= s.r * 0.96 && Math.hypot(s.hx - p.x, s.hy - p.y) < s.r + 6) {
            p.eaten = true; s.score += p.pts; s.r = Math.min(82, s.r + p.size * 0.085);
            arcadeAudio.playOrb(p.size > 25 ? 4 : 2);
            spawnRing(s.rings, W / 2, H / 2, "#6366F1", s.r + 22, 0.25);
            spawnPopup(s.popups, W / 2, H / 2 - s.r, `+${p.pts}`, "#22D3EE");
            api.setScore(s.score);
          }
        }
        api.setExtraStat(`${Math.ceil(s.timer)}s`);
        if (s.timer <= 0) { setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
      }

      // Bright sunny low-poly city road map
      ctx.fillStyle = "#CBD5E1"; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2 - s.hx, H / 2 - s.hy);
      ctx.fillStyle = "#475569"; ctx.fillRect(0, 0, WORLD, 800);
      ctx.fillStyle = "#64748B";
      for (let gx = 40; gx < WORLD; gx += 160) for (let gy = 40; gy < 780; gy += 160) ctx.fillRect(gx, gy, 110, 110);

      // Black hole swirling vortex
      const vg = ctx.createRadialGradient(s.hx, s.hy, s.r * 0.2, s.hx, s.hy, s.r + 14);
      vg.addColorStop(0, "#020617"); vg.addColorStop(0.7, "#312E81"); vg.addColorStop(0.9, "#22D3EE"); vg.addColorStop(1, "rgba(34,211,238,0)");
      ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(s.hx, s.hy, s.r + 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#020617"; ctx.beginPath(); ctx.arc(s.hx, s.hy, s.r, 0, Math.PI * 2); ctx.fill();

      for (const p of s.props) {
        if (p.eaten) continue;
        const edible = p.size <= s.r * 0.96;
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath(); ctx.arc(p.x + 3, p.y + 4, p.size * 0.72, 0, Math.PI * 2); ctx.fill();
        if (p.kind === "tree") drawGlossyBall(ctx, p.x, p.y, p.size * 0.7, p.color, "#BBF7D0");
        else {
          ctx.fillStyle = p.color; ctx.strokeStyle = edible ? "#FFFFFF" : "rgba(0,0,0,0.35)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size, 5); ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); target.current.x = ((e.clientX - r.left) / r.width) * W; target.current.y = ((e.clientY - r.top) / r.height) * H; }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-crosshair" />
      {phase === "ready" && (
        <GameStartOverlay slug="void-hole-io" title="VOID HOLE.IO" tagline="Swallow cones, cars, trees, and entire skyscrapers to grow your cosmic black hole before time runs out!" controlHint="Move Mouse / Drag to Steer Hole" accent="linear-gradient(135deg, #6366F1, #22D3EE)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Time's Up!" accent="linear-gradient(135deg, #6366F1, #22D3EE)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. DINO SURVIVOR WAVE — Vampire-Survivors Horde Arena                       */
/* -------------------------------------------------------------------------- */
export function DinoSurvivorWave({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ l: false, r: false, u: false, d: false });
  const sim = useRef({
    px: W / 2, py: H / 2, hp: 5, level: 1, xp: 0, xpNeed: 5, bladeCount: 2, fireT: 0, spawnT: 0.4, angle: 0, score: 0,
    enemies: [] as { x: number; y: number; hp: number; r: number; sp: number }[],
    bolts: [] as { x: number; y: number; vx: number; vy: number }[],
    gems: [] as { x: number; y: number }[],
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { px: W / 2, py: H / 2, hp: 5, level: 1, xp: 0, xpNeed: 5, bladeCount: 2, fireT: 0, spawnT: 0.4, angle: 0, score: 0, enemies: [], bolts: [], gems: [], particles: [], rings: [], popups: [] };
    setScore(0); api.setScore(0); api.setExtraStat("LVL 1 · 5 HP");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.l = true; if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.r = true; if (e.code === "ArrowUp" || e.code === "KeyW") keys.current.u = true; if (e.code === "ArrowDown" || e.code === "KeyS") keys.current.d = true; };
    const up = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.l = false; if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.r = false; if (e.code === "ArrowUp" || e.code === "KeyW") keys.current.u = false; if (e.code === "ArrowDown" || e.code === "KeyS") keys.current.d = false; };
    window.addEventListener("keydown", dn); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        const dx = (keys.current.r ? 1 : 0) - (keys.current.l ? 1 : 0);
        const dy = (keys.current.d ? 1 : 0) - (keys.current.u ? 1 : 0);
        const m = Math.hypot(dx, dy) || 1;
        s.px = clamp(s.px + (dx / m) * 215 * dt, 30, W - 30);
        s.py = clamp(s.py + (dy / m) * 215 * dt, 30, H - 30);
        s.angle += dt * 3.6;

        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const edge = Math.floor(Math.random() * 4);
          const x = edge === 0 ? -20 : edge === 1 ? W + 20 : Math.random() * W;
          const y = edge === 2 ? -20 : edge === 3 ? H + 20 : Math.random() * H;
          s.enemies.push({ x, y, hp: 1 + Math.floor(s.level / 2), r: 15, sp: 68 + Math.min(60, s.level * 6) });
          s.spawnT = Math.max(0.28, 0.78 - s.level * 0.05);
        }

        // Auto-fire nearest enemy
        s.fireT -= dt;
        if (s.fireT <= 0 && s.enemies.length > 0) {
          s.fireT = Math.max(0.18, 0.44 - s.level * 0.025);
          const near = [...s.enemies].sort((a, b) => Math.hypot(a.x - s.px, a.y - s.py) - Math.hypot(b.x - s.px, b.y - s.py))[0];
          const a = Math.atan2(near.y - s.py, near.x - s.px);
          s.bolts.push({ x: s.px, y: s.py, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520 });
        }

        for (const b of s.bolts) { b.x += b.vx * dt; b.y += b.vy * dt; }
        s.bolts = s.bolts.filter((b) => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

        for (const e of s.enemies) {
          const a = Math.atan2(s.py - e.y, s.px - e.x);
          e.x += Math.cos(a) * e.sp * dt; e.y += Math.sin(a) * e.sp * dt;
          // Orbit blades hit
          for (let k = 0; k < s.bladeCount; k++) {
            const ba = s.angle + (k / s.bladeCount) * Math.PI * 2;
            const bx = s.px + Math.cos(ba) * 66; const by = s.py + Math.sin(ba) * 66;
            if (Math.hypot(e.x - bx, e.y - by) < e.r + 12) e.hp = 0;
          }
          for (const b of s.bolts) {
            if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) { e.hp -= 1; b.x = -999; }
          }
          if (e.hp <= 0) {
            s.score += 25; s.gems.push({ x: e.x, y: e.y });
            spawnBurst(s.particles, e.x, e.y, "#C084FC", 8, 130, 0);
            api.setScore(s.score);
          } else if (Math.hypot(e.x - s.px, e.y - s.py) < e.r + 16) {
            e.hp = 0; s.hp -= 1; arcadeAudio.playCrash();
            api.setExtraStat(`LVL ${s.level} · ${Math.max(0, s.hp)} HP`);
            if (s.hp <= 0) { setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
          }
        }
        s.enemies = s.enemies.filter((e) => e.hp > 0);
        // Collect XP gems
        for (const g of s.gems) {
          const d = Math.hypot(s.px - g.x, s.py - g.y);
          if (d < 90) { g.x = lerp(g.x, s.px, dt * 8); g.y = lerp(g.y, s.py, dt * 8); }
          if (d < 22) {
            g.x = -999; s.xp += 1; arcadeAudio.playOrb(2);
            if (s.xp >= s.xpNeed) {
              s.xp = 0; s.level += 1; s.xpNeed += 3; s.bladeCount = Math.min(6, s.bladeCount + 1);
              arcadeAudio.playWin(); spawnPopup(s.popups, s.px, s.py - 28, `LVL ${s.level}! +BLADE`, "#22D3EE", 1.2);
              api.setExtraStat(`LVL ${s.level} · ${s.hp} HP`);
            }
          }
        }
        s.gems = s.gems.filter((g) => g.x > -100);
      }

      ctx.fillStyle = "#121024"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(139,92,246,0.12)"; ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (const g of s.gems) drawGlossyBall(ctx, g.x, g.y, 7, "#10B981", "#A7F3D0");
      for (const e of s.enemies) drawGlossyBall(ctx, e.x, e.y, e.r, "#A855F7", "#F0ABFC");
      for (const b of s.bolts) drawGlossyBall(ctx, b.x, b.y, 6, "#F59E0B", "#FEF08A");
      // Orbiting blades
      for (let k = 0; k < s.bladeCount; k++) {
        const ba = s.angle + (k / s.bladeCount) * Math.PI * 2;
        drawGlossyBall(ctx, s.px + Math.cos(ba) * 66, s.py + Math.sin(ba) * 66, 10, "#22D3EE", "#FFFFFF");
      }
      drawGlossyBall(ctx, s.px, s.py, 19, "#0EA5E9", "#E0F2FE");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none">
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="dino-survivor-wave" title="DINO SURVIVOR WAVE" tagline="Outrun swarming alien hordes while your auto-blasters and spinning plasma blades level up!" controlHint="WASD / Arrow Keys to Move" accent="linear-gradient(135deg, #3B82F6, #A855F7)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #3B82F6, #A855F7)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. TERRITORY TURF.IO — Paper.io Style Zone Painter                          */
/* -------------------------------------------------------------------------- */
export function TerritoryTurfIo({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const GRID_X = 40;
  const GRID_Y = 25;
  const CW = W / GRID_X;
  const CH = H / GRID_Y;
  const sim = useRef({
    grid: new Int8Array(GRID_X * GRID_Y),
    trail: new Set<number>(),
    px: 10, py: 12, vx: 1, vy: 0,
    ax: 30, ay: 12, avx: -1, avy: 0,
    stepT: 0, pct: 0,
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    const g = new Int8Array(GRID_X * GRID_Y);
    for (let x = 8; x <= 12; x++) for (let y = 10; y <= 14; y++) g[y * GRID_X + x] = 1;
    for (let x = 28; x <= 32; x++) for (let y = 10; y <= 14; y++) g[y * GRID_X + x] = 2;
    sim.current = { grid: g, trail: new Set(), px: 10, py: 12, vx: 1, vy: 0, ax: 30, ay: 12, avx: -1, avy: 0, stepT: 0, pct: 25, particles: [], rings: [], popups: [] };
    setScore(25); api.setScore(25); api.setExtraStat("2.5% TURF");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      const s = sim.current;
      if ((e.code === "ArrowLeft" || e.code === "KeyA") && s.vx !== 1) { s.vx = -1; s.vy = 0; }
      if ((e.code === "ArrowRight" || e.code === "KeyD") && s.vx !== -1) { s.vx = 1; s.vy = 0; }
      if ((e.code === "ArrowUp" || e.code === "KeyW") && s.vy !== 1) { s.vx = 0; s.vy = -1; }
      if ((e.code === "ArrowDown" || e.code === "KeyS") && s.vy !== -1) { s.vx = 0; s.vy = 1; }
    };
    window.addEventListener("keydown", dn); return () => window.removeEventListener("keydown", dn);
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.stepT += dt;
        if (s.stepT >= 0.085) {
          s.stepT = 0;
          s.px = clamp(s.px + s.vx, 0, GRID_X - 1);
          s.py = clamp(s.py + s.vy, 0, GRID_Y - 1);
          const idx = s.py * GRID_X + s.px;
          if (s.trail.has(idx)) {
            arcadeAudio.playCrash(); setScore(s.pct); api.reportFinalScore(s.pct); setPhase("gameover");
          } else if (s.grid[idx] === 1 && s.trail.size > 0) {
            // Claim entire trail + bounding interior
            let minX = GRID_X, maxX = 0, minY = GRID_Y, maxY = 0;
            s.trail.forEach((k) => { const tx = k % GRID_X; const ty = Math.floor(k / GRID_X); s.grid[k] = 1; minX = Math.min(minX, tx); maxX = Math.max(maxX, tx); minY = Math.min(minY, ty); maxY = Math.max(maxY, ty); });
            for (let x = minX; x <= maxX; x++) for (let y = minY; y <= maxY; y++) s.grid[y * GRID_X + x] = 1;
            const gained = s.trail.size * 10; s.trail.clear();
            arcadeAudio.playLineClear(2);
            spawnPopup(s.popups, s.px * CW, s.py * CH, `CLAIMED +${gained}!`, "#06B6D4", 1.15);
            let count = 0; for (let k = 0; k < s.grid.length; k++) if (s.grid[k] === 1) count++;
            s.pct = count; api.setScore(count); api.setExtraStat(`${((count / s.grid.length) * 100).toFixed(1)}% TURF`);
          } else if (s.grid[idx] !== 1) {
            s.trail.add(idx);
          }

          // AI patrol painter
          if (Math.random() < 0.22) {
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
            const d = dirs[Math.floor(Math.random() * 4)];
            s.avx = d[0]; s.avy = d[1];
          }
          s.ax = clamp(s.ax + s.avx, 0, GRID_X - 1);
          s.ay = clamp(s.ay + s.avy, 0, GRID_Y - 1);
          const aiIdx = s.ay * GRID_X + s.ax;
          if (s.trail.has(aiIdx)) {
            arcadeAudio.playCrash(); setScore(s.pct); api.reportFinalScore(s.pct); setPhase("gameover");
          }
          s.grid[aiIdx] = 2;
        }
      }

      ctx.fillStyle = "#F1F5F9"; ctx.fillRect(0, 0, W, H);
      for (let y = 0; y < GRID_Y; y++) {
        for (let x = 0; x < GRID_X; x++) {
          const v = s.grid[y * GRID_X + x];
          if (v === 1) { ctx.fillStyle = "#06B6D4"; ctx.fillRect(x * CW, y * CH, CW, CH); }
          else if (v === 2) { ctx.fillStyle = "#F43F5E"; ctx.fillRect(x * CW, y * CH, CW, CH); }
          else { ctx.strokeStyle = "#E2E8F0"; ctx.strokeRect(x * CW, y * CH, CW, CH); }
        }
      }
      s.trail.forEach((k) => { const tx = k % GRID_X; const ty = Math.floor(k / GRID_X); ctx.fillStyle = "rgba(6,182,212,0.5)"; ctx.fillRect(tx * CW, ty * CH, CW, CH); });
      ctx.fillStyle = "#0E7490"; ctx.beginPath(); ctx.roundRect(s.px * CW - 2, s.py * CH - 2, CW + 4, CH + 4, 5); ctx.fill();
      ctx.fillStyle = "#BE123C"; ctx.beginPath(); ctx.roundRect(s.ax * CW - 2, s.ay * CH - 2, CW + 4, CH + 4, 5); ctx.fill();
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none">
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="territory-turf-io" title="TERRITORY TURF.IO" tagline="Loop out from your cyan base to paint huge zones before the rival coral cube cuts your trail!" controlHint="WASD / Arrow Keys to Steer" accent="linear-gradient(135deg, #06B6D4, #F43F5E)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Trail Cut!" accent="linear-gradient(135deg, #06B6D4, #F43F5E)" onRestart={start} />}
    </div>
  );
}
