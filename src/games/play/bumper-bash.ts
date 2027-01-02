import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, soft } from "../kit/three";
import { Many, View } from "../kit/view";
import { disc, label, rr, shade } from "../kit/two";
import { INK, Pad, meter } from "../kit/hud";
import { COL, NAME, Seat } from "../kit/duo";
import { TAU, clamp, ease, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 138, root: 41, mood: "major", chords: [0, 3, 4, 3], lead: [0, -1, 2, 2, 4, -1, 2, -1, 5, -1, 4, 2, 0, -1, 1, 2] };

// Rings of tiles fall away one after another; the middle stays.
const RINGS = 5, R0 = 10.4, CR = 0.78;
const KINDS = ["boost", "giant", "spring"] as const;
type Gift = (typeof KINDS)[number];
const GIFT: Record<Gift, [string, string]> = { boost: ["#ffc42e", "Full boost!"], giant: ["#ff4a8a", "Giant!"], spring: ["#3cc98a", "Jump away!"] };
const MINE: Record<string, [string, string]> = { tomato: ["#ff4a3e", "#ffd23f"], ocean: ["#2f8bff", "#dff2ff"], lime: ["#6fc83a", "#2b4a1a"], bumble: ["#ffb81c", "#2b2440"] };
const HUES = ["#8a5bff", "#16b8c8", "#ff8ab8", "#3cb64a", "#ff8a2e", "#c04a8a", "#5a6ae8"], NAMES = ["Dodge", "Bonk", "Crash", "Sparky", "Dizzy", "Wham", "Thud", "Rusty", "Zoom"];
interface Car { x: number; z: number; y: number; vx: number; vz: number; vy: number; a: number; c: string; name: string; g: THREE.Group; wheel: number; juice: number; dash: number; big: number; out: boolean; by: Car | null; byT: number; bot: number; think: number; tx: number; tz: number; hit: number; kos: number; spin: number; air: boolean; face: number }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#5a3fd0", "#ff9ac8"], fog: [60, 130], fov: 36, sun: { dir: [-6, 15, 6], area: 15, power: 2.1, color: "#fff0e0" }, ambient: { sky: "#f0e6ff", ground: "#8a5a9a", power: 1.15 }, bloom: 0.32, threshold: 1.1, clouds: 0 });
  const st = v.st, pad = new Pad(), seats: [Seat, Seat] = [new Seat(0), new Seat(1)];
  v.wash("#6a4be0", "#ff8fb8");
  const rings: THREE.Group[] = [], glowLine = (c: string, k: number) => {
    const m = light(c);
    m.color.multiplyScalar(k);
    return m;
  };
  const rad = (i: number) => R0 * ((i + 1.6) / (RINGS + 0.6));
  for (let i = 0; i < RINGS; i++) {
    const a = i ? rad(i - 1) : 0, b = rad(i), g = new THREE.Group(), s = new THREE.Shape();
    s.absarc(0, 0, b - 0.03, 0, TAU, false);
    if (a) {
      const q = new THREE.Path();
      q.absarc(0, 0, a + 0.03, 0, TAU, true);
      s.holes.push(q);
    }
    const geo = paint(new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 64 }), i % 2 ? "#ffffff" : "#ffd76a", [0, 0, 0], [Math.PI / 2, 0, 0]), parts: THREE.BufferGeometry[] = [geo];
    g.add(mesh(bake(parts), mat.solid, true, true));
    const deco: THREE.BufferGeometry[] = [];
    if (i) for (let k = 0; k < 6 + i * 4; k++) {
      const w = (k / (6 + i * 4)) * TAU;
      deco.push(cyl(0.22, 0.22, 0.03, 18, i % 2 ? "#ff8ac0" : "#ffffff", [Math.cos(w) * ((a + b) / 2), 0.06, Math.sin(w) * ((a + b) / 2)]));
    } else deco.push(cyl(1.3, 1.3, 0.03, 40, "#ff6aa8", [0, 0.06, 0]), cyl(1, 1, 0.035, 40, "#ffffff", [0, 0.065, 0]), cyl(0.68, 0.68, 0.04, 40, "#ff6aa8", [0, 0.07, 0]), cyl(0.36, 0.36, 0.045, 30, "#ffffff", [0, 0.075, 0]));
    g.add(mesh(bake(deco), mat.solid, false, true));
    const rim = mesh(new THREE.TorusGeometry(b - 0.05, 0.05, 6, 90).rotateX(Math.PI / 2), glowLine(["#ffe27a", "#ff7ab8", "#7fe0ff"][i % 3], 1.3), false);
    rim.position.y = 0.05;
    g.add(rim);
    st.scene.add(g);
    rings.push(g);
  }
  const drum = mesh(bake([cyl(2.4, 1.2, 7, 30, "#ff7ab8", [0, -4.4, 0]), ...Array.from({ length: 12 }, (_, i) => box(0.25, 6.6, 0.12, "#ffffff", [Math.cos((i / 12) * TAU) * 1.84, -4.3, Math.sin((i / 12) * TAU) * 1.84], [0, -(i / 12) * TAU + Math.PI / 2, 0]))]), mat.solid, false);
  st.scene.add(drum);
  // Balloons and sweets hang in the air all round.
  const air: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, r = 15 + (i % 7) * 4, y = -11 + ((i * 37) % 13), x = Math.cos(a) * r, z = Math.sin(a) * r - 4, c = ["#ff6aa8", "#ffd23f", "#6fd0ff", "#a07bff", "#7fe08a"][i % 5];
    if (i % 3) air.push(ball(1, c, [x, y, z], [1, 1.18, 1], 20), paint(new THREE.ConeGeometry(0.18, 0.24, 8), c, [x, y - 1.2, z]), cyl(0.02, 0.02, 2.4, 4, "#ffffff", [x, y - 2.5, z]));
    else for (let k = 0; k < 4; k++) air.push(ball(1 + (k % 2) * 0.5, "#fff2fa", [x + (k - 1.5) * 1.3, y + (k % 2) * 0.4, z], [1, 0.72, 1], 16));
  }
  st.scene.add(mesh(bake(air), mat.solid, false));
  const boxes = new Many(st.scene, bake([soft(0.9, 0.9, 0.9, 0.2, "#ffffff"), box(0.94, 0.2, 0.94, "#fff6c8"), box(0.2, 0.94, 0.94, "#fff6c8")]), mat.gloss, 8), flames = new Many(st.scene, paint(new THREE.ConeGeometry(0.2, 1, 10), "#ffffff", [0, 0, -0.5], [-Math.PI / 2, 0, 0]), glowLine("#ffffff", 2.2), 24, false), arrow = mesh(paint(new THREE.ConeGeometry(0.3, 0.6, 4), "#fff", [0, 0, 0], [Math.PI, 0, 0]), glowLine("#ffe27a", 1.6), false);
  st.scene.add(arrow);
  let cars: Car[] = [], gifts: { k: Gift; x: number; z: number; t: number }[] = [], t = 0, safe = RINGS, drop = 0, warn = -1, falls: number[] = [], giftT = 5, start = 1.6, over = 0, score = 0, pts: [number, number] = [0, 0], camX = 0, camZ = 0, slow = 0, off = { x: 0, y: 0, z: 0 };
  function model(c: string, acc: string, face: number) {
    const g = new THREE.Group(), d = shade(c, -0.2), parts = [
      paint(new THREE.TorusGeometry(0.66, 0.2, 14, 34), "#2b2640", [0, 0.28, 0], [Math.PI / 2, 0, 0], [1, 1.18, 1]), soft(1.1, 0.4, 1.35, 0.19, c, [0, 0.44, 0]), ball(0.5, c, [0, 0.52, 0.32], [1, 0.62, 1], 20), soft(0.78, 0.42, 0.24, 0.1, d, [0, 0.78, -0.5]), soft(0.28, 0.05, 0.8, 0.02, acc, [0, 0.845, 0.34]), box(0.02, 1.1, 0.02, "#ffffff", [0.42, 1.2, -0.62]), ball(0.1, acc, [0.42, 1.78, -0.62]),
      ...[-1, 1].flatMap((s) => [ball(0.12, "#fff6c0", [s * 0.3, 0.52, 0.76], [1, 1, 0.5]), ball(0.15, "#ffe3c4", [s * 0.32, 0.86, 0.1])]),
      // Driver
      ball(0.3, acc, [0, 0.82, -0.14], [1, 0.9, 0.9], 16), ball(0.34, ["#f0c19a", "#c98a5a", "#8a5a38", "#ffd9b8"][face % 4], [0, 1.26, -0.1], [1, 1, 1], 20), paint(new THREE.SphereGeometry(0.38, 20, 12, 0, 7, 0, 1.5), c, [0, 1.3, -0.13]), box(0.2, 0.06, 0.66, "#ffffff", [0, 1.66, -0.15]), ball(0.055, "#1a1626", [-0.12, 1.26, 0.215]), ball(0.055, "#1a1626", [0.12, 1.26, 0.215]), paint(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), "#7a2030", [0, 1.14, 0.22], [0, 0, Math.PI]),
    ];
    g.add(mesh(bake(parts), mat.gloss));
    st.scene.add(g);
    return g;
  }
  const make = (x: number, z: number, c: string, acc: string, name: string, bot: number, face: number): Car => ({ x, z, y: 0, vx: 0, vz: 0, vy: 0, a: Math.atan2(-x, -z), c, name, g: model(c, acc, face), wheel: 0, juice: 1, dash: 0, big: 0, out: false, by: null, byT: 0, bot, think: 0, tx: 0, tz: 0, hit: 0, kos: 0, spin: 0, air: false, face });
  function wipe() {
    for (const c of cars) {
      st.scene.remove(c.g);
      (c.g.children[0] as THREE.Mesh).geometry.dispose();
    }
    cars = [];
  }
  function round() {
    wipe();
    gifts = [];
    falls = rings.map(() => 0);
    safe = RINGS;
    drop = h.duo ? 11 : 13;
    warn = -1;
    giftT = 4;
    start = 1.6;
    over = slow = 0;
    const me = MINE[h.skin] ?? MINE.tomato, n = h.duo ? 4 : Math.min(8, 4 + Math.floor((h.level + 1) / 2)), at = (i: number) => {
      const a = (i / n) * TAU + (h.duo ? 0 : Math.PI / 2), r = R0 * 0.66;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    }, names = [...NAMES].sort(() => Math.random() - 0.5);
    for (let i = 0; i < n; i++) {
      const human = i === 0 || (h.duo && i === 2), p = i === 2 ? 1 : 0, lv = h.duo ? 0.45 : clamp(0.16 + h.level * 0.075, 0, 0.95);
      if (human) cars.push(make(...at(h.duo ? (p ? 0 : 2) : 0), h.duo ? COL[p] : me[0], h.duo ? "#ffffff" : me[1], h.duo ? NAME[p] : "You", 0, i));
      else cars.push(make(...at(i), HUES[i % HUES.length], "#ffffff", names[i], lv, i));
    }
    // Player 2 sits at index 1 so the seats line up.
    if (h.duo) cars.splice(1, 0, cars.splice(2, 1)[0]);
  }
  const edge = () => (safe > 0 ? rad(safe - 1) : 0);
  const on = (x: number, z: number) => Math.hypot(x, z) < edge() + 0.15;
  function brain(c: Car, dt: number): [number, number, boolean] {
    c.think -= dt;
    const r = Math.hypot(c.x, c.z), lim = (warn > 0 ? (safe > 1 ? rad(safe - 2) : 0) : edge()) - 1.9, rich = gifts.filter((g) => Math.hypot(g.x, g.z) < lim).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    const fast = Math.hypot(c.vx, c.vz), ahead = Math.hypot(c.x + c.vx * 0.5, c.z + c.vz * 0.5);
    if (r > lim || (ahead > lim + 0.3 && fast > 2)) return [-c.x / (r || 1), -c.z / (r || 1), r > lim + 1 && Math.sin(c.a) * -c.x + Math.cos(c.a) * -c.z > r * 0.7];
    const foe = cars.filter((o) => o !== c && !o.out).map((o) => ({ o, s: Math.hypot(o.x - c.x, o.z - c.z) - Math.hypot(o.x, o.z) * 0.35 * c.bot + (o.bot ? 0 : 1.5) })).sort((a, b) => a.s - b.s)[0]?.o;
    if (c.think <= 0) {
      c.think = rand(0.15, 0.5) * (1.4 - c.bot);
      if (rich && Math.hypot(rich.x - c.x, rich.z - c.z) < 4 + c.bot * 3) [c.tx, c.tz] = [rich.x, rich.z];
      else if (foe) {
        // Get on the inside so the shove goes outwards.
        const q = Math.hypot(foe.x, foe.z) || 1, k = Math.hypot(foe.x - c.x, foe.z - c.z), inside = r < q - 0.3, lead = Math.min(0.6, k * 0.07) * c.bot;
        [c.tx, c.tz] = inside || q < 2 ? [foe.x + foe.vx * lead, foe.z + foe.vz * lead] : [foe.x * (1 - 2.4 / q), foe.z * (1 - 2.4 / q)];
        c.tx += rand(-1, 1) * (1 - c.bot);
        c.tz += rand(-1, 1) * (1 - c.bot);
      }
    }
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz) || 1, aim = foe ? (Math.sin(c.a) * (foe.x - c.x) + Math.cos(c.a) * (foe.z - c.z)) / (Math.hypot(foe.x - c.x, foe.z - c.z) || 1) : 0, push = !!foe && Math.hypot(foe.x - c.x, foe.z - c.z) < 4.5 && aim > 0.93 && Math.hypot(foe.x, foe.z) > r && r < lim - 2.5 && Math.random() < 0.1 + c.bot * 0.25;
    return [dx / d, dz / d, push];
  }
  function drive(c: Car, mx: number, mz: number, dash: boolean, dt: number) {
    c.hit = Math.max(0, c.hit - dt * 3);
    c.byT -= dt;
    c.big = Math.max(0, c.big - dt);
    c.juice = Math.min(1, c.juice + dt * 0.24);
    c.dash = Math.max(0, c.dash - dt);
    if (c.air) return;
    const l = Math.hypot(mx, mz);
    if (l > 0.15) {
      let d = Math.atan2(mx, mz) - c.a;
      d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      const w = clamp(d * 9, -6.5, 6.5) * (c.dash > 0 ? 0.35 : 1);
      c.a += w * dt;
      c.wheel += (w - c.wheel) * ease(10, dt);
      const p = 21 * Math.min(1, l) * Math.max(0.15, Math.cos(d)) * (1 - c.hit * 0.6);
      c.vx += Math.sin(c.a) * p * dt;
      c.vz += Math.cos(c.a) * p * dt;
    } else c.wheel *= Math.exp(-8 * dt);
    if (dash && c.juice > 0.34 && c.dash <= 0) {
      c.juice -= 0.34;
      c.dash = 0.34;
      c.vx += Math.sin(c.a) * 9.5;
      c.vz += Math.cos(c.a) * 9.5;
      if (!c.bot) h.sound.whoosh();
    }
    // Sideways grip: slides after a knock, holds the line otherwise.
    const f = Math.exp(-2.1 * dt), sx = Math.cos(c.a), sz = -Math.sin(c.a), side = c.vx * sx + c.vz * sz, grip = (1 - Math.exp(-4.5 * (1 - c.hit) * dt)) * side;
    c.vx = (c.vx - sx * grip) * f;
    c.vz = (c.vz - sz * grip) * f;
  }
  function gone(c: Car) {
    c.out = true;
    const by = c.byT > 0 ? c.by : null, left = cars.filter((o) => !o.out);
    st.bits.burst(c.x, -2, c.z, [c.c, "#ffffff", "#ffd23f"], 26, 7, 0.4, 1);
    h.sound.noise(0.25, { f: 700, vol: 0.25 });
    if (by && !by.out) {
      by.kos++;
      if (!by.bot) {
        h.toast(`${c.name} is out!`);
        h.sound.winner();
        slow = 0.35;
        if (!h.duo) h.coin(2);
      }
    }
    if (h.duo) {
      if (!c.bot && !over) {
        const o = cars[c === cars[0] ? 1 : 0];
        if (!o.out) {
          pts[o === cars[0] ? 0 : 1]++;
          over = 1.5;
        }
      }
      return;
    }
    score = cars[0].kos * 100 + (cars.length - left.length) * 25;
    h.score(score);
    if (c === cars[0]) {
      over = 1;
      h.sound.lose();
    } else if (left.length === 1 && left[0] === cars[0]) {
      over = 1.4;
      h.sound.winner();
      st.bits.burst(cars[0].x, 1.5, cars[0].z, ["#ffd23f", "#ffffff", "#ff6aa8", "#6fd0ff"], 70, 9, 0.34, 1.6);
    }
  }
  return {
    reset() {
      pts = [0, 0];
      score = t = 0;
      pad.reset();
      seats.forEach((s) => s.reset());
      round();
      camX = camZ = 0;
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(real) {
      slow = Math.max(0, slow - real);
      const dt = real * (slow > 0 ? 0.4 : 1), i = h.input;
      t += dt;
      start = Math.max(0, start - dt);
      if (over > 0 && (over -= real) <= 0) {
        if (h.duo) {
          if (Math.max(...pts) >= 3) {
            over = -1;
            return h.duel(pts[0] > pts[1] ? 0 : 1, `${pts[0]} to ${pts[1]}`);
          }
          round();
          return;
        }
        over = -1;
        if (cars[0].out) h.over(`${cars.filter((c) => !c.out).length + 1}${["th", "st", "nd", "rd"][cars.filter((c) => !c.out).length + 1] ?? "th"} of ${cars.length}`);
        else h.win(cars[0].kos >= 3 ? 3 : cars[0].kos >= 1 ? 2 : 1, `Last one standing. ${cars[0].kos} knocked out`);
        return;
      }
      if (over < 0) return;
      if (start <= 0) {
        drop -= dt;
        if (drop < 2.6 && warn < 0 && safe > 1) {
          warn = 2.6;
          h.sound.tone(520, 0.2, { type: "square", vol: 0.1, to: 400 });
        }
        if (warn > 0 && (warn -= dt) <= 0) {
          safe--;
          falls[safe] = 0.001;
          warn = -1;
          drop = Math.max(7, 12 - (RINGS - safe));
          h.sound.boom();
          st.shake = 0.22;
        }
      }
      falls = falls.map((f) => (f ? f + dt : 0));
      if ((giftT -= dt) <= 0 && gifts.length < 3) {
        giftT = rand(3.5, 6);
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * (edge() - 1.6);
        gifts.push({ k: pick([...KINDS]), x: Math.cos(a) * r, z: Math.sin(a) * r, t: 0 });
      }
      gifts.forEach((g) => (g.t += dt));
      gifts = gifts.filter((g) => on(g.x, g.z));
      cars.forEach((c, k) => {
        if (c.out) return;
        let m: [number, number, boolean] = [0, 0, false];
        if (start <= 0) {
          if (c.bot || h.auto) {
            const b = c.bot;
            if (h.auto && !b) c.bot = 0.95;
            m = brain(c, dt);
            c.bot = b;
          } else if (h.duo) {
            const s = seats[k];
            s.read(i, h.w, h.h);
            m = [s.x, s.y, s.aHit];
          } else {
            pad.read(i, h.w);
            m = [pad.x, pad.y, pad.hit || (!i.touch && i.pressed)];
            if (!i.touch && !m[0] && !m[1] && i.x > 0) {
              const p = v.pick(i.x, i.y, 0.3), dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
              if (d > 0.7) m = [(dx / d) * Math.min(1, d / 2), (dz / d) * Math.min(1, d / 2), m[2]];
            }
          }
        }
        drive(c, ...m, dt);
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        c.vy -= 26 * dt;
        c.y += c.vy * dt;
        if (c.y <= 0 && c.y > -0.7 && on(c.x, c.z)) {
          if (c.vy < -6) st.bits.burst(c.x, 0.1, c.z, ["#ffffff"], 8, 3, 0.2, 0.4);
          c.y = c.vy = 0;
          c.air = false;
        } else if (c.y > 0.05 || !on(c.x, c.z)) {
          c.air = true;
          c.spin += dt * (c.y < -0.3 ? 4 : 0);
        }
        if (c.y < -9) gone(c);
        for (const g of gifts) if (Math.hypot(g.x - c.x, g.z - c.z) < CR + 0.5 && c.y < 1.2) {
          g.t = -99;
          if (g.k === "boost") c.juice = 1.7;
          if (g.k === "giant") c.big = 7;
          if (g.k === "spring") {
            c.vy = 11;
            c.air = true;
          }
          if (!c.bot) {
            h.toast(GIFT[g.k][1]);
            h.sound.coin(7);
          }
          st.bits.burst(g.x, 0.7, g.z, [GIFT[g.k][0], "#ffffff"], 16, 5, 0.26, 0.6);
        }
        gifts = gifts.filter((g) => g.t > -50);
      });
      for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
        const p = cars[a], q = cars[b];
        if (p.out || q.out || Math.abs(p.y - q.y) > 1) continue;
        const sp = p.big > 0 ? 1.5 : 1, sq = q.big > 0 ? 1.5 : 1, R = CR * (sp + sq), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d >= R || d < 0.001) continue;
        const nx = dx / d, nz = dz / d, mp = sp ** 3, mq = sq ** 3, rel = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz, over2 = R - d;
        p.x -= nx * over2 * (mq / (mp + mq));
        p.z -= nz * over2 * (mq / (mp + mq));
        q.x += nx * over2 * (mp / (mp + mq));
        q.z += nz * over2 * (mp / (mp + mq));
        if (rel <= 0) continue;
        // The faster car keeps going, the other one flies.
        const ap = Math.max(0, p.vx * nx + p.vz * nz), aq = Math.max(0, -(q.vx * nx + q.vz * nz)), share = ap / (ap + aq + 0.01), j = rel * 1.35 + 1.4, kp = j * (mq / (mp + mq)) * 2 * (1.12 - share), kq = j * (mp / (mp + mq)) * 2 * (0.12 + share);
        p.vx -= nx * kp;
        p.vz -= nz * kp;
        q.vx += nx * kq;
        q.vz += nz * kq;
        p.hit = Math.min(1, p.hit + kp * 0.06);
        q.hit = Math.min(1, q.hit + kq * 0.06);
        if (share > 0.35) {
          q.by = p;
          q.byT = 3;
        }
        if (share < 0.65) {
          p.by = q;
          p.byT = 3;
        }
        if (rel > 2.5) {
          const px = (p.x + q.x) / 2, pz = (p.z + q.z) / 2;
          st.bits.burst(px, 0.6, pz, ["#ffffff", "#ffe27a", "#ffb02e"], Math.min(22, 4 + rel * 1.4), 5, 0.2, 0.45);
          h.sound.thud(Math.min(1, rel / 12));
          if (rel > 9) {
            h.sound.noise(0.08, { f: 1400, vol: 0.25 });
            st.shake = Math.max(st.shake, rel * 0.012);
          }
        }
      }
    },
    draw(dt) {
      rings.forEach((g, i) => {
        const f = falls[i], w = warn > 0 && i === safe - 1;
        g.position.y = f ? -f * f * 11 : w ? Math.sin(t * 46) * 0.04 : 0;
        g.rotation.x = f * 0.35;
        g.visible = f < 2.4;
        g.scale.setScalar(1);
        g.position.x = w ? Math.sin(t * 39) * 0.03 : 0;
      });
      boxes.start();
      for (const g of gifts) boxes.put(g.x, 0.75 + Math.sin(g.t * 3) * 0.1, g.z, g.t * 1.6, Math.min(1, g.t * 4), undefined, undefined, GIFT[g.k][0]);
      boxes.done();
      flames.start();
      for (const c of cars) {
        c.g.visible = !c.out;
        const s = 1 + 0.5 * Math.min(1, c.big * 3) + Math.sin(c.hit * 8) * c.hit * 0.08;
        c.g.scale.setScalar(s);
        c.g.position.set(c.x, c.y + 0.04, c.z);
        c.g.rotation.set(c.spin * 0.7 + (c.dash > 0 ? -0.1 : 0), c.a, clamp(c.wheel * 0.03, -0.2, 0.2) + c.spin * 0.4, "YXZ");
        if (c.dash > 0 && !c.out) for (const q of [-0.3, 0.3]) flames.put(c.x - Math.sin(c.a) * 0.75 + Math.cos(c.a) * q, c.y + 0.45, c.z - Math.cos(c.a) * 0.75 - Math.sin(c.a) * q, c.a, 1, 1, 0.7 + Math.random() * 0.7, Math.random() < 0.5 ? "#ffb02e" : "#7fe0ff");
      }
      flames.done();
      const me = cars[0];
      arrow.visible = !h.duo && !!me && !me.out && !h.clean;
      if (me) arrow.position.set(me.x, 2.9 + me.y + Math.sin(t * 5) * 0.12, me.z);
      arrow.rotation.y = t * 2;
      const tall = h.h > h.w && !h.duo;
      if (off.y) {
        const k = tall ? 0.45 : 0.14;
        camX += ((me?.out ? 0 : (me?.x ?? 0)) * (h.duo ? 0 : k) - camX) * ease(4, dt || 1);
        camZ += ((me?.out ? 0 : (me?.z ?? 0)) * (h.duo ? 0 : k * 0.7) - camZ) * ease(4, dt || 1);
        v.cam.position.set(off.x + camX, off.y, off.z + camZ);
        v.cam.updateMatrixWorld();
      }
      v.draw(dt, () => {
        const g = v.ov.g;
        if (h.clean || h.phase === "ready") return;
        for (const c of cars) if (!c.out && c !== me) {
          const p = v.at(c.x, c.y + 2.5 * (c.big > 0 ? 1.4 : 1), c.z);
          if (p.ok) label(g, c.name, p.x, p.y, 13, "#ffffff", shade(c.c, -0.3));
        }
        if (h.duo) {
          const w = 270, x = h.w / 2 - w / 2;
          rr(g, x, 56, w, 38, 19);
          g.fillStyle = INK;
          g.fill();
          [0, 1].forEach((k) => {
            label(g, NAME[k], k ? x + w - 16 : x + 16, 76, 14, COL[k], "", k ? "right" : "left");
            for (let q = 0; q < 3; q++) disc(g, h.w / 2 + (k ? 1 : -1) * (12 + q * 15), 75, 5.5, q < pts[k] ? COL[k] : "rgba(255,255,255,.18)");
            const c = cars[k];
            if (c && !c.out) {
              const p = v.at(c.x, c.y, c.z + 1.4);
              meter(v.ov, p.x - 22, p.y, 44, 7, Math.min(1, c.juice), "#ffc42e");
              const q = v.at(c.x, c.y + 2.5, c.z);
              label(g, NAME[k], q.x, q.y, 15, "#ffffff", COL[k]);
            }
          });
          if (h.phase === "play") seats.forEach((s) => s.draw(v.ov, h.input, "Dash", ""));
        } else {
          rr(g, h.w / 2 - 60, 58, 120, 30, 15);
          g.fillStyle = INK;
          g.fill();
          label(g, `${cars.filter((c) => !c.out).length} left`, h.w / 2, 74, 17, "#ffffff", "");
          if (!h.input.touch) {
            meter(v.ov, h.w / 2 - 80, h.h - 30, 160, 14, Math.min(1, me.juice), me.juice > 0.34 ? "#ffc42e" : "#8a93a8");
            label(g, "Dash", h.w / 2, h.h - 42, 14, "#ffffff");
          } else if (h.phase === "play") pad.draw(v.ov, h.input, "dash");
        }
        if (warn > 0) label(g, "Edge falling!", h.w / 2, h.h * 0.25, 32, Math.sin(t * 14) > 0 ? "#ffe27a" : "#ffffff");
        if (start > 0) label(g, start > 0.5 ? "Ready" : "Go!", h.w / 2, h.h * 0.36, 60, "#ffffff");
      });
    },
    poster() {
      h.level = 6;
      round();
      start = 0;
      falls[4] = 0.55;
      Object.assign(cars[0], { x: -0.5, z: 1.7, a: 0.9, dash: 0.3 });
      Object.assign(cars[1], { x: 1.25, z: 2.7, a: 3.6, hit: 0.3, y: 0.35, spin: 0.16 });
      Object.assign(cars[2], { x: -3.4, z: -0.8, a: 1.4 });
      Object.assign(cars[3], { x: 2.9, z: -1.2, a: -2, big: 4 });
      Object.assign(cars[4], { x: -1.1, z: -3.3, a: 0.4 });
      cars.slice(5).forEach((c) => (c.out = true));
      gifts = [{ k: "boost", x: -2.6, z: 2.7, t: 1 }, { k: "spring", x: 1.3, z: -3.4, t: 1 }];
      st.bits.burst(0.5, 0.8, 2.3, ["#ffffff", "#ffe27a", "#ffb02e"], 30, 5, 0.3, 2);
      st.bits.update(0.1);
      v.fit([[-3.7, 0, 3], [3.7, 0, 3], [-3.7, 0, -3], [3.7, 0, -3]], [0.1, 0.72, 1], { top: 0, bottom: 0, side: 0 });
      off = { x: 0, y: 0, z: 0 };
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const tall = hh > w && !h.duo, q = tall ? 7 : R0 + 0.3, z = R0 + 0.3;
      v.fit([[-q, 0, -z], [q, 0, -z], [-q, 0, z], [q, 0, z]], [0, 1.25, 1], { top: 70, bottom: tall ? 120 : 30, side: 6 });
      off = { x: v.cam.position.x, y: v.cam.position.y, z: v.cam.position.z };
    },
    destroy() {
      wipe();
      v.destroy();
    },
  };
}
