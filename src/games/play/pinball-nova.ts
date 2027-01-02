import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, rod, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 136, root: 40, mood: "minor", chords: [0, 5, 3, 4], lead: [0, 4, 7, -1, 5, 4, -1, 2, 4, -1, 0, -1, 2, 4, -1, -1] };

const SKINS: Record<string, [string, string]> = { nova: ["#ff3d6e", "#ffe14a"], aqua: ["#1fb8ff", "#8dffef"], lime: ["#6ad83a", "#ffffff"], gold: ["#ffb52e", "#8a4fff"] };
/** x runs across the table, y down it. The launch lane is on the right. */
const R = 0.29, MID = -0.42, LANE = 4.15, FL = 1.72, GRAV = 15, REST = 0.5, UP = -0.52;
interface Ball { x: number; y: number; vx: number; vy: number; lane: boolean; held: number; stuck: number; age: number }
interface Wall { a: [number, number]; b: [number, number]; k: number; id?: number; r?: number }
interface Bumper { x: number; y: number; r: number; hit: number; c: string }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#1a0f45", "#0a0720"], fog: [60, 120], fov: 32, sun: { dir: [-5, 16, 6], area: 12, power: 2, color: "#ffffff" }, ambient: { sky: "#d6d0ff", ground: "#6a4aa0", power: 1.6 }, bloom: 0.5, threshold: 1.05, clouds: 0 }), st = v.st, S = st.scene;
  v.wash("#2a1766", "#0a0720");
  const bumpers: Bumper[] = [{ x: MID - 1.55, y: -4.1, r: 0.74, hit: 0, c: "#ff3d6e" }, { x: MID + 1.55, y: -4.1, r: 0.74, hit: 0, c: "#1fb8ff" }, { x: MID, y: -2.1, r: 0.74, hit: 0, c: "#ffb52e" }];
  const walls: Wall[] = [], W = (ax: number, ay: number, bx: number, by: number, k = 0.42, id?: number, r = 0.1) => walls.push({ a: [ax, ay], b: [bx, by], k, id, r });
  const arc: [number, number][] = [];
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI + (i / 26) * Math.PI;
    arc.push([Math.cos(a) * 5, -4 + Math.sin(a) * 5]);
  }
  arc.forEach((p, i) => i && W(...arc[i - 1], ...p, 0.3));
  W(-5, -4, -5, 9.4);
  W(5, -4, 5, 9.4, 0.2);
  W(LANE, -2.9, LANE, 9.4, 0.35);
  // Guides down to the flippers, with an outlane on each side.
  W(-4.08, 4.1, -4.08, 5.5);
  W(-4.08, 5.5, MID - 2.05, 6.85, 0.25);
  W(3.24, 4.1, 3.24, 5.5);
  W(3.24, 5.5, MID + 2.05, 6.85, 0.25);
  const sling = [[-3.14, 3.3, -3.14, 4.8, -2.06, 5.5], [2.3, 3.3, 2.3, 4.8, 1.22, 5.5]];
  sling.forEach(([ax, ay, bx, by, cx, cy], i) => {
    W(ax, ay, bx, by);
    W(bx, by, cx, cy, 0.3);
    W(ax, ay, cx, cy, 0.3, 20 + i);
  });
  // Posts between the three top lanes.
  const posts = [MID - 1.05, MID + 1.05], lanes = [MID - 2.1, MID, MID + 2.1].map((x) => ({ x, lit: false, on: false }));
  posts.forEach((x) => W(x, -7.05, x, -6.2, 0.4, undefined, 0.13));
  // Six lamps: three targets on each side.
  const targets = [-1.1, 0, 1.1].flatMap((y, i) => [{ x: -4.86, y: y + 0.4, side: -1, lit: false, hit: 0, i }, { x: LANE - 0.12, y: y + 0.4, side: 1, lit: false, hit: 0, i }]);
  targets.forEach((q, i) => W(q.x + (q.side < 0 ? 0.12 : -0.12), q.y - 0.4, q.x + (q.side < 0 ? 0.12 : -0.12), q.y + 0.4, 0.55, 30 + i));
  const hole = { x: MID, y: 0.9, r: 0.42 };
  const fl = [{ x: MID - 2.05, y: 6.95, d: 1, a: REST, v: 0, on: false }, { x: MID + 2.05, y: 6.95, d: -1, a: REST, v: 0, on: false }];

  const art = tex(1024, 1900, (g) => {
    const q = g.createLinearGradient(0, 0, 0, 1900);
    q.addColorStop(0, "#3a1f9a");
    q.addColorStop(0.45, "#25156e");
    q.addColorStop(1, "#12103e");
    g.fillStyle = q;
    g.fillRect(0, 0, 1024, 1900);
    const X = (x: number) => ((x + 5) / 10) * 1024, Y = (y: number) => ((y + 9.1) / 18.55) * 1900, U = 102.4;
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.15 + (i % 7) * 0.1})`;
      g.beginPath();
      g.arc((i * 379.7) % 1024, (i * 611.3) % 1900, 1 + (i % 3), 0, TAU);
      g.fill();
    }
    // A big ringed planet in the middle, comets around it.
    const p = g.createRadialGradient(X(MID) - 90, Y(2.9) - 90, 20, X(MID), Y(2.9), 250);
    p.addColorStop(0, "#ffd08a");
    p.addColorStop(0.5, "#ff6a7e");
    p.addColorStop(1, "#8a2f9a");
    g.fillStyle = p;
    g.beginPath();
    g.arc(X(MID), Y(2.9), 205, 0, TAU);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(X(MID), Y(2.9), 205, 0, TAU);
    g.clip();
    g.fillStyle = "rgba(255,255,255,.16)";
    for (let i = 0; i < 5; i++) g.fillRect(0, Y(2.9) - 170 + i * 74, 1024, 24 + (i % 2) * 14);
    g.restore();
    g.strokeStyle = "#ffe14a";
    g.lineWidth = 20;
    g.beginPath();
    g.ellipse(X(MID), Y(2.9), 330, 74, -0.28, -0.35, Math.PI + 0.35);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,.7)";
    g.lineWidth = 6;
    g.beginPath();
    g.ellipse(X(MID), Y(2.9), 366, 92, -0.28, -0.3, Math.PI + 0.3);
    g.stroke();
    // Glowing rings under the bumpers, arrows towards the targets.
    bumpers.forEach((b) => {
      g.strokeStyle = b.c;
      g.globalAlpha = 0.5;
      g.lineWidth = 16;
      g.beginPath();
      g.ellipse(X(b.x), Y(b.y), U * 1.15, U * 1.15, 0, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    });
    for (const q2 of targets) {
      const d = q2.side, x = X(q2.x - d * 0.95), y = Y(q2.y);
      g.fillStyle = "rgba(255,255,255,.28)";
      g.beginPath();
      g.moveTo(x + d * 42, y);
      g.lineTo(x - d * 20, y - 26);
      g.lineTo(x - d * 20, y + 26);
      g.fill();
    }
    label(g, "NOVA", X(MID), Y(7.95), 130, "#ffe14a", "#12103e");
    g.fillStyle = "#0c0a2c";
    g.fillRect(X(LANE), Y(-2.6), 200, 1400);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(255,225,74,${0.25 + i * 0.05})`;
      g.beginPath();
      g.moveTo(X(4.58), Y(6 - i));
      g.lineTo(X(4.58) - 26, Y(6 - i) + 30);
      g.lineTo(X(4.58) + 26, Y(6 - i) + 30);
      g.fill();
    }
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(10, 18.55).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: art, roughness: 0.25, metalness: 0.1 }));
  board.position.set(0, 0, 0.175);
  board.receiveShadow = true;
  S.add(board);
  // Cabinet: outer arch, rails, corners beyond the arch.
  const cab: THREE.BufferGeometry[] = [], HI = 0.95, wood = "#5a2fd0", trim = "#ffc933";
  const shape = new THREE.Shape();
  shape.moveTo(-5.7, 9.5);
  shape.lineTo(-5.7, -9.9);
  shape.lineTo(5.7, -9.9);
  shape.lineTo(5.7, 9.5);
  shape.lineTo(5, 9.5);
  shape.lineTo(5, -4);
  for (let i = arc.length - 1; i >= 0; i--) shape.lineTo(arc[i][0], arc[i][1]);
  shape.lineTo(-5, 9.5);
  cab.push(paint(new THREE.ExtrudeGeometry(shape, { depth: HI, bevelEnabled: false, curveSegments: 4 }).rotateX(Math.PI / 2).translate(0, HI, 0), wood));
  cab.push(box(11.4, HI + 0.4, 0.6, wood, [0, HI / 2 - 0.2, 9.75]), soft(0.22, 0.14, 19.7, 0.06, trim, [-5.66, HI + 0.03, 0]), soft(0.22, 0.14, 19.7, 0.06, trim, [5.66, HI + 0.03, 0]), soft(11.5, 0.14, 0.22, 0.06, trim, [0, HI + 0.03, -9.86]), soft(11.5, 0.16, 0.24, 0.06, trim, [0, HI * 0.9, 9.5]));
  S.add(mesh(bake(cab), mat.gloss, true, true));
  // Metal rails for the guides, rubber on the slings.
  const rails: THREE.BufferGeometry[] = [], rail = (ax: number, ay: number, bx: number, by: number, c: string, r = 0.1) => rails.push(rod([ax, 0.34, ay], [bx, 0.34, by], r, c, 10), cyl(r, r, 0.42, 12, c, [ax, 0.2, ay]), cyl(r, r, 0.42, 12, c, [bx, 0.2, by]));
  rail(-4.08, 4.1, -4.08, 5.5, "#dfe6f6");
  rail(-4.08, 5.5, MID - 2.05, 6.85, "#dfe6f6");
  rail(3.24, 4.1, 3.24, 5.5, "#dfe6f6");
  rail(3.24, 5.5, MID + 2.05, 6.85, "#dfe6f6");
  rails.push(box(0.16, 0.6, 12.2, "#8fa0d8", [LANE, 0.3, 3.3]), ball(0.1, "#dfe6f6", [LANE, 0.6, -2.9]));
  posts.forEach((x) => rails.push(soft(0.26, 0.5, 1.1, 0.12, "#ffe14a", [x, 0.25, -6.62])));
  S.add(mesh(bake(rails), mat.gloss));
  const slingM = sling.map(([ax, ay, bx, by, cx, cy], i) => {
    const s = new THREE.Shape();
    s.moveTo(ax, ay);
    s.lineTo(bx, by);
    s.lineTo(cx, cy);
    const m = mesh(bake([paint(new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.05, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, 0.45, 0), i ? "#1fb8ff" : "#ff3d6e"), rod([ax, 0.5, ay], [cx, 0.5, cy], 0.08, "#ffffff", 8)]), mat.gloss);
    S.add(m);
    return m;
  });
  const caps = bumpers.map((b) => {
    const o = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: b.c, roughness: 0.25, emissive: b.c, emissiveIntensity: 0.35 }), cap = new THREE.Mesh(new THREE.CylinderGeometry(b.r * 0.9, b.r, 0.2, 36), m), ring = new THREE.Mesh(new THREE.TorusGeometry(b.r * 0.86, 0.07, 10, 40).rotateX(Math.PI / 2), light("#ffffff"));
    cap.position.y = 0.72;
    ring.position.y = 0.84;
    cap.castShadow = true;
    o.add(mesh(bake([cyl(b.r * 0.55, b.r * 0.62, 0.66, 24, "#ffffff", [0, 0.33, 0]), cyl(b.r * 0.98, b.r * 1.02, 0.1, 36, "#e6e9f6", [0, 0.1, 0]), paint(new THREE.CylinderGeometry(b.r * 0.34, b.r * 0.34, 0.06, 5), "#ffffff", [0, 0.84, 0])]), mat.gloss), cap, ring);
    o.position.set(b.x, 0, b.y);
    S.add(o);
    return { o, m, ring };
  });
  const tgt = targets.map((q) => {
    const m = new THREE.MeshStandardMaterial({ color: "#8d86c8", roughness: 0.3, emissive: "#ffe14a", emissiveIntensity: 0 }), o = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.78), m);
    o.position.set(q.x, 0.31, q.y);
    o.castShadow = true;
    S.add(o);
    return { o, m };
  });
  const lampM = lanes.map((q) => {
    const m = light("#4a3f9a"), o = new THREE.Mesh(new THREE.CircleGeometry(0.34, 28).rotateX(-Math.PI / 2), m);
    o.position.set(q.x, 0.012, -6.6);
    S.add(o);
    return m;
  });
  const cup = new THREE.Mesh(new THREE.CircleGeometry(hole.r, 32).rotateX(-Math.PI / 2), light("#05040f")), cupR = new THREE.Mesh(new THREE.TorusGeometry(hole.r + 0.05, 0.07, 10, 40).rotateX(Math.PI / 2), light("#8dffef"));
  cup.position.set(hole.x, 0.014, hole.y);
  cupR.position.set(hole.x, 0.05, hole.y);
  S.add(cup, cupR);
  // Space on both sides of the cabinet, for wide screens.
  const far: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 150; i++) {
    const s = i % 2 ? 1 : -1, a = Math.abs(Math.sin(i * 12.9) * 43758.5) % 1, b = Math.abs(Math.sin(i * 78.2) * 43758.5) % 1;
    far.push(ball(0.04 + a * 0.07, i % 5 ? "#ffffff" : "#ffe14a", [s * (7.5 + a * 17), -3 - b * 3, -13 + b * 27], undefined, 6));
  }
  S.add(mesh(bake(far), light("#ffffff", { vertexColors: true }), false));
  const world = (r: number, c: string, d: string, x: number, z: number, ring = "") => {
    const p = [ball(r, c, undefined, undefined, 30), ...[-0.5, 0.05, 0.5].map((y) => cyl(Math.sqrt(1 - (y + 0.1) ** 2) * r * 1.01, Math.sqrt(1 - (y - 0.1) ** 2) * r * 1.01, r * 0.2, 34, d, [0, y * r, 0]))];
    if (ring) p.push(paint(new THREE.TorusGeometry(r * 1.6, r * 0.14, 6, 50), ring, [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.12]));
    const m = mesh(bake(p), mat.solid, false);
    m.position.set(x, -3, z);
    m.rotation.set(0.5, 0, 0.35);
    S.add(m);
    return m;
  }, worlds = [world(2, "#ff8a5c", "#ffb07a", 12.5, -5.5, "#ffe0a8"), world(1.2, "#3fc8b0", "#8df0dc", 15.5, 4.5), world(1.5, "#8a6af0", "#b49cff", -14.5, -8), world(0.8, "#ff6ab0", "#ffa8d4", -11, 7.5)];
  let flipG: THREE.Mesh[] = [], shown = "";
  const plunger = mesh(bake([cyl(0.2, 0.2, 0.22, 18, "#ff3d6e", [0, 0.3, 0], [Math.PI / 2, 0, 0]), cyl(0.08, 0.08, 1.4, 12, "#dfe6f6", [0, 0.3, 0.7], [Math.PI / 2, 0, 0])]), mat.gloss);
  S.add(plunger);
  const ballMat = new THREE.MeshStandardMaterial({ color: "#eef2ff", metalness: 0.75, roughness: 0.16, emissive: "#5a62a0", emissiveIntensity: 0.35 }), ballMs = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 18), ballMat);
    m.castShadow = true;
    S.add(m);
    return m;
  });
  const trailM = new THREE.InstancedMesh(new THREE.SphereGeometry(R * 0.8, 8, 6), light("#a9c4ff", { transparent: true, opacity: 0.22, depthWrite: false }), 36), m4 = new THREE.Matrix4();
  trailM.frustumCulled = false;
  S.add(trailM);

  let balls: Ball[] = [], lives = 3, score = 0, mult = 1, power = 0, pull = false, t = 0, save = 0, ready = false, slings = [0, 0], trail: THREE.Vector3[] = [], note = "", noteT = 0, hold = 0, tries = 0, done = 0, multi = false, flashes = 0, aimT = 0;
  const say = (s: string) => {
    note = s;
    noteT = 1.4;
  };
  function add(n: number) {
    score += n * mult;
    h.score(score);
  }
  function newBall() {
    balls.push({ x: 4.58, y: 8.3, vx: 0, vy: 0, lane: true, held: 0, stuck: 0, age: 0 });
    power = 0;
    pull = false;
    save = 9;
    hold = 0;
  }
  const fire = (p: number) => {
    const b = balls.find((q) => q.lane && q.y > 7.4);
    if (!b) return;
    b.vy = -lerp(15, 25, p);
    h.sound.noise(0.18, { f: 400, to: 1800, type: "bandpass", vol: 0.3 });
    h.sound.tone(120, 0.15, { type: "square", vol: 0.1, to: 420 });
  };
  function lamp(i: number) {
    const q = targets[i];
    q.hit = 1;
    h.sound.tone(q.lit ? 420 : 660 + q.i * 90, 0.09, { type: "square", vol: 0.07 });
    add(q.lit ? 100 : 500);
    if (q.lit) return;
    q.lit = true;
    st.bits.burst(q.x, 0.6, q.y, ["#ffe14a", "#ffffff"], 8, 3, 0.1, 0.4);
    if (targets.every((k) => k.lit) && !ready) {
      ready = true;
      say("Shoot the hole!");
      h.sound.winner();
    }
  }
  function enter(b: Ball) {
    b.held = 1.1;
    b.x = hole.x;
    b.y = hole.y;
    b.vx = b.vy = 0;
    if (ready) {
      ready = false;
      multi = true;
      targets.forEach((q) => (q.lit = false));
      say("MULTIBALL!");
      flashes = 1.6;
      add(5000);
      h.coin(5);
      h.sound.winner();
      for (const s of [-1, 1]) if (balls.length < 3) balls.push({ x: hole.x + s * 0.05, y: hole.y, vx: 0, vy: 0, lane: false, held: 1.5 + (s > 0 ? 0.5 : 0), stuck: 0, age: 9 });
      save = 12;
    } else if (balls.length > 1) {
      say("Jackpot!");
      flashes = 0.7;
      add(3000);
      h.coin(2);
      h.sound.coin(8);
    } else {
      const n = pick([500, 1000, 1500, 2000]);
      say(`Mystery ${n * mult}`);
      add(n);
      h.sound.coin(5);
    }
  }
  function collide(b: Ball, ax: number, ay: number, bx: number, by: number, r: number, k: number): number {
    const dx = bx - ax, dy = by - ay, u = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), nx = b.x - (ax + dx * u), ny = b.y - (ay + dy * u), d = Math.hypot(nx, ny), lim = R + r;
    if (d >= lim || d === 0) return 0;
    const X = nx / d, Y = ny / d, vn = b.vx * X + b.vy * Y;
    b.x += X * (lim - d);
    b.y += Y * (lim - d);
    if (vn < 0) {
      b.vx -= (1 + k) * vn * X;
      b.vy -= (1 + k) * vn * Y;
    }
    return -vn;
  }
  function tick(b: Ball, dt: number) {
    if (b.held > 0) {
      b.held -= dt;
      if (b.held <= 0) {
        b.vx = rand(-4, 4);
        b.vy = rand(4, 7);
        b.age = -0.6;
        h.sound.pop(3);
      }
      return;
    }
    b.age += dt;
    b.vy += GRAV * dt;
    const drag = Math.exp(-0.1 * dt);
    b.vx *= drag;
    b.vy *= drag;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 27) {
      b.vx *= 27 / sp;
      b.vy *= 27 / sp;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.lane) {
      // Resting on the plunger, or back down after a weak shot.
      if (b.y > 8.3) {
        b.y = 8.3;
        b.vy = Math.min(0, -b.vy * 0.2);
      }
      if (b.x < LANE - 0.35) b.lane = false;
    } else collide(b, LANE, -2.9, 5, -3.5, 0.08, 0.4);
    for (const w of walls) {
      const e = collide(b, ...w.a, ...w.b, w.r ?? 0.1, w.k);
      if (e <= 0 || w.id === undefined) {
        if (e > 5) h.sound.tone(150, 0.04, { type: "triangle", vol: 0.08 });
        continue;
      }
      if (w.id >= 30) {
        if (e > 0.6) lamp(w.id - 30);
      } else if (e > 1.2) {
        // Slingshot: throws the ball back across the table.
        const i = w.id - 20, dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy), s = i ? -1 : 1, nx = Math.abs(dy) / l, ny = -Math.abs(dx) / l;
        b.vx = nx * s * 9.5 + b.vx * 0.3;
        b.vy = ny * 9.5 + b.vy * 0.2;
        slings[i] = 1;
        add(50);
        h.sound.tone(240, 0.08, { type: "square", vol: 0.1, to: 520 });
      }
    }
    for (const q of bumpers) {
      const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy) || 0.01;
      if (d < q.r + R) {
        b.x = q.x + (dx / d) * (q.r + R + 0.01);
        b.y = q.y + (dy / d) * (q.r + R + 0.01);
        const a = Math.atan2(dy, dx) + rand(-0.12, 0.12), s = Math.max(10.5, Math.hypot(b.vx, b.vy) * 0.95);
        b.vx = Math.cos(a) * s;
        b.vy = Math.sin(a) * s;
        q.hit = 1;
        st.shake = Math.max(st.shake, 0.05);
        add(100);
        h.sound.tone(pick([520, 620, 740]), 0.1, { type: "square", vol: 0.09, to: 1100 });
        st.bits.burst(q.x + (dx / d) * q.r, 0.7, q.y + (dy / d) * q.r, [q.c, "#ffffff"], 6, 4, 0.1, 0.35);
      }
    }
    lanes.forEach((q, i) => {
      const on = Math.abs(b.y + 6.6) < 0.3 && Math.abs(b.x - q.x) < 0.8;
      if (on && !q.on) {
        h.sound.tone(880 + i * 110, 0.08, { type: "sine", vol: 0.16 });
        add(250);
        q.lit = true;
        if (lanes.every((k) => k.lit)) {
          lanes.forEach((k) => (k.lit = false));
          mult = Math.min(5, mult + 1);
          say(`Bonus x${mult}`);
          flashes = 0.6;
          h.sound.winner();
        }
      }
      q.on = on;
    });
    if (b.age > 0 && Math.hypot(b.x - hole.x, b.y - hole.y) < 0.34 && Math.hypot(b.vx, b.vy) < 15) enter(b);
    for (const q of fl) {
      const tx = q.x + Math.cos(q.a) * FL * q.d, ty = q.y + Math.sin(q.a) * FL, dx = tx - q.x, dy = ty - q.y, u = clamp(((b.x - q.x) * dx + (b.y - q.y) * dy) / (FL * FL), 0, 1), cx = q.x + dx * u, cy = q.y + dy * u, nx = b.x - cx, ny = b.y - cy, d = Math.hypot(nx, ny), lim = R + lerp(0.24, 0.14, u);
      if (d < lim && d > 0) {
        const X = nx / d, Y = ny / d, w = q.v * q.d, sx = -(cy - q.y) * w, sy = (cx - q.x) * w, vn = (b.vx - sx) * X + (b.vy - sy) * Y;
        b.x += X * (lim - d);
        b.y += Y * (lim - d);
        if (vn < 0) {
          const k = Math.abs(q.v) > 2 ? 0.5 : 0.28;
          b.vx -= (1 + k) * vn * X;
          b.vy -= (1 + k) * vn * Y;
        }
      }
    }
    // Never let a ball fall asleep on the table.
    b.stuck = Math.hypot(b.vx, b.vy) < 0.7 && !b.lane && b.y < 6 ? b.stuck + dt : 0;
    if (b.stuck > 1.6) {
      b.vx += rand(-5, 5);
      b.vy -= 5;
      b.stuck = 0;
    }
  }
  function frame() {
    const tall = h.h > h.w;
    v.fit([[-5.8, 0, 9.9], [5.8, 0, 9.9], [-5.8, 0.9, -9.9], [5.8, 0.9, -9.9]], tall ? [0, 1, 0.42] : [0, 1, 0.5], { top: 54, bottom: 6, side: 4 });
  }
  return {
    reset() {
      if (shown !== h.skin) {
        shown = h.skin;
        flipG.forEach((m) => S.remove(m));
        const [a, b] = SKINS[h.skin] ?? SKINS.nova;
        flipG = fl.map((q) => {
          const s = new THREE.Shape();
          s.absarc(0, 0, 0.25, Math.PI / 2, (Math.PI * 3) / 2, false);
          s.absarc(FL, 0, 0.14, -Math.PI / 2, Math.PI / 2, false);
          const m = mesh(bake([paint(new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, 0.1, 0), a), cyl(0.13, 0.13, 0.1, 18, b, [0, 0.52, 0]), soft(1.1, 0.06, 0.1, 0.03, b, [0.85, 0.51, 0])]), mat.gloss);
          m.position.set(q.x, 0, q.y);
          S.add(m);
          return m;
        });
      }
      balls = [];
      lives = 3;
      score = done = tries = flashes = noteT = 0;
      mult = 1;
      ready = multi = false;
      targets.forEach((q) => (q.lit = false));
      lanes.forEach((q) => (q.lit = q.on = false));
      slings = [0, 0];
      trail = [];
      h.score(0);
      frame();
      newBall();
    },
    revive() {
      lives = 1;
      balls = [];
      done = 0;
      newBall();
    },
    update(dt) {
      const i = h.input;
      t += dt;
      noteT -= dt;
      flashes = Math.max(0, flashes - dt);
      if (done > 0) {
        done += dt;
        if (done > 1.1) h.over(`${score.toLocaleString("en")} points`);
        return;
      }
      const waiting = balls.some((b) => b.lane && b.y > 7.6);
      let L = i.held("ArrowLeft", "KeyA", "KeyZ"), Q = i.held("ArrowRight", "KeyD", "KeyM", "Slash");
      if (i.touch) i.fingers.forEach((p) => (p.x < h.w / 2 ? (L = true) : (Q = true)));
      else if (i.down) {
        if (i.x < h.w / 2) L = true;
        else Q = true;
      }
      if (h.auto) {
        L = Q = false;
        for (const b of balls) {
          if (b.lane || b.held > 0) continue;
          const o = b.x - MID;
          // Flip as the ball meets the outer half of a flipper.
          if (b.vy > -1 && b.y > 6.5 && b.y < 8.3 && Math.abs(o) < 1.7 && Math.abs(o) > 0.12) {
            if (o < 0) L = true;
            else Q = true;
          }
        }
        aimT += dt;
        if (aimT < 0.11) L = Q = false;
        if (aimT > 0.3) aimT = 0;
      }
      // Launch: hold to pull the plunger back, let go to fire.
      const press = i.held("Space", "ArrowDown", "KeyS", "Enter") || (waiting && (i.down || (i.touch && i.fingers.size > 0)));
      if (waiting) {
        if (h.auto) {
          hold += dt;
          power = clamp(hold * 1.2, 0, 1);
          if (hold > 0.8 + (tries % 3) * 0.05) {
            fire(rand(0.6, 1));
            hold = 0;
            tries++;
          }
        } else if (press) {
          pull = true;
          power = clamp(power + dt * 1.1, 0, 1);
        } else if (pull) {
          fire(Math.max(0.25, power));
          pull = false;
        }
      } else {
        power *= 1 - ease(20, dt);
        pull = false;
      }
      fl.forEach((q, k) => {
        const on = k ? Q : L;
        if (on && !q.on) {
          h.sound.noise(0.05, { f: 900, vol: 0.22 });
          // Flipping also moves the lit lanes along, as on a real table.
          const o = lanes.map((z) => z.lit);
          lanes.forEach((z, n) => (z.lit = o[(n + (k ? 2 : 1)) % 3]));
        }
        q.on = on;
      });
      const n = 8, s = dt / n;
      for (let k = 0; k < n; k++) {
        for (const q of fl) {
          const goal = q.on ? UP : REST, d = goal - q.a, sp = q.on ? 19 : 11, stepA = clamp(d, -sp * s, sp * s);
          q.a += stepA;
          q.v = stepA / s;
        }
        balls.forEach((b) => tick(b, s));
        for (let a = 0; a < balls.length; a++) for (let b = a + 1; b < balls.length; b++) {
          const p = balls[a], q = balls[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
          if (d > 0 && d < R * 2 && p.held <= 0 && q.held <= 0) {
            const X = dx / d, Y = dy / d, r = (q.vx - p.vx) * X + (q.vy - p.vy) * Y, o = (R * 2 - d) / 2;
            p.x -= X * o;
            p.y -= Y * o;
            q.x += X * o;
            q.y += Y * o;
            if (r < 0) {
              p.vx += r * X;
              p.vy += r * Y;
              q.vx -= r * X;
              q.vy -= r * Y;
            }
          }
        }
      }
      if (!waiting) save = Math.max(0, save - dt);
      const before = balls.length;
      balls = balls.filter((b) => b.y < 9.7);
      if (balls.length < before) {
        if (save > 0) {
          if (!balls.length || multi) {
            say("Ball saved!");
            const keep = save;
            newBall();
            save = keep * 0.5;
            if (multi) {
              // Extra balls during multiball come straight back.
              const b = balls[balls.length - 1];
              b.vy = -21;
            }
          }
        } else if (!balls.length) {
          lives--;
          multi = false;
          st.shake = 0.2;
          h.sound.tone(300, 0.6, { type: "sawtooth", vol: 0.1, to: 70 });
          if (lives <= 0) {
            done = 0.01;
            return;
          }
          mult = Math.max(1, mult - 1);
          say(lives === 1 ? "Last ball" : `${lives} balls left`);
          newBall();
        } else if (balls.length === 1) multi = false;
      }
      h.stat(`${lives} ball${lives === 1 ? "" : "s"}${mult > 1 ? ` · x${mult}` : ""}`);
      // Looks.
      const b0 = balls.find((b) => !b.lane) ?? balls[0];
      if (b0) trail.unshift(new THREE.Vector3(b0.x, R, b0.y));
      trail.length = Math.min(trail.length, 12);
      bumpers.forEach((q, k) => {
        q.hit = Math.max(0, q.hit - dt * 4);
        caps[k].m.emissiveIntensity = 0.35 + q.hit * 2.4 + flashes * (Math.sin(t * 20 + k * 2) > 0 ? 1 : 0);
        caps[k].o.scale.setScalar(1 + q.hit * 0.1);
        (caps[k].ring.material as THREE.MeshBasicMaterial).color.set("#ffffff").multiplyScalar(0.9 + q.hit * 1.6);
      });
      slings.forEach((q, k) => {
        slings[k] = Math.max(0, q - dt * 5);
        slingM[k].position.x = (k ? -1 : 1) * slings[k] * 0.1;
        slingM[k].position.y = slings[k] * 0.06;
      });
      targets.forEach((q, k) => {
        q.hit = Math.max(0, q.hit - dt * 5);
        tgt[k].m.emissiveIntensity = (q.lit ? 1.3 : 0) + q.hit;
        tgt[k].o.position.x = q.x + q.side * q.hit * 0.08;
      });
      lanes.forEach((q, k) => lampM[k].color.set(q.lit ? "#8dffef" : "#4a3f9a").multiplyScalar(q.lit ? 1.7 : 1));
      (cupR.material as THREE.MeshBasicMaterial).color.set(ready ? "#ffe14a" : "#8dffef").multiplyScalar(ready ? 1.4 + Math.sin(t * 12) * 0.9 : 1);
    },
    draw(dt) {
      fl.forEach((q, k) => flipG[k] && (flipG[k].rotation.y = q.d > 0 ? -q.a : Math.PI + q.a));
      ballMs.forEach((m, k) => {
        const b = balls[k];
        m.visible = !!b && !(b.held > 0.25);
        if (b) m.position.set(b.x, b.held > 0 ? 0 : R, b.y + (b.lane && b.y > 8 ? power * 0.55 : 0));
      });
      plunger.position.set(4.58, 0, 8.72 + power * 0.55);
      trail.forEach((p, k) => trailM.setMatrixAt(k, m4.makeScale(1 - k / 13, 1 - k / 13, 1 - k / 13).setPosition(p)));
      trailM.count = trail.length;
      trailM.instanceMatrix.needsUpdate = true;
      worlds.forEach((m, k) => (m.rotation.y = t * (0.12 + k * 0.05)));
      st.follow(0, 0, 0);
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g, tall = o.h > o.w;
        if (!tall) {
          // Side panel on wide screens: balls, bonus, lamps.
          const e = v.at(-5.8, 0.9, 0).x, w = Math.min(190, e - 16);
          if (w > 90) {
            rr(g, 10, o.h / 2 - 92, w, 184, 16);
            g.fillStyle = INK;
            g.fill();
            const x = 10 + w / 2, y = o.h / 2 - 92;
            label(g, "Balls", x, y + 20, 14, "#b9b2d8", "");
            for (let k = 0; k < 3; k++) {
              g.fillStyle = k < lives ? "#eef2ff" : "rgba(255,255,255,.18)";
              g.beginPath();
              g.arc(x + (k - 1) * 24, y + 42, 8, 0, TAU);
              g.fill();
            }
            label(g, "Bonus", x, y + 72, 14, "#b9b2d8", "");
            label(g, `x${mult}`, x, y + 96, 27, "#ffe14a", "");
            label(g, ready ? "Shoot the hole!" : "Multiball", x, y + 128, 14, ready ? "#ffe14a" : "#b9b2d8", "");
            const n = targets.filter((q) => q.lit).length;
            for (let k = 0; k < 6; k++) {
              rr(g, x - 51 + k * 17.5, y + 144, 14, 20, 4);
              g.fillStyle = k < n ? "#ffe14a" : "rgba(255,255,255,.18)";
              g.fill();
            }
          }
        }
        if (noteT > 0 && !h.auto) {
          const p = v.at(MID, 0, -0.5);
          g.globalAlpha = clamp(noteT * 3, 0, 1);
          label(g, note, p.x, p.y, Math.min(46, o.w / 10) * (1 + Math.max(0, noteT - 1.15) * 1.6), "#ffe14a");
          g.globalAlpha = 1;
        }
        if (balls.some((b) => b.lane && b.y > 7.6) && !h.auto && !pull) {
          const p = v.at(MID, 0, 3);
          label(g, h.input.touch ? "Hold and let go to launch" : "Hold Space, let go to launch", p.x, p.y, Math.min(20, o.w / 19), "#ffffff");
        }
      });
    },
    poster() {
      balls = [{ x: MID + 0.62, y: -3.15, vx: 0, vy: 0, lane: false, held: 0, stuck: 0, age: 9 }];
      trail = Array.from({ length: 10 }, (_, k) => new THREE.Vector3(MID + 0.62 + k * 0.15, R, -3.15 + k * 0.2));
      bumpers[2].hit = 1;
      caps[2].m.emissiveIntensity = 2;
      fl[0].a = UP;
      st.bits.burst(MID + 0.35, 0.8, -2.7, ["#ffb52e", "#ffffff", "#ffe14a"], 18, 3, 0.13, 0.7, 0);
      st.bits.update(0.16);
      st.cam.clearViewOffset();
      st.cam.fov = 40;
      st.cam.position.set(MID + 0.9, 6.4, 3.3);
      st.cam.lookAt(MID, 0.2, -2.9);
      st.cam.updateProjectionMatrix();
      const f = S.fog as THREE.Fog;
      f.near = 60;
      f.far = 120;
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      frame();
    },
    destroy: () => v.destroy(),
  };
}
