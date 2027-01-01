import type { Overlay } from "./hud";
import { disc, label } from "./two";
import { clamp, ease, type Host } from "./types";

/** Square cells centred on the origin, with walking, sight and path-finding. */
export class Grid {
  solid: Uint8Array;
  /** Blocks the view as well as the way. */
  tall: Uint8Array;
  private fields = new Map<number, Int16Array>();
  constructor(public cols: number, public rows: number, public size: number) {
    this.solid = new Uint8Array(cols * rows);
    this.tall = new Uint8Array(cols * rows);
  }
  id = (i: number, j: number) => j * this.cols + i;
  cell(x: number, z: number): [number, number] {
    return [Math.floor(x / this.size + this.cols / 2), Math.floor(z / this.size + this.rows / 2)];
  }
  mid(i: number, j: number): [number, number] {
    return [(i + 0.5 - this.cols / 2) * this.size, (j + 0.5 - this.rows / 2) * this.size];
  }
  blocked(i: number, j: number) {
    return i < 0 || j < 0 || i >= this.cols || j >= this.rows || this.solid[this.id(i, j)] > 0;
  }
  /** Call after changing `solid`. */
  changed() {
    this.fields.clear();
  }
  /** Steps from every cell to this one; -1 where there is no way. */
  field(i: number, j: number) {
    const k = this.id(i, j), had = this.fields.get(k);
    if (had) return had;
    const d = new Int16Array(this.cols * this.rows).fill(-1), q = [[i, j]];
    d[k] = 0;
    for (let n = 0; n < q.length; n++) {
      const [a, b] = q[n], v = d[this.id(a, b)] + 1;
      for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
        if (this.blocked(x, y) || d[this.id(x, y)] >= 0) continue;
        d[this.id(x, y)] = v;
        q.push([x, y]);
      }
    }
    if (this.fields.size > 90) this.fields.clear();
    this.fields.set(k, d);
    return d;
  }
  far(x0: number, z0: number, x1: number, z1: number) {
    const [a, b] = this.cell(x0, z0), [i, j] = this.cell(x1, z1), d = this.field(i, j)[this.id(a, b)] ?? -1;
    return d < 0 ? 999 : d * this.size;
  }
  /** The next point to walk towards on the way from one place to another. */
  next(x0: number, z0: number, x1: number, z1: number): [number, number] {
    const [a, b] = this.cell(x0, z0), [i, j] = this.cell(x1, z1), f = this.field(i, j);
    if (Math.abs(a - i) + Math.abs(b - j) < 1) return [x1, z1];
    let best: [number, number] = [x1, z1], bd = 9999;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) {
      if ((!u && !v) || this.blocked(a + u, b + v)) continue;
      const d = f[this.id(a + u, b + v)];
      if (d < 0 || (u && v && (this.blocked(a + u, b) || this.blocked(a, b + v)))) continue;
      const s = d + (u && v ? 0.4 : 0);
      if (s < bd) {
        bd = s;
        best = this.mid(a + u, b + v);
      }
    }
    return best;
  }
  push(x: number, z: number, r: number): [number, number] {
    const [a, b] = this.cell(x, z), h = this.size / 2;
    for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      if (!this.blocked(a + u, b + v)) continue;
      const [mx, mz] = this.mid(a + u, b + v), cx = clamp(x, mx - h, mx + h), cz = clamp(z, mz - h, mz + h), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-5) {
        x = cx + (dx / d) * r;
        z = cz + (dz / d) * r;
      } else if (Math.abs(x - mx) > Math.abs(z - mz)) x = mx + Math.sign(x - mx || 1) * (h + r);
      else z = mz + Math.sign(z - mz || 1) * (h + r);
    }
    return [x, z];
  }
  sight(x0: number, z0: number, x1: number, z1: number) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / (this.size * 0.18));
    for (let k = 1; k < n; k++) {
      const [i, j] = this.cell(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n);
      if (i < 0 || j < 0 || i >= this.cols || j >= this.rows || this.tall[this.id(i, j)]) return false;
    }
    return true;
  }
}

