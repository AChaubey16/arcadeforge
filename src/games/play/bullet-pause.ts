import { Stage, THREE, bake, ball, box, cyl, mat, mesh, rock, rod, soft, tex, towerGeo } from "../kit/three";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 33, mood: "minor", chords: [0, 0, 5, 6], lead: [0, -1, -1, 3, -1, 2, -1, -1, 0, -1, 4, -1, 3, -1, 2, -1], beat: "break" };
export const LEVELS = 12;

type Gun = "pistol" | "scatter" | "rifle" | "none";
const GUNS = { pistol: { ammo: 8, cd: 0.32, foe: 1.7 }, scatter: { ammo: 4, cd: 0.7, foe: 2.3 }, rifle: { ammo: 15, cd: 0.13, foe: 2.4 } };
const SKINS: Record<string, [string, string]> = { steel: ["#3a4256", "#4ef0ff"], coral: ["#ff6b5a", "#ffffff"], mint: ["#2fd3a0", "#1c2a3a"], gold: ["#ffc21a", "#23212e"] };
/** # tall block · o pillar · b low crate · P you · D door · s scatter gun · r rifle · p pistol. Each cell is two metres. */
const MAPS: { t: number; w: string[]; m: string[] }[] = [
  { t: 0, w: ["p", "pp", "ppp"], m: ["...D...", ".......", ".b...b.", ".......", "...o...", ".......", "...P..."] },
  { t: 0, w: ["pp", "ppp", "ppk"], m: [".D.....D.", ".........", "..#...#..", "....b....", ".o.....o.", ".........", "...b.b...", "....P...."] },
  { t: 1, w: ["pp", "ps", "ppk", "ps"], m: ["....D....", ".#.....#.", "...b.b...", "D.......D", "..o...o..", ".........", ".b.....b.", "....P...."] },
  { t: 1, w: ["pp", "kk", "ppp", "sp"], m: ["D...#...D", "....#....", ".b.....b.", "....o....", "..#...#..", "D.......D", "...b.b...", ".s..P...."] },
  { t: 2, w: ["ps", "ppk", "rp", "pp"], m: ["..D.....D..", "...........", ".##.....##.", ".....b.....", "...o...o...", "D.........D", "..b..#..b..", "...........", ".....P....."] },
  { t: 2, w: ["ppp", "kkk", "rr", "pps"], m: ["D....D....D", "...........", "..o.....o..", ".....#.....", ".b..###..b.", ".....#.....", "..o.....o..", "D.........D", ".....P..r.."] },
  { t: 3, w: ["pps", "rk", "ppk", "sr"], m: ["...D...D...", ".#.......#.", "....b.b....", "..o.....o..", "D....#....D", "..o.....o..", "....b.b....", ".#.......#.", ".....P....."] },
  { t: 3, w: ["rpp", "kkk", "ssp", "rrk"], m: ["D.........D", "..###.###..", "...........", ".b...o...b.", "D.........D", ".b...o...b.", "...........", "..##...##..", "....p.P...."] },
  { t: 0, w: ["ppk", "rr", "ssk", "pppk", "rs"], m: ["D...D...D...", "............", ".#..b..b..#.", ".#........#.", "....o..o....", "D..........D", "..b..##..b..", "............", "....o..o....", ".s....P....."] },
  { t: 1, w: ["rrp", "kkkk", "sspp", "rrk", "ppps"], m: ["..D......D..", ".o........o.", "....####....", "............", "D..b....b..D", "............", ".##..oo..##.", "............", "D..b....b..D", ".....P....r."] },
  { t: 2, w: ["ppps", "rrkk", "sss", "rrpp", "kkkk"], m: ["D....DD....D", "............", ".b.#....#.b.", "...#.oo.#...", "............", "D..b....b..D", "............", "...#.oo.#...", ".b.#....#.b.", ".....P......"] },
  { t: 3, w: ["rrpp", "sskk", "rrrr", "ssppk", "rrsk", "kkkkk"], m: ["D...D..D...D", ".o........o.", "...##..##...", "...#....#...", "D....oo....D", "D....oo....D", "...#....#...", "...##..##...", ".o........o.", "..s..P...r.."] },
];
const THEMES = [
  { sky: ["#4fc0e8", "#e9fbf4"], floor: ["#e4f1ea", "#cfe5dc"], wall: "#f4fbf7", trim: "#1fb59a", block: "#ffffff", accent: "#ffd23f", tower: ["#bfe3dc", "#9fd3cb"], foe: "#ff4d5e", dark: "#a81d3a" },
  { sky: ["#ff9a6b", "#ffe9c9"], floor: ["#f7e3cf", "#ecd0b4"], wall: "#fff4e6", trim: "#e2703a", block: "#fffaf2", accent: "#2f9bff", tower: ["#f0c0a0", "#e5a585"], foe: "#6a4dff", dark: "#33209c" },
  { sky: ["#6a7cff", "#ffd9f0"], floor: ["#eae6ff", "#d6cffa"], wall: "#f7f4ff", trim: "#7b5cff", block: "#ffffff", accent: "#ff7ab8", tower: ["#c5bdf5", "#ada3ee"], foe: "#ff6a1f", dark: "#a63606" },
  { sky: ["#101a3c", "#3d5a96"], floor: ["#33426c", "#2a375c"], wall: "#43548a", trim: "#4ef0ff", block: "#5568a3", accent: "#ff4fa0", tower: ["#24335f", "#1d2a50"], foe: "#ff4070", dark: "#9c0f43" },
];
const C = 2, EYE = 1.62, MUZZLE = 1.38;

interface Block { x0: number; z0: number; x1: number; z1: number; h: number }
interface Foe { x: number; z: number; yaw: number; gun: Gun; w: number; aim: number; see: number; born: number; step: number; v: number; fig: Fig; side: number; path: number; tx: number; tz: number; burst: number; dead: boolean }
interface Shot { x: number; y: number; z: number; vx: number; vy: number; vz: number; mine: boolean; run: number; warned: boolean }
interface Drop { gun: Gun; ammo: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; m: THREE.Group; thrown: boolean; rest: boolean }
interface Chip { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: number; s: number; life: number; c: number }

function gunGeo(k: Gun, a: string, b: string) {
  // Barrel points down -z, the grip sits at the origin.
  if (k === "scatter") return bake([soft(0.1, 0.12, 0.42, 0.03, a, [0, 0.08, -0.06]), cyl(0.032, 0.032, 0.56, 12, b, [-0.034, 0.11, -0.5], [Math.PI / 2, 0, 0]), cyl(0.032, 0.032, 0.56, 12, b, [0.034, 0.11, -0.5], [Math.PI / 2, 0, 0]), soft(0.11, 0.08, 0.22, 0.03, a, [0, 0.04, -0.46]), soft(0.07, 0.22, 0.1, 0.03, a, [0, -0.06, 0.05], [0.3, 0, 0]), soft(0.08, 0.12, 0.26, 0.03, a, [0, 0.03, 0.24], [0.16, 0, 0])]);
  if (k === "rifle") return bake([soft(0.09, 0.14, 0.52, 0.03, a, [0, 0.09, -0.12]), cyl(0.026, 0.026, 0.42, 12, b, [0, 0.11, -0.56], [Math.PI / 2, 0, 0]), soft(0.075, 0.1, 0.24, 0.02, b, [0, 0.1, -0.44]), soft(0.06, 0.24, 0.1, 0.02, b, [0, -0.06, -0.2], [-0.2, 0, 0]), soft(0.07, 0.2, 0.09, 0.03, a, [0, -0.06, 0.06], [0.3, 0, 0]), soft(0.06, 0.12, 0.24, 0.02, a, [0, 0.06, 0.26]), box(0.03, 0.05, 0.2, b, [0, 0.19, -0.1])]);
  return bake([soft(0.085, 0.1, 0.4, 0.025, a, [0, 0.11, -0.13]), soft(0.09, 0.045, 0.3, 0.015, b, [0, 0.055, -0.12]), cyl(0.024, 0.024, 0.06, 12, "#10131c", [0, 0.115, -0.34], [Math.PI / 2, 0, 0]), soft(0.075, 0.22, 0.11, 0.03, a, [0, -0.04, 0.04], [0.22, 0, 0]), box(0.02, 0.025, 0.03, b, [0, 0.17, -0.3]), box(0.05, 0.025, 0.03, b, [0, 0.17, 0.04])]);
}

