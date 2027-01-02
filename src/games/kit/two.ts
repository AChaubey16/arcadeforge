import { TAU, rand, type Host } from "./types";

export type Ctx = CanvasRenderingContext2D;

/** A crisp 2D canvas whose drawing units are CSS pixels. */
export class Canvas2 {
  cv = document.createElement("canvas");
  g: Ctx;
  w = 1;
  h = 1;
  shake = 0;
  private dpr = 1;
  constructor(h: Host) {
    this.cv.className = "absolute inset-0 h-full w-full touch-none";
    h.el.appendChild(this.cv);
    this.g = this.cv.getContext("2d")!;
  }
  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
  }
  begin(dt: number) {
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.g.globalAlpha = 1;
    if (this.shake > 0.2) {
      this.g.translate(rand(-1, 1) * this.shake, rand(-1, 1) * this.shake);
      this.shake *= Math.exp(-9 * dt);
    }
  }
  sky(stops: [number, string][]) {
    const gr = this.g.createLinearGradient(0, 0, 0, this.h);
    stops.forEach(([o, c]) => gr.addColorStop(o, c));
    this.g.fillStyle = gr;
    this.g.fillRect(-30, -30, this.w + 60, this.h + 60);
  }
  destroy() {
    this.cv.remove();
  }
}

export function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}
export function disc(g: Ctx, x: number, y: number, r: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}
/** Chunky outlined arcade lettering. */
export function label(g: Ctx, s: string, x: number, y: number, size: number, fill = "#fff", stroke = "rgba(20,16,40,.85)", align: CanvasTextAlign = "center") {
  g.font = `400 ${size}px ${displayFont()}`;
  g.textAlign = align;
  g.textBaseline = "middle";
  g.lineJoin = "round";
  if (stroke) {
    g.lineWidth = size * 0.2;
    g.strokeStyle = stroke;
    g.strokeText(s, x, y);
  }
  g.fillStyle = fill;
  g.fillText(s, x, y);
}
let fam = "";
function displayFont() {
  if (!fam) fam = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "sans-serif";
  return fam;
}

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  c: string;
  grav: number;
  rot: number;
  kind: "dot" | "chip" | "ring" | "text";
  s?: string;
}
export class Bits {
  list: Bit[] = [];
  burst(x: number, y: number, c: string | string[], n = 12, speed = 220, r = 5, o: { grav?: number; kind?: "dot" | "chip"; life?: number; up?: number } = {}) {
    for (let i = 0; i < n && this.list.length < 420; i++) {
      const a = rand(0, TAU);
      const v = rand(0.25, 1) * speed;
      const life = (o.life ?? 0.7) * rand(0.6, 1.1);
      this.list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up ?? 0), r: r * rand(0.5, 1.2), life, max: life, c: Array.isArray(c) ? c[i % c.length] : c, grav: o.grav ?? 500, rot: a, kind: o.kind ?? "dot" });
    }
  }
  ring(x: number, y: number, c: string, r = 60) {
    this.list.push({ x, y, vx: 0, vy: 0, r, life: 0.4, max: 0.4, c, grav: 0, rot: 0, kind: "ring" });
  }
  text(x: number, y: number, s: string, c = "#fff", size = 26) {
    this.list.push({ x, y, vx: 0, vy: -70, r: size, life: 1, max: 1, c, grav: 60, rot: 0, kind: "text", s });
  }
  update(dt: number) {
    for (const b of this.list) {
      b.life -= dt;
      b.vy += b.grav * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += dt * 6;
    }
    this.list = this.list.filter((b) => b.life > 0);
  }
  draw(g: Ctx) {
    for (const b of this.list) {
      const t = b.life / b.max;
      g.globalAlpha = Math.min(1, t * 1.8);
      if (b.kind === "dot") disc(g, b.x, b.y, b.r * (0.4 + t * 0.6), b.c);
      else if (b.kind === "ring") {
        g.strokeStyle = b.c;
        g.lineWidth = 6 * t;
        g.beginPath();
        g.arc(b.x, b.y, b.r * (1 - t * t), 0, TAU);
        g.stroke();
      } else if (b.kind === "text") label(g, b.s!, b.x, b.y, b.r * (t > 0.85 ? 1 + (t - 0.85) * 3 : 1), b.c);
      else {
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        g.fillStyle = b.c;
        g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2);
        g.restore();
      }
    }
    g.globalAlpha = 1;
  }
}
/** Shade a #rrggbb colour: k<0 darkens, k>0 lightens. */
export function shade(c: string, k: number) {
  const n = parseInt(c.slice(1), 16);
  const f = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
