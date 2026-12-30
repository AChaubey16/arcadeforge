import { Pool, Stage, THREE, bake, ball, box, carGeo, coinGeo, cyl, gemMat, light, mat, mesh, paint, pineGeo, rock, soft, treeGeo, type CarKind } from "../kit/three";
import { clamp, ease, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 118, root: 36, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 2, -1, 1, 2, -1, 0, 3, -1, 2, -1, 1, -1, 0, -1], beat: "break" };

type Kind = "grass" | "road" | "rail" | "river" | "pads";
interface Thing {
  x0: number;
  half: number;
  m: THREE.Mesh;
  pool: Pool;
}
interface Lane {
  row: number;
  kind: Kind;
  /** Signed speed. */
  v: number;
  things: Thing[];
  blocked: Set<number>;
  coins: Map<number, THREE.Mesh>;
  tile: THREE.Mesh;
  tilePool: Pool;
  extras: [Pool, THREE.Mesh][];
  period: number;
  off: number;
  rang: boolean;
  lamps: THREE.Mesh[];
}
interface Biome {
  a: string;
  b: string;
  edge: string;
  sky: [string, string];
}
const BIOMES: Biome[] = [
  { a: "#a4dd62", b: "#98d356", edge: "#7fbd49", sky: ["#7fd4ff", "#d8f3d0"] },
  { a: "#f6d58c", b: "#f0ca7a", edge: "#dbb163", sky: ["#ffb86b", "#ffe7bd"] },
  { a: "#f4f9ff", b: "#e6f0fb", edge: "#c9daec", sky: ["#8fc0ff", "#e7f3ff"] },
];
const W = 14; // half-length of the strip that traffic loops over
const COL = 4; // playable columns run from -COL to COL
const CAR = 0.47;
const wrap = (x: number, w = W) => ((((x + w) % (2 * w)) + 2 * w) % (2 * w)) - w;

function critter(kind: string) {
  const eye = (x: number, y: number, z: number, s = 0.055) => [soft(0.05, s * 2.2, s * 2, 0.02, "#15121f", [x, y, z])];
  const p: THREE.BufferGeometry[] = [];
  if (kind === "frog") {
    p.push(soft(0.62, 0.42, 0.62, 0.14, "#4fc13f", [0, 0.34, 0]), soft(0.5, 0.2, 0.5, 0.08, "#d8f7a0", [0, 0.2, -0.08]));
    for (const s of [-1, 1]) p.push(ball(0.14, "#4fc13f", [s * 0.2, 0.6, -0.14]), ball(0.1, "#ffffff", [s * 0.22, 0.63, -0.2]), ball(0.055, "#15121f", [s * 0.23, 0.64, -0.28]), soft(0.2, 0.16, 0.36, 0.07, "#3da030", [s * 0.32, 0.14, 0.12]), soft(0.2, 0.08, 0.24, 0.04, "#3da030", [s * 0.26, 0.05, -0.26]));
    p.push(soft(0.36, 0.035, 0.05, 0.015, "#236b1c", [0, 0.36, -0.31]));
  } else if (kind === "panda") {
    p.push(soft(0.58, 0.52, 0.52, 0.18, "#ffffff", [0, 0.36, 0.04]), soft(0.6, 0.5, 0.46, 0.18, "#ffffff", [0, 0.82, -0.06]), soft(0.62, 0.18, 0.54, 0.08, "#23212e", [0, 0.5, 0.03]));
    for (const s of [-1, 1]) p.push(ball(0.11, "#23212e", [s * 0.23, 1.08, -0.02]), soft(0.17, 0.17, 0.08, 0.05, "#23212e", [s * 0.14, 0.86, -0.27]), ball(0.04, "#ffffff", [s * 0.13, 0.88, -0.32]), soft(0.2, 0.18, 0.24, 0.07, "#23212e", [s * 0.17, 0.09, -0.06]));
    p.push(soft(0.12, 0.08, 0.08, 0.03, "#23212e", [0, 0.74, -0.3]));
  } else if (kind === "robo") {
    p.push(soft(0.54, 0.46, 0.46, 0.07, "#8fa3c4", [0, 0.42, 0.02]), soft(0.62, 0.44, 0.5, 0.09, "#c9d5ea", [0, 0.88, -0.02]), soft(0.48, 0.24, 0.06, 0.05, "#12182a", [0, 0.9, -0.26]), cyl(0.02, 0.02, 0.22, 6, "#5a6680", [0, 1.2, 0]), ball(0.07, "#ff4f6d", [0, 1.34, 0]));
    for (const s of [-1, 1]) p.push(soft(0.09, 0.12, 0.04, 0.02, "#6ff7ff", [s * 0.12, 0.91, -0.29]), soft(0.18, 0.22, 0.28, 0.05, "#5a6680", [s * 0.16, 0.11, -0.02]), soft(0.1, 0.3, 0.16, 0.04, "#5a6680", [s * 0.33, 0.44, 0]));
  } else {
    p.push(soft(0.54, 0.46, 0.62, 0.13, "#ffffff", [0, 0.44, 0.05]), soft(0.42, 0.52, 0.4, 0.12, "#ffffff", [0, 0.8, -0.14]), soft(0.1, 0.17, 0.26, 0.04, "#ff3b46", [0, 1.12, -0.14]), soft(0.17, 0.1, 0.19, 0.04, "#ff9f1c", [0, 0.8, -0.41]), soft(0.09, 0.13, 0.07, 0.03, "#ff3b46", [0, 0.68, -0.37]), soft(0.26, 0.26, 0.14, 0.05, "#f0f2f7", [0, 0.6, 0.4], [0.5, 0, 0]));
    for (const s of [-1, 1]) p.push(...eye(s * 0.21, 0.88, -0.23), soft(0.08, 0.27, 0.4, 0.04, "#e6eaf2", [s * 0.29, 0.46, 0.08]), box(0.06, 0.22, 0.06, "#ff9f1c", [s * 0.13, 0.12, 0]), soft(0.15, 0.05, 0.2, 0.02, "#ff9f1c", [s * 0.13, 0.025, -0.05]));
  }
  return bake(p);
}
const FLUFF: Record<string, string[]> = { chick: ["#ffffff", "#f0f2f7", "#ff9f1c"], frog: ["#4fc13f", "#d8f7a0"], panda: ["#ffffff", "#23212e"], robo: ["#c9d5ea", "#5a6680", "#6ff7ff"] };

