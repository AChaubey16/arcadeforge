"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Lock, Play, RotateCcw, Shield, Sparkles, Tv, Zap } from "lucide-react";
import { arcadeAudio } from "@/lib/audio";
import { showInterstitialAd, showRewardedAd } from "@/lib/h5ads";
import { getNeonDriftSave, setNeonDriftSave, type NeonDriftSave } from "@/lib/storage";
import type { GameShellRenderProps } from "../GameShell";

interface CarSkin {
  id: string;
  name: string;
  cost: number;
  body: string;
  trim: string;
  wing: string;
  skidA: string;
  skidB: string;
  spark: string;
}

const CAR_SKINS: CarSkin[] = [
  {
    id: "apex-cyber",
    name: "Apex Cyber",
    cost: 0,
    body: "#6366F1",
    trim: "#22D3EE",
    wing: "#F43F5E",
    skidA: "#06B6D4",
    skidB: "#F43F5E",
    spark: "#FBBF24",
  },
  {
    id: "solaris-gt",
    name: "Solaris GT",
    cost: 40,
    body: "#F97316",
    trim: "#FDE047",
    wing: "#DC2626",
    skidA: "#F59E0B",
    skidB: "#EF4444",
    spark: "#FEF08A",
  },
  {
    id: "phantom-zero",
    name: "Phantom Zero",
    cost: 90,
    body: "#10B981",
    trim: "#ECFEFF",
    wing: "#0EA5E9",
    skidA: "#34D399",
    skidB: "#22D3EE",
    spark: "#A7F3D0",
  },
  {
    id: "void-hyper",
    name: "Void Hyper",
    cost: 160,
    body: "#EC4899",
    trim: "#FDE047",
    wing: "#8B5CF6",
    skidA: "#F472B6",
    skidB: "#A855F7",
    spark: "#FDE047",
  },
];

type SegmentKind = "right" | "left" | "diag";

interface TrackSegment {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
  kind: SegmentKind;
  hasBoost?: boolean;
  boostT?: number;
  boostUsed?: boolean;
}

interface Orb {
  x: number;
  y: number;
  collected: boolean;
  phase: number;
}

interface SkidPoint {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  skinA: string;
  skinB: string;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface CityBuilding {
  x: number;
  w: number;
  h: number;
  layer: 0 | 1;
  windows: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerpColor(hexA: string, hexB: string, t: number): string {
  const c = clamp(t, 0, 1);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, c));
  const g = Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, c));
  const bl = Math.round(lerp(a & 255, b & 255, c));
  return `rgb(${r},${g},${bl})`;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): { dist: number; cx: number; cy: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) {
    return { dist: Math.hypot(px - x1, py - y1), cx: x1, cy: y1, t: 0 };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), cx, cy, t };
}

