import { Kid, Pool, Stage, THREE, bake, ball, bendable, box, coinGeo, cyl, gemMat, light, lite, mat, mesh, paint, palmGeo, pineGeo, rock, soft, tex, treeGeo, type Outfit, type V3 } from "../kit/three";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import { COL, NAME, Seat, type Who } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 148, root: 33, mood: "major", chords: [0, 3, 4, 3], lead: [0, 2, 4, 5, 4, 2, 4, -1, 6, 5, 4, 2, 3, 2, 1, -1] };
export const LEVELS = 6;

const HW = 6.2; // half the road
const LAPS = 3;
const TOP = 25;
type Flora = "tree" | "blossom" | "pine" | "palm" | "cactus" | "rock" | "lolly" | "cane" | "crystal" | "snowman";
interface Course {
  name: string;
  pts: [number, number][];
  hill: number;
  sky: [string, string];
  land: [string, string, string];
  road: string;
  curb: [string, string];
  flora: Flora[];
  sea?: string;
  glow?: boolean;
  bump: number;
}
const TRACKS: Course[] = [
  { name: "Daisy Loop", hill: 1.6, bump: 6, sky: ["#2f9bff", "#d9f4ff"], land: ["#8fd957", "#7cc948", "#e8d49a"], road: "#626a7c", curb: ["#ff3b46", "#ffffff"], flora: ["tree", "tree", "blossom", "rock"], pts: [[0, 0], [0, -60], [30, -98], [78, -92], [98, -55], [72, -24], [88, 16], [70, 54], [30, 58], [4, 34]] },
  { name: "Cactus Canyon", hill: 3.2, bump: 13, sky: ["#ff8a4a", "#ffe6b3"], land: ["#f0bf74", "#e5ab5c", "#d99350"], road: "#7a6a68", curb: ["#ffd23f", "#6b3a22"], flora: ["cactus", "cactus", "rock", "rock"], pts: [[0, 0], [0, -72], [-26, -112], [-72, -112], [-98, -76], [-72, -44], [-56, -12], [-92, 16], [-86, 62], [-40, 72], [-6, 46]] },
  { name: "Frosty Pass", hill: 5, bump: 14, sky: ["#5aa8f5", "#eaf6ff"], land: ["#f7fbff", "#e3eefa", "#cfe0f2"], road: "#6d7f99", curb: ["#2f7dff", "#ffffff"], flora: ["pine", "pine", "pine", "snowman"], pts: [[0, 0], [4, -55], [42, -82], [50, -128], [96, -142], [126, -106], [102, -66], [122, -24], [96, 12], [56, -4], [42, 34], [8, 36]] },
  { name: "Sunset Bay", hill: 2, bump: 5, sky: ["#ff6f91", "#ffd9a0"], land: ["#ffe3a3", "#f8d48a", "#fff0c4"], road: "#6b6480", curb: ["#ff4f9a", "#ffffff"], flora: ["palm", "palm", "palm", "rock"], sea: "#2fb8d6", pts: [[0, 0], [-10, -60], [-56, -86], [-62, -136], [-15, -162], [36, -142], [42, -92], [82, -70], [97, -20], [62, 12], [50, 52], [14, 52]] },
  { name: "Candy Swirl", hill: 4, bump: 10, sky: ["#8a6bff", "#ffc9ec"], land: ["#ffb3d9", "#ff9ccd", "#fff0c9"], road: "#8a5fb0", curb: ["#ffffff", "#6ff0d0"], flora: ["lolly", "lolly", "cane", "blossom"], pts: [[0, 0], [0, -50], [36, -78], [20, -124], [-26, -128], [-46, -168], [-102, -162], [-118, -110], [-82, -74], [-102, -28], [-74, 14], [-36, -2], [-32, 44], [-4, 40]] },
  { name: "Volcano Night", hill: 5, bump: 15, sky: ["#12092e", "#8c2f3f"], land: ["#4a3350", "#3b2843", "#ff6a2a"], road: "#2f2a40", curb: ["#ff6a2a", "#ffd23f"], flora: ["crystal", "rock", "crystal", "rock"], sea: "#ff5a1f", glow: true, pts: [[0, 0], [5, -66], [-30, -102], [-10, -148], [46, -152], [60, -110], [102, -94], [148, -122], [170, -74], [126, -44], [138, 2], [96, 28], [60, 2], [32, 44], [4, 38]] },
];
const DRIVERS: { o: Outfit; kart: [string, string] }[] = [
  { o: { skin: "#f3b98c", hair: "#5b3420", top: "#ff5a36", trim: "#ffc93a", legs: "#2f55c8", shoes: "#ffffff" }, kart: ["#ff4f3a", "#ffd23f"] },
  { o: { skin: "#c98a5e", hair: "#23212e", top: "#2f8bff", trim: "#ffffff", legs: "#23315c", shoes: "#ffffff" }, kart: ["#2f7dff", "#ffffff"] },
  { o: { skin: "#f6c6a2", hair: "#ff8f2a", top: "#2fbf6b", trim: "#fff3b0", legs: "#1d5c3a", shoes: "#ffd23f" }, kart: ["#2fbf6b", "#fff3b0"] },
  { o: { skin: "#8a5a3c", hair: "#1a1320", top: "#ff6fae", trim: "#ffffff", legs: "#8a2f6b", shoes: "#ffffff" }, kart: ["#ff6fae", "#ffffff"] },
  { o: { skin: "#f3b98c", hair: "#f4e08a", top: "#8a5bff", trim: "#d4ff3a", legs: "#3b2a7a", shoes: "#d4ff3a" }, kart: ["#8a5bff", "#d4ff3a"] },
  { o: { skin: "#e0a578", hair: "#6b2f1c", top: "#ffb01f", trim: "#23212e", legs: "#23212e", shoes: "#ffb01f" }, kart: ["#ffb01f", "#23212e"] },
  { o: { skin: "#f6c6a2", hair: "#ffffff", top: "#f4f6fa", trim: "#ff3b46", legs: "#8b93a8", shoes: "#ff3b46" }, kart: ["#eef1f7", "#ff3b46"] },
  { o: { skin: "#c98a5e", hair: "#0f8f8a", top: "#19c8c0", trim: "#ff7a1a", legs: "#0b5c5a", shoes: "#ff7a1a" }, kart: ["#19c8c0", "#ff7a1a"] },
];
const PAINT: Record<string, [string, string]> = { ziggy: ["#ff4f3a", "#ffd23f"], mint: ["#12c99a", "#ffffff"], volt: ["#2b2f45", "#d4ff3a"], royal: ["#8a3ffc", "#ffc21a"] };
type Item = "" | "boost" | "rocket" | "banana" | "shield" | "triple";
const ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];

function kartGeo(a: string, b: string) {
  const p = [
    soft(0.95, 0.3, 2.3, 0.12, a, [0, 0.36, 0]),
    soft(1.5, 0.26, 1.0, 0.1, a, [0, 0.38, 0.1]),
    soft(0.7, 0.26, 0.9, 0.1, a, [0, 0.5, -0.95], [0.16, 0, 0]),
    soft(1.5, 0.12, 0.34, 0.05, b, [0, 0.27, -1.42]),
    soft(0.22, 0.05, 1.0, 0.02, b, [0, 0.66, -0.92], [0.17, 0, 0]),
    soft(0.78, 0.66, 0.2, 0.09, "#23262e", [0, 0.78, 0.62], [0.16, 0, 0]),
    soft(1.2, 0.36, 0.62, 0.09, "#3c4454", [0, 0.56, 1.0]),
    soft(1.46, 0.1, 0.36, 0.04, b, [0, 1.12, 1.34]),
    box(0.08, 0.44, 0.14, "#23262e", [-0.5, 0.9, 1.3]),
    box(0.08, 0.44, 0.14, "#23262e", [0.5, 0.9, 1.3]),
    cyl(0.04, 0.04, 0.5, 8, "#23262e", [0, 0.78, -0.42], [0.9, 0, 0]),
    paint(new THREE.TorusGeometry(0.2, 0.045, 8, 18), "#15171d", [0, 0.96, -0.24], [-0.7, 0, 0]),
  ];
  for (const s of [-1, 1]) {
    p.push(cyl(0.12, 0.14, 0.42, 12, "#c3cbd8", [s * 0.3, 0.62, 1.42], [Math.PI / 2, 0, 0]), soft(0.2, 0.1, 0.08, 0.03, "#fff6c2", [s * 0.52, 0.38, -1.46]));
    for (const [z, r, w] of [[-0.95, 0.31, 0.3], [0.92, 0.38, 0.4]]) p.push(cyl(r, r, w, 18, "#1b1c22", [s * 0.84, r, z], [0, 0, Math.PI / 2]), cyl(r * 0.55, r * 0.55, w + 0.03, 12, b, [s * 0.84, r, z], [0, 0, Math.PI / 2]), cyl(r * 0.2, r * 0.2, w + 0.06, 8, "#ffffff", [s * 0.84, r, z], [0, 0, Math.PI / 2]));
  }
  return bake(p);
}

