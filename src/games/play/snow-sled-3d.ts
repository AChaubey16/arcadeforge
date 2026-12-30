import { Kid, Pool, Stage, THREE, bake, ball, box, cyl, mat, mesh, pineGeo, plain, rock, slab, soft, type Outfit } from "../kit/three";
import { clamp, ease, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 116, root: 36, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 1, 2, -1, 1, 0, -1, 2, -1, 3, 2, -1, 1, 0, -1], beat: "soft" };

const SLEDS: Record<string, [string, string]> = { classic: ["#d9412b", "#b9793f"], comet: ["#2f8bff", "#dff4ff"], candy: ["#ff6fae", "#ffffff"], gold: ["#ffc21a", "#7a4a12"] };
const RIDER: Outfit = { skin: "#ffcfa3", hair: "#8d4a22", top: "#12a37f", trim: "#ffd23f", legs: "#28406e", shoes: "#3a2a20" };
const CH = 40;
const HALF = 17;
type Kind = "tree" | "rock" | "man" | "log" | "gift" | "ramp" | "cabin";
interface Thing {
  k: Kind;
  s: number;
  x: number;
  r: number;
  m: THREE.Mesh;
  pool: Pool;
  near?: boolean;
}
const hill = (x: number, s: number) => Math.sin(s * 0.045) * 0.9 + Math.sin(x * 0.23 + s * 0.031) * 0.55 + Math.sin(s * 0.13 + x * 0.1) * 0.22 + Math.max(0, Math.abs(x) - 13) ** 1.6 * 0.12;

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#3f8ee8", "#ffe3cf"], fog: [55, 175], fov: 60, bend: [0, 0.0022], sun: { color: "#ffe2b8", power: 2.7, dir: [-16, 17, -9], area: 32 }, ambient: { sky: "#cfe4ff", ground: "#b7c2ea", power: 1.75 } });
  const snow = plain("#f3f8ff", { roughness: 0.75 });
  const world = new THREE.Group();
  st.scene.add(world);
  const chunks = Array.from({ length: 7 }, () => {
    const g = new THREE.PlaneGeometry(90, CH, 60, 24);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, snow);
    m.receiveShadow = true;
    m.frustumCulled = false;
    world.add(m);
    return { m, at: 0, base: g.attributes.position.array.slice() };
  });
  function shape(c: (typeof chunks)[0]) {
    const p = c.m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, hill(c.base[i * 3], c.at - c.base[i * 3 + 2]));
    p.needsUpdate = true;
    c.m.geometry.computeVertexNormals();
    // Match normals across chunk seams.
    const n = c.m.geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const X = c.base[i * 3], S = c.at - c.base[i * 3 + 2];
      const v = new THREE.Vector3(hill(X - 0.3, S) - hill(X + 0.3, S), 0.6, hill(X, S + 0.3) - hill(X, S - 0.3)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    c.m.position.z = -c.at;
  }

  const giftG = ["#ff3b5c", "#2f8bff", "#ffc21a", "#8a3ffc"].map((c, i) => {
    const r = ["#ffd23f", "#ffffff", "#ff3b5c", "#7ce7ff"][i];
    return bake([soft(0.95, 0.8, 0.95, 0.1, c, [0, 0.4, 0]), box(0.2, 0.83, 0.98, r, [0, 0.4, 0]), box(0.98, 0.83, 0.2, r, [0, 0.4, 0]), ball(0.17, r, [-0.15, 0.9, 0], [1.3, 0.8, 0.7]), ball(0.17, r, [0.15, 0.9, 0], [1.3, 0.8, 0.7])]);
  });
  const G: Record<Kind, THREE.BufferGeometry[]> = {
    tree: [pineGeo(true, 1), pineGeo(true, 1.25), pineGeo(true, 0.85)],
    rock: [bake([rock(1.1, "#7f8aa3", [0, 0.5, 0], [0.4, 0.2, 0]), rock(0.8, "#96a1b8", [0.9, 0.3, 0.3]), rock(0.95, "#ffffff", [0, 0.98, 0], [0.4, 0.2, 0], [0.95, 0.45, 0.95])])],
    man: [bake([ball(0.85, "#ffffff", [0, 0.7, 0], undefined, 18), ball(0.62, "#ffffff", [0, 1.75, 0], undefined, 18), ball(0.45, "#ffffff", [0, 2.55, 0], undefined, 18), cyl(0.02, 0.09, 0.5, 8, "#ff8a1f", [0, 2.52, 0.62], [Math.PI / 2, 0, 0]), ball(0.06, "#1a1626", [-0.16, 2.66, 0.4]), ball(0.06, "#1a1626", [0.16, 2.66, 0.4]), cyl(0.3, 0.3, 0.45, 14, "#1f2433", [0, 3.1, 0]), cyl(0.52, 0.52, 0.07, 14, "#1f2433", [0, 2.9, 0]), cyl(0.5, 0.5, 0.18, 14, "#ff3b3b", [0, 2.18, 0]), box(0.2, 0.7, 0.1, "#ff3b3b", [0.25, 1.85, 0.55]), cyl(0.04, 0.05, 1.1, 5, "#6d4a32", [-0.95, 2, 0], [0, 0, 1]), cyl(0.04, 0.05, 1.1, 5, "#6d4a32", [0.95, 2, 0], [0, 0, -1])])],
    log: [bake([cyl(0.5, 0.5, 4.6, 12, "#7a4e30", [0, 0.45, 0], [0, 0, Math.PI / 2]), cyl(0.42, 0.42, 4.64, 12, "#e0b683", [0, 0.45, 0], [0, 0, Math.PI / 2]), soft(3.6, 0.3, 0.8, 0.14, "#ffffff", [0, 0.92, 0])])],
    gift: giftG,
    ramp: [bake([slab([[-2.6, -0.4], [2.6, -0.4], [2.6, 1.7]], 5, 0.05, "#7cc4ff"), slab([[-2.2, -0.2], [2.62, 1.55], [2.62, 1.85], [-2.6, -0.2]], 4.2, 0.05, "#ffffff"), box(0.3, 0.3, 0.3, "#ff3b3b", [-2.3, 1.9, -2.5]), box(0.3, 0.3, 0.3, "#ff3b3b", [2.3, 1.9, -2.5])])],
    cabin: [bake([soft(5, 2.8, 4.4, 0.1, "#9a5f38", [0, 1.4, 0]), ...[0.6, 1.2, 1.8, 2.4].map((y) => box(5.06, 0.08, 4.46, "#75431f", [0, y, 0])), slab([[-3, 2.6], [3, 2.6], [0, 4.9]], 5.8, 0.1, "#ffffff").rotateY(Math.PI / 2), box(1, 1.7, 0.1, "#5a3014", [0, 0.9, 2.26]), box(0.9, 0.9, 0.1, "#ffe08a", [-1.6, 1.6, 2.26]), box(0.9, 0.9, 0.1, "#ffe08a", [1.6, 1.6, 2.26]), box(0.8, 1.6, 0.8, "#8b8f9e", [1.5, 4.6, 0]), box(0.95, 0.25, 0.95, "#ffffff", [1.5, 5.4, 0])])],
  };
  const pools = Object.fromEntries((Object.keys(G) as Kind[]).map((k) => [k, G[k].map((g) => new Pool(world, () => mesh(g, k === "tree" || k === "rock" ? mat.flat : mat.solid, true, k !== "gift")))])) as Record<Kind, Pool[]>;

  const rider = new THREE.Group();
  const kid = new Kid(RIDER);
  kid.sit();
  kid.root.position.set(0, -0.12, 0.25);
  const scarf = mesh(bake([soft(0.22, 0.12, 0.9, 0.05, "#ff3b3b", [0.1, 1.42, 0.75])]));
  let sled = new THREE.Mesh();
  rider.add(kid.root, scarf);
  st.scene.add(rider);
  let shown = "-";
  const flakes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: "#ffffff", size: 0.16, transparent: true, opacity: 0.9 }));
  const fp = new Float32Array(420 * 3);
  for (let i = 0; i < fp.length; i += 3) fp.set([rand(-26, 26), rand(-4, 18), rand(-48, 8)], i);
  flakes.geometry.setAttribute("position", new THREE.BufferAttribute(fp, 3));
  flakes.frustumCulled = false;
  st.scene.add(flakes);
  // Two grooves behind the runners.
  const TR = 60;
  const trail = [-0.42, 0.42].map((off) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TR * 6), 3));
    const ix: number[] = [];
    for (let i = 0; i < TR - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#a9c2ee", transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    st.scene.add(m);
    return { m, off, pts: [] as [number, number, number][] };
  });

  let things: Thing[] = [];
  let s = 0, x = 0, y = 0, vx = 0, vy = 0, sp = 0, t = 0, gen = 0, dead = false, deadT = 0, air = false, airT = 0, gifts = 0, safe = 0, spin = 0, camX = 0, camY = 0, bonus = 0, tilt = 0, hold = 0;
  function put(k: Kind, at: number, px: number, ry = 0, sc = 1) {
    const pool = pick(pools[k]);
    const m = pool.add(px, hill(px, at) - (k === "tree" ? 0.15 : 0.05), -at, ry, sc);
    things.push({ k, s: at, x: px, r: { tree: 0.62, rock: 1.35, man: 0.85, log: 2.3, gift: 0.9, ramp: 2.4, cabin: 2.9 }[k] * sc, m, pool });
  }
  function generate() {
    while (gen < s + 190) {
      gen += Math.max(6.5, 12 - gen / 260);
      for (const sd of [-1, 1]) {
        put("tree", gen + rand(-3, 3), sd * rand(HALF - 0.5, HALF + 3), rand(0, 6), rand(1, 1.6));
        put("tree", gen + rand(-3, 3), sd * rand(HALF + 4, HALF + 17), rand(0, 6), rand(1.1, 2));
      }
      if (gen < 45) continue;
      const r = Math.random();
      if (r < 0.1) {
        const px = rand(-9, 9);
        put("ramp", gen, px);
        for (let i = 0; i < 3; i++) put("gift", gen + 11 + i * 4.5, px);
        gen += 26;
        continue;
      }
      if (r < 0.15) {
        put("cabin", gen + 3, pick([-1, 1]) * rand(7, 12), rand(-0.3, 0.3));
        gen += 6;
      } else {
        const n = 1 + Math.floor(rand(0, 2.2 + gen / 900));
        for (let i = 0; i < Math.min(n, 4); i++) {
          const q = Math.random();
          put(q < 0.6 ? "tree" : q < 0.8 ? "rock" : q < 0.9 ? "man" : "log", gen + rand(-2.5, 2.5), rand(-14, 14), q < 0.6 ? rand(0, 6) : 0, q < 0.6 ? rand(0.8, 1.2) : 1);
        }
      }
      if (Math.random() < 0.42) put("gift", gen + 3.5, rand(-12, 12), rand(-0.5, 0.5));
    }
  }
  const drop = (o: Thing) => {
    o.pool.remove(o.m);
    things.splice(things.indexOf(o), 1);
  };
  function reset() {
    things.forEach((o) => o.pool.remove(o.m));
    things = [];
    s = x = vx = vy = t = gen = deadT = airT = gifts = safe = spin = camX = bonus = tilt = hold = 0;
    sp = 15;
    y = camY = hill(0, 0);
    dead = air = false;
    st.bend(0, 0.0022);
    chunks.forEach((c, i) => {
      c.at = i * CH - 10;
      shape(c);
    });
    trail.forEach((l) => (l.pts = []));
    if (shown !== h.skin) {
      rider.remove(sled);
      const [a, b] = SLEDS[h.skin] ?? SLEDS.classic;
      const p: THREE.BufferGeometry[] = [];
      for (let i = -1; i <= 1; i++) p.push(soft(0.32, 0.09, 2.0, 0.04, b, [i * 0.34, 0.42, 0]));
      for (const e of [-0.42, 0.42]) p.push(soft(0.09, 0.09, 2.1, 0.04, a, [e, 0.08, 0.1]), soft(0.09, 0.09, 0.6, 0.04, a, [e, 0.26, -1.12], [0.75, 0, 0]), box(0.07, 0.34, 0.08, a, [e, 0.24, 0.6]), box(0.07, 0.34, 0.08, a, [e, 0.24, -0.4]));
      p.push(soft(0.98, 0.09, 0.09, 0.04, a, [0, 0.46, -1.2]));
      sled = mesh(bake(p), mat.gloss);
      rider.add(sled);
      shown = h.skin;
    }
    generate();
  }
  function die() {
    if (dead || safe > 0) return;
    dead = true;
    deadT = 0;
    vy = 7;
    st.shake = 0.5;
    h.sound.thud();
    h.sound.noise(0.5, { f: 900, vol: 0.4 });
    st.bits.burst(x, y + 0.8, 0, ["#ffffff", "#dbe9ff"], 44, 9, 0.55, 1);
    h.over("Snowed under!");
  }
  function bot() {
    let best = 1e9, bx = x;
    for (let c = -13; c <= 13; c += 0.65) {
      let cost = Math.abs(c - x) * 0.35 + Math.abs(c) * 0.03;
      for (const o of things) {
        const d = o.s - s;
        if (d < -1 || d > sp * 1.7) continue;
        const at = x + clamp(c - x, -d * 0.42, d * 0.42);
        const gap = Math.abs(o.x - at) - o.r;
        if (o.k === "gift") cost -= gap < 0.3 ? 5 : 0;
        else if (o.k === "ramp") cost -= gap < -1 ? 3 : 0;
        else if (gap < 1.25) cost += (1.9 - gap) * 40 * (1.2 - d / (sp * 1.9));
      }
      if (cost < best) {
        best = cost;
        bx = c;
      }
    }
    return clamp((bx - x) * 0.6 - vx * 0.08, -1, 1);
  }
  return {
    reset,
    update(dt) {
      t += dt;
      if (dead) {
        deadT += dt;
        vy -= 20 * dt;
        y = Math.max(hill(x, s) + 0.2, y + vy * dt);
        s += sp * dt * Math.max(0, 0.5 - deadT);
        return;
      }
      const i = h.input;
      const steer = h.auto ? bot() : clamp(i.axis + (i.down ? clamp((i.x - h.w / 2) / (h.w * 0.2), -1, 1) : 0), -1, 1);
      hold = h.auto ? 0 : hold;
      sp = Math.min(40, sp + dt * 0.34);
      safe -= dt;
      vx += (steer * (8 + sp * 0.36) - vx) * ease(air ? 1.6 : 6.5, dt);
      x = clamp(x + vx * dt, -HALF + 1.2, HALF - 1.2);
      s += sp * dt;
      const g = hill(x, s);
      if (air) {
        airT += dt;
        vy -= 20 * dt;
        y += vy * dt;
        spin += dt * 6.4;
        if (y <= g) {
          air = false;
          y = g;
          spin = 0;
          h.sound.land();
          st.bits.burst(x, y + 0.1, 0, ["#ffffff", "#e6f0ff"], 18, 6, 0.4, 0.6);
          if (airT > 0.55) {
            const b = Math.round(airT * 100);
            bonus += b;
            h.toast(`Big air +${b}`);
          }
        }
      } else y = g;
      for (const o of [...things]) {
        const d = o.s - s;
        if (d < (o.k === "tree" || o.k === "cabin" ? -5 : -3)) {
          drop(o);
          continue;
        }
        const dx = Math.abs(o.x - x);
        if (o.k === "gift") {
          o.m.rotation.y += dt * 2;
          if (Math.abs(d) < 1.4 && dx < 1.35 && Math.abs(y - o.m.position.y) < 4.2) {
            gifts++;
            h.coin(2);
            h.sound.coin(gifts % 8);
            st.bits.burst(o.x, y + 1, 0, ["#ff3b5c", "#ffd23f", "#2f8bff", "#ffffff"], 18, 7, 0.24, 0.8);
            drop(o);
          }
        } else if (o.k === "ramp") {
          if (!air && Math.abs(d) < 2.4 && dx < 2.1) {
            y = g + ((s - o.s + 2.6) / 5.2) * 1.8;
            if (s > o.s + 1.3) {
              air = true;
              airT = 0;
              vy = 9 + sp * 0.12;
              h.sound.jump();
              h.sound.whoosh();
            }
          }
        } else {
          const depth = o.k === "cabin" ? 2.4 : o.k === "log" ? 0.6 : o.r;
          const tall = o.k === "log" || o.k === "rock" ? 1 : 3.4;
          if (Math.abs(d) < depth + 0.4 && dx < o.r + 0.32 && y - hill(x, s) < tall) die();
          else if (!o.near && d < 0 && dx < o.r + 1.5) {
            o.near = true;
            bonus += 15;
            h.toast("Close call +15");
            h.sound.whoosh();
          }
        }
        if (dead) return;
      }
      if (!air) for (let k = 0; k < 2; k++) st.bits.one(x + rand(-0.5, 0.5), y + 0.1, 0.9, vx * 0.25 + rand(-1.5, 1.5) - Math.sign(vx) * Math.abs(vx) * 0.4, rand(1, 3.4), sp * 0.4, "#ffffff", 0.24, 0.5, 9);
      generate();
      for (const c of chunks)
        if (c.at < s - CH) {
          c.at += CH * chunks.length;
          shape(c);
        }
      h.score(s + gifts * 25 + bonus);
      h.stat(`Gifts ${gifts}`);
      tilt += (vx * 0.045 - tilt) * ease(9, dt);
    },
    draw(dt) {
      world.position.z = s;
      const slope = (hill(x, s + 0.8) - hill(x, s - 0.8)) / 1.6;
      rider.position.set(x, y, 0);
      rider.rotation.set(Math.atan(slope) + (air ? 0.22 : 0), -vx * 0.05, -tilt);
      if (air) rider.rotation.y += airT > 0.12 ? spin : 0;
      if (dead) {
        rider.rotation.set(deadT * 7, deadT * 4, 0);
        if (deadT > 0.9) rider.rotation.set(1.4, 3.6, 0);
      }
      rider.visible = safe <= 0 || Math.floor(t * 14) % 2 === 0;
      kid.arms.forEach((a, i) => a.rotation.set(air ? 2.6 : 0.95, 0, (i ? 1 : -1) * (air ? 0.5 : 0.12)));
      kid.head.rotation.z = -tilt * 0.4;
      scarf.rotation.y = Math.sin(t * 13) * 0.12;
      for (const l of trail) {
        if (dt) {
          l.pts.forEach((p) => (p[2] += sp * dt));
          if (!l.pts.length || l.pts[0][2] > 0.35) l.pts.unshift([x + l.off, air ? -99 : hill(x + l.off, s) + 0.05, 0]);
          l.pts.length = Math.min(l.pts.length, TR);
        }
        const p = l.m.geometry.attributes.position;
        for (let i = 0; i < TR; i++) {
          const q = l.pts[Math.min(i, l.pts.length - 1)] ?? [0, -99, 0];
          p.setXYZ(i * 2, q[0] - 0.09, q[1], q[2]);
          p.setXYZ(i * 2 + 1, q[0] + 0.09, q[1], q[2]);
        }
        p.needsUpdate = true;
      }
      const f = flakes.geometry.attributes.position;
      for (let i = 0; i < f.count; i++) {
        let z = f.getZ(i) + sp * dt * 0.8, yy = f.getY(i) - dt * 2.2;
        if (z > 9) z -= 57;
        if (yy < -4) yy += 22;
        f.setXYZ(i, f.getX(i) + Math.sin(t + i) * dt * 0.7, yy, z);
      }
      f.needsUpdate = true;
      flakes.position.set(camX, camY, 0);
      const k = dt || 0.016;
      camX += (x * 0.86 - camX) * ease(7, k);
      camY += (y - camY) * ease(5, k);
      st.cam.position.set(camX, camY + 5, 8.2);
      st.cam.lookAt(camX + vx * 0.06, camY + 0.7, -9);
      st.follow(x * 0.5, camY, -12);
      st.render(dt);
    },
    revive() {
      dead = false;
      safe = 2.5;
      y = hill(x, s);
      for (const o of [...things]) if (o.k !== "gift" && Math.abs(o.x) < 15 && o.s - s < 42) drop(o);
      trail.forEach((l) => (l.pts = []));
    },
    poster() {
      this.draw(0);
      for (const o of [...things]) if (Math.abs(o.x - x) < 5 && Math.abs(o.s - s) < 14) o.m.visible = false;
      for (const [dx, dz] of [[-6, 9], [-3.4, 14], [0.5, 17], [4, 12], [7, 8], [-9, 13]]) put("tree", s - dz, x + dx, dx, 1.5);
      rider.position.y += 1.1;
      rider.rotation.set(0.05, -0.75, 0.12);
      kid.arms.forEach((a, i) => a.rotation.set(2.9, 0, (i ? 1 : -1) * 0.5));
      things.forEach((o) => (o.m.position.z = -o.s));
      put("gift", s - 1.2, x + 2.1, 0.5);
      put("gift", s - 3.6, x - 1.9, 0.2);
      st.bits.burst(x, y + 0.5, 0.9, ["#ffffff", "#e6f0ff"], 60, 6, 0.22, 1.4);
      st.bits.update(0.16);
      st.bend(0, 0);
      st.cam.position.set(x + 1.9, y + 2.5, -3.5);
      st.cam.lookAt(x - 0.1, y + 1.85, 0);
      st.follow(x, y, 2);
      st.sun.position.set(x - 8, y + 20, -14);
      st.r.render(st.scene, st.cam);
    },
    resize: (w, hh, d) => st.resize(w, hh, d),
    destroy: () => st.destroy(),
  };
}
