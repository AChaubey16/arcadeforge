import { Overlay, meter } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { clamp, TAU } from "../kit/types";

/** Numbers and pictures a cricket broadcast would put on screen. */
export interface Bat { name: string; r: number; b: number; f: number; s: number; out: boolean }
export interface Inn {
  runs: number; wkts: number; balls: number; extras: number; log: string[]; bats: Bat[];
  /** Index of the batter on strike and the one at the other end. */
  on: [number, number];
  /** Where every scoring shot went, for the wagon wheel. */
  shots: { a: number; d: number; r: number }[];
  reviews: number;
  /** The next ball cannot get anyone out. */
  free: boolean;
}
export const fresh = (names: string[], wkts: number): Inn => ({ runs: 0, wkts: 0, balls: 0, extras: 0, log: [], bats: names.slice(0, wkts + 1).map((name) => ({ name, r: 0, b: 0, f: 0, s: 0, out: false })), on: [0, 1], shots: [], reviews: 1, free: false });
export const overs = (i: Inn) => `${Math.floor(i.balls / 6)}.${i.balls % 6}`;
export const INK = "rgba(18,14,38,.86)";

/** Tap targets drawn on the stage. Rebuilt every frame, read by the next update. */
export class Buttons {
  list: { id: string; x: number; y: number; w: number; h: number }[] = [];
  clear() {
    this.list = [];
  }
  at(x: number, y: number) {
    return this.list.find((b) => x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3)?.id ?? "";
  }
  add(o: Overlay, id: string, s: string, x: number, y: number, w: number, h: number, c = "", sub = "", dark = false) {
    const g = o.g;
    this.list.push({ id, x, y, w, h });
    rr(g, x, y + 4, w, h, 14);
    g.fillStyle = "rgba(10,8,26,.55)";
    g.fill();
    rr(g, x, y, w, h, 14);
    g.fillStyle = c || INK;
    g.fill();
    if (!c) {
      g.lineWidth = 1.5;
      g.strokeStyle = "rgba(255,255,255,.28)";
      g.stroke();
    }
    const col = dark ? "#1a1626" : "#ffffff", z = Math.min(h * (sub ? 0.36 : 0.46), (w - 10) / Math.max(1, s.length) / 0.5);
    label(g, s, x + w / 2, y + h * (sub ? 0.37 : 0.53), z, col, "");
    if (sub) label(g, sub, x + w / 2, y + h * 0.74, Math.min(z * 0.8, (w - 10) / sub.length / 0.5), dark ? "#1a1626" : "#d9d4f2", "");
  }
}

export function scorebar(o: Overlay, i: Inn, side: { short: string; kit: string }, right: string, y = 56) {
  const g = o.g, w = Math.min(520, o.w - 16), x = (o.w - w) / 2, k = Math.min(1, w / 440);
  rr(g, x, y, w, 72, 14);
  g.fillStyle = INK;
  g.fill();
  g.save();
  rr(g, x, y, w, 72, 14);
  g.clip();
  g.fillStyle = side.kit;
  g.fillRect(x, y, 9, 72);
  g.fillStyle = "rgba(255,255,255,.08)";
  g.fillRect(x, y + 43, w, 29);
  g.restore();
  label(g, side.short, x + 20, y + 23, 18 * k, "#ffffff", "", "left");
  label(g, `${i.runs}/${i.wkts}`, x + 20 + 50 * k, y + 23, 29 * k, "#ffd23f", "", "left");
  label(g, `${overs(i)} ov`, x + 20 + 128 * k, y + 24, 15 * k, "#d9d4f2", "", "left");
  const dots = i.log.slice(-6), r = 11.5 * k;
  for (let n = 0; n < 6; n++) {
    const s = dots[n], cx = x + w - 20 - (5 - n) * 27 * k;
    disc(g, cx, y + 22, r, !s ? "rgba(255,255,255,.13)" : s === "W" ? "#ff4f5e" : s === "6" ? "#8a4dff" : s === "4" ? "#2f8bff" : "rgba(255,255,255,.3)");
    if (s) label(g, s, cx, y + 23, (s.length > 1 ? 10 : 14) * k, "#ffffff", "");
  }
  let bx = x + 20;
  i.on.forEach((n, j) => {
    const b = i.bats[n];
    if (!b) return;
    const s = `${b.name}${j ? "" : "*"} ${b.r} (${b.b})`;
    label(g, s, bx, y + 58, 14.5 * k, j ? "#b9b2dc" : "#ffffff", "", "left");
    bx += g.measureText(s).width + 16 * k;
  });
  label(g, right, x + w - 12, y + 58, 14.5 * k, "#ffd23f", "", "right");
}

