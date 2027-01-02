import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, plain, rock, soft } from "../kit/three";
import { Many, View } from "../kit/view";
import { Bits, disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 43, mood: "major", chords: [0, 3, 4, 0], lead: [0, -1, 2, 4, -1, 2, 5, -1, 4, -1, 2, 0, -1, 1, 2, -1] };

const GX = 14, GZ = 9;
type Kind = "bow" | "bomb" | "frost" | "bolt";
interface Spec { name: string; cost: number; range: number; rate: number; dmg: number; color: string; note: string }
const TOWERS: Record<Kind, Spec> = {
  bow: { name: "Archer", cost: 50, range: 2.7, rate: 0.55, dmg: 9, color: "#3aa657", note: "Quick, hits flyers" },
  bomb: { name: "Cannon", cost: 90, range: 2.5, rate: 1.5, dmg: 26, color: "#e0562e", note: "Hits a whole group" },
  frost: { name: "Frost", cost: 80, range: 2.3, rate: 0.9, dmg: 5, color: "#3f9fe8", note: "Slows them down" },
  bolt: { name: "Storm", cost: 130, range: 2.9, rate: 1.15, dmg: 20, color: "#9a5bff", note: "Jumps between three" },
};
const ORDER = Object.keys(TOWERS) as Kind[];
/** hp, speed, gold, size, colour, flies */
const FOES = { slime: [34, 1, 6, 0.9, "#6fd14a", 0], runner: [26, 1.9, 6, 0.8, "#ff9a2e", 0], knight: [110, 0.75, 12, 1, "#8f9bb8", 0], bat: [40, 1.5, 9, 0.9, "#8a5bd0", 1], ogre: [620, 0.5, 60, 1.9, "#c0564a", 0] } as const;
type Foe = keyof typeof FOES;
// Corner points of the road for each map, in cells
const MAPS: [number, number][][] = [
  [[-1, 2], [4, 2], [4, 6], [9, 6], [9, 2], [14, 2]],
  [[-1, 7], [2, 7], [2, 1], [6, 1], [6, 7], [10, 7], [10, 3], [14, 3]],
  [[-1, 4], [3, 4], [3, 1], [11, 1], [11, 4], [6, 4], [6, 7], [14, 7]],
  [[-1, 1], [12, 1], [12, 4], [1, 4], [1, 7], [14, 7]],
  [[-1, 4], [5, 4], [5, 1], [8, 1], [8, 7], [11, 7], [11, 4], [14, 4]],
];
const WAVES = 8;
const ROOF: Record<string, string> = { red: "#e0443e", blue: "#2f7bff", violet: "#8a4bd8", gold: "#f0a81c" };
interface Mob { k: Foe; d: number; hp: number; max: number; slow: number; off: number; x: number; z: number; y: number; a: number; flash: number; t: number; gone: boolean }
interface Tower { k: Kind; cx: number; cz: number; x: number; z: number; lv: number; cool: number; a: number; kick: number; g: THREE.Group; top: THREE.Object3D; spent: number; born: number }
interface Fly { k: Kind; x: number; y: number; z: number; sx: number; sz: number; sy: number; m: Mob | null; tx: number; tz: number; ty: number; t: number; T: number; dmg: number; area: number }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#7cc8f0", "#dff4e8"], fog: [60, 120], fov: 30, sun: { dir: [-6, 14, 5], area: 12, power: 2.2, color: "#fff0d0" }, ambient: { sky: "#eaf4ff", ground: "#7a8a50", power: 1.15 }, bloom: 0.2, threshold: 1.15, clouds: 0 });
  const st = v.st, pops = new Bits(), land = new THREE.Group(), posts = new THREE.Group();
  st.scene.add(land, posts);
  const X = (c: number) => c - GX / 2 + 0.5, Z = (c: number) => c - GZ / 2 + 0.5;
  const bright = (c: string, k = 1.8) => {
    const m = light(c);
    m.color.multiplyScalar(k);
    return m;
  };
  const bolts = new Many(st.scene, new THREE.BoxGeometry(0.06, 0.06, 1), bright("#ffffff", 2.4), 60, false), arrows = new Many(st.scene, bake([cyl(0.022, 0.022, 0.5, 5, "#8a5a2a", [0, 0, 0], [Math.PI / 2, 0, 0]), paint(new THREE.ConeGeometry(0.06, 0.15, 5), "#e8eef8", [0, 0, 0.3], [Math.PI / 2, 0, 0]), box(0.12, 0.015, 0.12, "#ffffff", [0, 0, -0.22])]), mat.solid, 60), shells = new Many(st.scene, new THREE.SphereGeometry(0.14, 12, 9), mat.solid.clone(), 30), shards = new Many(st.scene, new THREE.OctahedronGeometry(0.13), bright("#8adfff", 1.5), 40, false);
  const eye = (x: number, y: number, z: number, r = 0.08) => [ball(r, "#ffffff", [x, y, z]), ball(r * 0.55, "#1a1626", [x, y, z + r * 0.62])];
  const G: Record<Foe, THREE.BufferGeometry> = {
    slime: bake([ball(0.34, "#ffffff", [0, 0.24, 0], [1, 0.8, 1], 20), ...eye(-0.12, 0.33, 0.27), ...eye(0.12, 0.33, 0.27), ball(0.05, "#3a1f2a", [0, 0.2, 0.33], [1.6, 0.6, 0.6])]),
    runner: bake([ball(0.24, "#ffffff", [0, 0.36, 0], [1, 1.1, 1], 18), ...eye(-0.09, 0.42, 0.2, 0.075), ...eye(0.09, 0.42, 0.2, 0.075), ...[-1, 1].flatMap((s) => [cyl(0.04, 0.05, 0.2, 6, "#5a3a20", [s * 0.1, 0.1, 0]), soft(0.12, 0.07, 0.2, 0.03, "#5a3a20", [s * 0.1, 0.03, 0.04]), paint(new THREE.ConeGeometry(0.07, 0.22, 6), "#ffe9c0", [s * 0.17, 0.62, 0], [0, 0, -s * 0.5])])]),
    knight: bake([soft(0.46, 0.44, 0.36, 0.12, "#ffffff", [0, 0.34, 0]), ball(0.22, "#dfe6f4", [0, 0.68, 0], [1, 1, 1], 18), box(0.3, 0.06, 0.1, "#1a1626", [0, 0.69, 0.17]), box(0.05, 0.22, 0.34, "#e8413f", [0, 0.92, -0.03]), soft(0.1, 0.44, 0.34, 0.04, "#c0392f", [0.3, 0.38, 0.06]), cyl(0.025, 0.025, 0.7, 6, "#dfe6f4", [-0.3, 0.5, 0.14]), ...[-1, 1].map((s) => soft(0.16, 0.14, 0.24, 0.05, "#5a6380", [s * 0.12, 0.07, 0]))]),
    bat: bake([ball(0.2, "#ffffff", [0, 0, 0], [1, 1, 1], 16), ...eye(-0.08, 0.05, 0.16, 0.06), ...eye(0.08, 0.05, 0.16, 0.06), ...[-1, 1].flatMap((s) => [paint(new THREE.ConeGeometry(0.06, 0.16, 5), "#ffffff", [s * 0.11, 0.21, 0]), paint(new THREE.ConeGeometry(0.24, 0.62, 3), "#c8b0f0", [s * 0.42, 0.04, 0], [0, 0, -s * 1.57], [1, 1, 0.16]), box(0.03, 0.08, 0.03, "#ffffff", [s * 0.05, -0.1, 0.17])])]),
    ogre: bake([ball(0.34, "#ffffff", [0, 0.38, 0], [1.1, 1, 0.95], 22), ball(0.23, "#ffffff", [0, 0.78, 0.05], [1, 0.9, 1], 18), ...eye(-0.09, 0.84, 0.24, 0.05), ...eye(0.09, 0.84, 0.24, 0.05), box(0.24, 0.05, 0.05, "#4a1a1a", [0, 0.68, 0.26]), ...[-1, 1].flatMap((s) => [paint(new THREE.ConeGeometry(0.03, 0.1, 5), "#fff6d8", [s * 0.08, 0.72, 0.27]), paint(new THREE.ConeGeometry(0.06, 0.24, 6), "#fff0c8", [s * 0.17, 1.02, 0.02], [0, 0, -s * 0.4]), ball(0.13, "#ffffff", [s * 0.4, 0.42, 0.06], [0.8, 1.6, 0.8]), soft(0.18, 0.18, 0.28, 0.06, "#6a3a2a", [s * 0.16, 0.08, 0.03])]), cyl(0.06, 0.13, 0.8, 8, "#7a4a24", [0.52, 0.62, 0.16], [0.3, 0, -0.3]), box(0.72, 0.14, 0.6, "#5a3a20", [0, 0.22, 0])]),
  };
  const packs = Object.fromEntries((Object.keys(G) as Foe[]).map((k) => [k, new Many(st.scene, G[k], mat.solid, k === "ogre" ? 6 : 60)])) as Record<Foe, Many>;
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, depthWrite: false })), reach = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, depthWrite: false })), edge = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.8, depthWrite: false }));
  st.scene.add(spot, reach, edge);
  let road: [number, number][] = [], len: number[] = [], total = 0, used = new Set<string>(), towers: Tower[] = [], mobs: Mob[] = [], flies: Fly[] = [], zaps: { a: [number, number, number]; b: [number, number, number]; t: number }[] = [], gold = 0, hp = 10, wave = 0, queue: { at: number; k: Foe }[] = [], waveT = 0, t = 0, pickK: Kind | "" = "", sel: Tower | null = null, hover: [number, number] | null = null, score = 0, rest = 0, brk = 0, fast = 1, ended = 0, hit: { id: string; x: number; y: number; w: number; h: number }[] = [], botT = 0, note = "", noteT = 0, castle: THREE.Group | null = null, shake = 0;
  const key = (a: number, b: number) => `${a},${b}`;
  const along = (d: number): [number, number, number] => {
    let i = 0;
    while (i < len.length - 1 && d > len[i]) d -= len[i++];
    const [a, b] = [road[i], road[i + 1]], k = clamp(d / len[i], -1, 1.5);
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), Math.atan2(b[0] - a[0], b[1] - a[1])];
  };
  function build() {
    land.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    land.clear();
    const pts = MAPS[(h.level - 1) % MAPS.length], r = seeded(h.level * 31 + 7), theme = Math.floor((h.level - 1) / 5) % 3, C = [{ a: "#7cc552", b: "#70b948", s: "#4f8f36", p: "#e8cf98", q: "#d8b878" }, { a: "#f0d08a", b: "#e8c47a", s: "#b98a4a", p: "#c98f5a", q: "#b57c48" }, { a: "#eaf4ff", b: "#dbe9f8", s: "#9ab4d0", p: "#b8a890", q: "#a59478" }][theme];
    road = pts.map(([x, z]) => [X(x), Z(z)]);
    len = road.slice(1).map((p, i) => Math.hypot(p[0] - road[i][0], p[1] - road[i][1]));
    total = len.reduce((a, b) => a + b, 0);
    used = new Set();
    const tiles: THREE.BufferGeometry[] = [], deco: THREE.BufferGeometry[] = [], path: THREE.BufferGeometry[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      let [x, z] = pts[i];
      const [x2, z2] = pts[i + 1], dx = Math.sign(x2 - x), dz = Math.sign(z2 - z);
      for (;;) {
        if (x >= 0 && x < GX) used.add(key(x, z));
        if (x === x2 && z === z2) break;
        x += dx;
        z += dz;
      }
    }
    for (let z = 0; z < GZ; z++) for (let x = 0; x < GX; x++) {
      const on = used.has(key(x, z));
      tiles.push(box(1, 0.5, 1, on ? C.p : (x + z) % 2 ? C.a : C.b, [X(x), on ? -0.32 : -0.25, Z(z)]));
      if (on) for (let k = 0; k < 2; k++) path.push(rock(0.08 + r() * 0.06, C.q, [X(x) + r() * 0.8 - 0.4, -0.05, Z(z) + r() * 0.8 - 0.4], [r() * 3, r() * 3, 0], [1, 0.4, 1]));
      else {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (used.has(key(x + dx, z + dz))) tiles.push(box(dx ? 0.07 : 1, 0.09, dz ? 0.07 : 1, C.s, [X(x) + dx * 0.48, 0, Z(z) + dz * 0.48]));
        if (theme === 0 && r() < 0.25) deco.push(ball(0.05, ["#ff7ab8", "#ffe27a", "#ffffff"][Math.floor(r() * 3)], [X(x) + r() * 0.7 - 0.35, 0.05, Z(z) + r() * 0.7 - 0.35]));
      }
    }
    // Some cells hold trees or stones: nothing can be built there.
    for (let n = 0; n < 11; n++) {
      const x = Math.floor(r() * GX), z = Math.floor(r() * GZ);
      if (used.has(key(x, z)) || [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => used.has(key(x + a, z + b))).length > 0) continue;
      used.add(key(x, z));
      const px = X(x), pz = Z(z);
      if (n % 3 === 0) deco.push(rock(0.32, "#a0a8b8", [px, 0.14, pz], [n, n, 0], [1.2, 0.9, 1]), rock(0.18, "#b8c0ce", [px + 0.28, 0.1, pz + 0.18], [n, 0, 1]));
      else if (theme === 1) deco.push(soft(0.2, 0.8, 0.2, 0.09, "#4f9a4a", [px, 0.4, pz]), soft(0.36, 0.13, 0.13, 0.06, "#4f9a4a", [px + 0.2, 0.44, pz]), soft(0.13, 0.3, 0.13, 0.06, "#4f9a4a", [px + 0.33, 0.55, pz]));
      else deco.push(cyl(0.07, 0.1, 0.4, 7, "#7a5230", [px, 0.2, pz]), ...[0, 1, 2].map((k) => paint(new THREE.ConeGeometry(0.42 - k * 0.1, 0.46, 8), theme === 2 ? ["#3f8a6a", "#4f9a78", "#ffffff"][k] : ["#2f8a3e", "#3a9c48", "#4ab056"][k], [px, 0.5 + k * 0.27, pz])));
    }
    for (let n = 0; n < 46; n++) {
      const a = n * 2.4, q = 1.12 + (n % 6) * 0.13, px = Math.cos(a) * (GX / 2 + 1.4) * q, pz = Math.sin(a) * (GZ / 2 + 1.8) * q;
      if (Math.abs(px) < GX / 2 + 0.7 && Math.abs(pz) < GZ / 2 + 0.7) continue;
      if (road.some((p) => Math.abs(p[1] - pz) < 1.1 && Math.abs(px) > GX / 2)) continue;
      deco.push(cyl(0.09, 0.12, 0.5, 7, "#7a5230", [px, -0.1, pz]), ...[0, 1, 2].map((k) => paint(new THREE.ConeGeometry(0.6 - k * 0.14, 0.62, 8), theme === 2 ? ["#3f8a6a", "#4f9a78", "#ffffff"][k] : theme ? ["#8aa050", "#98ae58", "#a8bc64"][k] : ["#2f8a3e", "#3a9c48", "#4ab056"][k], [px, 0.3 + k * 0.38, pz])));
    }
    for (const [i, s] of [[0, -1], [road.length - 1, 1]]) path.push(box(8, 0.1, 1, C.p, [s * (GX / 2 + 4), -0.12, road[i][1]]));
    land.add(mesh(bake(tiles), mat.solid, false, true), mesh(bake(path), mat.solid, false, true), mesh(bake(deco), mat.solid, true, true));
    const field = mesh(new THREE.PlaneGeometry(120, 120), plain(C.b), false, true);
    field.rotation.x = -Math.PI / 2;
    field.position.y = -0.16;
    land.add(field);
    castle = new THREE.Group();
    const w = "#d5dbe8", d = "#b9c2d4", red = ROOF[h.skin] ?? ROOF.red;
    castle.add(mesh(bake([soft(1.5, 1, 1.5, 0.06, w, [0, 0.5, 0]), box(0.05, 0.62, 0.5, "#4a2f1c", [-0.76, 0.3, 0]), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [cyl(0.24, 0.28, 1.5, 14, d, [a * 0.72, 0.75, b * 0.72]), paint(new THREE.ConeGeometry(0.34, 0.6, 14), red, [a * 0.72, 1.8, b * 0.72])])), cyl(0.36, 0.4, 2, 16, w, [0, 1.1, 0]), paint(new THREE.ConeGeometry(0.5, 0.85, 16), red, [0, 2.5, 0]), cyl(0.02, 0.02, 0.6, 5, "#7a5230", [0, 3.1, 0]), box(0.42, 0.24, 0.03, "#ffc42e", [0.22, 3.26, 0]), ...[-1, 0, 1].flatMap((a) => [box(0.24, 0.2, 0.14, d, [a * 0.44, 1.08, 0.7]), box(0.14, 0.2, 0.24, d, [-0.7, 1.08, a * 0.44])]), box(0.04, 0.24, 0.14, "#3a4464", [-0.4, 1.4, 0])]), mat.solid, true, true));
    const last = road[road.length - 1];
    castle.position.set(GX / 2 + 0.6, -0.1, last[1]);
    castle.scale.setScalar(0.94);
    land.add(castle);
  }
  function model(k: Kind, lv: number) {
    const g = new THREE.Group(), top = new THREE.Group(), s = TOWERS[k], gem = ["#ffffff", "#ffe27a", "#ff9a5a"][lv - 1], c = s.color, H = 0.5 + lv * 0.14;
    const base = [cyl(0.37, 0.43, 0.16, 20, "#8f98ad", [0, 0.08, 0]), cyl(0.28, 0.35, H, 16, "#d5dbe8", [0, 0.16 + H / 2, 0]), cyl(0.39, 0.31, 0.14, 16, "#aab4c8", [0, 0.2 + H, 0]), ...Array.from({ length: 8 }, (_, i) => box(0.13, 0.12, 0.09, "#d5dbe8", [Math.sin((i / 8) * TAU) * 0.35, 0.32 + H, Math.cos((i / 8) * TAU) * 0.35], [0, (i / 8) * TAU, 0])), box(0.18, 0.24, 0.04, c, [0, 0.4, 0.33]), ...Array.from({ length: lv }, (_, i) => ball(0.045, gem, [(i - (lv - 1) / 2) * 0.12, 0.17, 0.42]))];
    const y = H + 0.3;
    let up: THREE.BufferGeometry[];
    if (k === "bow") up = [soft(0.26, 0.3, 0.2, 0.08, c, [0, y + 0.1, 0]), ball(0.14, "#f0c19a", [0, y + 0.36, 0]), paint(new THREE.ConeGeometry(0.17, 0.28, 10), c, [0, y + 0.52, -0.02], [-0.2, 0, 0]), paint(new THREE.TorusGeometry(0.24, 0.022, 6, 18, 2.6), "#8a5a2a", [0, y + 0.18, 0.2], [0, Math.PI / 2, 1.85]), box(0.06, 0.06, 0.34, "#f0c19a", [0.1, y + 0.17, 0.14])];
    else if (k === "bomb") up = [cyl(0.17, 0.2, 0.62, 16, "#3a4058", [0, y + 0.2, 0.14], [1.15, 0, 0]), cyl(0.2, 0.2, 0.1, 16, c, [0, y + 0.33, 0.4], [1.15, 0, 0]), ball(0.2, "#3a4058", [0, y + 0.08, -0.13]), ...[-1, 1].map((q) => cyl(0.17, 0.17, 0.07, 14, "#8a5a2a", [q * 0.23, y + 0.06, -0.02], [0, 0, Math.PI / 2]))];
    else if (k === "frost") up = [paint(new THREE.OctahedronGeometry(0.24), "#8adfff", [0, y + 0.34, 0], [0, 0, 0], [1, 1.6, 1]), ...[0, 1, 2, 3].map((i) => paint(new THREE.OctahedronGeometry(0.1), "#c9f2ff", [Math.cos(i * 1.57) * 0.25, y + 0.1, Math.sin(i * 1.57) * 0.25], [0, 0, 0], [1, 1.5, 1]))];
    else up = [cyl(0.05, 0.1, 0.5, 10, "#4a3a70", [0, y + 0.2, 0]), ...[0, 1, 2].map((i) => paint(new THREE.TorusGeometry(0.2 - i * 0.05, 0.032, 8, 22), "#ffc42e", [0, y + 0.1 + i * 0.13, 0], [Math.PI / 2, 0, 0])), ball(0.13, "#d8b8ff", [0, y + 0.54, 0])];
    top.add(mesh(bake(up), k === "frost" || k === "bolt" ? mat.glow : mat.solid));
    g.add(mesh(bake(base), mat.solid, true, true), top);
    return { g, top };
  }
  function place(k: Kind, cx: number, cz: number) {
    const s = TOWERS[k];
    if (gold < s.cost || used.has(key(cx, cz)) || cx < 0 || cz < 0 || cx >= GX || cz >= GZ) return false;
    gold -= s.cost;
    used.add(key(cx, cz));
    const m = model(k, 1), q: Tower = { k, cx, cz, x: X(cx), z: Z(cz), lv: 1, cool: 0.3, a: 0, kick: 0, ...m, spent: s.cost, born: 1 };
    m.g.position.set(q.x, 0, q.z);
    posts.add(m.g);
    towers.push(q);
    st.bits.burst(q.x, 0.2, q.z, ["#ffffff", "#d8c8a0"], 16, 3, 0.2, 0.6);
    h.sound.thud(0.9);
    return true;
  }
  const upCost = (q: Tower) => Math.round(TOWERS[q.k].cost * (q.lv === 1 ? 1.1 : 1.9));
  function strip(q: Tower) {
    posts.remove(q.g);
    q.g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }
  function raise(q: Tower) {
    const c = upCost(q);
    if (q.lv >= 3 || gold < c) return false;
    gold -= c;
    q.spent += c;
    q.lv++;
    strip(q);
    Object.assign(q, model(q.k, q.lv));
    q.g.position.set(q.x, 0, q.z);
    posts.add(q.g);
    q.born = 1;
    st.bits.burst(q.x, 0.9, q.z, ["#ffe27a", "#ffffff"], 20, 3, 0.18, 0.8);
    h.sound.coin(8);
    return true;
  }
  const stat = (q: Tower) => ({ dmg: TOWERS[q.k].dmg * [1, 1.9, 3.5][q.lv - 1], range: TOWERS[q.k].range + (q.lv - 1) * 0.35, rate: TOWERS[q.k].rate * [1, 0.88, 0.76][q.lv - 1] });
  function send() {
    wave++;
    waveT = 0;
    queue = [];
    const L = h.level, n = 6 + wave * 2 + Math.floor(L / 2);
    let at = 0;
    for (let i = 0; i < n; i++) {
      const pool: Foe[] = ["slime"];
      if (wave > 1) pool.push("runner");
      if (wave > 2 || L > 2) pool.push("knight");
      if (wave > 3 && L > 1) pool.push("bat", "bat");
      const k = pool[Math.floor((i * 7 + wave * 3 + L) % pool.length)];
      queue.push({ at, k });
      at += (k === "runner" ? 0.45 : k === "knight" ? 1.1 : 0.72) * (1 - wave * 0.03);
    }
    if (wave % 4 === 0) for (let i = 0; i < (wave === WAVES ? 1 + Math.floor(L / 5) : 1); i++) queue.push({ at: at + 1 + i * 2.5, k: "ogre" });
    note = wave === WAVES ? "Last wave!" : `Wave ${wave}`;
    noteT = 1.8;
    h.sound.winner();
  }
  function wound(m: Mob, d: number, c: string) {
    if (m.gone) return;
    m.hp -= d;
    m.flash = 1;
    if (m.hp > 0) return;
    m.gone = true;
    const f = FOES[m.k];
    gold += f[2];
    score += f[2] * 5;
    h.score(score);
    const p = v.at(m.x, 0.9, m.z);
    pops.text(p.x, p.y, `+${f[2]}`, "#ffd23f", 16 + f[3] * 3);
    st.bits.burst(m.x, m.y + 0.3, m.z, [f[4], "#ffffff", c], 10 + f[3] * 10, 3, 0.2 * f[3], 0.7);
    h.sound.pop(m.k === "ogre" ? 1 : 5);
    if (m.k === "ogre") {
      h.coin(3);
      st.shake = 0.2;
    }
  }
  function target(q: Tower, range: number) {
    let best: Mob | null = null;
    for (const m of mobs) if (!m.gone && m.d > 0 && !(q.k === "bomb" && FOES[m.k][5]) && Math.hypot(m.x - q.x, m.z - q.z) < range && (!best || (q.k === "frost" ? m.slow * 9 - m.d * 0.1 < best.slow * 9 - best.d * 0.1 : m.d > best.d))) best = m;
    return best;
  }
  function robot() {
    // Strongest free spot: the one that covers the most road.
    const want: Kind[] = ["bow", "bow", "frost", "bomb", "bow", "bolt", "bomb", "bolt", "frost", "bow", "bolt", "bomb"], k = want[towers.length % want.length], up = towers.filter((q) => q.lv < 3).sort((a, b) => upCost(a) - upCost(b))[0];
    if (towers.length >= 5 && up && (towers.length >= 9 || up.lv < 2)) return void raise(up);
    if (gold < TOWERS[k].cost) return;
    let b: [number, number] | null = null, top = -1;
    for (let z = 0; z < GZ; z++) for (let x = 0; x < GX; x++) {
      if (used.has(key(x, z))) continue;
      let n = 0;
      for (let d = 0; d < total; d += 0.5) {
        const [px, pz] = along(d);
        if (Math.hypot(px - X(x), pz - Z(z)) < TOWERS[k].range) n++;
      }
      n -= towers.filter((q) => q.k === k && Math.hypot(q.x - X(x), q.z - Z(z)) < 2).length * 1.5;
      if (n > top) {
        top = n;
        b = [x, z];
      }
    }
    if (b) place(k, ...b);
  }
  return {
    reset() {
      towers.forEach(strip);
      towers = [];
      build();
      mobs = [];
      flies = [];
      zaps = [];
      queue = [];
      gold = 160 + h.level * 10;
      hp = 10;
      wave = score = t = ended = botT = noteT = shake = 0;
      fast = 1;
      brk = h.auto ? 1.5 : 14;
      rest = 1;
      pickK = "";
      sel = null;
      hover = null;
      pops.list = [];
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      const i = h.input;
      pops.update(dt);
      noteT -= dt;
      shake = Math.max(0, shake - dt * 2);
      if (ended > 0) {
        if ((ended -= dt) <= 0) {
          ended = -1;
          if (hp <= 0) h.over(`The castle fell on wave ${wave}`);
          else h.win(hp >= 9 ? 3 : hp >= 5 ? 2 : 1, `${hp} of 10 hearts left`);
        }
        return;
      }
      if (ended < 0) return;
      if (h.auto) {
        if ((botT -= dt) <= 0) {
          botT = 0.5;
          robot();
        }
        if (brk > 2) brk = 2;
      } else {
        const p = v.pick(i.x, i.y), cx = Math.floor(p.x + GX / 2), cz = Math.floor(p.z + GZ / 2), on = cx >= 0 && cz >= 0 && cx < GX && cz < GZ;
        const ui = hit.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id ?? "";
        hover = on && !ui && (!i.touch || i.down) ? [cx, cz] : null;
        const key4 = ["Digit1", "Digit2", "Digit3", "Digit4"].findIndex((c) => i.hit(c));
        if (key4 >= 0) {
          pickK = pickK === ORDER[key4] ? "" : ORDER[key4];
          sel = null;
        }
        if (i.hit("Escape")) pickK = "";
        if (i.pressed) {
          if (ui) {
            if (ui === "go" && brk > 0) brk = 0;
            else if (ui === "fast") fast = fast === 1 ? 2 : 1;
            else if (ui === "up" && sel) {
              if (!raise(sel)) h.sound.tone(150, 0.1, { type: "square", vol: 0.05 });
            } else if (ui === "sell" && sel) {
              gold += Math.round(sel.spent * 0.7);
              used.delete(key(sel.cx, sel.cz));
              strip(sel);
              towers = towers.filter((q) => q !== sel);
              sel = null;
              h.sound.coin(3);
            } else if (ORDER.includes(ui as Kind)) {
              pickK = pickK === ui ? "" : (ui as Kind);
              sel = null;
              h.sound.pop(4);
            }
          } else {
            const q = towers.find((o) => o.cx === cx && o.cz === cz) ?? null;
            if (q) {
              sel = q === sel ? null : q;
              pickK = "";
              h.sound.pop(3);
            } else if (pickK && on && !i.touch) {
              if (!place(pickK, cx, cz)) h.sound.tone(150, 0.1, { type: "square", vol: 0.05 });
              else if (gold < TOWERS[pickK].cost) pickK = "";
            } else if (!pickK) sel = null;
          }
        }
        // On touch the tower goes down where the finger lifts, so you can slide to the right square first.
        if (i.touch && i.released && pickK && on && !ui) {
          if (place(pickK, cx, cz) && gold < TOWERS[pickK].cost) pickK = "";
        }
        if (i.hit("Space") && brk > 0) brk = 0;
      }
      for (let n = 0; n < (h.auto ? 1 : fast); n++) {
        t += dt;
        rest = Math.max(0, rest - dt);
        if (brk > 0) {
          if ((brk -= dt) <= 0) brk = 0;
        }
        if (brk <= 0 && !queue.length && !mobs.length) {
          if (wave >= WAVES) {
            ended = 1.2;
            h.sound.winner();
            return;
          }
          if (waveT > 0 && wave > 0) {
            // A pause between waves, with a little interest on the gold.
            const bonus = 20 + wave * 5;
            gold += bonus;
            h.toast(`Wave cleared  +${bonus}`);
            waveT = 0;
            brk = h.auto ? 1.5 : 8;
          } else send();
        }
        waveT += queue.length || mobs.length ? dt : 0;
        while (queue.length && waveT >= queue[0].at) {
          const k = queue.shift()!.k, f = FOES[k], m = f[0] * (1 + (h.level - 1) * 0.16) * (1 + (wave - 1) * 0.2);
          mobs.push({ k, d: -0.5, hp: m, max: m, slow: 0, off: rand(-0.2, 0.2), x: -99, z: 0, y: 0, a: 0, flash: 0, t: rand(0, 9), gone: false });
        }
        for (const m of mobs) {
          const f = FOES[m.k];
          m.slow = Math.max(0, m.slow - dt);
          m.flash = Math.max(0, m.flash - dt * 6);
          m.t += dt;
          m.d += f[1] * (m.slow > 0 ? 0.48 : 1) * dt;
          const [x, z, a] = along(m.d);
          m.x = x + Math.cos(a) * m.off;
          m.z = z - Math.sin(a) * m.off;
          let da = a - m.a;
          da = ((((da + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
          m.a += da * ease(9, dt);
          m.y = f[5] ? 1 + Math.sin(m.t * 5) * 0.1 : 0;
          if (m.d >= total - 0.4) {
            m.gone = true;
            hp = Math.max(0, hp - (m.k === "ogre" ? 5 : 1));
            shake = 1;
            st.shake = 0.16;
            st.bits.burst(m.x, 0.6, m.z, ["#ff5a4e", "#ffffff"], 16, 3, 0.22, 0.7);
            h.sound.thud(1);
            if (hp <= 0) {
              ended = 1.1;
              st.shake = 0.5;
              st.bits.burst(GX / 2 + 0.5, 1, m.z, ["#d5dbe8", "#e0443e", "#ffd23f"], 70, 6, 0.4, 1.3);
              h.sound.boom();
              return;
            }
          }
        }
        mobs = mobs.filter((m) => !m.gone);
        for (const q of towers) {
          const s = stat(q), m = target(q, s.range);
          q.cool -= dt;
          q.kick = Math.max(0, q.kick - dt * 5);
          q.born = Math.max(0, q.born - dt * 3);
          if (q.k === "frost" || q.k === "bolt") q.a += dt;
          else if (m) {
            let d = Math.atan2(m.x - q.x, m.z - q.z) - q.a;
            d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
            q.a += d * ease(16, dt);
          }
          if (!m || q.cool > 0) continue;
          q.cool = s.rate;
          q.kick = 1;
          const y = 1 + q.lv * 0.14;
          if (q.k === "bolt") {
            let from: [number, number, number] = [q.x, y + 0.35, q.z], cur: Mob | undefined = m;
            const done: Mob[] = [];
            for (let n2 = 0; n2 < 2 + q.lv && cur; n2++) {
              const c: Mob = cur, b: [number, number, number] = [c.x, c.y + 0.35, c.z];
              zaps.push({ a: from, b, t: 0.2 });
              wound(c, s.dmg * (1 - n2 * 0.18), "#d8b8ff");
              done.push(c);
              from = b;
              cur = mobs.filter((o) => !o.gone && !done.includes(o) && Math.hypot(o.x - c.x, o.z - c.z) < 1.7).sort((a, b2) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b2.x - c.x, b2.z - c.z))[0];
            }
            h.sound.noise(0.12, { f: 3000, vol: 0.12 });
          } else {
            const T = q.k === "bomb" ? 0.55 : Math.hypot(m.x - q.x, m.z - q.z) / (q.k === "bow" ? 10 : 7), [ax, az] = along(m.d + FOES[m.k][1] * (m.slow > 0 ? 0.48 : 1) * T);
            flies.push({ k: q.k, x: q.x, y, z: q.z, sx: q.x, sy: y, sz: q.z, m, tx: ax, tz: az, ty: 0.1, t: 0, T: Math.max(0.05, T), dmg: s.dmg, area: q.k === "bomb" ? 0.85 + q.lv * 0.12 : q.k === "frost" ? 0.5 + q.lv * 0.2 : 0 });
            if (q.k === "bomb") h.sound.thud(0.6);
            else h.sound.tone(q.k === "bow" ? 620 : 1100, 0.04, { type: "triangle", vol: 0.07, to: 300 });
          }
        }
        for (const f of flies) {
          f.t += dt;
          const k = Math.min(1, f.t / f.T);
          if (f.k !== "bomb" && f.m && !f.m.gone) {
            f.tx = f.m.x;
            f.tz = f.m.z;
            f.ty = f.m.y + 0.35;
          }
          f.x = lerp(f.sx, f.tx, k);
          f.z = lerp(f.sz, f.tz, k);
          f.y = lerp(f.sy, f.ty, k) + Math.sin(k * Math.PI) * (f.k === "bomb" ? 1.3 : 0.16);
          if (k < 1) continue;
          if (f.k === "bow") {
            if (f.m) wound(f.m, f.dmg, "#ffffff");
          } else {
            for (const m of mobs) if (!m.gone && (f.k === "frost" || !FOES[m.k][5]) && Math.hypot(m.x - f.tx, m.z - f.tz) < f.area) {
              if (f.k === "frost") m.slow = 1.8;
              wound(m, f.dmg, f.k === "frost" ? "#8adfff" : "#ffb02e");
            }
            st.bits.burst(f.tx, f.ty + 0.1, f.tz, f.k === "frost" ? ["#c9f2ff", "#8adfff"] : ["#ffffff", "#ffb02e", "#ff5a2e", "#5a5048"], f.k === "frost" ? 8 : 20, 3.2, 0.2, 0.5);
            if (f.k === "bomb") h.sound.noise(0.18, { f: 300, vol: 0.25 });
          }
        }
        flies = flies.filter((f) => f.t < f.T);
        mobs = mobs.filter((m) => !m.gone);
        zaps.forEach((z) => (z.t -= dt));
        zaps = zaps.filter((z) => z.t > 0);
      }
    },
    draw(dt) {
      (Object.keys(packs) as Foe[]).forEach((k) => packs[k].start());
      for (const m of mobs) {
        const f = FOES[m.k], s = f[3], hop = m.k === "slime" ? Math.abs(Math.sin(m.t * 5)) : m.k === "bat" ? 0 : Math.abs(Math.sin(m.t * (m.k === "runner" ? 12 : 6))) * 0.5, sq = m.k === "slime" ? 1 + (0.5 - hop) * 0.24 : 1;
        packs[m.k].put(m.x, m.y + hop * 0.13 * s, m.z, m.a, s * sq, s * (2 - sq), s * sq, m.flash > 0.6 ? "#ffffff" : m.slow > 0 ? "#7fc8ff" : f[4], 0, m.k === "bat" ? Math.sin(m.t * 14) * 0.25 : Math.sin(m.t * 6) * 0.06);
      }
      (Object.keys(packs) as Foe[]).forEach((k) => packs[k].done());
      for (const q of towers) {
        const s = 1 - q.born * q.born * 0.9 + Math.sin(q.born * Math.PI) * 0.25;
        q.g.scale.set(1 + (1 - s) * 0.3, Math.max(0.05, s), 1 + (1 - s) * 0.3);
        q.top.rotation.y = q.a;
        const b = q.k === "bomb" ? q.kick * 0.1 : 0;
        q.top.position.set(-Math.sin(q.a) * b, q.k === "frost" ? Math.sin(t * 2.5 + q.x) * 0.05 + q.kick * 0.08 : 0, -Math.cos(q.a) * b);
      }
      arrows.start();
      shells.start();
      shards.start();
      for (const f of flies) {
        const a = Math.atan2(f.tx - f.sx, f.tz - f.sz);
        if (f.k === "bow") arrows.put(f.x, f.y, f.z, a, 1, 1, 1, undefined, 0.2);
        else if (f.k === "bomb") shells.put(f.x, f.y, f.z, 0, 1, 1, 1, "#2a2e40");
        else shards.put(f.x, f.y, f.z, t * 9);
      }
      arrows.done();
      shells.done();
      shards.done();
      bolts.start();
      for (const z of zaps) {
        let p = z.a;
        for (let i = 1; i <= 5; i++) {
          const k = i / 5, j = i < 5 ? 0.13 : 0, q: [number, number, number] = [lerp(z.a[0], z.b[0], k) + rand(-j, j), lerp(z.a[1], z.b[1], k) + rand(-j, j), lerp(z.a[2], z.b[2], k) + rand(-j, j)], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.hypot(dx, dy, dz);
          bolts.put((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.atan2(dx, dz), 1, 1, l, "#e0c8ff", -Math.asin(clamp(dy / l, -1, 1)));
          p = q;
        }
      }
      bolts.done();
      const show = sel ? { x: sel.x, z: sel.z, r: stat(sel).range, ok: true } : pickK && hover ? { x: X(hover[0]), z: Z(hover[1]), r: TOWERS[pickK].range, ok: !used.has(key(...hover)) && gold >= TOWERS[pickK].cost } : null;
      spot.visible = reach.visible = edge.visible = !!show && !h.clean;
      if (show) {
        const c = show.ok ? "#ffffff" : "#ff4a3e";
        spot.position.set(show.x, 0.03, show.z);
        reach.position.set(show.x, 0.05, show.z);
        edge.position.set(show.x, 0.06, show.z);
        reach.scale.setScalar(show.r);
        edge.scale.setScalar(show.r);
        for (const m of [spot, reach, edge]) (m.material as THREE.MeshBasicMaterial).color.set(c);
      }
      if (castle) castle.position.y = -0.1 + Math.sin(shake * 30) * shake * 0.05;
      v.draw(dt, () => {
        const g = v.ov.g;
        for (const m of mobs) if (m.hp < m.max && m.d > 0) {
          const p = v.at(m.x, m.y + 0.95 * FOES[m.k][3], m.z), w = 18 + FOES[m.k][3] * 10;
          rr(g, p.x - w / 2, p.y - 3, w, 6, 3);
          g.fillStyle = "rgba(20,16,40,.65)";
          g.fill();
          rr(g, p.x - w / 2 + 1, p.y - 2, Math.max(3, (w - 2) * clamp(m.hp / m.max, 0, 1)), 4, 2);
          g.fillStyle = m.hp / m.max > 0.5 ? "#5fe08a" : m.hp / m.max > 0.25 ? "#ffc42e" : "#ff5a4e";
          g.fill();
        }
        pops.draw(g);
        hit = [];
        if (h.clean || h.phase === "ready") return;
        if (noteT > 0) {
          g.globalAlpha = Math.min(1, noteT * 2);
          label(g, note, h.w / 2, h.h * 0.34, 50, wave === WAVES ? "#ff8a5a" : "#ffffff");
          g.globalAlpha = 1;
        }
        const chip = (x: number, w: number, s: string, c: string, icon: string) => {
          rr(g, x, 56, w, 32, 16);
          g.fillStyle = INK;
          g.fill();
          disc(g, x + 17, 72, 9.5, c);
          label(g, icon, x + 17, 73, 12, "#ffffff", "");
          label(g, s, x + 32, 73, 17, "#ffffff", "", "left");
        };
        chip(10, 86, String(gold), "#e0a010", "$");
        chip(102, 70, String(hp), "#ff4a5e", "♥");
        chip(178, 92, `${Math.max(1, wave)} of ${WAVES}`, "#5a7bff", "≈");
        if (h.phase !== "play" || h.auto) return;
        const tall = h.h > h.w, bw = Math.min(112, (h.w - 50) / 4), bh = tall ? 92 : Math.min(74, h.h * 0.17), y = h.h - bh - 8, x0 = (h.w - bw * 4 - 24) / 2;
        const button = (id: string, x: number, yy: number, w: number, hh: number, c: string, a: string, b: string, on = false, dim = false) => {
          hit.push({ id, x, y: yy, w, h: hh });
          rr(g, x, yy + 4, w, hh, 13);
          g.fillStyle = "rgba(10,8,26,.5)";
          g.fill();
          rr(g, x, yy, w, hh, 13);
          g.fillStyle = dim ? "#555d78" : c;
          g.fill();
          if (on) {
            g.lineWidth = 4;
            g.strokeStyle = "#ffffff";
            g.stroke();
          }
          label(g, a, x + w / 2, yy + hh * (b ? 0.34 : 0.53), Math.min(18, w / (a.length * 0.56)), "#ffffff", "");
          if (b) label(g, b, x + w / 2, yy + hh * 0.72, Math.min(17, w / (b.length * 0.5)), dim ? "#c9cfe2" : "#ffe9a0", "");
        };
        if (sel) {
          const c = upCost(sel), s = TOWERS[sel.k], w = Math.min(150, (h.w - 40) / 2);
          label(g, `${s.name}  level ${sel.lv}`, h.w / 2, y - 14, 18, "#ffffff");
          button("up", h.w / 2 - w - 5, y, w, bh, "#22a36a", sel.lv < 3 ? "Upgrade" : "Top level", sel.lv < 3 ? `$${c}` : "", false, sel.lv >= 3 || gold < c);
          button("sell", h.w / 2 + 5, y, w, bh, "#d0583e", "Sell", `$${Math.round(sel.spent * 0.7)}`);
        } else {
          ORDER.forEach((k, n) => button(k, x0 + n * (bw + 8), y, bw, bh, TOWERS[k].color, TOWERS[k].name, `$${TOWERS[k].cost}`, pickK === k, gold < TOWERS[k].cost));
          if (pickK) label(g, `${TOWERS[pickK].note}. ${h.input.touch ? "Touch a green square" : "Click a square to build"}`, h.w / 2, y - 14, Math.min(17, h.w / 28), "#ffffff");
        }
        button("fast", h.w - 62, 56, 52, 32, fast > 1 ? "#ff8a2e" : "#3f4766", fast > 1 ? "x2" : "x1", "");
        if (brk > 0 && ended === 0) button("go", h.w - 178, 56, 108, 32, "#22a36a", `Start  ${Math.ceil(brk)}`, "");
      });
    },
    poster() {
      h.level = 3;
      this.reset();
      gold = 9999;
      for (const [k, x, z, l] of [["bolt", 5, 2, 3], ["bow", 4, 3, 2], ["bomb", 7, 2, 3], ["frost", 8, 3, 2], ["bow", 9, 2, 3], ["bomb", 5, 5, 2], ["frost", 7, 6, 3]] as [Kind, number, number, number][]) {
        if (place(k, x, z)) for (let n = 1; n < l; n++) raise(towers[towers.length - 1]);
      }
      towers.forEach((q, i) => Object.assign(q, { born: 0, a: i * 1.3 }));
      for (const [k, d] of [["slime", 11], ["slime", 11.9], ["knight", 12.9], ["bat", 13.6], ["ogre", 15.4], ["runner", 17.6], ["slime", 18.6], ["slime", 21], ["knight", 22]] as [Foe, number][]) {
        const [x, z, a] = along(d);
        mobs.push({ k, d, hp: 1, max: 1, slow: 0, off: 0, x, z, y: FOES[k][5] ? 1 : 0, a: a * 0.4, flash: 0, t: d, gone: false });
      }
      const o = mobs[4];
      zaps = [{ a: [towers[0].x, 1.8, towers[0].z], b: [o.x, 0.9, o.z], t: 1 }];
      noteT = 0;
      pops.list = [];
      st.bits.update(9);
      v.fit([[-3.2, 0, 1.6], [3.4, 0, 1.6], [-3.2, 0, -2.8], [3.4, 0, -2.8]], [-0.25, 0.8, 1], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      // On a tall screen you stand behind the castle and look up the road.
      const tall = hh > w, A = GX / 2 + 0.1, B = GZ / 2;
      v.fit([[-A, 0, -B], [A + 1, 0, -B], [-A, 0, B], [A + 1, 0, B]], tall ? [1, 2.2, 0] : [0, 1.5, 1], { top: 94, bottom: tall ? 130 : 88, side: 4 });
    },
    destroy() {
      towers.forEach(strip);
      v.destroy();
    },
  };
}
