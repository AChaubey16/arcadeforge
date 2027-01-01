import { Stage, THREE, bake, ball, box, cyl, mat, mesh, palmGeo, pineGeo, rock, soft, treeGeo } from "../kit/three";
import { Overlay } from "../kit/hud";
import { label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import { COL, NAME, other, plates, type Who } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 108, root: 45, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, 4, 2, 5, 4, -1, 2, 4, -1, 2, 0, 1, 2, 0, -1] };

/** Tile size, ball radius, cup radius, gravity, rolling drag, wall height, top shot speed. */
const T = 2, R = 0.17, CUP = 0.31, G = 12, DRAG = 2.2, WH = 0.34, VMAX = 13.5, STEP = 1 / 240;

type Obj =
  | { k: "mill"; c: number; r: number; w?: number }
  | { k: "spin"; c: number; r: number; len: number; w: number }
  | { k: "move"; c: number; r: number; dx: number; dz: number; sx: number; sz: number; w: number; p?: number }
  | { k: "bump"; c: number; r: number }
  | { k: "pipe"; a: [number, number]; b: [number, number]; dir: number };
interface Hole {
  name: string;
  par: number;
  /** . floor  S tee  H cup  s sand  i ice  w water  K kicker  ^v<> boosters  1-4 cut corners NW NE SE SW */
  map: string[];
  hills?: [number, number, number, number][];
  /** Raised ground: row where the climb starts, row where it ends, height. */
  steps?: [number, number, number][];
  objs?: Obj[];
}
const HOLES: Hole[] = [
  { name: "First Tee", par: 2, map: ["1.2", ".H.", "...", "...", ".S."] },
  { name: "Round the Bend", par: 2, map: ["1....", "....H", "..   ", "..   ", ".S   "] },
  { name: "Speed Bump", par: 2, map: ["1.2", ".H.", "...", "...", "...", ".S."], hills: [[1, 3, 0.7, 0.85]] },
  { name: "Sandy Toes", par: 3, map: ["1H.2", "ss..", "..ss", "ss..", "..ss", "4S.3"] },
  { name: "The Old Mill", par: 2, map: ["1.2", ".H.", "...", "...", "...", "...", ".S."], objs: [{ k: "mill", c: 1, r: 3 }] },
  { name: "Pinball", par: 3, map: ["1..H.2", "......", "......", "......", "......", "4..S.3"], objs: [{ k: "bump", c: 1, r: 1.6 }, { k: "bump", c: 3, r: 2 }, { k: "bump", c: 2, r: 3 }, { k: "bump", c: 4, r: 3.2 }, { k: "bump", c: 4.4, r: 1.2 }, { k: "bump", c: 0.6, r: 3.4 }] },
  { name: "Over the Pond", par: 2, map: ["1.2", ".H.", "...", "...", "www", "wKw", "...", "...", ".S."] },
  { name: "Zigzag", par: 3, map: ["1...2", ".H...", "   ..", "1...3", "..   ", "4...2", "   ..", "S...3"] },
  { name: "Whirligig", par: 3, map: ["1...2", "..H..", ".....", ".....", ".....", ".....", "4.S.3"], objs: [{ k: "spin", c: 2, r: 3, len: 2.9, w: 1.3 }, { k: "bump", c: 0.3, r: 2 }, { k: "bump", c: 3.7, r: 2 }] },
  { name: "Up the Hill", par: 3, map: ["1..2", ".H..", "....", "....", "....", "....", "..S."], steps: [[4.4, 2.6, 1.1]] },
  { name: "Ice Rink", par: 3, map: ["1iiii2", "iiiHii", "iiiiii", "ii  ii", "ii  ii", "iiiiii", "4.S..3"], objs: [{ k: "bump", c: 1.5, r: 1.8 }] },
  { name: "Pipe Dream", par: 2, map: ["1...2", "..H..", "4...3", "     ", "1...2", ".....", ".....", "4.S.3"], objs: [{ k: "pipe", a: [2, 4], b: [2, 2.1], dir: -1 }, { k: "bump", c: 1, r: 5 }, { k: "bump", c: 3, r: 5 }] },
  { name: "Conveyor", par: 3, map: ["1>>>2", "^   v", "^   v", "^   v", "^   .", "^   H", ".    ", "S    "] },
  { name: "Rush Hour", par: 3, map: ["1...2", "..H..", ".....", ".....", ".....", ".....", ".....", "4.S.3"], objs: [{ k: "move", c: 2, r: 2.3, dx: 3.1, dz: 0, sx: 1.7, sz: 0.7, w: 1.1 }, { k: "move", c: 2, r: 3.7, dx: 3.1, dz: 0, sx: 1.7, sz: 0.7, w: 1.4, p: 2 }, { k: "move", c: 2, r: 5.1, dx: 3.1, dz: 0, sx: 1.7, sz: 0.7, w: 0.9, p: 4 }] },
  { name: "Treasure Island", par: 3, map: ["wwwwwww", "ww1.2ww", "ww.H.ww", "ww4.3ww", "wwwwwww", "wwwKwww", "  ...  ", "  ...  ", "  .S.  "] },
  { name: "Camel Humps", par: 3, map: ["1...2", "..H..", ".....", ".....", ".....", ".....", ".....", "4.S.3"], hills: [[0.6, 2.8, 0.95, 1], [3.2, 3.4, 0.95, 1], [1.7, 4.9, 0.8, 0.9], [4, 5.4, 0.6, 0.8]] },
  { name: "Gauntlet", par: 3, map: ["1.2", ".H.", "...", "s.s", "...", "...", "...", "...", "...", ".S."], objs: [{ k: "mill", c: 1, r: 4.6, w: 1.25 }, { k: "spin", c: 1, r: 7, len: 1.55, w: 1.7 }] },
  { name: "Grand Finale", par: 4, map: ["1....2  ", "..H...  ", "4..s..  ", "   ...  ", "   www  ", "   wKw  ", "   ...  ", "1.....2 ", ".....>. ", "..  4.3 ", "..      ", "S.      "], hills: [[1.4, 7.4, 0.5, 0.7]], objs: [{ k: "spin", c: 1.2, r: 1.2, len: 0.01, w: 0 }, { k: "bump", c: 4.6, r: 1 }, { k: "bump", c: 0.6, r: 0.7 }] },
];
HOLES[17].objs!.shift();

interface Seg { x1: number; z1: number; x2: number; z2: number; nx: number; nz: number }
interface Sim { x: number; y: number; z: number; vx: number; vy: number; vz: number; air: boolean; t: number; port: number; done: "" | "cup" | "wet" | "stop"; rest: number }
type Say = (what: "wall" | "bump" | "cup" | "splash" | "boost" | "pipe" | "land" | "lip", v: number, x: number, z: number, i?: number) => void;