export interface Btn {
  id: string;
  text: string;
  color: string;
  on: boolean;
  keys: string[];
  /** Fires while held instead of once per press. */
  hold?: boolean;
}

/** First-person hands: mouse look with a fallback, keys, and two thumbs with buttons on a phone. */
export class Walker {
  yaw = 0;
  pitch = 0;
  x = 0;
  y = 0;
  run = false;
  sneak = false;
  /** Click or tap that was not on a button. */
  tap = false;
  btns: Btn[] = [];
  /** How far down and up you can look, when a game needs more than usual. */
  span: [number, number] | null = null;
  /** A menu is up: clicks go to it and do not grab the mouse. */
  menu = false;
  private fired = new Set<string>();
  private down = new Map<string, number>();
  private mx = 0;
  private my = 0;
  private stick: { id: number; x: number; y: number } | null = null;
  private look: { id: number; x: number; y: number; t: number; d: number } | null = null;
  constructor(private h: Host, private ui: Overlay) {
    h.el.addEventListener("pointermove", this.move);
    h.el.addEventListener("pointerdown", this.lock);
  }
  private move = (e: MouseEvent) => {
    if (document.pointerLockElement !== this.h.el) return;
    this.mx += e.movementX;
    this.my += e.movementY;
  };
  private lock = (e: PointerEvent) => {
    if (this.menu || e.pointerType !== "mouse" || this.h.phase !== "play" || this.h.auto || document.pointerLockElement === this.h.el) return;
    try {
      (this.h.el.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {});
    } catch {}
  };
  get locked() {
    return document.pointerLockElement === this.h.el;
  }
  free() {
    if (this.locked) document.exitPointerLock();
  }
  reset(yaw = 0) {
    this.yaw = yaw;
    this.pitch = this.x = this.y = this.mx = this.my = 0;
    this.stick = this.look = null;
    this.fired.clear();
    this.down.clear();
    this.run = this.sneak = this.tap = false;
  }
  hit(id: string) {
    return this.fired.has(id);
  }
  held(id: string) {
    return this.down.has(id) || this.h.input.held(...(this.btns.find((b) => b.id === id)?.keys ?? []));
  }
  private spot(k: number) {
    // An arc around the right thumb.
    return [{ x: this.ui.w - 60, y: this.ui.h - 84, r: 41 }, { x: this.ui.w - 150, y: this.ui.h - 58, r: 32 }, { x: this.ui.w - 52, y: this.ui.h - 176, r: 32 }][k];
  }
  read(dt: number) {
    const i = this.h.input;
    this.fired.clear();
    this.tap = false;
    this.x = this.y = 0;
    this.run = this.sneak = false;
    for (const b of this.btns) if (b.on && i.hit(...b.keys)) this.fired.add(b.id);
    if (i.touch) this.thumbs(dt);
    else {
      this.x = (i.held("KeyD") ? 1 : 0) - (i.held("KeyA") ? 1 : 0);
      this.y = (i.held("KeyS", "ArrowDown") ? 1 : 0) - (i.held("KeyW", "ArrowUp") ? 1 : 0);
      this.run = i.held("ShiftLeft", "ShiftRight");
      this.sneak = i.held("KeyC");
      this.yaw += ((i.held("ArrowLeft") ? 1 : 0) - (i.held("ArrowRight") ? 1 : 0)) * 2.4 * dt;
      if (this.locked) {
        this.yaw -= this.mx * 0.0022;
        this.pitch = clamp(this.pitch - this.my * 0.002, this.span?.[0] ?? -1, this.span?.[1] ?? 0.9);
      } else if (i.x || i.y) {
        // No pointer lock here: the view leans towards the cursor instead.
        const sx = clamp((i.x / this.h.w) * 2 - 1, -1, 1), sy = clamp(1 - (i.y / this.h.h) * 2, -1, 1);
        this.yaw -= Math.max(0, Math.abs(sx) - 0.3) * Math.sign(sx) * 3.6 * dt;
        this.pitch += (sy * (this.span ? 1.1 : 0.35) - this.pitch) * ease(4, dt);
      }
      this.tap = i.pressed;
    }
    this.mx = this.my = 0;
    const l = Math.hypot(this.x, this.y);
    if (l > 1) {
      this.x /= l;
      this.y /= l;
    }
  }
  private thumbs(dt: number) {
    const F = this.h.input.fingers, shown = this.btns.filter((b) => b.on);
    if (this.stick && !F.has(this.stick.id)) this.stick = null;
    if (this.look && !F.has(this.look.id)) {
      if (this.look.t < 0.22 && this.look.d < 12) this.tap = true;
      this.look = null;
    }
    this.down.forEach((id, k) => {
      if (!F.has(id)) this.down.delete(k);
    });
    F.forEach((f, id) => {
      if (this.stick?.id === id || this.look?.id === id || [...this.down.values()].includes(id)) return;
      const k = shown.findIndex((_, n) => {
        const s = this.spot(n);
        return s && Math.hypot(f.x - s.x, f.y - s.y) < s.r + 9;
      });
      if (k >= 0) {
        this.down.set(shown[k].id, id);
        this.fired.add(shown[k].id);
      } else if (f.x < this.ui.w * 0.45 && !this.stick) this.stick = { id, x: f.x, y: f.y };
      else if (!this.look) this.look = { id, x: f.x, y: f.y, t: 0, d: 0 };
    });
    if (this.stick) {
      const f = F.get(this.stick.id)!, dx = f.x - this.stick.x, dy = f.y - this.stick.y, d = Math.hypot(dx, dy);
      if (d > 7) {
        this.x = (dx / d) * Math.min(1, d / 34);
        this.y = (dy / d) * Math.min(1, d / 34);
        this.sneak = d < 26;
        this.run = d > 62;
      }
    }
    if (this.look) {
      const f = F.get(this.look.id)!, l = this.look;
      this.yaw -= (f.x - l.x) * 0.0062;
      this.pitch = clamp(this.pitch - (f.y - l.y) * 0.0045, this.span?.[0] ?? -0.8, this.span?.[1] ?? 0.7);
      l.d += Math.hypot(f.x - l.x, f.y - l.y);
      l.x = f.x;
      l.y = f.y;
      l.t += dt;
    }
  }
  /** World direction of the current input. */
  get dir(): [number, number] {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return [this.x * c + this.y * s, -this.x * s + this.y * c];
  }
  draw() {
    const g = this.ui.g, H = this.ui.h;
    if (!this.h.input.touch || this.h.auto || this.h.phase !== "play") return;
    this.btns.filter((b) => b.on).forEach((b, n) => {
      const s = this.spot(n);
      if (!s) return;
      const d = this.down.has(b.id) ? 3 : 0;
      g.globalAlpha = 0.92;
      disc(g, s.x, s.y + 4, s.r, "rgba(12,10,24,.6)");
      disc(g, s.x, s.y + d, s.r, b.color);
      label(g, b.text, s.x, s.y + d + 1, s.r * (b.text.length > 5 ? 0.36 : 0.44), "#ffffff");
    });
    const q = this.stick, bx = q ? q.x : 78, by = q ? q.y : H - 86, f = q && this.h.input.fingers.get(q.id), l = f ? Math.hypot(f.x - bx, f.y - by) : 0, k = l > 40 ? 40 / l : 1;
    g.globalAlpha = 0.8;
    disc(g, bx, by, 48, "rgba(255,255,255,.2)");
    disc(g, f ? bx + (f.x - bx) * k : bx, f ? by + (f.y - by) * k : by, 23, l > 62 ? "#ff8a5a" : "#ffffff");
    g.globalAlpha = 1;
  }
  destroy() {
    this.free();
    this.h.el.removeEventListener("pointermove", this.move);
    this.h.el.removeEventListener("pointerdown", this.lock);
  }
}
