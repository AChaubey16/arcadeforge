import { Stage, THREE, bake, ball, box, cyl, lite, mat, mesh, palmGeo, pineGeo, rock, soft, tex, treeGeo, type V3 } from "../kit/three";
import { Glow, Puffs } from "../kit/look";
import { INK, Overlay, Pad } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { Grid } from "../kit/walker";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { read, write } from "@/lib/store";

export const music: Track = { bpm: 104, root: 43, mood: "major", beat: "soft", chords: [0, 4, 5, 3], lead: [0, -1, 2, 4, -1, 4, 2, -1, 1, -1, 2, -1, 4, 2, -1, -1] };

const SAVE = "mart";
interface Save { mart: number; step: number; paid: number; cash: number; all: number; carry: number; legs: number }
const FRESH: Save = { mart: 0, step: 0, paid: 0, cash: 0, all: 0, carry: 0, legs: 0 };

/* ---------- goods ---------- */
type Kind = "bush" | "tall" | "palm" | "hen" | "cow" | "pond" | "hive";
interface Good { name: string; price: number; kind?: Kind; from?: number; geo: () => THREE.BufferGeometry; leaf?: string }
const jar = (c: string, lid: string) => [cyl(0.17, 0.17, 0.3, 12, c, [0, 0.16, 0]), cyl(0.18, 0.18, 0.08, 12, lid, [0, 0.35, 0])];
const MARTS: { name: string; grass: string; path: string; floor: [string, string]; wall: string; trim: string; sky: [string, string]; rate: number; goods: Good[] }[] = [
  {
    name: "Sunny Farm", grass: "#7ccf58", path: "#e9cf9b", floor: ["#fff3dc", "#ffe2b8"], wall: "#fff6e6", trim: "#ff6a4d", sky: ["#5cc4ff", "#c9f0ff"], rate: 1,
    goods: [
      { name: "Tomatoes", price: 4, kind: "bush", geo: () => bake([ball(0.2, "#f23b2f", [0, 0.19, 0], [1, 0.9, 1], 14), cyl(0.01, 0.12, 0.06, 5, "#2f9a3e", [0, 0.37, 0])]) },
      { name: "Eggs", price: 7, kind: "hen", geo: () => bake([ball(0.17, "#fff4e2", [0, 0.2, 0], [1, 1.28, 1], 14)]) },
      { name: "Corn", price: 10, kind: "tall", geo: () => bake([ball(0.13, "#ffcf2e", [0, 0.27, 0], [1, 2, 1], 12), ball(0.13, "#58b043", [-0.07, 0.16, 0], [0.7, 1.4, 1], 8), ball(0.13, "#4a9e38", [0.07, 0.16, 0.02], [0.7, 1.4, 1], 8)]) },
      { name: "Milk", price: 14, kind: "cow", geo: () => bake([cyl(0.15, 0.15, 0.3, 14, "#ffffff", [0, 0.15, 0]), cyl(0.07, 0.15, 0.13, 14, "#ffffff", [0, 0.36, 0]), cyl(0.085, 0.085, 0.07, 12, "#3a8bff", [0, 0.45, 0]), cyl(0.155, 0.155, 0.12, 14, "#8fd0ff", [0, 0.16, 0])]) },
      { name: "Popcorn", price: 26, from: 2, geo: () => bake([cyl(0.22, 0.15, 0.34, 8, "#ffffff", [0, 0.17, 0]), ...[0, 1, 2, 3].map((i) => box(0.1, 0.34, 0.03, "#f23b2f", [Math.sin((i * TAU) / 4) * 0.175, 0.17, Math.cos((i * TAU) / 4) * 0.175], [0, (i * TAU) / 4, 0])), ...[0, 1, 2, 3, 4].map((i) => rock(0.1, i % 2 ? "#fff3c0" : "#ffe28a", [Math.sin(i * 1.3) * 0.12, 0.38 + (i % 2) * 0.06, Math.cos(i * 1.3) * 0.12]))]) },
    ],
  },
  {
    name: "Coconut Bay", grass: "#f3dca0", path: "#fff1cf", floor: ["#e6fbff", "#c4eef5"], wall: "#f2fdff", trim: "#13b5c9", sky: ["#31b4f5", "#d6f6ff"], rate: 2.4,
    goods: [
      { name: "Coconuts", price: 4, kind: "palm", geo: () => bake([ball(0.21, "#7a4a2a", [0, 0.2, 0], undefined, 12), ball(0.19, "#fff8ec", [0, 0.27, 0], [1, 0.75, 1], 12)]) },
      { name: "Fish", price: 7, kind: "pond", geo: () => bake([ball(0.18, "#ff8a2e", [0, 0.18, 0], [1.5, 0.95, 0.6], 14), cyl(0.01, 0.17, 0.22, 4, "#ffb35a", [-0.3, 0.18, 0], [0, 0, -Math.PI / 2]), ball(0.045, "#ffffff", [0.17, 0.23, 0.09]), ball(0.026, "#111111", [0.19, 0.23, 0.12])]) },
      { name: "Pineapples", price: 10, kind: "bush", leaf: "#3f9a5a", geo: () => bake([ball(0.17, "#ffb52e", [0, 0.2, 0], [1, 1.25, 1], 9), ...[0, 1, 2, 3, 4].map((i) => cyl(0.005, 0.05, 0.24, 4, "#3fa04a", [Math.sin(i * 1.25) * 0.05, 0.49, Math.cos(i * 1.25) * 0.05], [Math.cos(i * 1.25) * 0.4, 0, -Math.sin(i * 1.25) * 0.4]))]) },
      { name: "Honey", price: 14, kind: "hive", geo: () => bake(jar("#ffae1a", "#fff3d0")) },
      { name: "Smoothies", price: 26, from: 2, geo: () => bake([cyl(0.17, 0.12, 0.36, 14, "#ffd54a", [0, 0.18, 0]), cyl(0.175, 0.17, 0.07, 14, "#ffffff", [0, 0.38, 0]), cyl(0.02, 0.02, 0.36, 6, "#ff4f8a", [0.05, 0.52, 0], [0, 0, -0.25]), cyl(0.1, 0.1, 0.03, 10, "#ff8a2e", [-0.13, 0.45, 0], [Math.PI / 2, 0, 0])]) },
    ],
  },
  {
    name: "Snowy Peak", grass: "#eef6ff", path: "#cfe0f2", floor: ["#f7ead8", "#ecd5b8"], wall: "#fdf3e6", trim: "#8a5bff", sky: ["#6fa8ff", "#e6f1ff"], rate: 5.5,
    goods: [
      { name: "Berries", price: 4, kind: "bush", leaf: "#2f7d5a", geo: () => bake([ball(0.12, "#5b4be0", [-0.09, 0.12, 0]), ball(0.12, "#7a5bff", [0.1, 0.12, 0.04]), ball(0.12, "#4a3ac8", [0, 0.12, -0.12]), ball(0.11, "#6a5cf0", [0, 0.28, 0])]) },
      { name: "Milk", price: 7, kind: "cow", geo: () => bake([cyl(0.15, 0.15, 0.3, 14, "#ffffff", [0, 0.15, 0]), cyl(0.07, 0.15, 0.13, 14, "#ffffff", [0, 0.36, 0]), cyl(0.085, 0.085, 0.07, 12, "#ff6a8a", [0, 0.45, 0]), cyl(0.155, 0.155, 0.12, 14, "#ffc2d0", [0, 0.16, 0])]) },
      { name: "Salmon", price: 10, kind: "pond", geo: () => bake([ball(0.18, "#ff7f7a", [0, 0.18, 0], [1.6, 0.9, 0.6], 14), cyl(0.01, 0.17, 0.22, 4, "#ffa39a", [-0.32, 0.18, 0], [0, 0, -Math.PI / 2]), ball(0.045, "#ffffff", [0.19, 0.23, 0.09]), ball(0.026, "#111111", [0.21, 0.23, 0.12])]) },
      { name: "Honey", price: 14, kind: "hive", geo: () => bake(jar("#ffae1a", "#8a5bff")) },
      { name: "Berry cakes", price: 26, from: 0, geo: () => bake([cyl(0.23, 0.23, 0.15, 18, "#f7c98a", [0, 0.08, 0]), cyl(0.235, 0.235, 0.1, 18, "#ffffff", [0, 0.2, 0]), cyl(0.2, 0.2, 0.1, 18, "#fff0fa", [0, 0.28, 0]), ...[0, 1, 2, 3, 4].map((i) => ball(0.06, "#6a4bf0", [Math.sin(i * 1.26) * 0.13, 0.36, Math.cos(i * 1.26) * 0.13])), ball(0.07, "#f23b5f", [0, 0.38, 0])]) },
    ],
  },
];
type Step = { t: "plot" | "shelf" | "make"; p: number; cost: number } | { t: "till" | "hand" | "next"; cost: number };
const STEPS: Step[] = [
  { t: "plot", p: 0, cost: 25 }, { t: "till", cost: 60 }, { t: "plot", p: 1, cost: 90 }, { t: "shelf", p: 1, cost: 45 }, { t: "hand", cost: 80 }, { t: "plot", p: 2, cost: 220 }, { t: "shelf", p: 2, cost: 90 }, { t: "plot", p: 0, cost: 260 }, { t: "hand", cost: 320 },
  { t: "plot", p: 3, cost: 480 }, { t: "shelf", p: 3, cost: 180 }, { t: "make", p: 4, cost: 750 }, { t: "shelf", p: 4, cost: 260 }, { t: "hand", cost: 900 }, { t: "next", cost: 2400 },
];
const SHELF: [number, number][] = [[-4.6, -4.4], [-0.6, -4.4], [3.4, -4.4], [-4.6, 0], [-0.6, 0]];
const PLOT: [number, number][][] = [[[-12.4, -4.4], [-12.4, 0], [-16.8, 0]], [[-12.4, 4.4]], [[-16.8, -4.4]], [[-16.8, 4.4]]];
const TILL: [number, number] = [6.6, 1.6], OP: [number, number] = [8.2, 1.6], CASH: [number, number] = [6.7, -1.4], MAKE: [number, number] = [7.6, -4.9], BIN: [number, number] = [-7.3, 2.6], DOOR: [number, number] = [0.6, 7.4];

