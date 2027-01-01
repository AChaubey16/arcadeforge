import type { Input } from "./input";
import { Canvas2, disc, label, rr } from "./two";
import { clamp, type Host } from "./types";

/** A see-through 2D layer above a 3D stage, for maps, cards and touch buttons. */
export class Overlay extends Canvas2 {
  constructor(h: Host) {
    super(h);
    this.cv.style.pointerEvents = "none";
  }
  clear(dt: number) {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.clearRect(0, 0, this.cv.width, this.cv.height);
    this.begin(dt);
  }
}

/** Thumb stick anywhere on the left, action button on the right. Keys work too. */
export class Pad {
  x = 0;
  y = 0;
  /** Button is down now / went down this frame. */
  held = false;
  hit = false;
  private stick: { id: number; x: number; y: number } | null = null;
  private was = false;
  /** Let the stick use the whole screen when there is no button. */
  constructor(private whole = false) {}
  read(i: Input, w: number) {
    this.x = i.axis;
    this.y = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0);
    let btn = i.held("Space");
    if (i.touch) {
      if (this.stick && !i.fingers.has(this.stick.id)) this.stick = null;
      i.fingers.forEach((f, id) => {
        if (this.stick?.id === id) return;
        if (!this.stick && (this.whole || f.x < w * 0.5)) this.stick = { id, x: f.x, y: f.y };
        else if (f.x >= w * 0.5) btn = true;
      });
      const f = this.stick && i.fingers.get(this.stick.id);
      if (f && this.stick) {
        const dx = f.x - this.stick.x, dy = f.y - this.stick.y, d = Math.hypot(dx, dy);
        if (d > 6) {
          const k = Math.min(1, d / 46) / d;
          this.x = dx * k;
          this.y = dy * k;
        }
        // The base trails a thumb that wanders, so turning back is instant.
        if (d > 64) {
          this.stick.x += (dx / d) * (d - 64);
          this.stick.y += (dy / d) * (d - 64);
        }
      }
    }
    const l = Math.hypot(this.x, this.y);
    if (l > 1) {
      this.x /= l;
      this.y /= l;
    }
    this.hit = btn && !this.was;
    this.held = this.was = btn;
  }
  reset() {
    this.stick = null;
    this.was = this.held = this.hit = false;
    this.x = this.y = 0;
  }
  draw(o: Canvas2, i: Input, icon?: string) {
    if (!i.touch) return;
    const g = o.g;
    const bx = this.stick?.x ?? 92, by = this.stick?.y ?? o.h - 104;
    g.globalAlpha = this.stick ? 0.4 : 0.22;
    disc(g, bx, by, 58, "#ffffff");
    g.globalAlpha = this.stick ? 0.95 : 0.5;
    disc(g, bx + clamp(this.x, -1, 1) * 40, by + clamp(this.y, -1, 1) * 40, 27, "#ffffff");
    if (icon) {
      const x = o.w - 84, y = o.h - 100, r = this.held ? 44 : 50;
      g.globalAlpha = 0.9;
      disc(g, x, y + 5, r, "rgba(20,16,40,.45)");
      disc(g, x, y, r, this.held ? "#ffd23f" : "#ffffff");
      g.fillStyle = "#1a1626";
      g.beginPath();
      if (icon === "jump") [[0, -20], [20, 4], [8, 4], [8, 20], [-8, 20], [-8, 4], [-20, 4]].forEach(([a, b]) => g.lineTo(x + a, y + b));
      else [[4, -24], [-16, 4], [-2, 4], [-6, 24], [16, -6], [2, -6]].forEach(([a, b]) => g.lineTo(x + a, y + b));
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  }
}

/** Rounded progress bar. */
export function meter(o: Canvas2, x: number, y: number, w: number, h: number, k: number, fill: string, back = "rgba(20,16,40,.55)") {
  rr(o.g, x, y, w, h, h / 2);
  o.g.fillStyle = back;
  o.g.fill();
  if (k <= 0.01) return;
  rr(o.g, x + 2, y + 2, Math.max(h - 4, (w - 4) * clamp(k, 0, 1)), h - 4, h / 2 - 2);
  o.g.fillStyle = fill;
  o.g.fill();
}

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
