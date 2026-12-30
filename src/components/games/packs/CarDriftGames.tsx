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
/* 1. TURBO DRIFT TOUGE — Midnight Mountain Switchback Drifter                 */
/* -------------------------------------------------------------------------- */
export function TurboDriftTouge({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ left: false, right: false });
  const sim = useRef({
    x: W / 2, roadX: W / 2, scroll: 0, curve: 0, speed: 300, score: 0, driftPts: 0, driftAngle: 0,
    skids: [] as { x: number; y: number }[],
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { x: W / 2, roadX: W / 2, scroll: 0, curve: 0, speed: 300, score: 0, driftPts: 0, driftAngle: 0, skids: [], particles: [], rings: [], popups: [] };
    setScore(0); api.setScore(0); api.setExtraStat("DRIFT x1");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.left = true; if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.right = true; };
    const up = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.left = false; if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.right = false; };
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
        s.scroll += s.speed * dt;
        s.speed = Math.min(480, 300 + s.score * 0.08);
        const dir = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
        s.driftAngle = lerp(s.driftAngle, dir * 0.48, dt * 8);
        s.x += dir * 320 * dt;
        s.roadX = W / 2 + Math.sin(s.scroll * 0.0028) * 145 + Math.cos(s.scroll * 0.0014) * 55;
        const offset = Math.abs(s.x - s.roadX);
        if (Math.abs(dir) > 0 && offset < 120) {
          s.score += dt * 45; s.driftPts += dt * 25;
          s.skids.push({ x: s.x, y: H - 108 });
          if (Math.random() < 0.5) spawnBurst(s.particles, s.x, H - 96, "#FDBA74", 1, 90, 0);
        } else s.score += dt * 15;
        for (const sk of s.skids) sk.y += s.speed * dt;
        s.skids = s.skids.filter((sk) => sk.y < H + 20);
        if (offset > 128) {
          arcadeAudio.playCrash(); setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
        }
        api.setScore(Math.floor(s.score)); api.setExtraStat(Math.abs(dir) > 0 ? "SLIDING!" : "GRIP");
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0F172A"); bg.addColorStop(1, "#1E1B4B");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // Mountain touge road slices
      for (let y = 0; y < H; y += 16) {
        const sc = s.scroll + (H - y);
        const rx = W / 2 + Math.sin(sc * 0.0028) * 145 + Math.cos(sc * 0.0014) * 55;
        ctx.fillStyle = ((Math.floor(sc / 32) % 2) === 0) ? "#F97316" : "#E2E8F0";
        ctx.fillRect(rx - 138, y, 276, 17);
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(rx - 126, y, 252, 17);
        if (Math.floor(sc / 40) % 2 === 0) { ctx.fillStyle = "#FDE047"; ctx.fillRect(rx - 3, y, 6, 12); }
      }
      // Skid trails
      ctx.strokeStyle = "rgba(249,115,22,0.55)"; ctx.lineWidth = 6;
      for (let i = 1; i < s.skids.length; i++) {
        if (Math.abs(s.skids[i].y - s.skids[i - 1].y) < 30) {
          ctx.beginPath(); ctx.moveTo(s.skids[i - 1].x - 11, s.skids[i - 1].y); ctx.lineTo(s.skids[i].x - 11, s.skids[i].y);
          ctx.moveTo(s.skids[i - 1].x + 11, s.skids[i - 1].y); ctx.lineTo(s.skids[i].x + 11, s.skids[i].y); ctx.stroke();
        }
      }
      // Headlight beams + orange JDM drift car
      ctx.save(); ctx.translate(s.x, H - 115); ctx.rotate(s.driftAngle);
      const hg = ctx.createLinearGradient(0, -18, 0, -180);
      hg.addColorStop(0, "rgba(254,240,138,0.45)"); hg.addColorStop(1, "rgba(254,240,138,0)");
      ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(-56, -180); ctx.lineTo(56, -180); ctx.lineTo(14, -22); ctx.closePath(); ctx.fill();
      drawBevelRect(ctx, -18, -32, 36, 64, 8, "#F97316");
      ctx.fillStyle = "#0F172A"; ctx.fillRect(-13, -12, 26, 22);
      ctx.fillStyle = "#EF4444"; ctx.fillRect(-14, 28, 10, 4); ctx.fillRect(4, 28, 10, 4);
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
      onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 2) keys.current.left = true; else keys.current.right = true; }}
      onPointerUp={() => { keys.current.left = false; keys.current.right = false; }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="turbo-drift-touge" title="TURBO DRIFT TOUGE" tagline="Carve misty midnight mountain hairpins and rack up massive sideways drift combos!" controlHint="← / → or A / D · Tap Left / Right" accent="linear-gradient(135deg, #F97316, #DC2626)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #F97316, #DC2626)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. HIGHWAY RUSH NITRO — Coastal Traffic Weaver                              */
/* -------------------------------------------------------------------------- */
export function HighwayRushNitro({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ left: false, right: false, nitro: false });
  const sim = useRef({
    px: W / 2, scroll: 0, speed: 340, score: 0, nearMiss: 0, spawnT: 0.45,
    cars: [] as { lane: number; y: number; color: string; sp: number; missed?: boolean }[],
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });
  const LANES = [245, 345, 455, 555];

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current = { px: W / 2, scroll: 0, speed: 340, score: 0, nearMiss: 0, spawnT: 0.5, cars: [], particles: [], rings: [], popups: [] }; setScore(0); api.setScore(0); api.setExtraStat("120 MPH"); }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.left = true; if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.right = true; if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.current.nitro = true; };
    const up = (e: KeyboardEvent) => { if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.left = false; if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.right = false; if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.current.nitro = false; };
    window.addEventListener("keydown", dn); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const colors = ["#3B82F6", "#FACC15", "#10B981", "#E2E8F0", "#A855F7"];
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.speed = keys.current.nitro ? 560 : Math.min(440, 340 + s.score * 0.04);
        s.scroll += s.speed * dt;
        const dir = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
        s.px = clamp(s.px + dir * 340 * dt, 215, 585);
        s.score += dt * (keys.current.nitro ? 42 : 20);
        if (keys.current.nitro && Math.random() < 0.7) spawnBurst(s.particles, s.px, H - 56, "#38BDF8", 1, 80, 0);

        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const lane = Math.floor(Math.random() * 4);
          s.cars.push({ lane, y: -90, color: colors[Math.floor(Math.random() * colors.length)], sp: 165 + Math.random() * 90 });
          s.spawnT = Math.max(0.32, 0.72 - s.score * 0.0002);
        }
        for (const c of s.cars) {
          c.y += (s.speed - c.sp) * dt;
          const cx = LANES[c.lane];
          if (Math.abs(s.px - cx) < 38 && Math.abs(H - 102 - c.y) < 62) {
            arcadeAudio.playCrash(); setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
          } else if (!c.missed && c.y > H - 90 && Math.abs(s.px - cx) < 76) {
            c.missed = true; s.score += 50; s.nearMiss += 1; arcadeAudio.playOrb(3);
            spawnPopup(s.popups, s.px, H - 150, "NEAR MISS +50!", "#38BDF8");
          }
        }
        s.cars = s.cars.filter((c) => c.y < H + 120);
        api.setScore(Math.floor(s.score)); api.setExtraStat(`${Math.round(s.speed * 0.42)} MPH`);
      }

      // Sunlit ocean coast & asphalt expressway
      ctx.fillStyle = "#0EA5E9"; ctx.fillRect(0, 0, 195, H);
      ctx.fillStyle = "#22C55E"; ctx.fillRect(605, 0, 195, H);
      ctx.fillStyle = "#FDE68A"; ctx.fillRect(175, 0, 22, H);
      ctx.fillStyle = "#334155"; ctx.fillRect(195, 0, 410, H);
      ctx.strokeStyle = "#F8FAFC"; ctx.lineWidth = 4; ctx.setLineDash([28, 28]); ctx.lineDashOffset = -s.scroll;
      for (const lx of [295, 400, 505]) { ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, H); ctx.stroke(); }
      ctx.setLineDash([]);
      for (const c of s.cars) {
        drawBevelRect(ctx, LANES[c.lane] - 22, c.y - 38, 44, 76, 10, c.color);
        ctx.fillStyle = "#0F172A"; ctx.fillRect(LANES[c.lane] - 16, c.y - 16, 32, 26);
      }
      // Player crimson nitro supercar
      if (keys.current.nitro) { ctx.fillStyle = "#38BDF8"; ctx.beginPath(); ctx.moveTo(s.px - 10, H - 64); ctx.lineTo(s.px, H - 22); ctx.lineTo(s.px + 10, H - 64); ctx.closePath(); ctx.fill(); }
      drawBevelRect(ctx, s.px - 22, H - 140, 44, 78, 10, "#EF4444");
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(s.px - 5, H - 138, 10, 74);
      ctx.fillStyle = "#0F172A"; ctx.fillRect(s.px - 16, H - 118, 32, 24);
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
        <GameStartOverlay slug="highway-rush-nitro" title="HIGHWAY RUSH NITRO" tagline="Blast down a sunlit coastal expressway and thread near-miss traffic at nitro speed!" controlHint="← / → Steer · Hold SPACE for Nitro Boost" accent="linear-gradient(135deg, #EF4444, #3B82F6)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #EF4444, #3B82F6)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. MONSTER RAMP JUMP — Hill-Climb Stunt Truck Physics                       */
