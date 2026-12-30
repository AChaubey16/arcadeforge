import { Pool, Stage, THREE, bake, box, carGeo, cyl, mat, mesh, plain, soft, tex, towerGeo, treeGeo, type CarKind } from "../kit/three";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 134, root: 32, mood: "minor", chords: [0, 0, 3, 4], lead: [0, 0, -1, 2, 0, -1, 3, 2, 0, 0, -1, 2, 4, 3, 2, -1], beat: "break" };

const CARS: Record<string, [CarKind, string, string]> = { hustler: ["sedan", "#ff7a1a", "#fff"], ghost: ["sport", "#f6f7fb", "#ff3b3b"], viper: ["sport", "#2fd36b", "#111"], tank: ["suv", "#c23bff", "#fff"] };
const B = 46; // block pitch
const ROAD = 13;
interface Solid {
  x: number;
  z: number;
  hx: number;
  hz: number;
}
interface Block {
  key: string;
  m: THREE.Mesh;
  solids: Solid[];
}
interface Cop {
  x: number;
  z: number;
  a: number;
  vx: number;
  vz: number;
  hp: number;
  top: number;
  turn: number;
  swat: boolean;
  m: THREE.Mesh;
  pool: Pool;
  stuck: number;
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#7fd0ff", "#d9f1ea"], fog: [95, 190], fov: 42, sun: { dir: [-15, 24, 8], area: 44, power: 2.9 }, ambient: { ground: "#a7b08c", power: 2.0 } });
  const groundT = tex(512, 512, (g) => {
    const u = 512 / B, r = ROAD * u;
    g.fillStyle = "#8fd06c";
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#e4ddcf";
    g.fillRect(0, 0, 512, r + 26);
    g.fillRect(0, 0, r + 26, 512);
    g.fillStyle = "#505767";
    g.fillRect(0, 13, 512, r);
    g.fillRect(13, 0, r, 512);
    g.fillStyle = "#ffd23f";
    for (let i = r + 60; i < 500; i += 46) {
      g.fillRect(i, 13 + r / 2 - 2.5, 26, 5);
      g.fillRect(13 + r / 2 - 2.5, i, 5, 26);
    }
    g.fillStyle = "#f4f6fa";
    for (let i = 0; i < 7; i++) {
      g.fillRect(r + 30, 20 + i * (r / 7), 22, r / 14);
      g.fillRect(20 + i * (r / 7), r + 30, r / 14, 22);
    }
  });
  const S = 460;
  groundT.repeat.set(S / B, S / B);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(S, S), plain("#ffffff", { map: groundT }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  st.scene.add(ground);

  // Blocks are hashed from their grid position, so the city is endless and stable.
  const variants = Array.from({ length: 9 }, (_, v) => {
    const r = seeded(v + 3);
    const p: THREE.BufferGeometry[] = [];
    const solids: Solid[] = [];
    const wall = ["#ff9d7a", "#7fc8d8", "#ffd98a", "#f58fa8", "#c9b6f2", "#f1ead9"];
    const lot = (B - ROAD) / 2 - 3;
    if (v < 6) {
      const n = v % 3 === 0 ? 1 : 2;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (n === 2 && r() < 0.2) {
          for (let k = 0; k < 3; k++) p.push(treeGeo().translate((i - 0.5) * lot + r() * 6 - 3, 0, (j - 0.5) * lot + r() * 6 - 3));
          continue;
        }
        const w = n === 1 ? 19 : 9 + r() * 2.5, d = n === 1 ? 17 : 9 + r() * 2.5, hh = n === 1 ? 7 + r() * 5 : 5 + r() * 9;
        const x = n === 1 ? 0 : (i - 0.5) * lot * 1.05, z = n === 1 ? 0 : (j - 0.5) * lot * 1.05;
        p.push(towerGeo(w, hh, d, wall[(v + i * 2 + j) % 6], "#fff0b8", "#ddd3c4", v + i + j).translate(x, 0, z));
        solids.push({ x, z, hx: w / 2 + 0.2, hz: d / 2 + 0.2 });
      }
    } else if (v === 6) {
      p.push(soft(24, 0.3, 24, 0.1, "#79bf57", [0, 0.1, 0]), cyl(5, 5, 0.5, 24, "#f1ead9", [0, 0.3, 0]), cyl(4.4, 4.4, 0.56, 24, "#5fc7f0", [0, 0.31, 0]), cyl(0.6, 0.9, 2.2, 10, "#f1ead9", [0, 1.2, 0]));
      solids.push({ x: 0, z: 0, hx: 4.6, hz: 4.6 });
      for (let i = 0; i < 8; i++) p.push(treeGeo(i % 2 ? "#ff9fc0" : "#4fbf5b", i % 2 ? "#f57fa8" : "#3da34c").translate(Math.cos((i * TAU) / 8) * 10.5, 0, Math.sin((i * TAU) / 8) * 10.5));
    } else if (v === 7) {
      p.push(soft(25, 0.24, 25, 0.1, "#69707f", [0, 0.08, 0]));
      for (let i = 0; i < 5; i++) p.push(box(0.16, 0.05, 6, "#ffffff", [-9 + i * 4.4, 0.23, -7]), box(0.16, 0.05, 6, "#ffffff", [-9 + i * 4.4, 0.23, 7]));
      ([["sedan", "#4d9dff"], ["van", "#ffffff"], ["taxi", "#ffd23f"]] as [CarKind, string][]).forEach(([k, c], i) => {
        const z = i % 2 ? 7 : -7, x = -6.8 + i * 4.4;
        p.push(carGeo(k, c, "#ff5a36").translate(x, 0.2, z));
        solids.push({ x, z, hx: 1.1, hz: 2.4 });
      });
    } else {
      p.push(soft(20, 5, 11, 0.3, "#f1ead9", [0, 2.5, -4]), soft(21, 1.1, 12, 0.2, "#ff5a36", [0, 5.4, -4]), box(5, 0.7, 0.2, "#ffffff", [0, 5.4, 2.1]), soft(15, 0.6, 7, 0.2, "#ff5a36", [0, 4.6, 7.5]), cyl(0.3, 0.3, 4.4, 8, "#ffffff", [-6, 2.2, 7.5]), cyl(0.3, 0.3, 4.4, 8, "#ffffff", [6, 2.2, 7.5]), soft(1.2, 1.9, 0.9, 0.15, "#2f8bff", [-2, 0.95, 7.5]), soft(1.2, 1.9, 0.9, 0.15, "#2f8bff", [2, 0.95, 7.5]));
      solids.push({ x: 0, z: -4, hx: 10.2, hz: 5.7 }, { x: -2, z: 7.5, hx: 0.7, hz: 0.6 }, { x: 2, z: 7.5, hx: 0.7, hz: 0.6 });
    }
    return { g: bake(p), solids };
  });
  const vPools = variants.map((v) => new Pool(st.scene, () => mesh(v.g, mat.solid, true, true)));
  let blocks = new Map<string, Block & { v: number }>();
  const hash = (i: number, j: number) => Math.floor(seeded(((i * 73856093) ^ (j * 19349663)) + 11)() * 9);

