import { Kid, THREE, bake, ball, box, cyl, mat, mesh, rod, soft, tex, type Outfit } from "./three";
import { reach } from "./stadium";
import { clamp, lerp, rand, type Host } from "./types";

/**
 * Shared cricket rules and motion. The batter stands at the origin and looks
 * towards -z, where the bowler comes from. +x is the off side.
 */
export const PLANE = -1.15;
export const RELEASE = -16.6;
export const G = 14;
/** Seconds between pressing hit and the bat meeting the ball. */
export const LEAD = 0.12;

export interface Delivery {
  x0: number;
  /** Where it bounces. */
  bx: number;
  bz: number;
  /** Across the batter's line, and how high it gets there. */
  lx: number;
  hy: number;
  /** Sideways curl before the bounce. */
  curl: number;
  /** Seconds from hand to bat. */
  T: number;
  name: string;
}
export function delivery(bx: number, bz: number, T: number, curl = 0, turn = 0, name = ""): Delivery {
  return { x0: 0.55, bx, bz, lx: bx + turn * 0.12 * (PLANE - bz) + (bx - 0.55) * 0.06, hy: clamp(0.1 + (PLANE - bz) * 0.145, 0.1, 1.35), curl, T, name };
}
export function flight(d: Delivery, t: number, out: THREE.Vector3) {
  const tb = d.T * clamp((d.bz - RELEASE) / (PLANE - RELEASE), 0.3, 0.985);
  if (t < tb) {
    const k = Math.max(0, t / tb);
    return out.set(lerp(d.x0, d.bx, k) + d.curl * k * (1 - k) * 4, lerp(2.15, 0.05, k) + k * (1 - k) * 0.5 * G * tb * tb, lerp(RELEASE, d.bz, k));
  }
  const s = (t - tb) / (d.T - tb);
  return out.set(lerp(d.bx, d.lx, s), Math.max(0.05, 0.05 + s * (d.hy - 0.05) + Math.max(0, s * (1 - s)) * 0.2), lerp(d.bz, PLANE, Math.min(s, 1)) + Math.max(0, t - d.T) * 15);
}
/** Would it hit the stumps if left alone? */
export function onStumps(d: Delivery) {
  const x = d.lx + (d.lx - d.bx) * 0.08;
  return Math.abs(x) < 0.19 && d.hy < 0.8;
}

export type Call = "perfect" | "good" | "early" | "late" | "edge" | "miss";
/** How the bat moves: straight, across the line, down on one knee, or just in the way. */
export type Style = "drive" | "cross" | "sweep" | "block";
/** What a commentator would call it. */
export function shotName(d: Delivery, aim: number, loft: boolean, perfect: boolean): { name: string; style: Style } {
  const short = d.bz < -6.6, full = d.bz > -2.9, a = aim;
  if (!loft && Math.abs(a) < 0.12) return { name: "Solid push", style: "block" };
  const up = (s: string) => (loft ? `Lofted ${s}` : s[0].toUpperCase() + s.slice(1));
  if (loft && perfect && full && a > -1.3 && a < 0.35) return { name: "Helicopter shot", style: "drive" };
  if (Math.abs(a) <= 0.35) return { name: short ? (loft ? "Upper hit" : "Back-foot punch") : up("straight drive"), style: "drive" };
  if (a > 0) {
    if (a < 1.05) return { name: short ? "Back-foot punch" : up("cover drive"), style: "drive" };
    if (a < 1.75) return short ? { name: loft ? "Slash over point" : "Square cut", style: "cross" } : { name: "Square drive", style: "cross" };
    return { name: loft ? "Ramp shot" : "Late cut", style: "cross" };
  }
  if (a > -0.95) return { name: short ? "Short-arm jab" : up("on drive"), style: "drive" };
  if (a > -1.8) return short ? { name: loft ? "Pull shot" : "Rolled pull", style: "cross" } : { name: loft ? "Slog sweep" : "Flick", style: loft ? "sweep" : "drive" };
  return short ? { name: loft ? "Hook shot" : "Leg glance", style: "cross" } : { name: "Sweep", style: "sweep" };
}

export interface Shot {
  call: Call;
  v: THREE.Vector3;
}
/**
 * off: seconds late (+) or early (-). aim: 0 is straight back past the bowler,
 * + is the off side, up to about 2.3 for square and behind.
 */
