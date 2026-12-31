import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2, WheelJoint, World, type Body, type Contact, type Fixture } from "planck";
import { Kid, Stage, THREE, bake, ball, box, cyl, mat, mesh, palmGeo, pineGeo, rock, soft, treeGeo } from "../kit/three";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 140, root: 38, mood: "minor", chords: [0, 5, 3, 4], lead: [0, 0, 2, -1, 4, 2, 0, -1, 5, 4, 2, 4, 0, -1, 2, -1], beat: "break" };
export const LEVELS = 15;
/** Fastest the back wheel is driven, in radians a second. */
const TOP = 27;

const BIKES: Record<string, [string, string]> = { ember: ["#ff5a36", "#ffd23f"], volt: ["#2f6df6", "#d4ff3a"], jade: ["#12b886", "#ffffff"], gold: ["#ffc21a", "#23212e"] };
const THEMES = [
  { sky: ["#4aa8f0", "#ffe9c8"], top: "#ffc877", lip: "#f0a24c", dirt: "#d2703e", dark: "#8f3f2c", hill: ["#e08a55", "#c96f4a", "#f0b27a"], plant: 1 },
  { sky: ["#3fb0ea", "#dcf7ff"], top: "#7ddb4c", lip: "#4fb532", dirt: "#a9693a", dark: "#6e4326", hill: ["#6cc27a", "#53a86b", "#93d68a"], plant: 0 },
  { sky: ["#2a2466", "#ff8fb0"], top: "#7a6cff", lip: "#4ef0d0", dirt: "#43347c", dark: "#251c4d", hill: ["#4a3b90", "#5d469f", "#3a2f78"], plant: 2 },
];
/**
 * f flat(w) · u/d slope(w,h) · h hill(w,h) · r ramp(w,h) · g gap(w,landing) · l loop(radius) · b bridge(planks) · c crates(n)
 * s saw(height,swing) · o hammer · k spikes(w) · t dynamite · p booster · m moving platform over a gap(w) · v checkpoint
 */
const MAPS = [
  "f16 h12,1.5 f8 r5,1.4 g5 f14 h10,2 f4 h10,2.2 f8 v r5,1.8 g7 f16 c3 f8 h12,2.4 f6 r5,1.7 g7 f18",
  "f16 r4,1.2 k4 f14 d9,2.5 f8 r5,1.6 g7 v f12 c3 f6 h12,2.4 f14 r4,1.3 k5 f12 u8,2 f8 r5,1.8 g8 f18",
  "f12 p f3 l3.1 f14 v r5,1.7 g7 f12 u9,2.6 f8 r4,1.2 k5 f14 v p f3 l3.1 f14 h12,2.4 f12 r5,1.8 g8 f18",
  "f14 b8 f8 r5,1.8 g8 f14 v f8 s0.2,1.4 f12 h12,2.4 f14 t f12 r5,1.9 g8 f14 v b10 f10 s0.2,1.4 f12 r5,1.8 k6 f18",
  "f14 r5,1.9 g9,-1 f14 r4,1.4 t2 f14 v p f3 l3.3 f14 s0.2,1.5 f12 d10,3 f12 r5,1.7 g9 f14 v f6 s0.2,1.5 f14 h12,2.5 f18",
  "f14 u10,3.5 f10 m9 f14 v r5,1.8 k7 f16 o f12 b10 f10 r5,1.9 g9 f14 v m9 f16 o f14 r5,1.9 g9 f18",
  "f14 c4 f8 r5,1.9 g9 f16 o f12 v h9,2.2 f4 h9,2.6 f14 r5,1.7 k7 f14 p f3 l3.5 f14 v s0.2,1.5 f14 r5,1.9 g9 f18",
  "f12 p f4 r7,3 g16,-1 f18 v f6 s0.2,1.6 f14 o v f12 m10 f14 v r5,1.8 t3 f16 p f3 l3.3 f14 r5,2 g9 f18",
  "f14 d12,4 f12 r6,2 g9,1 f14 v p f3 l3 f10 b10 f12 s0.2,1.6 v f14 s0.2,1.6 f12 v r5,2 k8 f16 o f12 m9 f18",
  "f14 m9 f10 m9 f12 v r5,1.8 g7,1.4 f10 r5,1.8 g7,1.4 f16 o f12 d14,5 v f12 r5,2 g9 f14 p f3 l3.4 f14 t f18",
  "f12 p f3 l3.2 f6 p f2 l3.6 f14 v t f14 r5,1.9 k8 f14 h10,2.6 f14 s0.2,1.6 f12 v r5,2 g10 f16 o v f12 m10 f18",
  "f14 u12,4 f6 b9 f6 b9 f8 v r5,1.6 g8,-2 f16 o f14 o f12 v p f3 r7,3 g16,-1 f18 s0.2,1.6 f14 p f3 l3.5 f18",
  "f14 r4,1.5 k6 f16 r4,1.5 k6 f16 r4,1.5 k7 f14 v p f3 l3.4 f12 m10 f14 s0.2,1.7 f12 v r6,2.2 g10 f16 o v f14 m9 f18",
  "f14 h8,2 f4 h8,2.4 f12 r4,1.4 t2 f14 v m9 f16 o v f14 s0.2,1.7 f12 v d12,4 f12 r6,2 g9,1 f14 p f3 l3.6 f14 r5,2 k8 f18",
  "f14 r5,2 g9 f16 o f14 s0.2,1.7 f12 v p f3 l3.4 f12 b10 f8 m10 f14 v r5,1.8 t3 f14 d14,5 f6 p f4 r7,3 g16,-1 f16 v o f14 s0.2,1.7 f10 p f3 l3.2 f18",
];