/** Every shot of the innings as a line from the bat. */
export function wheel(o: Overlay, i: Inn, x: number, y: number, r: number) {
  const g = o.g;
  disc(g, x, y, r, "#2f9a47");
  disc(g, x, y, r * 0.6, "#39ab52");
  g.lineWidth = 2;
  g.strokeStyle = "#ffffff";
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.stroke();
  g.fillStyle = "#e6c891";
  g.fillRect(x - 3, y - r * 0.1, 6, r * 0.36);
  for (const s of i.shots) {
    const d = clamp(s.d / 44, 0.12, 1) * r;
    g.strokeStyle = s.r === 6 ? "#b58bff" : s.r === 4 ? "#7cd0ff" : "rgba(255,255,255,.75)";
    g.lineWidth = s.r > 3 ? 3 : 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.sin(s.a) * d, y - Math.cos(s.a) * d);
    g.stroke();
  }
}

export function card(o: Overlay, i: Inn, title: string, line: string, hint: string) {
  const g = o.g, w = Math.min(560, o.w - 24), h = 262, x = (o.w - w) / 2, y = Math.max(54, (o.h - h) / 2), slim = w < 430;
  rr(g, x, y, w, h, 20);
  g.fillStyle = "rgba(18,14,38,.93)";
  g.fill();
  label(g, title, x + 20, y + 30, slim ? 19 : 22, "#ffffff", "", "left");
  label(g, `${i.runs}/${i.wkts}`, x + w - 20, y + 30, 30, "#ffd23f", "", "right");
  const R = slim ? 62 : 74, top = [...i.bats].filter((b) => b.b || b.out).sort((a, b) => b.r - a.r).slice(0, 4);
  top.forEach((b, n) => {
    const yy = y + 72 + n * 27, e = x + w - R * 2 - 42;
    label(g, b.name + (b.out ? "" : "*"), x + 20, yy, 16, "#ffffff", "", "left");
    label(g, `${b.r}`, e - 40, yy, 18, "#ffd23f", "", "right");
    label(g, `(${b.b})`, e, yy, 14, "#b9b2dc", "", "right");
  });
  const f = i.bats.reduce((a, b) => a + b.f, 0), s = i.bats.reduce((a, b) => a + b.s, 0);
  label(g, `${f} fours   ${s} sixes   ${i.extras} extras`, x + 20, y + 186, 14, "#d9d4f2", "", "left");
  wheel(o, i, x + w - R - 20, y + 62 + R, R);
  label(g, line, o.w / 2, y + h - 40, slim ? 17 : 21, "#ffd23f", "");
  label(g, hint, o.w / 2, y + h - 16, 13, "#b9b2dc", "");
}

/** How early or late the bat was: green in the middle. off is in seconds. */
export function timing(o: Overlay, off: number, y: number) {
  const g = o.g, w = Math.min(230, o.w * 0.56), x = (o.w - w) / 2, c = o.w / 2, px = w / 2 / 0.19;
  rr(g, x - 5, y - 5, w + 10, 22, 11);
  g.fillStyle = INK;
  g.fill();
  for (const [s, col] of [[0.19, "#ff5d5d"], [0.145, "#ff9f3f"], [0.085, "#8fdc6a"], [0.042, "#2fd36b"]] as [number, string][]) {
    rr(g, c - s * px, y, s * px * 2, 12, 6);
    g.fillStyle = col;
    g.fill();
  }
  const nx = c + clamp(off, -0.19, 0.19) * px;
  rr(g, nx - 3, y - 8, 6, 28, 3);
  g.fillStyle = "#ffffff";
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = "#1a1626";
  g.stroke();
  label(g, "Early", x + 4, y + 28, 13, "#ffffff", "rgba(20,16,40,.8)", "left");
  label(g, "Late", x + w - 4, y + 28, 13, "#ffffff", "rgba(20,16,40,.8)", "right");
}

/** The race between the runners and the throw. */
export function race(o: Overlay, run: number, ball: number, y: number) {
  const g = o.g, w = Math.min(240, o.w * 0.6), x = (o.w - w) / 2 + 28;
  rr(g, x - 64, y - 12, w + 76, 44, 14);
  g.fillStyle = INK;
  g.fill();
  label(g, "Runners", x - 54, y, 12.5, "#ffffff", "", "left");
  label(g, "Ball", x - 54, y + 20, 12.5, "#ffffff", "", "left");
  meter(o, x + 2, y - 7, w, 13, run, "#ffd23f", "rgba(255,255,255,.15)");
  meter(o, x + 2, y + 13, w, 13, ball, "#ff5d5d", "rgba(255,255,255,.15)");
}
