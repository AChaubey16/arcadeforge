import { Stage, THREE, bake, ball, box, cyl, mat, mesh, rod, soft, tex } from "../kit/three";
import { propGeo, type Prop } from "../kit/props";
import { Overlay } from "../kit/hud";
import { Grid, Walker } from "../kit/walker";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 54, root: 31, mood: "minor", chords: [0, 1, 0, 5], lead: [0, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, 1, -1, -1, -1], beat: "none" };
export const LEVELS = 9;

/** # wall · D door · X front door · P you · H Miss Hush. A cell is 1.4 metres. */
const MAPS = [
  [
    "#################",
    "#....#.....#....#",
    "#....#.....#....#",
    "#....D.....D..P.#",
    "#....#.....#....#",
    "###D####D#####D##",
    "#...............#",
    "X...............#",
    "##D#####D####D###",
    "#....#.....#....#",
    "#.H..D.....#....#",
    "#....#.....D....#",
    "#....#.....#....#",
    "#################",
  ],
  [
    "#####################",
    "#.....#.....#.......#",
    "#.....D.....#.......#",
    "#..P..#.....D.......#",
    "#.....#.....#.......#",
    "###D#####D#####D#####",
    "#....#.........#....#",
    "#....D.........D....#",
    "#....#...###...#....#",
    "#....#...###...#....#",
    "#....#.........#....#",
    "##D###.........###D##",
    "#.....####X####.....#",
    "#.....#.......#.....#",
    "#.....D.......D..H..#",
    "#.....#.......#.....#",
    "#####################",
  ],
  [
    "#######################",
    "#....#......#....#....#",
    "#.H..D......#....D....#",
    "#....#......D....#....#",
    "#....#......#....#....#",
    "##D#####D#######D###D##",
    "#.....................#",
    "#.....................#",
    "##D###..#####..####D###",
    "#....#..#...#..#......#",
    "#....D..D...D..D......#",
    "#....#..#...#..#......#",
    "##D###..#####..####D###",
    "#.....................#",
    "X.....................#",
    "####D######D######D####",
    "#......#.......#......#",
    "#......D.......D...P..#",
    "#......#.......#......#",
    "#######################",
  ],
];
interface Style { name: string; wall: string; floor: string; props: Prop[]; mid: Prop }
const STYLES: Style[] = [
  { name: "Library", wall: "#6f8f6a", floor: "#8a5a3a", props: ["shelf", "shelf", "desk", "globe", "shelf", "lamp", "bust"], mid: "table" },
  { name: "Parlour", wall: "#a85f58", floor: "#9a6844", props: ["sofa", "grandfather", "piano", "plant", "lamp", "tv"], mid: "round" },
  { name: "Nursery", wall: "#7f86c4", floor: "#a07a5a", props: ["bed", "horse", "doll", "bear", "crate", "jackbox"], mid: "round" },
  { name: "Kitchen", wall: "#5f9f98", floor: "#c9bfa8", props: ["fridge", "counter", "barrel", "counter", "bin", "crate"], mid: "table" },
  { name: "Bedroom", wall: "#8f6aa0", floor: "#8a5f45", props: ["bed", "lamp", "desk", "mannequin", "plant"], mid: "round" },
  { name: "Gallery", wall: "#a08a55", floor: "#7a4a34", props: ["armour", "bust", "armour", "bust", "globe", "vase"], mid: "round" },
];
const HALL: Style = { name: "Hall", wall: "#7a6478", floor: "#7d4f38", props: ["grandfather", "bust", "plant", "armour"], mid: "round" };
const C = 1.4, TOP = 2.95, EYE = 1.55, KEYS = ["#ffd23f", "#ff6b8a", "#5fd8ff", "#8dff9a", "#ff9f4a", "#c79bff"];
const LAMPS: Record<string, [string, string]> = { brass: ["#d9a441", "#ffe9b8"], ruby: ["#c93b52", "#ffc9b0"], frost: ["#4aa3d9", "#d4f0ff"], violet: ["#7a4ff0", "#e6ccff"] };

