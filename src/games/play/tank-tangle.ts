import { THREE, bake, box, cyl, light, mat, mesh, plain, rock, soft, tex, bendable } from "../kit/three";
import { Many, View } from "../kit/view";
import { disc, label, rr } from "../kit/two";
import { INK, Pad } from "../kit/hud";
import { COL, NAME, Seat } from "../kit/duo";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 122, root: 38, mood: "minor", chords: [0, 5, 3, 4], lead: [0, -1, 0, 3, -1, 2, 0, -1, 4, -1, 3, 2, 0, -1, -1, 2] };

// The yard: a grid of square cells. 0 free, 1 wall, 2 crate
const GX = 17, GZ = 11, R = 0.4, SR = 0.13;
type Gift = "triple" | "shield" | "rapid" | "heal";
const GIFTS: Record<Gift, [string, string, string]> = { triple: ["#ffc42e", "III", "Triple shot!"], shield: ["#4fb8ff", "O", "Shield!"], rapid: ["#ff6a2e", "»", "Rapid fire!"], heal: ["#3cc98a", "+", "Repaired!"] };
/** colour, hp, speed, turn towards you, reload, shell speed, bounces */
const KINDS: [string, number, number, number, number, number, number][] = [["#a8703a", 1, 0, 1.2, 2.3, 5.2, 1], ["#8a93a8", 1, 1.5, 1.6, 2, 5.6, 1], ["#1fa39a", 2, 2, 2.2, 1.6, 6.4, 1], ["#8a4bd8", 2, 2.4, 2.6, 1.3, 7, 2], ["#2b2f3f", 4, 1.7, 3, 0.9, 7.6, 2]];
const MINE: Record<string, [string, string]> = { orange: ["#ff6a2e", "#ffd23f"], sky: ["#2f8bff", "#dff2ff"], camo: ["#5f8a3a", "#c9b26a"], rose: ["#ff5f9a", "#ffe3ee"] };
interface Tank { x: number; z: number; a: number; gun: number; hp: number; max: number; side: 0 | 1; kind: number; cool: number; g: THREE.Group; top: THREE.Group; sp: number; kick: number; gift: Gift | ""; giftT: number; shield: number; path: number; tx: number; tz: number; think: number; flash: number; dead: boolean; tread: number; seen: number }
interface Shell { x: number; z: number; vx: number; vz: number; b: number; own: Tank; t: number }

