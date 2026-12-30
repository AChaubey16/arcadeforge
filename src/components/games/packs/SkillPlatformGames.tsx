"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { arcadeAudio } from "@/lib/audio";
import {
  clamp,
  drawBevelRect,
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
/* 1. ROOFTOP PARKOUR X — Dusk Rain-Slick Neon Vault Runner                    */
/* -------------------------------------------------------------------------- */
export function RooftopParkourX({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    y: 260, vy: 0, jumps: 0, speed: 300, score: 0,
    roofs: [] as { x: number; y: number; w: number; vent?: number }[],
    rain: Array.from({ length: 50 }, () => ({ x: Math.random() * W, y: Math.random() * H })),
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = {
      y: 260, vy: 0, jumps: 0, speed: 310, score: 0,
      roofs: [
        { x: 0, y: 340, w: 360 },
        { x: 440, y: 315, w: 280 },
        { x: 800, y: 345, w: 310, vent: 140 },
        { x: 1190, y: 295, w: 280 },
      ],
      rain: sim.current.rain, particles: [], rings: [], popups: [],
    };
    setScore(0); api.setScore(0); api.setExtraStat("FLOW x1");
  }, [api]);
  const jump = useCallback(() => {
    if (phaseRef.current !== "playing" || pausedRef.current) return;
    if (sim.current.jumps < 2) {
      sim.current.vy = sim.current.jumps === 0 ? -520 : -460;
      sim.current.jumps += 1; arcadeAudio.unlock(); arcadeAudio.playJump();
      spawnBurst(sim.current.particles, 160, sim.current.y + 18, "#22D3EE", 8, 120, 120);
    }
  }, []);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); if (phaseRef.current === "ready") start(); else jump(); } };
    window.addEventListener("keydown", dn); return () => window.removeEventListener("keydown", dn);
  }, [jump, start]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      for (const r of s.rain) { r.x -= 180 * dt; r.y += 520 * dt; if (r.y > H) { r.y = -10; r.x = Math.random() * (W + 160); } }
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.speed = Math.min(480, 310 + s.score * 0.16);
        s.score += dt * 18;
        s.vy += 1320 * dt; s.y += s.vy * dt;
        for (const rf of s.roofs) {
          rf.x -= s.speed * dt;
          if (160 > rf.x - 10 && 160 < rf.x + rf.w + 10 && s.vy >= 0 && s.y + 20 >= rf.y && s.y + 20 - s.vy * dt <= rf.y + 18) {
            s.y = rf.y - 20; s.vy = 0; s.jumps = 0;
          }
          if (rf.vent !== undefined) {
            const vx = rf.x + rf.vent;
            if (Math.abs(160 - vx) < 20 && Math.abs(s.y + 8 - (rf.y - 16)) < 20) {
              arcadeAudio.playCrash(); setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
            }
          }
        }
        const lastRf = s.roofs[s.roofs.length - 1];
        if (lastRf && lastRf.x + lastRf.w < W + 160) {
          s.roofs.push({ x: lastRf.x + lastRf.w + 78 + Math.random() * 88, y: clamp(lastRf.y + (Math.random() - 0.5) * 90, 235, 385), w: 220 + Math.random() * 140, vent: Math.random() < 0.55 ? 110 + Math.random() * 60 : undefined });
        }
        s.roofs = s.roofs.filter((rf) => rf.x + rf.w > -80);
        if (s.y > H + 40) { arcadeAudio.playCrash(); setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover"); }
        api.setScore(Math.floor(s.score)); api.setExtraStat(`${Math.round(s.speed)} SPD`);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1E1138"); bg.addColorStop(0.55, "#5B1E60"); bg.addColorStop(1, "#0B0F1F");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (const rf of s.roofs) {
        ctx.fillStyle = "#16182C"; ctx.fillRect(rf.x, rf.y, rf.w, H - rf.y);
        ctx.fillStyle = "#EC4899"; ctx.fillRect(rf.x, rf.y, rf.w, 6);
        if (rf.vent !== undefined) { drawBevelRect(ctx, rf.x + rf.vent - 16, rf.y - 28, 32, 28, 4, "#F43F5E"); }
      }
      ctx.strokeStyle = "rgba(186,230,253,0.32)"; ctx.lineWidth = 1.5;
      for (const r of s.rain) { ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 6, r.y + 18); ctx.stroke(); }
      drawGlossyBall(ctx, 160, s.y - 10, 13, "#22D3EE", "#FFFFFF");
      drawBevelRect(ctx, 148, s.y + 2, 24, 22, 6, "#6366F1");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) jump(); }}>
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-pointer" />
      {phase === "ready" && (
        <GameStartOverlay slug="rooftop-parkour-x" title="ROOFTOP PARKOUR X" tagline="Double-jump across rain-slick neon skyscrapers and vault every hazard vent at full flow!" controlHint="SPACE / Click / Tap to Jump (Double-Jump!)" accent="linear-gradient(135deg, #EC4899, #6366F1)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #EC4899, #6366F1)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. SKY STACK TOWER — Glossy Pastel Slab Slicer                              */
/* -------------------------------------------------------------------------- */
export function SkyStackTower({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    stack: [] as { x: number; w: number; color: string }[],
    cur: { x: 0, w: 220, dir: 1, speed: 240, color: "#06B6D4" },
    camY: 0, streak: 0, score: 0,
    debris: [] as { x: number; y: number; w: number; vy: number; color: string }[],
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  const colorAt = (lvl: number) => `hsl(${(175 + lvl * 13) % 360}, 78%, 62%)`;
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = {
      stack: [{ x: W / 2 - 110, w: 220, color: colorAt(0) }],
      cur: { x: 100, w: 220, dir: 1, speed: 240, color: colorAt(1) },
      camY: 0, streak: 0, score: 0, debris: [], particles: [], rings: [], popups: [],
    };
    setScore(0); api.setScore(0); api.setExtraStat("LVL 0");
  }, [api]);
  const drop = useCallback(() => {
    if (phaseRef.current !== "playing" || pausedRef.current) return;
    const s = sim.current;
    const top = s.stack[s.stack.length - 1];
    const left = Math.max(s.cur.x, top.x);
    const right = Math.min(s.cur.x + s.cur.w, top.x + top.w);
    const overlap = right - left;
    if (overlap <= 4) {
      arcadeAudio.playCrash(); setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); return;
    }
    const diff = Math.abs(s.cur.x - top.x);
    const SLAB_H = 30;
    const topY = H - 70 - s.stack.length * SLAB_H + s.camY;
    if (diff < 8) {
      s.streak += 1; s.stack.push({ x: top.x, w: Math.min(260, top.w + (s.streak >= 3 ? 6 : 0)), color: s.cur.color });
      arcadeAudio.playOrb(Math.min(6, s.streak));
      spawnRing(s.rings, top.x + top.w / 2, topY, "#FEF08A", 95, 0.35);
      spawnPopup(s.popups, top.x + top.w / 2, topY - 12, `PERFECT x${s.streak}!`, "#FEF08A", 1.15);
    } else {
      s.streak = 0;
      s.stack.push({ x: left, w: overlap, color: s.cur.color });
      const cutX = s.cur.x < top.x ? s.cur.x : right;
      s.debris.push({ x: cutX, y: topY, w: s.cur.w - overlap, vy: 0, color: s.cur.color });
      arcadeAudio.playClick();
    }
    s.score = s.stack.length - 1;
    setScore(s.score); api.setScore(s.score); api.setExtraStat(`LVL ${s.score}`);
    const nw = s.stack[s.stack.length - 1].w;
    s.cur = { x: s.score % 2 === 0 ? 60 : W - 60 - nw, w: nw, dir: s.score % 2 === 0 ? 1 : -1, speed: Math.min(480, 240 + s.score * 9), color: colorAt(s.score + 1) };
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "Space") { e.preventDefault(); if (phaseRef.current === "ready") start(); else drop(); } };
    window.addEventListener("keydown", dn); return () => window.removeEventListener("keydown", dn);
  }, [drop, start]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const SLAB_H = 30;
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.cur.x += s.cur.dir * s.cur.speed * dt;
        if (s.cur.x < 40) { s.cur.x = 40; s.cur.dir = 1; }
        if (s.cur.x + s.cur.w > W - 40) { s.cur.x = W - 40 - s.cur.w; s.cur.dir = -1; }
        const wantCam = Math.max(0, (s.stack.length - 6) * SLAB_H);
        s.camY = lerp(s.camY, wantCam, dt * 6);
        for (const d of s.debris) { d.vy += 880 * dt; d.y += d.vy * dt; }
        s.debris = s.debris.filter((d) => d.y < H + 80);
      }

      const hue = (205 + s.score * 6) % 360;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, `hsl(${hue}, 62%, 72%)`); bg.addColorStop(1, `hsl(${(hue + 38) % 360}, 70%, 88%)`);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < s.stack.length; i++) {
        const sl = s.stack[i];
        const y = H - 70 - i * SLAB_H + s.camY;
        if (y > H + 40) continue;
        drawBevelRect(ctx, sl.x, y, sl.w, SLAB_H - 2, 6, sl.color);
      }
      if (phaseRef.current === "playing") {
        const y = H - 70 - s.stack.length * SLAB_H + s.camY;
        drawBevelRect(ctx, s.cur.x, y, s.cur.w, SLAB_H - 2, 6, s.cur.color);
      }
      for (const d of s.debris) { ctx.fillStyle = d.color; ctx.fillRect(d.x, d.y, d.w, SLAB_H - 2); }
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) drop(); }}>
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-pointer" />
      {phase === "ready" && (
        <GameStartOverlay slug="sky-stack-tower" title="SKY STACK TOWER" tagline="Drop glossy pastel slabs with surgical timing to stack your tower straight into the sunset clouds!" controlHint="SPACE / Click / Tap to Drop Slab" accent="linear-gradient(135deg, #14B8A6, #F59E0B)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #14B8A6, #F59E0B)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. FLAPPY JET RUSH — Crystalline Cavern Hover-Jet Flyer                     */
/* -------------------------------------------------------------------------- */
export function FlappyJetRush({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({ y: H / 2, vy: 0, score: 0, spawnT: 0.6, gates: [] as { x: number; gapY: number; gap: number; passed?: boolean }[], particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[] });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current = { y: H / 2, vy: 0, score: 0, spawnT: 0.6, gates: [], particles: [], rings: [], popups: [] }; setScore(0); api.setScore(0); api.setExtraStat("0 GATES"); }, [api]);
  const flap = useCallback(() => {
    if (phaseRef.current !== "playing" || pausedRef.current) return;
    sim.current.vy = -345; arcadeAudio.unlock(); arcadeAudio.playJump();
    spawnBurst(sim.current.particles, 190, sim.current.y + 12, "#22D3EE", 6, 120, 120);
  }, []);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); if (phaseRef.current === "ready") start(); else flap(); } };
    window.addEventListener("keydown", dn); return () => window.removeEventListener("keydown", dn);
  }, [flap, start]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.vy += 940 * dt; s.y += s.vy * dt;
        s.spawnT -= dt;
        if (s.spawnT <= 0) { s.gates.push({ x: W + 60, gapY: 145 + Math.random() * 210, gap: Math.max(138, 178 - s.score * 1.5) }); s.spawnT = 1.45; }
        for (const g of s.gates) {
          g.x -= 235 * dt;
          if (!g.passed && g.x < 185) { g.passed = true; s.score += 1; arcadeAudio.playOrb(1 + (s.score % 6)); api.setScore(s.score); api.setExtraStat(`${s.score} GATES`); }
          if (Math.abs(g.x - 190) < 34 && (s.y - 14 < g.gapY - g.gap / 2 || s.y + 14 > g.gapY + g.gap / 2)) {
            arcadeAudio.playCrash(); setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover");
          }
        }
        s.gates = s.gates.filter((g) => g.x > -80);
        if (s.y < 14 || s.y > H - 14) { arcadeAudio.playCrash(); setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#082F49"); bg.addColorStop(1, "#0B1120");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (const g of s.gates) {
        drawBevelRect(ctx, g.x - 24, 0, 48, g.gapY - g.gap / 2, 10, "#10B981");
        drawBevelRect(ctx, g.x - 24, g.gapY + g.gap / 2, 48, H - (g.gapY + g.gap / 2), 10, "#10B981");
        ctx.strokeStyle = "#FDE047"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(g.x, g.gapY, 10, 34, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.save(); ctx.translate(190, s.y); ctx.rotate(clamp(s.vy * 0.0012, -0.5, 0.6));
      drawBevelRect(ctx, -22, -14, 44, 28, 12, "#06B6D4");
      drawGlossyBall(ctx, 10, -2, 8, "#FDE047", "#FFFFFF");
      ctx.restore();
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) flap(); }}>
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-pointer" />
      {phase === "ready" && (
        <GameStartOverlay slug="flappy-jet-rush" title="FLAPPY JET RUSH" tagline="Thread your gleaming hover-jet through emerald neon laser gates and golden cavern rings!" controlHint="SPACE / Click / Tap to Thrust" accent="linear-gradient(135deg, #06B6D4, #10B981)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #06B6D4, #10B981)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. BOW DUEL MASTER — Archery Parabolic Target Shooter                       */
/* -------------------------------------------------------------------------- */
export function BowDuelMaster({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    dragStart: null as null | { x: number; y: number }, dragCur: { x: 0, y: 0 },
    arrows: [] as { x: number; y: number; vx: number; vy: number }[],
    tx: 660, ty: 260, tv: 110, left: 10, score: 0,
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { dragStart: null, dragCur: { x: 0, y: 0 }, arrows: [], tx: 660, ty: 250, tv: 115, left: 10, score: 0, particles: [], rings: [], popups: [] };
    setScore(0); api.setScore(0); api.setExtraStat("10 ARROWS");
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
        s.ty += s.tv * dt; if (s.ty < 110 || s.ty > 370) s.tv *= -1;
        for (const a of s.arrows) {
          a.x += a.vx * dt; a.y += a.vy * dt; a.vy += 460 * dt;
          const d = Math.hypot(a.x - s.tx, a.y - s.ty);
          if (d < 46) {
            const pts = d < 16 ? 150 : d < 30 ? 80 : 40;
            s.score += pts; a.x = 9999; arcadeAudio.playOrb(d < 16 ? 5 : 2);
            spawnBurst(s.particles, s.tx, s.ty, "#FDE047", 14, 180, 140);
            spawnPopup(s.popups, s.tx, s.ty - 36, d < 16 ? "BULLSEYE +150!" : `+${pts}`, "#FDE047");
            s.tx = 540 + Math.random() * 190; s.tv = (Math.random() < 0.5 ? 1 : -1) * (100 + Math.min(130, s.score * 0.1));
            api.setScore(s.score);
          }
        }
        s.arrows = s.arrows.filter((a) => a.x < W + 40 && a.y < H + 40);
        if (s.left <= 0 && s.arrows.length === 0) { setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#38BDF8"); bg.addColorStop(0.6, "#FDBA74"); bg.addColorStop(1, "#701A75");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#166534"; ctx.fillRect(0, 385, 195, 120);
      // Moving bullseye target
      for (const [r, c] of [[46, "#EF4444"], [32, "#FFFFFF"], [19, "#EF4444"], [9, "#FACC15"]] as const) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s.tx, s.ty, r, 0, Math.PI * 2); ctx.fill();
      }
      // Hero archer silhouette
      ctx.fillStyle = "#0F172A"; ctx.beginPath(); ctx.arc(118, 316, 16, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(106, 332, 24, 54);
      if (s.dragStart) {
        const vx = (s.dragStart.x - s.dragCur.x) * 4.8;
        const vy = (s.dragStart.y - s.dragCur.y) * 4.8;
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        for (let i = 1; i <= 10; i++) {
          const t = i * 0.08;
          ctx.beginPath(); ctx.arc(130 + vx * t, 340 + vy * t + 0.5 * 460 * t * t, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      for (const a of s.arrows) {
        const ang = Math.atan2(a.vy, a.vx);
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(ang);
        ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(10, 0); ctx.stroke();
        ctx.fillStyle = "#22D3EE"; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(4, -6); ctx.lineTo(4, 6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerDown={(e) => { if (phase !== "playing" || (e.target as HTMLElement).closest("button")) return; const r = e.currentTarget.getBoundingClientRect(); const p = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; sim.current.dragStart = p; sim.current.dragCur = p; }}
      onPointerMove={(e) => { if (!sim.current.dragStart) return; const r = e.currentTarget.getBoundingClientRect(); sim.current.dragCur = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }}
      onPointerUp={() => {
        const s = sim.current; if (!s.dragStart || s.left <= 0) { s.dragStart = null; return; }
        const vx = (s.dragStart.x - s.dragCur.x) * 4.8;
        const vy = (s.dragStart.y - s.dragCur.y) * 4.8;
        if (Math.hypot(vx, vy) > 90) { s.arrows.push({ x: 130, y: 340, vx, vy }); s.left -= 1; arcadeAudio.playSlice(2); api.setExtraStat(`${s.left} ARROWS`); }
        s.dragStart = null;
      }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-crosshair" />
      {phase === "ready" && (
        <GameStartOverlay slug="bow-duel-master" title="BOW DUEL MASTER" tagline="Pull back, aim the parabolic arc, and nail moving bullseye targets with 10 glowing arrows!" controlHint="Click & Pull Back to Aim · Release to Fire" accent="linear-gradient(135deg, #F59E0B, #EC4899)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Quiver Empty!" accent="linear-gradient(135deg, #F59E0B, #EC4899)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. CHAOS HOOPS DUNK — Neon Rooftop Basketball Trickshot                     */
/* -------------------------------------------------------------------------- */
export function ChaosHoopsDunk({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    dragStart: null as null | { x: number; y: number }, dragCur: { x: 0, y: 0 },
    bx: 185, by: 365, vx: 0, vy: 0, flying: false, scoredThisShot: false,
    hoopX: 620, hoopY: 220, streak: 0, misses: 0, score: 0,
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { dragStart: null, dragCur: { x: 0, y: 0 }, bx: 185, by: 365, vx: 0, vy: 0, flying: false, scoredThisShot: false, hoopX: 620, hoopY: 225, streak: 0, misses: 0, score: 0, particles: [], rings: [], popups: [] };
    setScore(0); api.setScore(0); api.setExtraStat("3 LIVES");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing" && s.flying) {
        s.bx += s.vx * dt; s.vy += 860 * dt; s.by += s.vy * dt;
        // Backboard bounce
        if (s.bx > s.hoopX + 38 && s.bx < s.hoopX + 62 && s.by > s.hoopY - 78 && s.by < s.hoopY + 26) {
          s.bx = s.hoopX + 38; s.vx *= -0.7; arcadeAudio.playClick();
        }
        // Hoop score detection
        if (!s.scoredThisShot && s.vy > 0 && Math.abs(s.bx - s.hoopX) < 32 && Math.abs(s.by - s.hoopY) < 22) {
          s.scoredThisShot = true; s.streak += 1;
          const pts = 100 + s.streak * 25; s.score += pts; arcadeAudio.playWin();
          spawnRing(s.rings, s.hoopX, s.hoopY, "#22D3EE", 72, 0.4);
          spawnBurst(s.particles, s.hoopX, s.hoopY, "#F97316", 14, 180, 180);
          spawnPopup(s.popups, s.hoopX, s.hoopY - 28, s.streak >= 2 ? `SWISH x${s.streak}!` : "SWISH!", "#FEF08A", 1.25);
          api.setScore(s.score);
        }
        if (s.by > H + 40 || s.bx > W + 40 || s.bx < -40) {
          if (!s.scoredThisShot) {
            s.streak = 0; s.misses += 1; arcadeAudio.playCrash();
            api.setExtraStat(`${Math.max(0, 3 - s.misses)} LIVES`);
            if (s.misses >= 3) { setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
          } else {
            s.hoopX = 510 + Math.random() * 190; s.hoopY = 170 + Math.random() * 120;
          }
          s.flying = false; s.scoredThisShot = false; s.bx = 160 + Math.random() * 80; s.by = 365; s.vx = 0; s.vy = 0;
        }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1E1B4B"); bg.addColorStop(0.65, "#6D28D9"); bg.addColorStop(1, "#F97316");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1E293B"; ctx.fillRect(0, 425, W, 80);
      // Neon backboard & hoop
      drawBevelRect(ctx, s.hoopX + 42, s.hoopY - 82, 16, 108, 4, "#22D3EE");
      ctx.strokeStyle = "#F97316"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(s.hoopX - 30, s.hoopY); ctx.lineTo(s.hoopX + 42, s.hoopY); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2;
      for (let i = -24; i <= 24; i += 12) { ctx.beginPath(); ctx.moveTo(s.hoopX + i, s.hoopY + 2); ctx.lineTo(s.hoopX + i * 0.65, s.hoopY + 46); ctx.stroke(); }
      if (s.dragStart && !s.flying) {
        const vx = (s.dragStart.x - s.dragCur.x) * 4.5; const vy = (s.dragStart.y - s.dragCur.y) * 4.5;
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        for (let i = 1; i <= 10; i++) { const t = i * 0.08; ctx.beginPath(); ctx.arc(s.bx + vx * t, s.by + vy * t + 0.5 * 860 * t * t, 4.5, 0, Math.PI * 2); ctx.fill(); }
      }
      drawGlossyBall(ctx, s.bx, s.by, 20, "#F97316", "#FEF08A");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerDown={(e) => { if (phase !== "playing" || sim.current.flying || (e.target as HTMLElement).closest("button")) return; const r = e.currentTarget.getBoundingClientRect(); const p = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; sim.current.dragStart = p; sim.current.dragCur = p; }}
      onPointerMove={(e) => { if (!sim.current.dragStart) return; const r = e.currentTarget.getBoundingClientRect(); sim.current.dragCur = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }}
      onPointerUp={() => {
        const s = sim.current; if (!s.dragStart || s.flying) { s.dragStart = null; return; }
        const vx = (s.dragStart.x - s.dragCur.x) * 4.5; const vy = (s.dragStart.y - s.dragCur.y) * 4.5;
        if (Math.hypot(vx, vy) > 90) { s.vx = vx; s.vy = vy; s.flying = true; arcadeAudio.playJump(); }
        s.dragStart = null;
      }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-crosshair" />
      {phase === "ready" && (
        <GameStartOverlay slug="chaos-hoops-dunk" title="CHAOS HOOPS DUNK" tagline="Aim fiery rooftop arcs off the glowing cyan backboard and rack up crazy swish streaks!" controlHint="Pull Back to Aim · Release to Shoot" accent="linear-gradient(135deg, #F97316, #8B5CF6)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Out of Shots!" accent="linear-gradient(135deg, #F97316, #8B5CF6)" onRestart={start} />}
    </div>
  );
}
