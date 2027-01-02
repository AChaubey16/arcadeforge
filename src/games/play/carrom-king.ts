import { Stage, THREE, bake, cyl, mat, mesh, soft, tex } from "../kit/three";
import { Glow, Puffs, reflections } from "../kit/look";
import { INK, Overlay } from "../kit/hud";
import { disc, label, rr, shade } from "../kit/two";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import { COL, NAME } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 88, root: 40, mood: "minor", beat: "soft", chords: [0, 0, 3, 4], lead: [0, -1, 2, 3, -1, 2, 0, -1, 4, -1, 3, 2, 3, -1, -1, -1] };

/** Half the playing square, the coins, the striker, and where a pocket is and how wide. */
const B = 10, R = 0.44, RS = 0.6, PK = B - 0.9, PR = 0.86, LINE = 7.15, END = 5.5, STEP = 1 / 240, DEC = 8.5, VMAX = 58;
const POCKETS = [[-PK, -PK], [PK, -PK], [-PK, PK], [PK, PK]];
interface Foe { name: string; err: number; look: number; tries: number; wood: string; art: string; face: string }
const FOES: Foe[] = [
  { name: "Chotu", err: 0.05, look: 6, tries: 4, wood: "#6b3a22", art: "#c0392b", face: "#ffb01f" },
  { name: "Meera", err: 0.036, look: 8, tries: 6, wood: "#2e4a3a", art: "#1f7a5a", face: "#ff8ad1" },
  { name: "Babu", err: 0.027, look: 10, tries: 8, wood: "#4a2a1f", art: "#b8561e", face: "#8fd14a" },
  { name: "Farah", err: 0.02, look: 13, tries: 12, wood: "#2a2a4a", art: "#4a3fb0", face: "#c9b6f2" },
  { name: "Raju", err: 0.015, look: 16, tries: 16, wood: "#5b2a2a", art: "#a8263a", face: "#7ce7ff" },
  { name: "Auntie Jo", err: 0.011, look: 20, tries: 22, wood: "#3b2a1a", art: "#8a5a12", face: "#ffd9a8" },
  { name: "Kabir", err: 0.008, look: 24, tries: 30, wood: "#1f3a4a", art: "#12708f", face: "#ff6f4f" },
  { name: "Lata", err: 0.006, look: 28, tries: 38, wood: "#43204a", art: "#8a2a9a", face: "#5b8def" },
  { name: "The Uncle", err: 0.0042, look: 34, tries: 48, wood: "#2a2018", art: "#7a5a2a", face: "#f4f4f4" },
  { name: "Maharani", err: 0.003, look: 40, tries: 60, wood: "#4a1220", art: "#c08a1a", face: "#ffd23f" },
];
const STRIKER: Record<string, [string, string, string]> = { pearl: ["#f7efe0", "#d23b3b", "#1f2a4a"], tide: ["#dff4ff", "#1f7ae0", "#0b2a5a"], jade: ["#e2f7e6", "#16a05a", "#0c3a24"], royal: ["#ffe9a8", "#8a2be2", "#5a1010"] };