/* ---------- animals ---------- */
type Beast = "cat" | "bear" | "panda" | "fox" | "bunny" | "frog" | "pig" | "chick";
const FUR: Record<Beast, [string, string]> = { cat: ["#ffa94a", "#fff1dd"], bear: ["#a86a3e", "#e9c79d"], panda: ["#ffffff", "#ffffff"], fox: ["#ff7a35", "#ffffff"], bunny: ["#f6eef4", "#ffffff"], frog: ["#63c94a", "#d8f5b0"], pig: ["#ffa9bd", "#ffc9d6"], chick: ["#ffd94a", "#ffe98a"] };
class Critter {
  root = new THREE.Group();
  body: THREE.Mesh;
  legs: THREE.Mesh[] = [];
  arms: THREE.Mesh[] = [];
  private t = rand(0, 9);
  private go = 0;
  constructor(kind: Beast, shirt: string, hat = "") {
    const [f, b] = FUR[kind], dark = kind === "panda" ? "#2a2733" : f, p: THREE.BufferGeometry[] = lite(() => {
      const q = [ball(0.42, shirt, [0, 0.62, 0], [1, 1.05, 0.92], 20), ball(0.3, "#ffffff", [0, 0.58, 0.17], [0.9, 1, 0.8], 16), ball(0.48, f, [0, 1.3, 0], [1.08, 0.94, 0.96], 24)];
      for (const s of [-1, 1]) {
        if (kind === "cat" || kind === "fox") q.push(cyl(0.01, 0.17, 0.32, 4, f, [s * 0.3, 1.74, 0], [0, 0.78, s * -0.3]), cyl(0.01, 0.1, 0.2, 4, "#ffb3b8", [s * 0.3, 1.72, 0.05], [0, 0.78, s * -0.3]));
        else if (kind === "bunny") q.push(ball(0.12, f, [s * 0.17, 1.98, 0], [0.9, 2.7, 0.6], 12), ball(0.07, "#ffb9cc", [s * 0.17, 1.98, 0.05], [0.9, 2.9, 0.5], 10));
        else if (kind === "frog") q.push(ball(0.17, f, [s * 0.24, 1.72, 0.1], undefined, 14));
        else if (kind !== "chick") q.push(ball(0.16, dark, [s * 0.37, 1.66, 0], undefined, 14), ball(0.09, kind === "panda" ? dark : b, [s * 0.37, 1.66, 0.09], undefined, 10));
        const ey = kind === "frog" ? 1.74 : 1.34, ex = kind === "frog" ? 0.24 : 0.18, ez = kind === "frog" ? 0.22 : 0.42;
        if (kind === "panda") q.push(ball(0.13, dark, [s * 0.2, 1.33, 0.37], [1, 1.25, 0.6], 12));
        q.push(ball(0.075, "#1c1626", [s * ex, ey, ez], [0.85, 1.25, 0.6], 12), ball(0.027, "#ffffff", [s * ex + 0.025, ey + 0.04, ez + 0.045]), ball(0.07, "#ff8a9a", [s * 0.31, 1.2, 0.34], [1, 0.6, 0.4], 8));
      }
      q.push(ball(0.17, b, [0, 1.19, 0.37], [1.15, 0.8, 0.8], 14));
      if (kind === "chick") q.push(cyl(0.01, 0.09, 0.2, 4, "#ff8a1e", [0, 1.22, 0.56], [Math.PI / 2, 0.78, 0]), cyl(0.01, 0.07, 0.22, 5, f, [0, 1.82, 0], [0, 0, 0.3]));
      else if (kind === "pig") q.push(cyl(0.1, 0.1, 0.1, 12, "#ff7f9f", [0, 1.22, 0.5], [Math.PI / 2, 0, 0]));
      else q.push(ball(0.05, kind === "bunny" ? "#ff8aa8" : "#2a1c26", [0, 1.25, 0.51], [1.2, 0.85, 0.7], 8));
      if (kind === "fox" || kind === "cat") q.push(ball(0.15, f, [0.12, 0.5, -0.52], [0.8, 0.8, 2], 12), ball(0.11, b, [0.17, 0.56, -0.78], [0.8, 0.8, 1.3], 10));
      else q.push(ball(0.12, b, [0, 0.48, -0.4], undefined, 10));
      if (hat === "cap") q.push(ball(0.46, "#ff4d3d", [0, 1.42, -0.02], [1.05, 0.72, 1], 18), soft(0.5, 0.06, 0.34, 0.03, "#ff4d3d", [0, 1.48, 0.46]), ball(0.05, "#ffffff", [0, 1.75, 0]));
      if (hat === "visor") q.push(cyl(0.49, 0.49, 0.12, 20, "#2f8bff", [0, 1.52, 0]), soft(0.52, 0.05, 0.34, 0.02, "#2f8bff", [0, 1.5, 0.46]));
      if (hat === "straw") q.push(cyl(0.7, 0.72, 0.05, 20, "#f2cf7a", [0, 1.62, 0]), cyl(0.36, 0.42, 0.26, 18, "#f2cf7a", [0, 1.76, 0]), cyl(0.43, 0.43, 0.07, 18, "#e0523f", [0, 1.67, 0]));
      return q;
    });
    this.body = mesh(bake(p));
    this.root.add(this.body);
    for (const s of [-1, 1]) {
      const l = mesh(lite(() => bake([ball(0.13, dark, [0, -0.1, 0], [1, 1.3, 1], 12), ball(0.15, dark, [0, -0.2, 0.06], [1, 0.6, 1.4], 12)])));
      l.position.set(s * 0.19, 0.3, 0);
      const a = mesh(lite(() => bake([ball(0.11, shirt, [0, -0.1, 0], [1, 1.5, 1], 12), ball(0.1, dark, [0, -0.28, 0], undefined, 10)])));
      a.position.set(s * 0.42, 0.84, 0);
      this.legs.push(l);
      this.arms.push(a);
      this.root.add(l, a);
    }
  }
  update(dt: number, v: number, load: boolean) {
    this.go = lerp(this.go, clamp(v / 3, 0, 1), ease(10, dt));
    this.t += dt * (3 + this.go * 11);
    const s = Math.sin(this.t) * this.go;
    this.body.position.y = Math.abs(Math.sin(this.t)) * 0.1 * this.go + Math.sin(this.t * 0.7) * 0.012;
    this.body.rotation.z = s * 0.07;
    this.legs.forEach((l, i) => {
      l.rotation.x = s * (i ? 1 : -1) * 0.9;
      l.position.y = 0.3 + Math.max(0, s * (i ? 1 : -1)) * 0.12;
    });
    this.arms.forEach((a, i) => a.rotation.set(load ? -1.45 : s * (i ? -1 : 1) * 0.8, 0, (i ? 1 : -1) * (load ? -0.1 : 0.28)));
  }
}

/* ---------- pieces of the shop ---------- */
interface Spot { p: number; x: number; z: number; n: number; max: number; t: number; every: number; slots: V3[]; need: number; inN: number; group: THREE.Group; grow: number; beast?: THREE.Object3D }
interface Worker { c: Critter; x: number; z: number; yaw: number; v: number; bag: number[]; job: null | { from: Spot; to: Spot; into: boolean; stage: 0 | 1 }; t: number; cool: number }
interface Guest { c: Critter; x: number; z: number; yaw: number; v: number; want: number[]; got: number[]; stage: "shop" | "line" | "go"; t: number; spot: number; mood: number; total: number }
interface Fly { p: number; a: THREE.Vector3; b: () => THREE.Vector3; t: number; done: () => void }

