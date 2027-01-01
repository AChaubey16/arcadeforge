import { Stage, THREE, bake, cyl, mat, mesh, soft, tex } from "../kit/three";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import { COL, NAME } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 92, root: 41, mood: "minor", chords: [0, 3, 4, 0], lead: [0, -1, 2, 4, -1, 3, 2, -1, 4, -1, 5, 4, 2, -1, 0, -1] };

/** Half table, ball radius, gaps left for the corner and middle pockets. */
const X = 50, Z = 25, R = 1.9, CG = 4.3, MG = 3.8, DEC = 13, STEP = 1 / 240, VMAX = 245;
const HUE = ["#f7f4ea", "#f8c21c", "#1f5fd8", "#e5352b", "#6a35b8", "#f47a1f", "#148a4a", "#8e2430", "#17161c"];
const POCKETS = [[-X - 1.3, -Z - 1.3, 3.4], [X + 1.3, -Z - 1.3, 3.4], [-X - 1.3, Z + 1.3, 3.4], [X + 1.3, Z + 1.3, 3.4], [0, -Z - 2.5, 3.2], [0, Z + 2.5, 3.2]];
const CUES: Record<string, [string, string, string]> = { maple: ["#e8b977", "#7a3b1d", "#f4f1e8"], neon: ["#ff4fa3", "#241b3a", "#7ce7ff"], ocean: ["#4bb8ff", "#123c7a", "#ffffff"], royal: ["#ffd23f", "#5a189a", "#ffffff"] };
interface Foe { name: string; err: number; look: number; cloth: string; wood: string; face: string }
const FOES: Foe[] = [
  { name: "Milo", err: 0.034, look: 5, cloth: "#1f9d63", wood: "#8a4a26", face: "#ffb01f" },
  { name: "Tilda", err: 0.026, look: 7, cloth: "#1f86c9", wood: "#6d3a22", face: "#ff8ad1" },
  { name: "Boz", err: 0.02, look: 9, cloth: "#c2413f", wood: "#4a2a1f", face: "#8fd14a" },
  { name: "Duchess", err: 0.0155, look: 12, cloth: "#7a45c9", wood: "#3b2430", face: "#c9b6f2" },
  { name: "Sprocket", err: 0.012, look: 15, cloth: "#148f8a", wood: "#8a4a26", face: "#7ce7ff" },
  { name: "Old Fitz", err: 0.0095, look: 18, cloth: "#2f7d3b", wood: "#5b3420", face: "#d9d3c4" },
  { name: "Vesper", err: 0.0075, look: 22, cloth: "#2b4fc7", wood: "#2a2036", face: "#ff6f4f" },
  { name: "Knox", err: 0.0058, look: 26, cloth: "#a83279", wood: "#2f1f1a", face: "#5b8def" },
  { name: "Marble", err: 0.0043, look: 32, cloth: "#3a4358", wood: "#8a4a26", face: "#f4f4f4" },
  { name: "The King", err: 0.003, look: 40, cloth: "#8f1d2c", wood: "#1f1720", face: "#ffd23f" },
];

interface Ball { n: number; x: number; z: number; vx: number; vz: number; on: boolean }
interface World { balls: Ball[]; sx: number; sz: number; side: number; top: number; first: number; potted: number[]; rail: boolean }
type Hit = (kind: "ball" | "rail" | "pocket", v: number, b: Ball) => void;

/** Cushion noses: long straights plus the angled jaws of each pocket. */
const WALLS: [number, number, number, number][] = [];
for (const s of [-1, 1]) {
  for (const e of [-1, 1]) {
    WALLS.push([e * MG, s * Z, e * (X - CG), s * Z], [e * MG, s * Z, e * (MG - 0.7), s * (Z + 3)], [e * (X - CG), s * Z, e * (X - CG + 2.6), s * (Z + 2.9)]);
    WALLS.push([s * X, e * (Z - CG), s * (X + 2.9), e * (Z - CG + 2.6)]);
  }
  WALLS.push([s * X, -Z + CG, s * X, Z - CG]);
}

