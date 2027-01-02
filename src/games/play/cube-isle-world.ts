import { THREE } from "../kit/three";
import { clamp, lerp, seeded } from "../kit/types";

/** World size in blocks, water level, and the chunk edge. */
export const W = 80, T = 36, SEA = 9, CH = 16, NC = W / CH, HALF = W / 2;
export const at = (x: number, y: number, z: number) => x + z * W + y * W * W;

/* ---------- block types ---------- */
export interface Kind { n: string; t: [number, number, number]; op: boolean; solid: boolean; hard: number; drop: number; c: string; place: boolean; glow?: number; plant?: boolean }
const k = (n: string, t: number | [number, number, number], c: string, hard: number, o: Partial<Kind> = {}): Kind => ({ n, t: typeof t === "number" ? [t, t, t] : t, op: true, solid: true, hard, drop: -1, c, place: true, ...o });
export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, SAND = 4, LOG = 5, LEAF = 6, PLANK = 7, BRICK = 8, GLASS = 9, COALORE = 10, GOLDORE = 11, GEMORE = 12, LAMP = 13, WATER = 14, FLOWER = 15, TUFT = 16, BED = 17, RED = 18, BLUE = 19, YELLOW = 20, WHITE = 21, ROOF = 22, PINK = 23, SNOW = 24, COAL = 25, GOLD = 26, GEM = 27, DAISY = 28;
export const KINDS: Kind[] = [
  k("Air", 0, "#fff", 0, { op: false, solid: false, place: false }),
  k("Grass", [0, 1, 2], "#6cc24a", 0.55, { drop: DIRT }), k("Dirt", 2, "#8a5a35", 0.5), k("Stone", 3, "#8d929c", 1.9), k("Sand", 4, "#ecd594", 0.5),
  k("Log", [6, 5, 6], "#7a5230", 0.95), k("Leaves", 7, "#4fa83f", 0.2, { op: false }), k("Planks", 8, "#c89355", 0.8), k("Stone bricks", 9, "#9aa0aa", 1.7), k("Glass", 10, "#d5f2ff", 0.3, { op: false }),
  k("Coal ore", 11, "#3a3d45", 2.2, { drop: COAL, place: false }), k("Gold ore", 12, "#ffcf3a", 2.8, { drop: GOLD, place: false }), k("Gem ore", 13, "#6ff5ff", 3.4, { drop: GEM, place: false, glow: 6 }),
  k("Lamp", 14, "#ffd06a", 0.4, { glow: 15 }), k("Water", 15, "#3fb4e8", 99, { op: false, solid: false, place: false }),
  k("Poppy", 16, "#ff4f5f", 0.05, { op: false, solid: false, plant: true }), k("Tall grass", 17, "#6cc24a", 0.05, { op: false, solid: false, plant: true, drop: 0 }), k("Bedrock", 18, "#333", 999, { place: false }),
  k("Red", 19, "#e8453c", 0.6), k("Blue", 20, "#3b82f0", 0.6), k("Yellow", 21, "#ffcf33", 0.6), k("White", 22, "#f6f4ee", 0.6), k("Roof tiles", 23, "#c9503a", 1.1), k("Blossom", 24, "#ff9ec4", 0.2, { op: false }),
  k("Snow", 25, "#f4fbff", 0.4), k("Coal", 26, "#2a2c33", 0, { place: false, solid: false, op: false }), k("Gold", 27, "#ffd23f", 2), k("Gem block", 28, "#5ff0ff", 2, { glow: 11 }), k("Daisy", 29, "#ffffff", 0.05, { op: false, solid: false, plant: true }),
];
KINDS.forEach((q, i) => q.drop < 0 && (q.drop = i));
const OP = KINDS.map((q) => q.op), GLOW = KINDS.map((q) => q.glow ?? 0);

