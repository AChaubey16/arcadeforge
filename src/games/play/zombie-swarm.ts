import { Kid, Pool, Stage, THREE, bake, ball, bendable, box, carGeo, coinGeo, cyl, gemMat, light, mat, mesh, paint, rock, soft, tex, type Outfit } from "../kit/three";
import { Glow } from "../kit/look";
import { Overlay, Pad, meter } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 132, root: 31, mood: "minor", chords: [0, 0, 5, 4], lead: [0, -1, 2, 0, -1, 3, 2, -1, 0, -1, 4, 3, 2, -1, 1, -1], beat: "break" };

const OUTFITS: Record<string, Outfit> = {
  rookie: { skin: "#f3b98c", hair: "#5b3420", top: "#2f8bff", trim: "#ffd23f", legs: "#2b3a67", shoes: "#ffffff", pack: "#ff7a1a" },
  ranger: { skin: "#c98a5e", hair: "#2b1a12", top: "#3da34c", trim: "#ff9f1c", legs: "#5c4630", shoes: "#2b2530", pack: "#8a5a36" },
  neon: { skin: "#f6c6a2", hair: "#6ff7ff", top: "#ff4f9a", trim: "#6ff7ff", legs: "#2b1f4a", shoes: "#6ff7ff", pack: "#8a5bff" },
  hazard: { skin: "#ffc21a", hair: "#ffc21a", top: "#ffc21a", trim: "#23212e", legs: "#ffc21a", shoes: "#23212e", pack: "#23212e" },
};
type Up = "blaster" | "blades" | "bolt" | "rocket" | "drone" | "frost" | "power" | "haste" | "boots" | "heart" | "magnet";
const UPS: Record<Up, { name: string; max: number; color: string; text: (l: number) => string }> = {
  blaster: { name: "Blaster", max: 6, color: "#ffd23f", text: (l) => ["", "", "Bullets go through one zombie", "Fires two at once", "Hits a lot harder", "Fires three at once", "Fires five and never stops"][l] },
  blades: { name: "Saw Ring", max: 6, color: "#ff5a4a", text: (l) => (l === 1 ? "Two saws circle around you" : `${l + 1} saws, wider and faster`) },
  bolt: { name: "Lightning", max: 6, color: "#6fd8ff", text: (l) => (l === 1 ? "Strikes a random zombie from above" : `Strikes ${l} at a time`) },
  rocket: { name: "Rockets", max: 6, color: "#ff8a2a", text: (l) => (l === 1 ? "Lobs a rocket into the thick of it" : l % 2 ? "One more rocket each time" : "Bigger explosions") },
  drone: { name: "Drone", max: 5, color: "#b6ff3a", text: (l) => (l === 1 ? "A little helper that shoots too" : "Shoots faster and harder") },
  frost: { name: "Frost Ring", max: 5, color: "#bfe9ff", text: (l) => (l === 1 ? "Zombies near you slow down and freeze" : "A wider, colder ring") },
  power: { name: "Power", max: 5, color: "#ff4f7b", text: () => "All damage up 20%" },
  haste: { name: "Haste", max: 5, color: "#ffb01f", text: () => "Everything fires 13% faster" },
  boots: { name: "Quick Shoes", max: 4, color: "#2fd36b", text: () => "Run 10% faster" },
  heart: { name: "Big Heart", max: 5, color: "#ff3b5c", text: () => "25 more health, and a full heal" },
  magnet: { name: "Magnet", max: 4, color: "#a04be0", text: () => "Pick crystals up from further away" },
};
interface Kind {
  hp: number;
  v: number;
  r: number;
  pts: number;
  xp: number;
  hurt: number;
  scale: number;
}
const KINDS: Kind[] = [
  { hp: 14, v: 2.2, r: 0.5, pts: 1, xp: 1, hurt: 7, scale: 1 },
  { hp: 10, v: 4.0, r: 0.45, pts: 2, xp: 1, hurt: 6, scale: 0.9 },
  { hp: 75, v: 1.65, r: 0.95, pts: 6, xp: 5, hurt: 14, scale: 1.75 },
  { hp: 24, v: 2.1, r: 0.55, pts: 4, xp: 2, hurt: 6, scale: 1.05 },
  { hp: 1500, v: 2.25, r: 1.9, pts: 100, xp: 0, hurt: 24, scale: 3.6 },
];
interface Z {
  k: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  max: number;
  ph: number;
  flash: number;
  cut: number;
  cold: number;
  shoot: number;
  born: number;
  face: number;
}
interface Shot {
  x: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
  dmg: number;
  pierce: number;
  hit: Z[];
  foe: boolean;
}