  const copG = carGeo("police", "#fff"), swatG = carGeo("swat", "#fff");
  const copP = new Pool(st.scene, () => mesh(copG, mat.gloss));
  const swatP = new Pool(st.scene, () => mesh(swatG, mat.gloss));
  const cashG = bake([soft(1.5, 0.5, 0.8, 0.08, "#33c26b"), box(0.36, 0.54, 0.84, "#f4f1e8"), cyl(0.2, 0.2, 0.52, 12, "#1c8a48", [-0.48, 0.01, 0]), cyl(0.2, 0.2, 0.52, 12, "#1c8a48", [0.48, 0.01, 0])]);
  const cashP = new Pool(st.scene, () => mesh(cashG, mat.gloss));
  const kitG = bake([soft(1.3, 0.9, 0.7, 0.14, "#ffffff"), box(0.7, 0.24, 0.74, "#ff3b3b"), box(0.24, 0.7, 0.74, "#ff3b3b"), soft(0.6, 0.16, 0.2, 0.06, "#c5ccd8", [0, 0.52, 0])]);
  const kitP = new Pool(st.scene, () => mesh(kitG, mat.gloss));
  const beacon = [0, 1].map((i) => {
    const l = new THREE.PointLight(i ? "#2b7bff" : "#ff2b3d", 0, 26, 1.4);
    st.scene.add(l);
    return l;
  });
  // Skid marks: a ring buffer of flat quads.
  const SK = 500;
  const skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#23262e", transparent: true, opacity: 0.45, depthWrite: false }), SK);
  skid.frustumCulled = false;
  st.scene.add(skid);
  let ski = 0;
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3();
  const mark = (x: number, z: number, a: number, len: number) => {
    m4.compose(pos.set(x, 0.03 + (ski % 7) * 0.002, z), qt.setFromAxisAngle(up, a), one.set(1, 1, len));
    skid.setMatrixAt((ski = (ski + 1) % SK), m4);
    skid.instanceMatrix.needsUpdate = true;
  };

