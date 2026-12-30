import { Pool, Stage, THREE, bake, box, carGeo, coinGeo, cyl, gemMat, light, mat, mesh, palmGeo, soft, towerGeo, treeGeo, type CarKind } from "../kit/three";
import { clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 124, root: 34, mood: "minor", chords: [0, 3, 5, 4], lead: [0, -1, 0, 2, -1, 0, 3, -1, 2, -1, 0, 2, -1, 1, 2, -1] };

const LW = 3.7;
const LANES = [-1.5, -0.5, 0.5, 1.5].map((l) => l * LW);
const CARS: Record<string, [CarKind, string, string]> = { blaze: ["sport", "#ff3b2f", "#ffffff"], volt: ["sport", "#b6f000", "#171a22"], ocean: ["sport", "#1f7bff", "#ffd23f"], beast: ["suv", "#ff9f1c", "#ffffff"], midnight: ["sport", "#23263a", "#ff3b6b"] };
interface Car {
  s: number;
  lane: number;
  x: number;
  v: number;
  len: number;
  wide: number;
  m: THREE.Mesh;
  pool: Pool;
  change: number;
  to: number;
  passed: boolean;
}
const DAY = [
  { top: "#2d8cf0", hor: "#d6efff", sun: "#fff3d6", p: 2.8, a: 2.0 },
  { top: "#4a55c4", hor: "#ffb27a", sun: "#ffb871", p: 2.7, a: 1.6 },
  { top: "#0b1238", hor: "#34497f", sun: "#9db8ff", p: 1.0, a: 1.25 },
  { top: "#5c7fe0", hor: "#ffd0c4", sun: "#ffd9b0", p: 2.4, a: 1.8 },
];