/** Geometry and rules of one hole, with no drawing in it, so the solver can use it too. */
class Course {
  W: number;
  H: number;
  segs: Seg[] = [];
  tee = { x: 0, z: 0 };
  cup = { x: 0, z: 0 };
  dist: number[] = [];
  objs: Obj[];
  constructor(public o: Hole) {
    this.W = Math.max(...o.map.map((r) => r.length));
    this.H = o.map.length;
    this.objs = o.objs ?? [];
    for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) {
      const t = this.at(c, r);
      if (t === "S") this.tee = this.pos(c, r);
      if (t === "H") this.cup = this.pos(c, r);
      if (t === " ") continue;
      const p = this.pos(c, r), a = p.x - T / 2, b = p.x + T / 2, u = p.z - T / 2, d = p.z + T / 2;
      if (this.side(c, r, 0) && !this.side(c, r - 1, 2)) this.segs.push({ x1: a, z1: u, x2: b, z2: u, nx: 0, nz: -1 });
      if (this.side(c, r, 1) && !this.side(c + 1, r, 3)) this.segs.push({ x1: b, z1: u, x2: b, z2: d, nx: 1, nz: 0 });
      if (this.side(c, r, 2) && !this.side(c, r + 1, 0)) this.segs.push({ x1: b, z1: d, x2: a, z2: d, nx: 0, nz: 1 });
      if (this.side(c, r, 3) && !this.side(c - 1, r, 1)) this.segs.push({ x1: a, z1: d, x2: a, z2: u, nx: -1, nz: 0 });
      const q = Math.SQRT1_2;
      if (t === "1") this.segs.push({ x1: a, z1: d, x2: b, z2: u, nx: -q, nz: -q });
      if (t === "2") this.segs.push({ x1: a, z1: u, x2: b, z2: d, nx: q, nz: -q });
      if (t === "3") this.segs.push({ x1: b, z1: u, x2: a, z2: d, nx: q, nz: q });
      if (t === "4") this.segs.push({ x1: b, z1: d, x2: a, z2: u, nx: -q, nz: q });
    }
    // Walking distance to the cup, for the solver.
    this.dist = Array(this.W * this.H).fill(99);
    const q: [number, number][] = [[Math.round(this.col(this.cup.x)), Math.round(this.row(this.cup.z))]];
    this.dist[q[0][1] * this.W + q[0][0]] = 0;
    while (q.length) {
      const [c, r] = q.shift()!, d0 = this.dist[r * this.W + c];
      const go = (c2: number, r2: number, w: number) => {
        if (this.at(c2, r2) === " ") return;
        const k = r2 * this.W + c2;
        if (d0 + w < this.dist[k]) {
          this.dist[k] = d0 + w;
          q.push([c2, r2]);
        }
      };
      for (const [dc, dr, s] of [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]]) if (this.side(c, r, s) && this.side(c + dc, r + dr, (s + 2) % 4)) go(c + dc, r + dr, 1);
      for (const o of this.objs) if (o.k === "pipe" && Math.round(o.b[0]) === c && Math.round(o.b[1]) === r) go(Math.round(o.a[0]), Math.round(o.a[1]), 1);
    }
  }
  at(c: number, r: number) {
    return r < 0 || c < 0 || r >= this.H ? " " : (this.o.map[r][c] ?? " ");
  }
  /** Is this side of the tile open ground? 0 up, 1 right, 2 down, 3 left. */
  side(c: number, r: number, s: number) {
    const t = this.at(c, r);
    if (t === " ") return false;
    return !((t === "1" && (s === 0 || s === 3)) || (t === "2" && (s === 0 || s === 1)) || (t === "3" && (s === 1 || s === 2)) || (t === "4" && (s === 2 || s === 3)));
  }
  pos(c: number, r: number) {
    return { x: (c - (this.W - 1) / 2) * T, z: (r - (this.H - 1) / 2) * T };
  }
  col = (x: number) => x / T + (this.W - 1) / 2;
  row = (z: number) => z / T + (this.H - 1) / 2;
  tile(x: number, z: number) {
    const c = Math.round(this.col(x)), r = Math.round(this.row(z)), t = this.at(c, r);
    if (t < "1" || t > "4") return t;
    const u = this.col(x) - c + 0.5, v = this.row(z) - r + 0.5;
    return (t === "1" ? u + v >= 0.98 : t === "2" ? v >= u - 0.02 : t === "3" ? u + v <= 1.02 : v <= u + 0.02) ? "." : " ";
  }
  /** Ground height, sampled as if standing in tile (c, r). */
  high(x: number, z: number, c = Math.round(this.col(x)), r = Math.round(this.row(z))) {
    const t = this.at(c, r);
    if (t === "w") return -0.42;
    let y = 0;
    const rr2 = this.row(z);
    for (const [a, b, hh] of this.o.steps ?? []) {
      const k = clamp((a - rr2) / (a - b), 0, 1);
      y += hh * k * k * (3 - 2 * k);
    }
    for (const [hc, hr, hh, w] of this.o.hills ?? []) {
      const p = this.pos(hc, hr), d = ((x - p.x) ** 2 + (z - p.z) ** 2) / (w * w * 2.2);
      if (d < 6) y += hh * Math.exp(-d);
    }
    if (t === "K") y += 0.72 * Math.pow(clamp(r + 0.5 - rr2, 0, 1), 1.35);
    return y;
  }
  /** Where a sliding block is at a time. */
  slide(o: Extract<Obj, { k: "move" }>, t: number) {
    const p = this.pos(o.c, o.r), s = Math.sin(t * o.w + (o.p ?? 0)), v = Math.cos(t * o.w + (o.p ?? 0)) * o.w;
    return { x: p.x + o.dx * s, z: p.z + o.dz * s, vx: o.dx * v, vz: o.dz * v };
  }
  gate(o: Extract<Obj, { k: "mill" }>, t: number) {
    // Four blades: shut whenever one hangs in front of the arch.
    const a = ((t * (o.w ?? 0.95)) % (Math.PI / 2)) / (Math.PI / 2);
    return a < 0.2 || a > 0.8;
  }
  start(): Sim {
    return { ...this.tee, y: this.high(this.tee.x, this.tee.z) + R, vx: 0, vy: 0, vz: 0, air: false, t: 0, port: 0, done: "", rest: 0 };
  }
  private bounce(s: Sim, nx: number, nz: number, pen: number, e: number, wx = 0, wz = 0) {
    s.x += nx * pen;
    s.z += nz * pen;
    const vn = (s.vx - wx) * nx + (s.vz - wz) * nz;
    if (vn >= 0) return 0;
    s.vx -= nx * vn * (1 + e);
    s.vz -= nz * vn * (1 + e);
    return -vn;
  }
  private wall(s: Sim, x1: number, z1: number, x2: number, z2: number, rad: number, e: number, wx = 0, wz = 0) {
    const ex = x2 - x1, ez = z2 - z1, u = clamp(((s.x - x1) * ex + (s.z - z1) * ez) / (ex * ex + ez * ez || 1), 0, 1), dx = s.x - x1 - ex * u, dz = s.z - z1 - ez * u, d = Math.hypot(dx, dz);
    if (d >= rad || d < 1e-6) return 0;
    return this.bounce(s, dx / d, dz / d, rad - d, e, wx, wz);
  }
  step(s: Sim, dt: number, say?: Say) {
    s.t += dt;
    if (s.done) return;
    s.port = Math.max(0, s.port - dt);
    const t = this.tile(s.x, s.z), g0 = t === " " ? -1.2 : this.high(s.x, s.z);
    let sp = Math.hypot(s.vx, s.vz);
    if (!s.air) {
      if (t === "w") {
        s.done = "wet";
        say?.("splash", sp, s.x, s.z);
        return;
      }
      const e = 0.03, gx = (this.high(s.x + e, s.z, Math.round(this.col(s.x)), Math.round(this.row(s.z))) - this.high(s.x - e, s.z, Math.round(this.col(s.x)), Math.round(this.row(s.z)))) / (2 * e), gz = (this.high(s.x, s.z + e, Math.round(this.col(s.x)), Math.round(this.row(s.z))) - this.high(s.x, s.z - e, Math.round(this.col(s.x)), Math.round(this.row(s.z)))) / (2 * e), drag = t === "s" ? 11 : t === "i" ? 0.75 : DRAG;
      let ax = -G * gx * 0.8, az = -G * gz * 0.8;
      const bi = "^>v<".indexOf(t);
      if (bi >= 0) {
        ax += [0, 1, 0, -1][bi] * 15;
        az += [-1, 0, 1, 0][bi] * 15;
        if (sp < 1 || Math.random() < 0) say?.("boost", sp, s.x, s.z);
        if (sp > 11) ax = az = 0;
      }
      const pull = Math.hypot(ax, az);
      if (sp < 0.09 && pull < drag) {
        s.vx = s.vz = 0;
        s.rest += dt;
        if (s.rest > 0.12) s.done = "stop";
        return;
      }
      s.rest = 0;
      s.vx += ax * dt;
      s.vz += az * dt;
      sp = Math.hypot(s.vx, s.vz);
      const k = Math.max(0, sp - (drag + (t === "s" ? 0 : sp * 0.07)) * dt) / (sp || 1);
      s.vx *= k;
      s.vz *= k;
    } else s.vy -= G * dt;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    const t1 = this.tile(s.x, s.z), g1 = t1 === " " ? -1.2 : this.high(s.x, s.z);
    if (s.air) {
      s.y += s.vy * dt;
      if (s.y - R <= g1) {
        if (t1 === "w" || t1 === " ") {
          s.done = "wet";
          say?.("splash", 6, s.x, s.z);
          return;
        }
        s.y = g1 + R;
        if (s.vy < -1.6) {
          say?.("land", -s.vy, s.x, s.z);
          s.vy *= -0.34;
        } else {
          s.air = false;
          s.vy = 0;
        }
      }
    } else {
      const rise = (g1 - g0) / dt, fallTo = s.y - R + s.vy * dt - G * dt * dt;
      if (g1 < fallTo - 0.004) {
        // The ground dropped away faster than the ball can fall.
        s.air = true;
        s.y += s.vy * dt;
      } else {
        s.y = g1 + R;
        s.vy = clamp(rise, -6, 6);
      }
    }
    // Cup.
    const cx = this.cup.x - s.x, cz = this.cup.z - s.z, cd = Math.hypot(cx, cz);
    if (!s.air && cd < CUP) {
      const v = Math.hypot(s.vx, s.vz);
      if (v < 6.6 * (1 - (cd / CUP) * 0.55)) {
        s.done = "cup";
        say?.("cup", v, s.x, s.z);
        return;
      }
      if (cd > CUP * 0.35) {
        const k = 11 * dt;
        s.vx += (cx / cd) * k * 3;
        s.vz += (cz / cd) * k * 3;
        say?.("lip", v, s.x, s.z);
      }
    }
    if (s.y - R < g1 + WH + 0.08 || !s.air) {
      for (const w of this.segs) {
        if (Math.abs(s.x - (w.x1 + w.x2) / 2) > T / 2 + 0.4 || Math.abs(s.z - (w.z1 + w.z2) / 2) > T / 2 + 0.4) continue;
        const v = this.wall(s, w.x1, w.z1, w.x2, w.z2, R, 0.74);
        if (v > 0) say?.("wall", v, s.x, s.z);
      }
    }
    this.objs.forEach((o, i) => {
      if (o.k === "bump") {
        const p = this.pos(o.c, o.r), dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz);
        if (d < 0.46 + R && d > 0) {
          const v = this.bounce(s, dx / d, dz / d, 0.46 + R - d, 1.05);
          if (v) {
            const q = Math.max(1, 4.2 / (Math.hypot(s.vx, s.vz) || 1));
            s.vx *= q;
            s.vz *= q;
            say?.("bump", v, s.x, s.z, i);
          }
        }
      } else if (o.k === "spin") {
        const p = this.pos(o.c, o.r), a = s.t * o.w, ca = Math.cos(a), sa = Math.sin(a), dx = s.x - p.x, dz = s.z - p.z;
        if (Math.hypot(dx, dz) < o.len + 0.5) {
          const v = this.wall(s, p.x - ca * o.len, p.z - sa * o.len, p.x + ca * o.len, p.z + sa * o.len, R + 0.12, 0.7, -dz * o.w, dx * o.w);
          if (v) say?.("wall", v, s.x, s.z);
        }
      } else if (o.k === "move") {
        const p = this.slide(o, s.t), x = clamp(s.x, p.x - o.sx / 2, p.x + o.sx / 2), z = clamp(s.z, p.z - o.sz / 2, p.z + o.sz / 2);
        let dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz);
        if (d >= R) return;
        let pen = R - d;
        if (d < 1e-4) {
          const px = o.sx / 2 - Math.abs(s.x - p.x), pz = o.sz / 2 - Math.abs(s.z - p.z);
          if (px < pz) [dx, dz, pen] = [Math.sign(s.x - p.x) || 1, 0, px + R];
          else [dx, dz, pen] = [0, Math.sign(s.z - p.z) || 1, pz + R];
          d = 1;
        }
        const v = this.bounce(s, dx / d, dz / d, pen, 0.7, p.vx, p.vz);
        if (v) say?.("wall", v, s.x, s.z);
      } else if (o.k === "mill") {
        const p = this.pos(o.c, o.r), g = 0.52, f = 0.62;
        if (Math.abs(s.z - p.z) > f + R + 0.1) return;
        let v = 0;
        for (const e of [-1, 1]) {
          for (const q of [-1, 1]) v += this.wall(s, p.x + e * g, p.z + q * f, p.x + e * 4, p.z + q * f, R, 0.74);
          v += this.wall(s, p.x + e * g, p.z - f, p.x + e * g, p.z + f, R, 0.6);
        }
        if (this.gate(o, s.t)) v += this.wall(s, p.x - g, p.z + f + 0.1, p.x + g, p.z + f + 0.1, R, 0.6);
        if (v) say?.("wall", v, s.x, s.z);
      } else if (!s.port && !s.air) {
        const a = this.pos(...o.a), b = this.pos(...o.b);
        if (Math.hypot(s.x - a.x, s.z - a.z) < 0.52) {
          const v = clamp(Math.hypot(s.vx, s.vz), 3.2, 7);
          s.x = b.x;
          s.z = b.z;
          s.y = this.high(b.x, b.z) + R;
          s.vx = 0;
          s.vz = o.dir * v;
          s.port = 1.2;
          say?.("pipe", v, a.x, a.z);
        }
      }
    });
  }
  /** Rough distance left, following the course. */
  far(x: number, z: number) {
    const k = this.dist[Math.round(this.row(z)) * this.W + Math.round(this.col(x))] ?? 99, e = Math.hypot(x - this.cup.x, z - this.cup.z);
    return k <= 1 ? e : Math.max(k * T, e);
  }
}

