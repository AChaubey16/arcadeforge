import { Kid, Stage, THREE, bake, ball, box, cyl, lite, mat, mesh, rod, soft, tex, type V3 } from "../kit/three";
import { Glow } from "../kit/look";
import { Overlay, meter } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { idle, outfit, party, reach, turnTo } from "../kit/stadium";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 38, mood: "minor", chords: [0, 0, 3, 4], lead: [0, -1, 2, -1, 4, 2, -1, 0, -1, 0, 2, -1, 5, 4, 2, -1] };

/** Rim height, rim radius, ball radius, gravity, launch slope, three-point line. */
const RY = 3.05, RR = 0.44, BR = 0.24, G = 12, TAN = 1.62, ARC = 6.7, BZ = -0.68, START = 40, CAP = 45;
const BALLS: Record<string, [string, string]> = { classic: ["#f0812b", "#2b1a14"], ice: ["#4bc7ff", "#ffffff"], toxic: ["#a6e22e", "#23212e"], gold: ["#ffc93c", "#a0522d"] };

function ballTex(a: string, l: string) {
  return tex(512, 256, (g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 512, 256);
    const q = seeded(3);
    g.fillStyle = "rgba(0,0,0,.09)";
    for (let i = 0; i < 1500; i++) g.fillRect(q() * 512, q() * 256, 2, 2);
    g.strokeStyle = l;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(512, 128);
    for (const x of [0, 128, 256, 384, 512]) {
      g.moveTo(x, 0);
      g.lineTo(x, 256);
    }
    g.stroke();
    for (const x of [64, 320]) {
      g.beginPath();
      g.ellipse(x, 128, 44, 84, 0, 0, TAU);
      g.stroke();
    }
  });
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#3a2a78", "#ff9a6b"], fog: [40, 130], fov: 46, sun: { dir: [-8, 15, 9], area: 13, power: 2.5, color: "#ffd9ac" }, ambient: { sky: "#cdb9ff", ground: "#a0606e", power: 1.9 } });
  const bloom = new Glow(st, 0.35, 0.5, 0.92);
  const ui = new Overlay(h), S = st.scene, r = seeded(21);

  /* a court on a rooftop, with the city going orange behind it */
  const court = tex(1024, 1024, (g) => {
    g.fillStyle = "#2c4fc4";
    g.fillRect(0, 0, 1024, 1024);
    const m = 1024 / 20, X = (x: number) => 512 + x * m, Z = (z: number) => (z + 4) * m;
    g.fillStyle = "#f2553d";
    g.beginPath();
    g.moveTo(X(-ARC), Z(-1.6));
    g.lineTo(X(-ARC), Z(0));
    g.arc(X(0), Z(0), ARC * m, Math.PI, 0, true);
    g.lineTo(X(ARC), Z(-1.6));
    g.fill();
    g.fillStyle = "#ffb52e";
    g.fillRect(X(-1.9), Z(-1.6), 3.8 * m, 5.9 * m);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(X(-ARC), Z(-1.6));
    g.lineTo(X(-ARC), Z(0));
    g.arc(X(0), Z(0), ARC * m, Math.PI, 0, true);
    g.lineTo(X(ARC), Z(-1.6));
    g.moveTo(X(-9), Z(-1.6));
    g.lineTo(X(9), Z(-1.6));
    g.stroke();
    g.strokeRect(X(-1.9), Z(-1.6), 3.8 * m, 5.9 * m);
    g.beginPath();
    g.arc(X(0), Z(4.3), 1.9 * m, 0, TAU);
    g.stroke();
    const q = seeded(8);
    for (let i = 0; i < 3400; i++) {
      g.fillStyle = q() > 0.5 ? "rgba(255,255,255,.045)" : "rgba(0,0,0,.06)";
      g.fillRect(q() * 1024, q() * 1024, 1 + q() * 4, 1 + q() * 4);
    }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2).translate(0, 0, 6), new THREE.MeshStandardMaterial({ map: court, roughness: 0.62 }));
  floor.receiveShadow = true;
  S.add(floor);
  const P: THREE.BufferGeometry[] = [box(23, 1, 23, "#5a3c60", [0, -0.52, 6]), box(23, 1.1, 0.5, "#ff8a5c", [0, 0.2, -5.4]), box(0.5, 1.1, 23, "#ff8a5c", [-11.3, 0.2, 6]), box(0.5, 1.1, 23, "#ff8a5c", [11.3, 0.2, 6])];
  // Chain fence.
  for (let i = -5; i <= 5; i++) P.push(cyl(0.05, 0.05, 4.4, 6, "#e9e4ff", [i * 2.25, 2.4, -5.3]));
  for (const y of [1.2, 4.6]) P.push(box(22.6, 0.07, 0.07, "#e9e4ff", [0, y, -5.3]));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) P.push(cyl(0.05, 0.05, 4.4, 6, "#e9e4ff", [s * 11.2, 2.4, -5.3 + i * 2.6]));
    P.push(box(0.07, 0.07, 21, "#e9e4ff", [s * 11.2, 4.6, 5.2]));
  }
  // Water tower, vents, benches, crates and speakers.
  const legs: V3[] = [[-1, 0, -1], [1, 0, -1], [-1, 0, 1], [1, 0, 1]];
  for (const [x, , z] of legs) P.push(rod([-14 + x * 1.5, -2, -11 + z * 1.5], [-14 + x * 1.1, 5, -11 + z * 1.1], 0.12, "#4b3354"));
  P.push(cyl(2, 2, 3.4, 18, "#b5683f", [-14, 6.7, -11]), cyl(0.1, 2.3, 1.5, 18, "#6b3a4f", [-14, 9.1, -11]));
  for (const y of [5.6, 7.6]) P.push(cyl(2.04, 2.04, 0.12, 18, "#4b3354", [-14, y, -11]));
  for (const [x, z, s] of [[-7.6, -3.9, 1], [7.4, -4, 1.15]]) P.push(soft(1.7 * s, 1.2 * s, 1.2 * s, 0.08, "#c9c4e6", [x, 0.6 * s, z]), cyl(0.42 * s, 0.42 * s, 0.1, 16, "#5a4f86", [x, 0.62 * s, z + 0.62 * s], [Math.PI / 2, 0, 0]));
  for (const x of [-5, 5.1]) P.push(soft(1, 1.9, 0.8, 0.08, "#241b3a", [x, 0.95, -3.9]), cyl(0.36, 0.36, 0.08, 18, "#ff4f7b", [x, 0.62, -3.48], [Math.PI / 2, 0, 0]), cyl(0.24, 0.24, 0.08, 18, "#7ce7ff", [x, 1.35, -3.48], [Math.PI / 2, 0, 0]));
  for (const s of [-1, 1]) P.push(soft(0.7, 0.14, 4, 0.05, "#e9b35f", [s * 9.6, 0.62, 4]), ...[-1.5, 1.5].map((z) => box(0.55, 0.56, 0.14, "#4b3354", [s * 9.6, 0.28, 4 + z])));
  // The skyline.
  const lit: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = lerp(-1.32, 1.32, i / 45), d = 32 + r() * 34, w = 5 + r() * 5, hh = 9 + r() * 24, x = Math.sin(a) * d * 1.25, z = -Math.cos(a) * d, c = ["#6b4a9c", "#7d4f94", "#5a4490", "#94558a", "#4d3f86"][i % 5];
    P.push(box(w, hh + 18, w, c, [x, hh / 2 - 9 - 6, z]));
    if (i % 4 === 0) P.push(cyl(0.05, 0.12, 4, 5, "#4d3f86", [x, hh + 1, z]));
    const n = Math.floor(w / 1.1);
    for (let k = 0; k < n; k++) for (let y = 0; y < 9; y++) if (r() > 0.6) lit.push(box(0.5, 0.75, 0.06, r() > 0.3 ? "#ffd98a" : "#ffb4d0", [x + (k - (n - 1) / 2) * 1.05, hh - 5 - 2 - y * 1.7, z + w / 2 + 0.03]));
  }
  S.add(mesh(bake(P), mat.solid, true, true), mesh(bake(lit), mat.glow, false));
  const sunM = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: "#ffe29a", fog: false, transparent: true, opacity: 0.9 }));
  sunM.position.set(17, 15, -92);
  S.add(sunM);
  // Fairy lights along the fence.
  const bulbs: THREE.BufferGeometry[] = [], cable: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) {
    const u = i / 8, x = -11 + (k + u) * 5.5, y = 5.1 - Math.sin(u * Math.PI) * 0.7;
    bulbs.push(ball(0.085, ["#ffe9a8", "#ff9ec4", "#9fe8ff"][i % 3], [x, y - 0.1, -5.3]));
    if (i) cable.push(rod([x - 5.5 / 8, 5.1 - Math.sin((u - 1 / 8) * Math.PI) * 0.7, -5.3], [x, y, -5.3], 0.015, "#241b3a", 4));
  }
  S.add(mesh(bake(bulbs), mat.glow, false), mesh(bake(cable), mat.flat, false));

  /* the hoop */
  const hoop = new THREE.Group(), base = mesh(bake([soft(1.5, 0.45, 1.7, 0.1, "#241b3a", [0, 0.22, -2.6]), rod([0, 0.3, -2.7], [0, 3.15, -2], 0.13, "#ff4f7b", 12), rod([0, 3.1, -2.02], [0, 3.45, -0.75], 0.09, "#ff4f7b", 10), rod([0, 2.3, -2.2], [0, 3.05, -0.75], 0.07, "#ff4f7b", 10)]), mat.gloss);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.45, 0.06), new THREE.MeshStandardMaterial({ color: "#eaf4ff", transparent: true, opacity: 0.72, roughness: 0.1 }));
  glass.position.set(0, 3.68, BZ - 0.03);
  const frame = mesh(bake([box(2.4, 0.09, 0.12, "#ff4f7b", [0, 4.42, BZ - 0.03]), box(2.4, 0.09, 0.12, "#ff4f7b", [0, 2.94, BZ - 0.03]), box(0.09, 1.55, 0.12, "#ff4f7b", [-1.17, 3.68, BZ - 0.03]), box(0.09, 1.55, 0.12, "#ff4f7b", [1.17, 3.68, BZ - 0.03]), box(0.86, 0.06, 0.02, "#ff4f7b", [0, 3.86, BZ + 0.01]), box(0.86, 0.06, 0.02, "#ff4f7b", [0, 3.3, BZ + 0.01]), box(0.06, 0.6, 0.02, "#ff4f7b", [-0.4, 3.58, BZ + 0.01]), box(0.06, 0.6, 0.02, "#ff4f7b", [0.4, 3.58, BZ + 0.01]), box(0.24, 0.14, 0.26, "#ff6a1f", [0, RY - 0.05, BZ + 0.12])]), mat.gloss);
  const rim = mesh(new THREE.TorusGeometry(RR, 0.032, 10, 40).rotateX(Math.PI / 2), plainRim(), true);
  rim.position.y = RY;
  function plainRim() {
    return new THREE.MeshStandardMaterial({ color: "#ff6a1f", roughness: 0.4, emissive: "#ff3a00", emissiveIntensity: 0.25 });
  }
  const strands: THREE.BufferGeometry[] = [], N = 12, ringAt = (j: number, i: number): V3 => {
    const a = ((i + (j % 2) * 0.5) / N) * TAU, q = [RR, RR * 0.86, RR * 0.7, RR * 0.6, RR * 0.58][j];
    return [Math.cos(a) * q, -j * 0.125, Math.sin(a) * q];
  };
  for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) strands.push(rod(ringAt(j, i), ringAt(j + 1, i), 0.012, "#ffffff", 4), rod(ringAt(j, i), ringAt(j + 1, i + (j % 2 ? 1 : -1)), 0.012, "#ffffff", 4));
  const netM = mesh(bake(strands), mat.solid, false), netG = new THREE.Group();
  netG.position.y = RY;
  netG.add(netM);
  hoop.add(base, glass, frame, rim, netG);
  S.add(hoop);

  /* people */
  const kid = new Kid({ skin: "#8d5a3a", hair: "#23212e", top: "#ffd23f", trim: "#5b3df5", legs: "#5b3df5", shoes: "#ffffff" });
  kid.head.add(mesh(cyl(0.275, 0.275, 0.09, 18, "#ffffff", [0, 0.24, 0]), mat.solid, false));
  const foe = lite(() => new Kid({ skin: "#c98a5e", hair: "#6b3a1f", top: "#ff4f5e", trim: "#ffffff", legs: "#23212e", shoes: "#ffffff" }));
  const mates = [0, 1, 2, 3].map((i) => {
    const k = lite(() => new Kid(outfit(["#2fd3a0", "#ff8ad1", "#7ce7ff", "#ffb01f"][i], "#ffffff", "#3b3560", i)));
    k.root.position.set(i % 2 ? 9 : -9, 0, 1.8 + i * 0.75);
    turnTo(k, -k.root.position.x, -k.root.position.z, 1);
    S.add(k.root);
    return k;
  });
  S.add(kid.root, foe.root);

  /* ball, trail, aim dots */
  const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.6 }), ballM = new THREE.Mesh(new THREE.SphereGeometry(BR, 28, 20), ballMat);
  ballM.castShadow = true;
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1a1030", transparent: true, opacity: 0.32, depthWrite: false }));
  const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9 }), 22), fire = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }), 26);
  dots.frustumCulled = fire.frustumCulled = false;
  S.add(ballM, blob, dots, fire);
  let skin = "", trail: THREE.Vector3[] = [];
  const dress = () => {
    if (skin === h.skin) return;
    skin = h.skin;
    const c = BALLS[skin] ?? BALLS.classic;
    ballMat.map?.dispose();
    ballMat.map = ballTex(c[0], c[1]);
    ballMat.needsUpdate = true;
  };

  type Ph = "ready" | "fly" | "move";
  let ph: Ph = "ready", t = 0, tm = 0, time = START, score = 0, makes = 0, streak = 0, best = 0, over = false;
  let sx = 0, sz = 5, fx = 0, fz = 5, aim = 0, power = 0, aiming = false, keyP = -1, keyUp = 1, touchedRim = false, bank = false, scored = false, blocked = false, hopT = 0, swish = 0, swingX = 0, big = "", bigT = 0, bigC = "#fff", foeJ = 0, worth = 2, bot = 0, done = 0, nth = 0;
  const b = new THREE.Vector3(), v = new THREE.Vector3(), look = new THREE.Vector3(0, 2.6, 0), v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), s3 = new THREE.Vector3(), col = new THREE.Color();
  const live = () => h.phase === "play", hot = () => streak >= 3, hx = () => (makes < 8 ? 0 : Math.sin(t * Math.min(1.5, 0.75 + makes * 0.012)) * Math.min(1.7, 0.6 + (makes - 8) * 0.07)), guard = () => makes >= 14 && makes % 3 !== 0;
  const dist = () => Math.hypot(sx - hoop.position.x, sz), ideal = () => lerp(0.5, 0.7, clamp((dist() - 3.6) / 5, 0, 1));
  const hand = (o: THREE.Vector3) => {
    const d = Math.hypot(sx, sz) || 1;
    return o.set(sx - (sx / d) * 0.25 + (sz / d) * 0.12, 2.3, sz - (sz / d) * 0.25 - (sx / d) * 0.12);
  };

  function shout(s: string, c = "#ffffff", d = 1.1) {
    big = s;
    bigC = c;
    bigT = d;
  }
  function spot() {
    fx = sx;
    fz = sz;
    const far = clamp(0.25 + makes * 0.025, 0, 0.7), d = Math.random() < far ? rand(ARC + 0.35, ARC + 1.7) : rand(3.7, ARC - 0.6), a = rand(-1, 1) * clamp(0.25 + makes * 0.05, 0, 0.95);
    sx = Math.sin(a) * d;
    sz = Math.cos(a) * d;
    if (Math.hypot(sx - fx, sz - fz) < 1) sx = -sx - 0.8;
    ph = "move";
    tm = 0;
  }
  function reset() {
    dress();
    over = false;
    time = START;
    score = makes = streak = best = nth = 0;
    sx = 0;
    sz = 4.3;
    bigT = done = 0;
    ready();
    camera(1);
    if (live()) shout("Beat the clock!", "#ffd23f", 1.4);
  }
  function ready() {
    ph = "ready";
    tm = 0;
    power = aim = 0;
    aiming = false;
    keyP = -1;
    keyUp = 1;
    foeJ = 0;
    trail = [];
    bot = rand(0.12, 0.35);
    hand(b);
    v.set(0, 0, 0);
  }
  function solve(p: number, a: number, out: THREE.Vector3) {
    const o = hand(v3), dx = hoop.position.x - o.x, dz = 0 - o.z, d = Math.hypot(dx, dz), up = RY - o.y, base2 = (G * d * d * (1 + TAN * TAN)) / (2 * (d * TAN - up)), sp = Math.sqrt(base2) * (1 + (p - ideal()) * 0.3), flat = sp / Math.sqrt(1 + TAN * TAN), c = Math.cos(a), s = Math.sin(a), ux = dx / d, uz = dz / d;
    // A little lead for a hoop on the move.
    const lead = makes < 8 ? 0 : (Math.sin((t + d / flat) * Math.min(1.5, 0.75 + makes * 0.012)) * Math.min(1.7, 0.6 + (makes - 8) * 0.07) - hoop.position.x) / (d / flat);
    return out.set((ux * c - uz * s) * flat + lead * 0.75, flat * TAN, (uz * c + ux * s) * flat);
  }
  /** Rounds small mistakes towards a good shot. */
  const help = (p: number) => {
    const e = p - ideal(), k = 0.05;
    return ideal() + Math.sign(e) * Math.max(0, Math.abs(e) - k) * 0.95 + e * 0.05;
  };
  const helpA = (a: number) => Math.sign(a) * Math.max(0, Math.abs(a) - 0.022);
  function shoot(p: number, a: number) {
    solve(help(p), helpA(a), v);
    hand(b);
    worth = dist() > ARC ? 3 : 2;
    ph = "fly";
    tm = 0;
    aiming = false;
    keyP = -1;
    touchedRim = bank = scored = blocked = false;
    foeJ = guard() ? 1 : 0;
    nth++;
    if (live()) h.sound.whoosh();
  }
  function score1() {
    scored = true;
    makes++;
    streak++;
    best = Math.max(best, streak);
    const clean = !touchedRim && !bank, n = (worth + (clean ? 1 : 0)) * (hot() ? 2 : 1);
    score += n;
    const add = clamp(3 - makes * 0.05, 1.3, 3) + (clean ? 0.6 : 0);
    time = Math.min(CAP, time + add);
    swish = 1;
    swingX = v.x;
    shout(streak === 3 ? "On fire!" : clean ? "Swish!" : bank ? "Off the glass!" : worth === 3 ? "Three!" : "Bucket!", streak >= 3 ? "#ff8a3a" : clean ? "#8dffb0" : "#ffffff");
    st.bits.burst(b.x, RY - 0.3, b.z, hot() ? ["#ff5a1f", "#ffb02e", "#ffe38a"] : ["#ffffff", "#ffd23f", "#ff8ad1"], hot() ? 34 : 18, 4.5, 0.13, 0.8);
    st.shake = hot() ? 0.16 : 0.07;
    if (!live()) return;
    h.sound.noise(0.28, { f: 2600, to: 5200, type: "bandpass", q: 0.8, vol: 0.3 });
    h.sound.coin(Math.min(8, streak));
    if (streak === 3) h.sound.winner();
    h.coin(worth === 3 ? 2 : 1);
  }
  function fly(dt: number) {
    const hxv = hoop.position.x, n = 4, q = dt / n;
    for (let i = 0; i < n; i++) {
      const y0 = b.y;
      v.y -= G * q;
      b.addScaledVector(v, q);
      // Rim: closest point on the ring.
      const rx = b.x - hxv, rz = b.z, rd = Math.hypot(rx, rz) || 0.001, px = (rx / rd) * RR, pz = (rz / rd) * RR, dx = rx - px, dy = b.y - RY, dz = rz - pz, dd = Math.hypot(dx, dy, dz);
      if (dd < BR + 0.03 && !scored) {
        const nx = dx / dd, ny = dy / dd, nz = dz / dd, vn = v.x * nx + v.y * ny + v.z * nz;
        b.x += nx * (BR + 0.031 - dd);
        b.y += ny * (BR + 0.031 - dd);
        b.z += nz * (BR + 0.031 - dd);
        if (vn < 0) {
          v.x -= nx * vn * 1.5;
          v.y -= ny * vn * 1.5;
          v.z -= nz * vn * 1.5;
          v.multiplyScalar(0.94);
          if (vn < -1 && live()) {
            h.sound.tone(520, 0.22, { type: "triangle", vol: 0.16, to: 470 });
            h.sound.thud(0.4);
          }
          // A graze on the way in still counts as clean.
          if (vn < -1.4) touchedRim = true;
        }
      }
      // Backboard.
      if (Math.abs(b.x - hxv) < 1.15 + BR * 0.5 && b.y > 2.9 - BR && b.y < 4.45 + BR * 0.5 && b.z < BZ + BR && b.z > BZ - 0.3 && v.z < 0) {
        b.z = BZ + BR;
        v.z *= -0.62;
        v.x *= 0.9;
        bank = true;
        if (live()) h.sound.thud(0.9);
      }
      if (!scored && y0 >= RY && b.y < RY && rd < RR - 0.06 && v.y < 0) score1();
      if (scored && b.y > RY - 0.55) {
        // The net grabs it.
        v.x = lerp(v.x, -rx * 3, q * 16);
        v.z = lerp(v.z, -rz * 3, q * 16);
        v.y = Math.max(v.y, -4.4);
      }
      if (foeJ > 0 && !blocked && !scored && tm < 0.7) {
        const f = foe.root.position;
        if (Math.hypot(b.x - f.x, b.z - f.z) < 0.42 && b.y < f.y + 2.55) {
          blocked = true;
          v.set(-v.x * 0.35 + rand(-2, 2), 1.5, -v.z * 0.4);
          shout("Blocked!", "#ff8a8a");
          if (live()) h.sound.thud(1.3);
        }
      }
      if (b.y < BR) {
        b.y = BR;
        v.y = Math.abs(v.y) * 0.68;
        v.x *= 0.8;
        v.z *= 0.8;
        if (v.y > 1.2 && live()) h.sound.thud(0.5);
        if (!done) done = tm;
      }
    }
    if ((done && tm > done + (scored ? 0.02 : 0.12)) || tm > 3.4 || (scored && b.y < 1.5)) {
      done = 0;
      if (!scored) {
        if (streak >= 3 && live()) h.toast("Streak over");
        streak = 0;
        if (!blocked) shout(pick(["So close!", "Off target", "No luck"]), "#ffb3a8", 0.8);
      }
      if (time <= 0) return finish();
      spot();
    }
  }
  function finish() {
    over = true;
    h.over(`${makes} basket${makes === 1 ? "" : "s"}, best streak ${best}`);
  }
  function input(dt: number) {
    const i = h.input;
    if (h.auto) {
      bot -= dt;
      if (bot < 0.25) {
        aiming = true;
        power = lerp(power, ideal(), 0.2);
      }
      if (bot <= 0) shoot(ideal() + (Math.random() + Math.random() - 1) * 0.16, (Math.random() + Math.random() - 1) * 0.05);
      return;
    }
    // Drag up like a flick; the arc shows where it is heading.
    if (i.pressed) aiming = true;
    if (aiming && (i.down || i.released)) {
      const dy = i.sy - i.y, dx = i.x - i.sx, full = Math.min(h.h * 0.42, 330);
      power = clamp(dy / full, 0, 1);
      aim = clamp((dx / full) * 0.55, -0.6, 0.6);
      if (i.released) {
        if (power > 0.12) return shoot(power, aim);
        aiming = false;
        power = 0;
      }
      return;
    }
    aim = clamp(aim + i.axis * dt * 0.42, -0.6, 0.6);
    if (i.held("Space", "Enter", "ArrowUp", "KeyW")) {
      if (keyP < 0) keyP = 0;
      keyP += keyUp * dt * 0.95;
      if (keyP > 1) keyUp = -1;
      if (keyP < 0) {
        keyP = 0;
        keyUp = 1;
      }
      power = clamp(keyP, 0, 1);
    } else if (keyP >= 0) {
      const p = clamp(keyP, 0, 1);
      if (p > 0.1) return shoot(p, aim);
      keyP = -1;
    }
  }
  function camera(k: number) {
    const tall = st.cam.aspect < 0.9, x = ph === "move" ? lerp(fx, sx, clamp(tm / 0.5, 0, 1)) : sx, z = ph === "move" ? lerp(fz, sz, clamp(tm / 0.5, 0, 1)) : sz, d = Math.hypot(x, z) || 1, back = tall ? 4.6 : 4;
    st.cam.position.lerp(v3.set(x + (x / d) * back + (z / d) * 0.45, tall ? 2.9 : 2.75, z + (z / d) * back - (x / d) * 0.45), k);
    look.lerp(v3.set(hoop.position.x * 0.5, tall ? 2.75 : 2.5, 0), k);
    st.cam.lookAt(look);
  }

  return {
    reset,
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      if (over) return;
      tm += dt;
      hoop.position.x = hx();
      const was = time;
      if (live() || h.auto) time = Math.max(0, time - (ph === "move" ? dt * 0.4 : dt));
      if (live() && time <= 6 && time > 0 && Math.ceil(was) !== Math.ceil(time)) h.sound.tone(760, 0.09, { type: "square", vol: 0.06 });
      if (ph === "ready") {
        if (time <= 0) return finish();
        input(dt);
      }
      if (ph === "fly") fly(dt);
      else if (ph === "move") {
        const k = clamp(tm / 0.5, 0, 1);
        if (k >= 1) ready();
      }
      foe.root.visible = guard();
      const d = Math.hypot(sx, sz) || 1;
      foe.root.position.x = sx - (sx / d) * 1.5;
      foe.root.position.z = sz - (sz / d) * 1.5;
      foe.root.position.y = ph === "fly" && foeJ ? Math.max(0, Math.sin(clamp(tm / 0.7, 0, 1) * Math.PI) * 0.62) : 0;
      h.score(score);
      h.stat(`${Math.ceil(time)}s`);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30);
      camera(ease(ph === "move" ? 9 : 5, e));
      const r0 = kid.root;
      if (ph === "move") {
        const k = clamp(tm / 0.5, 0, 1), dx = sx - fx, dz = sz - fz;
        r0.position.set(lerp(fx, sx, k), 0, lerp(fz, sz, k));
        turnTo(kid, k > 0.75 ? hoop.position.x - sx : dx, k > 0.75 ? -sz : dz, ease(16, e));
        kid.run((hopT += e * 17), 1);
        b.set(r0.position.x + 0.45, 0.35 + Math.abs(Math.sin(t * 11)) * 0.7, r0.position.z - 0.3);
      } else {
        r0.position.set(sx, 0, sz);
        turnTo(kid, hoop.position.x - sx, -sz, ease(16, e));
        if (ph === "ready") {
          const c = aiming || keyP >= 0 ? power : 0;
          idle(kid, t);
          kid.legs.forEach((l) => (l.rotation.x = 0.45 * c));
          kid.shins.forEach((l) => (l.rotation.x = -0.9 * c));
          r0.position.y = -0.12 * c;
          for (const i of [0, 1]) reach(kid, i, (i ? 1 : -1) * 0.2 + 0.08, 1.12, -0.3);
          hand(b);
          b.y = 2.2 - 0.14 * c;
        } else if (scored && tm > 0.6) party(kid, t);
        else {
          const j = clamp(tm / 0.55, 0, 1);
          idle(kid, t);
          r0.position.y = Math.sin(j * Math.PI) * 0.42;
          kid.arms.forEach((a, i) => a.rotation.set(2.75, 0, i ? 0.12 : -0.12));
          kid.fore.forEach((f) => (f.rotation.x = -0.25 * j));
          kid.legs.forEach((l, i) => (l.rotation.x = i ? -0.3 * Math.sin(j * Math.PI) : 0.2));
        }
      }
      idle(foe, t);
      turnTo(foe, sx - foe.root.position.x, sz - foe.root.position.z, 1);
      foe.arms.forEach((a, i) => a.rotation.set(0.15 + Math.sin(t * 7 + i * 2) * 0.12, 0, (i ? 1 : -1) * (ph === "fly" ? 2.95 : 2.35)));
      mates.forEach((m, i) => (swish > 0.1 || hot() ? party(m, t + i * 0.4) : idle(m, t + i)));

      ballM.position.copy(b);
      if (ph === "fly") ballM.rotation.x += e * 9;
      else if (ph === "ready") ballM.rotation.set(0.3, Math.atan2(sx, sz), 0);
      blob.position.set(b.x, 0.015, b.z);
      blob.scale.setScalar(clamp(1.3 - b.y * 0.13, 0.5, 1.3));
      swish = Math.max(0, swish - e * 1.9);
      const w = Math.sin(swish * 13) * swish;
      netM.scale.set(1 - w * 0.22, 1 + w * 0.42, 1 - w * 0.22);
      netG.rotation.set(Math.sin(t * 9) * swish * 0.12, 0, clamp(swingX * 0.06, -0.3, 0.3) * swish);
      const glow = (rim.material as THREE.MeshStandardMaterial);
      glow.emissiveIntensity = hot() ? 1.1 + Math.sin(t * 9) * 0.4 : 0.25;

      // Dotted arc, only as far as a hint.
      const on = ph === "ready" && !h.clean && (aiming || keyP >= 0 || aim !== 0) && power > 0.08;
      dots.count = on ? 14 : 0;
      if (on) {
        solve(help(power), helpA(aim), s3);
        const vx = s3.x, vy = s3.y, vz = s3.z;
        for (let i = 0; i < 14; i++) {
          const q = 0.09 + i * 0.05, z = 1.2 - i * 0.055;
          dots.setMatrixAt(i, m4.compose(v3.set(b.x + vx * q, b.y + vy * q - (G * q * q) / 2, b.z + vz * q), q0, s3.set(z, z, z)));
        }
        dots.instanceMatrix.needsUpdate = true;
      }
      if (ph === "fly" && !scored) trail.unshift(b.clone());
      else trail.pop();
      if (trail.length > 26) trail.pop();
      trail.forEach((p, i) => {
        const k = 1 - i / 26;
        fire.setMatrixAt(i, m4.compose(p, q0, s3.setScalar(k * (hot() ? 1.3 : 0.7))));
        fire.setColorAt(i, hot() ? col.setRGB(0.42, 0.06 + k * 0.13, 0.01) : col.setRGB(0.08 * k, 0.07 * k, 0.08 * k));
      });
      fire.count = trail.length;
      fire.instanceMatrix.needsUpdate = true;
      if (fire.instanceColor) fire.instanceColor.needsUpdate = true;
      if (hot() && ph !== "move" && Math.random() < 0.7) st.bits.one(b.x + rand(-0.15, 0.15), b.y + 0.1, b.z + rand(-0.15, 0.15), 0, rand(1, 2), 0, pick(["#ff5a1f", "#ffb02e"]), 0.09, 0.35);
      st.follow(sx * 0.5, 0, sz * 0.5);
      bloom.render(dt);

      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h, c = W / 2;
      // Shot clock.
      const bw = Math.min(300, W - 60), y0 = 64;
      rr(g, c - bw / 2, y0, bw, 40, 12);
      g.fillStyle = "rgba(26,16,48,.84)";
      g.fill();
      meter(ui, c - bw / 2 + 62, y0 + 13, bw - 124, 14, time / CAP, time < 8 ? "#ff5a5a" : time < 16 ? "#ffb02e" : "#2fd3a0");
      label(g, `${Math.ceil(time)}`, c - bw / 2 + 32, y0 + 21, 24, time < 8 ? "#ff8a8a" : "#ffffff", "");
      for (let i = 0; i < 3; i++) disc(g, c + bw / 2 - 44 + i * 14, y0 + 20, 5, i < streak ? "#ff7a1f" : "rgba(255,255,255,.2)");
      if (hot() && bigT <= 0) label(g, `On fire ×2 · ${streak} in a row`, c, y0 + 60, 20, "#ffb02e");
      if (bigT > 0) {
        const pop = 1 + clamp((bigT - 0.85) * 1.6, 0, 0.4);
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, c, H * 0.3, Math.min(72, W * 0.13) * pop * (big.length > 11 ? 0.8 : 1), bigC);
        g.globalAlpha = 1;
      }
      if (ph === "ready" && live() && !h.auto) {
        if (power > 0.02 && (aiming || keyP >= 0)) {
          // Power bar with the sweet spot marked.
          const x = Math.min(W - 46, c + Math.min(W * 0.36, 300)), y = H * 0.3, hh = H * 0.42, id = ideal();
          rr(g, x - 12, y, 24, hh, 12);
          g.fillStyle = "rgba(26,16,48,.8)";
          g.fill();
          rr(g, x - 9, y + hh * (1 - id - 0.075), 18, hh * 0.15, 7);
          g.fillStyle = "#2fd36b";
          g.fill();
          const y1 = y + hh * (1 - power);
          rr(g, x - 17, y1 - 4, 34, 8, 4);
          g.fillStyle = "#ffffff";
          g.fill();
        } else if (nth < 3) label(g, h.input.touch ? "Swipe up and let go on green" : "Drag up and let go on green, or hold Space", c, H * 0.92, Math.min(21, W * 0.045));
      }
    },
    revive() {
      over = false;
      time = 15;
      sx = 0;
      sz = 4.3;
      ready();
    },
    poster() {
      dress();
      streak = 4;
      makes = 3;
      t = 1.1;
      hoop.position.x = 0;
      sx = -1.6;
      sz = 2.6;
      ph = "fly";
      tm = 0.24;
      scored = false;
      trail = [];
      b.set(-0.28, 3.72, 0.34);
      for (let i = 0; i < 20; i++) trail.push(new THREE.Vector3(-0.28 - i * 0.06, 3.72 + 0.03 * i - i * i * 0.006, 0.34 + i * 0.085));
      this.draw(0);
      kid.root.position.set(-1.05, 0.62, 1.75);
      kid.root.rotation.y = -0.65;
      ballM.scale.setScalar(1.12);
      dots.count = 0;
      for (let i = 0; i < 40; i++) st.bits.one(-0.6 + rand(-0.7, 0.5), 3.5 + rand(-0.6, 0.5), 0.8 + rand(-0.5, 0.7), 0, 0, 0, pick(["#ff5a1f", "#ffb02e", "#ffe38a"]), rand(0.04, 0.11), 2, 0);
      st.bits.update(0);
      st.cam.position.set(2.5, 1.5, 3.9);
      st.cam.lookAt(-0.35, 2.72, 0);
      st.r.render(S, st.cam);
      ballM.scale.setScalar(1);
      ui.clear(0);
    },
    resize(w, hh, dp) {
      st.resize(w, hh, dp);
      bloom.resize(w, hh, dp);
      ui.resize(w, hh, dp);
      camera(1);
    },
    destroy() {
      ballMat.map?.dispose();
      bloom.destroy();
      st.destroy();
      ui.destroy();
    },
  };
}