/* ---------- pictures: 16 by 16 pixels each ---------- */
export const PX = 64;
const CELL = 128, COLS = 8, ROWS = 4;
export const sheet = (() => {
  let c: HTMLCanvasElement | null = null;
  return () => (c ??= paint());
})();
/** Where a tile sits on the sheet, in pixels. */
export const tileAt = (t: number): [number, number] => [(t % COLS) * CELL + 32, Math.floor(t / COLS) * CELL + 32];
function paint() {
  const c = document.createElement("canvas"), s = document.createElement("canvas"), q = seeded(7);
  c.width = COLS * CELL;
  c.height = ROWS * CELL;
  s.width = s.height = 16;
  const g = c.getContext("2d")!, p = s.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  const mix = (a: string, d: number) => {
    const n = parseInt(a.slice(1), 16), f = (v: number) => clamp(Math.round(v + d * 255), 0, 255);
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  const dot = (x: number, y: number, col: string, w = 1, h = 1) => {
    p.fillStyle = col;
    p.fillRect(x, y, w, h);
  };
  const noise = (a: string, n = 0.05, patch = 0.03) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) dot(x, y, mix(a, (q() - 0.5) * n * 2));
    for (let i = 0; i < 9; i++) {
      p.globalAlpha = 0.5;
      dot(Math.floor(q() * 14), Math.floor(q() * 15), mix(a, q() > 0.5 ? patch * 2 : -patch * 2), 2 + Math.floor(q() * 3), 1 + Math.floor(q() * 2));
      p.globalAlpha = 1;
    }
  };
  const ore = (a: string, b: string) => {
    noise("#8d929c", 0.035, 0.04);
    for (const [x, y] of [[2, 3], [9, 2], [5, 8], [12, 7], [3, 12], [10, 12]]) {
      dot(x, y, mix(a, -0.15), 3, 3);
      dot(x, y, a, 2, 2);
      dot(x, y, b);
    }
  };
  const wool = (a: string) => {
    noise(a, 0.022, 0.02);
    for (let i = 0; i < 16; i += 4) for (let j = 0; j < 16; j += 4) dot(i + ((j / 4) % 2) * 2, j, mix(a, -0.06), 2, 1);
    for (let i = 0; i < 16; i++) {
      dot(i, 15, mix(a, -0.09));
      dot(i, 0, mix(a, 0.05));
    }
  };
  const petals = (a: string, mid: string) => {
    for (let y = 7; y < 16; y++) dot(7, y, y % 3 ? "#3f9a3a" : "#56b548", 2, 1);
    dot(5, 11, "#56b548", 2, 2);
    dot(9, 9, "#4aa83f", 2, 2);
    dot(5, 3, a, 6, 5);
    dot(6, 2, a, 4, 7);
    dot(5, 3, mix(a, -0.12), 2, 1);
    dot(7, 4, mid, 2, 3);
  };
  const leaves = (a: string, b: string) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = q();
      if (v > 0.07) dot(x, y, v > 0.82 ? b : mix(a, (v - 0.5) * 0.17));
    }
  };
  const art: (() => void)[] = [
    () => {
      noise("#86c95e", 0.045, 0.035);
      for (let i = 0; i < 16; i++) dot(Math.floor(q() * 16), Math.floor(q() * 15), q() > 0.5 ? "#a0dc76" : "#72b650", 1, 2);
    },
    () => {
      noise("#8f5f39", 0.05, 0.05);
      for (let x = 0; x < 16; x++) {
        const h = 3 + Math.floor(q() * 3);
        for (let y = 0; y < h; y++) dot(x, y, mix("#86c95e", (q() - 0.5) * 0.1 - (y === h - 1 ? 0.1 : 0)));
      }
    },
    () => {
      noise("#8f5f39", 0.05, 0.05);
      for (let i = 0; i < 5; i++) dot(Math.floor(q() * 15), Math.floor(q() * 15), "#a9805a", 2, 1);
    },
    () => {
      noise("#8d929c", 0.03, 0.05);
      for (let i = 0; i < 5; i++) dot(Math.floor(q() * 10), Math.floor(q() * 15), "#767b86", 3 + Math.floor(q() * 4), 1);
    },
    () => noise("#eed79a", 0.03, 0.025),
    () => {
      for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) dot(x, y, mix("#7a5230", ((x * 7) % 5) * 0.022 - 0.04 + (q() - 0.5) * 0.04));
      for (let i = 0; i < 6; i++) dot(Math.floor(q() * 16), Math.floor(q() * 10), "#573719", 1, 5);
    },
    () => {
      noise("#c99b61", 0.02, 0.01);
      for (const r of [7, 5, 3, 1]) {
        p.strokeStyle = r % 4 === 3 ? "#7a5230" : "#a97a45";
        p.strokeRect(8 - r - 0.5, 8 - r - 0.5, r * 2, r * 2);
      }
      p.strokeStyle = "#6a4526";
      p.strokeRect(0.5, 0.5, 15, 15);
    },
    () => leaves("#62ab4e", "#93d070"),
    () => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) dot(x, y, mix("#c99256", (Math.floor(y / 4) % 2 ? 0.025 : -0.01) + (q() - 0.5) * 0.045));
      for (let y = 3; y < 16; y += 4) dot(0, y, "#8f6234", 16, 1);
      for (let r = 0; r < 4; r++) dot((r * 7 + 3) % 16, r * 4, "#8f6234", 1, 3);
    },
    () => {
      noise("#a3a8b2", 0.03, 0.03);
      for (let r = 0; r < 4; r++) {
        dot(0, r * 4 + 3, "#6e737e", 16, 1);
        dot((r % 2) * 4 + 3, r * 4, "#6e737e", 1, 3);
        dot((r % 2) * 4 + 11, r * 4, "#6e737e", 1, 3);
        dot(0, r * 4, "#bcc1ca", 3, 1);
      }
    },
    () => {
      p.strokeStyle = "#eafaff";
      p.strokeRect(0.5, 0.5, 15, 15);
      dot(3, 8, "#ffffff", 1, 3);
      for (let i = 0; i < 5; i++) {
        dot(3 + i, 7 - i, "#ffffff");
        dot(8 + i, 12 - i, "#dff5ff");
      }
    },
    () => ore("#34363e", "#6a6e7a"), () => ore("#ffc62e", "#fff0a0"), () => ore("#3fe6f5", "#e6ffff"),
    () => {
      noise("#ffd873", 0.03, 0.03);
      dot(3, 3, "#fff3c0", 10, 10);
      dot(5, 5, "#ffffff", 6, 6);
      p.strokeStyle = "#7a5230";
      p.strokeRect(0.5, 0.5, 15, 15);
      dot(7, 1, "#9a6a3a", 2, 2);
      dot(7, 13, "#9a6a3a", 2, 2);
    },
    () => noise("#3aa8e0", 0.02, 0.03),
    () => petals("#ff4f5f", "#ffe06a"),
    () => {
      for (let i = 0; i < 15; i++) {
        const x = 1 + Math.floor(q() * 14), h = 5 + Math.floor(q() * 9), l = Math.floor(q() * 3) - 1;
        for (let y = 0; y < h; y++) dot(clamp(x + (y > h * 0.6 ? l : 0), 0, 15), 15 - y, mix("#7cc456", (y / h) * 0.16 - 0.05));
      }
    },
    () => noise("#3b3f49", 0.07, 0.06),
    () => wool("#e5483f"), () => wool("#3f86ee"), () => wool("#ffcd33"), () => wool("#f4f2ec"),
    () => {
      for (let r = 0; r < 4; r++) for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) dot(x, r * 4 + y, mix("#cf5a3f", (q() - 0.5) * 0.04 - (y === 3 ? 0.13 : y === 0 ? -0.04 : 0) - ((x + (r % 2) * 2) % 4 === 0 ? 0.08 : 0)));
    },
    () => leaves("#ff9cc2", "#ffd6e6"),
    () => noise("#f1f8fd", 0.014, 0.012),
    () => {
      dot(3, 5, "#6a7080", 10, 7);
      dot(5, 3, "#6a7080", 6, 11);
      dot(4, 5, "#353944", 8, 7);
      dot(5, 4, "#40444f", 6, 9);
      dot(6, 5, "#8a92a5", 3, 2);
      dot(9, 9, "#4c5160", 2, 2);
    },
    () => {
      noise("#ffd23f", 0.03, 0.03);
      p.strokeStyle = "#c98f16";
      p.strokeRect(0.5, 0.5, 15, 15);
      dot(2, 2, "#fff3b0", 6, 1);
      dot(2, 2, "#fff3b0", 1, 6);
    },
    () => {
      noise("#45dff0", 0.03, 0.03);
      p.strokeStyle = "#1899b0";
      p.strokeRect(0.5, 0.5, 15, 15);
      for (let i = 0; i < 6; i++) dot(4 + i, 9 - i, "#e4ffff", 2, 1);
      dot(10, 10, "#b6fbff", 2, 2);
    },
    () => petals("#ffffff", "#ffc832"),
  ];
  art.forEach((f, t) => {
    p.clearRect(0, 0, 16, 16);
    p.lineWidth = 1;
    f();
    const [x, y] = tileAt(t);
    // A wrapped border round each tile keeps its neighbours out when it is small.
    g.save();
    g.beginPath();
    g.rect(x - 32, y - 32, CELL, CELL);
    g.clip();
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) g.drawImage(s, x + i * PX, y + j * PX, PX, PX);
    g.restore();
  });
  return c;
}
export const uvOf = (t: number, u: number, v: number): [number, number] => {
  const [x, y] = tileAt(t);
  return [(x + 0.4 + u * (PX - 0.8)) / (COLS * CELL), 1 - (y + 0.4 + (1 - v) * (PX - 0.8)) / (ROWS * CELL)];
};

