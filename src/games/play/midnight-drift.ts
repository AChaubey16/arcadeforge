import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Stage, THREE, bake, box, cyl, mat, mesh, paint, soft, ball, rock, tex } from "../kit/three";
import { Glow, Puffs, reflections } from "../kit/look";
import { INK, Overlay, meter } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 124, root: 38, mood: "minor", beat: "four", chords: [0, 0, 5, 3], lead: [0, -1, -1, 4, -1, 3, -1, -1, 2, -1, 4, -1, 6, -1, 4, -1] };

/** Half the road, and where the barrier stands. */
const W = 8, WALL = 9.3, LAPS = 2;
type Place = "city" | "docks" | "hills";
interface Event { place: Place; seed: number; size: number; name: string; goal: [number, number, number] }
const EVENTS: Event[] = [
  { place: "city", seed: 3, size: 1, name: "Neon Mile", goal: [2500, 7000, 14000] },
  { place: "hills", seed: 8, size: 1, name: "Lantern Pass", goal: [3000, 8000, 16000] },
  { place: "docks", seed: 5, size: 1, name: "Pier Nine", goal: [3500, 9500, 18000] },
  { place: "city", seed: 14, size: 1.12, name: "Arcade Row", goal: [4500, 11000, 21000] },
  { place: "hills", seed: 21, size: 1.12, name: "Moon Bridge", goal: [5000, 12500, 24000] },
  { place: "docks", seed: 27, size: 1.12, name: "Crane Yard", goal: [5500, 14000, 26000] },
  { place: "city", seed: 33, size: 1.25, name: "Glass Canyon", goal: [6500, 16000, 29000] },
  { place: "hills", seed: 41, size: 1.25, name: "Maple Spine", goal: [7500, 18000, 32000] },
  { place: "docks", seed: 52, size: 1.25, name: "Last Container", goal: [9000, 21000, 37000] },
];
const LOOK: Record<Place, { top: string; low: string; ground: string; a: string; b: string; sun: string; power: number }> = {
  city: { top: "#070a26", low: "#3a1a55", ground: "#12111f", a: "#ff2f8e", b: "#22d8ff", sun: "#a9b8ff", power: 0.9 },
  docks: { top: "#0a1830", low: "#5a3320", ground: "#16181f", a: "#ff8a1e", b: "#3affc8", sun: "#ffc890", power: 1 },
  hills: { top: "#0a1538", low: "#2c4a78", ground: "#142018", a: "#ff4a3a", b: "#ffc45a", sun: "#bcd2ff", power: 1.4 },
};
const PAINT: Record<string, { body: string; trim: string; glow: string }> = {
  ember: { body: "#ff3a24", trim: "#14151c", glow: "#ff7a2a" },
  frost: { body: "#e9f2ff", trim: "#1a2440", glow: "#35d0ff" },
  grape: { body: "#6a22e8", trim: "#1a1028", glow: "#ff3fd0" },
  gold: { body: "#ffb400", trim: "#17130c", glow: "#ffe06a" },
};

