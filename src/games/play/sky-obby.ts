import { Kid, Pool, Stage, THREE, bake, ball, bendable, box, coinGeo, cyl, gemMat, light, mat, mesh, soft, tex, type Outfit } from "../kit/three";
import { Overlay, Pad } from "../kit/hud";
import { label } from "../kit/two";
import { clamp, ease, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 128, root: 38, mood: "major", chords: [0, 4, 5, 3], lead: [0, 2, 4, 2, 5, 4, 2, -1, 0, 2, 4, 6, 5, 4, 2, 1] };
export const LEVELS = 12;

const OUTFITS: Record<string, Outfit> = {
  ziggy: { skin: "#f3b98c", hair: "#5b3420", top: "#ff5a36", trim: "#ffc93a", legs: "#2f55c8", shoes: "#ffffff" },
  ninja: { skin: "#e8b08a", hair: "#23212e", top: "#23212e", trim: "#ff3b5c", legs: "#23212e", shoes: "#ff3b5c" },
  candy: { skin: "#f6c6a2", hair: "#ff6fae", top: "#7ce7ff", trim: "#ffffff", legs: "#ff6fae", shoes: "#ffffff" },
  astro: { skin: "#d99a6c", hair: "#f4f6fa", top: "#f4f6fa", trim: "#ff9f1c", legs: "#dfe5ef", shoes: "#ff9f1c", pack: "#c4ccda" },
};
const THEMES = [
  { sky: ["#2f9bff", "#d6f3ff"], tops: ["#8bd94f", "#ffd23f", "#ff8f5a"], side: "#8a5a3c", cloud: "#ffffff" },
  { sky: ["#ff7a59", "#ffe2a8"], tops: ["#ff9f5a", "#ffd86b", "#f56d91"], side: "#8c3b52", cloud: "#fff1dc" },
  { sky: ["#2b1f6b", "#c06be0"], tops: ["#6ff0d0", "#ff7ad0", "#8f9bff"], side: "#3b2a7a", cloud: "#d9b8ff" },
  { sky: ["#0fa89a", "#dcffe6"], tops: ["#ffffff", "#ffb84d", "#6fd8ff"], side: "#2d7f8c", cloud: "#ffffff" },
];

/*
 * Courses are strings of tokens, read left to right and laid out away from the camera.
 *   p<w>x<d>  platform      m  slides sideways   v  rides up and down   z  slides forward and back
 *   c  crumbles             b  bounce pad        t  thin beam           h  platform with a swinging hammer
 *   s  spinning bar         l  lava strips       r  conveyor pushing back   C checkpoint
 * Suffixes: >n / <n shift sideways, ^n / _n raise or lower, ~n widens the gap.
 */
const COURSES = [
  "p6x6 p4x4 p4x4>2 p4x4<3^0.6 p3x3^0.6 C p5x8 l5x9 p3x3>2 p3x3<3 C p4x4^0.8 p4x4^0.8",
  "p5x5 m3x3 p4x4 m3x3 C l5x12 p3x3^1 b3x3 p5x5^3.4 p3x3<2_1 p3x3>3 C m3x3 m3x3 p4x4",
  "p4x5 c3x3 c3x3>2 c3x3<2 p4x4 C t1x9 p3x3 s7x7 p3x3>1.5 C c3x3 c3x3^0.6 c3x3^0.6 b3x3 p5x5^3.4",
  "p4x4 h4x9 p4x4 C v3x3 p4x4^1.4 v3x3 p4x4^1.4 l5x14 C h4x9 m3x3 m3x3 p4x4",
  "p4x4 z3x3 p4x4~3 t1x8 t1x8>1.5 C s7x7 s7x7 p3x3 c2.6x2.6>2 c2.6x2.6<2 c2.6x2.6>2 C b3x3 p4x4^3.4 b3x3 p5x5^3.4",
  "p4x4 r4x10 p3x3 m3x3 h4x10 C v3x3 c3x3 v3x3 p3x3^1 l5x16 C t1x10 m2.6x2.6 t1x10 p4x4",
  "p3x3 p2x2>2 p2x2<2^0.6 p2x2^0.6 C r4x12 h4x12 p3x3 C z3x3 p3x3~3 m2.6x2.6 m2.6x2.6 s8x8 p4x4",
  "p4x4 c2.4x2.4 c2.4x2.4>2 c2.4x2.4<2 m2.6x2.6 C l5x18 b3x3 p3x3^3.4 t0.9x12 C h4x14 v3x3 p3x3^1.4 v3x3 p4x4^1.4",
  "p4x4 s8x8 s8x8 p3x3 C m2.4x2.4 c2.4x2.4 m2.4x2.4 c2.4x2.4 p4x4 C r4x14 t0.9x10 z3x3 p4x4~3",
  "p3x3 b2.6x2.6 p3x3^3.4 b2.6x2.6 p3x3^3.4 C h4x14 t0.9x9 h4x10 p3x3 C v3x3 m2.4x2.4 p2x2>1 p2x2<2^0.6 l5x18 p4x4",
  "p3x3 c2.2x2.2 m2.4x2.4 c2.2x2.2 z3x3 p3x3~3 C s8x8 l5x16 s8x8 C r4x14 h4x14 b2.6x2.6 p3x3^3.4 t0.8x12 p4x4",
  "p3x3 m2.4x2.4 v3x3 p2x2^1.4 c2.2x2.2>2 c2.2x2.2<2 C h4x16 s8x8 t0.8x12 C l5x20 z3x3 p2.4x2.4~3 m2.4x2.4 m2.4x2.4 C r4x16 b2.6x2.6 p3x3^3.4 v3x3 p5x5^1.4",
];

