import { K, read, write } from "@/lib/store";
import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 84, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 2, -1, 4, -1, -1, 2, 5, -1, 4, -1, 2, -1, 0, -1], beat: "soft" };

const SAVE = "deep-hook.v1", VW = 420, M = 26;
type Shape = "fish" | "puff" | "ray" | "angler" | "jelly" | "sword" | "chest" | "whale";
interface Sort { n: string; from: number; to: number; pay: number; s: number; c: [string, string, string]; k: Shape; v: number; rare?: number }
const SORTS: Sort[] = [
  { n: "Sprat", from: 2, to: 16, pay: 4, s: 15, c: ["#bfe0f0", "#ffffff", "#7fb4d0"], k: "fish", v: 60 },
  { n: "Clownfish", from: 3, to: 26, pay: 9, s: 18, c: ["#ff8a2e", "#ffffff", "#2b2038"], k: "fish", v: 45 },
  { n: "Blue tang", from: 8, to: 38, pay: 16, s: 21, c: ["#2f7bff", "#ffd23f", "#1a2a6a"], k: "fish", v: 55 },
  { n: "Puffer", from: 14, to: 50, pay: 28, s: 23, c: ["#ffd75e", "#fff6d8", "#c98a1f"], k: "puff", v: 24 },
  { n: "Jelly", from: 20, to: 72, pay: 40, s: 24, c: ["#ff9ad8", "#ffe0f4", "#c85aa8"], k: "jelly", v: 14 },
  { n: "Ray", from: 30, to: 90, pay: 65, s: 34, c: ["#7a8fd8", "#dfe6ff", "#4a5aa8"], k: "ray", v: 50 },
  { n: "Rainbow bass", from: 42, to: 120, pay: 100, s: 31, c: ["#3cc98a", "#ff8ab0", "#1f7a5a"], k: "fish", v: 62 },
  { n: "Swordfish", from: 58, to: 150, pay: 170, s: 40, c: ["#4a6ab8", "#dbe8ff", "#2a3f7a"], k: "sword", v: 110 },
  { n: "Lantern fish", from: 78, to: 200, pay: 290, s: 36, c: ["#5a3a78", "#a06bd0", "#ffe14a"], k: "angler", v: 34 },
  { n: "Ghost jelly", from: 100, to: 220, pay: 430, s: 38, c: ["#7ff0e8", "#e0fffb", "#2fb0b8"], k: "jelly", v: 18 },
  { n: "Gold ray", from: 130, to: 240, pay: 700, s: 46, c: ["#ffc42e", "#fff3c0", "#c9821a"], k: "ray", v: 60 },
  { n: "Star whale", from: 170, to: 260, pay: 1600, s: 74, c: ["#4f5fe0", "#d5e0ff", "#ffe98a"], k: "whale", v: 26, rare: 0.25 },
  { n: "Treasure", from: 12, to: 260, pay: 150, s: 24, c: ["#8a5a34", "#ffc42e", "#5c3820"], k: "chest", v: 0, rare: 0.12 },
];
interface Fish { i: number; x: number; y: number; d: number; t: number; on: number; a: number; pop: number }
interface Save { cash: number; all: number; deep: number; hooks: number; bait: number; seen: number[] }
const NEW: Save = { cash: 0, all: 0, deep: 0, hooks: 0, bait: 0, seen: [] };
const DEEP = (l: number) => Math.min(260, 20 + l * 10), HOOKS = (l: number) => 4 + l, BAIT = (l: number) => 1 + l * 0.15;
const COST = { deep: (l: number) => Math.round(50 * 1.42 ** l), hooks: (l: number) => Math.round(70 * 1.45 ** l), bait: (l: number) => Math.round(90 * 1.42 ** l) };
const MAXL = { deep: 24, hooks: 20, bait: 20 };
const BOAT: Record<string, [string, string, string]> = { red: ["#e8413f", "#ffffff", "#2f8bff"], teal: ["#18a89a", "#fff3d6", "#ff8a2e"], pink: ["#ff7ab8", "#ffffff", "#8a5bff"], gold: ["#ffc42e", "#fff6d8", "#c0392f"] };
const big = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}K` : String(Math.floor(n)));

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.beach, 91), R = seeded(6);
  const weed = Array.from({ length: 40 }, (_, i) => ({ x: i % 2 ? R() * 0.16 : 1 - R() * 0.16, y: 60 + i * 170 + R() * 90, s: 0.6 + R() * 0.9, p: R() * 6 })), bubbles = Array.from({ length: 46 }, () => ({ x: R(), y: R(), r: 1 + R() * 4, v: 20 + R() * 50 }));
  let s: Save = { ...NEW }, live = false, mode: "shore" | "down" | "up" | "haul" = "shore", t = 0, hx = VW / 2, hy = 0, vx = 0, cam = -300, fish: Fish[] = [], line: number[] = [], haul = 0, haulT = 0, caught: Fish[] = [], shown = 0, u = 1, X0 = 0, VH = 600, saveT = 0, auto = 0, hit: { id: string; x: number; y: number; w: number; h: number }[] = [], speed = 0, fresh = "", freshT = 0, maxY = 0, cast = 0, pulse = 0;
  const layout = () => {
    u = Math.min(cv.w / VW, cv.h / 520);
    X0 = (cv.w - VW * u) / 2;
    VH = cv.h / u;
  };
  const SX = (a: number) => X0 + a * u, SY = (b: number) => (b - cam) * u;
  const store = () => {
    if (!live) return;
    write(SAVE, s);
    if (s.all > read(K.best("deep-hook"), 0)) write(K.best("deep-hook"), Math.floor(s.all));
  };
  function stock() {
    fish = [];
    const end = DEEP(s.deep), x0 = -X0 / u, w = VW - x0 * 2;
    // Deeper water is fuller, so a longer line always pays.
    for (let d = 2.4; d < end + 6; d += rand(0.55, 1.15) * (w > 700 ? 0.66 : 1)) {
      const list = SORTS.map((q, i) => ({ q, i })).filter(({ q }) => d >= q.from && d <= q.to), sum = list.reduce((a, { q, i }) => a + (q.rare ?? 1) * (0.5 + i * 0.12), 0);
      let r = Math.random() * sum, pickI = list[0]?.i ?? 0;
      for (const { q, i } of list) if ((r -= (q.rare ?? 1) * (0.5 + i * 0.12)) <= 0) {
        pickI = i;
        break;
      }
      fish.push({ i: pickI, x: rand(x0, x0 + w), y: d * M, d: Math.random() < 0.5 ? 1 : -1, t: rand(0, 9), on: -1, a: 0, pop: 0 });
    }
  }
  function draw1(g: Ctx, f: Sort, t2: number, lit = false) {
    const z = f.s, [a, b, c] = f.c;
    g.lineJoin = "round";
    const eye = (x: number, y: number, r: number) => {
      disc(g, x, y, r, "#ffffff");
      disc(g, x + r * 0.25, y, r * 0.56, "#1a1626");
      disc(g, x + r * 0.42, y - r * 0.25, r * 0.2, "#ffffff");
    };
    const gr = g.createLinearGradient(0, -z * 0.6, 0, z * 0.6);
    gr.addColorStop(0, shade(a, 0.14));
    gr.addColorStop(0.55, a);
    gr.addColorStop(1, b);
    const wag = Math.sin(t2 * 9) * 0.35;
    if (f.k === "fish" || f.k === "sword" || f.k === "angler" || f.k === "whale") {
      const L = f.k === "whale" ? 1.15 : 1, H = f.k === "sword" ? 0.36 : f.k === "angler" ? 0.68 : f.k === "whale" ? 0.52 : 0.54;
      g.fillStyle = f.k === "fish" ? c : shade(a, -0.2);
      g.save();
      g.translate(-z * 0.85 * L, 0);
      g.scale(1, 1);
      g.transform(1, wag * 0.3, 0, 1, 0, 0);
      g.beginPath();
      g.moveTo(z * 0.2, 0);
      g.quadraticCurveTo(-z * 0.3, -z * 0.15, -z * 0.5, -z * 0.5);
      g.quadraticCurveTo(-z * 0.34, 0, -z * 0.5, z * 0.5);
      g.quadraticCurveTo(-z * 0.3, z * 0.15, z * 0.2, 0);
      g.fill();
      g.restore();
      g.beginPath();
      g.moveTo(-z * 0.2, -z * H * 0.8);
      g.quadraticCurveTo(0, -z * (H + 0.42), z * 0.34, -z * H * 0.7);
      g.fill();
      g.beginPath();
      g.moveTo(-z * 0.1, z * H * 0.75);
      g.quadraticCurveTo(-z * 0.1, z * (H + 0.3), z * 0.24, z * H * 0.75);
      g.fill();
      if (f.k === "sword") {
        g.beginPath();
        g.moveTo(z * 0.8, -z * 0.1);
        g.lineTo(z * 1.75, -z * 0.02);
        g.lineTo(z * 0.8, z * 0.08);
        g.fill();
      }
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(-z * L, 0);
      g.bezierCurveTo(-z * 0.5, -z * H * 1.25, z * 0.55, -z * H * 1.35, z * L, 0);
      g.bezierCurveTo(z * 0.55, z * H * 1.35, -z * 0.5, z * H * 1.25, -z * L, 0);
      g.fill();
      g.save();
      g.clip();
      if (f.n === "Clownfish") {
        g.fillStyle = b;
        for (const x of [-0.5, 0.02, 0.42]) {
          g.fillStyle = c;
          g.fillRect(z * x - z * 0.03, -z, z * 0.24, z * 2);
          g.fillStyle = b;
          g.fillRect(z * x, -z, z * 0.18, z * 2);
        }
      } else if (f.n === "Rainbow bass") {
        g.fillStyle = "rgba(255,120,170,.5)";
        g.fillRect(-z, -z * 0.1, z * 2, z * 0.2);
      } else if (f.k === "whale") {
        g.fillStyle = b;
        g.beginPath();
        g.ellipse(z * 0.2, z * 0.5, z * 1.1, z * 0.32, 0, 0, TAU);
        g.fill();
        for (let q = 0; q < 9; q++) disc(g, Math.cos(q * 2.3) * z * 0.8, -z * 0.2 + Math.sin(q * 3.1) * z * 0.18, z * 0.028 * (1 + (q % 3)), c);
      } else if (f.k === "fish") {
        g.strokeStyle = "rgba(255,255,255,.22)";
        g.lineWidth = z * 0.05;
        for (let q = 0; q < 3; q++) {
          g.beginPath();
          g.arc(-z * (0.55 - q * 0.3), 0, z * 0.3, -0.9, 0.9);
          g.stroke();
        }
      }
      g.restore();
      g.fillStyle = shade(a, -0.16);
      g.save();
      g.translate(z * 0.1, z * 0.1);
      g.rotate(0.5 + wag * 0.6);
      g.beginPath();
      g.ellipse(-z * 0.16, 0, z * 0.24, z * 0.11, 0, 0, TAU);
      g.fill();
      g.restore();
      eye(z * (f.k === "whale" ? 0.8 : 0.58), -z * (f.k === "whale" ? 0.02 : 0.12), z * (f.k === "whale" ? 0.07 : 0.15));
      if (f.k === "angler") {
        g.strokeStyle = a;
        g.lineWidth = z * 0.07;
        g.beginPath();
        g.moveTo(z * 0.3, -z * 0.6);
        g.quadraticCurveTo(z * 0.7, -z * 1.2, z * 1.1, -z * 0.6);
        g.stroke();
        g.save();
        g.shadowColor = c;
        g.shadowBlur = 22;
        disc(g, z * 1.1, -z * 0.55, z * 0.13, c);
        g.restore();
        g.fillStyle = "#ffffff";
        for (let q = 0; q < 4; q++) {
          g.beginPath();
          g.moveTo(z * (0.5 + q * 0.11), z * 0.2);
          g.lineTo(z * (0.55 + q * 0.11), z * 0.34);
          g.lineTo(z * (0.6 + q * 0.11), z * 0.2);
          g.fill();
        }
      }
    } else if (f.k === "puff") {
      g.fillStyle = c;
      for (let q = 0; q < 14; q++) {
        const w = (q / 14) * TAU;
        g.beginPath();
        g.moveTo(Math.cos(w - 0.12) * z * 0.7, Math.sin(w - 0.12) * z * 0.7);
        g.lineTo(Math.cos(w) * z * 0.98, Math.sin(w) * z * 0.98);
        g.lineTo(Math.cos(w + 0.12) * z * 0.7, Math.sin(w + 0.12) * z * 0.7);
        g.fill();
      }
      disc(g, 0, 0, z * 0.78, "#000");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, z * 0.78, 0, TAU);
      g.fill();
      eye(z * 0.36, -z * 0.2, z * 0.17);
      disc(g, z * 0.68, z * 0.1, z * 0.09, "#d8705a");
    } else if (f.k === "jelly") {
      const p = 1 + Math.sin(t2 * 4) * 0.1;
      g.strokeStyle = a;
      g.lineWidth = z * 0.09;
      g.globalAlpha *= 0.8;
      for (let q = -2; q <= 2; q++) {
        g.beginPath();
        for (let k = 0; k < 7; k++) g.lineTo(q * z * 0.25 + Math.sin(t2 * 3 + k * 0.9 + q) * z * 0.1, k * z * 0.22);
        g.stroke();
      }
      if (lit) {
        g.shadowColor = a;
        g.shadowBlur = 24;
      }
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(0, 0, z * 0.75 * p, z * 0.7, 0, Math.PI, TAU);
      for (let q = 0; q < 5; q++) g.arc(z * 0.6 * p - q * z * 0.3 * p, 0, z * 0.15 * p, 0, Math.PI);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = "rgba(255,255,255,.45)";
      g.beginPath();
      g.ellipse(-z * 0.25, -z * 0.38, z * 0.18, z * 0.1, -0.6, 0, TAU);
      g.fill();
      eye(-z * 0.14, -z * 0.18, z * 0.08);
      eye(z * 0.16, -z * 0.18, z * 0.08);
    } else if (f.k === "ray") {
      const fl = Math.sin(t2 * 4) * 0.3;
      g.strokeStyle = c;
      g.lineWidth = z * 0.06;
      g.beginPath();
      g.moveTo(-z * 0.6, 0);
      g.quadraticCurveTo(-z * 1.1, Math.sin(t2 * 5) * z * 0.2, -z * 1.5, 0);
      g.stroke();
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(z * 0.85, 0);
      g.quadraticCurveTo(z * 0.3, -z * 0.3, -z * 0.1, -z * (0.8 + fl));
      g.quadraticCurveTo(-z * 0.3, -z * 0.25, -z * 0.7, 0);
      g.quadraticCurveTo(-z * 0.3, z * 0.25, -z * 0.1, z * (0.55 - fl));
      g.quadraticCurveTo(z * 0.3, z * 0.3, z * 0.85, 0);
      g.fill();
      for (const [x, y] of [[0, -0.2], [-0.2, 0.05], [0.15, 0.12], [-0.05, -0.42]]) disc(g, x * z, y * z, z * 0.06, b);
      eye(z * 0.52, -z * 0.1, z * 0.1);
    } else {
      rr(g, -z * 0.8, -z * 0.1, z * 1.6, z * 0.75, z * 0.1);
      g.fillStyle = a;
      g.fill();
      rr(g, -z * 0.85, -z * 0.6, z * 1.7, z * 0.56, z * 0.3);
      g.fillStyle = shade(a, 0.1);
      g.fill();
      g.fillStyle = b;
      for (const x of [-0.62, 0.48]) g.fillRect(x * z, -z * 0.58, z * 0.15, z * 1.2);
      rr(g, -z * 0.16, -z * 0.16, z * 0.32, z * 0.34, z * 0.06);
      g.fill();
      disc(g, 0, 0, z * 0.07, c);
      g.globalAlpha = 0.5 + Math.sin(t2 * 5) * 0.5;
      label(g, "✦", z * 0.7, -z * 0.7, z * 0.5, "#fff6c0", "");
      g.globalAlpha = 1;
    }
  }
  function boat(g: Ctx) {
    const [c, trim, shirt] = BOAT[h.skin] ?? BOAT.red, bx = SX(VW / 2), by = SY(0) + Math.sin(t * 1.6) * 4 * u;
    g.save();
    g.translate(bx, by);
    g.rotate(Math.sin(t * 1.2) * 0.025);
    g.scale(u * 1.15, u * 1.15);
    g.fillStyle = "#6d4528";
    g.fillRect(-52, -104, 5, 84);
    g.fillStyle = trim;
    g.beginPath();
    g.moveTo(-48, -102);
    g.quadraticCurveTo(-4, -84, -6, -36);
    g.lineTo(-48, -32);
    g.fill();
    g.fillStyle = shade(c, -0.06);
    g.beginPath();
    g.moveTo(-48, -76);
    g.quadraticCurveTo(-20, -68, -14, -58);
    g.lineTo(-12, -46);
    g.quadraticCurveTo(-28, -56, -48, -56);
    g.fill();
    // The fisher
    g.fillStyle = "#2b3a6a";
    rr(g, 14, -26, 26, 18, 6);
    g.fill();
    g.fillStyle = shirt;
    rr(g, 12, -52, 28, 32, 11);
    g.fill();
    g.fillStyle = "#ffd75e";
    rr(g, 12, -52, 9, 32, 4);
    rr(g, 31, -52, 9, 32, 4);
    g.fill();
    disc(g, 27, -62, 13.5, "#f0b98c");
    disc(g, 32, -63, 1.9, "#1a1626");
    disc(g, 33, -57, 2.4, "rgba(255,90,90,.4)");
    g.fillStyle = "#e8d5a0";
    g.beginPath();
    g.ellipse(27, -70, 21, 5, -0.04, 0, TAU);
    g.fill();
    rr(g, 16, -84, 22, 15, 8);
    g.fill();
    g.fillStyle = c;
    g.fillRect(16, -75, 22, 4);
    const q = mode === "shore" ? Math.sin(t * 1.6) * 0.04 : mode === "up" ? -0.14 + Math.sin(t * 20) * 0.03 : 0.1 - cast * 0.9;
    g.save();
    g.translate(37, -40);
    g.rotate(q);
    g.strokeStyle = "#7a4a2a";
    g.lineWidth = 3.4;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-6, 6);
    g.quadraticCurveTo(28, -24, 52, -36);
    g.stroke();
    disc(g, 2, 0, 5, "#f0b98c");
    disc(g, 8, -1, 5, "#3c4054");
    g.restore();
    const hull = g.createLinearGradient(0, -14, 0, 24);
    hull.addColorStop(0, shade(c, 0.12));
    hull.addColorStop(1, shade(c, -0.3));
    g.fillStyle = hull;
    g.beginPath();
    g.moveTo(-82, -16);
    g.lineTo(84, -20);
    g.quadraticCurveTo(74, 24, 40, 26);
    g.lineTo(-46, 26);
    g.quadraticCurveTo(-74, 20, -82, -16);
    g.fill();
    g.fillStyle = trim;
    g.beginPath();
    g.moveTo(-83, -18);
    g.lineTo(85, -22);
    g.lineTo(82, -12);
    g.lineTo(-80, -8);
    g.fill();
    for (const x of [-40, -8, 24]) {
      disc(g, x, 6, 6.5, trim);
      disc(g, x, 6, 4.2, "#9fd8ff");
    }
    g.restore();
    return { x: bx + (37 + 50) * u * 1.15, y: by - 76 * u * 1.15 };
  }
  const buy = (k: "deep" | "hooks" | "bait") => {
    const c = COST[k](s[k]);
    if (s[k] >= MAXL[k] || s.cash < c) return h.sound.tone(150, 0.1, { type: "square", vol: 0.05 });
    s.cash -= c;
    s[k]++;
    pulse = 1;
    h.sound.winner();
    store();
  };
  function go() {
    mode = "down";
    stock();
    hx = VW / 2 + 60;
    hy = 20;
    vx = speed = 0;
    caught = [];
    cast = 1;
    maxY = DEEP(s.deep) * M;
    h.sound.whoosh();
  }
  return {
    reset() {
      store();
      layout();
      live = h.phase === "play" && !h.auto;
      if (live) {
        const o = read<Partial<Save>>(SAVE, {}), n = (v: unknown, m = 1e12) => (typeof v === "number" && v >= 0 && isFinite(v) ? Math.min(m, v) : 0);
        s = { cash: n(o.cash), all: n(o.all), deep: Math.floor(n(o.deep, MAXL.deep)), hooks: Math.floor(n(o.hooks, MAXL.hooks)), bait: Math.floor(n(o.bait, MAXL.bait)), seen: Array.isArray(o.seen) ? o.seen.filter((q) => SORTS[q]) : [] };
      } else s = { ...NEW, cash: 180, deep: 7, hooks: 6, seen: SORTS.map((_, i) => i) };
      mode = "shore";
      t = auto = saveT = haul = freshT = cast = pulse = 0;
      bits.list = [];
      fish = [];
      caught = [];
      cam = -VH * 0.56;
      shown = s.cash;
      stock();
      h.score(Math.floor(s.all));
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      saveT += dt;
      pulse = Math.max(0, pulse - dt * 3);
      cast = Math.max(0, cast - dt * 2.4);
      freshT -= dt;
      if (saveT > 5) {
        saveT = 0;
        store();
      }
      shown += (s.cash - shown) * ease(6, dt);
      const i = h.input, x0 = -X0 / u, x1 = VW - x0;
      for (const f of fish) {
        const q = SORTS[f.i];
        f.t += dt;
        f.pop = Math.max(0, f.pop - dt * 4);
        if (f.on >= 0) continue;
        f.x += f.d * q.v * dt;
        f.y += Math.sin(f.t * 1.4) * 6 * dt;
        if (f.x < x0 - 30) f.d = 1;
        if (f.x > x1 + 30) f.d = -1;
      }
      if (mode === "shore") {
        cam += (-VH * 0.56 - cam) * ease(5, dt);
        if (h.auto) {
          auto += dt;
          if (auto > 0.9) {
            auto = 0;
            go();
          }
          return;
        }
        const b = i.pressed ? hit.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id : "";
        if (b === "deep" || b === "hooks" || b === "bait") buy(b);
        else if (b === "cast" || i.hit("Space", "ArrowDown", "Enter")) go();
        h.stat("");
        return;
      }
      if (mode === "haul") {
        cam += (-VH * 0.56 - cam) * ease(5, dt);
        haulT -= dt;
        if (caught.length && haulT <= 0) {
          const f = caught.shift()!, q = SORTS[f.i], pay = Math.round(q.pay * BAIT(s.bait));
          haulT = Math.max(0.07, 0.2 - haul * 0.012);
          haul++;
          s.cash += pay;
          s.all += pay;
          h.score(Math.floor(s.all));
          const px = SX(VW / 2 + rand(-120, 120)), py = SY(-60) - rand(20, 90);
          bits.text(px, py, `+${pay}`, "#ffd23f", 20 + Math.min(18, q.pay / 30));
          bits.burst(px, py, [q.c[0], "#ffffff"], 8, 200, 5);
          h.sound.coin(Math.min(12, haul));
          if (haul % 6 === 0) h.coin(1);
          if (!s.seen.includes(f.i)) {
            s.seen.push(f.i);
            fresh = q.n;
            freshT = 2.2;
            h.sound.winner();
          }
        } else if (!caught.length && haulT < -0.5) {
          mode = "shore";
          haul = 0;
          auto = 0;
          store();
        }
        return;
      }
      // Steer
      const keys = i.axis;
      let want = hx;
      if (h.auto) {
        const near = fish.filter((f) => f.on < 0 && (mode === "up" ? f.y < hy - 20 && f.y > hy - 240 : f.y > hy && f.y < hy + 160)).sort((a, b) => SORTS[b.i].pay - SORTS[a.i].pay)[0];
        want = near ? (mode === "up" ? near.x : near.x > VW / 2 ? near.x - 130 : near.x + 130) : hx;
      } else if (keys) want = hx + keys * 200;
      else if (i.touch ? i.down : i.x > 0) want = (i.x - X0) / u;
      vx += (clamp((want - hx) * 9, -430, 430) - vx) * ease(12, dt);
      hx = clamp(hx + vx * dt, x0 + 14, x1 - 14);
      const full = HOOKS(s.hooks), n = line.length;
      if (mode === "down") {
        speed += (Math.min(900, 300 + maxY * 0.13) - speed) * ease(2, dt);
        hy += speed * dt;
        if (hy >= maxY) {
          hy = maxY;
          mode = "up";
          speed = 0;
          line = [];
          h.sound.pop(3);
          h.toast("Reel it in!");
        }
      } else {
        speed += ((n >= full ? 1500 : 205 + s.deep * 7) - speed) * ease(n >= full ? 3 : 4, dt);
        hy -= speed * dt;
        for (const f of fish) {
          const q = SORTS[f.i];
          if (f.on >= 0) {
            // Caught fish trail behind the hook in a bunch.
            const a = f.on * 2.4, r = 12 + Math.sqrt(f.on) * 13;
            f.x += (hx + Math.cos(a) * r - f.x) * ease(15, dt);
            f.y += (hy + 24 + Math.abs(Math.sin(a)) * r - f.y) * ease(15, dt);
            f.a += (-1.35 + Math.sin(t * 9 + f.on) * 0.25 - f.a) * ease(8, dt);
            continue;
          }
          if (line.length >= full) continue;
          if (Math.hypot(f.x - hx, (f.y - hy) * 1.1) < q.s * 0.72 + 14) {
            f.on = line.length;
            f.pop = 1;
            f.d = 1;
            line.push(f.i);
            caught.push(f);
            h.sound.pop(Math.min(14, 2 + line.length));
            bits.burst(SX(f.x), SY(f.y), ["#ffffff", "#bfe9ff"], 8, 170, 4, { grav: -200 });
            if (q.rare) {
              h.toast(q.n + "!", true);
              cv.shake = 5;
            }
            if (line.length === full) h.toast("Line full!", true);
          }
        }
        if (hy <= 10) {
          mode = "haul";
          haul = 0;
          haulT = 0.25;
          bits.burst(SX(hx), SY(0), ["#ffffff", "#8fdcf5"], 30, 420, 6, { up: 260 });
          h.sound.noise(0.3, { f: 1400, vol: 0.3 });
          fish = fish.filter((f) => f.on < 0);
          line = [];
        }
      }
      const goal = hy - VH * (mode === "down" ? 0.38 : 0.62);
      cam += (Math.max(-VH * 0.56, goal) - cam) * ease(mode === "down" ? 7 : 6, dt);
      h.stat(`${Math.round(hy / M)} m`);
    },
    draw(dt) {
      const g = cv.g, sea = SY(0);
      cv.begin(dt);
      if (sea > -20) land.draw(cv, t * 6, t, 0);
      if (sea < cv.h + 20) {
        // Water: bright at the top, darker the deeper you look.
        const top = Math.max(-20, sea), tone = (d: number): [number, number, number] => {
          const k = clamp(d / 170, 0, 1), a = k < 0.35 ? [[58, 200, 236], [20, 108, 190], k / 0.35] : [[20, 108, 190], [10, 14, 58], (k - 0.35) / 0.65], [p, q, e] = a as [number[], number[], number];
          return [0, 1, 2].map((c) => Math.round(lerp(p[c], q[c], e))) as [number, number, number];
        };
        const gr = g.createLinearGradient(0, top, 0, cv.h + 20), d0 = Math.max(0, cam / M), d1 = (cam + VH) / M;
        gr.addColorStop(0, `rgb(${tone(d0)})`);
        gr.addColorStop(1, `rgb(${tone(d1)})`);
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(-30, cv.h + 30);
        g.lineTo(-30, top);
        if (sea > -20) for (let x = -30; x <= cv.w + 30; x += 14) g.lineTo(x, sea + Math.sin(x * 0.02 + t * 1.8) * 4 + Math.sin(x * 0.043 - t) * 2.5);
        else g.lineTo(cv.w + 30, top);
        g.lineTo(cv.w + 30, cv.h + 30);
        g.fill();
        const light = clamp(1 - cam / M / 60, 0, 1);
        if (light > 0) {
          g.save();
          g.globalCompositeOperation = "lighter";
          for (let k = 0; k < 6; k++) {
            const x = cv.w * (k / 5) + Math.sin(t * 0.3 + k) * 40, y = Math.max(0, sea), r = g.createLinearGradient(0, y, 0, y + cv.h * 0.9);
            r.addColorStop(0, `rgba(190,245,255,${0.13 * light})`);
            r.addColorStop(1, "rgba(190,245,255,0)");
            g.fillStyle = r;
            g.beginPath();
            g.moveTo(x - 14, y);
            g.lineTo(x + 34, y);
            g.lineTo(x - 60, y + cv.h);
            g.lineTo(x - 190, y + cv.h);
            g.fill();
          }
          g.restore();
        }
        for (const b of bubbles) {
          const y = (((b.y * cv.h - cam * u * 0.7 - t * b.v) % cv.h) + cv.h) % cv.h;
          if (y < sea + 6) continue;
          g.globalAlpha = 0.35;
          g.strokeStyle = "#dff8ff";
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(b.x * cv.w + Math.sin(t + b.y * 9) * 8, y, b.r * u, 0, TAU);
          g.stroke();
          g.globalAlpha = 1;
        }
        // Rock walls with plants either side
        for (const w of weed) {
          const y = SY(w.y);
          if (y < -160 || y > cv.h + 160) continue;
          const left = w.x < 0.5, x = left ? w.x * 60 - 14 : cv.w - (1 - w.x) * 60 + 14, dark = clamp(w.y / M / 130, 0, 1);
          g.fillStyle = shade(dark > 0.5 ? "#26306b" : "#1f6f9a", -0.1);
          g.beginPath();
          g.ellipse(x, y, 74 * w.s * u, 42 * w.s * u, 0, 0, TAU);
          g.fill();
          g.strokeStyle = dark > 0.5 ? ["#7a5bd8", "#3fb8c9"][Math.floor(w.p) % 2] : ["#3cc98a", "#ff7a9a", "#ffb04a"][Math.floor(w.p) % 3];
          g.lineCap = "round";
          for (let k = -2; k <= 2; k++) {
            g.lineWidth = (7 - Math.abs(k)) * w.s * u;
            g.beginPath();
            for (let q = 0; q < 6; q++) g.lineTo(x + (k * 15 + Math.sin(t * 1.4 + q * 0.6 + w.p + k) * q * 3) * w.s * u, y - (24 + q * 15 * (1 - Math.abs(k) * 0.12)) * w.s * u);
            g.stroke();
          }
        }
      }
      for (const f of fish) {
        const y = SY(f.y), q = SORTS[f.i];
        if (y < Math.max(-90, sea) || y > cv.h + 90 || f.on >= 0) continue;
        g.save();
        g.translate(SX(f.x), y);
        g.scale(f.d * u, u);
        draw1(g, q, f.t, f.y > 80 * M);
        g.restore();
      }
      const tip = sea > -200 * u ? boat(g) : { x: SX(hx), y: -20 };
      if (sea > -20 && sea < cv.h) {
        // Front wave, over the hull.
        g.fillStyle = "rgba(90,215,240,.55)";
        g.beginPath();
        g.moveTo(-30, sea + 46 * u);
        for (let x = -30; x <= cv.w + 30; x += 14) g.lineTo(x, sea + 8 * u + Math.sin(x * 0.024 - t * 2.1) * 4);
        g.lineTo(cv.w + 30, sea + 46 * u);
        g.fill();
        g.strokeStyle = "rgba(255,255,255,.75)";
        g.lineWidth = 2.5;
        g.beginPath();
        for (let x = -30; x <= cv.w + 30; x += 14) g.lineTo(x, sea + 8 * u + Math.sin(x * 0.024 - t * 2.1) * 4);
        g.stroke();
      }
      if (mode === "down" || mode === "up") {
        const x = SX(hx), y = SY(hy);
        g.strokeStyle = "rgba(255,255,255,.85)";
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(tip.x, tip.y);
        g.quadraticCurveTo(lerp(tip.x, x, 0.8), lerp(tip.y, y, 0.5), x, y - 10 * u);
        g.stroke();
        for (const f of fish) if (f.on >= 0) {
          g.save();
          g.translate(SX(f.x), SY(f.y));
          g.rotate(f.a);
          const k = u * (0.82 + Math.sin(f.pop * Math.PI) * 0.4);
          g.scale(k, k);
          draw1(g, SORTS[f.i], t * 2 + f.on, true);
          g.restore();
        }
        g.strokeStyle = "#f4f8ff";
        g.lineWidth = 4 * u;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x, y - 10 * u);
        g.lineTo(x, y + 8 * u);
        g.arc(x - 7 * u, y + 8 * u, 7 * u, 0, Math.PI);
        g.lineTo(x - 14 * u, y + 2 * u);
        g.stroke();
        disc(g, x, y - 12 * u, 3.4 * u, "#ff4f5e");
        if (hy > 90 * M) {
          const l = g.createRadialGradient(x, y, 0, x, y, 170 * u);
          l.addColorStop(0, "rgba(190,230,255,.26)");
          l.addColorStop(1, "rgba(190,230,255,0)");
          g.fillStyle = l;
          g.fillRect(0, 0, cv.w, cv.h);
        }
      }
      bits.draw(g);
      vignette(cv, 0.28);
      hit = [];
      if (h.clean) return;
      const purse = (x: number, y: number) => {
        const q = big(shown), w = 52 + q.length * 13;
        rr(g, x, y, w, 36, 18);
        g.fillStyle = INK;
        g.fill();
        disc(g, x + 19, y + 18, 11, "#e08a00");
        disc(g, x + 19, y + 18, 8.5, "#ffc42e");
        label(g, q, x + 36, y + 19, 20, "#ffffff", "", "left");
      };
      if (mode === "up") {
        const full = HOOKS(s.hooks), w = Math.min(230, cv.w - 40), x = cv.w / 2 - w / 2, y = cv.h - 40;
        rr(g, x, y, w, 26, 13);
        g.fillStyle = INK;
        g.fill();
        rr(g, x + 3, y + 3, Math.max(20, (w - 6) * Math.min(1, line.length / full)), 20, 10);
        g.fillStyle = line.length >= full ? "#ffc42e" : "#3cc98a";
        g.fill();
        label(g, `${line.length} of ${full}`, cv.w / 2, y + 14, 15, "#fff", "");
      }
      if (mode === "shore" || mode === "haul") purse(12, 58);
      if (freshT > 0) {
        label(g, "New catch", cv.w / 2, cv.h * 0.2, 20, "#ffffff");
        label(g, fresh, cv.w / 2, cv.h * 0.2 + 34, 36, "#ffd23f");
      }
      if (mode !== "shore" || h.phase !== "play" || h.auto) return;
      const w = Math.min(150, (cv.w - 36) / 3), hh = Math.min(84, cv.h * 0.17), y = cv.h - hh - 12, x = cv.w / 2 - w * 1.5 - 8;
      ([["deep", "Line", `${DEEP(s.deep)} m`, "#2f8bff"], ["hooks", "Hooks", `${HOOKS(s.hooks)} fish`, "#e8742f"], ["bait", "Market", `x${BAIT(s.bait).toFixed(2)}`, "#22a36a"]] as ["deep" | "hooks" | "bait", string, string, string][]).forEach(([k, n, v, c], j) => {
        const cost = COST[k](s[k]), ok = s.cash >= cost, max = s[k] >= MAXL[k], bx = x + j * (w + 8);
        hit.push({ id: k, x: bx, y, w, h: hh });
        rr(g, bx, y + 4, w, hh, 16);
        g.fillStyle = "rgba(10,8,26,.5)";
        g.fill();
        rr(g, bx, y, w, hh, 16);
        g.fillStyle = ok && !max ? c : "#4b5572";
        g.fill();
        label(g, `${n} ${v}`, bx + w / 2, y + hh * 0.3, Math.min(17, w / 7.4), "#ffffff", "");
        rr(g, bx + w * 0.14, y + hh * 0.52, w * 0.72, hh * 0.36, 9);
        g.fillStyle = "rgba(0,0,0,.25)";
        g.fill();
        label(g, max ? "Best" : big(cost), bx + w / 2, y + hh * 0.71, Math.min(17, hh * 0.24), ok && !max ? "#ffe27a" : "#c9cfe2", "");
      });
      const cw = 190, cy = y - 74 + Math.sin(t * 4) * 3;
      hit.push({ id: "cast", x: 0, y: 100, w: cv.w, h: y - 104 });
      rr(g, cv.w / 2 - cw / 2, cy + 5, cw, 56, 28);
      g.fillStyle = "rgba(10,8,26,.5)";
      g.fill();
      rr(g, cv.w / 2 - cw / 2, cy, cw, 56, 28);
      g.fillStyle = "#ffc42e";
      g.fill();
      label(g, "Cast!", cv.w / 2, cy + 29, 28, "#3a2410", "");
    },
    poster() {
      layout();
      u = Math.max(cv.w / 520, cv.h / 400);
      X0 = (cv.w - VW * u) / 2;
      VH = cv.h / u;
      mode = "up";
      hx = VW / 2 + 74;
      hy = 205;
      cam = -150;
      t = 2;
      const at = (n: string, x: number, y: number, on = -1, d = 1): Fish => ({ i: SORTS.findIndex((q) => q.n === n), x, y, d, t: x, on, a: -1.35, pop: 0 });
      fish = [at("Clownfish", 276, 222, 0), at("Blue tang", 300, 232, 1), at("Puffer", 262, 246, 2), at("Ray", 90, 120), at("Clownfish", 200, 90, -1, -1), at("Rainbow bass", 80, 205), at("Jelly", 395, 110), at("Treasure", 155, 225), at("Blue tang", 400, 215, -1, -1), at("Sprat", 20, 60), at("Sprat", 50, 70)];
      bits.list = [];
      const c = h.clean;
      h.clean = true;
      this.draw(0);
      h.clean = c;
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
      if (mode === "shore") cam = -VH * 0.56;
    },
    destroy() {
      store();
      cv.destroy();
    },
  };
}