/** A faceted glass figure, jointed so it can run, aim and fall to pieces. */
class Fig {
  root = new THREE.Group();
  hips = new THREE.Group();
  chest = new THREE.Group();
  head: THREE.Mesh;
  arms: THREE.Group[] = [];
  fore: THREE.Group[] = [];
  legs: THREE.Group[] = [];
  shins: THREE.Group[] = [];
  hold = new THREE.Group();
  constructor(m: THREE.Material) {
    const cap = (r0: number, r1: number, l: number, seg = 6) => {
      const g = new THREE.CylinderGeometry(r1, r0, l, seg, 1);
      g.translate(0, -l / 2, 0);
      return g;
    }, add = (p: THREE.Object3D, g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
      const q = mesh(g, m, true, false);
      q.position.set(x, y, z);
      p.add(q);
      return q;
    }, grp = (p: THREE.Object3D, x: number, y: number, z = 0) => {
      const q = new THREE.Group();
      q.position.set(x, y, z);
      p.add(q);
      return q;
    };
    this.root.add(this.hips);
    this.hips.position.y = 0.94;
    this.chest.position.y = 0.06;
    this.hips.add(this.chest);
    const pelvis = new THREE.CylinderGeometry(0.17, 0.13, 0.22, 7);
    pelvis.scale(1.1, 1, 0.8);
    add(this.hips, pelvis);
    const torso = new THREE.CylinderGeometry(0.27, 0.15, 0.5, 7);
    torso.scale(1.08, 1, 0.68);
    add(this.chest, torso, 0, 0.3);
    const sh = new THREE.CylinderGeometry(0.1, 0.27, 0.12, 7);
    sh.scale(1.08, 1, 0.68);
    add(this.chest, sh, 0, 0.6);
    add(this.chest, new THREE.CylinderGeometry(0.065, 0.075, 0.12, 6), 0, 0.69);
    const hg = new THREE.IcosahedronGeometry(0.17, 1);
    hg.scale(0.88, 1.16, 1);
    this.head = add(this.chest, hg, 0, 0.88, -0.01);
    for (const s of [-1, 1]) {
      const a = grp(this.chest, s * 0.31, 0.57);
      add(a, new THREE.IcosahedronGeometry(0.095, 0));
      add(a, cap(0.05, 0.075, 0.3));
      const f = grp(a, 0, -0.3);
      add(f, cap(0.036, 0.055, 0.27));
      add(f, new THREE.IcosahedronGeometry(0.062, 0), 0, -0.3);
      this.arms.push(a);
      this.fore.push(f);
      const l = grp(this.hips, s * 0.12, -0.06);
      add(l, cap(0.07, 0.11, 0.42));
      const k = grp(l, 0, -0.42);
      add(k, cap(0.045, 0.075, 0.4));
      const ft = new THREE.BoxGeometry(0.11, 0.08, 0.27);
      add(k, ft, 0, -0.41, -0.06);
      this.legs.push(l);
      this.shins.push(k);
    }
    this.fore[1].add(this.hold);
    this.hold.position.set(0, -0.32, 0);
    this.hold.rotation.x = -Math.PI / 2;
  }
  pose(step: number, run: number, aim: number, melee = false) {
    const s = Math.sin(step), c = Math.cos(step);
    this.legs[0].rotation.x = s * 0.85 * run;
    this.legs[1].rotation.x = -s * 0.85 * run;
    this.shins[0].rotation.x = -Math.max(0, c) * 1.1 * run - 0.05;
    this.shins[1].rotation.x = -Math.max(0, -c) * 1.1 * run - 0.05;
    this.hips.position.y = 0.94 + Math.abs(s) * 0.05 * run - 0.03;
    this.chest.rotation.set(-0.12 * run, -0.32 * aim + s * 0.1 * run, 0);
    this.head.rotation.y = 0.32 * aim;
    this.arms[1].rotation.set(lerp(-s * 0.7 * run + 0.25, 1.5, aim), lerp(0, 0.28, aim), 0);
    this.fore[1].rotation.x = lerp(0.9, 0.06, aim);
    this.arms[0].rotation.set(lerp(s * 0.7 * run + 0.15, 1.36, aim), lerp(0, -0.72, aim), 0);
    this.fore[0].rotation.x = lerp(0.8, 0.5, aim);
    if (melee) {
      this.arms[1].rotation.set(lerp(0.4, 2.6, aim), 0, 0.2);
      this.fore[1].rotation.x = 0.5;
    }
  }
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#4fc0e8", "#e9fbf4"], fog: [40, 150], fov: 68, sun: { dir: [-9, 17, 7], area: 20, power: 2.2 }, ambient: { sky: "#ffffff", ground: "#b9c4d8", power: 1.9 } });
  const ui = new Overlay(h), S = st.scene, cam = st.cam;
  S.add(cam);
  cam.near = 0.05;
  cam.rotation.order = "YXZ";
  let theme = THEMES[0], scene = new THREE.Group(), blocks: Block[] = [], doors: { x: number; z: number; nx: number; nz: number; glow: THREE.Mesh; pulse: number }[] = [], cells: string[] = [], W = 1, D = 1;
  let foes: Foe[] = [], shots: Shot[] = [], drops: Drop[] = [], chips: Chip[] = [], queue: { gun: Gun; t: number }[] = [], waves: string[] = [], wave = 0, total = 0, kills = 0;
  let px = 0, pz = 0, vx = 0, vz = 0, yaw = 0, pitch = 0, gun: Gun = "pistol", ammo = 8, cd = 0, ts = 0.05, kick = 0, act = 0, world = 0, real = 0, lives = 2, hurt = 0, safe = 0, dead = 0, done = 0, over = false, big = "", bigT = 0, bigC = "#fff", bob = 0, swing = 0, hits = 0, combo = 0, comboT = 0, locked = false, mx = 0, my = 0, builtFor = "", wasMoving = 0;
  const live = () => h.phase === "play";
  const foeMat = new THREE.MeshStandardMaterial({ color: "#ff4d5e", roughness: 0.22, metalness: 0.12, flatShading: true, emissive: "#ff2038", emissiveIntensity: 0.28 }), chipMat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.1, flatShading: true });
  const chipM = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.13, 0), chipMat, 320), coreM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1a1626" }), 90);
  const trailG = new THREE.CylinderGeometry(0.004, 0.045, 1, 7, 1, true);
  trailG.rotateX(-Math.PI / 2);
  trailG.translate(0, 0, 0.5);
  const trail = (c: string) => new THREE.InstancedMesh(trailG, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), 90), trailFoe = trail("#ff3b4f"), trailMine = trail("#12b5e5");
  const white = new THREE.Color();
  chipM.setColorAt(0, white);
  for (const m of [chipM, coreM, trailFoe, trailMine]) {
    m.frustumCulled = false;
    m.count = 0;
    S.add(m);
  }
  chipM.castShadow = true;
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), e3 = new THREE.Euler();

  /* what you hold */
  const view = new THREE.Group(), viewGun = new THREE.Group(), flash = mesh(bake([0, 1, 2, 3].map((i) => box(0.3 - i * 0.03, 0.035, 0.035, i % 2 ? "#fff6c2" : "#ffd23f", [0, 0, 0], [0, 0, (i / 4) * Math.PI]))), mat.glow, false, false);
  cam.add(view);
  view.add(viewGun);
  const hands: THREE.Mesh[] = [];
  let heldKey = "";
  const gunCache = new Map<string, THREE.BufferGeometry>();
  const gunMesh = (k: Gun, a: string, b: string) => {
    const key = k + a + b;
    if (!gunCache.has(key)) gunCache.set(key, gunGeo(k, a, b));
    return mesh(gunCache.get(key)!, mat.gloss, true, false);
  };
  for (const s of [-1, 1]) {
    const m = mesh(bake([ball(0.06, "#e9eef8", [0, 0, 0], [1, 0.9, 1.15]), rod([0, -0.01, 0.04], [s * 0.05, -0.13, 0.42], 0.044, "#cdd6e8", 10), cyl(0.052, 0.052, 0.05, 14, "#ff6b7a", [s * 0.012, -0.045, 0.12], [1.2, 0, 0])]), mat.solid, false, false);
    hands.push(m);
    view.add(m);
  }
  view.add(flash);
  function hold() {
    const key = gun + h.skin;
    if (key === heldKey) return;
    heldKey = key;
    viewGun.clear();
    const [a, b] = SKINS[h.skin] ?? SKINS.steel;
    if (gun !== "none") {
      const m = gunMesh(gun, a, b);
      m.castShadow = false;
      viewGun.add(m);
    }
  }

  /* arena */
  const cell = (x: number, z: number) => [Math.floor((x + W / 2) / C), Math.floor((z + D / 2) / C)];
  const mid = (i: number, j: number): [number, number] => [(i + 0.5) * C - W / 2, (j + 0.5) * C - D / 2];
  const solid = (i: number, j: number) => {
    const c = cells[j]?.[i];
    return c === undefined || c === "#" || c === "o" || c === "b";
  };
  function build(open = false) {
    S.remove(scene);
    scene = new THREE.Group();
    S.add(scene);
    const L = MAPS[(h.level - 1) % MAPS.length];
    theme = THEMES[L.t];
    st.setSky(theme.sky[0], theme.sky[1]);
    foeMat.color.set(theme.foe);
    foeMat.emissive.set(theme.foe);
    cells = open ? L.m.map((q) => q.replace(/o/g, ".")) : L.m;
    W = cells[0].length * C;
    D = cells.length * C;
    blocks = [];
    doors = [];
    drops.forEach((d) => S.remove(d.m));
    drops = [];
    const G: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], H = 3.3, r = seeded(h.level * 7 + 2);
    const ft = tex(256, 256, (g) => {
      g.fillStyle = theme.floor[0];
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = theme.floor[1];
      g.fillRect(0, 0, 128, 128);
      g.fillRect(128, 128, 128, 128);
      g.strokeStyle = "rgba(20,30,60,.1)";
      g.lineWidth = 3;
      g.strokeRect(0, 0, 128, 128);
      g.strokeRect(128, 128, 128, 128);
      g.strokeRect(0, 0, 256, 256);
    });
    ft.repeat.set(W / 4, D / 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.55 }));
    floor.receiveShadow = true;
    scene.add(floor);
    const isDoor = (i: number, j: number) => cells[j]?.[i] === "D";
    // Perimeter, one panel per cell, with an opening wherever a door sits against it.
    const panel = (x: number, z: number, along: boolean, door: boolean, nx: number, nz: number) => {
      const a = along ? C : 0.3, b = along ? 0.3 : C;
      if (!door) {
        G.push(box(a, H, b, theme.wall, [x - nx * 0.15, H / 2, z - nz * 0.15]), box(along ? C - 0.3 : 0.06, 1.7, along ? 0.06 : C - 0.3, theme.floor[1], [x + nx * 0.02, 1.75, z + nz * 0.02]));
      } else {
        for (const s of [-1, 1]) G.push(box(along ? 0.25 : 0.42, H, along ? 0.42 : 0.25, theme.trim, [x + (along ? s * 0.88 : -nx * 0.1), H / 2, z + (along ? -nz * 0.1 : s * 0.88)]));
        G.push(box(along ? C : 0.42, 0.7, along ? 0.42 : C, theme.trim, [x - nx * 0.1, H - 0.35, z - nz * 0.1]), box(along ? C : 0.1, H, along ? 0.1 : C, "#14182b", [x - nx * 0.75, H / 2, z - nz * 0.75]), box(along ? C : 0.9, 0.04, along ? 0.9 : C, "#14182b", [x - nx * 0.45, 0.01, z - nz * 0.45]));
        const gm = mesh(box(along ? 1.5 : 0.04, 0.09, along ? 0.04 : 1.5, theme.foe, [0, 0, 0]), new THREE.MeshBasicMaterial({ vertexColors: true }), false, false);
        gm.position.set(x + nx * 0.13, H - 0.36, z + nz * 0.13);
        scene.add(gm);
        doors.push({ x: x + nx * 0.2, z: z + nz * 0.2, nx, nz, glow: gm, pulse: 0 });
      }
      G.push(box(along ? C : 0.44, 0.22, along ? 0.44 : C, theme.trim, [x - nx * 0.15, H + 0.08, z - nz * 0.15]), box(along ? C : 0.38, 0.2, along ? 0.38 : C, theme.trim, [x - nx * 0.15, door ? -0.12 : 0.1, z - nz * 0.15]));
    };
    const nI = cells[0].length, nJ = cells.length;
    for (let i = 0; i < nI; i++) {
      const [x] = mid(i, 0);
      panel(x, -D / 2, true, isDoor(i, 0), 0, 1);
      panel(x, D / 2, true, false, 0, -1);
    }
    for (let j = 0; j < nJ; j++) {
      const [, z] = mid(0, j);
      panel(-W / 2, z, false, isDoor(0, j) && j > 0, 1, 0);
      panel(W / 2, z, false, isDoor(nI - 1, j) && j > 0, -1, 0);
    }
    cells.forEach((row, j) => [...row].forEach((c, i) => {
      const [x, z] = mid(i, j), put = (hw: number, hh: number) => blocks.push({ x0: x - hw, x1: x + hw, z0: z - hw, z1: z + hw, h: hh });
      if (c === "#") {
        // Neighbouring blocks join into one wall.
        const ex = cells[j][i + 1] === "#" ? 0.2 : 0, ez = cells[j + 1]?.[i] === "#" ? 0.2 : 0;
        G.push(box(1.8 + ex, 2.7, 1.8 + ez, theme.block, [x + ex / 2, 1.35, z + ez / 2]), box(1.9 + ex, 0.16, 1.9 + ez, theme.trim, [x + ex / 2, 2.72, z + ez / 2]), box(1.88 + ex, 0.2, 1.88 + ez, theme.trim, [x + ex / 2, 0.1, z + ez / 2]));
        blocks.push({ x0: x - 0.9, x1: x + 0.9 + ex, z0: z - 0.9, z1: z + 0.9 + ez, h: 2.8 });
        if (!ex && !ez && r() < 0.8) G.push(ball(0.42, "#4fb56a", [x, 3.05, z], [1.3, 0.8, 1.3], 10), ball(0.3, "#6acb7c", [x + 0.4, 3.02, z + 0.3], undefined, 9));
      } else if (c === "o") {
        G.push(cyl(0.52, 0.52, 3.1, 24, theme.block, [x, 1.55, z]), cyl(0.68, 0.68, 0.22, 24, theme.trim, [x, 0.11, z]), cyl(0.68, 0.6, 0.26, 24, theme.trim, [x, 3.1, z]), cyl(0.54, 0.54, 0.14, 24, theme.accent, [x, 2.45, z]));
        put(0.52, 3.2);
      } else if (c === "b") {
        const k = r();
        if (k < 0.4) G.push(soft(1.5, 0.95, 1.5, 0.06, theme.accent, [x, 0.48, z]), box(1.53, 0.12, 1.53, theme.block, [x, 0.72, z]), box(1.53, 0.12, 1.53, theme.block, [x, 0.24, z]));
        else if (k < 0.75) G.push(soft(1.6, 0.7, 1.6, 0.08, theme.block, [x, 0.35, z]), box(1.36, 0.06, 1.36, "#6b4a35", [x, 0.7, z]), ...Array.from({ length: 7 }, (_, q) => ball(0.24 + r() * 0.1, q % 2 ? "#4fb56a" : "#6acb7c", [x + Math.cos(q) * 0.42, 0.86, z + Math.sin(q * 1.9) * 0.42], undefined, 9)));
        else G.push(soft(1.7, 0.16, 1.1, 0.05, theme.trim, [x, 0.9, z]), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(0.12, 0.84, 0.12, theme.trim, [x + a * 0.7, 0.42, z + b * 0.4]))), soft(1.5, 0.5, 0.08, 0.02, theme.block, [x, 0.55, z]), rock(0.16, theme.accent, [x + 0.3, 1.08, z]));
        put(0.78, 1);
      } else if (c === "P") {
        px = x;
        pz = z;
      } else if (c === "s" || c === "r" || c === "p") drop(c === "s" ? "scatter" : c === "r" ? "rifle" : "pistol", x, 0.7, z, 0, 0, 0, undefined, true);
    }));
    // The city beyond the walls.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + r() * 0.15, d = 34 + r() * 26, hh = 9 + r() * 20, g = towerGeo(6 + r() * 4, hh, 6 + r() * 4, theme.tower[i % 2], L.t === 3 ? "#ffd98a" : "#ffffff", theme.tower[(i + 1) % 2], i);
      g.rotateY(-a);
      g.translate(Math.cos(a) * d, -9, Math.sin(a) * d);
      glow.push(g);
    }
    scene.add(mesh(bake(G), mat.solid, true, true), mesh(bake(glow), mat.solid, false, false));
  }
  const tn = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, pad = 0) => {
    // First hit along a segment, 0..1, or 2 for a clear line.
    let best = 2;
    const dx = x1 - x0, dz = z1 - z0;
    for (const b of blocks) {
      let a = 0, c = 1;
      for (const [o, d, lo, hi] of [[x0, dx, b.x0 - pad, b.x1 + pad], [z0, dz, b.z0 - pad, b.z1 + pad]]) {
        if (Math.abs(d) < 1e-6) {
          if (o < lo || o > hi) a = 9;
        } else {
          const p = (lo - o) / d, q = (hi - o) / d;
          a = Math.max(a, Math.min(p, q));
          c = Math.min(c, Math.max(p, q));
        }
      }
      if (a <= c && a < best && lerp(y0, y1, a) < b.h) best = a;
    }
    return best;
  };
  const sees = (x0: number, z0: number, x1: number, z1: number) => tn(x0, z0, x1, z1, MUZZLE, MUZZLE, 0.05) > 1;
  /** Next cell centre on the way from one place to another. */
  function route(x0: number, z0: number, x1: number, z1: number): [number, number] {
    const [ai, aj] = cell(x0, z0), [bi, bj] = cell(x1, z1), nI = cells[0].length, nJ = cells.length, id = (i: number, j: number) => j * nI + i, dist = new Int16Array(nI * nJ).fill(-1), q: [number, number][] = [[bi, bj]];
    if (solid(bi, bj) && !q.length) return [x1, z1];
    if (bi < 0 || bj < 0 || bi >= nI || bj >= nJ) return [x1, z1];
    dist[id(bi, bj)] = 0;
    for (let k = 0; k < q.length; k++) {
      const [i, j] = q[k];
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = i + a, v = j + b;
        if (solid(u, v) || dist[id(u, v)] >= 0) continue;
        dist[id(u, v)] = dist[id(i, j)] + 1;
        q.push([u, v]);
      }
    }
    let best: [number, number] = [x1, z1], bd = 9999;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
      const u = ai + a, v = aj + b;
      if ((!a && !b) || solid(u, v) || dist[id(u, v)] < 0 || (a && b && (solid(ai + a, aj) || solid(ai, aj + b)))) continue;
      const d = dist[id(u, v)] + (a && b ? 0.4 : 0);
      if (d < bd) {
        bd = d;
        best = mid(u, v);
      }
    }
    return best;
  }
  function push(x: number, z: number, r: number): [number, number] {
    for (const b of blocks) {
      const cx = clamp(x, b.x0, b.x1), cz = clamp(z, b.z0, b.z1), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-5) {
        x = cx + (dx / d) * r;
        z = cz + (dz / d) * r;
      } else {
        const o = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], k = o.indexOf(Math.min(...o));
        if (k === 0) x = b.x0 - r;
        else if (k === 1) x = b.x1 + r;
        else if (k === 2) z = b.z0 - r;
        else z = b.z1 + r;
      }
    }
    return [clamp(x, -W / 2 + r, W / 2 - r), clamp(z, -D / 2 + r, D / 2 - r)];
  }

  function shout(s: string, c = "#ffffff", d = 0.9) {
    big = s;
    bigC = c;
    bigT = d;
  }
  function drop(g: Gun, x: number, y: number, z: number, vx1: number, vy1: number, vz1: number, n?: number, rest = false, thrown = false) {
    if (g === "none") return;
    const m = new THREE.Group(), [a, b] = thrown ? SKINS[h.skin] ?? SKINS.steel : ["#2b3350", theme.accent], q = gunMesh(g, a, b);
    q.scale.setScalar(1.5);
    m.add(q);
    S.add(m);
    drops.push({ gun: g, ammo: n ?? GUNS[g].ammo, x, y, z, vx: vx1, vy: vy1, vz: vz1, spin: rand(0, 6), m, thrown, rest });
  }
  function chip(x: number, y: number, z: number, vx1: number, vy1: number, vz1: number, s: number, c = 0) {
    if (chips.length >= 320) chips.shift();
    chips.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(vx1, vy1, vz1), r: new THREE.Euler(rand(0, 6), rand(0, 6), 0), w: rand(-7, 7), s, life: rand(2.2, 3.6), c });
  }
  function spawn(g: Gun) {
    // Come in away from the player where possible.
    const ds = doors.slice().sort((a, b) => Math.hypot(b.x - px, b.z - pz) - Math.hypot(a.x - px, a.z - pz)), free = ds.filter((d) => !foes.some((f) => Math.hypot(f.x - d.x, f.z - d.z) < 1.4)), dr = pick((free.length ? free : ds).slice(0, Math.max(1, Math.ceil(ds.length * 0.65))));
    const fig = new Fig(foeMat);
    if (g !== "none") {
      const m = gunMesh(g, "#1c2030", theme.dark);
      m.scale.setScalar(1.15);
      fig.hold.add(m);
    }
    S.add(fig.root);
    dr.pulse = 1;
    foes.push({ x: dr.x - dr.nx * 0.7, z: dr.z - dr.nz * 0.7, yaw: Math.atan2(-dr.nx, -dr.nz), gun: g, w: rand(0.6, 1.1), aim: 0, see: 0, born: 0, step: rand(0, 6), v: g === "none" ? 4.3 : rand(2.3, 2.9), fig, side: pick([-1, 1]), path: 0, tx: dr.x + dr.nx * 1.1, tz: dr.z + dr.nz * 1.1, burst: 0, dead: false });
  }
  function fire(x: number, y: number, z: number, d: THREE.Vector3, v: number, mine: boolean) {
    if (shots.length < 88) shots.push({ x, y, z, vx: d.x * v, vy: d.y * v, vz: d.z * v, mine, run: 0, warned: false });
  }
  function kill(f: Foe, d: { x: number; y: number; z: number }) {
    if (f.dead) return;
    f.dead = true;
    kills++;
    combo = comboT > 0 ? combo + 1 : 1;
    comboT = 1.6;
    f.fig.root.updateMatrixWorld(true);
    const n = chips.length > 200 ? 3 : 6;
    f.fig.root.traverse((o) => {
      const q = o as THREE.Mesh;
      if (!q.isMesh || q.material !== foeMat) return;
      q.geometry.computeBoundingBox();
      const b = q.geometry.boundingBox!;
      for (let i = 0; i < n; i++) {
        v3.set(rand(b.min.x, b.max.x), rand(b.min.y, b.max.y), rand(b.min.z, b.max.z));
        q.localToWorld(v3);
        const s = rand(0.35, 1.25);
        chip(v3.x, v3.y, v3.z, d.x * rand(0.8, 3.6) + rand(-1.4, 1.4), d.y * 2 + rand(-0.4, 3.4), d.z * rand(0.8, 3.6) + rand(-1.4, 1.4), s, Math.random() < 0.25 ? 1 : 0);
      }
    });
    st.bits.burst(f.x, 1.3, f.z, [theme.foe, "#ffffff"], 10, 5, 0.08, 0.7, 7);
    if (f.gun !== "none") {
      // Their gun spins out towards you.
      const dx = px - f.x, dz = pz - f.z, L = Math.hypot(dx, dz) || 1, k = Math.min(L * 0.55, 4);
      drop(f.gun, f.x, 1.4, f.z, (dx / L) * k, 4.2, (dz / L) * k, Math.max(3, Math.round(GUNS[f.gun].ammo * 0.75)));
    }
    S.remove(f.fig.root);
    if (live()) {
      h.sound.pop(2);
      h.sound.noise(0.35, { f: 5200, to: 1800, type: "highpass", vol: 0.16 });
      h.sound.tone(rand(1300, 1700), 0.25, { type: "triangle", vol: 0.08, to: 700 });
    }
    if (kills < total) shout(combo > 2 ? `${combo} in a row!` : combo > 1 ? "Double!" : pick(["Smash!", "Clean!", "Crack!", "Nice!"]), "#ffffff", 0.6);
  }
  function wound(b: Shot | null) {
    if (safe > 0 || dead || done) return;
    hits++;
    lives--;
    hurt = 1;
    st.shake = 0.12;
    for (let i = 0; i < 12; i++) chip(px + rand(-0.5, 0.5) + Math.sin(yaw) * -0.8, EYE + rand(-0.4, 0.4), pz - Math.cos(yaw) * 0.8 + rand(-0.5, 0.5), rand(-2, 2), rand(0, 3), rand(-2, 2), 0.4, 2);
    if (live()) {
      h.sound.thud(1.3);
      h.sound.noise(0.4, { f: 4000, to: 900, type: "highpass", vol: 0.2 });
    }
    if (b) shots = shots.filter((q) => q !== b);
    if (lives > 0) {
      safe = 1.4;
      shots = shots.filter((q) => q.mine);
      shout("Shield gone!", "#ffd23f", 1.1);
    } else {
      dead = 0.0001;
      shout("Shattered!", "#ff8a9a", 1.4);
    }
  }
  /** Point the shot goes: through the crosshair, with a little help if it is nearly on someone. */
  function sight(sx: number, sy: number, help: number) {
    dir.set(sx, sy, 0.5).unproject(cam).sub(cam.position).normalize();
    let best = Math.cos(help), hit: Foe | null = null;
    for (const f of foes) {
      if (f.born < 0.25) continue;
      const d = Math.hypot(f.x - px, f.z - pz);
      v3.set(f.x - px, clamp(EYE + dir.y * d, 0.5, 1.75) - EYE, f.z - pz).normalize();
      const c = v3.dot(dir);
      if (c > best && tn(px, pz, f.x, f.z, EYE, 1.3) > 1) {
        best = c;
        hit = f;
      }
    }
    if (hit) dir.set(hit.x - px, clamp(EYE + dir.y * Math.hypot(hit.x - px, hit.z - pz), 0.6, 1.7) - EYE, hit.z - pz).normalize();
  }
  function trigger(sx: number, sy: number, help: number) {
    if (cd > 0 || dead || done) return;
    act = 0.16;
    cam.updateMatrixWorld();
    if (gun === "none") {
      // Bare hands: a punch reaches a step or so.
      swing = 1;
      cd = 0.38;
      const f = foes.filter((q) => q.born > 0.2).map((q) => ({ q, d: Math.hypot(q.x - px, q.z - pz) })).sort((a, b) => a.d - b.d)[0];
      if (live()) h.sound.whoosh();
      if (f && f.d < 2.5 && (-Math.sin(yaw) * (f.q.x - px) - Math.cos(yaw) * (f.q.z - pz)) / f.d > 0.5) kill(f.q, { x: -Math.sin(yaw), y: 0.2, z: -Math.cos(yaw) });
      return;
    }
    sight(sx, sy, help);
    if (ammo <= 0) {
      // Empty? Throw it.
      drop(gun, px + dir.x * 0.5, EYE - 0.1, pz + dir.z * 0.5, dir.x * 17, dir.y * 17 + 1.2, dir.z * 17, 0, false, true);
      gun = "none";
      bigT = 0;
      cd = 0.3;
      swing = 1;
      if (live()) h.sound.whoosh();
      return;
    }
    const G = GUNS[gun];
    ammo--;
    cd = G.cd;
    kick = gun === "scatter" ? 1.6 : 1;
    const d0 = dir.clone();
    for (let i = 0; i < (gun === "scatter" ? 7 : 1); i++) {
      const s = gun === "scatter" ? 0.075 : gun === "rifle" ? 0.012 : 0;
      dir.set(d0.x + rand(-s, s), d0.y + rand(-s, s) * 0.6, d0.z + rand(-s, s)).normalize();
      fire(px + dir.x * 0.5, EYE - 0.04 + dir.y * 0.5, pz + dir.z * 0.5, dir, 34, true);
    }
    if (live()) {
      h.sound.noise(0.16, { f: gun === "scatter" ? 900 : 1700, to: 300, type: "lowpass", vol: gun === "scatter" ? 0.5 : 0.34 });
      h.sound.tone(gun === "scatter" ? 90 : 170, 0.12, { type: "square", vol: 0.12, to: 45 });
    }
    if (!ammo) shout("Empty! Click to throw it", "#ffd23f", 1);
  }
  const onMove = (e: MouseEvent) => {
    if (document.pointerLockElement !== h.el) return;
    mx += e.movementX;
    my += e.movementY;
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !live() || h.auto || document.pointerLockElement === h.el) return;
    // A locked mouse feels best. Where the browser says no, the crosshair follows the cursor.
    try {
      (h.el.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {});
    } catch {}
  };
  const free = () => {
    if (document.pointerLockElement === h.el) document.exitPointerLock();
  };
  h.el.addEventListener("pointermove", onMove);
  h.el.addEventListener("pointerdown", onDown);

  /* thumbs: left half walks, right half looks, a quick tap or the button fires */
  let stick: { id: number; x: number; y: number } | null = null, lookF: { id: number; x: number; y: number; t: number; d: number } | null = null, fireF = -1;
  const knob = () => ({ x: ui.w - 62, y: ui.h - 78, r: 40 });
  function thumbs(dt: number) {
    const o = { x: 0, y: 0, fire: false }, F = h.input.fingers, k = knob();
    if (stick && !F.has(stick.id)) stick = null;
    if (lookF && !F.has(lookF.id)) {
      if (lookF.t < 0.22 && lookF.d < 12) o.fire = true;
      lookF = null;
    }
    if (fireF >= 0 && !F.has(fireF)) fireF = -1;
    F.forEach((f, id) => {
      if (stick?.id === id || lookF?.id === id || fireF === id) return;
      if (Math.hypot(f.x - k.x, f.y - k.y) < k.r + 12) fireF = id;
      else if (f.x < ui.w * 0.45 && !stick) stick = { id, x: f.x, y: f.y };
      else if (!lookF) lookF = { id, x: f.x, y: f.y, t: 0, d: 0 };
    });
    if (stick) {
      const f = F.get(stick.id)!, dx = f.x - stick.x, dy = f.y - stick.y, d = Math.hypot(dx, dy);
      if (d > 7) {
        o.x = (dx / d) * Math.min(1, d / 44);
        o.y = (dy / d) * Math.min(1, d / 44);
      }
    }
    if (lookF) {
      const f = F.get(lookF.id)!;
      yaw -= (f.x - lookF.x) * 0.0062;
      pitch = clamp(pitch - (f.y - lookF.y) * 0.0045, -0.7, 0.6);
      lookF.d += Math.hypot(f.x - lookF.x, f.y - lookF.y);
      lookF.x = f.x;
      lookF.y = f.y;
      lookF.t += dt;
    }
    if (fireF >= 0) o.fire = true;
    return o;
  }
  /** The demo player: face the nearest threat, sidestep bullets, shoot. */
  let botGo = 0;
  function robot(dt: number) {
    const o = { x: 0, y: 0, fire: false };
    let f: Foe | null = null, bs = 1e9;
    for (const q of foes) {
      const s = Math.hypot(q.x - px, q.z - pz) + (sees(px, pz, q.x, q.z) ? 0 : 25) + (q.gun === "none" ? -4 : 0);
      if (s < bs) {
        bs = s;
        f = q;
      }
    }
    let gx = 0, gz = 0;
    for (const b of shots) {
      if (b.mine) continue;
      const rx = px - b.x, rz = pz - b.z, v = Math.hypot(b.vx, b.vz), k = (rx * b.vx + rz * b.vz) / v;
      if (k < 0 || k > 9) continue;
      const nx = -b.vz / v, nz = b.vx / v, off = rx * nx + rz * nz;
      if (Math.abs(off) < 0.95) {
        const s = off >= 0 ? 1 : -1, w = 5 / (k + 1);
        gx += nx * s * w;
        gz += nz * s * w;
      }
    }
    const dodge = Math.hypot(gx, gz) > 0.4;
    let turn = 0;
    if (f) {
      const lead = Math.hypot(f.x - px, f.z - pz);
      turn = Math.atan2(-(f.x - px), -(f.z - pz)) - yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      yaw += clamp(turn * ease(9, dt), -4 * dt, 4 * dt);
      pitch += (-0.02 - 0.1 / lead - pitch) * ease(6, dt);
      const clear = sees(px, pz, f.x, f.z) && f.born > 0.4;
      if (clear && Math.abs(turn) < 0.05 && (gun !== "none" || lead < 2.2) && (gun !== "scatter" || lead < 9)) o.fire = Math.random() < 0.2;
      if (!dodge) {
        const need = gun === "none" ? drops.filter((d) => d.ammo > 0).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0] : null;
        if (need) {
          const [a, b] = sees(px, pz, need.x, need.z) ? [need.x, need.z] : route(px, pz, need.x, need.z);
          gx = a - px;
          gz = b - pz;
        } else if (!clear) {
          const [a, b] = route(px, pz, f.x, f.z);
          gx = a - px;
          gz = b - pz;
        } else {
          botGo += dt;
          const s = Math.sin(botGo * 0.9) > 0 ? 1 : -1, back = lead < 5 ? 1 : lead > 11 ? -0.7 : 0;
          gx = Math.cos(yaw) * s + Math.sin(yaw) * back;
          gz = -Math.sin(yaw) * s + Math.cos(yaw) * back;
        }
      }
    } else {
      gx = -px;
      gz = -pz;
      if (Math.hypot(gx, gz) < 2) gx = gz = 0;
      yaw += dt * 0.4;
    }
    const L = Math.hypot(gx, gz);
    if (L > 0.1) {
      gx /= L;
      gz /= L;
      o.x = gx * Math.cos(yaw) - gz * Math.sin(yaw);
      o.y = gx * Math.sin(yaw) + gz * Math.cos(yaw);
      if (!dodge && f && !o.fire) {
        o.x *= 0.75;
        o.y *= 0.75;
      }
    }
    return o;
  }
  const near2 = (x: number, y: number, z: number, dx: number, dy: number, dz: number, f: { x: number; z: number }, r: number, top: number) => {
    // Closest pass of a short step to an upright body.
    const l = dx * dx + dz * dz, k = l ? clamp(((f.x - x) * dx + (f.z - z) * dz) / l, 0, 1) : 0, cy = y + dy * k;
    return Math.hypot(x + dx * k - f.x, z + dz * k - f.z) < r && cy > 0 && cy < top;
  };

  function clearAll() {
    foes.forEach((f) => S.remove(f.fig.root));
    foes = [];
    shots = [];
    chips = [];
    queue = [];
  }
  return {
    reset() {
      clearAll();
      const key = `${h.level}`;
      if (key !== builtFor || drops.length) build();
      else cells.forEach((row, j) => [...row].forEach((c, i) => c === "P" && ([px, pz] = mid(i, j))));
      builtFor = drops.length ? "" : key;
      const L = MAPS[(h.level - 1) % MAPS.length];
      waves = L.w;
      total = waves.join("").length;
      wave = kills = hits = combo = 0;
      vx = vz = yaw = pitch = cd = kick = hurt = dead = done = world = real = swing = act = comboT = safe = mx = my = 0;
      ts = 0.3;
      lives = 2;
      over = false;
      gun = "pistol";
      ammo = GUNS.pistol.ammo;
      stick = lookF = null;
      fireF = -1;
      wasMoving = 0;
      bigT = 0;
      if (h.phase === "play" && h.level === 1) shout("Time moves when you move", "#ffffff", 2.6);
      [px, pz] = push(px, pz, 0.45);
    },
    revive() {
      lives = 2;
      dead = 0;
      over = false;
      safe = 2.5;
      hurt = 0;
      shots = shots.filter((q) => q.mine);
      for (const f of foes) f.w = Math.max(f.w, 1.2);
      if (gun === "none") {
        gun = "pistol";
        ammo = GUNS.pistol.ammo;
      }
    },
    update(dt) {
      real += dt;
      bigT = Math.max(0, bigT - dt);
      const auto = h.auto, i = h.input;
      let ix = 0, iy = 0, shoot = false, sx = 0, sy = 0, help = 0.03;
      locked = document.pointerLockElement === h.el;
      if (over) {
        ts += (0.04 - ts) * ease(5, dt);
      } else if (dead || done) {
        // let the last moment hang
      } else if (auto) {
        const r = robot(dt);
        ix = r.x;
        iy = r.y;
        shoot = r.fire;
      } else if (i.touch) {
        const r = thumbs(dt);
        ix = r.x;
        iy = r.y;
        shoot = r.fire;
        help = 0.085;
      } else {
        ix = (i.held("KeyD") ? 1 : 0) - (i.held("KeyA") ? 1 : 0);
        iy = (i.held("KeyS", "ArrowDown") ? 1 : 0) - (i.held("KeyW", "ArrowUp") ? 1 : 0);
        const tk = (i.held("ArrowLeft", "KeyQ") ? 1 : 0) - (i.held("ArrowRight", "KeyE") ? 1 : 0);
        yaw += tk * 2.3 * dt;
        if (tk) help = 0.06;
        if (locked) {
          yaw -= mx * 0.0022;
          pitch = clamp(pitch - my * 0.002, -1.1, 1);
        } else {
          sx = clamp((i.x / h.w) * 2 - 1, -1, 1);
          sy = clamp(1 - (i.y / h.h) * 2, -1, 1);
          if (!i.x && !i.y) sx = sy = 0;
          const u = Math.abs(sx) > 0.3 ? (Math.abs(sx) - 0.3) * Math.sign(sx) : 0;
          yaw -= u * 3.6 * dt;
          pitch += (0 - pitch) * ease(4, dt);
        }
        shoot = i.pressed || i.hit("Space") || (gun === "rifle" && ammo > 0 && (i.down || i.held("Space")));
      }
      mx = my = 0;
      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }
      const moving = Math.min(1, len);
      wasMoving += (moving - wasMoving) * ease(12, dt);
      act = Math.max(0, act - dt);
      // The whole trick: the clock follows your feet.
      const want = dead ? 0.22 : done ? 0.16 : Math.max(0.035, moving, act > 0 ? 0.55 : 0);
      ts += (want - ts) * ease(want > ts ? 16 : 11, dt);
      const w = dt * ts;
      world += done || dead ? 0 : w;
      cd = Math.max(0, cd - w * (moving ? 1 : 1) - dt * 0.12);
      kick *= Math.exp(-9 * dt);
      swing = Math.max(0, swing - dt * 3.4);
      hurt = Math.max(0, hurt - dt * 1.4);
      safe = Math.max(0, safe - w);
      comboT = Math.max(0, comboT - w);
      const wx = ix * Math.cos(yaw) + iy * Math.sin(yaw), wz = -ix * Math.sin(yaw) + iy * Math.cos(yaw);
      vx += (wx * 5.2 - vx) * ease(14, dt);
      vz += (wz * 5.2 - vz) * ease(14, dt);
      if (!dead && !over) [px, pz] = push(px + vx * dt, pz + vz * dt, 0.45);
      bob += Math.hypot(vx, vz) * dt * 1.7;
      cam.position.set(px, EYE + Math.sin(bob * 2) * 0.018 * wasMoving, pz);
      cam.rotation.set(pitch, yaw, 0);
      cam.updateMatrixWorld();
      if (shoot && !over) trigger(sx, sy, help);

      /* waves */
      if (!dead && !done) {
        if (!queue.length && wave < waves.length && foes.length <= (wave ? 1 : 0)) queue = [...waves[wave++]].map((c, k) => ({ gun: c === "s" ? "scatter" : c === "r" ? "rifle" : c === "k" ? "none" : "pistol", t: 0.35 + k * 0.75 }) as { gun: Gun; t: number });
        for (const q of queue) q.t -= w;
        for (const q of queue) if (q.t <= 0) spawn(q.gun);
        queue = queue.filter((q) => q.t > 0);
      }
      /* enemies */
      const lv = (h.level - 1) / LEVELS;
      for (const f of foes) {
        f.born += w;
        const dx = px - f.x, dz = pz - f.z, d = Math.hypot(dx, dz) || 1, out = f.born < 0.8, eye = !out && sees(f.x, f.z, px, pz);
        let gx = 0, gz = 0;
        const reach = f.gun === "scatter" ? 6 : f.gun === "none" ? 0.9 : 10;
        if (out) {
          gx = f.tx - f.x;
          gz = f.tz - f.z;
        } else if (!eye || d > reach) {
          f.path -= w;
          if (f.gun === "none" && eye) [f.tx, f.tz] = [px, pz];
          else if (f.path <= 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < 0.35) {
            [f.tx, f.tz] = route(f.x, f.z, px, pz);
            f.path = 0.9;
          }
          gx = f.tx - f.x;
          gz = f.tz - f.z;
        } else {
          // In range: drift sideways rather than stand still.
          gx = (-dz / d) * f.side * 0.45;
          gz = (dx / d) * f.side * 0.45;
          if (Math.random() < w * 0.5) f.side *= -1;
        }
        const L = Math.hypot(gx, gz), sp = L > 0.05 ? f.v * (f.aim > 0.6 && f.gun !== "none" ? 0.35 : 1) * Math.min(1, L * 2.2) : 0;
        let nx = f.x + (L ? gx / L : 0) * sp * w, nz = f.z + (L ? gz / L : 0) * sp * w;
        for (const o of foes) if (o !== f) {
          const q = Math.hypot(nx - o.x, nz - o.z);
          if (q < 0.85 && q > 0.01) {
            nx += ((nx - o.x) / q) * (0.85 - q) * 0.3;
            nz += ((nz - o.z) / q) * (0.85 - q) * 0.3;
          }
        }
        const ox = f.x, oz = f.z;
        if (out) [f.x, f.z] = [nx, nz];
        else [f.x, f.z] = push(nx, nz, 0.36);
        const mv = w > 0 ? Math.hypot(f.x - ox, f.z - oz) / w : 0;
        f.step += mv * w * 2.5;
        const faceP = eye && (f.gun !== "none" || d < 4), ty = faceP ? Math.atan2(-dx, -dz) : L > 0.05 ? Math.atan2(-gx, -gz) : f.yaw;
        f.yaw += Math.atan2(Math.sin(ty - f.yaw), Math.cos(ty - f.yaw)) * ease(8, w);
        const ready = eye && f.gun !== "none" && d < 19;
        f.aim += ((f.gun === "none" ? (d < 2.4 ? 1 : 0) : ready ? 1 : 0) - f.aim) * ease(6, w);
        f.fig.root.position.set(f.x, 0, f.z);
        f.fig.root.rotation.y = f.yaw;
        f.fig.pose(f.step, clamp(mv / 3, 0, 1), f.aim, f.gun === "none");
        if (dead || done) continue;
        if (f.gun === "none") {
          if (d < 1.35 && f.aim > 0.72) {
            f.w -= w;
            if (f.w <= 0.35) {
              f.w = 1;
              wound(null);
            }
          } else f.w = Math.min(f.w, 0.6);
          continue;
        }
        if (ready && f.aim > 0.75) f.w -= w;
        if (f.w <= 0 && ready) {
          const G = GUNS[f.gun];
          const lead = lv * 0.55 * (d / 13), tx = px + vx * lead + rand(-0.12, 0.12), tz = pz + vz * lead + rand(-0.12, 0.12), n = f.gun === "scatter" ? 5 : 1, base = Math.atan2(-(tx - f.x), -(tz - f.z)), hx = f.x - Math.sin(f.yaw) * 0.75, hz = f.z - Math.cos(f.yaw) * 0.75;
          for (let k = 0; k < n; k++) {
            const a = base + (n > 1 ? (k - 2) * 0.085 + rand(-0.02, 0.02) : f.gun === "rifle" ? rand(-0.035, 0.035) : 0);
            dir.set(-Math.sin(a), (EYE - 0.12 - MUZZLE) / d, -Math.cos(a)).normalize();
            fire(hx, MUZZLE, hz, dir, 11.5 + lv * 3, false);
          }
          st.bits.burst(hx, MUZZLE, hz, ["#ffd23f", "#ffffff"], 5, 3, 0.07, 0.2, 2);
          if (live()) h.sound.tone(f.gun === "scatter" ? 120 : 260, 0.1, { type: "square", vol: 0.05 + 0.04 / (1 + d * 0.2), to: 70 });
          if (f.gun === "rifle" && ++f.burst < 3) f.w = 0.16;
          else {
            f.burst = 0;
            f.w = G.foe * rand(0.85, 1.25) * (1.15 - lv * 0.3);
          }
        }
      }
      /* bullets */
      const keep: Shot[] = [];
      for (const b of shots) {
        const dx = b.vx * w, dy = b.vy * w, dz = b.vz * w, q = Math.hypot(dx, dy, dz);
        const hitT = tn(b.x, b.z, b.x + dx, b.z + dz, b.y, b.y + dy);
        let gone = false;
        if (b.mine) {
          for (const f of foes) if (!f.dead && near2(b.x, b.y, b.z, dx, dy, dz, f, 0.42, 1.98) && f.born > 0.2) {
            const v = Math.hypot(b.vx, b.vy, b.vz);
            kill(f, { x: b.vx / v, y: b.vy / v, z: b.vz / v });
            gone = true;
            break;
          }
          if (!gone) for (const o of shots) if (!o.mine && o.run > 0.3 && Math.hypot(o.x - b.x - dx * 0.5, o.y - b.y, o.z - b.z - dz * 0.5) < 0.24 + q * 0.5 && o.run < 900) {
            // Two bullets meeting mid-air.
            o.run = 999;
            gone = true;
            st.bits.burst(o.x, o.y, o.z, ["#ffd23f", "#ffffff"], 12, 5, 0.08, 0.4, 4);
            if (live()) h.sound.tone(1900, 0.2, { type: "triangle", vol: 0.1, to: 900 });
            shout("Bullet blocked!", "#8fe9ff", 0.9);
            break;
          }
        } else if (b.run > 900) gone = true;
        else if (hitT > 1 && near2(b.x, b.y, b.z, dx, dy, dz, { x: px, z: pz }, 0.32, 1.9)) {
          wound(b);
          gone = true;
        } else if (!b.warned && Math.hypot(b.x - px, b.z - pz) < 1.5) {
          b.warned = true;
          if (live()) h.sound.noise(0.25, { f: 900, to: 2600, type: "bandpass", q: 6, vol: 0.12 });
        }
        if (gone) continue;
        if (hitT <= 1 || b.y + dy < 0.02 || Math.abs(b.x + dx) > W / 2 || Math.abs(b.z + dz) > D / 2) {
          const k = Math.min(1, hitT), x = clamp(b.x + dx * k, -W / 2, W / 2), z = clamp(b.z + dz * k, -D / 2, D / 2);
          st.bits.burst(x, Math.max(0.05, b.y + dy * k), z, [theme.wall, theme.trim, "#ffffff"], 6, 3, 0.07, 0.5, 8);
          continue;
        }
        b.x += dx;
        b.y += dy;
        b.z += dz;
        b.run += q;
        if (b.y < 5) keep.push(b);
      }
      shots = keep;
      foes = foes.filter((f) => !f.dead);
      /* guns on the floor and in the air */
      for (const d of drops) {
        d.spin += w * (d.thrown ? 16 : d.rest ? 1.4 : 9) + (d.rest ? dt * 0.4 : 0);
        if (!d.rest) {
          d.vy -= (d.thrown ? 5 : 11) * w;
          const ax = d.x, az = d.z, t1 = tn(ax, az, ax + d.vx * w, az + d.vz * w, d.y, d.y);
          if (t1 <= 1 || Math.abs(ax + d.vx * w) > W / 2 - 0.2 || Math.abs(az + d.vz * w) > D / 2 - 0.2) {
            d.vx *= -0.25;
            d.vz *= -0.25;
          }
          if (d.thrown) for (const f of foes) if (!f.dead && Math.hypot(f.x - d.x, f.z - d.z) < 0.75 && d.y < 2.1) {
            kill(f, { x: dir.x, y: 0.2, z: dir.z });
            d.ammo = -1;
            break;
          }
          d.x += d.vx * w;
          d.y += d.vy * w;
          d.z += d.vz * w;
          if (d.y < 0.55) {
            d.rest = !d.thrown;
            d.y = 0.55;
            if (d.thrown) d.ammo = -1;
            [d.x, d.z] = push(d.x, d.z, 0.5);
          }
        }
        if (d.ammo > 0 && !dead && (gun === "none" || ammo <= 0 || (d.gun === gun && ammo < GUNS[gun].ammo)) && Math.hypot(d.x - px, d.z - pz) < (gun === "none" ? 1.7 : 1.35)) {
          const same = d.gun === gun && gun !== "none";
          ammo = same ? Math.min(GUNS[d.gun as "pistol"].ammo, ammo + d.ammo) : d.ammo;
          gun = d.gun;
          d.ammo = -1;
          swing = 0.6;
          if (live()) {
            h.sound.click();
            h.sound.coin(3);
          }
        }
        if (d.ammo < 0) {
          S.remove(d.m);
          if (d.thrown) for (let k = 0; k < 10; k++) chip(d.x, d.y, d.z, rand(-3, 3), rand(1, 4), rand(-3, 3), 0.4, 3);
        }
      }
      drops = drops.filter((d) => d.ammo >= 0);
      // Never leave the player with nothing at all to pick up.
      if (gun === "none" && !drops.some((d) => d.ammo > 0) && !foes.some((f) => f.gun !== "none") && (foes.length || queue.length) && !dead) {
        const [i0, j0] = cell(px, pz), op = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [-2, 0], [0, -2], [0, 2]].find(([a, b]) => !solid(i0 + a, j0 + b));
        if (op) {
          const [x, z] = mid(i0 + op[0], j0 + op[1]);
          drop("pistol", x, 3.2, z, 0, 0, 0, 6);
        }
      }
      for (const c of chips) {
        c.life -= w;
        c.v.y -= 9 * w;
        c.p.addScaledVector(c.v, w);
        c.r.x += c.w * w;
        c.r.y += c.w * 0.7 * w;
        if (c.p.y < 0.05) {
          c.p.y = 0.05;
          c.v.y = Math.abs(c.v.y) * 0.32;
          c.v.x *= 0.6;
          c.v.z *= 0.6;
          c.w *= 0.5;
        }
      }
      chips = chips.filter((c) => c.life > 0);
      for (const d of doors) {
        d.pulse = Math.max(0, d.pulse - w * 0.8);
        (d.glow.material as THREE.MeshBasicMaterial).color.setScalar(1 + d.pulse * 2.4);
      }

      const left = total - kills;
      h.score(kills * 20 + (done ? Math.max(0, Math.round(120 - world * 1.5)) + lives * 40 : 0));
      h.stat(`${left} left`);
      if (dead) {
        dead += dt;
        if (dead > 1.1 && !over) {
          over = true;
          free();
          h.over("Shattered!");
        }
      } else if (!done && kills >= total) {
        done = 0.0001;
        shout("Room cleared!", "#ffd23f", 1.8);
        if (live()) h.sound.winner();
      } else if (done) {
        done += dt;
        if (done > 1.5 && !over) {
          over = true;
          free();
          h.coin(8);
          const par = 8 + total * 2.6;
          h.win(!hits && world < par * 1.5 ? 3 : !hits || world < par ? 2 : 1, `${world.toFixed(1)} seconds of game time`);
        }
      }
    },
    draw(dt) {
      if (locked && !live()) free();
      hold();
      const w = dt * ts, tall = cam.aspect < 0.9, low = 1 - clamp((ts - 0.05) / 0.5, 0, 1);
      const targetFov = st.baseFov * (tall ? 1.24 : 1) - low * 2.5 + (hurt > 0 ? hurt * 4 : 0);
      cam.fov += (targetFov - cam.fov) * ease(8, dt || 1);
      cam.updateProjectionMatrix();
      cam.position.set(px, (dead ? EYE - Math.min(1, dead) * 0.9 : EYE) + Math.sin(bob * 2) * 0.018 * wasMoving, pz);
      cam.rotation.set(pitch + kick * 0.012, yaw, dead ? Math.min(1, dead) * 0.35 : 0);
      st.follow(px * 0.4, 0, pz * 0.4);
      /* view model */
      const sway = Math.sin(bob) * 0.012 * wasMoving, sy = Math.abs(Math.cos(bob)) * 0.012 * wasMoving, sX = tall ? 0.13 : 0.22, two = gun === "scatter" || gun === "rifle";
      viewGun.position.set(sX + sway, -0.21 - sy - swing * 0.05, -0.5 + kick * 0.07);
      viewGun.rotation.set(kick * 0.2 - swing * 0.6, 0.045, 0);
      viewGun.scale.setScalar(0.92);
      flash.visible = kick > 0.62 && gun !== "none";
      flash.position.set(viewGun.position.x - 0.015, viewGun.position.y + 0.11, viewGun.position.z - (gun === "pistol" ? 0.4 : 0.8));
      flash.rotation.z = kick * 9;
      flash.scale.setScalar(0.7 + kick * 0.5);
      const punch = gun === "none" ? Math.sin(Math.min(1, swing) * Math.PI) : 0;
      hands[1].position.set(viewGun.position.x + 0.002, viewGun.position.y - 0.06, viewGun.position.z + 0.055);
      hands[0].position.set(viewGun.position.x - (two ? 0.03 : 0.05), viewGun.position.y - (two ? 0.005 : 0.09), viewGun.position.z - (two ? 0.42 : -0.03));
      if (gun === "none") {
        hands[1].position.set(0.2 - punch * 0.14 + sway, -0.2 + punch * 0.09 - sy, -0.42 - punch * 0.34);
        hands[0].position.set(-0.2 + sway, -0.2 - sy, -0.42);
      }
      view.visible = !dead;
      /* instances */
      let n = 0, a = 0, b = 0;
      for (const s of shots) {
        const v = Math.hypot(s.vx, s.vy, s.vz);
        dir.set(-s.vx / v, -s.vy / v, -s.vz / v);
        qt.setFromUnitVectors(Z, dir);
        v3.set(s.x, s.y, s.z);
        coreM.setMatrixAt(n++, m4.compose(v3, qt, sc.set(1, 1, 1)));
        m4.compose(v3, qt, sc.set(1, 1, s.mine ? clamp((s.run - 2) * 0.6, 0.01, 3) : Math.min(s.run, 2.6)));
        if (s.mine) trailMine.setMatrixAt(a++, m4);
        else trailFoe.setMatrixAt(b++, m4);
      }
      coreM.count = n;
      trailMine.count = a;
      trailFoe.count = b;
      chips.forEach((c, k) => {
        qt.setFromEuler(e3.copy(c.r));
        chipM.setMatrixAt(k, m4.compose(c.p, qt, sc.setScalar(c.s * Math.min(1, c.life * 2))));
        chipM.setColorAt(k, white.set([theme.foe, theme.dark, "#8fe9ff", (SKINS[h.skin] ?? SKINS.steel)[0]][c.c]));
      });
      chipM.count = chips.length;
      for (const m of [coreM, trailFoe, trailMine, chipM]) m.instanceMatrix.needsUpdate = true;
      if (chipM.instanceColor) chipM.instanceColor.needsUpdate = true;
      for (const d of drops) {
        d.m.position.set(d.x, d.y + (d.rest ? 0.2 + Math.sin(real * 2.4 + d.x) * 0.07 : 0), d.z);
        d.m.rotation.set(d.rest ? 0 : d.spin * 0.7, d.spin, 0);
      }
      st.render(w);

      ui.clear(dt);
      const g = ui.g, VW = ui.w, VH = ui.h;
      if (h.phase === "ready" || h.clean) return;
      // A cool frame while the clock is held.
      if (low > 0.02) {
        const q = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.42, VW / 2, VH / 2, Math.max(VW, VH) * 0.72);
        q.addColorStop(0, "rgba(40,120,255,0)");
        q.addColorStop(1, `rgba(30,70,190,${0.34 * low})`);
        g.fillStyle = q;
        g.fillRect(0, 0, VW, VH);
      }
      if (hurt > 0) {
        g.fillStyle = `rgba(255,50,80,${hurt * 0.35})`;
        g.fillRect(0, 0, VW, VH);
      }
      const free2 = live() && !h.auto && !h.input.touch && !locked, cx = free2 && (h.input.x || h.input.y) ? h.input.x : VW / 2, cy = free2 && (h.input.x || h.input.y) ? h.input.y : VH / 2;
      // Bullets on their way in, by direction.
      for (const s of shots) {
        if (s.mine) continue;
        const rx = s.x - px, rz = s.z - pz, d = Math.hypot(rx, rz), v = Math.hypot(s.vx, s.vz), miss = Math.abs(rx * (s.vz / v) - rz * (s.vx / v));
        if (d > 13 || miss > 1.3 || rx * s.vx + rz * s.vz > 0) continue;
        const ang = Math.atan2(rx * Math.cos(yaw) - rz * Math.sin(yaw), -(rx * Math.sin(yaw) + rz * Math.cos(yaw))), R = Math.min(VW, VH) * 0.2;
        g.save();
        g.translate(VW / 2, VH / 2);
        g.rotate(ang);
        g.globalAlpha = clamp(1.2 - d / 13, 0.25, 1);
        g.strokeStyle = miss < 0.4 ? "#ff3b4f" : "#ffb02e";
        g.lineWidth = 6;
        g.lineCap = "round";
        g.beginPath();
        g.arc(0, 0, R, -Math.PI / 2 - 0.17, -Math.PI / 2 + 0.17);
        g.stroke();
        g.restore();
      }
      if (!dead && !done) {
        // The crosshair is also the clock: the ring fills as time speeds up.
        g.lineCap = "round";
        g.strokeStyle = "rgba(20,24,43,.35)";
        g.lineWidth = 5;
        g.beginPath();
        g.arc(cx, cy, 17, 0, TAU);
        g.stroke();
        g.strokeStyle = low > 0.6 ? "#4ea8ff" : "#ffffff";
        g.lineWidth = 3;
        g.beginPath();
        g.arc(cx, cy, 17, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(ts, 0.04, 1));
        g.stroke();
        disc(g, cx, cy, 4, "rgba(20,24,43,.6)");
        disc(g, cx, cy, 2.6, cd > 0.05 ? "#ff8a9a" : "#ffffff");
      }
      const pw = Math.min(290, VW - 40), x0 = (VW - pw) / 2;
      rr(g, x0, 62, pw, 36, 12);
      g.fillStyle = "rgba(22,24,46,.82)";
      g.fill();
      for (let k = 0; k < 2; k++) {
        g.fillStyle = k < lives ? "#4ef0ff" : "rgba(255,255,255,.2)";
        g.beginPath();
        const u = x0 + 22 + k * 21;
        g.moveTo(u, 71);
        g.lineTo(u + 8, 76);
        g.lineTo(u + 6, 86);
        g.lineTo(u, 91);
        g.lineTo(u - 6, 86);
        g.lineTo(u - 8, 76);
        g.fill();
      }
      rr(g, x0 + 64, 76, pw - 154, 8, 4);
      g.fillStyle = "rgba(255,255,255,.18)";
      g.fill();
      if (kills) {
        rr(g, x0 + 64, 76, Math.max(8, (pw - 154) * (kills / total)), 8, 4);
        g.fillStyle = theme.foe;
        g.fill();
      }
      label(g, gun === "none" ? "Fists" : `${ammo} / ${GUNS[gun].ammo}`, x0 + pw - 42, 81, 17, ammo || gun === "none" ? "#ffffff" : "#ff8a9a", "");
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 4);
        label(g, big, VW / 2, VH * 0.27, Math.min(54, VW * 0.095) * (big.length > 13 ? 0.68 : 1), bigC);
        g.globalAlpha = 1;
      }
      if (live() && h.input.touch && !h.auto) {
        const k = knob();
        g.globalAlpha = 0.9;
        disc(g, k.x, k.y + 4, k.r, "rgba(20,24,43,.5)");
        disc(g, k.x, k.y + (fireF >= 0 ? 3 : 0), k.r, theme.foe);
        label(g, gun !== "none" && ammo <= 0 ? "Throw" : gun === "none" ? "Punch" : "Fire", k.x, k.y + (fireF >= 0 ? 3 : 0), 17, "#ffffff", "");
        const bx = stick ? stick.x : 74, by = stick ? stick.y : VH - 82, f = stick && h.input.fingers.get(stick.id);
        disc(g, bx, by, 46, "rgba(255,255,255,.25)");
        disc(g, f ? bx + clamp(f.x - bx, -34, 34) : bx, f ? by + clamp(f.y - by, -34, 34) : by, 23, "#ffffff");
        g.globalAlpha = 1;
      } else if (live() && !h.auto && h.level === 1 && kills < 2 && bigT <= 0) label(g, "WASD to move, mouse to look, click to shoot", VW / 2, VH * 0.86, Math.min(22, VW * 0.04));
    },
    poster() {
      const keep = h.level;
      h.level = 1;
      clearAll();
      build(true);
      h.level = keep;
      builtFor = "";
      px = 0.2;
      pz = 3.4;
      yaw = 0.04;
      pitch = -0.03;
      lives = 2;
      dead = done = hurt = kick = swing = 0;
      gun = "pistol";
      ts = 1;
      wasMoving = 0;
      const set: [number, number, Gun][] = [[-1.25, 0.5, "pistol"], [1.75, -1.2, "rifle"], [0.45, 1.05, "pistol"]];
      for (const [x, z, g] of set) {
        spawn(g);
        const f = foes[foes.length - 1];
        f.x = x;
        f.z = z;
        f.yaw = Math.atan2(-(px - x), -(pz - z));
        f.fig.root.position.set(x, 0, z);
        f.fig.root.rotation.y = f.yaw;
        f.fig.pose(x * 3 + 1, 0.75, 1);
      }
      kill(foes[2], { x: 0.25, y: 0.1, z: -0.2 });
      foes = foes.filter((f) => !f.dead);
      for (const c of chips) c.p.addScaledVector(c.v, 0.13);
      drops.forEach((d) => S.remove(d.m));
      drops = [];
      const aim = (x: number, y: number, z: number, tx: number, ty: number, tz: number, mine: boolean) => {
        dir.set(tx - x, ty - y, tz - z).normalize();
        shots.push({ x, y, z, vx: dir.x * 12, vy: dir.y * 12, vz: dir.z * 12, mine, run: 9, warned: true });
      };
      aim(-0.72, 1.55, 1.75, -0.6, 1.66, 3.4, false);
      aim(1.15, 1.52, 1.1, 1, 1.6, 3.4, false);
      aim(-0.25, 1.78, 0.8, -0.2, 1.7, 3.4, false);
      st.bits.update(0.1);
      this.draw(0);
      ui.clear(0);
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      ui.resize(w, hh, d);
    },
    destroy() {
      free();
      h.el.removeEventListener("pointermove", onMove);
      h.el.removeEventListener("pointerdown", onDown);
      st.destroy();
      ui.destroy();
    },
  };
}
