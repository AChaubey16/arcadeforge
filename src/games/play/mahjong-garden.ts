import { Bits, Canvas2, disc, label, rr, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 72, root: 45, mood: "major", chords: [0, 3, 5, 4], lead: [0, -1, -1, 2, -1, -1, 4, -1, 5, -1, -1, 4, -1, 2, -1, -1], beat: "soft" };

/** Half-tile coordinates, so layers can sit across the gaps below. */
interface Tile { x: number; y: number; z: number; f: number; gone: number; pop: number; shake: number; drop: number }
const KINDS = 36;
/** Each layer: rows of x ranges, in whole tiles. Offsets of .5 are allowed. */
type Shape = (add: (x: number, y: number, z: number) => void) => void;
const block = (x0: number, y0: number, w: number, hh: number, z: number): Shape => (add) => {
  for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) add(x0 + x, y0 + y, z);
};
const LAYOUTS: { name: string; s: Shape[] }[] = [
  { name: "Stepping Stone", s: [block(0, 0, 6, 4, 0), block(1, 1, 4, 2, 1), block(2, 1.5, 2, 1, 2)] },
  { name: "Lantern", s: [block(2, 0, 2, 1, 0), block(1, 1, 4, 1, 0), block(0, 2, 6, 2, 0), block(1, 4, 4, 1, 0), block(2, 5, 2, 1, 0), block(1, 1.5, 4, 3, 1), block(2, 2.5, 2, 1, 2)] },
  { name: "Bridge", s: [block(0, 0, 2, 5, 0), block(6, 0, 2, 5, 0), block(2, 1, 4, 2, 0), block(0.5, 1, 7, 1, 1), block(1, 2, 1, 2, 1), block(6, 2, 1, 2, 1), block(2, 1, 4, 1, 2)] },
  { name: "Butterfly", s: [block(0, 0, 3, 2, 0), block(6, 0, 3, 2, 0), block(1, 2, 7, 1, 0), block(0, 3, 3, 2, 0), block(6, 3, 3, 2, 0), block(4, 1, 1, 1, 0), block(4, 3, 1, 1, 0), block(0.5, 0.5, 2, 1, 1), block(6.5, 0.5, 2, 1, 1), block(0.5, 3.5, 2, 1, 1), block(6.5, 3.5, 2, 1, 1), block(3, 2, 3, 1, 1)] },
  { name: "Pagoda", s: [block(0, 4, 8, 2, 0), block(1, 2, 6, 2, 0), block(2, 0, 4, 2, 0), block(1, 4, 6, 1, 1), block(2, 2, 4, 2, 1), block(3, 0.5, 2, 1, 1), block(2, 4, 4, 1, 2), block(3, 2.5, 2, 1, 2)] },
  { name: "Turtle", s: [block(1, 0, 8, 6, 0), block(0, 2.5, 1, 1, 0), block(9, 2.5, 1, 1, 0), block(2, 1, 6, 4, 1), block(3, 1.5, 4, 3, 2), block(4, 2, 2, 2, 3)] },
  { name: "Twin Peaks", s: [block(0, 0, 4, 5, 0), block(5, 0, 4, 5, 0), block(0.5, 0.5, 3, 4, 1), block(5.5, 0.5, 3, 4, 1), block(1, 1, 2, 3, 2), block(6, 1, 2, 3, 2), block(1.5, 2, 1, 1, 3), block(6.5, 2, 1, 1, 3)] },
  { name: "Dragon", s: [block(0, 0, 5, 2, 0), block(4, 2, 5, 2, 0), block(0, 4, 5, 2, 0), block(0.5, 0.5, 4, 1, 1), block(4.5, 2.5, 4, 1, 1), block(0.5, 4.5, 4, 1, 1), block(1, 0.5, 3, 1, 2), block(5, 2.5, 3, 1, 2), block(1, 4.5, 3, 1, 2), block(2, 0.5, 1, 1, 3), block(6, 2.5, 1, 1, 3)] },
  { name: "Flower", s: [block(3, 0, 3, 7, 0), block(0, 2, 3, 3, 0), block(6, 2, 3, 3, 0), block(3, 1, 3, 5, 1), block(1, 2.5, 2, 2, 1), block(6, 2.5, 2, 2, 1), block(3.5, 2, 2, 3, 2), block(4, 3, 1, 1, 3)] },
  { name: "Fortress", s: [block(0, 0, 9, 2, 0), block(0, 2, 2, 3, 0), block(7, 2, 2, 3, 0), block(0, 5, 9, 2, 0), block(3, 2.5, 3, 2, 0), block(0, 0, 2, 2, 1), block(7, 0, 2, 2, 1), block(0, 5, 2, 2, 1), block(7, 5, 2, 2, 1), block(3, 0.5, 3, 1, 1), block(3, 5.5, 3, 1, 1), block(3.5, 3, 2, 1, 1), block(0.5, 0.5, 1, 1, 2), block(7.5, 0.5, 1, 1, 2), block(0.5, 5.5, 1, 1, 2), block(7.5, 5.5, 1, 1, 2)] },
];
const BACK: Record<string, [string, string]> = { jade: ["#2fa06a", "#1c6b48"], coral: ["#ff7a6b", "#c2413f"], sky: ["#3f9be8", "#22619f"], gold: ["#ffc233", "#c07c12"] };
const INKS = ["#1f7a4d", "#d2343c", "#2258b8"];

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.meadow, 12);
  let ts: Tile[] = [], sel = -1, past: [number, number][] = [], tw = 50, ox = 0, oy = 0, t = 0, hint: [number, number] | null = null, hintT = 0, hints = 3, shuffles = 2, over = false, endT = 0, pace = 0, combo = 0, comboT = 0, hit: { id: string; x: number; y: number; w: number; h: number }[] = [], used = 0, bw = 1, bh = 1, flies: { f: number; x: number; y: number; tx: number; ty: number; t: number }[] = [];
  const faces = new Map<string, HTMLCanvasElement>();
  const th = () => tw * 1.3, dz = () => tw * 0.13;
  const at = (q: Tile): [number, number] => [ox + q.x * tw - q.z * dz(), oy + q.y * th() - q.z * dz() * 1.05];
  const free = (i: number) => {
    const a = ts[i];
    if (a.gone) return false;
    let l = false, r = false;
    for (const b of ts) {
      if (b === a || b.gone) continue;
      if (b.z > a.z && Math.abs(b.x - a.x) < 1 && Math.abs(b.y - a.y) < 1) return false;
      if (b.z === a.z && Math.abs(b.y - a.y) < 1) {
        if (Math.abs(b.x - a.x + 1) < 0.01 || (b.x < a.x && a.x - b.x <= 1)) l = true;
        if (Math.abs(b.x - a.x - 1) < 0.01 || (b.x > a.x && b.x - a.x <= 1)) r = true;
      }
      if (l && r) return false;
    }
    return true;
  };
  const pairs = (): [number, number][] => {
    const f = ts.map((_, i) => i).filter(free), out: [number, number][] = [];
    for (let a = 0; a < f.length; a++) for (let b = a + 1; b < f.length; b++) if (ts[f[a]].f === ts[f[b]].f) out.push([f[a], f[b]]);
    return out;
  };
  /** Take the pile apart two free tiles at a time and give each pair a face, so it can always be cleared. */
  function paintTiles(r: () => number) {
    const live = ts.filter((q) => !q.gone), n = live.length / 2, kinds = clamp(Math.ceil(n / 2) + 3, 8, KINDS);
    for (let tries = 0; tries < 60; tries++) {
      live.forEach((q) => (q.gone = 0));
      let good = true;
      const first = Math.floor(r() * KINDS);
      for (let k = 0; k < n; k++) {
        const f = ts.map((_, i) => i).filter(free);
        if (f.length < 2) {
          good = false;
          break;
        }
        // Lean towards the high tiles, which keeps the pile from getting stuck.
        f.sort((a, b) => ts[b].z - ts[a].z + (r() - 0.5) * 2.4);
        const a = f[0], b = f[1 + Math.floor(r() * Math.min(3, f.length - 1))], face = (first + (k % kinds) * 5) % KINDS;
        ts[a].f = ts[b].f = face;
        ts[a].gone = ts[b].gone = 1;
      }
      live.forEach((q) => (q.gone = 0));
      if (good) return;
    }
  }
  function art(f: number, w: number) {
    const key = `${f}-${w}`;
    let c = faces.get(key);
    if (c) return c;
    if (faces.size > 120) faces.clear();
    const q = Math.min(2, window.devicePixelRatio || 1) * 1.1, H = w * 1.3;
    c = document.createElement("canvas");
    c.width = Math.ceil(w * q);
    c.height = Math.ceil(H * q);
    const g = c.getContext("2d")!;
    g.scale(q, q);
    face(g, f, w, H);
    faces.set(key, c);
    return c;
  }
  function face(g: Ctx, f: number, w: number, H: number) {
    g.translate(w / 2, H / 2);
    const u = w * 0.1;
    if (f < 9) {
      // Coins: 1 to 9
      const n = f + 1, grid: number[][] = n === 1 ? [[0, 0]] : n === 2 ? [[0, -1], [0, 1]] : n === 3 ? [[-1, -1], [0, 0], [1, 1]] : n === 4 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : n === 5 ? [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] : n === 6 ? [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] : n === 7 ? [[-1, -1], [1, -1], [-1, 0], [1, 0], [0, -0.5], [-1, 1], [1, 1]] : n === 8 ? [[-1, -1.1], [1, -1.1], [-1, -0.37], [1, -0.37], [-1, 0.37], [1, 0.37], [-1, 1.1], [1, 1.1]] : [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
      const r = n === 1 ? u * 3 : n < 5 ? u * 1.5 : n < 8 ? u * 1.25 : u * 1.08;
      grid.forEach(([a, b], i) => {
        const x = a * u * (n === 9 ? 2.5 : 2), y = b * u * 3.5, c = INKS[(i + n) % 3];
        disc(g, x, y, r, c);
        disc(g, x, y, r * 0.68, "#fffaf0");
        disc(g, x, y, r * 0.42, INKS[(i + n + 1) % 3]);
      });
    } else if (f < 18) {
      // Bamboo: 1 is a bird, the rest are canes
      const n = f - 8;
      if (n === 1) {
        g.fillStyle = "#1f9a6a";
        g.beginPath();
        g.ellipse(0, u * 0.6, u * 2.1, u * 1.7, -0.35, 0, TAU);
        g.fill();
        g.fillStyle = "#2258b8";
        for (const k of [0, 1, 2]) {
          g.beginPath();
          g.ellipse(-u * 2.2, u * (2 + k * 0.7), u * 1.9, u * 0.42, -0.5 + k * 0.28, 0, TAU);
          g.fill();
        }
        disc(g, u * 1.5, -u * 1.9, u * 1.2, "#d2343c");
        disc(g, u * 1.8, -u * 2.1, u * 0.3, "#fff");
        g.fillStyle = "#f5a51c";
        g.beginPath();
        g.moveTo(u * 2.5, -u * 2.2);
        g.lineTo(u * 3.7, -u * 1.7);
        g.lineTo(u * 2.5, -u * 1.4);
        g.fill();
      } else {
        const rows = n < 4 ? [1, n - 1] : n === 4 ? [2, 2] : n === 5 ? [2, 1, 2] : n === 6 ? [3, 3] : n === 7 ? [1, 3, 3] : n === 8 ? [3, 2, 3] : [3, 3, 3], hh = (u * 9.4) / rows.length;
        rows.forEach((m, r) => {
          for (let i = 0; i < m; i++) {
            const x = (i - (m - 1) / 2) * u * 2.3, y = (r - (rows.length - 1) / 2) * hh, c = (r + i) % 3 === 1 ? "#d2343c" : i % 2 ? "#2258b8" : "#1f9a6a";
            rr(g, x - u * 0.5, y - hh * 0.42, u, hh * 0.84, u * 0.45);
            g.fillStyle = c;
            g.fill();
            g.fillStyle = "rgba(255,255,255,.55)";
            g.fillRect(x - u * 0.5, y - u * 0.13, u, u * 0.26);
            g.fillRect(x - u * 0.24, y - hh * 0.32, u * 0.2, hh * 0.25);
          }
        });
      }
    } else if (f < 27) {
      // Numbers on a red seal
      const n = f - 17;
      label(g, String(n), 0, -u * 2, u * 5.4, "#1d2233", "");
      rr(g, -u * 2.6, u * 1.6, u * 5.2, u * 3.3, u * 0.7);
      g.fillStyle = "#d2343c";
      g.fill();
      g.strokeStyle = "#fffaf0";
      g.lineWidth = u * 0.42;
      g.lineCap = "round";
      g.beginPath();
      for (const y of [2.5, 3.3, 4.1]) {
        g.moveTo(-u * 1.5, u * y);
        g.lineTo(u * 1.5, u * y);
      }
      g.moveTo(0, u * 2.3);
      g.lineTo(0, u * 4.3);
      g.stroke();
    } else {
      // Nine pictures: blossom, leaf, sun, moon, wave, mountain, fan, fish, cloud
      const k = f - 27, z = u * 3.1;
      if (k === 0) {
        for (let i = 0; i < 5; i++) disc(g, Math.cos(i * 1.2566 - 1.57) * z * 0.62, Math.sin(i * 1.2566 - 1.57) * z * 0.62, z * 0.5, i % 2 ? "#ff8fb8" : "#ff6f9f");
        disc(g, 0, 0, z * 0.34, "#ffd23f");
      } else if (k === 1) {
        g.fillStyle = "#1f9a6a";
        g.beginPath();
        g.moveTo(0, -z * 1.2);
        g.quadraticCurveTo(z * 1.25, 0, 0, z * 1.1);
        g.quadraticCurveTo(-z * 1.25, 0, 0, -z * 1.2);
        g.fill();
        g.strokeStyle = "#c9f2d4";
        g.lineWidth = u * 0.3;
        g.beginPath();
        g.moveTo(0, -z * 0.9);
        g.lineTo(0, z * 1.4);
        for (const y of [-0.3, 0.1, 0.5]) {
          g.moveTo(0, y * z);
          g.lineTo(z * 0.4, (y - 0.3) * z);
          g.moveTo(0, y * z);
          g.lineTo(-z * 0.4, (y - 0.3) * z);
        }
        g.stroke();
      } else if (k === 2) {
        g.strokeStyle = "#ff9a1c";
        g.lineWidth = u * 0.6;
        g.lineCap = "round";
        for (let i = 0; i < 10; i++) {
          g.beginPath();
          g.moveTo(Math.cos(i * 0.628) * z * 0.85, Math.sin(i * 0.628) * z * 0.85);
          g.lineTo(Math.cos(i * 0.628) * z * 1.2, Math.sin(i * 0.628) * z * 1.2);
          g.stroke();
        }
        disc(g, 0, 0, z * 0.62, "#ffc21a");
      } else if (k === 3) {
        disc(g, 0, 0, z, "#3b4fa8");
        disc(g, z * 0.42, -z * 0.2, z * 0.8, "#fffaf0");
        disc(g, z * 0.5, z * 0.1, z * 0.14, "#ffc21a");
        disc(g, z * 0.1, -z * 0.5, z * 0.1, "#ffc21a");
      } else if (k === 4) for (const r of [0, 1, 2]) {
        g.strokeStyle = ["#2258b8", "#2f8bff", "#7cc7ff"][r];
        g.lineWidth = u * 0.75;
        g.beginPath();
        for (let i = 0; i <= 20; i++) g.lineTo((i / 10 - 1) * z * 1.1, (r - 1) * z * 0.75 + Math.sin(i * 0.95) * z * 0.25);
        g.stroke();
      } else if (k === 5) {
        g.fillStyle = "#6a55b8";
        g.beginPath();
        g.moveTo(-z * 1.15, z);
        g.lineTo(-z * 0.1, -z);
        g.lineTo(z * 1.1, z);
        g.fill();
        g.fillStyle = "#ffffff";
        g.strokeStyle = "#6a55b8";
        g.beginPath();
        g.moveTo(-z * 0.1, -z);
        g.lineTo(z * 0.28, -z * 0.35);
        g.lineTo(z * 0.02, -z * 0.5);
        g.lineTo(-z * 0.18, -z * 0.3);
        g.lineTo(-z * 0.44, -z * 0.35);
        g.fill();
      } else if (k === 6) {
        for (let i = 0; i < 7; i++) {
          g.fillStyle = i % 2 ? "#ffd7c9" : "#e0453f";
          g.beginPath();
          g.moveTo(0, z);
          g.arc(0, z, z * 1.9, -2.5 + i * 0.27, -2.5 + (i + 1) * 0.27);
          g.fill();
        }
        disc(g, 0, z, z * 0.24, "#ffc21a");
      } else if (k === 7) {
        g.fillStyle = "#ff7a2f";
        g.beginPath();
        g.ellipse(-z * 0.15, 0, z * 0.9, z * 0.58, 0, 0, TAU);
        g.fill();
        g.beginPath();
        g.moveTo(z * 0.55, 0);
        g.lineTo(z * 1.25, -z * 0.6);
        g.lineTo(z * 1.25, z * 0.6);
        g.fill();
        disc(g, -z * 0.6, -z * 0.12, z * 0.13, "#1d2233");
        g.strokeStyle = "#ffd7b0";
        g.lineWidth = u * 0.35;
        g.beginPath();
        g.arc(-z * 0.25, 0, z * 0.38, -1, 1);
        g.moveTo(z * 0.3, -z * 0.3);
        g.arc(z * 0.05, 0, z * 0.38, -0.9, 0.9);
        g.stroke();
      } else {
        for (const [a, b, r] of [[-0.6, 0.2, 0.46], [0, -0.15, 0.62], [0.62, 0.2, 0.44], [0, 0.35, 0.5]]) disc(g, a * z, b * z, r * z, "#57b5e8");
        g.strokeStyle = "#2258b8";
        g.lineWidth = u * 0.4;
        for (const a of [-0.5, 0, 0.5]) {
          g.beginPath();
          g.moveTo(a * z, z * 0.95);
          g.lineTo(a * z - z * 0.14, z * 1.25);
          g.stroke();
        }
      }
    }
  }
  function layout() {
    const wide = cv.w > cv.h * 1.1;
    tw = Math.floor(Math.min((cv.w - 24) / (bw + 0.3), (cv.h - 64 - (wide ? 58 : 76)) / ((bh + 0.2) * 1.3), 84));
    ox = (cv.w - bw * tw) / 2 + dz() * 0.8;
    oy = 64 + (cv.h - 64 - (wide ? 58 : 76) - bh * th()) / 2 + dz() * 0.8;
  }
  function build() {
    const L = LAYOUTS[(h.level - 1) % LAYOUTS.length], R = seeded(h.level * 37 + 5);
    ts = [];
    L.s.forEach((s) => s((x, y, z) => ts.push({ x, y, z, f: 0, gone: 0, pop: 0, shake: 0, drop: 0 })));
    if (ts.length % 2) ts.pop();
    bw = Math.max(...ts.map((q) => q.x)) + 1;
    bh = Math.max(...ts.map((q) => q.y)) + 1;
    // Draw from the bottom layer up, and from the top-left corner down.
    ts.sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
    paintTiles(R);
    ts.forEach((q, i) => (q.drop = 0.25 + i * 0.008));
  }
  function take(a: number, b: number) {
    past.push([a, b]);
    combo = comboT > 0 ? combo + 1 : 1;
    comboT = 3.2;
    for (const k of [a, b]) {
      const [x, y] = at(ts[k]), o = ts[k === a ? b : a], [x2, y2] = at(o);
      flies.push({ f: ts[k].f, x, y, tx: (x + x2) / 2, ty: (y + y2) / 2, t: 0 });
      ts[k].gone = 1;
    }
    sel = -1;
    hint = null;
    h.sound.pop(Math.min(12, combo));
    h.coin(combo % 4 === 0 ? 1 : 0);
  }
  const shuffle = () => {
    paintTiles(Math.random);
    ts.forEach((q) => !q.gone && (q.pop = 1));
    sel = -1;
    hint = null;
    h.sound.whoosh();
  };
  const button = (id: string, s: string, x: number, y: number, w: number, c = "") => {
    hit.push({ id, x, y, w, h: 42 });
    rr(cv.g, x, y, w, 42, 14);
    cv.g.fillStyle = c || INK;
    cv.g.fill();
    cv.g.lineWidth = 1.5;
    cv.g.strokeStyle = "rgba(255,255,255,.35)";
    cv.g.stroke();
    label(cv.g, s, x + w / 2, y + 22, 16, "#fff", "");
  };
  return {
    reset() {
      sel = -1;
      past = [];
      flies = [];
      bits.list = [];
      hint = null;
      hints = 3;
      shuffles = 2;
      over = false;
      t = endT = pace = combo = comboT = used = 0;
      build();
      layout();
      h.stat(LAYOUTS[(h.level - 1) % LAYOUTS.length].name);
    },
    update(dt) {
      t += dt;
      comboT -= dt;
      bits.update(dt);
      for (const q of ts) {
        q.pop = Math.max(0, q.pop - dt * 3);
        q.shake = Math.max(0, q.shake - dt * 3);
        q.drop = Math.max(0, q.drop - dt);
      }
      for (const f of flies) {
        const was = f.t;
        f.t += dt * 3.2;
        if (was < 1 && f.t >= 1) bits.burst(f.tx + tw / 2, f.ty + th() / 2, ["#ffd23f", "#ffffff", "#ff8fb8"], 9, 240, 5);
      }
      flies = flies.filter((f) => f.t < 1);
      if (over) {
        if ((endT += dt) > 0.9) h.win(used === 0 ? 3 : used < 3 ? 2 : 1, "Garden cleared!");
        return;
      }
      const left = ts.filter((q) => !q.gone).length;
      if (!left) {
        over = true;
        for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.15 + i * 0.14), cv.h * 0.4, ["#ff6f9f", "#ffd23f", "#7ee0a0", "#57b5e8"], 14, 340, 7, { kind: "chip", life: 1.4 });
        return;
      }
      if (hintT > 0 && (hintT -= dt) <= 0) hint = null;
      const ps = pairs();
      if (!ps.length && !flies.length) {
        if (h.auto) shuffle();
        else if (shuffles > 0) {
          shuffles--;
          used++;
          h.toast("No pairs left. Shuffling!", true);
          shuffle();
        } else h.over("No pairs left");
        return;
      }
      if (h.auto) {
        pace += dt;
        if (t > 1.6 && pace > 0.55) {
          pace = 0;
          const p = ps.sort((a, b) => ts[b[0]].z + ts[b[1]].z - ts[a[0]].z - ts[a[1]].z)[0];
          take(...p);
        }
        return;
      }
      const i = h.input;
      if (!i.pressed) return;
      const b = hit.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id;
      if (b === "undo" && past.length) {
        const [p, q] = past.pop()!;
        for (const k of [p, q]) {
          ts[k].gone = 0;
          ts[k].pop = 1;
        }
        h.sound.whoosh();
      } else if (b === "hint" && hints > 0 && ps.length) {
        hints--;
        used++;
        hint = ps.sort((x, y) => ts[y[0]].z + ts[y[1]].z - ts[x[0]].z - ts[x[1]].z)[0];
        hintT = 3;
      } else if (b === "mix" && shuffles > 0) {
        shuffles--;
        used++;
        shuffle();
      }
      if (b) return;
      for (let k = ts.length - 1; k >= 0; k--) {
        const q = ts[k];
        if (q.gone) continue;
        const [x, y] = at(q);
        if (i.x < x || i.x > x + tw || i.y < y || i.y > y + th()) continue;
        if (!free(k)) {
          q.shake = 1;
          h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
          return;
        }
        if (sel === k) sel = -1;
        else if (sel >= 0 && ts[sel].f === q.f) take(sel, k);
        else {
          sel = k;
          h.sound.tone(520, 0.06, { type: "sine", vol: 0.25, to: 620 });
        }
        return;
      }
      sel = -1;
    },
    draw(dt) {
      const g = cv.g, H = th(), d = dz(), [c1, c2] = BACK[h.skin] ?? BACK.jade;
      cv.begin(dt);
      land.draw(cv, t * 5, t);
      vignette(cv, 0.35, "10,40,40");
      const px = ox - tw * 0.35 - d, py = oy - H * 0.22 - d;
      rr(g, px, py + 8, bw * tw + tw * 0.7, bh * H + H * 0.42, 22);
      g.fillStyle = "rgba(20,10,30,.35)";
      g.fill();
      rr(g, px, py, bw * tw + tw * 0.7, bh * H + H * 0.42, 22);
      g.fillStyle = "rgba(255,255,255,.2)";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "rgba(255,255,255,.4)";
      g.stroke();
      const open = h.auto ? null : new Set(ts.map((_, i) => i).filter(free));
      ts.forEach((q, i) => {
        if (q.gone) return;
        let [x, y] = at(q);
        if (q.drop > 0) y -= Math.pow(q.drop / 1.2, 2) * cv.h * 1.2 + q.drop * 20;
        x += Math.sin(q.shake * 25) * q.shake * 5;
        const s = sel === i, k = 1 + Math.sin(q.pop * Math.PI) * 0.12;
        if (s) y -= 4 + Math.sin(t * 6) * 2;
        g.save();
        g.translate(x + tw / 2, y + H / 2);
        g.scale(k, k);
        g.translate(-tw / 2, -H / 2);
        const r = tw * 0.13;
        g.fillStyle = "rgba(15,10,40,.25)";
        rr(g, d * 1.5, d * 1.7, tw, H, r);
        g.fill();
        rr(g, d, d, tw - 1, H - 1, r);
        g.fillStyle = c2;
        g.fill();
        rr(g, d * 0.66, d * 0.66, tw - 1, H - 1, r);
        g.fillStyle = c1;
        g.fill();
        rr(g, d * 0.34, d * 0.34, tw - 1, H - 1, r);
        g.fillStyle = "#d9cdb4";
        g.fill();
        rr(g, 0, 0, tw - 1, H - 1, r);
        const gr = g.createLinearGradient(0, 0, tw, H);
        gr.addColorStop(0, "#fffdf6");
        gr.addColorStop(1, "#f1e8d3");
        g.fillStyle = gr;
        g.fill();
        g.drawImage(art(q.f, tw), 0, 0, tw, H);
        if (open && !open.has(i)) {
          rr(g, 0, 0, tw - 1, H - 1, r);
          g.fillStyle = "rgba(40,40,80,.2)";
          g.fill();
        }
        const hot = hint && hint.includes(i);
        if (s || hot) {
          rr(g, 1, 1, tw - 3, H - 3, r);
          g.lineWidth = tw * 0.07;
          g.strokeStyle = s ? "#ff9a1c" : `rgba(40,170,255,${0.6 + Math.sin(t * 9) * 0.4})`;
          g.stroke();
        }
        g.restore();
      });
      for (const f of flies) {
        const e = ease(6, f.t), x = f.x + (f.tx - f.x) * e, y = f.y + (f.ty - f.y) * e - Math.sin(f.t * Math.PI) * 26;
        rr(g, x, y, tw, H, tw * 0.13);
        g.fillStyle = "#fffdf6";
        g.fill();
        g.strokeStyle = "#ffb81c";
        g.lineWidth = 4;
        g.stroke();
        g.drawImage(art(f.f, tw), x, y, tw, H);
      }
      bits.draw(g);
      hit = [];
      if (h.phase !== "play" || h.auto || over) return;
      const y = cv.h - 50, w = Math.min(112, (cv.w - 36) / 3), x = cv.w / 2 - w * 1.5 - 8;
      button("undo", "Undo", x, y, w);
      button("hint", `Hint ${hints}`, x + w + 8, y, w, hints ? "#2f8bff" : "");
      button("mix", `Shuffle ${shuffles}`, x + w * 2 + 16, y, w, shuffles ? "#e8742f" : "");
      label(g, `${ts.filter((q) => !q.gone).length / 2} pairs`, cv.w / 2, 46, 16, "#ffffff", "rgba(20,30,60,.7)");
    },
    poster() {
      h.level = 6;
      build();
      ts.forEach((q) => (q.drop = 0));
      tw = Math.min(cv.w / 6.6, cv.h / 5.4);
      ox = (cv.w - bw * tw) / 2;
      oy = (cv.h - bh * th()) / 2 + tw * 0.2;
      flies = [];
      bits.list = [];
      sel = ts.length - 2;
      const ph = h.phase;
      h.phase = "ready";
      this.draw(0);
      h.phase = ph;
    },
    resize(w, hh, dp) {
      cv.resize(w, hh, dp);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