type Kind = "p" | "m" | "v" | "z" | "c" | "b" | "t" | "h" | "s" | "l" | "r" | "C" | "F";
interface Plat {
  k: Kind;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  g: THREE.Object3D;
  ph: number;
  sp: number;
  /** Seconds since it was stood on, for crumbling floors. */
  worn: number;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vz: number;
  spin: THREE.Object3D | null;
  bad: { x: number; z: number; w: number; d: number }[];
  got: boolean;
}
const T = 0.9; // thickness

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#2f9bff", "#d6f3ff"], fog: [40, 110], fov: 50, sun: { dir: [-6, 18, 7], area: 17, power: 2.7 }, ambient: { ground: "#c8c2d6", power: 2.0 } });
  const ui = new Overlay(h);
  const pad = new Pad();
  const course = new THREE.Group();
  st.scene.add(course);
  const coinP = new Pool(st.scene, () => mesh(coinGeo(), gemMat));
  const beltT = tex(64, 64, (g) => {
    g.fillStyle = "#3c4454";
    g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#ffd23f";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(8, 20);
    g.lineTo(32, 42);
    g.lineTo(56, 20);
    g.stroke();
  });
  const beltM = bendable(new THREE.MeshStandardMaterial({ map: beltT, roughness: 0.7 }));
  const lavaT = tex(128, 128, (g) => {
    g.fillStyle = "#ff3b1f";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = i % 2 ? "#ffb01f" : "#ff6a1f";
      g.beginPath();
      g.ellipse(rand(0, 128), rand(0, 128), rand(7, 20), rand(5, 13), rand(0, 3), 0, 7);
      g.fill();
    }
  });
  const lavaM = bendable(new THREE.MeshBasicMaterial({ map: lavaT }));

  // Cloud floor far below and puffs around the course.
  const puff = bake([ball(1, "#ffffff", [0, 0, 0], [1.5, 0.7, 1]), ball(0.8, "#ffffff", [1.3, -0.1, 0.1], [1.2, 0.65, 1]), ball(0.75, "#ffffff", [-1.3, -0.12, 0], [1.2, 0.6, 1]), ball(0.7, "#ffffff", [0.4, 0.4, -0.2])]);
  const cloudM = new THREE.MeshStandardMaterial({ vertexColors: false, color: "#ffffff", roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.25 });
  const clouds = new THREE.InstancedMesh(puff, cloudM, 150);
  clouds.frustumCulled = false;
  st.scene.add(clouds);
  const isle = mesh(bake([cyl(3, 0.6, 3.4, 9, "#8a5a3c", [0, -1.9, 0]), cyl(3.1, 3, 0.6, 9, "#8bd94f", [0, 0, 0]), cyl(0.18, 0.24, 1.6, 7, "#7a5238", [0.7, 1, 0]), ball(1, "#4fbf5b", [0.7, 2.3, 0], [1, 0.9, 1], 9)]), mat.flat, false);
  const isles = Array.from({ length: 7 }, () => {
    const m = isle.clone();
    st.scene.add(m);
    return m;
  });

  let kid: Kid | null = null, shown = "";
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#120c22", transparent: true, opacity: 0.34, depthWrite: false }));
  st.scene.add(blob);

  let plats: Plat[] = [], coins: { x: number; y: number; z: number; m: THREE.Mesh; home: Plat; dx: number; dz: number }[] = [];
  let x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, face = 0, t = 0, on: Plat | null = null, coyote = 0, buffer = 0, step = 0, falls = 0, save = 0, out = 0, won = false, camX = 0, camY = 0, camZ = 0, stun = 0, sq = 1, vsq = 0, coinN = 0, len = 1, rose = false, theme = THEMES[0], botI = 0, botHold = 0, botTo: [number, number] | null = null, stuck = 0;
  const G = 30, JUMP = 11.2, RUN = 7.6;

  const solid = (w: number, d: number, top: string, side: string, th = T) => bake([soft(w, 0.34, d, 0.12, top, [0, -0.17, 0]), soft(w - 0.12, th - 0.2, d - 0.12, 0.1, side, [0, -th / 2 - 0.12, 0])]);

  function build() {
    theme = THEMES[Math.floor((h.level - 1) / 3) % THEMES.length];
    st.setSky(theme.sky[0], theme.sky[1]);
    course.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    course.clear();
    coins.forEach((c) => coinP.remove(c.m));
    coins = [];
    plats = [];
    const r = seeded(h.level * 53);
    let cx = 0, cy = 0, edge = 3; // near edge of the next gap, moving towards -z
    let n = 0, wasBounce = false;
    const put = (k: Kind, w: number, d: number, dx: number, dy: number, gap: number) => {
      const p: Plat = { k, x: 0, y: 0, z: 0, w, d, g: new THREE.Group(), ph: r() * 6.28, sp: 1, worn: 0, ox: 0, oy: 0, oz: 0, vx: 0, vz: 0, spin: null, bad: [], got: false };
      cx = clamp(cx + dx, -5, 5);
      cy += dy;
      p.ox = p.x = cx;
      p.oy = p.y = cy;
      p.oz = p.z = edge - gap - d / 2;
      edge = p.oz - d / 2;
      const top = theme.tops[n++ % 3];
      const add = (g: THREE.BufferGeometry, m: THREE.Material = mat.solid) => {
        const q = mesh(g, m, true, true);
        p.g.add(q);
        return q;
      };
      if (k === "c") {
        add(solid(w, d, "#e9d3ae", "#b08a5c", 0.6));
        add(bake([box(w * 0.7, 0.02, 0.07, "#8f6a40", [0, 0.005, 0], [0, 0.6, 0]), box(w * 0.45, 0.02, 0.07, "#8f6a40", [w * 0.12, 0.005, d * 0.12], [0, -0.7, 0]), box(w * 0.35, 0.02, 0.06, "#8f6a40", [-w * 0.2, 0.005, -d * 0.2], [0, 1.9, 0])]));
      } else if (k === "b") {
        add(solid(w, d, "#4a4366", "#322c4a"));
        const s = add(bake([cyl(w * 0.4, w * 0.42, 0.24, 26, "#ff4f9a", [0, 0.12, 0]), cyl(w * 0.29, w * 0.29, 0.26, 26, "#ffffff", [0, 0.125, 0]), cyl(w * 0.16, w * 0.16, 0.28, 26, "#ff4f9a", [0, 0.13, 0])]), mat.gloss);
        p.spin = s;
      } else if (k === "r") {
        add(solid(w, d, "#3c4454", "#262c38"));
        const g = new THREE.PlaneGeometry(w - 0.4, d - 0.1).rotateX(-Math.PI / 2);
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * Math.round(d * 0.8));
        const q = add(g, beltM);
        q.position.y = 0.012;
        q.castShadow = false;
        add(bake([soft(0.2, 0.22, d, 0.08, "#ffd23f", [-w / 2 + 0.1, 0.06, 0]), soft(0.2, 0.22, d, 0.08, "#ffd23f", [w / 2 - 0.1, 0.06, 0])]));
      } else if (k === "l") {
        add(solid(w, d, top, theme.side));
        for (let q = 0; q < Math.floor((d - 2) / 3); q++) {
          const lz = d / 2 - 2.4 - q * 3;
          const side = q % 3 === 2 ? 0 : q % 2 ? 1 : -1;
          const lw = side ? w * 0.62 : w;
          const b = { x: (side * (w - lw)) / 2, z: lz, w: lw, d: 0.8 };
          p.bad.push(b);
          const m = add(new THREE.BoxGeometry(lw - 0.1, 0.16, 0.8), lavaM);
          m.position.set(b.x, 0.06, lz);
          m.castShadow = false;
          add(soft(lw, 0.12, 1, 0.05, "#4a2030", [b.x, 0, lz]));
        }
      } else if (k === "s") {
        add(bake([cyl(w / 2, w / 2 - 0.2, 0.7, 40, top, [0, -0.35, 0]), cyl(w / 2 - 0.5, w / 2 - 0.5, 0.72, 40, "#ffffff", [0, -0.345, 0]), cyl(w / 2 - 0.8, w / 2 - 0.8, 0.74, 40, top, [0, -0.34, 0]), cyl(0.4, 0.5, 1.1, 14, "#3c4454", [0, 0.5, 0])]));
        p.spin = add(bake([soft(w * 0.94, 0.42, 0.42, 0.18, "#ff3b5c", [0, 0.42, 0]), ...[-0.38, -0.2, 0.2, 0.38].map((q) => box(0.4, 0.44, 0.44, "#ffffff", [q * w, 0.42, 0]))]));
        p.sp = (r() < 0.5 ? 1 : -1) * (1.25 + h.level * 0.05);
      } else if (k === "h") {
        add(solid(w, d, top, theme.side));
        const nH = Math.max(1, Math.round((d - 3) / 4));
        for (let q = 0; q < nH; q++) {
          const hz = d / 2 - 3.2 - q * ((d - 4.4) / Math.max(1, nH - 0.4));
          add(bake([cyl(0.13, 0.15, 5, 8, "#5b6480", [-w / 2 - 0.5, 2, hz]), cyl(0.13, 0.15, 5, 8, "#5b6480", [w / 2 + 0.5, 2, hz]), soft(w + 1.6, 0.3, 0.34, 0.1, "#5b6480", [0, 4.5, hz])]));
          const arm = new THREE.Group();
          arm.position.set(0, 4.5, hz);
          arm.add(mesh(bake([cyl(0.08, 0.08, 3.1, 8, "#dfe5ef", [0, -1.55, 0]), cyl(0.62, 0.62, 1.15, 22, "#ff3b5c", [0, -3.5, 0], [0, 0, Math.PI / 2]), cyl(0.64, 0.64, 0.3, 22, "#ffffff", [0, -3.5, 0], [0, 0, Math.PI / 2])]), mat.gloss));
          arm.userData.ph = q * 1.5;
          p.g.add(arm);
        }
        p.sp = 1.75 + h.level * 0.05;
      } else if (k === "C" || k === "F") {
        add(solid(w, d, "#ffffff", k === "F" ? "#ffc21a" : "#7d8bb0"));
        if (k === "F") {
          const cks: THREE.BufferGeometry[] = [];
          for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2) cks.push(box(w / 8, 0.02, d / 8, "#23212e", [((a + 0.5) / 8 - 0.5) * w * 0.94, 0.005, ((b + 0.5) / 8 - 0.5) * d * 0.94]));
          add(bake(cks));
          add(bake([soft(0.5, 3.8, 0.5, 0.14, "#ff4f7b", [-2.1, 1.9, -1]), soft(0.5, 3.8, 0.5, 0.14, "#ff4f7b", [2.1, 1.9, -1]), soft(5.2, 0.9, 0.6, 0.18, "#ffd23f", [0, 3.9, -1]), ...[-1.6, -0.8, 0, 0.8, 1.6].map((q) => ball(0.17, "#ffffff", [q, 3.9, -0.68]))]), mat.gloss);
          const glow = mesh(new THREE.PlaneGeometry(3.6, 3.4), light("#fff3a8", { transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), false);
          glow.position.set(0, 1.75, -1);
          p.g.add(glow);
          p.spin = glow;
        } else {
          add(bake([cyl(0.07, 0.07, 2.3, 8, "#5b6480", [w / 2 - 0.4, 1.15, -d / 2 + 0.4]), ball(0.13, "#ffd23f", [w / 2 - 0.4, 2.35, -d / 2 + 0.4])]));
          const flag = mesh(bake([soft(1.1, 0.66, 0.08, 0.03, "#ffffff", [-0.58, 0, 0])]), new THREE.MeshStandardMaterial({ color: "#aab4c8", roughness: 0.8 }));
          flag.position.set(w / 2 - 0.4, 1.9, -d / 2 + 0.4);
          p.g.add(flag);
          p.spin = flag;
        }
      } else {
        add(solid(w, d, top, theme.side, k === "t" ? 0.6 : T));
        if (k === "m" || k === "z" || k === "v") {
          add(bake([soft(w * 0.55, 0.03, 0.26, 0.01, "#ffffff", [0, 0.01, 0], [0, k === "m" ? 0 : Math.PI / 2, 0]), ...[-1, 1].map((q) => cyl(0.001, 0.32, 0.03, 3, "#ffffff", k === "m" ? [q * w * 0.33, 0.01, 0] : [0, 0.01, q * d * 0.33], [0, k === "m" ? (q * Math.PI) / 2 : q > 0 ? 0 : Math.PI, 0]))]));
          p.sp = (k === "v" ? 1.15 : 1.05) + h.level * 0.03;
        } else if (k === "p" && w > 3.5 && d < 9 && n % 2) {
          add(bake([ball(0.4, "#4fbf5b", [-w / 2 + 0.45, 0.24, -d / 2 + 0.5], [1, 0.9, 1], 9), ball(0.3, "#3da34c", [-w / 2 + 0.9, 0.16, -d / 2 + 0.4], [1, 0.9, 1], 9), ball(0.07, "#ffffff", [-w / 2 + 0.5, 0.6, -d / 2 + 0.72]), ball(0.07, "#ff8fc0", [-w / 2 + 0.25, 0.46, -d / 2 + 0.8])]));
        }
      }
      course.add(p.g);
      p.g.position.set(p.x, p.y, p.z);
      plats.push(p);
      // Coins sit on calm ground and hover over long ones.
      if ("pmtlrh".includes(k) && r() < 0.62) {
        const c = d > 7 ? 3 : 1;
        for (let q = 0; q < c; q++) {
          const dz = c === 1 ? 0 : (0.5 - (q + 0.5) / c) * d * 0.8;
          const bad = p.bad.find((b) => Math.abs(b.z - dz) < 1.1);
          const ddx = bad ? (bad.x ? (-Math.sign(bad.x) * w) / 2 + Math.sign(bad.x) * 0.9 : 0) : 0;
          coins.push({ x: 0, y: 0, z: 0, m: coinP.add(0, 0, 0), home: p, dx: ddx, dz: bad && !bad.x ? dz + 1.5 : dz });
        }
      }
      return p;
    };
    const first = put("C", 5, 6, 0, 0, 0);
    first.oz = first.z = 0;
    first.g.position.z = 0;
    first.got = true;
    edge = -3;
    for (const tok of COURSES[h.level - 1].split(" ")) {
      const m = /^([a-zC])(?:([\d.]+)x([\d.]+))?(.*)$/.exec(tok)!;
      const f = (c: string) => +(new RegExp("\\" + c + "([\\d.]+)").exec(m[4])?.[1] ?? 0);
      const k = m[1] as Kind;
      const gap = wasBounce ? 3.6 : k === "z" ? 4.2 : 2.1 + h.level * 0.06 + f("~") * 0.55 + (k === "s" ? 0.1 : 0);
      put(k, +(m[2] ?? 4), +(m[3] ?? 4), f(">") - f("<"), f("^") - f("_"), gap);
      wasBounce = k === "b";
    }
    put("F", 7, 7, 0, 0, 2.3);
    len = -plats[plats.length - 1].oz;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
    cloudM.color.set(theme.cloud);
    cloudM.emissive.set(theme.cloud);
    for (let i = 0; i < 150; i++) {
      const low = i < 105;
      const s = low ? 4 + r() * 6 : 1.5 + r() * 2.5;
      const side = r() < 0.5 ? -1 : 1;
      m4.compose(pv.set(low ? (r() - 0.5) * 110 : side * (15 + r() * 34), low ? -17 - r() * 5 : -5 + r() * 16, 20 - r() * (len + 90)), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), sc.set(s, s * 0.8, s));
      clouds.setMatrixAt(i, m4);
    }
    clouds.instanceMatrix.needsUpdate = true;
    isles.forEach((m, i) => {
      m.position.set((i % 2 ? 1 : -1) * (13 + r() * 12), -4 + r() * 7, -10 - (i / 7) * len);
      m.scale.setScalar(0.8 + r() * 0.9);
      m.rotation.y = r() * 6;
    });
  }
  /** Where a platform will be at a moment in time. */
  const spotAt = (p: Plat, tm: number): [number, number, number] => {
    const s = Math.sin(tm * p.sp + p.ph);
    return p.k === "m" ? [p.ox + s * 2.5, p.oy, p.oz] : p.k === "v" ? [p.ox, p.oy + s * 0.75, p.oz] : p.k === "z" ? [p.ox, p.oy, p.oz + s * 1.9] : [p.ox, p.oy, p.oz];
  };
  const hammerX = (p: Plat, arm: THREE.Object3D, tm: number) => Math.sin(tm * p.sp + p.ph + arm.userData.ph) * 1.15;

  function spawn() {
    const p = plats[save];
    x = p.x;
    z = p.z + (save ? 0 : 1);
    y = p.y + 1.6;
    vx = vy = vz = stun = out = 0;
    on = null;
    face = 0;
    botI = save;
    stuck = 0;
    botTo = null;
    rose = false;
    for (const q of plats) if (q.k === "c") q.worn = 0;
    if (kid) kid.root.visible = true;
  }
  function reset() {
    build();
    if (shown !== h.skin) {
      if (kid) st.scene.remove(kid.root);
      kid = new Kid(OUTFITS[h.skin] ?? OUTFITS.ziggy);
      kid.root.scale.setScalar(0.92);
      st.scene.add(kid.root);
      shown = h.skin;
    }
    t = falls = save = coinN = step = coyote = buffer = 0;
    won = false;
    sq = 1;
    vsq = 0;
    spawn();
    y = plats[0].y;
    camX = x;
    camY = y;
    camZ = z;
    pad.reset();
  }
  function oops(burst: boolean) {
    if (out > 0 || won) return;
    out = 0.75;
    falls++;
    if (burst) {
      const o = OUTFITS[h.skin] ?? OUTFITS.ziggy;
      st.bits.burst(x, y + 1, z, [o.top, o.legs, o.skin, o.trim], 34, 7, 0.24, 1, 13);
      if (kid) kid.root.visible = false;
      st.shake = 0.25;
      if (h.phase === "play") h.sound.boom();
    } else if (h.phase === "play") h.sound.tone(520, 0.6, { type: "triangle", vol: 0.16, to: 90 });
  }

  /** Runs the course the way a careful player would: wait for the opening, then commit. */
  function bot(dt: number): { mx: number; mz: number; jump: boolean; hold: boolean } {
    const none = { mx: 0, mz: 0, jump: false, hold: botHold > 0 };
    botHold -= dt;
    const cur = plats[botI], nxt = plats[Math.min(botI + 1, plats.length - 1)];
    const go = (tx: number, tz: number, k = 1) => {
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1, q = Math.min(1, d / 0.35) * k;
      return { ...none, mx: (dx / d) * q, mz: (dz / d) * q };
    };
    // Hops over lava and bars land back on the same platform.
    if (!on && botTo) return { ...go(botTo[0], botTo[1]), hold: true };
    botTo = null;
    if (on) {
      const i = plats.indexOf(on);
      if (i >= 0 && i !== botI) {
        botI = i;
        stuck = 0;
        return none;
      }
    }
    if (!on || botI >= plats.length - 1) {
      if (botI >= plats.length - 1) return go(cur.x, cur.z - 1);
      // Airborne: steer to where the target will be on landing.
      const drop = nxt.y - y, ti = (vy + Math.sqrt(Math.max(0, vy * vy - 2 * G * drop))) / G;
      const [tx, , tz] = spotAt(nxt, t + Math.max(0, ti));
      const lz = nxt.d > 5 ? tz + nxt.d / 2 - 1.1 : tz + Math.min(0.3, nxt.d * 0.1);
      const safeX = nxt.k === "l" ? tx + ((nxt.bad[0]?.x ? -Math.sign(nxt.bad[0].x) : 0) * nxt.w) / 2 * 0.62 : tx;
      const k = clamp(Math.hypot(safeX - x, lz - z) / Math.max(0.05, ti) / RUN * 1.15, 0, 1);
      return { ...go(safeX, lz, k), hold: true };
    }
    stuck += dt;
    const edge = cur.z - cur.d / 2;
    const lx = clamp(nxt.x, cur.x - cur.w / 2 + 0.35, cur.x + cur.w / 2 - 0.35);
    if (cur.k === "l") {
      const b = cur.bad.map((q) => ({ ...q, wz: cur.z + q.z })).find((q) => q.wz - 0.4 < z + 0.1);
      if (b) {
        const front = b.wz + 0.4;
        if (b.x) {
          const sx = cur.x - (Math.sign(b.x) * cur.w) / 2 + Math.sign(b.x) * 0.85;
          if (Math.abs(x - sx) > 0.3) return go(sx, Math.max(front + 0.75, Math.min(z, front + 1.2)));
          return go(sx, b.wz - 1.3);
        }
        const a = go(x, b.wz - 2);
        if (z - front < 0.75) {
          botTo = [x, b.wz - 1.5];
          return { ...a, jump: true, hold: true };
        }
        return a;
      }
    }
    if (cur.k === "h") {
      for (const arm of cur.g.children.filter((o) => o.userData.ph !== undefined)) {
        const hz = cur.z + arm.position.z;
        if (z < hz - 0.6) continue;
        const wait = hz + 1.55;
        if (z > wait + 0.2) return go(cur.x, wait);
        if (z > hz + 1.2) {
          // Go once the hammer is well clear for the whole crossing.
          const ok = [0.08, 0.16, 0.24, 0.32, 0.4].every((q) => Math.abs(Math.sin(hammerX(cur, arm, t + q)) * 3.5 + cur.x - x) > 1.45);
          if (!ok) return go(cur.x + (stuck > 5 ? cur.w * 0.36 : 0), wait);
        }
        return go(x, hz - 2);
      }
    }
    if (cur.k === "s" && cur.spin) {
      // Hop the bar whenever it sweeps close.
      const rx = x - cur.x, rz = z - cur.z, rr = Math.hypot(rx, rz);
      const ang = Math.atan2(-rz, rx);
      const bar = t * cur.sp + cur.ph;
      let near = 9;
      for (let q = 0; q < 2; q++) {
        let a = (ang - (bar + q * Math.PI)) * Math.sign(cur.sp);
        a = ((a % 6.283) + 6.283) % 6.283;
        near = Math.min(near, a / Math.abs(cur.sp) - 0.46 / (Math.abs(cur.sp) * Math.max(1, rr)));
      }
      const side = 2.1;
      const tx = z > cur.z - 1.2 ? cur.x + side : lx;
      const a = go(tx, z > cur.z + 0.4 ? Math.min(z - 1, cur.z + 0.5) : edge + 0.5);
      if (rr > 0.8 && near < 0.2) {
        botTo = [clamp(tx, x - 1.4, x + 1.4), Math.max(z - 2, edge + 0.9)];
        return { ...a, jump: true, hold: true };
      }
      if (z > edge + 0.75) return a;
    }
    {
      const wantZ = edge + 0.32;
      if (cur.k === "b") return go(cur.x, cur.z);
      const speedy = cur.k === "c" || cur.k === "r";
      const a = go(lx, wantZ - 0.3);
      if (z < wantZ + 0.42 && Math.abs(x - lx) < 0.5) {
        const air = (JUMP + Math.sqrt(Math.max(0, JUMP * JUMP - 2 * G * (nxt.y - y)))) / G;
        const [tx, ty, tz] = spotAt(nxt, t + air);
        const dist = Math.hypot(Math.max(0, Math.abs(tx - x) - nxt.w * 0.3), Math.max(0, z - (tz + nxt.d / 2 - 0.4)));
        let ok = dist < RUN * air * 0.84 && ty - y < 1.55 && Math.abs(tx - x) < RUN * air * 0.7;
        if (nxt.k === "s") {
          const bar = (t + air) * nxt.sp + nxt.ph;
          const land = Math.atan2(-(nxt.d / 2 - 1.1), lx - nxt.x);
          for (const q of [0, 1]) {
            let w2 = (land - bar - q * Math.PI) * Math.sign(nxt.sp);
            w2 = ((w2 % 6.283) + 6.283) % 6.283;
            if (w2 < 0.95 || w2 > 5.9) ok = false;
          }
        }
        if (ok || (speedy && on.worn > 0.75) || stuck > 9) {
          botHold = 0.4;
          return { mx: a.mx * 0.3, mz: -1, jump: true, hold: true };
        }
        return speedy ? go(lx, wantZ + 0.1) : go(lx, wantZ + 0.12, 0.6);
      }
      return a;
    }
  }

  return {
    reset,
    update(dt) {
      t += dt;
      beltT.offset.y = (beltT.offset.y - dt * 1.7) % 1;
      lavaT.offset.set(Math.sin(t * 0.5) * 0.2, t * 0.12);
      for (const p of plats) {
        const [nx, ny, nz] = spotAt(p, t);
        p.vx = (nx - p.x) / dt;
        p.vz = (nz - p.z) / dt;
        const dy = ny - p.y;
        if (on === p) y += dy;
        p.x = nx;
        p.y = ny;
        p.z = nz;
        if (p.k === "c") {
          if (p.worn > 0) p.worn += dt;
          if (p.worn > 4.2) p.worn = 0;
          const w = p.worn;
          p.g.visible = w < 2.2 || w > 3.9;
          p.g.position.set(p.x + (w > 0.05 && w < 1.05 ? Math.sin(t * 60) * 0.045 : 0), p.y - (w > 1.05 ? (w - 1.05) ** 2 * 14 : 0), p.z);
          p.g.scale.setScalar(w > 3.9 ? clamp((w - 3.9) / 0.3, 0.01, 1) : 1);
          if (w > 3.9) p.g.position.y = p.y;
        } else p.g.position.set(p.x, p.y, p.z);
        if (p.k === "s" && p.spin) p.spin.rotation.y = t * p.sp + p.ph;
        else if (p.k === "h") for (const a of p.g.children) if (a.userData.ph !== undefined) a.rotation.z = hammerX(p, a, t);
        if (p.k === "b" && p.spin) p.spin.scale.y += (1 - p.spin.scale.y) * ease(9, dt);
        if (p.k === "C" && p.spin) p.spin.rotation.y = Math.sin(t * 3) * 0.18;
      }
      for (const c of coins) {
        c.x = c.home.x + c.dx;
        c.y = c.home.y + 0.85;
        c.z = c.home.z + c.dz;
        c.m.position.set(c.x, c.y + Math.sin(t * 3 + c.z) * 0.08, c.z);
        c.m.rotation.y = t * 2.6;
        c.m.visible = c.home.g.visible;
      }
      if (out > 0) {
        out -= dt;
        vy -= G * dt;
        y += vy * dt;
        if (out <= 0) spawn();
        return;
      }
      if (won) return;
      let mx = 0, mz = 0, jump = false, hold = false;
      if (h.auto) {
        const b = bot(dt);
        mx = b.mx;
        mz = b.mz;
        jump = b.jump;
        hold = b.hold;
      } else {
        pad.read(h.input, h.w);
        mx = pad.x;
        mz = pad.y;
        hold = pad.held;
        jump = pad.hit;
      }
      stun -= dt;
      if (stun > 0) mx = mz = 0;
      if (jump) buffer = 0.13;
      buffer -= dt;
      coyote -= dt;
      const acc = on ? 15 : 7.5;
      const px = on ? (on.k === "m" || on.k === "z" ? on.vx : 0) : 0;
      const pz = on ? (on.k === "r" ? 3.6 : on.k === "m" || on.k === "z" ? on.vz : 0) : 0;
      const k = ease(stun > 0 ? 1.5 : acc, dt);
      vx += (mx * RUN - vx) * k;
      vz += (mz * RUN - vz) * k;
      x += (vx + px) * dt;
      z += (vz + pz) * dt;
      const l = Math.hypot(mx, mz);
      if (l > 0.15) {
        let df = Math.atan2(-mx, -mz) - face;
        while (df > Math.PI) df -= Math.PI * 2;
        while (df < -Math.PI) df += Math.PI * 2;
        face += df * ease(16, dt);
      }
      if (buffer > 0 && (on || coyote > 0)) {
        // Leaving a moving platform keeps its push.
        vx += px * 0.7;
        vz += on?.k === "r" ? 0 : pz * 0.7;
        vy = JUMP;
        on = null;
        coyote = buffer = 0;
        rose = true;
        sq = 1.25;
        if (h.phase === "play") h.sound.jump();
        st.bits.burst(x, y + 0.05, z, ["#ffffff"], 5, 1.8, 0.12, 0.35, 2);
      }
      if (rose && vy > 4 && !hold) vy += (4 - vy) * ease(14, dt);
      if (vy <= 0) rose = false;
      const oldY = y;
      vy = Math.max(-24, vy - G * dt);
      y += vy * dt;
      const was = on;
      on = null;
      for (const p of plats) {
        if (p.k === "c" && p.worn > 1.05 && p.worn < 3.9) continue;
        const dx = x - p.x, dz = z - p.z, m = 0.24;
        const inside = p.k === "s" ? Math.hypot(dx, dz) < p.w / 2 + 0.1 : Math.abs(dx) < p.w / 2 + m && Math.abs(dz) < p.d / 2 + m;
        if (!inside) continue;
        if (vy <= 0 && y <= p.y + 0.02 && oldY >= p.y - 0.36) {
          if (p.k === "b" && Math.hypot(dx, dz) < p.w / 2) {
            y = p.y + 0.05;
            vy = 17.4;
            rose = false;
            sq = 1.4;
            if (p.spin) p.spin.scale.y = 0.3;
            if (h.phase === "play") {
              h.sound.tone(220, 0.35, { type: "sine", vol: 0.3, to: 880 });
              h.sound.whoosh();
            }
            st.bits.burst(x, y, z, ["#ff4f9a", "#ffffff"], 14, 5, 0.18, 0.6);
            botI = plats.indexOf(p);
            break;
          }
          if (!was && vy < -5) {
            sq = 0.72;
            if (h.phase === "play") h.sound.land();
            st.bits.burst(x, p.y + 0.05, z, ["#ffffff"], 6, 2.2, 0.13, 0.35, 2);
          }
          y = p.y;
          vy = 0;
          on = p;
          if (p.k === "c" && !p.worn) p.worn = 0.01;
          if (p.k === "C" && !p.got) {
            p.got = true;
            save = plats.indexOf(p);
            if (p.spin) ((p.spin as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set("#2fd36b");
            h.toast("Checkpoint!");
            if (h.phase === "play") [660, 880, 1100].forEach((f, i) => window.setTimeout(() => h.sound.tone(f, 0.12, { type: "square", vol: 0.05 }), i * 80));
            st.bits.burst(p.x + p.w / 2 - 0.4, p.y + 2, p.z - p.d / 2 + 0.4, ["#2fd36b", "#ffffff", "#ffd23f"], 20, 5, 0.18, 0.8);
          }
          break;
        }
        // Bumping the side or underside of a platform.
        if (y < p.y - 0.05 && y + 1.5 > p.y - T && y > p.y - T - 1.5) {
          if (vy > 0 && y + 1.5 < p.y - T * 0.4 && y + 1.5 - vy * dt * 2 < p.y - T) {
            y = p.y - T - 1.5;
            vy = -1;
          } else if (Math.abs(dx) / p.w > Math.abs(dz) / p.d) x = p.x + Math.sign(dx) * (p.w / 2 + m);
          else z = p.z + Math.sign(dz) * (p.d / 2 + m);
        }
      }
      if (was && !on && vy <= 0) coyote = 0.1;
      const here = plats.filter((p) => Math.abs(z - p.z) < p.d / 2 + 0.6 && Math.abs(y - p.y) < 2.4);
      for (const p of here) {
        const dx = x - p.x, dz = z - p.z, up = y - p.y;
        for (const b of p.bad) if (up < 0.12 && Math.abs(dx - b.x) < b.w / 2 && Math.abs(dz - b.z) < b.d / 2) return oops(true);
        if (p.k === "s" && p.spin && up < 0.52 && stun <= 0) {
          const a = p.spin.rotation.y, along = dx * Math.cos(a) - dz * Math.sin(a), off = dx * Math.sin(a) + dz * Math.cos(a);
          if (Math.abs(along) < p.w * 0.47 && Math.abs(off) < 0.42) {
            const s = -Math.sign(p.sp) * Math.sign(along);
            // Knocked the way the bar is travelling, and off the edge if unlucky.
            vx = Math.sin(a) * s * 11 + dx;
            vz = Math.cos(a) * s * 11 + dz;
            vy = 7;
            on = null;
            stun = 0.5;
            st.shake = 0.2;
            if (h.phase === "play") h.sound.thud(1.3);
          }
        }
        if (p.k === "h" && stun <= 0) for (const arm of p.g.children) {
          if (arm.userData.ph === undefined) continue;
          const a = arm.rotation.z, hx = Math.sin(a) * 3.5, hy = 4.5 - Math.cos(a) * 3.5;
          if (Math.abs(dz - arm.position.z) < 0.85 && Math.abs(dx - hx) < 0.95 && Math.abs(up + 0.8 - hy) < 1.3) {
            const dir = Math.sign(Math.cos((t * p.sp + p.ph + arm.userData.ph)) || 1);
            vx = dir * 15;
            vy = 8;
            on = null;
            stun = 0.7;
            st.shake = 0.3;
            if (h.phase === "play") h.sound.thud(1.6);
            st.bits.burst(x, y + 1, z, ["#ffd23f", "#ffffff"], 14, 6, 0.2, 0.5);
          }
        }
      }
      for (const c of [...coins])
        if (c.m.visible && Math.hypot(c.x - x, c.z - z) < 0.95 && Math.abs(c.y - y - 0.7) < 1.3) {
          coins.splice(coins.indexOf(c), 1);
          coinP.remove(c.m);
          h.coin();
          h.sound.coin(coinN++ % 8);
          st.bits.burst(c.x, c.y, c.z, ["#ffd23f", "#fff3b0"], 10, 3.4, 0.14, 0.5, 6);
        }
      const low = Math.min(...plats.filter((p) => Math.abs(p.z - z) < 14).map((p) => p.oy), y + 20);
      if (y < low - 7) return oops(false);
      const end = plats[plats.length - 1];
      if (on === end && z < end.z + 1.2) {
        won = true;
        for (let i = 0; i < 6; i++) st.bits.burst(x + rand(-3, 3), y + rand(1, 4), z + rand(-3, 1), ["#ffd23f", "#ff4f7b", "#7ff0ff", "#b6ff3a", "#ffffff"], 20, 8, 0.2, 1.6, 10);
        h.coin(10);
        h.win(falls === 0 ? 3 : falls <= 3 ? 2 : 1);
      }
      h.score((clamp(-z / len, 0, 1) || 0) * 100);
      h.stat(`Level ${h.level} · ${falls} fall${falls === 1 ? "" : "s"} · ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`);
    },
    draw(dt) {
      const d = Math.min(dt || 0.016, 1 / 30);
      vsq += ((1 - sq) * 340 - vsq * 16) * d;
      sq += vsq * d;
      if (kid) {
        const sp = Math.hypot(vx, vz);
        kid.root.position.set(x, y, z);
        kid.root.rotation.y = won ? kid.root.rotation.y + d * 5 : face;
        kid.root.scale.set(0.92 / Math.sqrt(sq), 0.92 * sq, 0.92 / Math.sqrt(sq));
        if (won) {
          kid.air(Math.sin(t * 9));
          t += dt;
          kid.root.position.y = y + Math.abs(Math.sin(t * 6)) * 0.7;
        } else if (!on && coyote <= 0) kid.air(Math.sin(t * 16));
        else if (sp > 0.8) {
          step += sp * d * 1.75;
          kid.run(step, clamp(sp / RUN, 0.35, 1));
        } else {
          kid.run(0, 0);
          kid.body.position.y = 0.72 + Math.sin(t * 3.4) * 0.018;
          kid.body.rotation.x = 0;
          kid.fore.forEach((f) => (f.rotation.x = 0.25));
          kid.shins.forEach((f) => (f.rotation.x = 0));
        }
      }
      // Landing marker directly below, on whatever is there.
      let gy = -99;
      for (const p of plats) if (p.g.visible && p.y <= y + 0.1 && Math.abs(x - p.x) < p.w / 2 + 0.15 && Math.abs(z - p.z) < p.d / 2 + 0.15) gy = Math.max(gy, p.y);
      blob.visible = gy > -90 && !on && out <= 0;
      blob.position.set(x, gy + 0.03, z);
      blob.scale.setScalar(clamp(1.1 - (y - gy) * 0.08, 0.5, 1.1));
      const tall = st.cam.aspect < 1;
      const k = out > 0 ? 0 : 1;
      camX += (x * 0.82 - camX) * ease(5, d) * k;
      camZ += (z - camZ) * ease(9, d) * k;
      const want = on ? y : y < camY ? y : Math.max(camY, y - 2.4);
      camY += (want - camY) * ease(on ? 5 : 3.4, d) * k;
      const f = tall ? 1.18 : 1;
      st.cam.position.set(camX, camY + 5.7 * f, camZ + 9.3 * f);
      st.cam.lookAt(camX * 0.9 + x * 0.1, camY + 0.7, camZ - 3.6);
      st.follow(camX, camY, camZ - 5);
      st.render(dt);
      ui.clear(dt);
      if (h.clean) return;
      if (h.phase === "play" && !won) {
        // Course map.
        const g = ui.g, w = Math.min(300, ui.w * 0.46), x0 = (ui.w - w) / 2, y0 = 66;
        g.lineCap = "round";
        g.strokeStyle = "rgba(20,16,40,.35)";
        g.lineWidth = 12;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x0 + w, y0);
        g.stroke();
        const pc = clamp(-z / len, 0, 1);
        g.strokeStyle = "#ffffff";
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x0 + w * pc, y0);
        g.stroke();
        for (const p of plats) if (p.k === "C" || p.k === "F") {
          g.fillStyle = p.k === "F" ? "#ffd23f" : p.got ? "#2fd36b" : "#dfe5ef";
          g.strokeStyle = "#1a1626";
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(x0 + w * clamp(-p.oz / len, 0, 1), y0, 7.5, 0, 7);
          g.fill();
          g.stroke();
        }
        if (!h.auto) pad.draw(ui, h.input, "jump");
        if (h.level === 1 && t < 7 && !h.auto && !h.input.touch) label(g, "WASD to run, Space to jump", ui.w / 2, ui.h * 0.86, Math.min(26, ui.w * 0.05));
      }
    },
    poster() {
      const i = Math.max(1, plats.findIndex((p) => p.k === "p" && p.w === 3));
      const p = plats[i];
      x = p.x + 0.2;
      z = p.z + p.d / 2 + 1.1;
      y = p.y + 1.25;
      on = null;
      won = false;
      out = 0;
      coyote = 0;
      face = 0.35 + Math.PI;
      camX = x;
      camY = y;
      camZ = z;
      sq = 1.05;
      if (kid) kid.root.visible = true;
      this.draw(0);
      coins.slice(0, 5).forEach((c, k) => {
        c.m.visible = true;
        c.m.position.set(x - 2.2 + k * 1.05, y + 1.5 + Math.sin(k * 0.8) * 0.7, z - 1.4);
        c.m.rotation.y = 0.4;
      });
      st.cam.position.set(x + 1.5, y + 0.25, z + 4.3);
      st.cam.lookAt(x + 0.1, y + 0.72, z - 2);
      if (kid) kid.root.rotation.set(-0.1, face, 0.12);
      st.r.render(st.scene, st.cam);
      ui.clear(0);
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      ui.resize(w, hh, d);
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
}
