import type { Input } from "./input";
import { disc, label, rr, type Canvas2 } from "./two";

/** Two people on one device. Player 1 is always orange, Player 2 always blue. */
export const COL: [string, string] = ["#ff5a36", "#2f8bff"];
export const NAME: [string, string] = ["Player 1", "Player 2"];
export type Who = 0 | 1;
export const other = (w: Who) => (1 - w) as Who;

const KEYS = [
  { l: "KeyA", r: "KeyD", u: "KeyW", d: "KeyS", a: "KeyF", b: "KeyG" },
  { l: "ArrowLeft", r: "ArrowRight", u: "ArrowUp", d: "ArrowDown", a: "KeyL", b: "KeyK" },
];

/** One player's controls: a stick and two buttons, on keys or on their own half of a touch screen. */
export class Seat {
  x = 0;
  y = 0;
  a = false;
  b = false;
  aHit = false;
  aUp = false;
  bHit = false;
  private stick: { id: number; x: number; y: number } | null = null;
  private box = { x: 0, y: 0, w: 1, h: 1 };
  /** top: on a tall screen, this player has the upper half. */
  constructor(private who: Who, private top = who === 1) {}

  reset() {
    this.stick = null;
    this.x = this.y = 0;
    // Held through the whistle does not count as a press.
    this.a = this.b = true;
    this.aHit = this.aUp = this.bHit = false;
  }
  /** Side by side when the screen is wide, one above the other when it is tall. */
  area(w: number, h: number) {
    const k = this.who;
    return (this.box = h > w ? { x: 0, y: this.top ? 0 : h / 2, w, h: h / 2 } : { x: k ? w / 2 : 0, y: 0, w: w / 2, h });
  }
  private spots() {
    const { x, y, w, h } = this.box;
    return { a: [x + w - 54, y + h - 62, 38], b: [x + w - 132, y + h - 44, 29] };
  }
  read(i: Input, w: number, h: number) {
    const k = KEYS[this.who], o = this.area(w, h);
    this.x = (i.held(k.r) ? 1 : 0) - (i.held(k.l) ? 1 : 0);
    this.y = (i.held(k.d) ? 1 : 0) - (i.held(k.u) ? 1 : 0);
    let a = i.held(k.a), b = i.held(k.b);
    if (i.touch) {
      const s = this.spots();
      if (this.stick && !i.fingers.has(this.stick.id)) this.stick = null;
      i.fingers.forEach((f, id) => {
        if (this.stick?.id === id || f.x < o.x || f.x >= o.x + o.w || f.y < o.y || f.y >= o.y + o.h) return;
        if (Math.hypot(f.x - s.a[0], f.y - s.a[1]) < 52) a = true;
        else if (Math.hypot(f.x - s.b[0], f.y - s.b[1]) < 42) b = true;
        else if (!this.stick) this.stick = { id, x: f.x, y: f.y };
      });
      const f = this.stick && i.fingers.get(this.stick.id);
      if (f && this.stick) {
        const dx = f.x - this.stick.x, dy = f.y - this.stick.y, d = Math.hypot(dx, dy);
        if (d > 6) {
          const q = Math.min(1, d / 38) / d;
          this.x = dx * q;
          this.y = dy * q;
        }
        if (d > 54) {
          this.stick.x += (dx / d) * (d - 54);
          this.stick.y += (dy / d) * (d - 54);
        }
      }
    }
    const l = Math.hypot(this.x, this.y);
    if (l > 1) {
      this.x /= l;
      this.y /= l;
    }
    this.aHit = a && !this.a;
    this.aUp = !a && this.a;
    this.bHit = b && !this.b;
    this.a = a;
    this.b = b;
  }
  draw(o: Canvas2, i: Input, la: string, lb: string) {
    if (!i.touch) return;
    const g = o.g, { x, y, h } = this.box, s = this.spots(), bx = this.stick?.x ?? x + 66, by = this.stick?.y ?? y + h - 72, c = COL[this.who];
    g.globalAlpha = this.stick ? 0.45 : 0.28;
    disc(g, bx, by, 46, c);
    g.globalAlpha = this.stick ? 0.95 : 0.6;
    disc(g, bx + this.x * 30, by + this.y * 30, 21, "#ffffff");
    g.globalAlpha = 0.94;
    for (const [[px, py, r], t, col, on] of [[s.a, la, c, this.a], [s.b, lb, "#ffffff", this.b]] as [number[], string, string, boolean][]) {
      if (!t) continue;
      disc(g, px, py + 4, r, "rgba(20,16,40,.5)");
      disc(g, px, py + (on ? 3 : 0), r, col);
      label(g, t, px, py + (on ? 3 : 0), r * 0.44, col === "#ffffff" ? "#1a1626" : "#ffffff", "");
    }
    g.globalAlpha = 1;
  }
}

/** Two name plates under the top bar. Whoever is up gets the bright one. */
export function plates(o: Canvas2, turn: Who | -1, sub: [string, string], big: [string, string], y = 58) {
  const g = o.g, w = Math.min(250, (o.w - 26) / 2), c = o.w / 2;
  for (const k of [0, 1] as const) {
    const x = k ? c + 5 : c - w - 5, on = turn === k, e = k ? x + w - 14 : x + 14;
    rr(g, x, y, w, 48, 13);
    g.fillStyle = on ? COL[k] : "rgba(22,16,40,.78)";
    g.fill();
    if (on) {
      g.lineWidth = 2.5;
      g.strokeStyle = "#ffffff";
      g.stroke();
    } else disc(g, k ? x + w - 20 : x + 20, y + 16, 6, COL[k]);
    label(g, NAME[k], on ? e : k ? e - 18 : e + 18, y + 16, 17, "#ffffff", "", k ? "right" : "left");
    label(g, sub[k], e, y + 35, 13.5, on ? "#ffffff" : "#cfc8e6", "", k ? "right" : "left");
    label(g, big[k], k ? x + 22 : x + w - 22, y + 25, 28, "#ffffff", "");
  }
}