/* -------------------------------------------------------------------------- */
export function MonsterRampJump({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ gas: false, brake: false });
  const sim = useRef({ x: 80, y: 260, vx: 0, vy: 0, ang: 0, vang: 0, airT: 0, flips: 0, rotSum: 0, score: 0, coins: [] as { x: number; y: number; taken?: boolean }[], particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[] });
  const terrainY = (x: number) => 360 - Math.sin(x * 0.0085) * 65 - Math.cos(x * 0.0038) * 45 - (x > 220 && Math.floor(x / 650) % 2 === 1 ? Math.max(0, Math.sin((x % 650) / 140) * 55) : 0);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    const coins = Array.from({ length: 80 }, (_, i) => { const x = 220 + i * 110; return { x, y: terrainY(x) - 52 - (i % 4 === 0 ? 55 : 0) }; });
    sim.current = { x: 80, y: terrainY(80) - 34, vx: 0, vy: 0, ang: 0, vang: 0, airT: 0, flips: 0, rotSum: 0, score: 0, coins, particles: [], rings: [], popups: [] };
    setScore(0); api.setScore(0); api.setExtraStat("0 FLIPS");
  }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "ArrowRight" || e.code === "KeyD" || e.code === "Space") keys.current.gas = true; if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.brake = true; };
    const up = (e: KeyboardEvent) => { if (e.code === "ArrowRight" || e.code === "KeyD" || e.code === "Space") keys.current.gas = false; if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.brake = false; };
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
        const gY = terrainY(s.x);
        const slope = Math.atan2(terrainY(s.x + 18) - terrainY(s.x - 18), 36);
        const grounded = s.y >= gY - 36;
        if (grounded) {
          if (Math.abs(Math.sin(s.ang)) > 0.94 && s.airT > 0.35) {
            arcadeAudio.playCrash(); setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
          }
          s.y = gY - 34; s.vy = Math.min(0, s.vy);
          const acc = keys.current.gas ? 390 : keys.current.brake ? -260 : -45;
          s.vx = clamp(s.vx + (acc + Math.sin(slope) * 190) * dt, -120, 520);
          s.ang = lerp(s.ang, slope, dt * 10); s.vang = 0;
          if (s.airT > 0.4) { s.airT = 0; s.rotSum = 0; }
        } else {
          s.airT += dt; s.vy += 690 * dt;
          s.vang += ((keys.current.brake ? -4.8 : keys.current.gas ? 2.4 : 0) - s.vang) * dt * 5;
          s.ang += s.vang * dt; s.rotSum += Math.abs(s.vang * dt);
          if (s.rotSum > Math.PI * 1.85) {
            s.rotSum = 0; s.flips += 1; s.score += 150; arcadeAudio.playWin();
            spawnPopup(s.popups, 220, s.y - 60, "FLIP +150!", "#FDE047", 1.25);
            api.setExtraStat(`${s.flips} FLIPS`);
          }
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.score = Math.max(s.score, s.x * 0.14);
        for (const c of s.coins) {
          if (!c.taken && Math.hypot(s.x - c.x, s.y - c.y) < 42) {
            c.taken = true; s.score += 30; arcadeAudio.playOrb(2);
            spawnBurst(s.particles, 220 + (c.x - s.x), c.y, "#FDE047", 7, 110, 120);
          }
        }
        api.setScore(Math.floor(s.score));
      }

      // Bright cheerful sky & rolling hills
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#38BDF8"); sky.addColorStop(0.65, "#BAE6FD"); sky.addColorStop(1, "#FEF9C3");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#4ADE80";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let sx = 0; sx <= W; sx += 16) ctx.lineTo(sx, terrainY(s.x - 220 + sx));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#16A34A"; ctx.lineWidth = 8; ctx.beginPath();
      for (let sx = 0; sx <= W; sx += 16) { const wy = terrainY(s.x - 220 + sx); if (sx === 0) ctx.moveTo(sx, wy); else ctx.lineTo(sx, wy); }
      ctx.stroke();

      for (const c of s.coins) {
        if (c.taken) continue;
        const sx = 220 + (c.x - s.x);
        if (sx > -30 && sx < W + 30) drawGlossyBall(ctx, sx, c.y, 13, "#F59E0B", "#FEF08A");
      }

      // Monster stunt truck
      ctx.save(); ctx.translate(220, s.y); ctx.rotate(s.ang);
      drawBevelRect(ctx, -38, -32, 76, 30, 8, "#FACC15");
      ctx.fillStyle = "#2563EB"; ctx.fillRect(-10, -28, 30, 16);
      drawGlossyBall(ctx, -26, 6, 17, "#1E293B", "#64748B");
      drawGlossyBall(ctx, 26, 6, 17, "#1E293B", "#64748B");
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
      onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 2) keys.current.brake = true; else keys.current.gas = true; }}
      onPointerUp={() => { keys.current.gas = false; keys.current.brake = false; }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="monster-ramp-jump" title="MONSTER RAMP JUMP" tagline="Launch your stunt truck off huge hills, stick mid-air flips, and scoop golden coin arcs!" controlHint="→ / D / SPACE Gas · ← / A Brake & Backflip" accent="linear-gradient(135deg, #F59E0B, #2563EB)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Truck Flipped!" accent="linear-gradient(135deg, #F59E0B, #2563EB)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. LANE SWITCH RACER — 3-Lane Formula Turbo Switcher                        */
/* -------------------------------------------------------------------------- */
export function LaneSwitchRacer({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({ lane: 1, lx: 1, shield: false, scroll: 0, speed: 340, score: 0, spawnT: 0.45, items: [] as { lane: number; y: number; kind: "rival" | "oil" | "shield" | "boost"; taken?: boolean }[], particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[] });
  const LX = [265, 400, 535];

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current = { lane: 1, lx: 1, shield: false, scroll: 0, speed: 340, score: 0, spawnT: 0.45, items: [], particles: [], rings: [], popups: [] }; setScore(0); api.setScore(0); api.setExtraStat("FORMULA 1"); }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") sim.current.lane = Math.max(0, sim.current.lane - 1);
      if (e.code === "ArrowRight" || e.code === "KeyD") sim.current.lane = Math.min(2, sim.current.lane + 1);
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
        s.speed = Math.min(540, 340 + s.score * 0.14);
        s.scroll += s.speed * dt;
        s.lx = lerp(s.lx, s.lane, dt * 15);
        s.score += dt * 20;
        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const lane = Math.floor(Math.random() * 3);
          const r = Math.random();
          const kind = r < 0.56 ? "rival" : r < 0.74 ? "oil" : r < 0.88 ? "boost" : "shield";
          s.items.push({ lane, y: -70, kind });
          s.spawnT = Math.max(0.32, 0.72 - s.speed * 0.0005);
        }
        const px = 265 + s.lx * 135;
        for (const it of s.items) {
          it.y += (s.speed - (it.kind === "rival" ? 130 : 0)) * dt;
          if (!it.taken && Math.abs(px - LX[it.lane]) < 36 && Math.abs(H - 102 - it.y) < 52) {
            if (it.kind === "shield") { it.taken = true; s.shield = true; arcadeAudio.playWin(); spawnPopup(s.popups, px, H - 150, "SHIELD!", "#FDE047"); api.setExtraStat("SHIELDED"); }
            else if (it.kind === "boost") { it.taken = true; s.score += 65; arcadeAudio.playBoost(); spawnPopup(s.popups, px, H - 150, "TURBO +65!", "#22D3EE"); }
            else if (s.shield) { it.taken = true; s.shield = false; arcadeAudio.playClick(); spawnRing(s.rings, px, H - 102, "#FDE047", 65, 0.3); api.setExtraStat("FORMULA 1"); }
            else { arcadeAudio.playCrash(); setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover"); }
          }
        }
        s.items = s.items.filter((i) => i.y < H + 90 && !i.taken);
        api.setScore(Math.floor(s.score));
      }

      ctx.fillStyle = "#38BDF8"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1E293B"; ctx.fillRect(195, 0, 410, H);
      ctx.strokeStyle = "#F8FAFC"; ctx.lineWidth = 4; ctx.setLineDash([28, 28]); ctx.lineDashOffset = -s.scroll;
      ctx.beginPath(); ctx.moveTo(332, 0); ctx.lineTo(332, H); ctx.moveTo(468, 0); ctx.lineTo(468, H); ctx.stroke(); ctx.setLineDash([]);
      for (const it of s.items) {
        const x = LX[it.lane];
        if (it.kind === "rival") drawBevelRect(ctx, x - 22, it.y - 36, 44, 72, 10, "#FACC15");
        else if (it.kind === "oil") drawGlossyBall(ctx, x, it.y, 24, "#991B1B", "#EF4444");
        else if (it.kind === "shield") drawGlossyBall(ctx, x, it.y, 18, "#F59E0B", "#FEF08A");
        else drawBevelRect(ctx, x - 24, it.y - 18, 48, 36, 8, "#06B6D4");
      }
      const px = 265 + s.lx * 135;
      if (s.shield) { ctx.strokeStyle = "#FDE047"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px, H - 102, 48, 0, Math.PI * 2); ctx.stroke(); }
      drawBevelRect(ctx, px - 20, H - 140, 40, 76, 12, "#2563EB");
      ctx.fillStyle = "#67E8F9"; ctx.fillRect(px - 28, H - 132, 56, 10); ctx.fillRect(px - 24, H - 72, 48, 10);
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerDown={(e) => { if ((e.target as HTMLElement).closest("button")) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 2) sim.current.lane = Math.max(0, sim.current.lane - 1); else sim.current.lane = Math.min(2, sim.current.lane + 1); }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="lane-switch-racer" title="LANE SWITCH RACER" tagline="Snap cleanly between 3 futuristic expressway lanes, dodge oil slicks, and snatch golden shields!" controlHint="← / → or Tap Left / Right Side" accent="linear-gradient(135deg, #2563EB, #06B6D4)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #2563EB, #06B6D4)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. PARK MASTER DRIFT — Rooftop Precision Drift Parking                      */
/* -------------------------------------------------------------------------- */
export function ParkMasterDrift({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ l: false, r: false, u: false, d: false });
  const sim = useRef({ x: 140, y: 390, ang: -Math.PI / 2, sp: 0, level: 1, score: 0, bay: { x: 600, y: 120, w: 96, h: 66 }, cones: [] as { x: number; y: number }[], particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[] });

  const loadLevel = useCallback((lvl: number) => {
    const s = sim.current;
    s.x = 135; s.y = 395; s.ang = -Math.PI / 2; s.sp = 0; s.level = lvl;
    s.bay = { x: 540 + (lvl % 2) * 80, y: 110 + ((lvl * 37) % 140), w: 98, h: 68 };
    s.cones = [
      { x: 320, y: 260 }, { x: 320, y: 320 }, { x: 320, y: 380 },
      { x: 460, y: 180 }, { x: 460, y: 120 },
      { x: s.bay.x - 16, y: s.bay.y - 16 }, { x: s.bay.x + s.bay.w + 16, y: s.bay.y + s.bay.h + 16 },
    ];
    api.setExtraStat(`BAY ${lvl}`);
  }, [api]);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current.score = 0; loadLevel(1); setScore(0); api.setScore(0); }, [loadLevel, api]);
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
        const accel = keys.current.u ? 280 : keys.current.d ? -180 : 0;
        s.sp = clamp(s.sp + accel * dt, -110, 210);
        if (!keys.current.u && !keys.current.d) s.sp *= 0.94;
        const steer = (keys.current.r ? 1 : 0) - (keys.current.l ? 1 : 0);
        s.ang += steer * (s.sp / 110) * 2.4 * dt;
        s.x = clamp(s.x + Math.cos(s.ang) * s.sp * dt, 38, W - 38);
        s.y = clamp(s.y + Math.sin(s.ang) * s.sp * dt, 38, H - 38);
        if (Math.abs(steer) > 0 && Math.abs(s.sp) > 90 && Math.random() < 0.4) spawnBurst(s.particles, s.x, s.y, "#F8FAFC", 1, 45, 0);

        for (const c of s.cones) {
          if (Math.hypot(s.x - c.x, s.y - c.y) < 26) {
            arcadeAudio.playCrash(); setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover");
          }
        }
        const b = s.bay;
        if (s.x > b.x + 14 && s.x < b.x + b.w - 14 && s.y > b.y + 12 && s.y < b.y + b.h - 12 && Math.abs(s.sp) < 60) {
          s.score += 200; arcadeAudio.playWin();
          spawnRing(s.rings, b.x + b.w / 2, b.y + b.h / 2, "#FACC15", 80, 0.45);
          spawnPopup(s.popups, b.x + b.w / 2, b.y, "PARKED +200!", "#FDE047", 1.2);
          api.setScore(s.score); setScore(s.score); loadLevel(s.level + 1);
        }
      }

      ctx.fillStyle = "#475569"; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 3;
      for (let i = 60; i < W; i += 110) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 70); ctx.stroke(); }
      const b = s.bay;
      ctx.fillStyle = "rgba(250,204,21,0.28)"; ctx.strokeStyle = "#FACC15"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fill(); ctx.stroke();
      for (const c of s.cones) drawGlossyBall(ctx, c.x, c.y, 12, "#F97316", "#FFEDD5");
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
      drawBevelRect(ctx, -28, -16, 56, 32, 7, "#34D399");
      ctx.fillStyle = "#0F172A"; ctx.fillRect(-4, -12, 22, 24);
      ctx.restore();
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api, loadLevel]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none">
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="park-master-drift" title="PARK MASTER DRIFT" tagline="Slide your mint-green coupe cleanly into the glowing yellow bay without clipping a single cone!" controlHint="WASD / Arrow Keys to Drive & Stop in the Bay" accent="linear-gradient(135deg, #10B981, #F59E0B)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Cone Clipped!" accent="linear-gradient(135deg, #10B981, #F59E0B)" onRestart={start} />}
    </div>
  );
}