export function NeonDriftSkyline({ api }: { api: GameShellRenderProps }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number | null>(null);

  const [save, setSave] = useState<NeonDriftSave>({
    orbs: 0,
    unlockedSkins: ["apex-cyber"],
    selectedSkin: "apex-cyber",
    bestDriftCombo: 0,
    totalRuns: 0,
  });
  const [phase, setPhase] = useState<"ready" | "playing" | "gameover">("ready");
  const [runScore, setRunScore] = useState(0);
  const [runOrbs, setRunOrbs] = useState(0);
  const [showGarage, setShowGarage] = useState(false);
  const [reviveUsed, setReviveUsed] = useState(false);
  const [doubledUsed, setDoubledUsed] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);

  const activeSkinRef = useRef<CarSkin>(CAR_SKINS[0]);
  const phaseRef = useRef<"ready" | "playing" | "gameover">("ready");
  const pausedRef = useRef(api.paused);
  const holdingRef = useRef(false);
  const runCountSinceAdRef = useRef(0);

  // Sync props to refs
  useEffect(() => {
    pausedRef.current = api.paused;
    if (api.paused) {
      arcadeAudio.setDriftSound(0);
      arcadeAudio.stopSynthBass();
    } else if (phaseRef.current === "playing") {
      arcadeAudio.startSynthBass(124);
    }
  }, [api.paused]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Load saved orbs & skins
  useEffect(() => {
    const loaded = getNeonDriftSave();
    setSave(loaded);
    const found = CAR_SKINS.find((s) => s.id === loaded.selectedSkin) || CAR_SKINS[0];
    activeSkinRef.current = found;
    api.setExtraStat(`${loaded.orbs} ORBS`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mutable simulation state inside ref for zero-re-render 60fps loop
  const simRef = useRef<{
    x: number;
    y: number;
    z: number;
    vz: number;
    velAngle: number;
    yawAngle: number;
    speed: number;
    baseSpeed: number;
    score: number;
    distance: number;
    runOrbs: number;
    combo: number;
    comboTimer: number;
    boostTimer: number;
    shieldTimer: number;
    shake: number;
    lastSegId: number;
    skyProgress: number;
    falling: boolean;
    camX: number;
    camY: number;
    zoom: number;
    prevHolding: boolean;
    segments: TrackSegment[];
    nextSegId: number;
    orbs: Orb[];
    skids: SkidPoint[];
    particles: Particle[];
    popups: FloatingText[];
    city: CityBuilding[];
    stars: { x: number; y: number; r: number; tw: number }[];
    time: number;
  }>({
    x: 0,
    y: 0,
    z: 0,
    vz: 0,
    velAngle: 0,
    yawAngle: 0,
    speed: 205,
    baseSpeed: 205,
    score: 0,
    distance: 0,
    runOrbs: 0,
    combo: 1,
    comboTimer: 0,
    boostTimer: 0,
    shieldTimer: 0,
    shake: 0,
    lastSegId: 0,
    skyProgress: 0,
    falling: false,
    camX: 0,
    camY: 0,
    zoom: 1,
    prevHolding: false,
    segments: [],
    nextSegId: 1,
    orbs: [],
    skids: [],
    particles: [],
    popups: [],
    city: [],
    stars: [],
    time: 0,
  });

  const appendSegment = useCallback((isInitial = false) => {
    const sim = simRef.current;
    const prev = sim.segments[sim.segments.length - 1];
    const startX = prev ? prev.x2 : 0;
    const startY = prev ? prev.y2 : 0;
    const prevKind: SegmentKind | null = prev ? prev.kind : null;

    let kind: SegmentKind;
    if (isInitial) {
      kind = "right";
    } else if (prevKind === "right") {
      kind = Math.random() < 0.72 ? "left" : "diag";
    } else if (prevKind === "left") {
      kind = Math.random() < 0.72 ? "right" : "diag";
    } else {
      kind = Math.random() < 0.5 ? "right" : "left";
    }

    const segIndex = sim.nextSegId;
    const len = isInitial
      ? 310
      : kind === "diag"
      ? 230 + Math.random() * 140
      : 195 + Math.random() * 175;

    const halfWidth = segIndex < 5 ? 50 : Math.max(38, 46 - Math.min(8, Math.floor(segIndex / 25)));
    let x2 = startX;
    let y2 = startY;
    if (kind === "right") x2 += len;
    else if (kind === "left") y2 += len;
    else {
      const diagLen = len * 0.72;
      x2 += diagLen;
      y2 += diagLen;
    }

    const hasBoost = !isInitial && segIndex > 2 && segIndex % 6 === 0;
    const seg: TrackSegment = {
      id: segIndex,
      x1: startX,
      y1: startY,
      x2,
      y2,
      halfWidth,
      kind,
      hasBoost,
      boostT: 0.45,
      boostUsed: false,
    };
    sim.segments.push(seg);
    sim.nextSegId++;

    // Spawn 1-3 floating energy orbs along the segment
    if (!isInitial) {
      const orbCount = Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < orbCount; i++) {
        const t = orbCount === 1 ? 0.58 : 0.34 + i * 0.38;
        const lateral = (Math.random() - 0.5) * 14;
        const nx = kind === "right" ? 0 : kind === "left" ? 1 : -0.7;
        const ny = kind === "right" ? 1 : kind === "left" ? 0 : 0.7;
        sim.orbs.push({
          x: lerp(startX, x2, t) + nx * lateral,
          y: lerp(startY, y2, t) + ny * lateral,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }, []);

  const resetWorld = useCallback(() => {
    const sim = simRef.current;
    sim.x = 65;
    sim.y = 0;
    sim.z = 0;
    sim.vz = 0;
    sim.velAngle = 0;
    sim.yawAngle = 0;
    sim.baseSpeed = 205;
    sim.speed = 205;
    sim.score = 0;
    sim.distance = 0;
    sim.runOrbs = 0;
    sim.combo = 1;
    sim.comboTimer = 0;
    sim.boostTimer = 0;
    sim.shieldTimer = 1.1;
    sim.shake = 0;
    sim.lastSegId = 1;
    sim.skyProgress = 0;
    sim.falling = false;
    sim.camX = 65;
    sim.camY = 0;
    sim.zoom = 1;
    sim.prevHolding = false;
    sim.segments = [];
    sim.nextSegId = 1;
    sim.orbs = [];
    sim.skids = [];
    sim.particles = [];
    sim.popups = [];
    holdingRef.current = false;

    if (sim.city.length === 0) {
      for (let i = 0; i < 34; i++) {
        sim.city.push({
          x: (i / 34) * 1.15 - 0.08,
          w: 0.025 + Math.random() * 0.04,
          h: 0.08 + Math.random() * 0.19,
          layer: i % 2 === 0 ? 0 : 1,
          windows: Math.floor(2 + Math.random() * 4),
        });
      }
      for (let i = 0; i < 55; i++) {
        sim.stars.push({
          x: Math.random(),
          y: Math.random() * 0.56,
          r: 0.7 + Math.random() * 1.8,
          tw: Math.random() * Math.PI * 2,
        });
      }
    }

    appendSegment(true);
    for (let i = 0; i < 16; i++) appendSegment(false);
    api.setScore(0);
    setRunScore(0);
    setRunOrbs(0);
    setIsNewBest(false);
    setReviveUsed(false);
    setDoubledUsed(false);
  }, [appendSegment, api]);

  useEffect(() => {
    resetWorld();
    setPhase("ready");
    phaseRef.current = "ready";
    arcadeAudio.setDriftSound(0);
    arcadeAudio.stopSynthBass();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api.restartKey]);

  const startGame = useCallback(() => {
    arcadeAudio.unlock();
    arcadeAudio.playBoost();
    setShowGarage(false);
    setPhase("playing");
    phaseRef.current = "playing";
    api.setPaused(false);
    holdingRef.current = false;
    arcadeAudio.startSynthBass(124);
  }, [api]);

  const handleRestartWithAd = useCallback(() => {
    runCountSinceAdRef.current += 1;
    const doReset = () => {
      resetWorld();
      startGame();
    };
    if (runCountSinceAdRef.current % 3 === 0) {
      showInterstitialAd("neon_drift_restart", {
        beforeAd: () => {
          arcadeAudio.setDriftSound(0);
          arcadeAudio.stopSynthBass();
        },
        afterAd: doReset,
      });
    } else {
      doReset();
    }
  }, [resetWorld, startGame]);

  const handleRevive = useCallback(() => {
    showRewardedAd("neon_drift_revive", "Revive on Sky-Bridge", {
      beforeAd: () => {
        arcadeAudio.setDriftSound(0);
        arcadeAudio.stopSynthBass();
      },
      onRewarded: () => {
        const sim = simRef.current;
        // Find safe center point of current or next segment
        const target = sim.segments.find((s) => s.id === sim.lastSegId) || sim.segments[0];
        if (target) {
          sim.x = lerp(target.x1, target.x2, 0.38);
          sim.y = lerp(target.y1, target.y2, 0.38);
          sim.velAngle = target.kind === "right" ? 0 : target.kind === "left" ? Math.PI / 2 : Math.PI / 4;
          sim.yawAngle = sim.velAngle;
        }
        sim.z = 0;
        sim.vz = 0;
        sim.falling = false;
        sim.shieldTimer = 2.0;
        sim.shake = 6;
        holdingRef.current = false;
        setReviveUsed(true);
        setPhase("playing");
        phaseRef.current = "playing";
        api.setPaused(false);
        arcadeAudio.startSynthBass(124);
        arcadeAudio.playBoost();
      },
    });
  }, [api]);

  const handleDoubleScore = useCallback(() => {
    showRewardedAd("neon_drift_2x", "Double Run Score & Orbs", {
      onRewarded: () => {
        const doubled = runScore * 2;
        const bonusOrbs = runOrbs;
        setRunScore(doubled);
        setRunOrbs(runOrbs + bonusOrbs);
        setDoubledUsed(true);
        api.setScore(doubled);
        api.reportFinalScore(doubled);
        setSave((prev) => {
          const updated: NeonDriftSave = { ...prev, orbs: prev.orbs + bonusOrbs };
          setNeonDriftSave(updated);
          api.setExtraStat(`${updated.orbs} ORBS`);
          return updated;
        });
        arcadeAudio.playWin();
      },
    });
  }, [runScore, runOrbs, api]);

  const handleSelectOrBuySkin = useCallback(
    (skin: CarSkin) => {
      arcadeAudio.unlock();
      if (save.unlockedSkins.includes(skin.id)) {
        arcadeAudio.playClick();
        const updated: NeonDriftSave = { ...save, selectedSkin: skin.id };
        setSave(updated);
        setNeonDriftSave(updated);
        activeSkinRef.current = skin;
        return;
      }
      if (save.orbs >= skin.cost) {
        arcadeAudio.playWin();
        const updated: NeonDriftSave = {
          ...save,
          orbs: save.orbs - skin.cost,
          unlockedSkins: [...save.unlockedSkins, skin.id],
          selectedSkin: skin.id,
        };
        setSave(updated);
        setNeonDriftSave(updated);
        activeSkinRef.current = skin;
        api.setExtraStat(`${updated.orbs} ORBS`);
      }
    },
    [save, api]
  );

  // Keyboard & pointer input handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space" || e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        arcadeAudio.unlock();
        if (phaseRef.current === "ready" && !showGarage) {
          startGame();
          holdingRef.current = true;
          return;
        }
        holdingRef.current = true;
      } else if (e.code === "KeyR" && phaseRef.current === "gameover") {
        e.preventDefault();
        handleRestartWithAd();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowRight" || e.code === "KeyD") {
        holdingRef.current = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [startGame, handleRestartWithAd, showGarage]);

  // Cleanup audio loops on unmount
  useEffect(() => {
    return () => {
      arcadeAudio.stopDriftLoop();
      arcadeAudio.stopSynthBass();
    };
  }, []);

  // Main 60fps simulation & renderer loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let lastTime = performance.now();
    let hudSyncTimer = 0;

    const triggerGameOver = () => {
      const sim = simRef.current;
      phaseRef.current = "gameover";
      setPhase("gameover");
      arcadeAudio.setDriftSound(0);
      arcadeAudio.stopSynthBass();
      arcadeAudio.playCrash();

      const finalScore = Math.floor(sim.score);
      const earnedOrbs = sim.runOrbs;
      setRunScore(finalScore);
      setRunOrbs(earnedOrbs);
      api.setScore(finalScore);
      setIsNewBest(finalScore > api.bestScore);
      api.reportFinalScore(finalScore);

      setSave((prev) => {
        const updated: NeonDriftSave = {
          ...prev,
          orbs: prev.orbs + earnedOrbs,
          bestDriftCombo: Math.max(prev.bestDriftCombo, sim.combo),
          totalRuns: prev.totalRuns + 1,
        };
        setNeonDriftSave(updated);
        api.setExtraStat(`${updated.orbs} ORBS`);
        return updated;
      });
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      // Responsive DPR resize
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const sim = simRef.current;
      const skin = activeSkinRef.current;

      if (!pausedRef.current) {
        sim.time += dt;

        if (phaseRef.current === "playing") {
          if (!sim.falling) {
            // Escalate speed gradually
            sim.baseSpeed = Math.min(340, 205 + sim.distance * 0.024);
            if (sim.boostTimer > 0) {
              sim.boostTimer = Math.max(0, sim.boostTimer - dt);
              sim.speed = sim.baseSpeed * 1.38;
              sim.zoom = lerp(sim.zoom, 0.91, dt * 6);
            } else {
              sim.speed = lerp(sim.speed, sim.baseSpeed, dt * 4);
              sim.zoom = lerp(sim.zoom, holdingRef.current ? 1.035 : 1.0, dt * 5);
            }
            if (sim.shieldTimer > 0) sim.shieldTimer = Math.max(0, sim.shieldTimer - dt);

            // Drift steering: HOLD => +X (0 rad), RELEASE => +Y (pi/2 rad)
            const targetAngle = holdingRef.current ? 0 : Math.PI / 2;
            const turnRate = 5.4;
            const angleDiff = targetAngle - sim.velAngle;
            sim.velAngle += angleDiff * Math.min(1, turnRate * dt);

            // Stylized drift yaw overshoot for visual juice
            const targetYaw = targetAngle + clamp(angleDiff * 0.55, -0.45, 0.45);
            sim.yawAngle += (targetYaw - sim.yawAngle) * Math.min(1, 9.2 * dt);

            // Drift switch combo impulse
            if (holdingRef.current !== sim.prevHolding) {
              sim.prevHolding = holdingRef.current;
              sim.shake = Math.max(sim.shake, 2.2);
            }

            // Advance position
            const vx = Math.cos(sim.velAngle) * sim.speed;
            const vy = Math.sin(sim.velAngle) * sim.speed;
            sim.x += vx * dt;
            sim.y += vy * dt;
            const dStep = sim.speed * dt;
            sim.distance += dStep;
            sim.score += dStep * 0.095 * sim.combo;
            sim.skyProgress = (sim.distance / 2600) % 2;

            // Emit drift skid marks & sparks when yaw diverges or actively turning
            const driftIntensity = clamp(Math.abs(angleDiff) * 1.35 + (holdingRef.current ? 0.25 : 0.05), 0, 1);
            arcadeAudio.setDriftSound(driftIntensity > 0.3 ? driftIntensity : 0);

            if (driftIntensity > 0.22) {
              const cosY = Math.cos(sim.yawAngle);
              const sinY = Math.sin(sim.yawAngle);
              const rx = -sinY;
              const ry = cosY;
              const backX = sim.x - cosY * 18;
              const backY = sim.y - sinY * 18;
              sim.skids.push({
                x1: backX + rx * 10,
                y1: backY + ry * 10,
                x2: backX - rx * 10,
                y2: backY - ry * 10,
                life: 1,
                skinA: skin.skidA,
                skinB: skin.skidB,
              });
              if (sim.skids.length > 90) sim.skids.shift();

              if (Math.random() < 0.72) {
                const side = Math.random() < 0.5 ? 1 : -1;
                sim.particles.push({
                  x: backX + rx * side * 10,
                  y: backY + ry * side * 10,
                  z: 2,
                  vx: -cosY * (70 + Math.random() * 80) + (Math.random() - 0.5) * 60,
                  vy: -sinY * (70 + Math.random() * 80) + (Math.random() - 0.5) * 60,
                  vz: 45 + Math.random() * 80,
                  life: 0.42,
                  maxLife: 0.42,
                  color: skin.spark,
                  size: 2.5 + Math.random() * 2,
                });
              }
            }

            // Road containment check
            let minDist = Infinity;
            let closestSeg: TrackSegment | null = null;
            for (const seg of sim.segments) {
              const res = distToSegment(sim.x, sim.y, seg.x1, seg.y1, seg.x2, seg.y2);
              const adjusted = res.dist - seg.halfWidth;
              if (adjusted < minDist) {
                minDist = adjusted;
                closestSeg = seg;
              }
              // Boost pad collision
              if (seg.hasBoost && !seg.boostUsed && seg.boostT !== undefined) {
                const bx = lerp(seg.x1, seg.x2, seg.boostT);
                const by = lerp(seg.y1, seg.y2, seg.boostT);
                if (Math.hypot(sim.x - bx, sim.y - by) < 34) {
                  seg.boostUsed = true;
                  sim.boostTimer = 2.0;
                  sim.shieldTimer = Math.max(sim.shieldTimer, 2.0);
                  sim.score += 45 * sim.combo;
                  sim.shake = 7;
                  arcadeAudio.playBoost();
                  sim.popups.push({
                    x: bx,
                    y: by,
                    z: 26,
                    text: "BOOST!",
                    color: "#FDE047",
                    life: 1.0,
                    maxLife: 1.0,
                  });
                }
              }
            }

            if (closestSeg) {
              if (closestSeg.id > sim.lastSegId) {
                sim.lastSegId = closestSeg.id;
                sim.combo = Math.min(5, sim.combo + (sim.comboTimer > 0 ? 1 : 0));
                sim.comboTimer = 3.2;
                const bonus = 10 * sim.combo;
                sim.score += bonus;
                if (sim.combo >= 2) {
                  sim.popups.push({
                    x: sim.x,
                    y: sim.y,
                    z: 28,
                    text: `${sim.combo}X DRIFT!`,
                    color: skin.trim,
                    life: 0.9,
                    maxLife: 0.9,
                  });
                }
              }
              // Safe edge cushion / fall trigger
              const edgeAllowance = sim.shieldTimer > 0 ? 22 : 9;
              if (minDist > edgeAllowance) {
                if (sim.shieldTimer > 0) {
                  // Gently pull back onto bridge while shielded
                  const res = distToSegment(sim.x, sim.y, closestSeg.x1, closestSeg.y1, closestSeg.x2, closestSeg.y2);
                  sim.x = lerp(sim.x, res.cx, dt * 8);
                  sim.y = lerp(sim.y, res.cy, dt * 8);
                } else {
                  sim.falling = true;
                  sim.vz = -18;
                  sim.shake = 12;
                  arcadeAudio.setDriftSound(0);
                  for (let i = 0; i < 20; i++) {
                    sim.particles.push({
                      x: sim.x,
                      y: sim.y,
                      z: 8,
                      vx: (Math.random() - 0.5) * 180,
                      vy: (Math.random() - 0.5) * 180,
                      vz: 80 + Math.random() * 140,
                      life: 0.85,
                      maxLife: 0.85,
                      color: i % 2 === 0 ? skin.body : skin.spark,
                      size: 3 + Math.random() * 3,
                    });
                  }
                }
              }
            }

            // Combo decay
            if (sim.comboTimer > 0) {
              sim.comboTimer -= dt;
              if (sim.comboTimer <= 0) sim.combo = 1;
            }

            // Collect orbs
            for (const orb of sim.orbs) {
              if (orb.collected) continue;
              if (Math.hypot(sim.x - orb.x, sim.y - orb.y) < 34) {
                orb.collected = true;
                sim.runOrbs += 1;
                sim.comboTimer = 3.2;
                sim.score += 15 * sim.combo;
                arcadeAudio.playOrb(sim.combo);
                sim.popups.push({
                  x: orb.x,
                  y: orb.y,
                  z: 24,
                  text: `+${15 * sim.combo}`,
                  color: "#22D3EE",
                  life: 0.75,
                  maxLife: 0.75,
                });
                for (let i = 0; i < 10; i++) {
                  const a = (i / 10) * Math.PI * 2;
                  sim.particles.push({
                    x: orb.x,
                    y: orb.y,
                    z: 10,
                    vx: Math.cos(a) * 90,
                    vy: Math.sin(a) * 90,
                    vz: 40 + Math.random() * 60,
                    life: 0.45,
                    maxLife: 0.45,
                    color: "#22D3EE",
                    size: 2.8,
                  });
                }
              }
            }

            // Generate track ahead & prune behind
            while (sim.segments.length > 0 && sim.segments[sim.segments.length - 1].id < sim.lastSegId + 15) {
              appendSegment(false);
            }
            if (sim.segments.length > 26) {
              sim.segments.shift();
            }
            if (sim.orbs.length > 40) {
              sim.orbs = sim.orbs.filter((o) => !o.collected && o.x + o.y > sim.x + sim.y - 360);
            }

            // Camera smooth look-ahead
            const lookX = sim.x + Math.cos(sim.velAngle) * 78;
            const lookY = sim.y + Math.sin(sim.velAngle) * 78;
            sim.camX = lerp(sim.camX, lookX, dt * 6.5);
            sim.camY = lerp(sim.camY, lookY, dt * 6.5);
          } else {
            // Falling off sky-bridge
            sim.x += Math.cos(sim.velAngle) * sim.speed * 0.65 * dt;
            sim.y += Math.sin(sim.velAngle) * sim.speed * 0.65 * dt;
            sim.vz -= 540 * dt;
            sim.z += sim.vz * dt;
            sim.yawAngle += dt * 4.5;
            if (sim.z < -260) {
              triggerGameOver();
            }
          }
        } else if (phaseRef.current === "ready") {
          // Gentle scenic idle hover over starting pad
          sim.camX = 110 + Math.sin(sim.time * 0.45) * 18;
          sim.camY = 48 + Math.cos(sim.time * 0.45) * 12;
          sim.yawAngle = Math.sin(sim.time * 1.1) * 0.08;
        }

        // Decay skids, particles, popups, shake
        sim.shake = Math.max(0, sim.shake - dt * 28);
        for (const s of sim.skids) s.life -= dt * 0.68;
        sim.skids = sim.skids.filter((s) => s.life > 0);
        for (const p of sim.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vz -= 260 * dt;
          p.life -= dt;
        }
        sim.particles = sim.particles.filter((p) => p.life > 0);
        for (const pop of sim.popups) {
          pop.z += dt * 48;
          pop.life -= dt;
        }
        sim.popups = sim.popups.filter((pop) => pop.life > 0);

        hudSyncTimer += dt;
        if (phaseRef.current === "playing" && hudSyncTimer >= 0.08) {
          hudSyncTimer = 0;
          api.setScore(Math.floor(sim.score));
        }
      }

      // ---- RENDER ----
      const skyCycle = sim.skyProgress <= 1 ? sim.skyProgress : 2 - sim.skyProgress;
      const topColor = lerpColor("#140E33", "#070914", skyCycle);
      const midColor = lerpColor("#4D185D", "#121738", skyCycle);
      const lowColor = lerpColor("#E25A53", "#2D1E5A", skyCycle);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, topColor);
      skyGrad.addColorStop(0.55, midColor);
      skyGrad.addColorStop(1, lowColor);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Stars
      for (const st of sim.stars) {
        const alpha = 0.35 + 0.45 * Math.sin(sim.time * 2.2 + st.tw);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Retro synthwave sun
      const sunX = w * 0.5;
      const sunY = h * 0.34;
      const sunR = Math.min(w, h) * 0.16;
      const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunGrad.addColorStop(0, lerpColor("#FFE57A", "#67E8F9", skyCycle * 0.65));
      sunGrad.addColorStop(0.55, lerpColor("#FF5E7E", "#6366F1", skyCycle * 0.75));
      sunGrad.addColorStop(1, lerpColor("#9B2CFF", "#0F172A", skyCycle));
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fillStyle = sunGrad;
      ctx.fill();
      // Scanline cutouts
      ctx.fillStyle = midColor;
      for (let i = 0; i < 5; i++) {
        const barY = sunY + sunR * (0.1 + i * 0.17);
        const barH = (2 + i * 1.6) * dpr;
        ctx.fillRect(sunX - sunR, barY, sunR * 2, barH);
      }
      ctx.restore();

      // Parallax city skyline silhouettes
      const horizonY = h * 0.48;
      const parallaxShift = ((sim.camX - sim.camY) * 0.00018) % 1;
      for (const layer of [0, 1] as const) {
        ctx.fillStyle = layer === 0 ? "rgba(18, 12, 42, 0.78)" : "rgba(10, 12, 26, 0.94)";
        for (const b of sim.city) {
          if (b.layer !== layer) continue;
          const mult = layer === 0 ? 0.55 : 1.0;
          let bx = (b.x - parallaxShift * mult) % 1.15;
          if (bx < -0.1) bx += 1.15;
          const sx = bx * w;
          const bw = b.w * w;
          const bh = b.h * h * (layer === 0 ? 0.95 : 0.72);
          ctx.fillRect(sx, horizonY - bh + layer * h * 0.06, bw, bh + h * 0.25);
        }
      }

      // Isometric projection helper
      const baseScale = (Math.min(w, h) / 480) * sim.zoom;
      const isoX = 0.88 * baseScale;
      const isoY = 0.46 * baseScale;
      const shakeX = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * dpr * 1.6 : 0;
      const shakeY = sim.shake > 0 ? (Math.random() - 0.5) * sim.shake * dpr * 1.6 : 0;
      const originX = w * 0.5 + shakeX;
      const originY = h * 0.63 + shakeY;

      const project = (wx: number, wy: number, wz = 0) => ({
        sx: originX + ((wx - sim.camX) - (wy - sim.camY)) * isoX,
        sy: originY - ((wx - sim.camX) + (wy - sim.camY)) * isoY - wz * baseScale,
      });

      // Draw track segments sorted back-to-front (highest x+y first)
      const sortedSegs = [...sim.segments].sort((a, b) => (b.x1 + b.y1 + b.x2 + b.y2) - (a.x1 + a.y1 + a.x2 + a.y2));
      const slabDepth = 30;

      for (const seg of sortedSegs) {
        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * seg.halfWidth;
        const ny = (dx / len) * seg.halfWidth;

        const c1 = { x: seg.x1 + nx, y: seg.y1 + ny };
        const c2 = { x: seg.x2 + nx, y: seg.y2 + ny };
        const c3 = { x: seg.x2 - nx, y: seg.y2 - ny };
        const c4 = { x: seg.x1 - nx, y: seg.y1 - ny };

        const p1 = project(c1.x, c1.y);
        const p2 = project(c2.x, c2.y);
        const p3 = project(c3.x, c3.y);
        const p4 = project(c4.x, c4.y);

        const b1 = project(c1.x, c1.y, -slabDepth);
        const b2 = project(c2.x, c2.y, -slabDepth);
        const b3 = project(c3.x, c3.y, -slabDepth);
        const b4 = project(c4.x, c4.y, -slabDepth);

        // Extruded underside skirt walls
        ctx.fillStyle = "#0F1224";
        ctx.beginPath();
        ctx.moveTo(p4.sx, p4.sy);
        ctx.lineTo(p3.sx, p3.sy);
        ctx.lineTo(b3.sx, b3.sy);
        ctx.lineTo(b4.sx, b4.sy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#171C36";
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.lineTo(b2.sx, b2.sy);
        ctx.lineTo(b1.sx, b1.sy);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#12162C";
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p4.sx, p4.sy);
        ctx.lineTo(b4.sx, b4.sy);
        ctx.lineTo(b1.sx, b1.sy);
        ctx.closePath();
        ctx.fill();

        // Top deck surface
        const deckGrad = ctx.createLinearGradient(p1.sx, p1.sy, p3.sx, p3.sy);
        deckGrad.addColorStop(0, "#1E2542");
        deckGrad.addColorStop(1, "#14182D");
        ctx.fillStyle = deckGrad;
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.lineTo(p3.sx, p3.sy);
        ctx.lineTo(p4.sx, p4.sy);
        ctx.closePath();
        ctx.fill();

        // Glowing neon side rails
        ctx.lineWidth = Math.max(2, 2.8 * baseScale);
        ctx.strokeStyle = seg.kind === "diag" ? "#F43F5E" : "#06B6D4";
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.moveTo(p4.sx, p4.sy);
        ctx.lineTo(p3.sx, p3.sy);
        ctx.stroke();

        // Center dashed guide line
        const mStart = project(seg.x1, seg.y1);
        const mEnd = project(seg.x2, seg.y2);
        ctx.save();
        ctx.setLineDash([8 * baseScale, 10 * baseScale]);
        ctx.strokeStyle = seg.kind === "diag" ? "rgba(253,224,71,0.55)" : "rgba(99,102,241,0.55)";
        ctx.lineWidth = Math.max(1.5, 2 * baseScale);
        ctx.beginPath();
        ctx.moveTo(mStart.sx, mStart.sy);
        ctx.lineTo(mEnd.sx, mEnd.sy);
        ctx.stroke();
        ctx.restore();

        // Corner circular bridge cap so 90°/45° turns connect seamlessly
        const cap = project(seg.x1, seg.y1);
        ctx.fillStyle = "#1A203A";
        ctx.beginPath();
        ctx.ellipse(cap.sx, cap.sy, seg.halfWidth * isoX * 1.15, seg.halfWidth * isoY * 1.18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Boost Pad chevrons
        if (seg.hasBoost && seg.boostT !== undefined) {
          const bx = lerp(seg.x1, seg.x2, seg.boostT);
          const by = lerp(seg.y1, seg.y2, seg.boostT);
          const bp = project(bx, by, 1.5);
          const pulse = 0.65 + 0.35 * Math.sin(sim.time * 10);
          ctx.save();
          ctx.translate(bp.sx, bp.sy);
          ctx.strokeStyle = seg.boostUsed ? "rgba(148,163,184,0.4)" : `rgba(253,224,71,${pulse})`;
          ctx.lineWidth = Math.max(2.5, 3.5 * baseScale);
          ctx.beginPath();
          ctx.ellipse(0, 0, 18 * baseScale, 10 * baseScale, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = seg.boostUsed ? "rgba(148,163,184,0.25)" : `rgba(250,204,21,${0.32 * pulse})`;
          ctx.fill();
          ctx.restore();
        }
      }

      // Draw fading tire skid marks
      for (let i = 1; i < sim.skids.length; i++) {
        const prevSk = sim.skids[i - 1];
        const currSk = sim.skids[i];
        const dist = Math.hypot(currSk.x1 - prevSk.x1, currSk.y1 - prevSk.y1);
        if (dist > 45) continue;
        const pA1 = project(prevSk.x1, prevSk.y1, 1);
        const pA2 = project(currSk.x1, currSk.y1, 1);
        const pB1 = project(prevSk.x2, prevSk.y2, 1);
        const pB2 = project(currSk.x2, currSk.y2, 1);
        ctx.globalAlpha = currSk.life * 0.65;
        ctx.lineWidth = Math.max(2, 3.8 * baseScale);
        ctx.strokeStyle = currSk.skinA;
        ctx.beginPath();
        ctx.moveTo(pA1.sx, pA1.sy);
        ctx.lineTo(pA2.sx, pA2.sy);
        ctx.stroke();

        ctx.strokeStyle = currSk.skinB;
        ctx.beginPath();
        ctx.moveTo(pB1.sx, pB1.sy);
        ctx.lineTo(pB2.sx, pB2.sy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Draw glowing energy orbs
      for (const orb of sim.orbs) {
        if (orb.collected) continue;
        const bob = 12 + Math.sin(sim.time * 4.2 + orb.phase) * 5;
        const base = project(orb.x, orb.y, 1);
        const op = project(orb.x, orb.y, bob);

        ctx.fillStyle = "rgba(6, 182, 212, 0.25)";
        ctx.beginPath();
        ctx.ellipse(base.sx, base.sy, 9 * baseScale, 5 * baseScale, 0, 0, Math.PI * 2);
        ctx.fill();

        const glow = ctx.createRadialGradient(op.sx, op.sy, 1, op.sx, op.sy, 14 * baseScale);
        glow.addColorStop(0, "#FFFFFF");
        glow.addColorStop(0.35, "#22D3EE");
        glow.addColorStop(1, "rgba(6, 182, 212, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(op.sx, op.sy, 14 * baseScale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Car in crisp isometric stylized top-down sprite
      const carProj = project(sim.x, sim.y, sim.z);
      const carShadow = project(sim.x, sim.y, 1);
      // Compute screen-space car heading from world yawAngle
      const fwd = project(sim.x + Math.cos(sim.yawAngle) * 20, sim.y + Math.sin(sim.yawAngle) * 20, sim.z);
      const screenAngle = Math.atan2(fwd.sy - carProj.sy, fwd.sx - carProj.sx);

      if (!sim.falling) {
        ctx.fillStyle = "rgba(0,0,0,0.48)";
        ctx.beginPath();
        ctx.ellipse(carShadow.sx, carShadow.sy + 3 * baseScale, 20 * baseScale, 11 * baseScale, screenAngle, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(carProj.sx, carProj.sy - 6 * baseScale);
      ctx.rotate(screenAngle);

      // Shield ring when reviving / boosting
      if (sim.shieldTimer > 0) {
        ctx.strokeStyle = `rgba(34,211,238,${0.45 + 0.35 * Math.sin(sim.time * 16)})`;
        ctx.lineWidth = 2.5 * baseScale;
        ctx.beginPath();
        ctx.ellipse(0, 0, 30 * baseScale, 18 * baseScale, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Car body
      const cw = 36 * baseScale;
      const ch = 19 * baseScale;
      ctx.fillStyle = skin.body;
      ctx.strokeStyle = skin.trim;
      ctx.lineWidth = 1.8 * baseScale;
      ctx.beginPath();
      ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 5 * baseScale);
      ctx.fill();
      ctx.stroke();

      // Cabin windshield
      ctx.fillStyle = "#0B1020";
      ctx.beginPath();
      ctx.roundRect(-cw * 0.14, -ch * 0.34, cw * 0.44, ch * 0.68, 3 * baseScale);
      ctx.fill();
      ctx.fillStyle = skin.trim;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.roundRect(cw * 0.04, -ch * 0.28, cw * 0.22, ch * 0.56, 2 * baseScale);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Rear drift wing
      ctx.fillStyle = skin.wing;
      ctx.fillRect(-cw * 0.55, -ch * 0.56, cw * 0.16, ch * 1.12);

      // Headlights
      ctx.fillStyle = "#FEF08A";
      ctx.beginPath();
      ctx.arc(cw * 0.48, -ch * 0.28, 2.6 * baseScale, 0, Math.PI * 2);
      ctx.arc(cw * 0.48, ch * 0.28, 2.6 * baseScale, 0, Math.PI * 2);
      ctx.fill();

      // Tail glow
      ctx.fillStyle = "#F43F5E";
      ctx.fillRect(-cw * 0.52, -ch * 0.36, 2.5 * baseScale, 5 * baseScale);
      ctx.fillRect(-cw * 0.52, ch * 0.12, 2.5 * baseScale, 5 * baseScale);
      ctx.restore();

      // Particles
      for (const p of sim.particles) {
        const pp = project(p.x, p.y, p.z);
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(pp.sx, pp.sy, p.size * baseScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating combo popups
      ctx.textAlign = "center";
      ctx.font = `800 ${Math.round(14 * baseScale)}px system-ui, sans-serif`;
      for (const pop of sim.popups) {
        const pp = project(pop.x, pop.y, pop.z);
        ctx.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pp.sx, pp.sy);
      }
      ctx.globalAlpha = 1;

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [appendSegment, api]);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden touch-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        arcadeAudio.unlock();
        if (phase === "playing" && !api.paused) {
          holdingRef.current = true;
        }
      }}
      onPointerUp={() => {
        holdingRef.current = false;
      }}
      onPointerCancel={() => {
        holdingRef.current = false;
      }}
      onPointerLeave={() => {
        holdingRef.current = false;
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full cursor-pointer" />

      {/* Live HUD hint while playing */}
      {phase === "playing" && !api.paused && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2">
          <div className="rounded-full border border-white/15 bg-black/45 px-4 py-1 text-[11px] font-semibold tracking-wide text-cyan-200 backdrop-blur-sm">
            HOLD to Drift Right ↗ · RELEASE to Drift Left ↖
          </div>
        </div>
      )}

      {/* Ready / Title Overlay */}
      {phase === "ready" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden p-4">
          <img
            src="/images/games/neon-drift-skyline.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-105 object-cover object-[center_58%] opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060811]/92 via-[#060811]/48 to-[#060811]/60 backdrop-blur-[1.5px]" />
          <div className="relative z-10 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200 backdrop-blur-md">
              <Zap className="h-3 w-3" />
              Original ArcadeForge Flagship
            </span>
            <h2 className="font-display mt-2 text-3xl font-black tracking-tight text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] sm:text-5xl">
              NEON DRIFT: SKYLINE
            </h2>
            <p className="mt-1.5 text-xs font-medium text-slate-200/90 sm:text-sm">
              Hold <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px]">SPACE</kbd> / Click / Touch to drift right · Release to drift left
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="inline-flex items-center gap-2 rounded-2xl px-7 py-3 text-sm font-black uppercase tracking-wider text-white shadow-xl shadow-indigo-500/30 transition hover:scale-105 hover:brightness-110"
                style={{ background: "linear-gradient(135deg, #6366F1, #06B6D4)" }}
              >
                <Play className="h-4 w-4 fill-current" />
                Play Now
              </button>

              <button
                type="button"
                onClick={() => {
                  arcadeAudio.playClick();
                  setShowGarage((g) => !g);
                }}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-[#121626]/85 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md transition hover:border-cyan-400"
              >
                <Sparkles className="h-4 w-4 text-cyan-300" />
                Garage ({save.orbs} Orbs)
              </button>
            </div>
          </div>

          {/* Car Skin Garage Drawer */}
          {showGarage && (
            <div className="relative z-10 mt-5 grid w-full max-w-2xl grid-cols-2 gap-2.5 rounded-2xl border border-white/15 bg-[#0D1020]/94 p-3.5 backdrop-blur-xl sm:grid-cols-4">
              {CAR_SKINS.map((skin) => {
                const unlocked = save.unlockedSkins.includes(skin.id);
                const selected = save.selectedSkin === skin.id;
                const canAfford = save.orbs >= skin.cost;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => handleSelectOrBuySkin(skin)}
                    className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition ${
                      selected
                        ? "border-cyan-400 bg-cyan-500/15"
                        : unlocked
                        ? "border-white/10 bg-white/5 hover:border-indigo-400"
                        : canAfford
                        ? "border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20"
                        : "border-white/10 bg-white/5 opacity-60"
                    }`}
                  >
                    <div
                      className="h-6 w-12 rounded-md border-2 shadow-md"
                      style={{ backgroundColor: skin.body, borderColor: skin.trim }}
                    />
                    <span className="mt-2 text-xs font-bold text-white">{skin.name}</span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold">
                      {selected ? (
                        <span className="text-cyan-300">EQUIPPED</span>
                      ) : unlocked ? (
                        <span className="text-emerald-400">SELECT</span>
                      ) : (
                        <span className={canAfford ? "text-amber-300" : "text-slate-400"}>
                          <Lock className="inline h-2.5 w-2.5 mr-0.5" />
                          {skin.cost} Orbs
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === "gameover" && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070912]/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#121626] p-6 text-center shadow-2xl">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-rose-400">
              {isNewBest ? "🏆 New Personal Best!" : "Sky-Bridge Run Ended"}
            </p>
            <h2 className="font-display mt-1 text-4xl font-black text-white font-mono-num">
              {runScore.toLocaleString()}
            </h2>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/5 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">Best</p>
                <p className="font-mono-num text-sm font-bold text-amber-400">{Math.max(api.bestScore, runScore).toLocaleString()}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">Orbs</p>
                <p className="font-mono-num text-sm font-bold text-cyan-300">+{runOrbs}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-slate-400">Bank</p>
                <p className="font-mono-num text-sm font-bold text-indigo-300">{save.orbs}</p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2">
              {!reviveUsed && (
                <button
                  type="button"
                  onClick={handleRevive}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-500/25"
                >
                  <Shield className="h-4 w-4" />
                  Watch Ad to Revive (1 Free)
                </button>
              )}

              {!doubledUsed && runScore > 0 && (
                <button
                  type="button"
                  onClick={handleDoubleScore}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-200 transition hover:bg-amber-500/25"
                >
                  <Tv className="h-4 w-4" />
                  Claim 2X Score &amp; Orbs
                </button>
              )}

              <button
                type="button"
                onClick={handleRestartWithAd}
                className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-black uppercase tracking-wider text-white transition hover:brightness-110"
                style={{ background: "linear-gradient(135deg, #6366F1, #06B6D4)" }}
              >
                <RotateCcw className="h-4 w-4" />
                Drift Again (R)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
