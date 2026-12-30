"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { arcadeAudio } from "@/lib/audio";
import {
  clamp,
  drawBevelRect,
  drawGlossyBall,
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
/* 1. HEX MERGE PULSE — Cluster Jewel Hex Matcher                              */
/* -------------------------------------------------------------------------- */
export function HexMergePulse({ api }: { api: GameShellRenderProps }) {
  const ROWS = 6; const COLS = 7;
  const COLORS = ["#F59E0B", "#F43F5E", "#10B981", "#06B6D4", "#A855F7"];
  const [board, setBoard] = useState<number[][]>(() => Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => Math.floor(Math.random() * 4))));
  const [score, setScore] = useState(0);
  const [started, setStarted] = useState(false);

  const reset = useCallback(() => {
    setBoard(Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => Math.floor(Math.random() * 4))));
    setScore(0); api.setScore(0); api.setExtraStat("CHAIN x1");
  }, [api]);
  useEffect(() => { reset(); setStarted(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  const clickHex = (r0: number, c0: number) => {
    const val = board[r0][c0];
    const visited = new Set<string>([`${r0},${c0}`]);
    const queue: [number, number][] = [[r0, c0]];
    while (queue.length > 0) {
      const [r, c] = queue.pop()!;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr; const nc = c + dc; const k = `${nr},${nc}`;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !visited.has(k) && board[nr][nc] === val) {
          visited.add(k); queue.push([nr, nc]);
        }
      }
    }
    if (visited.size < 2) return;
    arcadeAudio.unlock();
    arcadeAudio.playLineClear(visited.size >= 4 ? 2 : 1);
    const next = board.map((row) => [...row]);
    visited.forEach((k) => { const [r, c] = k.split(",").map(Number); next[r][c] = -1; });
    next[r0][c0] = (val + 1) % COLORS.length;
    for (let c = 0; c < COLS; c++) {
      const col = [];
      for (let r = ROWS - 1; r >= 0; r--) if (next[r][c] !== -1) col.push(next[r][c]);
      while (col.length < ROWS) col.push(Math.floor(Math.random() * 4));
      for (let r = ROWS - 1; r >= 0; r--) next[r][c] = col[ROWS - 1 - r];
    }
    const pts = visited.size * visited.size * 15;
    const total = score + pts;
    setBoard(next); setScore(total); api.setScore(total); api.reportFinalScore(total); api.setExtraStat(`+${pts} FUSE`);
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2B1B0E] via-[#131124] to-[#0B0F1A] p-4 select-none">
      <div className="flex flex-col gap-1.5">
        {board.map((row, r) => (
          <div key={r} className={`flex gap-2 ${r % 2 === 1 ? "translate-x-5" : "-translate-x-2"}`}>
            {row.map((val, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => clickHex(r, c)}
                className="flex h-12 w-12 cursor-pointer items-center justify-center text-sm font-black text-slate-950 shadow-lg transition hover:scale-110 active:scale-95 sm:h-14 sm:w-14"
                style={{
                  clipPath: "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)",
                  background: `radial-gradient(circle at 35% 30%, #FFFFFFAA, ${COLORS[val]})`,
                }}
              >
                {val + 1}
              </button>
            ))}
          </div>
        ))}
      </div>
      {!started && (
        <GameStartOverlay slug="hex-merge-pulse" title="HEX MERGE PULSE" tagline="Tap any cluster of 2+ matching jewel hexes to fuse them upward into higher tiers!" controlHint="Click / Tap Matching Adjacent Hexes" accent="linear-gradient(135deg, #F59E0B, #F43F5E)" onStart={() => { arcadeAudio.unlock(); setStarted(true); }} />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. QUANTUM BRICK BREAKER — Glass Prism Multiball Shatterer                  */
/* -------------------------------------------------------------------------- */
export function QuantumBrickBreaker({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    px: W / 2, balls: [{ x: W / 2, y: H - 80, vx: 260, vy: -320 }],
    bricks: [] as { x: number; y: number; w: number; h: number; color: string; hp: number }[],
    score: 0, particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  const buildBricks = () => {
    const colors = ["#A855F7", "#06B6D4", "#EC4899", "#10B981", "#F59E0B"];
    const arr: typeof sim.current.bricks = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) arr.push({ x: 56 + c * 70, y: 58 + r * 30, w: 62, h: 22, color: colors[r], hp: 1 });
    return arr;
  };
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current = { px: W / 2, balls: [{ x: W / 2, y: H - 80, vx: 250, vy: -330 }], bricks: buildBricks(), score: 0, particles: [], rings: [], popups: [] }; setScore(0); api.setScore(0); api.setExtraStat("50 BRICKS"); }, [api]);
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
        for (const b of s.balls) {
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x < 12 || b.x > W - 12) { b.x = clamp(b.x, 12, W - 12); b.vx *= -1; arcadeAudio.playClick(); }
          if (b.y < 12) { b.y = 12; b.vy *= -1; arcadeAudio.playClick(); }
          if (b.vy > 0 && b.y > H - 56 && b.y < H - 30 && Math.abs(b.x - s.px) < 68) {
            b.y = H - 56; b.vy = -Math.abs(b.vy); b.vx = (b.x - s.px) * 5.2; arcadeAudio.playOrb(1);
          }
          for (const br of s.bricks) {
            if (br.hp <= 0) continue;
            if (b.x + 9 > br.x && b.x - 9 < br.x + br.w && b.y + 9 > br.y && b.y - 9 < br.y + br.h) {
              br.hp = 0; b.vy *= -1; s.score += 30; arcadeAudio.playOrb(2 + (s.score % 5));
              spawnBurst(s.particles, br.x + br.w / 2, br.y + br.h / 2, br.color, 10, 170, 220, "square");
              if (s.balls.length < 3 && Math.random() < 0.14) s.balls.push({ x: br.x + br.w / 2, y: br.y + br.h, vx: (Math.random() - 0.5) * 420, vy: 280 });
              api.setScore(s.score); break;
            }
          }
        }
        s.balls = s.balls.filter((b) => b.y < H + 30);
        const rem = s.bricks.filter((x) => x.hp > 0).length;
        api.setExtraStat(`${rem} BRICKS`);
        if (rem === 0) { s.bricks = buildBricks(); s.score += 250; arcadeAudio.playWin(); spawnPopup(s.popups, W / 2, H / 2, "WAVE CLEAR +250!", "#FDE047", 1.3); }
        if (s.balls.length === 0) { arcadeAudio.playCrash(); setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#190E30"); bg.addColorStop(1, "#090C18");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (const br of s.bricks) if (br.hp > 0) drawBevelRect(ctx, br.x, br.y, br.w, br.h, 6, br.color);
      drawBevelRect(ctx, s.px - 62, H - 46, 124, 16, 8, "#38BDF8");
      for (const b of s.balls) drawGlossyBall(ctx, b.x, b.y, 10, "#22D3EE", "#FFFFFF");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); sim.current.px = clamp(((e.clientX - r.left) / r.width) * W, 64, W - 64); }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-none" />
      {phase === "ready" && (
        <GameStartOverlay slug="quantum-brick-breaker" title="QUANTUM BRICK BREAKER" tagline="Shatter glowing prism brick walls and trigger explosive multiball chaos!" controlHint="Move Mouse / Drag Paddle" accent="linear-gradient(135deg, #A855F7, #06B6D4)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #A855F7, #06B6D4)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. JUICY FRUIT MERGE — Suika Physics Drop Game                              */
/* -------------------------------------------------------------------------- */
const FRUITS = [
  { r: 16, col: "#EF4444", hi: "#FECACA", name: "Cherry" },
  { r: 22, col: "#F97316", hi: "#FFEDD5", name: "Orange" },
  { r: 29, col: "#EAB308", hi: "#FEF08A", name: "Lemon" },
  { r: 36, col: "#EC4899", hi: "#FBCFE8", name: "Peach" },
  { r: 44, col: "#22C55E", hi: "#BBF7D0", name: "Apple" },
  { r: 54, col: "#15803D", hi: "#86EFAC", name: "Melon" },
  { r: 64, col: "#7C3AED", hi: "#DDD6FE", name: "Berry" },
];
export function JuicyFruitMerge({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const sim = useRef({
    aimX: W / 2, nextTier: 0, dropCd: 0, score: 0,
    orbs: [] as { id: number; x: number; y: number; vx: number; vy: number; tier: number; dead?: boolean }[],
    nextId: 1, particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });
  const JAR_L = 210; const JAR_R = 590; const JAR_B = 468;

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current = { aimX: W / 2, nextTier: 0, dropCd: 0, score: 0, orbs: [], nextId: 1, particles: [], rings: [], popups: [] }; setScore(0); api.setScore(0); api.setExtraStat("DROP"); }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  const drop = () => {
    if (phaseRef.current !== "playing" || pausedRef.current || sim.current.dropCd > 0) return;
    const s = sim.current;
    const f = FRUITS[s.nextTier];
    s.orbs.push({ id: s.nextId++, x: clamp(s.aimX, JAR_L + f.r + 4, JAR_R - f.r - 4), y: 68, vx: 0, vy: 40, tier: s.nextTier });
    s.nextTier = Math.floor(Math.random() * 3); s.dropCd = 0.38; arcadeAudio.playClick();
  };

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing") {
        s.dropCd = Math.max(0, s.dropCd - dt);
        for (const o of s.orbs) {
          o.vy += 880 * dt; o.x += o.vx * dt; o.y += o.vy * dt;
          const r = FRUITS[o.tier].r;
          if (o.x < JAR_L + r) { o.x = JAR_L + r; o.vx *= -0.45; }
          if (o.x > JAR_R - r) { o.x = JAR_R - r; o.vx *= -0.45; }
          if (o.y > JAR_B - r) { o.y = JAR_B - r; o.vy *= -0.35; o.vx *= 0.92; }
        }
        // Pairwise collision + merge
        for (let i = 0; i < s.orbs.length; i++) {
          const a = s.orbs[i]; if (a.dead) continue;
          for (let j = i + 1; j < s.orbs.length; j++) {
            const b = s.orbs[j]; if (b.dead) continue;
            const ra = FRUITS[a.tier].r; const rb = FRUITS[b.tier].r;
            const dx = b.x - a.x; const dy = b.y - a.y; const d = Math.hypot(dx, dy) || 0.01;
            const minD = ra + rb;
            if (d < minD) {
              if (a.tier === b.tier && a.tier < FRUITS.length - 1) {
                a.dead = true; b.dead = true;
                const nt = a.tier + 1; const mx = (a.x + b.x) / 2; const my = (a.y + b.y) / 2;
                s.orbs.push({ id: s.nextId++, x: mx, y: my, vx: 0, vy: -90, tier: nt });
                const pts = (nt + 1) * 40; s.score += pts; arcadeAudio.playOrb(nt + 1);
                spawnRing(s.rings, mx, my, FRUITS[nt].col, FRUITS[nt].r * 1.9, 0.35);
                spawnBurst(s.particles, mx, my, FRUITS[nt].col, 14, 180, 260);
                spawnPopup(s.popups, mx, my - 10, `${FRUITS[nt].name}! +${pts}`, "#FEF08A");
                api.setScore(s.score);
              } else {
                const overlap = (minD - d) * 0.5;
                const nx = dx / d; const ny = dy / d;
                a.x -= nx * overlap; a.y -= ny * overlap; b.x += nx * overlap; b.y += ny * overlap;
                const dv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
                if (dv < 0) { const imp = dv * 0.65; a.vx += nx * imp; a.vy += ny * imp; b.vx -= nx * imp; b.vy -= ny * imp; }
              }
            }
          }
        }
        s.orbs = s.orbs.filter((o) => !o.dead);
        if (s.orbs.some((o) => o.y < 108 && Math.abs(o.vy) < 25)) {
          setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover");
        }
      }

      // Cheerful sunny pastel background
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#FEF3C7"); bg.addColorStop(1, "#FBCFE8");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // Translucent glass jar
      ctx.fillStyle = "rgba(255,255,255,0.52)"; ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(JAR_L, 96, JAR_R - JAR_L, JAR_B - 96, 20); ctx.fill(); ctx.stroke();
      // Aim fruit preview
      if (phaseRef.current === "playing") {
        const nf = FRUITS[s.nextTier];
        ctx.strokeStyle = "rgba(236,72,153,0.35)"; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s.aimX, 68); ctx.lineTo(s.aimX, JAR_B); ctx.stroke(); ctx.setLineDash([]);
        drawGlossyBall(ctx, clamp(s.aimX, JAR_L + nf.r + 4, JAR_R - nf.r - 4), 68, nf.r, nf.col, nf.hi);
      }
      for (const o of s.orbs) {
        const f = FRUITS[o.tier];
        drawGlossyBall(ctx, o.x, o.y, f.r, f.col, f.hi);
        // Cute smiling eyes!
        ctx.fillStyle = "#1F2937";
        ctx.beginPath(); ctx.arc(o.x - f.r * 0.25, o.y - f.r * 0.08, Math.max(2, f.r * 0.09), 0, Math.PI * 2);
        ctx.arc(o.x + f.r * 0.25, o.y - f.r * 0.08, Math.max(2, f.r * 0.09), 0, Math.PI * 2); ctx.fill();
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
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); sim.current.aimX = clamp(((e.clientX - r.left) / r.width) * W, JAR_L + 22, JAR_R - 22); }}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) { const r = e.currentTarget.getBoundingClientRect(); sim.current.aimX = clamp(((e.clientX - r.left) / r.width) * W, JAR_L + 22, JAR_R - 22); drop(); } }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-pointer" />
      {phase === "ready" && (
        <GameStartOverlay slug="juicy-fruit-merge" title="JUICY FRUIT MERGE" tagline="Drop adorable glossy fruits into the jar and merge matching pairs all the way to Giant Melon!" controlHint="Move Mouse to Aim · Click / Tap to Drop" accent="linear-gradient(135deg, #EC4899, #F59E0B)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} title="Jar Overflow!" accent="linear-gradient(135deg, #EC4899, #F59E0B)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. BUBBLE POP STORM — Aim-and-Shoot Cluster Popper                          */
/* -------------------------------------------------------------------------- */
export function BubblePopStorm({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [score, setScore] = useState(0);
  const phaseRef = useRef(phase);
  const pausedRef = useRef(api.paused);
  const BCOLS = ["#EF4444", "#3B82F6", "#10B981", "#FACC15", "#A855F7"];
  const R = 20;
  const sim = useRef({
    aim: -Math.PI / 2, curColor: 0, nextColor: 1, shot: null as null | { x: number; y: number; vx: number; vy: number; col: number },
    bubbles: [] as { x: number; y: number; col: number }[], score: 0,
    particles: [] as JuiceParticle[], rings: [] as Shockwave[], popups: [] as FloatingPopup[],
  });

  const fillRows = () => {
    const arr: { x: number; y: number; col: number }[] = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) arr.push({ x: 148 + c * 42 + (r % 2 === 1 ? 21 : 0), y: 54 + r * 36, col: Math.floor(Math.random() * BCOLS.length) });
    return arr;
  };
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { pausedRef.current = api.paused; }, [api.paused]);
  const reset = useCallback(() => { sim.current = { aim: -Math.PI / 2, curColor: 0, nextColor: 1, shot: null, bubbles: fillRows(), score: 0, particles: [], rings: [], popups: [] }; setScore(0); api.setScore(0); api.setExtraStat("POP!"); }, [api]);
  const start = useCallback(() => { arcadeAudio.unlock(); arcadeAudio.playBoost(); reset(); setPhase("playing"); }, [reset]);
  useEffect(() => { reset(); setPhase("ready"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  const fire = () => {
    if (phaseRef.current !== "playing" || pausedRef.current || sim.current.shot) return;
    const s = sim.current;
    s.shot = { x: W / 2, y: H - 46, vx: Math.cos(s.aim) * 620, vy: Math.sin(s.aim) * 620, col: s.curColor };
    s.curColor = s.nextColor; s.nextColor = Math.floor(Math.random() * BCOLS.length); arcadeAudio.playJump();
  };

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0; let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.03, (now - last) / 1000); last = now;
      const s = sim.current;
      if (!pausedRef.current && phaseRef.current === "playing" && s.shot) {
        s.shot.x += s.shot.vx * dt; s.shot.y += s.shot.vy * dt;
        if (s.shot.x < 110 || s.shot.x > W - 110) { s.shot.x = clamp(s.shot.x, 110, W - 110); s.shot.vx *= -1; }
        let hit = s.shot.y < 52;
        if (!hit) for (const b of s.bubbles) if (Math.hypot(s.shot.x - b.x, s.shot.y - b.y) < R * 1.9) { hit = true; break; }
        if (hit) {
          const nb = { x: s.shot.x, y: Math.max(52, s.shot.y), col: s.shot.col };
          s.bubbles.push(nb); s.shot = null;
          // BFS match
          const cluster = new Set<number>([s.bubbles.length - 1]);
          const q = [s.bubbles.length - 1];
          while (q.length > 0) {
            const idx = q.pop()!;
            for (let i = 0; i < s.bubbles.length; i++) {
              if (!cluster.has(i) && s.bubbles[i].col === nb.col && Math.hypot(s.bubbles[i].x - s.bubbles[idx].x, s.bubbles[i].y - s.bubbles[idx].y) < R * 2.5) {
                cluster.add(i); q.push(i);
              }
            }
          }
          if (cluster.size >= 3) {
            const pts = cluster.size * 35; s.score += pts; arcadeAudio.playLineClear(2);
            s.bubbles = s.bubbles.filter((b, i) => {
              if (cluster.has(i)) { spawnBurst(s.particles, b.x, b.y, BCOLS[b.col], 8, 150, 140); return false; }
              return true;
            });
            spawnPopup(s.popups, nb.x, nb.y, `POP x${cluster.size}!`, "#FEF08A");
            api.setScore(s.score);
          } else arcadeAudio.playClick();
          if (s.bubbles.length === 0) { s.bubbles = fillRows(); s.score += 300; arcadeAudio.playWin(); }
          if (s.bubbles.some((b) => b.y > H - 90)) { setScore(s.score); api.reportFinalScore(s.score); setPhase("gameover"); }
        }
      }

      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1E1B4B"); bg.addColorStop(1, "#312E81");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(15,23,42,0.45)"; ctx.fillRect(92, 0, W - 184, H);
      for (const b of s.bubbles) drawGlossyBall(ctx, b.x, b.y, R - 1, BCOLS[b.col], "#FFFFFF");
      // Dotted aim laser
      ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.setLineDash([8, 8]); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W / 2, H - 46); ctx.lineTo(W / 2 + Math.cos(s.aim) * 260, H - 46 + Math.sin(s.aim) * 260); ctx.stroke(); ctx.setLineDash([]);
      if (s.shot) drawGlossyBall(ctx, s.shot.x, s.shot.y, R - 1, BCOLS[s.shot.col], "#FFFFFF");
      drawGlossyBall(ctx, W / 2, H - 46, 22, BCOLS[s.curColor], "#FFFFFF");
      drawGlossyBall(ctx, W / 2 + 56, H - 36, 13, BCOLS[s.nextColor], "#FFFFFF");
      updateAndDrawJuice(ctx, dt, s.particles, s.rings, s.popups);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const mx = ((e.clientX - r.left) / r.width) * W; const my = ((e.clientY - r.top) / r.height) * H; sim.current.aim = clamp(Math.atan2(my - (H - 46), mx - W / 2), -Math.PI + 0.25, -0.25); }}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) fire(); }}
    >
      <canvas ref={canvasRef} width={W} height={H} className="block h-full w-full object-contain cursor-crosshair" />
      {phase === "ready" && (
        <GameStartOverlay slug="bubble-pop-storm" title="BUBBLE POP STORM" tagline="Aim colorful clusters of glossy bubbles to pop cascading chains and clear the starry sky!" controlHint="Move Mouse to Aim · Click / Tap to Shoot" accent="linear-gradient(135deg, #EC4899, #3B82F6)" onStart={start} />
      )}
      {phase === "gameover" && <GameOverOverlay score={score} bestScore={api.bestScore} accent="linear-gradient(135deg, #EC4899, #3B82F6)" onRestart={start} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. PRISM 2048 SLIDE — Glossy Animated 2048                                  */
/* -------------------------------------------------------------------------- */
const TILE_COLORS: Record<number, string> = {
  2: "#334155", 4: "#475569", 8: "#0891B2", 16: "#2563EB", 32: "#7C3AED",
  64: "#DB2777", 128: "#EA580C", 256: "#D97706", 512: "#16A34A", 1024: "#0D9488", 2048: "#FACC15",
};
function addRandomTile(grid: number[][]): number[][] {
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) empty.push([r, c]);
  if (empty.length === 0) return grid;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = grid.map((row) => [...row]);
  next[r][c] = Math.random() < 0.85 ? 2 : 4;
  return next;
}
export function Prism2048Slide({ api }: { api: GameShellRenderProps }) {
  const [grid, setGrid] = useState<number[][]>(() => addRandomTile(addRandomTile(Array.from({ length: 4 }, () => [0, 0, 0, 0]))));
  const [score, setScore] = useState(0);
  const [started, setStarted] = useState(false);

  const reset = useCallback(() => {
    setGrid(addRandomTile(addRandomTile(Array.from({ length: 4 }, () => [0, 0, 0, 0]))));
    setScore(0); api.setScore(0); api.setExtraStat("TARGET 2048");
  }, [api]);
  useEffect(() => { reset(); setStarted(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [api.restartKey]);

  const slide = useCallback((dir: "L" | "R" | "U" | "D") => {
    setGrid((prev) => {
      let gained = 0;
      const g = prev.map((r) => [...r]);
      const compress = (line: number[]) => {
        const nz = line.filter((v) => v !== 0);
        const out: number[] = [];
        for (let i = 0; i < nz.length; i++) {
          if (i + 1 < nz.length && nz[i] === nz[i + 1]) { out.push(nz[i] * 2); gained += nz[i] * 2; i++; }
          else out.push(nz[i]);
        }
        while (out.length < 4) out.push(0);
        return out;
      };
      for (let i = 0; i < 4; i++) {
        if (dir === "L") g[i] = compress(g[i]);
        if (dir === "R") g[i] = compress([...g[i]].reverse()).reverse();
        if (dir === "U") { const col = compress([g[0][i], g[1][i], g[2][i], g[3][i]]); for (let r = 0; r < 4; r++) g[r][i] = col[r]; }
        if (dir === "D") { const col = compress([g[3][i], g[2][i], g[1][i], g[0][i]]).reverse(); for (let r = 0; r < 4; r++) g[r][i] = col[r]; }
      }
      if (JSON.stringify(g) === JSON.stringify(prev)) return prev;
      arcadeAudio.unlock();
      if (gained > 0) { arcadeAudio.playOrb(2); setScore((s) => { const n = s + gained; api.setScore(n); api.reportFinalScore(n); return n; }); }
      else arcadeAudio.playClick();
      return addRandomTile(g);
    });
  }, [api]);

  useEffect(() => {
    const dn = (e: KeyboardEvent) => {
      if (!started) return;
      if (e.code === "ArrowLeft" || e.code === "KeyA") { e.preventDefault(); slide("L"); }
      if (e.code === "ArrowRight" || e.code === "KeyD") { e.preventDefault(); slide("R"); }
      if (e.code === "ArrowUp" || e.code === "KeyW") { e.preventDefault(); slide("U"); }
      if (e.code === "ArrowDown" || e.code === "KeyS") { e.preventDefault(); slide("D"); }
    };
    window.addEventListener("keydown", dn); return () => window.removeEventListener("keydown", dn);
  }, [slide, started]);

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#0F172A] via-[#171530] to-[#0B0D14] p-4 select-none">
      <div className="grid grid-cols-4 gap-2.5 rounded-2xl border border-white/10 bg-[#0B0F1E]/90 p-3 shadow-2xl">
        {grid.flat().map((v, idx) => (
          <div
            key={idx}
            className="flex h-16 w-16 items-center justify-center rounded-xl text-xl font-black transition-all duration-150 sm:h-20 sm:w-20 sm:text-2xl"
            style={{
              backgroundColor: v ? TILE_COLORS[v] || "#FACC15" : "#1B2238",
              color: v === 2048 ? "#0F172A" : "#FFFFFF",
              boxShadow: v ? `0 0 18px ${TILE_COLORS[v] || "#FACC15"}55` : "none",
            }}
          >
            {v > 0 ? v : ""}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        {(["L", "U", "D", "R"] as const).map((d) => (
          <button key={d} type="button" onClick={() => slide(d)} className="rounded-lg border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-bold text-white hover:bg-white/20">{d === "L" ? "←" : d === "R" ? "→" : d === "U" ? "↑" : "↓"}</button>
        ))}
        <button type="button" onClick={reset} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-cyan-300"><RotateCcw className="h-3.5 w-3.5" />Reset</button>
      </div>
      {!started && (
        <GameStartOverlay slug="prism-2048-slide" title="PRISM 2048 SLIDE" tagline="Slide luminous glass tiles together to fuse powers of 2 all the way to the golden 2048 prism!" controlHint="Arrow Keys / WASD or On-Screen Arrows" accent="linear-gradient(135deg, #7C3AED, #06B6D4)" onStart={() => { arcadeAudio.unlock(); setStarted(true); }} />
      )}
    </div>
  );
}