function zombieGeo(kind: number) {
  const skin = ["#8fcf5a", "#c9e05a", "#5fae7a", "#b98ae0", "#7fbf4f"][kind], shirt = ["#6b5aa8", "#e8553f", "#3c4a78", "#4a2f6b", "#7a2f3f"][kind], legs = ["#3b3560", "#4a3040", "#2b3350", "#2f2348", "#35202f"][kind];
  const p = [
    soft(0.62, 0.62, 0.4, 0.13, shirt, [0, 0.94, 0], [-0.12, 0, 0]),
    soft(0.24, 0.52, 0.26, 0.09, legs, [-0.17, 0.32, 0.06], [0.2, 0, 0]),
    soft(0.24, 0.52, 0.26, 0.09, legs, [0.17, 0.32, -0.06], [-0.25, 0, 0]),
    soft(0.27, 0.15, 0.4, 0.06, "#2a2430", [-0.17, 0.08, 0.02]),
    soft(0.27, 0.15, 0.4, 0.06, "#2a2430", [0.17, 0.08, -0.14]),
    soft(0.62, 0.6, 0.56, 0.17, skin, [0, 1.55, -0.06], [0, 0, 0.09]),
    soft(0.2, 0.2, 0.72, 0.08, skin, [-0.38, 1.16, -0.42], [0.12, 0.05, 0]),
    soft(0.2, 0.2, 0.62, 0.08, skin, [0.38, 1.02, -0.38], [-0.1, -0.05, 0]),
    soft(0.24, 0.22, 0.24, 0.07, shirt, [-0.38, 1.12, -0.12]),
    soft(0.24, 0.22, 0.24, 0.07, shirt, [0.38, 1.06, -0.1]),
    ball(0.13, "#ffffff", [-0.15, 1.62, -0.32], undefined, 10),
    ball(0.1, "#fff3b0", [0.16, 1.58, -0.33], undefined, 10),
    ball(0.055, "#d4143a", [-0.14, 1.61, -0.43], undefined, 8),
    ball(0.045, "#d4143a", [0.16, 1.57, -0.42], undefined, 8),
    soft(0.34, 0.11, 0.08, 0.03, "#3a1628", [0, 1.38, -0.33], [0, 0, -0.08]),
    box(0.07, 0.07, 0.05, "#f7f3dc", [-0.07, 1.4, -0.37]),
    box(0.07, 0.07, 0.05, "#f7f3dc", [0.08, 1.36, -0.37]),
  ];
  if (kind === 0) p.push(soft(0.5, 0.12, 0.44, 0.05, "#3b2a1c", [0, 1.86, 0.02], [0, 0, 0.09]));
  if (kind === 1) p.push(soft(0.68, 0.12, 0.62, 0.04, "#ffffff", [0, 1.72, -0.05], [0, 0, 0.09]), box(0.1, 0.1, 0.4, "#ffffff", [0.1, 1.7, 0.4], [0.5, 0.3, 0]));
  if (kind === 2) p.push(soft(0.72, 0.24, 0.66, 0.1, "#ffb01f", [0, 1.88, -0.04], [0, 0, 0.09]), soft(0.8, 0.08, 0.84, 0.03, "#ffb01f", [0, 1.78, -0.1], [0, 0, 0.09]), soft(0.74, 0.5, 0.5, 0.18, shirt, [0, 0.86, -0.06]));
  if (kind === 3) p.push(ball(0.2, "#d4ff3a", [0, 1.3, -0.36], undefined, 12), ball(0.14, "#d4ff3a", [0.2, 1.84, 0.05], undefined, 10), ball(0.1, "#d4ff3a", [-0.22, 1.8, 0.1], undefined, 10));
  if (kind === 4) {
    for (let i = 0; i < 5; i++) p.push(cyl(0.001, 0.09, 0.3, 6, "#ffc21a", [(i - 2) * 0.13 - 0.02, 2.02 - Math.abs(i - 2) * 0.01, -0.02]));
    p.push(soft(0.64, 0.12, 0.5, 0.04, "#ffc21a", [0, 1.88, -0.02], [0, 0, 0.06]), soft(0.84, 0.34, 0.5, 0.14, "#ffc21a", [0, 1.24, 0.02]));
  }
  return bake(p);
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#1c1440", "#3a2a6b"], fog: [24, 46], fov: 40, sun: { dir: [-8, 17, 6], area: 19, power: 2.1, color: "#cfd8ff" }, ambient: { sky: "#b9b0ff", ground: "#4a3a6b", power: 1.9 } });
  const glow = new Glow(st, 0.5, 0.5, 0.85);
  const lamp = new THREE.PointLight("#ffd9a0", 60, 13, 1.7);
  st.scene.add(lamp);
  const ui = new Overlay(h);
  const pad = new Pad(true);
  const groundT = tex(512, 512, (g) => {
    g.fillStyle = "#3f6b58";
    g.fillRect(0, 0, 512, 512);
    const r = seeded(4);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(10,20,40,.08)";
      g.beginPath();
      g.ellipse(r() * 512, r() * 512, 14 + r() * 40, 10 + r() * 24, r() * 3, 0, 7);
      g.fill();
    }
    // Stone path crossing the tile, so repeats read as a park.
    const stone = (x: number, y: number) => {
      g.fillStyle = "#6f7a8c";
      g.beginPath();
      g.roundRect(x - 21, y - 21, 42, 42, 12);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.12)";
      g.beginPath();
      g.roundRect(x - 17, y - 18, 34, 16, 8);
      g.fill();
    };
    for (let i = 0; i < 10; i++) for (const o of [-24, 24]) {
      stone(i * 51.2 + 25 + (r() - 0.5) * 6, 256 + o);
      if (Math.abs(i * 51.2 + 25 - 256) > 40) stone(256 + o, i * 51.2 + 25 + (r() - 0.5) * 6);
    }
    for (let i = 0; i < 170; i++) {
      const x = r() * 512, y = r() * 512;
      if (Math.abs(x - 256) < 60 || Math.abs(y - 256) < 60) continue;
      g.strokeStyle = i % 3 ? "#5a9470" : "#75b283";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x - 4, y - 7);
      g.lineTo(x, y);
      g.lineTo(x + 4, y - 8);
      g.stroke();
    }
  });
  const TILE = 26, SPAN = TILE * 4;
  groundT.repeat.set(4, 4);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), bendable(new THREE.MeshStandardMaterial({ map: groundT, roughness: 0.95 })));
  ground.receiveShadow = true;
  st.scene.add(ground);

  /* scenery, placed per map cell so the park is endless but always the same */
  const deadTree = bake([cyl(0.16, 0.34, 2.6, 7, "#5b4a5c", [0, 1.3, 0]), cyl(0.05, 0.15, 1.6, 6, "#5b4a5c", [0.5, 2.7, 0], [0, 0, -0.75]), cyl(0.05, 0.14, 1.7, 6, "#5b4a5c", [-0.55, 2.6, 0.1], [0.2, 0, 0.8]), cyl(0.03, 0.1, 1.2, 6, "#5b4a5c", [0.05, 3.1, -0.3], [-0.5, 0, 0.1]), rock(0.5, "#ff8a4a", [1.1, 3.3, 0]), rock(0.42, "#ffb04a", [-1.15, 3.1, 0.2]), rock(0.4, "#ff6f3a", [0.1, 3.6, -0.5])]);
  const grave = bake([soft(0.95, 1.2, 0.28, 0.14, "#9aa3b8", [0, 0.55, 0], [-0.06, 0, 0.04]), box(0.44, 0.09, 0.04, "#6b748a", [0, 0.86, 0.15]), box(0.09, 0.44, 0.04, "#6b748a", [0, 0.76, 0.15]), soft(1.2, 0.2, 0.6, 0.07, "#7d879c", [0, 0.08, 0])]);
  const pumpkin = bake([ball(0.5, "#ff8a1f", [0, 0.4, 0], [1.15, 0.86, 1.1]), ball(0.44, "#ffa03c", [0, 0.41, 0], [0.7, 0.98, 1.32]), cyl(0.05, 0.08, 0.26, 6, "#3f7a3a", [0, 0.88, 0], [0, 0, 0.3]), box(0.13, 0.13, 0.05, "#fff08a", [-0.2, 0.52, 0.54], [0, 0, 0.78]), box(0.13, 0.13, 0.05, "#fff08a", [0.2, 0.52, 0.54], [0, 0, 0.78]), box(0.42, 0.1, 0.05, "#fff08a", [0, 0.28, 0.56])]);
  const lampG = bake([cyl(0.08, 0.13, 3.6, 8, "#2b2740", [0, 1.8, 0]), soft(0.62, 0.14, 0.62, 0.05, "#2b2740", [0, 4.12, 0]), soft(0.4, 0.5, 0.4, 0.08, "#ffe9a8", [0, 3.82, 0])]);
  const fence = bake([...[0, 1, 2, 3, 4].map((i) => soft(0.16, 1.1, 0.12, 0.04, "#7a6b8c", [i * 0.62 - 1.24, 0.5, 0], [0, 0, (i % 3) * 0.05 - 0.05])), box(3, 0.12, 0.08, "#6b5c7c", [0, 0.76, 0]), box(3, 0.12, 0.08, "#6b5c7c", [0, 0.34, 0])]);
  const crate = bake([soft(1.1, 1.1, 1.1, 0.07, "#b9824e", [0, 0.55, 0]), box(1.13, 0.16, 1.13, "#8a5a36", [0, 0.96, 0]), box(1.13, 0.16, 1.13, "#8a5a36", [0, 0.14, 0]), box(1.13, 0.9, 0.16, "#a06e40", [0, 0.55, 0], [0, 0, 0])]);
  const PROPS: { p: Pool; r: number }[] = [
    { p: new Pool(st.scene, () => mesh(deadTree)), r: 0.55 },
    { p: new Pool(st.scene, () => mesh(grave, mat.solid, true, true)), r: 0.6 },
    { p: new Pool(st.scene, () => mesh(pumpkin)), r: 0.55 },
    { p: new Pool(st.scene, () => mesh(lampG)), r: 0.25 },
    { p: new Pool(st.scene, () => mesh(fence)), r: 0 },
    { p: new Pool(st.scene, () => mesh(crate, mat.solid, true, true)), r: 0.75 },
    { p: new Pool(st.scene, () => mesh(carGeo("sedan", "#7a5bd0"), mat.gloss, true, true)), r: 1.7 },
  ];
  const CELL = 9;
  const cells = new Map<string, { p: Pool; m: THREE.Mesh; r: number }[]>();
  function scenery() {
    const cx = Math.round(px / CELL), cz = Math.round(pz / CELL);
    for (const [k, list] of cells) {
      const [a, b] = k.split("|").map(Number);
      if (Math.abs(a - cx) > 3 || Math.abs(b - cz) > 3) {
        list.forEach((o) => o.p.remove(o.m));
        cells.delete(k);
      }
    }
    for (let a = cx - 3; a <= cx + 3; a++) for (let b = cz - 3; b <= cz + 3; b++) {
      const k = `${a}|${b}`;
      if (cells.has(k)) continue;
      const r = seeded(Math.abs(a * 7349 + b * 9151 + 17) + (a < 0 ? 5000 : 0));
      const list: { p: Pool; m: THREE.Mesh; r: number }[] = [];
      const n = a === 0 && b === 0 ? 0 : 1 + Math.floor(r() * 2.6);
      for (let i = 0; i < n; i++) {
        const q = r(), d = q < 0.27 ? 0 : q < 0.5 ? 1 : q < 0.65 ? 2 : q < 0.77 ? 3 : q < 0.88 ? 4 : q < 0.965 ? 5 : 6;
        const x = a * CELL + (r() - 0.5) * 8, z = b * CELL + (r() - 0.5) * 8;
        const s = d === 6 || d === 4 ? 1 : 0.85 + r() * 0.35;
        list.push({ p: PROPS[d].p, m: PROPS[d].p.add(x, 0, z, d === 1 || d === 2 ? (r() - 0.5) * 0.9 : r() * 6.28, s), r: PROPS[d].r * s });
      }
      cells.set(k, list);
    }
  }

  const CAPS = [150, 90, 40, 50, 4];
  const inst = KINDS.map((_, i) => {
    const m = new THREE.InstancedMesh(zombieGeo(i), bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })), CAPS[i]);
    m.castShadow = true;
    m.frustumCulled = false;
    m.setColorAt(0, new THREE.Color());
    st.scene.add(m);
    return m;
  });
  const shotM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8).rotateX(Math.PI / 2), light("#fff3a0"), 160);
  const spitM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 10), light("#c8ff3a"), 60);
  const xpG = paint(new THREE.OctahedronGeometry(0.24, 0), "#ffffff", [0, 0, 0], [0, 0, 0], [0.8, 1.25, 0.8]);
  const xpM = new THREE.InstancedMesh(xpG, bendable(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.2, emissive: "#ffffff", emissiveIntensity: 0.18 })), 260);
  for (const m of [shotM, spitM, xpM]) {
    m.frustumCulled = false;
    st.scene.add(m);
  }
  xpM.setColorAt(0, new THREE.Color());
  const sawG = bake([paint(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), "#dfe5ef"), ...Array.from({ length: 10 }, (_, i) => paint(new THREE.ConeGeometry(0.13, 0.26, 4), "#ffffff", [Math.cos((i / 10) * TAU) * 0.5, 0, Math.sin((i / 10) * TAU) * 0.5], [Math.PI / 2, 0, -(i / 10) * TAU - Math.PI / 2])), cyl(0.16, 0.16, 0.14, 12, "#ff5a4a")]);
  const sawP = new Pool(st.scene, () => mesh(sawG, mat.gloss));
  const boltP = new Pool(st.scene, () => mesh(bake([0, 1, 2, 3, 4, 5].map((i) => box(0.2 - i * 0.012, 1.7, 0.2, i % 2 ? "#ffffff" : "#8fe6ff", [(i % 2 ? 0.28 : -0.28), 0.8 + i * 1.5, 0], [0, 0, i % 2 ? 0.36 : -0.36]))), mat.glow, false));
  const rocketP = new Pool(st.scene, () => mesh(bake([cyl(0.13, 0.13, 0.5, 10, "#ff5a4a", [0, 0, 0], [Math.PI / 2, 0, 0]), cyl(0.13, 0.01, 0.24, 10, "#ffffff", [0, 0, -0.36], [Math.PI / 2, 0, 0]), box(0.46, 0.04, 0.16, "#ffd23f", [0, 0, 0.2])]), mat.gloss));
  const ringP = new Pool(st.scene, () => mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, depthWrite: false, side: THREE.DoubleSide }), false));
  const coinP = new Pool(st.scene, () => mesh(coinGeo(), gemMat));
  const foodP = new Pool(st.scene, () => mesh(bake([ball(0.34, "#e8a552", [0, 0.42, 0], [1, 0.62, 1]), cyl(0.36, 0.36, 0.09, 18, "#6fce3f", [0, 0.33, 0]), cyl(0.34, 0.34, 0.12, 18, "#7a3d22", [0, 0.23, 0]), cyl(0.35, 0.35, 0.05, 18, "#ffd23f", [0, 0.29, 0]), cyl(0.34, 0.3, 0.14, 18, "#e8a552", [0, 0.1, 0])])));
  const chestP = new Pool(st.scene, () => mesh(bake([soft(1.2, 0.6, 0.8, 0.08, "#a0522d", [0, 0.3, 0]), soft(1.24, 0.4, 0.84, 0.16, "#b9623a", [0, 0.7, 0]), box(0.14, 0.94, 0.88, "#ffc21a", [-0.4, 0.46, 0]), box(0.14, 0.94, 0.88, "#ffc21a", [0.4, 0.46, 0]), soft(0.26, 0.28, 0.1, 0.04, "#ffe37a", [0, 0.56, 0.42])]), mat.gloss));
  const frostM = mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#9fe3ff", transparent: true, opacity: 0.17, depthWrite: false }), false);
  const frostR = mesh(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#dff6ff", transparent: true, opacity: 0.75, depthWrite: false }), false);
  const droneM = mesh(bake([soft(0.5, 0.26, 0.42, 0.1, "#3c4454"), soft(0.3, 0.14, 0.06, 0.04, "#b6ff3a", [0, 0.02, -0.22]), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => cyl(0.2, 0.2, 0.03, 16, "#dfe5ef", [a * 0.36, 0.16, b * 0.28])))]));
  st.scene.add(frostM, frostR, droneM);

  let kid: Kid | null = null, gun: THREE.Mesh | null = null, shown = "";
  let zs: Z[] = [], shots: Shot[] = [], gems: { x: number; z: number; v: number; y: number; pull: number }[] = [], drops: { k: "coin" | "food" | "chest"; x: number; z: number; m: THREE.Mesh; p: Pool }[] = [];
  let rockets: { m: THREE.Mesh; x0: number; z0: number; x: number; z: number; t: number; d: number }[] = [], zaps: { m: THREE.Mesh; t: number }[] = [], rings: { m: THREE.Mesh; t: number; r: number }[] = [];
  let nums: { x: number; y: number; z: number; s: string; t: number; c: string; big: boolean }[] = [];
  let px = 0, pz = 0, vx = 0, vz = 0, aim = 0, step = 0, t = 0, hp = 100, maxHp = 100, xp = 0, lv = 1, pts = 0, dead = false, safe = 0, hurtT = 0, spawnT = 0, nextBoss = 70, boss: Z | null = null, gemN = 0, gemT = 0, cardT = 0, cards: Up[] = [], queue = 0, recoil = 0, hover = -1, dronX = 0, dronZ = 0, waveN = 0;
  let own: Partial<Record<Up, number>> = {};
  const cd: Partial<Record<Up, number>> = {};
  const lvl = (u: Up) => own[u] ?? 0;
  const power = () => 1 + lvl("power") * 0.2;
  const haste = () => 0.87 ** lvl("haste");
  const need = () => Math.round(5 + (lv - 1) * 4.2 + (lv > 12 ? (lv - 12) * 7 : 0));
  const grid = new Map<number, Z[]>();
  const key = (x: number, z: number) => (Math.floor(x / 2) + 5000) * 10007 + Math.floor(z / 2) + 5000;
  function near(x: number, z: number, r: number, f: (o: Z) => void | boolean) {
    for (let a = Math.floor((x - r) / 2); a <= Math.floor((x + r) / 2); a++) for (let b = Math.floor((z - r) / 2); b <= Math.floor((z + r) / 2); b++) {
      const c = grid.get((a + 5000) * 10007 + b + 5000);
      if (c) for (const o of c) if (o.hp > 0 && f(o)) return;
    }
  }
  function closest(x: number, z: number, max: number, skip: Z[] = []) {
    let b = max * max, r: Z | null = null;
    for (const o of zs) {
      const d = (o.x - x) ** 2 + (o.z - z) ** 2 - (o.k === 4 ? 4 : 0);
      if (d < b && o.hp > 0 && !skip.includes(o)) {
        b = d;
        r = o;
      }
    }
    return r;
  }
  const live = () => h.phase === "play";
  function harm(o: Z, dmg: number, kx = 0, kz = 0, big = false) {
    if (o.hp <= 0) return;
    const crit = Math.random() < 0.08;
    dmg *= power() * rand(0.88, 1.12) * (crit ? 2 : 1);
    o.hp -= dmg;
    o.flash = 0.1;
    const m = o.k === 4 ? 0.04 : o.k === 2 ? 0.3 : 1;
    o.vx += kx * m;
    o.vz += kz * m;
    if (nums.length < 34 && (big || crit || Math.random() < 0.55)) nums.push({ x: o.x + rand(-0.3, 0.3), y: 2 * KINDS[o.k].scale * 0.9, z: o.z, s: String(Math.max(1, Math.round(dmg))), t: 0.6, c: crit ? "#ffd23f" : "#ffffff", big: crit || big });
    if (o.hp > 0) return;
    const K = KINDS[o.k];
    pts += K.pts;
    const c = [["#8fcf5a", "#6b5aa8"], ["#c9e05a", "#e8553f"], ["#5fae7a", "#3c4a78"], ["#b98ae0", "#d4ff3a"], ["#7fbf4f", "#ffc21a"]][o.k];
    st.bits.burst(o.x, 0.9 * K.scale, o.z, c, o.k === 4 ? 60 : o.k === 2 ? 18 : 8, o.k === 4 ? 10 : 4.5, 0.2 * Math.sqrt(K.scale), 0.6, 13);
    if (live()) h.sound.tone(rand(150, 210), 0.09, { type: "square", vol: 0.035, to: 60 });
    if (K.xp) gems.push({ x: o.x, z: o.z, v: K.xp, y: 0.5, pull: 0 });
    if (o.k === 4) {
      boss = null;
      st.shake = 0.7;
      drop("chest", o.x, o.z);
      for (let i = 0; i < 6; i++) drop("coin", o.x + rand(-2, 2), o.z + rand(-2, 2));
      if (live()) {
        h.sound.boom();
        h.toast("Boss down!", true);
      }
    } else if (Math.random() < 0.028) drop("coin", o.x, o.z);
    else if (Math.random() < 0.011 && drops.filter((q) => q.k === "food").length < 2) drop("food", o.x, o.z);
  }
  function drop(k: "coin" | "food" | "chest", x: number, z: number) {
    const p = k === "coin" ? coinP : k === "food" ? foodP : chestP;
    drops.push({ k, x, z, p, m: p.add(x, 0.5, z) });
  }
  function blast(x: number, z: number, r: number, dmg: number, c = "#ffd9a0") {
    near(x, z, r + 1, (o) => {
      const d = Math.hypot(o.x - x, o.z - z);
      if (d < r + KINDS[o.k].r) harm(o, dmg, ((o.x - x) / (d || 1)) * 7, ((o.z - z) / (d || 1)) * 7);
    });
    const m = ringP.add(x, 0.12, z);
    (m.material as THREE.MeshBasicMaterial).color.set(c);
    rings.push({ m, t: 0.35, r });
  }
  function shoot(x: number, z: number, a: number, dmg: number, pierce: number, foe = false, v = 22) {
    if (shots.length < 200) shots.push({ x, z, vx: -Math.sin(a) * v, vz: -Math.cos(a) * v, life: foe ? 3.2 : 0.9, dmg, pierce, hit: [], foe });
  }
  function spawn(k: number, x?: number, z?: number) {
    if (zs.filter((o) => o.k === k).length >= CAPS[k] || zs.length > 210) return;
    const a = rand(0, TAU), d = rand(17, 20);
    const K = KINDS[k], grow = 1 + t / 68 + (t / 190) ** 2;
    const mhp = K.hp * (k === 4 ? 0.55 + waveN * 0.75 : grow);
    const o: Z = { k, x: x ?? px + Math.cos(a) * d, z: z ?? pz + Math.sin(a) * d * 0.9, vx: 0, vz: 0, hp: mhp, max: mhp, ph: rand(0, 9), flash: 0, cut: 0, cold: 0, shoot: rand(1.5, 3), born: 0, face: 0 };
    zs.push(o);
    if (k === 4) boss = o;
  }
  function deal() {
    const all = (Object.keys(UPS) as Up[]).filter((u) => lvl(u) < UPS[u].max);
    const w = (u: Up) => (lvl(u) ? 1.7 : ["power", "haste", "boots", "heart", "magnet"].includes(u) ? 0.75 : lv < 5 ? 1.9 : 1.1);
    cards = [];
    while (cards.length < 3 && all.length) {
      let r = rand(0, all.reduce((a, u) => a + w(u), 0));
      const i = Math.max(0, all.findIndex((u) => (r -= w(u)) <= 0));
      cards.push(all.splice(i, 1)[0]);
    }
    cardT = 0;
    hover = -1;
    if (!cards.length) {
      hp = Math.min(maxHp, hp + 30);
      queue = 0;
    }
  }
  function take(u: Up) {
    own[u] = lvl(u) + 1;
    if (u === "heart") {
      maxHp += 25;
      hp = maxHp;
    }
    cards = [];
    queue--;
    safe = Math.max(safe, 0.8);
    if (live()) h.sound.coin(9);
    blast(px, pz, 4.5, 6, UPS[u].color);
    if (queue > 0) deal();
  }
  const cardBox = (i: number) => {
    const W = ui.w, H = ui.h, n = cards.length;
    if (W < 620) {
      const w = Math.min(360, W - 32), hh = Math.min(112, (H - 220) / 3);
      return { x: (W - w) / 2, y: H / 2 - ((hh + 12) * n) / 2 + 26 + i * (hh + 12), w, h: hh, row: true };
    }
    const w = Math.min(212, (W - 80) / 3), hh = Math.min(262, H - 170);
    return { x: W / 2 - ((w + 16) * n - 16) / 2 + i * (w + 16), y: H / 2 - hh / 2 + 26, w, h: hh, row: false };
  };

  function reset() {
    sawP.clear();
    boltP.clear();
    rocketP.clear();
    ringP.clear();
    drops.forEach((d) => d.p.remove(d.m));
    cells.forEach((l) => l.forEach((o) => o.p.remove(o.m)));
    cells.clear();
    zs = [];
    shots = [];
    gems = [];
    drops = [];
    rockets = [];
    zaps = [];
    rings = [];
    nums = [];
    cards = [];
    own = { blaster: 1 };
    for (const k of Object.keys(cd) as Up[]) delete cd[k];
    px = pz = vx = vz = aim = step = t = xp = pts = safe = hurtT = spawnT = gemN = gemT = queue = recoil = waveN = 0;
    hp = maxHp = 100;
    lv = 1;
    nextBoss = 70;
    boss = null;
    dead = false;
    dronX = dronZ = 0;
    pad.reset();
    if (shown !== h.skin) {
      if (kid) st.scene.remove(kid.root);
      kid = new Kid(OUTFITS[h.skin] ?? OUTFITS.rookie);
      gun = mesh(bake([soft(0.18, 0.24, 0.85, 0.06, "#3c4454", [0, 0, -0.3]), soft(0.13, 0.13, 0.4, 0.04, "#ffd23f", [0, 0.02, -0.82]), soft(0.14, 0.32, 0.17, 0.05, "#23212e", [0, -0.2, 0.02]), soft(0.08, 0.12, 0.3, 0.03, "#ff5a4a", [0, 0.17, -0.2])]), mat.gloss);
      kid.body.add(gun);
      st.scene.add(kid.root);
      shown = h.skin;
    }
    kid!.root.visible = true;
    kid!.root.rotation.set(0, 0, 0);
    if (!live() || h.auto) {
      // The demo skips the quiet opening.
      t = 48;
      own = { blaster: 3, blades: 2, bolt: 1 };
      for (let i = 0; i < 34; i++) {
        const a = rand(0, TAU), d = rand(6, 16);
        spawn(Math.random() < 0.75 ? 0 : 1, Math.cos(a) * d, Math.sin(a) * d);
      }
    } else for (let i = 0; i < 7; i++) spawn(0);
    scenery();
  }
  function bot() {
    let ax = 0, az = 0;
    for (const o of zs) {
      const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz) - KINDS[o.k].r;
      if (d > 6.5) continue;
      const f = 1.6 / Math.max(0.25, d) ** 2 + (d < 2.4 ? 1.5 : 0);
      ax += (dx / (d + 1)) * f;
      az += (dz / (d + 1)) * f;
      // Slide around rather than straight back.
      ax += (-dz / (d + 1)) * f * 0.55;
      az += (dx / (d + 1)) * f * 0.55;
    }
    for (const s of shots) if (s.foe) {
      const dx = px - s.x, dz = pz - s.z, d = Math.hypot(dx, dz);
      if (d < 4) {
        ax += (dx / d) * 2;
        az += (dz / d) * 2;
      }
    }
    let b = 1e9, gx = 0, gz = 0;
    for (const g of [...gems, ...drops]) {
      const d = Math.hypot(g.x - px, g.z - pz);
      if (d < b) {
        b = d;
        gx = (g.x - px) / (d || 1);
        gz = (g.z - pz) / (d || 1);
      }
    }
    if (b < 14) {
      ax += gx * 0.55;
      az += gz * 0.55;
    }
    const l = Math.hypot(ax, az);
    return l > 0.1 ? [ax / l, az / l] : [0, 0];
  }
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ"), sv = new THREE.Vector3(), col = new THREE.Color();

  return {
    reset,
    update(dt) {
      if (cards.length) {
        cardT += dt;
        const i = h.input;
        hover = cards.findIndex((_, k) => {
          const b = cardBox(k);
          return i.x > b.x && i.x < b.x + b.w && i.y > b.y && i.y < b.y + b.h;
        });
        if (h.auto) {
          if (cardT > 0.9) take([...cards].sort((a, b) => (["power", "blaster", "blades", "rocket"].includes(b) ? 1 : 0) - (["power", "blaster", "blades", "rocket"].includes(a) ? 1 : 0))[0]);
          return;
        }
        const n = ["1", "2", "3"].findIndex((d) => i.hit(`Digit${d}`, `Numpad${d}`));
        if (cardT > 0.3 && (cards[n] || (i.pressed && hover >= 0))) take(cards[n] ?? cards[hover]);
        return;
      }
      if (dead) {
        for (const o of zs) o.ph += dt * 4;
        return;
      }
      t += dt;
      safe -= dt;
      hurtT -= dt;
      recoil = Math.max(0, recoil - dt * 7);
      gemT -= dt;
      if (gemT < 0) gemN = 0;
      /* move */
      let mx = 0, mz = 0;
      if (h.auto) [mx, mz] = bot();
      else {
        pad.read(h.input, h.w);
        mx = pad.x;
        mz = pad.y;
      }
      const sp = 5.7 * (1 + lvl("boots") * 0.1);
      vx += (mx * sp - vx) * ease(14, dt);
      vz += (mz * sp - vz) * ease(14, dt);
      px += vx * dt;
      pz += vz * dt;
      cells.forEach((l) => l.forEach((o) => {
        if (!o.r) return;
        const dx = px - o.m.position.x, dz = pz - o.m.position.z, d = Math.hypot(dx, dz), r = o.r + 0.32;
        if (d < r && d > 0.001) {
          px = o.m.position.x + (dx / d) * r;
          pz = o.m.position.z + (dz / d) * r;
        }
      }));
      scenery();
      /* spawn */
      spawnT -= dt;
      const want = Math.min(185, 9 + t * 0.62);
      if (spawnT <= 0 && zs.length < want) {
        spawnT = Math.max(0.07, 0.75 - t * 0.0042);
        const r = Math.random();
        const k = t > 95 && r < 0.09 ? 3 : t > 60 && r < 0.17 ? 2 : t > 24 && r < 0.42 ? 1 : 0;
        spawn(k);
        if (t > 40 && Math.random() < 0.05) {
          // A pack arrives from one side.
          const a = rand(0, TAU);
          for (let i = 0; i < 7 + t / 25; i++) spawn(1, px + Math.cos(a) * 18 + rand(-2, 2), pz + Math.sin(a) * 18 + rand(-2, 2));
        }
      }
      if (t > nextBoss && !boss) {
        nextBoss = t + 75;
        waveN++;
        spawn(4);
        if (live()) {
          h.toast("Boss incoming!", true);
          h.sound.tone(90, 1, { type: "sawtooth", vol: 0.16, to: 55 });
        }
      }
      grid.clear();
      zs = zs.filter((o) => o.hp > 0);
      for (const o of zs) {
        const k = key(o.x, o.z), c = grid.get(k);
        if (c) c.push(o);
        else grid.set(k, [o]);
      }
      /* zombies */
      const fr = lvl("frost") ? 2.3 + lvl("frost") * 0.62 : 0;
      const tick = Math.floor(t * 3) !== Math.floor((t - dt) * 3);
      for (const o of zs) {
        const K = KINDS[o.k];
        o.born += dt;
        o.flash -= dt;
        o.cut -= dt;
        o.cold -= dt;
        const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz) || 1;
        if (d > 27) {
          // Left behind: come back in from the other side.
          o.x = px + (dx / d) * 18;
          o.z = pz + (dz / d) * 18;
          continue;
        }
        if (fr && d < fr + K.r) {
          o.cold = 0.25;
          if (tick) harm(o, 2.2 + lvl("frost") * 1.6);
        }
        let v = K.v * (1 + Math.min(0.4, t / 700)) * (o.cold > 0 ? 0.55 : 1);
        if (o.k === 3) {
          o.shoot -= dt;
          if (d < 9) v *= d < 6 ? -0.5 : 0.1;
          if (o.shoot < 0 && d < 13) {
            o.shoot = rand(2.4, 3.6);
            shoot(o.x, o.z, Math.atan2(-dx, -dz), 9, 0, true, 6.6);
          }
        }
        if (o.k === 4) {
          o.shoot -= dt;
          if (o.shoot < 0) {
            o.shoot = 3.4;
            const n = 8 + waveN * 2;
            for (let i = 0; i < n; i++) shoot(o.x, o.z, (i / n) * TAU + t, 12, 0, true, 5.6);
            st.shake = Math.max(st.shake, 0.18);
            if (live()) h.sound.thud(1.4);
          }
        }
        let sx = 0, sz = 0;
        near(o.x, o.z, K.r + 0.5, (p) => {
          if (p === o) return;
          const ex = o.x - p.x, ez = o.z - p.z, r = K.r + KINDS[p.k].r, l = Math.hypot(ex, ez) || 0.01;
          if (l < r * 0.95) {
            const f = ((r * 0.95 - l) / l) * (KINDS[p.k].r >= K.r ? 1 : 0.2);
            sx += ex * f;
            sz += ez * f;
          }
        });
        o.vx *= Math.exp(-6 * dt);
        o.vz *= Math.exp(-6 * dt);
        o.x += ((dx / d) * v + o.vx + sx * 7) * dt;
        o.z += ((dz / d) * v + o.vz + sz * 7) * dt;
        o.ph += dt * v * 2.6;
        let df = Math.atan2(-dx, -dz) - o.face;
        df = ((((df + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        o.face += df * ease(8, dt);
        if (d < K.r + 0.42 && safe <= 0 && hurtT <= 0) {
          hp -= K.hurt * (1 + t / 300);
          hurtT = 0.38;
          st.shake = Math.max(st.shake, 0.22);
          vx -= (dx / d) * -6;
          vz -= (dz / d) * -6;
          st.bits.burst(px, 1.1, pz, ["#ff3b5c", "#ffffff"], 8, 4, 0.15, 0.4);
          if (live()) h.sound.tone(190, 0.16, { type: "sawtooth", vol: 0.12, to: 80 });
        }
      }
      /* weapons */
      const ready = (u: Up, wait: number) => {
        if (!lvl(u)) return false;
        cd[u] = (cd[u] ?? 0.3) - dt;
        if (cd[u]! > 0) return false;
        cd[u] = wait * haste();
        return true;
      };
      const foe = closest(px, pz, 12);
      if (foe) {
        let df = Math.atan2(-(foe.x - px), -(foe.z - pz)) - aim;
        df = ((((df + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        aim += df * ease(22, dt);
      } else if (Math.hypot(vx, vz) > 1) {
        let df = Math.atan2(-vx, -vz) - aim;
        df = ((((df + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        aim += df * ease(10, dt);
      }
      const bl = lvl("blaster");
      if (foe && ready("blaster", bl >= 6 ? 0.2 : 0.36)) {
        const n = [0, 1, 1, 2, 2, 3, 5][bl], a = Math.atan2(-(foe.x - px), -(foe.z - pz));
        for (let i = 0; i < n; i++) shoot(px - Math.sin(aim) * 0.8, pz - Math.cos(aim) * 0.8, a + (i - (n - 1) / 2) * 0.13, [0, 10, 11, 11, 17, 18, 20][bl], bl >= 2 ? 1 + (bl >= 5 ? 1 : 0) : 0);
        recoil = 1;
        if (live()) h.sound.tone(rand(500, 560), 0.06, { type: "square", vol: 0.03, to: 190 });
      }
      const nb = lvl("blades") ? lvl("blades") + 1 : 0;
      while (sawP.live.length < nb) sawP.add(0, 0.7, 0);
      sawP.live.forEach((m, i) => {
        const a = t * (2.5 + lvl("blades") * 0.16) + (i / nb) * TAU, r = 2.0 + lvl("blades") * 0.17;
        m.position.set(px + Math.cos(a) * r, 0.75, pz + Math.sin(a) * r);
        m.rotation.y = t * 18;
        near(m.position.x, m.position.z, 1, (o) => {
          const d = Math.hypot(o.x - m.position.x, o.z - m.position.z);
          if (o.cut <= 0 && d < KINDS[o.k].r + 0.5) {
            o.cut = 0.34;
            harm(o, 9 + lvl("blades") * 3.4, ((o.x - px) / 2) * 3, ((o.z - pz) / 2) * 3);
          }
        });
      });
      if (zs.length && ready("bolt", 2)) {
        const seen = zs.filter((o) => Math.hypot(o.x - px, o.z - pz) < 11);
        for (let i = 0; i < lvl("bolt") && seen.length; i++) {
          const o = seen.splice(Math.floor(rand(0, seen.length)), 1)[0];
          zaps.push({ m: boltP.add(o.x, 0, o.z, rand(0, 6)), t: 0.22 });
          const { x, z } = o;
          blast(x, z, 1.4, 26 + lvl("bolt") * 7, "#bff2ff");
          st.bits.burst(x, 0.3, z, ["#bff2ff", "#ffffff"], 7, 5, 0.13, 0.35);
        }
        if (live()) h.sound.noise(0.25, { f: 5000, to: 700, vol: 0.16 });
      }
      if (zs.length && ready("rocket", 2.3)) {
        const L = lvl("rocket"), n = 1 + Math.floor((L - 1) / 2);
        for (let i = 0; i < n; i++) {
          let best: Z | null = null, bs = -1;
          for (let k = 0; k < 9; k++) {
            const o = pick(zs);
            if (Math.hypot(o.x - px, o.z - pz) > 11) continue;
            let c = 0;
            near(o.x, o.z, 2.4, () => void c++);
            if (c > bs) {
              bs = c;
              best = o;
            }
          }
          if (best) rockets.push({ m: rocketP.add(px, 1.5, pz), x0: px, z0: pz, x: best.x + rand(-0.4, 0.4), z: best.z + rand(-0.4, 0.4), t: -i * 0.12, d: 0.62 });
        }
        if (live()) h.sound.noise(0.3, { f: 700, to: 2600, type: "bandpass", vol: 0.14 });
      }
      for (const r of [...rockets]) {
        r.t += dt;
        const k = clamp(r.t / r.d, 0, 1), x = r.x0 + (r.x - r.x0) * k, z = r.z0 + (r.z - r.z0) * k, y = 1.5 * (1 - k) + Math.sin(k * Math.PI) * 4;
        r.m.lookAt(r.m.position.x * 2 - x, r.m.position.y * 2 - y, r.m.position.z * 2 - z);
        r.m.position.set(x, y, z);
        if (Math.random() < 0.7) st.bits.one(x, y, z, 0, 0.5, 0, pick(["#ffd23f", "#dfe5ef"]), 0.2, 0.35, 0, 1);
        if (k >= 1) {
          const R = 2.1 + Math.floor(lvl("rocket") / 2) * 0.45;
          blast(r.x, r.z, R, 34 + lvl("rocket") * 8);
          st.bits.burst(r.x, 0.5, r.z, ["#ffd23f", "#ff7a1a", "#ff4a1f", "#ffffff"], 20, 7, 0.32, 0.55, 8);
          st.shake = Math.max(st.shake, 0.12);
          if (live()) h.sound.noise(0.35, { f: 1500, to: 90, vol: 0.28 });
          rocketP.remove(r.m);
          rockets.splice(rockets.indexOf(r), 1);
        }
      }
      if (lvl("drone")) {
        dronX += (px + Math.sin(t * 1.3) * 2 - dronX) * ease(4, dt);
        dronZ += (pz + Math.cos(t * 1.3) * 2 - dronZ) * ease(4, dt);
        const o = closest(dronX, dronZ, 10);
        if (o) droneM.rotation.y = Math.atan2(-(o.x - dronX), -(o.z - dronZ));
        if (o && ready("drone", 0.5 - lvl("drone") * 0.06)) shoot(dronX, dronZ, droneM.rotation.y, 7 + lvl("drone") * 3, 0);
      }
      /* shots */
      for (const s of shots) {
        s.life -= dt;
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        if (s.foe) {
          if (Math.hypot(s.x - px, s.z - pz) < 0.62 && safe <= 0) {
            s.life = 0;
            hp -= s.dmg;
            st.shake = Math.max(st.shake, 0.2);
            st.bits.burst(px, 1, pz, ["#c8ff3a", "#ffffff"], 10, 4, 0.16, 0.4);
            if (live()) h.sound.tone(190, 0.16, { type: "sawtooth", vol: 0.12, to: 80 });
          }
        } else near(s.x, s.z, 1.9, (o) => {
          if (s.hit.includes(o) || Math.hypot(o.x - s.x, o.z - s.z) > KINDS[o.k].r + 0.28) return;
          s.hit.push(o);
          harm(o, s.dmg, s.vx * 0.16, s.vz * 0.16);
          st.bits.one(s.x, 1, s.z, rand(-2, 2), 2, rand(-2, 2), "#fff3a0", 0.18, 0.2, 5);
          if (s.pierce-- <= 0) {
            s.life = 0;
            return true;
          }
        });
      }
      shots = shots.filter((s) => s.life > 0);
      /* loot */
      const reach = 2.1 * (1 + lvl("magnet") * 0.5);
      for (const g of gems) {
        const dx = px - g.x, dz = pz - g.z, d = Math.hypot(dx, dz);
        if (d < reach || g.pull) {
          g.pull = Math.min(24, (g.pull || 3) + dt * 34);
          g.x += (dx / (d || 1)) * Math.min(d, g.pull * dt);
          g.z += (dz / (d || 1)) * Math.min(d, g.pull * dt);
          if (d < 0.6) {
            xp += g.v;
            g.v = 0;
            gemT = 0.6;
            if (live()) h.sound.tone(700 * 2 ** (Math.min(gemN++, 14) / 24), 0.06, { type: "triangle", vol: 0.09 });
          }
        }
      }
      gems = gems.filter((g) => g.v > 0);
      if (gems.length > 250) {
        // Fold the oldest crystals into one so nothing earned is lost.
        const old = gems.splice(0, 40);
        gems.push({ x: old[39].x, z: old[39].z, y: 0.5, pull: 0, v: old.reduce((a, g) => a + g.v, 0) });
      }
      for (const o of [...drops]) {
        const d = Math.hypot(px - o.x, pz - o.z);
        o.m.rotation.y = t * 2;
        o.m.position.y = o.k === "chest" ? 0 : 0.55 + Math.sin(t * 4 + o.x) * 0.1 - (o.k === "food" ? 0.35 : 0);
        if (d > (o.k === "chest" ? 1.3 : 1)) continue;
        drops.splice(drops.indexOf(o), 1);
        o.p.remove(o.m);
        if (o.k === "coin") {
          h.coin();
          h.sound.coin(2);
        } else if (o.k === "food") {
          hp = Math.min(maxHp, hp + 30);
          if (live()) h.sound.pop(10);
          nums.push({ x: px, y: 2.4, z: pz, s: "+30", t: 0.9, c: "#7dff8a", big: true });
        } else {
          st.bits.burst(o.x, 1, o.z, ["#ffd23f", "#ffffff", "#ff4f7b", "#6ff7ff"], 40, 8, 0.24, 1);
          queue += 2;
          if (live()) h.sound.winner();
        }
      }
      while (xp >= need()) {
        xp -= need();
        lv++;
        queue++;
        if (live()) h.sound.winner();
      }
      if (queue > 0 && !cards.length) deal();
      if (hp <= 0) {
        hp = 0;
        dead = true;
        st.shake = 0.6;
        const o = OUTFITS[h.skin] ?? OUTFITS.rookie;
        st.bits.burst(px, 1, pz, [o.top, o.legs, o.skin], 34, 6, 0.24, 1);
        h.sound.boom();
        h.over(`Survived ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`);
      }
      h.score(pts);
      h.stat(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")} · Level ${lv}`);
    },
    draw(dt) {
      const d = Math.min(dt || 0.016, 1 / 30);
      if (kid && gun) {
        const sp = Math.hypot(vx, vz);
        kid.root.position.set(px, 0, pz);
        if (dead) {
          kid.root.rotation.x += (Math.PI / 2 - kid.root.rotation.x) * ease(8, d);
          kid.root.position.y = 0.2;
        } else {
          kid.root.rotation.y = aim;
          if (!cards.length) step += sp * d * 2;
          kid.run(sp > 0.6 ? step : 0, sp > 0.6 ? 0.9 : 0);
          kid.arms[0].rotation.set(1.25, 0, 0.45);
          kid.arms[1].rotation.set(1.3, 0, -0.3);
          kid.fore.forEach((f) => (f.rotation.x = 0.35));
          kid.root.visible = safe <= 0 || Math.floor(t * 14) % 2 === 0 || cards.length > 0;
        }
        gun.position.set(0.05, 0.36, -0.52 + recoil * 0.14);
        gun.rotation.x = 0.18 + recoil * 0.16;
      }
      const n = KINDS.map(() => 0);
      for (const o of zs) {
        if (o.hp <= 0) continue;
        const K = KINDS[o.k], i = n[o.k]++, s = K.scale * Math.min(1, o.born * 4 + 0.05);
        const sq = o.flash > 0 ? 0.88 : 1;
        m4.compose(v3.set(o.x, Math.abs(Math.sin(o.ph)) * 0.1 * s, o.z), q.setFromEuler(e.set(-0.08 + Math.sin(o.ph * 2) * 0.05, o.face, Math.sin(o.ph) * 0.15)), sv.set(s / sq, s * sq, s / sq));
        inst[o.k].setMatrixAt(i, m4);
        inst[o.k].setColorAt(i, o.flash > 0 ? col.setRGB(3.2, 3.2, 3.2) : o.cold > 0 ? col.setRGB(0.6, 0.95, 1.7) : col.setRGB(1, 1, 1));
      }
      inst.forEach((m, i) => {
        m.count = n[i];
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor!.needsUpdate = true;
      });
      let a = 0, b = 0;
      for (const s of shots) {
        if (s.foe ? b >= 60 : a >= 160) continue;
        m4.compose(v3.set(s.x, 1, s.z), q.setFromEuler(e.set(0, Math.atan2(-s.vx, -s.vz), 0)), sv.setScalar(1));
        if (s.foe) spitM.setMatrixAt(b++, m4);
        else shotM.setMatrixAt(a++, m4);
      }
      shotM.count = a;
      spitM.count = b;
      shotM.instanceMatrix.needsUpdate = spitM.instanceMatrix.needsUpdate = true;
      gems.slice(-260).forEach((g, i) => {
        m4.compose(v3.set(g.x, 0.42 + Math.sin(t * 4 + g.x * 3) * 0.08, g.z), q.setFromEuler(e.set(0, t * 2.4 + g.z, 0)), sv.setScalar(g.v > 20 ? 2 : g.v > 3 ? 1.5 : 1));
        xpM.setMatrixAt(i, m4);
        xpM.setColorAt(i, col.set(g.v > 20 ? "#ff6fae" : g.v > 3 ? "#ffc21a" : g.v > 1 ? "#4db8ff" : "#4dff9a"));
      });
      xpM.count = Math.min(260, gems.length);
      xpM.instanceMatrix.needsUpdate = xpM.instanceColor!.needsUpdate = true;
      for (const z of [...zaps]) {
        z.t -= d;
        z.m.scale.set(Math.max(0.05, z.t * 5), 1, 1);
        if (z.t <= 0) {
          boltP.remove(z.m);
          zaps.splice(zaps.indexOf(z), 1);
        }
      }
      for (const r of [...rings]) {
        r.t -= d;
        const k = clamp(1 - r.t / 0.35, 0, 1);
        r.m.scale.setScalar(Math.max(0.01, r.r * (0.3 + 0.7 * Math.sqrt(k))));
        (r.m.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
        if (r.t <= 0) {
          ringP.remove(r.m);
          rings.splice(rings.indexOf(r), 1);
        }
      }
      const fr = lvl("frost") ? 2.3 + lvl("frost") * 0.62 : 0;
      frostM.visible = frostR.visible = fr > 0;
      for (const m of [frostM, frostR]) {
        m.position.set(px, 0.05, pz);
        m.scale.setScalar((fr || 1) * (1 + Math.sin(t * 3) * 0.02));
      }
      droneM.visible = lvl("drone") > 0;
      droneM.position.set(dronX, 2.3 + Math.sin(t * 5) * 0.12, dronZ);
      ground.position.set(Math.round(px / TILE) * TILE, 0, Math.round(pz / TILE) * TILE);
      lamp.position.set(px, 4.2, pz + 0.5);
      const tall = st.cam.aspect < 1, f = tall ? 0.98 : 1;
      st.cam.position.set(px, 18.5 * f, pz + 12.4 * f);
      st.cam.lookAt(px, 0.6, pz - 0.4);
      st.follow(px, 0, pz - 2);
      glow.render(cards.length ? 0 : dt);

      ui.clear(dt);
      const g = ui.g, W = ui.w, H = ui.h;
      const proj = (x: number, y: number, z: number) => {
        v3.set(x, y, z).project(st.cam);
        return [(v3.x * 0.5 + 0.5) * W, (-v3.y * 0.5 + 0.5) * H];
      };
      for (const o of nums) {
        o.t -= cards.length ? 0 : d;
        o.y += d * 1.8;
        const [x, y] = proj(o.x, o.y, o.z);
        g.globalAlpha = clamp(o.t * 4, 0, 1);
        label(g, o.s, x, y, o.big ? 25 : 17, o.c);
      }
      g.globalAlpha = 1;
      nums = nums.filter((o) => o.t > 0);
      if (!dead) {
        const [x, y] = proj(px, 0, pz + 0.75);
        meter(ui, x - 31, y, 62, 11, hp / maxHp, hp / maxHp < 0.3 ? "#ff3b5c" : "#4ddb6a");
      }
      if (hurtT > 0.1) {
        const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62);
        gr.addColorStop(0, "rgba(255,40,70,0)");
        gr.addColorStop(1, `rgba(255,40,70,${clamp(hurtT * 1.4, 0, 0.5)})`);
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      }
      if (h.phase !== "ready" && !h.clean) {
        const w = Math.min(420, W * 0.6);
        meter(ui, (W - w) / 2, 58, w, 15, xp / need(), "#4db8ff");
        if (boss) {
          const bw = Math.min(360, W * 0.7);
          meter(ui, (W - bw) / 2, 98, bw, 18, boss.hp / boss.max, "#ff4f5e");
          label(g, "Zombie King", W / 2, 90, 19, "#ffffff");
        }
        if (!cards.length && !h.auto) pad.draw(ui, h.input);
        if (t < 5 && h.phase === "play" && !h.auto) label(g, h.input.touch ? "Drag to move. Guns fire by themselves." : "WASD to move. Guns fire by themselves.", W / 2, H * 0.84, Math.min(24, W * 0.045));
      }
      if (cards.length && !(h.phase === "ready")) {
        const k = clamp(cardT * 5, 0, 1);
        g.fillStyle = `rgba(18,10,40,${0.62 * k})`;
        g.fillRect(0, 0, W, H);
        const top = cardBox(0).y;
        label(g, "Level up! Pick one", W / 2, top - 34, Math.min(38, W * 0.08), "#ffd23f");
        cards.forEach((u, i) => {
          const c = cardBox(i), U = UPS[u], l = lvl(u) + 1, on = hover === i && !h.input.touch;
          const y = c.y + (1 - clamp(cardT * 6 - i * 0.35, 0, 1)) * 60 - (on ? 7 : 0);
          rr(g, c.x, y + 6, c.w, c.h, 20);
          g.fillStyle = "rgba(0,0,0,.4)";
          g.fill();
          rr(g, c.x, y, c.w, c.h, 20);
          g.fillStyle = on ? "#ffffff" : "#f6f2ff";
          g.fill();
          g.lineWidth = 5;
          g.strokeStyle = U.color;
          g.stroke();
          const ix = c.row ? c.x + 50 : c.x + c.w / 2, iy = c.row ? y + c.h / 2 : y + c.h * 0.24, R = c.row ? 32 : Math.min(42, c.h * 0.17);
          disc(g, ix, iy, R, U.color);
          glyph(u, ix, iy, R * 0.95);
          const tx = c.row ? c.x + 96 : c.x + c.w / 2, al: CanvasTextAlign = c.row ? "left" : "center";
          label(g, U.name, tx, c.row ? y + 28 : y + c.h * 0.5, c.row ? 21 : 23, "#1a1626", "", al);
          for (let q = 0; q < U.max; q++) disc(g, c.row ? tx + 6 + q * 15 : tx + (q - (U.max - 1) / 2) * 16, c.row ? y + 48 : y + c.h * 0.6, 5, q < l ? U.color : "#d3cce6");
          g.fillStyle = "#4a4366";
          g.font = `600 ${c.row ? 14 : 15}px system-ui, sans-serif`;
          g.textAlign = al;
          g.textBaseline = "middle";
          const words = U.text(l).split(" "), max = c.row ? c.w - 112 : c.w - 28;
          let line = "", ly = c.row ? y + 70 : y + c.h * 0.72;
          for (const wd of words) {
            if (g.measureText(line + " " + wd).width > max && line) {
              g.fillText(line, tx, ly);
              ly += c.row ? 17 : 20;
              line = wd;
            } else line = line ? `${line} ${wd}` : wd;
          }
          g.fillText(line, tx, ly);
          if (!h.input.touch && !c.row) {
            disc(g, c.x + 22, y + 22, 13, "#1a1626");
            label(g, String(i + 1), c.x + 22, y + 23, 16, "#ffffff", "");
          }
        });
      }
      function glyph(u: Up, x: number, y: number, s: number) {
        g.save();
        g.translate(x, y);
        g.scale(s / 24, s / 24);
        g.fillStyle = g.strokeStyle = "#1a1626";
        g.lineWidth = 4;
        g.lineCap = g.lineJoin = "round";
        const poly = (p: number[][]) => {
          g.beginPath();
          p.forEach(([a2, b2]) => g.lineTo(a2, b2));
          g.closePath();
          g.fill();
        };
        if (u === "blaster") poly([[-15, -6], [15, -6], [15, 1], [-2, 1], [-5, 12], [-13, 12], [-10, 1], [-15, 1]]);
        else if (u === "blades") {
          g.beginPath();
          for (let i = 0; i < 16; i++) g.lineTo(Math.cos((i / 16) * TAU) * (i % 2 ? 11 : 17), Math.sin((i / 16) * TAU) * (i % 2 ? 11 : 17));
          g.closePath();
          g.fill();
          disc(g, 0, 0, 4, UPS[u].color);
        } else if (u === "bolt") poly([[4, -17], [-11, 3], [-1, 3], [-4, 17], [11, -4], [1, -4]]);
        else if (u === "rocket") {
          g.rotate(0.78);
          poly([[0, -17], [7, -7], [7, 9], [12, 15], [-12, 15], [-7, 9], [-7, -7]]);
        } else if (u === "drone") {
          g.fillRect(-7, -4, 14, 9);
          for (const a2 of [-12, 12]) {
            g.fillRect(a2 - 7, -10, 14, 3.5);
            g.fillRect(a2 - 1.5, -8, 3, 6);
          }
        } else if (u === "frost") {
          for (let i = 0; i < 3; i++) {
            g.rotate(Math.PI / 3);
            g.beginPath();
            g.moveTo(-15, 0);
            g.lineTo(15, 0);
            g.moveTo(9, -5);
            g.lineTo(13, 0);
            g.lineTo(9, 5);
            g.stroke();
          }
        } else if (u === "power") poly([[0, -16], [14, 0], [6, 0], [6, 15], [-6, 15], [-6, 0], [-14, 0]]);
        else if (u === "haste") {
          g.beginPath();
          g.arc(0, 0, 13, 0, TAU);
          g.moveTo(0, -7);
          g.lineTo(0, 0);
          g.lineTo(6, 3);
          g.stroke();
        } else if (u === "boots") poly([[-8, -14], [2, -14], [2, 2], [14, 6], [14, 13], [-8, 13]]);
        else if (u === "heart") {
          g.beginPath();
          g.moveTo(0, 14);
          g.bezierCurveTo(-24, -4, -12, -20, 0, -8);
          g.bezierCurveTo(12, -20, 24, -4, 0, 14);
          g.fill();
        } else {
          g.lineWidth = 8;
          g.lineCap = "butt";
          g.beginPath();
          g.arc(0, -1, 9, 0, Math.PI);
          g.moveTo(-9, -1);
          g.lineTo(-9, -13);
          g.moveTo(9, -1);
          g.lineTo(9, -13);
          g.stroke();
        }
        g.restore();
      }
    },
    revive() {
      dead = false;
      hp = maxHp;
      safe = 3;
      shots = shots.filter((s) => !s.foe);
      if (kid) kid.root.rotation.x = 0;
      blast(px, pz, 9, 60);
    },
    poster() {
      cards = [];
      queue = 0;
      dead = false;
      safe = 0;
      nums = [];
      gems = [];
      shots = [];
      rockets.forEach((r) => rocketP.remove(r.m));
      rockets = [];
      zaps.forEach((r) => boltP.remove(r.m));
      zaps = [];
      cells.forEach((l) => l.forEach((o) => {
        const dx = o.m.position.x - px, dz = o.m.position.z - pz;
        if (Math.hypot(dx, dz) < 3.2 || (dz > 0 && dz < 9 && Math.abs(dx) < 4)) o.m.visible = false;
      }));
      zs = [];
      vx = 2;
      vz = 0;
      hurtT = 0;
      own = { blaster: 1 };
      sawP.clear();
      const put = (k: number, x: number, z: number) => {
        spawn(k, px + x, pz + z);
        const o = zs[zs.length - 1];
        o.born = 1;
        o.face = Math.atan2(x, z);
        o.flash = 0;
      };
      [[0, -2.5, -1.7], [1, 2.4, -1.9], [2, 0.5, -4], [0, -4, -3.6], [3, 3.9, -3.8], [0, -1.7, -4.6], [1, 2.3, -6], [0, -5.6, -6], [0, 5.8, -6.4], [2, -3, -8], [0, 0.6, -8], [1, 4, -9], [0, 7.4, -9], [0, -7.6, -9]].forEach(([k, x, z]) => put(k, x, z));
      aim = 2.6;
      this.draw(0);
      if (kid) {
        kid.root.visible = true;
        kid.root.rotation.y = 2.75;
        kid.head.rotation.y = -0.15;
      }
      lamp.position.set(px + 1, 3, pz + 2.5);
      st.cam.position.set(px + 0.5, 2.7, pz + 4.6);
      st.cam.lookAt(px + 0.1, 1.05, pz - 1.4);
      st.bits.update(9);
      st.r.render(st.scene, st.cam);
      ui.clear(0);
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      glow.resize(w, hh, d);
      ui.resize(w, hh, d);
    },
    destroy() {
      glow.destroy();
      st.destroy();
      ui.destroy();
    },
  };
}
