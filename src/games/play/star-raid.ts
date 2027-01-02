import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, rock, soft, slab } from "../kit/three";
import { Many, View } from "../kit/view";
import { Bits, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 140, root: 38, mood: "minor", chords: [0, 5, 2, 4], lead: [0, 3, -1, 4, 3, -1, 0, -1, 5, -1, 4, 3, -1, 2, 0, -1] };

// You sit at the near end (z = 0) and things arrive from far away (z = -30)
const FAR = -34;
type Gift = "power" | "shield" | "bomb" | "heal";
const GIFTS: Record<Gift, [string, string]> = { power: ["#ffc42e", "Power up!"], shield: ["#4fb8ff", "Shield!"], bomb: ["#ff5a4e", "Nova blast!"], heal: ["#3cff9a", "Hull fixed!"] };
/** hp, radius, points, how it moves, seconds between shots */
const KINDS = { dart: [1, 0.7, 10, 0, 0], wing: [3, 0.9, 25, 1, 3.2], orb: [5, 0.9, 40, 2, 2.6], hulk: [14, 1.5, 90, 3, 2], rock: [4, 1, 15, 4, 0] } as const;
type Kind = keyof typeof KINDS;
const SHIPS: Record<string, [string, string, string]> = { comet: ["#f2f5ff", "#ff5a36", "#4fd8ff"], viper: ["#3cc98a", "#14302a", "#d8ff5a"], nova: ["#8a5bff", "#ffd23f", "#ff8af0"], shadow: ["#2b2f45", "#ff3b5f", "#ff6a4a"] };
interface Foe { k: Kind | "boss"; x: number; z: number; hp: number; max: number; r: number; t: number; seed: number; cool: number; flash: number; row: number; tx: number; tz: number; spin: number; drop: boolean }
interface Shot { x: number; z: number; vx: number; vz: number; d: number; s: number; c: string }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#05051a", "#1a0f45"], fog: [70, 150], fov: 46, sun: { dir: [-6, 10, 8], area: 16, power: 2.6, color: "#fff0e0" }, ambient: { sky: "#b8c4ff", ground: "#5a2f8a", power: 1.3 }, bloom: 0.75, threshold: 1, clouds: 0 });
  const st = v.st, pops = new Bits();
  v.wash("#1a0f4a", "#05061c");
  const bright = (k = 2) => {
    const m = light("#ffffff");
    m.color.multiplyScalar(k);
    return m;
  };
  const star = new Many(st.scene, new THREE.SphereGeometry(0.06, 6, 5), bright(1.5), 260, false), r0 = seeded(8), sky = Array.from({ length: 260 }, () => ({ x: (r0() - 0.5) * 90, y: -6 - r0() * 24, z: r0() * 80, s: 0.6 + r0() * 2, v: 3 + r0() * 7, c: ["#ffffff", "#9fd0ff", "#ffd9a8", "#e0a8ff"][Math.floor(r0() * 4)] }));
  // Planets far below, slowly going by.
  const world = (r: number, c: string[], ring?: string) => {
    const g = new THREE.Group(), cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 128;
    const q = cv.getContext("2d")!;
    for (let y = 0; y < 128; y += 4) {
      q.fillStyle = c[Math.floor((Math.sin(y * 0.11) + Math.sin(y * 0.31) + 2) * 0.25 * c.length) % c.length];
      q.fillRect(0, y, 256, 5);
    }
    for (let i = 0; i < 40; i++) {
      q.globalAlpha = 0.25;
      q.fillStyle = c[i % c.length];
      q.beginPath();
      q.ellipse((i * 71) % 256, (i * 37) % 128, 8 + (i % 7) * 4, 2 + (i % 4), 0, 0, 7);
      q.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 40, 26), new THREE.MeshStandardMaterial({ map: t, roughness: 1, fog: false })));
    if (ring) {
      const m = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 2, 64), new THREE.MeshBasicMaterial({ color: ring, side: THREE.DoubleSide, transparent: true, opacity: 0.2, depthWrite: false, fog: false }));
      m.rotation.x = 1.9;
      g.add(m);
    }
    g.rotation.z = 0.4;
    st.scene.add(g);
    return g;
  };
  const planets = [world(8, ["#ff9a5a", "#ffc98a", "#d8683a", "#b04a2e"], "#ffd9a8"), world(6, ["#3aa0e8", "#7fd0ff", "#2a6ac0", "#4fc78a"]), world(10, ["#a05bff", "#d08aff", "#6a2fc0", "#ff8ad0"])], spots = [[-19, -26, -40], [20, -24, -75], [-4, -38, -115]];
  // Your ship
  const ship = new THREE.Group(), flame = mesh(bake([paint(new THREE.ConeGeometry(0.17, 1.1, 12), "#fff", [-0.32, 0, 1.2], [Math.PI / 2, 0, 0]), paint(new THREE.ConeGeometry(0.17, 1.1, 12), "#fff", [0.32, 0, 1.2], [Math.PI / 2, 0, 0])]), bright(2.6), false), dome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 26, 18), new THREE.MeshBasicMaterial({ color: "#4fb8ff", transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
  st.scene.add(ship);
  let skin = "", body: THREE.Mesh | null = null;
  function paintShip() {
    if (body) {
      ship.remove(body);
      body.geometry.dispose();
    }
    const [a, b, c] = SHIPS[h.skin] ?? SHIPS.comet, wing = (s: number) => slab([[0.15 * s, -0.15], [1.35 * s, 0.55], [1.35 * s, 0.85], [0.2 * s, 0.75]].map(([x, z]) => [x, -z] as [number, number]), 0.1, 0.03, a).rotateX(-Math.PI / 2);
    body = mesh(bake([paint(new THREE.SphereGeometry(0.34, 22, 16), a, [0, 0.02, 0.05], [0, 0, 0], [1, 0.72, 3.2]), paint(new THREE.SphereGeometry(0.2, 18, 12), c, [0, 0.2, -0.2], [0, 0, 0], [0.9, 0.75, 2]), wing(1), wing(-1), ...[-1, 1].flatMap((s) => [soft(0.14, 0.14, 0.95, 0.06, b, [s * 1.34, 0.03, 0.5]), cyl(0.045, 0.045, 0.5, 8, "#c8d0e8", [s * 1.34, 0.03, -0.15], [Math.PI / 2, 0, 0]), cyl(0.15, 0.19, 0.42, 14, "#4a5070", [s * 0.32, 0, 0.72], [Math.PI / 2, 0, 0]), box(0.05, 0.42, 0.4, b, [s * 0.42, 0.24, 0.62], [0, 0, -s * 0.35]), box(0.34, 0.03, 0.14, b, [s * 0.75, 0.085, 0.42], [0, -s * 0.5, 0])])]), mat.gloss);
    ship.add(body);
  }
  ship.add(flame, dome);
  // Visitors: noses towards you (+z)
  const G = {
    dart: bake([paint(new THREE.ConeGeometry(0.42, 1.5, 4), "#ff4f6e", [0, 0, 0.1], [Math.PI / 2, Math.PI / 4, 0], [1, 1, 0.5]), box(1.5, 0.08, 0.4, "#8a1f4a", [0, 0, -0.4]), ball(0.16, "#ffe27a", [0, 0.16, 0.15])]),
    wing: bake([ball(0.45, "#3a2f8a", [0, 0, 0], [1, 0.6, 1.5]), ball(0.22, "#5affd0", [0, 0.2, 0.3]), ...[-1, 1].flatMap((s) => [soft(0.9, 0.1, 0.55, 0.04, "#6a4be0", [s * 0.75, 0, -0.15], [0, s * 0.45, s * 0.25]), soft(0.13, 0.16, 1.2, 0.05, "#5affd0", [s * 1.2, 0.12, 0.15])])]),
    orb: bake([ball(0.72, "#2f8a6a", [0, 0, 0], [1, 0.75, 1], 24), paint(new THREE.TorusGeometry(0.86, 0.13, 10, 34), "#c9ffd8", [0, 0, 0], [Math.PI / 2, 0, 0]), ball(0.34, "#ff5a4e", [0, 0.42, 0.1]), ...[0, 1, 2, 3].map((i) => ball(0.14, "#ffe27a", [Math.cos(i * 1.57) * 0.86, 0.12, Math.sin(i * 1.57) * 0.86]))]),
    hulk: bake([soft(2, 0.6, 1.7, 0.2, "#7a3a2a", [0, 0, 0]), soft(1.2, 0.5, 2.4, 0.2, "#b0532e", [0, 0.16, 0.1]), ball(0.35, "#ffc42e", [0, 0.45, 0.6]), ...[-1, 1].flatMap((s) => [cyl(0.16, 0.2, 1.1, 12, "#3a3446", [s * 0.85, 0, 1], [Math.PI / 2, 0, 0]), soft(0.5, 0.8, 1, 0.14, "#5a2a22", [s * 1.1, 0.1, -0.3])])]),
    rock: bake([rock(0.9, "#7a6f92", [0, 0, 0], [1, 0.4, 0], [1, 0.9, 1.15]), rock(0.5, "#8f84a8", [0.5, 0.2, 0.3], [0, 1, 1])]),
  };
  const packs = Object.fromEntries((Object.keys(G) as Kind[]).map((k) => [k, new Many(st.scene, G[k], mat.gloss, 40)])) as Record<Kind, Many>;
  const boss = new THREE.Group(), bossM = mesh(bake([soft(5, 1, 3, 0.4, "#4a1f6a", [0, 0, 0]), soft(2.6, 1.1, 4.6, 0.45, "#7a2f9a", [0, 0.3, 0.2]), ball(0.85, "#ff3b6a", [0, 0.85, 1]), ball(0.4, "#fff0b0", [0, 1.45, 1.25]), ...[-1, 1].flatMap((s) => [soft(1.4, 0.7, 3.4, 0.25, "#351550", [s * 3, 0, 0.5]), cyl(0.3, 0.38, 2, 14, "#c9a8ff", [s * 3, 0, 2.3], [Math.PI / 2, 0, 0]), cyl(0.22, 0.28, 1.6, 12, "#c9a8ff", [s * 1.5, 0.1, 2.6], [Math.PI / 2, 0, 0]), box(0.2, 1.6, 1.6, "#ff5fc0", [s * 3.6, 0.7, -0.6], [0, 0, -s * 0.5]), ball(0.28, "#ffe27a", [s * 2.1, 0.55, 0.4])])]), mat.gloss);
  boss.add(bossM);
  st.scene.add(boss);
  const mine = new Many(st.scene, new THREE.CapsuleGeometry(0.1, 0.7, 4, 8).rotateX(Math.PI / 2), bright(2.4), 160, false), theirs = new Many(st.scene, new THREE.SphereGeometry(0.24, 12, 9), bright(2.2), 260, false), gifts = new Many(st.scene, bake([soft(0.75, 0.75, 0.75, 0.2, "#ffffff"), box(0.79, 0.2, 0.79, "#e8ecff")]), mat.gloss, 12), rings = new Many(st.scene, new THREE.RingGeometry(0.86, 1, 46).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), 24, false);
  let W = 9, x = 0, z = -3, vx = 0, hp = 4, power = 1, powerT = 0, shield = 0, safe = 0, foes: Foe[] = [], shots: Shot[] = [], bad: Shot[] = [], drops: { k: Gift; x: number; z: number; t: number }[] = [], pulse: { x: number; z: number; r: number; max: number; c: string }[] = [], t = 0, cool = 0, wave = 0, waveT = 0, queue: { at: number; f: () => void }[] = [], score = 0, mult = 1, chain = 0, chainT = 0, dead = 0, grab: { px: number; pz: number; x: number; z: number } | null = null, pitch = 0, big: Foe | null = null, warn = 0, title = "", titleT = 0, aim = 0, aimT = 0;
  const foe = (k: Kind | "boss", fx: number, fz: number, o: Partial<Foe> = {}): Foe => {
    const d = k === "boss" ? [110 + wave * 16, 3.1] : KINDS[k], f: Foe = { k, x: fx, z: fz, hp: Math.ceil(d[0] * (1 + Math.max(0, wave - 4) * 0.08)), max: 1, r: d[1], t: 0, seed: rand(0, 9), cool: rand(0.8, 2.4), flash: 0, row: 0, tx: fx, tz: fz, spin: rand(-2, 2), drop: false, ...o };
    f.max = f.hp;
    foes.push(f);
    return f;
  };
  function next() {
    wave++;
    waveT = 0;
    queue = [];
    big = null;
    title = wave % 5 === 0 ? "Warning" : `Wave ${wave}`;
    titleT = 1.7;
    const add = (at: number, f: () => void) => queue.push({ at, f }), n = Math.min(12, 5 + Math.floor(wave * 0.7));
    if (wave % 5 === 0) {
      warn = 2;
      h.sound.tone(180, 1.4, { type: "sawtooth", vol: 0.14, to: 320 });
      add(1.6, () => (big = foe("boss", 0, FAR - 4, { tz: -19, drop: true })));
      return;
    }
    const kind = wave % 4, luck = Math.floor(Math.random() * n);
    if (kind === 1) for (let i = 0; i < n; i++) add(1 + i * 0.26, () => foe("dart", Math.sin(i * 0.75) * W * 0.8, FAR, { row: i, drop: i === luck }));
    if (kind === 2) for (let i = 0; i < n; i++) add(1 + (i % 6) * 0.1 + Math.floor(i / 6) * 1.5, () => foe("wing", ((i % 6) - 2.5) * (W * 0.34), FAR, { tx: ((i % 6) - 2.5) * W * 0.3, tz: -18 - Math.floor(i / 6) * 4, drop: i === luck }));
    if (kind === 3) {
      for (let i = 0; i < n + 3; i++) add(0.8 + i * 0.35, () => foe("rock", rand(-W, W), FAR, { drop: i === luck, r: rand(0.75, 1.25) }));
      for (let i = 0; i < 3 + wave / 4; i++) add(2 + i * 1.1, () => foe("orb", (i % 2 ? 1 : -1) * W * 0.55, FAR, { tx: (i % 2 ? 1 : -1) * rand(0.2, 0.7) * W, tz: -rand(15, 22) }));
    }
    if (kind === 0) {
      for (let i = 0; i < 1 + Math.floor(wave / 6); i++) add(1 + i * 2.5, () => foe("hulk", 0, FAR, { tx: i % 2 ? W * 0.5 : -W * 0.3 * (i ? 1 : 0), tz: -20, drop: true }));
      for (let i = 0; i < n; i++) add(2.2 + i * 0.5, () => foe(i % 3 ? "dart" : "wing", (i % 2 ? 1 : -1) * W * rand(0.3, 0.95), FAR, { tx: (i % 2 ? 1 : -1) * W * 0.7, tz: -14 - (i % 3) * 3 }));
    }
  }
  const shoot = (a: number, off: number, d = 1) => shots.push({ x: x + off, z: z - 1, vx: Math.sin(a) * 34, vz: -Math.cos(a) * 34, d, s: d > 1 ? 1.5 : 1, c: SHIPS[h.skin]?.[2] ?? "#4fd8ff" });
  const spit = (f: Foe, a: number, sp: number, c: string, s = 1) => bad.push({ x: f.x, z: f.z + f.r * 0.6, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, d: 1, s, c });
  const blast = (bx: number, bz: number, n: number, c: string[], r: number) => {
    st.bits.burst(bx, 0.2, bz, ["#ffffff", "#ffd23f", ...c], n, 5 + n * 0.12, 0.3, 0.9, 1);
    pulse.push({ x: bx, z: bz, r: 0.3, max: r, c: c[0] });
  };
  function kill(f: Foe) {
    f.hp = -99;
    const p = f.k === "boss" ? 1500 : KINDS[f.k][2];
    chain++;
    chainT = 2.2;
    mult = Math.min(8, 1 + Math.floor(chain / 8));
    score += p * mult;
    h.score(score);
    blast(f.x, f.z, f.k === "boss" ? 120 : 12 + f.r * 14, f.k === "rock" ? ["#8f84a8", "#c9c0e0"] : ["#ff6a2e", "#ff5fc0"], f.r * 2.6);
    const at = v.at(f.x, 1, f.z);
    if (p >= 25) pops.text(at.x, at.y, `+${p * mult}`, "#ffe27a", p > 80 ? 24 : 17);
    h.sound.noise(0.25, { f: 420, vol: f.k === "dart" ? 0.16 : 0.34 });
    if (f.r > 1.2) {
      h.sound.boom();
      st.shake = f.k === "boss" ? 0.6 : 0.22;
    }
    if (f.drop || Math.random() < 0.03) drops.push({ k: f.k === "boss" ? "heal" : power < 3 && Math.random() < 0.55 ? "power" : pick(["power", "shield", "bomb", hp < 3 ? "heal" : "shield"] as Gift[]), x: f.x, z: f.z, t: 0 });
    if (f.k === "boss") {
      bad = [];
      h.coin(10);
      big = null;
      h.sound.winner();
      for (const o of foes) if (o !== f && o.hp > 0) o.hp = 0.1;
    } else if (f.k === "hulk") h.coin(2);
  }
  function hurt() {
    if (safe > 0 || dead) return;
    if (shield > 0) {
      shield = 0;
      safe = 1;
      blast(x, z, 20, ["#4fb8ff"], 3);
      h.sound.tone(600, 0.2, { type: "sine", vol: 0.3, to: 200 });
      return;
    }
    hp--;
    safe = 2;
    power = Math.max(1, power - 1);
    chain = 0;
    mult = 1;
    st.shake = 0.4;
    blast(x, z, 24, ["#ff5a4e"], 3);
    h.sound.boom();
    if (hp <= 0) {
      dead = 0.01;
      blast(x, z, 110, ["#ff6a2e", "#4fd8ff"], 6);
      h.sound.lose();
    }
  }
  return {
    reset() {
      if (skin !== h.skin) paintShip();
      skin = h.skin;
      x = vx = 0;
      z = -3;
      hp = 4;
      power = h.auto ? 3 : 1;
      shield = safe = score = chain = chainT = dead = t = cool = wave = powerT = warn = titleT = 0;
      mult = 1;
      foes = [];
      shots = [];
      bad = [];
      drops = [];
      pulse = [];
      grab = null;
      next();
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      pops.update(dt);
      waveT += dt;
      titleT -= dt;
      warn -= dt;
      safe -= dt;
      shield = Math.max(0, shield - dt);
      pulse.forEach((p) => (p.r += (p.max - p.r) * ease(6, dt) + dt * 0.4));
      pulse = pulse.filter((p) => p.r < p.max);
      for (const q of queue) if (waveT >= q.at) {
        q.at = 1e9;
        q.f();
      }
      const alive = queue.some((q) => q.at < 1e8) || foes.length > 0;
      if (!alive && waveT > 2 && !dead) next();
      if ((chainT -= dt) <= 0 && chain) {
        chain = 0;
        mult = 1;
      }
      if (dead) {
        if ((dead += dt) > 1.3) {
          dead = -1e9;
          h.over(`Shot down on wave ${wave}`);
        }
      } else {
        const i = h.input, px = x;
        if (h.auto) {
          // Slide to the emptiest lane near something worth shooting.
          if ((aimT -= dt) <= 0) {
            aimT = 0.1;
            let best = -1e9;
            for (let k = -9; k <= 9; k++) {
              const c = (k / 9) * W * 0.95, danger = bad.reduce((s, b) => {
                const q = (z - b.z) / (b.vz || 1);
                return s + (q > -0.05 && q < 1 && Math.abs(b.x + b.vx * q - c) < 1.1 ? 9 - q * 4 : 0);
              }, 0) + foes.reduce((s, f) => s + (f.z > -9 && Math.abs(f.x - c) < f.r + 1.3 ? 8 : 0), 0), want = Math.min(9, ...foes.filter((f) => f.z < z - 2).map((f) => Math.abs(f.x - c) * 0.6 + (f.z + 20 > 0 ? 0 : 1)), ...drops.map((d) => Math.abs(d.x - c) * 0.35)), s = -danger * 2 - want - Math.abs(c - x) * 0.14;
              if (s > best) {
                best = s;
                aim = c;
              }
            }
          }
          x += clamp(aim - x, -15 * dt, 15 * dt);
        } else {
          const ay = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0);
          if (i.axis || ay) {
            x += i.axis * 15 * dt;
            z += ay * 13 * dt;
          } else if (i.touch) {
            // Drag moves the ship by as much as the finger moved, so nothing is hidden under it.
            if (i.down) {
              const p = v.pick(i.x, i.y);
              if (!grab) grab = { px: p.x, pz: p.z, x, z };
              x += (grab.x + (p.x - grab.px) * 1.25 - x) * ease(26, dt);
              z += (grab.z + (p.z - grab.pz) * 1.1 - z) * ease(26, dt);
            } else grab = null;
          } else if (i.x > 0) {
            const p = v.pick(i.x, i.y);
            x += (p.x - x) * ease(16, dt);
            z += (p.z - z) * ease(16, dt);
          }
        }
        x = clamp(x, -W, W);
        z = clamp(z, -15, 0);
        vx += ((x - px) / Math.max(dt, 1e-4) - vx) * ease(10, dt);
        cool -= dt;
        if (cool <= 0) {
          cool = 0.13;
          if (power === 1) shoot(0, 0);
          else if (power === 2) [-0.5, 0.5].forEach((o) => shoot(0, o));
          else if (power === 3) [-1, 0, 1].forEach((o) => shoot(o * 0.1, o * 0.6));
          else if (power === 4) [-1.5, -0.5, 0.5, 1.5].forEach((o) => shoot(o * 0.07, o * 0.55));
          else [-2, -1, 0, 1, 2].forEach((o) => shoot(o * 0.09, o * 0.5, o ? 1 : 2));
          h.sound.tone(880, 0.05, { type: "square", vol: 0.018, to: 440 });
        }
      }
      for (const s of shots) {
        s.x += s.vx * dt;
        s.z += s.vz * dt;
        for (const f of foes) {
          if (f.hp <= 0 || f.z < FAR + 2) continue;
          const w = f.k === "boss" ? 3.4 : f.r + 0.15, d = f.k === "boss" ? 2.2 : f.r + 0.5;
          if (Math.abs(s.x - f.x) < w && Math.abs(s.z - f.z) < d) {
            f.hp -= s.d;
            f.flash = 1;
            s.z = -99;
            if (Math.random() < 0.5) st.bits.burst(s.x, 0.3, f.z + d * 0.6, ["#ffffff", s.c], 2, 3, 0.14, 0.3, 0);
            if (f.hp <= 0) kill(f);
            break;
          }
        }
      }
      shots = shots.filter((s) => s.z > FAR && Math.abs(s.x) < W + 8);
      for (const f of foes) {
        if (f.hp > -50 && f.hp <= 0) kill(f);
        f.t += dt;
        f.flash = Math.max(0, f.flash - dt * 8);
        const sp = 1 + Math.min(0.7, wave * 0.03);
        if (f.k === "dart") {
          f.z += 12 * sp * dt;
          f.x += Math.cos(f.t * 2 + f.row * 0.2) * 5 * dt + clamp(x - f.x, -1, 1) * 1.6 * dt;
        } else if (f.k === "rock") {
          f.z += 8 * sp * dt;
          f.x += Math.sin(f.seed * 5) * 1.5 * dt;
        } else if (f.k === "boss") {
          f.z += (f.tz - f.z) * ease(1.2, dt);
          f.x = Math.sin(f.t * 0.6) * W * 0.55;
          const rage = f.hp / f.max < 0.45;
          f.cool -= dt;
          if (f.cool <= 0 && f.t > 2) {
            f.row++;
            const m = f.row % 3;
            f.cool = (m === 1 ? 0.24 : 1.1) * (rage ? 0.72 : 1);
            if (m === 0) for (let k = -4; k <= 4; k++) spit(f, k * 0.19, 7.5, "#ff5fc0", 1.2);
            else if (m === 1) [-3, 3].forEach((o) => bad.push({ x: f.x + o, z: f.z + 3, vx: clamp((x - f.x - o) * 0.5, -4, 4), vz: 11, d: 1, s: 1.3, c: "#ffb02e" }));
            else for (let k = 0; k < (rage ? 20 : 14); k++) spit(f, (k / (rage ? 20 : 14)) * TAU + f.t, 5.5, "#8af0ff", 1);
            h.sound.tone(240, 0.14, { type: "sawtooth", vol: 0.1, to: 120 });
          }
        } else {
          const wait = f.k === "hulk" ? 15 : 8;
          if (f.t < wait) {
            f.z += (f.tz - f.z) * ease(1.5, dt);
            f.x += (f.tx + Math.sin(f.t * 1.1 + f.seed) * 2.2 - f.x) * ease(1.8, dt);
          } else f.z += (f.t - wait) * 14 * dt;
          f.cool -= dt * sp;
          if (f.cool <= 0 && f.z > FAR + 7 && f.z < z - 6) {
            f.cool = KINDS[f.k][4];
            const a = Math.atan2(x - f.x, z - f.z);
            if (f.k === "wing") spit(f, a, 9, "#5affd0");
            else if (f.k === "orb") for (let k = 0; k < 6; k++) spit(f, (k / 6) * TAU + f.t, 6, "#a8ff6a");
            else for (const k of [-0.24, 0, 0.24]) spit(f, a + k, 8.5, "#ffb02e", 1.35);
          }
        }
        f.x = clamp(f.x, -W - 1, W + 1);
        if (!dead && f.hp > 0 && Math.hypot(f.x - x, (f.z - z) * 0.9) < f.r + 0.55) {
          hurt();
          if (f.k !== "boss") {
            f.hp -= 8;
            if (f.hp <= 0) kill(f);
          }
        }
      }
      foes = foes.filter((f) => f.hp > 0 && f.z < 9);
      for (const b of bad) {
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (!dead && Math.hypot(b.x - x, b.z - z) < 0.42 + b.s * 0.12) {
          b.z = 99;
          hurt();
        }
      }
      bad = bad.filter((b) => b.z < 8 && b.z > FAR && Math.abs(b.x) < W + 9);
      for (const d of drops) {
        d.t += dt;
        const near = Math.hypot(d.x - x, d.z - z);
        d.z += (near < 4 ? 0 : 4.6) * dt;
        if (near < 4 && !dead) {
          d.x += (x - d.x) * ease(7, dt);
          d.z += (z - d.z) * ease(7, dt);
        }
        if (near < 1.2 && !dead) {
          d.z = 99;
          if (d.k === "power") power = Math.min(5, power + 1);
          if (d.k === "shield") shield = 14;
          if (d.k === "heal") hp = Math.min(4, hp + 1);
          if (d.k === "bomb") {
            bad = [];
            st.shake = 0.4;
            pulse.push({ x, z, r: 1, max: 26, c: "#ffb02e" }, { x, z, r: 0.5, max: 18, c: "#ffffff" });
            h.sound.boom();
            for (const f of foes) {
              f.hp -= 16;
              if (f.hp <= 0) kill(f);
            }
          }
          h.toast(GIFTS[d.k][1]);
          h.sound.coin(8);
          h.coin(1);
        }
      }
      drops = drops.filter((d) => d.z < 6);
      pitch += (clamp(-vx * 0.045, -0.75, 0.75) - pitch) * ease(12, dt);
      powerT += dt;
    },
    draw(dt) {
      star.start();
      for (const s of sky) star.put(s.x, s.y, ((s.z + t * s.v) % 80) - 65, 0, s.s, s.s, s.s * 2.6, s.c);
      star.done();
      planets.forEach((p, i) => {
        const [a, b, c] = spots[i];
        p.position.set(a, b, ((c + t * 1.5 + 130) % 150) - 130);
        p.rotation.y = t * 0.05;
      });
      ship.visible = !dead && (safe <= 0 || Math.sin(t * 34) > -0.3);
      ship.position.set(x, Math.sin(t * 3) * 0.06, z);
      ship.rotation.set(0, pitch * 0.25, pitch);
      flame.scale.set(1, 1, 0.8 + Math.sin(t * 50) * 0.22);
      dome.visible = shield > 0;
      dome.scale.setScalar(1 + Math.sin(t * 6) * 0.03);
      (Object.keys(packs) as Kind[]).forEach((k) => packs[k].start());
      boss.visible = false;
      for (const f of foes) {
        const c = f.flash > 0.4 ? "#ffffff" : undefined, s = (1 + f.flash * 0.12) * (f.k === "rock" ? f.r : 1);
        if (f.k === "boss") {
          boss.visible = true;
          boss.position.set(f.x, 0, f.z);
          boss.rotation.z = Math.cos(f.t * 0.6) * -0.16;
          boss.scale.setScalar(1 + f.flash * 0.025);
        } else packs[f.k].put(f.x, 0, f.z, f.k === "orb" ? f.t * 2 : f.k === "rock" ? f.t * f.spin : 0, s, s, s, c ?? "#ffffff", f.k === "rock" ? f.t * f.spin * 0.7 : 0, f.k === "dart" ? Math.cos(f.t * 2 + f.row * 0.2) * -0.5 : f.k === "wing" ? Math.sin(f.t * 1.1 + f.seed) * 0.35 : 0);
      }
      (Object.keys(packs) as Kind[]).forEach((k) => packs[k].done());
      mine.start();
      for (const s of shots) mine.put(s.x, 0, s.z, Math.atan2(-s.vx, -s.vz), s.s, s.s, s.s, s.c);
      mine.done();
      theirs.start();
      for (const b of bad) {
        theirs.put(b.x, 0, b.z, 0, b.s * (1 + Math.sin(t * 20) * 0.12), b.s, b.s, b.c);
        theirs.put(b.x, 0.1, b.z, 0, b.s * 0.5, b.s * 0.5, b.s * 0.5, "#ffffff");
      }
      theirs.done();
      gifts.start();
      for (const d of drops) gifts.put(d.x, 0.2, d.z, d.t * 2.4, 1 + Math.sin(d.t * 5) * 0.08, undefined, undefined, GIFTS[d.k][0], 0.4);
      gifts.done();
      rings.start();
      for (const p of pulse) rings.put(p.x, 0.1, p.z, 0, p.r, 1, p.r, p.c);
      rings.done();
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const g = v.ov.g, y = h.h - 34;
        pops.draw(g);
        rr(g, 12, y, 128, 24, 12);
        g.fillStyle = INK;
        g.fill();
        for (let k = 0; k < 4; k++) {
          rr(g, 18 + k * 29, y + 6, 26, 12, 5);
          g.fillStyle = k < hp ? (hp === 1 ? "#ff5a4e" : "#3cff9a") : "rgba(255,255,255,.14)";
          g.fill();
        }
        rr(g, 148, y, 92, 24, 12);
        g.fillStyle = INK;
        g.fill();
        for (let k = 0; k < 5; k++) {
          g.fillStyle = k < power ? "#ffc42e" : "rgba(255,255,255,.14)";
          g.fillRect(158 + k * 15, y + 16 - k * 1.6, 11, 3 + k * 1.6);
        }
        if (mult > 1) label(g, `x${mult}`, h.w / 2, 78, 30, "#ffd23f");
        if (big) {
          const w = Math.min(420, h.w - 60), q = clamp(big.hp / big.max, 0, 1);
          rr(g, h.w / 2 - w / 2, 100, w, 16, 8);
          g.fillStyle = INK;
          g.fill();
          rr(g, h.w / 2 - w / 2 + 3, 103, Math.max(8, (w - 6) * q), 10, 5);
          g.fillStyle = "#ff3b6a";
          g.fill();
        }
        if (titleT > 0) {
          g.globalAlpha = Math.min(1, titleT * 2) * (warn > 0 ? 0.6 + Math.sin(t * 16) * 0.4 : 1);
          label(g, title, h.w / 2, h.h * 0.36, 54, warn > 0 ? "#ff5a4e" : "#ffffff");
          g.globalAlpha = 1;
        }
      });
    },
    poster() {
      wave = 5;
      x = 1.2;
      z = -3.2;
      pitch = -0.45;
      queue = [];
      foes = [];
      t = 16;
      power = 3;
      foe("wing", -5.4, -12);
      foe("wing", 5.8, -11);
      foe("orb", -3.2, -8.5);
      foe("dart", 4.4, -6.5);
      big = foe("boss", 0, -16.5, { t: 0.6 });
      foes.forEach((f) => (f.flash = 0));
      shots = [0, 1, 2, 3, 4].flatMap((k) => [-1, 0, 1].map((o) => ({ x: x + o * (0.6 + k * 0.24), z: -5 - k * 2.3, vx: o * 3, vz: -34, d: 1, s: 1.3, c: "#4fd8ff" })));
      bad = Array.from({ length: 9 }, (_, k) => ({ x: (k - 4) * 1.5, z: -11 + Math.abs(k - 4) * -0.5, vx: 0, vz: 1, d: 1, s: 1.3, c: "#ff5fc0" }));
      st.bits.burst(-3.2, 0.3, -8.5, ["#ffffff", "#ffd23f", "#ff6a2e"], 30, 5, 0.34, 2, 0);
      st.bits.update(0.12);
      v.fit([[-5.5, 0, -1.6], [5.5, 0, -1.6], [-4.5, 0, -18], [4.5, 0, -18]], [0, 0.8, 1], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const tall = hh > w;
      W = tall ? 6.4 : 10;
      v.fit([[-W - 1, 0, 1.6], [W + 1, 0, 1.6], [-W - 1, 0, -24], [W + 1, 0, -24]], tall ? [0, 1.75, 1] : [0, 1.25, 1], { top: tall ? 110 : 50, bottom: tall ? 60 : 24, side: 4 });
    },
    destroy() {
      v.destroy();
    },
  };
}
