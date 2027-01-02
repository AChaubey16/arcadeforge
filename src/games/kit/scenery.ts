import { shade, type Canvas2, type Ctx } from "./two";
import { TAU, seeded } from "./types";

export type Deco = "none" | "pines" | "trees" | "mesa" | "city" | "peaks" | "palms" | "domes" | "reeds";
export interface Ridge {
  /** How much it moves with the camera. */
  par: number;
  /** Height of its middle, as a share of the screen from the top. */
  base: number;
  /** Bumpiness, as a share of the screen height. */
  amp: number;
  color: string;
  deco?: Deco;
  /** Haze at the foot of the layer. */
  haze?: string;
}
export interface Theme {
  sky: [number, string][];
  sun?: { x: number; y: number; r: number; c: string; moon?: boolean };
  clouds?: string;
  stars?: number;
  ridges: Ridge[];
}

/** Painted backgrounds with depth: every layer is drawn once, then only slides. */
export class Scenery {
  private tiles: { cv: HTMLCanvasElement; par: number; w: number }[] = [];
  private back: HTMLCanvasElement | null = null;
  private key = "";
  constructor(private theme: Theme, private seed = 1) {}
  set(theme: Theme, seed = 1) {
    if (theme === this.theme && seed === this.seed) return;
    this.theme = theme;
    this.seed = seed;
    this.key = "";
  }
  private build(w: number, h: number) {
    const th = this.theme, q = Math.min(1.5, window.devicePixelRatio || 1);
    const mk = (W: number, H: number) => {
      const c = document.createElement("canvas");
      c.width = Math.ceil(W * q);
      c.height = Math.ceil(H * q);
      const g = c.getContext("2d")!;
      g.scale(q, q);
      return [c, g] as const;
    };
    const [bc, b] = mk(w, h), R = seeded(this.seed + 11);
    const gr = b.createLinearGradient(0, 0, 0, h);
    th.sky.forEach(([o, c]) => gr.addColorStop(o, c));
    b.fillStyle = gr;
    b.fillRect(0, 0, w, h);
    for (let i = 0; i < (th.stars ?? 0); i++) {
      b.globalAlpha = 0.3 + R() * 0.7;
      b.fillStyle = "#fff";
      b.beginPath();
      b.arc(R() * w, R() * h * 0.75, 0.5 + R() * R() * 1.7, 0, TAU);
      b.fill();
    }
    b.globalAlpha = 1;
    if (th.sun) {
      const { x, y, r, c, moon } = th.sun, sx = x * w, sy = y * h, sr = r * h;
      for (const [k, a] of [[6, 0.34], [2.6, 0.4]]) {
        const s = b.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * k);
        s.addColorStop(0, hexA(c, a));
        s.addColorStop(1, hexA(c, 0));
        b.fillStyle = s;
        b.fillRect(0, 0, w, h);
      }
      if (!moon) {
        // Faint rays fanning out.
        b.save();
        b.translate(sx, sy);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + R() * 0.3, d = Math.max(w, h);
          const s = b.createRadialGradient(0, 0, sr, 0, 0, d);
          s.addColorStop(0, hexA(c, 0.12));
          s.addColorStop(1, hexA(c, 0));
          b.fillStyle = s;
          b.beginPath();
          b.moveTo(0, 0);
          b.lineTo(Math.cos(a) * d, Math.sin(a) * d);
          b.lineTo(Math.cos(a + 0.16) * d, Math.sin(a + 0.16) * d);
          b.fill();
        }
        b.restore();
      }
      const s = b.createRadialGradient(sx - sr * 0.3, sy - sr * 0.3, 0, sx, sy, sr);
      s.addColorStop(0, "#ffffff");
      s.addColorStop(1, c);
      b.fillStyle = s;
      b.beginPath();
      b.arc(sx, sy, sr, 0, TAU);
      b.fill();
      if (moon) for (const [a, d, k] of [[0.3, -0.2, 0.2], [-0.35, 0.25, 0.15], [0.1, 0.45, 0.11]]) {
        b.fillStyle = "rgba(90,90,140,.16)";
        b.beginPath();
        b.arc(sx + a * sr, sy + d * sr, k * sr, 0, TAU);
        b.fill();
      }
    }
    this.back = bc;
    this.tiles = [];
    if (th.clouds) {
      const W = Math.max(w * 1.3, 1100), [c, g] = mk(W, h);
      const n = 7;
      for (let i = 0; i < n; i++) {
        const x = ((i + R() * 0.6) / n) * W, y = h * (0.06 + R() * 0.34), z = (0.5 + R() * 0.8) * Math.min(1.15, h / 620);
        for (const dx of [0, -W, W]) cloud(g, x + dx, y, z, th.clouds, i);
      }
      this.tiles.push({ cv: c, par: 0.05, w: W });
    }
    th.ridges.forEach((rg, k) => {
      const W = Math.max(w * 1.25, 1300), [c, g] = mk(W, h), S = seeded(this.seed * 31 + k * 7 + 3);
      const A = [S() * TAU, S() * TAU, S() * TAU], f = (x: number) => h * rg.base - (Math.sin((x / W) * TAU * 2 + A[0]) * 0.55 + Math.sin((x / W) * TAU * 5 + A[1]) * 0.3 + Math.sin((x / W) * TAU * 9 + A[2]) * 0.15) * rg.amp * h;
      deco(g, rg, f, W, h, S);
      if (rg.deco !== "city") {
        const body = g.createLinearGradient(0, h * (rg.base - rg.amp), 0, h);
        body.addColorStop(0, shade(rg.color, 0.1));
        body.addColorStop(0.35, rg.color);
        body.addColorStop(1, rg.haze ?? shade(rg.color, -0.2));
        g.fillStyle = body;
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= W; x += 8) g.lineTo(x, f(x));
        g.lineTo(W, h);
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = "rgba(255,255,255,.16)";
        g.beginPath();
        for (let x = 0; x <= W; x += 8) g.lineTo(x, f(x) + 1);
        g.stroke();
      }
      if (rg.haze) {
        const s = g.createLinearGradient(0, h * rg.base, 0, h);
        s.addColorStop(0, hexA(rg.haze, 0));
        s.addColorStop(1, hexA(rg.haze, 0.65));
        g.globalCompositeOperation = "source-atop";
        g.fillStyle = s;
        g.fillRect(0, 0, W, h);
        g.globalCompositeOperation = "source-over";
      }
      this.tiles.push({ cv: c, par: rg.par, w: W });
    });
  }
  draw(cv: Canvas2, scroll = 0, t = 0, lift = 0) {
    const key = `${cv.w}x${cv.h}`;
    if (key !== this.key) {
      this.build(cv.w, cv.h);
      this.key = key;
    }
    const g = cv.g;
    g.drawImage(this.back!, -12, -12, cv.w + 24, cv.h + 24);
    for (const l of this.tiles) {
      const o = (((scroll * l.par + (l.par <= 0.05 ? t * 6 : 0)) % l.w) + l.w) % l.w, y = lift * l.par;
      for (let x = -o - 20; x < cv.w + 20; x += l.w - 1) g.drawImage(l.cv, x, y, l.w, cv.h);
    }
  }
}