/* ---------- track ---------- */
interface Pt { x: number; z: number; tx: number; tz: number; k: number }
/** A closed loop with no corner too tight and no two bits of road too close together. */
function layout(seed: number, size: number): Pt[] {
  for (let s = seed; ; s += 97) {
    const q = seeded(s), n = 8 + Math.floor(q() * 3), c: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (q() - 0.5) * 0.42, r = (i % 2 ? 58 + q() * 46 : 108 + q() * 52) * size;
      c.push(new THREE.Vector3(Math.cos(a) * r * 1.18, 0, Math.sin(a) * r));
    }
    const cv = new THREE.CatmullRomCurve3(c, true, "centripetal"), len = cv.getLength(), m = Math.round(len / 2), p = cv.getSpacedPoints(m).slice(0, m);
    const t = p.map((a, i) => {
      const b = p[(i + 1) % m], d = Math.hypot(b.x - a.x, b.z - a.z);
      return { x: a.x, z: a.z, tx: (b.x - a.x) / d, tz: (b.z - a.z) / d, k: 0 };
    });
    for (let i = 0; i < m; i++) {
      const a = t[(i - 3 + m) % m], b = t[(i + 3) % m];
      t[i].k = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / 12;
    }
    let ok = t.every((a) => Math.abs(a.k) < 1 / 25);
    for (let i = 0; ok && i < m; i += 3) for (let j = i + 22; j < m; j += 3) if (Math.min(j - i, m - j + i) > 22 && Math.hypot(t[i].x - t[j].x, t[i].z - t[j].z) < 30) ok = false;
    if (ok) return t;
  }
}
/** Flat or upright strip along the road between two offsets. */
function ribbon(t: Pt[], a: (i: number) => [number, number], b: (i: number) => [number, number], from = 0, to = t.length, rep = 1 / 7) {
  const p: number[] = [], uv: number[] = [], ix: number[] = [], m = t.length;
  for (let i = from; i <= to; i++) {
    const q = t[((i % m) + m) % m], e = t[(((i - 1) % m) + m) % m], nx = -(q.tz + e.tz) / 2, nz = (q.tx + e.tx) / 2;
    for (const [k, [o, y]] of [a(i), b(i)].entries()) {
      p.push(q.x + nx * o, y, q.z + nz * o);
      uv.push(k, i * 2 * rep);
    }
    if (i < to) {
      const v = (i - from) * 2;
      ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/* ---------- car ---------- */
/** Skin stretched over cross-sections: [z, half width, bottom, shoulder, top, top half width]. */
function loft(sec: number[][], color: string) {
  const pos: number[] = [], ix: number[] = [], R = 15;
  const ring = ([z, w, y0, y1, y2, tw]: number[]) => {
    for (let i = 0; i < R; i++) {
      const a = (i / (R - 1)) * 2 - 1, s = Math.sign(a), k = Math.abs(a);
      let x: number, y: number;
      if (k < 0.45) {
        x = tw * (k / 0.45);
        y = y2 + 0.025 * (1 - (k / 0.45) ** 2);
      } else if (k < 0.72) {
        const t = (k - 0.45) / 0.27;
        x = lerp(tw, w, Math.sin((t * Math.PI) / 2));
        y = lerp(y2, y1, 1 - Math.cos((t * Math.PI) / 2));
      } else {
        const t = (k - 0.72) / 0.28;
        x = w - t * t * 0.07;
        y = lerp(y1, y0, t);
      }
      pos.push(s * x, y, z);
    }
  };
  sec.forEach(ring);
  for (let j = 0; j < sec.length - 1; j++) for (let i = 0; i < R - 1; i++) {
    const a = j * R + i;
    ix.push(a, a + R, a + 1, a + 1, a + R, a + R + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return paint(g, color);
}
class Car {
  root = new THREE.Group();
  tilt = new THREE.Group();
  wheels: THREE.Group[] = [];
  brake: THREE.Mesh;
  flames: THREE.Mesh[] = [];
  constructor(c: { body: string; trim: string; glow: string }, glowTex: THREE.Texture) {
    const b = [
      [-2.28, 0.62, 0.3, 0.44, 0.52, 0.45], [-2.2, 0.8, 0.22, 0.5, 0.6, 0.55], [-1.95, 0.92, 0.2, 0.56, 0.68, 0.66], [-1.4, 0.99, 0.2, 0.66, 0.76, 0.72], [-0.8, 0.95, 0.2, 0.68, 0.84, 0.72],
      [0, 0.93, 0.2, 0.7, 0.88, 0.72], [0.8, 0.97, 0.2, 0.74, 0.9, 0.72], [1.35, 1.03, 0.22, 0.78, 0.92, 0.74], [1.9, 0.98, 0.28, 0.76, 0.93, 0.7], [2.16, 0.9, 0.34, 0.72, 0.9, 0.66], [2.22, 0.84, 0.4, 0.68, 0.82, 0.6],
    ];
    const body = [loft(b, c.body)], dark = [] as THREE.BufferGeometry[], lamp: THREE.BufferGeometry[] = [], tail: THREE.BufferGeometry[] = [];
    // Roof skin, pillars and glass.
    body.push(loft([[-0.28, 0.6, 1.2, 1.25, 1.3, 0.46], [0.1, 0.62, 1.22, 1.29, 1.35, 0.48], [0.55, 0.61, 1.2, 1.28, 1.34, 0.47], [0.85, 0.58, 1.16, 1.22, 1.28, 0.44]], c.body));
    dark.push(loft([[-1.05, 0.68, 0.72, 0.78, 0.84, 0.6], [-0.62, 0.7, 0.72, 0.98, 1.06, 0.54], [-0.28, 0.7, 0.72, 1.15, 1.26, 0.47], [0.1, 0.71, 0.72, 1.2, 1.3, 0.48], [0.6, 0.71, 0.72, 1.18, 1.28, 0.47], [1.1, 0.7, 0.74, 1.04, 1.13, 0.5], [1.65, 0.68, 0.76, 0.86, 0.94, 0.58]], "#0b1220"));
    body.push(soft(0.26, 0.13, 0.2, 0.05, c.body, [-0.95, 0.98, -0.62]), soft(0.26, 0.13, 0.2, 0.05, c.body, [0.95, 0.98, -0.62]));
    // Splitter, skirts, diffuser, big wing.
    dark.push(soft(1.75, 0.05, 0.5, 0.02, c.trim, [0, 0.2, -2.15]), soft(0.1, 0.1, 2, 0.04, c.trim, [-0.98, 0.22, 0]), soft(0.1, 0.1, 2, 0.04, c.trim, [0.98, 0.22, 0]), soft(1.5, 0.24, 0.16, 0.05, c.trim, [0, 0.36, 2.2]));
    for (const x of [-0.45, -0.15, 0.15, 0.45]) dark.push(box(0.04, 0.2, 0.3, c.trim, [x, 0.28, 2.18]));
    dark.push(soft(1.9, 0.05, 0.4, 0.02, c.trim, [0, 1.38, 1.98], [0.12, 0, 0]), box(0.05, 0.5, 0.2, c.trim, [-0.5, 1.14, 1.95]), box(0.05, 0.5, 0.2, c.trim, [0.5, 1.14, 1.95]), box(0.04, 0.24, 0.46, c.trim, [-0.95, 1.36, 1.98]), box(0.04, 0.24, 0.46, c.trim, [0.95, 1.36, 1.98]));
    dark.push(soft(0.95, 0.16, 0.1, 0.04, "#08090d", [0, 0.36, -2.24]), soft(0.5, 0.03, 0.5, 0.01, c.trim, [0, 0.79, -1.35], [-0.12, 0, 0]));
    // Arches sit proud of the body so the wheels look tucked in.
    for (const s of [-1, 1]) for (const z of [-1.38, 1.36]) dark.push(paint(new THREE.TorusGeometry(0.42, 0.055, 8, 22, Math.PI), c.trim, [s * 0.97, 0.37, z], [0, Math.PI / 2, 0]), cyl(0.41, 0.41, 0.16, 22, "#050507", [s * 0.92, 0.38, z], [0, 0, Math.PI / 2]));
    for (const s of [-1, 1]) {
      lamp.push(soft(0.44, 0.075, 0.12, 0.03, "#ffffff", [s * 0.6, 0.57, -2.13], [0.3, s * -0.28, s * -0.1]), soft(0.2, 0.05, 0.06, 0.02, "#ffffff", [s * 0.62, 0.36, -2.22], [0, s * -0.3, 0]));
      dark.push(cyl(0.075, 0.075, 0.2, 14, "#8d95a3", [s * 0.36, 0.3, 2.3], [Math.PI / 2, 0, 0]), cyl(0.055, 0.055, 0.21, 14, "#111111", [s * 0.36, 0.3, 2.3], [Math.PI / 2, 0, 0]));
    }
    tail.push(soft(1.56, 0.075, 0.08, 0.03, "#ffffff", [0, 0.74, 2.215]), soft(0.42, 0.13, 0.08, 0.04, "#ffffff", [-0.6, 0.72, 2.2]), soft(0.42, 0.13, 0.08, 0.04, "#ffffff", [0.6, 0.72, 2.2]));
    const skin = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
    this.tilt.add(mesh(bake(body), skin), mesh(bake(dark), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.3, side: THREE.DoubleSide })));
    this.tilt.add(mesh(bake(lamp), new THREE.MeshBasicMaterial({ color: new THREE.Color("#eaf4ff").multiplyScalar(3.4) }), false));
    this.brake = mesh(bake(tail), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff1a2a").multiplyScalar(2) }), false);
    this.tilt.add(this.brake);
    for (const s of [-1, 1]) {
      const f = mesh(paint(new THREE.ConeGeometry(0.07, 0.6, 10), "#ffffff", [0, 0, 0.3], [Math.PI / 2, 0, 0]), new THREE.MeshBasicMaterial({ color: new THREE.Color("#5ab8ff").multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), false);
      f.position.set(s * 0.36, 0.3, 2.4);
      this.flames.push(f);
      this.tilt.add(f);
    }
    const rim = [cyl(0.36, 0.36, 0.28, 26, "#0c0d11", [0, 0, 0], [0, 0, Math.PI / 2]), cyl(0.27, 0.27, 0.285, 22, "#23262e", [0, 0, 0], [0, 0, Math.PI / 2])];
    for (let i = 0; i < 5; i++) rim.push(box(0.3, 0.5, 0.055, c.glow, [0, 0, 0], [(i / 5) * Math.PI, 0, 0]));
    const wg = bake(rim);
    for (const z of [-1.38, 1.36]) for (const s of [-1, 1]) {
      const w = new THREE.Group(), r = mesh(wg, mat.gloss);
      w.add(r);
      w.position.set(s * 0.9, 0.36, z);
      this.wheels.push(w);
      this.root.add(w);
    }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(c.glow).multiplyScalar(0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    under.position.y = 0.04;
    under.name = "under";
    this.root.add(this.tilt, under);
  }
  pose(steer: number, spin: number, roll: number, dive: number) {
    this.wheels.forEach((w, i) => {
      w.rotation.y = i < 2 ? -steer * 0.6 : 0;
      w.children[0].rotation.x = spin * (i < 2 ? 1 : 1.35);
    });
    this.tilt.rotation.set(dive, 0, roll);
    this.tilt.position.y = 0.02;
  }
}

/* ---------- scenery ---------- */
const SIGNS = ["RAMEN", "HOTEL", "ARCADE", "24H", "DRIFT", "OPEN", "KARAOKE", "TAXI", "BOWL", "GARAGE", "CLUB", "TYRES"];
function signTex() {
  return tex(1024, 768, (g) => {
    g.fillStyle = "#07060d";
    g.fillRect(0, 0, 1024, 768);
    const C = ["#ff3f9a", "#2fe0ff", "#ffd23f", "#8cff5a", "#ff6a2a", "#c07bff"];
    SIGNS.forEach((s, i) => {
      const x = (i % 3) * 341, y = Math.floor(i / 3) * 192, c = C[i % 6];
      g.strokeStyle = c;
      g.lineWidth = 8;
      g.beginPath();
      g.roundRect(x + 14, y + 14, 313, 164, 24);
      g.stroke();
      label(g, s, x + 170, y + 98, Math.min(104, 480 / s.length), "#ffffff", "");
      g.globalCompositeOperation = "multiply";
      g.fillStyle = c;
      g.globalAlpha = 0.55;
      g.fillRect(x + 20, y + 20, 300, 150);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    });
  });
}
/** Four lit shop windows with goods, people and doors in silhouette. */
function shopTex() {
  return tex(512, 512, (g) => {
    const q = seeded(12);
    [["#ffb45a", "#ff7a3a"], ["#62c8ff", "#2a6ad8"], ["#ff86c4", "#b03aa0"], ["#ffe6a8", "#d8923a"]].forEach(([a, b], i) => {
      const y = i * 128, l = g.createLinearGradient(0, y, 0, y + 128);
      l.addColorStop(0, a);
      l.addColorStop(1, b);
      g.fillStyle = l;
      g.fillRect(0, y, 512, 128);
      g.fillStyle = "rgba(20,8,30,.62)";
      for (const sy of [46, 78]) {
        g.fillRect(20, y + sy, 330, 4);
        for (let x = 26; x < 340; x += 10 + q() * 16) g.fillRect(x, y + sy - 8 - q() * 16, 6 + q() * 8, 26);
      }
      for (const x of [300 + q() * 40, 120 + q() * 80]) {
        g.beginPath();
        g.arc(x, y + 52, 11, 0, 7);
        g.roundRect(x - 15, y + 64, 30, 70, 10);
        g.fill();
      }
      g.fillStyle = "#14101f";
      for (const x of [0, 176, 360, 504]) g.fillRect(x, y, 8, 128);
      g.fillRect(0, y, 512, 7);
      g.fillRect(0, y + 116, 512, 12);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.fillRect(372, y + 12, 124, 104);
    });
  });
}
function facade(seed: number, warm: string, cool: string) {
  const q = seeded(seed), lit: [number, number, string][] = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (q() < 0.42) lit.push([x, y, q() < 0.7 ? warm : cool]);
  const wall = tex(256, 512, (g) => {
    g.fillStyle = "#2a2a3c";
    g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = "#0e1526";
      g.fillRect(x * 32 + 5, y * 32 + 6, 22, 21);
    }
  });
  const glow = tex(256, 512, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 512);
    for (const [x, y, c] of lit) {
      g.globalAlpha = 0.35 + q() * 0.65;
      g.fillStyle = c;
      g.fillRect(x * 32 + 6, y * 32 + 7, 20, 19);
      g.globalAlpha = 0.5;
      g.fillStyle = "#000";
      if (q() < 0.5) g.fillRect(x * 32 + 6, y * 32 + 7, 20, 4 + q() * 10);
      g.globalAlpha = 1;
    }
  });
  return new THREE.MeshStandardMaterial({ map: wall, emissiveMap: glow, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 1.5, roughness: 0.5, metalness: 0.2 });
}
/** Box with windows the same size on every building, and a plain roof. */
function block(w: number, h: number, d: number, x: number, z: number, ry: number, off: number) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), u = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < u.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, 0.004, 0.004);
    else u.setXY(i, off + (Math.round((u.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? d : w)) / 2.4) / 8), (Math.round((u.getY(i) * h) / 2.6) / 16));
  }
  return g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, h / 2, z));
}