export function strike(d: Delivery, off: number, aim: number, loft: boolean, power = 1): Shot {
  const a = Math.abs(off);
  if (a > 0.19) return { call: "miss", v: new THREE.Vector3() };
  const call: Call = a < 0.042 ? "perfect" : a < 0.085 ? "good" : a < 0.145 ? (off < 0 ? "early" : "late") : "edge";
  // Hitting against the line of the ball costs power; so does a yorker.
  const against = Math.abs(clamp(aim, -2, 2) - d.lx * 2.6), fit = clamp(1.06 - against * 0.075, 0.76, 1) * (d.hy < 0.2 ? 0.86 : 1);
  let sp = { perfect: 27.5, good: 23, early: 15.5, late: 15, edge: 12, miss: 0 }[call] * fit * power * rand(0.97, 1.03);
  let el = loft ? { perfect: rand(0.62, 0.74), good: rand(0.36, 0.72), early: rand(0.35, 1.05), late: rand(0.3, 1.1), edge: rand(0.1, 0.6), miss: 0 }[call] : { perfect: 0.05, good: 0.06, early: rand(0.02, 0.24), late: rand(0.02, 0.24), edge: rand(0.05, 0.5), miss: 0 }[call];
  let an = aim + off * 3.4 + rand(-1, 1) * a * 1.6;
  if (call === "edge") an = off > 0 ? rand(2.35, 3.05) : rand(-3, -1.9);
  if (!loft) {
    sp *= 0.92;
    el = Math.max(0.02, el);
  }
  an = clamp(an, -3.05, 3.05);
  return { call, v: new THREE.Vector3(Math.sin(an) * Math.cos(el) * sp, Math.sin(el) * sp, -Math.cos(an) * Math.cos(el) * sp) };
}

export const batGeo = (blade: string, tape: string) => bake([cyl(0.032, 0.032, 0.34, 8, "#23212e", [0, 0.02, 0]), soft(0.13, 0.62, 0.07, 0.03, blade, [0, -0.44, 0]), soft(0.135, 0.12, 0.075, 0.03, tape, [0, -0.28, 0]), box(0.03, 0.5, 0.06, blade, [0, -0.44, -0.03])]);

/** Helmet with a grille, for anyone facing hard bowling. */
export function helmet(k: Kid, c: string) {
  const bars = [0.24, 0.16, 0.08].map((y) => rod([-0.25, y, -0.29], [0.25, y, -0.29], 0.014, "#dfe5ef", 5));
  k.head.add(mesh(bake([ball(0.4, c, [0, 0.38, 0.03], [1, 0.94, 1], 20), soft(0.6, 0.06, 0.3, 0.03, c, [0, 0.4, -0.38]), ball(0.06, "#ffffff", [0, 0.5, -0.33], [1, 1, 0.4]), soft(0.08, 0.3, 0.3, 0.03, c, [-0.35, 0.2, -0.06]), soft(0.08, 0.3, 0.3, 0.03, c, [0.35, 0.2, -0.06]), ...bars, rod([0, 0.28, -0.32], [0, 0.04, -0.31], 0.014, "#dfe5ef", 5)]), mat.gloss));
}
const nums = new Map<string, THREE.Material>();
/** Number on the back of a shirt. */
export function number(k: Kid, n: number, c: string) {
  const key = n + c;
  if (!nums.has(key)) nums.set(key, new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.8, map: tex(128, 128, (g) => {
    g.fillStyle = c;
    g.font = "900 96px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(n), 64, 70);
  }) }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), nums.get(key)!);
  m.position.set(0, 0.37, 0.196);
  k.body.add(m);
}
/** Longer legs and a smaller head than the cartoon default. */
export function athlete(k: Kid) {
  k.head.scale.setScalar(0.8);
  k.root.scale.set(0.96, 1.13, 0.96);
  return k;
}