export function create(h: Host): Game {
  const st = new Stage(h, { sky: [DAY[0].top, DAY[0].hor], fog: [90, 270], fov: 58, bend: [0, 0.0004], sun: { dir: [-14, 22, 10], area: 32 }, ambient: { ground: "#9aa38a" } });
  const world = new THREE.Group();
  st.scene.add(world);
  const SEG = 60;
  const signs = ["#1a8f5c", "#2456c9"];
  const makeSeg = (v: number) => {
    const p: THREE.BufferGeometry[] = [box(LW * 4 + 3, 0.2, SEG, "#4b5161", [0, -0.1, 0]), box(160, 0.2, SEG, v === 2 ? "#e9cf96" : "#86cc62", [0, -0.24, 0])];
    for (const x of [-LW, 0, LW]) for (let i = 0; i < 6; i++) p.push(box(0.17, 0.03, 4.4, "#ffffff", [x, 0.01, -SEG / 2 + 5 + i * 10]));
    for (const s of [-1, 1]) {
      p.push(box(0.2, 0.03, SEG, "#ffd23f", [s * (LW * 2 + 0.25), 0.01, 0]), soft(0.14, 0.36, SEG, 0.05, "#dfe5ee", [s * (LW * 2 + 1.7), 0.72, 0]));
      for (let i = 0; i < 12; i++) p.push(box(0.14, 0.7, 0.14, "#8f98a8", [s * (LW * 2 + 1.75), 0.35, -SEG / 2 + i * 5]));
      for (let i = 0; i < 2; i++) p.push(cyl(0.09, 0.13, 7, 8, "#6d7688", [s * 10.6, 3.5, -15 + i * 30]), soft(2.6, 0.13, 0.22, 0.05, "#6d7688", [s * 9.4, 7, -15 + i * 30]), soft(0.9, 0.1, 0.34, 0.05, "#fff6c2", [s * 8.4, 6.92, -15 + i * 30]));
      if (v < 2) {
        const c = ["#ff9d7a", "#7fc8d8", "#ffd98a", "#c9d4ee", "#f58fa8"];
        for (let i = 0; i < 3; i++) p.push(towerGeo(11, 12 + ((v * 7 + i * 5 + (s > 0 ? 4 : 0)) % 6) * 5, 12, c[(v + i * 2 + (s > 0 ? 1 : 0)) % 5], "#fff0b8", "#ffffff", v * 5 + i + (s > 0 ? 2 : 0)).translate(s * (26 + (i % 2) * 7), 0, -20 + i * 20));
      }
    }
    if (v === 1) p.push(cyl(0.2, 0.24, 8, 8, "#8f98a8", [-9.8, 4, 0]), cyl(0.2, 0.24, 8, 8, "#8f98a8", [9.8, 4, 0]), box(20, 0.35, 0.35, "#8f98a8", [0, 7.8, 0]), soft(6, 2.5, 0.2, 0.15, signs[0], [-4, 7.4, 0.3]), soft(6, 2.5, 0.2, 0.15, signs[1], [4, 7.4, 0.3]), box(3, 0.32, 0.24, "#ffffff", [-4.6, 7.8, 0.34]), box(2, 0.32, 0.24, "#ffffff", [-5, 7.1, 0.34]), box(3, 0.32, 0.24, "#ffffff", [3.4, 7.8, 0.34]), box(1.4, 0.32, 0.24, "#ffffff", [2.6, 7.1, 0.34]));
    if (v === 3) p.push(box(120, 1.4, 11, "#c5ccd8", [0, 8.6, 0]), box(120, 1.0, 0.4, "#eef1f6", [0, 9.8, 5.4]), box(120, 1.0, 0.4, "#eef1f6", [0, 9.8, -5.4]), ...[-11, 11, -30, 30].map((x) => soft(1.6, 8.6, 6, 0.2, "#aeb6c4", [x, 4.2, 0])));
    return bake(p);
  };
  const segG = [0, 1, 2, 3].map(makeSeg);
  const segs = Array.from({ length: 7 }, (_, i) => {
    const m = mesh(segG[[0, 1, 0, 2, 3, 2, 1][i]], mat.solid, true, true);
    world.add(m);
    return { m, at: 0 };
  });
  const plants = [palmGeo(), treeGeo(), treeGeo("#7ac74f", "#58ab3c")];
  const plantP = plants.map((g) => new Pool(world, () => mesh(g, mat.flat)));
  const kinds: [CarKind, string, string][] = [["sedan", "#4d9dff", ""], ["sedan", "#f1f3f7", ""], ["sedan", "#ffb01f", ""], ["taxi", "#ffd23f", ""], ["suv", "#2fae7a", ""], ["suv", "#8d5bd6", ""], ["van", "#ffffff", "#ff5a36"], ["van", "#3bb8c9", "#ffffff"], ["truck", "#e8413c", "#f4f1e8"], ["truck", "#2f6de0", "#ffd98a"]];
  const pools = kinds.map(([k, c]) => ({ k, pool: new Pool(world, () => mesh(geos.get(k + c)!, mat.gloss)) }));
  const geos = new Map(kinds.map(([k, c, a]) => [k + c, carGeo(k, c, a || "#fff")]));
  const coinG = coinGeo();
  const coinP = new Pool(world, () => mesh(coinG, gemMat));

  const me = new THREE.Group();
  const spinner = new THREE.Group();
  me.add(spinner);
  st.scene.add(me);
  const flame = [-0.45, 0.45].map((x) => {
    const m = mesh(bake([cyl(0.02, 0.16, 1.1, 8, "#ffb01f", [x, 0.42, 2.8], [Math.PI / 2, 0, 0]), cyl(0.01, 0.09, 0.8, 8, "#fff6c2", [x, 0.42, 2.7], [Math.PI / 2, 0, 0])]), mat.glow, false);
    me.add(m);
    return m;
  });
  // Speed streaks.
  const streakG = new THREE.BoxGeometry(0.04, 0.04, 7);
  const streakM = light("#ffffff", { transparent: true, opacity: 0.4 });
  const streaks = Array.from({ length: 26 }, () => {
    const m = new THREE.Mesh(streakG, streakM);
    m.position.set(pick([-1, 1]) * rand(5, 13), rand(0.8, 8), rand(-70, 6));
    st.scene.add(m);
    return m;
  });
  let shown = "-", cars: Car[] = [];
  let coins: { s: number; x: number; m: THREE.Mesh }[] = [];
  let s = 0, x = 0, vx = 0, v = 0, t = 0, dead = false, deadT = 0, gen = 0, plantS = 0, nitro = 0, boosting = false, combo = 0, comboT = 0, bonus = 0, got = 0, safe = 0, camX = 0, ex = 0, open = 1, coinS = 60;
  const heavy = new THREE.Color(), c2 = new THREE.Color();

  function spawnRow() {
    // Leave at least one lane, adjacent to the last gap, free in every row.
    const next = clamp(open + pick([-1, 0, 1]), 0, 3);
    const hard = clamp(s / 5000, 0, 1);
    const n = Math.random() < 0.35 - hard * 0.2 ? 1 : Math.random() < 0.75 - hard * 0.4 ? 2 : 3;
    const lanes = [0, 1, 2, 3].filter((l) => l !== next && l !== open).concat(next !== open && Math.random() < 0.3 ? [open] : []);
    for (const l of lanes.sort(() => Math.random() - 0.5).slice(0, n)) {
      const p = pick(pools);
      const len = p.k === "truck" ? 8 : p.k === "van" ? 5.1 : 4.3;
      const at = gen + rand(-5, 5);
      if (cars.some((c) => (c.lane === l || c.to === l) && Math.abs(c.s - at) < 12)) continue;
      const m = p.pool.add(LANES[l], 0, -at);
      cars.push({ s: at, lane: l, x: LANES[l], v: (p.k === "truck" ? 15 : rand(17, 21)) + (3 - l) * 0.6, len, wide: p.k === "truck" ? 1.2 : p.k === "van" ? 1.05 : 0.95, m, pool: p.pool, change: gen > 700 && Math.random() < 0.12 ? rand(0.5, 3) : 0, to: l, passed: false });
    }
    open = next;
    gen += lerp(46, 30, hard) + rand(0, 8);
  }
  function reset() {
    cars.forEach((c) => c.pool.remove(c.m));
    coinP.clear();
    plantP.forEach((p) => p.clear());
    cars = [];
    coins = [];
    s = vx = t = deadT = nitro = combo = comboT = bonus = got = safe = ex = 0;
    x = LANES[1];
    camX = x;
    v = 26;
    dead = boosting = false;
    open = 1;
    gen = 85;
    plantS = -10;
    coinS = 60;
    segs.forEach((g, i) => (g.at = i * SEG - 20));
    if (shown !== h.skin) {
      spinner.clear();
      const [k, c, a] = CARS[h.skin] ?? CARS.blaze;
      spinner.add(mesh(carGeo(k, c, a), mat.gloss));
      shown = h.skin;
    }
    spinner.rotation.set(0, 0, 0);
    spinner.position.set(0, 0, 0);
    st.bend(0, 0.0004);
  }
  function crash(c: Car) {
    if (dead) return;
    dead = true;
    deadT = 0;
    ex = Math.sign(x - c.x) || 1;
    c.v = v * 0.75;
    st.shake = 0.9;
    h.sound.boom();
    h.sound.engine(0, 0);
    st.bits.burst(x, 1, -2, ["#ffb01f", "#ff5a36", "#3a3f4c", "#ffffff"], 50, 13, 0.45, 1.2);
    h.over("Totalled!");
  }
  function bot() {
    let best = 1e9, bx = x;
    for (let l = 0; l < 4; l++) {
      let cost = Math.abs(LANES[l] - x) * 0.5;
      for (const c of cars) {
        const d = c.s - s;
        const rel = Math.max(6, v - c.v);
        if (d < -7 || d / rel > 2.6) continue;
        const cx = LANES[c.to];
        if (Math.abs(cx - LANES[l]) < 2.4 || Math.abs(c.x - LANES[l]) < 2.4) cost += 90 / (1 + Math.max(0, d) / rel);
        // Do not swerve through a car beside us.
        if (d < 9 && (c.x - x) * (c.x - LANES[l]) < 0) cost += 300;
      }
      for (const c of coins) if (c.s > s && c.s < s + 45 && Math.abs(c.x - LANES[l]) < 1) cost -= 1.2;
      if (cost < best) {
        best = cost;
        bx = LANES[l];
      }
    }
    return clamp((bx - x) * 0.7 - vx * 0.1, -1, 1);
  }
  return {
    reset,
    update(dt) {
      t += dt;
      safe -= dt;
      if (dead) {
        deadT += dt;
        v *= Math.exp(-1.5 * dt);
        s += v * dt;
        x = clamp(x + ex * 6 * dt * Math.exp(-deadT * 2), -9, 9);
        cars.forEach((c) => (c.s += Math.max(0, c.v * (1 - deadT)) * dt));
        if (Math.random() < 0.5) st.bits.one(x + rand(-0.5, 0.5), 1, rand(-1, 1), rand(-1, 1), rand(2, 4), 0, "#3a3f4c", 0.8, 1.4, -1, 1.6);
        return;
      }
      const i = h.input;
      const auto = h.auto;
      const steer = auto ? bot() : clamp(i.axis + (i.down ? clamp((i.x - h.w / 2) / (h.w * 0.17), -1, 1) : 0), -1, 1);
      const brake = !auto && i.held("ArrowDown", "KeyS");
      const wantN = auto ? nitro > 0.95 || (boosting && nitro > 0.1) : i.held("Space", "ArrowUp", "KeyW", "ShiftLeft") || (i.touch && nitro >= 1) || (i.touch && boosting);
      const was = boosting;
      boosting = wantN && nitro > 0.02;
      if (boosting && !was) h.sound.whoosh();
      nitro = clamp(nitro + (boosting ? -dt * 0.32 : dt * 0.02), 0, 1);
      const cruise = Math.min(54, 31 + s / 260);
      v += ((brake ? 19 : cruise + (boosting ? 20 : 0)) - v) * ease(brake ? 2.6 : 1.1, dt);
      s += v * dt;
      vx += (steer * 13.5 - vx) * ease(9, dt);
      x += vx * dt;
      const lim = LW * 2 - 0.9;
      if (Math.abs(x) > lim) {
        x = clamp(x, -lim, lim);
        if (Math.abs(vx) > 3) {
          st.bits.burst(x + Math.sign(x), 0.7, 0, ["#ffd23f", "#ffffff"], 5, 7, 0.12, 0.4);
          v -= 14 * dt;
        }
        vx = 0;
      }
      if ((comboT -= dt) < 0) combo = 0;
      for (const c of [...cars]) {
        c.s += c.v * dt;
        const d = c.s - s;
        if (c.change > 0 && d < 90 && (c.change -= dt) <= 0) {
          const to = clamp(c.lane + pick([-1, 1]), 0, 3);
          if (d > 34 && !cars.some((o) => o !== c && o.to === to && Math.abs(o.s - c.s) < 14)) c.to = to;
          else c.change = 0.6;
        }
        const dx = LANES[c.to] - c.x;
        c.x += clamp(dx, -2.4 * dt, 2.4 * dt);
        c.m.rotation.y = -clamp(dx, -1, 1) * 0.07;
        // Traffic brakes for the car in front.
        for (const o of cars) if (o !== c && o.s > c.s && o.s - c.s < 11 && Math.abs(o.x - c.x) < 2) c.v = Math.min(c.v, o.v);
        const gapX = Math.abs(c.x - x);
        const reach = c.len / 2 + 2.05;
        if (Math.abs(d) < reach && gapX < c.wide + 0.88) {
          if (safe <= 0) return crash(c);
        } else if (!c.passed && d < 0) {
          c.passed = true;
          if (gapX < c.wide + 2.0) {
            combo++;
            comboT = 2.6;
            const b = 25 * Math.min(combo, 10);
            bonus += b;
            nitro = Math.min(1, nitro + 0.13);
            h.toast(combo > 1 ? `Near miss x${combo}  +${b}` : `Near miss +${b}`);
            h.sound.whoosh();
            h.sound.coin(combo);
          }
        }
        if (d < -40 || d > 420) {
          c.pool.remove(c.m);
          cars.splice(cars.indexOf(c), 1);
        }
      }
      while (gen < s + 330) spawnRow();
      gen += 18 * dt;
      while (coinS < s + 200) {
        const l = Math.floor(rand(0, 4));
        for (let k = 0; k < 6; k++) coins.push({ s: coinS + k * 4, x: LANES[l], m: coinP.add(LANES[l], 1, 0) });
        coinS += rand(70, 130);
      }
      for (const c of [...coins]) {
        const d = c.s - s;
        if (Math.abs(d) < 2.4 && Math.abs(c.x - x) < 1.6) {
          got++;
          h.coin();
          h.sound.coin(got % 6);
          st.bits.burst(c.x, 1, -d, ["#ffe37a"], 6, 5, 0.16, 0.35);
        } else if (d > -8) continue;
        coinP.remove(c.m);
        coins.splice(coins.indexOf(c), 1);
      }
      while (plantS < s + 260) {
        plantS += rand(8, 15);
        for (const sd of [-1, 1]) pick(plantP).add(sd * rand(12.5, 17), -0.15, -plantS, rand(0, 6), rand(0.9, 1.3)).userData.s = plantS;
      }
      plantP.forEach((p) => p.prune((m) => m.userData.s < s - 14));
      h.score(s * 1 + bonus + got * 10);
      h.stat(boosting ? "NITRO!" : nitro >= 1 ? "Nitro ready: hold Space" : `${Math.round(v * 4.2)} km/h · Nitro ${Math.round(nitro * 100)}%`);
      if (!auto) h.sound.engine(clamp((v - 18) / 60 + (boosting ? 0.15 : 0), 0, 1), 0.045);
      if (boosting) st.bits.one(x + pick([-0.45, 0.45]), 0.45, 2.6, rand(-0.5, 0.5), rand(0, 1), 14, pick(["#ffb01f", "#7ce7ff"]), 0.24, 0.3, 0);
    },
    draw(dt) {
      world.position.z = s;
      for (const g of segs) {
        while (g.at < s - SEG) g.at += SEG * segs.length;
        g.m.position.z = -g.at;
      }
      for (const c of cars) c.m.position.set(c.x, 0, -c.s);
      for (const c of coins) {
        c.m.position.set(c.x, 1 + Math.sin(t * 4 + c.s) * 0.1, -c.s);
        c.m.rotation.y = t * 3;
      }
      me.position.set(x, 0, 0);
      me.rotation.set(boosting ? 0.025 : 0, -vx * 0.016, 0);
      spinner.rotation.z = dead ? 0 : -vx * 0.008;
      if (dead) {
        const k = Math.min(1, deadT * 1.1);
        spinner.rotation.set(0, ex * k * 4.4, ex * Math.sin(k * 3.14) * 0.9);
        spinner.position.y = Math.sin(k * 3.14) * 1.6;
      }
      me.visible = safe <= 0 || Math.floor(t * 14) % 2 === 0;
      flame.forEach((f) => {
        f.visible = boosting && !dead;
        f.scale.z = rand(0.8, 1.25);
      });
      // Time of day cycles every ~1.4 km.
      const ph = (s / 1400) % DAY.length;
      const a = DAY[Math.floor(ph)], b = DAY[(Math.floor(ph) + 1) % DAY.length], f = clamp((ph % 1) * 3 - 2, 0, 1);
      const mix = (p: string, q: string) => "#" + heavy.set(p).lerp(c2.set(q), f).getHexString();
      st.setSky(mix(a.top, b.top), mix(a.hor, b.hor));
      st.sun.color.set(mix(a.sun, b.sun));
      st.sun.intensity = lerp(a.p, b.p, f);
      st.hemi.intensity = lerp(a.a, b.a, f);
      const fast = clamp((v - 36) / 30, 0, 1);
      streakM.opacity = fast * 0.5;
      for (const m of streaks) {
        m.position.z += v * 1.6 * dt;
        if (m.position.z > 8) m.position.z -= 80;
      }
      camX += (x * 0.82 - camX) * ease(8, dt || 0.016);
      st.cam.fov += (st.baseFov * (st.cam.aspect < 1 ? 1.35 : 1) + fast * 14 - st.cam.fov) * ease(4, dt || 0.016);
      st.cam.updateProjectionMatrix();
      st.cam.position.set(camX, 3.5, 7.6);
      st.cam.lookAt(camX * 0.94 + vx * 0.03, 1.2, -9);
      st.follow(camX * 0.4, 0, -18);
      st.render(dt);
    },
    revive() {
      dead = false;
      deadT = 0;
      safe = 2.6;
      v = 28;
      spinner.rotation.set(0, 0, 0);
      spinner.position.set(0, 0, 0);
      for (const c of [...cars])
        if (Math.abs(c.s - s) < 60) {
          c.pool.remove(c.m);
          cars.splice(cars.indexOf(c), 1);
        }
    },
    poster() {
      cars.forEach((c) => c.pool.remove(c.m));
      cars = [];
      coins.forEach((c) => coinP.remove(c.m));
      coins = [];
      s = 1395;
      x = 0;
      vx = -5;
      boosting = true;
      const add = (i: number, l: number, d: number) => cars.push({ s: s + d, lane: l, x: LANES[l], v: 0, len: 4, wide: 1, m: pools[i].pool.add(LANES[l], 0, 0), pool: pools[i].pool, change: 0, to: l, passed: true });
      add(3, 0, -9);
      add(8, 3, -13);
      add(0, 2, -21);
      add(4, 1, -25);
      this.draw(0);
      st.bend(0, 0);
      me.rotation.set(0.02, 0.16, 0);
      st.cam.fov = 46;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(3.0, 1.0, -5.4);
      st.cam.lookAt(-0.1, 0.95, 0);
      st.follow(0, 0, 4);
      st.sun.position.set(12, 18, -20);
      st.r.render(st.scene, st.cam);
    },
    resize: (w, hh, d) => st.resize(w, hh, d),
    destroy: () => st.destroy(),
  };
}