export function create(h: Host): Game {
  const st = new Stage(h, { raw: true, sky: ["#5cc4ff", "#c9f0ff"], fog: [60, 120], fov: 30, sun: { dir: [-12, 24, 13], area: 24, power: 2.6, color: "#fff0d0" }, ambient: { sky: "#e4f4ff", ground: "#c9b394", power: 1.25 } });
  const glow = new Glow(st, 0.14, 0.5, 1.15, 0.98), ui = new Overlay(h), S = st.scene, pad = new Pad(true);
  st.r.toneMapping = THREE.NeutralToneMapping;
  const puffs = new Puffs(S, 120), world = new THREE.Group(), props = new THREE.Group();
  S.add(world, props);
  const grid = new Grid(68, 44, 0.75);
  let s: Save = { ...FRESH }, demo = true, M = MARTS[0], built = -1;
  let plots: Spot[] = [], shelves: (Spot | null)[] = [], maker: Spot | null = null, hands: Worker[] = [], guests: Guest[] = [], flies: Fly[] = [], till: Critter | null = null, pile = 0, me: Worker;
  let inst: THREE.InstancedMesh[] = [], icons: HTMLCanvasElement[] = [], bills: THREE.InstancedMesh, clock = 0, spawn = 0, payT = 0, saveT = 0, scan = 0, earned = 0, lookX = 0, lookZ = 0, hearts: { x: number; z: number; t: number; s: string; c: string }[] = [], skinKey = "";
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), ey = new THREE.Euler();
  const cap = () => 4 + s.carry, pace = () => 4.6 + s.legs * 0.55;

  /* the goal pad: one sign on the ground, redrawn when its number changes */
  const mkPad = () => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.renderOrder = 1;
    m.visible = false;
    S.add(m);
    return { m, t, c, key: "", x: 0, z: 0, hold: 0 };
  };
  const pads = [mkPad(), mkPad(), mkPad()];
  const arrow = mesh(bake([cyl(0.34, 0.01, 0.5, 4, "#ffd23f", [0, 0.25, 0]), box(0.24, 0.5, 0.24, "#ffd23f", [0, 0.7, 0])]), mat.glow, false);
  S.add(arrow);

  function drawPad(k: number, x: number, z: number, top: string, left: number, cost: number, c: string) {
    const p = pads[k], key = `${x}${z}${top}${Math.ceil(left)}`;
    p.m.visible = true;
    p.x = x;
    p.z = z;
    p.m.position.set(x, 0.045, z);
    if (p.key === key) return;
    p.key = key;
    const g = p.c.getContext("2d")!;
    g.clearRect(0, 0, 256, 256);
    g.globalAlpha = 0.5;
    rr(g, 14, 14, 228, 228, 40);
    g.fillStyle = "#2a3350";
    g.fill();
    g.save();
    g.clip();
    g.globalAlpha = 0.85;
    g.fillStyle = c;
    const f = 1 - left / cost;
    g.fillRect(14, 242 - 228 * f, 228, 228 * f);
    g.restore();
    g.globalAlpha = 1;
    g.lineWidth = 9;
    g.strokeStyle = "#ffffff";
    g.setLineDash([26, 15]);
    rr(g, 14, 14, 228, 228, 40);
    g.stroke();
    g.setLineDash([]);
    label(g, top, 128, 92, Math.min(46, 400 / top.length), "#ffffff", "rgba(40,30,70,.8)");
    label(g, `$${Math.ceil(left)}`, 128, 162, 66, "#fff6c0", "rgba(40,30,70,.8)");
    p.t.needsUpdate = true;
  }

  /* ---------- building ---------- */
  function scenery() {
    world.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    world.clear();
    st.setSky(...M.sky);
    const q = seeded(s.mart + 3), snow = s.mart === 2, beach = s.mart === 1;
    const ground = tex(1024, 1024, (g) => {
      g.fillStyle = M.grass;
      g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = q() > 0.5 ? "rgba(255,255,255,.1)" : "rgba(40,80,20,.06)";
        g.beginPath();
        g.ellipse(q() * 1024, q() * 1024, 8 + q() * 30, 4 + q() * 14, q() * 3, 0, 7);
        g.fill();
      }
      if (!beach && !snow) for (let i = 0; i < 700; i++) {
        g.strokeStyle = "rgba(60,140,50,.35)";
        g.lineWidth = 2.5;
        const x = q() * 1024, y = q() * 1024;
        g.beginPath();
        for (const d of [-5, 0, 5]) {
          g.moveTo(x, y);
          g.lineTo(x + d, y - 10);
        }
        g.stroke();
      }
    });
    ground.repeat.set(5, 5);
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ground, roughness: 1 }));
    gm.receiveShadow = true;
    world.add(gm);
    const tile = tex(256, 256, (g) => {
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        g.fillStyle = M.floor[(x + y) % 2];
        g.fillRect(x * 128, y * 128, 128, 128);
        g.strokeStyle = "rgba(255,255,255,.55)";
        g.lineWidth = 4;
        g.strokeRect(x * 128 + 2, y * 128 + 2, 124, 124);
      }
    });
    tile.repeat.set(6, 4.34);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(18, 13).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.45 }));
    fl.position.set(1, 0.03, -0.5);
    fl.receiveShadow = true;
    const p: THREE.BufferGeometry[] = [], T = M.trim, W = M.wall;
    // Base, back and right walls with windows, posts, and an awning over the front.
    p.push(soft(18.9, 0.3, 13.9, 0.12, "#d8c8ae", [1, -0.13, -0.5]));
    p.push(soft(18.7, 3.1, 0.4, 0.1, W, [1, 1.55, -7.2]), soft(0.4, 3.1, 13.3, 0.1, W, [10.2, 1.55, -0.5]));
    p.push(soft(19, 0.34, 0.6, 0.12, T, [1, 3.2, -7.2]), soft(0.6, 0.34, 13.7, 0.12, T, [10.2, 3.2, -0.5]), soft(18.6, 0.5, 0.46, 0.08, T, [1, 0.25, -7.18]), soft(0.46, 0.5, 13.2, 0.08, T, [10.18, 0.25, -0.5]));
    for (const x of [-5.6, -0.6, 4.4]) p.push(soft(2.7, 1.5, 0.5, 0.1, "#ffffff", [x, 1.95, -7.16]), box(2.3, 1.15, 0.54, "#a9e4ff", [x, 1.95, -7.15]), box(0.1, 1.2, 0.58, "#ffffff", [x, 1.95, -7.14]));
    for (const z of [-4, 0, 4]) p.push(soft(0.5, 1.5, 2.3, 0.1, "#ffffff", [10.16, 1.95, z]), box(0.54, 1.15, 1.9, "#a9e4ff", [10.15, 1.95, z]), box(0.58, 1.2, 0.1, "#ffffff", [10.14, 1.95, z]));
    for (const x of [-7.9, 9.9]) p.push(soft(0.44, 2.6, 0.44, 0.1, "#ffffff", [x, 1.3, 6]));
    // Planters along the front, open at the door.
    for (const x of [-5.2, 5.4, 8.2]) {
      p.push(soft(x > 6 ? 2.6 : 2.6, 0.5, 0.6, 0.1, "#c98a55", [x, 0.25, 6.2]));
      for (let i = 0; i < 6; i++) p.push(ball(0.2, i % 2 ? "#58b84e" : "#6ccb5c", [x - 1.05 + i * 0.42, 0.56, 6.2], undefined, 8), ball(0.09, ["#ff6a8a", "#ffd23f", "#ffffff"][i % 3], [x - 1.05 + i * 0.42, 0.78, 6.26], undefined, 6));
    }
    const sign = tex(1024, 200, (g) => {
      g.fillStyle = T;
      rr(g, 0, 0, 1024, 200, 60);
      g.fill();
      g.lineWidth = 12;
      g.strokeStyle = "#ffffff";
      rr(g, 12, 12, 1000, 176, 50);
      g.stroke();
      label(g, M.name.toUpperCase(), 512, 106, 108, "#ffffff", "rgba(60,20,40,.4)");
    });
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.45), new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: 0.5 }));
    sb.position.set(1, 4.2, -7);
    sb.rotation.x = -0.25;
    world.add(fl, sb);
    for (const x of [-1.4, 3.4]) p.push(cyl(0.07, 0.07, 1, 8, "#ffffff", [x, 3.7, -7.2]));
    /* field and path */
    p.push(soft(3.6, 0.1, 5, 0.05, M.path, [DOOR[0], 0, 9]), box(150, 0.06, 5.4, "#6c7280", [0, 0.01, 15]), box(150, 0.07, 0.3, "#f6f1e3", [0, 0.02, 12]), box(150, 0.07, 0.3, "#f6f1e3", [0, 0.02, 18]));
    for (let x = -60; x < 60; x += 4) p.push(box(1.8, 0.08, 0.2, "#ffffff", [x, 0.03, 15]));
    for (let x = -21.4; x < -8.6; x += 1.5) for (const z of [-7.2, 7.4]) p.push(soft(0.2, 1, 0.2, 0.06, "#ffffff", [x, 0.5, z]), box(1.5, 0.14, 0.08, "#ffffff", [x + 0.7, 0.7, z]), box(1.5, 0.14, 0.08, "#ffffff", [x + 0.7, 0.36, z]));
    for (let z = -7.2; z < 7.4; z += 1.5) p.push(soft(0.2, 1, 0.2, 0.06, "#ffffff", [-21.4, 0.5, z]), box(0.08, 0.14, 1.5, "#ffffff", [-21.4, 0.7, z + 0.7]), box(0.08, 0.14, 1.5, "#ffffff", [-21.4, 0.36, z + 0.7]));
    world.add(mesh(bake(p), mat.solid, true, true));
    /* trees and bits */
    const t: THREE.BufferGeometry[] = [], put = (g: THREE.BufferGeometry, x: number, z: number, k: number, y = 0) => t.push(g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q4.setFromEuler(ey.set(0, q() * 6, 0)).clone(), new THREE.Vector3(k, k, k))));
    lite(() => {
      for (let i = 0; i < 95; i++) {
        const z = -9.5 - q() * q() * 32, side = q();
        const [tx, tz] = side < 0.72 ? [(q() - 0.5) * 84 - 4, z] : side < 0.86 ? [-24 - q() * 18, (q() - 0.5) * 16] : [13 + q() * 20, (q() - 0.5) * 18];
        const k = 0.8 + q() * 0.7;
        if (beach) put(q() < 0.5 ? palmGeo() : q() < 0.5 ? rock(0.8, "#d8b98a", [0, 0.3, 0]) : bake([ball(0.5, "#4fbf6a", [0, 0.3, 0], undefined, 8), ball(0.4, "#63cf7a", [0.5, 0.2, 0], undefined, 8)]), tx, tz, k * 0.85);
        else if (snow) put(pineGeo(true), tx, tz, k);
        else put(q() < 0.7 ? treeGeo(pick(["#58bf5b", "#74cf52", "#47b06a"]), "#3fa34c") : bake([ball(0.5, "#58bf5b", [0, 0.3, 0], undefined, 8), ball(0.36, "#6fd05f", [0.5, 0.2, 0.1], undefined, 8)]), tx, tz, k);
      }
      for (let i = 0; i < 60; i++) {
        const x = (q() - 0.5) * 70, z = q() < 0.5 ? 8.5 + q() * 2.6 : 20 + q() * 6;
        if (Math.abs(x - DOOR[0]) < 3) continue;
        t.push(beach ? ball(0.14, pick(["#ff9a8a", "#ffffff", "#ffd08a"]), [x, 0.05, z], [1, 0.5, 1], 6) : snow ? rock(0.3, "#ffffff", [x, 0.1, z]) : bake([cyl(0.02, 0.02, 0.3, 4, "#4a9e48", [x, 0.15, z]), ball(0.11, pick(["#ff6a8a", "#ffd23f", "#ffffff", "#b07bff"]), [x, 0.32, z], undefined, 6)]));
      }
    });
    world.add(mesh(bake(t), mat.flat, true, true));
    if (beach) {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#2bc4dc", roughness: 0.15, metalness: 0.1 }));
      sea.position.set(0, 0.05, -58);
      world.add(sea);
    }
    /* goods, as instances */
    inst.forEach((i) => i.removeFromParent());
    inst = M.goods.map((g) => {
      const i = new THREE.InstancedMesh(lite(g.geo), mat.gloss, 170);
      i.castShadow = true;
      i.frustumCulled = false;
      world.add(i);
      return i;
    });
    icons = M.goods.map((g) => shot(g.geo()));
    bills = new THREE.InstancedMesh(bake([soft(0.62, 0.1, 0.34, 0.03, "#4fc46a"), box(0.2, 0.104, 0.35, "#e9ffe9")]), mat.solid, 90);
    bills.castShadow = true;
    bills.frustumCulled = false;
    world.add(bills);
  }
  /** A small picture of a product for the speech bubbles. */
  function shot(geo: THREE.BufferGeometry) {
    const N = 96, rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }), sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(24, 1, 0.1, 10), c = document.createElement("canvas"), tm = st.r.toneMapping;
    sc.add(new THREE.HemisphereLight("#ffffff", "#c9b8d8", 2.6), new THREE.Mesh(geo, mat.solid));
    const l = new THREE.DirectionalLight("#ffffff", 2.2);
    l.position.set(-2, 4, 3);
    sc.add(l);
    geo.computeBoundingSphere();
    const b = geo.boundingSphere!;
    cm.position.set(b.center.x, b.center.y + b.radius * 2, b.center.z + b.radius * 5);
    cm.lookAt(b.center);
    st.r.toneMapping = THREE.NoToneMapping;
    st.r.setRenderTarget(rt);
    st.r.setClearColor(0, 0);
    st.r.clear();
    st.r.render(sc, cm);
    const px = new Uint8Array(N * N * 4);
    st.r.readRenderTargetPixels(rt, 0, 0, N, N, px);
    st.r.setRenderTarget(null);
    st.r.toneMapping = tm;
    c.width = c.height = N;
    const g = c.getContext("2d")!, im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) {
      const v = px[((N - 1 - y) * N + x) * 4 + k];
      im.data[(y * N + x) * 4 + k] = k === 3 ? v : 255 * (v / 255) ** (1 / 2.2);
    }
    g.putImageData(im, 0, 0);
    rt.dispose();
    geo.dispose();
    return c;
  }
  const solidAt = (x: number, z: number, w: number, d: number, on = 1) => {
    for (let i = 0; i < grid.cols; i++) for (let j = 0; j < grid.rows; j++) {
      const [a, b] = grid.mid(i, j);
      if (Math.abs(a - x) < w / 2 && Math.abs(b - z) < d / 2) grid.solid[grid.id(i, j)] = on;
    }
    grid.changed();
  };
  function spot(p: number, x: number, z: number, max: number, every: number, slots: V3[], parts: THREE.BufferGeometry[]): Spot {
    const g = new THREE.Group();
    g.add(mesh(bake(parts), mat.solid, true, true));
    g.position.set(x, 0, z);
    props.add(g);
    return { p, x, z, n: 0, max, t: 0, every, slots, need: 0, inN: 0, group: g, grow: 0 };
  }
  function addPlot(p: number) {
    const k = plots.filter((q) => q.p === p).length, [x, z] = PLOT[p][k], g = M.goods[p], q: THREE.BufferGeometry[] = [], slots: V3[] = [], kind = g.kind!, leaf = g.leaf ?? "#46a84a";
    let b: THREE.Object3D | undefined;
    if (kind === "bush" || kind === "tall" || kind === "palm") {
      q.push(soft(3.5, 0.26, 3.3, 0.12, "#9a6238", [0, 0.08, 0]), soft(3.1, 0.3, 2.9, 0.1, "#6f4326", [0, 0.1, 0]));
      if (kind === "palm") {
        for (const [a, c] of [[-0.8, -0.3], [0.9, 0.2]]) q.push(lite(palmGeo).applyMatrix4(new THREE.Matrix4().makeScale(0.55, 0.55, 0.55).setPosition(a, 0.2, c)));
        for (let i = 0; i < 6; i++) slots.push([-1 + (i % 3) * 1, 0.28, 0.5 + Math.floor(i / 3) * 0.65]);
      } else for (let i = 0; i < 6; i++) {
        const a = -1 + (i % 3), c = -0.66 + Math.floor(i / 3) * 1.3;
        if (kind === "tall") q.push(cyl(0.05, 0.07, 1.5, 6, "#5aa83e", [a, 0.9, c]), ...[0, 1, 2, 3].map((j) => box(0.5, 0.03, 0.13, j % 2 ? "#6cc24a" : "#58b043", [a + Math.sin(j * 1.7) * 0.22, 0.6 + j * 0.28, c + Math.cos(j * 1.7) * 0.2], [0, j * 1.7 - 1.57, 0.5])));
        else q.push(...lite(() => [ball(0.34, leaf, [a, 0.5, c], [1, 1.05, 1], 11), ball(0.24, "#6cc95a", [a + 0.15, 0.72, c - 0.08], undefined, 9), ball(0.22, leaf, [a - 0.22, 0.4, c + 0.1], undefined, 9)]));
        slots.push(kind === "tall" ? [a + 0.16, 0.85, c + 0.1] : [a + 0.1, 0.5, c + 0.28]);
      }
    } else if (kind === "hen") {
      q.push(soft(3.4, 0.16, 3.2, 0.07, "#e9cf8a", [0, 0.06, 0]), soft(1.7, 1.2, 1.2, 0.1, "#e8624a", [-0.7, 0.75, -0.9]), box(2, 0.16, 1, "#fff3dc", [-0.7, 1.48, -0.58], [0.5, 0, 0]), box(2, 0.16, 1, "#fff3dc", [-0.7, 1.48, -1.25], [-0.5, 0, 0]), box(0.6, 0.66, 0.1, "#3a2028", [-0.7, 0.55, -0.3]), cyl(0.9, 1, 0.22, 16, "#d8a94e", [0.6, 0.18, 0.55]), cyl(0.7, 0.8, 0.24, 16, "#b9863a", [0.6, 0.19, 0.55]));
      for (let i = 0; i < 6; i++) slots.push([0.6 + Math.sin((i * TAU) / 6) * 0.42, 0.22, 0.55 + Math.cos((i * TAU) / 6) * 0.4]);
      const c = mesh(lite(() => bake([ball(0.36, "#ffffff", [0, 0.5, 0], [1, 0.95, 1.2], 16), ball(0.22, "#ffffff", [0, 0.92, 0.28], undefined, 14), ball(0.16, "#ffffff", [0, 0.72, -0.44], [0.7, 1.5, 0.8], 10), cyl(0.01, 0.07, 0.16, 5, "#ffa21e", [0, 0.9, 0.54], [Math.PI / 2, 0, 0]), ball(0.07, "#f2392f", [0, 1.15, 0.28], [0.6, 1, 1.5], 8), ball(0.05, "#f2392f", [0, 0.78, 0.48]), ball(0.035, "#1a1626", [-0.13, 0.96, 0.44]), ball(0.035, "#1a1626", [0.13, 0.96, 0.44]), cyl(0.03, 0.03, 0.26, 5, "#ffa21e", [-0.12, 0.13, 0]), cyl(0.03, 0.03, 0.26, 5, "#ffa21e", [0.12, 0.13, 0])])));
      c.position.set(-0.9, 0.06, 0.7);
      b = c;
    } else if (kind === "cow") {
      q.push(soft(3.5, 0.14, 3.3, 0.06, "#8fd06a", [0, 0.05, 0]), soft(1.9, 0.5, 0.8, 0.08, "#b87a45", [0.55, 0.3, 1.1]), box(1.7, 0.06, 0.6, "#8a5730", [0.55, 0.54, 1.1]));
      for (let i = 0; i < 6; i++) slots.push([-0.05 + (i % 3) * 0.6, 0.56, 0.96 + Math.floor(i / 3) * 0.3]);
      const c = mesh(lite(() => bake([soft(0.95, 0.8, 1.5, 0.3, "#ffffff", [0, 0.95, 0]), ball(0.3, "#3a3240", [0.34, 1.1, 0.3], [0.6, 0.8, 1], 10), ball(0.34, "#3a3240", [-0.34, 1, -0.3], [0.5, 0.8, 1.1], 10), soft(0.62, 0.58, 0.55, 0.2, "#ffffff", [0, 1.45, 0.95]), soft(0.5, 0.28, 0.3, 0.12, "#ffb3bd", [0, 1.28, 1.22]), ball(0.05, "#1a1626", [-0.2, 1.55, 1.24]), ball(0.05, "#1a1626", [0.2, 1.55, 1.24]), ball(0.14, "#3a3240", [-0.42, 1.6, 0.9], [1.3, 0.6, 0.7], 8), ball(0.14, "#ffffff", [0.42, 1.6, 0.9], [1.3, 0.6, 0.7], 8), cyl(0.02, 0.06, 0.2, 6, "#e8c98a", [-0.2, 1.82, 0.9]), cyl(0.02, 0.06, 0.2, 6, "#e8c98a", [0.2, 1.82, 0.9]), ...[-1, 1].flatMap((i) => [-0.5, 0.5].map((j) => cyl(0.13, 0.13, 0.6, 8, "#ffffff", [i * 0.3, 0.3, j]))), ball(0.2, "#ffb3bd", [0, 0.56, -0.2], [1, 0.7, 1], 8)])));
      c.position.set(-0.6, 0.05, -0.5);
      c.rotation.y = 0.5;
      b = c;
    } else if (kind === "pond") {
      q.push(cyl(1.75, 1.85, 0.2, 26, "#d9cdb6", [0, 0.06, 0]), cyl(1.45, 1.45, 0.22, 26, "#35b7e8", [0, 0.07, 0]), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => rock(0.28, i % 2 ? "#a9b0ba" : "#c3c9d1", [Math.sin((i * TAU) / 9) * 1.66, 0.14, Math.cos((i * TAU) / 9) * 1.66], [i, i, 0])), cyl(0.34, 0.34, 0.03, 10, "#4fbf5b", [-0.8, 0.2, -0.5]), ball(0.1, "#ff9ac0", [-0.8, 0.26, -0.5]));
      for (let i = 0; i < 6; i++) slots.push([-0.5 + (i % 3) * 0.55, 0.14, -0.2 + Math.floor(i / 3) * 0.7]);
    } else {
      q.push(soft(3.3, 0.14, 3.1, 0.06, "#a8d86a", [0, 0.05, 0]), ...[-0.75, 0.75].flatMap((a) => [soft(1, 0.5, 0.9, 0.08, "#ffd46a", [a, 0.55, -0.7]), soft(1, 0.5, 0.9, 0.08, "#ffc23a", [a, 1.05, -0.7]), soft(1.16, 0.16, 1.06, 0.06, "#ffffff", [a, 1.38, -0.7]), box(0.36, 0.08, 0.1, "#5a3a1e", [a, 0.42, -0.24]), box(0.1, 0.3, 0.1, "#b07a45", [a - 0.35, 0.16, -0.7]), box(0.1, 0.3, 0.1, "#b07a45", [a + 0.35, 0.16, -0.7])]), soft(2, 0.34, 0.8, 0.08, "#b87a45", [0, 0.2, 0.75]));
      for (let i = 0; i < 6; i++) slots.push([-0.6 + (i % 3) * 0.6, 0.37, 0.58 + Math.floor(i / 3) * 0.34]);
    }
    const r = spot(p, x, z, 6, [1.5, 2, 2.3, 2.7][p], slots, q);
    if (b) {
      r.group.add(b);
      r.beast = b;
    }
    r.n = 2;
    solidAt(x, z, 2.2, 2.2);
    plots.push(r);
    return r;
  }
  function addShelf(p: number) {
    const [x, z] = SHELF[p], slots: V3[] = [], T = M.trim;
    for (let i = 0; i < 10; i++) slots.push([-0.9 + (i % 5) * 0.45, i < 5 ? 0.56 : 1.02, i < 5 ? 0.34 : -0.16]);
    const r = spot(p, x, z, 10, 0, slots, [soft(2.7, 0.5, 1.3, 0.1, "#c98a55", [0, 0.25, 0]), soft(2.5, 0.1, 0.6, 0.04, "#f6dcb4", [0, 0.52, 0.34]), soft(2.5, 0.5, 0.6, 0.08, "#b87846", [0, 0.72, -0.28]), soft(2.5, 0.1, 0.58, 0.04, "#f6dcb4", [0, 0.97, -0.24]), soft(2.7, 0.14, 0.12, 0.04, T, [0, 0.46, 0.66]), soft(0.14, 1.5, 0.14, 0.05, "#ffffff", [-1.25, 1, -0.5]), soft(0.14, 1.5, 0.14, 0.05, "#ffffff", [1.25, 1, -0.5]), soft(2.8, 0.56, 0.14, 0.07, T, [0, 1.95, -0.5])]);
    const t = tex(256, 52, (g) => {
      g.clearRect(0, 0, 256, 52);
      label(g, M.goods[p].name, 128, 28, 34, "#ffffff", "");
    }), m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.5), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    m.position.set(0, 1.95, -0.42);
    m.rotation.x = -0.15;
    r.group.add(m);
    solidAt(x, z, 2.7, 1.3);
    shelves[p] = r;
    return r;
  }
  function addMaker(p: number) {
    const [x, z] = MAKE, slots: V3[] = [];
    for (let i = 0; i < 6; i++) slots.push([-0.75 + (i % 3) * 0.5, 0.86, 0.55 + Math.floor(i / 3) * 0.34]);
    const r = spot(p, x, z, 6, 2.6, slots, [soft(2.9, 0.8, 1.7, 0.1, "#eef1f7", [0, 0.4, 0]), soft(2.9, 0.12, 1.75, 0.05, M.trim, [0, 0.82, 0]), soft(1.5, 1.3, 1, 0.14, M.trim, [-0.5, 1.45, -0.3]), soft(1.16, 0.7, 0.2, 0.08, "#fff6d8", [-0.5, 1.55, 0.16]), cyl(0.42, 0.28, 0.6, 16, "#dfe4ee", [0.85, 1.25, -0.25]), cyl(0.46, 0.46, 0.08, 16, "#ffffff", [0.85, 1.56, -0.25]), cyl(0.1, 0.1, 0.5, 10, "#aab2c2", [-0.9, 2.3, -0.4])]);
    solidAt(x, z, 2.9, 1.8);
    maker = r;
    return r;
  }
  function addHand() {
    const w = person(new Critter(pick(["bunny", "bear", "pig"] as const), "#2f8bff", "visor"), -2.5, 3.4);
    hands.push(w);
    return w;
  }
  function person(c: Critter, x: number, z: number): Worker {
    props.add(c.root);
    return { c, x, z, yaw: 0, v: 0, bag: [], job: null, t: 0, cool: 0 };
  }
  function apply(t: Step, fx: boolean) {
    let at: [number, number] = [0, 0];
    if (t.t === "plot") {
      const r = addPlot(t.p);
      at = [r.x, r.z];
    } else if (t.t === "shelf") {
      addShelf(t.p);
      at = SHELF[t.p];
    } else if (t.t === "make") {
      addMaker(t.p);
      at = MAKE;
    } else if (t.t === "till") {
      till = new Critter("panda", "#ff6a8a", "visor");
      till.root.position.set(OP[0], 0, OP[1]);
      till.root.rotation.y = -Math.PI / 2;
      props.add(till.root);
      at = OP;
    } else if (t.t === "hand") {
      addHand();
      at = [-2.5, 3.4];
    }
    if (!fx) [...plots, ...shelves, maker].forEach((q) => q && (q.grow = 1));
    return at;
  }
  function open() {
    M = MARTS[s.mart % MARTS.length];
    if (built !== s.mart) {
      built = s.mart;
      scenery();
    }
    props.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    props.clear();
    grid.solid.fill(0);
    plots = [];
    shelves = [null, null, null, null, null];
    maker = null;
    till = null;
    hands = [];
    guests = [];
    flies = [];
    hearts = [];
    // Walls and fixed furniture.
    solidAt(1, -7.2, 19, 1);
    solidAt(10.2, -0.5, 1, 14);
    for (const x of [-5.2, 5.4, 8.2]) solidAt(x, 6.2, 2.8, 0.8);
    solidAt(-15, -7.4, 14, 0.8);
    solidAt(-15, 7.5, 14, 0.8);
    solidAt(-21.5, 0, 0.8, 16);
    solidAt(TILL[0], TILL[1], 1.4, 2.8);
    solidAt(CASH[0], CASH[1], 1.3, 1.2);
    solidAt(BIN[0], BIN[1], 0.8, 0.8);
    const T = M.trim;
    props.add(mesh(bake([
      soft(1.5, 1, 3, 0.12, "#c98a55", [TILL[0], 0.5, TILL[1]]), soft(1.7, 0.14, 3.2, 0.06, "#fff3dc", [TILL[0], 1.05, TILL[1]]), soft(1.54, 0.3, 3.04, 0.08, T, [TILL[0], 0.2, TILL[1]]),
      soft(0.6, 0.5, 0.7, 0.1, "#3d4560", [TILL[0] + 0.25, 1.35, TILL[1] - 0.7]), box(0.06, 0.34, 0.52, "#8ff0c0", [TILL[0] - 0.05, 1.42, TILL[1] - 0.7], [0, 0, 0.2]), soft(0.8, 0.05, 1.3, 0.02, "#3a3f52", [TILL[0] - 0.1, 1.13, TILL[1] + 0.55]),
      soft(1.4, 0.44, 1.2, 0.1, "#e7b04a", [CASH[0], 0.22, CASH[1]]), soft(1.2, 0.1, 1, 0.04, "#fff3dc", [CASH[0], 0.46, CASH[1]]),
      cyl(0.36, 0.28, 0.8, 14, "#4aa36a", [BIN[0], 0.4, BIN[1]]), cyl(0.4, 0.4, 0.1, 14, "#2f7d4c", [BIN[0], 0.84, BIN[1]]),
      soft(1.9, 0.03, 1.2, 0.01, "#ff8a6a", [DOOR[0], 0.05, 5.6]),
    ]), mat.solid, true, true));
    addPlot(0);
    addShelf(0);
    for (let i = 0; i < s.step; i++) apply(STEPS[i], false);
    plots.forEach((p) => (p.grow = 1));
    shelves.forEach((p) => p && (p.grow = 1));
    const face = (["cat", "fox", "panda", "frog"] as Beast[])[["biscuit", "rusty", "bao", "lily"].indexOf(h.skin)] ?? "cat";
    skinKey = h.skin;
    me = person(new Critter(face, M.trim === "#ff6a4d" ? "#3aa0ff" : "#ff6a4d", "cap"), 1.5, 1.8);
    me.yaw = 0;
    lookX = me.x;
    lookZ = me.z;
    pile = 0;
    spawn = 0.5;
    pads.forEach((p) => (p.key = ""));
  }
  function reset() {
    demo = h.auto || h.phase !== "play";
    save();
    s = demo ? { mart: h.clean ? 0 : 0, step: 13, paid: 0, cash: 260, all: 0, carry: 3, legs: 2 } : { ...FRESH, ...read<Partial<Save>>(SAVE, {}) };
    if (!demo && (!(s.mart >= 0) || !(s.step >= 0) || s.step > STEPS.length || !Number.isFinite(s.cash))) s = { ...FRESH };
    earned = s.all;
    clock = payT = saveT = scan = 0;
    pad.reset();
    open();
    if (demo) {
      shelves.forEach((q) => q && (q.n = 7));
      for (let i = 0; i < 6; i++) newGuest(true);
    }
    live = !demo;
  }
  let live = false;
  function save() {
    if (live) write(SAVE, s);
  }

  /* ---------- people ---------- */
  function walk(w: { x: number; z: number; yaw: number; v: number }, x: number, z: number, sp: number, dt: number, near = 0.15) {
    const d = Math.hypot(x - w.x, z - w.z);
    if (d < near) {
      w.v = 0;
      return true;
    }
    const [a, b] = d < 1.1 ? [x, z] : grid.next(w.x, w.z, x, z), dx = a - w.x, dz = b - w.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, (sp * dt) / l);
    w.x += dx * k;
    w.z += dz * k;
    w.v = sp;
    turn(w, Math.atan2(dx, dz), dt);
    return false;
  }
  function turn(w: { yaw: number }, to: number, dt: number) {
    w.yaw += Math.atan2(Math.sin(to - w.yaw), Math.cos(to - w.yaw)) * ease(11, dt);
  }
  const KIND: Beast[] = ["cat", "bear", "panda", "fox", "bunny", "frog", "pig", "chick"];
  function newGuest(now = false) {
    const have = shelves.map((q, i) => (q ? i : -1)).filter((i) => i >= 0), want: number[] = [], kinds = 1 + (have.length > 1 && Math.random() < 0.55 ? 1 : 0), hat = Math.random();
    for (let i = 0; i < kinds; i++) {
      const p = have[Math.floor(Math.random() * have.length)], n = 1 + Math.floor(Math.random() * 2.4);
      if (!want.includes(p)) for (let k = 0; k < n; k++) want.push(p);
    }
    const c = new Critter(pick(KIND), pick(["#ff7a5a", "#5ac8fa", "#8fd14a", "#c98bff", "#ffc23a", "#ff8ac0"]), hat < 0.2 ? "straw" : "");
    props.add(c.root);
    const g: Guest = { c, x: now ? rand(-5, 4) : DOOR[0] + rand(-16, 16), z: now ? rand(-2.4, 4) : 11.3, yaw: Math.PI, v: 0, want, got: [], stage: "shop", t: 0, spot: Math.random(), mood: 1, total: 0 };
    guests.push(g);
  }
  const line = () => guests.filter((g) => g.stage === "line");
  const qAt = (i: number): [number, number] => (i < 3 ? [5.1, 1.6 + i * 1.25] : [5.1 - (i - 2) * 1.2, 4.1]);
  const send = (p: number, a: THREE.Vector3, b: () => THREE.Vector3, done: () => void) => flies.push({ p, a, b, t: 0, done });
  const slot = (r: Spot, i: number) => new THREE.Vector3(r.x + r.slots[i % r.slots.length][0], r.slots[i % r.slots.length][1], r.z + r.slots[i % r.slots.length][2]);
  const hold = (w: { x: number; z: number; yaw: number }, i: number) => new THREE.Vector3(w.x + Math.sin(w.yaw) * 0.56, 0.72 + i * 0.36, w.z + Math.cos(w.yaw) * 0.56);
  const near = (w: { x: number; z: number }, r: Spot, k = 0) => Math.hypot(Math.max(0, Math.abs(w.x - r.x) - 1.3), Math.max(0, Math.abs(w.z - r.z) - (plots.includes(r) ? 1.3 : 0.7))) < 1 + k;
  const sfx = h.sound;
  const heard = () => h.phase === "play";
  /** Everything that happens by standing next to something. */
  function touch(w: Worker, max: number, mine: boolean, dt: number) {
    if ((w.cool -= dt) > 0) return;
    for (const r of [...plots, maker]) {
      if (!r || !near(w, r)) continue;
      if (r === maker && w.bag.includes(M.goods[r.p].from!) && r.inN + r.need < 8) {
        give(w, M.goods[r.p].from!, () => new THREE.Vector3(r.x + 0.85, 1.6, r.z - 0.25), () => {
          r.inN++;
          r.need--;
        });
        r.need++;
        w.cool = 0.1;
        if (mine && heard()) sfx.pop(3);
        return;
      }
      if (r.n > 0 && w.bag.length < max && (mine || w.job?.from === r)) {
        r.n--;
        const i = w.bag.length;
        w.bag.push(-1 - r.p);
        send(r.p, slot(r, r.n), () => hold(w, i), () => {
          const k = w.bag.indexOf(-1 - r.p);
          if (k >= 0) w.bag[k] = r.p;
        });
        w.cool = 0.11;
        if (mine && heard()) sfx.pop(w.bag.length + 2);
        return;
      }
    }
    for (const r of shelves) {
      if (!r || !near(w, r) || !w.bag.includes(r.p) || r.n + r.need >= r.max) continue;
      r.need++;
      const i = r.n + r.need - 1;
      give(w, r.p, () => slot(r, i), () => {
        r.n++;
        r.need--;
      });
      w.cool = 0.09;
      if (mine && heard()) sfx.pop(8 - w.bag.length);
      return;
    }
    if (mine && w.bag.length && Math.hypot(w.x - BIN[0], w.z - BIN[1]) < 1.25) {
      give(w, w.bag[w.bag.length - 1], () => new THREE.Vector3(BIN[0], 0.8, BIN[1]), () => {});
      w.cool = 0.12;
      if (heard()) sfx.land();
    }
  }
  function give(w: Worker, p: number, to: () => THREE.Vector3, done: () => void) {
    const i = w.bag.lastIndexOf(p);
    if (i < 0) return;
    w.bag.splice(i, 1);
    send(p, hold(w, i), to, done);
  }
  /** What needs carrying most, for the helpers and the demo player. */
  function chore(w: Worker) {
    const busy = (r: Spot) => [me, ...hands].some((o) => o !== w && o.job?.to === r);
    let best: Worker["job"] = null, bs = 0;
    const src = (p: number) => (M.goods[p].from !== undefined ? (maker && maker.p === p ? [maker] : []) : plots.filter((q) => q.p === p)).sort((a, b) => b.n - a.n)[0];
    for (const r of shelves) {
      if (!r) continue;
      const f = src(r.p);
      if (!f || f.n < 1) continue;
      const k = (1 - r.n / r.max) * (busy(r) ? 0.35 : 1) + Math.min(f.n, 4) * 0.05 - (r.n + r.need >= r.max - 1 ? 9 : 0);
      if (k > bs) {
        bs = k;
        best = { from: f, to: r, into: false, stage: 0 };
      }
    }
    if (maker && maker.inN < 4) {
      const f = src(M.goods[maker.p].from!), k = (maker.inN < 2 ? 0.75 : 0.4) * (busy(maker) ? 0.2 : 1);
      if (f && f.n > 1 && k > bs) best = { from: f, to: maker, into: true, stage: 0 };
    }
    return best;
  }
  function beside(r: Spot, w: { x: number; z: number }): [number, number] {
    const s = r === maker ? 1 : w.z < r.z ? -1 : 1;
    return plots.includes(r) ? [r.x + (w.x > r.x ? 1.9 : -1.9), r.z] : [r.x + (r === maker ? 0 : 0.2), r.z + s * (r === maker ? 1.5 : 1.25)];
  }
  function labour(w: Worker, max: number, sp: number, dt: number) {
    w.t -= dt;
    if (!w.job) {
      w.v = 0;
      if (w.t > 0) return;
      w.t = 0.4;
      w.job = chore(w);
      if (w.bag.length && !w.job) {
        const p = w.bag[0] < 0 ? -1 - w.bag[0] : w.bag[0], r = shelves[p];
        if (r && r.n < r.max) w.job = { from: r, to: r, into: false, stage: 1 };
      }
      if (!w.job) return;
      if (w.bag.length) w.job.stage = 1;
      w.t = 7;
    }
    const j = w.job, r = j.stage ? j.to : j.from, [x, z] = beside(r, w);
    const there = walk(w, x, z, sp, dt, 0.3) || near(w, r, -0.3);
    if (there) {
      w.v = 0;
      turn(w, Math.atan2(r.x - w.x, r.z - w.z), dt);
      if (!j.stage && (w.bag.length >= max || (r.n < 1 && w.bag.length))) {
        j.stage = 1;
        // Carry on with whatever is in hand.
        const p = w.bag[0] < 0 ? -1 - w.bag[0] : w.bag[0];
        if (!j.into && shelves[p]) j.to = shelves[p]!;
        w.t = 7;
      } else if (!j.stage && r.n < 1 && !w.bag.length) w.job = null;
      else if (j.stage && !w.bag.some((p) => p === (j.into ? M.goods[j.to.p].from : j.to.p) || p < 0)) w.job = null;
    }
    if (w.t < 0) w.job = null;
    if (!w.job) w.t = 0.1;
  }
  function money(n: number, x: number, z: number) {
    hearts.push({ x, z, t: 1.1, s: `+$${n}`, c: "#8dffa8" });
  }

  /* ---------- the pads ---------- */
  const NAME = (t: Step) => (t.t === "plot" ? M.goods[t.p].name : t.t === "shelf" ? "Shelf" : t.t === "make" ? "Kitchen" : t.t === "till" ? "Cashier" : t.t === "hand" ? "Helper" : "Next shop");
  const scale = (n: number) => Math.round((n * M.rate) / 5) * 5;
  function padAt(t: Step): [number, number] {
    if (t.t === "plot") return PLOT[t.p][plots.filter((q) => q.p === t.p).length];
    if (t.t === "shelf") return SHELF[t.p];
    if (t.t === "make") return [MAKE[0], MAKE[1] + 0.3];
    if (t.t === "till") return OP;
    if (t.t === "hand") return [-2.6, 3.3];
    return [4.2, 9.2];
  }
  const upCost = (k: 0 | 1) => Math.round((k ? 90 : 70) * M.rate * 1.9 ** (k ? s.legs : s.carry) * 0.2) * 5;
  const upPaid = [0, 0];
  function spend(dt: number) {
    const t = STEPS[s.step];
    pads.forEach((p) => (p.m.visible = false));
    if (t) {
      const c = scale(t.cost), [x, z] = padAt(t);
      drawPad(0, x, z, NAME(t), c - s.paid, c, "#3ccf74");
    }
    if (s.step > 2) {
      if (s.carry < 6) drawPad(1, -6.2, 5, "Carry more", upCost(0) - upPaid[0], upCost(0), "#ffb02e");
      if (s.legs < 5) drawPad(2, -3.3, 5.6, "Faster feet", upCost(1) - upPaid[1], upCost(1), "#4aa8ff");
    }
    payT -= dt;
    pads.forEach((p, k) => {
      const on = p.m.visible && Math.abs(me.x - p.x) < 1.25 && Math.abs(me.z - p.z) < 1.25;
      p.hold = on ? p.hold + dt : 0;
      p.m.scale.setScalar(lerp(p.m.scale.x, on ? 1.12 : 1, ease(12, dt)));
      if (!on || p.hold < 0.25 || s.cash < 1 || (k > 0 && p.hold < 0.45)) return;
      const c = k ? upCost((k - 1) as 0 | 1) : scale(t.cost), left = c - (k ? upPaid[k - 1] : s.paid), n = Math.min(s.cash, left, Math.max(1, c * dt * 1.1));
      s.cash -= n;
      if (k) upPaid[k - 1] += n;
      else s.paid += n;
      if (payT <= 0) {
        payT = 0.07;
        send(-1, new THREE.Vector3(me.x, 1.2, me.z), () => new THREE.Vector3(p.x + rand(-0.4, 0.4), 0.1, p.z + rand(-0.4, 0.4)), () => {});
        if (heard()) sfx.tone(500 + (1 - left / c) * 700, 0.06, { type: "triangle", vol: 0.12 });
      }
      if (left - n > 0.01) return;
      p.hold = -0.6;
      if (k) {
        upPaid[k - 1] = 0;
        if (k === 1) s.carry++;
        else s.legs++;
        h.toast(k === 1 ? `You can carry ${cap()}` : "Faster feet!");
        party(me.x, me.z);
      } else {
        s.paid = 0;
        s.step++;
        if (t.t === "next") return advance();
        const [x, z] = apply(t, true);
        h.toast(t.t === "till" ? "Cashier hired" : t.t === "hand" ? "Helper hired" : t.t === "shelf" ? `${M.goods[t.p].name} are on sale` : `${NAME(t)} ready`, true);
        party(x, z);
      }
      h.coin(4 + s.mart * 3);
      save();
    });
  }
  function party(x: number, z: number) {
    st.bits.burst(x, 1, z, ["#ff5a7a", "#ffd23f", "#4ad8ff", "#8cff6a", "#ffffff"], 40, 7, 0.24, 1.1, 13);
    for (let i = 0; i < 10; i++) puffs.add(x + rand(-1, 1), 0.3, z + rand(-1, 1), rand(-2, 2), rand(0.5, 2), rand(-2, 2), "#ffffff", 1, 0.7, 0.5, 1.4);
    if (heard()) sfx.winner();
    // Nobody gets stuck inside new furniture.
    [me, ...hands].forEach((w) => ([w.x, w.z] = grid.push(w.x, w.z, 0.3)));
  }
  function advance() {
    s.step = 0;
    s.cash = 0;
    s.carry = Math.min(s.carry, 2);
    s.legs = Math.min(s.legs, 2);
    s.mart++;
    h.coin(60);
    save();
    h.toast(`Welcome to ${MARTS[s.mart % MARTS.length].name}!`, true);
    if (heard()) sfx.winner();
    open();
  }

  function update(dt: number) {
    clock += dt;
    if (skinKey !== h.skin) open();
    /* you */
    if (h.auto) demoBrain(dt);
    else {
      pad.read(h.input, h.w);
      let x = pad.x, z = pad.y;
      // A mouse works like a thumb: hold and drag.
      if (!h.input.touch && h.input.down) {
        const dx = h.input.x - h.input.sx, dy = h.input.y - h.input.sy, d = Math.hypot(dx, dy);
        if (d > 8) {
          x = (dx / d) * Math.min(1, d / 50);
          z = (dy / d) * Math.min(1, d / 50);
        }
      }
      const l = Math.hypot(x, z);
      me.v = l * pace();
      if (l > 0.05) {
        me.x += x * pace() * dt;
        me.z += z * pace() * dt;
        turn(me, Math.atan2(x, z), dt);
      }
      me.x = clamp(me.x, -20.6, 14);
      me.z = clamp(me.z, -6.4, 11);
    }
    [me.x, me.z] = grid.push(me.x, me.z, 0.36);
    touch(me, cap(), true, dt);
    hands.forEach((w) => {
      labour(w, 4, 3.5 + s.mart * 0.2, dt);
      [w.x, w.z] = grid.push(w.x, w.z, 0.25);
      touch(w, 4, false, dt);
    });
    /* growing and cooking */
    for (const r of [...plots, maker]) {
      if (!r) continue;
      r.grow = Math.min(1, r.grow + dt * 2.2);
      if (r.n < r.max && (r !== maker || r.inN > 0)) {
        r.t += dt;
        if (r.t > r.every) {
          r.t = 0;
          r.n++;
          if (r === maker) {
            r.inN--;
            for (let i = 0; i < 4; i++) puffs.add(r.x - 0.9, 2.5, r.z - 0.4, rand(-0.3, 0.3), 1.4, rand(-0.2, 0.2), "#ffffff", 0.5, 1, 0.4, 1.8);
          }
        }
      }
      if (r.beast) {
        r.beast.position.y = 0.05 + Math.abs(Math.sin(clock * 3 + r.x)) * 0.05;
        r.beast.rotation.y += Math.sin(clock * 0.7 + r.z) * dt * 0.25;
      }
    }
    shelves.forEach((r) => r && (r.grow = Math.min(1, r.grow + dt * 2.2)));
    /* customers */
    const open2 = shelves.filter(Boolean).length, most = Math.min(15, 4 + open2 * 2 + hands.length);
    if ((spawn -= dt) < 0 && guests.length < most) {
      spawn = Math.max(0.9, 3.4 - open2 * 0.45) * rand(0.7, 1.3);
      newGuest();
    }
    const L = line();
    for (const g of guests) {
      g.v = 0;
      if (g.stage === "shop") {
        const p = g.want[0];
        if (p === undefined) {
          g.stage = "line";
          continue;
        }
        const r = shelves[p]!, x = r.x - 0.9 + g.spot * 1.8;
        if (walk(g, x, r.z + 1.3 + (g.spot * 7 % 1) * 0.35, 2.7, dt, 0.25)) {
          turn(g, Math.PI, dt);
          g.t += dt;
          if (r.n > 0 && g.t > 0.35) {
            g.t = 0;
            r.n--;
            g.want.shift();
            const i = g.got.length;
            g.got.push(-1 - p);
            send(p, slot(r, r.n), () => hold(g, i), () => {
              const k = g.got.indexOf(-1 - p);
              if (k >= 0) g.got[k] = p;
            });
          } else if (r.n < 1) g.mood = Math.max(0, g.mood - dt / 26);
        }
      } else if (g.stage === "line") {
        const i = L.indexOf(g), [x, z] = qAt(i);
        if (walk(g, x, z, 2.9, dt, 0.12)) turn(g, i === 0 ? Math.PI / 2 : i < 4 ? Math.PI : Math.PI / 2, dt);
      } else if (walk(g, g.spot > 0.5 ? 17 : -15, 11.3, 3.2, dt, 0.5)) g.t = 99;
    }
    /* the till */
    const first = L[0], staffed = !!till || Math.hypot(me.x - OP[0], me.z - OP[1]) < 1.35;
    if (first && staffed && Math.hypot(first.x - 5.1, first.z - 1.6) < 0.3 && first.got.every((p) => p >= 0)) {
      scan += dt;
      if (scan > 0.24 && first.got.length) {
        scan = 0;
        const p = first.got.pop()!;
        first.total += Math.round(M.goods[p].price * M.rate);
        send(p, hold(first, first.got.length), () => new THREE.Vector3(TILL[0], 1.2, TILL[1] + 0.5), () => {});
        if (heard()) sfx.tone(1250, 0.05, { type: "square", vol: 0.035 });
      } else if (scan > 0.3 && !first.got.length) {
        scan = 0;
        const tip = first.mood > 0.8 && Math.random() < 0.3 ? Math.ceil(first.total * 0.25) : 0;
        pile += first.total + tip;
        for (let i = 0; i < 4; i++) send(-1, new THREE.Vector3(first.x, 1.1, first.z), () => new THREE.Vector3(CASH[0], 0.6, CASH[1]), () => {});
        hearts.push({ x: first.x, z: first.z, t: 1.3, s: tip ? "Tip!" : "♥", c: tip ? "#ffe26a" : "#ff7aa0" });
        first.stage = "go";
        if (heard()) sfx.coin(2);
      }
    }
    guests = guests.filter((g) => {
      if (g.t < 90) return true;
      g.c.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      g.c.root.removeFromParent();
      return false;
    });
    /* taking the money */
    if (pile > 0 && Math.hypot(me.x - CASH[0], me.z - CASH[1]) < 1.7) {
      const n = pile;
      pile = 0;
      s.cash += n;
      s.all += n;
      money(n, me.x, me.z);
      for (let i = 0; i < Math.min(9, 2 + n / 10); i++) send(-1, new THREE.Vector3(CASH[0] + rand(-0.4, 0.4), 0.5 + i * 0.1, CASH[1] + rand(-0.3, 0.3)), () => new THREE.Vector3(me.x, 1.2, me.z), () => {});
      if (heard()) sfx.coin(8);
      if (Math.floor(s.all / 250) > Math.floor(earned / 250)) h.coin(Math.floor(s.all / 250) - Math.floor(earned / 250));
      earned = s.all;
    }
    spend(dt);
    for (const f of flies) f.t += dt * 3.6;
    flies = flies.filter((f) => {
      if (f.t < 1) return true;
      f.done();
      return false;
    });
    hearts.forEach((q) => (q.t -= dt));
    hearts = hearts.filter((q) => q.t > 0);
    h.score(s.all);
    if ((saveT += dt) > 3) {
      saveT = 0;
      save();
    }
    puffs.update(dt);
  }
  /** The demo player: collect, build, serve, then carry. */
  let aim: [number, number] | null = null;
  function demoBrain(dt: number) {
    const t = STEPS[s.step], go = (x: number, z: number) => void walk(me, x, z, pace(), dt, 0.2);
    aim = null;
    if (me.job && me.bag.length) return labour(me, cap(), pace(), dt);
    if (pile > 14 * M.rate) aim = [CASH[0] - 0.3, CASH[1] - 1.25];
    else if (t && s.cash >= (scale(t.cost) - s.paid) * (t.t === "next" ? 1 : 1)) aim = padAt(t);
    else if (s.step > 4 && s.carry < 3 && s.cash > upCost(0) * 1.5) aim = [-6.2, 5];
    else if (!till && line().length > 1) aim = OP;
    if (aim) {
      me.job = null;
      // New furniture is solid, so stop at its edge.
      return go(...aim);
    }
    labour(me, cap(), pace(), dt);
  }

  /* ---------- drawing ---------- */
  function draw(dt: number) {
    const n = inst.map(() => 0);
    let b = 0;
    const put = (p: number, v: THREE.Vector3, r = 0, k = 1) => {
      const m = p < 0 ? bills : inst[p];
      const i = p < 0 ? b++ : n[p]++;
      if (i >= m.instanceMatrix.count) return;
      m.setMatrixAt(i, m4.compose(v, q4.setFromEuler(ey.set(0, r, 0)), v3.copy(one).multiplyScalar(k)));
    };
    for (const r of [...plots, maker, ...shelves]) {
      if (!r) continue;
      const g = r.grow, e = g < 1 ? 1 - Math.cos(g * 7) * (1 - g) : 1;
      r.group.scale.set(e, e, e);
      for (let i = 0; i < r.n; i++) put(r.p, slot(r, i), i * 1.3, i === r.n - 1 && r.every ? Math.min(1, 0.4 + r.t * 2.4) : 1);
    }
    for (const w of [me, ...hands]) {
      w.c.root.position.set(w.x, 0.03, w.z);
      w.c.root.rotation.y = w.yaw;
      w.c.update(dt, w.v, w.bag.length > 0);
      w.bag.forEach((p, i) => p >= 0 && put(p, hold(w, i), w.yaw));
    }
    for (const g of guests) {
      g.c.root.position.set(g.x, 0.03, g.z);
      g.c.root.rotation.y = g.yaw;
      g.c.update(dt, g.v, g.got.length > 0);
      g.got.forEach((p, i) => p >= 0 && put(p, hold(g, i), g.yaw));
    }
    till?.update(dt, 0, true);
    for (const f of flies) {
      const t = clamp(f.t, 0, 1), to = f.b(), p = f.a.clone().lerp(to, t);
      p.y += Math.sin(t * Math.PI) * 1.1;
      put(f.p, p, t * 5);
    }
    for (let i = 0, k = Math.min(48, Math.ceil(pile / (5 * M.rate))); i < k; i++) put(-1, new THREE.Vector3(CASH[0] - 0.33 + (i % 2) * 0.66, 0.57 + Math.floor(i / 4) * 0.105, CASH[1] - 0.2 + Math.floor((i % 4) / 2) * 0.4), 0);
    inst.forEach((m, p) => {
      m.count = Math.min(n[p], 170);
      m.instanceMatrix.needsUpdate = true;
    });
    bills.count = Math.min(90, b);
    bills.instanceMatrix.needsUpdate = true;
    /* camera */
    const a = st.cam.aspect, d = a < 1 ? 31 : h.clean ? 20 : 25;
    lookX = lerp(lookX, clamp(me.x, -16, 7), ease(5, dt));
    lookZ = lerp(lookZ, clamp(me.z, -4, 6), ease(5, dt));
    st.cam.position.set(lookX, d * 0.74, lookZ + d * 0.7);
    st.cam.lookAt(lookX, 0.6, lookZ - 0.4);
    st.follow(lookX, 0, lookZ - 2);
    /* arrow over the next thing to do, until the first few are learned */
    const tip = hint();
    arrow.visible = !!tip && !h.auto;
    if (tip) {
      arrow.position.set(tip.x, tip.y + Math.abs(Math.sin(clock * 4)) * 0.4, tip.z);
      arrow.rotation.y = clock * 2;
    }
    puffs.fit(st.cam, st.r.domElement.height);
    glow.render(dt);
    ui.clear(dt);
    hud(tip?.s ?? "", tip);
  }
  function hint(): { x: number; y: number; z: number; s: string } | null {
    if (demo || s.mart > 0 || s.step > 3) return null;
    const t = STEPS[s.step], c = scale(t.cost) - s.paid, [px, pz] = padAt(t);
    if (pile > 0 && s.step < 2) return { x: CASH[0], y: 2, z: CASH[1], s: "Pick up your money" };
    if (s.cash >= c) return { x: px, y: 1, z: pz, s: `Stand here to buy: ${NAME(t)}` };
    if (!till && line().length) return { x: OP[0], y: 2.3, z: OP[1], s: "Stand at the till to serve" };
    if (me.bag.length >= 2 || (me.bag.length && plots[0].n < 1)) {
      const p = me.bag[0] < 0 ? -1 - me.bag[0] : me.bag[0], r = shelves[p];
      return r && r.n < r.max ? { x: r.x, y: 2.6, z: r.z, s: `Put the ${M.goods[p].name.toLowerCase()} on the shelf` } : null;
    }
    const e = shelves[0]!;
    return e.n < 5 && plots[0].n ? { x: plots[0].x, y: 1.8, z: plots[0].z, s: "Walk up and pick some tomatoes" } : null;
  }
  const P3 = new THREE.Vector3();
  const toScreen = (x: number, y: number, z: number): [number, number] => {
    P3.set(x, y, z).project(st.cam);
    return [(P3.x * 0.5 + 0.5) * h.w, (0.5 - P3.y * 0.5) * h.h];
  };
  const cash = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : Math.floor(n).toLocaleString("en"));
  function point(x: number, z: number, c: string) {
    const g = ui.g, w = h.w, H = h.h, [sx, sy] = toScreen(x, 0.5, z);
    if (sx > 20 && sx < w - 20 && sy > 110 && sy < H - 20) return;
    const a = Math.atan2(sy - H / 2, sx - w / 2), r = Math.min(w, H) * 0.36;
    g.save();
    g.translate(w / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
    g.rotate(a);
    g.fillStyle = c;
    g.strokeStyle = "#ffffff";
    g.lineWidth = 5;
    g.beginPath();
    [[22, 0], [-12, -17], [-5, 0], [-12, 17]].forEach(([p, q]) => g.lineTo(p, q));
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }
  function hud(tip: string, to: { x: number; z: number } | null) {
    const g = ui.g, w = h.w, H = h.h, k = clamp(Math.min(w / 900, H / 560), 0.72, 1.1);
    for (const c of guests) {
      if (c.stage !== "shop" || !c.want.length) continue;
      const [x, y] = toScreen(c.x, 2.35, c.z), p = c.want[0], n = c.want.filter((q) => q === p).length;
      if (x < -40 || x > w + 40) continue;
      const bw = (n > 1 ? 62 : 42) * k;
      rr(g, x - bw / 2, y - 40 * k, bw, 36 * k, 13 * k);
      g.fillStyle = c.mood < 0.45 ? "#ffd0c8" : "#ffffff";
      g.fill();
      g.beginPath();
      g.moveTo(x - 6 * k, y - 5 * k);
      g.lineTo(x + 6 * k, y - 5 * k);
      g.lineTo(x, y + 3 * k);
      g.fill();
      if (icons[p]) g.drawImage(icons[p], x - bw / 2 + 4 * k, y - 39 * k, 34 * k, 34 * k);
      if (n > 1) label(g, String(n), x + bw / 2 - 14 * k, y - 21 * k, 20 * k, "#3a2f55", "");
    }
    hearts.forEach((q) => {
      const [x, y] = toScreen(q.x, 2.4 + (1.2 - q.t), q.z);
      g.globalAlpha = Math.min(1, q.t * 2);
      label(g, q.s, x, y, 26 * k, q.c);
      g.globalAlpha = 1;
    });
    if (h.phase !== "play" || h.clean) return;
    if (me.bag.length >= cap()) {
      const [x, y] = toScreen(me.x, 2.5 + cap() * 0.2, me.z);
      label(g, "FULL", x, y, 18 * k, "#ffe26a");
    }
    /* money and the next goal */
    const t = STEPS[s.step], c = t ? scale(t.cost) : 0, pw = 168, x0 = w / 2 - pw / 2;
    rr(g, x0, 50, pw, t ? 58 : 42, 21);
    g.fillStyle = INK;
    g.fill();
    rr(g, x0 + 10, 61, 30, 20, 5);
    g.fillStyle = "#4fc46a";
    g.fill();
    disc(g, x0 + 25, 71, 5, "#e9ffe9");
    label(g, `$${cash(s.cash)}`, x0 + 50, 72, 24, "#ffffff", "", "left");
    if (t) {
      label(g, `Next: ${NAME(t)}`, w / 2, 96, 14.5, "#cfc8ee", "");
      // Point at the next purchase when it is off screen and affordable.
      if (!to && s.cash >= c - s.paid) point(...padAt(t), "#3ccf74");
    }
    if (to) point(to.x, to.z, "#ffc21a");
    if (tip) {
      const z = Math.min(21, (w - 40) / tip.length / 0.5), tw = tip.length * z * 0.5 + 36, y = h.input.touch ? H * 0.72 : H - 54;
      rr(g, w / 2 - tw / 2, y - 21, tw, 42, 21);
      g.fillStyle = INK;
      g.fill();
      label(g, tip, w / 2, y + 1, z, "#ffffff", "");
    }
    pad.draw(ui, h.input);
  }
  const game: Game = {
    reset,
    update,
    draw,
    resize(w, hh, dpr) {
      st.resize(w, hh, dpr);
      glow.resize(w, hh, dpr);
      ui.resize(w, hh, dpr);
    },
    poster() {
      Object.assign(me, { x: 1.2, z: 4.4, yaw: 0.3, v: 0, bag: [0, 2, 3, 4] });
      hands.forEach((w, i) => Object.assign(w, { x: -3.2 - i * 2, z: 1.6, yaw: 0.6 }));
      // Two customers beside you, the rest browsing behind.
      guests.forEach((g, i) => Object.assign(g, i < 2 ? { x: 1.2 + (i ? 1.75 : -1.75), z: 3.5, yaw: i ? -0.35 : 0.5, v: 0 } : { x: -5 + ((i * 2.3) % 9), z: -2.6 + (i % 2) * 0.5, v: 0 }));
      shelves.forEach((r) => r && (r.n = 10));
      draw(0);
      ui.clear(0);
      st.cam.position.set(0.4, 3.3, 11.6);
      st.cam.fov = 33;
      st.cam.lookAt(1.3, 1.75, 2);
      st.cam.updateProjectionMatrix();
      st.follow(1, 0, 0);
      glow.render(0);
    },
    destroy() {
      save();
      glow.destroy();
      ui.destroy();
      st.destroy();
    },
  };
  return Object.assign(game, { debug: () => ({ s, guests: guests.length, line: line().length, pile, me: [me.x, me.z, me.bag.length, me.bag, me.t, me.job && [me.job.stage, me.job.from.x, me.job.to.x]], need: shelves.map((q) => q?.need ?? -1), plots: plots.map((q) => [q.p, q.n]), flies: flies.length, shelves: shelves.map((q) => q?.n ?? -1) }), load: (q: Partial<Save>) => { s = { ...FRESH, ...q }; open(); } });
}