interface Door { i: number; j: number; x: number; z: number; g: THREE.Group; side: boolean; a: number; t: number; shut: boolean }
interface Closet { x: number; z: number; fx: number; fz: number; yaw: number }
interface Thing { x: number; z: number; m: THREE.Group; got: boolean; c: string }
type Mood = "patrol" | "listen" | "seek" | "chase" | "search" | "catch";

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#04050a", "#05060d"], fog: [5, 24], fov: 68, sun: { power: 0.0, area: 2 }, ambient: { sky: "#8d9ce0", ground: "#42304a", power: 0.42 } });
  st.sun.castShadow = false;
  const ui = new Overlay(h), S = st.scene, cam = st.cam, me = new Walker(h, ui), live = () => h.phase === "play";
  cam.near = 0.06;
  S.add(cam);
  const torch = new THREE.SpotLight("#fff0cf", 30, 20, 0.68, 0.75, 0.95);
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 0.3;
  torch.shadow.bias = -0.0008;
  torch.shadow.normalBias = 0.03;
  S.add(torch, torch.target);
  const glows = [0, 1, 2].map(() => new THREE.PointLight("#ffb45e", 0, 6.5, 1.6));
  S.add(...glows);

  /* your lantern hand */
  const hand = new THREE.Group();
  let handMesh: THREE.Mesh | null = null, lens: THREE.Mesh | null = null, skinWas = "";
  hand.position.set(0.27, -0.27, -0.52);
  cam.add(hand);
  // Brighter than the room, or the torch in your own hand would be a black shape.
  const handM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  handM.color.setScalar(2.6);
  function outfit() {
    if (skinWas === h.skin) return;
    skinWas = h.skin;
    if (handMesh) hand.remove(handMesh);
    if (lens) hand.remove(lens);
    const [a, b] = LAMPS[h.skin] ?? LAMPS.brass;
    handMesh = mesh(bake([cyl(0.028, 0.032, 0.2, 14, a, [0, 0, 0.02], [Math.PI / 2, 0, 0]), cyl(0.052, 0.03, 0.07, 18, a, [0, 0, -0.11], [-Math.PI / 2, 0, 0]), cyl(0.056, 0.056, 0.02, 18, "#23212e", [0, 0, -0.15], [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map((i) => soft(0.028, 0.026, 0.07, 0.012, "#e8b48f", [0.03 - i * 0.001, 0.012 - i * 0.02, 0.05 - i * 0.012], [0, 0.4, 0.2])), soft(0.07, 0.07, 0.09, 0.03, "#e8b48f", [0.035, -0.02, 0.06]), cyl(0.045, 0.062, 0.26, 14, "#4a6fb0", [0.06, -0.06, 0.21], [Math.PI / 2 - 0.25, 0.25, 0])]), handM, false);
    lens = mesh(cyl(0.05, 0.05, 0.006, 18, b, [0, 0, -0.162], [Math.PI / 2, 0, 0]), mat.glow, false);
    hand.add(handMesh, lens);
    torch.color.set(b).lerp(new THREE.Color("#ffffff"), 0.35);
  }

  /* Miss Hush */
  const miss = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), arms: THREE.Group[] = [], fore: THREE.Group[] = [], curl: THREE.Group[] = [];
  const lit = new THREE.MeshBasicMaterial({ color: "#fff3c4" });
  {
    const D = "#1d1a2c", SK = "#b0a5b8", HAIR = "#6a6478";
    const skirt = [cyl(0.15, 0.46, 1.25, 22, D, [0, 0.64, 0]), ...Array.from({ length: 11 }, (_, i) => rod([Math.cos(i * 0.571) * 0.17, 1.2, Math.sin(i * 0.571) * 0.17], [Math.cos(i * 0.571) * 0.47, 0.04, Math.sin(i * 0.571) * 0.47], 0.022, "#2b2740", 5)), cyl(0.21, 0.15, 0.55, 18, D, [0, 1.5, 0]), ball(0.22, D, [0, 1.76, 0], [1.05, 0.5, 0.8]), cyl(0.08, 0.13, 0.13, 14, "#e8e2ee", [0, 1.87, 0]), ball(0.035, "#c93b52", [0, 1.83, 0.12]), cyl(0.158, 0.158, 0.06, 18, "#c93b52", [0, 1.24, 0]), rod([0.1, 1.22, 0.15], [0.12, 0.98, 0.24], 0.01, "#d9a441"), ...[0, 1, 2].map((i) => rod([0.12, 0.98, 0.24], [0.08 + i * 0.045, 0.85, 0.27], 0.012, "#d9a441"))];
    body.add(mesh(bake(skirt)));
    const hd = [cyl(0.045, 0.055, 0.2, 12, SK, [0, -0.17, 0]), ball(0.165, SK, [0, 0.02, 0], [0.86, 1.24, 0.92]), ball(0.18, HAIR, [0, 0.09, -0.045], [0.96, 1.08, 0.95]), ball(0.11, HAIR, [0, 0.3, -0.05]), rod([-0.17, 0.34, -0.05], [0.17, 0.27, -0.05], 0.011, "#d9a441"), ball(0.03, "#9c90a8", [0, -0.01, 0.16], [0.7, 1.5, 1]), soft(0.085, 0.012, 0.012, 0.004, "#5a1f33", [0, -0.105, 0.142]), ...[-1, 1].flatMap((s) => [soft(0.075, 0.014, 0.014, 0.005, HAIR, [s * 0.062, 0.125, 0.145], [0, 0, s * 0.32]), ball(0.045, "#9a8ea6", [s * 0.09, -0.05, 0.1], [1, 1.2, 0.5])])];
    head.add(mesh(bake(hd)));
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 8, 22), new THREE.MeshStandardMaterial({ color: "#23212e", roughness: 0.3 })), eye = new THREE.Mesh(new THREE.CircleGeometry(0.048, 20), lit), dot = new THREE.Mesh(new THREE.CircleGeometry(0.011, 12), new THREE.MeshBasicMaterial({ color: "#120a14" }));
      rim.position.set(s * 0.064, 0.055, 0.155);
      eye.position.set(s * 0.064, 0.055, 0.153);
      dot.position.set(s * 0.06, 0.05, 0.156);
      head.add(rim, eye, dot);
    }
    head.position.y = 2.08;
    body.add(head);
    for (const s of [-1, 1]) {
      const a = new THREE.Group(), f = new THREE.Group();
      a.position.set(s * 0.21, 1.74, 0);
      a.add(mesh(bake([cyl(0.05, 0.042, 0.52, 10, D, [0, -0.26, 0]), ball(0.062, D)])));
      f.position.y = -0.52;
      f.add(mesh(bake([cyl(0.042, 0.05, 0.42, 10, D, [0, -0.21, 0]), cyl(0.052, 0.052, 0.04, 12, "#e8e2ee", [0, -0.42, 0]), ball(0.045, SK, [0, -0.48, 0], [0.8, 1.2, 0.6]), rod([0, -0.5, 0], [0, -0.68, 0.015], 0.0085, SK, 6), rod([0.03, -0.46, 0.01], [0.075, -0.56, 0.03], 0.009, SK, 6)])));
      // The other fingers fold away when she puts one to her lips.
      const q = new THREE.Group();
      q.position.y = -0.5;
      q.add(mesh(bake([-1, 1].map((k) => rod([k * 0.022, 0, 0], [k * 0.036, -0.17, 0.015], 0.0085, SK, 6)))));
      f.add(q);
      curl.push(q);
      a.add(f);
      body.add(a);
      arms.push(a);
      fore.push(f);
    }
    miss.add(body);
    S.add(miss);
  }

  const paper = tex(256, 256, (g) => {
    g.fillStyle = "#f2f2f2";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "rgba(0,0,0,.1)" : "rgba(255,255,255,.4)";
      g.fillRect(i * 32, 0, 32, 256);
    }
    g.fillStyle = "rgba(0,0,0,.17)";
    for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) {
      const u = x * 64 + (y % 2 ? 48 : 16), v = y * 43 + 20;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(u + Math.cos(k * 1.571) * 5, v + Math.sin(k * 1.571) * 5, 4.6, 4.6, 0, 0, TAU);
        g.fill();
      }
    }
    for (let i = 0; i < 9; i++) {
      const q = g.createRadialGradient(i * 31, (i * 83) % 256, 2, i * 31, (i * 83) % 256, 40);
      q.addColorStop(0, "rgba(40,20,10,.16)");
      q.addColorStop(1, "rgba(40,20,10,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, 256, 256);
    }
  }), planks = tex(256, 256, (g) => {
    for (let i = 0; i < 6; i++) {
      const c = 205 + ((i * 37) % 45);
      g.fillStyle = `rgb(${c},${c},${c})`;
      g.fillRect(0, i * 42.7, 256, 43);
      g.fillStyle = "rgba(0,0,0,.42)";
      g.fillRect(0, i * 42.7, 256, 2.4);
      g.fillRect((i * 101) % 256, i * 42.7, 2.4, 43);
      g.strokeStyle = "rgba(0,0,0,.09)";
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.moveTo(0, i * 42.7 + 8 + k * 9);
        g.bezierCurveTo(80, i * 42.7 + 2 + k * 9, 160, i * 42.7 + 15 + k * 9, 256, i * 42.7 + 8 + k * 9);
        g.stroke();
      }
    }
  }), halo = tex(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    q.addColorStop(0, "rgba(255,255,255,.9)");
    q.addColorStop(0.3, "rgba(255,255,255,.28)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
  const wallM = new THREE.MeshStandardMaterial({ map: paper, vertexColors: true, roughness: 0.92 }), floorM = new THREE.MeshStandardMaterial({ map: planks, vertexColors: true, roughness: 0.62 }), paneM = new THREE.MeshBasicMaterial({ color: "#7f9be8" }), moonM = new THREE.MeshBasicMaterial({ color: "#5a78d8", transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending });

  let grid = new Grid(1, 1, C), rooms: { cells: [number, number][]; s: Style; seen: boolean; bulb: [number, number] | null }[] = [], roomAt = new Int16Array(1), doors: Door[] = [], closets: Closet[] = [], keys: Thing[] = [], toys: Thing[] = [], house = new THREE.Group(), built = "", exit = { x: 0, z: 0, nx: 0, nz: 0, g: new THREE.Group() }, startP: [number, number] = [0, 0], startH: [number, number] = [0, 0], locks: THREE.Mesh[] = [];
  let px = 0, pz = 0, vx = 0, vz = 0, t = 0, bob = 0, breath = 1, tired = false, loud = 0, ping = 0, hid: Closet | null = null, hideT = 0, seenIn = false, got = 0, bag = 0, big = "", bigC = "#fff", bigT = 0, over = false, caught = 0, lastKey = 0, stepD = 0, flick = 1, reach = 0.74, times = 0, near = 0, tipT = 0, swayX = 0, swayY = 0, lastYaw = 0, won = 0;
  const m = { x: 0, z: 0, yaw: 0, mood: "patrol" as Mood, tx: 0, tz: 0, wait: 0, lost: 0, v: 0, glide: 0, sees: 0, reach: 0, hum: 0, stuck: 0 };
  let decoy: { x: number; z: number; t: number; m: THREE.Group } | null = null;

  const toyMesh = () => {
    const g = new THREE.Group();
    g.add(mesh(bake([soft(0.2, 0.17, 0.26, 0.05, "#ffd23f", [0, 0.13, 0]), ball(0.09, "#ffd23f", [0, 0.26, 0.09]), cyl(0.001, 0.035, 0.07, 8, "#ff7a2e", [0, 0.25, 0.2], [Math.PI / 2, 0, 0]), ball(0.016, "#23212e", [0.045, 0.29, 0.16]), ball(0.016, "#23212e", [-0.045, 0.29, 0.16]), ...[-1, 1].map((s) => soft(0.09, 0.025, 0.12, 0.01, "#ff7a2e", [s * 0.06, 0.02, 0.03])), rod([0, 0.16, -0.13], [0, 0.16, -0.2], 0.01, "#aab1c0"), ...[-1, 1].map((s) => cyl(0.03, 0.03, 0.012, 12, "#aab1c0", [s * 0.03, 0.16, -0.21], [Math.PI / 2, 0, 0]))]), mat.solid, true));
    return g;
  };
  const glow = (c: string, s: number) => {
    const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: c, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    q.scale.setScalar(s);
    return q;
  };
  const keyMesh = (c: string) => {
    const g = new THREE.Group(), k = new THREE.Mesh(bake([rod([0, -0.16, 0], [0, 0.08, 0], 0.018, c, 8), box(0.07, 0.025, 0.02, c, [0.04, -0.14, 0]), box(0.055, 0.025, 0.02, c, [0.035, -0.09, 0])]), new THREE.MeshBasicMaterial({ vertexColors: true })), r = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.018, 8, 20), new THREE.MeshBasicMaterial({ color: c }));
    r.position.y = 0.13;
    g.add(k, r, glow(c, 0.95));
    return g;
  };

  /** Flat quads with their own colour and texture coordinates, gathered into one mesh. */
  class Quads {
    p: number[] = [];
    n: number[] = [];
    u: number[] = [];
    c: number[] = [];
    add(a: number[][], n: number[], uv: number[][], col: THREE.Color) {
      for (const k of [0, 1, 2, 0, 2, 3]) {
        this.p.push(...a[k]);
        this.n.push(...n);
        this.u.push(...uv[k]);
        this.c.push(col.r, col.g, col.b);
      }
    }
    get geo() {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
      return g;
    }
  }
  function build() {
    S.remove(house);
    house.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    house = new THREE.Group();
    S.add(house);
    const L = h.level, map = MAPS[(L - 1) % MAPS.length], R = seeded(L * 97 + 5), nI = map[0].length, nJ = map.length, at = (i: number, j: number) => map[j]?.[i] ?? "#";
    grid = new Grid(nI, nJ, C);
    rooms = [];
    doors = [];
    closets = [];
    keys = [];
    toys = [];
    decoy = null;
    roomAt = new Int16Array(nI * nJ).fill(-1);
    const id = grid.id, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) {
      const c = at(i, j);
      if (c === "#" || c === "X") grid.solid[id(i, j)] = grid.tall[id(i, j)] = 1;
      if (c === "P") startP = grid.mid(i, j);
      if (c === "H") startH = grid.mid(i, j);
    }
    /* rooms */
    const order = [...STYLES].sort(() => R() - 0.5);
    for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) {
      if (roomAt[id(i, j)] >= 0 || "#XD".includes(at(i, j))) continue;
      const cells: [number, number][] = [[i, j]], n = rooms.length;
      roomAt[id(i, j)] = n;
      for (let k = 0; k < cells.length; k++) for (const [a, b] of N4) {
        const u = cells[k][0] + a, v = cells[k][1] + b;
        if ("#XD".includes(at(u, v)) || roomAt[id(u, v)] >= 0) continue;
        roomAt[id(u, v)] = n;
        cells.push([u, v]);
      }
      rooms.push({ cells, s: cells.length > 27 ? HALL : order[n % order.length], seen: false, bulb: null });
    }
    /* shell */
    const wq = new Quads(), fq = new Quads(), trim: THREE.BufferGeometry[] = [], panes: THREE.BufferGeometry[] = [], moons: THREE.BufferGeometry[] = [], wood = new THREE.Color("#5a3b33"), dark = new THREE.Color("#2c2433"), used = new Set<string>();
    const faces: { i: number; j: number; a: number; b: number; r: number; outer: boolean }[] = [];
    for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) {
      if (at(i, j) === "#" || at(i, j) === "X") continue;
      const near = N4.map(([a, b]) => roomAt[id(i + a, j + b)] ?? -1).find((r) => r >= 0) ?? 0, r = roomAt[id(i, j)] >= 0 ? roomAt[id(i, j)] : near, s = rooms[r].s, [x, z] = grid.mid(i, j), q = C / 2, fc = new THREE.Color(s.floor), wc = new THREE.Color(s.wall);
      fq.add([[x - q, 0, z + q], [x + q, 0, z + q], [x + q, 0, z - q], [x - q, 0, z - q]], [0, 1, 0], [[i * 0.7, -j * 0.7], [i * 0.7 + 0.7, -j * 0.7], [i * 0.7 + 0.7, -j * 0.7 + 0.7], [i * 0.7, -j * 0.7 + 0.7]], fc);
      fq.add([[x - q, TOP, z - q], [x + q, TOP, z - q], [x + q, TOP, z + q], [x - q, TOP, z + q]], [0, -1, 0], [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]], dark);
      for (const [a, b] of N4) {
        const w = at(i + a, j + b);
        if (w !== "#" && w !== "X") continue;
        const cx = x + a * q, cz = z + b * q, tx = b, tz = -a, e = (k: number, y: number) => [cx + tx * k * q, y, cz + tz * k * q], u0 = (a ? j : i) * 0.7;
        const o = [[u0, 0], [u0 + 0.7, 0]];
        if (w === "#") {
          wq.add([e(1, 0.92), e(-1, 0.92), e(-1, TOP), e(1, TOP)], [-a, 0, -b], [o[0], o[1], [u0 + 0.7, 1.45], [u0, 1.45]], wc);
          fq.add([e(1, 0), e(-1, 0), e(-1, 0.92), e(1, 0.92)], [-a, 0, -b], [[0, u0], [0, u0 + 0.7], [0.66, u0 + 0.7], [0.66, u0]], wood);
          const ry = a ? Math.PI / 2 : 0, ox = cx - a * 0.025, oz = cz - b * 0.025;
          trim.push(box(C, 0.07, 0.06, "#8a6248", [ox, 0.94, oz], [0, ry, 0]), box(C, 0.14, 0.05, "#3d2a2a", [ox, 0.07, oz], [0, ry, 0]), box(C, 0.1, 0.08, "#8a6248", [ox, TOP - 0.05, oz], [0, ry, 0]));
          faces.push({ i, j, a, b, r, outer: i + a === 0 || j + b === 0 || i + a === nI - 1 || j + b === nJ - 1 });
        }
      }
    }
    house.add(mesh(wq.geo, wallM, true, true), mesh(fq.geo, floorM, true, true));
    /* doors */
    for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) {
      if (at(i, j) !== "D") continue;
      const side = at(i - 1, j) === "#" && at(i + 1, j) === "#", [x, z] = grid.mid(i, j), g = new THREE.Group(), hinge = new THREE.Group(), ry = side ? 0 : Math.PI / 2;
      const f = mesh(bake([-1, 1].flatMap((s) => [box(0.13, 2.25, 0.5, "#6a4534", [s * 0.635, 1.12, 0])]).concat([box(C, 0.14, 0.5, "#6a4534", [0, 2.27, 0]), box(C, TOP - 2.3, 0.36, "#3d2a35", [0, (TOP + 2.3) / 2, 0])])), mat.solid, true, true);
      hinge.position.x = -0.56;
      hinge.add(mesh(bake([soft(1.12, 2.18, 0.06, 0.015, "#8a5636", [0.56, 1.1, 0]), ...[-1, 1].flatMap((s) => [box(0.74, 0.8, 0.02, "#74452b", [0.56, 1.62, s * 0.03]), box(0.74, 0.72, 0.02, "#74452b", [0.56, 0.62, s * 0.03]), ball(0.04, "#d9a441", [1.02, 1.06, s * 0.07])])]), mat.solid, true, true));
      g.add(f, hinge);
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      house.add(g);
      grid.tall[id(i, j)] = 1;
      doors.push({ i, j, x, z, g: hinge, side, a: 0, t: 0, shut: true });
    }
    /* front door with one padlock per key */
    const need = Math.min(6, 3 + Math.floor((L - 1) / 3) + (L % 3 === 0 ? 1 : 0));
    for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) {
      if (at(i, j) !== "X") continue;
      const d = N4.find(([a, b]) => !"#XD".includes(at(i + a, j + b)) && map[j + b]?.[i + a])!, [x, z] = grid.mid(i, j), g = new THREE.Group();
      g.position.set(x + d[0] * C * 0.5, 0, z + d[1] * C * 0.5);
      g.rotation.y = Math.atan2(d[0], d[1]);
      g.add(mesh(bake([box(C, TOP, 0.04, "#3d2a35", [0, TOP / 2, -0.02]), soft(1.16, 2.3, 0.1, 0.03, "#7a2f3c", [0, 1.15, 0.03]), ...[-1, 1].flatMap((s) => [box(0.12, 2.4, 0.16, "#d9b98a", [s * 0.62, 1.2, 0.04]), box(0.4, 0.8, 0.03, "#5f222e", [s * 0.27, 0.6, 0.08])]), box(1.38, 0.14, 0.18, "#d9b98a", [0, 2.42, 0.04])]), mat.solid, true, true));
      const fan = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20, 0, Math.PI), paneM);
      fan.position.set(0, 1.62, 0.085);
      g.add(fan);
      locks = Array.from({ length: need }, (_, k) => {
        const q = mesh(bake([soft(0.13, 0.12, 0.05, 0.02, KEYS[k], [0, 0, 0]), ...[-1, 1].map((s) => rod([s * 0.036, 0.05, 0], [s * 0.036, 0.11, 0], 0.011, "#cfd6e2")), rod([-0.036, 0.11, 0], [0.036, 0.11, 0], 0.011, "#cfd6e2"), ball(0.016, "#23212e", [0, 0, 0.026])]), mat.glow, false);
        q.position.set(-0.36 + (k % 3) * 0.36, 1.4 - Math.floor(k / 3) * 0.3, 0.12);
        g.add(q);
        return q;
      });
      house.add(g);
      exit = { x: x + d[0] * C, z: z + d[1] * C, nx: d[0], nz: d[1], g };
    }
    /* furniture, always leaving a way through */
    const doorNear = (i: number, j: number) => N4.some(([a, b]) => "DX".includes(at(i + a, j + b)) || "PH".includes(at(i + a, j + b))) || "PH".includes(at(i, j));
    const open = () => {
      grid.changed();
      const f = grid.field(...grid.cell(...startP));
      for (let j = 0; j < nJ; j++) for (let i = 0; i < nI; i++) if (!grid.solid[id(i, j)] && f[id(i, j)] < 0) return false;
      return true;
    };
    rooms.forEach((room, r) => {
      const parts: THREE.BufferGeometry[] = [], put = (k: Prop, x: number, y: number, z: number, ry: number, s = 1) => {
        const g = propGeo(k);
        g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s)));
        parts.push(g);
      };
      const spots = room.cells.flatMap(([i, j]) => N4.filter(([a, b]) => at(i + a, j + b) === "#" && !doorNear(i, j)).map(([a, b]) => ({ i, j, a, b }))).sort(() => R() - 0.5);
      const want: Prop[] = ["wardrobe", ...[...room.s.props].sort(() => R() - 0.5)], cap = Math.round(room.cells.length * (room.s === HALL ? 0.12 : 0.27)) + 1;
      if (room.s === HALL) want.splice(2, 0, "wardrobe", "plant", "bust");
      let n = 0;
      for (const p of want) {
        if (n >= cap) break;
        const wide = p === "sofa" || p === "bed";
        for (const s of spots) {
          const cells = [[s.i, s.j]];
          if (wide) cells.push([s.i + Math.abs(s.b), s.j + Math.abs(s.a)]);
          if (cells.some(([i, j]) => grid.blocked(i, j) || doorNear(i, j) || roomAt[id(i, j)] !== r || at(i + s.a, j + s.b) !== "#")) continue;
          if (p === "wardrobe" && grid.blocked(s.i - s.a, s.j - s.b)) continue;
          if (p === "wardrobe" && closets.some((c) => Math.hypot(c.x - grid.mid(s.i, s.j)[0], c.z - grid.mid(s.i, s.j)[1]) < 5)) continue;
          // Never wall off the front of a hiding place.
          if (closets.some((c) => cells.some(([i, j]) => Math.hypot(grid.mid(i, j)[0] - c.fx, grid.mid(i, j)[1] - c.fz) < 0.5))) continue;
          cells.forEach(([i, j]) => (grid.solid[id(i, j)] = 1));
          if (!open()) {
            cells.forEach(([i, j]) => (grid.solid[id(i, j)] = 0));
            continue;
          }
          const a = grid.mid(cells[0][0], cells[0][1]), b = grid.mid(cells[cells.length - 1][0], cells[cells.length - 1][1]), deep = p === "wardrobe" ? 0.32 : p === "shelf" || p === "grandfather" ? 0.46 : p === "piano" ? 0.3 : p === "bed" ? 0.02 : 0.2, x = (a[0] + b[0]) / 2 + s.a * deep, z = (a[1] + b[1]) / 2 + s.b * deep, ry = Math.atan2(-s.a, -s.b);
          put(p, x, 0, z, p === "bed" ? ry + Math.PI / 2 : ry, p === "piano" ? 0.86 : p === "wardrobe" ? 0.98 : 1);
          if (["wardrobe", "shelf", "fridge", "grandfather", "armour"].includes(p)) cells.forEach(([i, j]) => (grid.tall[id(i, j)] = 1));
          if (p === "wardrobe") closets.push({ x, z, fx: a[0] - s.a * C, fz: a[1] - s.b * C, yaw: Math.atan2(s.a, s.b) });
          if (p === "lamp" && !room.bulb) room.bulb = [x, z];
          used.add(`${s.i},${s.j}`);
          if (wide) used.add(cells[1].join());
          n++;
          break;
        }
      }
      /* something in the middle */
      const xs = room.cells.map((c) => c[0]), zs = room.cells.map((c) => c[1]), mi = Math.round((Math.min(...xs) + Math.max(...xs)) / 2), mj = Math.round((Math.min(...zs) + Math.max(...zs)) / 2);
      if (room.s !== HALL && room.cells.length >= 15 && roomAt[id(mi, mj)] === r && !doorNear(mi, mj) && !grid.solid[id(mi, mj)]) {
        grid.solid[id(mi, mj)] = 1;
        const [x, z] = grid.mid(mi, mj);
        if (open() && !closets.some((c) => Math.hypot(c.fx - x, c.fz - z) < 0.5)) {
          put(room.s.mid, x, 0, z, R() < 0.5 ? 0 : Math.PI / 2, 0.74);
          put(R() < 0.5 ? "candle" : "vase", x, 0.6, z, R() * 6, 0.9);
          room.bulb ??= [x, z];
        } else grid.solid[id(mi, mj)] = 0;
      }
      /* rug */
      if (room.s !== HALL) {
        const x = (grid.mid(Math.min(...xs), 0)[0] + grid.mid(Math.max(...xs), 0)[0]) / 2, z = (grid.mid(0, Math.min(...zs))[1] + grid.mid(0, Math.max(...zs))[1]) / 2;
        parts.push(cyl(1.5, 1.5, 0.016, 34, "#5a2f3f", [x, 0.01, z]), cyl(1.32, 1.32, 0.018, 34, "#d9b98a", [x, 0.011, z]), cyl(1.24, 1.24, 0.02, 34, room.s.wall, [x, 0.012, z]));
      }
      /* pictures and moonlit windows */
      for (const f of faces) {
        if (f.r !== r || used.has(`${f.i},${f.j}`) || "D".includes(at(f.i, f.j))) continue;
        const [x, z] = grid.mid(f.i, f.j), wx = x + f.a * (C / 2 - 0.05), wz = z + f.b * (C / 2 - 0.05), ry = Math.atan2(-f.a, -f.b), q = R();
        if (f.outer && q < 0.34) {
          const g = bake([box(0.86, 1.3, 0.01, "#ffffff", [0, 0, 0])]), fr = bake([...[-1, 1].map((s) => box(0.09, 1.46, 0.1, "#8a6248", [s * 0.46, 0, 0.02])), ...[-1, 0, 1].map((s) => box(0.98, 0.07, 0.08, "#8a6248", [0, s * 0.68, 0.02])), box(0.05, 1.3, 0.06, "#8a6248", [0, 0, 0.02]), ...[-1, 1].map((s) => soft(0.24, 1.6, 0.09, 0.04, "#6a2f45", [s * 0.58, -0.02, 0.07])), rod([-0.75, 0.84, 0.08], [0.75, 0.84, 0.08], 0.022, "#d9a441")]), M = new THREE.Matrix4().makeRotationY(ry).setPosition(wx, 1.78, wz);
          g.applyMatrix4(M);
          fr.applyMatrix4(M);
          panes.push(g);
          parts.push(fr);
          const mo = new THREE.PlaneGeometry(0.95, 2.3).rotateX(-Math.PI / 2);
          mo.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x - f.a * 0.75, 0.03, z - f.b * 0.75));
          moons.push(mo.toNonIndexed());
        } else if (q < 0.55) put((["picLady", "picCat", "picShip", "picSun", "mirror", "clock"] as Prop[])[Math.floor(R() * 6)], wx, 1.85, wz, ry);
      }
      if (parts.length) house.add(mesh(bake(parts), mat.solid, true, true));
    });
    house.add(mesh(bake(trim), mat.solid, false, true));
    panes.forEach((g) => house.add(new THREE.Mesh(g, paneM)));
    moons.forEach((g) => house.add(new THREE.Mesh(g, moonM)));
    open();
    /* keys as far apart as they can be */
    const free = rooms.map((room, r) => ({ r, c: room.cells.filter(([i, j]) => !grid.solid[id(i, j)] && !doorNear(i, j) && !closets.some((c) => Math.hypot(c.fx - grid.mid(i, j)[0], c.fz - grid.mid(i, j)[1]) < 0.5)) })).filter((q) => q.c.length > 1 && q.r !== roomAt[id(...grid.cell(...startP))]);
    const pool = free.sort(() => R() - 0.5), spot = (k: number): [number, number] => {
      const q = pool[k % pool.length];
      return grid.mid(...q.c.splice(Math.floor(R() * q.c.length), 1)[0]);
    };
    for (let k = 0; k < need; k++) {
      const [x, z] = spot(k), g = keyMesh(KEYS[k]);
      g.position.set(x, 1.05, z);
      house.add(g);
      keys.push({ x, z, m: g, got: false, c: KEYS[k] });
    }
    for (let k = 0; k < (L < 4 ? 3 : 2); k++) {
      const [x, z] = spot(need + k), g = toyMesh();
      g.add(glow("#ffd23f", 0.7));
      g.position.set(x, 0, z);
      g.rotation.y = R() * 6;
      house.add(g);
      toys.push({ x, z, m: g, got: false, c: "#ffd23f" });
    }
    built = `${h.level}`;
  }
  function shout(s: string, c = "#ffffff", d = 1.5) {
    big = s;
    bigC = c;
    bigT = d;
  }
  /** A sound at a place. She comes if it carries far enough through the house. */
  function noise(x: number, z: number, reach: number, sure = false) {
    if (m.mood === "catch" || m.mood === "chase") return;
    const d = Math.min(grid.far(m.x, m.z, x, z), Math.hypot(m.x - x, m.z - z) * 1.5);
    if (d > reach * (1 + h.level * 0.02)) return;
    if (m.mood !== "seek" && live()) {
      h.sound.tone(330, 0.5, { type: "sine", vol: 0.1, to: 392 });
      h.sound.tone(415, 0.7, { type: "sine", vol: 0.08, at: 0.25 });
      if (!sure) shout("She heard that", "#ffb0a0", 1.2);
    }
    m.mood = "seek";
    m.tx = x;
    m.tz = z;
    m.wait = 0.35;
  }
  function catchYou() {
    if (caught || over || won) return;
    m.mood = "catch";
    caught = 0.001;
    me.free();
    if (live()) {
      h.sound.noise(0.6, { f: 900, to: 3600, type: "bandpass", q: 0.8, vol: 0.34 });
      h.sound.tone(196, 0.9, { type: "sawtooth", vol: 0.12, to: 587 });
      h.sound.thud(1);
    }
  }
  const goal = (): [number, number] => {
    // A room she has not just been in, now and then the one you are nearest to.
    const c = rooms.flatMap((r) => r.cells).filter(([i, j]) => !grid.solid[grid.id(i, j)]), L = h.level;
    let best = c[0], bs = -1e9;
    for (let k = 0; k < 9; k++) {
      const q = c[Math.floor(Math.random() * c.length)], [x, z] = grid.mid(...q), dp = grid.far(x, z, px, pz), s = Math.random() * 14 - Math.abs(dp - (hid && hideT > 6 ? 16 : 11 - L * 0.5)) + Math.min(8, grid.far(x, z, m.x, m.z));
      if (s > bs) {
        bs = s;
        best = q;
      }
    }
    return grid.mid(...best);
  };
  function think(dt: number) {
    const L = h.level, dx = px - m.x, dz = pz - m.z, d = Math.hypot(dx, dz), face = (Math.sin(m.yaw) * dx + Math.cos(m.yaw) * dz) / (d || 1), sees = !hid && d < 10.5 && grid.sight(m.x, m.z, px, pz) && (face > 0.45 || d < 1.9);
    m.sees = clamp(m.sees + (sees ? dt * (d < 4 ? 4.5 : 2) : -dt * 0.8), 0, 1);
    if (m.mood !== "chase" && m.sees >= 1) {
      m.mood = "chase";
      m.lost = 0;
      times++;
      shout("Run!", "#ff6b6b", 1.1);
      if (live()) {
        h.sound.tone(740, 0.5, { type: "sawtooth", vol: 0.1, to: 988 });
        h.sound.noise(0.4, { f: 1800, to: 4200, type: "bandpass", q: 2, vol: 0.2 });
      }
    }
    let sp = 0, gx = m.tx, gz = m.tz;
    if (m.mood === "patrol") {
      sp = 1.25 + L * 0.05;
      if (Math.hypot(m.x - m.tx, m.z - m.tz) < 0.5 || m.stuck > 1.5) {
        m.mood = "listen";
        m.wait = rand(1.2, 2.6);
        m.stuck = 0;
      }
    } else if (m.mood === "listen") {
      m.wait -= dt;
      m.yaw += Math.sin(t * 1.4) * dt * 1.3;
      if (m.wait <= 0) {
        [m.tx, m.tz] = goal();
        m.mood = "patrol";
      }
    } else if (m.mood === "seek") {
      m.wait -= dt;
      sp = m.wait > 0 ? 0 : 2.15 + L * 0.07;
      if (Math.hypot(m.x - m.tx, m.z - m.tz) < 0.75 || m.stuck > 1.5) {
        m.mood = "search";
        m.wait = 3.4;
        m.stuck = 0;
      }
    } else if (m.mood === "search") {
      m.wait -= dt;
      m.yaw += Math.sin(t * 2.1) * dt * 2.4;
      if (m.wait <= 0) {
        [m.tx, m.tz] = goal();
        m.mood = "patrol";
      }
    } else if (m.mood === "chase") {
      sp = 3.05 + L * 0.075;
      if (sees || (d < 3 && !hid)) {
        m.lost = 0;
        gx = m.tx = px;
        gz = m.tz = pz;
      } else m.lost += dt;
      if (hid && seenIn) {
        gx = m.tx = hid.fx;
        gz = m.tz = hid.fz;
        if (Math.hypot(m.x - gx, m.z - gz) < 0.6) return catchYou();
      } else if (m.lost > 0.2 && Math.hypot(m.x - m.tx, m.z - m.tz) < 0.6) {
        m.mood = "search";
        m.wait = 4;
        shout("You lost her", "#8dffb0", 1.4);
      }
    }
    m.v += (sp - m.v) * ease(5, dt);
    if (sp > 0) {
      const [nx, nz] = Math.hypot(gx - m.x, gz - m.z) < 1.1 && grid.sight(m.x, m.z, gx, gz) ? [gx, gz] : grid.next(m.x, m.z, gx, gz), a = Math.atan2(nx - m.x, nz - m.z), ox = m.x, oz = m.z;
      m.yaw += Math.atan2(Math.sin(a - m.yaw), Math.cos(a - m.yaw)) * ease(m.mood === "chase" ? 10 : 6, dt);
      const l = Math.hypot(nx - m.x, nz - m.z) || 1;
      [m.x, m.z] = grid.push(m.x + ((nx - m.x) / l) * m.v * dt, m.z + ((nz - m.z) / l) * m.v * dt, 0.3);
      const went = Math.hypot(m.x - ox, m.z - oz);
      m.glide += went;
      m.stuck = went < m.v * dt * 0.2 ? m.stuck + dt : 0;
    }
    if (!hid && Math.hypot(px - m.x, pz - m.z) < 0.85) catchYou();
  }
  function takeHide(c: Closet) {
    if (hid) {
      hid = null;
      px = c.fx;
      pz = c.fz;
      me.yaw = c.yaw;
      if (live()) h.sound.noise(0.25, { f: 300, to: 700, type: "bandpass", q: 3, vol: 0.18 });
      return;
    }
    hid = c;
    hideT = 0;
    seenIn = m.mood === "chase" && m.lost < 0.9;
    vx = vz = 0;
    me.yaw = c.yaw;
    me.pitch = 0;
    if (live()) h.sound.noise(0.25, { f: 700, to: 260, type: "bandpass", q: 3, vol: 0.2 });
  }
  function dropToy() {
    if (bag <= 0 || decoy || hid) return;
    bag--;
    const g = toyMesh();
    g.add(glow("#ffd23f", 0.9));
    g.position.set(px, 0, pz);
    S.add(g);
    decoy = { x: px, z: pz, t: 7, m: g };
    shout("Go, go, go", "#ffd23f", 1);
  }
  let botHide = 0, botGo = 0;
  function robot(dt: number) {
    const d = grid.far(m.x, m.z, px, pz), todo = keys.filter((k) => !k.got), T = todo.length ? todo.reduce((a, b) => (grid.far(px, pz, a.x, a.z) < grid.far(px, pz, b.x, b.z) ? a : b)) : exit;
    let gx = T.x, gz = T.z, run = false;
    botGo -= dt;
    if (hid) {
      botHide += dt;
      if (botHide > 2.5 && (d > 9 || botHide > 11)) takeHide(hid);
      return;
    }
    const c = closets.reduce((a, b) => (grid.far(px, pz, a.fx, a.fz) < grid.far(px, pz, b.fx, b.fz) ? a : b)), cd = grid.far(px, pz, c.fx, c.fz);
    if (m.mood === "chase") {
      run = true;
      if (bag && !decoy) dropToy();
      let bs = -1e9;
      for (const r of rooms) {
        const [i, j] = r.cells.find(([a, b]) => !grid.solid[grid.id(a, b)])!, [x, z] = grid.mid(i, j), s = grid.far(m.x, m.z, x, z) - grid.far(px, pz, x, z) * 0.9;
        if (s > bs) [bs, gx, gz] = [s, x, z];
      }
      if (m.lost > 0.9 && cd < 4) [gx, gz] = [c.fx, c.fz];
    } else if (d < 7.5 && cd < d - 1 && botGo <= 0) {
      [gx, gz] = [c.fx, c.fz];
      run = d > 5;
    }
    if (Math.hypot(px - c.fx, pz - c.fz) < 0.55 && gx === c.fx && gz === c.fz && m.lost !== 0.5) {
      botHide = 0;
      botGo = 7;
      return takeHide(c);
    }
    const [nx, nz] = Math.hypot(gx - px, gz - pz) < 1.2 ? [gx, gz] : grid.next(px, pz, gx, gz), a = Math.atan2(-(nx - px), -(nz - pz)), off = Math.atan2(Math.sin(a - me.yaw), Math.cos(a - me.yaw));
    me.yaw += clamp(off * ease(7, dt), -4 * dt, 4 * dt);
    me.pitch = Math.sin(t * 0.7) * 0.05 - 0.04;
    me.x = -Math.sin(off);
    me.y = -Math.cos(off);
    me.run = run;
    me.sneak = !run && d < 6;
  }

  return {
    reset() {
      if (built !== `${h.level}`) build();
      outfit();
      if (decoy) S.remove(decoy.m);
      decoy = null;
      [px, pz] = startP;
      [m.x, m.z] = startH;
      keys.forEach((k) => {
        k.got = false;
        k.m.visible = true;
      });
      toys.forEach((k) => {
        k.got = false;
        k.m.visible = true;
      });
      locks.forEach((l) => (l.visible = true));
      rooms.forEach((r) => (r.seen = false));
      vx = vz = bob = loud = ping = hideT = got = bag = bigT = caught = lastKey = stepD = times = near = won = 0;
      t = 0;
      breath = 1;
      tired = over = false;
      hid = null;
      Object.assign(m, { yaw: 0, mood: "listen", tx: m.x, tz: m.z, wait: h.level < 3 ? 9 : 4, lost: 0, v: 0, sees: 0, reach: 0, stuck: 0 });
      me.reset();
      // Start by looking at the way out of the room.
      const dr = doors.reduce((a, b) => (Math.hypot(a.x - px, a.z - pz) < Math.hypot(b.x - px, b.z - pz) ? a : b));
      me.yaw = Math.atan2(-(dr.x - px), -(dr.z - pz));
      lastYaw = me.yaw;
      body.position.set(0, 0, 0);
      if (live()) shout(h.level === 1 ? "Find the keys. Stay quiet." : `Night ${h.level}`, "#ffd98a", 2.4);
      tipT = 0;
    },
    revive() {
      over = false;
      caught = 0;
      hid = null;
      [px, pz] = startP;
      [m.x, m.z] = startH;
      if (grid.far(px, pz, m.x, m.z) < 9) [m.x, m.z] = grid.mid(...rooms.flatMap((r) => r.cells).filter(([i, j]) => !grid.solid[grid.id(i, j)]).reduce((a, b) => (grid.far(...grid.mid(...a), px, pz) > grid.far(...grid.mid(...b), px, pz) ? a : b)));
      Object.assign(m, { mood: "listen", wait: 4, sees: 0, lost: 0 });
      breath = 1;
      shout("Quietly now", "#8dffb0", 1.5);
    },
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      if (won) {
        won += dt;
        return;
      }
      if (caught) {
        caught += dt;
        if (caught > 1.5 && !over) {
          over = true;
          h.over("Shhh. Caught!");
        }
        return;
      }
      if (over) return;
      const L = h.level, c = closets.find((q) => Math.hypot(px - q.fx, pz - q.fz) < 0.95) ?? null;
      me.btns = [{ id: "hide", text: hid ? "Leave" : "Hide", color: "#7a4ff0", on: !!(hid || c), keys: ["KeyE", "Space"] }, { id: "toy", text: `Toy ${bag}`, color: "#e8a02e", on: bag > 0 && !hid, keys: ["KeyQ", "KeyF"] }];
      if (h.auto) {
        me.x = me.y = 0;
        me.run = me.sneak = false;
        robot(dt);
      } else {
        me.read(dt);
        if (me.hit("hide")) {
          if (hid) takeHide(hid);
          else if (c) takeHide(c);
        } else if (me.hit("toy")) dropToy();
      }
      /* walking */
      const [wx, wz] = me.dir, len = Math.hypot(me.x, me.y), run = me.run && !tired && len > 0.4 && !hid, sp = hid ? 0 : run ? 4 : me.sneak ? 1.25 : 2.45;
      vx += (wx * sp - vx) * ease(11, dt);
      vz += (wz * sp - vz) * ease(11, dt);
      if (hid) {
        hideT += dt;
        // She gave up looking: whoever saw you climb in has forgotten.
        if (m.mood !== "chase") seenIn = false;
        me.yaw = hid.yaw + clamp(Math.atan2(Math.sin(me.yaw - hid.yaw), Math.cos(me.yaw - hid.yaw)), -0.55, 0.55);
      } else {
        const ox = px, oz = pz;
        [px, pz] = grid.push(px + vx * dt, pz + vz * dt, 0.3);
        const d = Math.hypot(px - ox, pz - oz);
        bob += d;
        stepD += d;
        const stride = run ? 1.25 : me.sneak ? 0.8 : 0.95;
        if (stepD > stride) {
          stepD = 0;
          const v = run ? 1 : me.sneak ? 0.12 : 0.4;
          ping = v;
          noise(px, pz, run ? 13 : me.sneak ? 0.8 : 3.6);
          if (live()) {
            h.sound.noise(0.07, { f: 190 + rand(0, 60), q: 1.4, type: "bandpass", vol: 0.1 + v * 0.4 });
            if (Math.random() < 0.13 && !me.sneak) h.sound.tone(rand(180, 250), 0.22, { type: "sawtooth", vol: 0.018, to: rand(130, 170) });
          }
        }
      }
      loud += ((len > 0.1 && !hid ? (run ? 1 : me.sneak ? 0.14 : 0.42) : 0.03) - loud) * ease(6, dt);
      ping = Math.max(0, ping - dt * 1.6);
      breath = clamp(breath + (run ? -dt / 3.6 : dt / (hid ? 3 : 5.5)), 0, 1);
      if (breath <= 0) tired = true;
      else if (breath > 0.35) tired = false;
      /* doors swing for anyone */
      for (const q of doors) {
        const a = Math.hypot(px - q.x, pz - q.z) < 1.35 && !hid, b = Math.hypot(m.x - q.x, m.z - q.z) < 1.35;
        q.t = a || b ? 1.1 : q.t - dt;
        const op = q.t > 0;
        if (op && q.shut) {
          q.shut = false;
          const s = a ? (q.side ? pz - q.z : px - q.x) : q.side ? m.z - q.z : m.x - q.x;
          q.a = (s > 0 ? 1 : -1) * (q.side ? 1 : 1);
          if (live()) {
            const v = a ? 1 : clamp(1 - Math.hypot(px - q.x, pz - q.z) / 14, 0, 1);
            h.sound.tone(210, 0.4, { type: "sawtooth", vol: 0.03 * v, to: 330 });
            h.sound.noise(0.2, { f: 420, type: "bandpass", q: 5, vol: 0.12 * v });
          }
        } else if (!op && !q.shut) q.shut = true;
        grid.tall[grid.id(q.i, q.j)] = op ? 0 : 1;
        q.g.rotation.y += ((op ? q.a * 1.75 : 0) - q.g.rotation.y) * ease(op ? 8 : 4, dt);
      }
      think(dt);
      if (caught) return;
      /* toy duck */
      if (decoy) {
        decoy.t -= dt;
        if (Math.floor(decoy.t * 2.5) !== Math.floor((decoy.t + dt) * 2.5)) {
          if (live()) h.sound.tone(decoy.t % 0.8 > 0.4 ? 900 : 700, 0.09, { type: "square", vol: 0.05 });
          if (decoy.t < 6.2) {
            if (m.mood === "chase" && m.lost > 0.15) m.mood = "patrol";
            noise(decoy.x, decoy.z, 40, true);
          }
        }
        if (decoy.t <= 0) {
          S.remove(decoy.m);
          decoy = null;
        }
      }
      /* picking things up */
      lastKey += dt;
      for (const k of keys) if (!k.got && !hid && Math.hypot(px - k.x, pz - k.z) < 0.85) {
        k.got = true;
        k.m.visible = false;
        locks[keys.indexOf(k)].visible = false;
        got++;
        lastKey = 0;
        h.coin(4);
        shout(got === keys.length ? "That's all. Front door!" : `${keys.length - got} to go`, got === keys.length ? "#8dffb0" : "#ffd98a", 1.6);
        st.bits.burst(k.x, 1.05, k.z, [k.c, "#ffffff"], 12, 2.4, 0.05, 0.6, 5);
        if (live()) h.sound.coin(5);
      }
      for (const k of toys) if (!k.got && !hid && Math.hypot(px - k.x, pz - k.z) < 0.85) {
        k.got = true;
        k.m.visible = false;
        bag++;
        if (live()) h.sound.pop(4);
        if (bag === 1 && L === 1) shout("A noisy duck. She'll chase it.", "#ffd23f", 2);
      }
      const [ci, cj] = grid.cell(px, pz), r = rooms[roomAt[grid.id(ci, cj)]];
      if (r) r.seen = true;
      if (Math.hypot(px - exit.x, pz - exit.z) < 1.1 && !hid) {
        if (got === keys.length) {
          won = 0.001;
          me.free();
          h.score(got * 100 + Math.max(0, Math.round(300 - t)) + Math.max(0, 200 - times * 60));
          h.coin(10);
          if (live()) h.sound.noise(0.6, { f: 300, to: 900, type: "bandpass", q: 2, vol: 0.25 });
          h.win(times === 0 ? 3 : times < 3 ? 2 : 1, times === 0 ? "Out! She never saw you" : "Out of the house!");
          return;
        }
        if (tipT <= 0) {
          tipT = 4;
          shout(`${keys.length - got} more key${keys.length - got > 1 ? "s" : ""}`, "#ffd98a", 1.3);
        }
      }
      tipT = Math.max(0, tipT - dt);
      h.score(got * 100);
      h.stat(`${got}/${keys.length} keys`);
      /* how close she is, for the ears */
      const d = Math.min(grid.far(m.x, m.z, px, pz), 40), w = clamp(1 - d / 13, 0, 1);
      near += (Math.max(w, m.mood === "chase" ? 1 : 0) - near) * ease(3, dt);
      m.hum -= dt;
      if (live()) {
        if (m.hum <= 0 && m.mood !== "chase") {
          m.hum = 0.62;
          if (w > 0.04) h.sound.tone([392, 440, 466, 392, 349, 392, 294, 311][Math.floor(t / 0.62) % 8], 0.55, { type: "sine", vol: 0.055 * w });
        }
        if (near > 0.35 && Math.floor(t * (1.1 + near)) !== Math.floor((t - dt) * (1.1 + near))) {
          h.sound.tone(62, 0.13, { type: "sine", vol: 0.3 * near, to: 42 });
          h.sound.tone(56, 0.13, { type: "sine", vol: 0.22 * near, to: 38, at: 0.17 });
        }
      }
    },
    draw(dt) {
      const T = t, spd = Math.hypot(vx, vz);
      /* camera */
      if (hid) {
        cam.position.set(hid.x - Math.sin(hid.yaw) * 0.5, 1.5, hid.z - Math.cos(hid.yaw) * 0.5);
        cam.rotation.set(me.pitch, me.yaw, 0, "YXZ");
      } else {
        const c = Math.min(1, spd / 2.4);
        cam.position.set(px + Math.cos(me.yaw) * Math.cos(bob * 3.3) * 0.018 * c, EYE - (me.sneak && !h.auto ? 0.22 : 0) + Math.sin(bob * 6.6) * 0.022 * c, pz - Math.sin(me.yaw) * Math.cos(bob * 3.3) * 0.018 * c);
        cam.rotation.set(me.pitch, me.yaw, Math.cos(bob * 3.3) * 0.004 * c, "YXZ");
      }
      if (caught) {
        // She turns you round to face her.
        const a = Math.atan2(-(m.x - px), -(m.z - pz)), k = Math.min(1, caught * 6);
        const y0 = me.yaw + Math.atan2(Math.sin(a - me.yaw), Math.cos(a - me.yaw)) * k;
        cam.position.set(hid ? hid.fx + Math.sin(y0) * 0.2 : px, lerp(EYE, 1.99, k), hid ? hid.fz + Math.cos(y0) * 0.2 : pz);
        cam.rotation.set(0.06, y0, Math.sin(caught * 40) * 0.02 * Math.max(0, 1 - caught * 2), "YXZ");
        const D = lerp(1.3, 0.82, Math.min(1, caught * 4));
        m.x = cam.position.x - Math.sin(y0) * D;
        m.z = cam.position.z - Math.cos(y0) * D;
        m.yaw = Math.atan2(cam.position.x - m.x, cam.position.z - m.z);
      }
      /* torch lags a touch behind the eyes */
      const dy = Math.atan2(Math.sin(me.yaw - lastYaw), Math.cos(me.yaw - lastYaw));
      lastYaw = me.yaw;
      swayX += (clamp(dy * 6, -0.3, 0.3) - swayX) * ease(8, dt);
      swayY += ((me.pitch * 0.1) - swayY) * ease(8, dt);
      hand.position.set(0.27 + swayX * 0.12 + Math.cos(bob * 3.3) * 0.007, -0.27 + swayY * 0.2 + Math.abs(Math.sin(bob * 3.3)) * 0.01 - (hid || caught ? 0.5 : 0), -0.52);
      hand.rotation.set(0.05, 0.1 + swayX * 0.4, 0);
      cam.updateMatrixWorld();
      const scared = near > 0.45 && !won;
      flick += ((scared && Math.sin(T * 23) * Math.sin(T * 5.1) > 0.6 ? 0.25 : 1) - flick) * ease(30, dt || 1);
      // Pull the light back when you stand against something, or it would shine from inside the wall.
      let ahead = 1.1;
      while (ahead > 0.3 && grid.blocked(...grid.cell(px - Math.sin(me.yaw) * ahead + Math.cos(me.yaw) * 0.2, pz - Math.cos(me.yaw) * ahead - Math.sin(me.yaw) * 0.2))) ahead -= 0.1;
      reach += (ahead - 0.36 - reach) * ease(14, dt || 1);
      const room = clamp((reach + 0.15) / 0.85, 0.13, 1);
      torch.position.set(0.2 * room, caught ? 0.1 : -0.16 * room, caught ? 0 : -reach + (1 - room) * 0.45).applyMatrix4(cam.matrixWorld);
      torch.target.position.set(swayX * 2.4, 0.05, -6).applyMatrix4(cam.matrixWorld);
      torch.intensity = hid ? 0 : (caught ? 15 : 30 * room) * flick;
      if (lens) lens.visible = flick > 0.4;
      /* the three nearest lamps burn */
      const lampAt = rooms.filter((r) => r.bulb).sort((a, b) => Math.hypot(a.bulb![0] - px, a.bulb![1] - pz) - Math.hypot(b.bulb![0] - px, b.bulb![1] - pz));
      glows.forEach((q, i) => {
        const b = lampAt[i]?.bulb;
        q.intensity = b ? (5.5 + Math.sin(T * 9 + i * 2) * 0.5) * (scared ? flick : 1) : 0;
        if (b) q.position.set(b[0], 1.75, b[1]);
      });
      /* her */
      miss.position.set(m.x, 0, m.z);
      miss.rotation.y = m.yaw;
      const ch = m.mood === "chase", ct = m.mood === "catch";
      body.position.y = Math.sin(T * 2.2) * 0.015 + 0.02;
      body.rotation.x += ((ch ? 0.2 : ct ? 0.02 : 0.05) - body.rotation.x) * ease(6, dt);
      body.rotation.z = Math.sin(m.glide * 2.6) * 0.03;
      head.rotation.z = ct ? 0.16 : Math.sin(T * 0.8) * 0.12;
      head.rotation.y = m.mood === "listen" || m.mood === "search" ? Math.sin(T * 1.7) * 0.7 : 0;
      head.rotation.x = ch ? -0.16 : 0.02;
      const e = ease(9, dt);
      arms.forEach((a, i) => {
        const s = i ? 1 : -1, sh = ct && i;
        a.rotation.x += ((sh ? -0.9 : ch ? -1.35 + Math.sin(T * 7 + i * 2) * 0.12 : -0.3 + Math.sin(m.glide * 2.6 + i * Math.PI) * 0.12) - a.rotation.x) * e;
        a.rotation.z += ((sh ? 0 : s * (ch ? 0.06 : 0.13)) - a.rotation.z) * e;
        curl[i].rotation.x += ((sh ? 2.5 : 0) - curl[i].rotation.x) * e;
        fore[i].rotation.z += ((sh ? -0.31 : 0) - fore[i].rotation.z) * e;
        fore[i].rotation.x += ((sh ? -2.51 : ch ? -0.25 : -0.85) - fore[i].rotation.x) * e;
      });
      lit.color.set(ch || ct ? "#ff5a4a" : "#fff3c4");
      keys.forEach((k, i) => {
        k.m.rotation.y = T * 1.7 + i;
        k.m.position.y = 1.05 + Math.sin(T * 2 + i) * 0.05;
      });
      toys.forEach((k) => (k.m.rotation.y = Math.sin(T + k.x) * 0.4));
      if (decoy) {
        decoy.m.rotation.y = T * 5;
        decoy.m.position.y = Math.abs(Math.sin(T * 9)) * 0.06;
      }
      if (won) {
        st.hemi.intensity = 0.6 + Math.min(2.4, won * 2.4);
        exit.g.rotation.x = 0;
      } else st.hemi.intensity = hid ? 0.95 : 0.6;
      st.render(dt);

      /* the page over the picture */
      ui.clear(dt);
      const g = ui.g, W = ui.w, H = ui.h;
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.56);
      v.addColorStop(0, "rgba(3,2,10,0)");
      v.addColorStop(1, ch || caught ? `rgba(90,0,14,${0.72 + Math.sin(T * 9) * 0.1})` : "rgba(3,2,10,.82)");
      g.fillStyle = v;
      g.fillRect(0, 0, W, H);
      if (hid) {
        // Looking out through the slats.
        g.fillStyle = "#120a0c";
        const n = 8, sh = H / n;
        for (let i = 0; i <= n; i++) g.fillRect(0, i * sh - sh * 0.16, W, sh * 0.3);
        g.fillStyle = "#2a1712";
        for (let i = 0; i <= n; i++) g.fillRect(0, i * sh + sh * 0.1, W, sh * 0.05);
        g.fillStyle = "#0c0608";
        g.fillRect(0, 0, W * 0.09, H);
        g.fillRect(W * 0.91, 0, W * 0.09, H);
        g.fillRect(W / 2 - W * 0.018, 0, W * 0.036, H);
      }
      if (won) {
        g.fillStyle = `rgba(255,244,214,${Math.min(0.85, won * 1.1)})`;
        g.fillRect(0, 0, W, H);
      }
      if (h.phase === "ready" || h.clean) return;
      if (caught > 0.2) {
        g.globalAlpha = Math.min(1, (caught - 0.2) * 4);
        label(g, "Shhh.", W / 2, H * 0.84, Math.min(84, W * 0.17), "#ffffff");
        g.globalAlpha = 1;
        return;
      }
      const small = W < 600;
      /* keys */
      const kw = keys.length * 27 + 22, ky = 62;
      rr(g, W / 2 - kw / 2, ky, kw, 36, 12);
      g.fillStyle = "rgba(14,12,24,.82)";
      g.fill();
      keys.forEach((k, i) => {
        const x = W / 2 - kw / 2 + 24 + i * 27, y = ky + 18;
        g.strokeStyle = g.fillStyle = k.got ? k.c : "rgba(255,255,255,.24)";
        g.lineWidth = 3.2;
        g.beginPath();
        g.arc(x, y - 6, 4.8, 0, TAU);
        g.moveTo(x, y - 1);
        g.lineTo(x, y + 11);
        g.moveTo(x, y + 10);
        g.lineTo(x + 5, y + 10);
        g.moveTo(x, y + 5);
        g.lineTo(x + 4, y + 5);
        g.stroke();
      });
      /* a map that fills in as you explore */
      const s = Math.min(small ? 5.2 : 7.4, 170 / grid.cols), mw = grid.cols * s, mx = small ? 12 : 20, my = small ? 112 : 74;
      g.globalAlpha = 0.9;
      rr(g, mx - 6, my - 6, mw + 12, grid.rows * s + 12, 9);
      g.fillStyle = "rgba(20,16,30,.78)";
      g.fill();
      rooms.forEach((r) => {
        g.fillStyle = r.seen ? r.s.wall : "rgba(255,255,255,.09)";
        for (const [i, j] of r.cells) g.fillRect(mx + i * s, my + j * s, s + 0.4, s + 0.4);
      });
      for (const q of doors) {
        g.fillStyle = "rgba(255,255,255,.28)";
        g.fillRect(mx + q.i * s, my + q.j * s, s + 0.4, s + 0.4);
      }
      const pt = (x: number, z: number) => [mx + (x / C + grid.cols / 2) * s, my + (z / C + grid.rows / 2) * s] as const;
      const [ex, ey] = pt(exit.x - exit.nx * C, exit.z - exit.nz * C), all = got === keys.length;
      disc(g, ex, ey, all ? 4.5 + Math.sin(T * 6) * 1.2 : 3.6, all ? "#8dffb0" : "#ff7a8a");
      const wait = h.level < 4 ? 22 : 45, hint = lastKey > wait ? keys.filter((k) => !k.got).sort((a, b) => grid.far(px, pz, a.x, a.z) - grid.far(px, pz, b.x, b.z))[0] : null;
      for (const k of keys) {
        const [i, j] = grid.cell(k.x, k.z);
        if (k.got || !(rooms[roomAt[grid.id(i, j)]].seen || k === hint)) continue;
        const [x, y] = pt(k.x, k.z);
        if (k !== hint || Math.sin(T * 6) > -0.3) disc(g, x, y, 3.4, k.c);
      }
      {
        const [x, y] = pt(hid?.x ?? px, hid?.z ?? pz);
        g.save();
        g.translate(x, y);
        g.rotate(-me.yaw);
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.moveTo(0, -6);
        g.lineTo(4.4, 4.5);
        g.lineTo(-4.4, 4.5);
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
      /* noise and breath */
      const touch = h.input.touch && !h.auto, nx = touch ? W / 2 - 62 : 24, ny = touch ? H - 42 : H - 46;
      rr(g, nx - 10, ny - 20, 144, 46, 12);
      g.fillStyle = "rgba(14,12,24,.78)";
      g.fill();
      label(g, "Noise", nx, ny - 5, 14, "#ffffff", "", "left");
      for (let i = 0; i < 9; i++) {
        const on = Math.max(loud, ping) > (i + 0.5) / 9;
        rr(g, nx + 48 + i * 8.4, ny - 8 - i * 0.7, 5.6, 7 + i * 0.7, 2);
        g.fillStyle = on ? (i > 5 ? "#ff5a5a" : i > 2 ? "#ffb84a" : "#8dffb0") : "rgba(255,255,255,.16)";
        g.fill();
      }
      label(g, "Breath", nx, ny + 13, 14, tired ? "#ff8a8a" : "#ffffff", "", "left");
      rr(g, nx + 48, ny + 9, 74, 7, 3.5);
      g.fillStyle = "rgba(255,255,255,.16)";
      g.fill();
      if (breath > 0.05) {
        rr(g, nx + 48, ny + 9, 74 * breath, 7, 3.5);
        g.fillStyle = tired ? "#ff6b6b" : "#7fd0ff";
        g.fill();
      }
      if (!touch && bag > 0) label(g, `Q  drop toy ×${bag}`, nx + 150, ny + 5, 16, "#ffd98a", "rgba(14,12,24,.9)", "left");
      if (!hid) disc(g, W / 2, H / 2, 2, "rgba(255,255,255,.5)");
      const hc = me.btns[0]?.on;
      if (hc && live() && !touch && !h.auto) label(g, hid ? "E  climb out" : "E  hide inside", W / 2, H * 0.64, 22, "#ffffff");
      /* an eye that opens as she spots you */
      if (m.sees > 0.05 && !ch) {
        g.globalAlpha = 0.95;
        const y = H * 0.24, o = m.sees;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.moveTo(W / 2 - 26, y);
        g.quadraticCurveTo(W / 2, y - 26 * o, W / 2 + 26, y);
        g.quadraticCurveTo(W / 2, y + 26 * o, W / 2 - 26, y);
        g.fill();
        disc(g, W / 2, y, 8 * o, o > 0.7 ? "#ff3b4f" : "#23212e");
        g.globalAlpha = 1;
      }
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, H * 0.33, Math.min(big.length > 14 ? 38 : 54, (W / big.length) * 1.55), bigC);
        g.globalAlpha = 1;
      } else if (live() && !h.auto && h.level === 1 && t < 13) label(g, touch ? "Left thumb walks, right thumb looks. Push far to run." : t < 7 ? "WASD to walk, mouse to look" : "Shift runs, but she hears it. C tiptoes.", W / 2, H * 0.78, Math.min(21, W * 0.04), "#ffffff");
      me.draw();
    },
    poster() {
      const keep = h.level;
      h.level = 1;
      build();
      h.level = keep;
      built = "";
      outfit();
      doors.forEach((q) => (q.g.rotation.y = 0));
      // Down the hall: she has just come through the door.
      [px, pz] = [grid.mid(11, 0)[0], grid.mid(0, 6)[1] + 0.75];
      const kp = keys[0];
      kp.m.position.set(px - 2.5, 1.2, pz - 0.72);
      kp.x = px - 2.5;
      kp.z = pz - 0.72;
      keys.slice(1).forEach((k) => (k.m.visible = false));
      m.x = px - 2.35;
      m.z = pz + 0.28;
      m.yaw = Math.PI / 2 + 0.06;
      m.mood = "chase";
      m.glide = 1;
      hid = null;
      caught = won = near = bob = vx = vz = 0;
      t = 0.4;
      flick = 1;
      me.yaw = lastYaw = Math.PI / 2 + 0.02;
      me.pitch = 0.05;
      for (let i = 0; i < 30; i++) {
        body.rotation.x += (0.2 - body.rotation.x) * 0.3;
        arms.forEach((a, k) => {
          a.rotation.x += (-1.35 - a.rotation.x) * 0.3;
          a.rotation.z += ((k ? 1 : -1) * 0.1 - a.rotation.z) * 0.3;
          fore[k].rotation.x += (-0.25 - fore[k].rotation.x) * 0.3;
        });
      }
      this.draw(0);
    },

    resize(w, hh, d) {
      st.resize(w, hh, d);
      ui.resize(w, hh, d);
    },
    destroy() {
      me.destroy();
      st.destroy();
      ui.destroy();
    },
  };
}
