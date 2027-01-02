import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, rod, soft, tex } from "../kit/three";
import { Many, View } from "../kit/view";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 126, root: 43, mood: "major", chords: [0, 3, 4, 3], lead: [0, 2, 4, 2, 5, 4, -1, 2, 0, 2, 4, 5, 4, -1, 2, -1] };

const FUR: Record<string, [string, string]> = { grey: ["#a9b4cc", "#ffb3c4"], snow: ["#ffffff", "#ffb3c4"], toffee: ["#c98a52", "#ffe0c0"], plum: ["#8a6ae0", "#ffd0f0"] };
const CATS: [string, string, string][] = [["Ginger", "#ff9a3a", "#fff0d8"], ["Smoky", "#5a6484", "#dfe6f6"], ["Panther", "#2a2640", "#b9a8ff"], ["Duchess", "#fff3e6", "#ffb3a0"]];
/** Two floor colours, two hedge colours, blossom, top wash, bottom wash. */
const PARKS: [string, string, string, string, string, string, string][] = [["#f6e2b4", "#efd6a0", "#4fae4a", "#3f9a44", "#ff8ab0", "#9be0ff", "#5fb8e8"], ["#ffe0d0", "#fbd2be", "#e0785a", "#cc6448", "#ffe14a", "#ffc9a0", "#f08a6a"], ["#d8ecfa", "#c6e0f4", "#5a9ad8", "#4684c4", "#ffffff", "#cfe6ff", "#6f9fe0"], ["#e4d8fa", "#d6c6f4", "#7a58c8", "#6646b4", "#ffb0e8", "#a98af0", "#4a2f9a"]];
type D = 0 | 1 | 2 | 3;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], back = (d: D) => ((d + 2) % 4) as D;
export interface Maze { w: number; h: number; open: boolean[]; home: [number, number]; start: [number, number]; row: number; wheels: [number, number][]; total: number }
/** Mirrored hedge maze with no dead ends, a cat basket in the middle and a mouse hole at each side. */
export function maze(lv: number, tall: boolean): Maze {
  const R = seeded(lv * 131 + 7), w = tall ? 13 : 19, h = tall ? 17 : 13, open: boolean[] = Array(w * h).fill(false), at = (x: number, y: number) => y * w + x, c = (w - 1) / 2;
  const inR = (x: number, y: number) => x > 0 && y > 0 && x < w - 1 && y < h - 1;
  // Carve the left half, one cell at a time, then reflect it.
  const stack: [number, number][] = [[1, 1]];
  open[at(1, 1)] = true;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1], o = [0, 1, 2, 3].filter((d) => {
      const a = x + DX[d] * 2, b = y + DY[d] * 2;
      return inR(a, b) && a <= c && !open[at(a, b)];
    });
    if (!o.length) {
      stack.pop();
      continue;
    }
    const d = o[Math.floor(R() * o.length)];
    open[at(x + DX[d], y + DY[d])] = open[at(x + DX[d] * 2, y + DY[d] * 2)] = true;
    stack.push([x + DX[d] * 2, y + DY[d] * 2]);
  }
  const mirror = () => {
    for (let y = 0; y < h; y++) for (let x = 0; x < c; x++) open[at(w - 1 - x, y)] = open[at(x, y)];
  };
  mirror();
  // Join the halves through the middle column.
  for (let y = 1; y < h - 1; y += 2) if (y % 4 === 1 || R() < 0.4) open[at(c, y)] = open[at(c - 1, y)] = open[at(c + 1, y)] = true;
  const exits = (x: number, y: number) => [0, 1, 2, 3].filter((d) => open[at(x + DX[d], y + DY[d])]);
  for (let pass = 0; pass < 3; pass++) for (let y = 1; y < h - 1; y += 2) for (let x = 1; x <= c; x += 2) if (open[at(x, y)] && exits(x, y).length < 2) {
    const o = [0, 1, 2, 3].filter((d) => inR(x + DX[d] * 2, y + DY[d] * 2) && !open[at(x + DX[d], y + DY[d])] && open[at(x + DX[d] * 2, y + DY[d] * 2)]);
    if (o.length) {
      const d = o[Math.floor(R() * o.length)];
      open[at(x + DX[d], y + DY[d])] = open[at(w - 1 - x - DX[d], y + DY[d])] = true;
    }
  }
  // A few more shortcuts so there is always another way round.
  for (let k = 0; k < (w * h) / 30; k++) {
    const x = 1 + Math.floor(R() * (c - 1)), y = 1 + Math.floor(R() * (h - 2));
    if (!open[at(x, y)] && x % 2 !== y % 2) open[at(x, y)] = open[at(w - 1 - x, y)] = true;
  }
  const hy = Math.floor(h / 4) * 2 + 1, home: [number, number] = [c, hy];
  for (let x = c - 1; x <= c + 1; x++) open[at(x, hy)] = true;
  const row = hy;
  open[at(0, row)] = open[at(1, row)] = open[at(w - 1, row)] = open[at(w - 2, row)] = true;
  const start: [number, number] = [c, h - 2];
  for (let x = c - 1; x <= c + 1; x++) open[at(x, h - 2)] = true;
  // Anything that cannot be reached is hedge again.
  const seen = Array(w * h).fill(false), q: [number, number][] = [start];
  seen[at(...start)] = true;
  for (let i = 0; i < q.length; i++) for (let d = 0; d < 4; d++) {
    const x = (q[i][0] + DX[d] + w) % w, y = q[i][1] + DY[d];
    if (y >= 0 && y < h && open[at(x, y)] && !seen[at(x, y)]) {
      seen[at(x, y)] = true;
      q.push([x, y]);
    }
  }
  open.forEach((o, i) => (open[i] = o && seen[i]));
  const wheels: [number, number][] = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]];
  return { w, h, open, home, start, row, wheels, total: open.filter(Boolean).length };
}
interface Who { x: number; y: number; d: D; p: number; sp: number; g: THREE.Group; legs: THREE.Object3D[]; tail: THREE.Object3D; face: number }
interface Cat extends Who { kind: number; wait: number; fled: boolean; home: boolean }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#9be0ff", "#dff6ff"], fog: [60, 120], fov: 30, sun: { dir: [-7, 16, 7], area: 14, power: 2.5, color: "#fff2d8" }, ambient: { sky: "#eef4ff", ground: "#b8c890", power: 1.9 }, bloom: 0.12, clouds: 0 }), st = v.st, S = st.scene;
  const hedge = new Many(S, bake([soft(1.04, 0.86, 1.04, 0.2, "#ffffff", [0, 0.43, 0])]), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 360, true, true), leaf = new Many(S, bake([ball(0.3, "#ffffff", [0, 0, 0], [1, 0.45, 1], 10)]), new THREE.MeshStandardMaterial({ roughness: 0.95 }), 720, false, true), bloom = new Many(S, bake([0, 1, 2, 3, 4].map((i) => ball(0.07, "#ffffff", [Math.cos((i / 5) * TAU) * 0.08, 0, Math.sin((i / 5) * TAU) * 0.08], [1, 0.6, 1], 8)).concat(ball(0.055, "#ffd23f", [0, 0.03, 0], undefined, 8))), mat.solid, 160, false);
  const crumbG = bake([soft(0.17, 0.13, 0.17, 0.04, "#ffcf3a", [0, 0, 0])]), crumbs = new Many(S, crumbG, mat.solid, 260, false), wheelG = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.absarc(0, 0, 0.42, 0.35, TAU - 0.35, false);
    s.lineTo(0, 0);
    return bake([paint(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2), "#ffc21a"), paint(new THREE.TorusGeometry(0.43, 0.06, 8, 30, TAU - 0.7).rotateZ(0.35).rotateX(-Math.PI / 2), "#e0403a", [0, 0.11, 0]), ...[[-0.15, 0.12], [-0.05, -0.2], [0.1, 0.2], [-0.27, -0.08]].map(([x, z]) => cyl(0.06, 0.06, 0.02, 12, "#e69a00", [x, 0.255, z]))]);
  })(), wheels = new Many(S, wheelG, mat.gloss, 4), fruitM = mesh(bake([paint(new THREE.SphereGeometry(0.26, 18, 14), "#f0323e", [0, 0, 0], [0, 0, 0], [1, 1.15, 1]), ...[0, 1, 2, 3].map((i) => soft(0.2, 0.03, 0.09, 0.01, "#3fa83a", [Math.cos(i * 1.57) * 0.09, 0.28, Math.sin(i * 1.57) * 0.09], [0, -i * 1.57, 0.2])), cyl(0.02, 0.02, 0.12, 6, "#3fa83a", [0, 0.34, 0])]), mat.gloss);
  S.add(fruitM);
  const floorM = new THREE.MeshStandardMaterial({ roughness: 0.95 }), floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), floorM), base = new THREE.Group(), basket = mesh(bake([cyl(0.62, 0.52, 0.26, 26, "#b87a44", [0, 0.13, 0]), paint(new THREE.TorusGeometry(0.62, 0.09, 10, 30).rotateX(Math.PI / 2), "#d99a5c", [0, 0.27, 0]), cyl(0.54, 0.54, 0.04, 26, "#e0403a", [0, 0.26, 0])]), mat.solid, true, true);
  floor.receiveShadow = true;
  S.add(floor, base, basket);
  let holes: THREE.Mesh[] = [];
  function mouseG(a: string, b: string): Who {
    const g = new THREE.Group(), legs: THREE.Object3D[] = [], B = mesh(bake([ball(0.3, a, [0, 0.3, 0.08], [0.95, 0.9, 1.25], 18), ball(0.22, a, [0, 0.36, -0.26], [1, 0.95, 1.1], 16), ball(0.05, "#ff6a8a", [0, 0.34, -0.5]), ball(0.17, a, [-0.19, 0.58, -0.16], [1, 1, 0.45], 14), ball(0.17, a, [0.19, 0.58, -0.16], [1, 1, 0.45], 14), ball(0.12, b, [-0.19, 0.58, -0.2], [1, 1, 0.4], 12), ball(0.12, b, [0.19, 0.58, -0.2], [1, 1, 0.4], 12), ball(0.055, "#1a1626", [-0.1, 0.44, -0.43]), ball(0.055, "#1a1626", [0.1, 0.44, -0.43]), ball(0.018, "#ffffff", [-0.09, 0.46, -0.48]), ball(0.018, "#ffffff", [0.11, 0.46, -0.48]), box(0.07, 0.07, 0.02, "#ffffff", [0, 0.25, -0.46]), ball(0.2, b, [0, 0.24, 0.02], [0.9, 0.75, 1.2])]));
    for (const s of [-1, 1]) for (const z of [-0.12, 0.24]) {
      const l = mesh(ball(0.08, b, [0, 0, 0], [1, 0.7, 1.4]));
      l.position.set(s * 0.16, 0.06, z);
      legs.push(l);
      g.add(l);
    }
    const tail = new THREE.Group();
    tail.position.set(0, 0.24, 0.42);
    tail.add(mesh(bake([rod([0, 0, 0], [0, 0.06, 0.2], 0.035, b), rod([0, 0.06, 0.2], [0, 0.2, 0.36], 0.03, b), rod([0, 0.2, 0.36], [0, 0.38, 0.42], 0.024, b)])));
    g.add(B, tail);
    return { x: 0, y: 0, d: 0, p: 0, sp: 4, g, legs, tail, face: 0 };
  }
  function catG(a: string, b: string, i: number): Who {
    const g = new THREE.Group(), legs: THREE.Object3D[] = [], ear = (s: number, c: string, k: number) => {
      const e = new THREE.ConeGeometry(0.13 * k, 0.24 * k, 4);
      return paint(e, c, [s * 0.2, 0.93, -0.26 - (1 - k) * 0.13], [0, Math.PI / 4, s * -0.2]);
    };
    const B = mesh(bake([soft(0.58, 0.46, 0.84, 0.2, a, [0, 0.38, 0.14]), ball(0.33, a, [0, 0.64, -0.3], [1.08, 0.94, 0.94], 20), ear(-1, a, 1), ear(1, a, 1), ear(-1, b, 0.55), ear(1, b, 0.55), ball(0.15, b, [-0.09, 0.53, -0.53], [1, 0.8, 0.8]), ball(0.15, b, [0.09, 0.53, -0.53], [1, 0.8, 0.8]), ball(0.045, "#ff6a8a", [0, 0.6, -0.65]), ...[-1, 1].flatMap((s) => [rod([s * 0.16, 0.54, -0.6], [s * 0.44, 0.58, -0.56], 0.01, "#ffffff", 4), rod([s * 0.16, 0.51, -0.6], [s * 0.43, 0.48, -0.56], 0.01, "#ffffff", 4)]), ...[0, 1, 2].map((k) => soft(0.6, 0.05, 0.09, 0.02, i === 0 ? "#e0702a" : i === 1 ? "#48506c" : i === 2 ? "#3a3458" : "#f4dcc8", [0, 0.59, 0.02 + k * 0.2])), soft(0.5, 0.08, 0.1, 0.03, ["#2f8bff", "#ff4d5e", "#ffc933", "#8a4fff"][i], [0, 0.44, -0.22]), ball(0.07, "#ffd23f", [0, 0.38, -0.28])]));
    const eyes = new THREE.Group();
    eyes.name = "eyes";
    eyes.add(mesh(bake([ball(0.1, "#ffffff", [-0.14, 0.71, -0.54], [1, 1.1, 0.6]), ball(0.1, "#ffffff", [0.14, 0.71, -0.54], [1, 1.1, 0.6]), ball(0.055, "#1a1626", [-0.13, 0.71, -0.6], [0.7, 1.15, 0.6]), ball(0.055, "#1a1626", [0.13, 0.71, -0.6], [0.7, 1.15, 0.6]), box(0.17, 0.045, 0.04, a, [-0.15, 0.82, -0.58], [0, 0, -0.35]), box(0.17, 0.045, 0.04, a, [0.15, 0.82, -0.58], [0, 0, 0.35])]), mat.gloss));
    const scared = new THREE.Group();
    scared.name = "scared";
    scared.add(mesh(bake([ball(0.14, "#ffffff", [-0.15, 0.73, -0.52], [1, 1.15, 0.6]), ball(0.14, "#ffffff", [0.15, 0.73, -0.52], [1, 1.15, 0.6]), ball(0.04, "#1a1626", [-0.14, 0.73, -0.62]), ball(0.04, "#1a1626", [0.14, 0.73, -0.62]), ball(0.06, "#7a1430", [0, 0.47, -0.64], [1, 1.2, 0.5])]), mat.gloss));
    for (const s of [-1, 1]) for (const z of [-0.14, 0.42]) {
      const l = mesh(bake([soft(0.17, 0.3, 0.17, 0.07, a, [0, -0.1, 0]), soft(0.19, 0.09, 0.22, 0.04, b, [0, -0.22, -0.03])]));
      l.position.set(s * 0.19, 0.26, z);
      legs.push(l);
      g.add(l);
    }
    const tail = new THREE.Group();
    tail.position.set(0, 0.5, 0.52);
    tail.add(mesh(bake([rod([0, 0, 0], [0, 0.18, 0.16], 0.07, a, 8), rod([0, 0.18, 0.16], [0, 0.46, 0.2], 0.065, a, 8), rod([0, 0.46, 0.2], [0, 0.62, 0.1], 0.06, b, 8), ball(0.07, a, [0, 0.18, 0.16]), ball(0.065, a, [0, 0.46, 0.2]), ball(0.06, b, [0, 0.62, 0.1])])));
    g.add(B, eyes, scared, tail);
    return { x: 0, y: 0, d: 0, p: 0, sp: 3, g, legs, tail, face: 0 };
  }
  const star = mesh(new THREE.RingGeometry(0.5, 0.62, 30).rotateX(-Math.PI / 2), light("#ffe14a", { transparent: true, opacity: 0.8, depthWrite: false }), false);
  S.add(star);
  let M = maze(1, false), me = mouseG("#a9b4cc", "#ffb3c4"), cats: Cat[] = [], shown = "", food: boolean[] = [], left = 0, big = 0, chain = 0, lives = 3, want: D | -1 = -1, t = 0, mode = 0, phase: "ready" | "run" | "caught" | "clear" = "ready", tp = 0, score = 0, fruit = { on: 0, x: 0, y: 0, n: 0 }, size = 1, eaten = 0, decor: [number, number, number, number, number][] = [], popT = 0, safe = 0;
  const at = (x: number, y: number) => y * M.w + x, free = (x: number, y: number) => y >= 0 && y < M.h && M.open[at((x + M.w) % M.w, y)], wx = (x: number) => x - (M.w - 1) / 2, wz = (y: number) => y - (M.h - 1) / 2;
  const lv = () => clamp(h.level || 1, 1, 24), count = () => (lv() < 3 ? 2 : lv() < 7 ? 3 : 4), pace = () => 2.8 + lv() * 0.066, long = () => Math.max(3.4, 8.2 - lv() * 0.2);
  function build() {
    const tall = h.h > h.w, P = PARKS[Math.floor((lv() - 1) / 3) % PARKS.length];
    M = maze(lv(), tall);
    floorM.map?.dispose();
    floorM.map = tex(M.w * 48, M.h * 48, (g) => {
      for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
        g.fillStyle = (x + y) % 2 ? P[0] : P[1];
        g.fillRect(x * 48, y * 48, 48, 48);
        for (let k = 0; k < 9; k++) {
          const r = Math.abs(Math.sin(x * 12.9 + y * 78.2 + k * 3.1) * 43758.5) % 1;
          g.fillStyle = k % 2 ? "rgba(255,255,255,.3)" : "rgba(120,80,20,.1)";
          g.fillRect(x * 48 + r * 46, y * 48 + ((r * 977) % 1) * 46, 2, 2);
        }
      }
    });
    floorM.needsUpdate = true;
    floor.scale.set(M.w, 1, M.h);
    base.clear();
    base.add(mesh(bake([soft(M.w + 1.3, 0.9, M.h + 1.3, 0.3, P[3], [0, -0.47, 0]), soft(M.w + 1.9, 0.5, M.h + 1.9, 0.24, "#c98a52", [0, -1, 0])]), mat.solid, false, true));
    holes.forEach((m) => S.remove(m));
    holes = [-1, 1].map((s) => {
      const m = mesh(bake([paint(new THREE.TorusGeometry(0.46, 0.12, 10, 24, Math.PI), "#b87a44"), paint(new THREE.CircleGeometry(0.44, 24, 0, Math.PI), "#2a1710", [0, 0, 0.02])]), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      m.position.set(wx(s < 0 ? -0.46 : M.w - 0.54), 0, wz(M.row));
      m.rotation.y = (-s * Math.PI) / 2;
      S.add(m);
      return m;
    });
    const R = seeded(lv() + 50);
    decor = [];
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) if (!M.open[at(x, y)]) for (let k = 0; k < 2; k++) decor.push([x + R() * 0.7 - 0.35, y + R() * 0.7 - 0.35, 0.8 + R() * 0.5, R() * 6, R()]);
    v.wash(P[5], P[6]);
    basket.position.set(wx(M.home[0]), 0, wz(M.home[1]));
    food = M.open.map((o, i) => o && !(Math.abs((i % M.w) - M.home[0]) < 2 && Math.floor(i / M.w) === M.home[1]) && i !== at(...M.start));
    left = food.filter(Boolean).length;
    frame();
  }
  function frame() {
    const a = M.w / 2 + 0.7, b = M.h / 2 + 0.7;
    v.fit([[-a, 0, b], [a, 0, b], [-a, 0.6, -b], [a, 0.6, -b]], h.h > h.w ? [0, 1, 0.42] : [0, 1, 0.58], { top: 52, bottom: 8, side: 6 });
  }
  function seat() {
    [me.x, me.y] = M.start;
    me.p = 0;
    me.d = 2;
    want = -1;
    big = chain = 0;
    size = 1;
    cats.forEach((c, i) => {
      [c.x, c.y] = M.home;
      c.p = 0;
      c.d = i % 2 ? 0 : 2;
      c.wait = 0.4 + i * Math.max(1.4, 3.4 - lv() * 0.1);
      c.fled = false;
      c.home = true;
    });
    phase = "ready";
    tp = 0;
  }
  function cast() {
    const key = h.skin + count();
    if (key === shown) return;
    shown = key;
    S.remove(me.g);
    cats.forEach((c) => S.remove(c.g));
    me = mouseG(...(FUR[h.skin] ?? FUR.grey));
    cats = CATS.slice(0, count()).map(([, a, b], i) => ({ ...catG(a, b, i), kind: i, wait: 0, fled: false, home: true }));
    S.add(me.g);
    cats.forEach((c) => S.add(c.g));
  }
  const gap = (ax: number, ay: number, bx: number, by: number) => Math.abs(ax - bx) + Math.abs(ay - by);
  /** Where each cat would like to be. They all think differently. */
  function goal(c: Cat): [number, number] {
    const corner: [number, number] = [[M.w - 2, 1], [1, 1], [M.w - 2, M.h - 2], [1, M.h - 2]][c.kind] as [number, number], rest = mode % 26 > 19 && lv() < 16;
    if (rest) return corner;
    if (c.kind === 0) return [me.x, me.y];
    if (c.kind === 1) return [me.x + DX[me.d] * 4, me.y + DY[me.d] * 4];
    if (c.kind === 2) return [me.x * 2 - cats[0].x + DX[me.d] * 2, me.y * 2 - cats[0].y + DY[me.d] * 2];
    return gap(c.x, c.y, me.x, me.y) > 6 ? [me.x, me.y] : corner;
  }
  function steer(c: Cat): D {
    const o = ([0, 1, 2, 3] as D[]).filter((d) => free(c.x + DX[d], c.y + DY[d]) && d !== back(c.d) && c.x + DX[d] >= 0 && c.x + DX[d] < M.w);
    if (!o.length) return back(c.d);
    if (c.fled || Math.random() < Math.max(0.02, 0.24 - lv() * 0.014)) return pick(o);
    const [gx, gy] = goal(c);
    return o.sort((a, b) => Math.hypot(c.x + DX[a] - gx, c.y + DY[a] - gy) - Math.hypot(c.x + DX[b] - gx, c.y + DY[b] - gy))[0];
  }
  /** Mouse on its own: nearest food by safe paths, away from cats. */
  function bot(): D {
    const n = M.w * M.h, risk = new Float32Array(n);
    for (const c of cats) if (!(big > 1.2) && !c.home) for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
      const k = gap(x, y, c.x + DX[c.d], c.y + DY[c.d]), q = Math.min(k, gap(x, y, c.x, c.y));
      if (q < 5) risk[at(x, y)] += (5 - q) ** 2 * 1.3;
    }
    const cost = new Float32Array(n).fill(1e9), first = new Int8Array(n).fill(-1), q: [number, number, number][] = [[0, me.x, me.y]];
    cost[at(me.x, me.y)] = 0;
    let best = 1e9, out: D = me.d;
    while (q.length) {
      q.sort((a, b) => b[0] - a[0]);
      const [k, x, y] = q.pop()!;
      if (k > cost[at(x, y)]) continue;
      let prize = food[at(x, y)] ? 0 : 1e9;
      if (big > 1.5 && cats.some((c) => c.fled && !c.home && c.x === x && c.y === y)) prize = -6;
      if (fruit.on > 0 && fruit.x === x && fruit.y === y) prize = -5;
      if (k > 0 && k + prize < best) {
        best = k + prize;
        out = first[at(x, y)] as D;
      }
      for (let d = 0; d < 4; d++) {
        if (!free(x + DX[d], y + DY[d])) continue;
        const a = (x + DX[d] + M.w) % M.w, b = y + DY[d], z = k + 1 + risk[at(a, b)] + (k === 0 && d === back(me.d) ? 4 : 0);
        if (z < cost[at(a, b)]) {
          cost[at(a, b)] = z;
          first[at(a, b)] = k === 0 ? d : first[at(x, y)];
          q.push([z, a, b]);
        }
      }
    }
    return out;
  }
  const pos = (w: Who): [number, number] => [wx(w.x + DX[w.d] * w.p), wz(w.y + DY[w.d] * w.p)];
  function arrive() {
    const i = at(me.x, me.y);
    if (fruit.on > 0 && fruit.x === me.x && fruit.y === me.y) {
      fruit.on = 0;
      score += 300;
      h.coin(5);
      h.sound.coin(6);
      st.bits.burst(wx(me.x), 0.5, wz(me.y), ["#f0323e", "#ffffff"], 14, 4, 0.1, 0.5);
    }
    if (!food[i]) return;
    food[i] = false;
    left--;
    eaten++;
    const w = M.wheels.some(([a, b]) => a === me.x && b === me.y);
    score += w ? 50 : 10;
    h.score(score);
    if (w) {
      big = long();
      chain = 0;
      popT = 1;
      cats.forEach((c) => {
        if (!c.home) {
          c.fled = true;
          // They turn on the spot.
          if (c.p > 0) {
            c.x += DX[c.d];
            c.y += DY[c.d];
            c.p = 1 - c.p;
          }
          c.d = back(c.d);
        }
      });
      h.sound.winner();
      st.bits.burst(wx(me.x), 0.5, wz(me.y), ["#ffc21a", "#fff3b0"], 20, 5, 0.12, 0.6);
    } else h.sound.tone(eaten % 2 ? 520 : 610, 0.05, { type: "square", vol: 0.045 });
    if (eaten % 9 === 0) h.coin(1);
    if (fruit.n < 2 && left === Math.floor(M.total * (fruit.n ? 0.3 : 0.65))) {
      fruit = { on: 9, x: M.start[0], y: M.start[1], n: fruit.n + 1 };
      h.sound.pop(6);
    }
    if (left === 0) {
      phase = "clear";
      tp = 0;
      h.sound.winner();
      for (let k = 0; k < 5; k++) st.bits.burst(rand(-6, 6), 2, rand(-4, 4), ["#ffc21a", "#ff8ab0", "#8fd8ff", "#ffffff"], 18, 6, 0.18, 1.4, 6);
    }
  }
  function move(w: Who, dt: number, turn: () => D | -1) {
    let go = w.sp * dt;
    while (go > 0) {
      if (w.p === 0) {
        const d = turn();
        if (d < 0) return;
        w.d = d as D;
      }
      const s = Math.min(go, 1 - w.p);
      w.p += s;
      go -= s;
      if (w.p >= 0.9999) {
        w.x = (w.x + DX[w.d] + M.w) % M.w;
        w.y += DY[w.d];
        w.p = 0;
        if (w === me) arrive();
      }
    }
  }
  return {
    reset() {
      cast();
      build();
      lives = 3;
      score = mode = eaten = popT = safe = 0;
      fruit = { on: 0, x: 0, y: 0, n: 0 };
      h.score(0);
      seat();
    },
    revive() {
      lives = 1;
      seat();
      safe = 1.5;
    },
    update(dt) {
      const i = h.input;
      t += dt;
      tp += dt;
      popT = Math.max(0, popT - dt * 2);
      h.stat(`${lives} ${lives === 1 ? "life" : "lives"}`);
      if (i.hit("ArrowRight", "KeyD") || i.swipe === "right") want = 0;
      if (i.hit("ArrowDown", "KeyS") || i.swipe === "down") want = 1;
      if (i.hit("ArrowLeft", "KeyA") || i.swipe === "left") want = 2;
      if (i.hit("ArrowUp", "KeyW") || i.swipe === "up") want = 3;
      if (phase === "ready") {
        if (tp > (h.auto ? 0.5 : 1.1)) {
          phase = "run";
          tp = 0;
        }
      } else if (phase === "run") {
        mode += dt;
        safe = Math.max(0, safe - dt);
        fruit.on = Math.max(0, fruit.on - dt);
        if (big > 0) {
          big -= dt;
          if (big <= 0) cats.forEach((c) => (c.fled = false));
        }
        size += ((big > 0 ? 1.45 : 1) - size) * ease(8, dt);
        me.sp = (big > 0 ? 4.5 : 4) + lv() * 0.03;
        // Turning straight back never has to wait for a corner.
        if (want >= 0 && want === back(me.d) && me.p > 0) {
          me.x = (me.x + DX[me.d] + M.w) % M.w;
          me.y += DY[me.d];
          me.p = 1 - me.p;
          me.d = back(me.d);
        }
        move(me, dt, () => {
          if (h.auto) return bot();
          if (want >= 0 && free(me.x + DX[want], me.y + DY[want])) return want;
          return free(me.x + DX[me.d], me.y + DY[me.d]) ? me.d : -1;
        });
        for (const c of cats) {
          if (c.wait > 0) {
            c.wait -= dt;
            if (c.wait <= 0) {
              c.home = false;
              c.fled = false;
            }
            continue;
          }
          c.sp = c.fled ? pace() * 0.58 : pace() * (c.kind === 0 && left < M.total * 0.25 ? 1.1 : 1);
          move(c, dt, () => steer(c));
          const [a, b] = pos(c), [x, y] = pos(me);
          if (phase === "run" && Math.hypot(a - x, b - y) < 0.62 && !c.home) {
            if (c.fled) {
              // Bumped back to the basket.
              chain++;
              const n = 100 * 2 ** chain;
              score += n;
              h.score(score);
              h.coin(chain + 1);
              h.sound.pop(chain * 3);
              st.shake = 0.1;
              st.bits.burst(a, 0.6, b, [CATS[c.kind][1], "#ffffff"], 18, 5, 0.14, 0.6);
              [c.x, c.y] = M.home;
              c.p = 0;
              c.home = true;
              c.fled = false;
              c.wait = 3.5;
            } else if (safe <= 0) {
              phase = "caught";
              tp = 0;
              lives--;
              st.shake = 0.25;
              h.sound.tone(700, 0.7, { type: "triangle", vol: 0.25, to: 120 });
              st.bits.burst(x, 0.5, y, ["#ffffff", "#ffb3c4"], 16, 4, 0.1, 0.7);
            }
          }
        }
      } else if (phase === "caught") {
        if (tp > 1.3) {
          if (lives <= 0) h.over(`${left} crumbs left`);
          else {
            seat();
            safe = 0.8;
          }
        }
      } else if (tp > 1.5 && tp < 50) {
        tp = 99;
        h.coin(6);
        h.win(lives, "Every crumb eaten!");
      }
    },
    draw(dt) {
      const P = PARKS[Math.floor((lv() - 1) / 3) % PARKS.length];
      [hedge, leaf, bloom, crumbs, wheels].forEach((m) => m.start());
      for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
        const i = at(x, y);
        if (!M.open[i]) hedge.put(wx(x), 0, wz(y), 0, 1, 0.66 + ((x * 7 + y * 13) % 5) * 0.02, 1, (x + y) % 2 ? P[2] : P[3]);
        else if (food[i]) {
          if (M.wheels.some(([a, b]) => a === x && b === y)) wheels.put(wx(x), 0.16 + Math.sin(t * 4) * 0.05, wz(y), t * 1.5, 1);
          else crumbs.put(wx(x), 0.13, wz(y), (x * 3 + y * 5) % 7);
        }
      }
      decor.forEach(([x, y, s, r, k]) => {
        leaf.put(wx(x), 0.55, wz(y), r, s, s, s, k > 0.5 ? P[2] : P[3]);
        if (k > 0.86) bloom.put(wx(x), 0.69, wz(y), r, 1.2, 1.2, 1.2, P[4]);
      });
      [hedge, leaf, bloom, crumbs, wheels].forEach((m) => m.done());
      const show = (w: Who, rate: number) => {
        const [x, z] = pos(w), q = [-Math.PI / 2, Math.PI, Math.PI / 2, 0][w.d];
        let d = q - w.face;
        d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        w.face += d * (dt ? ease(16, dt) : 1);
        const run = phase === "run" && (w.p > 0 || w !== me) ? 1 : 0;
        w.g.position.set(x, Math.abs(Math.sin(t * rate)) * 0.07 * run, z);
        w.g.rotation.set(0, w.face, 0);
        w.legs.forEach((l, k) => (l.rotation.x = Math.sin(t * rate + (k % 3 ? 0 : Math.PI)) * 0.9 * run));
        w.tail.rotation.y = Math.sin(t * 5 + w.x) * 0.4;
      };
      show(me, 22);
      me.g.scale.setScalar(1.2 * size * (1 + popT * 0.15));
      me.g.visible = !(safe > 0 && phase === "run" && Math.sin(t * 28) < -0.2);
      if (phase === "caught") {
        me.g.rotation.y += tp * 14;
        me.g.scale.setScalar(1.12 * clamp(1.25 - tp, 0.02, 1));
      }
      star.visible = big > 0;
      star.position.set(me.g.position.x, 0.03, me.g.position.z);
      star.scale.setScalar(size * (1 + Math.sin(t * 9) * 0.08));
      cats.forEach((c) => {
        show(c, c.fled ? 20 : 15);
        const warn = c.fled && big < 2 && Math.sin(t * 16) > 0;
        c.g.children.find((q) => q.name === "eyes")!.visible = !c.fled || warn;
        c.g.children.find((q) => q.name === "scared")!.visible = c.fled && !warn;
        c.g.scale.setScalar(c.fled ? 0.95 : 1.14);
        if (c.fled) c.g.position.x += Math.sin(t * 50 + c.kind) * 0.025;
        if (c.home) {
          c.g.position.y = 0.2 + Math.abs(Math.sin(t * 4 + c.kind)) * 0.08;
          c.g.position.x += (c.kind - (cats.length - 1) / 2) * 0.34;
          c.g.scale.setScalar(0.72);
          c.g.rotation.y = Math.PI;
        }
      });
      fruitM.visible = fruit.on > 0 && !(fruit.on < 2 && Math.sin(t * 20) < -0.2);
      fruitM.position.set(wx(fruit.x), 0.42 + Math.sin(t * 4) * 0.06, wz(fruit.y));
      fruitM.rotation.y = t * 2;
      st.follow(0, 0, 0);
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g;
        if (big > 0) {
          const w = 170, k = clamp(big / long(), 0, 1);
          rr(g, o.w / 2 - w / 2, 58, w, 16, 8);
          g.fillStyle = INK;
          g.fill();
          rr(g, o.w / 2 - w / 2 + 2, 60, Math.max(12, (w - 4) * k), 12, 6);
          g.fillStyle = k < 0.25 ? "#ff5a5a" : "#ffc933";
          g.fill();
        }
        if (phase === "ready" && !h.auto) label(g, tp < 0.75 ? "Ready?" : "Go!", o.w / 2, o.h * 0.42, 44, "#ffffff");
        if (lv() === 1 && eaten < 4 && phase === "run" && !h.auto) label(g, h.input.touch ? "Swipe to turn" : "Arrow keys to turn", o.w / 2, o.h - 24, 18, "#ffffff");
      });
    },
    poster() {
      phase = "run";
      tp = 0;
      big = 0;
      size = 1;
      // Mouse in the bottom corridor with a cat right behind.
      me.d = 0;
      me.y = M.h - 2;
      me.x = M.start[0];
      me.p = 0.3;
      cats.forEach((c, i) => {
        c.home = c.fled = false;
        c.g.visible = i < 2;
        c.d = 0;
        c.y = me.y;
        c.x = me.x - 1 - i * 2;
        c.p = i ? 0.9 : 0;
      });
      for (let x = me.x + 1; x < M.w - 1; x++) if (M.open[at(x, me.y)]) food[at(x, me.y)] = true;
      me.face = cats[0].face = cats[1].face = -Math.PI / 2;
      const [x, z] = pos(me);
      this.draw(0);
      st.cam.clearViewOffset();
      st.cam.fov = 44;
      st.cam.position.set(x + 2.15, 1.3, z + 0.35);
      st.cam.lookAt(x - 0.9, 0.5, z);
      st.cam.updateProjectionMatrix();
      const f = S.fog as THREE.Fog;
      f.near = 60;
      f.far = 120;
      v.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      frame();
    },
    destroy: () => v.destroy(),
  };
}