/* ---------- making an island ---------- */
function noiser(seed: number) {
  const q = seeded(seed), P = new Uint16Array(4096).map(() => q() * 65535);
  const h = (x: number, y: number, z: number) => P[(x * 73 + y * 1031 + z * 359 + 40000) & 4095] / 65535, s = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number, z = 0) => {
    const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), u = s(x - a), v = s(y - b), w = s(z - c);
    const f = (k: number) => lerp(lerp(h(a, b, k), h(a + 1, b, k), u), lerp(h(a, b + 1, k), h(a + 1, b + 1, k), u), v);
    return w ? lerp(f(c), f(c + 1), w) : f(c);
  };
}
export class World {
  b = new Uint8Array(W * W * T);
  sky = new Uint8Array(W * W * T);
  lamp = new Uint8Array(W * W * T);
  top = new Int16Array(W * W);
  base: Uint8Array;
  dirty = new Set<number>();
  home: [number, number] = [HALF, HALF];
  constructor(public seed: number) {
    const n = noiser(seed), q = seeded(seed + 9), B = this.b, H: number[] = [];
    const pa = q() * 6.28, px = HALF + Math.cos(pa) * 17, pz = HALF + Math.sin(pa) * 17;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      const dx = (x - HALF) / HALF, dz = (z - HALF) / HALF, r = Math.hypot(dx, dz) + (n(x * 0.07, z * 0.07) - 0.5) * 0.42, land = clamp((0.86 - r) * 2.6, 0, 1), hill = Math.max(0, 1 - Math.hypot(x - px, z - pz) / 17);
      let h = 3 + land * 9.4 + land * (n(x * 0.055 + 9, z * 0.055) * 5 + n(x * 0.13, z * 0.13 + 5) * 2 - 2.4) + land * hill ** 1.5 * (15 + n(x * 0.16, z * 0.16, 3) * 7);
      h = clamp(Math.round(h), 2, T - 8);
      H.push(h);
      for (let y = 0; y <= Math.max(h, SEA); y++) {
        let b = y > h ? WATER : y === h ? (h <= SEA + 1 ? SAND : h > 23 ? SNOW : h > 20 && n(x * 0.3, z * 0.3) > 0.45 ? STONE : GRASS) : y > h - 3 ? (h <= SEA + 1 ? SAND : h > 20 ? STONE : DIRT) : STONE;
        if (y === 0) b = BED;
        else if (b === STONE && y < h - 2) {
          const v = q();
          if (v < 0.022) b = COALORE;
          else if (v < 0.033 && y < 12) b = GOLDORE;
          else if (v < 0.037 && y < 7) b = GEMORE;
        }
        // Winding caves, kept away from the sea floor.
        if (y > 1 && y <= h && (h > SEA + 2 || y < h - 4)) {
          const a = n(x * 0.09, y * 0.13, z * 0.09), c = n(x * 0.09 + 40, y * 0.13, z * 0.09 + 20);
          if (Math.abs(a - 0.5) < 0.055 && Math.abs(c - 0.5) < 0.075) b = AIR;
        }
        B[at(x, y, z)] = b;
      }
    }
    const put = (x: number, y: number, z: number, b: number) => x >= 0 && z >= 0 && x < W && z < W && y < T && !B[at(x, y, z)] && (B[at(x, y, z)] = b);
    const tree = (x: number, z: number) => {
      const y = H[x + z * W] + 1, t = 4 + Math.floor(q() * 3), leaf = n(x * 0.05 + 70, z * 0.05) > 0.6 ? PINK : LEAF;
      for (let i = 0; i < t; i++) B[at(x, y + i, z)] = LOG;
      for (let j = -2; j <= 2; j++) for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) {
        const d = Math.hypot(a, c, j * 1.15);
        if (d < 2.55 - q() * 0.35) put(x + a, y + t - 1 + j, z + c, leaf);
      }
    };
    for (let z = 3; z < W - 3; z++) for (let x = 3; x < W - 3; x++) {
      const h = H[x + z * W], g = B[at(x, h, z)] === GRASS;
      if (!g || h > 22) continue;
      const near = Math.hypot(x - HALF, z - HALF) < 7, v = q();
      if (!near && v < 0.006 + n(x * 0.08, z * 0.08 + 30) ** 3 * 0.1 && !B[at(x, h + 1, z)]) tree(x, z);
      else if (v > 0.985) put(x, h + 1, z, FLOWER);
      else if (v > 0.968) put(x, h + 1, z, DAISY);
      else if (v > 0.84) put(x, h + 1, z, TUFT);
    }
    // An old stone ring on the highest ground, with something shining in it.
    let bx = HALF, bz = HALF;
    H.forEach((h, i) => {
      const x = i % W, z = Math.floor(i / W);
      if (x > 6 && z > 6 && x < W - 6 && z < W - 6 && h > H[bx + bz * W]) [bx, bz] = [x, z];
    });
    const ph = H[bx + bz * W];
    for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) {
      if (Math.hypot(a, c) > 3.4) continue;
      for (let y = ph - 4; y < ph; y++) B[at(bx + a, y, bz + c)] = STONE;
      B[at(bx + a, ph, bz + c)] = BRICK;
      for (let y = ph + 1; y < Math.min(T, ph + 7); y++) B[at(bx + a, y, bz + c)] = Math.abs(a) === 2 && Math.abs(c) === 2 && y < ph + 3 + ((a + c) & 1) + (a > 0 ? 1 : 0) ? BRICK : AIR;
    }
    B[at(bx, ph + 1, bz)] = GEM;
    // Start on dry, open ground near the middle.
    let best = 99;
    for (let z = 20; z < 60; z++) for (let x = 20; x < 60; x++) {
      const h = H[x + z * W];
      if (B[at(x, h, z)] !== GRASS || B[at(x, h + 1, z)] === LOG || B[at(x, h + 2, z)]) continue;
      const d = Math.hypot(x - HALF, z - HALF);
      if (d < best) {
        best = d;
        this.home = [x, z];
      }
    }
    this.base = B.slice();
    this.light();
  }
  get(x: number, y: number, z: number) {
    return y < 0 ? BED : x < 0 || z < 0 || x >= W || z >= W || y >= T ? AIR : this.b[at(x, y, z)];
  }
  mark(x: number, z: number) {
    for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) {
      const i = Math.floor((x + a) / CH), j = Math.floor((z + c) / CH);
      if (i >= 0 && j >= 0 && i < NC && j < NC) this.dirty.add(i + j * NC);
    }
  }
  set(x: number, y: number, z: number, b: number, quiet = false) {
    if (x < 0 || z < 0 || y < 0 || x >= W || z >= W || y >= T) return;
    this.b[at(x, y, z)] = b;
    this.mark(x, z);
    if (!quiet) this.light();
  }
  /** Flood daylight and lamplight through everything that is not solid. */
  light() {
    const { b, top } = this, S = new Uint8Array(b.length), L = new Uint8Array(b.length), WW = W * W;
    let Q: number[] = [];
    for (let i = 0; i < WW; i++) {
      let y = T - 1, v = 15;
      while (y >= 0 && !OP[b[i + y * WW]] && b[i + y * WW] !== WATER && b[i + y * WW] !== LEAF && b[i + y * WW] !== PINK) S[i + y-- * WW] = 15;
      top[i] = y;
      while (y >= 0 && v > 1 && !OP[b[i + y * WW]]) {
        v -= b[i + y * WW] === WATER ? 1 : 2;
        S[i + y * WW] = Math.max(0, v);
        Q.push(i + y-- * WW);
      }
    }
    for (let i = 0; i < WW; i++) {
      // Only cells beside something darker can spread.
      const x = i % W, z = (i / W) | 0, m = Math.max(x ? top[i - 1] : 0, x < W - 1 ? top[i + 1] : 0, z ? top[i - W] : 0, z < W - 1 ? top[i + W] : 0);
      for (let y = top[i] + 1; y <= m + 1 && y < T; y++) Q.push(i + y * WW);
    }
    const flood = (A: Uint8Array) => {
      while (Q.length) {
        const N: number[] = [];
        for (const i of Q) {
          const v = A[i] - 1;
          if (v < 1) continue;
          const x = i % W, z = ((i / W) | 0) % W, y = (i / WW) | 0;
          for (let d = 0; d < 6; d++) {
            if ((d === 0 && !x) || (d === 1 && x === W - 1) || (d === 2 && !z) || (d === 3 && z === W - 1) || (d === 4 && !y) || (d === 5 && y === T - 1)) continue;
            const j = i + [-1, 1, -W, W, -WW, WW][d];
            if (OP[b[j]] || A[j] >= v) continue;
            A[j] = v;
            N.push(j);
          }
        }
        Q = N;
      }
    };
    flood(S);
    for (let i = 0; i < b.length; i++) if (GLOW[b[i]]) {
      L[i] = GLOW[b[i]];
      Q.push(i);
    }
    flood(L);
    for (let i = 0; i < b.length; i++) if (S[i] !== this.sky[i] || L[i] !== this.lamp[i]) {
      this.mark(i % W, ((i / W) | 0) % W);
      // The rest of this chunk row needs no second look.
    }
    this.sky = S;
    this.lamp = L;
  }
  /** What the player changed, as text. */
  save() {
    const o: string[] = [];
    let last = 0;
    for (let i = 0; i < this.b.length; i++) if (this.b[i] !== this.base[i]) {
      o.push((i - last).toString(36) + "." + this.b[i].toString(36));
      last = i;
    }
    return o.join(" ");
  }
  load(s: string) {
    let i = 0;
    for (const p of s.split(" ")) {
      const [d, b] = p.split(".").map((v) => parseInt(v, 36));
      if (!(d >= 0) || !KINDS[b]) continue;
      i += d;
      if (i < this.b.length) this.b[i] = b;
    }
    for (let c = 0; c < NC * NC; c++) this.dirty.add(c);
    this.light();
  }
}