export function hexA(c: string, a: number) {
  const n = parseInt(c.slice(1, 7), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
function cloud(g: Ctx, x: number, y: number, z: number, c: string, i: number) {
  const p = [[-62, 10, 24], [-34, -6, 33], [2, -18, 42], [38, -4, 32], [66, 10, 22], [0, 8, 34]];
  g.globalAlpha = 0.9;
  for (const [pass, dy] of [[0, 7], [1, 0]]) for (const [a, b, r] of p) {
    g.fillStyle = pass ? c : shade(c, -0.12);
    g.beginPath();
    g.ellipse(x + a * z * (i % 2 ? 1 : -1), y + (b + dy) * z, r * z * 1.1, r * z * 0.8, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
}
function deco(g: Ctx, rg: Ridge, f: (x: number) => number, W: number, h: number, R: () => number) {
  const u = h / 620, d = rg.deco ?? "none", c = rg.color;
  // Keep clear of the seam.
  const along = (step: number, fn: (x: number, i: number) => void) => {
    const n = Math.round(W / step);
    for (let i = 0; i < n; i++) fn(((i + 0.25 + R() * 0.5) / n) * W, i);
  };
  const wrap = (x: number, r: number, fn: (x: number) => void) => {
    fn(x);
    if (x < r) fn(x + W);
    if (x > W - r) fn(x - W);
  };
  if (d === "pines") along(46 * u, (x0) => {
    const z = (34 + R() * 42) * u;
    wrap(x0, z, (x) => {
      const y = f(((x % W) + W) % W) + 6;
      for (let k = 0; k < 3; k++) {
        const w = z * (0.5 - k * 0.12), b = y - z * k * 0.42;
        g.fillStyle = shade(c, -0.1 + k * 0.07);
        g.beginPath();
        g.moveTo(x - w, b);
        g.lineTo(x, b - z * 0.8);
        g.lineTo(x + w, b);
        g.fill();
        g.fillStyle = "rgba(0,0,0,.1)";
        g.beginPath();
        g.moveTo(x, b - z * 0.8);
        g.lineTo(x + w, b);
        g.lineTo(x + w * 0.1, b);
        g.fill();
      }
    });
  });
  else if (d === "trees") along(72 * u, (x0) => {
    const z = (22 + R() * 24) * u;
    wrap(x0, z * 2, (x) => {
      const y = f(((x % W) + W) % W) + 4;
      g.fillStyle = "rgba(70,45,40,.75)";
      g.fillRect(x - z * 0.1, y - z * 1.1, z * 0.2, z * 1.2);
      for (const [a, b, r, k] of [[0.35, -1.25, 0.62, -0.16], [-0.4, -1.3, 0.66, -0.08], [0, -1.75, 0.75, 0.04], [-0.14, -1.9, 0.42, 0.16]]) {
        g.fillStyle = shade(c, k);
        g.beginPath();
        g.arc(x + a * z, y + b * z, r * z, 0, TAU);
        g.fill();
      }
    });
  });
  else if (d === "mesa") along(250 * u, (x0) => {
    const w = (90 + R() * 110) * u, H = (80 + R() * 150) * u;
    wrap(x0, w, (x) => {
      const y = f(((x % W) + W) % W) + 30 * u;
      const s = g.createLinearGradient(x - w, 0, x + w, 0);
      s.addColorStop(0, shade(c, 0.2));
      s.addColorStop(0.55, c);
      s.addColorStop(1, shade(c, -0.16));
      g.fillStyle = s;
      const poly = () => {
        g.beginPath();
        g.moveTo(x - w * 0.75, y);
        g.lineTo(x - w * 0.56, y - H * 0.52);
        g.lineTo(x - w * 0.5, y - H * 0.55);
        g.lineTo(x - w * 0.44, y - H);
        g.lineTo(x + w * 0.4, y - H);
        g.lineTo(x + w * 0.47, y - H * 0.5);
        g.lineTo(x + w * 0.56, y - H * 0.46);
        g.lineTo(x + w * 0.78, y);
      };
      poly();
      g.fill();
      g.save();
      g.clip();
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? "rgba(255,255,255,.1)" : "rgba(60,10,10,.09)";
        g.fillRect(x - w, y - H + H * (0.1 + k * 0.19), w * 2, H * 0.06);
      }
      g.restore();
    });
  });
  else if (d === "peaks") along(210 * u, (x0) => {
    const w = (150 + R() * 110) * u, H = (120 + R() * 160) * u;
    wrap(x0, w, (x) => {
      const y = f(((x % W) + W) % W) + 40 * u;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x - w, y);
      g.lineTo(x, y - H);
      g.lineTo(x + w, y);
      g.fill();
      g.fillStyle = "rgba(20,20,70,.13)";
      g.beginPath();
      g.moveTo(x, y - H);
      g.lineTo(x + w, y);
      g.lineTo(x + w * 0.16, y);
      g.lineTo(x - w * 0.05, y - H * 0.5);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.82)";
      g.beginPath();
      g.moveTo(x, y - H);
      for (const [a, b] of [[0.26, 0.26], [0.13, 0.21], [0.05, 0.33], [-0.07, 0.22], [-0.16, 0.31], [-0.25, 0.25]]) g.lineTo(x + a * w, y - H * (1 - b));
      g.fill();
    });
  });
  else if (d === "city") {
    let x = 0, i = 0;
    while (x < W - 30 * u) {
      const w = Math.min(W - x, (54 + R() * 62) * u), top = h * rg.base - R() * rg.amp * h, k = i++ % 3;
      const s = g.createLinearGradient(x, 0, x + w, 0);
      s.addColorStop(0, shade(c, 0.12));
      s.addColorStop(1, shade(c, -0.12 - k * 0.04));
      g.fillStyle = s;
      g.fillRect(x, top, w + 1, h - top);
      if (k === 0) g.fillRect(x + w * 0.44, top - 34 * u, 3 * u, 34 * u);
      if (k === 1) g.fillRect(x + w * 0.2, top - 12 * u, w * 0.5, 13 * u);
      for (let yy = top + 14 * u; yy < h; yy += 20 * u) for (let xx = x + 9 * u; xx < x + w - 12 * u; xx += 16 * u) {
        const q = R();
        g.fillStyle = q > 0.62 ? "rgba(255,226,150,.72)" : "rgba(20,16,50,.2)";
        g.fillRect(xx, yy, 8 * u, 11 * u);
      }
      x += w + (R() < 0.3 ? 14 * u : 0);
    }
  } else if (d === "palms") along(150 * u, (x0) => {
    const z = (70 + R() * 60) * u;
    wrap(x0, z, (x) => {
      const y = f(((x % W) + W) % W) + 5, tx = x + z * 0.22, ty = y - z;
      g.lineCap = "round";
      g.lineWidth = z * 0.07;
      g.strokeStyle = shade(c, -0.25);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + z * 0.02, y - z * 0.6, tx, ty);
      g.stroke();
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (1.02 + k * 0.16), ex = tx + Math.cos(a) * z * 0.5, ey = ty + Math.sin(a) * z * 0.18 + z * 0.14;
        g.fillStyle = shade(c, k % 2 ? 0.1 : -0.05);
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo((tx + ex) / 2, ty - z * 0.24, ex, ey);
        g.quadraticCurveTo((tx + ex) / 2, ty - z * 0.06, tx, ty);
        g.fill();
      }
    });
  });
  else if (d === "domes") along(130 * u, (x0, i) => {
    const r = (34 + R() * 34) * u;
    wrap(x0, r, (x) => {
      const y = f(((x % W) + W) % W) + 10, s = g.createRadialGradient(x - r * 0.35, y - r * 0.6, 0, x, y, r * 1.2);
      s.addColorStop(0, shade(c, 0.4));
      s.addColorStop(1, shade(c, -0.1));
      g.fillStyle = s;
      g.beginPath();
      g.arc(x, y, r, Math.PI, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.3)";
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        g.arc(x + Math.cos(Math.PI * (1.15 + k * 0.14)) * r * (0.45 + ((k * i) % 3) * 0.16), y + Math.sin(Math.PI * (1.15 + k * 0.14)) * r * 0.66, r * 0.07, 0, TAU);
        g.fill();
      }
    });
  });
  else if (d === "reeds") along(13 * u, (x0) => {
    const z = (24 + R() * 50) * u;
    wrap(x0, 12, (x) => {
      const y = f(((x % W) + W) % W) + 6, b = (R() - 0.5) * 26 * u;
      g.fillStyle = shade(c, R() * 0.24 - 0.1);
      g.beginPath();
      g.moveTo(x - 4 * u, y);
      g.quadraticCurveTo(x, y - z * 0.6, x + b, y - z);
      g.quadraticCurveTo(x + 4 * u, y - z * 0.5, x + 4 * u, y);
      g.fill();
    });
  });
}