export function create(h: Host): Game {
  const st = new Stage(h, { raw: true, sky: ["#070a26", "#3a1a55"], fog: [60, 330], fov: 58, sun: { dir: [-18, 30, -14], area: 20, power: 0.9 }, ambient: { sky: "#8ea2ff", ground: "#2a1a3a", power: 0.55 } });
  const glow = new Glow(st, 0.5, 0.55, 1, 1.12), ui = new Overlay(h), S = st.scene;
  const freeEnv = reflections(st, "#10163a", "#05050c", [["#ff3f9a", 5], ["#dfe8ff", 9], ["#22d8ff", 6], ["#ffffff", 7], ["#ff8a1e", 5], ["#8a7bff", 6]], 0.75);
  const smoke = new Puffs(S, 320), spark = new Puffs(S, 160, true);
  const halo = tex(128, 128, (g) => {
    const q = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    q.addColorStop(0, "rgba(255,255,255,1)");
    q.addColorStop(0.35, "rgba(255,255,255,.42)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 128, 128);
  });
  const signs = signTex(), fronts = shopTex(), faces = [facade(3, "#ffc66a", "#9fe0ff"), facade(9, "#ffe2a8", "#ff8ad0"), facade(17, "#a8d8ff", "#ffd28a")];
  const dull = new THREE.MeshLambertMaterial({ vertexColors: true }), lights = faces.map((f) => new THREE.MeshBasicMaterial({ map: f.emissiveMap, color: new THREE.Color(1.3, 1.3, 1.3) }));
  const beam = new THREE.SpotLight("#dfeaff", 260, 62, 0.5, 0.7, 1.5);
  S.add(beam, beam.target);
  /* Everything that changes with the track. `deep` is its reflection in the wet road. */
  const world = new THREE.Group(), deep = new THREE.Group();
  deep.scale.y = -1;
  S.add(world, deep);
  const add = (m: THREE.Object3D, both = false) => {
    world.add(m);
    if (!both) return;
    // Seen through a wet road, the reflection can do with simpler shading.
    const d = m.clone();
    d.traverse((o) => {
      const q = o as THREE.Mesh, w = q.material as THREE.Material;
      if (w === mat.solid) q.material = dull;
      const f = faces.indexOf(w as THREE.MeshStandardMaterial);
      if (f >= 0) q.material = lights[f];
      q.castShadow = false;
    });
    deep.add(d);
  };
  let T: Pt[] = [], zones: [number, number][] = [], built = -1;
  const ev = () => EVENTS[(h.level - 1) % EVENTS.length];

  function build() {
    if (built === h.level) return;
    built = h.level;
    for (const g of [world, deep]) {
      g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      g.clear();
    }
    const e = ev(), L = LOOK[e.place], q = seeded(e.seed * 7 + 1);
    T = layout(e.seed, e.size);
    const m = T.length, at = (i: number, o: number): [number, number, number] => {
      const p = T[((i % m) + m) % m];
      return [p.x - p.tz * o, p.z + p.tx * o, Math.atan2(p.tx, p.tz)];
    };
    st.setSky(L.top, L.low);
    st.sun.color.set(L.sun);
    st.sun.intensity = L.power;
    const fog = S.fog as THREE.Fog;
    fog.color.set(L.low).multiplyScalar(0.62);

    /* road */
    const rd = tex(512, 1024, (g) => {
      const n = seeded(5);
      g.fillStyle = "#23252f";
      g.fillRect(0, 0, 512, 1024);
      for (let i = 0; i < 16000; i++) {
        g.fillStyle = n() > 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.12)";
        g.fillRect(n() * 512, n() * 1024, 2, 2);
      }
      g.strokeStyle = "rgba(0,0,0,.35)";
      g.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        let x = n() * 512, y = n() * 1024;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < 8; k++) g.lineTo((x += n() * 60 - 30), (y += n() * 50));
        g.stroke();
      }
      g.fillStyle = "#e8e6f2";
      g.fillRect(22, 0, 7, 1024);
      g.fillRect(483, 0, 7, 1024);
      g.fillStyle = "#ffc93a";
      for (let y = 0; y < 1024; y += 256) g.fillRect(252, y + 40, 8, 130);
    });
    // Puddles are where the road lets the reflection through.
    const wet = tex(256, 512, (g) => {
      const n = seeded(e.seed);
      g.fillStyle = e.place === "city" ? "#dcdcdc" : "#e4e4e4";
      g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 34; i++) {
        const x = n() * 256, y = n() * 512, r = 14 + n() * 52;
        for (const dy of [-512, 0, 512]) {
          const c = g.createRadialGradient(x, y + dy, 0, x, y + dy, r);
          c.addColorStop(0, "rgba(70,70,70,.75)");
          c.addColorStop(0.6, "rgba(80,80,80,.5)");
          c.addColorStop(1, "rgba(90,90,90,0)");
          g.fillStyle = c;
          g.fillRect(x - r, y + dy - r, r * 2, r * 2);
        }
      }
    });
    wet.repeat.set(1, 0.31);
    // Read as plain numbers, not as a colour.
    wet.colorSpace = THREE.NoColorSpace;
    const road = new THREE.Mesh(ribbon(T, () => [-W - 1, 0], () => [W + 1, 0], 0, m, 1 / 28), new THREE.MeshStandardMaterial({ map: rd, alphaMap: wet, transparent: true, roughness: 0.42, metalness: 0.1, envMapIntensity: 0.5 }));
    road.receiveShadow = true;
    road.renderOrder = -2;
    add(road);
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.low).multiplyScalar(0.1) }));
    pit.position.y = -90;
    add(pit);
    // Ground with a hole where the road is.
    const poly = (o: number) => T.map((_, i) => at(i, o)).map(([x, z]) => new THREE.Vector2(x, -z));
    const area = (p: THREE.Vector2[]) => Math.abs(THREE.ShapeUtils.area(p));
    const sides = [poly(W + 0.9), poly(-W - 0.9)].sort((a, b) => area(b) - area(a));
    const out = new THREE.Shape([new THREE.Vector2(-700, -700), new THREE.Vector2(700, -700), new THREE.Vector2(700, 700), new THREE.Vector2(-700, 700)]);
    out.holes.push(new THREE.Path(sides[0]));
    const gm = new THREE.MeshStandardMaterial({ color: L.ground, roughness: 0.85, envMapIntensity: 0.3 });
    for (const s of [out, new THREE.Shape(sides[1])]) {
      const g = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), gm);
      g.position.y = 0.02;
      g.receiveShadow = true;
      add(g);
    }

    /* barriers with a strip of light */
    for (const s of [-1, 1]) {
      const c = s > 0 ? L.a : L.b, w = tex(64, 32, (g) => {
        g.fillStyle = "#3b3e4c";
        g.fillRect(0, 0, 64, 32);
        g.fillStyle = "#23252f";
        g.fillRect(0, 0, 3, 32);
        g.fillRect(0, 26, 64, 6);
      });
      w.rotation = Math.PI / 2;
      const wall = new THREE.Mesh(ribbon(T, () => [s * WALL, 0], () => [s * WALL, 0.95]), new THREE.MeshStandardMaterial({ map: w, roughness: 0.5, side: THREE.DoubleSide }));
      const top = new THREE.Mesh(ribbon(T, () => [s * WALL, 0.95], () => [s * (WALL + 0.35), 0.95]), new THREE.MeshStandardMaterial({ color: "#555a6c", side: THREE.DoubleSide }));
      const neon = new THREE.Mesh(ribbon(T, () => [s * (WALL - 0.03), 0.62], () => [s * (WALL - 0.03), 0.76]), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2), side: THREE.DoubleSide }));
      add(wall, true);
      add(top);
      add(neon, true);
      const wash = new THREE.Mesh(ribbon(T, () => [s * WALL, 0.03], () => [s * (WALL - 3), 0.03]), new THREE.MeshBasicMaterial({ map: tex(64, 4, (g) => {
        const k = g.createLinearGradient(0, 0, 64, 0);
        k.addColorStop(0, c);
        k.addColorStop(1, "#000000");
        g.fillStyle = k;
        g.fillRect(0, 0, 64, 4);
      }), transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      add(wash);
    }

    /* drift zones on the outside of the big corners */
    zones = [];
    for (let i = 0; i < m; i++) if (Math.abs(T[i].k) > 1 / 46 && [...Array(9)].every((_, k) => Math.abs(T[i].k) >= Math.abs(T[(i + k - 4 + m) % m].k)) && i > 12 && i < m - 16 && zones.every(([a]) => Math.abs(a + 8 - i) > 34)) zones.push([i - 8, i + 10]);
    const chev = tex(128, 128, (g) => {
      g.fillStyle = "rgba(255,255,255,.2)";
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = "rgba(255,255,255,.9)";
      for (const y of [0, 64]) {
        g.beginPath();
        [[14, y], [64, y + 34], [114, y], [114, y + 22], [64, y + 56], [14, y + 22]].forEach(([a, b]) => g.lineTo(a, b));
        g.fill();
      }
    });
    zones.forEach(([a, b]) => {
      // Positive bend turns right, so the outside is on the left.
      const s = -Math.sign(T[(a + 8 + m) % m].k);
      add(new THREE.Mesh(ribbon(T, () => [s * (W - 0.1), 0.035], () => [s * (W - 4.3), 0.035], a, b, 1 / 3.4), new THREE.MeshBasicMaterial({ map: chev, color: new THREE.Color(L.b).multiplyScalar(0.95), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
    });

    /* start gantry */
    {
      const [x, z, r] = at(4, 0), g = new THREE.Group(), P = "#2b2f40";
      g.add(mesh(bake([box(0.5, 7, 0.5, P, [-10.4, 3.5, 0]), box(0.5, 7, 0.5, P, [10.4, 3.5, 0]), box(21.4, 1.7, 0.5, "#10121c", [0, 6.6, 0])])));
      const bt = tex(1024, 80, (c) => {
        c.fillStyle = "#08080f";
        c.fillRect(0, 0, 1024, 80);
        for (let i = 0; i < 64; i++) {
          c.fillStyle = i % 2 ? "#ffffff" : "#111111";
          c.fillRect(i * 16, 0, 16, 8);
          c.fillRect(i * 16 + (i % 2 ? -16 : 16), 72, 16, 8);
        }
        label(c, e.name.toUpperCase(), 512, 42, 52, "#ffffff", "");
      });
      for (const k of [0, Math.PI]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(21, 1.55), new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color(L.b).lerp(new THREE.Color("#fff"), 0.4).multiplyScalar(1.5) }));
        b.position.set(0, 6.6, k ? -0.27 : 0.27);
        b.rotation.y = k;
        g.add(b);
      }
      g.position.set(x, 0, z);
      g.rotation.y = r;
      add(g, true);
    }

    /* roadside */
    const clear = (x: number, z: number, r: number) => T.every((p) => Math.hypot(p.x - x, p.z - z) > r);
    const solid: THREE.BufferGeometry[] = [], lit: THREE.BufferGeometry[] = [], pools: THREE.BufferGeometry[] = [], flares: number[] = [], towers: THREE.BufferGeometry[][] = [[], [], []], plates: THREE.BufferGeometry[] = [], shops: THREE.BufferGeometry[] = [];
    const shift = (g: THREE.BufferGeometry, x: number, y: number, z: number, r = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(r).setPosition(x, y, z));
    const pool = (x: number, z: number, r: number) => {
      const g = new THREE.PlaneGeometry(r, r).rotateX(-Math.PI / 2);
      pools.push(shift(g, x, 0.045, z));
    };
    const lampC = e.place === "city" ? "#cfe2ff" : e.place === "docks" ? "#ffb45a" : "#ffce7a";
    for (let i = 0, s = 1; i < m; i += 15, s = -s) {
      const [x, z, r] = at(i, s * (WALL + 1.1));
      if (e.place === "hills") {
        // Paper lanterns on posts.
        solid.push(shift(bake([cyl(0.09, 0.12, 3.4, 8, "#5a2c20", [0, 1.7, 0]), box(0.9, 0.1, 0.1, "#5a2c20", [s * 0.35, 3.3, 0])]), x, 0, z, r));
        const [lx, lz] = at(i, s * (WALL + 0.35));
        lit.push(shift(bake([ball(0.42, "#ffb04a", [0, 0, 0], [1, 1.2, 1], 12)]), lx, 2.7, lz));
        flares.push(lx, 2.7, lz);
        pool(...(at(i, s * (WALL - 3)).slice(0, 2) as [number, number]), 13);
      } else {
        solid.push(shift(bake([cyl(0.09, 0.14, 7.6, 8, "#454a5c", [0, 3.8, 0]), box(3.2, 0.1, 0.14, "#454a5c", [s * 1.5, 7.6, 0]), box(1.1, 0.16, 0.42, "#454a5c", [s * 2.9, 7.58, 0])]), x, 0, z, r));
        const [lx, lz] = at(i, s * (WALL - 1.8));
        lit.push(shift(box(0.95, 0.06, 0.32, lampC), lx, 7.46, lz, r));
        flares.push(lx, 7.4, lz);
        pool(lx, lz, 17);
      }
    }
    if (e.place === "city") {
      for (let i = 0; i < m; i += 9) for (const s of [-1, 1]) for (const row of [0, 1]) {
        const w = 11 + q() * 7, d = 11 + q() * 6, ht = (row ? 34 : 12) + q() * (row ? 46 : 26), [x, z, r] = at(i + row * 4, s * (WALL + 5 + d / 2 + row * 20));
        if (!clear(x, z, WALL + 3 + d * 0.62)) continue;
        const k = Math.floor(q() * 3);
        towers[k].push(block(d, ht, w, x, z, r, Math.floor(q() * 8) / 8));
        solid.push(shift(box(d + 0.5, 0.5, w + 0.5, "#1d1e2b"), x, ht, z, r));
        if (!row) {
          solid.push(shift(box(d + 1, 0.24, w * 0.9, pick(["#7a2340", "#1f4a66", "#5a4a1e"])), x, 4, z, r));
          // Neon on the side facing the road.
          const t = Math.floor(q() * 12), big = q() < 0.45, sw = big ? 7 : 5, sh = sw * 0.56, g = new THREE.PlaneGeometry(sw, sh), u = g.attributes.uv;
          for (let v = 0; v < 4; v++) u.setXY(v, ((t % 3) + u.getX(v)) / 3, 1 - (Math.floor(t / 3) + 1 - u.getY(v)) / 4);
          g.rotateY((s * Math.PI) / 2).translate(s * (d / 2 + 0.6), 0, 0);
          plates.push(shift(g, x, 6.4 + q() * 5, z, r));
          // Shop front glow.
          const sg = new THREE.PlaneGeometry(w * 0.74, 2.7), su = sg.attributes.uv, sk = Math.floor(q() * 4);
          for (let v = 0; v < 4; v++) su.setY(v, (sk + su.getY(v)) / 4);
          shops.push(shift(sg.rotateY((s * Math.PI) / 2).translate(s * (d / 2 + 0.06), 0, 0), x, 2, z, r));
          const [gx, gz] = at(i, s * (WALL + 3.4));
          pool(gx, gz, 12);
        }
      }
    } else if (e.place === "docks") {
      const C = ["#b8432e", "#2a6a9a", "#3a8a62", "#c98a2a", "#7a7f8c", "#8a3a6a"];
      for (let i = 0; i < m; i += 7) for (const s of [-1, 1]) for (const row of [0, 1]) {
        const [x, z, r] = at(i, s * (WALL + 6 + row * 11)), n = 1 + Math.floor(q() * (3 + row * 2));
        if (!clear(x, z, WALL + 4.4) || q() < 0.18) continue;
        for (let k = 0; k < n; k++) {
          const c = pick(C), p = [box(2.9, 2.9, 12, c, [0, 1.5 + k * 3, 0])];
          for (let y = -5.4; y < 5.6; y += 1.2) p.push(box(3.02, 2.6, 0.28, "#" + new THREE.Color(c).multiplyScalar(0.72).getHexString(), [0, 1.5 + k * 3, y]));
          solid.push(shift(bake(p), x, 0, z, r + (q() - 0.5) * 0.08));
        }
      }
      for (let i = 20; i < m; i += Math.floor(m / 6)) {
        const s = i % 2 ? 1 : -1, [x, z, r] = at(i, s * (WALL + 34));
        if (!clear(x, z, WALL + 14)) continue;
        const O = "#d8622a", p = [-7, 7].flatMap((a) => [-6, 6].map((b) => box(1.1, 30, 1.1, O, [a, 15, b])));
        p.push(box(16, 1.4, 1.4, O, [0, 30, -6]), box(16, 1.4, 1.4, O, [0, 30, 6]), box(54, 1.8, 2, O, [s * 12, 32, 0]), box(3, 2.4, 3, "#e8e6e0", [s * 20, 30, 0]), box(0.1, 16, 0.1, "#111111", [s * 20, 21, 0]), box(1.2, 11, 1.2, O, [0, 37, 0]));
        solid.push(shift(bake(p), x, 0, z, r));
        for (const a of [-38, -12, 14]) {
          const g = shift(box(0.9, 0.4, 0.9, "#ff5a3a", [s * 12 + a + 12, 33.4, 0]), x, 0, z, r);
          lit.push(g);
        }
      }
      for (let i = 9; i < m; i += 38) {
        const [x, z] = at(i, (i % 4 ? 1 : -1) * (WALL + 14));
        if (clear(x, z, WALL + 7)) towers[1].push(block(12, 9, 18, x, z, at(i, 0)[2], 0));
      }
    } else {
      const leaf = ["#1c5a44", "#23694a", "#ffa6c8", "#d9532e"];
      for (let i = 0; i < 620; i++) {
        const a = Math.floor(q() * m), [x, z] = at(a, (q() < 0.5 ? 1 : -1) * (WALL + 3.5 + q() * q() * 95));
        if (!clear(x, z, WALL + 2.6)) continue;
        const k = q(), s = 1.2 + q() * 1.5;
        solid.push(shift(k < 0.62 ? bake([cyl(0.16, 0.24, 1, 5, "#3b2a24", [0, 0.5, 0]), cyl(0.02, 1.5, 2.6, 7, leaf[i % 2], [0, 2, 0]), cyl(0.02, 1.1, 2.2, 7, leaf[(i + 1) % 2], [0, 3.4, 0])]) : bake([cyl(0.14, 0.24, 1.8, 5, "#4a3028", [0, 0.9, 0]), rock(1.25, leaf[k < 0.84 ? 2 : 3], [0, 2.6, 0]), rock(0.95, leaf[k < 0.84 ? 2 : 3], [0.8, 2.1, 0.2], [1, 0, 0]), rock(0.9, leaf[k < 0.84 ? 2 : 3], [-0.7, 2.3, -0.4], [0, 1, 0])]), x, 0, z, q() * 6).applyMatrix4(new THREE.Matrix4().makeTranslation(-x, 0, -z)).applyMatrix4(new THREE.Matrix4().makeScale(s, s, s)).applyMatrix4(new THREE.Matrix4().makeTranslation(x, 0, z)));
      }
      // Red gates over the road, and mountains behind.
      for (let i = Math.floor(m / 8); i < m; i += Math.floor(m / 4)) {
        const [x, z, r] = at(i, 0), R = "#d8321e";
        solid.push(shift(bake([cyl(0.42, 0.5, 8.4, 12, R, [-10.6, 4.2, 0]), cyl(0.42, 0.5, 8.4, 12, R, [10.6, 4.2, 0]), box(25, 0.8, 0.9, R, [0, 8.6, 0]), box(26.4, 0.4, 1.3, "#191420", [0, 9.15, 0]), box(22, 0.6, 0.6, R, [0, 6.9, 0]), box(0.5, 1.2, 0.7, R, [0, 7.7, 0])]), x, 0, z, r));
        for (const o of [-6, 6]) {
          const [lx, lz] = at(i, o);
          lit.push(shift(ball(0.5, "#ffb04a", [0, 0, 0], [1, 1.25, 1], 12), lx, 5.9, lz));
          flares.push(lx, 5.9, lz);
          pool(lx, lz, 12);
        }
      }
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU, d = 300 + q() * 60, s = 50 + q() * 60;
        solid.push(paint(new THREE.ConeGeometry(s, s * (0.9 + q() * 0.6), 7), i % 2 ? "#16264a" : "#1b2e57", [Math.cos(a) * d, s * 0.3, Math.sin(a) * d], [0, q() * 6, 0]));
      }
    }
    add(mesh(bake(solid), mat.solid, true, false), true);
    const lm = mesh(bake(lit), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.3, 2.3, 2.3) }), false);
    add(lm, true);
    towers.forEach((t, i) => t.length && add(mesh(mergeGeometries(t)!, faces[i], false), true));
    if (plates.length) add(mesh(mergeGeometries(plates)!, new THREE.MeshBasicMaterial({ map: signs, color: new THREE.Color(1.9, 1.9, 1.9), side: THREE.DoubleSide }), false), true);
    if (shops.length) add(mesh(mergeGeometries(shops)!, new THREE.MeshBasicMaterial({ map: fronts, color: new THREE.Color(1.15, 1.15, 1.15) }), false), true);
    add(mesh(mergeGeometries(pools)!, new THREE.MeshBasicMaterial({ map: halo, color: new THREE.Color(lampC).multiplyScalar(0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), false));
    const fg = new THREE.BufferGeometry();
    fg.setAttribute("position", new THREE.Float32BufferAttribute(flares, 3));
    add(new THREE.Points(fg, new THREE.PointsMaterial({ map: halo, color: new THREE.Color(lampC).multiplyScalar(0.8), size: e.place === "hills" ? 4 : 5.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), true);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(20, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(e.place === "docks" ? "#ffcf9a" : "#eef3ff").multiplyScalar(1.5), fog: false }));
    moon.position.set(-190, 150, -330);
    moon.lookAt(0, 0, 0);
    add(moon);
    const sg = new THREE.BufferGeometry(), sp: number[] = [];
    for (let i = 0; i < 500; i++) {
      const a = q() * TAU, y = 0.12 + q() * 0.85, r = Math.sqrt(1 - y * y);
      sp.push(Math.cos(a) * r * 560, y * 560, Math.sin(a) * r * 560);
    }
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    add(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#cfd8ff", size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
    /* map */
    const xs = T.map((p) => p.x), zs = T.map((p) => p.z);
    box2 = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  }
  let box2 = [0, 1, 0, 1];

  /* skid marks */
  const SK = 700, skP = new Float32Array(SK * 12), skG = new THREE.BufferGeometry(), skI: number[] = [];
  for (let i = 0; i < SK; i++) skI.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  skG.setAttribute("position", new THREE.BufferAttribute(skP, 3));
  skG.setIndex(skI);
  const skid = new THREE.Mesh(skG, new THREE.MeshBasicMaterial({ color: "#020205", transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  skid.frustumCulled = false;
  skid.renderOrder = -1;
  S.add(skid);
  let skN = 0;
  const last: (number[] | null)[] = [null, null];
  /* rain */
  const RN = 420, rp = new Float32Array(RN * 6), rg = new THREE.BufferGeometry(), drops = Array.from({ length: RN }, () => [rand(-22, 22), rand(0, 14), rand(-22, 22)]);
  rg.setAttribute("position", new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: "#a8c4ff", transparent: true, opacity: 0.3 }));
  rain.frustumCulled = false;
  S.add(rain);

  let car: Car, twin: Car, paintKey = "";
  const P = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, r: 0, steer: 0, hold: 0, drift: false, calm: 0, i: 0, d: 0, spin: 0, roll: 0, dive: 0, flame: 0 };
  let lap = 0, done = 0, t = 0, go = 3, score = 0, chain = 0, mult = 1, air = 0, grace = 0, inZone = false, shown = 0, over = false, best = 0, hitT = 0, braking = false, hint = 0, camYaw = 0, fovK = 0, angle = 0;
  const cp = new THREE.Vector3(), look = new THREE.Vector3();
  const btn = { l: false, r: false, a: false, b: false };
  const speed = () => Math.hypot(P.vx, P.vz);

  function dress() {
    if (paintKey === h.skin) return;
    paintKey = h.skin;
    for (const c of [car, twin]) c?.root.removeFromParent();
    const c = PAINT[h.skin] ?? PAINT.ember;
    car = new Car(c, halo);
    twin = new Car(c, halo);
    S.add(car.root, twin.root);
    twin.root.scale.y = -1;
    twin.root.getObjectByName("under")!.visible = false;
    twin.root.traverse((o) => (o.castShadow = false));
  }
  function reset() {
    build();
    dress();
    const p = T[0];
    Object.assign(P, { x: p.x, z: p.z, yaw: Math.atan2(-p.tx, -p.tz), vx: p.tx * 0.1, vz: p.tz * 0.1, r: 0, steer: 0, hold: 0, drift: false, calm: 0, i: 0, d: 0, roll: 0, dive: 0, flame: 0 });
    lap = done = t = score = chain = air = grace = shown = best = hitT = fovK = angle = 0;
    mult = 1;
    go = h.phase === "play" && !h.auto ? 2.6 : 0;
    over = inZone = false;
    hint = 7;
    camYaw = P.yaw;
    skP.fill(0);
    skG.attributes.position.needsUpdate = true;
    last[0] = last[1] = null;
    smoke.clear();
    spark.clear();
    if (!go) {
      P.vx = p.tx * 22;
      P.vz = p.tz * 22;
    }
    place(0);
    cp.copy(look).add(new THREE.Vector3(Math.sin(P.yaw) * 8, 3, Math.cos(P.yaw) * 8));
  }
  function place(dt: number) {
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    for (const k of [car, twin]) {
      k.root.position.set(P.x, 0, P.z);
      k.root.rotation.y = P.yaw;
      k.pose(P.steer, P.spin, P.roll, P.dive);
      (k.brake.material as THREE.MeshBasicMaterial).color.set("#ff1a2a").multiplyScalar(braking ? 5 : 1.7);
      k.flames.forEach((f) => {
        f.visible = P.flame > 0;
        f.scale.set(1, 1, 0.5 + Math.random());
      });
    }
    beam.position.set(P.x - s * 1.6, 1.1, P.z - c * 1.6);
    beam.target.position.set(P.x - s * 24, -0.5, P.z - c * 24);
    look.set(P.x, 1, P.z);
    void dt;
  }
  function locate() {
    const m = T.length;
    let b = P.i, bd = 1e9;
    for (let k = -6; k <= 10; k++) {
      const p = T[(P.i + k + m) % m], d = (p.x - P.x) ** 2 + (p.z - P.z) ** 2;
      if (d < bd) {
        bd = d;
        b = (P.i + k + m) % m;
      }
    }
    const jump = b - P.i;
    done += jump > m / 2 ? jump - m : jump < -m / 2 ? jump + m : jump;
    P.i = b;
    const p = T[b];
    P.d = (P.x - p.x) * -p.tz + (P.z - p.z) * p.tx;
  }
  function bank() {
    if (chain < 1) return;
    const n = Math.round(chain);
    score += n;
    best = Math.max(best, n);
    h.toast(`${n > 9000 ? "Unreal!" : n > 4500 ? "Superb!" : n > 1800 ? "Great!" : "Nice"} +${n.toLocaleString("en")}`, n > 1800);
    h.sound.coin(Math.min(12, mult * 2));
    h.coin(Math.max(1, Math.round(n / 900)));
    chain = 0;
    mult = 1;
    air = 0;
  }
  function controls(dt: number) {
    const i = h.input;
    let s = 0, a = false, b = false;
    if (h.auto) {
      // Aim where the road goes, and throw the back out early for corners.
      const m = T.length, v = Math.max(12, speed()), n = Math.round((v * 0.72) / 2), p = T[(P.i + n) % m], k = T[(P.i + n) % m].k, o = clamp(k * 60, -1, 1) * 4;
      const dir = Math.atan2(-P.vx, -P.vz), to = Math.atan2(-(p.x - p.tz * o - P.x), -(p.z + p.tx * o - P.z)), e = Math.atan2(Math.sin(to - dir), Math.cos(to - dir));
      s = clamp(-e * 3.4, -1, 1);
      a = !P.drift && Math.abs(k) > 1 / 75 && Math.abs(s) > 0.25;
      b = Math.abs(P.d) > 5.8 && v > 19;
    } else {
      s = i.axis;
      a = i.held("Space", "ShiftLeft", "ShiftRight");
      b = i.held("ArrowDown", "KeyS");
      btn.l = btn.r = btn.a = btn.b = false;
      if (i.touch) i.fingers.forEach((f) => {
        if (f.x > h.w / 2) {
          if (Math.hypot(f.x - (h.w - 150), f.y - (h.h - 52)) < 40) b = btn.b = true;
          else a = btn.a = true;
        } else if (f.x < Math.min(110, h.w * 0.25)) {
          s = -1;
          btn.l = true;
        } else {
          s = 1;
          btn.r = true;
        }
      });
    }
    P.steer = lerp(P.steer, s, ease(s === 0 ? 11 : 7.5, dt));
    return { s, a, b };
  }
  function drive(dt: number) {
    const c = controls(dt), m = T.length;
    braking = c.b || (c.a && !P.drift);
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let v = speed(), vf = P.vx * fx + P.vz * fz;
    const vr = P.vx * rx + P.vz * rz, be = v > 1 ? Math.atan2(vr, Math.max(0.01, vf)) : 0;
    angle = P.drift ? Math.abs(be) : 0;
    if (go > 0) {
      go -= dt;
      if (go <= 0) h.sound.whoosh();
      h.sound.engine(0.35 + Math.abs(Math.sin(t * 5)) * 0.3, h.phase === "play" ? 0.05 : 0);
      if (Math.random() < 0.4) puff(0.4);
      return;
    }
    P.hold = Math.abs(c.s) > 0.85 ? P.hold + dt : 0;
    if (!P.drift && v > 11 && ((c.a && Math.abs(c.s) > 0.2) || (P.hold > 0.42 && v > 19))) {
      P.drift = true;
      P.calm = 0;
      P.r += -Math.sign(c.s) * 1.5;
      h.sound.noise(0.25, { f: 1500, to: 800, type: "bandpass", q: 3, vol: 0.14 });
    }
    if (P.drift) {
      const want = -P.steer * (c.a ? 2.7 : 2.3) - be * 2.45;
      P.r = lerp(P.r, want, ease(5.5, dt));
      // The tyres pull the car round towards where it points, without killing its speed.
      const turn = (25 * Math.sin(be)) / Math.max(9, v), cs = Math.cos(turn * dt), sn = Math.sin(turn * dt), x = P.vx;
      P.vx = x * cs - P.vz * -sn;
      P.vz = P.vz * cs + x * -sn;
      const top = (c.b ? 9 : 28) * (1 - Math.abs(be) * 0.14), k = lerp(v, top, ease(v > top ? 0.75 : 0.9, dt)) / Math.max(0.1, v);
      P.vx *= k;
      P.vz *= k;
      P.calm = Math.abs(be) < 0.11 ? P.calm + dt : 0;
      if (P.calm > 0.16 || v < 7) P.drift = false;
    } else {
      P.r = lerp(P.r, -P.steer * Math.min(1.35, 15 / Math.max(6, v)) * Math.min(1, v / 7), ease(9, dt));
      const top = c.b ? 0 : 36;
      vf += clamp(top - vf, -24 * dt, (13 - v * 0.24) * dt);
      const sl = vr * Math.exp(-9 * dt);
      P.vx = fx * vf + rx * sl;
      P.vz = fz * vf + rz * sl;
    }
    P.yaw += P.r * dt;
    P.x += P.vx * dt;
    P.z += P.vz * dt;
    locate();
    v = speed();
    /* barrier */
    hitT -= dt;
    const lim = WALL - 1.05;
    if (Math.abs(P.d) > lim) {
      const s = Math.sign(P.d), p = T[P.i], nx = -p.tz * s, nz = p.tx * s, out = P.vx * nx + P.vz * nz;
      P.x -= nx * (Math.abs(P.d) - lim);
      P.z -= nz * (Math.abs(P.d) - lim);
      if (out > 0) {
        P.vx -= nx * out * 1.25;
        P.vz -= nz * out * 1.25;
        const hard = out > 6.5;
        for (let k = 0; k < (hard ? 16 : 4); k++) spark.add(P.x + nx * 1, 0.5, P.z + nz * 1, P.vx * 0.5 + rand(-5, 5), rand(1, 7), P.vz * 0.5 + rand(-5, 5), "#ffb040", rand(0.12, 0.3), rand(0.2, 0.6), 1, 0, 3);
        if (hitT <= 0) {
          hitT = 0.4;
          h.sound.thud(hard ? 1 : 0.4);
          if (hard) {
            st.shake = Math.min(0.5, out * 0.03);
            P.vx *= 0.8;
            P.vz *= 0.8;
            if (chain > 50) h.toast("Combo lost");
            chain = air = 0;
            mult = 1;
            P.drift = false;
            // Swing the nose back along the road.
            const al = Math.atan2(-p.tx, -p.tz);
            P.yaw += Math.atan2(Math.sin(al - P.yaw), Math.cos(al - P.yaw)) * 0.5;
          }
        }
      }
    }
    /* points */
    const z = zones.find(([a, b]) => P.i >= a && P.i <= b);
    inZone = !!z && P.d * -Math.sign(T[(z[0] + 8 + m) % m].k) > W - 5.4;
    if (P.drift && Math.abs(be) > 0.16 && v > 9 && hitT <= 0) {
      chain += v * Math.min(1, Math.abs(be)) * 9 * (inZone ? 2.5 : 1) * mult * dt;
      air += dt * (inZone ? 2 : 1);
      const n = Math.min(8, 1 + Math.floor(air / 1.8));
      if (n > mult) {
        mult = n;
        h.sound.pop(n);
      }
      grace = 1.5;
      if (Math.random() < 0.9) puff(1);
      marks();
    } else {
      last[0] = last[1] = null;
      if (chain > 0 && (grace -= dt) <= 0) bank();
    }
    P.spin -= v * dt * 2.8;
    P.roll = lerp(P.roll, clamp(vr * 0.006 + P.r * 0.03, -0.09, 0.09), ease(6, dt));
    P.dive = lerp(P.dive, braking ? 0.035 : -0.018, ease(5, dt));
    P.flame -= dt;
    if (P.flame < -1.5 && Math.random() < dt * 0.5 && v > 24) {
      P.flame = 0.16;
      h.sound.noise(0.12, { f: 900, to: 200, vol: 0.2 });
    }
    h.sound.engine(clamp(v / 36 + (P.drift ? 0.22 : 0), 0, 1) * (0.86 + 0.14 * Math.sin(v * 2.1)), h.phase === "play" ? 0.05 : 0);
    if (P.drift && h.phase === "play" && Math.random() < dt * 9) h.sound.noise(0.18, { f: 1900 + Math.random() * 500, type: "bandpass", q: 6, vol: 0.05 });
    const n = Math.floor(done / m);
    if (n > lap) {
      lap = n;
      if (lap >= LAPS) finish();
      else {
        h.toast(lap === LAPS - 1 ? "Final lap" : `Lap ${lap + 1}`, true);
        h.sound.winner();
      }
    }
  }
  function puff(k: number) {
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw), g = (PAINT[h.skin] ?? PAINT.ember).glow;
    for (const o of [-0.85, 0.85]) smoke.add(P.x + s * 1.5 + c * o, 0.3, P.z + c * 1.5 - s * o, P.vx * 0.22 + rand(-1, 1), rand(0.5, 1.5), P.vz * 0.22 + rand(-1, 1), Math.random() < 0.22 ? g : "#c9cbe0", rand(1.3, 2.1), rand(0.9, 1.7), 0.17 * k, 2.4, 0.55);
  }
  function marks() {
    const s = Math.sin(P.yaw), c = Math.cos(P.yaw);
    [-0.85, 0.85].forEach((o, k) => {
      const x = P.x + s * 1.36 + c * o, z = P.z + c * 1.36 - s * o, v = speed() || 1, nx = (-P.vz / v) * 0.15, nz = (P.vx / v) * 0.15, now = [x - nx, z - nz, x + nx, z + nz], was = last[k];
      if (was && Math.hypot(x - (was[0] + was[2]) / 2, z - (was[1] + was[3]) / 2) < 0.5) return;
      if (was) {
        skP.set([was[0], 0.028, was[1], was[2], 0.028, was[3], now[0], 0.028, now[1], now[2], 0.028, now[3]], skN * 12);
        skN = (skN + 1) % SK;
        skG.attributes.position.needsUpdate = true;
      }
      last[k] = now;
    });
  }
  function finish() {
    if (over) return;
    over = true;
    bank();
    const g = ev().goal, n = g.filter((q) => score >= q).length;
    h.score(score);
    h.sound.engine(0, 0);
    if (n) h.win(n, n === 3 ? "Drift master!" : "Event clear!");
    else h.over(`You needed ${g[0].toLocaleString("en")}`);
  }
  function camera(dt: number) {
    const v = speed(), dir = v > 3 ? Math.atan2(-P.vx, -P.vz) : P.yaw, mid = dir + Math.atan2(Math.sin(P.yaw - dir), Math.cos(P.yaw - dir)) * 0.42;
    camYaw += Math.atan2(Math.sin(mid - camYaw), Math.cos(mid - camYaw)) * ease(5.5, dt);
    fovK = lerp(fovK, clamp(v / 36, 0, 1), ease(3, dt));
    const d = 6.6 + fovK * 1.3, tall = st.cam.aspect < 1;
    cp.set(P.x + Math.sin(camYaw) * d, 2.7 + (tall ? 0.9 : 0), P.z + Math.cos(camYaw) * d);
    // Stay on the road side of the barriers.
    const c = T[P.i], o = (cp.x - c.x) * -c.tz + (cp.z - c.z) * c.tx, lim = WALL - 0.9;
    if (Math.abs(o) > lim) {
      cp.x -= -c.tz * (o - Math.sign(o) * lim);
      cp.z -= c.tx * (o - Math.sign(o) * lim);
    }
    st.cam.position.copy(cp);
    st.cam.up.set(0, 1, 0);
    st.cam.lookAt(P.x - Math.sin(camYaw) * 5, 1.15, P.z - Math.cos(camYaw) * 5);
    st.cam.rotateZ(clamp(P.r * 0.022, -0.05, 0.05));
    const f = (st.baseFov + fovK * 13) * (tall ? 1 + (1 - st.cam.aspect) * 0.5 : 1);
    if (Math.abs(f - st.cam.fov) > 0.1) {
      st.cam.fov = f;
      st.cam.updateProjectionMatrix();
    }
  }
  function hud() {
    if (h.phase !== "play" || h.clean) return;
    const g = ui.g, w = h.w, H = h.h, E = ev(), touch = h.input.touch, sm = w < 560;
    /* goal bar */
    const bw = Math.min(330, w - 150), bx = w / 2 - bw / 2, by = 52, live = score + chain, top = E.goal[2];
    shown = lerp(shown, live, 0.15);
    meter(ui, bx, by, bw, 15, shown / top, "#ffd23f");
    E.goal.forEach((q, i) => {
      const x = bx + bw * (q / top) - (i === 2 ? 4 : 0);
      disc(g, x, by + 7, 12, shown >= q ? "#ffb400" : "rgba(30,26,56,.95)");
      g.fillStyle = shown >= q ? "#ffffff" : "#8f88b5";
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 3.4 : 7.6;
        g.lineTo(x + Math.cos(a) * r, by + 7 + Math.sin(a) * r);
      }
      g.fill();
    });
    label(g, `Lap ${Math.min(LAPS, lap + 1)}/${LAPS}`, w / 2, by + 31, 15, "#ffffff");
    /* combo */
    if (chain > 20) {
      const y = Math.max(112, H * 0.24), a = clamp(grace / 1.5, 0, 1), c = inZone ? "#5affe0" : mult > 5 ? "#ff6ad0" : mult > 2 ? "#ffd23f" : "#ffffff";
      label(g, Math.round(chain).toLocaleString("en"), w / 2, y, sm ? 34 : 44, c);
      const px = w / 2 + (sm ? 70 : 96);
      rr(g, px, y - 17, 46, 34, 12);
      g.fillStyle = c;
      g.fill();
      label(g, `x${mult}`, px + 23, y + 1, 22, "#1a1230", "");
      meter(ui, w / 2 - 60, y + (sm ? 24 : 30), 120, 8, a, c);
      if (inZone) label(g, "Drift zone", w / 2, y + 52, 17, "#5affe0");
      else if (angle > 0.2) label(g, `${Math.round((angle * 180) / Math.PI)}°`, w / 2, y + 52, 17, "#d8d2f5");
    }
    /* speed */
    const sx = touch ? (sm ? 42 : w / 2) : w - 84, sy = touch ? (sm ? 104 : H - 34) : H - 62;
    label(g, String(Math.round(speed() * 5)), sx, sy, touch ? 30 : 44, "#ffffff");
    label(g, "km/h", sx, sy + (touch ? 21 : 28), 13, "#c9c3e8");
    /* map */
    const ms = sm ? 74 : 104, [x0, x1, z0, z1] = box2, k = ms / Math.max(x1 - x0, z1 - z0), mx = w - ms - 18, my = sm ? 92 : 62, px = (x: number) => mx + (x - x0) * k, pz = (z: number) => my + (z - z0) * k;
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.lineJoin = "round";
    g.beginPath();
    T.forEach((p, i) => i % 3 === 0 && g.lineTo(px(p.x), pz(p.z)));
    g.closePath();
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.strokeStyle = LOOK[E.place].b;
    g.lineWidth = 4;
    zones.forEach(([a, b]) => {
      g.beginPath();
      for (let i = a; i <= b; i += 2) g.lineTo(px(T[(i + T.length) % T.length].x), pz(T[(i + T.length) % T.length].z));
      g.stroke();
    });
    disc(g, px(P.x), pz(P.z), 6, "#1a1230");
    disc(g, px(P.x), pz(P.z), 4.2, "#ff5a36");
    /* countdown and help */
    if (go > 0) {
      label(g, String(Math.ceil(go / 0.87)), w / 2, H * 0.42, 96, "#ffffff");
    }
    if (hint > 0 && lap === 0) {
      g.globalAlpha = Math.min(1, hint);
      label(g, touch ? "Steer on the left. Hold DRIFT in the corners" : "Steer with the arrows. Hold Space in the corners", w / 2, H * (!touch ? 0.86 : sm ? 0.72 : 0.5), Math.min(20, w / 22), "#ffffff");
      g.globalAlpha = 1;
    }
    if (touch) {
      const b = (x: number, y: number, r: number, on: boolean, c: string) => {
        g.globalAlpha = on ? 0.95 : 0.6;
        disc(g, x, y + 4, r, "rgba(10,8,26,.6)");
        disc(g, x, y + (on ? 3 : 0), r, c);
        g.globalAlpha = 1;
      };
      for (const s of [-1, 1]) {
        const x = s < 0 ? 52 : 140, y = H - 66, on = s < 0 ? btn.l : btn.r;
        b(x, y, 38, on, "#ffffff");
        g.fillStyle = "#1a1230";
        g.beginPath();
        g.moveTo(x + s * 15, y);
        g.lineTo(x - s * 9, y - 15);
        g.lineTo(x - s * 9, y + 15);
        g.fill();
      }
      b(w - 62, H - 84, 48, btn.a, "#ff3f8e");
      label(g, "DRIFT", w - 62, H - 83, 20, "#ffffff", "");
      b(w - 150, H - 52, 30, btn.b, "#ffffff");
      label(g, "BRAKE", w - 150, H - 51, 13, "#1a1230", "");
    }
  }
  const game: Game = {
    reset,
    update(dt) {
      t += dt;
      hint -= go > 0 ? 0 : dt;
      if (!over) {
        for (let k = 0; k < 2; k++) drive(dt / 2);
        h.score(Math.round(score + chain));
      } else {
        // Roll on to a stop.
        h.sound.engine(0, 0);
        P.vx *= Math.exp(-0.8 * dt);
        P.vz *= Math.exp(-0.8 * dt);
        P.x += P.vx * dt;
        P.z += P.vz * dt;
      }
      place(dt);
      smoke.update(dt);
      spark.update(dt);
      if (ev().place === "hills" && Math.random() < 0.35) smoke.add(P.x + rand(-20, 20), rand(3, 8), P.z + rand(-20, 20), rand(-1.5, 1.5), -1.1, rand(-1.5, 1.5), "#ffa6c8", 0.17, 4, 1, 0, 1);
    },
    draw(dt) {
      if (dt > 0 || t === 0) camera(dt || 1);
      const c = st.cam.position;
      rain.visible = ev().place === "city";
      if (rain.visible) {
        drops.forEach((d, i) => {
          d[1] -= 26 * dt;
          if (d[1] < 0) d[1] += 14;
          // Keep the shower around the camera as it moves.
          const x = ((((d[0] - c.x) % 44) + 66) % 44) - 22 + c.x, z = ((((d[2] - c.z) % 44) + 66) % 44) - 22 + c.z;
          rp.set([x, d[1], z, x + 0.03, d[1] + 0.55, z], i * 6);
        });
        rg.attributes.position.needsUpdate = true;
      }
      st.follow(P.x, 0, P.z);
      smoke.fit(st.cam, st.r.domElement.height);
      spark.fit(st.cam, st.r.domElement.height);
      glow.render(dt);
      ui.clear(dt);
      hud();
    },
    resize(w, hh, dpr) {
      st.resize(w, hh, dpr);
      glow.resize(w, hh, dpr);
      ui.resize(w, hh, dpr);
    },
    poster() {
      // Full lock, side on, smoke pouring off the back.
      const z = zones[0] ?? [20, 38], i = z[0] + 6, p = T[i], s = Math.sign(p.k), yaw = Math.atan2(-p.tx, -p.tz);
      Object.assign(P, { x: p.x, z: p.z, yaw: yaw - s * 0.75, vx: p.tx * 22, vz: p.tz * 22, steer: -s * 0.9, drift: true, i, r: 0, roll: s * 0.06 });
      smoke.clear();
      for (let k = 0; k < 40; k++) {
        const b = T[(i - Math.floor(k / 5) + T.length) % T.length];
        P.x = b.x;
        P.z = b.z;
        puff(1.1);
        smoke.update(0.03);
      }
      P.x = p.x;
      P.z = p.z;
      P.flame = 1;
      place(0);
      smoke.update(0.05);
      const a = yaw + Math.PI + s * 0.62;
      st.cam.position.set(P.x + Math.sin(a) * 6.4, 1.25, P.z + Math.cos(a) * 6.4);
      st.cam.fov = 46;
      st.cam.up.set(0, 1, 0);
      st.cam.lookAt(P.x, 0.95, P.z);
      st.cam.rotateZ(s * 0.05);
      st.cam.updateProjectionMatrix();
      st.follow(P.x, 0, P.z);
      smoke.fit(st.cam, st.r.domElement.height);
      glow.render(0);
      ui.clear(0);
    },
    destroy() {
      freeEnv();
      glow.destroy();
      ui.destroy();
      st.destroy();
    },
  };
  return game;
}
