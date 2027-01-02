import { shade, type Ctx } from "./two";
import { TAU } from "./types";

export type Suit = 0 | 1 | 2 | 3;
/** Spades, hearts, diamonds, clubs. */
export const RED = (c: number) => Math.floor(c / 13) === 1 || Math.floor(c / 13) === 2;
export const RANK = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const INK = ["#1d2233", "#d8263c", "#d8263c", "#1d2233"];
export function suit(g: Ctx, s: number, x: number, y: number, r: number, c = INK[s]) {
  g.fillStyle = c;
  g.beginPath();
  if (s === 2) {
    g.moveTo(x, y - r);
    g.quadraticCurveTo(x + r * 0.3, y - r * 0.35, x + r * 0.78, y);
    g.quadraticCurveTo(x + r * 0.3, y + r * 0.35, x, y + r);
    g.quadraticCurveTo(x - r * 0.3, y + r * 0.35, x - r * 0.78, y);
    g.quadraticCurveTo(x - r * 0.3, y - r * 0.35, x, y - r);
  } else if (s === 1) {
    g.moveTo(x, y + r * 0.95);
    g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.75, y - r * 1.3, x, y - r * 0.38);
    g.bezierCurveTo(x + r * 0.75, y - r * 1.3, x + r * 1.5, y - r * 0.1, x, y + r * 0.95);
  } else if (s === 0) {
    g.moveTo(x, y - r);
    g.bezierCurveTo(x + r * 1.45, y + r * 0.1, x + r * 0.7, y + r * 0.95, x + r * 0.1, y + r * 0.38);
    g.quadraticCurveTo(x + r * 0.12, y + r * 0.8, x + r * 0.42, y + r);
    g.lineTo(x - r * 0.42, y + r);
    g.quadraticCurveTo(x - r * 0.12, y + r * 0.8, x - r * 0.1, y + r * 0.38);
    g.bezierCurveTo(x - r * 0.7, y + r * 0.95, x - r * 1.45, y + r * 0.1, x, y - r);
  } else {
    for (const [a, b] of [[0, -0.5], [-0.48, 0.18], [0.48, 0.18]]) {
      g.moveTo(x + a * r + r * 0.44, y + b * r);
      g.arc(x + a * r, y + b * r, r * 0.44, 0, TAU);
    }
    g.moveTo(x - r * 0.1, y);
    g.lineTo(x + r * 0.1, y);
    g.quadraticCurveTo(x + r * 0.12, y + r * 0.75, x + r * 0.4, y + r);
    g.lineTo(x - r * 0.4, y + r);
    g.quadraticCurveTo(x - r * 0.12, y + r * 0.75, x - r * 0.1, y);
  }
  g.fill();
}
const PIPS: number[][][] = [
  [[0, 0]], [[0, -1], [0, 1]], [[0, -1], [0, 0], [0, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [0, 0.5], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, -0.33], [1, -0.33], [0, 0], [-1, 0.33], [1, 0.33], [-1, 1], [1, 1]],
  [[-1, -1], [1, -1], [0, -0.67], [-1, -0.33], [1, -0.33], [-1, 0.33], [1, 0.33], [0, 0.67], [-1, 1], [1, 1]],
];
/** One half of a court card: a little portrait in flat shapes. */
function court(g: Ctx, r: number, s: number, w: number) {
  const red = s === 1 || s === 2, robe = red ? "#d8263c" : "#2b4fb8", trim = "#ffc933", hair = ["#a8552a", "#e0a13a", "#5b3a26"][r - 10], u = w * 0.1;
  g.save();
  g.fillStyle = robe;
  g.beginPath();
  g.moveTo(-u * 2.9, 0);
  g.quadraticCurveTo(-u * 2.6, -u * 1.5, -u * 1.1, -u * 1.75);
  g.lineTo(u * 1.1, -u * 1.75);
  g.quadraticCurveTo(u * 2.6, -u * 1.5, u * 2.9, 0);
  g.fill();
  g.fillStyle = trim;
  g.beginPath();
  g.moveTo(-u * 1.1, -u * 1.75);
  g.lineTo(0, -u * 0.1);
  g.lineTo(u * 1.1, -u * 1.75);
  g.lineTo(u * 0.55, -u * 1.85);
  g.lineTo(0, -u * 0.95);
  g.lineTo(-u * 0.55, -u * 1.85);
  g.fill();
  for (const k of [-1, 1]) {
    suit(g, s, k * u * 1.85, -u * 0.62, u * 0.42, "#ffffff");
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(k * u * 0.95, -u * 2.7, u * (r === 11 ? 0.62 : 0.42), u * (r === 11 ? 1.25 : 0.85), 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = "#f7cfa6";
  g.beginPath();
  g.ellipse(0, -u * 2.75, u * 0.95, u * 1.12, 0, 0, TAU);
  g.fill();
  g.fillStyle = "#1d2233";
  for (const k of [-1, 1]) {
    g.beginPath();
    g.arc(k * u * 0.36, -u * 2.85, u * 0.11, 0, TAU);
    g.fill();
  }
  if (r === 12) {
    g.fillStyle = hair;
    g.beginPath();
    g.ellipse(0, -u * 2.0, u * 0.82, u * 0.55, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#f7cfa6";
    g.fillRect(-u * 0.34, -u * 2.35, u * 0.68, u * 0.2);
  }
  g.strokeStyle = r === 12 ? "#8a2b2b" : "#c2413f";
  g.lineWidth = u * 0.14;
  g.beginPath();
  g.arc(0, -u * 2.48, u * 0.3, 0.3, Math.PI - 0.3);
  g.stroke();
  g.fillStyle = trim;
  g.beginPath();
  if (r === 10) {
    g.fillStyle = robe;
    g.ellipse(0, -u * 3.62, u * 1.15, u * 0.5, -0.12, 0, TAU);
    g.fill();
    g.strokeStyle = trim;
    g.lineWidth = u * 0.22;
    g.beginPath();
    g.moveTo(u * 0.8, -u * 3.7);
    g.quadraticCurveTo(u * 1.9, -u * 4.3, u * 1.5, -u * 3.1);
    g.stroke();
  } else {
    const n = r === 12 ? 3 : 5, y = -u * 3.55, hh = u * (r === 12 ? 1.05 : 0.72);
    g.moveTo(-u * 0.95, y);
    for (let i = 0; i < n; i++) {
      g.lineTo(-u * 1.05 + ((i + 0.5) / n) * u * 2.1, y - hh);
      g.lineTo(-u * 1.05 + ((i + 1) / n) * u * 2.1, y - (i < n - 1 ? hh * 0.4 : 0));
    }
    g.fill();
    g.fillStyle = robe;
    g.fillRect(-u * 0.95, y - u * 0.12, u * 1.9, u * 0.26);
  }
  g.restore();
}
const BACKS: Record<string, [string, string]> = { classic: ["#c8323f", "#8f1f33"], ocean: ["#2176d2", "#123f8a"], forest: ["#2b9a5c", "#155a3c"], royal: ["#7a3fd0", "#3c1a7a"] };

/** Crisp playing cards, drawn once per size. */
export class Deck {
  private cache = new Map<string, HTMLCanvasElement>();
  constructor(public back = "classic") {}
  private sprite(k: string, w: number, paint: (g: Ctx, w: number, h: number) => void) {
    const q = Math.min(2, window.devicePixelRatio || 1) * 1.15, key = `${k}@${w}`;
    let c = this.cache.get(key);
    if (!c) {
      if (this.cache.size > 160) this.cache.clear();
      c = document.createElement("canvas");
      const h = w * 1.42;
      c.width = Math.ceil((w + 4) * q);
      c.height = Math.ceil((h + 4) * q);
      const g = c.getContext("2d")!;
      g.scale(q, q);
      g.translate(2, 2);
      paint(g, w, h);
      this.cache.set(key, c);
    }
    return c;
  }
  private face(g: Ctx, w: number, h: number, c: number) {
    const s = Math.floor(c / 13), r = c % 13, p = g.createLinearGradient(0, 0, 0, h);
    p.addColorStop(0, "#ffffff");
    p.addColorStop(1, "#eee9df");
    g.fillStyle = p;
    g.beginPath();
    g.roundRect(0, 0, w, h, w * 0.1);
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = "rgba(40,30,60,.28)";
    g.stroke();
    const idx = () => {
      g.fillStyle = INK[s];
      g.font = `800 ${w * (RANK[r] === "10" ? 0.27 : 0.31)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.fillText(RANK[r], w * 0.18, h * 0.19);
      suit(g, s, w * 0.18, h * 0.275, w * 0.095);
    };
    for (const k of [0, 1]) {
      g.save();
      if (k) {
        g.translate(w, h);
        g.rotate(Math.PI);
      }
      idx();
      g.restore();
    }
    if (r >= 10) {
      g.fillStyle = s === 1 || s === 2 ? "#fff1ee" : "#eef2ff";
      g.beginPath();
      g.roundRect(w * 0.3, h * 0.09, w * 0.4, h * 0.82, w * 0.04);
      g.fill();
      g.save();
      g.beginPath();
      g.rect(w * 0.2, h * 0.05, w * 0.6, h * 0.9);
      g.clip();
      for (const k of [0, 1]) {
        g.save();
        g.translate(w / 2, h / 2);
        if (k) g.rotate(Math.PI);
        court(g, r, s, w * 1.0);
        g.restore();
      }
      g.restore();
      g.strokeStyle = "#ffc933";
      g.lineWidth = w * 0.025;
      g.beginPath();
      g.moveTo(w * 0.24, h / 2);
      g.lineTo(w * 0.76, h / 2);
      g.stroke();
    } else if (r === 0) suit(g, s, w / 2, h / 2, w * 0.27);
    else for (const [a, b] of PIPS[r]) {
      g.save();
      g.translate(w / 2 + a * w * 0.17, h / 2 + b * h * 0.32);
      if (b > 0) g.rotate(Math.PI);
      suit(g, s, 0, 0, w * 0.1);
      g.restore();
    }
  }
  private rear(g: Ctx, w: number, h: number) {
    const [a, b] = BACKS[this.back] ?? BACKS.classic;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.roundRect(0, 0, w, h, w * 0.1);
    g.fill();
    g.strokeStyle = "rgba(40,30,60,.28)";
    g.stroke();
    const p = g.createLinearGradient(0, 0, w, h);
    p.addColorStop(0, a);
    p.addColorStop(1, b);
    g.fillStyle = p;
    g.beginPath();
    g.roundRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12, w * 0.06);
    g.fill();
    g.save();
    g.clip();
    g.strokeStyle = "rgba(255,255,255,.2)";
    g.lineWidth = w * 0.018;
    for (let i = -12; i < 24; i++) {
      g.beginPath();
      g.moveTo(i * w * 0.14, 0);
      g.lineTo(i * w * 0.14 + h, h);
      g.moveTo(i * w * 0.14, h);
      g.lineTo(i * w * 0.14 + h, 0);
      g.stroke();
    }
    g.fillStyle = b;
    g.beginPath();
    g.ellipse(w / 2, h / 2, w * 0.25, w * 0.25, 0, 0, TAU);
    g.fill();
    g.lineWidth = w * 0.025;
    g.strokeStyle = "#ffd76a";
    g.stroke();
    g.restore();
    suit(g, 0, w / 2, h / 2, w * 0.13, "#ffd76a");
  }
  /** x, y is the middle. flip: 0 shows the back, 1 the face. */
  draw(g: Ctx, c: number, x: number, y: number, w: number, flip = 1, o: { rot?: number; lift?: number; glow?: string; dim?: boolean } = {}) {
    const W = Math.round(w * 2) / 2, h = W * 1.42, k = Math.abs(Math.cos((1 - flip) * Math.PI)), up = flip > 0.5;
    const sp = up ? this.sprite(`f${c}`, W, (q, a, b) => this.face(q, a, b, c)) : this.sprite(`b${this.back}`, W, (q, a, b) => this.rear(q, a, b));
    const l = o.lift ?? 0;
    g.save();
    g.translate(x, y);
    if (o.rot) g.rotate(o.rot);
    g.scale(Math.max(0.02, k), 1);
    g.fillStyle = `rgba(0,0,0,${0.2 + l * 0.04})`;
    g.beginPath();
    g.roundRect(-W / 2 + 1 + l * 4, -h / 2 + 2 + l * 9, W, h, W * 0.1);
    g.fill();
    g.drawImage(sp, -W / 2 - 2, -h / 2 - 2 - l * 5, W + 4, h + 4);
    if (o.dim) {
      g.fillStyle = "rgba(20,20,50,.34)";
      g.beginPath();
      g.roundRect(-W / 2, -h / 2 - l * 5, W, h, W * 0.1);
      g.fill();
    }
    if (o.glow) {
      g.lineWidth = Math.max(3, W * 0.05);
      g.strokeStyle = o.glow;
      g.beginPath();
      g.roundRect(-W / 2, -h / 2 - l * 5, W, h, W * 0.1);
      g.stroke();
    }
    g.restore();
  }
}
/** Green baize, or any colour, with a soft pool of lamp light. */
export function felt(g: Ctx, w: number, h: number, c: string) {
  const s = g.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.45, Math.hypot(w, h) * 0.62);
  s.addColorStop(0, shade(c, 0.18));
  s.addColorStop(0.55, c);
  s.addColorStop(1, shade(c, -0.5));
  g.fillStyle = s;
  g.fillRect(-20, -20, w + 40, h + 40);
}
