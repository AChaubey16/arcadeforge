import type { Input } from "./input";
import { label, rr, type Canvas2 } from "./two";
import { clamp } from "./types";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM<"];
/** On-screen letters, and the real keyboard too. "<" is delete. */
export class Letters {
  private pad: { k: string; x: number; y: number; w: number }[] = [];
  private kh = 40;
  /** Draws the keys inside a box and remembers where they are. */
  draw(o: Canvas2, x: number, y: number, w: number, h: number, tint?: (k: string) => string | undefined) {
    const g = o.g, kw = Math.min(50, (w + 5) / 10 - 5), kh = (this.kh = clamp(h / 3 - 7, 26, 56));
    this.pad = [];
    ROWS.forEach((row, r) => {
      const W = [...row].reduce((a, c) => a + (c === "<" ? kw * 1.6 : kw) + 5, -5);
      let px = x + w / 2 - W / 2;
      for (const c of row) {
        const q = c === "<" ? kw * 1.6 : kw, py = y + r * (kh + 7), t = tint?.(c);
        this.pad.push({ k: c, x: px, y: py, w: q });
        rr(g, px, py + 3, q, kh, 9);
        g.fillStyle = "rgba(16,10,40,.4)";
        g.fill();
        rr(g, px, py, q, kh, 9);
        g.fillStyle = t ?? "#f6f3ff";
        g.fill();
        label(g, c === "<" ? "Del" : c, px + q / 2, py + kh * 0.54, c === "<" ? Math.min(14, q / 2.6) : Math.min(21, kw * 0.6), "#2b2350", "");
        px += q + 5;
      }
    });
  }
  hide() {
    this.pad = [];
  }
  /** Keys pressed this frame, from either keyboard. */
  read(i: Input): string[] {
    const out: string[] = [];
    for (const c of ROWS.join("")) if (c !== "<" && i.hit(`Key${c}`)) out.push(c);
    if (i.hit("Backspace", "Delete")) out.push("<");
    if (i.pressed) {
      const k = this.pad.find((q) => i.x >= q.x - 2.5 && i.x <= q.x + q.w + 2.5 && i.y >= q.y - 3 && i.y <= q.y + this.kh + 4)?.k;
      if (k) out.push(k);
    }
    return out;
  }
}