  const me = new THREE.Group();
  st.scene.add(me);
  let shown = "-";
  let x = 0, z = 0, a = 0, vx = 0, vz = 0, t = 0, hp = 3, dead = false, deadT = 0, cops: Cop[] = [], wait = 0, stars = 1, wrecks = 0, cash = 0, inv = 0, cx = 0, cz = 0, lean = 0, drops: { x: number; z: number; m: THREE.Mesh; kit: boolean }[] = [], dropT = 0, wreckP: { m: THREE.Mesh; pool: Pool; t: number; vy: number; sp: number }[] = [], botT = 0, botS = 0, siren = 0;

  const near: Solid[] = [];
  function stream() {
    const ci = Math.round(x / B), cj = Math.round(z / B);
    const keep = new Map<string, Block & { v: number }>();
    for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 2; j++) {
      const key = `${i},${j}`;
      let b = blocks.get(key);
      if (!b) {
        const v = hash(i, j);
        const ox = i * B + B / 2, oz = j * B + B / 2;
        b = { key, v, m: vPools[v].add(ox + ROAD / 2, 0, oz + ROAD / 2), solids: variants[v].solids.map((s) => ({ ...s, x: s.x + ox + ROAD / 2, z: s.z + oz + ROAD / 2 })) };
      }
      keep.set(key, b);
    }
    blocks.forEach((b, k) => keep.has(k) || vPools[b.v].remove(b.m));
    blocks = keep;
  }
  function solidAt(px: number, pz: number, r: number): Solid | null {
    const i = Math.floor((px - ROAD / 2) / B), j = Math.floor((pz - ROAD / 2) / B);
    near.length = 0;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const b = blocks.get(`${i + di},${j + dj}`);
      if (b) near.push(...b.solids);
    }
    return near.find((s) => Math.abs(px - s.x) < s.hx + r && Math.abs(pz - s.z) < s.hz + r) ?? null;
  }
  function boom(px: number, pz: number) {
    st.bits.burst(px, 1, pz, ["#ffb01f", "#ff5a36", "#ffe37a", "#3a3f4c"], 34, 13, 0.7, 1);
    for (let i = 0; i < 7; i++) st.bits.one(px + rand(-1, 1), 1.4, pz + rand(-1, 1), rand(-2, 2), rand(3, 6), rand(-2, 2), i % 2 ? "#565d6b" : "#3a3f4c", 1.4, 1.5, -1, 1.5);
    st.shake = Math.max(st.shake, 0.55);
    h.sound.boom();
  }
  function wreck(c: Cop) {
    cops.splice(cops.indexOf(c), 1);
    boom(c.x, c.z);
    wreckP.push({ m: c.m, pool: c.pool, t: 0, vy: 9, sp: rand(-5, 5) });
    if (dead) return;
    wrecks++;
    const n = c.swat ? 3 : 1;
    for (let i = 0; i < n; i++) dropAt(c.x + rand(-2, 2), c.z + rand(-2, 2), false);
    h.toast(c.swat ? "SWAT van wrecked! +150" : pick(["Busted a cop! +50", "Wrecked! +50", "Nice juke! +50"]));
  }
  function dropAt(px: number, pz: number, kit: boolean) {
    if (solidAt(px, pz, 0.8)) return;
    drops.push({ x: px, z: pz, kit, m: (kit ? kitP : cashP).add(px, 1, pz) });
  }
  function hurt() {
    if (inv > 0 || dead) return;
    hp--;
    inv = 1.3;
    st.shake = 0.5;
    h.sound.thud(1.4);
    st.bits.burst(x, 1, z, ["#ffb01f", "#ffffff", "#3a3f4c"], 18, 9, 0.3, 0.6);
    if (hp <= 0) {
      dead = true;
      deadT = 0;
      boom(x, z);
      h.sound.engine(0, 0);
      h.over("Busted!");
    } else h.toast(hp === 1 ? "One more hit!" : "Ouch!");
  }
  function spawnCop() {
    const swat = stars >= 3 && Math.random() < 0.13 + stars * 0.04;
    for (let k = 0; k < 14; k++) {
      const ang = rand(0, TAU), d = rand(44, 58);
      // Start on a road, off screen.
      let px = x + Math.cos(ang) * d, pz = z + Math.sin(ang) * d;
      if (Math.random() < 0.5) px = Math.round((px - ROAD / 2) / B) * B + ROAD / 2 + 1.2;
      else pz = Math.round((pz - ROAD / 2) / B) * B + ROAD / 2 + 1.2;
      if (solidAt(px, pz, 2.6) || Math.hypot(px - x, pz - z) < 34) continue;
      const pool = swat ? swatP : copP;
      const an = Math.atan2(x - px, z - pz);
      cops.push({ x: px, z: pz, a: an, vx: 0, vz: 0, hp: swat ? 3 : 1, top: (swat ? 21 : 23.5) + stars * 0.9 + rand(-1, 1.5), turn: swat ? 1.7 : 2.2 + rand(0, 0.7), swat, pool, m: pool.add(px, 0, pz, an + Math.PI), stuck: 0 });
      return;
    }
  }
  function reset() {
    cops.forEach((c) => c.pool.remove(c.m));
    wreckP.forEach((c) => c.pool.remove(c.m));
    drops.forEach((d) => (d.kit ? kitP : cashP).remove(d.m));
    blocks.forEach((b) => vPools[b.v].remove(b.m));
    blocks = new Map();
    cops = [];
    wreckP = [];
    drops = [];
    x = cx = ROAD / 2 + 1.2;
    z = cz = B * 0.6;
    a = Math.PI;
    vx = 0;
    vz = -14;
    t = deadT = wrecks = cash = inv = lean = botT = botS = siren = 0;
    wait = 1.5;
    dropT = 1;
    hp = 3;
    stars = 1;
    dead = false;
    m4.makeScale(0, 0, 0);
    for (let i = 0; i < SK; i++) skid.setMatrixAt(i, m4);
    skid.instanceMatrix.needsUpdate = true;
    if (shown !== h.skin) {
      me.clear();
      const [k, c, b] = CARS[h.skin] ?? CARS.hustler;
      const m = mesh(carGeo(k, c, b), mat.gloss);
      m.rotation.y = Math.PI;
      me.add(m);
      shown = h.skin;
    }
    stream();
  }
  /** Look down several headings and take the one with the most room. */
  function bot(dt: number) {
    if ((botT -= dt) > 0) return botS;
    botT = 0.07;
    let best = -1e9;
    for (const k of [0, -0.35, 0.35, -0.75, 0.75, -1.25, 1.25, -1.8, 1.8]) {
      const an = a + k;
      let sc = -Math.abs(k) * 5;
      for (let d = 4; d < 40; d += 3) {
        const px = x + Math.sin(an) * d, pz = z + Math.cos(an) * d;
        if (solidAt(px, pz, 2.2)) {
          sc -= (44 - d) * 2.4;
          break;
        }
        for (const c of cops) if (Math.hypot(c.x + c.vx * d * 0.03 - px, c.z + c.vz * d * 0.03 - pz) < 4) sc -= 13;
        for (const o of drops) if (Math.hypot(o.x - px, o.z - pz) < 3) sc += 5;
      }
      if (sc > best) {
        best = sc;
        botS = clamp(k * 2.4, -1, 1);
      }
    }
    return botS;
  }
  return {
    reset,
    update(dt) {
      t += dt;
      inv -= dt;
      for (const w of [...wreckP]) {
        w.t += dt;
        w.vy -= 26 * dt;
        w.m.position.y = Math.max(w.t > 0.9 ? 0.75 : 0, w.m.position.y + w.vy * dt);
        if (w.t < 0.75) w.m.rotation.z += w.sp * dt;
        else w.m.rotation.z = Math.PI;
        if (Math.random() < 0.12) st.bits.one(w.m.position.x, 1.4, w.m.position.z, rand(-0.6, 0.6), rand(2, 4), 0, "#4a5160", 0.9, 1.3, -1, 1.4);
        if (w.t > 5) {
          w.pool.remove(w.m);
          wreckP.splice(wreckP.indexOf(w), 1);
        }
      }
      if (dead) {
        deadT += dt;
        if (Math.random() < 0.4) st.bits.one(x, 1.2, z, rand(-1, 1), rand(3, 5), 0, pick(["#ff8a1f", "#4a5160"]), 1, 1.2, -1, 1.4);
      } else {
        const i = h.input;
        // Heading grows anticlockwise when viewed from above, hence the sign.
        const steer = h.auto ? bot(dt) : -clamp(i.axis + i.side, -1, 1);
        const drift = h.auto ? 0 : i.held("Space", "ArrowDown", "KeyS") ? 1 : 0;
        const top = 25 + Math.min(5, t * 0.05);
        a += steer * (2.65 + drift * 1.1) * dt;
        const fx = Math.sin(a), fz = Math.cos(a);
        const f = vx * fx + vz * fz;
        const sx = vx - fx * f, sz = vz - fz * f;
        const nf = f + (top * (1 - drift * 0.25) - f) * ease(1.7, dt);
        const grip = Math.exp(-(drift ? 1.6 : 3.4) * dt);
        vx = fx * nf + sx * grip;
        vz = fz * nf + sz * grip;
        const slip = Math.hypot(sx, sz);
        if (slip > 5) {
          for (const o of [-0.8, 0.8]) mark(x + Math.cos(a) * o - fx * 1.3, z - Math.sin(a) * o - fz * 1.3, Math.atan2(vx, vz), Math.hypot(vx, vz) * dt * 1.5);
          if (Math.random() < 0.5) st.bits.one(x - fx * 1.8, 0.35, z - fz * 1.8, rand(-1, 1), rand(0.5, 1.6), rand(-1, 1), "#f1f3f7", 0.55, 0.7, -0.5, 1.6);
        }
        lean += (steer * 0.1 - lean) * ease(8, dt);
        x += vx * dt;
        z += vz * dt;
        const s = solidAt(x, z, 1.05);
        if (s) {
          const ox = s.hx + 1.05 - Math.abs(x - s.x), oz = s.hz + 1.05 - Math.abs(z - s.z);
          const hit = ox < oz ? Math.abs(vx) : Math.abs(vz);
          if (ox < oz) {
            x += Math.sign(x - s.x) * ox;
            vx *= -0.35;
          } else {
            z += Math.sign(z - s.z) * oz;
            vz *= -0.35;
          }
          if (hit > 13) hurt();
          else st.bits.burst(x, 0.8, z, ["#ffd23f"], 2, 5, 0.14, 0.3);
        }
        const ns = Math.min(5, 1 + Math.floor(t / 22));
        if (ns > stars) {
          stars = ns;
          h.toast("★".repeat(stars) + " Wanted", true);
          h.sound.whoosh();
        }
        if ((wait -= dt) < 0 && cops.length < 2 + stars * 1.6) {
          spawnCop();
          wait = Math.max(0.6, 2.6 - stars * 0.4);
        }
        if ((dropT -= dt) < 0) {
          dropT = rand(1.2, 2.4);
          const an = a + rand(-1, 1), d = rand(24, 42);
          dropAt(x + Math.sin(an) * d, z + Math.cos(an) * d, hp < 3 && Math.random() < 0.13);
        }
        h.score(t * 10 + wrecks * 50 + cash * 20);
        h.stat(`${"♥".repeat(Math.max(0, hp))} ${"★".repeat(stars)}`);
        if (!h.auto) {
          h.sound.engine(clamp(Math.hypot(vx, vz) / 38, 0, 1), 0.04);
          if ((siren -= dt) < 0 && cops.length) {
            siren = 0.42;
            h.sound.tone(Math.floor(t / 0.42) % 2 ? 760 : 570, 0.4, { type: "sine", vol: 0.035 });
          }
        }
      }
      for (const c of [...cops]) {
        if (!cops.includes(c)) continue;
        const d = Math.hypot(x - c.x, z - c.z);
        const lead = clamp(d / 40, 0, 0.8);
        let want = Math.atan2(x + vx * lead - c.x, z + vz * lead - c.z);
        // Whiskers: slide round corners when a wall is dead ahead (weaker at close range, so they can be baited).
        if (d > 12)
          for (const k of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
            const an = want + k;
            if (!solidAt(c.x + Math.sin(an) * 7, c.z + Math.cos(an) * 7, 1.3) && !solidAt(c.x + Math.sin(an) * 13, c.z + Math.cos(an) * 13, 1.1)) {
              want = an;
              break;
            }
          }
        const da = ((want - c.a + Math.PI * 3) % TAU) - Math.PI;
        c.a += clamp(da, -c.turn * dt, c.turn * dt);
        const fx = Math.sin(c.a), fz = Math.cos(c.a);
        const f = c.vx * fx + c.vz * fz;
        const nf = f + ((dead ? 0 : c.top) - f) * ease(1.5, dt);
        const g = Math.exp(-3 * dt);
        c.vx = fx * nf + (c.vx - fx * f) * g;
        c.vz = fz * nf + (c.vz - fz * f) * g;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        const sp = Math.hypot(c.vx, c.vz);
        c.m.position.set(c.x, 0, c.z);
        c.m.rotation.set(0, c.a + Math.PI, clamp(da, -1, 1) * 0.06);
        if (d > 95) {
          c.pool.remove(c.m);
          cops.splice(cops.indexOf(c), 1);
          continue;
        }
        const s = solidAt(c.x, c.z, 1.05);
        if (s) {
          if (sp > 12 && --c.hp <= 0) {
            wreck(c);
            continue;
          }
          const ox = s.hx + 1.1 - Math.abs(c.x - s.x), oz = s.hz + 1.1 - Math.abs(c.z - s.z);
          if (ox < oz) {
            c.x += Math.sign(c.x - s.x) * ox;
            c.vx *= -0.5;
          } else {
            c.z += Math.sign(c.z - s.z) * oz;
            c.vz *= -0.5;
          }
          if ((c.stuck += dt) > 1.2) c.a += 1.5;
        }
        for (const o of [...cops]) {
          if (o === c) continue;
          const dx = o.x - c.x, dz = o.z - c.z, dd = Math.hypot(dx, dz);
          if (dd < 2.5) {
            const rel = Math.hypot(o.vx - c.vx, o.vz - c.vz);
            if (rel > 10) {
              if (--o.hp <= 0) wreck(o);
              if (--c.hp <= 0) {
                wreck(c);
                break;
              }
            } else {
              const n = 1 / (dd || 1);
              c.x -= dx * n * 0.12;
              c.z -= dz * n * 0.12;
            }
          }
        }
        if (!cops.includes(c) || dead) continue;
        for (const w of wreckP) if (w.t > 0.5 && sp > 14 && Math.hypot(w.m.position.x - c.x, w.m.position.z - c.z) < 2.6 && --c.hp <= 0) {
          wreck(c);
          break;
        }
        if (cops.includes(c) && d < (c.swat ? 2.9 : 2.5)) {
          const n = 1 / (d || 1);
          vx += (x - c.x) * n * 9;
          vz += (z - c.z) * n * 9;
          c.vx -= (x - c.x) * n * 9;
          c.vz -= (z - c.z) * n * 9;
          const invul = inv > 0;
          hurt();
          if (!invul && --c.hp <= 0) wreck(c);
        }
      }
      for (const d of [...drops]) {
        d.m.position.y = 1 + Math.sin(t * 4 + d.x) * 0.2;
        d.m.rotation.y = t * 2.4;
        const dd = Math.hypot(d.x - x, d.z - z);
        if (dd < 2.6 && !dead) {
          if (d.kit) {
            hp = Math.min(3, hp + 1);
            h.toast("Repaired!");
            h.sound.winner();
          } else {
            cash++;
            h.coin(2);
            h.sound.coin(cash % 8);
          }
          st.bits.burst(d.x, 1.2, d.z, d.kit ? ["#ffffff", "#ff3b3b"] : ["#33c26b", "#d7f5c8"], 14, 7, 0.26, 0.6);
        } else if (dd < 75) continue;
        (d.kit ? kitP : cashP).remove(d.m);
        drops.splice(drops.indexOf(d), 1);
      }
      stream();
    },
    draw(dt) {
      me.position.set(x, dead ? Math.max(0, Math.sin(Math.min(1, deadT * 1.6) * 3.14) * 2) : 0, z);
      me.rotation.set(0, a, dead ? Math.min(Math.PI, deadT * 5) : lean);
      if (dead && deadT > 0.62) me.position.y = 1.45;
      me.visible = inv <= 0 || dead || Math.floor(t * 16) % 2 === 0;
      const c = cops[0];
      beacon.forEach((l, i) => {
        const on = c && Math.floor(t * 7) % 2 === i;
        l.intensity = on ? 160 : 0;
        if (c) l.position.set(c.x, 3, c.z);
      });
      ground.position.set(Math.round(x / B) * B, 0, Math.round(z / B) * B);
      // Texture origin sits on the plane corner; line roads up with world block multiples.
      groundT.offset.set((((-S / 2) / B) % 1) - 0.006, 0);
      const k = ease(5, dt || 0.016);
      cx += (x + vx * 0.34 - cx) * k;
      cz += (z + vz * 0.34 - cz) * k;
      const zoom = st.cam.aspect < 1 ? 1.12 : 1;
      st.cam.position.set(cx, 42 * zoom, cz + 25 * zoom);
      st.cam.lookAt(cx, 0, cz - 1.5);
      st.follow(cx, 0, cz - 4);
      st.render(dt);
    },
    revive() {
      dead = false;
      hp = 2;
      inv = 3;
      for (const c of [...cops]) if (Math.hypot(c.x - x, c.z - z) < 30) wreck(c);
      vx = Math.sin(a) * 14;
      vz = Math.cos(a) * 14;
    },
    poster() {
      cops.forEach((c) => c.pool.remove(c.m));
      cops = [];
      drops.forEach((d) => (d.kit ? kitP : cashP).remove(d.m));
      drops = [];
      const px = ROAD / 2, pz = B * 1.5 + ROAD / 2;
      x = px;
      z = pz;
      a = Math.PI + 0.45;
      vx = vz = 0;
      stream();
      this.draw(0);
      const add = (g: THREE.BufferGeometry, ox: number, oz: number, an: number) => {
        const m = mesh(g, mat.gloss);
        m.position.set(px + ox, 0, pz + oz);
        m.rotation.y = an;
        st.scene.add(m);
      };
      add(copG, -2.9, 7.6, 0.12);
      add(copG, 2.4, 9.2, -0.1);
      add(swatG, -0.6, 15.5, 0.05);
      me.position.set(px + 0.3, 0.1, pz);
      me.rotation.set(0, a, 0.06);
      me.visible = true;
      for (let i = 0; i < 26; i++) st.bits.one(px + rand(-1.6, 1.6), rand(0.1, 0.9), pz + rand(1.8, 4.4), rand(-1, 1), rand(0.2, 1), 1, "#f4f6fa", rand(0.3, 0.75), 2, 0);
      for (let i = 0; i < 16; i++) st.bits.one(px + rand(-3, 3), rand(1, 4.2), pz + rand(-1, 5), 0, 0, 0, "#33c26b", rand(0.25, 0.45), 2, 0);
      st.bits.update(0.05);
      st.cam.fov = 44;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(px + 4.6, 2.5, pz - 6.2);
      st.cam.lookAt(px, 1.1, pz + 1.6);
      st.follow(px, 0, pz + 5);
      st.sun.position.set(px + 18, 26, pz - 16);
      beacon[0].position.set(px - 3, 3, pz + 6);
      beacon[0].intensity = 90;
      beacon[1].position.set(px + 3, 3, pz + 8);
      beacon[1].intensity = 120;
      st.r.render(st.scene, st.cam);
    },
    resize: (w, hh, d) => st.resize(w, hh, d),
    destroy: () => st.destroy(),
  };
}
