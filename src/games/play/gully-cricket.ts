import { Kid, Stage, THREE, bake, ball, box, cyl, lite, mat, mesh, rock, rod, soft, tex, type V3 } from "../kit/three";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { HAIRS, SKINS, crouch, idle, party, reach, turnTo } from "../kit/stadium";
import { BatControl, Batter, G, LEAD, PLANE, RELEASE, bowlPose, cricketBall, delivery, flight, onStumps, strike, type Call, type Delivery } from "../kit/cricket";
import { clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 126, root: 40, mood: "minor", chords: [0, 0, 5, 6], lead: [0, 2, 0, 4, 2, 0, -1, 2, 0, 2, 4, 5, 4, 2, 0, -1] };

const WALL = 5.1, ROOF = 7.6, END = -45, BACK = 7.5;
const SKIN: Record<string, [string, string, string]> = { rocket: ["#ff5a36", "#ffd23f", "#2f55c8"], teal: ["#12b886", "#ffffff", "#5b3420"], purple: ["#8a3ffc", "#ffd23f", "#23262e"], gold: ["#ffc21a", "#c0392b", "#23262e"] };

interface Lv { runs: number; balls: number; men: number; fast: number; prizes: number; uncle: number; tricks: number }
const LEVELS: Lv[] = [
  { runs: 14, balls: 10, men: 2, fast: 1.2, prizes: 2, uncle: 0, tricks: 0 },
  { runs: 20, balls: 10, men: 2, fast: 1.12, prizes: 2, uncle: 1, tricks: 0 },
  { runs: 26, balls: 12, men: 3, fast: 1.08, prizes: 3, uncle: 1, tricks: 0.2 },
  { runs: 24, balls: 9, men: 3, fast: 1.02, prizes: 3, uncle: 1, tricks: 0.3 },
  { runs: 34, balls: 12, men: 3, fast: 1.0, prizes: 3, uncle: 2, tricks: 0.4 },
  { runs: 27, balls: 10, men: 4, fast: 0.98, prizes: 3, uncle: 2, tricks: 0.4 },
  { runs: 34, balls: 12, men: 4, fast: 0.94, prizes: 3, uncle: 2, tricks: 0.5 },
  { runs: 28, balls: 9, men: 4, fast: 0.92, prizes: 4, uncle: 2, tricks: 0.55 },
  { runs: 40, balls: 12, men: 4, fast: 0.9, prizes: 4, uncle: 3, tricks: 0.6 },
  { runs: 35, balls: 10, men: 5, fast: 0.87, prizes: 4, uncle: 3, tricks: 0.65 },
  { runs: 45, balls: 12, men: 5, fast: 0.84, prizes: 4, uncle: 3, tricks: 0.7 },
  { runs: 52, balls: 13, men: 5, fast: 0.8, prizes: 4, uncle: 3, tricks: 0.8 },
];
const SPOTS: [number, number][] = [[1.8, -23], [-2.3, -30], [2.9, -12.5], [-3.3, -17], [0, -39]];