/** A batter standing side-on, with a bat that really swings through the line. */
export class Batter {
  kid: Kid;
  bat: THREE.Mesh;
  private grip = new THREE.Group();
  /** Seconds since the swing began, or -1 while waiting. */
  sw = -1;
  aim = 0;
  style: Style = "drive";
  private lift = 0;
  constructor(o: Outfit, blade = "#e8c48a", tape = "#ff4f5e", pads = true) {
    this.kid = new Kid(o);
    this.bat = mesh(batGeo(blade, tape));
    // Blade faces along the swing.
    this.bat.rotation.y = Math.PI / 2;
    this.grip.add(this.bat);
    this.kid.body.add(this.grip);
    if (pads) this.kid.shins.forEach((s) => s.add(mesh(bake([soft(0.27, 0.46, 0.14, 0.06, "#ffffff", [0, -0.08, -0.13]), ...[0.06, -0.08, -0.2].map((y) => box(0.2, 0.02, 0.02, "#cfd6e4", [0, y, -0.205]))]))));
    if (pads) this.kid.fore.forEach((f) => f.add(mesh(soft(0.27, 0.27, 0.26, 0.1, "#ffffff", [0, -0.31, 0]))));
    this.kid.root.rotation.y = -Math.PI / 2;
  }
  swing(aim: number, style: Style = "drive") {
    this.style = style;
    this.sw = 0;
    this.aim = aim;
  }
  rest() {
    this.sw = -1;
  }
  pose(t: number, dt: number, ready: number) {
    const k = this.kid, s = this.sw >= 0 ? (this.sw += dt) : -1;
    this.lift += (ready - this.lift) * Math.min(1, dt * 7);
    // Angle of the bat in the swing plane: + is behind the batter, - is through towards the bowler.
    let ph = 0.25 + this.lift * 2.3 + Math.sin(t * 7) * 0.05 * (1 - this.lift), tw = 0, lean = 0;
    if (s >= 0) {
      const c = LEAD;
      if (s < c) ph = lerp(2.55, -0.12, (s / c) ** 1.6);
      else ph = lerp(-0.12, this.style === "block" ? -0.3 : -2.75, 1 - (1 - Math.min(1, (s - c) / 0.2)) ** 2);
      tw = Math.min(1, s / (c + 0.1));
      lean = Math.sin(Math.min(1, s / 0.4) * Math.PI) * 0.16;
    }
    const low = this.style === "sweep" && s >= 0 ? Math.sin(Math.min(1, s / 0.75) * Math.PI) ** 0.5 : 0;
    const flat = (this.style === "cross" || this.style === "sweep" ? 1 : this.style === "block" ? 0 : clamp(Math.abs(this.aim) - 0.7, 0, 1)) * tw;
    k.body.rotation.set(-0.22 + flat * 0.1, tw * (this.aim < 0 ? 1.0 : 0.35), lean * 0.6);
    k.body.position.y = 0.66 - low * 0.26;
    k.head.rotation.set(0.1, 1.25 - k.body.rotation.y * 0.7, 0);
    k.legs.forEach((l, i) => {
      l.position.y = 0.72 - low * 0.26;
      l.rotation.set(0.32 + low * (i ? 0.1 : 0.95), 0, (i ? 1 : -1) * (0.24 + (i ? 0 : tw * 0.18)));
    });
    k.shins.forEach((q, i) => (q.rotation.x = -0.55 - low * (i ? 1.1 : 0.75)));
    const px = -0.02 - Math.sin(ph) * -0.16, py = 0.24 + (1 - Math.cos(ph)) * 0.13, pz = -0.44;
    this.grip.position.set(px, py, pz);
    this.grip.rotation.set(-0.15 - flat * 0.9, 0, ph);
    const ux = -Math.sin(ph) * 0.1, uy = Math.cos(ph) * 0.1;
    reach(k, 0, px + ux, py + uy, pz + 0.02);
    reach(k, 1, px - ux * 0.4, py - uy * 0.4, pz + 0.02);
  }
}

/** Run in, leap, whip the arm over. k runs 0..1 and the ball leaves at 1; afterwards follow through. */
export function bowlPose(b: Kid, k: number, after: number) {
  if (k < 0.8) {
    b.run(k * 34, 1);
    return;
  }
  const s = clamp((k - 0.8) / 0.2, 0, 1) + clamp(after * 3.2, 0, 1);
  b.body.position.y = 0.72 + Math.sin(clamp(s, 0, 1) * Math.PI) * 0.22;
  b.body.rotation.set(lerp(0.25, -0.75, clamp(s - 0.5, 0, 1)), 0, 0);
  // Right arm: a full wheel from behind, over the top, and down.
  b.arms[1].rotation.set(lerp(-1.1, -Math.PI * 1.02, clamp(s, 0, 1)) - clamp(s - 1, 0, 1) * 2.4, 0, 0.12);
  b.fore[1].rotation.x = 0.05;
  b.arms[0].rotation.set(lerp(2.9, 0.2, clamp(s, 0, 1)), 0, -0.2);
  b.fore[0].rotation.x = 0.3;
  b.legs[0].rotation.set(lerp(1.3, 0.5, s / 2), 0, 0);
  b.shins[0].rotation.x = -0.35;
  b.legs[1].rotation.set(lerp(-0.7, 0.7, clamp(s - 0.7, 0, 1)), 0, 0);
  b.shins[1].rotation.x = -0.9;
  b.legs.forEach((l) => (l.position.y = 0.74 + (b.body.position.y - 0.72)));
}