const hull = (c: string, t: string) => bake([...[-1, 1].flatMap((s) => [soft(0.2, 0.24, 0.86, 0.1, "#2a2a36", [s * 0.31, 0.14, 0]), ...[-0.28, 0, 0.28].map((z) => cyl(0.085, 0.085, 0.215, 12, "#565a70", [s * 0.31, 0.13, z], [0, 0, Math.PI / 2])), soft(0.22, 0.06, 0.8, 0.02, c, [s * 0.31, 0.29, 0])]), soft(0.5, 0.22, 0.78, 0.08, c, [0, 0.27, 0]), soft(0.42, 0.05, 0.16, 0.02, t, [0, 0.385, -0.25]), box(0.1, 0.06, 0.06, "#fff3c0", [-0.17, 0.3, -0.4]), box(0.1, 0.06, 0.06, "#fff3c0", [0.17, 0.3, -0.4]), soft(0.3, 0.08, 0.14, 0.03, "#2a2a36", [0, 0.34, 0.36])]);
const turret = (c: string, t: string) => bake([cyl(0.2, 0.25, 0.19, 22, c, [0, 0.46, 0]), cyl(0.17, 0.2, 0.05, 22, t, [0, 0.575, 0]), cyl(0.07, 0.07, 0.05, 14, "#2a2a36", [0.05, 0.62, 0.05]), cyl(0.062, 0.07, 0.5, 14, c, [0, 0.47, -0.42], [Math.PI / 2, 0, 0]), cyl(0.085, 0.085, 0.11, 14, "#2a2a36", [0, 0.47, -0.66], [Math.PI / 2, 0, 0])]);

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#7cc4e8", "#d9f0e0"], fog: [60, 130], fov: 30, sun: { dir: [-5, 14, 5], area: 12, power: 2.1, color: "#fff1d8" }, ambient: { sky: "#e6f2ff", ground: "#8a7a50", power: 1.15 }, bloom: 0.2, threshold: 1.2, clouds: 0 });
  const st = v.st, pad = new Pad(), seats: [Seat, Seat] = [new Seat(0), new Seat(1)], yard = new THREE.Group(), drop: { dispose(): void }[] = [];
  st.scene.add(yard);
  const ground = tex(512, 332, (g) => {
    g.fillStyle = "#d8bd84";
    g.fillRect(0, 0, 512, 332);
    const r = seeded(4);
    for (let i = 0; i < 1500; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,240,200,.16)" : "rgba(110,76,30,.12)";
      g.beginPath();
      g.arc(r() * 512, r() * 332, 1 + r() * 7, 0, 7);
      g.fill();
    }
    g.fillStyle = "rgba(90,60,26,.1)";
    for (let y = 0; y < GZ; y++) for (let x = (y % 2); x < GX; x += 2) g.fillRect((x * 512) / GX, (y * 332) / GZ, 512 / GX, 332 / GZ);
  }), gm = bendable(new THREE.MeshStandardMaterial({ map: ground, roughness: 1 })), floor = mesh(new THREE.PlaneGeometry(GX, GZ), gm, false, true), grass = mesh(new THREE.PlaneGeometry(90, 90), plain("#6fb04a"), false, true);
  floor.rotation.x = grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.04;
  st.scene.add(grass, floor);
  drop.push(ground, gm);
  const trim: THREE.BufferGeometry[] = [], HX = GX / 2, HZ = GZ / 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < GX + 1; i++) trim.push(soft(0.98, 0.62 + (i % 3) * 0.05, 0.6, 0.12, ["#8f98ad", "#a2abc0", "#99a2b7"][i % 3], [-HX + i, 0.3, s * (HZ + 0.3)]));
    for (let i = 0; i < GZ; i++) trim.push(soft(0.6, 0.62 + (i % 3) * 0.05, 0.98, 0.12, ["#a2abc0", "#8f98ad", "#99a2b7"][i % 3], [s * (HX + 0.3), 0.3, -HZ + 0.5 + i]));
  }
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4, q = 1.08 + (i % 5) * 0.14, x = Math.cos(a) * (HX + 2) * q, z = Math.sin(a) * (HZ + 2.4) * q;
    if (Math.abs(x) < HX + 1 && Math.abs(z) < HZ + 1.1) continue;
    if (i % 3) trim.push(cyl(0.09, 0.12, 0.5, 7, "#7a5230", [x, 0.22, z]), rock(0.6, i % 2 ? "#3f9440" : "#55aa48", [x, 0.85, z], [i, i, 0], [1, 1.1, 1]), rock(0.42, "#68bb52", [x + 0.2, 1.25, z], [0, i, 0]));
    else trim.push(rock(0.5, "#9aa3b5", [x, 0.16, z], [i, i * 2, 0], [1.2, 0.8, 1]));
  }
  st.scene.add(mesh(bake(trim), mat.solid, true, true));
  const walls = new Many(yard, bake([soft(1, 0.72, 1, 0.1, "#ffffff", [0, 0.36, 0]), soft(0.84, 0.08, 0.84, 0.04, "#f2f4fa", [0, 0.74, 0])]), mat.solid, GX * GZ, true, true);
  const crates = new Many(yard, bake([soft(0.86, 0.72, 0.86, 0.05, "#c98a45", [0, 0.36, 0]), ...[-1, 1].flatMap((s) => [box(0.9, 0.1, 0.1, "#8a5a28", [0, 0.68, s * 0.39]), box(0.1, 0.1, 0.9, "#8a5a28", [s * 0.39, 0.68, 0]), box(0.9, 0.1, 0.05, "#8a5a28", [0, 0.1, s * 0.43]), box(0.05, 0.1, 0.9, "#8a5a28", [s * 0.43, 0.1, 0])]), box(0.1, 0.05, 1, "#a87034", [0, 0.72, 0], [0, 0.78, 0])]), mat.solid, GX * GZ, true, true);
  const glowing = light("#ffffff");
  glowing.color.multiplyScalar(1.6);
  const shots = new Many(st.scene, new THREE.SphereGeometry(SR, 14, 10), glowing, 90, false), marks = new Many(st.scene, new THREE.PlaneGeometry(0.16, 0.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#7a5a2c", transparent: true, opacity: 0.35, depthWrite: false }), 420, false);
  const dome = mesh(new THREE.SphereGeometry(0.62, 22, 14), new THREE.MeshBasicMaterial({ color: "#7fd0ff", transparent: true, opacity: 0.28, depthWrite: false }), false), dome2 = dome.clone();
  st.scene.add(dome, dome2);
  const giftG = new THREE.Group(), giftM = (Object.keys(GIFTS) as Gift[]).map((k) => {
    const m = mesh(bake([soft(0.46, 0.46, 0.46, 0.12, GIFTS[k][0]), soft(0.48, 0.13, 0.48, 0.04, "#ffffff")]), mat.gloss);
    m.userData.k = k;
    giftG.add(m);
    return m;
  });
  st.scene.add(giftG);
  let cells: number[] = [], tanks: Tank[] = [], shells: Shell[] = [], tracks: { x: number; z: number; a: number }[] = [], gift: { k: Gift; x: number; z: number } | null = null, giftT = 5, t = 0, score = 0, pts: [number, number] = [0, 0], rest = 0, dist: number[] = [], distT = 0, aimStick: { id: number; x: number; y: number; dx: number; dy: number } | null = null, started = 0, fired = 0, slide = false, base = 0, panX = NaN;
  const cell = (x: number, z: number) => (x < 0 || z < 0 || x >= GX || z >= GZ ? 1 : cells[z * GX + x]), at = (x: number, z: number) => cell(Math.floor(x + HX), Math.floor(z + HZ));
  const cx = (i: number) => (i % GX) - HX + 0.5, cz = (i: number) => Math.floor(i / GX) - HZ + 0.5;
  function build(seed: number) {
    const r = seeded(seed * 97 + 5);
    for (let go = 0; go < 60; go++) {
      cells = Array(GX * GZ).fill(0);
      // Half the yard is drawn and the other half mirrors it, so it is fair both ways.
      const set = (x: number, z: number, k: number) => {
        cells[z * GX + x] = k;
        cells[(GZ - 1 - z) * GX + (GX - 1 - x)] = k;
      };
      for (let n = 0; n < 9; n++) {
        const x = 1 + Math.floor(r() * 8), z = 1 + Math.floor(r() * (GZ - 2)), d = r() < 0.5, len = 2 + Math.floor(r() * 3);
        for (let k = 0; k < len; k++) {
          const a = x + (d ? k : 0), b = z + (d ? 0 : k);
          if (a < GX - 1 && b < GZ - 1) set(a, b, r() < 0.3 ? 2 : 1);
        }
      }
      for (let n = 0; n < 6; n++) set(1 + Math.floor(r() * 15), Math.floor(r() * GZ), 2);
      for (let z = 3; z < 8; z++) for (let x = 0; x < 3; x++) set(x, z, 0);
      // Every free cell must be reachable without breaking crates.
      const s = [5 * GX + 1], seen = new Set(s);
      while (s.length) {
        const i = s.pop()!, x = i % GX, z = Math.floor(i / GX);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cell(x + a, z + b) && !seen.has((z + b) * GX + x + a)) {
          seen.add((z + b) * GX + x + a);
          s.push((z + b) * GX + x + a);
        }
      }
      if (cells.every((c, i) => c || seen.has(i))) break;
    }
  }
  function tank(side: 0 | 1, kind: number, x: number, z: number, c: string, acc: string, hp: number): Tank {
    const g = new THREE.Group(), top = new THREE.Group();
    g.add(mesh(hull(c, acc), mat.gloss));
    top.add(mesh(turret(c, acc), mat.gloss));
    const s = kind === 4 ? 1.3 : 1.12;
    g.scale.setScalar(s);
    top.scale.setScalar(s);
    st.scene.add(g, top);
    const a = side ? Math.PI / 2 : -Math.PI / 2;
    return { x, z, a, gun: a, hp, max: hp, side, kind, cool: rand(1, 2.4), g, top, sp: 0, kick: 0, gift: "", giftT: 0, shield: 0, path: 0, tx: x, tz: z, think: 0, flash: 0, dead: false, tread: 0, seen: 0 };
  }
  function clearTanks() {
    for (const q of tanks) for (const g of [q.g, q.top]) {
      st.scene.remove(g);
      g.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    }
    tanks = [];
  }
  function field() {
    clearTanks();
    shells = [];
    tracks = [];
    gift = null;
    giftT = h.duo ? 4 : 6;
    rest = 0;
    started = 1;
    distT = 0;
    build(h.duo ? Math.floor(Math.random() * 900) + 50 : h.level);
    const m = MINE[h.skin] ?? MINE.orange;
    if (h.duo) {
      tanks.push(tank(0, -1, -HX + 1.5, 0, COL[0], "#ffe0c8", 1), tank(1, -1, HX - 1.5, 0, COL[1], "#dff0ff", 1));
      return;
    }
    tanks.push(tank(0, -1, -HX + 1.5, 0, m[0], m[1], 3));
    const L = h.level, n = Math.min(7, 2 + Math.floor(L / 2.6)), free = cells.map((c, i) => ({ c, i })).filter(({ c, i }) => !c && cx(i) > 0.5), boss = L % 5 === 0;
    for (let k = 0; k < n; k++) {
      const kind = boss && k === 0 ? 4 : Math.min(3, Math.floor((k * 1.3 + L * 0.5) % Math.min(4, 1 + Math.ceil(L / 2.4))));
      let best = free[0].i, d = -1;
      for (let j = 0; j < 12; j++) {
        const i = pick(free).i, q = Math.min(...tanks.map((o) => Math.hypot(o.x - cx(i), o.z - cz(i))));
        if (q > d) {
          d = q;
          best = i;
        }
      }
      tanks.push(tank(1, kind, cx(best), cz(best), KINDS[kind][0], kind === 4 ? "#ff3b3b" : "#f0f2fa", KINDS[kind][1]));
    }
  }
  function drive(q: Tank, mx: number, mz: number, sp: number, dt: number) {
    const l = Math.hypot(mx, mz);
    if (l > 0.15) {
      // Treads drive either way round, so the hull takes the shorter turn.
      let d = Math.atan2(-mx, -mz) - q.a;
      d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      const back = Math.abs(d) > Math.PI / 2;
      if (back) d -= Math.sign(d) * Math.PI;
      q.a += clamp(d, -8 * dt, 8 * dt);
      const go = sp * Math.min(1, l) * Math.max(0, Math.cos(d));
      q.sp += (go - q.sp) * ease(12, dt);
      q.x += (mx / l) * q.sp * dt;
      q.z += (mz / l) * q.sp * dt;
      q.tread += q.sp * dt;
      if (q.tread > 0.24) {
        q.tread = 0;
        tracks.push({ x: q.x, z: q.z, a: q.a });
        if (tracks.length > 200) tracks.shift();
      }
    } else q.sp *= Math.exp(-12 * dt);
    for (const o of tanks) if (o !== q && !o.dead) {
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
      if (d < R * 2.1 && d > 0) {
        q.x += (dx / d) * (R * 2.1 - d);
        q.z += (dz / d) * (R * 2.1 - d);
      }
    }
    const ix = Math.floor(q.x + HX), iz = Math.floor(q.z + HZ);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (!cell(ix + a, iz + b)) continue;
      const x0 = ix + a - HX, z0 = iz + b - HZ, nx = clamp(q.x, x0, x0 + 1), nz = clamp(q.z, z0, z0 + 1), dx = q.x - nx, dz = q.z - nz, d = Math.hypot(dx, dz);
      if (d < R && d > 0) {
        q.x += (dx / d) * (R - d);
        q.z += (dz / d) * (R - d);
      }
    }
  }
  function shoot(q: Tank) {
    if (q.cool > 0 || q.dead) return;
    const k = KINDS[q.kind], sp = k ? k[5] : 8.6, b = k ? k[6] : 2;
    q.cool = k ? k[4] * rand(0.85, 1.2) : q.gift === "rapid" ? 0.17 : 0.42;
    for (const d of q.gift === "triple" ? [-0.2, 0, 0.2] : [0]) {
      const a = q.gun + d, x = -Math.sin(a), z = -Math.cos(a);
      if (at(q.x + x * 0.62, q.z + z * 0.62)) {
        // Muzzle against a wall: the shell starts inside the tank's own space.
        shells.push({ x: q.x, z: q.z, vx: x * sp, vz: z * sp, b, own: q, t: 0 });
      } else shells.push({ x: q.x + x * 0.62, z: q.z + z * 0.62, vx: x * sp, vz: z * sp, b, own: q, t: 0 });
    }
    q.kick = 1;
    st.bits.burst(q.x - Math.sin(q.gun) * 0.8, 0.55, q.z - Math.cos(q.gun) * 0.8, ["#ffffff", "#ffd23f", "#c9c2b0"], 6, 2, 0.16, 0.35, 0);
    h.sound.thud(0.7);
    h.sound.noise(0.09, { f: 900, vol: 0.18 });
    if (q.side === 0) fired++;
  }
  const boom = (x: number, z: number, n: number, c: string) => {
    st.bits.burst(x, 0.5, z, ["#ffffff", "#ffd23f", "#ff6a2e", c, "#4a4038"], n, 5.5, 0.36, 0.9);
    st.shake = Math.max(st.shake, n / 160);
    h.sound.boom();
  };
  function hurt(q: Tank, by: Tank) {
    if (q.shield > 0) {
      q.shield = 0;
      h.sound.tone(700, 0.15, { type: "sine", vol: 0.3, to: 300 });
      return;
    }
    q.hp--;
    q.flash = 1;
    if (q.hp > 0) {
      st.bits.burst(q.x, 0.5, q.z, ["#ffd23f", "#ffffff"], 12, 4, 0.2, 0.5);
      h.sound.thud(1);
      return;
    }
    q.dead = true;
    boom(q.x, q.z, 46, "#8a8f9f");
    if (h.duo) {
      if (!rest) pts[(1 - q.side) as 0 | 1]++;
      rest = 1.5;
      return;
    }
    if (q.side === 1) {
      score += (q.kind + 1) * 50;
      h.score(score);
      if (by.side === 0) h.coin(q.kind === 4 ? 5 : 1);
      if (!tanks.some((o) => o.side === 1 && !o.dead)) rest = 1.2;
    } else rest = 1.1;
  }
  function see(a: Tank, b: Tank) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d * 5);
    for (let i = 1; i < n; i++) if (at(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  }
  function flood(from: Tank) {
    dist = Array(GX * GZ).fill(999);
    const s = [Math.floor(from.z + HZ) * GX + Math.floor(from.x + HX)];
    dist[s[0]] = 0;
    for (let n = 0; n < s.length; n++) {
      const i = s[n], x = i % GX, z = Math.floor(i / GX);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (z + b) * GX + x + a;
        if (!cell(x + a, z + b) && dist[j] > 900) {
          dist[j] = dist[i] + 1;
          s.push(j);
        }
      }
    }
  }
  function robot(q: Tank, foe: Tank, dt: number, smart = false) {
    const k = KINDS[q.kind] ?? ["", 3, 3.1, 7, 0.4, 8.6, 2], clear = see(q, foe), dx = foe.x - q.x, dz = foe.z - q.z, d = Math.hypot(dx, dz), lead = smart || q.kind >= 2 ? (d / k[5]) * 0.6 : 0;
    let want = Math.atan2(-dx, -dz), turn = k[3];
    if (clear) want = Math.atan2(-(dx - Math.sin(foe.a) * foe.sp * lead), -(dz - Math.cos(foe.a) * foe.sp * lead));
    else if (k[2]) want = q.a;
    let e = want - q.gun;
    e = ((((e + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    q.gun += clamp(e, -turn * dt, turn * dt);
    q.seen = clear ? q.seen + dt : 0;
    const mate = tanks.some((o) => o.side === q.side && o !== q && !o.dead && Math.hypot(o.x - q.x, o.z - q.z) < d && Math.abs((o.x - q.x) * Math.cos(q.gun) - (o.z - q.z) * Math.sin(q.gun)) < 0.5 && -(o.x - q.x) * Math.sin(q.gun) - (o.z - q.z) * Math.cos(q.gun) > 0);
    if (clear && q.seen > 0.35 && Math.abs(e) < 0.12 && !mate) shoot(q);
    if (!k[2]) return;
    q.think -= dt;
    // Sidestep shells that are on their way.
    const hot = shells.find((s) => s.own.side !== q.side && Math.hypot(s.x - q.x, s.z - q.z) < 3 && (q.x - s.x) * s.vx + (q.z - s.z) * s.vz > 0 && Math.abs((q.x - s.x) * s.vz - (q.z - s.z) * s.vx) / Math.hypot(s.vx, s.vz) < 0.7);
    if (hot && (smart || q.kind >= 2)) {
      const l = Math.hypot(hot.vx, hot.vz), side = Math.sign((q.x - hot.x) * hot.vz - (q.z - hot.z) * hot.vx) || 1;
      drive(q, (hot.vz / l) * side, (-hot.vx / l) * side, k[2], dt);
      return;
    }
    if (q.think <= 0 || Math.hypot(q.tx - q.x, q.tz - q.z) < 0.12) {
      q.think = 1.2;
      const ix = Math.floor(q.x + HX), iz = Math.floor(q.z + HZ), near = dist[iz * GX + ix], hold = clear && d < 5.5;
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !cell(ix + a, iz + b)).map(([a, b]) => ({ a, b, s: (hold ? Math.random() * 3 : dist[(iz + b) * GX + ix + a]) + Math.random() * (q.kind < 2 && !smart ? 3.5 : 1) }));
      const o = opts.sort((m, n) => m.s - n.s)[0];
      if (o && near > 0) {
        q.tx = ix + o.a - HX + 0.5;
        q.tz = iz + o.b - HZ + 0.5;
      }
    }
    drive(q, q.tx - q.x, q.tz - q.z, k[2], dt);
  }
  return {
    reset() {
      pts = [0, 0];
      score = t = fired = 0;
      pad.reset();
      aimStick = null;
      seats.forEach((s) => s.reset());
      field();
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      started = Math.max(0, started - dt);
      const i = h.input, p = tanks[0];
      for (const q of tanks) {
        q.cool -= dt;
        q.kick = Math.max(0, q.kick - dt * 6);
        q.flash = Math.max(0, q.flash - dt * 4);
        q.shield = Math.max(0, q.shield - dt);
        if (q.gift && (q.giftT -= dt) <= 0) q.gift = "";
      }
      if (rest > 0) {
        if ((rest -= dt) <= 0) {
          if (h.duo) {
            if (Math.max(...pts) >= 5) {
              rest = 99;
              h.duel(pts[0] > pts[1] ? 0 : 1, `${pts[0]} to ${pts[1]}`);
            } else field();
          } else if (p.dead) {
            rest = 99;
            h.over("Your tank is scrap");
          } else {
            rest = 99;
            h.win(p.hp >= 3 ? 3 : p.hp, `Level ${h.level} cleared`);
          }
          return;
        }
      }
      if ((distT -= dt) <= 0) {
        distT = 0.3;
        flood(p);
      }
      if (h.duo && !h.auto) {
        seats.forEach((s, k) => {
          s.read(i, h.w, h.h);
          const q = tanks[k];
          if (q.dead) return;
          drive(q, s.x, s.y, 3.2, dt);
          // The gun points wherever the player last pushed.
          if (Math.hypot(s.x, s.y) > 0.3) {
            let d = Math.atan2(-s.x, -s.y) - q.gun;
            d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
            q.gun += clamp(d, -9 * dt, 9 * dt);
          }
          if (s.a) shoot(q);
        });
      } else if (!p.dead) {
        if (h.auto) {
          const near = tanks.filter((q) => q.side === 1 && !q.dead).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
          if (near) {
            flood(near);
            robot(p, near, dt, true);
            flood(p);
          }
        } else {
          pad.read(i, h.w);
          drive(p, pad.x, pad.y, 3.2, dt);
          if (i.touch) {
            // Right thumb: push to aim, and it fires while you hold.
            if (aimStick && !i.fingers.has(aimStick.id)) aimStick = null;
            i.fingers.forEach((f, id) => {
              if (f.x < h.w * 0.5) return;
              if (!aimStick) aimStick = { id, x: f.x, y: f.y, dx: 0, dy: 0 };
              else if (aimStick.id === id) Object.assign(aimStick, { dx: f.x - aimStick.x, dy: f.y - aimStick.y });
            });
            if (aimStick && Math.hypot(aimStick.dx, aimStick.dy) > 10) {
              p.gun = Math.atan2(-aimStick.dx, -aimStick.dy);
              shoot(p);
            }
          } else {
            const q = v.pick(i.x, i.y, 0.5);
            p.gun = Math.atan2(-(q.x - p.x), -(q.z - p.z));
            if (i.down || i.held("Space")) shoot(p);
          }
        }
      }
      if (!h.duo || h.auto) for (const q of tanks) if (q.side === 1 && !q.dead && !p.dead && started <= 0) robot(q, p, dt);

      // Shells
      for (const s of shells) {
        s.t += dt;
        for (let n = 0; n < 3 && s.b >= 0; n++) {
          const q = dt / 3;
          s.x += s.vx * q;
          const hx = at(s.x + Math.sign(s.vx) * SR, s.z);
          const hit = (cxx: number, czz: number) => {
            const i2 = Math.floor(czz + HZ) * GX + Math.floor(cxx + HX);
            if (cells[i2] === 2 && Math.abs(cxx) < HX && Math.abs(czz) < HZ) {
              cells[i2] = 0;
              s.b = -1;
              st.bits.burst(cx(i2), 0.4, cz(i2), ["#c98a45", "#8a5a28", "#e0b070"], 18, 4, 0.3, 0.8);
              h.sound.noise(0.15, { f: 500, vol: 0.35 });
              distT = 0;
            } else {
              s.b--;
              st.bits.burst(s.x, 0.5, s.z, ["#ffffff", "#ffe27a"], 4, 2, 0.1, 0.3);
              h.sound.tone(1300, 0.03, { type: "square", vol: 0.04 });
            }
          };
          if (hx) {
            hit(s.x + Math.sign(s.vx) * SR, s.z);
            s.vx = -s.vx;
            s.x += s.vx * q * 1.5;
          }
          s.z += s.vz * q;
          if (at(s.x, s.z + Math.sign(s.vz) * SR)) {
            hit(s.x, s.z + Math.sign(s.vz) * SR);
            s.vz = -s.vz;
            s.z += s.vz * q * 1.5;
          }
          for (const o of tanks) {
            if (o.dead || (o === s.own && s.t < 0.25) || (!h.duo && o.side === s.own.side && o !== s.own)) continue;
            if (!h.duo && o === s.own) continue;
            if (Math.hypot(o.x - s.x, o.z - s.z) < R * (o.kind === 4 ? 1.35 : 1.1) + SR) {
              s.b = -1;
              hurt(o, s.own);
              break;
            }
          }
        }
      }
      for (let a = 0; a < shells.length; a++) for (let b = a + 1; b < shells.length; b++) if (shells[a].own.side !== shells[b].own.side && Math.hypot(shells[a].x - shells[b].x, shells[a].z - shells[b].z) < SR * 2.2) {
        shells[a].b = shells[b].b = -1;
        st.bits.burst(shells[a].x, 0.5, shells[a].z, ["#ffffff", "#ffd23f"], 8, 3, 0.16, 0.4);
      }
      shells = shells.filter((s) => s.b >= 0 && s.t < 7);
      if (!gift && (giftT -= dt) <= 0) {
        const free = cells.map((c, j) => ({ c, j })).filter(({ c, j }) => !c && tanks.every((q) => q.dead || Math.hypot(q.x - cx(j), q.z - cz(j)) > 1.6));
        if (free.length) {
          const j = pick(free).j;
          gift = { k: pick(Object.keys(GIFTS).filter((k) => !h.duo || k !== "heal") as Gift[]), x: cx(j), z: cz(j) };
        }
        giftT = rand(8, 13);
      }
      if (gift) for (const q of tanks) if (gift && !q.dead && (h.duo || q.side === 0) && Math.hypot(q.x - gift.x, q.z - gift.z) < 0.7) {
        if (gift.k === "heal") q.hp = Math.min(q.max, q.hp + 1);
        else if (gift.k === "shield") q.shield = 12;
        else {
          q.gift = gift.k;
          q.giftT = 8;
        }
        h.toast(GIFTS[gift.k][2]);
        h.sound.coin(7);
        st.bits.burst(gift.x, 0.5, gift.z, [GIFTS[gift.k][0], "#ffffff"], 18, 4, 0.24, 0.7);
        gift = null;
      }
    },
    draw(dt) {
      if (slide) {
        const to = clamp(tanks[0]?.x ?? 0, -HX + 4, HX - 4);
        panX = isNaN(panX) ? to : panX + (to - panX) * ease(5, dt);
        v.cam.position.x = base + panX;
        v.cam.updateMatrixWorld();
      }
      walls.start();
      crates.start();
      cells.forEach((c, i) => {
        if (c === 1) walls.put(cx(i), 0, cz(i), 0, 1, 1 + ((i * 7) % 4) * 0.05, 1, ["#9aa6c4", "#aab5d0", "#8f9bba"][(i * 5) % 3]);
        if (c === 2) crates.put(cx(i), 0, cz(i), ((i * 13) % 5) * 0.05 - 0.1);
      });
      walls.done();
      crates.done();
      marks.start();
      for (const m of tracks) for (const s of [-1, 1]) marks.put(m.x + Math.cos(m.a) * 0.34 * s, 0.012, m.z - Math.sin(m.a) * 0.34 * s, m.a);
      marks.done();
      shots.start();
      for (const s of shells) {
        const c = s.own.side ? (h.duo ? "#7fc0ff" : "#ff8a7a") : "#ffe27a", l = Math.hypot(s.vx, s.vz);
        for (let k = 0; k < 4; k++) if (s.t > k * 0.03) shots.put(s.x - (s.vx / l) * k * 0.15, 0.52, s.z - (s.vz / l) * k * 0.15, 0, 1 - k * 0.22, 1 - k * 0.22, 1 - k * 0.22, c);
      }
      shots.done();
      for (const q of tanks) {
        q.g.visible = q.top.visible = !q.dead;
        q.g.position.set(q.x, Math.sin(t * 30) * 0.008 * Math.min(1, q.sp), q.z);
        q.g.rotation.y = q.a;
        q.top.position.set(q.x + Math.sin(q.gun) * q.kick * 0.12, 0, q.z + Math.cos(q.gun) * q.kick * 0.12);
        q.top.rotation.y = q.gun;
        const s = (q.kind === 4 ? 1.3 : 1.12) * (1 + Math.sin(q.flash * 9) * q.flash * 0.12);
        q.g.scale.setScalar(s);
        q.top.scale.setScalar(s);
      }
      [dome, dome2].forEach((d, k) => {
        const q = tanks[k];
        d.visible = !!q && q.shield > 0 && !q.dead;
        if (q) d.position.set(q.x, 0.4, q.z);
        d.scale.setScalar(1 + Math.sin(t * 6) * 0.03);
      });
      giftM.forEach((m) => (m.visible = gift?.k === m.userData.k));
      if (gift) giftG.position.set(gift.x, 0.5 + Math.sin(t * 3) * 0.1, gift.z);
      giftG.rotation.y = t * 1.5;
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const g = v.ov.g;
        for (const q of tanks) if (!q.dead && q.max > 1) {
          const p = v.at(q.x, 1.1, q.z), w = q.max * 11;
          for (let k = 0; k < q.max; k++) {
            rr(g, p.x - w / 2 + k * 11 + 1, p.y - 4, 9, 7, 2.5);
            g.fillStyle = k < q.hp ? (q.side ? "#ff6a5a" : "#5fe08a") : "rgba(20,16,40,.5)";
            g.fill();
          }
        }
        if (h.duo) {
          const w = 250, x = h.w / 2 - w / 2;
          rr(g, x, 56, w, 38, 19);
          g.fillStyle = INK;
          g.fill();
          NAME.forEach((n, k) => {
            label(g, n, k ? x + w - 16 : x + 16, 76, 14, COL[k], "", k ? "right" : "left");
            label(g, String(pts[k]), h.w / 2 + (k ? 20 : -20), 76, 25, "#ffffff", "");
          });
          if (h.phase === "play") seats.forEach((s) => s.draw(v.ov, h.input, "Fire", ""));
        } else {
          const n = tanks.filter((q) => q.side === 1 && !q.dead).length;
          rr(g, h.w / 2 - 62, 58, 124, 30, 15);
          g.fillStyle = INK;
          g.fill();
          label(g, `${n} ${n === 1 ? "tank" : "tanks"} left`, h.w / 2, 74, 16, "#ffffff", "");
          if (h.input.touch && h.phase === "play") {
            pad.draw(v.ov, h.input);
            const x = aimStick?.x ?? h.w - 92, y = aimStick?.y ?? h.h - 104, l = aimStick ? Math.max(1, Math.hypot(aimStick.dx, aimStick.dy) / 40) : 1;
            g.globalAlpha = aimStick ? 0.45 : 0.28;
            disc(g, x, y, 58, "#ff6a2e");
            g.globalAlpha = 0.9;
            disc(g, x + (aimStick?.dx ?? 0) / l, y + (aimStick?.dy ?? 0) / l, 27, "#ffffff");
            label(g, aimStick ? "" : "Aim", x, y + 1, 15, "#1a1626", "");
            g.globalAlpha = 1;
          }
        }
        if (started > 0 && h.duo) label(g, `First to five`, h.w / 2, h.h * 0.3, 30, "#ffffff");
      });
    },
    poster() {
      h.level = 7;
      this.reset();
      const q = tanks;
      cells.fill(0);
      for (const [x, z, k] of [[5, 3, 1], [6, 3, 1], [7, 3, 2], [11, 3, 1], [11, 4, 1], [5, 7, 2], [10, 8, 1], [11, 8, 1], [12, 8, 2], [7, 8, 1], [12, 3, 1], [4, 7, 1]]) cells[z * GX + x] = k;
      Object.assign(q[0], { x: -1.3, z: 0.9, a: -1.1, gun: -0.9, kick: 0.4 });
      q.slice(1).forEach((o, i) => Object.assign(o, { x: [1.3, 2.6, -2.2, 9, 9, 9, 9][i], z: [-1, 1.2, -1.2, 0, 0, 0, 0][i], a: 1.9 + i, gun: [2.3, 1.7, 3.4][i] ?? 0 }));
      shells = [{ x: -0.25, z: 0.05, vx: 5, vz: -4, b: 1, own: q[0], t: 1 }, { x: 1.5, z: 1.15, vx: -5, vz: 0, b: 1, own: q[1], t: 1 }];
      st.bits.burst(1.3, 0.6, -1, ["#ffffff", "#ffd23f", "#ff6a2e"], 26, 4, 0.3, 2);
      st.bits.update(0.1);
      v.fit([[-2.5, 0, 1.6], [2.5, 0, 1.6], [-2.5, 0, -1.7], [2.5, 0, -1.7]], [0.15, 0.95, 1], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const tall = hh > w && !h.duo, X = tall ? 4.6 : HX + 0.6, Z = HZ + 0.6;
      v.fit([[-X, 0, -Z], [X, 0, -Z], [-X, 0, Z], [X, 0, Z]], [0, 2.1, 1], { top: 92, bottom: hh > w ? 170 : 8, side: 6 });
      // A tall screen shows part of the yard and slides along with you.
      slide = tall;
      base = v.cam.position.x;
      panX = NaN;
    },
    destroy() {
      clearTanks();
      drop.forEach((q) => q.dispose());
      v.destroy();
    },
  };
}