interface Prop { b: Body; m: THREE.Object3D }
interface Haz { k: "saw" | "hammer" | "tnt" | "spike"; x: number; y: number; a: number; m: THREE.Object3D; w: number; hit: boolean; blades?: THREE.Object3D }
interface Loop { x: number; y: number; r: number; on: number }
interface Plat { b: Body; m: THREE.Object3D; x: number; y: number; a: number; w: number; px: number }

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#4aa8f0", "#ffe9c8"], fog: [38, 120], fov: 36, sun: { dir: [-8, 16, 13], area: 17, power: 2.7 }, ambient: { sky: "#f4f7ff", ground: "#c9956f", power: 1.9 } });
  const ui = new Overlay(h), S = st.scene;
  let world: World, base: Body, scene = new THREE.Group(), strips: [number, number][][] = [], props: Prop[] = [], haz: Haz[] = [], loops: Loop[] = [], plats: Plat[] = [], pads: { x: number; y: number; cd: number }[] = [], flags: { x: number; y: number; on: boolean; cloth: THREE.Object3D }[] = [], coins: { x: number; y: number; got: boolean }[] = [];
  let bike!: Body, riding = false, wheels: Body[] = [], joints: WheelJoint[] = [], builtKey = "", end = 0, span = 1;
  let t = 0, clock = 0, acc = 0, crash = 0, done = 0, touchW = [0, 0], flips = 0, spin = 0, lastA = 0, start = { x: 0, y: 0 }, fatal = "", over = false, camX = 0, camY = 0, camZ = 15, big = "", bigT = 0, bigC = "#fff", got = 0, tries = 0, stuck = 0, bonus = 0, mood = 1, gasV = 0, leanV = 0, air = 0;
  const coinM = new THREE.InstancedMesh(cyl(0.32, 0.32, 0.09, 20, "#ffd23f", [0, 0, 0], [Math.PI / 2, 0, 0]), mat.gloss, 80), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler(), look = new THREE.Vector3();
  coinM.frustumCulled = false;
  S.add(coinM);
  const theme = () => THEMES[Math.floor(((h.level - 1) % LEVELS) / 5)], live = () => h.phase === "play";

  /* bike and rider */
  const rig = new THREE.Group(), rider = new THREE.Group(), wheelM = [new THREE.Group(), new THREE.Group()], forks = [mesh(cyl(0.05, 0.05, 1, 8, "#c9d0dc"), mat.gloss), mesh(cyl(0.055, 0.055, 1, 8, "#3a3d4a"), mat.gloss)];
  let skin = "", kid = new Kid({ skin: "#c98a5e", hair: "#23212e", top: "#ffffff", trim: "#ffffff", legs: "#ffffff", shoes: "#ffffff" });
  S.add(rig, rider, ...wheelM, ...forks);
  for (const w of wheelM) {
    const P = [new THREE.TorusGeometry(0.36, 0.115, 10, 28)].map((g) => {
      const n = g.toNonIndexed(), a = new Float32Array(n.attributes.position.count * 3), k = new THREE.Color("#23212e");
      for (let i = 0; i < a.length; i += 3) k.toArray(a, i);
      n.setAttribute("color", new THREE.BufferAttribute(a, 3));
      n.deleteAttribute("uv");
      return n as THREE.BufferGeometry;
    });
    for (let i = 0; i < 18; i++) {
      const g = box(0.09, 0.07, 0.24, "#15141d", [0.46, 0, 0]);
      g.rotateZ((i / 18) * TAU);
      P.push(g);
    }
    for (let i = 0; i < 6; i++) {
      const g = box(0.6, 0.03, 0.03, "#e6ebf5");
      g.rotateZ((i / 6) * Math.PI);
      P.push(g);
    }
    P.push(cyl(0.09, 0.09, 0.2, 14, "#c9d0dc", [0, 0, 0], [Math.PI / 2, 0, 0]));
    w.add(mesh(bake(P), mat.gloss));
  }
  function dress() {
    if (skin === h.skin) return;
    skin = h.skin;
    const [a, b] = BIKES[h.skin] ?? BIKES.ember;
    rig.clear();
    rig.add(mesh(bake([
      soft(0.95, 0.2, 0.26, 0.07, "#3a3d4a", [0, 0.02, 0]), cyl(0.2, 0.2, 0.3, 16, "#8f98a8", [0.05, -0.08, 0], [Math.PI / 2, 0, 0]), soft(0.34, 0.34, 0.24, 0.05, "#5b6270", [0.1, 0.08, 0]),
      soft(0.62, 0.3, 0.32, 0.12, a, [0.24, 0.38, 0], [0, 0, 0.16]), soft(0.86, 0.12, 0.28, 0.05, "#23212e", [-0.36, 0.42, 0], [0, 0, -0.08]), soft(0.56, 0.12, 0.26, 0.05, a, [-0.84, 0.5, 0], [0, 0, -0.32]),
      soft(0.5, 0.26, 0.06, 0.03, b, [0.26, 0.38, 0.165], [0, 0, 0.16]), soft(0.42, 0.24, 0.3, 0.06, a, [0.62, 0.52, 0], [0, 0, -0.4]), soft(0.62, 0.05, 0.22, 0.02, a, [0.86, 0.12, 0], [0, 0, -0.25]),
      cyl(0.045, 0.045, 0.8, 8, "#c9d0dc", [0.6, 0.76, 0], [Math.PI / 2, 0, 0]), cyl(0.06, 0.06, 0.18, 10, "#23212e", [0.6, 0.76, 0.36], [Math.PI / 2, 0, 0]), cyl(0.06, 0.06, 0.18, 10, "#23212e", [0.6, 0.76, -0.36], [Math.PI / 2, 0, 0]),
      ball(0.11, "#fffbe0", [0.82, 0.55, 0]), cyl(0.06, 0.09, 0.8, 10, "#c9d0dc", [-0.66, 0.2, 0.17], [0, 0, Math.PI / 2 - 0.25]), soft(0.05, 0.22, 0.24, 0.02, "#ffffff", [-0.62, 0.36, 0]),
    ]), mat.gloss));
    rider.clear();
    kid = new Kid({ skin: "#c98a5e", hair: "#23212e", top: a, trim: b, legs: "#f4f6fc", shoes: "#23212e" });
    kid.head.add(mesh(bake([ball(0.335, a, [0, 0.21, 0.02]), soft(0.5, 0.18, 0.2, 0.07, "#1a2436", [0, 0.17, -0.25]), soft(0.44, 0.07, 0.34, 0.03, b, [0, 0.37, -0.33], [-0.15, 0, 0]), box(0.09, 0.05, 0.6, b, [0, 0.53, 0.05])]), mat.gloss));
    kid.root.scale.setScalar(0.66);
    rider.add(kid.root);
  }

  /* level building */
  function build(n: number) {
    S.remove(scene);
    scene = new THREE.Group();
    S.add(scene);
    world = new World({ gravity: new Vec2(0, -14) });
    riding = false;
    base = world.createBody();
    strips = [];
    props = [];
    haz = [];
    loops = [];
    plats = [];
    pads = [];
    flags = [];
    coins = [];
    const th = theme(), rnd = seeded(n * 13 + 5), deco: THREE.BufferGeometry[] = [];
    st.setSky(th.sky[0], th.sky[1]);
    let x = -4, y = 0, line: [number, number][] = [[-18, 0], [-4, 0]], ramp = 0;
    const to = (a: number, b: number) => {
      x = a;
      y = b;
      line.push([x, y]);
    };
    const coin = (cx: number, cy: number) => coins.push({ x: cx, y: cy, got: false });
    const close = (first = false) => {
      strips.push(line);
      const c = [new Vec2(line[0][0], line[0][1] + (first ? 8 : -22)), ...line.map(([a, b]) => new Vec2(a, b)), new Vec2(x, y - 22)];
      base.createFixture({ shape: new Chain(c), friction: 0.9 });
    };
    const lethal = (cx: number, cy: number, w: number, hh: number, tag: Haz) => base.createFixture({ shape: new Box(w, hh, new Vec2(cx, cy), 0), isSensor: true, userData: tag });
    const add = (g: THREE.BufferGeometry[], cx: number, cy: number) => {
      const m = mesh(bake(g), mat.gloss, true, true);
      m.position.set(cx, cy, 0);
      scene.add(m);
      return m;
    };
    for (const tok of MAPS[(n - 1) % MAPS.length].split(" ")) {
      const k = tok[0], [a = 0, b = 0] = tok.slice(1).split(",").filter(Boolean).map(Number), sx = x, sy = y;
      if (k === "f") {
        to(x + a, y);
        if (a >= 7 && sx > 4) for (let i = 0; i < 3; i++) coin(sx + a / 2 - 1.1 + i * 1.1, y + 1);
      } else if (k === "u" || k === "d") for (let i = 1; i <= 16; i++) to(sx + (a * i) / 16, sy + ((k === "u" ? 1 : -1) * b * (1 - Math.cos((i / 16) * Math.PI))) / 2);
      else if (k === "h") {
        for (let i = 1; i <= 20; i++) to(sx + (a * i) / 20, sy + (b * (1 - Math.cos((i / 20) * TAU))) / 2);
        for (let i = -1; i < 2; i++) coin(sx + a / 2 + i * 1.1, sy + b + 1.7 - Math.abs(i) * 0.3);
      } else if (k === "r") {
        ramp = y;
        for (let i = 1; i <= 10; i++) to(sx + (a * i) / 10, sy + b * (i / 10) ** 1.7);
      } else if (k === "g" || k === "m") {
        const topY = y;
        close(!strips.length);
        if (k === "g") {
          for (let i = 0; i < 4; i++) coin(x + a * ((i + 0.8) / 4.4), topY + 1.3 + Math.sin(((i + 0.8) / 4.4) * Math.PI) * 1.5 - Math.max(0, -b) * ((i + 0.8) / 4.4));
          x += a;
          y = ramp + b;
        } else {
          // A platform that glides back and forth over the drop.
          const w = 4.6, p = world.createBody({ type: "kinematic", position: new Vec2(x + a / 2, y - 0.23) });
          p.createFixture({ shape: new Box(w / 2, 0.2), friction: 1 });
          plats.push({ b: p, m: add([soft(w, 0.4, 2.4, 0.1, "#ffd23f"), ...[-1.8, -0.9, 0, 0.9, 1.8].map((q) => box(0.36, 0.41, 2.42, "#23212e", [q, 0, 0], [0, 0, 0.0])), cyl(0.3, 0.12, 0.5, 12, "#7ce7ff", [0, -0.42, 0])], x + a / 2, y - 0.23), x: x + a / 2, y: y - 0.2, a: a / 2 - w / 2 + 0.35, w: 0.8, px: x + a / 2 });
          coin(x + a / 2, y + 1.5);
          x += a;
        }
        line = [[x, y]];
      } else if (k === "b") {
        close(!strips.length);
        const pn = a, pw = 1.05;
        let prev: Body = base;
        for (let i = 0; i < pn; i++) {
          const p = world.createBody({ type: "dynamic", position: new Vec2(x + pw * (i + 0.5), y - 0.13), angularDamping: 0.8 });
          p.createFixture({ shape: new Box(pw / 2 + 0.03, 0.12), density: 2.4, friction: 0.9 });
          world.createJoint(new RevoluteJoint({}, prev, p, new Vec2(x + pw * i, y - 0.13)));
          props.push({ b: p, m: add([soft(pw - 0.08, 0.2, 2.6, 0.05, i % 2 ? "#c98a4a" : "#b9793f"), ...[-1.25, 1.25].map((z) => cyl(0.05, 0.05, 0.75, 6, "#7a4a2b", [0, 0.4, z]))], 0, 0) });
          prev = p;
        }
        world.createJoint(new RevoluteJoint({}, prev, base, new Vec2(x + pw * pn, y - 0.13)));
        x += pw * pn;
        line = [[x, y]];
      } else if (k === "l") {
        to(x + a * 2, y);
        const cx = sx + a, cy = sy + a + 0.02, N = 22, half = (s: number) => Array.from({ length: N + 1 }, (_, i) => new Vec2(cx + Math.sin((i / N) * Math.PI) * a * s, cy - Math.cos((i / N) * Math.PI) * a));
        const lp: Loop = { x: cx, y: cy, r: a, on: 1 };
        loops.push(lp);
        // Two halves: the one you are about to climb is solid, the other is open.
        base.createFixture({ shape: new Chain(half(1)), friction: 0.95, userData: { lp, s: 1 } });
        base.createFixture({ shape: new Chain(half(-1)), friction: 0.95, userData: { lp, s: -1 } });
        const P: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 40; i++) {
          const u = ((i + 0.5) / 40) * TAU, z = Math.sin(u) >= 0 ? -0.55 : 0.55, blend = clamp(Math.cos(u) * 4, -1, 1) > 0 ? 0 : z * clamp(-Math.cos(u) * 2.4, 0, 0);
          P.push(box((a + 0.12) * (TAU / 40) * 1.05, 0.2, 2.1, i % 4 < 2 ? "#ff4f7b" : "#ffffff", [Math.sin(u) * (a + 0.12), -Math.cos(u) * (a + 0.12), blend], [0, 0, u]));
        }
        for (const e of [-1, 1]) P.push(cyl(0.11, 0.14, a + 2.2, 8, "#8f98a8", [e * (a + 0.45), -a / 2 + 0.9, -1.3], [0, 0, e * 0.06]));
        add(P, cx, cy);
        for (let i = 0; i < 5; i++) coin(cx + Math.sin(((i + 1) / 6) * TAU) * (a - 0.95), cy - Math.cos(((i + 1) / 6) * TAU) * (a - 0.95));
      } else if (k === "c") {
        to(x + 5, y);
        for (let i = 0; i < a; i++) {
          const c = world.createBody({ type: "dynamic", position: new Vec2(sx + 2.4 + (i % 2) * 0.95 + (i > 1 ? 0.2 : 0), sy + 0.45 + Math.floor(i / 2) * 0.92) });
          c.createFixture({ shape: new Box(0.44, 0.44), density: 0.12, friction: 0.5 });
          props.push({ b: c, m: add([soft(0.88, 0.88, 0.88, 0.05, "#d99a52"), ...[-0.36, 0.36].flatMap((q) => [box(0.9, 0.13, 0.92, "#a8692f", [0, q, 0]), box(0.13, 0.9, 0.92, "#a8692f", [q, 0, 0])])], 0, 0) });
        }
      } else if (k === "s") {
        to(x + 4, y);
        const B: THREE.BufferGeometry[] = [cyl(0.72, 0.72, 0.1, 28, "#d5dbe6", [0, 0, 0], [Math.PI / 2, 0, 0]), cyl(0.3, 0.3, 0.16, 18, "#ff4f5e", [0, 0, 0], [Math.PI / 2, 0, 0])];
        for (let i = 0; i < 14; i++) {
          const q = cyl(0.001, 0.17, 0.26, 3, "#eef2f8", [0.08, 0.8, 0], [0, 0, -0.5]);
          q.rotateZ((i / 14) * TAU);
          B.push(q);
        }
        const m = add(B, sx + 2, sy);
        // The blade rises out of a slot on a timer.
        deco.push(soft(2, 0.14, 1.5, 0.04, "#23212e", [sx + 2, sy + 0.03, 0]), box(1.7, 0.16, 0.24, "#ff4f5e", [sx + 2, sy + 0.05, 0]));
        haz.push({ k: "saw", x: sx + 2, y: sy, a: b, m, w: 1.75 + rnd() * 0.25, hit: false });
      } else if (k === "o") {
        to(x + 5, y);
        const L = 3.6, m = new THREE.Group();
        m.add(mesh(bake([cyl(0.07, 0.07, L, 8, "#8f98a8", [0, -L / 2, 0]), cyl(0.62, 0.62, 1.5, 22, "#5b6270", [0, -L, 0], [0, 0, Math.PI / 2]), cyl(0.66, 0.66, 0.2, 22, "#ffd23f", [-0.62, -L, 0], [0, 0, Math.PI / 2]), cyl(0.66, 0.66, 0.2, 22, "#ffd23f", [0.62, -L, 0], [0, 0, Math.PI / 2]), ball(0.2, "#ff4f5e")]), mat.gloss));
        m.position.set(sx + 2.5, sy + 4.7, 0);
        scene.add(m);
        for (const e of [-1, 1]) deco.push(cyl(0.12, 0.16, 5.2, 8, "#7a4a2b", [sx + 2.5 + e * 1.3, sy + 2.3, -1.7], [0, 0, e * 0.24]));
        deco.push(box(0.3, 0.3, 2.2, "#7a4a2b", [sx + 2.5, sy + 4.75, -0.9]));
        haz.push({ k: "hammer", x: sx + 2.5, y: sy + 4.7, a: L, m, w: 1.45, hit: false });
      } else if (k === "k") {
        y = ramp;
        line.push([x + 0.02, y]);
        const x1 = x;
        to(x + a, y);
        const P: THREE.BufferGeometry[] = [box(a - 0.3, 0.12, 2.6, "#5b6270", [0, 0.03, 0])];
        for (let i = 0; i < Math.floor(a / 0.5); i++) for (const z of [-0.8, 0, 0.8]) P.push(cyl(0.001, 0.19, 0.75, 7, "#eef2f8", [-a / 2 + 0.4 + i * 0.5, 0.45, z]));
        const m = add(P, x1 + a / 2, y), z: Haz = { k: "spike", x: x1 + a / 2, y, a: 0, m, w: 0, hit: false };
        haz.push(z);
        lethal(x1 + a / 2, y + 0.25, a / 2 - 0.35, 0.25, z);
        for (let i = 0; i < 3; i++) coin(x1 + a * ((i + 1) / 4), y + 3);
      } else if (k === "t") {
        const q = Math.max(1, a);
        if (ramp !== y && line.length > 1 && line[line.length - 1][1] > line[line.length - 2][1]) {
          y = ramp;
          line.push([x + 0.02, y]);
        }
        const x1 = x + (a ? 1.4 : 3.2), len = q * 0.95 + (a ? 3 : 7);
        // On the flat, a lone crate comes with its own little ramp.
        if (!a) {
          for (let i = 1; i <= 8; i++) to(sx + (2.6 * i) / 8, y + (i ? 1.05 * ((i / 8) ** 1.7 - ((i - 1) / 8) ** 1.7) : 0));
          y -= 1.05;
          line.push([x + 0.02, y]);
        }
        for (let i = 0; i < q; i++) {
          const m = add([soft(0.86, 0.86, 0.86, 0.05, "#ff4f5e"), box(0.88, 0.3, 0.88, "#fff4df"), ...[-0.2, 0, 0.2].map((e) => cyl(0.08, 0.08, 0.3, 10, "#c0392b", [e, 0.55, 0])), cyl(0.02, 0.02, 0.25, 5, "#23212e", [0.05, 0.78, 0]), ball(0.06, "#ffd23f", [0.05, 0.92, 0])], x1 + i * 0.95, y + 0.45), z: Haz = { k: "tnt", x: x1 + i * 0.95, y: y + 0.45, a: 0, m, w: 0, hit: false };
          haz.push(z);
          lethal(z.x, z.y, 0.38, 0.4, z);
        }
        to(sx + len, y);
      } else if (k === "p") {
        to(x + 4, y);
        pads.push({ x: sx + 2, y: sy, cd: 0 });
        deco.push(soft(2.6, 0.08, 2, 0.03, "#23212e", [sx + 2, sy + 0.03, 0]));
        for (let i = 0; i < 3; i++) for (const e of [-1, 1]) deco.push(box(0.7, 0.05, 0.2, "#4ef0d0", [sx + 1.3 + i * 0.7, sy + 0.07, e * 0.33], [0, e * 0.8, 0]));
      } else if (k === "v") {
        to(x + 5, y);
        const cloth = mesh(soft(1, 0.62, 0.05, 0.02, "#ffffff", [0.55, 0, 0]), new THREE.MeshStandardMaterial({ color: "#c9d0dc", roughness: 0.7 }));
        cloth.position.set(sx + 2, sy + 2.35, -1.6);
        scene.add(cloth);
        deco.push(cyl(0.06, 0.06, 2.8, 8, "#ffffff", [sx + 2, sy + 1.4, -1.6]), ball(0.12, "#ffd23f", [sx + 2, sy + 2.85, -1.6]), cyl(0.3, 0.36, 0.16, 14, "#5b6270", [sx + 2, sy + 0.08, -1.6]));
        flags.push({ x: sx + 2, y: sy, on: false, cloth });
      }
    }
    end = x - 9;
    span = end;
    to(x + 30, y);
    close(!strips.length);
    /* ground made solid */
    const pos: number[] = [], col: number[] = [], c1 = new THREE.Color(), ZF = 2.1, ZB = -3.4;
    const quad = (a: number[], b: number[], c: number[], d: number[], q: string, sh = 1, sh2 = sh) => {
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (const s of [sh, sh, sh2, sh, sh2, sh2]) {
        c1.set(q).multiplyScalar(s);
        col.push(c1.r, c1.g, c1.b);
      }
    };
    for (const l of strips) {
      for (let i = 1; i < l.length; i++) {
        const [ax, ay] = l[i - 1], [bx, by] = l[i];
        if (Math.abs(bx - ax) < 0.05) {
          quad([ax, Math.max(ay, by), ZB], [ax, Math.max(ay, by), ZF], [ax, Math.min(ay, by), ZF], [ax, Math.min(ay, by), ZB], th.dirt, 0.9);
          continue;
        }
        const lip = 0.42;
        quad([ax, ay, ZB], [ax, ay, ZF], [bx, by, ZF], [bx, by, ZB], th.top);
        quad([ax, ay, ZF], [ax, ay - lip, ZF + 0.12], [bx, by - lip, ZF + 0.12], [bx, by, ZF], th.lip);
        quad([ax, ay - lip, ZF + 0.12], [ax, ay - lip - 0.02, ZF], [bx, by - lip - 0.02, ZF], [bx, by - lip, ZF + 0.12], th.lip, 0.7);
        const face = (y0: number, y1: number, q: string, a: number, b: number) => {
          pos.push(ax, ay - y0, ZF, ax, ay - y1, ZF, bx, by - y1, ZF, ax, ay - y0, ZF, bx, by - y1, ZF, bx, by - y0, ZF);
          for (const s of [a, b, b, a, b, a]) {
            c1.set(q).multiplyScalar(s);
            col.push(c1.r, c1.g, c1.b);
          }
        };
        face(lip, 2.2, th.dirt, 0.82, 1);
        face(2.2, 2.45, th.dark, 1.15, 1.15);
        face(2.45, 5, th.dirt, 0.92, 0.8);
        face(5, 5.3, th.dark, 1, 1);
        face(5.3, 20, th.dirt, 0.74, 0.35);
      }
      for (const [p, s] of [[l[0], -1], [l[l.length - 1], 1]] as [[number, number], number][]) {
        const a = [p[0], p[1], ZB], b = [p[0], p[1], ZF], c = [p[0], p[1] - 20, ZF], d = [p[0], p[1] - 20, ZB];
        if (s < 0) quad(a, d, c, b, th.dirt, 0.7);
        else quad(a, b, c, d, th.dirt, 0.7);
      }
      // Pebbles set in the face, tufts and rocks along the edge.
      for (let i = 0; i < l.length - 1; i++) {
        const [ax, ay] = l[i], [bx, by] = l[i + 1], n2 = Math.floor((bx - ax) / 2.2 + rnd());
        for (let j = 0; j < n2; j++) {
          const u = rnd(), px = lerp(ax, bx, u), py = lerp(ay, by, u);
          deco.push(ball(0.12 + rnd() * 0.24, th.dark, [px, py - 1 - rnd() * 5.6, ZF - 0.05], [1.3, 0.8, 0.4]));
          const q = rnd(), zz = -2.1 - rnd() * 0.9;
          if (q < 0.25) deco.push(rock(0.22 + rnd() * 0.2, th.hill[1], [px, py + 0.1, zz]));
          else if (q < 0.7) for (let g = 0; g < 3; g++) deco.push(cyl(0.001, 0.06, 0.4 + rnd() * 0.25, 4, th.plant === 2 ? "#4ef0d0" : th.lip, [px + g * 0.13 - 0.13, py + 0.18, zz], [0, 0, (g - 1) * -0.35]));
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
    ground.receiveShadow = true;
    scene.add(ground);
    /* a backdrop of mesas, hills or towers */
    const far: THREE.BufferGeometry[] = [], at = (px: number) => {
      const l = strips.find((q) => px >= q[0][0] && px <= q[q.length - 1][0]);
      return l ? l[0][1] : 0;
    };
    for (let px = -40; px < end + 60; px += 5 + rnd() * 5) {
      const layer = Math.floor(rnd() * 3), z = -10 - layer * 11 - rnd() * 6, c = th.hill[layer], by = at(clamp(px, -10, end)) * 0.6 - 7 - layer * 0.5, s = 1 + layer * 0.7;
      if (th.plant === 1) far.push(cyl(2 * s * (0.8 + rnd() * 0.5), 3 * s, (9 + rnd() * 6) * (0.75 + layer * 0.3), 7, c, [px, by + 4 * (0.75 + layer * 0.3), z]), cyl(2.5 * s, 2.3 * s, 0.9, 7, th.hill[2], [px, by + 8.6 * (0.75 + layer * 0.3), z]));
      else if (th.plant === 0) {
        far.push(ball(5 * s, c, [px, by - 1 + rnd() * 2, z], [1.3, 1, 0.9]));
        if (layer < 2) {
          const g = rnd() < 0.5 ? treeGeo() : pineGeo();
          g.scale(1.5 * s, 1.5 * s, 1.5 * s);
          g.translate(px + rnd() * 5, by + 3.6 * s, z + 4);
          far.push(g);
        }
      } else {
        const w = 3 + rnd() * 3, hh = 12 + rnd() * 12;
        far.push(box(w, hh, w, c, [px, by + hh / 2 - 2, z]));
        for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) if (rnd() > 0.5) far.push(box(0.4, 0.5, 0.05, pick(["#ffd98a", "#4ef0d0", "#ff8fb0"]), [px + (j - 1) * w * 0.28, by + hh - 4 - i * 1.4, z + w / 2 + 0.03]));
      }
      if (th.plant === 1 && rnd() < 0.5) {
        const g = rnd() < 0.4 ? palmGeo() : bake([cyl(0.2, 0.24, 2, 9, "#3f9a4f", [0, 1, 0]), cyl(0.13, 0.13, 0.8, 8, "#3f9a4f", [0.45, 1.3, 0]), ball(0.13, "#3f9a4f", [0.45, 1.7, 0]), box(0.5, 0.2, 0.2, "#3f9a4f", [0.24, 0.95, 0])]);
        g.scale(1.3, 1.3, 1.3);
        g.translate(px + 2, at(clamp(px, -10, end)) - 1.4, -7);
        far.push(g);
      }
    }
    scene.add(mesh(bake(far), mat.solid, false, false));
    /* finish arch */
    const fy = strips[strips.length - 1].reduce((a, p) => (p[0] <= end + 2 ? p[1] : a), 0), A: THREE.BufferGeometry[] = [];
    for (const z of [-2, 2]) A.push(cyl(0.12, 0.12, 4, 10, "#ffffff", [end, fy + 2, z]));
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) A.push(box(0.12, 0.4, 0.34, (i + j) % 2 ? "#23212e" : "#ffffff", [end, fy + 3.5 + j * 0.4, -1.87 + i * 0.34]));
    deco.push(...A);
    scene.add(mesh(bake(deco), mat.solid, true, true));
    world.on("begin-contact", (c: Contact) => touch(c, 1));
    world.on("end-contact", (c: Contact) => touch(c, -1));
    world.on("pre-solve", (c: Contact) => {
      for (const f of [c.getFixtureA(), c.getFixtureB()]) {
        const u = f.getUserData() as { lp?: Loop; s?: number } | null;
        if (u?.lp && u.lp.on * u.s! < 0) c.setEnabled(false);
      }
    });
  }
  function touch(c: Contact, d: number) {
    const A = c.getFixtureA(), B = c.getFixtureB();
    for (const [f, o] of [[A, B], [B, A]] as [Fixture, Fixture][]) {
      const i = wheels.indexOf(f.getBody()), mine = i >= 0 || f.getBody() === bike;
      if (!mine) continue;
      const u = o.getUserData() as { lp?: Loop; s?: number; k?: string; hit?: boolean } | null;
      if (u?.lp && u.lp.on * u.s! < 0) continue;
      if (i >= 0 && !u?.k) touchW[i] = Math.max(0, touchW[i] + d);
      if (d < 0) continue;
      if (u?.k) fatal = u.k;
      else if (f.getUserData() === "head" && (o.getBody() === base || plats.some((p) => p.b === o.getBody()) || props.some((p) => p.b === o.getBody() && p.b.getMass() > 0.3))) fatal = "head";
    }
  }
  function spawn(px: number, py: number) {
    if (riding) for (const b of [bike, ...wheels]) world.destroyBody(b);
    riding = true;
    bike = world.createBody({ type: "dynamic", position: new Vec2(px, py + 0.92), angularDamping: 1.1 });
    bike.createFixture({ shape: new Polygon([new Vec2(-0.75, -0.12), new Vec2(0.75, -0.12), new Vec2(0.8, 0.42), new Vec2(-0.85, 0.48)]), density: 1.35, friction: 0.3, filterGroupIndex: -1 });
    bike.createFixture({ shape: new Circle(new Vec2(0.0, 1.2), 0.24), density: 0.12, friction: 0.3, filterGroupIndex: -1, userData: "head" });
    wheels = [-0.78, 0.82].map((q) => {
      const w = world.createBody({ type: "dynamic", position: new Vec2(px + q, py + 0.5) });
      w.createFixture({ shape: new Circle(0.46), density: 0.8, friction: 1.7, restitution: 0.03, filterGroupIndex: -1 });
      return w;
    });
    joints = wheels.map((w, i) => world.createJoint(new WheelJoint({ enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.5, frequencyHz: 5, dampingRatio: 0.75 }, bike, w, w.getPosition(), new Vec2(i ? -0.25 : 0.12, 1)))!);
    touchW = [0, 0];
    fatal = "";
    crash = 0;
    spin = 0;
    lastA = 0;
    stuck = 0;
    air = 0;
    acc = 0;
    loops.forEach((l) => (l.on = px > l.x ? -1 : 1));
    rider.rotation.set(0, 0, 0);
  }
  const heightAt = (x: number) => {
    for (const l of strips) for (let i = 1; i < l.length; i++) if (x >= l[i - 1][0] && x < l[i][0]) return l[i - 1][1] + ((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0])) * (l[i][1] - l[i - 1][1]);
    return null;
  };
  function shout(s: string, c = "#ffffff", d = 1.2) {
    big = s;
    bigC = c;
    bigT = d;
  }
  const flung = { x: 0, y: 0, vx: 0, vy: 0, a: 0, w: 0 };
  function die(why: string) {
    if (crash || done) return;
    crash = 0.0001;
    tries++;
    const p = bike.getPosition(), v = bike.getLinearVelocity(), a = bike.getAngle();
    Object.assign(flung, { x: p.x, y: p.y + 0.5, vx: v.x * 0.55 + rand(-1, 1), vy: Math.max(4, v.y * 0.4 + 5), a, w: rand(-9, -5) });
    if (why === "tnt") {
      st.shake = 0.6;
      flung.vy = 12;
      bike.applyLinearImpulse(new Vec2(-3, 13), bike.getWorldCenter(), true);
      for (const z of haz) if (z.k === "tnt" && Math.abs(z.x - p.x) < 5) {
        z.hit = true;
        st.bits.burst(z.x, z.y, 0.5, ["#ffd23f", "#ff8f2a", "#ff4f5e", "#ffffff"], 30, 11, 0.3, 0.8, 5);
      }
      h.sound.boom();
    } else h.sound.thud(1.4);
    bike.applyAngularImpulse(rand(-2, 2), true);
    st.shake = Math.max(st.shake, 0.3);
    st.bits.burst(p.x, p.y, 0.5, [...(BIKES[h.skin] ?? BIKES.ember), "#ffffff"], 16, 7, 0.14, 0.8);
    h.sound.engine(0, 0);
    shout(why === "tnt" ? "Boom!" : why === "spike" || why === "saw" ? "Ouch!" : pick(["Crash!", "Wipeout!", "Oof!"]), "#ff8a8a", 0.9);
  }
  function controls() {
    const i = h.input, tall = h.w < 700;
    let gas = i.held("ArrowUp", "KeyW", "Space") ? 1 : 0, lean = (i.held("ArrowLeft", "KeyA") ? 1 : 0) - (i.held("ArrowRight", "KeyD") ? 1 : 0);
    if (i.held("ArrowDown", "KeyS")) gas = -1;
    if (i.touch) i.fingers.forEach((f) => {
      const b = buttons(tall).findIndex((q) => Math.hypot(f.x - q.x, f.y - q.y) < q.r + 14);
      if (b === 0) lean = 1;
      if (b === 1) lean = -1;
      if (b === 2) gas = gas || 1;
      if (b === 3) gas = -1;
    });
    return { gas, lean };
  }
  const buttons = (tall: boolean) => {
    const W = h.w, H = h.h, r = tall ? 36 : 42;
    return [{ x: r + 14, y: H - r - 18, r, s: "↺" }, { x: r * 3 + 26, y: H - r - 18, r, s: "↻" }, { x: W - r - 16, y: H - r - 24, r: r + 6, s: "Gas" }, { x: W - r * 3 - 34, y: H - r - 12, r: r - 6, s: "Brake" }];
  };
  /** The demo rider: keep the bike flat to whatever is coming up. */
  function robot() {
    const p = bike.getPosition(), v = bike.getLinearVelocity(), a = bike.getAngle(), w = bike.getAngularVelocity(), grounded = touchW[0] + touchW[1] > 0;
    const inLoop = loops.find((l) => Math.abs(p.x - l.x) < l.r + 0.2 && p.y > l.y - l.r + 1.2);
    if (inLoop) return { gas: 1, lean: 0 };
    let tgt = 0;
    const time = Math.max(0.12, grounded ? 0.12 : clamp((p.y - (heightAt(p.x + v.x * 0.4) ?? p.y - 3)) / 6, 0.12, 0.7)), q0h = heightAt(p.x + v.x * time - 0.6), q1h = heightAt(p.x + v.x * time + 0.9);
    if (q0h !== null && q1h !== null) tgt = Math.atan2(q1h - q0h, 1.5);
    let e = a - tgt * (grounded ? 0.8 : 1) + w * 0.22;
    e = Math.atan2(Math.sin(e), Math.cos(e));
    let gas = 1;
    const hold = (want: number) => (v.x < want - 0.3 ? 1 : v.x > want + 0.4 ? -1 : 0);
    const near = haz.find((z) => (z.k === "saw" || z.k === "hammer") && z.x - p.x > 0.4 && z.x - p.x < 13), pl = plats.find((q) => q.x - q.a - 1.8 > p.x && q.x - q.a - p.x < 12);
    if (near && grounded) {
      const d = near.x - p.x, bad = (k: number) => (near.k === "saw" ? sawY(near, clock + k) - near.y > -0.62 : Math.abs(Math.sin((clock + k) * near.w + near.x) * 1.15) < 0.6), tc = Math.max(0, (11.5 - v.x) / 7), dc = v.x * tc + 3.5 * tc * tc, eta = d < dc ? (Math.sqrt(v.x * v.x + 14 * d) - v.x) / 7 : tc + (d - dc) / 11.5, clearRun = ![-0.3, -0.18, -0.06, 0.06, 0.18, 0.3, 0.42].some((q) => bad(eta + q));
      if (d < 6.5 && d > 3.2) gas = clearRun ? 1 : hold(0.2);
      else if (d >= 6.5) gas = hold(3 + (d - 6.5) * 1.2);
    }
    const on = plats.find((q) => p.y > q.y && Math.abs(p.x - q.b.getPosition().x) < 2.7 && grounded);
    if (on) {
      const q = on.b.getPosition();
      gas = q.x > on.x + on.a * 0.6 ? 1 : hold(on.b.getLinearVelocity().x + clamp((q.x - 0.2 - p.x) * 1.6, -2, 2));
    } else if (pl && grounded) {
      const edge = pl.x - pl.a - 2.4, d = edge - p.x, q = pl.b.getPosition().x;
      gas = d > 2.4 ? hold(Math.max(1.6, (d - 2) * 1.1)) : q < pl.x - pl.a * 0.72 ? hold(3.4) : hold(0);
    }
    if (grounded && e > 0.75) gas = 0;
    if (v.x > 14 + mood) gas = Math.min(gas, 0);
    return { gas, lean: e > 0.1 ? -1 : e < -0.1 ? 1 : 0 };
  }
  const sawY = (z: Haz, k: number) => z.y + Math.sin(k * z.w + z.x) * 1.35 - 0.9;

  return {
    reset() {
      dress();
      const key = `${h.level}`;
      if (builtKey !== key || crash || done || clock) build(h.level);
      builtKey = key;
      t = clock = flips = got = tries = bonus = 0;
      done = 0;
      over = false;
      bigT = 0;
      mood = rand(-3, 1.5);
      start = { x: 0, y: 0 };
      spawn(0, 0);
      camX = 2;
      camY = 1.4;
      if (h.phase === "play") shout(`Level ${h.level}`, "#ffd23f", 1.2);
    },
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      if (over) return;
      if (!done) clock += dt;
      const { gas, lean } = done || crash ? { gas: done ? -1 : 0, lean: 0 } : h.auto ? robot() : controls();
      gasV += (gas - gasV) * ease(10, dt);
      leanV += (lean - leanV) * ease(10, dt);
      const grounded = touchW[0] + touchW[1] > 0;
      joints.forEach((j, k) => {
        j.setMotorSpeed(gas > 0 ? -TOP : 0);
        j.setMaxMotorTorque(crash ? 0.2 : gas > 0 ? (k || wheels[0].getAngularVelocity() < -TOP ? 0.1 : 19) : gas < 0 ? (k ? 5 : 15) : 0.35);
      });
      if (!crash && !done) {
        const p0 = bike.getPosition();
        bike.applyTorque(lean * (grounded ? 13 : 15), true);
        // Take some of the sting out of wheelies.
        const a = Math.atan2(Math.sin(bike.getAngle()), Math.cos(bike.getAngle()));
        if (grounded && !lean && !loops.some((l) => Math.abs(p0.x - l.x) < l.r + 0.8)) {
          // Hands off the lean keys, the bike settles to the ground by itself.
          const h0 = heightAt(p0.x - 0.8), h1 = heightAt(p0.x + 0.8), sl = h0 !== null && h1 !== null ? Math.atan2(h1 - h0, 1.6) : 0;
          bike.applyTorque(clamp((sl - a) * 26 - bike.getAngularVelocity() * 3.2, -26, 26), true);
        }
        if (gas > 0 && touchW[0] && !touchW[1]) bike.applyTorque(-9 - Math.max(0, a) * 7, true);
      }
      acc += dt;
      while (acc > 0) {
        for (const pl of plats) {
          const nx = pl.x - Math.cos(clock * pl.w) * pl.a;
          pl.b.setLinearVelocity(new Vec2((nx - pl.b.getPosition().x) / Math.max(acc, 1 / 120), 0));
        }
        world.step(1 / 120, 8, 4);
        acc -= 1 / 120;
      }
      const p = bike.getPosition(), v = bike.getLinearVelocity(), a = bike.getAngle();
      for (const l of loops) {
        if (l.on === 1 && Math.abs(p.x - l.x) < l.r && p.y > l.y + 0.2) l.on = 0;
        else if (l.on === 0 && p.x < l.x - 0.5) l.on = -1;
        else if (l.on === 0 && p.y < l.y - l.r * 0.4) l.on = 1;
        else if (l.on === -1 && p.x < l.x - l.r - 0.6) l.on = 1;
      }
      for (const z of haz) {
        if (z.k === "saw") {
          const yy = sawY(z, clock);
          if (!crash && !done && Math.hypot(p.x - z.x, p.y - yy) < 1 && yy > z.y - 0.6) fatal = "saw";
          if (!crash && !done) for (const w of wheels) if (Math.hypot(w.getPosition().x - z.x, w.getPosition().y - yy) < 1 && yy > z.y - 0.6) fatal = "saw";
        } else if (z.k === "hammer") {
          const q = Math.sin(clock * z.w + z.x) * 1.15, hx = z.x + Math.sin(q) * z.a, hy = z.y - Math.cos(q) * z.a;
          if (!crash && !done && (Math.hypot(p.x - hx, p.y + 0.5 - hy) < 0.98 || Math.hypot(p.x - hx, p.y - hy) < 0.9)) fatal = "hammer";
        }
      }
      for (const q of pads) {
        q.cd = Math.max(0, q.cd - dt);
        if (!q.cd && !crash && Math.abs(p.x - q.x) < 1.4 && p.y - q.y < 1.7) {
          q.cd = 1;
          for (const b of [bike, ...wheels]) b.setLinearVelocity(new Vec2(Math.max(b.getLinearVelocity().x, 17.5), b.getLinearVelocity().y));
          for (const w of wheels) w.setAngularVelocity(-17.5 / 0.46);
          st.bits.burst(p.x - 0.6, p.y - 0.4, 0, ["#4ef0d0", "#ffffff"], 18, 6, 0.13, 0.5);
          if (live()) h.sound.whoosh();
        }
      }
      if (crash) {
        crash += dt;
        flung.vy -= 14 * dt;
        flung.x += flung.vx * dt;
        flung.y += flung.vy * dt;
        flung.a += flung.w * dt;
        const g = heightAt(flung.x);
        if (g !== null && flung.y < g + 0.35 && flung.y > g - 2) {
          flung.y = g + 0.35;
          flung.vy = Math.abs(flung.vy) * 0.4;
          flung.vx *= 0.7;
          flung.w *= 0.55;
        }
        if (crash > 1.15) spawn(start.x, start.y);
      } else if (!done) {
        if (!grounded) {
          air += dt;
          spin += a - lastA;
          if (Math.abs(spin) > 5.3 && !loops.some((l) => Math.abs(p.x - l.x) < l.r + 1.2)) {
            flips++;
            bonus += 1;
            clock = Math.max(0, clock);
            h.coin(3);
            shout(spin > 0 ? "Backflip! -1s" : "Frontflip! -1s", "#8dffb0", 1.1);
            if (live()) h.sound.winner();
            spin = 0;
          }
        } else {
          if (air > 0.5) {
            st.bits.burst(p.x, p.y - 0.8, 0.3, [theme().top, "#ffffff"], 12, 4, 0.14, 0.5);
            if (live()) h.sound.land();
          }
          air = 0;
          spin *= Math.exp(-8 * dt);
        }
        if (loops.some((l) => Math.abs(p.x - l.x) < l.r + 0.6)) spin = 0;
        if (gas > 0 && touchW[0] && Math.random() < 0.6) {
          const q = wheels[0].getPosition();
          st.bits.one(q.x - 0.2, q.y - 0.38, rand(-0.2, 0.2), -v.x * 0.15 - rand(1, 3), rand(1, 3), rand(-1, 1), pick([theme().top, theme().dirt]), 0.1, 0.5);
        }
        for (const c of coins) if (!c.got && (Math.hypot(c.x - p.x, c.y - p.y - 0.3) < 1.15 || wheels.some((w) => Math.hypot(c.x - w.getPosition().x, c.y - w.getPosition().y) < 0.8))) {
          c.got = true;
          got++;
          h.coin();
          if (live()) h.sound.coin(got % 8);
          st.bits.burst(c.x, c.y, 0.3, ["#ffd23f", "#fff6c2"], 7, 4, 0.09, 0.4);
        }
        for (const f of flags) if (!f.on && p.x > f.x) {
          f.on = true;
          start = { x: f.x, y: f.y };
          ((f.cloth as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set("#2fd36b");
          shout("Checkpoint!", "#8dffb0", 0.9);
          if (live()) h.sound.coin(5);
        }
        stuck = Math.abs(v.x) < 0.3 && Math.cos(a) < 0.25 ? stuck + dt : 0;
        const g = heightAt(p.x);
        if (fatal) die(fatal);
        else if (stuck > 1.4) die("head");
        else if ((g === null ? p.y < start.y - 9 && p.y < (heightAt(p.x + 8) ?? 0) - 6 : p.y < g - 2.5) || p.y < -40) die("pit");
        else if (p.x > end) {
          done = 0.0001;
          for (let k = 0; k < 5; k++) st.bits.burst(end, p.y + 1 + k * 0.6, rand(-1.5, 1.5), ["#ffd23f", "#ff4f7b", "#2fa8ff", "#2fcf74"], 16, 8, 0.17, 1.5, 7);
          shout("Finish!", "#ffd23f", 1.5);
          if (live()) h.sound.winner();
        }
      } else {
        done += dt;
        if (done > 1.1) {
          over = true;
          const s = Math.max(0, clock - bonus), par = span / 9.4 + 4;
          h.sound.engine(0, 0);
          h.coin(6);
          h.win(s < par ? 3 : s < par * 1.55 ? 2 : 1, `${s.toFixed(1)} seconds${flips ? `, ${flips} flip${flips > 1 ? "s" : ""}` : ""}`);
        }
      }
      lastA = a;
      const s = Math.max(0, clock - bonus), pc = clamp(p.x / span, 0, 1);
      h.score(Math.round(pc * 100) + flips * 25 + got * 5 + (done ? Math.max(0, Math.round((span / 9.4 + 34 - s) * 5)) : 0));
      h.stat(`${s.toFixed(1)}s`);
      if (live() && !crash && !done) h.sound.engine(clamp(Math.abs(wheels[0].getAngularVelocity()) / 30, 0, 1), 0.05);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30), p = bike.getPosition(), v = bike.getLinearVelocity(), a = bike.getAngle(), tall = st.cam.aspect < 0.9, fast = Math.hypot(v.x, v.y);
      rig.position.set(p.x, p.y, 0);
      rig.rotation.z = a;
      wheels.forEach((w, i) => {
        const q = w.getPosition();
        wheelM[i].position.set(q.x, q.y, 0);
        wheelM[i].rotation.z = w.getAngle();
        // Front fork and rear swing arm stretch to the wheel.
        const from = bike.getWorldPoint(new Vec2(i ? 0.6 : -0.1, i ? 0.62 : -0.05)), f = forks[i ? 0 : 1], dx = q.x - from.x, dy = q.y - from.y, L = Math.hypot(dx, dy);
        f.position.set((from.x + q.x) / 2, (from.y + q.y) / 2, i ? 0.14 : 0.13);
        f.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
        f.scale.set(1.3, L, 1.3);
      });
      const r = kid.root;
      if (crash) {
        rider.position.set(flung.x, flung.y, 0.2);
        rider.rotation.z = flung.a;
        r.position.set(0, -0.6, 0);
        r.rotation.set(0, -Math.PI / 2, 0);
        const w = Math.sin(crash * 16);
        kid.arms.forEach((q, i) => q.rotation.set(1.2 + w * (i ? 1 : -1), 0, (i ? 1 : -1) * 1.3));
        kid.legs.forEach((q, i) => q.rotation.set(0.5 + w * (i ? -0.8 : 0.8), 0, 0));
        kid.shins.forEach((q) => (q.rotation.x = -0.7));
        kid.fore.forEach((q) => (q.rotation.x = 0.4));
      } else {
        rider.position.set(p.x, p.y, 0);
        rider.rotation.z = a;
        const up = clamp(air * 2, 0, 1), sh = -leanV * 0.16;
        r.position.set(-0.26 + sh, 0.06 + up * 0.12, 0);
        r.rotation.set(0, -Math.PI / 2, 0);
        kid.body.rotation.x = -0.42 + leanV * 0.28;
        kid.head.rotation.x = 0.3 - leanV * 0.2;
        kid.legs.forEach((q, i) => q.rotation.set(1.25 - up * 0.35, 0, (i ? 1 : -1) * 0.2));
        kid.shins.forEach((q) => (q.rotation.x = -1.55 + up * 0.5));
        kid.arms.forEach((q, i) => q.rotation.set(1.28 - leanV * 0.25, 0, (i ? 1 : -1) * 0.22));
        kid.fore.forEach((q) => (q.rotation.x = 0.35 + leanV * 0.2));
        if (done) {
          kid.arms[1].rotation.set(2.9, 0, 0.3);
          kid.fore[1].rotation.x = 0;
        }
      }
      for (const q of props) {
        const c = q.b.getPosition();
        q.m.position.set(c.x, c.y, 0);
        q.m.rotation.z = q.b.getAngle();
      }
      for (const q of plats) q.m.position.x = q.b.getPosition().x;
      for (const z of haz) {
        z.m.visible = !z.hit;
        if (z.k === "saw") {
          z.m.position.y = sawY(z, clock);
          z.m.rotation.z = -t * 14;
        } else if (z.k === "hammer") z.m.rotation.z = Math.sin(clock * z.w + z.x) * 1.15;
        else if (z.k === "tnt") z.m.scale.setScalar(1 + Math.max(0, Math.sin(t * 9)) * 0.05);
      }
      for (const f of flags) f.cloth.rotation.y = Math.sin(t * 4 + f.x) * 0.25;
      let n = 0;
      for (const c of coins) if (!c.got && Math.abs(c.x - camX) < 26 && n < 80) coinM.setMatrixAt(n++, m4.compose(v3.set(c.x, c.y + Math.sin(t * 3 + c.x) * 0.08, 0), q0.setFromEuler(eu.set(0, t * 3 + c.x, 0)), one));
      coinM.count = n;
      coinM.instanceMatrix.needsUpdate = true;
      const fx = crash ? flung.x : p.x, fy = crash ? flung.y : p.y;
      camX += (fx + clamp(v.x * 0.3, -1, tall ? 1.6 : 4.4) - camX) * ease(6, e);
      camY += (fy + 0.9 - camY) * ease(5, e);
      camZ += ((tall ? 21 : 14.5) + clamp(fast - 7, 0, 10) * (tall ? 0.3 : 0.45) - camZ) * ease(1.6, e);
      st.cam.position.set(camX - 1.2, camY + 2.1, camZ);
      look.set(camX, camY + 0.25, 0);
      st.cam.lookAt(look);
      st.follow(camX, camY, 0);
      st.render(dt);

      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h, bw = Math.min(330, W - 40), x0 = (W - bw) / 2, y0 = 62;
      rr(g, x0, y0, bw, 34, 12);
      g.fillStyle = "rgba(24,18,44,.8)";
      g.fill();
      label(g, `${Math.max(0, clock - bonus).toFixed(1)}`, x0 + 38, y0 + 18, 19, "#ffd23f", "");
      rr(g, x0 + 74, y0 + 13, bw - 92, 8, 4);
      g.fillStyle = "rgba(255,255,255,.2)";
      g.fill();
      const pc = clamp(p.x / span, 0, 1);
      rr(g, x0 + 74, y0 + 13, Math.max(8, (bw - 92) * pc), 8, 4);
      g.fillStyle = "#2fd3a0";
      g.fill();
      for (const f of flags) disc(g, x0 + 74 + (bw - 92) * (f.x / span), y0 + 17, 5.5, f.on ? "#2fd36b" : "#8f98a8");
      disc(g, x0 + 74 + (bw - 92) * pc, y0 + 17, 8, "#ffffff");
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, H * 0.29, Math.min(64, W * 0.11) * (big.length > 11 ? 0.78 : 1), bigC);
        g.globalAlpha = 1;
      }
      if (live() && h.input.touch && !h.auto) {
        const c = controls(), on = [c.lean > 0, c.lean < 0, c.gas > 0, c.gas < 0];
        buttons(W < 700).forEach((b, i) => {
          g.globalAlpha = 0.9;
          disc(g, b.x, b.y + 4, b.r, "rgba(24,18,44,.5)");
          disc(g, b.x, b.y + (on[i] ? 3 : 0), b.r, i === 2 ? "#ffd23f" : "#ffffff");
          label(g, b.s, b.x, b.y + (on[i] ? 3 : 0), i < 2 ? b.r : b.r * 0.46, "#1a1626", "");
        });
        g.globalAlpha = 1;
      } else if (live() && !h.auto && h.level === 1 && clock < 9) label(g, "↑ or Space for gas, ← → to lean", W / 2, H * 0.92, Math.min(22, W * 0.045));
    },
    poster() {
      const keep = h.level;
      h.level = 3;
      build(3);
      builtKey = "";
      h.level = keep;
      const l = loops[0];
      t = 1;
      spawn(l.x + 1.5, l.y - l.r + 3.2);
      bike.setTransform(new Vec2(l.x - 4.4, l.y + 0.5), 0.62);
      wheels[0].setTransform(bike.getWorldPoint(new Vec2(-0.8, -0.5)), 0.4);
      wheels[1].setTransform(bike.getWorldPoint(new Vec2(0.85, -0.52)), 0.2);
      air = 1;
      leanV = 0.6;
      crash = 0;
      camX = l.x;
      camY = l.y;
      this.draw(0);
      coinM.visible = false;
      for (let i = 0; i < 26; i++) st.bits.one(l.x - 5.6 - i * 0.09 + rand(-0.2, 0.2), l.y - 0.5 - i * 0.07 + rand(-0.25, 0.25), rand(-0.2, 0.3), 0, 0, 0, pick([THEMES[0].top, "#ffffff", THEMES[0].dirt]), rand(0.06, 0.16), 2, 0);
      st.bits.update(0);
      st.cam.position.set(l.x - 3.2, l.y - 0.2, 6.6);
      st.cam.lookAt(l.x - 3.3, l.y + 0.65, 0);
      st.follow(l.x - 3, l.y, 0);
      st.r.render(S, st.cam);
      coinM.visible = true;
      ui.clear(0);
    },
    resize(w, hh, dp) {
      st.resize(w, hh, dp);
      ui.resize(w, hh, dp);
    },
    destroy() {
      h.sound.engine(0, 0);
      st.destroy();
      ui.destroy();
    },
  };
}