/* ---------- turning blocks into triangles ---------- */
const FACES = ([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const).map((n) => {
  const v = n[1] ? [0, 0, -n[1]] : [0, 1, 0], u = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]];
  return { n, u, v, side: n[1] > 0 ? 0 : n[1] < 0 ? 2 : 1 };
});
const QUAD = [[-1, -1], [1, -1], [1, 1], [-1, 1]], AO = [0.42, 0.64, 0.83, 1];
class Out {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  c: number[] = [];
  l: number[] = [];
  i: number[] = [];
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute("lamp", new THREE.Float32BufferAttribute(this.l, 1));
    g.setIndex(this.i);
    return g;
  }
}
export function build(w: World, ci: number, cj: number) {
  const solid = new Out(), plant = new Out(), water = new Out(), { b, sky, lamp } = w;
  const bright = (v: number) => 0.045 + 0.955 * (v / 15) ** 1.7;
  for (let y = 0; y < T; y++) for (let z = cj * CH; z < (cj + 1) * CH; z++) for (let x = ci * CH; x < (ci + 1) * CH; x++) {
    const i = at(x, y, z), id = b[i];
    if (!id) continue;
    const K = KINDS[id];
    if (K.plant) {
      const s = bright(sky[i]), l = lamp[i] / 15, j = ((x * 7 + z * 13) % 5) * 0.05 - 0.1;
      for (const a of [0.785, 2.356]) {
        const n = plant.p.length / 3, dx = Math.cos(a) * 0.48, dz = Math.sin(a) * 0.48;
        for (const [u, v] of QUAD) {
          plant.p.push(x + 0.5 + dx * u + j - HALF, y + (v + 1) * 0.45, z + 0.5 + dz * u + j - HALF);
          plant.n.push(0, 1, 0);
          plant.t.push(...uvOf(K.t[1], (u + 1) / 2, (v + 1) / 2));
          plant.c.push(s, s, s);
          plant.l.push(l);
        }
        plant.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
      continue;
    }
    for (const f of FACES) {
      const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2], o = w.get(nx, ny, nz);
      if (id === WATER) {
        if (f.side || o === WATER || OP[o]) continue;
        const n = water.p.length / 3, s = bright(sky[at(x, Math.min(T - 1, y + 1), z)]);
        for (const [u, v] of QUAD) {
          water.p.push(x + 0.5 + u * 0.5 - HALF, y + 0.86, z + 0.5 - v * 0.5 - HALF);
          water.n.push(0, 1, 0);
          water.t.push(0, 0);
          water.c.push(s, s, s);
          water.l.push(lamp[at(x, Math.min(T - 1, y + 1), z)] / 15);
        }
        water.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
        continue;
      }
      if (OP[o] || o === id || (ny < 0) || (KINDS[o].solid && !OP[o] && !OP[id] && (id === LEAF || id === PINK) && (o === LEAF || o === PINK))) continue;
      const n = solid.p.length / 3, ao: number[] = [];
      for (const [su, sv] of QUAD) {
        const ax = nx + f.u[0] * su, ay = ny + f.u[1] * su, az = nz + f.u[2] * su, cx = nx + f.v[0] * sv, cy = ny + f.v[1] * sv, cz = nz + f.v[2] * sv, dx = ax + f.v[0] * sv, dy = ay + f.v[1] * sv, dz = az + f.v[2] * sv;
        const A = OP[w.get(ax, ay, az)], C = OP[w.get(cx, cy, cz)], D = OP[w.get(dx, dy, dz)], q = A && C ? 0 : 3 - +A - +C - +D;
        let s = 0, l = 0, m = 0;
        const add = (p: number, r: number, t: number) => {
          m++;
          if (p < 0 || t < 0 || p >= W || t >= W || r >= T) s += 15;
          else if (r >= 0) {
            s += sky[at(p, r, t)];
            l += lamp[at(p, r, t)];
          }
        };
        add(nx, ny, nz);
        if (!A) add(ax, ay, az);
        if (!C) add(cx, cy, cz);
        if (!D && !(A && C)) add(dx, dy, dz);
        const br = bright(s / m) * AO[q];
        ao.push(q + s / m / 30);
        solid.p.push(x + 0.5 + (f.n[0] + f.u[0] * su + f.v[0] * sv) / 2 - HALF, y + 0.5 + (f.n[1] + f.u[1] * su + f.v[1] * sv) / 2, z + 0.5 + (f.n[2] + f.u[2] * su + f.v[2] * sv) / 2 - HALF);
        solid.n.push(...f.n);
        solid.t.push(...uvOf(K.t[f.side], (su + 1) / 2, (sv + 1) / 2));
        solid.c.push(br, br, br);
        solid.l.push(K.glow ? (id === LAMP ? 1.25 : 0.95) : (l / m / 15) * (0.5 + AO[q] * 0.5));
      }
      // Split the square the way that keeps corner shading even.
      if (ao[0] + ao[2] < ao[1] + ao[3]) solid.i.push(n + 1, n + 2, n + 3, n + 1, n + 3, n);
      else solid.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  return [solid, plant, water].map((o) => o.geo());
}
/** One loose block, for the hand. */
export function cube(id: number, s: number) {
  const o = new Out(), K = KINDS[id];
  if (K.plant || !K.place) {
    for (const [u, v] of QUAD) {
      o.p.push((u * s) / 1.4, (v * s) / 1.4, 0);
      o.n.push(0, 0.7, 0.7);
      o.t.push(...uvOf(K.t[1], (u + 1) / 2, (v + 1) / 2));
      o.c.push(1, 1, 1);
      o.l.push(0.1);
    }
    o.i.push(0, 1, 2, 0, 2, 3);
    return o.geo();
  }
  for (const f of FACES) {
    const n = o.p.length / 3, sh = f.side === 0 ? 1 : f.side === 2 ? 0.5 : f.n[0] ? 0.72 : 0.86;
    for (const [su, sv] of QUAD) {
      o.p.push(...[0, 1, 2].map((a) => ((f.n[a] + f.u[a] * su + f.v[a] * sv) * s) / 2));
      o.n.push(...f.n);
      o.t.push(...uvOf(K.t[f.side], (su + 1) / 2, (sv + 1) / 2));
      o.c.push(sh, sh, sh);
      o.l.push(K.glow ? 1 : 0.35);
    }
    o.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  return o.geo();
}
/** The demo house, block by block from the ground up. */
export function cottage(w: World): { list: [number, number, number, number][]; x: number; z: number; y: number } {
  // The flattest spot near the shore.
  let bs = 1e9, X = HALF, Z = HALF;
  for (let z = 14; z < W - 24; z++) for (let x = 14; x < W - 24; x++) {
    let lo = 99, hi = 0;
    for (let c = 0; c < 11; c += 2) for (let a = 0; a < 11; a += 2) {
      const h = w.top[x + a + (z + c) * W];
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    const s = (hi - lo) * 8 + Math.abs(hi - SEA - 3) * 2 + Math.hypot(x - HALF, z - HALF - 10) * 0.25 + (lo <= SEA ? 99 : 0);
    if (s < bs) [bs, X, Z] = [s, x, z];
  }
  const y0 = w.top[X + 5 + (Z + 5) * W];
  for (let c = -2; c < 14; c++) for (let a = -2; a < 13; a++) for (let y = 1; y < T; y++) {
    const e = a < 0 || c < 0 || a > 10 || c > 11, g = w.get(X + a, y, Z + c);
    if (e && g !== LOG && g !== LEAF && g !== PINK) continue;
    w.set(X + a, y, Z + c, y > y0 ? AIR : y === y0 ? GRASS : DIRT, true);
  }
  // Open ground in front, so nothing stands between the house and the camera.
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) if (z > Z + 3 && Math.hypot(x - X - 5, z - Z - 5) < 21) for (let y = 1; y < T; y++) {
    const g = w.get(x, y, z);
    if (g === LOG || g === LEAF || g === PINK) w.set(x, y, z, AIR, true);
  }
  const L: [number, number, number, number][] = [], p = (a: number, y: number, c: number, b: number) => L.push([X + a, y0 + y, Z + c, b]);
  for (let c = 1; c < 8; c++) for (let a = 1; a < 10; a++) p(a, 0, c, a === 1 || a === 9 || c === 1 || c === 7 ? BRICK : PLANK);
  for (let y = 1; y < 5; y++) for (let c = 1; c < 8; c++) for (let a = 1; a < 10; a++) {
    if (a !== 1 && a !== 9 && c !== 1 && c !== 7) continue;
    const corner = (a === 1 || a === 9) && (c === 1 || c === 7), door = c === 7 && a === 5 && y < 3, win = (y === 2 || y === 3) && ((c === 7 && (a === 3 || a === 7)) || (c === 1 && (a === 3 || a === 7)) || ((a === 1 || a === 9) && (c === 4 || c === 3)));
    if (!door) p(a, y, c, corner ? LOG : win ? GLASS : y === 1 ? BRICK : y === 4 ? LOG : WHITE);
  }
  for (let r = 0; r < 5; r++) for (let a = 0; a < 11; a++) {
    p(a, 4 + r, r, ROOF);
    if (r < 4) p(a, 4 + r, 8 - r, ROOF);
    if ((a === 1 || a === 9) && r) for (let c = r + 1; c < 8 - r; c++) p(a, 4 + r, c, PLANK);
  }
  for (let y = 5; y < 10; y++) p(8, y, 2, BRICK);
  for (const a of [4, 6]) p(a, 3, 8, LAMP);
  for (let c = 8; c < 12; c++) p(5, 0, c, SAND);
  for (const a of [2, 8]) {
    for (let y = 1; y < 3; y++) p(a, y, 11, LOG);
    p(a, 3, 11, LAMP);
  }
  for (const [a, c, b] of [[1, 8, FLOWER], [2, 8, DAISY], [3, 8, FLOWER], [7, 8, DAISY], [8, 8, FLOWER], [9, 8, DAISY], [3, 10, TUFT], [7, 10, FLOWER], [4, 11, DAISY], [6, 11, TUFT]]) p(a, 1, c, b);
  p(5, 3, 4, LAMP);
  return { list: L, x: X + 5 - HALF, z: Z + 5 - HALF, y: y0 };
}