export function create(h: Host): Game {
  const st = new Stage(h, { sky: BIOMES[0].sky, fog: [26, 52], fov: 28, sun: { dir: [-7, 15, 7], area: 13, power: 2.7 }, ambient: { ground: "#b9b0a0", power: 2.1 } });
  const strip = (mid: string, edge: string, y: number, extra: THREE.BufferGeometry[] = []) => bake([box(COL * 2 + 1.02, 0.5, 1, mid, [0, y - 0.25, 0]), box(12, 0.5, 1, edge, [-10.5, y - 0.25, 0]), box(12, 0.5, 1, edge, [10.5, y - 0.25, 0]), ...extra]);
  const tiles = (g: THREE.BufferGeometry, m: THREE.Material = mat.solid) => new Pool(st.scene, () => mesh(g, m, false, true));
  const grassP = BIOMES.map((b) => [tiles(strip(b.a, b.edge, 0)), tiles(strip(b.b, b.edge, 0))]);
  const dashes = Array.from({ length: 17 }, (_, i) => box(0.6, 0.02, 0.07, "#e9edf5", [i * 1.9 - 15.2, -0.055, -0.5]));
  const roadP = [tiles(strip("#575e70", "#4a5061", -0.07)), tiles(strip("#575e70", "#4a5061", -0.07, dashes))];
  const railP = tiles(strip("#8b8f9c", "#777b88", -0.07, [...Array.from({ length: 28 }, (_, i) => soft(0.24, 0.07, 0.86, 0.02, "#7a5238", [i * 1.15 - 15.5, -0.04, 0])), box(33, 0.09, 0.07, "#dfe4ec", [0, 0.02, -0.27]), box(33, 0.09, 0.07, "#dfe4ec", [0, 0.02, 0.27])]));
  const waterP = [tiles(strip("#4cc4f2", "#36aada", -0.24)), tiles(strip("#48bdec", "#33a3d3", -0.24))];
  const foamP = new Pool(st.scene, () => mesh(bake([box(0.9, 0.02, 0.05, "#d3f4ff"), box(0.5, 0.02, 0.05, "#d3f4ff", [0.3, 0, 0.16])]), mat.glow, false));

  const carKinds: [CarKind, string, string, number][] = [["sedan", "#ff5a4a", "#fff", 1], ["taxi", "#ffd23f", "#fff", 1], ["suv", "#3f8cff", "#fff", 1.02], ["van", "#ffffff", "#12b886", 1.2], ["sport", "#a04be0", "#ffffff", 1.02], ["police", "#fff", "#fff", 1], ["truck", "#ff8f2a", "#f4f1e8", 1.86]];
  const carsP = carKinds.map(([k, c, a]) => new Pool(st.scene, () => mesh(carGeo(k, c, a), mat.gloss, true, true)));
  const logG = (n: number) => bake([cyl(0.36, 0.36, n, 10, "#8a5a36", [0, 0, 0], [0, 0, Math.PI / 2]), cyl(0.29, 0.29, n + 0.03, 10, "#d9a56c", [0, 0, 0], [0, 0, Math.PI / 2]), cyl(0.15, 0.15, n + 0.05, 10, "#b9824e", [0, 0, 0], [0, 0, Math.PI / 2]), ...Array.from({ length: n }, (_, i) => soft(0.4, 0.05, 0.1, 0.02, "#6f4527", [i - n / 2 + 0.5, 0.34, (i % 2) * 0.2 - 0.1]))]);
  const logP = [2, 3, 4].map((n) => new Pool(st.scene, () => mesh(logG(n), mat.solid, true, true)));
  const padP = new Pool(st.scene, () => mesh(bake([cyl(0.45, 0.42, 0.09, 18, "#3fae52"), cyl(0.36, 0.36, 0.1, 18, "#58c767"), ball(0.09, "#ff8fc0", [0.24, 0.09, 0.18]), ball(0.05, "#ffe37a", [0.24, 0.15, 0.18])]), mat.solid, true, true));
  const trainG = () => {
    const p: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const x = i * 4.5 - 9;
      p.push(soft(4.3, 1.5, 0.86, 0.12, i === 0 || i === 4 ? "#e8413c" : "#f4f1e8", [x, 0.95, 0]), box(4.32, 0.24, 0.88, i === 0 || i === 4 ? "#ffd23f" : "#e8413c", [x, 0.55, 0]), box(3.9, 0.2, 0.7, "#23262e", [x, 0.17, 0]));
      for (let k = 0; k < 4; k++) p.push(box(0.62, 0.42, 0.9, "#1f3350", [x - 1.4 + k * 0.94, 1.22, 0]));
    }
    return bake(p);
  };
  const trainP = new Pool(st.scene, () => mesh(trainG(), mat.gloss, true, true));
  const postP = new Pool(st.scene, () => mesh(bake([cyl(0.05, 0.06, 1.5, 8, "#f4f6fa", [0, 0.75, 0]), soft(0.42, 0.26, 0.12, 0.05, "#23262e", [0, 1.42, 0.02]), box(0.6, 0.12, 0.05, "#e8413c", [0, 1.02, 0.04], [0, 0, 0.5]), box(0.6, 0.12, 0.05, "#ffffff", [0, 1.02, 0.03], [0, 0, -0.5])])));
  const lampP = new Pool(st.scene, () => mesh(paint(new THREE.SphereGeometry(0.09, 10, 8), "#ffffff"), light("#ff2b3d"), false));

  const cactus = bake([cyl(0.17, 0.2, 1.3, 9, "#3fa35c", [0, 0.65, 0]), ball(0.17, "#3fa35c", [0, 1.3, 0]), cyl(0.1, 0.1, 0.34, 8, "#3fa35c", [0.26, 0.6, 0], [0, 0, 1.57]), cyl(0.1, 0.1, 0.42, 8, "#3fa35c", [0.4, 0.8, 0]), ball(0.1, "#3fa35c", [0.4, 1.0, 0]), cyl(0.1, 0.1, 0.3, 8, "#3fa35c", [-0.26, 0.85, 0], [0, 0, 1.57]), cyl(0.1, 0.1, 0.34, 8, "#3fa35c", [-0.38, 1.02, 0]), ball(0.09, "#ff6fae", [0, 1.48, 0])]);
  const mini = (g: THREE.BufferGeometry, s: number) => g.clone().scale(s, s, s);
  const boulder = (c: string, d: string) => bake([rock(0.4, c, [0, 0.3, 0]), rock(0.24, d, [0.26, 0.18, 0.14], [1, 0, 0])]);
  const flora = [
    [mini(treeGeo(), 0.45), mini(treeGeo("#6fce5b", "#55b34a"), 0.38), mini(treeGeo("#ffa8c6", "#f585ad"), 0.42), boulder("#b8bec9", "#a3aab7"), bake([soft(0.86, 0.5, 0.3, 0.05, "#c07a43", [0, 0.35, 0]), box(0.12, 0.7, 0.34, "#8f5630", [-0.3, 0.35, 0]), box(0.12, 0.7, 0.34, "#8f5630", [0.3, 0.35, 0])])],
    [cactus, mini(cactus, 0.75), boulder("#d99a63", "#c4834e"), boulder("#e2ab78", "#cf9460")],
    [mini(pineGeo(true), 0.34), mini(pineGeo(true, 1.25), 0.33), boulder("#e8f1fb", "#b8c8da"), bake([ball(0.38, "#ffffff", [0, 0.34, 0]), ball(0.27, "#ffffff", [0, 0.86, 0]), ball(0.2, "#ffffff", [0, 1.25, 0]), cyl(0.02, 0.05, 0.22, 8, "#ff8a1f", [0, 1.26, -0.28], [-1.57, 0, 0]), cyl(0.15, 0.15, 0.16, 12, "#2b2f45", [0, 1.46, 0]), cyl(0.25, 0.25, 0.03, 12, "#2b2f45", [0, 1.38, 0]), cyl(0.2, 0.22, 0.08, 12, "#ff4f6d", [0, 1.07, 0])])],
  ].map((set) => set.map((g) => new Pool(st.scene, () => mesh(g))));
  const coinP = new Pool(st.scene, () => mesh(coinGeo(), gemMat));

  const hero = new THREE.Group();
  const body = new THREE.Mesh(undefined, mat.solid);
  body.castShadow = true;
  hero.add(body);
  st.scene.add(hero);
  let shown = "";

  let lanes: Lane[] = [], first = 0, T = 0;
  let row = 0, x = 0, best = 0, dead = "", hop = 1, fx = 0, fy = 0, fr = 0, face = 0, turn = 0, squash = 0, vsq = 0, buf: [number, number] | null = null, onLog: Thing | null = null, logOff = 0;
  let camR = 0, camX = 0, reach = new Set<number>(), run = 0, last: Kind = "grass", deadT = 0, coinN = 0, wait = 0, swiped = false, idle = 0, sinkY = 0, safeT = 0;
  const HOP = 0.13;
  const lane = (r: number) => lanes[r - first] as Lane | undefined;
  const ground = (l?: Lane) => (!l || l.kind === "grass" ? 0 : l.kind === "river" ? 0.1 : l.kind === "pads" ? -0.12 : -0.07);
  const at = (l: Lane, o: Thing, time: number) => (l.kind === "rail" ? trainX(l, time) : l.kind === "pads" ? o.x0 : wrap(o.x0 + l.v * time));
  const phase = (l: Lane, time: number) => (((time + l.off) % l.period) + l.period) % l.period;
  const trainX = (l: Lane, time: number) => Math.sign(l.v) * (-34 + phase(l, time) * 46);

  function push(kind: Kind) {
    const r = first + lanes.length;
    const bi = Math.floor(Math.max(0, r) / 45) % 3;
    const hard = clamp(r / 160, 0, 1);
    const even = ((r % 2) + 2) % 2;
    const prev = lanes[lanes.length - 1];
    const pool = kind === "grass" ? grassP[bi][even] : kind === "road" ? roadP[prev?.kind === "road" ? 0 : 1] : kind === "rail" ? railP : waterP[even];
    // The road tile with dashes draws them on its far edge, so it goes under a lane that has a road behind it.
    const l: Lane = { row: r, kind, v: 0, things: [], blocked: new Set(), coins: new Map(), tile: pool.add(0, 0, -r), tilePool: pool, extras: [], period: 0, off: 0, rang: false, lamps: [] };
    if (kind === "road" && prev?.kind === "road") {
      prev.tilePool.remove(prev.tile);
      prev.tilePool = roadP[1];
      prev.tile = roadP[1].add(0, 0, -prev.row);
    }
    if (kind === "road") {
      l.tilePool.remove(l.tile);
      l.tilePool = roadP[0];
      l.tile = roadP[0].add(0, 0, -r);
      const dir = prev?.kind === "road" && Math.random() < 0.6 ? -Math.sign(prev.v) : pick([-1, 1]);
      l.v = dir * rand(1.9 + hard * 1.1, 3.4 + hard * 2.6);
      let ki = Math.floor(rand(0, carKinds.length));
      if (Math.abs(l.v) > 4.4) ki = pick([4, 5]);
      const n = Math.max(2, Math.round(rand(3, 4.4 + hard * 1.4) - (ki === 6 ? 1 : 0)));
      for (let i = 0; i < n; i++) {
        const k = Math.random() < 0.3 && Math.abs(l.v) <= 4.4 ? Math.floor(rand(0, 4)) : ki;
        const m = carsP[k].add(0, -0.07, -r, dir > 0 ? -Math.PI / 2 : Math.PI / 2, CAR);
        l.things.push({ x0: (i / n) * 2 * W + rand(-0.6, 0.6), half: 1.02 * carKinds[k][3], m, pool: carsP[k] });
      }
    } else if (kind === "river") {
      const dir = prev?.kind === "river" ? -Math.sign(prev.v) : pick([-1, 1]);
      l.v = dir * rand(1.0, 1.9 + hard * 1.1);
      const n = hard > 0.6 ? 5 : 6;
      for (let i = 0; i < n; i++) {
        const k = Math.floor(rand(0, hard > 0.5 ? 2 : 3));
        l.things.push({ x0: (i / n) * 2 * W + rand(-0.3, 0.3), half: (k + 2) / 2, m: logP[k].add(0, -0.24, -r), pool: logP[k] });
      }
    } else if (kind === "pads") {
      const from = [...reach];
      const cols = new Set<number>([pick(from), pick(from)]);
      while (cols.size < 4) cols.add(Math.round(rand(-COL, COL)));
      cols.forEach((c) => l.things.push({ x0: c, half: 0.5, m: padP.add(c, -0.19, -r, rand(0, 6)), pool: padP }));
      reach = new Set([...cols].filter((c) => reach.has(c)));
    } else if (kind === "rail") {
      l.v = pick([-1, 1]);
      l.period = rand(5.2, 8.5) - hard * 1.2;
      l.off = rand(0, l.period);
      l.things.push({ x0: 0, half: 11.2, m: trainP.add(-60, -0.05, -r, l.v > 0 ? 0 : Math.PI), pool: trainP });
      const post = postP.add(COL + 0.9, 0, -r + 0.42);
      l.extras.push([postP, post]);
      for (const s of [-1, 1]) {
        const m = lampP.add(COL + 0.9 + s * 0.11, 1.42, -r + 0.52);
        l.lamps.push(m);
        l.extras.push([lampP, m]);
      }
    }
    if (kind === "river" || kind === "pads") for (let i = 0; i < 5; i++) l.extras.push([foamP, foamP.add(rand(-9, 9), -0.225, -r + rand(-0.35, 0.2))]);
    if (kind === "road" || kind === "river" || kind === "rail") reach = new Set(Array.from({ length: COL * 2 + 1 }, (_, i) => i - COL));
    if (kind === "grass") {
      const quiet = r < 4 && r > -2;
      for (let tries = 0; ; tries++) {
        l.blocked.clear();
        for (let c = -COL; c <= COL; c++) if (r <= -4 || (!(quiet && Math.abs(c) < 3) && Math.random() < 0.17 + hard * 0.12 - tries * 0.01)) l.blocked.add(c);
        if (r <= 0) break;
        const next = new Set<number>();
        for (const c of reach)
          if (!l.blocked.has(c)) for (const d of [-1, 1]) for (let q = c; Math.abs(q) <= COL && !l.blocked.has(q); q += d) next.add(q);
        if (next.size >= 4) {
          reach = next;
          break;
        }
      }
      const set = flora[bi];
      for (let c = -12; c <= 12; c++) {
        const out = Math.abs(c) > COL;
        if (!(out ? Math.random() < 0.42 || Math.abs(c) === COL + 1 : l.blocked.has(c))) continue;
        const p = pick(set);
        l.extras.push([p, p.add(c, 0, -r, pick([0, 0.4, -0.4, 1.57]), rand(0.92, 1.12))]);
      }
    }
    if (r > 2 && (kind === "grass" || kind === "road") && Math.random() < 0.34) {
      const free = [...reach].filter((c) => !l.blocked.has(c));
      if (free.length) {
        const c = pick(free);
        l.coins.set(c, coinP.add(c, 0.42, -r, 0, 0.62));
      }
    }
    lanes.push(l);
  }
  function grow() {
    if (run > 0) {
      run--;
      return push(last);
    }
    const r = first + lanes.length, hard = clamp(r / 160, 0, 1);
    if (last !== "grass" && Math.random() < 0.72 - hard * 0.3) {
      last = "grass";
      run = Math.random() < 0.5 ? 1 : 0;
      return push("grass");
    }
    const k = Math.random();
    last = k < 0.52 ? "road" : k < 0.74 ? "river" : k < 0.86 ? "pads" : "rail";
    if (r < 14 && last === "rail") last = "road";
    run = last === "road" ? Math.floor(rand(0, 2.4 + hard * 2.4)) : last === "river" ? Math.floor(rand(0, 2 + hard * 1.6)) : last === "rail" ? Math.floor(rand(0, 1 + hard)) : 0;
    push(last);
  }
  function drop(l: Lane) {
    l.tilePool.remove(l.tile);
    l.things.forEach((o) => o.pool.remove(o.m));
    l.extras.forEach(([p, m]) => p.remove(m));
    l.coins.forEach((m) => coinP.remove(m));
  }

  /** Would standing here at this moment be fatal? */
  function deadly(l: Lane | undefined, px: number, time: number, pad = 0.3) {
    if (!l || l.kind === "grass") return false;
    if (l.kind === "river" || l.kind === "pads") return !l.things.some((o) => Math.abs(at(l, o, time) - px) < o.half + (l.kind === "river" ? 0.18 : 0));
    return l.things.some((o) => Math.abs(at(l, o, time) - px) < o.half + pad);
  }
  const lands = (l: Lane | undefined, px: number) => (l && l.kind === "river" ? px : Math.round(clamp(px, -COL, COL)));
  /** Looks a couple of seconds ahead through moving traffic. */
  function plan(): [number, number] | null {
    const dtS = HOP + 0.03;
    type N = { r: number; x: number; k: number; mv: [number, number] | null; first: boolean };
    let layer: N[] = [{ r: row, x, k: 0, mv: null, first: true }];
    let bestN: N | null = null, bestV = -1e9;
    for (let k = 0; k < 17 && layer.length; k++) {
      const seen = new Set<string>(), next: N[] = [];
      for (const n of layer) {
        const t0 = T + k * dtS;
        for (const mv of [[0, 1], [0, 0], [-1, 0], [1, 0], [0, -1]] as [number, number][]) {
          const l0 = lane(n.r), l1 = lane(n.r + mv[1]);
          if (!l1 || !l0) continue;
          const stay = !mv[0] && !mv[1];
          let nx = stay ? n.x + (l0.kind === "river" ? l0.v * dtS : 0) : lands(l1, n.x + mv[0]);
          if (l1.kind !== "river") nx = clamp(nx, -COL, COL);
          if (l1.blocked.has(Math.round(nx)) || Math.abs(nx) > COL + 0.4) continue;
          if (deadly(l1, nx, t0 + dtS, 0.5) || deadly(l1, nx, t0 + dtS * 0.6, 0.45) || (stay && deadly(l1, nx, t0 + dtS / 2, 0.5))) continue;
          if (l1.kind === "river" && deadly(l1, nx - 0.3, t0 + dtS) !== deadly(l1, nx + 0.3, t0 + dtS)) continue;
          const key = `${n.r + mv[1]}|${Math.round(nx * 3)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const o: N = { r: n.r + mv[1], x: nx, k: k + 1, mv: n.first ? (stay ? null : mv) : n.mv, first: false };
          next.push(o);
          const v = o.r * 4 - (k === 16 ? 0 : 60) - Math.abs(nx) * 0.1;
          if (v > bestV) {
            bestV = v;
            bestN = o;
          }
        }
      }
      layer = next;
    }
    return bestN?.mv ?? null;
  }

  function die(how: string, title: string) {
    if (dead) return;
    dead = how;
    deadT = 0;
    if (how === "splash") {
      h.sound.noise(0.5, { f: 1800, to: 300, vol: 0.4 });
      st.bits.burst(x, -0.1, -row, ["#ffffff", "#bfeeff", "#7fd8f7"], 26, 4.4, 0.16, 0.8, 11);
    } else {
      h.sound.boom();
      st.shake = 0.16;
      st.bits.burst(x, 0.5, -row, FLUFF[h.skin] ?? FLUFF.chick, 26, 4, 0.13, 0.9, 7);
    }
    h.over(title);
  }
  function go(dx: number, dr: number) {
    face = dr > 0 ? 0 : dr < 0 ? Math.PI : dx > 0 ? -Math.PI / 2 : Math.PI / 2;
    const l = lane(row + dr);
    const nx = lands(l, x + dx);
    idle = 0;
    if (!l || l.blocked.has(Math.round(nx)) || (l.kind !== "river" && Math.abs(x + dx) > COL + 0.4)) {
      squash = 0.75;
      h.sound.tone(150, 0.07, { type: "square", vol: 0.04 });
      return;
    }
    fx = x;
    fr = row;
    fy = hero.position.y;
    x = nx;
    row += dr;
    onLog = null;
    hop = 0;
    if (h.phase === "play") h.sound.tone(430 + rand(0, 60), 0.07, { type: "square", vol: 0.045, to: 700 });
  }

  function reset() {
    lanes.forEach(drop);
    lanes = [];
    first = -8;
    reach = new Set(Array.from({ length: 9 }, (_, i) => i - 4));
    run = 0;
    last = "grass";
    for (let i = 0; i < 12; i++) push("grass");
    while (first + lanes.length < 26) grow();
    T = rand(0, 50);
    row = x = best = face = turn = vsq = deadT = coinN = wait = idle = sinkY = camR = camX = safeT = 0;
    hop = 1;
    squash = 1;
    dead = "";
    buf = null;
    onLog = null;
    fx = fr = fy = 0;
    if (shown !== h.skin) {
      shown = h.skin;
      body.geometry = critter(shown);
    }
    hero.position.set(0, 0, 0);
    hero.visible = true;
  }

  return {
    reset,
    update(dt) {
      T += dt;
      if (dead) deadT += dt;
      safeT -= dt;
      for (const l of lanes) {
        for (const o of l.things) {
          const px = at(l, o, T);
          o.m.position.x = px;
          if (l.kind === "river") o.m.position.y = -0.24 + Math.sin(T * 2 + o.x0) * 0.025 - (onLog === o ? 0.05 : 0);
        }
        if (l.kind === "rail") {
          const ph = phase(l, T), warn = ph > l.period - 1.25 || ph < 1.4;
          l.lamps.forEach((m, i) => (m.visible = warn && Math.floor(T * 5) % 2 === i));
          if (warn && !l.rang && Math.abs(l.row - row) < 9 && h.phase === "play") {
            l.rang = true;
            for (let i = 0; i < 4; i++) window.setTimeout(() => h.phase === "play" && h.sound.tone(i % 2 ? 880 : 1100, 0.12, { type: "square", vol: 0.04 }), i * 160);
          }
          if (!warn) l.rang = false;
          if (ph < 0.9 && ph > 0.5 && Math.abs(l.row - row) < 5 && h.phase === "play") st.shake = Math.max(st.shake, 0.05);
        }
        for (const m of l.coins.values()) {
          m.rotation.y = T * 3 + l.row;
          m.position.y = 0.42 + Math.sin(T * 3 + l.row) * 0.06;
        }
      }
      if (!dead) {
        const i = h.input;
        let mv: [number, number] | null = null;
        if (h.auto) {
          wait -= dt;
          if (hop >= 1 && wait <= 0) {
            mv = plan();
            wait = mv ? 0.02 : 0.05;
          }
        } else {
          if (i.pressed) swiped = false;
          if (i.hit("ArrowUp", "KeyW", "Space")) mv = [0, 1];
          else if (i.hit("ArrowDown", "KeyS")) mv = [0, -1];
          else if (i.hit("ArrowLeft", "KeyA")) mv = [-1, 0];
          else if (i.hit("ArrowRight", "KeyD")) mv = [1, 0];
          else if (i.swipe && !swiped) {
            swiped = true;
            mv = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }[i.swipe] as [number, number];
          } else if (i.released && !swiped) mv = [0, 1];
        }
        if (mv) buf = mv;
        if (hop >= 1 && buf) {
          const b = buf;
          buf = null;
          go(...b);
        }
        const l = lane(row)!;
        if (hop < 1) {
          hop += dt / HOP;
          if (hop >= 1) {
            hop = 1;
            squash = 0.72;
            if (l.kind === "river") {
              onLog = l.things.filter((o) => Math.abs(at(l, o, T) - x) < o.half + 0.2)[0] ?? null;
              if (onLog) {
                logOff = clamp(x - at(l, onLog, T), -onLog.half + 0.4, onLog.half - 0.4);
                h.sound.tone(170, 0.08, { type: "sine", vol: 0.16, to: 110 });
              } else die("splash", "Splash!");
            } else if (l.kind === "pads" && deadly(l, x, T)) die("splash", "Splash!");
            else st.bits.burst(x, ground(l) + 0.05, -row, ["#ffffff"], 4, 1.4, 0.08, 0.3, 2);
            const c = l.coins.get(Math.round(x));
            if (c && !dead) {
              l.coins.delete(Math.round(x));
              coinP.remove(c);
              h.coin();
              h.sound.coin(coinN++ % 6);
              st.bits.burst(x, 0.6, -row, ["#ffd23f", "#fff3b0"], 10, 2.6, 0.1, 0.5, 6);
            }
          }
        } else if (onLog && l.kind === "river") {
          x = at(l, onLog, T) + logOff;
          if (Math.abs(x) > COL + 1.6) die("splash", "Swept away!");
        }
        if (!dead && safeT <= 0 && hop > 0.45 && (l.kind === "road" || l.kind === "rail") && deadly(l, x, T, 0.24)) {
          const hit = l.things.find((o) => Math.abs(at(l, o, T) - x) < o.half + 0.24)!;
          turn = l.kind === "rail" ? 1 : Math.abs(Math.abs(at(l, hit, T) - x) - hit.half) < 0.24 && hop < 1 ? 1 : 0;
          die("squash", l.kind === "rail" ? "Hit by a train" : "Flattened!");
        }
        if (row > best) {
          best = row;
          if (best % 50 === 0) {
            h.toast(`${best} hops!`, true);
            h.coin(5);
            h.sound.winner();
          }
        }
        const pace = h.phase === "play" && best > 0 ? 0.42 + clamp(best / 200, 0, 1) * 0.55 : 0;
        camR = Math.max(camR + pace * dt, camR + (best - 0.4 - camR) * ease(3.2, dt));
        idle += dt;
        if (camR - row > 4.6 && h.phase === "play") die("squash", "Too slow!");
      }
      while (first + lanes.length < camR + 24) grow();
      while (first < camR - 9) {
        drop(lanes.shift()!);
        first++;
      }
      h.score(best);
      h.stat(h.best > best ? `Best ${h.best}` : best > 0 ? "New best!" : "");
    },
    draw(dt) {
      const d = dt || 0.016;
      const l = lane(row);
      const a = ground(l);
      const k = hop;
      const px = fx + (x - fx) * k, pr = fr + (row - fr) * k;
      vsq += ((1 - squash) * 420 - vsq * 17) * Math.min(d, 1 / 40);
      squash += vsq * Math.min(d, 1 / 40);
      let y = k < 1 ? fy + (a - fy) * k + Math.sin(k * Math.PI) * 0.52 : a + (onLog ? Math.sin(T * 2 + onLog.x0) * 0.025 - 0.02 : 0);
      let sy = k < 1 ? 1 + Math.sin(k * Math.PI) * 0.18 : squash;
      const breathe = hop >= 1 && !dead ? Math.sin(T * 5) * 0.02 : 0;
      if (dead === "squash") {
        sy = 0.13;
        y = Math.max(a, -0.03);
      } else if (dead === "splash") {
        sinkY = Math.min(1.6, deadT * 3.4);
        y = a - sinkY;
      } else sinkY = 0;
      const w = 1 / Math.sqrt(Math.max(0.3, sy));
      hero.position.set(k < 1 ? px : x, y, -(k < 1 ? pr : row));
      hero.scale.set(w * 0.94, (sy + breathe) * 0.94, w * 0.94);
      let df = face - hero.rotation.y;
      while (df > Math.PI) df -= Math.PI * 2;
      while (df < -Math.PI) df += Math.PI * 2;
      hero.rotation.y += df * ease(26, d);
      hero.visible = safeT <= 0 || Math.floor(T * 12) % 2 === 0;
      camX += (clamp(x, -3.4, 3.4) * 0.55 - camX) * ease(4, d);
      const tall = st.cam.aspect < 1;
      const bi = BIOMES[Math.floor(Math.max(0, camR) / 45) % 3];
      st.setSky(...bi.sky);
      const z = -camR;
      const zoom = tall ? 1.12 : 1;
      st.cam.position.set(camX + 4.4 * zoom, 15.5 * zoom, z + 10.2 * zoom);
      st.cam.lookAt(camX + 0.35, 0, z - (tall ? 2.6 : 2.1));
      st.follow(camX, 0, z - 3);
      st.render(dt);
    },
    revive() {
      let r = row;
      while (r > first + 2 && lane(r)?.kind !== "grass") r--;
      row = fr = r;
      const l = lane(r)!;
      x = 0;
      for (let c = 0; c <= COL; c++) {
        if (!l.blocked.has(c)) { x = c; break; }
        if (!l.blocked.has(-c)) { x = -c; break; }
      }
      fx = x;
      hop = 1;
      dead = "";
      buf = null;
      onLog = null;
      squash = 1.3;
      camR = Math.min(camR, row - 0.4);
      safeT = 1.5;
      sinkY = 0;
      hero.position.y = 0;
    },
    poster() {
      // Mid-hop in front of oncoming traffic.
      let r = best + 3;
      while (r < first + lanes.length - 3 && !(lane(r)?.kind === "road" && lane(r + 1)?.kind === "road")) r++;
      if (lane(r)?.kind !== "road") r = lanes.find((q) => q.kind === "road" && q.row > best)?.row ?? row;
      row = r;
      fr = r - 1;
      x = fx = 0;
      hop = 0.5;
      fy = -0.07;
      dead = "";
      face = hero.rotation.y = 0;
      sinkY = 0;
      camR = r;
      for (const q of [r, r + 1]) {
        const l = lane(q);
        if (l?.kind !== "road") continue;
        l.things.forEach((o, i) => (o.m.position.x = (Math.sign(l.v) || 1) * (-2.9 - i * 5 + (q - r) * 1.2)));
      }
      for (const q of lanes) {
        // Nothing may stand between the camera and the star.
        if (q.row < r) for (const o of [...q.things.map((v) => v.m), ...q.extras.map((v) => v[1])]) if (o.position.x > -2.2) o.visible = false;
      }
      this.draw(0);
      hero.position.y = 0.75;
      hero.rotation.set(0.12, 0.9 + Math.PI, 0.1);
      hero.scale.setScalar(1.5);
      hero.position.x = 0.4;
      st.cam.fov = 34;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(2.4, 3.0, -r + 6.2);
      st.cam.lookAt(0.2, 0.95, -r - 0.6);
      st.r.render(st.scene, st.cam);
    },
    resize: (w, hh, d) => st.resize(w, hh, d),
    destroy: () => st.destroy(),
  };
}