const LOOK = [
  { sky: ["#5bc4ff", "#e4f8ff"], land: "#8fd96a", path: ["#3fb364", "#48bf6e"], edge: "#fff4df", trees: 0 },
  { sky: ["#ff9d6b", "#ffe9c2"], land: "#f0cf8b", path: ["#2fa89a", "#38b5a6"], edge: "#fff1d8", trees: 1 },
  { sky: ["#7f7bff", "#ffd3ee"], land: "#c8b6ff", path: ["#4d9de8", "#58a9f2"], edge: "#ffffff", trees: 2 },
];
const BALLS: Record<string, string> = { white: "#ffffff", cherry: "#ff4f5e", lemon: "#ffe14a", gold: "#ffc21a" };

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#5bc4ff", "#e4f8ff"], fog: [45, 120], fov: 38, sun: { dir: [-8, 17, 6], area: 15, power: 2.7 }, ambient: { sky: "#f2f8ff", ground: "#9fcf90", power: 2 } });
  const ui = new Overlay(h), S = st.scene;
  let world = new THREE.Group(), course = new Course(HOLES[0]), built = -1;
  const landM = new THREE.MeshStandardMaterial({ roughness: 1 }), land = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), landM);
  land.position.y = -0.95;
  land.receiveShadow = true;
  S.add(land, world);
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 24, 16), new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1 }));
  ballM.castShadow = true;
  ballM.add(...[[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => mesh(ball(0.045, "#b8c4d8", [x * R * 1.06, y * R * 1.06, z * R * 1.06]), mat.solid, false)));
  S.add(ballM);
  const ball2 = ballM.clone();
  ball2.material = (ballM.material as THREE.MeshPhysicalMaterial).clone();
  ball2.visible = false;
  S.add(ball2);
  const flatM = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 14).rotateX(-Math.PI / 2), flatM("#ffffff", 0.95), 40), aS = new THREE.Shape();
  [[-0.3, 0], [0, 0.52], [0.3, 0], [0, 0.13]].forEach(([x, y], i) => (i ? aS.lineTo(x, y) : aS.moveTo(x, y)));
  const head = new THREE.Mesh(new THREE.ShapeGeometry(aS).rotateX(-Math.PI / 2), flatM("#ffd23f", 1)), halo = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 36).rotateX(-Math.PI / 2), flatM("#ffffff", 0.8));
  dots.frustumCulled = false;
  dots.renderOrder = head.renderOrder = halo.renderOrder = 2;
  S.add(dots, head, halo);
  /* moving parts, rebuilt per hole */
  let movers: { m: THREE.Object3D; o: Obj; pop: number }[] = [], blades: THREE.Object3D[] = [], flag = new THREE.Group(), cloth: THREE.Mesh | null = null, water: THREE.Mesh | null = null, chev: THREE.Mesh[] = [];

  function build() {
    const id = h.duo ? course6() : (h.level - 1) % HOLES.length;
    if (built === id) return;
    built = id;
    S.remove(world);
    world = new THREE.Group();
    S.add(world);
    movers = [];
    blades = [];
    chev = [];
    water = null;
    const c = (course = new Course(HOLES[id])), L = LOOK[Math.floor(id / 6)], rnd = seeded(id * 31 + 7);
    st.setSky(L.sky[0], L.sky[1]);
    landM.color.set(L.land);
    /* playing surface */
    const pos: number[] = [], col: number[] = [], N = 10, cc = new THREE.Color();
    const tri = (a: number[], b: number[], d: number[], q: string, sh = 1) => {
      pos.push(...a, ...b, ...d);
      cc.set(q).multiplyScalar(sh);
      for (let i = 0; i < 3; i++) col.push(cc.r, cc.g, cc.b);
    };
    const wet: THREE.BufferGeometry[] = [];
    for (let r = 0; r < c.H; r++) for (let k = 0; k < c.W; k++) {
      const t = c.at(k, r);
      if (t === " ") continue;
      const p = c.pos(k, r), x0 = p.x - T / 2, z0 = p.z - T / 2;
      if (t === "w") {
        wet.push(box(T, 0.06, T, "#ffffff", [p.x, -0.2, p.z]));
        for (const [a, b, d] of [[[x0, -0.6, z0], [x0, -0.6, z0 + T], [x0 + T, -0.6, z0]], [[x0 + T, -0.6, z0], [x0, -0.6, z0 + T], [x0 + T, -0.6, z0 + T]]]) tri(a, b, d, "#2f8fd8");
      } else
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
          const q = (u: number, v: number) => {
            const x = x0 + (u / N) * T, z = z0 + (v / N) * T;
            return [x, c.high(x, z, k, r), z];
          };
          const f = (i + 0.5) / N, g = (j + 0.5) / N, base = t === "s" ? ((i * 7 + j * 5 + k) % 3 ? "#f3dc9c" : "#eed28c") : t === "i" ? ((k + r) % 2 ? "#cdf3ff" : "#dff8ff") : t === "K" ? (Math.floor(j / 2.5) % 2 ? "#ffd23f" : "#ff8f2a") : "^>v<".includes(t) ? "#5b3df5" : L.path[(k + r) % 2];
          const a = q(i, j), b = q(i, j + 1), d = q(i + 1, j), e = q(i + 1, j + 1);
          if (t >= "1" && t <= "4") {
            const main = t === "1" ? f + g : t === "2" ? 1 + g - f : t === "3" ? 2 - f - g : 1 + f - g;
            if (main < 0.99) continue;
            if (main < 1.01) {
              if (t === "1") tri(d, b, e, base);
              if (t === "2") tri(a, b, e, base);
              if (t === "3") tri(a, b, d, base);
              if (t === "4") tri(a, e, d, base);
              continue;
            }
          }
          // Leave the cup open.
          if (t === "H" && Math.hypot(f - 0.5, g - 0.5) * T < CUP * 0.9) {
            continue;
          }
          tri(a, b, d, base);
          tri(d, b, e, base);
        }
      // Drops between tiles, such as the front of a kicker or a river bank.
      const drop = (c2: number, r2: number, f: (u: number) => [number, number]) => {
        const t2 = c.at(c2, r2);
        if (t2 === " ") return;
        for (let i = 0; i < N; i++) {
          const [ax, az] = f(i / N), [bx, bz] = f((i + 1) / N), a1 = c.high(ax, az, k, r), b1 = c.high(bx, bz, k, r), a2 = t2 === "w" ? -0.6 : c.high(ax, az, c2, r2), b2 = t2 === "w" ? -0.6 : c.high(bx, bz, c2, r2);
          if (a1 - a2 < 0.002 && b1 - b2 < 0.002) continue;
          tri([ax, a1, az], [bx, b1, bz], [ax, a2, az], L.edge, 0.8);
          tri([bx, b1, bz], [bx, b2, bz], [ax, a2, az], L.edge, 0.8);
        }
      };
      if (t !== "w") {
        drop(k, r - 1, (u) => [x0 + u * T, z0]);
        drop(k, r + 1, (u) => [x0 + (1 - u) * T, z0 + T]);
        drop(k - 1, r, (u) => [x0, z0 + (1 - u) * T]);
        drop(k + 1, r, (u) => [x0 + T, z0 + u * T]);
      }
      if ("^>v<".includes(t)) {
        const s = new THREE.Shape();
        [[-0.55, -0.35], [0, 0.2], [0.55, -0.35], [0.55, 0], [0, 0.55], [-0.55, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
        for (const e of [-0.45, 0.45]) {
          const m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), flatM("#ffd23f", 1)), a = "^>v<".indexOf(t);
          m.rotation.y = -a * (Math.PI / 2);
          m.position.set(p.x + [0, 1, 0, -1][a] * e, c.high(p.x, p.z) + 0.02, p.z + [-1, 0, 1, 0][a] * e);
          m.userData.e = e;
          world.add(m);
          chev.push(m);
        }
      }
    }
    // Rails: inner face, top and outer skirt follow the ground.
    const TH = 0.26, posts = new Map<string, [number, number, number]>();
    for (const s of c.segs) {
      const mx = (s.x1 + s.x2) / 2 - s.nx * 0.2, mz = (s.z1 + s.z2) / 2 - s.nz * 0.2, k = Math.round(c.col(mx)), r = Math.round(c.row(mz)), wetT = c.at(k, r) === "w", at = (u: number): number[] => {
        const x = lerp(s.x1, s.x2, u), z = lerp(s.z1, s.z2, u);
        return [x, (wetT ? 0 : c.high(x, z, k, r)) + WH, z];
      };
      for (let i = 0; i < N; i++) {
        const a = at(i / N), b = at((i + 1) / N), ao = [a[0] + s.nx * TH, a[1], a[2] + s.nz * TH], bo = [b[0] + s.nx * TH, b[1], b[2] + s.nz * TH], lo = (p: number[], y: number) => [p[0], y, p[2]];
        const inner = i % 10 === 0 || i % 10 === 9 ? L.edge : L.edge;
        tri(a, b, lo(a, a[1] - WH - (wetT ? 0.6 : 0)), inner, 0.86);
        tri(b, lo(b, b[1] - WH - (wetT ? 0.6 : 0)), lo(a, a[1] - WH - (wetT ? 0.6 : 0)), inner, 0.86);
        tri(a, ao, b, L.edge);
        tri(ao, bo, b, L.edge);
        tri(ao, lo(ao, -1), bo, "#b9794a");
        tri(bo, lo(ao, -1), lo(bo, -1), "#b9794a");
      }
      for (const u of [0, 1]) {
        const p = at(u), key = `${p[0].toFixed(1)},${p[2].toFixed(1)}`, o = posts.get(key);
        if (!o || o[1] < p[1]) posts.set(key, [p[0], p[1], p[2]]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const surf = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    surf.receiveShadow = surf.castShadow = true;
    world.add(surf);
    const deco: THREE.BufferGeometry[] = [];
    for (const [x, y, z] of posts.values()) deco.push(cyl(TH * 0.98, TH * 0.98, y + 1, 14, "#b9794a", [x, (y - 1) / 2 - 0.02, z]), cyl(TH, TH, 0.05, 14, L.edge, [x, y - 0.015, z]));
    if (wet.length) {
      water = new THREE.Mesh(bake(wet), new THREE.MeshPhysicalMaterial({ color: "#58c6ff", transparent: true, opacity: 0.72, roughness: 0.08, clearcoat: 1 }));
      world.add(water);
    }
    /* cup and flag */
    const cy = c.high(c.cup.x, c.cup.z), ring = new THREE.Shape();
    ring.moveTo(-0.62, -0.62);
    ring.lineTo(0.62, -0.62);
    ring.lineTo(0.62, 0.62);
    ring.lineTo(-0.62, 0.62);
    const hp = new THREE.Path();
    hp.absarc(0, 0, CUP, 0, TAU, true);
    ring.holes.push(hp);
    const ci = Math.round(c.col(c.cup.x)), ri = Math.round(c.row(c.cup.z)), patch = new THREE.Mesh(new THREE.ShapeGeometry(ring, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: L.path[(ci + ri) % 2], roughness: 0.85 }));
    patch.position.set(c.cup.x, cy + 0.004, c.cup.z);
    patch.receiveShadow = true;
    const well = new THREE.Mesh(new THREE.CylinderGeometry(CUP, CUP, 0.5, 32, 1, true).translate(0, -0.25, 0), new THREE.MeshStandardMaterial({ color: "#f4f4f4", side: THREE.BackSide })), pit = new THREE.Mesh(new THREE.CircleGeometry(CUP, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#23212e" })), lip = new THREE.Mesh(new THREE.RingGeometry(CUP, CUP + 0.05, 36).rotateX(-Math.PI / 2), flatM("#ffffff", 1));
    well.position.set(c.cup.x, cy, c.cup.z);
    pit.position.set(c.cup.x, cy - 0.45, c.cup.z);
    lip.position.set(c.cup.x, cy + 0.01, c.cup.z);
    flag = new THREE.Group();
    flag.add(mesh(bake([cyl(0.03, 0.03, 2.5, 8, "#ffffff", [0, 1.25, 0]), ball(0.07, "#ffd23f", [0, 2.52, 0])])));
    cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6, 10, 1).translate(0.49, 2.12, 0), new THREE.MeshStandardMaterial({ color: "#ff4f5e", side: THREE.DoubleSide, roughness: 0.8 }));
    cloth.castShadow = true;
    flag.add(cloth);
    flag.position.set(c.cup.x, cy, c.cup.z);
    world.add(patch, well, pit, lip, flag);
    // Tee mat.
    deco.push(soft(1.1, 0.03, 0.8, 0.01, "#ffffff", [c.tee.x, c.high(c.tee.x, c.tee.z) + 0.006, c.tee.z]), soft(0.98, 0.034, 0.68, 0.01, "#ff8f2a", [c.tee.x, c.high(c.tee.x, c.tee.z) + 0.007, c.tee.z]));

    /* obstacles */
    c.objs.forEach((o) => {
      if (o.k === "bump") {
        const p = c.pos(o.c, o.r), y = c.high(p.x, p.z), g = new THREE.Group();
        g.add(mesh(bake([cyl(0.46, 0.5, 0.42, 26, "#ff4f7b", [0, 0.21, 0]), cyl(0.48, 0.48, 0.1, 26, "#ffffff", [0, 0.28, 0]), cyl(0.36, 0.42, 0.1, 26, "#ffd23f", [0, 0.46, 0]), cyl(0.13, 0.13, 0.04, 18, "#ffffff", [0, 0.53, 0])]), mat.gloss));
        g.position.set(p.x, y, p.z);
        world.add(g);
        movers.push({ m: g, o, pop: 0 });
      } else if (o.k === "spin") {
        const p = c.pos(o.c, o.r), g = new THREE.Group();
        g.add(mesh(bake([soft(o.len * 2, 0.3, 0.26, 0.08, "#ff8f2a", [0, 0.24, 0]), ...[-0.72, -0.36, 0.36, 0.72].map((u) => soft(o.len * 0.2, 0.31, 0.27, 0.08, "#ffffff", [u * o.len, 0.24, 0])), cyl(0.28, 0.34, 0.5, 20, "#5b3df5", [0, 0.25, 0]), ball(0.17, "#ffd23f", [0, 0.54, 0])]), mat.gloss));
        g.position.set(p.x, c.high(p.x, p.z), p.z);
        world.add(g);
        movers.push({ m: g, o, pop: 0 });
      } else if (o.k === "move") {
        const g = new THREE.Group(), k = ["#ff4f7b", "#2f8bff", "#ffb01f"][movers.length % 3];
        g.add(mesh(bake([soft(o.sx, 0.46, o.sz, 0.12, k, [0, 0.3, 0]), soft(o.sx * 0.52, 0.34, o.sz * 0.84, 0.1, "#ffffff", [-0.06, 0.66, 0]), soft(o.sx * 0.44, 0.2, o.sz * 0.88, 0.05, "#5b87b8", [-0.06, 0.67, 0]), ...[-1, 1].flatMap((e) => [-1, 1].map((q) => cyl(0.15, 0.15, 0.1, 14, "#23212e", [e * o.sx * 0.3, 0.15, q * o.sz * 0.48], [Math.PI / 2, 0, 0]))), ball(0.07, "#fffbe0", [o.sx * 0.49, 0.32, 0.18]), ball(0.07, "#fffbe0", [o.sx * 0.49, 0.32, -0.18])]), mat.gloss));
        world.add(g);
        movers.push({ m: g, o, pop: 0 });
      } else if (o.k === "mill") {
        const p = c.pos(o.c, o.r), g = new THREE.Group(), wide = c.W * T, P: THREE.BufferGeometry[] = [];
        // Low wall across the lane with an arch in the middle.
        for (const e of [-1, 1]) P.push(soft(wide / 2 - 0.52, 0.95, 1.2, 0.06, "#e9785a", [e * (0.52 + (wide / 2 - 0.52) / 2), 0.47, 0]), soft(wide / 2 - 0.5, 0.12, 1.3, 0.05, "#fff4df", [e * (0.52 + (wide / 2 - 0.52) / 2), 0.98, 0]));
        P.push(soft(1.5, 0.3, 1.24, 0.06, "#fff4df", [0, 1.02, 0]), cyl(0.72, 1.02, 2.3, 8, "#fff4df", [0, 2.2, 0]), cyl(0.05, 0.95, 0.9, 8, "#c0392b", [0, 3.8, 0]), soft(0.42, 0.5, 0.1, 0.06, "#5b87b8", [0, 2.05, 0.86]), cyl(0.1, 0.1, 0.5, 12, "#7a4a2b", [0, 3, 0.86], [Math.PI / 2, 0, 0]));
        g.add(mesh(bake(P), mat.solid, true, true));
        const f = new THREE.Group(), B: THREE.BufferGeometry[] = [ball(0.17, "#ffd23f", [0, 0, 0.06])];
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2, bx = box(0.09, 2.72, 0.06, "#7a4a2b", [0, 1.38, 0]), sail = box(0.46, 1.95, 0.04, i % 2 ? "#ffffff" : "#ff8f2a", [0.26, 1.7, 0]);
          bx.rotateZ(a);
          sail.rotateZ(a);
          B.push(bx, sail);
        }
        f.add(mesh(bake(B)));
        f.position.set(0, 3, 1.16);
        g.add(f);
        blades.push(f);
        f.userData.o = o;
        g.position.set(p.x, c.high(p.x, p.z), p.z);
        world.add(g);
      } else {
        const a = c.pos(...o.a), b = c.pos(...o.b), swirl = (x: number, z: number, k: string) => {
          const y = c.high(x, z);
          deco.push(cyl(0.66, 0.7, 0.16, 28, k, [x, y + 0.07, z]));
          const m = new THREE.Mesh(new THREE.CircleGeometry(0.54, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1a1030" }));
          m.position.set(x, y + 0.16, z);
          world.add(m);
        };
        swirl(a.x, a.z, "#2fd36b");
        const y = c.high(b.x, b.z);
        deco.push(cyl(0.56, 0.56, 1.1, 24, "#2fd36b", [b.x, y + 0.42, b.z + 0.55], [Math.PI / 2, 0, 0]), cyl(0.66, 0.66, 0.24, 24, "#25b85a", [b.x, y + 0.42, b.z], [Math.PI / 2, 0, 0]));
        const m = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshBasicMaterial({ color: "#1a1030", side: THREE.DoubleSide }));
        m.position.set(b.x, y + 0.42, b.z - 0.13);
        world.add(m);
      }
    });

    /* gardens around the course */
    const X2 = c.W * T * 0.5, Z2 = c.H * T * 0.5, free = (x: number, z: number, m: number) => {
      for (let dx = -m; dx <= m; dx += m) for (let dz = -m; dz <= m; dz += m) if (c.at(Math.round(c.col(x + dx)), Math.round(c.row(z + dz))) !== " ") return false;
      return true;
    };
    for (let i = 0; i < 120; i++) {
      const x = (rnd() * 2 - 1) * (X2 + 17), z = (rnd() * 2 - 1) * (Z2 + 13) - 5, k = 0.8 + rnd() * 0.7, q = rnd();
      const inFront = z > -Z2 && Math.abs(x) < X2 + 1;
      if (!free(x, z, q < 0.45 ? 2.4 : 0.9) || (q < 0.45 && inFront) || (q < 0.45 && z > Z2 - 1)) continue;
      const put = (g: THREE.BufferGeometry, s: number, y = -0.95) => {
        g.scale(s, s, s);
        g.rotateY(rnd() * TAU);
        g.translate(x, y, z);
        deco.push(g);
      };
      if (q < 0.45) put(L.trees === 0 ? (rnd() < 0.6 ? treeGeo() : pineGeo()) : L.trees === 1 ? palmGeo() : bake([cyl(0.12, 0.16, 2, 10, "#ffffff", [0, 1, 0]), ball(0.95, pick(["#ff8ad1", "#7ce7ff", "#ffd27a"]), [0, 2.5, 0]), ball(0.4, "#ffffff", [0.3, 2.85, 0.6])]), k * (L.trees === 2 ? 1.1 : 1));
      else if (q < 0.7) put(rock(0.5, L.trees === 1 ? "#d79b62" : L.trees === 2 ? "#ffffff" : "#b7c0cc"), k);
      else {
        const f = ["#ff6fa3", "#ffd23f", "#ffffff", "#a98bff"][Math.floor(rnd() * 4)];
        for (let j = 0; j < 4; j++) {
          const fx = x + rnd() * 0.9 - 0.45, fz = z + rnd() * 0.9 - 0.45;
          deco.push(cyl(0.02, 0.02, 0.36, 5, "#3f9a4f", [fx, -0.78, fz]), ball(0.13, f, [fx, -0.56, fz]), ball(0.06, "#ff9f1c", [fx, -0.47, fz]));
        }
      }
    }
    world.add(mesh(bake(deco), mat.solid, true, true));
  }

  /* play */
  type Ph = "intro" | "aim" | "roll" | "sink" | "end";
  let s: Sim = course.start(), ph: Ph = "aim", t = 0, tm = 0, strokes = 0, over = false, ang = -Math.PI / 2, pow = 0, drag = false, keyP = -1, back = { x: 0, z: 0 }, big = "", bigT = 0, bigC = "#fff", acc = 0, quiet = 0, sinkY = 0, bestShot: { a: number; p: number; v: number } | null = null, tries: { a: number; p: number }[] = [], wait = 0;
  /** Two players: each keeps a ball, and they putt in turn over six holes. */
  const ROUND = 6;
  let cur: Who = 0, hole = 0, tour = 0, total: [number, number] = [0, 0], card: { s: Sim; n: number; in: boolean }[] = [];
  const course6 = () => (((tour + 2) % 3) + hole * 3) % HOLES.length;
  const v3 = new THREE.Vector3(), look = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(), q1 = new THREE.Quaternion();
  const par = () => course.o.par, limit = () => par() + 5, live = () => h.phase === "play";
  const speed = (p: number) => 0.7 + (VMAX - 0.7) * Math.pow(p, 1.25);
  function shout(a: string, c = "#ffffff", d = 1.5) {
    big = a;
    bigC = c;
    bigT = d;
  }
  function ready() {
    ph = "aim";
    tm = pow = 0;
    drag = false;
    keyP = -1;
    s.done = "";
    s.rest = 0;
    back = { x: s.x, z: s.z };
    // Point down the course to begin with.
    if (!strokes) ang = -Math.PI / 2;
    else ang = Math.atan2(course.cup.z - s.z, course.cup.x - s.x);
    if (course.o.name === "Pipe Dream" && s.z > 0) ang = -Math.PI / 2;
    if (h.auto) {
      bestShot = null;
      tries = [];
      for (let i = 0; i < 72; i++) for (const p of [0.12, 0.2, 0.3, 0.4, 0.52, 0.66, 0.82, 1]) tries.push({ a: (i / 72) * TAU + rand(-0.03, 0.03), p: clamp(p + rand(-0.04, 0.04), 0.05, 1) });
      const e = Math.atan2(course.cup.z - s.z, course.cup.x - s.x);
      for (let i = 0; i < 40; i++) tries.push({ a: e + rand(-0.06, 0.06), p: rand(0.1, 0.8) });
      wait = 0.45;
    }
  }
  function tee() {
    build();
    s = course.start();
    strokes = 0;
    card = [0, 1].map(() => ({ s: { ...s }, n: 0, in: false }));
    cur = (hole % 2) as Who;
    ready();
    if (h.phase === "play") {
      ph = "intro";
      shout(`Hole ${hole + 1}: ${course.o.name}`, "#ffd23f", 2);
    }
    camera(1);
  }
  function hand(to: Who) {
    const time = s.t;
    cur = to;
    s = { ...card[to].s, t: time };
    strokes = card[to].n;
    ready();
    if (live()) shout(`${NAME[to]}’s shot`, "#ffffff", 1);
  }
  /** A two-player shot is finished: holed, picked up, or just at rest. */
  function shotOver(holed: boolean) {
    const c = card[cur], o = other(cur);
    c.s = { ...s };
    c.n = strokes;
    c.in = holed || strokes >= limit();
    if (c.in) total[cur] += strokes;
    if (!card[o].in) return hand(o);
    if (!c.in) return hand(cur);
    if (++hole < ROUND) return tee();
    over = true;
    ph = "end";
    hole = ROUND - 1;
    const d = total[0] - total[1];
    h.duel(d < 0 ? 0 : d > 0 ? 1 : -1, d ? `${Math.min(...total)} shots to ${Math.max(...total)}` : `${total[0]} shots each`);
  }
  function reset() {
    ball2.visible = false;
    if (h.duo) {
      tour++;
      hole = 0;
      total = [0, 0];
      over = false;
      t = bigT = 0;
      return tee();
    }
    build();
    s = course.start();
    strokes = 0;
    over = false;
    t = 0;
    bigT = 0;
    ready();
    if (h.phase === "play") {
      ph = "intro";
      shout(course.o.name, "#ffd23f", 2);
    }
    camera(1);
  }
  function hit(a: number, p: number) {
    strokes++;
    back = { x: s.x, z: s.z };
    const v = speed(p);
    s.vx = Math.cos(a) * v;
    s.vz = Math.sin(a) * v;
    s.done = "";
    s.rest = 0;
    ph = "roll";
    tm = acc = 0;
    drag = false;
    keyP = -1;
    if (live()) {
      h.sound.click();
      h.sound.thud(0.35 + p * 0.7);
    }
  }
  const say: Say = (w, v, x, z, i) => {
    if (w === "bump" && i !== undefined) {
      const m = movers.find((q) => q.o === course.objs[i]);
      if (m) m.pop = 1;
      st.bits.burst(x, s.y + 0.2, z, ["#ffd23f", "#ff4f7b", "#ffffff"], 10, 4, 0.1, 0.4);
    }
    if (w === "splash") st.bits.burst(x, 0, z, ["#ffffff", "#9fe0ff", "#58c6ff"], 26, 5, 0.14, 0.8, 12);
    if (w === "pipe") st.bits.burst(x, 0.4, z, ["#2fd36b", "#ffffff"], 16, 4, 0.12, 0.5);
    if (!live()) return;
    if (w === "wall" && v > 0.5 && quiet <= 0) h.sound.thud(clamp(v / 9, 0.15, 0.9));
    if (w === "bump") h.sound.tone(620 + v * 30, 0.16, { type: "square", vol: 0.1, to: 980 });
    if (w === "splash") h.sound.noise(0.5, { f: 1400, to: 400, vol: 0.3 });
    if (w === "boost" || w === "pipe") h.sound.whoosh();
    if (w === "land") h.sound.thud(0.6);
    if (w === "lip" && quiet <= 0) h.sound.tone(900, 0.06, { type: "triangle", vol: 0.1 });
    if (w === "wall" || w === "lip") quiet = 0.05;
  };
  function input(dt: number) {
    const i = h.input;
    if (i.pressed) drag = true;
    if (drag && (i.down || i.released)) {
      const dx = i.x - i.sx, dy = i.y - i.sy, d = Math.hypot(dx, dy), full = Math.min(230, Math.min(h.w, h.h) * 0.42);
      if (d > 8) ang = Math.atan2(-dy / 0.82, -dx);
      pow = clamp((d - 8) / full, 0, 1);
      if (i.released) {
        drag = false;
        if (pow > 0.02) hit(ang, pow);
        pow = 0;
      }
      return;
    }
    ang += i.axis * dt * (i.held("ShiftLeft", "ShiftRight") ? 0.35 : 1.7);
    if (i.held("Space", "Enter")) {
      if (keyP < 0) keyP = 0;
      keyP += dt * 0.75;
      pow = 0.5 - 0.5 * Math.cos(keyP * Math.PI);
    } else if (keyP >= 0) {
      keyP = -1;
      if (pow > 0.02) hit(ang, pow);
      pow = 0;
    }
  }
  function solve(dt: number) {
    wait -= dt;
    for (let k = 0; k < 14 && tries.length; k++) {
      const q = tries.shift()!, c: Sim = { ...s, vx: Math.cos(q.a) * speed(q.p), vz: Math.sin(q.a) * speed(q.p), t: s.t + 0.02 };
      let n = 0;
      while (!c.done && n++ < 1900) course.step(c, 1 / 170);
      const v = c.done === "cup" ? -5 + q.p : c.done === "wet" ? 60 : course.far(c.x, c.z) + (course.tile(c.x, c.z) === "s" ? 1 : 0);
      if (!bestShot || v < bestShot.v) bestShot = { ...q, v };
    }
    if (!tries.length && wait <= 0 && bestShot) {
      ang = bestShot.a + rand(-0.008, 0.008);
      hit(ang, bestShot.p);
      pow = 0;
    } else if (bestShot) {
      ang = bestShot.a;
      pow = bestShot.p * clamp(1 - wait / 0.45, 0, 1);
    }
  }
  function camera(k: number) {
    const tall = st.cam.aspect < 0.9, d = tall ? 1.5 : 1, cx = course.cup.x, cz = course.cup.z, intro = ph === "intro" ? 1 - clamp((tm - 0.5) / 1.3, 0, 1) : 0, e = intro * intro * (3 - 2 * intro);
    const fx = lerp(s.x, cx, 0.22) * (tall ? 0.75 : 0.85), fz = s.z + clamp((cz - s.z) * 0.24, -2.1, 2.1);
    const x = lerp(fx, cx, e), z = lerp(fz, cz, e), y = s.y * (1 - e) + e * 0.3;
    v3.set(x, y + 10.6 * d, z + 8.4 * d);
    if (ph === "sink" || ph === "end") v3.set(cx + 1.2, y + 4.4 * d, cz + 5 * d);
    st.cam.position.lerp(v3, k);
    v3.set(x, y, z - 0.4);
    if (ph === "sink" || ph === "end") v3.set(cx, 0.7, cz);
    look.lerp(v3, k);
    st.cam.lookAt(look);
  }

  return {
    reset,
    update(dt) {
      t += dt;
      quiet = Math.max(0, quiet - dt);
      bigT = Math.max(0, bigT - dt);
      movers.forEach((m) => (m.pop = Math.max(0, m.pop - dt * 4)));
      if (over) {
        s.t += dt;
        return;
      }
      tm += dt;
      if (ph === "intro") {
        s.t += dt;
        if (tm > 1.8 || h.input.pressed || h.input.hit("Space")) {
          ph = "aim";
          tm = 0;
          if (h.input.pressed) drag = true;
        }
      } else if (ph === "aim") {
        s.t += dt;
        // Moving obstacles may nudge a waiting ball.
        if (h.auto) solve(dt);
        else input(dt);
      } else if (ph === "roll") {
        acc += dt;
        const ox = s.x, oz = s.z;
        while (acc >= STEP && !s.done) {
          acc -= STEP;
          course.step(s, STEP, say);
        }
        const dx = s.x - ox, dz = s.z - oz, d = Math.hypot(dx, dz);
        if (d > 1e-5 && d < 1.5) ballM.quaternion.premultiply(q1.setFromAxisAngle(axis.set(dz / d, 0, -dx / d), d / R));
        if (s.done === "cup") {
          ph = "sink";
          tm = 0;
          sinkY = s.y;
          const n = strokes - par(), name = strokes === 1 ? "Hole in one!" : n <= -2 ? "Eagle!" : n === -1 ? "Birdie!" : n === 0 ? "Par" : n === 1 ? "Bogey" : `${strokes} strokes`;
          shout(name, n <= 0 ? "#ffd23f" : "#ffffff", 2);
          for (let i = 0; i < 4; i++) st.bits.burst(course.cup.x, 0.5 + i * 0.4, course.cup.z, ["#ffd23f", "#ff4f7b", "#2fd3a0", "#7ce7ff"], 16, 5.5, 0.14, 1.3, 7);
          if (live()) {
            h.sound.tone(500, 0.14, { type: "sine", vol: 0.25, to: 240 });
            h.sound.winner();
            h.coin(strokes === 1 ? 15 : n <= 0 ? 8 : 5);
          }
        } else if (s.done === "wet") {
          if (tm > 0.2 && bigT <= 0) shout("Splash!", "#9fe0ff", 1);
          s.rest += dt;
          if (s.rest > 0.75) {
            s = { ...s, x: back.x, z: back.z, y: course.high(back.x, back.z) + R, vx: 0, vy: 0, vz: 0, air: false };
            settle();
          }
        } else if (s.done === "stop" || tm > 16) settle();
      } else if (ph === "sink") {
        s.t += dt;
        const k = ease(14, dt);
        s.x += (course.cup.x - s.x) * k;
        s.z += (course.cup.z - s.z) * k;
        s.y = Math.max(course.high(course.cup.x, course.cup.z) - 0.32, sinkY - tm * tm * 9);
        if (tm > 1.5 && h.duo) shotOver(true);
        else if (tm > 1.5) {
          over = true;
          ph = "end";
          h.win(strokes <= par() ? 3 : strokes === par() + 1 ? 2 : 1, strokes === 1 ? "Hole in one!" : `${strokes} strokes, par ${par()}`);
        }
      }
      h.score(ph === "sink" || ph === "end" ? Math.max(10, 100 - (strokes - 1) * 15) : 0);
      h.stat(h.duo ? `Hole ${hole + 1}/${ROUND} · Par ${par()}` : `Par ${par()}`);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30);
      camera(ph === "intro" && tm < 0.1 ? 1 : ease(ph === "sink" ? 3 : 4.2, e));
      (ballM.material as THREE.MeshPhysicalMaterial).color.set(h.duo ? COL[cur] : BALLS[h.skin] ?? "#ffffff");
      // The ball that is waiting its turn.
      const rest = h.duo ? card[other(cur)] : null;
      ball2.visible = !!rest && rest.n > 0 && !rest.in;
      if (rest && ball2.visible) {
        ball2.position.set(rest.s.x, rest.s.y + 0.02, rest.s.z);
        (ball2.material as THREE.MeshPhysicalMaterial).color.set(COL[other(cur)]);
      }
      ballM.visible = !(s.done === "wet" && ph === "roll");
      ballM.position.set(s.x, s.y + 0.02, s.z);
      for (const m of movers) {
        const o = m.o;
        if (o.k === "bump") m.m.scale.set(1 + m.pop * 0.22, 1 - m.pop * 0.15, 1 + m.pop * 0.22);
        else if (o.k === "spin") m.m.rotation.y = -s.t * o.w;
        else if (o.k === "move") {
          const p = course.slide(o, s.t);
          m.m.position.set(p.x, 0, p.z);
          const f = p.vx >= 0 ? 0 : Math.PI;
          m.m.rotation.y += (f - m.m.rotation.y) * ease(10, e);
        }
      }
      for (const b of blades) b.rotation.z = -s.t * ((b.userData.o as { w?: number }).w ?? 0.95);
      chev.forEach((m) => ((m.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.55 * Math.max(0, Math.sin(t * 9 - m.userData.e * 4))));
      if (water) water.position.y = Math.sin(t * 1.6) * 0.03;
      if (cloth) {
        const p = cloth.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5 - t * 7) * 0.09 * p.getX(i));
        p.needsUpdate = true;
        const near = Math.hypot(s.x - course.cup.x, s.z - course.cup.z) < 1.7 || ph === "sink" ? 1 : 0;
        flag.position.y += (course.high(course.cup.x, course.cup.z) + near * 1.1 - flag.position.y) * ease(8, e);
      }
      /* aim line, bending round the first wall it meets */
      const on = ph === "aim" && !h.clean;
      halo.visible = on;
      halo.position.set(s.x, s.y - R + 0.03, s.z);
      halo.scale.setScalar(1 + Math.sin(t * 5) * 0.1);
      head.visible = on && pow > 0.02;
      let n = 0;
      if (on) {
        const c: Sim = { ...s, vx: Math.cos(ang) * speed(Math.max(pow, 0.25)), vz: Math.sin(ang) * speed(Math.max(pow, 0.25)) }, max = pow > 0.02 ? 1.1 + pow * 5.2 : 1.6;
        let run = 0, mark = 0.4;
        for (let i = 0; i < 700 && n < 26 && run < max && !c.done; i++) {
          const ox = c.x, oz = c.z;
          course.step(c, STEP);
          run += Math.hypot(c.x - ox, c.z - oz);
          if (run > mark) {
            mark += 0.3;
            const k = 1.25 - (n / 26) * 0.7;
            dots.setMatrixAt(n++, m4.compose(v3.set(c.x, c.y - R + 0.035, c.z), q0, one.set(k, 1, k)));
          }
        }
        head.position.set(c.x, c.y - R + 0.04, c.z);
        head.rotation.y = Math.atan2(-c.vx, -c.vz);
        const col = pow > 0.75 ? "#ff5a5a" : pow > 0.45 ? "#ffb02e" : "#ffd23f";
        (head.material as THREE.MeshBasicMaterial).color.set(col);
        dots.instanceMatrix.needsUpdate = true;
      }
      dots.count = n;
      dots.visible = n > 0;
      if (ph === "roll" && Math.hypot(s.vx, s.vz) > 3 && Math.random() < 0.8) st.bits.one(s.x, s.y - 0.05, s.z, 0, 0.3, 0, "#ffffff", 0.07, 0.35);
      st.follow(look.x, look.y, look.z - 1);
      st.render(dt);

      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h, cx = W / 2, bw = 214, y0 = 60;
      if (h.duo) {
        const now = [0, 1].map((k) => (k === cur ? strokes : card[k].n));
        plates(ui, over ? -1 : cur, [0, 1].map((k) => (card[k].in && k !== cur ? `In, ${now[k]} on this hole` : `${now[k]} on this hole`)) as [string, string], [0, 1].map((k) => String(total[k] + (card[k].in ? 0 : now[k]))) as [string, string]);
      } else {
      rr(g, cx - bw / 2, y0, bw, 42, 13);
      g.fillStyle = "rgba(20,30,40,.8)";
      g.fill();
      label(g, `Hole ${built + 1}`, cx - bw / 2 + 16, y0 + 22, 17, "#ffd23f", "", "left");
      label(g, `Par ${par()}`, cx + 6, y0 + 22, 17, "#ffffff", "");
      label(g, `Shot ${Math.min(limit(), strokes + (ph === "aim" || ph === "intro" ? 1 : 0))}`, cx + bw / 2 - 16, y0 + 22, 17, "#ffffff", "", "right");
      }
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, cx, H * 0.3, Math.min(74, W * 0.12) * (big.length > 11 ? 0.8 : 1) * (1 + clamp((bigT - 1.7) * 1.4, 0, 0.4)), bigC);
        g.globalAlpha = 1;
      }
      if (ph === "aim" && live() && !h.auto) {
        if (pow > 0.02) {
          const bw2 = Math.min(260, W * 0.6), y = H * 0.9;
          rr(g, cx - bw2 / 2 - 5, y - 13, bw2 + 10, 26, 13);
          g.fillStyle = "rgba(20,30,40,.8)";
          g.fill();
          const gr = g.createLinearGradient(cx - bw2 / 2, 0, cx + bw2 / 2, 0);
          gr.addColorStop(0, "#2fd36b");
          gr.addColorStop(0.5, "#ffd23f");
          gr.addColorStop(1, "#ff4f5e");
          rr(g, cx - bw2 / 2, y - 8, Math.max(16, bw2 * pow), 16, 8);
          g.fillStyle = gr;
          g.fill();
        } else if (strokes < 1 && (h.duo ? !hole : h.level < 4)) label(g, h.input.touch ? "Pull back anywhere, then let go" : "Drag back and let go, or arrows and Space", cx, H * 0.91, Math.min(21, W * 0.045));
      }
    },
    poster() {
      const keep = h.level;
      h.level = 5;
      build();
      h.level = keep;
      built = -1;
      s = course.start();
      s.t = 0.35;
      t = 0.3;
      strokes = 1;
      const m = course.pos(1, 3);
      Object.assign(s, { x: m.x + 0.05, z: m.z + 2.5 });
      ph = "roll";
      camera(1);
      this.draw(0);
      for (let i = 0; i < 12; i++) st.bits.one(s.x + 0.1 + i * 0.04, s.y, s.z + 0.25 + i * 0.2, 0, 0, 0, "#ffffff", 0.13 - i * 0.008, 2, 0);
      st.bits.update(0);
      ballM.scale.setScalar(1.7);
      ballM.position.y += 0.12;
      st.cam.position.set(2.5, 1.55, m.z + 6.6);
      st.cam.lookAt(-0.1, 1.5, m.z);
      st.follow(0, 0, m.z);
      st.r.render(S, st.cam);
      ballM.scale.setScalar(1);
      ui.clear(0);
    },
    resize(w, hh, dp) {
      st.resize(w, hh, dp);
      ui.resize(w, hh, dp);
      camera(1);
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
  function settle() {
    if (h.duo) return shotOver(false);
    if (strokes >= limit()) {
      over = true;
      ph = "end";
      h.over("Out of shots");
    } else ready();
  }
}