/** Darker corners, which pull the eye to the middle. */
export function vignette(cv: Canvas2, a = 0.32, c = "12,6,34") {
  const g = cv.g, r = Math.hypot(cv.w, cv.h) / 2, s = g.createRadialGradient(cv.w / 2, cv.h / 2, r * 0.52, cv.w / 2, cv.h / 2, r);
  s.addColorStop(0, `rgba(${c},0)`);
  s.addColorStop(1, `rgba(${c},${a})`);
  g.fillStyle = s;
  g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
}

/** Ready-made places. */
export const PLACES = {
  meadow: { sky: [[0, "#3aa0f5"], [0.7, "#bfe9ff"], [1, "#eafbe8"]], sun: { x: 0.78, y: 0.2, r: 0.075, c: "#fff2a8" }, clouds: "#ffffff", ridges: [{ par: 0.08, base: 0.62, amp: 0.05, color: "#a5c9ea", deco: "peaks" }, { par: 0.16, base: 0.7, amp: 0.06, color: "#8ed0a0", deco: "trees" }, { par: 0.3, base: 0.82, amp: 0.05, color: "#5cbb63", deco: "pines" }] },
  desert: { sky: [[0, "#f2694f"], [0.45, "#ffb36b"], [0.85, "#ffe6b0"]], sun: { x: 0.6, y: 0.47, r: 0.14, c: "#fff0c0" }, clouds: "#ffd0a0", ridges: [{ par: 0.09, base: 0.7, amp: 0.03, color: "#f0a272", deco: "mesa", haze: "#ffd9a8" }, { par: 0.2, base: 0.82, amp: 0.03, color: "#d9774f", deco: "mesa", haze: "#ffb783" }, { par: 0.38, base: 0.94, amp: 0.03, color: "#b0523d", haze: "#8d3a34" }] },
  snow: { sky: [[0, "#4b8de0"], [0.7, "#cfe6ff"], [1, "#f5fbff"]], sun: { x: 0.25, y: 0.22, r: 0.07, c: "#fff6d8" }, clouds: "#ffffff", ridges: [{ par: 0.08, base: 0.66, amp: 0.04, color: "#9dbfe8", deco: "peaks" }, { par: 0.2, base: 0.78, amp: 0.05, color: "#dcebfb", deco: "pines" }, { par: 0.34, base: 0.9, amp: 0.04, color: "#f2f8ff" }] },
  dusk: { sky: [[0, "#2a1b5e"], [0.5, "#b2468c"], [0.85, "#ffb07a"]], sun: { x: 0.7, y: 0.6, r: 0.13, c: "#ffd9a0" }, stars: 60, clouds: "#c9649a", ridges: [{ par: 0.08, base: 0.62, amp: 0.24, color: "#8a4a9a", deco: "city", haze: "#f08a8a" }, { par: 0.18, base: 0.78, amp: 0.26, color: "#4f2f7d", deco: "city", haze: "#a8508c" }] },
  night: { sky: [[0, "#0a0c2c"], [0.6, "#28306f"], [1, "#5a4f9a"]], sun: { x: 0.76, y: 0.22, r: 0.08, c: "#e9ecff", moon: true }, stars: 150, clouds: "#39407f", ridges: [{ par: 0.08, base: 0.66, amp: 0.05, color: "#343c7c", deco: "peaks" }, { par: 0.2, base: 0.82, amp: 0.05, color: "#20285c", deco: "pines" }] },
  beach: { sky: [[0, "#18a4ec"], [0.6, "#a6ecff"], [1, "#fff3cf"]], sun: { x: 0.2, y: 0.2, r: 0.08, c: "#fff3b0" }, clouds: "#ffffff", ridges: [{ par: 0.05, base: 0.7, amp: 0.004, color: "#2fb5d8" }, { par: 0.14, base: 0.76, amp: 0.02, color: "#3ccdd8" }, { par: 0.3, base: 0.85, amp: 0.03, color: "#f6d793", deco: "palms" }] },
  candy: { sky: [[0, "#ff8fc4"], [0.6, "#ffcfe2"], [1, "#fff2d8"]], sun: { x: 0.5, y: 0.3, r: 0.1, c: "#fff6d8" }, clouds: "#ffffff", ridges: [{ par: 0.08, base: 0.72, amp: 0.05, color: "#ffa8cf", deco: "domes" }, { par: 0.2, base: 0.84, amp: 0.04, color: "#c9a0ff", deco: "domes" }, { par: 0.34, base: 0.95, amp: 0.03, color: "#8fe0d0" }] },
  deep: { sky: [[0, "#35b8e8"], [0.5, "#1668b8"], [1, "#0b2a6a"]], ridges: [{ par: 0.1, base: 0.84, amp: 0.05, color: "#1d5fa8", deco: "domes" }, { par: 0.25, base: 0.93, amp: 0.04, color: "#123f80", deco: "reeds" }] },
  space: { sky: [[0, "#080620"], [0.5, "#241055"], [1, "#4a1a6a"]], stars: 240, ridges: [] },
} satisfies Record<string, Theme>;
