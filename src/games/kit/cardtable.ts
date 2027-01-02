import { Deck, felt, suit } from "./cards";
import { Buttons, INK } from "./hud";
import { Bits, Canvas2, label, rr } from "./two";
import { ease, type Host } from "./types";

export const FELT: Record<string, string> = { classic: "#1f7a4d", ocean: "#1c5fa0", forest: "#2c6a3a", royal: "#4b2a86" };
export interface Look { x: number; y: number; tx: number; ty: number; flip: number; up: boolean; z: number; wait: number; rot: number; trot: number; k: number; tk: number; vx: number; vy: number; gone: boolean }
/** Cards in the hand. from and n mean whatever the game wants them to. */
export interface Hold { ids: number[]; from: number; n: number; dx: number; dy: number; moved: boolean }

/** A felt table full of cards that glide to where they are told to be. */
export class CardTable {
  cv: Canvas2;
  bits = new Bits();
  deck = new Deck();
  btn = new Buttons();
  look: Look[] = [];
  face: number[] = [];
  /** Card width. Height is 1.42 times that. */
  cw = 60;
  t = 0;
  hold: Hold | null = null;
  hot = new Set<number>();
  target: [number, number] | null = null;
  private hotT = 0;
  private fly: number[] = [];
  private fall = -1;
  constructor(private h: Host) {
    this.cv = new Canvas2(h);
  }
  get ch() {
    return this.cw * 1.42;
  }
  /** A new set of cards, all lying at one place. */
  fresh(face: number[], x: number, y: number) {
    this.face = face;
    this.look = face.map((_, i) => ({ x, y, tx: x, ty: y, flip: 0, up: false, z: i, wait: 0, rot: 0, trot: 0, k: 1, tk: 1, vx: 0, vy: 0, gone: false }));
    this.deck.back = this.h.skin;
    this.hold = null;
    this.hot.clear();
    this.target = null;
    this.bits.list = [];
    this.fall = -1;
    this.t = 0;
  }
  put(id: number, x: number, y: number, up: boolean, z: number, rot = 0, k = 1) {
    const l = this.look[id];
    l.tx = x;
    l.ty = y;
    l.up = up;
    l.trot = rot;
    l.tk = k;
    if (!this.hold?.ids.includes(id)) l.z = z;
  }
  snap() {
    for (const l of this.look) {
      l.x = l.tx;
      l.y = l.ty;
      l.rot = l.trot;
      l.k = l.tk;
      l.flip = l.up ? 1 : 0;
      l.wait = 0;
    }
  }
  /** Top card under a point, out of those that may be touched. */
  at(x: number, y: number, ids: Iterable<number>) {
    let hit = -1;
    for (const i of ids) {
      const l = this.look[i], w = (this.cw * l.tk) / 2 + 2, hh = (this.ch * l.tk) / 2 + 2;
      if (Math.abs(x - l.tx) < w && Math.abs(y - l.ty) < hh && (hit < 0 || l.z > this.look[hit].z)) hit = i;
    }
    return hit;
  }
  update(dt: number) {
    this.t += dt;
    this.bits.update(dt);
    if (this.hotT > 0 && (this.hotT -= dt) <= 0) {
      this.hot.clear();
      this.target = null;
    }
    for (const l of this.look) {
      if (l.wait > 0) {
        if ((l.wait -= dt) <= 0) this.h.sound.noise(0.03, { f: 3000, vol: 0.06 });
        continue;
      }
      if (l.vx) continue;
      l.x += (l.tx - l.x) * ease(17, dt);
      l.y += (l.ty - l.y) * ease(17, dt);
      l.rot += (l.trot - l.rot) * ease(14, dt);
      l.k += (l.tk - l.k) * ease(14, dt);
      l.flip += ((l.up ? 1 : 0) - l.flip) * ease(13, dt);
    }
  }
  /** Ring these cards, and a place for them to go, for a moment. */
  point(ids: number[], to: [number, number] | null = null) {
    this.hot = new Set(ids);
    this.target = to;
    this.hotT = 2.4;
  }
  unpoint() {
    this.hot.clear();
    this.target = null;
  }
  /** Pick up, carry and drop. Returns true while the pointer is busy with a card. */
  handle(grab: (x: number, y: number) => { ids: number[]; from: number; n: number } | null, drop: (q: Hold, x: number, y: number) => boolean, tap: (q: Hold) => boolean, back: () => void) {
    const i = this.h.input;
    if (i.pressed) {
      const q = grab(i.x, i.y);
      if (q) {
        const l = this.look[q.ids[0]];
        this.hold = { ...q, dx: l.x - i.x, dy: l.y - i.y, moved: false };
        q.ids.forEach((c, k) => (this.look[c].z = 5000 + k));
        this.h.sound.noise(0.03, { f: 3000, vol: 0.1 });
      }
    }
    const q = this.hold;
    if (!q) return false;
    if (Math.hypot(i.x - i.sx, i.y - i.sy) > 8) q.moved = true;
    if (q.moved) q.ids.forEach((c, k) => {
      const l = this.look[c];
      l.tx = l.x = i.x + q.dx;
      l.ty = l.y = i.y + q.dy + k * this.cw * 0.36;
    });
    if (i.down) return true;
    this.hold = null;
    const l = this.look[q.ids[0]], ok = q.moved ? drop(q, l.x, l.y) : tap(q);
    if (!ok) {
      back();
      if (!q.moved) {
        this.h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
        q.ids.forEach((c) => (this.look[c].x += 7));
      }
    }
    return true;
  }
  /** Everything tumbles off the table. Call once; done() turns true at the end. */
  party(ids: number[]) {
    this.fly = ids;
    this.fall = 0;
    this.h.sound.winner();
  }
  get partying() {
    return this.fall >= 0;
  }
  done(dt: number) {
    if (this.fall < 0) return false;
    this.fall += dt;
    const H = this.cv.h - this.ch / 2;
    this.fly.slice(0, Math.floor(this.fall * 18)).forEach((c, i) => {
      const l = this.look[c];
      if (!l.vx) {
        l.vx = ((i * 73) % 2 ? 1 : -1) * (90 + ((i * 37) % 200));
        l.vy = -120 - ((i * 53) % 260);
        l.z = 9000 + i;
        l.flip = 1;
        l.up = true;
        l.gone = false;
      }
      l.vy += 1250 * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.rot += l.vx * dt * 0.004;
      if (l.y > H && l.vy > 0) {
        l.y = H;
        l.vy *= -0.78;
      }
    });
    return this.fall > 2.6;
  }
  slot(x: number, y: number, s = -1, ring = false) {
    const g = this.cv.g, cw = this.cw, ch = this.ch;
    rr(g, x - cw / 2, y - ch / 2, cw, ch, cw * 0.1);
    g.fillStyle = "rgba(0,0,0,.16)";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "rgba(255,255,255,.22)";
    g.stroke();
    g.globalAlpha = 0.25;
    if (s >= 0) suit(g, s, x, y, cw * 0.24, "#ffffff");
    if (ring) {
      g.strokeStyle = "#ffffff";
      g.lineWidth = cw * 0.07;
      g.beginPath();
      g.arc(x, y, cw * 0.2, 0.6, 5.7);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  begin(dt: number) {
    this.cv.begin(dt);
    felt(this.cv.g, this.cv.w, this.cv.h, FELT[this.h.skin] ?? FELT.classic);
  }
  cards(dim?: (id: number) => boolean, from = -Infinity, to = Infinity) {
    const g = this.cv.g, held = this.hold?.moved ? this.hold.ids : [], pulse = 0.65 + Math.sin(this.t * 9) * 0.35;
    const ids = this.look.map((_, i) => i).filter((i) => !this.look[i].gone && this.look[i].z >= from && this.look[i].z < to).sort((a, b) => this.look[a].z - this.look[b].z);
    for (const c of ids) {
      const l = this.look[c];
      if (l.y > this.cv.h + 250 || l.y < -250) continue;
      const moving = Math.hypot(l.tx - l.x, l.ty - l.y) > 4;
      this.deck.draw(g, this.face[c], l.x, l.y, this.cw * l.k, l.flip, { lift: held.includes(c) ? 1 : moving && !l.vx ? 0.4 : 0, rot: l.rot, glow: this.hot.has(c) ? `rgba(255,214,60,${pulse})` : undefined, dim: dim?.(c) });
    }
    if (this.target) {
      const [x, y] = this.target, { cw, ch } = this;
      rr(g, x - cw / 2 - 3, y - ch / 2 - 3, cw + 6, ch + 6, cw * 0.12);
      g.lineWidth = 4;
      g.strokeStyle = `rgba(90,220,255,${pulse})`;
      g.stroke();
    }
  }
  /** A row of small buttons along the bottom edge. */
  buttons(list: [id: string, text: string, color?: string][], y = this.cv.h - 50) {
    this.btn.clear();
    if (this.h.phase !== "play" || this.h.auto || this.h.clean || this.partying) return;
    const ws = list.map(([, s]) => Math.max(74, s.length * 9.5 + 24)), n = list.length;
    list.forEach(([id, s, c], k) => {
      const x = n === 1 ? this.cv.w / 2 - ws[0] / 2 : k === 0 ? 10 : k === n - 1 ? this.cv.w - ws[k] - 10 : this.cv.w / 2 - ws[k] / 2 + (k - (n - 1) / 2) * (ws[k] + 10) * (n > 3 ? 1 : 0);
      this.btn.add(this.cv, id, s, x, y, ws[k], 40, c);
    });
  }
  pressed() {
    return this.h.input.pressed ? this.btn.at(this.h.input.x, this.h.input.y) : "";
  }
  /** A small dark tag with a number or a word on it. */
  tag(s: string, x: number, y: number, size = 15, c = INK, ink = "#fff") {
    const g = this.cv.g, w = s.length * size * 0.56 + size * 1.1;
    rr(g, x - w / 2, y - size * 0.8, w, size * 1.6, size * 0.8);
    g.fillStyle = c;
    g.fill();
    label(g, s, x, y + 1, size, ink, "");
  }
  destroy() {
    this.cv.destroy();
  }
}
export function shuffled(n: number, r: () => number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