interface Kart {
  i: number;
  me: boolean;
  root: THREE.Group;
  tilt: THREE.Group;
  body: THREE.Mesh;
  kid: Kid;
  bubble: THREE.Mesh;
  x: number;
  z: number;
  y: number;
  hd: number;
  va: number;
  v: number;
  s: number;
  lat: number;
  prog: number;
  drift: number;
  charge: number;
  boost: number;
  spin: number;
  shield: number;
  item: Item;
  uses: number;
  roll: number;
  think: number;
  line: number;
  skill: number;
  done: number;
  steer: number;
  hold: number;
  yaw: number;
  lean: number;
  /** For people: place, rocket warning, item hint, lap last announced, and news on their half of the screen. */
  rank: number;
  warn: number;
  hint: number;
  lap: number;
  launch: boolean;
  news: string;
  newsT: number;
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: TRACKS[0].sky, fog: [70, 210], fov: 58, sun: { dir: [-10, 20, 8], area: 30, power: 2.6 }, ambient: { power: 2.0 } });
  const ui = new Overlay(h);
  const world = new THREE.Group();
  st.scene.add(world);
  const N = 420;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), tx = new Float32Array(N), tz = new Float32Array(N), cv = new Float32Array(N);
  let L = 1, C = TRACKS[0];
  const wrapS = (s: number) => ((s % L) + L) % L;
  const at = (a: Float32Array, s: number) => {
    const f = (wrapS(s) / L) * N, i = Math.floor(f) % N;
    return lerp(a[i], a[(i + 1) % N], f - Math.floor(f));
  };
  /** Track position to world. lat is metres to the right of the centre line. */
  const spot = (s: number, lat: number): V3 => {
    const a = at(tx, s), b = at(tz, s), l = Math.hypot(a, b) || 1;
    return [at(px, s) - (b / l) * lat, at(py, s), at(pz, s) + (a / l) * lat];
  };
  const dirAt = (s: number) => Math.atan2(-at(tx, s), -at(tz, s));
  const wrapA = (a: number) => {
    a = (a + Math.PI) % TAU;
    return (a < 0 ? a + TAU : a) - Math.PI;
  };

  /* ---------- shared pieces ---------- */
  const boxT = tex(128, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 128, 128);
    ["#ff4f7b", "#ffd23f", "#2fd36b", "#2f8bff", "#a04be0"].forEach((c, i) => gr.addColorStop(i / 4, c));
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 12;
    g.strokeRect(3, 3, 122, 122);
    g.fillStyle = "#ffffff";
    g.font = "900 92px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("?", 64, 70);
  });
  const boxP = new Pool(st.scene, () => mesh(new THREE.BoxGeometry(1.35, 1.35, 1.35), bendable(new THREE.MeshStandardMaterial({ map: boxT, emissive: "#ffffff", emissiveMap: boxT, emissiveIntensity: 0.4, transparent: true, opacity: 0.88, roughness: 0.2 }))));
  const coinP = new Pool(st.scene, () => mesh(coinGeo(), gemMat));
  const padT = tex(64, 128, (g) => {
    g.fillStyle = "#1aa8ff";
    g.fillRect(0, 0, 64, 128);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 11;
    for (const y of [16, 58, 100]) {
      g.beginPath();
      g.moveTo(8, y + 22);
      g.lineTo(32, y);
      g.lineTo(56, y + 22);
      g.stroke();
    }
  });
  const padM = bendable(new THREE.MeshBasicMaterial({ map: padT }));
  const bananaG = bake([soft(0.24, 0.6, 0.24, 0.1, "#ffd92e", [0, 0.42, 0]), box(0.09, 0.14, 0.09, "#6b4a1a", [0, 0.76, 0]), ...[0, 1, 2, 3].map((k) => soft(0.2, 0.08, 0.62, 0.04, k % 2 ? "#ffe978" : "#ffd92e", [Math.sin((k * TAU) / 4) * 0.32, 0.12, Math.cos((k * TAU) / 4) * 0.32], [0.32, (k * TAU) / 4, 0]))]);
  const bananaP = new Pool(st.scene, () => mesh(bananaG, mat.gloss));
  const rocketG = bake([cyl(0.24, 0.24, 0.9, 16, "#ff3b46", [0, 0, 0], [Math.PI / 2, 0, 0]), cyl(0.24, 0.02, 0.46, 16, "#ffffff", [0, 0, -0.68], [Math.PI / 2, 0, 0]), box(0.9, 0.05, 0.3, "#ffd23f", [0, 0, 0.35]), box(0.05, 0.9, 0.3, "#ffd23f", [0, 0, 0.35]), cyl(0.17, 0.2, 0.12, 12, "#3c4454", [0, 0, 0.5], [Math.PI / 2, 0, 0])]);
  const rocketP = new Pool(st.scene, () => mesh(rocketG, mat.gloss));

  const floraGeo: Record<Flora, () => THREE.BufferGeometry> = {
    tree: () => treeGeo(),
    blossom: () => treeGeo("#ffa8c6", "#f585ad"),
    pine: () => pineGeo(true),
    palm: () => palmGeo(),
    cactus: () => bake([cyl(0.42, 0.5, 3.4, 10, "#3fa35c", [0, 1.7, 0]), ball(0.42, "#3fa35c", [0, 3.4, 0]), cyl(0.24, 0.24, 0.9, 8, "#3fa35c", [0.65, 1.6, 0], [0, 0, 1.57]), cyl(0.24, 0.24, 1.2, 8, "#3fa35c", [1.0, 2.15, 0]), ball(0.24, "#3fa35c", [1, 2.75, 0]), cyl(0.24, 0.24, 0.9, 8, "#3fa35c", [-0.65, 2.1, 0], [0, 0, 1.57]), cyl(0.24, 0.24, 0.9, 8, "#3fa35c", [-1.0, 2.5, 0]), ball(0.24, "#3fa35c", [-1, 2.95, 0]), ball(0.2, "#ff6fae", [0, 3.85, 0])]),
    rock: () => bake([rock(1.3, C.glow ? "#5c4468" : C.land[2], [0, 0.7, 0], [0.3, 0.5, 0], [1.2, 1, 1]), rock(0.8, C.glow ? "#4a3557" : "#b9b2ac", [1.2, 0.4, 0.4], [1, 0, 0])]),
    lolly: () => bake([cyl(0.12, 0.12, 3.4, 8, "#ffffff", [0, 1.7, 0]), cyl(1.25, 1.25, 0.42, 28, "#ff4f9a", [0, 4.1, 0], [Math.PI / 2, 0, 0]), cyl(0.9, 0.9, 0.46, 28, "#ffffff", [0, 4.1, 0], [Math.PI / 2, 0, 0]), cyl(0.6, 0.6, 0.5, 28, "#6ff0d0", [0, 4.1, 0], [Math.PI / 2, 0, 0]), cyl(0.28, 0.28, 0.54, 20, "#ffffff", [0, 4.1, 0], [Math.PI / 2, 0, 0])]),
    cane: () => bake([...Array.from({ length: 6 }, (_, i) => cyl(0.24, 0.24, 0.62, 12, i % 2 ? "#ff3b5c" : "#ffffff", [0, 0.31 + i * 0.62, 0])), ...Array.from({ length: 6 }, (_, i) => ball(0.25, i % 2 ? "#ffffff" : "#ff3b5c", [0.75 - Math.cos((i / 5) * Math.PI) * 0.75, 3.75 + Math.sin((i / 5) * Math.PI) * 0.75, 0]))]),
    crystal: () => bake([cyl(0.02, 0.55, 3.4, 6, "#ff8a3d", [0, 1.7, 0], [0, 0, 0.1]), cyl(0.02, 0.4, 2.2, 6, "#ffd23f", [0.7, 1, 0.2], [0, 0, -0.35]), cyl(0.02, 0.35, 1.8, 6, "#ff5a4a", [-0.7, 0.8, -0.1], [0.2, 0, 0.4])]),
    snowman: () => bake([ball(1, "#ffffff", [0, 0.9, 0]), ball(0.72, "#ffffff", [0, 2.25, 0]), ball(0.52, "#ffffff", [0, 3.2, 0]), cyl(0.02, 0.12, 0.6, 8, "#ff8a1f", [0, 3.2, 0.7], [1.57, 0, 0]), cyl(0.4, 0.4, 0.5, 14, "#2b2f45", [0, 3.8, 0]), cyl(0.66, 0.66, 0.07, 14, "#2b2f45", [0, 3.56, 0]), cyl(0.56, 0.6, 0.22, 14, "#ff4f6d", [0, 2.8, 0])]),
  };

  /* ---------- course ---------- */
  let pads: { s: number; lat: number }[] = [], boxes: { s: number; lat: number; m: THREE.Mesh; off: number }[] = [], coins: { s: number; lat: number; m: THREE.Mesh; off: number }[] = [];
  let builtFor = 0;
  function build() {
    if (builtFor === h.level) return;
    builtFor = h.level;
    C = TRACKS[(h.level - 1) % TRACKS.length];
    st.setSky(...C.sky);
    st.hemi.intensity = C.glow ? 1.5 : 2.0;
    st.sun.intensity = C.glow ? 1.7 : 2.6;
    st.sun.color.set(C.glow ? "#ffb08a" : "#fff3d6");
    world.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    world.clear();
    boxP.clear();
    coinP.clear();
    const r = seeded(h.level * 77), R = (a: number, b: number) => a + r() * (b - a);
    const curve = new THREE.CatmullRomCurve3(C.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
    curve.arcLengthDivisions = 1200;
    L = curve.getLength();
    const f1 = Math.floor(R(2, 4)), f2 = f1 + 1;
    for (let i = 0; i < N; i++) {
      const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N), a = (i / N) * TAU;
      px[i] = p.x;
      pz[i] = p.z;
      // Flat around the start line, rolling elsewhere.
      py[i] = C.hill * (1 - Math.cos(a)) * (0.55 + 0.45 * Math.sin(a * f1 + 1) + 0.25 * Math.sin(a * f2));
      tx[i] = t.x;
      tz[i] = t.z;
    }
    for (let i = 0; i < N; i++) {
      const a = (i + 4) % N, b = (i + N - 4) % N;
      cv[i] = wrapA(Math.atan2(-tx[a], -tz[a]) - Math.atan2(-tx[b], -tz[b])) / ((8 * L) / N);
    }
    const right = (i: number, w: number): V3 => {
      i %= N;
      return [px[i] - tz[i] * w, py[i], pz[i] + tx[i] * w];
    };
    /** A strip that follows the road between two offsets. */
    const ribbon = (a: number, b: number, lift: number, vPer: number) => {
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let i = 0; i <= N; i++) {
        const l = right(i, a), q = right(i, b);
        pos.push(l[0], l[1] + lift, l[2], q[0], q[1] + lift, q[2]);
        uv.push(0, (i * L) / N / vPer, 1, (i * L) / N / vPer);
        if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    const roadT = tex(256, 256, (g) => {
      g.fillStyle = C.road;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.07)";
        g.fillRect(rand(0, 256), rand(0, 256), 3, 3);
      }
      g.fillStyle = C.glow ? "#ffb35c" : "#ffffff";
      g.fillRect(9, 0, 6, 256);
      g.fillRect(241, 0, 6, 256);
      g.globalAlpha = 0.75;
      g.fillRect(125, 20, 6, 110);
      g.globalAlpha = 1;
    });
    const road = new THREE.Mesh(ribbon(-HW, HW, 0.02, 14), bendable(new THREE.MeshStandardMaterial({ map: roadT, roughness: 0.85, side: THREE.DoubleSide })));
    road.receiveShadow = true;
    world.add(road);
    const curbT = tex(32, 64, (g) => {
      g.fillStyle = C.curb[0];
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = C.curb[1];
      g.fillRect(0, 32, 32, 32);
    });
    const curbM = bendable(new THREE.MeshStandardMaterial({ map: curbT, roughness: 0.7, side: THREE.DoubleSide, emissive: C.glow ? "#ffffff" : "#000000", emissiveMap: curbT, emissiveIntensity: C.glow ? 0.55 : 0 }));
    const vLen = L / Math.round(L / 3.2);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(ribbon(s < 0 ? -HW - 0.75 : HW - 0.05, s < 0 ? -HW + 0.05 : HW + 0.75, 0.06, vLen), curbM);
      m.receiveShadow = true;
      world.add(m);
    }

    // Rolling land that meets the road edge.
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < N; i++) {
      x0 = Math.min(x0, px[i]);
      x1 = Math.max(x1, px[i]);
      z0 = Math.min(z0, pz[i]);
      z1 = Math.max(z1, pz[i]);
    }
    x0 -= 90; x1 += 90; z0 -= 90; z1 += 90;
    const G = 128;
    const land = new THREE.PlaneGeometry(x1 - x0, z1 - z0, G, G).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const lp = land.attributes.position, col = new Float32Array(lp.count * 3), c0 = new THREE.Color(C.land[0]), c1 = new THREE.Color(C.land[1]), c2 = new THREE.Color(C.land[2]), cc = new THREE.Color();
    const near = (x: number, z: number) => {
      let b = 1e9, k = 0;
      for (let i = 0; i < N; i += 2) {
        const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2;
        if (d < b) {
          b = d;
          k = i;
        }
      }
      return [Math.sqrt(b), py[k]];
    };
    const wave = (x: number, z: number) => Math.sin(x * 0.045 + 1) * Math.cos(z * 0.04) + 0.5 * Math.sin(x * 0.1 + z * 0.07);
    const height = (x: number, z: number, d: number, y: number) => {
      const k = clamp((d - HW - 5) / 34, 0, 1), s = k * k * (3 - 2 * k);
      return lerp(y - 0.16, (C.sea ? -4 : 2) + wave(x, z) * C.bump * 0.5 + (C.sea ? 0 : k * C.bump * 0.4), s);
    };
    for (let i = 0; i < lp.count; i++) {
      const x = lp.getX(i), z = lp.getZ(i), [d, y] = near(x, z);
      lp.setY(i, height(x, z, d, y));
      cc.copy(c0).lerp(c1, clamp(0.5 + wave(x * 2.3, z * 2.1) * 0.6, 0, 1));
      if (d < HW + 3.4) cc.lerp(c2, C.glow ? 0.25 : 0.65);
      cc.toArray(col, i * 3);
    }
    land.setAttribute("color", new THREE.BufferAttribute(col, 3));
    land.computeVertexNormals();
    const landM = new THREE.Mesh(land, mat.flat);
    landM.receiveShadow = true;
    world.add(landM);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), C.sea ? (C.glow ? light(C.sea) : bendable(new THREE.MeshStandardMaterial({ color: C.sea, roughness: 0.25 }))) : bendable(new THREE.MeshStandardMaterial({ color: C.land[1], roughness: 1 })));
    far.position.y = C.sea ? -2.6 : -7;
    world.add(far);

    // Plants, thickest near the road where they give speed.
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
    C.flora.forEach((f) => {
      const cap = 85, im = new THREE.InstancedMesh(lite(floraGeo[f]), f === "crystal" ? mat.glow : mat.solid, cap);
      im.castShadow = true;
      im.frustumCulled = false;
      let n = 0;
      for (let tries = 0; tries < 700 && n < cap; tries++) {
        const s = r() * L, side = r() < 0.5 ? -1 : 1, off = HW + 5.5 + r() * r() * 46;
        const [x, , z] = spot(s, side * off), [d, y] = near(x, z);
        if (d < HW + 5) continue;
        const gy = height(x, z, d, y);
        if (C.sea && gy < -1.8) continue;
        const sc = f === "rock" ? R(0.6, 1.8) : f === "palm" ? R(0.85, 1.35) : R(0.85, 1.55);
        im.setMatrixAt(n++, m4.compose(pv.set(x, gy - 0.1, z), q.setFromAxisAngle(up, r() * 6.28), sv.set(sc, sc * R(0.9, 1.15), sc)));
      }
      im.count = n;
      world.add(im);
    });

    // Arrow boards on the outside of tight bends.
    const board = bake([soft(3.4, 1.3, 0.16, 0.08, "#ffd23f", [0, 1.5, 0]), ...[-1, 0, 1].flatMap((k) => [box(0.62, 0.16, 0.06, "#23212e", [k * 0.95 + 0.02, 1.68, 0.1], [0, 0, -0.75]), box(0.62, 0.16, 0.06, "#23212e", [k * 0.95 + 0.02, 1.32, 0.1], [0, 0, 0.75])]), box(0.14, 1, 0.14, "#5b6480", [-1.2, 0.45, 0]), box(0.14, 1, 0.14, "#5b6480", [1.2, 0.45, 0])]);
    let lastB = -99;
    for (let i = 0; i < N; i++) {
      const s = (i / N) * L;
      if (Math.abs(cv[i]) < 0.034 || s - lastB < 9 || s < 12 || s > L - 12) continue;
      lastB = s;
      const side = Math.sign(cv[i]);
      const b = mesh(board, mat.solid);
      b.position.set(...spot(s, side * (HW + 3)));
      b.position.y -= 0.1;
      b.rotation.y = dirAt(s) + (side > 0 ? -0.75 : 0.75);
      // The painted arrows point right, so left-handers get a mirrored board.
      b.scale.x = side > 0 ? -1 : 1;
      world.add(b);
    }

    // Start line, gantry and stands.
    const start = new THREE.Group();
    const [sx, sy, sz] = spot(0, 0);
    start.position.set(sx, sy, sz);
    start.rotation.y = dirAt(0);
    const sq: THREE.BufferGeometry[] = [];
    for (let a = 0; a < 14; a++) for (let b = 0; b < 3; b++) sq.push(box((HW * 2) / 14, 0.02, 0.8, (a + b) % 2 ? "#ffffff" : "#1a1626", [((a + 0.5) / 14 - 0.5) * HW * 2, 0.045, (b - 1) * 0.8]));
    start.add(mesh(bake(sq), mat.solid, false, true));
    const gant = [soft(0.7, 7, 0.7, 0.14, C.curb[0], [-HW - 1.6, 3.4, 0]), soft(0.7, 7, 0.7, 0.14, C.curb[0], [HW + 1.6, 3.4, 0]), soft(HW * 2 + 5, 1.7, 0.8, 0.2, "#23212e", [0, 7, 0])];
    for (let a = 0; a < 20; a++) for (let b = 0; b < 2; b++) gant.push(box(0.36, 0.36, 0.86, (a + b) % 2 ? "#ffffff" : "#1a1626", [a * 0.36 - 7.2 + (a > 9 ? 7.2 : 0), 6.82 + b * 0.36, 0]));
    start.add(mesh(bake(gant), mat.gloss));
    const crowd: THREE.BufferGeometry[] = [];
    const shirts = ["#ff4f7b", "#ffd23f", "#2f8bff", "#2fd36b", "#ffffff", "#a04be0", "#ff8f2a"];
    lite(() => {
    for (const s of [-1, 1]) for (let row = 0; row < 4; row++) {
      crowd.push(box(1.7, 0.9 + row * 0.9, 26, row % 2 ? "#dfe5ef" : "#c4ccda", [s * (HW + 6.2 + row * 1.7), (0.9 + row * 0.9) / 2 - 0.3, -10]));
      for (let k = 0; k < 17; k++) if (r() < 0.86) crowd.push(soft(0.62, 0.8, 0.5, 0.18, pick(shirts), [s * (HW + 6.2 + row * 1.7), 0.95 + row * 0.9, -22 + k * 1.5]), ball(0.27, pick(["#f3c19b", "#c98a5e", "#8a5a3c"]), [s * (HW + 6.1 + row * 1.7), 1.55 + row * 0.9, -22 + k * 1.5], undefined, 8));
    }
    });
    for (const s of [-1, 1]) crowd.push(soft(8.6, 0.3, 27, 0.1, C.curb[0], [s * (HW + 9.2), 7.4, -10], [0, 0, s * 0.12]), box(0.3, 8, 0.3, "#5b6480", [s * (HW + 12.8), 3.6, -22]), box(0.3, 8, 0.3, "#5b6480", [s * (HW + 12.8), 3.6, 2]));
    start.add(mesh(bake(crowd), mat.solid, true, true));
    world.add(start);

    // Balloons.
    for (let i = 0; i < 6; i++) {
      const c = pick(shirts), d = pick(shirts);
      const b = mesh(bake([ball(3, c, [0, 0, 0], [1, 1.12, 1], 16), ...[0, 1, 2, 3].map((k) => paint(new THREE.SphereGeometry(3.04, 5, 14, (k * TAU) / 4, 0.42), d, [0, 0, 0], [0, 0, 0], [1, 1.12, 1])), cyl(0.7, 1.4, 1, 12, d, [0, -3.3, 0]), soft(1.1, 0.8, 1.1, 0.12, "#a9713d", [0, -5.2, 0]), ...[-0.45, 0.45].flatMap((a) => [-0.45, 0.45].map((e) => box(0.05, 1.5, 0.05, "#5b4630", [a, -4.4, e])))]), mat.solid, false);
      b.position.set(R(x0, x1), R(24, 44), R(z0, z1));
      b.userData.fly = R(0, 6);
      world.add(b);
    }
    if (C.glow) {
      const v = mesh(bake([cyl(9, 46, 44, 18, "#3a2540", [0, 0, 0]), cyl(8.4, 9.4, 3, 18, "#ff6a2a", [0, 21.4, 0]), ...[0, 1, 2, 3, 4].map((k) => box(3, 34, 1.4, k % 2 ? "#ff8a2a" : "#ff5a1f", [Math.sin(k * 1.26) * 24, 3, Math.cos(k * 1.26) * 24], [Math.cos(k * 1.26) * -0.72, 0, Math.sin(k * 1.26) * 0.72]))]), mat.glow, false);
      v.position.set((x0 + x1) / 2 - 40, 8, z0 - 10);
      world.add(v);
    }

    // Boost pads, boxes and coins, away from the start.
    pads = [];
    boxes = [];
    coins = [];
    const straight = (s: number) => Math.abs(cv[Math.floor((wrapS(s) / L) * N)]) < 0.02;
    for (const f of [0.16, 0.42, 0.62, 0.86]) {
      let s = f * L;
      for (let k = 0; k < 30 && !(straight(s) && straight(s + 8)); k++) s += 2;
      const lat = R(-3, 3);
      pads.push({ s, lat });
      const m = mesh(new THREE.PlaneGeometry(3, 5.4).rotateX(-Math.PI / 2), padM, false);
      m.position.set(...spot(s, lat));
      m.position.y += 0.08;
      m.rotation.order = "YXZ";
      m.rotation.y = dirAt(s);
      m.rotation.x = Math.atan2(at(py, s + 2) - at(py, s - 2), 4);
      world.add(m);
    }
    for (const f of [0.1, 0.34, 0.55, 0.78]) for (let k = 0; k < 4; k++) {
      const s = f * L, lat = (k - 1.5) * 2.9;
      const [x, y, z] = spot(s, lat);
      boxes.push({ s, lat, m: boxP.add(x, y + 1.1, z), off: 0 });
    }
    for (const f of [0.05, 0.24, 0.47, 0.7, 0.92]) {
      const lat = R(-3.6, 3.6), sw = R(-0.5, 0.5);
      for (let k = 0; k < 6; k++) {
        const s = f * L + k * 3.2, [x, y, z] = spot(s, lat + sw * k * 0.8);
        coins.push({ s, lat: lat + sw * k * 0.8, m: coinP.add(x, y + 0.75, z, 0, 1.15), off: 0 });
      }
    }
  }

  /* ---------- race ---------- */
  let karts: Kart[] = [], bananas: { s: number; lat: number; m: THREE.Mesh; by: Kart; age: number }[] = [], rockets: { s: number; lat: number; y: number; m: THREE.Mesh; by: Kart; to: Kart | null; life: number }[] = [];
  let t = 0, clock = -3.6, lit = 9, finished = 0, shownSkin = "", coinN = 0, over = false, itemSpin = 0, waitT = 0;
  const cams = [0, 1].map(() => ({ h: 0, y: 0, fov: 58 })), seats = [new Seat(0, true), new Seat(1, false)];
  const people = () => (h.duo ? [karts[0], karts[1]] : [karts[0]]);
  /** Tell one player something: on their own half when the screen is split. */
  function tell(k: Kart, s: string, loud = false) {
    if (!h.duo) return h.toast(s, loud);
    k.news = s;
    k.newsT = 1.3;
  }
  function makeKarts() {
    karts.forEach((k) => st.scene.remove(k.root));
    karts = DRIVERS.map((d, i) => {
      const paintJob = i === 0 ? (h.duo ? PAINT.ziggy : PAINT[h.skin] ?? PAINT.ziggy) : d.kart;
      const root = new THREE.Group(), tilt = new THREE.Group(), body = mesh(kartGeo(...paintJob), mat.gloss, true, false);
      const kid = new Kid(d.o);
      kid.root.scale.setScalar(0.8);
      kid.root.position.set(0, -0.02, 0.3);
      kid.sit();
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.75, 24, 16), new THREE.MeshStandardMaterial({ color: "#6fe3ff", transparent: true, opacity: 0.32, roughness: 0.1, emissive: "#2fb8ff", emissiveIntensity: 0.4, depthWrite: false }));
      bubble.position.y = 0.9;
      tilt.add(body, kid.root);
      root.add(tilt, bubble);
      root.rotation.order = "YXZ";
      st.scene.add(root);
      return { i, me: i === 0, root, tilt, body, kid, bubble, x: 0, z: 0, y: 0, hd: 0, va: 0, v: 0, s: 0, lat: 0, prog: 0, drift: 0, charge: 0, boost: 0, spin: 0, shield: 0, item: "", uses: 0, roll: 0, think: 0, line: 0, skill: 1, done: 0, steer: 0, hold: 0, yaw: 0, lean: 0, rank: 8, warn: 0, hint: 0, lap: 0, launch: false, news: "", newsT: 0 } as Kart;
    });
  }
  function reset() {
    build();
    if (shownSkin !== (h.duo ? "duo" : h.skin) || !karts.length) {
      shownSkin = h.duo ? "duo" : h.skin;
      makeKarts();
    }
    bananaP.clear();
    rocketP.clear();
    bananas = [];
    rockets = [];
    boxes.forEach((b) => (b.off = 0));
    coins.forEach((b) => (b.off = 0));
    const d = (h.level - 1) / (LEVELS - 1);
    // The player starts sixth, close enough to pick a fight straight away.
    const order = h.duo ? [2, 3, 4, 0, 1, 5, 6, 7] : [1, 2, 3, 4, 5, 0, 6, 7];
    karts.forEach((k) => (k.me = k.i === 0 || (h.duo && k.i === 1)));
    seats.forEach((q) => q.reset());
    order.forEach((ki, slot) => {
      const k = karts[ki];
      const s = -5 - slot * 2.9, lat = slot % 2 ? 2.6 : -2.6;
      const [x, y, z] = spot(s, lat);
      Object.assign(k, { x, y, z, s: wrapS(s), prog: s, lat, hd: dirAt(s), va: dirAt(s), v: 0, drift: 0, charge: 0, boost: 0, spin: 0, shield: 0, item: "", uses: 0, roll: 0, think: rand(0, 1), line: rand(-3, 3), done: 0, steer: 0, hold: 0, yaw: 0, lean: 0, rank: 8, warn: 0, hint: 0, lap: 0, launch: false, newsT: 0 });
      k.skill = k.me ? 1 : lerp(0.885, 0.965, d) + (7 - slot) * 0.0062;
    });
    t = 0;
    clock = h.phase === "play" && !h.auto ? -3.4 : -0.2;
    lit = 9;
    finished = coinN = waitT = 0;
    over = false;
    people().forEach((k, i) => Object.assign(cams[i], { h: k.hd, y: k.y + 4, fov: 58 }));
    place(0.016);
  }
  function hit(k: Kart, by?: Kart) {
    if (k.spin > 0 || k.done) return;
    if (k.shield > 0) {
      k.shield = 0;
      st.bits.burst(k.x, k.y + 1, k.z, ["#6fe3ff", "#ffffff"], 20, 7, 0.24, 0.6);
      if (k.me) h.sound.pop(6);
      return;
    }
    k.spin = 1.15;
    k.v *= 0.28;
    k.boost = k.drift = k.charge = 0;
    st.bits.burst(k.x, k.y + 0.8, k.z, ["#ffd23f", "#ff7a1a", "#ffffff"], 22, 7, 0.28, 0.7);
    if (k.me) {
      st.shake = 0.5;
      if (h.phase === "play") h.sound.boom();
    } else if (by?.me && h.phase === "play") {
      tell(by, h.duo && k.me ? `Got ${NAME[k.i]}!` : "Got one!");
      h.sound.thud(1.2);
      h.coin(2);
    }
  }
  function fire(k: Kart) {
    if (!k.item || k.roll > 0 || k.spin > 0) return;
    const it = k.item;
    k.uses--;
    if (k.uses <= 0) k.item = "";
    const live = k.me && h.phase === "play";
    if (it === "boost" || it === "triple") {
      k.boost = Math.max(k.boost, 1.3);
      if (live) h.sound.whoosh();
    } else if (it === "shield") {
      k.shield = 8;
      if (live) h.sound.tone(440, 0.4, { type: "sine", vol: 0.2, to: 880 });
    } else if (it === "banana") {
      const s = k.s - 2.6, [x, y, z] = spot(s, k.lat);
      bananas.push({ s: wrapS(s), lat: k.lat, m: bananaP.add(x, y + 0.03, z, rand(0, 6)), by: k, age: 0 });
      if (live) h.sound.pop(1);
    } else {
      const ahead = karts.filter((o) => o !== k && !o.done && o.prog > k.prog && o.prog - k.prog < 130).sort((a, b) => a.prog - b.prog)[0] ?? null;
      const [x, y, z] = spot(k.s + 2, k.lat);
      rockets.push({ s: k.s + 2, lat: k.lat, y, m: rocketP.add(x, y + 0.8, z), by: k, to: ahead, life: 5 });
      if (ahead?.me) ahead.warn = 2.5;
      if (live) h.sound.noise(0.5, { f: 600, to: 3200, type: "bandpass", vol: 0.35 });
    }
  }
  function ai(k: Kart, dt: number) {
    k.think -= dt;
    if (k.think < 0) {
      k.think = rand(1.1, 2.6);
      k.line = rand(-3.6, 3.6);
      // Head for boxes when empty-handed.
      const b = boxes.filter((q) => q.off <= 0 && wrapS(q.s - k.s) < 42);
      if (!k.item && b.length) k.line = pick(b).lat;
      const p = pads.find((q) => wrapS(q.s - k.s) < 40);
      if (p && Math.random() < 0.6) k.line = p.lat;
      if (k.item && k.roll <= 0 && t > 4) {
        const next = karts.some((o) => o !== k && o.prog > k.prog && o.prog - k.prog < 60);
        const tail = karts.some((o) => o !== k && o.prog < k.prog && k.prog - o.prog < 14);
        const bend = Math.abs(at(cv, k.s + 14)) > 0.022;
        if (k.item === "rocket" ? next && Math.random() < 0.7 : k.item === "banana" ? tail || Math.random() < 0.3 : k.item === "shield" ? Math.random() < 0.5 : !bend) fire(k);
      }
    }
    const look2 = 7 + k.v * 0.42, bend = at(cv, k.s + look2);
    let lat = clamp(k.line - clamp(bend * 70, -1, 1) * 2.4, -4.6, 4.6);
    for (const b of bananas) {
      const d = wrapS(b.s - k.s);
      if (d < 16 && Math.abs(b.lat - lat) < 1.8) lat = b.lat + (b.lat > 0 ? -2.6 : 2.6);
    }
    for (const o of karts) {
      const d = o.prog - k.prog;
      if (o !== k && d > 0 && d < 7 && Math.abs(o.lat - k.lat) < 1.8 && o.v < k.v + 1) lat = clamp(o.lat + (k.lat >= o.lat ? 2.6 : -2.6), -5, 5);
    }
    const [ax, , az] = spot(k.s + look2, lat);
    const want = Math.atan2(-(ax - k.x), -(az - k.z));
    k.steer = clamp(wrapA(want - k.hd) * 3.4, -1, 1);
    const sharp = Math.abs(at(cv, k.s + 9)) > 0.03;
    return { drift: sharp && k.v > 17 && k.i % 3 !== 1, brake: Math.abs(wrapA(want - k.hd)) > 0.85 };
  }
  function person(k: Kart, dt: number) {
    if (h.duo) {
      const q = seats[k.i];
      q.read(h.input, h.w, h.h);
      k.steer += (-q.x - k.steer) * ease(13, dt);
      if (q.bHit) fire(k);
      return { drift: q.a, brake: q.y > 0.8 };
    }
    const i = h.input;
    let steer = -i.axis, drift = i.held("Space"), item = i.hit("KeyE", "KeyX", "Enter");
    const brake = i.held("ArrowDown", "KeyS");
    if (i.touch) {
      let side = 0;
      i.fingers.forEach((f) => {
        if (Math.hypot(f.x - h.w / 2, f.y - (h.h - 84)) < 58) item = item || !!k.item;
        else side += f.x < h.w / 2 ? 1 : -1;
      });
      steer = clamp(side, -1, 1);
      k.hold = steer && Math.sign(steer) === Math.sign(k.steer || steer) ? k.hold + dt : 0;
      drift = k.hold > 0.42 && Math.abs(at(cv, k.s + 6)) > 0.014;
    } else if (i.pressed && k.item) item = true;
    k.steer += (steer - k.steer) * ease(13, dt);
    if (item) fire(k);
    return { drift, brake };
  }
  function drive(k: Kart, dt: number) {
    const racing = clock > 0;
    const bot = !k.me || h.auto || k.done > 0;
    const c = !racing ? { drift: false, brake: false } : bot ? ai(k, dt) : person(k, dt);
    let top = TOP * k.skill;
    if (!k.me && !k.done) {
      // Keep the pack in touch with the player, gently.
      const gap = people().reduce((a, q) => (Math.abs(k.prog - q.prog) < Math.abs(a) ? k.prog - q.prog : a), 1e9);
      top *= gap > 0 ? 1 - clamp(gap / 420, 0, 0.09) : 1 + clamp(-gap / 420, 0, 0.055);
    }
    const off = Math.abs(k.lat) > HW + 0.5;
    if (off && k.boost <= 0) top *= 0.56;
    if (k.boost > 0) top *= 1.38;
    if (c.brake) top *= 0.4;
    if (k.done) top *= 0.6;
    k.boost -= dt;
    k.shield -= dt;
    if (k.roll > 0) {
      k.roll -= dt;
      if (k.roll <= 0 && k.me && h.phase === "play") h.sound.coin(8);
    }
    if (k.spin > 0) {
      k.spin -= dt;
      top = 5;
    }
    if (!racing) top = 0;
    const rate = k.v < top ? (k.boost > 0 ? 3.6 : 1.25) : off ? 3.2 : c.brake ? 2.6 : 1.7;
    k.v += (top - k.v) * ease(rate, dt);
    // Drifting: commit to a direction, turn tighter, charge a boost.
    if (c.drift && !k.drift && Math.abs(k.steer) > 0.35 && k.v > 13 && !off && k.spin <= 0) {
      k.drift = Math.sign(k.steer);
      k.charge = 0;
      k.lean = 0.35;
      if (k.me && h.phase === "play") h.sound.noise(0.25, { f: 2600, to: 1200, type: "bandpass", q: 3, vol: 0.18 });
    }
    if (k.drift) {
      k.charge += dt * (0.65 + 0.6 * clamp(k.steer * k.drift, 0, 1));
      if (!c.drift || k.v < 10 || k.spin > 0) {
        if (k.charge > 0.85 && k.spin <= 0) {
          k.boost = Math.max(k.boost, k.charge > 1.9 ? 1.25 : 0.65);
          if (k.me && h.phase === "play") {
            h.sound.whoosh();
            tell(k, k.charge > 1.9 ? "Super boost!" : "Boost!");
          }
        }
        k.drift = k.charge = 0;
      }
    }
    const turn = k.spin > 0 ? 0 : k.drift ? k.drift * (1.05 + 0.75 * clamp(k.steer * k.drift, -0.8, 1)) : k.steer * 1.62;
    k.hd += turn * clamp(k.v / 12, 0, 1) * (k.v > 27 ? 0.86 : 1) * dt;
    k.va += wrapA(k.hd - k.va) * ease(k.drift ? 4.6 : 11, dt);
    k.x -= Math.sin(k.va) * k.v * dt;
    k.z -= Math.cos(k.va) * k.v * dt;
    // Find where we are along the course again, searching only nearby.
    const i0 = Math.round((k.s / L) * N);
    let b = 1e9, bi = i0;
    for (let q = -5; q <= 9; q++) {
      const i = (i0 + q + N) % N, d = (px[i] - k.x) ** 2 + (pz[i] - k.z) ** 2;
      if (d < b) {
        b = d;
        bi = i;
      }
    }
    const dx = k.x - px[bi], dz = k.z - pz[bi];
    const s = wrapS((bi / N) * L + dx * tx[bi] + dz * tz[bi]);
    let ds = s - k.s;
    if (ds > L / 2) ds -= L;
    if (ds < -L / 2) ds += L;
    k.prog += ds;
    k.s = s;
    k.lat = -dx * tz[bi] + dz * tx[bi];
    const lim = HW + 4.6;
    if (Math.abs(k.lat) > lim) {
      const [wx, , wz] = spot(k.s, Math.sign(k.lat) * lim);
      k.x = wx;
      k.z = wz;
      k.v *= 1 - 1.4 * dt;
      k.va += wrapA(dirAt(k.s) - k.va) * ease(6, dt);
      k.hd += wrapA(dirAt(k.s) - k.hd) * ease(3, dt);
      k.lat = Math.sign(k.lat) * lim;
    }
    k.y = at(py, k.s);
    const live = k.me && h.phase === "play" && !k.done;
    for (const p of pads) if (Math.abs(wrapS(k.s - p.s + 3) - 3) < 2.8 && Math.abs(p.lat - k.lat) < 2 && k.boost < 0.9 && k.spin <= 0) {
      k.boost = 1.0;
      if (live) h.sound.whoosh();
    }
    for (const q of boxes) if (q.off <= 0 && Math.abs(wrapS(k.s - q.s + 3) - 3) < 1.5 && Math.abs(q.lat - k.lat) < 1.5) {
      q.off = 2.6;
      st.bits.burst(q.m.position.x, q.m.position.y, q.m.position.z, ["#ff4f7b", "#ffd23f", "#2f8bff", "#2fd36b"], 14, 6, 0.24, 0.6);
      if (live) h.sound.pop(8);
      if (!k.item) {
        const place = karts.filter((o) => o.prog > k.prog).length;
        const bag: Item[] = place < 2 ? ["banana", "banana", "shield", "boost"] : place < 5 ? ["rocket", "boost", "boost", "banana", "shield"] : ["rocket", "triple", "boost", "triple"];
        k.item = pick(bag);
        k.uses = k.item === "triple" ? 3 : 1;
        k.roll = 0.9;
      }
    }
    if (k.me) for (const q of coins) if (q.off <= 0 && Math.abs(wrapS(k.s - q.s + 3) - 3) < 1.3 && Math.abs(q.lat - k.lat) < 1.35) {
      q.off = 14;
      if (live) {
        h.coin();
        h.sound.coin(coinN++ % 6);
      }
      st.bits.burst(q.m.position.x, q.m.position.y, q.m.position.z, ["#ffd23f", "#fff3b0"], 6, 4, 0.16, 0.4);
    }
    for (const q of [...bananas]) if ((q.by !== k || q.age > 0.8) && Math.abs(wrapS(k.s - q.s + 3) - 3) < 1.2 && Math.abs(q.lat - k.lat) < 1.15) {
      bananaP.remove(q.m);
      bananas.splice(bananas.indexOf(q), 1);
      hit(k, q.by);
    }
    if (k.prog >= L * LAPS && !k.done) {
      k.done = ++finished;
      if (k.me && !over && !h.duo) finish();
    }
  }
  /** Two players: wait a little for the second one, then compare. */
  function photo(dt: number) {
    const [a, b] = karts;
    if (over || (!a.done && !b.done)) return;
    waitT += dt;
    if (!(a.done && b.done) && waitT < 12) return;
    if (waitT < 1.2) return;
    over = true;
    const r = ranks(), pa = r.indexOf(a), pb = r.indexOf(b), w = pa < pb ? a : b;
    for (let i = 0; i < 6; i++) st.bits.burst(w.x + rand(-4, 4), w.y + rand(3, 6), w.z + rand(-4, 4), [COL[w.i as Who], "#ffd23f", "#ffffff"], 20, 8, 0.26, 1.6, 9);
    h.duel(w.i as Who, `${ORD[Math.min(pa, pb)]} place against ${ORD[Math.max(pa, pb)]}`);
  }
  function finish() {
    over = true;
    const p = karts[0].done;
    if (p <= 3) {
      h.coin([25, 15, 10][p - 1]);
      for (let i = 0; i < 6; i++) st.bits.burst(karts[0].x + rand(-4, 4), karts[0].y + rand(3, 6), karts[0].z + rand(-4, 4), ["#ffd23f", "#ff4f7b", "#7ff0ff", "#b6ff3a", "#ffffff"], 20, 8, 0.26, 1.6, 9);
      h.win(4 - p, p === 1 ? "You won the race!" : `${ORD[p - 1]} place!`);
    } else h.over(`${ORD[p - 1]} place. Top 3 to move on`);
  }
  function place(dt: number) {
    for (const k of karts) {
      const pitch = Math.atan2(at(py, k.s + 1.6) - at(py, k.s - 1.6), 3.2) * Math.cos(k.hd - dirAt(k.s));
      const off = Math.abs(k.lat) > HW + 0.5;
      k.yaw += ((k.drift ? k.drift * 0.42 : k.steer * 0.1) - k.yaw) * ease(9, dt);
      k.lean = Math.max(0, k.lean - dt * 1.5);
      const hop = k.lean > 0.05 ? Math.sin((1 - k.lean / 0.35) * Math.PI) * 0.35 : 0;
      k.root.position.set(k.x, k.y + 0.05 + Math.max(0, hop) + (off && k.v > 6 ? Math.abs(Math.sin(t * 38 + k.i)) * 0.09 : Math.sin(t * 50 + k.i) * 0.008), k.z);
      k.root.rotation.set(pitch + (k.boost > 0 ? 0.05 : 0), k.hd + k.yaw + (k.spin > 0 ? k.spin * 11 : 0), 0);
      k.tilt.rotation.z = -k.yaw * 0.24 + k.steer * -0.03;
      k.kid.body.rotation.z = k.yaw * 0.5 + k.steer * 0.12;
      k.kid.head.rotation.y = k.steer * 0.35 + (k.me ? 0 : Math.sin(t * 0.7 + k.i) * 0.12);
      k.bubble.visible = k.shield > 0 && (k.shield > 2 || Math.floor(t * 10) % 2 === 0);
      if (!dt || clock < 0) continue;
      const bx = Math.sin(k.hd + k.yaw), bz = Math.cos(k.hd + k.yaw);
      const close = people().some((q) => Math.hypot(k.x - q.x, k.z - q.z) < 45);
      if (!close) continue;
      if (k.boost > 0) for (const s of [-0.3, 0.3]) st.bits.one(k.x + bx * 1.6 + bz * s, k.y + 0.65, k.z + bz * 1.6 - bx * s, bx * 5 + rand(-1, 1), rand(0, 1.4), bz * 5 + rand(-1, 1), pick(["#ffd23f", "#ff8a1f", "#ff4a1f"]), 0.34, 0.26, 0);
      if (k.drift && Math.random() < 0.8) {
        const c = k.charge > 1.9 ? "#ff8a1f" : k.charge > 0.85 ? "#3fc8ff" : "#f4f6fa";
        for (const s of [-0.8, 0.8]) st.bits.one(k.x + bx * 1.0 + bz * s, k.y + 0.14, k.z + bz * 1.0 - bx * s, bx * 3 + rand(-2, 2), rand(1, 3.4), bz * 3 + rand(-2, 2), c, k.charge > 0.85 ? 0.17 : 0.28, 0.34, k.charge > 0.85 ? 9 : 0, k.charge > 0.85 ? 0 : 1.4);
      } else if (off && k.v > 8 && Math.random() < 0.5) st.bits.one(k.x + bx, k.y + 0.2, k.z + bz, rand(-1.5, 1.5), rand(1, 3), rand(-1.5, 1.5), C.land[1], 0.34, 0.5, 5);
    }
  }
  const ranks = () => [...karts].sort((a, b) => (a.done || 99) - (b.done || 99) || b.prog - a.prog);

  function icon(it: Item, x: number, y: number, s: number) {
    const g = ui.g;
    g.save();
    g.translate(x, y);
    g.scale(s / 50, s / 50);
    g.lineJoin = "round";
    g.lineWidth = 5;
    g.strokeStyle = "#1a1626";
    const shape = (c: string, pts: number[][]) => {
      g.beginPath();
      pts.forEach(([a, b]) => g.lineTo(a, b));
      g.closePath();
      g.stroke();
      g.fillStyle = c;
      g.fill();
    };
    if (it === "boost" || it === "triple") {
      const bolt = [[5, -20], [-13, 4], [-1, 4], [-5, 20], [13, -5], [1, -5]];
      if (it === "triple") for (const d of [-9, 9]) shape("#ff9f1c", bolt.map(([a, b]) => [a * 0.75 + d, b * 0.75 + 3]));
      shape("#ffd23f", bolt);
    } else if (it === "banana") {
      g.beginPath();
      g.moveTo(-15, -12);
      g.quadraticCurveTo(-9, 17, 16, 10);
      g.quadraticCurveTo(-1, 6, -7, -15);
      g.closePath();
      g.stroke();
      g.fillStyle = "#ffd92e";
      g.fill();
    } else if (it === "rocket") {
      g.rotate(0.7);
      shape("#ffd23f", [[-12, 12], [-7, 0], [7, 0], [12, 12]]);
      shape("#ff3b46", [[-7, 14], [-7, -8], [0, -20], [7, -8], [7, 14]]);
      disc(g, 0, -4, 3.6, "#ffffff");
    } else if (it === "shield") shape("#3fc8ff", [[0, -19], [16, -12], [14, 6], [0, 20], [-14, 6], [-16, -12]]);
    g.restore();
  }

  /** Put the camera behind a kart. */
  function chase(me: Kart, i: number, tall: boolean, d: number) {
    const c = cams[i], intro = clamp(-clock / 3.4, 0, 1);
    c.h += wrapA(me.va + (me.done ? t * 0.9 : intro * 1.5 * (h.auto ? 0 : 1)) - c.h) * ease(me.done ? 2 : 5.2, d);
    const back = (tall ? 8.6 : 7.4) + intro * 3, up = (tall ? 4.6 : 3.5) + intro * 1.4;
    c.y += (me.y + up - c.y) * ease(8, d);
    c.fov += (st.baseFov * (tall ? 1.24 : 1) + (me.boost > 0 ? 13 : clamp(me.v / TOP, 0, 1) * 4) - c.fov) * ease(5, d);
    st.cam.fov = c.fov;
    st.cam.updateProjectionMatrix();
    st.cam.position.set(me.x + Math.sin(c.h) * back, Math.max(c.y, me.y + 1.6), me.z + Math.cos(c.h) * back);
    const ahead = 5;
    st.cam.lookAt(me.x - Math.sin(c.h) * ahead, me.y + 1.3, me.z - Math.cos(c.h) * ahead);
    st.follow(me.x - Math.sin(c.h) * 12, me.y, me.z - Math.cos(c.h) * 12);
  }
  function map(mx: number, my: number, ms: number) {
    const g = ui.g;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < N; i += 6) {
      x0 = Math.min(x0, px[i]);
      x1 = Math.max(x1, px[i]);
      z0 = Math.min(z0, pz[i]);
      z1 = Math.max(z1, pz[i]);
    }
    const sc = (ms - 14) / Math.max(x1 - x0, z1 - z0), ox = mx + ms / 2 - ((x0 + x1) / 2) * sc, oy = my + ms / 2 - ((z0 + z1) / 2) * sc;
    g.lineJoin = "round";
    for (const [c, w] of [["rgba(20,16,40,.55)", 11], ["#ffffff", 5.5]] as [string, number][]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      for (let i = 0; i < N; i += 6) g.lineTo(ox + px[i] * sc, oy + pz[i] * sc);
      g.closePath();
      g.stroke();
    }
    for (const k of [...karts].reverse()) {
      disc(g, ox + k.x * sc, oy + k.z * sc, k.me ? 7.5 : 5, "#1a1626");
      disc(g, ox + k.x * sc, oy + k.z * sc, k.me ? 5.5 : 3.4, h.duo && k.me ? COL[k.i as Who] : k.me ? (PAINT[h.skin] ?? PAINT.ziggy)[0] : DRIVERS[k.i].kart[0]);
    }
  }
  function hud(me: Kart, W: number, H: number, tall: boolean) {
    const g = ui.g, { rank, hint, warn } = me, two = h.duo;
    if (clock < 0 && clock > -3.05) {
      const n = Math.ceil(-clock), f = -clock - Math.floor(-clock);
      label(g, String(n), W / 2, H * 0.36, 110 * (0.8 + f * 0.5), ["#2fd36b", "#ffd23f", "#ff8a1f", "#ff4f5e"][n] ?? "#fff");
    } else if (clock >= 0 && clock < 0.9 && !h.auto) label(g, "GO!", W / 2, H * 0.36, 130, "#2fd36b");
    if (clock < 0 && !h.auto && !two) label(g, C.name, W / 2, H * 0.2, Math.min(44, W * 0.1), "#ffffff");
    if (clock > 0 && !me.done) {
      const s = tall ? 52 : 62;
      label(g, ORD[rank - 1], tall ? 58 : 74, tall ? (two ? 68 : 104) : two && h.input.touch ? 156 : H - 52, s, rank === 1 ? "#ffd23f" : rank <= 3 ? "#ffffff" : "#ffb3a8");
    }
    // Item slot; on phones it is also the button.
    const touch = h.input.touch && !two, bx = W / 2, by = touch ? H - 84 : two && tall && me.i ? 52 : 98, r = touch ? 44 : 35;
    const shown: Item = me.roll > 0 ? (["boost", "rocket", "banana", "shield"] as Item[])[Math.floor(itemSpin * 14) % 4] : me.item;
    if (me.item || touch) {
      g.globalAlpha = me.item ? 1 : 0.35;
      disc(g, bx, by + 4, r + 4, "rgba(20,16,40,.45)");
      disc(g, bx, by, r + 3, "#ffffff");
      disc(g, bx, by, r - 2, me.item ? "#5a49c9" : "#8b93a8");
      if (shown) icon(shown, bx, by, r * 1.35 * (me.roll > 0 ? 0.8 : 1 + Math.sin(t * 6) * 0.05));
      g.globalAlpha = 1;
      if (me.uses > 1) label(g, `×${me.uses}`, bx + r * 0.8, by + r * 0.7, 22, "#ffd23f");
      if (!touch && me.item && hint > 0.9 && hint < 6) label(g, two ? (h.input.touch ? "Item!" : me.i ? "K" : "G") : "E or click", bx, by + r + 22, 18, "#ffffff");
    }
    if (me.drift && !me.done) {
      const w = 84, k = clamp(me.charge / 1.9, 0, 1), y = H * (two ? 0.62 : 0.72);
      rr(g, W / 2 - w / 2, y, w, 11, 6);
      g.fillStyle = "rgba(20,16,40,.5)";
      g.fill();
      rr(g, W / 2 - w / 2 + 2, y + 2, Math.max(7, (w - 4) * k), 7, 4);
      g.fillStyle = me.charge > 1.9 ? "#ff8a1f" : me.charge > 0.85 ? "#3fc8ff" : "#ffffff";
      g.fill();
    }
    if (warn > 0 && Math.floor(t * 8) % 2) label(g, "Rocket behind you!", W / 2, H * 0.62, Math.min(28, W * 0.065), "#ff4f5e");
    if (!me.done && Math.abs(me.lat) < 20 && Math.abs(wrapA(me.hd - dirAt(me.s))) > 2 && me.spin <= 0 && clock > 1) label(g, "Wrong way!", W / 2, H * 0.4, Math.min(48, W * 0.11), "#ff4f5e");
  }

  return {
    reset,
    update(dt) {
      t += dt;
      padT.offset.y = -((t * 1.6) % 1);
      if (clock < 0 || !over) clock += dt;
      const me = karts[0];
      if (h.phase === "play" && !h.auto) {
        const n = Math.ceil(-clock);
        if (clock < 0 && n < lit && n <= 3) {
          lit = n;
          h.sound.tone(440, 0.22, { type: "square", vol: 0.08 });
        }
        if (clock < 0 && h.duo) seats.forEach((q) => q.read(h.input, h.w, h.h));
        if (clock > -0.32 && clock < 0.25) for (const k of people()) {
          const go = h.duo ? seats[k.i].aHit || h.input.hit(k.i ? "ArrowUp" : "KeyW") : h.input.pressed || h.input.hit("Space", "ArrowUp", "KeyW");
          if (k.launch || !go) continue;
          k.launch = true;
          k.boost = 1.2;
          tell(k, "Flying start!");
          h.sound.whoosh();
        }
        if (clock >= 0 && lit > 0) {
          lit = 0;
          h.sound.tone(880, 0.5, { type: "square", vol: 0.09 });
        }
        if (!me.done || h.duo) h.sound.engine(clamp(Math.max(...people().map((k) => k.v)) / 34, 0, 1) + (clock < 0 ? Math.abs(Math.sin(t * 5)) * 0.18 : 0), 0.035);
        if (me.drift && Math.floor(t * 9) !== Math.floor((t - dt) * 9)) h.sound.noise(0.12, { f: 2300, type: "bandpass", q: 4, vol: 0.07 });
      }
      for (const k of karts) drive(k, dt);
      for (let a = 0; a < karts.length; a++) for (let b = a + 1; b < karts.length; b++) {
        const p = karts[a], q = karts[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d > 1.75 || d < 0.01) continue;
        const o = (1.75 - d) / 2 / d;
        p.x -= dx * o;
        p.z -= dz * o;
        q.x += dx * o;
        q.z += dz * o;
        if ((p.me || q.me) && Math.abs(p.v - q.v) > 3 && h.phase === "play") h.sound.thud(0.4);
        if (p.boost > 0 !== q.boost > 0) (p.boost > 0 ? q : p).v *= 0.97;
      }
      for (const b of bananas) b.age += dt;
      for (const r of [...rockets]) {
        r.s += 44 * dt;
        r.life -= dt;
        const goal = r.to && !r.to.done ? r.to : null;
        const d = goal ? wrapS(goal.s - r.s + L / 2) - L / 2 : 99;
        if (goal) r.lat += (goal.lat - r.lat) * ease(d < 20 ? 7 : 2, dt);
        const [x, y, z] = spot(r.s, r.lat);
        r.m.position.set(x, y + 0.8, z);
        r.m.rotation.set(0, dirAt(r.s), t * 9, "YXZ");
        st.bits.one(x, y + 0.8, z, rand(-1, 1), rand(0, 1), rand(-1, 1), pick(["#ffd23f", "#ff8a1f", "#dfe5ef"]), 0.3, 0.4, -1, 0.8);
        const struck = karts.find((k) => k !== r.by && Math.hypot(k.x - x, k.z - z) < 1.9);
        if (struck) hit(struck, r.by);
        if (struck || r.life < 0) {
          st.bits.burst(x, y + 0.8, z, ["#ffd23f", "#ff5a1f", "#ffffff"], 18, 7, 0.3, 0.6);
          rocketP.remove(r.m);
          rockets.splice(rockets.indexOf(r), 1);
        }
      }
      photo(dt);
      boxes.forEach((b, i) => {
        b.off -= dt;
        b.m.visible = b.off <= 0;
        b.m.rotation.set(t * 0.9 + i, t * 1.3, 0);
        b.m.scale.setScalar(b.off <= 0 ? clamp(-b.off * 4 + 0.05, 0.05, 1) : 1);
      });
      coins.forEach((b) => {
        b.off -= dt;
        b.m.visible = b.off <= 0;
        b.m.rotation.y = t * 3 + b.s;
      });
      const order = ranks();
      for (const k of people()) {
      k.warn -= dt;
      k.newsT = Math.max(0, k.newsT - dt);
      const me = k, rank = k.rank, now = order.indexOf(me) + 1;
      if (now < rank && clock > 3 && h.phase === "play" && !me.done) h.sound.tone(660, 0.1, { type: "square", vol: 0.04, to: 990 });
      k.rank = now;
      const lap = clamp(Math.floor(me.prog / L) + 1, 1, LAPS);
      if (lap !== k.lap && clock > 0) {
        if (k.lap && !me.done) {
          tell(k, lap === LAPS ? "Final lap!" : `Lap ${lap}`, lap === LAPS);
          if (h.phase === "play") h.sound.winner();
        }
        k.lap = lap;
      }
      k.hint = me.item ? k.hint + dt : 0;
      }
      const lap = clamp(Math.floor(me.prog / L) + 1, 1, LAPS);
      h.score(me.done ? 100 : clamp((me.prog / (L * LAPS)) * 100, 0, 99));
      h.stat(h.duo ? C.name : `Lap ${lap}/${LAPS} · ${ORD[me.rank - 1]}`);
      world.children.forEach((o) => {
        if (o.userData.fly !== undefined) o.position.y += Math.sin(t * 0.6 + o.userData.fly) * dt * 0.8;
      });
    },
    draw(dt) {
      const d = Math.min(dt || 0.016, 1 / 30), me = karts[0];
      place(dt ? d : 0);
      st.cam.updateProjectionMatrix();
      const both = h.duo;
      itemSpin += dt;
      if (!both) {
        chase(me, 0, st.cam.aspect < 1, d);
        if (me.boost > 0) st.shake = Math.max(st.shake, 0.035);
        st.render(dt);
      } else {
        st.shake = 0;
        st.split(h.w, h.h, dt, (i) => chase(karts[i], i, st.cam.aspect < 1, d));
      }
      ui.clear(dt);
      if (h.phase === "ready" || h.phase === "over" || h.phase === "won" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h;
      if (!both) {
        map(W - (W < H ? 92 : 120) - 16, W < H ? 76 : 72, W < H ? 92 : 120);
        return hud(me, W, H, W < H);
      }
      const stack = H > W, vw = stack ? W : W / 2, vh = stack ? H / 2 : H;
      for (const k of [karts[0], karts[1]]) {
        const x = stack ? 0 : k.i * vw, y = stack ? k.i * vh : 0, c = COL[k.i as Who];
        g.save();
        g.translate(x, y);
        hud(k, vw, vh, vw < 460);
        // Whose half is this, and what just happened to them.
        const ty = stack ? 28 : 78, tx = k.i && !stack ? vw - 62 : 62;
        rr(g, tx - 46, ty - 14, 92, 28, 14);
        g.fillStyle = c;
        g.fill();
        label(g, NAME[k.i], tx, ty + 1, 16, "#ffffff", "");
        const lap = clamp(Math.floor(k.prog / L) + 1, 1, LAPS);
        if (!k.done && clock > 0) label(g, `Lap ${lap}/${LAPS}`, stack ? vw - 50 : tx, stack ? vh * 0.5 : ty + 30, 18, "#ffffff");
        if (k.done) label(g, ORD[k.done - 1], vw / 2, vh * 0.4, 84, k.done === 1 ? "#ffd23f" : "#ffffff");
        else if (k.newsT > 0) {
          g.globalAlpha = Math.min(1, k.newsT * 3);
          label(g, k.news, vw / 2, vh * 0.3, Math.min(34, vw * 0.08), "#ffd23f");
          g.globalAlpha = 1;
        }
        if (clock < 0 && !h.input.touch && !h.auto) label(g, k.i ? "Arrows, L drift, K item" : "WASD, F drift, G item", vw / 2, vh * 0.9, Math.min(24, vw * 0.05), "#ffffff");
        g.restore();
        seats[k.i].draw(ui, h.input, "Drift", "Item");
      }
      g.fillStyle = "#171320";
      if (stack) g.fillRect(0, vh - 2, W, 4);
      else g.fillRect(vw - 2, 0, 4, H);
      if (stack) map(W - 88, 62, 76);
      else map(W / 2 - 48, 58, 96);
    },
    poster() {
      const me = karts[0];
      let s = 0.2 * L;
      for (let k = 0; k < N; k++) {
        const c = at(cv, s);
        if (Math.abs(c) > 0.018 && Math.abs(c) < 0.03) break;
        s += 1.5;
      }
      const side = Math.sign(at(cv, s)) || 1;
      const put = (k: Kart, ds: number, lat: number, drift: number) => {
        const [x, y, z] = spot(s + ds, lat);
        Object.assign(k, { x, y, z, s: wrapS(s + ds), lat, hd: dirAt(s + ds), va: dirAt(s + ds), drift, yaw: drift * 0.42, steer: drift, charge: 2, boost: k.me ? 1 : 0, spin: 0, shield: 0, lean: 0, done: 0 });
      };
      karts.forEach((k, i) => put(k, -40 - i * 4, 0, 0));
      put(me, 0, 0.6, side);
      put(karts[1], -4.6, -3, side);
      put(karts[4], -6.2, 3.4, side);
      put(karts[3], -11, 0.4, side);
      put(karts[2], -14, -3.6, side);
      clock = 9;
      place(0);
      const a = dirAt(s);
      const fx = -Math.sin(a), fz = -Math.cos(a);
      st.cam.fov = 44;
      st.cam.updateProjectionMatrix();
      const sd = -side * 1.7;
      st.cam.position.set(me.x + fx * 5.3 - fz * sd, me.y + 1.55, me.z + fz * 5.3 + fx * sd);
      st.cam.lookAt(me.x - fx * 1.5, me.y + 1.0, me.z - fz * 1.5);
      for (let i = 0; i < 14; i++) st.bits.one(me.x - fx * 1.2 + rand(-1, 1), me.y + rand(0.1, 0.7), me.z - fz * 1.2 + rand(-1, 1), 0, 0, 0, pick(["#ffd23f", "#ff8a1f"]), rand(0.12, 0.28), 1, 0);
      st.follow(me.x, me.y, me.z);
      st.bits.update(0);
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