function advance(w: World, dt: number, hit?: Hit) {
  const B = w.balls;
  let moving = false;
  for (const b of B) {
    if (!b.on) continue;
    if (b.n === 0 && (w.sx || w.sz)) {
      // Spin still biting the cloth after contact.
      const k = Math.min(1, dt * 5.5);
      b.vx += w.sx * k;
      b.vz += w.sz * k;
      w.sx *= 1 - k;
      w.sz *= 1 - k;
      if (Math.hypot(w.sx, w.sz) < 0.3) w.sx = w.sz = 0;
    }
    const v = Math.hypot(b.vx, b.vz);
    if (v < 0.02) continue;
    moving = true;
    const q = Math.max(0, v - (DEC + v * 0.09) * dt) / v;
    b.vx *= q;
    b.vz *= q;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
  }
  if (!moving) return false;
  for (let i = 0; i < B.length; i++) {
    const a = B[i];
    if (!a.on) continue;
    const am = a.vx !== 0 || a.vz !== 0;
    for (let j = i + 1; j < B.length; j++) {
      const c = B[j];
      if (!c.on || (!am && c.vx === 0 && c.vz === 0)) continue;
      const dx = c.x - a.x, dz = c.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, o = (2 * R - d) / 2;
      a.x -= nx * o;
      a.z -= nz * o;
      c.x += nx * o;
      c.z += nz * o;
      const vn = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
      if (vn <= 0) continue;
      if (a.n === 0 && w.first === 0) {
        w.first = c.n;
        const v = Math.hypot(a.vx, a.vz), k = (0.16 + w.top * 0.62) * (vn / (v || 1));
        w.sx = a.vx * k;
        w.sz = a.vz * k;
      }
      const p = vn * 0.975;
      a.vx -= nx * p;
      a.vz -= nz * p;
      c.vx += nx * p;
      c.vz += nz * p;
      hit?.("ball", vn, a);
    }
    if (!am) continue;
    for (const p of POCKETS) {
      if (Math.hypot(a.x - p[0], a.z - p[1]) < p[2]) {
        a.on = false;
        w.potted.push(a.n);
        hit?.("pocket", Math.hypot(a.vx, a.vz), a);
        break;
      }
    }
    if (!a.on || (Math.abs(a.x) < X - R && Math.abs(a.z) < Z - R)) continue;
    for (const [x1, z1, x2, z2] of WALLS) {
      const ex = x2 - x1, ez = z2 - z1, u = clamp(((a.x - x1) * ex + (a.z - z1) * ez) / (ex * ex + ez * ez), 0, 1), dx = a.x - x1 - ex * u, dz = a.z - z1 - ez * u, d = Math.hypot(dx, dz);
      if (d >= R || d === 0) continue;
      const nx = dx / d, nz = dz / d, vn = a.vx * nx + a.vz * nz;
      a.x += nx * (R - d);
      a.z += nz * (R - d);
      if (vn >= 0) continue;
      a.vx -= nx * vn * 1.78;
      a.vz -= nz * vn * 1.78;
      if (a.n === 0) {
        if (w.side) {
          a.vx += -nz * -vn * w.side * 0.45;
          a.vz += nx * -vn * w.side * 0.45;
          w.side *= 0.55;
        }
        w.sx = w.sz = 0;
      }
      if (w.first) w.rail = true;
      hit?.("rail", -vn, a);
    }
    // Nothing may leave the table except through a pocket.
    if (Math.abs(a.x) > X + 4 || Math.abs(a.z) > Z + 5) {
      a.on = false;
      w.potted.push(a.n);
      hit?.("pocket", 10, a);
    }
  }
  return true;
}
const kind = (n: number) => (n === 8 ? 0 : n < 8 ? 1 : 2);

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#2a2140", "#1b1530"], fog: [800, 900], fov: 26, sun: { dir: [-40, 62, -34], area: 66, power: 2.3 }, ambient: { sky: "#fff6ea", ground: "#6a5a80", power: 1.15 } });
  const ui = new Overlay(h), S = st.scene;
  /* room: a rug on floorboards */
  const boards = tex(512, 512, (g) => {
    const q = seeded(6);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = ["#4a3350", "#523957", "#442f4a", "#4d3653"][i % 4];
      g.fillRect(0, i * 64, 512, 64);
      g.fillStyle = "rgba(0,0,0,.28)";
      g.fillRect(0, i * 64, 512, 3);
      g.fillRect((q() * 512) | 0, i * 64, 3, 64);
      g.strokeStyle = "rgba(255,255,255,.04)";
      for (let k = 0; k < 6; k++) {
        const y = i * 64 + 8 + q() * 50;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(170, y + 6, 340, y - 6, 512, y);
        g.stroke();
      }
    }
  });
  boards.repeat.set(5, 5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: boards, roughness: 0.8 }));
  floor.position.y = -34;
  floor.receiveShadow = true;
  S.add(floor);
  const table = new THREE.Group();
  S.add(table);
  let clothKey = "";
  function furnish() {
    const f = foe();
    if (clothKey === f.name) return;
    clothKey = f.name;
    table.clear();
    const c = new THREE.Color(f.cloth), dark = "#" + c.clone().multiplyScalar(0.72).getHexString(), wood = f.wood, woodHi = "#" + new THREE.Color(wood).lerp(new THREE.Color("#ffd9a8"), 0.16).getHexString();
    const felt = tex(1024, 512, (g) => {
      g.fillStyle = f.cloth;
      g.fillRect(0, 0, 1024, 512);
      const v = g.createRadialGradient(512, 256, 60, 512, 256, 620);
      v.addColorStop(0, "rgba(255,255,255,.17)");
      v.addColorStop(1, "rgba(0,0,0,.24)");
      g.fillStyle = v;
      g.fillRect(0, 0, 1024, 512);
      const q = seeded(2);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = q() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.045)";
        g.fillRect(q() * 1024, q() * 512, 2, 1);
      }
      g.strokeStyle = "rgba(255,255,255,.3)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(256, 0);
      g.lineTo(256, 512);
      g.stroke();
      g.fillStyle = "rgba(255,255,255,.5)";
      for (const x of [256, 768]) {
        g.beginPath();
        g.arc(x, 256, 4, 0, 7);
        g.fill();
      }
    });
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(X * 2 + 7, Z * 2 + 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.96 }));
    bed.receiveShadow = true;
    table.add(bed);
    // Cushions, each a flat wedge.
    const rails: THREE.BufferGeometry[] = [];
    const wedge = (pts: [number, number][], y: number, col: string) => {
      const s = new THREE.Shape();
      pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
      const g = new THREE.ExtrudeGeometry(s, { depth: y, bevelEnabled: false }).rotateX(-Math.PI / 2).toNonIndexed(), n = g.attributes.position.count, k = new THREE.Color(col), a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) k.toArray(a, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(a, 3));
      g.deleteAttribute("uv");
      return g;
    };
    const clothTop = "#" + c.clone().lerp(new THREE.Color("#ffffff"), 0.1).getHexString();
    for (const s of [-1, 1]) for (const e of [-1, 1]) {
      const p: [number, number][] = [[e * MG, s * Z], [e * (X - CG), s * Z], [e * (X - CG + 2.6), s * (Z + 2.9)], [e * (MG - 0.7), s * (Z + 2.9)]], n: [number, number][] = [[e * MG, s * Z], [e * (X - CG), s * Z], [e * (X - CG + 0.55), s * (Z + 0.6)], [e * (MG - 0.1), s * (Z + 0.6)]];
      rails.push(wedge(s * e > 0 ? p : p.reverse(), 1.9, clothTop), wedge(s * e > 0 ? n : n.reverse(), 1.94, dark));
    }
    for (const s of [-1, 1]) {
      const p: [number, number][] = [[s * X, -Z + CG], [s * X, Z - CG], [s * (X + 2.9), Z - CG + 2.6], [s * (X + 2.9), -Z + CG - 2.6]], n: [number, number][] = [[s * X, -Z + CG], [s * X, Z - CG], [s * (X + 0.6), Z - CG + 0.55], [s * (X + 0.6), -Z + CG - 0.55]];
      rails.push(wedge(s < 0 ? p : p.reverse(), 1.9, clothTop), wedge(s < 0 ? n : n.reverse(), 1.94, dark));
    }
    table.add(mesh(bake(rails), mat.solid, false, false));
    // Wooden surround with round holes cut for the pockets.
    const out = new THREE.Shape(), ox = X + 8, oz = Z + 8, q = 4.5;
    out.moveTo(-ox + q, -oz);
    out.lineTo(ox - q, -oz);
    out.quadraticCurveTo(ox, -oz, ox, -oz + q);
    out.lineTo(ox, oz - q);
    out.quadraticCurveTo(ox, oz, ox - q, oz);
    out.lineTo(-ox + q, oz);
    out.quadraticCurveTo(-ox, oz, -ox, oz - q);
    out.lineTo(-ox, -oz + q);
    out.quadraticCurveTo(-ox, -oz, -ox + q, -oz);
    const hole = new THREE.Path(), ix = X + 2.8, iz = Z + 2.8;
    hole.moveTo(-ix, -iz);
    hole.lineTo(-ix, iz);
    hole.lineTo(ix, iz);
    hole.lineTo(ix, -iz);
    hole.lineTo(-ix, -iz);
    out.holes.push(hole);
    const grain = tex(512, 128, (g) => {
      g.fillStyle = woodHi;
      g.fillRect(0, 0, 512, 128);
      const s = seeded(5);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = s() > 0.5 ? "rgba(0,0,0,.13)" : "rgba(255,220,170,.09)";
        g.lineWidth = 1 + s() * 2.5;
        const y = s() * 128;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(150, y + s() * 14 - 7, 350, y + s() * 14 - 7, 512, y);
        g.stroke();
      }
    });
    grain.repeat.set(0.03, 0.06);
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(out, { depth: 2.2, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 3, curveSegments: 10 }).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grain, roughness: 0.36 }));
    frame.position.y = -0.3;
    frame.castShadow = frame.receiveShadow = true;
    table.add(frame);
    const extra: THREE.BufferGeometry[] = [], holes: THREE.BufferGeometry[] = [];
    for (const [x, z] of POCKETS) {
      const corner = x !== 0, r = corner ? 3.7 : 3.35;
      extra.push(cyl(r + 0.85, r + 0.85, 0.5, 36, "#d9b45a", [x * (corner ? 1.007 : 1), 2.6, z * (corner ? 1.014 : 1.03)]), cyl(r + 0.2, r + 0.2, 0.52, 36, "#8a6a2a", [x * (corner ? 1.007 : 1), 2.61, z * (corner ? 1.014 : 1.03)]));
      const px2 = x * (corner ? 1.007 : 1), pz2 = z * (corner ? 1.014 : 1.03);
      holes.push(cyl(r, r, 0.03, 36, "#0d0914", [px2, 2.9, pz2]), cyl(r - 0.2, r - 0.2, 2.5, 36, "#0d0914", [px2, 1.3, pz2]));
    }
    // Sights along the rails.
    for (const s of [-1, 1]) {
      for (const i of [-3, -2, -1, 1, 2, 3]) extra.push(cyl(0.42, 0.42, 0.2, 4, "#f4ecd8", [(i * X * 2) / 8, 2.45, s * (Z + 5.5)]));
      for (const i of [-1, 0, 1]) extra.push(cyl(0.42, 0.42, 0.2, 4, "#f4ecd8", [s * (X + 5.5), 2.45, (i * Z * 2) / 4]));
    }
    for (const s of [-1, 1]) for (const e of [-1, 1]) extra.push(soft(8, 32, 8, 1, wood, [s * (X - 2), -18, e * (Z - 1)]));
    extra.push(soft(X * 2 + 13, 6, Z * 2 + 13, 1, wood, [0, -4.2, 0]));
    table.add(mesh(bake(extra), mat.gloss, true, true), mesh(bake(holes), mat.glow, false));
  }

  /* balls */
  const faces = Array.from({ length: 16 }, (_, n) =>
    tex(512, 256, (g) => {
      const c = HUE[n > 8 ? n - 8 : n], stripe = n > 8;
      g.fillStyle = stripe || !n ? "#f7f4ea" : c;
      g.fillRect(0, 0, 512, 256);
      if (stripe) {
        g.fillStyle = c;
        g.fillRect(0, 66, 512, 124);
      }
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const x of [128, 384]) {
        if (!n) {
          g.fillStyle = "#e5352b";
          g.beginPath();
          g.arc(x, 128, 12, 0, 7);
          g.fill();
          continue;
        }
        g.fillStyle = "#fbf9f1";
        g.beginPath();
        g.arc(x, 128, 41, 0, 7);
        g.fill();
        g.fillStyle = "#17161c";
        g.font = "700 52px system-ui, sans-serif";
        g.fillText(String(n), x, 131);
      }
      if (!n)
        for (const y of [10, 246]) {
          g.fillStyle = "#e5352b";
          g.fillRect(0, y - 9, 512, 18);
        }
    }),
  );
  const geo = new THREE.SphereGeometry(R, 32, 22);
  const views = faces.map((map) => {
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.12 }));
    S.add(m);
    return m;
  });
  const soft1 = tex(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 6, 32, 32, 32);
    q.addColorStop(0, "rgba(10,4,24,.62)");
    q.addColorStop(0.5, "rgba(10,4,24,.4)");
    q.addColorStop(1, "rgba(10,4,24,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(R * 3, R * 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft1, transparent: true, depthWrite: false }), 16);
  blobs.frustumCulled = false;
  S.add(blobs);
  const fall = new Float32Array(16);
  /* cue, guides */
  const cue = new THREE.Group();
  S.add(cue);
  let cueKey = "";
  function dress() {
    if (cueKey === h.skin) return;
    cueKey = h.skin;
    const c = CUES[h.skin] ?? CUES.maple;
    cue.clear();
    const m = mesh(bake([cyl(0.42, 0.62, 40, 14, c[0], [0, 20 + 1.9, 0]), cyl(0.62, 0.9, 27, 14, c[1], [0, 55.4, 0]), cyl(0.43, 0.43, 1.3, 14, c[2], [0, 1.6, 0]), cyl(0.41, 0.41, 0.6, 14, "#3f7fd0", [0, 0.7, 0]), ...[43, 45, 52, 60, 66].map((y) => cyl(0.66 + (y - 42) * 0.0105, 0.67 + (y - 42) * 0.0105, 0.8, 14, c[2], [0, y, 0]))]), mat.gloss);
    m.rotation.x = Math.PI / 2 - 0.085;
    cue.add(m);
  }
  const flat = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const bar = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const lineA = new THREE.Mesh(bar(), flat("#ffffff", 0.85)), lineB = new THREE.Mesh(bar(), flat("#ffffff", 0.75)), lineC = new THREE.Mesh(bar(), flat("#ffffff", 0.45)), ghost = new THREE.Mesh(new THREE.RingGeometry(R * 0.86, R, 36).rotateX(-Math.PI / 2), flat("#ffffff", 0.9)), halo = new THREE.InstancedMesh(new THREE.RingGeometry(R * 1.18, R * 1.42, 32).rotateX(-Math.PI / 2), flat("#ffffff", 0.5), 8);
  halo.frustumCulled = false;
  [lineA, lineB, lineC, ghost, halo].forEach((m) => {
    m.renderOrder = 2;
    S.add(m);
  });
  const layLine = (m: THREE.Mesh, x: number, z: number, a: number, len: number, w = 0.3) => {
    m.visible = len > 0.2;
    m.position.set(x, 0.12, z);
    m.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    m.scale.set(w, 1, Math.max(0.01, len));
  };

  /* state */
  type Ph = "place" | "aim" | "strike" | "roll" | "end";
  let w: World = { balls: [], sx: 0, sz: 0, side: 0, top: 0, first: 0, potted: [], rail: false };
  let ph: Ph = "aim", turn: 0 | 1 = 0, groups: [number, number] = [0, 0], breaking = true, angle = 0, power = 0, top = 0, side = 0, tm = 0, t = 0, over = false, big = "", bigT = 0, bigC = "#fff", mode: "" | "pull" | "slide" | "aim" | "spin" | "place" = "", px = 0, pz = 0, mx = -1, my = -1, keyP = -1, kitchen = true, shots = 0, run = 0, bestRun = 0, sy0 = 0, a0 = 0, shot0 = 0, moved = false;
  let plan: { a: number; p: number; top: number; s: number } | null = null, cands: { a: number; p: number; top: number; e: number }[] = [], think = 0;
  const foe = () => FOES[(h.level - 1) % FOES.length], live = () => h.phase === "play", v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), q1 = new THREE.Quaternion(), axis = new THREE.Vector3(), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), q0 = new THREE.Quaternion();
  const cueB = () => w.balls[0], left = (g: number) => w.balls.filter((b) => b.on && b.n && kind(b.n) === g).length;
  const mineToHit = (who: 0 | 1) => {
    const g = groups[who];
    return (n: number) => (g === 0 ? n !== 8 && n !== 0 : left(g) === 0 ? n === 8 : n !== 0 && kind(n) === g);
  };
  function shout(s: string, c = "#ffffff", d = 1.5) {
    big = s;
    bigC = c;
    bigT = d;
  }
  function rack() {
    const list: Ball[] = [{ n: 0, x: -X / 2, z: 0, vx: 0, vz: 0, on: true }];
    const nums = [2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15].sort(() => Math.random() - 0.5), flip = Math.random() < 0.5, order: number[] = [];
    for (let r = 0; r < 5; r++) for (let i = 0; i <= r; i++) order.push(r === 0 ? 1 : r === 2 && i === 1 ? 8 : r === 4 && i === (flip ? 0 : 4) ? 9 : nums.pop()!);
    let k = 0;
    for (let r = 0; r < 5; r++) for (let i = 0; i <= r; i++) list.push({ n: order[k++], x: X / 2 + r * R * 1.745 + rand(-0.02, 0.02), z: (i - r / 2) * R * 2.02 + rand(-0.02, 0.02), vx: 0, vz: 0, on: true });
    list.sort((a, b) => a.n - b.n);
    w = { balls: list, sx: 0, sz: 0, side: 0, top: 0, first: 0, potted: [], rail: false };
    views.forEach((m, i) => m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2 + rand(-0.6, 0.6) + (i ? 0 : 1), 0, rand(-0.5, 0.5))));
    fall.fill(0);
  }
  function reset() {
    furnish();
    dress();
    rack();
    over = false;
    // Whoever did not break last time breaks now.
    turn = h.duo ? ((breaks++ % 2) as 0 | 1) : 0;
    groups = [0, 0];
    breaking = true;
    shots = run = bestRun = 0;
    angle = 0;
    bigT = 0;
    begin(true);
    if (live()) shout(h.duo ? `${named(turn)} breaks` : `vs ${foe().name}`, "#ffd23f", 1.8);
  }
  function begin(hand: boolean) {
    power = top = side = 0;
    mode = "";
    keyP = -1;
    tm = 0;
    plan = null;
    cands = [];
    kitchen = breaking;
    if (hand) {
      const c = cueB();
      c.on = true;
      fall[0] = 0;
      c.vx = c.vz = 0;
      if (!breaking || Math.abs(c.x) > X) seat(-X / 2, 0);
      ph = "place";
      moved = false;
    } else ph = "aim";
    if (bot()) search();
    else aimFirst();
  }
  /** Start the player's cue pointing at something sensible. */
  function aimFirst() {
    const c = cueB(), ok = mineToHit(turn), near = w.balls.filter((b) => b.on && ok(b.n)).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    if (near) angle = Math.atan2(near.z - c.z, near.x - c.x);
  }
  const bot = () => (turn === 1 && !h.duo) || h.auto, named = (w: 0 | 1) => (h.duo ? NAME[w] : w ? foe().name : "You");
  function seat(x: number, z: number) {
    x = clamp(x, -X + R + 0.1, kitchen ? -X / 2 : X - R - 0.1);
    z = clamp(z, -Z + R + 0.1, Z - R - 0.1);
    for (let k = 0; k < 40; k++) {
      const b = w.balls.find((q) => q.n && q.on && Math.hypot(q.x - x, q.z - z) < R * 2 + 0.05);
      if (!b) break;
      const d = Math.hypot(x - b.x, z - b.z) || 1, a = d < 0.01 ? k : Math.atan2(z - b.z, x - b.x) + (k > 8 ? 0.5 * k : 0);
      x = clamp(b.x + Math.cos(a) * (R * 2 + 0.1), -X + R + 0.1, X - R - 0.1);
      z = clamp(b.z + Math.sin(a) * (R * 2 + 0.1), -Z + R + 0.1, Z - R - 0.1);
    }
    cueB().x = x;
    cueB().z = z;
  }
  const clear = (x1: number, z1: number, x2: number, z2: number, skip: number[], r = 2 * R) => {
    const ex = x2 - x1, ez = z2 - z1, l2 = ex * ex + ez * ez;
    return !w.balls.some((b) => {
      if (!b.on || skip.includes(b.n)) return false;
      const u = clamp(((b.x - x1) * ex + (b.z - z1) * ez) / l2, 0, 1);
      return Math.hypot(b.x - x1 - ex * u, b.z - z1 - ez * u) < r - 0.05;
    });
  };
  /** Every pot that looks possible from here, best first. */
  function ideas(cx: number, cz: number) {
    const out: { a: number; p: number; top: number; e: number }[] = [], ok = mineToHit(turn);
    for (const b of w.balls) {
      if (!b.on || !ok(b.n)) continue;
      for (const p of POCKETS) {
        const tx = p[0] * 0.97, tz = p[1] * (p[0] ? 0.95 : 0.97), dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), gx = b.x - (dx / d) * 2 * R, gz = b.z - (dz / d) * 2 * R, ax = gx - cx, az = gz - cz, a = Math.hypot(ax, az), cut = (ax * dx + az * dz) / (a * d);
        if (cut < 0.24 || (!p[0] && Math.abs(dz) < Math.abs(dx) * 0.75)) continue;
        if (!clear(b.x, b.z, tx, tz, [0, b.n]) || !clear(cx, cz, gx, gz, [0, b.n])) continue;
        const need = Math.sqrt((d + 6) * 2 * DEC * 1.5) / cut, v = Math.sqrt(need * need + a * 2 * DEC * 1.5);
        out.push({ a: Math.atan2(az, ax), p: clamp((v * 1.18) / VMAX, 0.12, 0.95), top: 0, e: (d * 0.9 + a * 0.55) / cut });
      }
    }
    return out.sort((q, r) => q.e - r.e);
  }
  function search() {
    think = 0;
    const c = cueB();
    if (breaking) {
      seat(-X / 2, rand(-6, 6));
      const a = w.balls[1];
      plan = { a: Math.atan2(a.z - c.z, a.x - c.x), p: rand(0.93, 1), top: 0, s: 0 };
      cands = [];
      return;
    }
    if (ph === "place") {
      // Try a few places to put the cue ball down.
      let best = 1e9, bx = c.x, bz = c.z;
      for (let i = 0; i < 26; i++) {
        seat(rand(-X + 4, X - 4), rand(-Z + 4, Z - 4));
        const q = ideas(c.x, c.z)[0];
        if (q && q.e < best) {
          best = q.e;
          bx = c.x;
          bz = c.z;
        }
      }
      seat(bx, bz);
    }
    const base = ideas(c.x, c.z), L = turn === 1 ? foe().look : 20;
    cands = [];
    for (const q of base.slice(0, 6)) for (const [m, tp] of [[1, 0], [1.3, 0], [1.05, -0.7], [1.1, 0.7]]) cands.push({ a: q.a, p: clamp(q.p * m, 0.1, 1), top: tp, e: q.e });
    // Safeties and hopeful bangs, in case there is no clear pot.
    const ok = mineToHit(turn), tg = w.balls.filter((b) => b.on && ok(b.n));
    for (let i = 0; i < (base.length ? 5 : 34); i++) {
      const b = pick(tg);
      if (b) cands.push({ a: Math.atan2(b.z - c.z, b.x - c.x) + (i % 3 === 2 ? rand(-Math.PI, Math.PI) : rand(-1, 1) * Math.min(0.5, (2 * R) / Math.hypot(b.x - c.x, b.z - c.z))), p: rand(0.2, 0.75), top: 0, e: 200 });
    }
    cands = base.length ? cands.slice(0, L).concat(cands.slice(-5)) : cands;
    plan = null;
  }
  const copy = (): World => ({ balls: w.balls.map((b) => ({ ...b, vx: 0, vz: 0 })), sx: 0, sz: 0, side: 0, top: 0, first: 0, potted: [], rail: false });
  function judge(a: number, p: number, tp: number) {
    const s = copy(), c = s.balls[0], ok = mineToHit(turn), g = groups[turn];
    s.top = tp;
    c.vx = Math.cos(a) * p * VMAX;
    c.vz = Math.sin(a) * p * VMAX;
    let n = 0;
    while (n++ < 2600 && advance(s, 1 / 200));
    let v = 0;
    const foul = s.potted.includes(0) || !s.first || !ok(s.first);
    if (s.potted.includes(8)) return ok(8) && !foul ? 1000 : -1000;
    if (foul) v -= 90;
    for (const q of s.potted) if (q) v += (g ? kind(q) === g : true) ? 60 : -25;
    if (!s.potted.length) return v;
    // Leave the cue ball somewhere useful.
    const keep = w.balls;
    w.balls = s.balls;
    const nx = foul ? undefined : ideas(c.x, c.z)[0];
    w.balls = keep;
    return v + (nx ? 26 - Math.min(24, nx.e * 0.2) : 0);
  }

  function fire() {
    ph = "strike";
    tm = 0;
    shot0 = power;
  }
  function launch() {
    const c = cueB();
    w.first = 0;
    w.potted = [];
    w.rail = false;
    w.sx = w.sz = 0;
    w.top = top;
    w.side = side;
    c.vx = Math.cos(angle) * shot0 * VMAX;
    c.vz = Math.sin(angle) * shot0 * VMAX;
    ph = "roll";
    tm = 0;
    acc = 0;
    if (turn === 0 || h.duo) shots++;
    if (live()) h.sound.click();
    if (live()) h.sound.thud(0.5 + shot0);
  }
  let acc = 0, wallS = 0, breaks = 0;
  const heard: Hit = (k, v, b) => {
    if (k === "pocket") {
      fall[b.n] = 0.001;
      if (live()) {
        h.sound.thud(1.1);
        if (b.n && turn === 0 && mineToHit(0)(b.n)) h.coin(2);
      }
      st.bits.burst(b.x, 2.6, b.z, [HUE[b.n > 8 ? b.n - 8 : b.n], "#ffffff"], 10, 9, 0.7, 0.5, 6);
      return;
    }
    if (!live() || wallS > 0 || v < 3) return;
    wallS = 0.018;
    const q = clamp(v / 160, 0.05, 1);
    if (k === "ball") h.sound.tone(1900 + q * 700, 0.045, { type: "triangle", vol: 0.06 + q * 0.3, to: 1100 });
    else h.sound.tone(170, 0.08, { type: "sine", vol: 0.05 + q * 0.25, to: 110 });
  };
  function settle() {
    const p = w.potted, other = (1 - turn) as 0 | 1, wasOn8 = groups[turn] && left(groups[turn]) + p.filter((n) => n && n !== 8 && kind(n) === groups[turn]).length === 0, g = groups[turn];
    const okFirst = g === 0 ? w.first !== 0 && (w.first !== 8 || breaking) : wasOn8 ? w.first === 8 : kind(w.first) === g && w.first !== 0;
    let foul = "";
    if (p.includes(0)) foul = "Cue ball potted";
    else if (!w.first) foul = "No ball hit";
    else if (!okFirst) foul = "Wrong ball first";
    else if (!breaking && !p.length && !w.rail) foul = "No cushion hit";
    if (p.includes(8)) {
      if (breaking) {
        // On the break the black just goes back on its spot.
        const b = w.balls[8];
        b.on = true;
        b.vx = b.vz = 0;
        fall[8] = 0;
        b.x = X / 2;
        b.z = 0;
        for (let i = 0; i < 20 && w.balls.some((q) => q !== b && q.on && Math.hypot(q.x - b.x, q.z - b.z) < 2 * R); i++) b.x += 1.1;
      } else return finish(wasOn8 && !foul ? turn : other, !!wasOn8 && !foul);
    }
    const first = p.find((n) => n && n !== 8);
    if (!breaking && !groups[0] && first && !foul) {
      groups[turn] = kind(first);
      groups[other] = 3 - kind(first);
      shout(`${named(turn)}: ${groups[turn] === 1 ? "solids" : "stripes"}`, "#ffd23f", 1.6);
    }
    const good = p.filter((n) => n && n !== 8 && (groups[turn] ? kind(n) === groups[turn] : true)).length;
    breaking = false;
    if (foul) {
      if (live()) h.sound.tone(240, 0.35, { type: "sawtooth", vol: 0.07, to: 130 });
      shout(foul, "#ff8a8a", 1.8);
      run = 0;
      turn = other;
      begin(true);
      return;
    }
    if (good) {
      if (turn === 0 || h.duo) {
        run += good;
        bestRun = Math.max(bestRun, run);
        if (run >= 2 && bigT <= 0) shout(`${run} in a row!`, "#8dffb0", 1.1);
      }
      begin(false);
    } else {
      run = 0;
      turn = other;
      if (h.duo) shout(`${named(turn)}’s turn`, "#ffffff", 1.1);
      begin(false);
    }
  }
  function finish(who: 0 | 1, clean: boolean) {
    over = true;
    ph = "end";
    if (h.duo) {
      for (let i = 0; i < 6; i++) st.bits.burst(rand(-30, 30), 6, rand(-12, 12), [COL[who], "#ffd23f", "#ffffff"], 18, 26, 1.1, 1.6, 20);
      h.duel(who, clean ? "Cleared the table and sank the black" : `${NAME[1 - who]} lost it on the black`);
    } else if (who === 0) {
      h.coin(15);
      const l = groups[1] ? left(groups[1]) : 7;
      for (let i = 0; i < 6; i++) st.bits.burst(rand(-30, 30), 6, rand(-12, 12), ["#ffd23f", "#ff4f7b", "#2fd3a0", "#ffffff"], 18, 26, 1.1, 1.6, 20);
      h.win(l >= 4 ? 3 : l >= 2 ? 2 : 1, clean ? `Black down. ${l} of theirs left` : `${foe().name} potted the black too soon`);
    } else h.over(clean ? `${foe().name} cleared the table` : "The black went down too soon");
  }

  /* pointer on the cloth */
  function ground(x: number, y: number) {
    ray.setFromCamera(new THREE.Vector2((x / h.w) * 2 - 1, 1 - (y / h.h) * 2), st.cam);
    const o = ray.ray.origin, d = ray.ray.direction, k = (R - o.y) / d.y;
    px = o.x + d.x * k;
    pz = o.z + d.z * k;
  }
  let sc = 8, tall = false, bar0 = { x: 0, y: 0, h: 0 }, spin0 = { x: 0, y: 0, r: 26 };
  const film = { x: 0, z: 0 };
  function camera() {
    const W = h.w, H = h.h;
    tall = W < H;
    const topM = tall ? 118 : 112, bot = tall ? 92 : 14, sideM = tall ? 14 : 150, lw = X * 2 + 17, lh = Z * 2 + 17;
    sc = Math.min((W - sideM) / (tall ? lh : lw), (H - topM - bot) / (tall ? lw : lh));
    const c = st.cam, d = H / sc / (2 * Math.tan((c.fov * Math.PI) / 360));
    const dy = (topM - bot) / 2 / sc;
    c.up.set(tall ? 1 : 0, 0, tall ? 0 : -1);
    c.position.set(tall ? dy : 0, d, tall ? 0 : -dy);
    c.lookAt(c.position.x, 0, c.position.z);
    c.updateMatrixWorld();
    if (tall) {
      bar0 = { x: W * 0.5 + 34, y: H - 52, h: Math.min(W * 0.5 - 56, 240) };
      spin0 = { x: 52, y: H - 50, r: 27 };
    } else {
      const th = sc * lh, y = topM + (H - topM - bot - th) / 2;
      bar0 = { x: Math.max(32, W / 2 - (sc * lw) / 2 - 40), y: y + th * 0.14, h: th * 0.72 };
      spin0 = { x: Math.min(W - 36, W / 2 + (sc * lw) / 2 + 40), y: H / 2 + 40, r: 28 };
    }
  }
  const overBar = (x: number, y: number) => (tall ? x > bar0.x - 26 && Math.abs(y - bar0.y) < 34 : Math.abs(x - bar0.x) < 30 && y > bar0.y - 20 && y < bar0.y + bar0.h + 20);
  const overSpin = (x: number, y: number) => Math.hypot(x - spin0.x, y - spin0.y) < spin0.r + 12;
  function input(dt: number) {
    const i = h.input, c = cueB(), fresh = i.x !== mx || i.y !== my;
    mx = i.x;
    my = i.y;
    if (i.pressed) {
      ground(i.x, i.y);
      if (overSpin(i.x, i.y)) mode = "spin";
      else if (overBar(i.x, i.y)) mode = "slide";
      else if (ph === "place" && (Math.hypot(px - c.x, pz - c.z) < R * 3.2 || (!i.touch && !moved))) mode = "place";
      else if (i.touch) {
        mode = "aim";
        a0 = angle - Math.atan2(pz - c.z, px - c.x);
        if (ph === "place") ph = "aim";
      } else {
        mode = "pull";
        sy0 = px * Math.cos(angle) + pz * Math.sin(angle);
        if (ph === "place") ph = "aim";
      }
    }
    if (i.down || i.released) {
      ground(i.x, i.y);
      if (mode === "spin") {
        const dx = (i.x - spin0.x) / spin0.r, dy = (i.y - spin0.y) / spin0.r, l = Math.max(1, Math.hypot(dx, dy) / 0.8);
        side = dx / l;
        top = -dy / l;
        if (Math.hypot(side, top) < 0.12) side = top = 0;
      } else if (mode === "slide") power = clamp(tall ? (i.x - bar0.x) / bar0.h : (i.y - bar0.y) / bar0.h, 0, 1);
      else if (mode === "pull") power = clamp((sy0 - (px * Math.cos(angle) + pz * Math.sin(angle))) / 24, 0, 1);
      else if (mode === "aim") angle = Math.atan2(pz - c.z, px - c.x) + a0;
      else if (mode === "place") {
        seat(px, pz);
        moved = true;
      }
      if (i.released) {
        if ((mode === "pull" || mode === "slide") && power > 0.035) {
          mode = "";
          return fire();
        }
        if (mode === "pull" || mode === "slide") power = 0;
        if (mode === "place") {
          ph = "aim";
          aimFirst();
        }
        mode = "";
      }
    } else if (!i.touch && fresh && i.x > 0) {
      ground(i.x, i.y);
      if (ph === "place" && !moved) seat(px, pz);
      else if (!overSpin(i.x, i.y) && !overBar(i.x, i.y) && Math.hypot(px - c.x, pz - c.z) > R) angle = Math.atan2(pz - c.z, px - c.x);
    }
    const k = i.held("ShiftLeft", "ShiftRight") ? 0.09 : 0.7, ax = i.axis, ay = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0);
    if (ph === "place") {
      if (ax || ay) {
        seat(c.x + (tall ? -ay : ax) * dt * 26, c.z + (tall ? ax : ay) * dt * 26);
        moved = true;
      }
      if (i.hit("Space", "Enter")) {
        ph = "aim";
        aimFirst();
      }
      return;
    }
    if (ax) angle += ax * dt * k;
    if (ay) top = clamp(top - ay * dt * 1.4, -0.8, 0.8);
    if (i.held("Space", "Enter")) {
      if (keyP < 0) keyP = 0;
      keyP += dt * 0.62;
      power = 0.5 - 0.5 * Math.cos(keyP * Math.PI);
    } else if (keyP >= 0) {
      keyP = -1;
      if (power > 0.03) fire();
    }
  }
  function brain(dt: number) {
    think += dt;
    if (cands.length) {
      for (let k = 0; k < 2 && cands.length; k++) {
        const c = cands.shift()!, s = judge(c.a, c.p, c.top) - c.e * 0.12;
        if (!plan || s > plan.s) plan = { a: c.a, p: c.p, top: c.top, s };
      }
      return;
    }
    if (!plan) plan = { a: rand(0, TAU), p: 0.4, top: 0, s: 0 };
    if (ph === "place") ph = "aim";
    // Line it up like a person would, then pull back and go.
    let d = ((plan.a - angle + Math.PI * 3) % TAU) - Math.PI;
    if (d < -Math.PI) d += TAU;
    const wob = think < 1.1 ? Math.sin(think * 7) * 0.03 * (1.1 - think) : 0;
    angle += (d + wob) * ease(7, dt);
    top = plan.top;
    if (think > 1.15) power = plan.p * clamp((think - 1.15) / 0.45, 0, 1);
    if (think > 1.75) {
      const e = (turn === 1 ? foe().err : 0.0055) * (breaking ? 0.4 : 1);
      angle = plan.a + (Math.random() + Math.random() + Math.random() - 1.5) * 1.6 * e;
      power = clamp(plan.p * rand(0.96, 1.05), 0.08, 1);
      fire();
    }
  }
  function guide() {
    const c = cueB(), ca = Math.cos(angle), sa = Math.sin(angle), show = (ph === "aim" || ph === "place") && !(turn === 1 && !h.duo && think < 0.5) && !h.clean;
    lineA.visible = lineB.visible = lineC.visible = ghost.visible = false;
    if (!show) return;
    let best = 1e9, hitB: Ball | null = null;
    for (const b of w.balls) {
      if (!b.on || !b.n) continue;
      const dx = b.x - c.x, dz = b.z - c.z, al = dx * ca + dz * sa, off = dx * sa - dz * ca;
      if (al <= 0 || Math.abs(off) >= 2 * R) continue;
      const d = al - Math.sqrt(4 * R * R - off * off);
      if (d < best && d > -0.1) {
        best = d;
        hitB = b;
      }
    }
    const wx = ca > 0 ? (X - R - c.x) / ca : ca < 0 ? (-X + R - c.x) / ca : 1e9, wz = sa > 0 ? (Z - R - c.z) / sa : sa < 0 ? (-Z + R - c.z) / sa : 1e9, wall = Math.min(wx, wz);
    const d = Math.min(best, wall), gx = c.x + ca * d, gz = c.z + sa * d;
    layLine(lineA, c.x + ca * R * 1.1, c.z + sa * R * 1.1, angle, d - R * 2.1);
    ghost.visible = true;
    ghost.position.set(gx, 0.14, gz);
    (ghost.material as THREE.MeshBasicMaterial).color.set("#ffffff");
    if (hitB && best < wall) {
      const na = Math.atan2(hitB.z - gz, hitB.x - gx), cut = Math.cos(na - angle), bad = !mineToHit(turn)(hitB.n), long = !h.duo && turn === 0 && h.level > 6 ? 13 : 20;
      layLine(lineB, hitB.x + Math.cos(na) * R, hitB.z + Math.sin(na) * R, na, long * cut);
      const s = Math.sign(Math.sin(angle - na)) || 1;
      layLine(lineC, gx + Math.cos(na + (s * Math.PI) / 2) * R, gz + Math.sin(na + (s * Math.PI) / 2) * R, na + (s * Math.PI) / 2, 13 * Math.sqrt(Math.max(0, 1 - cut * cut)));
      const col = bad ? "#ff6b6b" : "#ffffff";
      (ghost.material as THREE.MeshBasicMaterial).color.set(col);
      (lineB.material as THREE.MeshBasicMaterial).color.set(col);
    }
  }

  return {
    reset,
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      wallS = Math.max(0, wallS - dt);
      for (let i = 0; i < 16; i++) if (fall[i]) fall[i] = Math.min(1, fall[i] + dt * 3.4);
      if (over) return;
      tm += dt;
      if (ph === "place" || ph === "aim") {
        if (bot()) brain(dt);
        else input(dt);
      } else if (ph === "strike") {
        if (tm > 0.085) launch();
      } else if (ph === "roll") {
        acc += dt;
        let go = true;
        while (acc >= STEP) {
          acc -= STEP;
          const old = w.balls.map((b) => [b.x, b.z]);
          go = advance(w, STEP, heard);
          // Turn each ball by the distance it rolled.
          w.balls.forEach((b, i) => {
            const dx = b.x - old[i][0], dz = b.z - old[i][1], d = Math.hypot(dx, dz);
            if (d > 1e-5) views[b.n].quaternion.premultiply(q1.setFromAxisAngle(axis.set(dz / d, 0, -dx / d), d / R));
          });
          if (!go) break;
        }
        if (!go && tm > 0.35 && !fall.some((f) => f > 0 && f < 1)) settle();
      }
      const mineLeft = groups[0] ? left(groups[0]) : 7;
      h.score((groups[0] ? 7 - mineLeft : 0) * 10 + (over ? 0 : bestRun * 5));
      if (h.duo) h.stat(`${named(turn)}’s turn`);
      else h.stat(turn ? `${foe().name}'s turn` : mineLeft ? "Your turn" : "Pot the black");
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30);
      camera();
      for (const b of w.balls) {
        const m = views[b.n], f = fall[b.n];
        m.visible = b.on || (f > 0 && f < 1);
        if (b.on) {
          m.position.set(b.x, R, b.z);
          m.scale.setScalar(1);
        } else if (f > 0) {
          const p = POCKETS.reduce((a, q) => (Math.hypot(q[0] - b.x, q[1] - b.z) < Math.hypot(a[0] - b.x, a[1] - b.z) ? q : a));
          m.position.set(lerp(b.x, p[0], f), R + 1.4 - f * 1.2, lerp(b.z, p[1], f));
          m.scale.setScalar(1 - f * 0.85);
        }
      }
      let nb = 0;
      for (const b of w.balls) if (b.on) blobs.setMatrixAt(nb++, m4.compose(v3.set(b.x + 0.55, 0.06, b.z + 0.6), q0, one));
      blobs.count = nb;
      blobs.instanceMatrix.needsUpdate = true;
      guide();
      // Rings under the balls you want.
      let n = 0;
      if ((turn === 0 || h.duo) && (ph === "aim" || ph === "place") && groups[0] && !h.clean) {
        const ok = mineToHit(turn);
        for (const b of w.balls) if (b.on && ok(b.n)) halo.setMatrixAt(n++, m4.compose(v3.set(b.x, 0.1, b.z), q0, one));
        halo.instanceMatrix.needsUpdate = true;
      }
      halo.count = n;
      halo.visible = n > 0;
      (halo.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 5) * 0.15;
      const c = cueB(), back = ph === "strike" ? lerp(2.2 + shot0 * 15, 0.2, Math.min(1, tm / 0.085)) : 2.2 + power * 15 + (power ? 0 : Math.sin(t * 2.4) * 0.35);
      cue.visible = ph === "aim" || ph === "strike" || (ph === "roll" && tm < 0.25);
      if (ph !== "roll") cue.position.set(c.x - Math.cos(angle) * (R + back), R + 0.2, c.z - Math.sin(angle) * (R + back));
      cue.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
      st.follow(0, 0, 0);
      if (h.clean && h.phase !== "ready") {
        // Previews ride low over the cloth, near the cue ball.
        const b = cueB(), c = st.cam, k = ease(1.6, dt || 1);
        film.x += (clamp(b.x, -X * 0.55, X * 0.55) - film.x) * k;
        film.z += (clamp(b.z, -Z * 0.3, Z * 0.3) - film.z) * k;
        c.up.set(0, 1, 0);
        c.position.set(film.x * 0.8, 92, film.z + 104);
        c.lookAt(film.x, 0, film.z);
      }
      st.render(e);

      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h, cx = W / 2, pw = Math.min(300, (W - 26) / 2), y0 = 58;
      const plate = (x: number, who: 0 | 1) => {
        const on = turn === who && !over, r = who === 1, name = named(who), gr = groups[who];
        rr(g, x, y0, pw, 48, 13);
        g.fillStyle = on ? (h.duo ? COL[who] : "rgba(91,61,245,.95)") : "rgba(22,16,40,.82)";
        g.fill();
        if (on) {
          g.lineWidth = 2.5;
          g.strokeStyle = "#ffd23f";
          g.stroke();
        }
        const ax = r ? x + pw - 25 : x + 25;
        disc(g, ax, y0 + 24, 16, h.duo ? (on ? "#ffffff" : COL[who]) : who ? foe().face : "#ffd23f");
        disc(g, ax - 5.5, y0 + 21, 2.3, "#1a1626");
        disc(g, ax + 5.5, y0 + 21, 2.3, "#1a1626");
        g.strokeStyle = "#1a1626";
        g.lineWidth = 2.2;
        g.beginPath();
        g.arc(ax, y0 + 24, 7, 0.35, Math.PI - 0.35);
        g.stroke();
        label(g, name, r ? x + pw - 48 : x + 48, y0 + 15, 16, "#ffffff", "", r ? "right" : "left");
        const s = Math.min(9, (pw - 66) / 17), list = gr ? w.balls.filter((b) => b.n && kind(b.n) === gr) : [];
        for (let i = 0; i < 7; i++) {
          const bx = r ? x + pw - 48 - s - i * s * 2.25 : x + 48 + s + i * s * 2.25, b = list[i];
          if (!gr) disc(g, bx, y0 + 34, s, "rgba(255,255,255,.14)");
          else if (!b.on) disc(g, bx, y0 + 34, s, "rgba(255,255,255,.1)");
          else {
            disc(g, bx, y0 + 34, s, gr === 2 ? "#f7f4ea" : HUE[b.n]);
            if (gr === 2) {
              g.fillStyle = HUE[b.n - 8];
              g.fillRect(bx - s * 0.93, y0 + 34 - s * 0.45, s * 1.86, s * 0.9);
            }
          }
        }
        if (gr && list.every((b) => !b.on)) {
          disc(g, r ? x + 22 : x + pw - 22, y0 + 24, 11, HUE[8]);
          label(g, "8", r ? x + 22 : x + pw - 22, y0 + 25, 13, "#ffffff", "");
        }
      };
      plate(cx - pw - 5, 0);
      plate(cx + 5, 1);
      const mine = !bot() && (ph === "aim" || ph === "place");
      if (mine && live()) {
        // Power slider and the spin picker.
        g.save();
        if (tall) {
          g.translate(bar0.x, bar0.y);
          g.rotate(-Math.PI / 2);
        } else g.translate(bar0.x, bar0.y);
        rr(g, -13, -6, 26, bar0.h + 12, 13);
        g.fillStyle = "rgba(22,16,40,.82)";
        g.fill();
        const gr = g.createLinearGradient(0, 0, 0, bar0.h);
        gr.addColorStop(0, "#2fd36b");
        gr.addColorStop(0.55, "#ffd23f");
        gr.addColorStop(1, "#ff4f5e");
        g.globalAlpha = 0.28;
        rr(g, -7, 0, 14, bar0.h, 7);
        g.fillStyle = gr;
        g.fill();
        g.globalAlpha = 1;
        if (power > 0.01) {
          rr(g, -7, 0, 14, Math.max(14, bar0.h * power), 7);
          g.fill();
        }
        rr(g, -19, bar0.h * power - 7, 38, 14, 7);
        g.fillStyle = "#ffffff";
        g.fill();
        g.restore();
        disc(g, spin0.x, spin0.y, spin0.r + 5, "rgba(22,16,40,.82)");
        disc(g, spin0.x, spin0.y, spin0.r, "#f7f4ea");
        g.strokeStyle = "rgba(20,16,40,.16)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(spin0.x - spin0.r, spin0.y);
        g.lineTo(spin0.x + spin0.r, spin0.y);
        g.moveTo(spin0.x, spin0.y - spin0.r);
        g.lineTo(spin0.x, spin0.y + spin0.r);
        g.stroke();
        disc(g, spin0.x + side * spin0.r, spin0.y - top * spin0.r, 6, "#e5352b");
        label(g, "Spin", spin0.x, tall ? spin0.y - spin0.r - 14 : spin0.y + spin0.r + 18, 14, "#ffffff");
        const y = tall ? H - 104 : y0 + 66;
        if (ph === "place") label(g, h.input.touch ? "Drag the white ball, then aim" : "Click to place the white ball", cx, y, Math.min(18, W * 0.043), "#ffd23f");
        else if (shots < 2) label(g, h.input.touch ? "Drag to aim. Pull the slider and let go" : "Point to aim. Press, pull back and let go", cx, y, Math.min(18, W * 0.043), "#ffffff");
      }
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, cx, H * 0.42, Math.min(62, W * 0.105) * (big.length > 12 ? 0.72 : 1) * (1 + clamp((bigT - 1.3) * 1.2, 0, 0.3)), bigC);
        g.globalAlpha = 1;
      }
    },
    poster() {
      furnish();
      dress();
      rack();
      t = 1;
      breaking = false;
      turn = 0;
      groups = [0, 0];
      const spots: [number, number, number][] = [[0, -9, 9], [8, -2.5, 1.5], [1, 5.5, 7.5], [11, 2.5, -5.5], [14, 11.5, 0.5], [3, -8, -5.5], [2, 14.5, 8], [9, -16, -1], [6, 18, -7]];
      w.balls.forEach((b) => (b.on = false));
      spots.forEach(([n, x, z]) => Object.assign(w.balls[n], { on: true, x, z }));
      angle = Math.atan2(-4.2, 8.8);
      power = 0.12;
      ph = "aim";
      this.draw(0);
      spots.forEach(([n]) => views[n].rotation.set(0, Math.atan2(-17 - w.balls[n].x, 30 - w.balls[n].z) + (n % 3) * 0.16 - 0.1, 0));
      lineA.visible = lineB.visible = lineC.visible = ghost.visible = halo.visible = false;
      cue.visible = true;
      const c = st.cam;
      c.up.set(0, 1, 0);
      c.position.set(-17, 14, 30);
      c.lookAt(1.5, 0.4, -2);
      st.r.render(S, c);
      ui.clear(0);
    },
    resize(W, H, dp) {
      st.resize(W, H, dp);
      ui.resize(W, H, dp);
      camera();
    },
    destroy() {
      faces.forEach((f) => f.dispose());
      st.destroy();
      ui.destroy();
    },
  };
}