/** kind: 0 and 1 are the players' coins, 2 the queen, 3 the striker. */
interface Coin { kind: number; x: number; z: number; vx: number; vz: number; on: boolean; r: number; m: number; fall: number; px: number; pz: number }
type Hit = (what: "coin" | "rail" | "pocket", v: number, c: Coin) => void;
function advance(C: Coin[], dt: number, hit?: Hit) {
  let live = false;
  for (const c of C) {
    if (!c.on) continue;
    const v = Math.hypot(c.vx, c.vz);
    if (v < 0.03) {
      c.vx = c.vz = 0;
      continue;
    }
    live = true;
    const k = Math.max(0, v - (DEC + v * 0.16) * dt) / v;
    c.vx *= k;
    c.vz *= k;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
  }
  if (!live) return false;
  for (let i = 0; i < C.length; i++) {
    const a = C[i];
    if (!a.on) continue;
    const am = a.vx !== 0 || a.vz !== 0;
    for (let j = i + 1; j < C.length; j++) {
      const b = C[j];
      if (!b.on || (!am && !b.vx && !b.vz)) continue;
      const dx = b.x - a.x, dz = b.z - a.z, s = a.r + b.r, d2 = dx * dx + dz * dz;
      if (d2 >= s * s || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, o = s - d, M = a.m + b.m;
      a.x -= (nx * o * b.m) / M;
      a.z -= (nz * o * b.m) / M;
      b.x += (nx * o * a.m) / M;
      b.z += (nz * o * a.m) / M;
      const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (vn <= 0) continue;
      const q = (1.93 * vn) / M;
      a.vx -= nx * q * b.m;
      a.vz -= nz * q * b.m;
      b.vx += nx * q * a.m;
      b.vz += nz * q * a.m;
      hit?.("coin", vn, a);
    }
    if (!am) continue;
    if (Math.abs(a.x) > PK - PR && Math.abs(a.z) > PK - PR) {
      for (const [x, z] of POCKETS) if (Math.hypot(a.x - x, a.z - z) < PR - a.r * 0.42) {
        a.on = false;
        a.px = x;
        a.pz = z;
        hit?.("pocket", Math.hypot(a.vx, a.vz), a);
        break;
      }
      if (!a.on) continue;
    }
    const L = B - a.r;
    if (Math.abs(a.x) > L) {
      const s = Math.sign(a.x);
      a.x = s * L;
      if (a.vx * s > 0) {
        hit?.("rail", Math.abs(a.vx), a);
        a.vx *= -0.78;
        a.vz *= 0.95;
      }
    }
    if (Math.abs(a.z) > L) {
      const s = Math.sign(a.z);
      a.z = s * L;
      if (a.vz * s > 0) {
        hit?.("rail", Math.abs(a.vz), a);
        a.vz *= -0.78;
        a.vx *= 0.95;
      }
    }
  }
  return true;
}
const coin = (kind: number, x = 0, z = 0): Coin => ({ kind, x, z, vx: 0, vz: 0, on: true, r: kind === 3 ? RS : R, m: kind === 3 ? 2.6 : 1, fall: 0, px: 0, pz: 0 });

export function create(h: Host): Game {
  const st = new Stage(h, { raw: true, sky: ["#2a1a22", "#1a1018"], fog: [200, 400], fov: 30, sun: { dir: [-11, 24, -9], area: 17, power: 2.5, color: "#ffe6c0" }, ambient: { sky: "#fff0dc", ground: "#6a4a4a", power: 0.85 } });
  const glow = new Glow(st, 0.28, 0.6, 1, 1.05), ui = new Overlay(h), S = st.scene, dust = new Puffs(S, 90);
  const freeEnv = reflections(st, "#3a2a30", "#1c1216", [["#ffe2b0", 9], ["#ffffff", 5], ["#ffb066", 6], ["#a8c8ff", 3]], 0.55);
  const level = () => clamp(h.level, 1, FOES.length) - 1, foe = () => FOES[level()];

  /* ---------- the table ---------- */
  const room = new THREE.Group(), table = new THREE.Group();
  S.add(room, table);
  {
    // A block-printed cloth under the board, a glass of tea and a bowl of biscuits.
    const cloth = tex(512, 512, (g) => {
      g.fillStyle = "#7a2636";
      g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const cx = x * 128 + 64, cy = y * 128 + 64;
        g.fillStyle = (x + y) % 2 ? "#e0a53a" : "#f3e2c0";
        for (let i = 0; i < 8; i++) {
          g.save();
          g.translate(cx, cy);
          g.rotate((i * TAU) / 8);
          g.beginPath();
          g.ellipse(0, -24, 7, 16, 0, 0, 7);
          g.fill();
          g.restore();
        }
        disc(g, cx, cy, 8, "#7a2636");
        disc(g, cx, cy, 5, "#e0a53a");
        g.fillStyle = "rgba(243,226,192,.6)";
        for (const [a, b] of [[-64, -64], [0, -64], [-64, 0]]) disc(g, cx + a, cy + b, 5, "#c98a3a");
      }
    });
    cloth.repeat.set(9, 9);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cloth, color: "#7d6a78", roughness: 0.95, envMapIntensity: 0.25 }));
    f.position.y = -1.3;
    f.receiveShadow = true;
    room.add(f);
    const tea = new THREE.Group();
    tea.add(mesh(new THREE.CylinderGeometry(1.15, 0.9, 2.8, 24), new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.28, roughness: 0.05 })), mesh(new THREE.CylinderGeometry(1.03, 0.84, 2.1, 24).translate(0, -0.2, 0), new THREE.MeshStandardMaterial({ color: "#b8692c", roughness: 0.25 })), mesh(bake([cyl(1.9, 1.5, 0.24, 30, "#f6efe2", [0, -1.5, 0]), cyl(1.4, 1.3, 0.26, 30, "#e8dcc6", [0, -1.47, 0])]), mat.gloss, true, true));
    tea.position.set(-16.5, 0.35, -7);
    const plate = mesh(bake([cyl(2.6, 1.9, 0.4, 34, "#2c6a8a", [0, -1.05, 0]), cyl(2.1, 2, 0.42, 34, "#3f86a8", [0, -1.02, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => cyl(0.74, 0.74, 0.24, 20, i % 2 ? "#e0a85a" : "#d4964a", [Math.sin(i * 1.15) * 1.05, -0.68 + (i % 3) * 0.13, Math.cos(i * 1.15) * 1], [0.14 * (i % 3), 0, 0.12]))]), mat.solid, true, true);
    plate.position.set(16.8, 0, 5.5);
    room.add(tea, plate);
  }
  let made = "";
  const BLACK = "#1d1a20", WHITE = "#f4e6c8", QUEEN = "#e0264a";
  function furnish() {
    const f = h.duo ? { ...FOES[0], wood: "#5b2f1c", art: "#b02a3a", name: "duo" } : foe();
    if (made === f.name) return;
    made = f.name;
    table.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    table.clear();
    const N = 1536, K = N / (B * 2), face = tex(N, N, (g) => {
      const q = seeded(3);
      g.fillStyle = "#ecc98d";
      g.fillRect(0, 0, N, N);
      for (let i = 0; i < 420; i++) {
        g.strokeStyle = q() > 0.45 ? "rgba(150,92,38,.10)" : "rgba(255,240,205,.16)";
        g.lineWidth = 1 + q() * 6;
        const y = q() * N, a = q() * 26 - 13;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(N * 0.3, y + a, N * 0.7, y - a, N, y + a * 0.5);
        g.stroke();
      }
      const v = g.createRadialGradient(N / 2, N / 2, N * 0.1, N / 2, N / 2, N * 0.75);
      v.addColorStop(0, "rgba(255,246,222,.3)");
      v.addColorStop(1, "rgba(120,62,20,.28)");
      g.fillStyle = v;
      g.fillRect(0, 0, N, N);
      const ink = "#2a1712", art = f.art;
      // Base lines with a red spot at each end, once per side.
      for (let s = 0; s < 4; s++) {
        g.save();
        g.translate(N / 2, N / 2);
        g.rotate((s * Math.PI) / 2);
        g.strokeStyle = ink;
        g.lineWidth = 5;
        for (const o of [-0.62, 0.62]) {
          g.beginPath();
          g.moveTo(-END * K, (LINE + o) * K);
          g.lineTo(END * K, (LINE + o) * K);
          g.stroke();
        }
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-END * K, (LINE + 0.48) * K);
        g.lineTo(END * K, (LINE + 0.48) * K);
        g.stroke();
        for (const e of [-1, 1]) {
          disc(g, e * END * K, LINE * K, 0.64 * K, ink);
          disc(g, e * END * K, LINE * K, 0.57 * K, "#ecc98d");
          disc(g, e * END * K, LINE * K, 0.44 * K, art);
        }
        // Arrow into the corner.
        g.rotate(-Math.PI / 4);
        g.strokeStyle = g.fillStyle = ink;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(0, 4.6 * K);
        g.lineTo(0, 11.2 * K);
        g.stroke();
        g.beginPath();
        g.moveTo(0, 11.5 * K);
        g.lineTo(-0.22 * K, 10.9 * K);
        g.lineTo(0.22 * K, 10.9 * K);
        g.fill();
        g.beginPath();
        g.arc(0, 5.3 * K, 0.85 * K, -2.5, -0.64, true);
        g.stroke();
        g.restore();
      }
      const ring = (r: number, w: number, c: string) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.arc(N / 2, N / 2, r * K, 0, TAU);
        g.stroke();
      };
      // Centre rosette.
      ring(3.1, 6, ink);
      ring(2.94, 2.5, ink);
      for (let i = 0; i < 16; i++) {
        g.save();
        g.translate(N / 2, N / 2);
        g.rotate((i * TAU) / 16);
        g.fillStyle = i % 2 ? art : shade(art, -0.45);
        g.beginPath();
        g.moveTo(0, -0.6 * K);
        g.quadraticCurveTo(0.5 * K, -1.6 * K, 0, -2.82 * K);
        g.quadraticCurveTo(-0.5 * K, -1.6 * K, 0, -0.6 * K);
        g.fill();
        g.restore();
        disc(g, N / 2 + Math.sin(((i + 0.5) * TAU) / 16) * 2.66 * K, N / 2 + Math.cos(((i + 0.5) * TAU) / 16) * 2.66 * K, 6, "#e0a53a");
      }
      disc(g, N / 2, N / 2, 0.66 * K, ink);
      disc(g, N / 2, N / 2, 0.58 * K, "#ecc98d");
      disc(g, N / 2, N / 2, 0.47 * K, art);
    });
    const top = new THREE.Shape([new THREE.Vector2(-B, -B), new THREE.Vector2(B, -B), new THREE.Vector2(B, B), new THREE.Vector2(-B, B)]);
    for (const [x, z] of POCKETS) top.holes.push(new THREE.Path().absarc(x, -z, PR, 0, TAU, true) as THREE.Path);
    const tg = new THREE.ShapeGeometry(top, 28), uv = tg.attributes.uv, po = tg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (po.getX(i) + B) / (2 * B), (po.getY(i) + B) / (2 * B));
    const bed = new THREE.Mesh(tg.rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.18 }));
    bed.receiveShadow = true;
    const grain = tex(512, 128, (g) => {
      const q = seeded(8);
      g.fillStyle = f.wood;
      g.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 120; i++) {
        g.strokeStyle = q() > 0.5 ? "rgba(0,0,0,.2)" : "rgba(255,200,140,.1)";
        g.lineWidth = 1 + q() * 3;
        const y = q() * 128;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(170, y + q() * 12 - 6, 340, y - q() * 12 + 6, 512, y);
        g.stroke();
      }
    });
    grain.repeat.set(0.08, 0.3);
    const o = B + 1.75, c = 0.9, out = new THREE.Shape();
    out.moveTo(-o + c, -o);
    for (const [x, y, a, b] of [[o - c, -o, o, -o], [o, o - c, o, o], [-o + c, o, -o, o], [-o, -o + c, -o, -o]] as const) {
      out.lineTo(x, y);
      const k = [[o, -o + c], [o - c, o], [-o, o - c], [-o + c, -o]][[o - c, o, -o + c, -o].indexOf(x)];
      out.quadraticCurveTo(a, b, k[0], k[1]);
    }
    out.holes.push(new THREE.Path([new THREE.Vector2(-B, -B), new THREE.Vector2(-B, B), new THREE.Vector2(B, B), new THREE.Vector2(B, -B)]));
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(out, { depth: 1.5, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 8 }).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.4, clearcoat: 0.9, clearcoatRoughness: 0.2 }));
    frame.position.y = -0.85;
    frame.castShadow = frame.receiveShadow = true;
    const bits: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], n = o - 0.6;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      // Brass corners, and a dark net under every pocket.
      bits.push(soft(1.5, 0.12, 0.34, 0.05, "#d9a441", [a * (n - 0.3), 0.83, b * (o - 0.28)]), soft(0.34, 0.12, 1.5, 0.05, "#d9a441", [a * (o - 0.28), 0.83, b * (n - 0.3)]));
      dark.push(cyl(PR, PR, 1.1, 30, "#0b0709", [a * PK, -0.62, b * PK]));
    }
    bits.push(soft(o * 2 - 0.8, 0.5, o * 2 - 0.8, 0.1, "#1c1210", [0, -1.05, 0]));
    const rim = bake(POCKETS.map(([x, z]) => {
      const g = new THREE.TorusGeometry(PR, 0.05, 8, 36).rotateX(Math.PI / 2).toNonIndexed(), k = new THREE.Color("#3a1d14"), q = g.attributes.position.count, a = new Float32Array(q * 3);
      for (let i = 0; i < q; i++) k.toArray(a, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(a, 3));
      g.deleteAttribute("uv");
      return g.translate(x, 0.005, z);
    }));
    table.add(bed, frame, mesh(bake(bits), mat.gloss, true, true), mesh(bake(dark), mat.glow, false), mesh(rim, mat.gloss, false));
  }

  /* ---------- pieces ---------- */
  const H = 0.26;
  function discGeo(r: number, c: string, groove: string) {
    const p = [[0, 0], [r * 0.9, 0], [r, 0.05], [r, H - 0.05], [r * 0.93, H], [r * 0.78, H], [r * 0.74, H - 0.03], [r * 0.68, H - 0.03], [r * 0.64, H], [r * 0.42, H], [r * 0.38, H - 0.03], [r * 0.3, H - 0.03], [r * 0.26, H], [0, H]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(p, 40).toNonIndexed(), q = g.attributes.position, a = new Float32Array(q.count * 3), A = new THREE.Color(c), G = new THREE.Color(groove);
    for (let i = 0; i < q.count; i++) (q.getY(i) > H - 0.04 && q.getY(i) < H - 0.01 && Math.hypot(q.getX(i), q.getZ(i)) < r * 0.8 ? G : A).toArray(a, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g;
  }
  const lacquer = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
  const GEO = [discGeo(R, WHITE, "#b08a4a"), discGeo(R, BLACK, "#6a5a5e"), discGeo(R, QUEEN, "#ffc2cc")];
  const coins: Coin[] = [];
  let views: THREE.Mesh[] = [];
  const strikerM = new THREE.Mesh(new THREE.BufferGeometry(), lacquer), halo = new THREE.Mesh(new THREE.RingGeometry(RS * 1.15, RS * 1.45, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd23f").multiplyScalar(1.6), transparent: true, depthWrite: false }));
  strikerM.castShadow = true;
  halo.position.y = 0.02;
  S.add(strikerM, halo);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(RS * 0.9, 36).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }));
  cap.position.y = H + 0.004;
  strikerM.add(cap);
  let dressed = "";
  function dress() {
    if (dressed === h.skin) return;
    dressed = h.skin;
    const [a, b, c] = STRIKER[h.skin] ?? STRIKER.pearl;
    strikerM.geometry.dispose();
    strikerM.geometry = discGeo(RS, a, a);
    (cap.material as THREE.MeshPhysicalMaterial).map?.dispose();
    (cap.material as THREE.MeshPhysicalMaterial).map = tex(256, 256, (g) => {
      g.fillStyle = a;
      g.fillRect(0, 0, 256, 256);
      g.translate(128, 128);
      g.lineWidth = 9;
      g.strokeStyle = b;
      g.beginPath();
      g.arc(0, 0, 108, 0, TAU);
      g.stroke();
      for (let i = 0; i < 8; i++) {
        g.rotate(TAU / 8);
        g.fillStyle = i % 2 ? b : c;
        g.beginPath();
        g.moveTo(0, -18);
        g.lineTo(20, -46);
        g.lineTo(0, -92);
        g.lineTo(-20, -46);
        g.fill();
      }
      disc(g, 0, 0, 17, b);
      disc(g, 0, 0, 8, a);
    });
    (cap.material as THREE.MeshPhysicalMaterial).needsUpdate = true;
  }

  /* ---------- the match ---------- */
  type Ph = "aim" | "roll" | "wait" | "end";
  let ph: Ph = "wait", turn: 0 | 1 = 0, slide = 0, wait = 0, pull = { on: false, x: 0, y: 0 }, ang = 0, pow = 0, potted: number[] = [], queen: -1 | 0 | 1 | 2 = -1, pending = false, acc = 0, think = 0, plan: { s: number; a: number; p: number } | null = null, ideas: { s: number; a: number; p: number; v: number }[] = [], msg = { s: "", t: 0, c: "#fff" }, view = 0, t = 0, streak = 0, shots = 0, starts = 0, sliding = false, first = true, zoom = 0;
  let striker = coin(3);
  const each = () => (h.duo || h.level > 2 || h.auto ? 9 : 5), left = (w: 0 | 1) => coins.filter((c) => c.kind === w && c.on).length, human = () => !h.auto && (turn === 0 || h.duo), named = (w: 0 | 1) => (h.duo ? NAME[w] : w ? foe().name : "You");
  const side = (w = turn) => (w === 0 ? 1 : -1);
  const say = (s: string, c = "#ffffff", d = 1.5) => (msg = { s, c, t: d });
  function setup() {
    coins.length = 0;
    views.forEach((v) => v.removeFromParent());
    const n = each();
    coins.push(coin(2));
    const put = (k: number, r: number, a: number) => coins.push(coin(k, Math.sin(a) * r, Math.cos(a) * r));
    // Six round the queen, the rest outside, colours taking turns.
    const g = R * 2.03, rot = rand(0, TAU);
    for (let i = 0; i < 6; i++) put(i % 2, g, rot + (i * TAU) / 6);
    const more = n * 2 - 6;
    for (let i = 0; i < more; i++) put(i % 2, more > 6 ? (i % 2 ? g * 1.76 : g * 2.02) : g * 1.76, rot + ((i + (more > 6 ? 0 : 0.5)) * TAU) / more);
    for (let k = 0; k < 120; k++) advanceRest();
    views = coins.map((c) => {
      const m = new THREE.Mesh(GEO[c.kind], lacquer);
      m.castShadow = true;
      S.add(m);
      return m;
    });
  }
  /** Nudge overlapping coins apart without moving them otherwise. */
  function advanceRest() {
    for (let i = 0; i < coins.length; i++) for (let j = i + 1; j < coins.length; j++) {
      const a = coins[i], b = coins[j], d = Math.hypot(b.x - a.x, b.z - a.z) || 0.01, o = a.r + b.r + 0.005 - d;
      if (!a.on || !b.on || o <= 0) continue;
      const nx = ((b.x - a.x) / d) * o * 0.5, nz = ((b.z - a.z) / d) * o * 0.5;
      a.x -= nx;
      a.z -= nz;
      b.x += nx;
      b.z += nz;
    }
  }
  function reset() {
    furnish();
    dress();
    setup();
    turn = h.duo ? ((starts++ % 2) as 0 | 1) : 0;
    queen = -1;
    pending = false;
    streak = shots = 0;
    first = true;
    view = h.duo && turn ? 1 : 0;
    t = acc = zoom = 0;
    msg = { s: "", c: "#fff", t: 0 };
    begin();
    if (h.phase === "play") say(h.duo ? `${named(turn)} breaks` : `You are white, ${foe().name} is black`, "#ffd23f", 2.2);
  }
  function begin() {
    ph = "aim";
    slide = 0;
    pull.on = sliding = false;
    pow = 0;
    plan = null;
    ideas = [];
    think = human() ? 0 : rand(0.5, 0.9);
    striker = coin(3, 0, side() * LINE);
    free();
    ang = Math.atan2(0 - striker.x, 0 - striker.z);
  }
  /** Slide off any coin sitting on the line. */
  function free(want = slide) {
    slide = clamp(want, -END, END);
    for (let k = 0; k < 60; k++) {
      const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.2, x = clamp(slide + o, -END, END);
      if (coins.every((c) => !c.on || Math.hypot(c.x - x, c.z - striker.z) > c.r + RS + 0.02)) {
        striker.x = x;
        return;
      }
    }
  }
  function shoot(a: number, p: number) {
    const v = lerp(9, VMAX, p);
    striker.vx = Math.sin(a) * v;
    striker.vz = Math.cos(a) * v;
    potted = [];
    ph = "roll";
    wait = 0;
    if (human()) shots++;
    if (h.phase === "play") h.sound.thud(0.5 + p * 0.5);
    for (let i = 0; i < 6; i++) dust.add(striker.x, 0.15, striker.z, rand(-1, 1), rand(0, 0.6), rand(-1, 1), "#fff3dc", 0.5, 0.5, 0.25, 2);
  }
  const hear: Hit = (what, v, c) => {
    if (what === "pocket") {
      potted.push(c.kind);
      c.fall = 0.001;
      st.bits.burst(c.px, 0.3, c.pz, c.kind === 3 ? ["#ffffff"] : c.kind === 2 ? [QUEEN, "#ffd23f", "#ffffff"] : ["#ffd23f", "#ffffff", c.kind ? "#5a5060" : WHITE], c.kind === 2 ? 30 : 14, 5, 0.18, 0.7, 11);
      if (h.phase === "play") {
        h.sound.tone(170, 0.2, { type: "sine", vol: 0.35, to: 80 });
        if (c.kind !== 3) h.sound.pop(6);
      }
    } else if (h.phase === "play" && v > 1.2) {
      const k = Math.min(1, v / 32);
      // A dry wooden click.
      if (what === "coin") h.sound.noise(0.035, { f: 2600 + k * 1500, type: "bandpass", q: 3, vol: 0.5 * k + 0.06 });
      else h.sound.noise(0.06, { f: 900, type: "bandpass", q: 2, vol: 0.4 * k + 0.04 });
    }
  };
  function back(kind: number) {
    const c = coins.find((q) => q.kind === kind && !q.on);
    if (!c) return false;
    Object.assign(c, { on: true, fall: 0, vx: 0, vz: 0, x: 0, z: 0 });
    for (let k = 0; k < 90; k++) {
      const r = k * 0.05, a = k * 2.4;
      c.x = Math.sin(a) * r;
      c.z = Math.cos(a) * r;
      if (coins.every((q) => q === c || !q.on || Math.hypot(q.x - c.x, q.z - c.z) > R * 2 + 0.02)) break;
    }
    return true;
  }
  function settle() {
    const me = turn, foul = potted.includes(3), mine = potted.filter((k) => k === me).length, red = potted.includes(2);
    let again = false;
    if (foul) {
      if (red) back(2);
      if (pending) back(2);
      pending = false;
      // Anything of yours that went down comes back, and one more as the fine.
      for (let i = 0; i < mine + 1; i++) back(me);
      say(coins.some((c) => c.kind === me) ? "Foul! Striker in the pocket" : "Foul!", "#ff8a7a", 1.7);
    } else {
      const done = left(me) === 0;
      if (pending) {
        pending = false;
        if (mine) {
          queen = me;
          again = true;
          say("Queen covered!", "#ff9ab0", 1.6);
          if (h.phase === "play") h.sound.winner();
        } else {
          back(2);
          say("No cover. The queen returns", "#ff8a7a", 1.7);
        }
      } else if (red) {
        if (mine && !done) {
          queen = me;
          again = true;
          say("Queen and cover!", "#ff9ab0", 1.6);
        } else if (mine && done) {
          queen = me;
          again = true;
        } else if (each() > left(me)) {
          pending = true;
          again = true;
          say("Now cover the queen", "#ff9ab0", 1.6);
        } else {
          back(2);
          say("Pot one of yours first", "#ff8a7a", 1.6);
        }
      } else if (mine) again = true;
      // The last coin may not go before the queen has.
      if (left(me) === 0 && queen < 0) {
        back(me);
        again = false;
        say("Queen first! Coin returned", "#ff8a7a", 1.8);
      }
    }
    for (const w of [me, (1 - me) as 0 | 1]) {
      if (left(w) > 0) continue;
      if (queen >= 0) return finish(w);
      // You knocked in their last one: it goes back too.
      back(w);
    }
    if (again) {
      streak++;
      if (streak > 1 && mine && !red) say(["Nice run!", "On fire!", "Unstoppable!"][Math.min(2, streak - 2)], "#ffd23f", 1.1);
    } else {
      streak = 0;
      turn = (1 - turn) as 0 | 1;
      if (h.duo && h.phase === "play" && !msg.t) say(`${named(turn)}’s turn`, "#ffffff", 1.1);
    }
    if (mine && !foul && human()) h.coin(mine * 2 + (red ? 3 : 0));
    first = false;
    ph = "wait";
    wait = h.duo && !again ? 0.75 : 0.35;
  }
  function finish(w: 0 | 1) {
    ph = "end";
    const gap = left((1 - w) as 0 | 1);
    if (h.duo) return h.duel(w, `${gap} ${gap === 1 ? "coin" : "coins"} to spare${queen === w ? ", and the queen" : ""}`);
    if (w === 0) {
      h.coin(15 + level() * 4);
      h.win(gap >= Math.ceil(each() * 0.55) ? 3 : gap >= Math.ceil(each() * 0.25) ? 2 : 1, `You beat ${foe().name}!`);
    } else h.over(`${foe().name} wins`);
  }

  /* ---------- the computer ---------- */
  const SIM: Coin[] = [];
  function trial(s: number, a: number, p: number) {
    while (SIM.length < coins.length + 1) SIM.push(coin(0));
    SIM.length = coins.length + 1;
    coins.forEach((c, i) => Object.assign(SIM[i], c));
    const v = lerp(9, VMAX, p), k = SIM[coins.length];
    Object.assign(k, striker, { x: s, z: striker.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, on: true });
    const was = coins.map((c) => c.on);
    for (let i = 0; i < 900 && advance(SIM, STEP * 1.5); i++);
    let val = 0;
    const down = SIM.map((c, i) => (i < was.length ? was[i] && !c.on : !c.on)), me = turn, mine = coins.filter((c, i) => c.kind === me && down[i]).length, theirs = coins.filter((c, i) => c.kind === 1 - me && down[i]).length, red = coins.some((c, i) => c.kind === 2 && down[i]), n = left(me);
    val += mine * 10 - theirs * 7;
    if (down[coins.length]) val -= 26;
    if (red) val += mine ? 16 : n < each() ? 9 : -3;
    if (pending && mine) val += 12;
    if (mine >= n && queen < 0 && !red && !pending) val -= 30;
    if (mine >= n && queen >= 0) val += 60;
    // Otherwise leave your own coins near pockets and theirs away from them.
    SIM.forEach((c, i) => {
      if (i >= coins.length || !c.on || c.kind > 1) return;
      const d = Math.min(...POCKETS.map(([x, z]) => Math.hypot(c.x - x, c.z - z)));
      val += (c.kind === me ? 1 : -1) * Math.max(0, 4 - d) * 0.14;
    });
    return val;
  }
  function dream(f: Foe) {
    const z = striker.z, L: typeof ideas = [], want = coins.filter((c) => c.on && (c.kind === turn || (c.kind === 2 && !pending && left(turn) < each())));
    for (const c of want) for (const [px, pz] of POCKETS) {
      const dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz), gx = c.x - (dx / d) * (R + RS), gz = c.z - (dz / d) * (R + RS);
      for (let i = 0; i <= 10; i++) {
        const s = lerp(-END, END, i / 10), ax = gx - s, az = gz - z, l = Math.hypot(ax, az), cut = (ax * dx + az * dz) / (l * d);
        if (cut < 0.3 || l < 0.6 || coins.some((q) => q.on && Math.hypot(q.x - s, q.z - z) < q.r + RS)) continue;
        // Anything in the way of the striker or the coin?
        const block = (x0: number, z0: number, ex: number, ez: number, r: number, skip: Coin) => coins.some((q) => {
          if (q === skip || !q.on) return false;
          const e2 = ex * ex + ez * ez, u = clamp(((q.x - x0) * ex + (q.z - z0) * ez) / e2, 0, 1);
          return Math.hypot(q.x - x0 - ex * u, q.z - z0 - ez * u) < r + R - 0.04;
        });
        if (block(s, z, ax, az, RS, c)) continue;
        const open = !block(c.x, c.z, dx * 0.94, dz * 0.94, R, c), need = clamp((Math.sqrt(2 * DEC * (d * 1.25)) / Math.max(0.35, cut) + l * 0.9 - 4) / (VMAX - 9), 0.08, 1);
        L.push({ s, a: Math.atan2(ax, az), p: need, v: cut * 5 - d * 0.16 - l * 0.05 - (open ? 0 : 4) + (c.kind === 2 ? 1 : 0) });
      }
    }
    L.sort((a, b) => b.v - a.v);
    const out = L.slice(0, f.look);
    // A few hopeful smashes when nothing is on.
    for (let i = 0; i < Math.max(3, f.look / 4); i++) {
      const c = want[Math.floor(Math.random() * want.length)] ?? coins[0], s = rand(-END, END);
      if (coins.every((q) => !q.on || Math.hypot(q.x - s, q.z - z) > q.r + RS)) out.push({ s, a: Math.atan2(c.x - s, c.z - z) + rand(-0.06, 0.06), p: rand(0.35, 1), v: 0 });
    }
    return out;
  }
  function brain(dt: number) {
    const f = h.auto && turn === 0 ? { ...FOES[6], ...ME } : foe();
    if (!plan) {
      if (!ideas.length) ideas = dream(f);
      for (let k = 0; k < 3; k++) {
        const c = ideas.find((q) => q.v > -999);
        if (!c) break;
        const v = trial(c.s, c.a, c.p);
        best = !best || v > best.v ? { ...c, v } : best;
        c.v = -9999;
      }
      if (ideas.every((q) => q.v < -999)) {
        plan = best ?? { s: 0, a: ang, p: 0.8 };
        // Hands are not perfect, and worse the harder the shot.
        plan.a += (rand(-1, 1) + rand(-1, 1)) * f.err * (first ? 1.5 : 1);
        plan.p = clamp(plan.p * (1 + rand(-1, 1) * f.err * 3), 0.06, 1);
        best = null;
      }
      return;
    }
    think -= dt;
    slide = lerp(slide, plan.s, ease(7, dt));
    striker.x = slide;
    ang += Math.atan2(Math.sin(plan.a - ang), Math.cos(plan.a - ang)) * ease(8, dt);
    if (Math.abs(slide - plan.s) < 0.06) pow = Math.min(plan.p, pow + dt * 1.5);
    if (think < 0 && pow >= plan.p) {
      striker.x = plan.s;
      shoot(plan.a, plan.p);
      pow = 0;
    }
  }
  const ME: Partial<Foe> = {};
  let best: { s: number; a: number; p: number; v: number } | null = null;

  /* ---------- input ---------- */
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1), hitP = new THREE.Vector3();
  const ground = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2((x / h.w) * 2 - 1, 1 - (y / h.h) * 2), st.cam);
    return ray.ray.intersectPlane(flat, hitP);
  };
  const bar = () => {
    const w = Math.min(330, h.w - 70);
    return { x: h.w / 2 - w / 2, y: h.h - (h.w < h.h ? 84 : 40), w, h: 30 };
  };
  function control(dt: number) {
    const i = h.input, b = bar(), dir = side();
    const mv = i.axis;
    if (mv && !pull.on) free(slide + mv * dir * dt * 6);
    if (i.pressed) {
      if (i.y > b.y - 16 && i.y < b.y + b.h + 16 && i.x > b.x - 24 && i.x < b.x + b.w + 24) sliding = true;
      else {
        pull = { on: true, x: i.x, y: i.y };
        pow = 0;
      }
    }
    if (sliding) {
      free((((i.x - b.x) / b.w) * 2 - 1) * END * dir);
      if (!i.down) sliding = false;
      return;
    }
    if (!pull.on) return;
    const a = ground(pull.x, pull.y)?.clone(), c = ground(i.x, i.y);
    if (a && c) {
      const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz);
      pow = clamp((d - 0.5) / 7.5, 0, 1);
      if (d > 0.35) ang = Math.atan2(dx, dz);
    }
    if (!i.down) {
      pull.on = false;
      if (pow > 0.04) shoot(ang, pow ** 1.15);
      pow = 0;
    }
  }

  /* ---------- pictures ---------- */
  const line = new THREE.Group(), DOT = 46, dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), transparent: true, depthWrite: false }), DOT), ghost = new THREE.Mesh(new THREE.RingGeometry(RS * 0.86, RS, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5), transparent: true, depthWrite: false })), m4 = new THREE.Matrix4();
  dots.frustumCulled = false;
  line.add(dots, ghost);
  S.add(line);
  const shaft = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb02e").multiplyScalar(1.5), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  S.add(shaft);
  function guide() {
    const on = ph === "aim" && !h.clean && (human() ? true : !!plan);
    line.visible = on;
    shaft.visible = on && pow > 0.03;
    halo.visible = ph === "aim" && human();
    halo.position.set(striker.x, 0.02, striker.z);
    halo.scale.setScalar(1 + Math.sin(t * 5) * 0.05);
    if (!on) return;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    let d = 40, tgt: Coin | null = null;
    for (const c of coins) {
      if (!c.on) continue;
      const rx = c.x - striker.x, rz = c.z - striker.z, u = rx * dx + rz * dz, o2 = rx * rx + rz * rz - u * u, s = c.r + RS;
      if (u <= 0 || o2 >= s * s) continue;
      const q = u - Math.sqrt(s * s - o2);
      if (q < d) {
        d = q;
        tgt = c;
      }
    }
    for (const [p, v] of [[striker.x, dx], [striker.z, dz]]) if (Math.abs(v) > 1e-4) d = Math.min(d, (Math.sign(v) * (B - RS) - p) / v);
    const ex = striker.x + dx * d, ez = striker.z + dz * d;
    let n = 0;
    const dot = (x: number, z: number, k: number) => {
      if (n < DOT) dots.setMatrixAt(n++, m4.makeScale(k, 1, k).setPosition(x, 0.03, z));
    };
    for (let q = RS + 0.35; q < d - RS * 0.9; q += 0.5) dot(striker.x + dx * q, striker.z + dz * q, 1);
    ghost.position.set(ex, 0.03, ez);
    if (tgt && Math.hypot(tgt.x - ex, tgt.z - ez) < tgt.r + RS + 0.05) {
      // Where the coin goes. Later opponents give you less of it.
      const a = Math.atan2(tgt.x - ex, tgt.z - ez), len = h.duo ? 3.4 : Math.max(1.6, 5 - h.level * 0.35);
      for (let q = R + 0.2; q < len; q += 0.36) dot(tgt.x + Math.sin(a) * q, tgt.z + Math.cos(a) * q, 1.15 - (q / len) * 0.6);
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;
    shaft.position.set(striker.x - dx * RS, 0.18, striker.z - dz * RS);
    shaft.rotation.y = ang + Math.PI;
    shaft.scale.set(1, 0.4, 0.4 + pow * 3.6);
    (shaft.material as THREE.MeshBasicMaterial).color.setHSL(0.13 - pow * 0.13, 1, 0.55).multiplyScalar(1.5);
  }
  /** Potted coins line up on the frame in front of their owner. */
  function draw(dt: number) {
    const kept = [0, 0];
    coins.forEach((c, i) => {
      const v = views[i];
      if (c.on) {
        v.visible = true;
        v.position.set(c.x, 0.01, c.z);
        v.rotation.set(0, c.x * 2, 0);
        v.scale.setScalar(1);
        return;
      }
      c.fall += dt;
      const own = c.kind === 2 ? (queen >= 0 ? queen : turn) : c.kind, k = c.kind === 2 ? -1 : kept[own]++;
      if (c.fall < 0.4) {
        // Drop through the hole.
        v.position.set(lerp(v.position.x, c.px, 0.3), -c.fall * c.fall * 11, lerp(v.position.z, c.pz, 0.3));
        v.rotation.x = c.fall * 5;
      } else {
        const s = side(own as 0 | 1), e = clamp((c.fall - 0.4) * 2.5, 0, 1), q = 1 - (1 - e) ** 3;
        v.position.set(s * (-4.6 + (k + 1) * 0.96), 0.79 + (1 - q) * 2.4, s * (B + 0.92));
        v.rotation.set(0, 0, 0);
        v.scale.setScalar(Math.max(0.01, q) * 0.94);
      }
    });
    const s = striker;
    if (s.on) {
      strikerM.visible = ph !== "wait";
      strikerM.position.set(s.x, 0.01, s.z);
      strikerM.rotation.set(0, strikerM.rotation.y + Math.hypot(s.vx, s.vz) * dt * 0.4, 0);
    } else {
      s.fall += dt;
      strikerM.position.set(lerp(strikerM.position.x, s.px, 0.3), -s.fall * s.fall * 11, lerp(strikerM.position.z, s.pz, 0.3));
      strikerM.visible = s.fall < 0.5;
    }
    guide();
    /* camera: over the shoulder of whoever is up */
    view = lerp(view, h.duo && turn === 1 ? 1 : 0, ease(4, dt));
    zoom = lerp(zoom, ph === "roll" ? 1 : 0, ease(3, dt));
    const a = view * Math.PI, asp = st.cam.aspect, tall = asp < 1, need = tall ? 12.4 / Math.tan((st.cam.fov * Math.PI) / 360) / asp : 12.6 / Math.tan((st.cam.fov * Math.PI) / 360), d = need * (h.clean ? 0.82 : 1) * (1 - zoom * 0.03), pitch = tall ? 1.2 : 1.06, off = tall ? 0.6 : 0.9;
    const cx = Math.sin(a), cz = Math.cos(a);
    st.cam.position.set(cx * Math.cos(pitch) * d, Math.sin(pitch) * d, cz * Math.cos(pitch) * d);
    st.cam.up.set(0, 1, 0);
    st.cam.lookAt(cx * off, 0, cz * off);
    st.follow(0, 0, 0);
    dust.fit(st.cam, st.r.domElement.height);
    glow.render(dt);
    ui.clear(dt);
    hud();
  }
  function plate(w: 0 | 1, x: number, y: number, pw: number) {
    const g = ui.g, on = turn === w && ph !== "end", n = each(), c = h.duo ? COL[w] : w ? foe().face : "#ffd23f", got = n - left(w);
    rr(g, x, y, pw, 54, 15);
    g.fillStyle = on ? (h.duo ? COL[w] : "rgba(140,54,44,.96)") : INK;
    g.fill();
    if (on) {
      g.lineWidth = 2.5;
      g.strokeStyle = "#ffffff";
      g.stroke();
    }
    disc(g, x + 24, y + 27, 15, on && h.duo ? "#ffffff" : c);
    g.fillStyle = "#1a1230";
    for (const e of [-5, 5]) {
      g.beginPath();
      g.ellipse(x + 24 + e, y + 24, 2.2, 3.4, 0, 0, 7);
      g.fill();
    }
    g.lineWidth = 2;
    g.strokeStyle = "#1a1230";
    g.beginPath();
    g.arc(x + 24, y + 28, 6, 0.3, Math.PI - 0.3);
    g.stroke();
    label(g, named(w), x + 46, y + 17, 17, "#ffffff", "", "left");
    const r = Math.min(6, (pw - 78) / n / 2.1);
    for (let i = 0; i < n; i++) {
      const cx = x + 51 + i * r * 2.15, cy = y + 38;
      disc(g, cx, cy, r, i < got ? (w ? "#17131a" : "#fff0d0") : "rgba(255,255,255,.16)");
      if (i < got && w) {
        g.lineWidth = 1.2;
        g.strokeStyle = "rgba(255,255,255,.7)";
        g.stroke();
      }
    }
    if (queen === w || (pending && turn === w)) {
      g.globalAlpha = pending ? 0.5 + Math.sin(t * 8) * 0.4 : 1;
      disc(g, x + pw - 17, y + 17, 8, QUEEN);
      disc(g, x + pw - 17, y + 17, 3, "#ffc2cc");
      g.globalAlpha = 1;
    }
  }
  function hud() {
    if (h.phase !== "play" && h.phase !== "over" && h.phase !== "won") return;
    if (h.clean) return;
    const g = ui.g, w = h.w, H2 = h.h, wide = w > H2 * 1.35, pw = wide ? clamp((w - H2 * 1.1) / 2 - 20, 150, 220) : Math.min(232, (w - 30) / 2);
    if (wide) {
      plate(0, 14, 62, pw);
      plate(1, w - 14 - pw, 62, pw);
    } else {
      plate(0, w / 2 - pw - 5, 54, pw);
      plate(1, w / 2 + 5, 54, pw);
    }
    if (h.phase !== "play") return;
    if (ph === "aim" && human()) {
      const b = bar(), k = (striker.x * side()) / END / 2 + 0.5;
      rr(g, b.x - 12, b.y - 5, b.w + 24, b.h + 10, 20);
      g.fillStyle = INK;
      g.fill();
      rr(g, b.x, b.y + b.h / 2 - 3, b.w, 6, 3);
      g.fillStyle = "rgba(255,255,255,.3)";
      g.fill();
      const x = b.x + b.w * k, y = b.y + b.h / 2;
      disc(g, x, y + 2, 16, "rgba(0,0,0,.4)");
      disc(g, x, y, 16, sliding ? "#ffd23f" : "#fff3dc");
      g.fillStyle = "#8c362c";
      for (const e of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + e * 10, y);
        g.lineTo(x + e * 4, y - 5);
        g.lineTo(x + e * 4, y + 5);
        g.fill();
      }
      if (shots < 2 && !pull.on) {
        const s = h.input.touch ? "Slide to place, then pull back anywhere and let go" : "Slide to place, then drag back on the board and let go", z = Math.min(18, (w - 30) / s.length / 0.48);
        label(g, s, w / 2, b.y - 24, z, "#ffffff");
      }
      if (pull.on && pow > 0.03) label(g, `${Math.round(pow * 100)}%`, w / 2, b.y - 26, 26, "#ffd23f");
    }
    if (msg.t > 0) {
      const k = Math.min(1, msg.t * 3), z = Math.min(34, (w - 30) / msg.s.length / 0.52);
      g.globalAlpha = k;
      label(g, msg.s, w / 2, H2 * 0.46, z, msg.c);
      g.globalAlpha = 1;
    }
  }
  function update(dt: number) {
    t += dt;
    msg.t = Math.max(0, msg.t - dt);
    dust.update(dt);
    if (made !== (h.duo ? "duo" : foe().name)) furnish();
    if (ph === "aim") {
      if (human()) control(dt);
      else brain(dt);
    } else if (ph === "roll") {
      acc += dt;
      let go = true;
      const all = [...coins, striker];
      while (acc > STEP && go) {
        acc -= STEP;
        go = advance(all, STEP, hear);
      }
      if (!go) {
        acc = 0;
        if ((wait += dt) > 0.3) settle();
      }
    } else if (ph === "wait" && (wait -= dt) < 0) begin();
    if (h.duo) h.stat(`${named(turn)}’s turn`);
    h.score(each() - left(0));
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
      // Low over the striker at the moment of the break.
      setup();
      const q = seeded(5);
      coins.forEach((c, i) => {
        if (i === 0) Object.assign(c, { x: 0.5, z: 0.1 });
        else {
          const k = 1 + q() * 0.95;
          c.x *= k;
          c.z = c.z * k - 0.2;
        }
      });
      for (let k = 0; k < 60; k++) advanceRest();
      ph = "roll";
      striker = coin(3, 0.5, 3.3);
      striker.vz = -1;
      draw(0);
      for (let i = 0; i < 16; i++) dust.add(0.5 + rand(-0.3, 0.3), 0.2, 3.6 + i * 0.14, 0, 0.1, 0, "#fff0d0", 0.9, 1, 0.3, 1);
      dust.update(0.1);
      st.cam.position.set(-3.4, 5.2, 9.2);
      st.cam.fov = 38;
      st.cam.lookAt(0.3, 0, 0.5);
      st.cam.updateProjectionMatrix();
      dust.fit(st.cam, st.r.domElement.height);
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
  return Object.assign(game, { debug: () => ({ ph, turn, left: [left(0), left(1)], queen, pending, on: coins.map((c) => [c.kind, +c.x.toFixed(2), +c.z.toFixed(2), c.on]), shots }), force: (f: Partial<Foe>) => Object.assign(ME, f) });
}
