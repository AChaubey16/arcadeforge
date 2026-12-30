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
/* 1. VELOCITY TUNNEL 3D — Octagonal Hyper-Tunnel Racer                        */
/* -------------------------------------------------------------------------- */
export function VelocityTunnel3D({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ left: false, right: false });
  const sim = useRef({
    lane: 0, // continuous 0..8 angle index
    vel: 0,
    z: 0,
    speed: 1.0,
    gates: [] as { z: number; openA: number; openB: number; passed: boolean; hue: number }[],
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    shake: 0,
    score: 0,
    combo: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);

  const reset = useCallback(() => {
    const gates = Array.from({ length: 6 }, (_, i) => {
      const a = Math.floor(Math.random() * 8);
      return { z: 2.2 + i * 1.45, openA: a, openB: (a + 1) % 8, passed: false, hue: (260 + i * 24) % 360 };
    });
    sim.current = { lane: 0, vel: 0, z: 0, speed: 1.05, gates, particles: [], rings: [], popups: [], shake: 0, score: 0, combo: 0 };
    setScore(0);
    api.setScore(0);
    api.setExtraStat("MACH 1.0");
  }, [api]);

  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  const start = useCallback(() => {
    arcadeAudio.unlock();
    arcadeAudio.playBoost();
    reset();
    setPhase("playing");
  }, [reset]);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.left = true;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") keys.current.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") keys.current.right = false;
    };
    window.addEventListener("keydown", dn);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", dn); window.removeEventListener("keyup", up); };
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        const dir = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
        s.vel = lerp(s.vel, dir * 5.2, dt * 10);
        s.lane = (s.lane + s.vel * dt + 80) % 8;
        s.speed = Math.min(2.6, 1.05 + s.score * 0.0014);
        s.z += s.speed * dt;
        s.score += dt * 16 * s.speed;
        s.shake = Math.max(0, s.shake - dt * 26);

        for (const g of s.gates) {
          g.z -= s.speed * dt;
          if (!g.passed && g.z <= 0.16) {
            const cur = ((Math.round(s.lane) % 8) + 8) % 8;
            if (cur === g.openA || cur === g.openB) {
              g.passed = true;
              s.combo += 1;
              const pts = 25 + Math.min(5, s.combo) * 10;
              s.score += pts;
              arcadeAudio.playOrb(s.combo);
              spawnRing(s.rings, W / 2, H / 2, "#22D3EE", 200, 0.35);
              spawnPopup(s.popups, W / 2, H * 0.72, s.combo >= 3 ? `WARP x${s.combo}!` : `+${pts}`, "#67E8F9", 1.05);
            } else {
              arcadeAudio.playCrash();
              s.shake = 16;
              spawnBurst(s.particles, W / 2, H * 0.78, "#F43F5E", 28, 280, 0, "spark");
              setScore(Math.floor(s.score));
              api.setScore(Math.floor(s.score));
              api.reportFinalScore(Math.floor(s.score));
              setPhase("gameover");
            }
          }
          if (g.z < -0.5) {
            const maxZ = Math.max(...s.gates.map((x) => x.z));
            const a = Math.floor(Math.random() * 8);
            g.z = maxZ + 1.45;
            g.openA = a;
            g.openB = (a + (Math.random() < 0.65 ? 1 : 2)) % 8;
            g.passed = false;
            g.hue = (g.hue + 38) % 360;
          }
        }
        api.setScore(Math.floor(s.score));
        api.setExtraStat(`MACH ${s.speed.toFixed(1)}`);
      }

      // Render neon octagonal hyper-tunnel
      const bg = ctx.createRadialGradient(W / 2, H / 2, 12, W / 2, H / 2, W * 0.72);
      bg.addColorStop(0, "#4C1D95");
      bg.addColorStop(0.28, "#1E1145");
      bg.addColorStop(1, "#070812");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

      const rotOffset = -(s.lane / 8) * Math.PI * 2 + Math.PI / 2;
      const ringCount = 12;
      for (let i = ringCount; i >= 0; i--) {
        const dz = ((i * 0.55 - (s.z % 0.55)) + 0.05);
        const rad = 260 / (dz * 0.55 + 0.42);
        const hue = (275 + i * 16 + s.z * 28) % 360;
        ctx.strokeStyle = `hsla(${hue}, 92%, 66%, ${clamp(1 - dz / 6.5, 0.12, 0.9)})`;
        ctx.lineWidth = Math.max(1.5, 5 / (dz + 0.5));
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = rotOffset + ((k - 0.5) / 8) * Math.PI * 2;
          const px = W / 2 + Math.cos(a) * rad * 1.18;
          const py = H / 2 + Math.sin(a) * rad * 0.95;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }

      // Draw gates sorted back to front
      const sortedGates = [...s.gates].sort((a, b) => b.z - a.z);
      for (const g of sortedGates) {
        if (g.z <= 0.05 || g.z > 7.5) continue;
        const rad = 260 / (g.z * 0.55 + 0.42);
        const radInner = rad * 0.46;
        for (let k = 0; k < 8; k++) {
          const isOpen = k === g.openA || k === g.openB;
          const a1 = rotOffset + ((k - 0.5) / 8) * Math.PI * 2;
          const a2 = rotOffset + ((k + 0.5) / 8) * Math.PI * 2;
          if (isOpen) {
            ctx.strokeStyle = `rgba(34,211,238,${clamp(1 - g.z / 7, 0.2, 0.9)})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(W / 2 + Math.cos(a1) * rad * 1.18, H / 2 + Math.sin(a1) * rad * 0.95);
            ctx.lineTo(W / 2 + Math.cos(a2) * rad * 1.18, H / 2 + Math.sin(a2) * rad * 0.95);
            ctx.stroke();
            continue;
          }
          ctx.fillStyle = `hsla(342, 88%, 56%, ${clamp(0.75 - g.z * 0.09, 0.14, 0.72)})`;
          ctx.strokeStyle = `hsla(330, 100%, 75%, ${clamp(0.95 - g.z * 0.1, 0.2, 0.95)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(W / 2 + Math.cos(a1) * rad * 1.18, H / 2 + Math.sin(a1) * rad * 0.95);
          ctx.lineTo(W / 2 + Math.cos(a2) * rad * 1.18, H / 2 + Math.sin(a2) * rad * 0.95);
          ctx.lineTo(W / 2 + Math.cos(a2) * radInner * 1.18, H / 2 + Math.sin(a2) * radInner * 0.95);
          ctx.lineTo(W / 2 + Math.cos(a1) * radInner * 1.18, H / 2 + Math.sin(a1) * radInner * 0.95);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Radiant center vanishing glow
      const core = ctx.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, 58);
      core.addColorStop(0, "#FFFFFF");
      core.addColorStop(0.4, "rgba(34,211,238,0.8)");
      core.addColorStop(1, "rgba(99,102,241,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 58, 0, Math.PI * 2);
      ctx.fill();

      // Player sleek banking starfighter at bottom
      const bank = clamp(s.vel * 0.1, -0.45, 0.45);
      ctx.save();
      ctx.translate(W / 2, H * 0.8);
      ctx.rotate(bank);
      // Thruster glow
      ctx.fillStyle = "rgba(34,211,238,0.65)";
      ctx.beginPath();
      ctx.moveTo(-14, 16);
      ctx.lineTo(0, 44 + Math.random() * 14);
      ctx.lineTo(14, 16);
      ctx.closePath();
      ctx.fill();
      // Fighter body
      const fg = ctx.createLinearGradient(-28, -16, 28, 16);
      fg.addColorStop(0, "#38BDF8");
      fg.addColorStop(0.5, "#E0F2FE");
      fg.addColorStop(1, "#6366F1");
      ctx.fillStyle = fg;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(34, 16);
      ctx.lineTo(10, 10);
      ctx.lineTo(0, 20);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-34, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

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
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX - r.left < r.width / 2) keys.current.left = true;
        else keys.current.right = true;
      }}
      onPointerUp={() => { keys.current.left = false; keys.current.right = false; }}
      onPointerLeave={() => { keys.current.left = false; keys.current.right = false; }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay
          slug="velocity-tunnel-3d"
          title="VELOCITY TUNNEL 3D"
          tagline="Spin the neon hyper-tunnel to thread your starfighter through open cyan gates at Mach speed."
          controlHint="← / → or A / D · Tap Left / Right Side"
          accent="linear-gradient(135deg, #8B5CF6, #EC4899)"
          onStart={start}
        />
      )}
      {phase === "gameover" && (
        <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #8B5CF6, #EC4899)" onRestart={start} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. GRAVITY FLIP RUNNER — Upside-Down Magnetic Rail Dash                     */
/* -------------------------------------------------------------------------- */
export function GravityFlipRunner({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    y: H - 102,
    vy: 0,
    grav: 1, // 1 = floor, -1 = ceiling
    speed: 310,
    scroll: 0,
    score: 0,
    obstacles: [] as { x: number; side: 1 | -1; h: number; w: number; coin?: boolean; taken?: boolean }[],
    trail: [] as { x: number; y: number }[],
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    spawnT: 0.7,
    shake: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);

  const reset = useCallback(() => {
    sim.current = {
      y: H - 104,
      vy: 0,
      grav: 1,
      speed: 315,
      scroll: 0,
      score: 0,
      obstacles: [],
      trail: [],
      particles: [],
      rings: [],
      popups: [],
      spawnT: 0.7,
      shake: 0,
    };
    setScore(0);
    api.setScore(0);
    api.setExtraStat("GRAV ↓");
  }, [api]);

  const flip = useCallback(() => {
    if (phaseRef.current !== "playing" || pausedRef.current) return;
    const s = sim.current;
    s.grav = s.grav === 1 ? -1 : 1;
    arcadeAudio.unlock();
    arcadeAudio.playJump();
    spawnRing(s.rings, 170, s.y, "#22D3EE", 42, 0.25);
    spawnBurst(s.particles, 170, s.y, "#22D3EE", 7, 130, 0);
    api.setExtraStat(s.grav === 1 ? "GRAV ↓" : "GRAV ↑");
  }, [api]);

  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "ArrowDown") {
        e.preventDefault();
        if (phaseRef.current === "ready") start();
        else flip();
      }
    };
    window.addEventListener("keydown", dn);
    return () => window.removeEventListener("keydown", dn);
  }, [flip, start]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const FLOOR = H - 76;
    const CEIL = 76;
    const R = 18;
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.speed = Math.min(540, 315 + s.score * 0.22);
        s.scroll += s.speed * dt;
        s.score += dt * 18;
        s.vy += s.grav * 2250 * dt;
        s.y += s.vy * dt;
        if (s.y > FLOOR - R) { s.y = FLOOR - R; s.vy = 0; }
        if (s.y < CEIL + R) { s.y = CEIL + R; s.vy = 0; }

        s.trail.push({ x: 170, y: s.y });
        for (const t of s.trail) t.x -= s.speed * dt;
        s.trail = s.trail.filter((t) => t.x > 0);

        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const side: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
          const h = 88 + Math.random() * 68;
          s.obstacles.push({ x: W + 40, side, h, w: 32 });
          if (Math.random() < 0.65) {
            s.obstacles.push({ x: W + 40, side: (side === 1 ? -1 : 1), h: 0, w: 16, coin: true });
          }
          s.spawnT = Math.max(0.62, 1.15 - s.speed * 0.0008);
        }

        for (const ob of s.obstacles) {
          ob.x -= s.speed * dt;
          if (ob.coin && !ob.taken) {
            const cy = ob.side === 1 ? FLOOR - 34 : CEIL + 34;
            if (Math.hypot(170 - ob.x, s.y - cy) < R + 16) {
              ob.taken = true;
              s.score += 30;
              arcadeAudio.playOrb(2);
              spawnBurst(s.particles, ob.x, cy, "#FDE047", 10, 150, 0);
              spawnPopup(s.popups, ob.x, cy - 10, "+30", "#FDE047");
            }
          } else if (!ob.coin) {
            const oy = ob.side === 1 ? FLOOR - ob.h : CEIL;
            if (170 + R - 4 > ob.x && 170 - R + 4 < ob.x + ob.w && s.y + R - 4 > oy && s.y - R + 4 < oy + ob.h) {
              arcadeAudio.playCrash();
              s.shake = 14;
              spawnBurst(s.particles, 170, s.y, "#F43F5E", 24, 240, 200);
              setScore(Math.floor(s.score));
              api.reportFinalScore(Math.floor(s.score));
              setPhase("gameover");
            }
          }
        }
        s.obstacles = s.obstacles.filter((o) => o.x > -80 && !o.taken);
        s.shake = Math.max(0, s.shake - dt * 28);
        api.setScore(Math.floor(s.score));
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0A252E");
      bg.addColorStop(0.5, "#0B1120");
      bg.addColorStop(1, "#162040");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

      // Parallax corridor ribs
      for (let i = 0; i < 12; i++) {
        const px = ((i * 90 - s.scroll * 0.45) % 1080 + 1080) % 1080 - 90;
        ctx.fillStyle = "rgba(20,184,166,0.08)";
        ctx.fillRect(px, CEIL, 18, FLOOR - CEIL);
      }

      // Magnetic ceiling & floor tracks
      const ceilG = ctx.createLinearGradient(0, 0, 0, CEIL);
      ceilG.addColorStop(0, "#0F766E");
      ceilG.addColorStop(1, "#14B8A6");
      ctx.fillStyle = ceilG;
      ctx.fillRect(0, 0, W, CEIL);
      const flG = ctx.createLinearGradient(0, FLOOR, 0, H);
      flG.addColorStop(0, "#6366F1");
      flG.addColorStop(1, "#312E81");
      ctx.fillStyle = flG;
      ctx.fillRect(0, FLOOR, W, H - FLOOR);

      // Obstacles & coins
      for (const ob of s.obstacles) {
        if (ob.coin) {
          const cy = ob.side === 1 ? FLOOR - 34 : CEIL + 34;
          drawGlossyBall(ctx, ob.x, cy, 12, "#F59E0B", "#FEF08A");
        } else {
          const oy = ob.side === 1 ? FLOOR - ob.h : CEIL;
          const og = ctx.createLinearGradient(ob.x, oy, ob.x + ob.w, oy);
          og.addColorStop(0, "#F43F5E");
          og.addColorStop(1, "#FB7185");
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.roundRect(ob.x, oy, ob.w, ob.h, 8);
          ctx.fill();
          ctx.strokeStyle = "#FECDD3";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Energy trail
      if (s.trail.length > 1) {
        ctx.strokeStyle = "rgba(34,211,238,0.6)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        s.trail.forEach((t, i) => (i === 0 ? ctx.moveTo(t.x, t.y) : ctx.lineTo(t.x, t.y)));
        ctx.stroke();
      }

      // Glossy hero runner orb/visor
      drawGlossyBall(ctx, 170, s.y, R, "#14B8A6", "#ECFEFF");
      ctx.fillStyle = "#0F172A";
      ctx.beginPath();
      ctx.roundRect(172, s.y - 7, 13, 9, 4);
      ctx.fill();

      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) flip(); }}>
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-pointer" />
      {phase === "ready" && (
        <GameStartOverlay
          slug="gravity-flip-runner"
          title="GRAVITY FLIP RUNNER"
          tagline="Invert gravity in a single tap to snap between ceiling and floor magnetic rails."
          controlHint="SPACE / Click / Tap anywhere to Flip Gravity"
          accent="linear-gradient(135deg, #14B8A6, #6366F1)"
          onStart={start}
        />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #14B8A6, #6366F1)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. SUBWAY DASH NEON — Pseudo-3D 3-Lane Endless Runner                       */
/* -------------------------------------------------------------------------- */
export function SubwayDashNeon({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    lane: 1, // 0, 1, 2
    laneX: 1,
    jumpZ: 0,
    jumpV: 0,
    rollT: 0,
    speed: 1.0,
    scroll: 0,
    score: 0,
    coins: 0,
    spawnT: 0.7,
    objs: [] as { lane: number; z: number; kind: "train" | "barrier" | "coin"; taken?: boolean }[],
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    shake: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);

  const reset = useCallback(() => {
    sim.current = { lane: 1, laneX: 1, jumpZ: 0, jumpV: 0, rollT: 0, speed: 1.0, scroll: 0, score: 0, coins: 0, spawnT: 0.55, objs: [], particles: [], rings: [], popups: [], shake: 0 };
    setScore(0); api.setScore(0); api.setExtraStat("0 COINS");
  }, [api]);

  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  const move = useCallback((act: "left" | "right" | "jump" | "roll") => {
    if (phaseRef.current !== "playing" || pausedRef.current) return;
    const s = sim.current;
    if (act === "left") s.lane = Math.max(0, s.lane - 1);
    if (act === "right") s.lane = Math.min(2, s.lane + 1);
    if (act === "jump" && s.jumpZ <= 0.02) { s.jumpV = 4.6; arcadeAudio.playJump(); }
    if (act === "roll") { s.rollT = 0.55; s.jumpV = -4.2; }
  }, []);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") move("left");
      if (e.code === "ArrowRight" || e.code === "KeyD") move("right");
      if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") { e.preventDefault(); if (phaseRef.current === "ready") start(); else move("jump"); }
      if (e.code === "ArrowDown" || e.code === "KeyS") move("roll");
    };
    window.addEventListener("keydown", dn);
    return () => window.removeEventListener("keydown", dn);
  }, [move, start]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const HORIZON = 158;
    const proj = (lanePos: number, z: number) => {
      const sc = 1 / (z * 0.68 + 0.35);
      const sx = W / 2 + (lanePos - 1) * 140 * sc;
      const sy = HORIZON + (H - HORIZON - 24) * clamp(sc * 0.44, 0, 1.35);
      return { sx, sy, sc };
    };
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.speed = Math.min(2.3, 1.0 + s.score * 0.0008);
        s.scroll += s.speed * dt * 2.2;
        s.score += dt * 22 * s.speed;
        s.laneX = lerp(s.laneX, s.lane, dt * 13);
        if (s.jumpZ > 0 || s.jumpV > 0) {
          s.jumpZ += s.jumpV * dt;
          s.jumpV -= 14.5 * dt;
          if (s.jumpZ < 0) { s.jumpZ = 0; s.jumpV = 0; }
        }
        if (s.rollT > 0) s.rollT -= dt;
        s.shake = Math.max(0, s.shake - dt * 28);

        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const lane = Math.floor(Math.random() * 3);
          const r = Math.random();
          if (r < 0.46) s.objs.push({ lane, z: 6.2, kind: "train" });
          else if (r < 0.78) s.objs.push({ lane, z: 6.2, kind: "barrier" });
          for (let c = 0; c < 3; c++) s.objs.push({ lane: r < 0.46 ? (lane + 1) % 3 : lane, z: 5.5 + c * 0.55, kind: "coin" });
          s.spawnT = Math.max(0.55, 1.1 - s.speed * 0.22);
        }

        for (const o of s.objs) {
          o.z -= s.speed * dt * 2.2;
          if (Math.abs(o.z - 0.92) < 0.28 && Math.abs(o.lane - s.laneX) < 0.48) {
            if (o.kind === "coin" && !o.taken) {
              o.taken = true; s.coins += 1; s.score += 20;
              arcadeAudio.playOrb(2);
              const p = proj(o.lane, o.z);
              spawnBurst(s.particles, p.sx, p.sy - 26, "#FDE047", 8, 120, 100);
              api.setExtraStat(`${s.coins} COINS`);
            } else if (o.kind === "barrier" && !o.taken && s.jumpZ < 0.35 && s.rollT <= 0) {
              o.taken = true;
              arcadeAudio.playCrash(); s.shake = 16;
              setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
            } else if (o.kind === "train" && s.jumpZ < 0.78) {
              arcadeAudio.playCrash(); s.shake = 18;
              setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
            }
          }
        }
        s.objs = s.objs.filter((o) => o.z > 0.12 && !(o.kind === "coin" && o.taken));
        api.setScore(Math.floor(s.score));
      }

      // Sunset sky & skyline
      const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 20);
      sky.addColorStop(0, "#1E1B4B");
      sky.addColorStop(0.55, "#831843");
      sky.addColorStop(1, "#F59E0B");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, HORIZON + 20);
      ctx.fillStyle = "#FDE047";
      ctx.beginPath();
      ctx.arc(W / 2, HORIZON - 10, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1E1B4B";
      for (let i = 0; i < 16; i++) {
        const bw = 38 + (i % 3) * 18;
        const bh = 32 + ((i * 29) % 72);
        ctx.fillRect(i * 54 - 8, HORIZON - bh + 8, bw, bh);
      }

      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

      // Ground deck & 3 neon rail tracks
      ctx.fillStyle = "#14182D";
      ctx.fillRect(0, HORIZON, W, H - HORIZON);
      for (const lx of [-0.5, 0.5, 1.5, 2.5]) {
        const a = proj(lx, 7);
        const b = proj(lx, 0.2);
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      }
      // Crossties moving down
      for (let i = 0; i < 12; i++) {
        const z = ((i * 0.6 - (s.scroll % 0.6)) + 0.3);
        const l = proj(-0.5, z);
        const r = proj(2.5, z);
        ctx.strokeStyle = "rgba(148,163,184,0.28)";
        ctx.lineWidth = Math.max(1.5, l.sc * 2.5);
        ctx.beginPath(); ctx.moveTo(l.sx, l.sy); ctx.lineTo(r.sx, r.sy); ctx.stroke();
      }

      // Draw objects sorted back to front
      const sorted = [...s.objs].sort((a, b) => b.z - a.z);
      for (const o of sorted) {
        const p = proj(o.lane, o.z);
        if (o.kind === "coin") {
          drawGlossyBall(ctx, p.sx, p.sy - 26 * p.sc, Math.max(5, 14 * p.sc), "#F59E0B", "#FEF08A");
        } else if (o.kind === "barrier") {
          const bw = 96 * p.sc;
          const bh = 36 * p.sc;
          ctx.fillStyle = "#F43F5E";
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = Math.max(1, 2 * p.sc);
          ctx.beginPath(); ctx.roundRect(p.sx - bw / 2, p.sy - bh, bw, bh, 6 * p.sc); ctx.fill(); ctx.stroke();
        } else {
          const tw = 104 * p.sc;
          const th = 102 * p.sc;
          const tg = ctx.createLinearGradient(p.sx - tw / 2, p.sy - th, p.sx + tw / 2, p.sy);
          tg.addColorStop(0, "#A855F7");
          tg.addColorStop(1, "#3B82F6");
          ctx.fillStyle = tg;
          ctx.strokeStyle = "#67E8F9";
          ctx.lineWidth = Math.max(1.5, 2.5 * p.sc);
          ctx.beginPath(); ctx.roundRect(p.sx - tw / 2, p.sy - th, tw, th, 10 * p.sc); ctx.fill(); ctx.stroke();
          // Windshield & headlights
          ctx.fillStyle = "#0F172A";
          ctx.fillRect(p.sx - tw * 0.36, p.sy - th * 0.8, tw * 0.72, th * 0.32);
          ctx.fillStyle = "#FEF08A";
          ctx.beginPath(); ctx.arc(p.sx - tw * 0.25, p.sy - th * 0.2, 6 * p.sc, 0, Math.PI * 2); ctx.arc(p.sx + tw * 0.25, p.sy - th * 0.2, 6 * p.sc, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Player neon hoverboard skater
      const pp = proj(s.laneX, 0.92);
      const py = pp.sy - s.jumpZ * 105;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath(); ctx.ellipse(pp.sx, pp.sy, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#06B6D4";
      ctx.beginPath(); ctx.roundRect(pp.sx - 24, py - 10, 48, 12, 6); ctx.fill();
      const bodyH = s.rollT > 0 ? 22 : 44;
      drawGlossyBall(ctx, pp.sx, py - bodyH + 8, 14, "#F43F5E", "#FFE4E6");
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath(); ctx.roundRect(pp.sx - 12, py - bodyH + 20, 24, bodyH - 22, 8); ctx.fill();

      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none">
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "playing" && (
        <div className="absolute right-3 bottom-3 left-3 flex justify-between md:opacity-65 hover:opacity-100">
          <div className="flex gap-2">
            <button type="button" onClick={() => move("left")} className="rounded-xl border border-white/20 bg-black/50 px-4 py-2 text-xs font-bold text-white">←</button>
            <button type="button" onClick={() => move("right")} className="rounded-xl border border-white/20 bg-black/50 px-4 py-2 text-xs font-bold text-white">→</button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => move("roll")} className="rounded-xl border border-white/20 bg-black/50 px-3 py-2 text-xs font-bold text-white">↓</button>
            <button type="button" onClick={() => move("jump")} className="rounded-xl border border-cyan-400/50 bg-cyan-500/25 px-4 py-2 text-xs font-black text-cyan-200">JUMP</button>
          </div>
        </div>
      )}
      {phase === "ready" && (
        <GameStartOverlay
          slug="subway-dash-neon"
          title="SUBWAY DASH NEON"
          tagline="Weave between speeding neon metro trains, vault barriers, and grab glowing coin arcs!"
          controlHint="← / → Switch Lane · ↑ / Space Jump · ↓ Roll"
          accent="linear-gradient(135deg, #EC4899, #6366F1)"
          onStart={start}
        />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #EC4899, #6366F1)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. SNOWBALL RUSH 3D — Downhill Alpine Slalom                                */
/* -------------------------------------------------------------------------- */
export function SnowballRush3D({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const keys = useRef({ left: false, right: false });
  const sim = useRef({
    x: W / 2,
    size: 22,
    speed: 250,
    score: 0,
    trees: [] as { x: number; y: number; kind: "pine" | "star" | "ramp"; taken?: boolean }[],
    spawnT: 0.4,
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    shake: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { x: W / 2, size: 22, speed: 250, score: 0, trees: [], spawnT: 0.3, particles: [], rings: [], popups: [], shake: 0 };
    setScore(0); api.setScore(0); api.setExtraStat("22 KG");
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
        const dir = (keys.current.right ? 1 : 0) - (keys.current.left ? 1 : 0);
        s.x = clamp(s.x + dir * 340 * dt, 70, W - 70);
        s.size = Math.min(48, s.size + dt * 2.1);
        s.speed = Math.min(470, 250 + s.score * 0.16);
        s.score += dt * 16;
        s.shake = Math.max(0, s.shake - dt * 25);
        if (Math.random() < 0.45) spawnBurst(s.particles, s.x, 165, "#E0F2FE", 1, 90, -20);

        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const roll = Math.random();
          const kind = roll < 0.62 ? "pine" : roll < 0.88 ? "star" : "ramp";
          s.trees.push({ x: 80 + Math.random() * (W - 160), y: H + 40, kind });
          s.spawnT = Math.max(0.24, 0.56 - s.speed * 0.00055);
        }
        for (const t of s.trees) {
          t.y -= s.speed * dt;
          if (!t.taken && Math.hypot(s.x - t.x, 175 - t.y) < s.size + (t.kind === "pine" ? 16 : 24)) {
            if (t.kind === "star") {
              t.taken = true; s.score += 35; arcadeAudio.playOrb(3);
              spawnBurst(s.particles, t.x, t.y, "#FDE047", 10, 140, 0);
              spawnPopup(s.popups, t.x, t.y - 10, "+35", "#F59E0B");
            } else if (t.kind === "ramp") {
              t.taken = true; s.score += 60; s.size = Math.min(52, s.size + 4); arcadeAudio.playBoost();
              spawnRing(s.rings, t.x, t.y, "#38BDF8", 72, 0.35);
              spawnPopup(s.popups, t.x, t.y - 10, "BOOST +60!", "#0284C7");
            } else {
              arcadeAudio.playCrash(); s.shake = 16;
              spawnBurst(s.particles, s.x, 175, "#FFFFFF", 24, 240, 160);
              setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
            }
          }
        }
        s.trees = s.trees.filter((t) => t.y > -60 && !t.taken);
        api.setScore(Math.floor(s.score));
        api.setExtraStat(`${Math.round(s.size)} KG`);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#BAE6FD"); bg.addColorStop(0.5, "#E0F2FE"); bg.addColorStop(1, "#F8FAFC");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

      // Snow trail furrow behind snowball
      ctx.fillStyle = "rgba(147,197,253,0.45)";
      ctx.beginPath(); ctx.roundRect(s.x - s.size * 0.72, 0, s.size * 1.44, 175, s.size * 0.4); ctx.fill();

      for (const t of s.trees) {
        if (t.kind === "pine") {
          ctx.fillStyle = "rgba(15,23,42,0.16)";
          ctx.beginPath(); ctx.ellipse(t.x, t.y + 18, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#0F766E";
          ctx.beginPath(); ctx.moveTo(t.x, t.y - 38); ctx.lineTo(t.x - 26, t.y + 16); ctx.lineTo(t.x + 26, t.y + 16); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#F0F9FF";
          ctx.beginPath(); ctx.moveTo(t.x, t.y - 38); ctx.lineTo(t.x - 12, t.y - 12); ctx.lineTo(t.x + 12, t.y - 12); ctx.closePath(); ctx.fill();
        } else if (t.kind === "star") {
          drawGlossyBall(ctx, t.x, t.y, 14, "#F59E0B", "#FEF08A");
        } else {
          ctx.fillStyle = "#38BDF8"; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.roundRect(t.x - 32, t.y - 14, 64, 28, 8); ctx.fill(); ctx.stroke();
        }
      }

      // Giant glossy snowball
      ctx.fillStyle = "rgba(30,64,175,0.18)";
      ctx.beginPath(); ctx.ellipse(s.x, 175 + s.size * 0.72, s.size * 0.95, s.size * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      drawGlossyBall(ctx, s.x, 175, s.size, "#BAE6FD", "#FFFFFF");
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
      onPointerMove={(e) => { if (phase === "playing" && (e.buttons === 1 || e.pointerType === "touch")) { const r = e.currentTarget.getBoundingClientRect(); sim.current.x = clamp(((e.clientX - r.left) / r.width) * W, 70, W - 70); } }}
      onPointerDown={(e) => { if (phase === "playing" && !(e.target as HTMLElement).closest("button")) { const r = e.currentTarget.getBoundingClientRect(); sim.current.x = clamp(((e.clientX - r.left) / r.width) * W, 70, W - 70); } }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain" />
      {phase === "ready" && (
        <GameStartOverlay slug="snowball-rush-3d" title="SNOWBALL RUSH 3D" tagline="Carve downhill past pine trees, grab golden stars, and grow an unstoppable giant snowball!" controlHint="← / → or Drag to Steer" accent="linear-gradient(135deg, #0EA5E9, #22D3EE)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #0EA5E9, #22D3EE)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. ORBIT JUMP PULSE — Radial Planet Hopper                                  */
/* -------------------------------------------------------------------------- */
export function OrbitJumpPulse({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    angle: -Math.PI / 2,
    alt: 0,
    valt: 0,
    speed: 2.3,
    score: 0,
    spikes: [0.4, 2.2, 4.1],
    stars: [1.3, 3.1, 5.2],
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    shake: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { angle: -Math.PI / 2, alt: 0, valt: 0, speed: 2.2, score: 0, spikes: [0.4, 2.4, 4.3], stars: [1.3, 3.3, 5.3], particles: [], rings: [], popups: [], shake: 0 };
    setScore(0); api.setScore(0); api.setExtraStat("ORBIT 1");
  }, [api]);
  const jump = useCallback(() => {
    if (phaseRef.current !== "playing" || pausedRef.current) return;
    const s = sim.current;
    if (s.alt <= 4) { s.valt = 490; arcadeAudio.unlock(); arcadeAudio.playJump(); }
  }, []);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);
  useEffect(() => {
    const dn = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); if (phaseRef.current === "ready") start(); else jump(); } };
    window.addEventListener("keydown", dn); return () => window.removeEventListener("keydown", dn);
  }, [jump, start]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const PR = 116;
    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.speed = Math.min(3.5, 2.2 + s.score * 0.0018);
        s.angle = (s.angle + s.speed * dt) % (Math.PI * 2);
        s.alt += s.valt * dt;
        s.valt -= 1420 * dt;
        if (s.alt < 0) { s.alt = 0; s.valt = 0; }
        s.score += dt * 15;
        s.shake = Math.max(0, s.shake - dt * 28);

        for (const sp of s.spikes) {
          const diff = Math.abs(Math.atan2(Math.sin(s.angle - sp), Math.cos(s.angle - sp)));
          if (diff < 0.14 && s.alt < 26) {
            arcadeAudio.playCrash(); s.shake = 14;
            setScore(Math.floor(s.score)); api.reportFinalScore(Math.floor(s.score)); setPhase("gameover");
          }
        }
        s.stars = s.stars.map((st) => {
          const diff = Math.abs(Math.atan2(Math.sin(s.angle - st), Math.cos(s.angle - st)));
          if (diff < 0.18 && s.alt > 22 && s.alt < 95) {
            s.score += 35; arcadeAudio.playOrb(2);
            const sx = W / 2 + Math.cos(st) * (PR + 62);
            const sy = H / 2 + Math.sin(st) * (PR + 62);
            spawnBurst(s.particles, sx, sy, "#FDE047", 10, 140, 0);
            spawnPopup(s.popups, sx, sy - 10, "+35", "#FDE047");
            return (st + Math.PI * 1.15) % (Math.PI * 2);
          }
          return st;
        });
        api.setScore(Math.floor(s.score));
        api.setExtraStat(`ORBIT ${1 + Math.floor(s.score / 250)}`);
      }

      const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
      bg.addColorStop(0, "#3B0764"); bg.addColorStop(0.55, "#1E1B4B"); bg.addColorStop(1, "#070914");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);

      // Orbit rings
      ctx.strokeStyle = "rgba(192,132,252,0.22)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, PR + 62, 0, Math.PI * 2); ctx.stroke();

      // Glossy planet
      drawGlossyBall(ctx, W / 2, H / 2, PR, "#6366F1", "#67E8F9");

      // Spikes around surface
      for (const sp of s.spikes) {
        const x1 = W / 2 + Math.cos(sp - 0.1) * (PR - 2);
        const y1 = H / 2 + Math.sin(sp - 0.1) * (PR - 2);
        const x2 = W / 2 + Math.cos(sp + 0.1) * (PR - 2);
        const y2 = H / 2 + Math.sin(sp + 0.1) * (PR - 2);
        const tipX = W / 2 + Math.cos(sp) * (PR + 34);
        const tipY = H / 2 + Math.sin(sp) * (PR + 34);
        ctx.fillStyle = "#F43F5E";
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(tipX, tipY); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
      }
      // Stars
      for (const st of s.stars) {
        drawGlossyBall(ctx, W / 2 + Math.cos(st) * (PR + 62), H / 2 + Math.sin(st) * (PR + 62), 11, "#F59E0B", "#FEF08A");
      }
      // Comet jumper
      const px = W / 2 + Math.cos(s.angle) * (PR + 16 + s.alt);
      const py = H / 2 + Math.sin(s.angle) * (PR + 16 + s.alt);
      drawGlossyBall(ctx, px, py, 16, "#22D3EE", "#FFFFFF");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      ctx.restore();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div className="relative h-full w-full select-none overflow-hidden touch-none" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) jump(); }}>
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-pointer" />
      {phase === "ready" && (
        <GameStartOverlay slug="orbit-jump-pulse" title="ORBIT JUMP PULSE" tagline="Sprint around a spinning neon planet, leap crimson spikes, and snatch orbital stars!" controlHint="SPACE / Click / Tap to Jump" accent="linear-gradient(135deg, #A855F7, #22D3EE)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #A855F7, #22D3EE)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. STAR FIGHTER NOVA — Vertical Space Shooter                               */
/* -------------------------------------------------------------------------- */
export function StarFighterNova({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    px: W / 2,
    hp: 3,
    wave: 1,
    fireT: 0,
    spawnT: 0.4,
    score: 0,
    bullets: [] as { x: number; y: number; vy: number }[],
    enemies: [] as { x: number; y: number; vy: number; hp: number; r: number; kind: "drone" | "boss" }[],
    stars: Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 1 + Math.random() * 2 })),
    particles: [] as JuiceParticle[],
    rings: [] as Shockwave[],
    popups: [] as FloatingPopup[],
    shake: 0,
  });

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => {
    sim.current = { px: W / 2, hp: 3, wave: 1, fireT: 0, spawnT: 0.35, score: 0, bullets: [], enemies: [], stars: sim.current.stars, particles: [], rings: [], popups: [], shake: 0 };
    setScore(0); api.setScore(0); api.setExtraStat("3 HP");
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
      for (const st of s.stars) { st.y += (55 + st.s * 35) * dt; if (st.y > H) { st.y = 0; st.x = Math.random() * W; } }
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.fireT -= dt;
        if (s.fireT <= 0) {
          s.fireT = 0.14;
          s.bullets.push({ x: s.px - 14, y: H - 82, vy: -760 }, { x: s.px + 14, y: H - 82, vy: -760 });
        }
        s.spawnT -= dt;
        if (s.spawnT <= 0) {
          const isBoss = s.score > 0 && s.enemies.filter((e) => e.kind === "boss").length === 0 && Math.random() < 0.12;
          s.enemies.push({
            x: 70 + Math.random() * (W - 140),
            y: -36,
            vy: isBoss ? 52 : 115 + Math.min(130, s.score * 0.08),
            hp: isBoss ? 14 : 2,
            r: isBoss ? 40 : 22,
            kind: isBoss ? "boss" : "drone",
          });
          s.spawnT = Math.max(0.32, 0.86 - s.score * 0.0003);
        }
        for (const b of s.bullets) b.y += b.vy * dt;
        s.bullets = s.bullets.filter((b) => b.y > -20);
        for (const e of s.enemies) {
          e.y += e.vy * dt;
          if (e.y > H + 30) {
            e.hp = 0; s.hp -= 1; s.shake = 12; arcadeAudio.playCrash(); api.setExtraStat(`${Math.max(0, s.hp)} HP`);
            if (s.hp <= 0) { setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
          }
          for (const b of s.bullets) {
            if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < e.r + 6) {
              b.y = -999; e.hp -= 1; spawnBurst(s.particles, b.x, b.y, "#FDE047", 4, 110, 0);
              if (e.hp <= 0) {
                const pts = e.kind === "boss" ? 250 : 40; s.score += pts; arcadeAudio.playOrb(e.kind === "boss" ? 5 : 2);
                spawnRing(s.rings, e.x, e.y, e.kind === "boss" ? "#F43F5E" : "#A855F7", e.r * 2.2, 0.35);
                spawnBurst(s.particles, e.x, e.y, "#FB923C", 14, 210, 0);
                spawnPopup(s.popups, e.x, e.y, `+${pts}`, "#FDE047", e.kind === "boss" ? 1.3 : 1);
                api.setScore(s.score);
              }
            }
          }
        }
        s.enemies = s.enemies.filter((e) => e.hp > 0);
        s.shake = Math.max(0, s.shake - dt * 28);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#090B1F"); bg.addColorStop(1, "#1B1240");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.save();
      if (s.shake > 0) ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      for (const st of s.stars) { ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.fillRect(st.x, st.y, st.s, st.s * 2); }
      for (const b of s.bullets) { ctx.fillStyle = "#FDE047"; ctx.fillRect(b.x - 3, b.y - 12, 6, 20); }
      for (const e of s.enemies) {
        ctx.fillStyle = e.kind === "boss" ? "#9333EA" : "#F43F5E";
        ctx.strokeStyle = e.kind === "boss" ? "#F472B6" : "#FECDD3"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y + e.r); ctx.lineTo(e.x + e.r, e.y - e.r * 0.4); ctx.lineTo(e.x, e.y - e.r); ctx.lineTo(e.x - e.r, e.y - e.r * 0.4); ctx.closePath();
        ctx.fill(); ctx.stroke();
        drawGlossyBall(ctx, e.x, e.y, e.r * 0.35, "#FEF08A", "#FFFFFF");
      }
      // Hero starfighter
      ctx.fillStyle = "#38BDF8"; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s.px, H - 92); ctx.lineTo(s.px + 28, H - 46); ctx.lineTo(s.px, H - 56); ctx.lineTo(s.px - 28, H - 46); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#22D3EE"; ctx.beginPath(); ctx.moveTo(s.px - 8, H - 52); ctx.lineTo(s.px, H - 28 - Math.random() * 12); ctx.lineTo(s.px + 8, H - 52); ctx.closePath(); ctx.fill();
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
      onPointerMove={(e) => { if (phase === "playing") { const r = e.currentTarget.getBoundingClientRect(); sim.current.px = clamp(((e.clientX - r.left) / r.width) * W, 42, W - 42); } }}
      onPointerDown={(e) => { if (phase === "playing" && !(e.target as HTMLElement).closest("button")) { const r = e.currentTarget.getBoundingClientRect(); sim.current.px = clamp(((e.clientX - r.left) / r.width) * W, 42, W - 42); } }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-crosshair" />
      {phase === "ready" && (
        <GameStartOverlay slug="star-fighter-nova" title="STAR FIGHTER NOVA" tagline="Pilot your plasma fighter through alien drone waves and dreadnought bosses!" controlHint="Move Mouse / Drag to Aim & Auto-Fire" accent="linear-gradient(135deg, #0EA5E9, #F59E0B)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #0EA5E9, #F59E0B)" onRestart={start} />}
    </div>
  );
}