type Ph = "wait" | "run" | "air" | "play" | "dead";
interface Mark { x: number; y: number; z: number; r: number; kind: "window" | "drum" | "pot" | "uncle"; pts: number; g: THREE.Group; ring: THREE.Mesh; live: boolean }
interface Man { k: Kid; hx: number; hz: number; tx: number; tz: number; go: number }
interface Ev { t: number; what: "wall" | "mark" | "bounce"; m?: Mark }

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#3f8fe8", "#ffe0b0"], fog: [48, 150], fov: 40, sun: { dir: [-9, 21, 9], area: 24, power: 2.9, color: "#ffe6b8" }, ambient: { sky: "#fff0dc", ground: "#b98d6a", power: 2.0 } });
  const ui = new Overlay(h), S = st.scene, r = seeded(12);

  /* the lane */
  const road = tex(512, 512, (g) => {
    g.fillStyle = "#c9ab86";
    g.fillRect(0, 0, 512, 512);
    const q = seeded(4);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = q() > 0.5 ? "rgba(255,240,210,.14)" : "rgba(90,60,40,.1)";
      g.beginPath();
      g.arc(q() * 512, q() * 512, q() * 5 + 1, 0, 7);
      g.fill();
    }
    g.strokeStyle = "rgba(110,78,54,.28)";
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      let x = q() * 512, y = q() * 512;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) g.lineTo((x += (q() - 0.5) * 70), (y += (q() - 0.5) * 70));
      g.stroke();
    }
  });
  road.repeat.set(2, 9);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(14, 90).rotateX(-Math.PI / 2).translate(0, 0, -12), new THREE.MeshStandardMaterial({ map: road, roughness: 0.95 }));
  lane.receiveShadow = true;
  S.add(lane);
  const P: THREE.BufferGeometry[] = [];
  const add = (...g: THREE.BufferGeometry[]) => P.push(...g);
  for (const s of [-1, 1]) add(box(0.5, 0.16, 66, "#e9d9bd", [s * (WALL - 0.1), 0.08, -22]), box(0.34, 0.03, 66, "#6d5a4b", [s * (WALL - 0.52), 0.02, -22]));
  // Chalk: crease, run lines.
  const chalk = (w: number, z: number) => add(box(w, 0.012, 0.09, "#ffffff", [0, 0.012, z]));
  chalk(2.6, -1.25);
  chalk(2.6, -16.9);
  for (const z of [-13, -24, -35]) for (let x = -4; x <= 4; x += 1) add(box(0.6, 0.012, 0.1, "#fff3c9", [x, 0.012, z]));

  const TINT = ["#ff9d7a", "#7fd0d8", "#ffd27a", "#c9b6f2", "#9fdc9a", "#ff9fc0", "#8fbdf5", "#f7c59a"];
  const slots: { x: number; y: number; z: number }[] = [];
  function house(s: number, z: number, w: number, c: string, n: number) {
    const x = s * (WALL + 3), f = s * WALL, hh = ROOF - (n % 3) * 0.25;
    const at = (dx: number, y: number, dz: number): V3 => [f + s * dx, y, z + dz];
    add(box(6, hh, w - 0.12, c, [x, hh / 2, z]), box(6.4, 0.32, w + 0.1, "#fff6e4", [x, hh, z]), box(0.14, 0.9, w - 0.12, "#a86e4c", at(-0.02, 0.45, 0)), box(0.2, 0.18, w - 0.1, "#fff6e4", at(-0.03, 3.65, 0)));
    // Door with an awning.
    const dz = n % 2 ? w * 0.27 : -w * 0.27;
    add(soft(0.16, 2.3, 1.25, 0.05, ["#2f6fb8", "#c0392b", "#1d8f6a", "#8a4bb8"][n % 4], at(-0.04, 1.15, dz)), box(0.1, 2.5, 1.5, "#fff6e4", at(0.01, 1.25, dz)), ball(0.06, "#ffd23f", at(-0.16, 1.1, dz + 0.42)));
    for (let i = 0; i < 5; i++) add(box(0.95, 0.07, 0.36, i % 2 ? "#ffffff" : ["#ff5a5a", "#2fae7a", "#ff9f1c"][n % 3], [f - s * 0.42, 2.82, z + dz + (i - 2) * 0.36], [0, 0, s * 0.32]));
    // Windows: upper pair and one beside the door.
    for (const [y, q] of [[5.35, -w * 0.26], [5.35, w * 0.26], [1.95, -dz]] as [number, number][]) {
      add(box(0.12, 1.5, 1.7, "#fff6e4", at(-0.02, y, q)), box(0.14, 1.24, 1.42, n % 2 ? "#5f9fc4" : "#4b87ad", at(-0.03, y, q)), box(0.18, 1.24, 0.07, "#fff6e4", at(-0.03, y, q)), box(0.18, 0.07, 1.42, "#fff6e4", at(-0.03, y, q)));
      for (const e of [-1, 1]) add(box(0.08, 1.35, 0.5, ["#2f6fb8", "#1d8f6a", "#c0392b", "#d9822b"][(n + 1) % 4], at(-0.1, y, q + e * 1.13)));
      slots.push({ x: f - s * 0.06, y, z: z + q });
    }
    if (n % 2 === 0) {
      // Balcony.
      add(box(1.15, 0.16, w * 0.92, "#fff6e4", [f - s * 0.5, 3.95, z]), box(0.07, 0.08, w * 0.92, "#7a4a2b", [f - s * 1.02, 4.85, z]));
      for (let i = 0; i <= 10; i++) add(cyl(0.025, 0.025, 0.9, 5, "#7a4a2b", [f - s * 1.02, 4.42, z + (i / 10 - 0.5) * w * 0.9]));
      for (const e of [-0.38, 0.36]) add(cyl(0.16, 0.12, 0.26, 9, "#c96a3a", [f - s * 0.72, 4.17, z + w * e]), rock(0.24, "#4fbf5b", [f - s * 0.72, 4.45, z + w * e]), ball(0.07, "#ff5a8a", [f - s * 0.84, 4.6, z + w * e]));
    }
    // Roof: water tank and washing.
    if (n % 3 === 0) add(cyl(0.95, 0.95, 1.5, 16, "#23262e", [x, hh + 1.15, z]), cyl(0.5, 0.95, 0.3, 16, "#2f333d", [x, hh + 2.05, z]), box(2.1, 0.4, 2.1, "#d8cbb4", [x, hh + 0.3, z]));
    else {
      add(cyl(0.05, 0.05, 1.7, 6, "#7a4a2b", [f + s * 0.8, hh + 0.9, z - w * 0.36]), cyl(0.05, 0.05, 1.7, 6, "#7a4a2b", [f + s * 0.8, hh + 0.9, z + w * 0.36]), box(0.03, 0.03, w * 0.72, "#f4f4f4", [f + s * 0.8, hh + 1.6, z]));
      for (let i = 0; i < 4; i++) add(box(0.04, 0.8 + r() * 0.3, 0.62, pick(["#ff5a8a", "#ffffff", "#ffd23f", "#2f8bff", "#2fd3a0"]), [f + s * 0.8, hh + 1.14, z + (i - 1.5) * w * 0.17]));
    }
  }
  for (const s of [-1, 1]) for (let i = -2; i < 7; i++) house(s, 3.6 - i * 7.6, 7.6, TINT[(i * 2 + 8 + (s > 0 ? 3 : 0)) % TINT.length], i + 6 + (s > 0 ? 1 : 0));
  // The far wall, painted by somebody's older brother.
  const wallT = tex(1024, 512, (g) => {
    g.fillStyle = "#f3dcb4";
    g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = "rgba(170,120,80,.4)";
    g.lineWidth = 4;
    for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) g.strokeRect(x * 84 - (y % 2) * 42, y * 58, 84, 58);
    g.fillStyle = "#e8402f";
    g.fillRect(0, 372, 1024, 26);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `400 260px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"}`;
    g.lineWidth = 26;
    g.strokeStyle = "#ffffff";
    g.strokeText("SIX!", 512, 200);
    g.fillStyle = "#2f55c8";
    g.fillText("SIX!", 512, 200);
    g.font = `400 80px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"}`;
    g.fillStyle = "#e8402f";
    g.fillText("4            4            4", 512, 456);
  });
  const far = new THREE.Mesh(new THREE.PlaneGeometry(13, 6.5), new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.9 }));
  far.position.set(0, 3.25, END);
  S.add(far);
  add(box(13, 0.4, 0.9, "#a86e4c", [0, 6.65, END - 0.3]));
  // Skyline behind it.
  for (let i = 0; i < 9; i++) add(box(6, 10 + r() * 12, 5, TINT[i % 8], [(i - 4) * 7.4, 5, END - 14 - (i % 3) * 7]));
  for (const [x, z, k] of [[-13, -52, 1.6], [12, -50, 1.9], [3, -54, 1.5]]) add(cyl(0.3, 0.45, 5 * k, 7, "#7a5238", [x, 2.5 * k, z]), rock(2.6 * k, "#4fae55", [x, 6 * k, z]), rock(2 * k, "#3d9a47", [x + 1.6 * k, 5.2 * k, z]));
  // Poles and a great tangle of wires.
  for (const [x, z] of [[-4.4, -8.6], [4.4, -26], [-4.4, -38]]) {
    add(cyl(0.09, 0.13, 8.6, 8, "#6b5a4d", [x, 4.3, z]), box(1.7, 0.12, 0.12, "#6b5a4d", [x, 8, z]), soft(0.5, 0.7, 0.4, 0.06, "#8f98a8", [x, 6.6, z + 0.2]));
  }
  for (let k = 0; k < 7; k++) {
    const a: V3 = k < 4 ? [-4.4 + (k - 1.5) * 0.45, 8, -8.6] : [4.4 + (k - 5) * 0.5, 8, -26], b: V3 = k < 4 ? [4.4 + (k - 1.5) * 0.45, 8, -26] : [-4.4 + (k - 5) * 0.5, 8, -38];
    for (let i = 0; i < 8; i++) {
      const p = (q: number): V3 => [lerp(a[0], b[0], q), 8 - Math.sin(q * Math.PI) * (0.5 + k * 0.12), lerp(a[2], b[2], q)];
add(rod(p(i / 8), p((i + 1) / 8), 0.018, "#2b2622", 4));
    }
  }
  // Bunting.
  for (const z of [-5.5, -20, -32]) for (let i = 0; i < 17; i++) {
    const q = i / 16, y = 7.1 - Math.sin(q * Math.PI) * 0.95;
    add(cyl(0.02, 0.24, 0.42, 3, ["#ff4f5e", "#ffd23f", "#2f8bff", "#2fd36b", "#ff8ad1"][i % 5], [lerp(-WALL, WALL, q), y, z], [Math.PI, 0, 0]));
  }
  // Scooter, handcart, crates and a snoozing cat.
  const scooter = (x: number, z: number, c: string, ry: number) => {
    const g = bake([cyl(0.27, 0.27, 0.14, 14, "#1b1c22", [0, 0.27, -0.62], [0, 0, Math.PI / 2]), cyl(0.27, 0.27, 0.14, 14, "#1b1c22", [0, 0.27, 0.62], [0, 0, Math.PI / 2]), soft(0.42, 0.5, 0.95, 0.16, c, [0, 0.6, 0.45]), soft(0.36, 0.13, 0.85, 0.06, "#23262e", [0, 0.92, 0.4]), soft(0.36, 0.1, 0.6, 0.04, c, [0, 0.33, -0.15]), soft(0.42, 0.78, 0.14, 0.06, c, [0, 0.72, -0.5], [-0.2, 0, 0]), box(0.72, 0.06, 0.06, "#23262e", [0, 1.16, -0.46]), ball(0.12, "#fffbe0", [0, 1.02, -0.64])]);
    g.rotateY(ry);
    g.translate(x, 0, z);
    add(g);
  };
  scooter(4.25, -7.2, "#2fb8a8", 0.3);
  scooter(-4.2, -20.5, "#ff6f4f", -0.35);
  scooter(-4.2, -22, "#f7c531", -0.4);
  add(soft(1.1, 0.7, 1.7, 0.05, "#b9793f", [4.2, 0.75, -31]), cyl(0.4, 0.4, 0.1, 16, "#5b3420", [3.6, 0.4, -31.4], [0, 0, Math.PI / 2]), ...[0, 1, 2, 3, 4, 5].map((i) => ball(0.2, ["#ff8f2a", "#e8402f", "#8fd14a"][i % 3], [4 + (i % 2) * 0.4, 1.2, -31.6 + Math.floor(i / 2) * 0.5])));
  S.add(mesh(bake(P), mat.solid, true, true));
  // An auto rickshaw waiting at the end.
  const auto = mesh(bake([soft(1.5, 0.85, 2.5, 0.2, "#ffd21f", [0, 0.8, 0]), soft(1.46, 0.75, 1.7, 0.16, "#1c8f4e", [0, 1.62, 0.25]), soft(1.5, 0.14, 2, 0.06, "#ffd21f", [0, 2.02, 0.2]), box(1.2, 0.6, 0.06, "#bfe6ff", [0, 1.52, -0.66], [0.2, 0, 0]), soft(1, 0.75, 0.5, 0.2, "#ffd21f", [0, 0.75, -1.25]), ball(0.13, "#fffbe0", [0, 0.92, -1.5]), cyl(0.27, 0.27, 0.18, 14, "#1b1c22", [0, 0.27, -1.25], [0, 0, Math.PI / 2]), cyl(0.27, 0.27, 0.18, 14, "#1b1c22", [-0.66, 0.27, 0.8], [0, 0, Math.PI / 2]), cyl(0.27, 0.27, 0.18, 14, "#1b1c22", [0.66, 0.27, 0.8], [0, 0, Math.PI / 2])]), mat.gloss);
  auto.position.set(-3.7, 0, -34.5);
  auto.rotation.y = Math.PI + 0.25;
  S.add(auto);
  /* kites */
  const kites = [0, 1, 2, 3].map((i) => {
    const m = mesh(bake([box(1.5, 1.5, 0.05, ["#ff4f7b", "#ffd23f", "#2fd36b", "#a04be0"][i], [0, 0, 0], [0, 0, Math.PI / 4]), box(0.06, 2, 0.08, "#5b3420"), box(1.4, 0.05, 0.08, "#5b3420"), box(0.16, 0.6, 0.04, "#ffffff", [0, -1.3, 0])]), mat.solid, false);
    S.add(m);
    return m;
  });
  /* crate for a wicket */
  const crate = new THREE.Group();
  crate.add(mesh(bake([...[0.12, 0.38, 0.64].map((y) => box(0.62, 0.14, 0.34, "#2f7dd8", [0, y, 0])), ...[-0.28, 0.28].map((x) => box(0.07, 0.74, 0.36, "#2566b8", [x, 0.38, 0])), ...[-0.13, 0, 0.13].map((x) => box(0.045, 0.72, 0.02, "#ffffff", [x, 0.37, -0.185]))])));
  S.add(crate);
  let crateV: V3 | null = null;

  const ballM = cricketBall("#e8402f"), shade = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3a2418", transparent: true, opacity: 0.45, depthWrite: false }));
  S.add(ballM, shade);
  const trailM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.4, depthWrite: false }), 24);
  trailM.frustumCulled = false;
  S.add(trailM);
  let trail: THREE.Vector3[] = [];
  const flatMat = (c: string, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.33, 30).rotateX(-Math.PI / 2), flatMat("#e8402f"));
  spot.position.y = 0.04;
  const aS = new THREE.Shape();
  [[-0.09, 0], [-0.09, 1.7], [-0.3, 1.7], [0, 2.35], [0.3, 1.7], [0.09, 1.7], [0.09, 0]].forEach(([x, y], i) => (i ? aS.lineTo(x, y) : aS.moveTo(x, y)));
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(aS).rotateX(-Math.PI / 2), flatMat("#2f55c8", 0.8));
  arrow.position.set(-0.05, 0.05, PLANE);
  S.add(spot, arrow);

  /* people */
  const tee = (n: number) => ({ skin: SKINS[(n * 2 + 1) % SKINS.length], hair: HAIRS[n % 4], top: ["#2fb8a8", "#ffffff", "#ff8ad1", "#8fd14a", "#5b8def", "#ffb01f"][n % 6], trim: ["#ffffff", "#e8402f", "#5b3df5", "#23262e"][n % 4], legs: ["#5b6f8f", "#8a6a4a", "#2f3a5c"][n % 3], shoes: "#ffffff" });
  const men: Man[] = SPOTS.map(([x, z], i) => {
    const k = lite(() => new Kid(tee(i)));
    S.add(k.root);
    k.root.position.set(x, 0, z);
    return { k, hx: x, hz: z, tx: x, tz: z, go: -1 };
  });
  const bowler = new Kid(tee(7));
  const fans = [[-WALL + 0.55, 4.03, -11.6], [-WALL + 0.55, 4.03, -13.1], [WALL - 0.55, 4.03, -19.6], [WALL - 0.55, 4.03, -4.6]].map(([x, y, z], i) => {
    const k = lite(() => new Kid(tee(i + 3)));
    k.root.position.set(x, y, z);
    k.root.rotation.y = x < 0 ? -Math.PI / 2 - 0.4 : Math.PI / 2 + 0.4;
    S.add(k.root);
    return k;
  });
  const uncle = lite(() => new Kid({ skin: "#c98a5e", hair: "#e9e9ee", top: "#f4f4f4", trim: "#d8d8e0", legs: "#7fa7d8", shoes: "#5b3420" }));
  uncle.root.visible = false;
  S.add(bowler.root, uncle.root);
  const dog = new THREE.Group(), dogB = mesh(bake([soft(0.34, 0.36, 0.85, 0.14, "#c98a4a", [0, 0.5, 0]), ball(0.23, "#c98a4a", [0, 0.8, -0.5]), soft(0.17, 0.14, 0.24, 0.06, "#f2d3a6", [0, 0.74, -0.72]), ball(0.04, "#1a1626", [0, 0.79, -0.85]), ball(0.035, "#1a1626", [-0.09, 0.87, -0.68]), ball(0.035, "#1a1626", [0.09, 0.87, -0.68]), soft(0.09, 0.2, 0.12, 0.04, "#8a5a2c", [-0.18, 0.93, -0.46]), soft(0.09, 0.2, 0.12, 0.04, "#8a5a2c", [0.18, 0.93, -0.46]), box(0.07, 0.35, 0.07, "#c98a4a", [0, 0.8, 0.46], [0.5, 0, 0])]));
  const paws = [[-0.12, -0.3], [0.12, -0.3], [-0.12, 0.32], [0.12, 0.32]].map(([x, z]) => {
    const m = mesh(soft(0.1, 0.34, 0.11, 0.04, "#f2d3a6", [0, -0.16, 0]));
    m.position.set(x, 0.36, z);
    dog.add(m);
    return m;
  });
  dog.add(dogB);
  dog.position.set(3.7, 0, -10);
  S.add(dog);
  let bat: Batter | null = null, shown = "";
  function me() {
    if (shown === h.skin && bat) return bat;
    if (bat) S.remove(bat.kid.root);
    shown = h.skin;
    const c = SKIN[h.skin] ?? SKIN.rocket;
    bat = new Batter({ skin: "#c98a5e", hair: "#23212e", top: c[0], trim: c[1], legs: c[2], shoes: "#ffffff" }, "#d9a562", c[0], false);
    S.add(bat.kid.root);
    return bat;
  }

  /* prizes to hit */
  let marks: Mark[] = [];
  const cv = (s: string, red: boolean) => tex(128, 128, (g) => {
    g.fillStyle = red ? "#e8402f" : "#ffd23f";
    g.beginPath();
    g.arc(64, 64, 60, 0, 7);
    g.fill();
    g.lineWidth = 9;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.fillStyle = red ? "#ffffff" : "#23212e";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `400 ${s.length > 2 ? 44 : 60}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"}`;
    g.fillText(s, 64, 68);
  });
  const badges = new Map<string, THREE.Texture>();
  const badge = (s: string, red: boolean) => {
    if (!badges.has(s)) badges.set(s, cv(s, red));
    return badges.get(s)!;
  };
  function prize(kind: Mark["kind"], x: number, y: number, z: number, pts: number) {
    const g = new THREE.Group(), s = Math.sign(x), rad = kind === "drum" ? 0.95 : kind === "pot" ? 0.7 : 1.05;
    if (kind === "drum") g.add(mesh(bake([cyl(0.45, 0.45, 1.15, 16, "#2f8bff", [0, 0.58, 0]), cyl(0.47, 0.47, 0.07, 16, "#1f5fc0", [0, 0.35, 0]), cyl(0.47, 0.47, 0.07, 16, "#1f5fc0", [0, 0.8, 0]), cyl(0.4, 0.4, 0.04, 16, "#1b3f80", [0, 1.16, 0])])));
    if (kind === "uncle") g.add(mesh(box(0.1, 1.24, 1.42, "#ffcf6b", [-s * 0.06, 0, 0]), mat.glow, false));
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: badge(kind === "uncle" ? "OUT" : `+${pts}`, kind === "uncle"), transparent: true, depthWrite: false }));
    ring.position.set(kind === "drum" ? 0 : -s * 0.5, kind === "drum" ? 1.9 : 0, 0);
    ring.renderOrder = 3;
    g.add(ring);
    g.position.set(x, y, z);
    S.add(g);
    marks.push({ x, y: kind === "drum" ? 0.6 : y, z, r: rad, kind, pts, g, ring, live: true });
  }
  function dress() {
    marks.forEach((m) => S.remove(m.g));
    marks = [];
    const L = cfg(), q = seeded(h.level * 17 + 5), used = new Set<number>();
    const choose = (lo: number, hi: number) => {
      for (let n = 0; n < 80; n++) {
        const i = Math.floor(q() * slots.length), s = slots[i];
        if (used.has(i) || s.z > lo || s.z < hi) continue;
        used.add(i);
        return s;
      }
      return slots[4];
    };
    for (let i = 0; i < L.prizes; i++) {
      if (i === 1) prize("drum", (q() > 0.5 ? 1 : -1) * 3.6, 0, -14 - q() * 12, 5);
      else {
        const s = choose(-7, i ? -32 : -20);
        prize("window", s.x, s.y, s.z, s.y > 3 ? 8 : 6);
      }
    }
    for (let i = 0; i < L.uncle; i++) {
      const s = choose(-5, -28);
      prize("uncle", s.x, s.y, s.z, 0);
    }
  }

  const cfg = () => LEVELS[(h.level - 1) % LEVELS.length], live = () => h.phase === "play";
  let ph: Ph = "wait", tm = 0, t = 0, d: Delivery = delivery(0, -5, 1), pressAt = -1, call: Call | "" = "", callT = 0, runs = 0, balls = 0, outs = 0, log: string[] = [], over = false;
  let path: THREE.Vector3[] = [], evs: Ev[] = [], res: { type: "six" | "four" | "roof" | "catch" | "field"; t: number; who: Man | null; runs: number; tip: boolean } = { type: "field", t: 0, who: null, runs: 0, tip: false };
  let bonus = 0, big = "", bigT = 0, bigC = "#ffffff", cheer = 0, uncleT = 0, aim = 0, uncled = false;
  const b = new THREE.Vector3(), v = new THREE.Vector3(), look = new THREE.Vector3(0, 1, -10), v3 = new THREE.Vector3(), tmp = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  const ctl = new BatControl(h, st.cam);
  const RUNUP = 1.15, WK = 3;

  function shout(s: string, c = "#ffffff", time = 1.4) {
    big = s;
    bigC = c;
    bigT = time;
  }
  function next() {
    const L = cfg(), k = Math.random(), T = L.fast * rand(0.96, 1.05);
    if (k < L.tricks * 0.35) d = delivery(rand(-0.35, 0.4), rand(-5.4, -4), T * 1.25, 0, pick([-1, 1]) * rand(0.6, 1.3), "Spinner");
    else if (k < L.tricks * 0.65) d = delivery(rand(-0.2, 0.3), rand(-2, -1.6), T, 0, 0, "Toe crusher");
    else if (k < L.tricks) d = delivery(rand(-0.3, 0.4), rand(-6, -3), T, pick([-1, 1]) * rand(0.25, 0.55), 0, "Tape-ball swing");
    else d = delivery(rand(-0.4, 0.45), rand(-7, -2.8), T);
    ph = "wait";
    tm = 0;
    pressAt = -1;
    call = "";
    trail = [];
    bonus = 0;
    path = [];
    evs = [];
    uncled = false;
    crateV = null;
    crate.position.set(0, 0, 0.2);
    crate.rotation.set(0, 0, 0);
    me().rest();
    men.forEach((m, i) => {
      m.k.root.visible = i < L.men;
      m.tx = m.hx;
      m.tz = m.hz;
      m.go = -1;
    });
    marks.forEach((m) => {
      m.live = true;
      m.g.visible = true;
      m.g.rotation.set(0, 0, 0);
    });
  }
  function reset() {
    over = false;
    runs = balls = outs = 0;
    log = [];
    bigT = uncleT = cheer = 0;
    uncle.root.visible = false;
    dress();
    next();
    camera(1);
    if (h.phase === "play") shout(`${cfg().runs} runs off ${cfg().balls} balls`, "#ffd23f", 2);
  }

  function track(p0: THREE.Vector3, v0: THREE.Vector3) {
    path = [];
    evs = [];
    const p = p0.clone(), u = v0.clone(), dt = 1 / 60;
    let bounces = 0, walls = 0, touched = -1;
    res = { type: "field", t: 5, who: null, runs: 0, tip: false };
    const far1 = { z: 0 };
    const firstHit: number[] = [];
    for (let i = 0; i < 360; i++) {
      const time = (i + 1) * dt;
      u.y -= G * dt;
      p.addScaledVector(u, dt);
      if (p.y < 0.105) {
        p.y = 0.105;
        if (u.y < -1.6) {
          bounces++;
          evs.push({ t: time, what: "bounce" });
          u.y *= -0.5;
          u.x *= 0.82;
          u.z *= 0.82;
        } else {
          bounces = Math.max(bounces, 2);
          u.y = 0;
          const s = Math.hypot(u.x, u.z), k = Math.max(0, s - 3.4 * dt) / Math.max(s, 0.01);
          u.x *= k;
          u.z *= k;
        }
      }
      firstHit.push(bounces);
      far1.z = Math.min(far1.z, p.z);
      for (const m of marks) {
        if (evs.some((e) => e.m === m)) continue;
        if (Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z) < m.r + 0.1) {
          evs.push({ t: time, what: "mark", m });
          if (m.kind === "uncle") {
            res = { type: "roof", t: time, who: null, runs: 0, tip: true };
            path.push(p.clone());
            return;
          }
        }
      }
      if (Math.abs(p.x) > WALL - 0.12) {
        if (p.y > ROOF) {
          res = { type: "roof", t: time + 0.5, who: null, runs: 0, tip: false };
          for (let k = 0; k < 40; k++) {
            path.push(p.clone());
            u.y -= G * dt;
            p.addScaledVector(u, dt);
            if (p.y < ROOF + 0.1) p.y = ROOF + 0.1;
          }
          return;
        }
        p.x = Math.sign(p.x) * (WALL - 0.12);
        u.x *= -0.62;
        u.z *= 0.9;
        walls++;
        touched = i;
        evs.push({ t: time, what: "wall" });
      }
      if (p.z > BACK) {
        p.z = BACK;
        u.z *= -0.5;
      }
      path.push(p.clone());
      if (p.z < END + 0.15) {
        res = { type: bounces ? "four" : "six", t: time, who: null, runs: bounces ? 4 : 6, tip: false };
        break;
      }
    }
    let bt = res.t;
    // "One tip, one hand": later on they may catch it after a single bounce.
    const tipOk = h.level >= 4;
    for (const m of men.slice(0, cfg().men)) {
      for (let i = 0; i < path.length; i += 2) {
        const time = (i + 1) * dt;
        if (time >= bt) break;
        const q = path[i], dist = Math.hypot(q.x - m.k.root.position.x, q.z - m.k.root.position.z), clean = firstHit[i] === 0, tip = firstHit[i] === 1 && tipOk && q.y > 0.5;
        if (q.y > (clean || tip ? 2.1 : 1.3) || dist > 0.55 + 4.6 * Math.max(0, time - 0.34) || (touched >= 0 && i - touched < 8 && i > touched)) continue;
        if (time < 0.3) break;
        bt = time;
        res = { type: clean || tip ? "catch" : "field", t: time, who: m, runs: 0, tip };
        break;
      }
    }
    if (res.type === "catch" && Math.random() < (res.tip ? 0.45 : 0.15)) res = { ...res, type: "field" };
    const n = Math.min(path.length - 1, Math.floor(res.t * 60));
    let z = 0;
    for (let i = 0; i <= n; i++) z = Math.min(z, path[i].z);
    if (res.type === "field") res.runs = z < -35 ? 3 : z < -24 ? 2 : z < -13 ? 1 : 0;
    const end = path[n];
    if (!res.who && res.type === "field") res.who = men.slice(0, cfg().men).sort((a, c) => Math.hypot(a.hx - end.x, a.hz - end.z) - Math.hypot(c.hx - end.x, c.hz - end.z))[0];
    if (res.who) {
      res.who.tx = end.x;
      res.who.tz = end.z;
      res.who.go = res.t;
    }
  }
  function press(at: number) {
    pressAt = at;
    me().swing(aim);
    if (live()) h.sound.noise(0.14, { f: 700, to: 2400, type: "bandpass", q: 1.2, vol: 0.16 });
  }
  function contact() {
    const s = strike(d, pressAt + LEAD - d.T, aim, ctl.loft, 0.97);
    call = s.call;
    callT = 0.9;
    if (s.call === "miss") return false;
    flight(d, d.T, b);
    v.copy(s.v);
    ph = "play";
    tm = 0;
    trail = [];
    track(b, v);
    st.bits.burst(b.x, b.y, b.z, s.call === "perfect" ? ["#ffd23f", "#ffffff", "#ff8f2a"] : ["#ffffff"], s.call === "perfect" ? 22 : 8, s.call === "perfect" ? 7 : 4, 0.13, 0.45);
    st.shake = s.call === "perfect" ? 0.2 : 0.07;
    if (live()) {
      h.sound.tone(s.call === "edge" ? 1500 : 860, 0.07, { type: "square", vol: 0.16, to: 380 });
      h.sound.thud(s.call === "perfect" ? 1.4 : 0.8);
    }
    return true;
  }
  function done(n: number, how = "") {
    balls++;
    ph = "dead";
    tm = 0;
    if (how) {
      outs++;
      log.push("W");
      shout(how, "#ff5a5a", 1.8);
      if (live()) {
        h.sound.boom();
        h.sound.tone(300, 0.5, { type: "sawtooth", vol: 0.08, to: 120 });
      }
      return;
    }
    n += bonus;
    runs += n;
    log.push(n ? String(n) : "·");
    if (n >= 4 || bonus) cheer = 1.8;
    if (n >= 6) shout(bonus ? `+${n} runs!` : "SIX!", "#ffd23f", 1.5);
    else if (n >= 4) shout(bonus ? `+${n} runs!` : "FOUR!", "#ffffff", 1.4);
    else shout(n ? (n === 1 ? "1 run" : `${n} runs`) : "No run", "#ffffff", 0.9);
    if (!live()) return;
    if (n >= 4) {
      h.sound.winner();
      h.coin(n >= 6 ? 3 : 2);
      h.sound.noise(1, { f: 1100, to: 1700, type: "bandpass", q: 0.8, vol: 0.2 });
    } else if (n) h.sound.coin(n);
  }
  function camera(k: number) {
    const tall = st.cam.aspect < 0.9, c = st.cam;
    let p: V3 = tall ? [0.2, 2.9, 7.1] : [0.2, 2.35, 5.7], l: V3 = tall ? [0, 0.75, -9] : [0, 0.95, -9];
    if (ph === "play" || (ph === "dead" && path.length)) {
      const f = clamp(-b.z / 30, 0, 1);
      p = [b.x * 0.35 * f, p[1] + f * 1.7 + Math.max(0, b.y - 4) * 0.35, p[2] + b.z * 0.55];
      l = [b.x * lerp(0.3, 0.8, f), 1.2 + b.y * 0.6, Math.min(-7, b.z - 3)];
    }
    c.position.lerp(v3.set(...p), k);
    look.lerp(v3.set(...l), k);
    c.lookAt(look);
  }

  return {
    reset,
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      callT = Math.max(0, callT - dt);
      cheer = Math.max(0, cheer - dt);
      uncleT = Math.max(0, uncleT - dt);
      if (over) return;
      tm += dt;
      if (h.auto) {
        if (ph === "air" && pressAt < 0 && tm >= d.T - LEAD - 0.012) {
          ctl.loft = Math.random() < 0.55;
          aim = ctl.loft ? rand(-0.09, 0.09) : clamp(d.lx * 2.6 + rand(-0.8, 0.8), -1.2, 1.2);
          press(tm + rand(-0.045, 0.045));
        }
      } else {
        ctl.read(ph === "air" && pressAt < 0, (ago) => {
          aim = ctl.aim;
          press(tm - ago);
        });
        if (pressAt < 0) aim = ctl.aim;
      }
      if (ph === "wait" && tm > (balls ? 0.7 : 1.5)) {
        ph = "run";
        tm = 0;
      } else if (ph === "run" && tm >= RUNUP) {
        ph = "air";
        tm = 0;
        if (live()) h.sound.noise(0.16, { f: 900, to: 2200, type: "bandpass", q: 1.4, vol: 0.12 });
      }
      if (ph === "air") {
        const was = tm - dt, tb = d.T * clamp((d.bz - RELEASE) / (PLANE - RELEASE), 0.3, 0.985);
        flight(d, tm, b);
        if (was < tb && tm >= tb) {
          st.bits.burst(b.x, 0.05, b.z, ["#e6cfa6", "#b98d6a"], 9, 2.4, 0.12, 0.5);
          if (live()) h.sound.thud(0.4);
        }
        let hit = false;
        if (tm >= d.T && pressAt >= 0 && call === "" && tm >= pressAt + LEAD - 0.001) hit = contact();
        else if (tm >= d.T + 0.2 && call === "") call = "miss";
        if (!hit && ph === "air") {
          if (b.z > 0 && !crateV && onStumps(d) && (call === "miss" || (pressAt < 0 && tm > d.T + 0.06))) {
            crateV = [rand(-1, 1), 3.2, 3.4];
            done(0, "BOWLED!");
          } else if (b.z > 3.2) done(0);
        }
      } else if (ph === "play") {
        const at = path[Math.min(path.length - 1, Math.floor(tm * 60))];
        for (const e of evs) {
          if (e.t > tm || e.t <= tm - dt || e.t > res.t + 0.02) continue;
          if (e.what === "mark" && e.m) {
            const m = e.m;
            m.live = false;
            if (m.kind === "uncle") {
              uncled = true;
              uncleT = 3;
              uncle.root.visible = true;
              uncle.root.position.set(Math.sign(m.x) * 3.9, 0, clamp(m.z, -14, -6));
              uncle.root.rotation.y = m.x < 0 ? -Math.PI / 2 - 0.5 : Math.PI / 2 + 0.5;
            } else {
              bonus += m.pts;
              if (live()) {
                h.toast(m.kind === "drum" ? `Bullseye! +${m.pts}` : `Smash! +${m.pts}`, true);
                h.coin(3);
              }
            }
            const glass = m.kind !== "drum";
            st.bits.burst(m.x - Math.sign(m.x) * 0.3, m.y, m.z, glass ? ["#dff6ff", "#9fd8f0", "#ffffff"] : ["#2f8bff", "#ffd23f"], 34, 6, 0.2, 1);
            if (live()) {
              h.sound.noise(0.5, { f: glass ? 5200 : 700, to: glass ? 2600 : 300, vol: 0.32 });
              if (glass) for (const f of [2300, 3100, 2700]) h.sound.tone(f, 0.18, { type: "triangle", vol: 0.07, at: undefined });
            }
            st.shake = 0.15;
          } else {
            st.bits.burst(at.x, at.y, at.z, ["#e6cfa6", "#ffffff"], 6, 2.5, 0.11, 0.4);
            if (live()) h.sound.thud(e.what === "wall" ? 0.8 : 0.35);
          }
        }
        if (tm < res.t) b.copy(at);
        else if (res.type === "six" || res.type === "four") {
          st.bits.burst(b.x, b.y, END + 0.4, ["#ffd23f", "#ffffff", "#2f8bff"], 24, 6, 0.2, 0.9);
          st.shake = 0.25;
          v.set(rand(-1, 1), 2, 7);
          done(res.runs);
        } else if (res.type === "roof") done(0, uncled ? "UNCLE'S WINDOW!" : "ON THE ROOF! OUT!");
        else if (res.type === "catch") done(0, res.tip ? "ONE TIP, ONE HAND!" : "CAUGHT!");
        else done(res.runs);
      } else if (ph === "dead") {
        if (res.who && path.length && (res.type === "catch" || res.type === "field")) b.copy(res.who.k.root.position).setY(res.type === "catch" ? 1.8 : 1).add(tmp.set(0, 0, 0.35));
        else if (path.length && res.type !== "roof") {
          v.y -= G * dt;
          b.addScaledVector(v, dt);
          if (b.y < 0.105) {
            b.y = 0.105;
            v.y *= -0.45;
            v.multiplyScalar(0.9);
          }
        }
        if (tm > (uncled ? 2.4 : log[log.length - 1] === "W" || cheer > 0 ? 1.6 : 1)) {
          const L = cfg();
          if (runs >= L.runs) {
            over = true;
            const left = L.balls - balls;
            h.coin(8);
            h.win(left >= 3 && outs === 0 ? 3 : left >= 1 ? 2 : 1, left ? `Won with ${left} ball${left === 1 ? "" : "s"} left` : "Won off the last ball!");
          } else if (outs >= WK || balls >= L.balls) {
            over = true;
            h.over(outs >= WK ? "Three out. Next kid's turn" : `${L.runs - runs} short`);
          } else next();
        }
      }
      if (crateV) {
        crateV[1] -= 11 * dt;
        crate.position.x += crateV[0] * dt;
        crate.position.y = Math.max(0, crate.position.y + crateV[1] * dt);
        if (crate.position.y > 0) {
          crate.position.z += crateV[2] * dt;
          crate.rotation.x += dt * 7;
        }
      }
      h.score(runs);
      h.stat(`Need ${Math.max(0, cfg().runs - runs)} off ${Math.max(0, cfg().balls - balls)}`);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30), B = me();
      camera(ease(ph === "play" ? 5.5 : 6, e));
      const air = ph === "air" || ph === "play", foot = (air ? clamp(d.lx, -0.5, 0.85) : 0) - 0.62;
      B.pose(t, e, ph === "run" || ph === "air" ? 1 : 0);
      const br = B.kid.root;
      br.position.x += (foot - br.position.x) * ease(11, e);
      br.position.z = -1.05;
      if (ph === "dead" && cheer > 0) {
        B.kid.arms[0].rotation.set(0, 0, -2.6);
        B.kid.fore[0].rotation.x = 0.2;
        br.position.y = Math.abs(Math.sin(t * 8)) * 0.14;
      } else br.position.y = 0;
      const k = ph === "run" ? clamp(tm / RUNUP, 0, 1) : 0, bw = bowler.root;
      if (ph === "wait" || ph === "run") {
        bw.position.set(lerp(1.1, 0.72, k), 0, lerp(-25.5, RELEASE - 0.6, k));
        bw.rotation.set(0, Math.PI, 0);
        if (k) bowlPose(bowler, k, 0);
        else idle(bowler, t);
        bw.updateWorldMatrix(true, true);
        b.set(0, -0.36, 0).applyMatrix4(bowler.fore[1].matrixWorld);
      } else {
        const s = ph === "air" ? tm : 1;
        bw.position.z = Math.min(-13.8, RELEASE - 0.6 + s * 2.4);
        if (s < 0.65) bowlPose(bowler, 1, s);
        else if (ph === "dead" && log[log.length - 1] === "W") party(bowler, t);
        else idle(bowler, t);
      }
      for (const m of men) {
        const q = m.k.root.position, dx = m.tx - q.x, dz = m.tz - q.z, dist = Math.hypot(dx, dz);
        if (dist > 0.12) {
          const left = m.go > 0 && ph === "play" ? m.go - tm : 0, sp = ph === "play" ? clamp(left > 0.05 ? dist / left : 6, 2, 8) : 3.5, s = Math.min(dist, sp * e) / dist;
          q.x += dx * s;
          q.z += dz * s;
          turnTo(m.k, dx, dz, ease(12, e));
          m.k.run(t * 15 + m.hx, 1);
          q.y = 0;
          if (res.type === "catch" && m === res.who && left < 0.5) for (const i of [0, 1]) reach(m.k, i, (i ? 1 : -1) * 0.1, 0.95, -0.38);
        } else {
          turnTo(m.k, b.x - q.x, b.z - q.z, ease(5, e));
          if (ph === "dead" && log[log.length - 1] === "W") party(m.k, t + m.hx);
          else if (ph === "run" || ph === "air") crouch(m.k, t + m.hx, 0.75), (q.y = 0);
          else idle(m.k, t + m.hx), (q.y = 0);
        }
      }
      fans.forEach((f, i) => {
        const y = f.root.position.y;
        if (cheer > 0) {
          party(f, t + i);
          f.root.position.y = 4.03 + Math.abs(Math.sin(t * 8 + i)) * 0.16;
        } else {
          idle(f, t + i);
          f.root.position.y = Math.min(y, 4.03);
        }
      });
      uncle.root.visible = uncleT > 0;
      if (uncleT > 0) {
        idle(uncle, t);
        uncle.arms[1].rotation.set(2.6 + Math.sin(t * 16) * 0.35, 0, 0.2);
        uncle.fore[1].rotation.x = 0.3;
        uncle.root.position.y = Math.abs(Math.sin(t * 9)) * 0.1;
      }
      // The dog chases anything that rolls.
      const chase = ph === "play" && tm > 0.4 && b.y < 2.5, gx = chase ? b.x : 3.7, gz = chase ? clamp(b.z, -34, 0) : -10, ddx = gx - dog.position.x, ddz = gz - dog.position.z, dd = Math.hypot(ddx, ddz), go = dd > 0.7;
      if (go) {
        const s = Math.min(dd, (chase ? 7.5 : 3.6) * e) / dd;
        dog.position.x += ddx * s;
        dog.position.z += ddz * s;
        dog.rotation.y = Math.atan2(-ddx, -ddz);
      } else if (!chase) dog.rotation.y += (0.7 - dog.rotation.y) * ease(3, e);
      dogB.position.y = go ? Math.abs(Math.sin(t * 16)) * 0.1 : 0;
      paws.forEach((q, i) => (q.rotation.x = go ? Math.sin(t * 16 + (i % 3 ? 0 : Math.PI)) * 0.9 : 0));

      kites.forEach((m, i) => {
        m.position.set((i - 1.5) * 9 + Math.sin(t * 0.7 + i * 2) * 2.4, 17 + i * 2.2 + Math.sin(t * 1.1 + i) * 1.2, -46 - i * 7);
        m.rotation.set(0.2, Math.sin(t + i) * 0.4, Math.sin(t * 1.3 + i) * 0.35);
      });
      for (const m of marks) {
        const o = m.ring.material as THREE.MeshBasicMaterial;
        m.ring.visible = m.live;
        m.ring.quaternion.copy(st.cam.quaternion);
        const s = (m.kind === "drum" ? 0.85 : 0.95) * (1 + Math.sin(t * 5 + m.z) * 0.07) * (1 + clamp((-m.z - 10) / 28, 0, 0.7));
        m.ring.scale.set(s, s, 1);
        o.opacity = ph === "play" ? 0.75 : 1;
        if (!m.live && m.kind === "drum") m.g.rotation.x = Math.max(-1.45, m.g.rotation.x - e * 7);
      }
      ballM.visible = !(res.type === "roof" && ph === "dead" && path.length > 0 && !uncled);
      ballM.position.copy(b);
      ballM.scale.setScalar(ph === "play" || ph === "dead" ? 1.35 + clamp(-b.z / 34, 0, 1.2) : 1.55);
      ballM.rotation.x -= e * 18;
      shade.visible = ballM.visible;
      shade.position.set(b.x, 0.03, b.z);
      if (air) {
        trail.unshift(b.clone());
        if (trail.length > 24) trail.pop();
      } else trail.pop();
      trail.forEach((p, i) => trailM.setMatrixAt(i, m4.compose(p, q0, tmp.setScalar(Math.max(0.01, (1 - i / 24) * ballM.scale.x)))));
      trailM.count = trail.length;
      trailM.instanceMatrix.needsUpdate = true;
      (trailM.material as THREE.MeshBasicMaterial).color.set(call === "perfect" && ph !== "air" ? "#ffd23f" : "#ffffff");
      spot.visible = (ph === "air" && tm < d.T * 0.8) || (ph === "run" && tm > RUNUP - Math.max(0, 0.45 - h.level * 0.03));
      spot.position.x = d.bx;
      spot.position.z = d.bz;
      spot.scale.setScalar(1 + Math.sin(t * 9) * 0.12);
      arrow.visible = live() && !h.auto && !h.input.touch && ph !== "play" && ph !== "dead" && pressAt < 0;
      arrow.rotation.y = -aim;
      st.follow(0, 0, ph === "play" || ph === "dead" ? Math.min(-8, b.z * 0.8) : -8);
      st.render(dt);

      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h, L = cfg(), k2 = Math.max(0.85, Math.min(1, W / 520)), bw2 = Math.min(440, W - 20), x0 = (W - bw2) / 2, y0 = 60;
      // A slate, chalked by hand.
      rr(g, x0, y0, bw2, 58, 10);
      g.fillStyle = "#7a4a2b";
      g.fill();
      rr(g, x0 + 5, y0 + 5, bw2 - 10, 48, 6);
      g.fillStyle = "#263a35";
      g.fill();
      label(g, `${runs}`, x0 + 20, y0 + 30, 34 * k2, "#ffd23f", "", "left");
      const nw = g.measureText(`${runs}`).width;
      label(g, `of ${L.runs}`, x0 + 27 + nw, y0 + 34, 17 * k2, "#dfeee6", "", "left");
      for (let i = 0; i < WK; i++) {
        const cx = x0 + bw2 * 0.4 + i * 17;
        g.fillStyle = i < WK - outs ? "#dfeee6" : "rgba(255,255,255,.16)";
        for (const q of [0, 4.5, 9]) g.fillRect(cx + q, y0 + 19, 2.6, 21);
      }
      const n = L.balls - balls, shownN = Math.min(6, log.length);
      for (let i = 0; i < shownN; i++) {
        const s = log[log.length - shownN + i], cx = x0 + bw2 - 22 - (shownN - 1 - i) * 25 * k2;
        disc(g, cx, y0 + 29, 11, s === "W" ? "#e8402f" : +s >= 6 ? "#ffb01f" : +s >= 4 ? "#2f8bff" : "rgba(255,255,255,.2)");
        label(g, s, cx, y0 + 30, s.length > 1 ? 12 : 14, "#ffffff", "");
      }
      if (!log.length) label(g, `${n} balls`, x0 + bw2 - 22, y0 + 31, 18 * k2, "#dfeee6", "", "right");
      if (bigT > 0) {
        const z = big.length < 8 ? 1 : big.length < 14 ? 0.62 : 0.46, pop = 1 + clamp((bigT - 1.2) * 2.4, 0, 0.35);
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, H * 0.36, Math.min(92, W * 0.19) * z * pop, bigC);
        g.globalAlpha = 1;
      }
      if (callT > 0 && call && call !== "miss" && ph === "play") {
        g.globalAlpha = Math.min(1, callT * 3);
        label(g, { perfect: "Perfect!", good: "Good timing", early: "Early", late: "Late", edge: "Edge!" }[call], W / 2, H * 0.24 + 40, Math.min(30, W * 0.07), call === "perfect" ? "#ffd23f" : call === "good" ? "#8dffb0" : "#ffb3a8");
        g.globalAlpha = 1;
      }
      if (live() && !h.auto && balls < 3 && h.level < 3 && ph !== "play" && ph !== "dead") label(g, h.input.touch ? "Swipe the way you want to hit, as the ball arrives" : "Point and click as the ball arrives (or arrows + Space)", W / 2, H * 0.93, Math.min(20, W * 0.043));
    },
    revive() {
      over = false;
      outs = Math.min(outs, WK - 1);
      balls = Math.min(balls, cfg().balls - 4);
      next();
    },
    poster() {
      dress();
      next();
      t = 2.2;
      d = delivery(0.15, -4, 1);
      ph = "play";
      tm = 0.05;
      path = [new THREE.Vector3(0, 1, -2)];
      cheer = 2;
      const B = me();
      B.swing(-0.3);
      B.sw = LEAD + 0.03;
      B.pose(t, 0, 1);
      B.sw = LEAD + 0.05;
      b.set(1.2, 1.5, -3.3);
      trail = [];
      for (let i = 0; i < 10; i++) trail.push(new THREE.Vector3(1.2 - i * 0.065, 1.5 - i * 0.04, -3.3 + i * 0.15));
      camera(1);
      this.draw(0);
      B.kid.root.position.set(-0.4, 0, -1.05);
      men.forEach((m) => (m.k.root.visible = false));
      spot.visible = arrow.visible = bowler.root.visible = false;
      uncle.root.visible = true;
      idle(uncle, t);
      uncle.arms[1].rotation.set(2.8, 0, 0.2);
      uncle.root.position.set(1.9, 0, 3.6);
      uncle.root.rotation.y = 0.1;
      dog.position.set(-2.1, 0, 0.6);
      dog.rotation.y = 0.5;
      marks.forEach((m) => (m.ring.visible = false));
      for (let i = 0; i < 20; i++) st.bits.one(0.4 + rand(-0.5, 0.5), 1.1 + rand(-0.4, 0.5), -1.6 + rand(-0.5, 0.4), 0, 0, 0, pick(["#ffd23f", "#ffffff", "#ff8f2a"]), rand(0.04, 0.1), 2, 0);
      st.bits.update(0);
      ballM.scale.setScalar(1.7);
      st.cam.position.set(1.75, 0.95, -5.7);
      st.cam.lookAt(0.05, 1.4, -1);
      st.follow(0, 0, 0);
      st.r.render(S, st.cam);
      bowler.root.visible = true;
      ui.clear(0);
    },
    resize(w, hh, dp) {
      st.resize(w, hh, dp);
      ui.resize(w, hh, dp);
      camera(1);
    },
    destroy() {
      badges.forEach((q) => q.dispose());
      st.destroy();
      ui.destroy();
    },
  };
}