export const cricketBall = (c = "#d3202f") => mesh(bake([ball(0.105, c, [0, 0, 0], undefined, 16), cyl(0.108, 0.108, 0.02, 20, "#ffffff", [0, 0, 0], [0.4, 0, 0])]), mat.gloss);

/** Three stumps and two bails that fly when hit. */
export class Stumps {
  g = new THREE.Group();
  private bits: { m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; w: number }[] = [];
  down = false;
  constructor(color = "#ffd23f") {
    for (let i = -1; i <= 1; i++) this.add(mesh(cyl(0.035, 0.035, 0.76, 10, color)), i * 0.125, 0.38);
    for (const i of [-1, 1]) this.add(mesh(cyl(0.022, 0.022, 0.13, 8, "#ffffff", [0, 0, 0], [0, 0, Math.PI / 2])), i * 0.063, 0.775);
  }
  private add(m: THREE.Mesh, x: number, y: number) {
    this.g.add(m);
    this.bits.push({ m, p: new THREE.Vector3(x, y, 0), v: new THREE.Vector3(), w: 0 });
    m.position.set(x, y, 0);
  }
  reset() {
    this.down = false;
    this.bits.forEach((b) => {
      b.m.position.copy(b.p);
      b.m.rotation.set(0, 0, 0);
    });
  }
  smash(dz = 1) {
    this.down = true;
    this.bits.forEach((b, i) => {
      b.v.set(rand(-1.6, 1.6), i < 3 ? rand(1.4, 3) : rand(4, 6), dz * rand(1.5, 4));
      b.w = rand(4, 9) * dz;
    });
  }
  update(dt: number) {
    if (!this.down) return;
    for (const b of this.bits) {
      if (b.m.position.y < 0.05 && b.v.y < 0) continue;
      b.v.y -= 12 * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.w * dt;
      b.m.position.y = Math.max(0.04, b.m.position.y);
    }
  }
}

const pv = new THREE.Vector3();
/** Mouse, keys or a swipe, turned into a shot direction and a moment. */
export class BatControl {
  aim = 0;
  loft = true;
  private mouse = false;
  private swiped = false;
  private lx = 0;
  private ly = 0;
  constructor(private h: Host, private cam: THREE.Camera) {}
  /** Calls press with how many seconds ago the player meant to swing. */
  read(open: boolean, press: (ago: number) => void) {
    const i = this.h.input;
    const L = i.held("ArrowLeft", "KeyA"), R = i.held("ArrowRight", "KeyD"), D = i.held("ArrowDown", "KeyS");
    if (!i.touch && !L && !R && (i.x !== this.lx || i.y !== this.ly)) this.mouse = true;
    if (L || R || i.held("ArrowUp", "KeyW")) this.mouse = false;
    this.lx = i.x;
    this.ly = i.y;
    if (!i.touch) {
      if (this.mouse) {
        pv.set(0, 0.8, PLANE).project(this.cam);
        this.aim = clamp(Math.atan2(i.x - (pv.x * 0.5 + 0.5) * this.h.w, (0.5 - pv.y * 0.5) * this.h.h - i.y), -2.3, 2.3);
      } else this.aim = L ? (D ? -2 : -0.95) : R ? (D ? 2 : 0.95) : 0;
    }
    if (!i.down && !i.released) this.swiped = false;
    if (!open) return;
    if (i.hit("Space", "Enter")) {
      this.loft = !D || L || R;
      press(0);
    } else if (i.hit("KeyX", "ShiftLeft", "KeyF")) {
      this.loft = false;
      press(0);
    } else if (i.touch) {
      const dx = i.x - i.sx, dy = i.y - i.sy;
      // A swipe takes a moment to read, so give that moment back.
      if (i.down && !this.swiped && Math.hypot(dx, dy) > 24) {
        this.swiped = true;
        this.aim = clamp(Math.atan2(dx, -dy), -2.3, 2.3);
        this.loft = true;
        press(0.03);
      } else if (i.released && !this.swiped) {
        this.aim = 0;
        this.loft = false;
        press(0.03);
      }
    } else if (i.pressed) {
      this.loft = true;
      press(0);
    }
  }
}
