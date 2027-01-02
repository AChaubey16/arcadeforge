import { Pool, THREE, bake, ball, box, carGeo, cyl, mat, mesh, plain, soft, tex, treeGeo, bendable, type CarKind } from "../kit/three";
import { View } from "../kit/view";
import { ease, seeded, type Game, type Host } from "../kit/types";
import { label } from "../kit/two";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 108, root: 43, mood: "major", chords: [0, 3, 0, 4], lead: [0, -1, 2, 0, 4, -1, 2, -1, 3, -1, 5, 3, 2, -1, 0, -1] };

const C = 2.1, ROAD = 2.9;
const PAINT: Record<string, string[]> = { city: ["#ff4f5e", "#2f8bff", "#ffc42e", "#2fbf71", "#ffffff", "#8a5bff", "#ff8a2e", "#22c7d8"], candy: ["#ff8fc0", "#8fd8ff", "#ffe27a", "#a8ecb0", "#ffffff", "#cdb0ff", "#ffb89a", "#9af0e4"], dark: ["#23242e", "#4a4f63", "#8f1f2e", "#1f4a8f", "#c9ced8", "#3c2f6b", "#6b4a1f", "#1f5f52"], gold: ["#ffc42e", "#f2a81c", "#ffe08a", "#d88f12", "#ffd75e", "#fff0c0", "#e8b53a", "#c98a1f"] };
interface Car { m: THREE.Mesh; x: number; y: number; n: number; v: boolean; flip: boolean; out: boolean; d: number; to: number; sp: number; mode: "park" | "go" | "bump" | "back" | "road" | "gone"; dir: number; path: [number, number][]; shake: number; hue: string; hit?: Car | true; cells: () => [number, number][] }

/** Cars go in one at a time with a clear way out, so taking them out in reverse always works. */
export function lot(level: number) {
  const r = seeded(level * 101 + 7), W = Math.min(8, 4 + Math.floor((level + 1) / 5)), H = Math.min(9, 5 + Math.floor((level + 2) / 4)), want = Math.min(26, 4 + Math.round(level * 0.62)), used = new Set<number>(), cars: { x: number; y: number; n: number; v: boolean; flip: boolean }[] = [], cones: [number, number][] = [];
  const at = (x: number, y: number) => y * 20 + x;
  for (let i = 0; i < Math.min(4, Math.floor(level / 6)); i++) {
    const x = 1 + Math.floor(r() * (W - 2)), y = 1 + Math.floor(r() * (H - 2));
    used.add(at(x, y));
    cones.push([x, y]);
  }
  for (let t = 0; t < 900 && cars.length < want; t++) {
    const v = r() < 0.5, n = r() < 0.22 && level > 3 ? 3 : 2, x = Math.floor(r() * (W - (v ? 0 : n - 1))), y = Math.floor(r() * (H - (v ? n - 1 : 0))), cells = Array.from({ length: n }, (_, i) => (v ? at(x, y + i) : at(x + i, y)));
    if (cells.some((c) => used.has(c))) continue;
    const clear = (d: number) => {
      for (let k = d > 0 ? (v ? y : x) + n : (v ? y : x) - 1; k >= 0 && k < (v ? H : W); k += d) if (used.has(v ? at(x, k) : at(k, y))) return false;
      return true;
    };
    const a = clear(1), b = clear(-1);
    if (!a && !b) continue;
    // Early on anything goes; later, prefer cars that are boxed in from one side.
    if (a && b && cars.length > 2 && r() < 0.5) continue;
    cells.forEach((c) => used.add(c));
    cars.push({ x, y, n, v, flip: r() < 0.5 });
  }
  return { W, H, cars, cones };
}

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#58b6ff", "#dff4ff"], fog: [70, 170], fov: 30, sun: { dir: [-12, 26, 10], area: 20, power: 2.2 }, ambient: { sky: "#f4fbff", ground: "#8fae7a", power: 1.8 } });
  const st = v.st, yard = new THREE.Group(), geos = new Map<string, THREE.BufferGeometry>();
  st.scene.add(yard);
  const cone = bake([soft(0.95, 0.1, 0.95, 0.04, "#ff6a1f", [0, 0.06, 0]), cyl(0.1, 0.36, 1.1, 14, "#ff6a1f", [0, 0.62, 0]), cyl(0.21, 0.28, 0.24, 14, "#ffffff", [0, 0.62, 0])]);
  const cones = new Pool(st.scene, () => mesh(cone, mat.solid, true, true));
  const coinsBurst = ["#ffd23f", "#ffffff", "#7ee0a0"];
  let cars: Car[] = [], W = 5, H = 6, blocks = new Set<number>(), t = 0, bumps = 0, sel: Car | null = null, moved = false, done = false, doneT = 0, think = 0, drops: { dispose(): void }[] = [], gate = [0, 0], pops: { x: number; z: number; s: string; t: number }[] = [], left = 0, built = "";
  const wx = (x: number) => (x - W / 2) * C, wz = (y: number) => (y - H / 2) * C;
  const geo = (k: CarKind, c: string) => {
    const key = k + c;
    let g = geos.get(key);
    if (!g) {
      g = carGeo(k, c);
      g.computeBoundingBox();
      const q = g.boundingBox!;
      g.translate(0, 0, -(q.min.z + q.max.z) / 2);
      g.userData.len = q.max.z - q.min.z;
      g.userData.wid = q.max.x - q.min.x;
      geos.set(key, g);
    }
    return g;
  };
  function build() {
    drops.forEach((d) => d.dispose());
    drops = [];
    yard.clear();
    const w = W * C, d = H * C, R = ROAD;
    const px = 64, T = tex(W * px, H * px, (g) => {
      g.fillStyle = "#5d6274";
      g.fillRect(0, 0, W * px, H * px);
      for (let i = 0; i < W * H * 40; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.07)";
        g.fillRect((i * 97.3) % (W * px), (i * 53.7) % (H * px), 3, 3);
      }
      g.strokeStyle = "rgba(255,255,255,.34)";
      g.lineWidth = 3;
      for (let x = 0; x <= W; x++) for (let y = 0; y <= H; y++) {
        g.beginPath();
        g.moveTo(x * px - 9, y * px);
        g.lineTo(x * px + 9, y * px);
        g.moveTo(x * px, y * px - 9);
        g.lineTo(x * px, y * px + 9);
        g.stroke();
      }
    });
    const m = bendable(new THREE.MeshStandardMaterial({ map: T, roughness: 0.9 })), f = mesh(new THREE.PlaneGeometry(w, d), m, false, true);
    f.rotation.x = -Math.PI / 2;
    f.position.y = 0.03;
    const grass = mesh(new THREE.PlaneGeometry(300, 300), plain("#79bd4e"), false, true);
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.06;
    const X = w / 2 + R, Z = d / 2 + R, parts = [box(w + R * 2, 0.06, d + R * 2, "#484c5c", [0, -0.02, 0]), box(0.16, 0.02, d, "#ffffff", [-w / 2, 0.04, 0]), box(0.16, 0.02, d, "#ffffff", [w / 2, 0.04, 0]), box(w, 0.02, 0.16, "#ffffff", [0, 0.04, -d / 2]), box(w, 0.02, 0.16, "#ffffff", [0, 0.04, d / 2])];
    for (let i = -w / 2 - R / 2; i < w / 2 + R; i += 1.9) for (const s of [-1, 1]) parts.push(box(0.9, 0.02, 0.1, "#ffd76a", [i, 0.03, s * (d / 2 + R / 2)]));
    for (let i = -d / 2; i < d / 2; i += 1.9) for (const s of [-1, 1]) parts.push(box(0.1, 0.02, 0.9, "#ffd76a", [s * (w / 2 + R / 2), 0.03, i]));
    // The road out, away to the back right.
    parts.push(box(R, 0.06, 90, "#484c5c", [X - R / 2, -0.02, -Z - 45]));
    for (let i = 0; i < 40; i++) parts.push(box(0.1, 0.02, 0.9, "#ffd76a", [X - R / 2, 0.03, -Z - i * 1.9]));
    for (const [a, b, c, e] of [[-X - 0.2, 0, 0.4, Z * 2 + 0.8], [X + 0.2, 0, 0.4, Z * 2 + 0.8], [0, Z + 0.2, X * 2, 0.4], [-R / 2, -Z - 0.2, X * 2 - R, 0.4]]) parts.push(soft(c, 0.3, e, 0.08, "#e9e4f2", [a, 0.08, b]));
    gate = [X - R / 2, -Z];
    parts.push(cyl(0.12, 0.12, 1.5, 8, "#3c4054", [X - R - 0.3, 0.75, -Z]), soft(0.5, 0.9, 0.5, 0.1, "#ff5a36", [X - R - 0.3, 0.45, -Z]));
    yard.add(f, grass, mesh(bake(parts), mat.solid, true, true));
    const r = seeded(h.level * 3 + 1), deco: THREE.BufferGeometry[] = [];
    const tree = treeGeo(), keep = (x: number, z: number) => Math.abs(x) < X + 1.6 && Math.abs(z) < Z + 1.6;
    for (let i = 0; i < 46; i++) {
      const x = (r() - 0.5) * 60, z = -Z - 2 + (r() - 0.72) * 46, s = 0.9 + r() * 0.8;
      if (keep(x, z) || Math.abs(x - gate[0]) < 3.4 || (z > -Z && Math.abs(x) < X + 2.4)) continue;
      deco.push(tree.clone().scale(s, s, s).rotateY(r() * 6).translate(x, 0, z));
    }
    for (let i = 0; i < 40; i++) {
      const x = (r() - 0.5) * 50, z = (r() - 0.5) * 50;
      if (!keep(x, z) && Math.abs(x - gate[0]) > 2.6) deco.push(ball(0.35 + r() * 0.35, ["#63b848", "#ff9ec4", "#ffe07a"][i % 3], [x, 0.16, z], [1, 0.7, 1], 8));
    }
    // A little house and a ticket booth beside the lot.
    const house = (x: number, z: number, c: string) => deco.push(soft(4, 3, 3.4, 0.15, c, [x, 1.5, z]), cyl(0.1, 3.3, 2, 4, "#c8503f", [x, 4, z], [0, Math.PI / 4, 0]), soft(0.9, 1.6, 0.1, 0.05, "#7a4a2a", [x, 0.8, z + 1.74]), soft(0.8, 0.8, 0.1, 0.05, "#bfe8ff", [x - 1.25, 1.7, z + 1.74]), soft(0.8, 0.8, 0.1, 0.05, "#bfe8ff", [x + 1.25, 1.7, z + 1.74]));
    house(-X + 1, -Z - 5, "#fff2dc");
    house(-X + 7, -Z - 7, "#cfe8ff");
    yard.add(mesh(bake(deco), mat.solid, true, true));
    drops.push(T, m);
  }
  const occupied = (x: number, y: number, me: Car) => {
    if (blocks.has(y * 20 + x)) return true as const;
    return cars.find((c) => c !== me && !c.out && c.cells().some(([a, b]) => a === x && b === y));
  };
  /** How far a car can go, and what stops it. */
  function free(c: Car, dir: number) {
    const lim = c.v ? H : W, p = c.v ? c.y : c.x;
    let n = 0;
    for (let k = dir > 0 ? p + c.n : p - 1; k >= 0 && k < lim; k += dir) {
      const o = occupied(c.v ? c.x : k, c.v ? k : c.y, c);
      if (o) return { n, hit: o };
      n++;
    }
    return { n, hit: null };
  }
  function go(c: Car, dir: number) {
    if (c.mode !== "park") return;
    const f = free(c, dir);
    c.dir = dir;
    c.sp = 0;
    c.d = 0;
    if (!f.hit) {
      c.mode = "go";
      c.out = true;
      c.to = ((dir > 0 ? (c.v ? H : W) - (c.v ? c.y : c.x) - c.n : c.v ? c.y : c.x) + c.n / 2) * C + ROAD / 2;
      left--;
      h.sound.tone(180, 0.2, { type: "sawtooth", vol: 0.05, to: 320 });
    } else {
      c.mode = "bump";
      c.to = f.n * C + 0.16;
      c.hit = f.hit;
    }
  }
  const spot = (c: Car): [number, number] => [wx(c.x + (c.v ? 0.5 : c.n / 2)), wz(c.y + (c.v ? c.n / 2 : 0.5))];
  /** Once round the lot to the way out. */
  function route(x: number, z: number): [number, number][] {
    const X = (W * C) / 2 + ROAD / 2, Z = (H * C) / 2 + ROAD / 2, p: [number, number][] = [[x, z]], e = 0.2;
    if (Math.abs(z + Z) < e) p.push([X, -Z]);
    else if (Math.abs(x - X) < e) p.push([X, -Z]);
    else if (Math.abs(z - Z) < e) p.push([X, Z], [X, -Z]);
    else p.push([-X, -Z], [X, -Z]);
    p.push([X, -Z - 60]);
    return p;
  }
  return {
    reset() {
      const L = lot(h.level);
      W = L.W;
      H = L.H;
      st.bits.update(9);
      cars.forEach((c) => st.scene.remove(c.m));
      cones.clear();
      blocks = new Set();
      L.cones.forEach(([x, y]) => {
        blocks.add(y * 20 + x);
        cones.add(wx(x + 0.5), 0.02, wz(y + 0.5), 0, 1.15);
      });
      if (built !== `${h.level}`) build();
      built = `${h.level}`;
      const P = PAINT[h.skin] ?? PAINT.city;
      cars = L.cars.map((q, i) => {
        const hue = P[(i * 3 + h.level) % P.length], kind: CarKind = q.n === 3 ? (i % 2 ? "truck" : "van") : (["sedan", "sport", "suv", "sedan"] as const)[i % 4], g = geo(kind, hue), m = mesh(g, mat.gloss, true, true);
        m.scale.setScalar(Math.min((q.n * C - 0.34) / g.userData.len, (C - 0.34) / g.userData.wid));
        m.rotation.y = (q.v ? 0 : Math.PI / 2) + (q.flip ? Math.PI : 0);
        st.scene.add(m);
        const c: Car = { m, ...q, out: false, d: 0, to: 0, sp: 0, mode: "park", dir: 1, path: [], shake: 0, hue, cells: () => Array.from({ length: q.n }, (_, k) => (q.v ? [q.x, q.y + k] : [q.x + k, q.y])) };
        const [x, z] = spot(c);
        m.position.set(x, 0.04, z);
        return c;
      });
      left = cars.length;
      t = bumps = doneT = think = 0;
      sel = null;
      done = false;
      pops = [];
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.stat("");
    },
    update(dt) {
      t += dt;
      pops.forEach((p) => (p.t -= dt));
      pops = pops.filter((p) => p.t > 0);
      const i = h.input;
      if (!done && h.auto) {
        think += dt;
        if (think > 0.55 && t > 0.8) {
          const c = cars.find((q) => q.mode === "park" && (!free(q, 1).hit || !free(q, -1).hit));
          if (c) go(c, free(c, 1).hit ? -1 : 1);
          think = 0;
        }
      } else if (!done) {
        if (i.pressed) {
          const o = v.hit(i.x, i.y, cars.filter((c) => c.mode === "park").map((c) => c.m))?.object, p = v.pick(i.x, i.y, 0.4);
          sel = cars.find((c) => c.m === o) ?? cars.find((c) => c.mode === "park" && Math.abs(p.x - c.m.position.x) < (c.v ? 0.5 : c.n / 2) * C && Math.abs(p.z - c.m.position.z) < (c.v ? c.n / 2 : 0.5) * C) ?? null;
          moved = false;
          if (sel) h.sound.tone(330, 0.05, { type: "sine", vol: 0.25, to: 420 });
        }
        if (sel && i.down && !moved) {
          const a = v.pick(i.sx, i.sy, 0.4), b = v.pick(i.x, i.y, 0.4), d = sel.v ? b.z - a.z : b.x - a.x;
          if (Math.abs(d) > C * 0.38) {
            moved = true;
            go(sel, Math.sign(d));
            sel = null;
          }
        }
        if (i.released && sel) {
          if (!moved) {
            const f = free(sel, 1), b = free(sel, -1), nose = sel.flip ? 1 : -1;
            go(sel, !f.hit && !b.hit ? nose : !f.hit ? 1 : !b.hit ? -1 : nose);
          }
          sel = null;
        }
      }
      for (const c of cars) {
        if (c.mode === "gone") continue;
        c.shake = Math.max(0, c.shake - dt * 2.4);
        const [x0, z0] = spot(c), m = c.m;
        m.rotation.z = Math.sin(c.shake * 26) * c.shake * 0.09;
        m.position.y = 0.04 + (c === sel ? 0.16 : 0);
        if (c.mode === "go" || c.mode === "bump" || c.mode === "back") {
          c.sp = c.mode === "back" ? -5 : Math.min(17, c.sp + 42 * dt);
          c.d += c.sp * dt;
          if (c.mode === "bump" && c.d >= c.to) {
            c.d = c.to;
            c.mode = "back";
            bumps++;
            st.shake = 0.16;
            h.sound.thud(1);
            h.sound.tone(520, 0.2, { type: "square", vol: 0.05 });
            const k = c.hit;
            if (k && k !== true) k.shake = 1;
            c.shake = 0.6;
            const f = c.to + (c.n * C) / 2, hx = x0 + (c.v ? 0 : c.dir * f), hz = z0 + (c.v ? c.dir * f : 0);
            st.bits.burst(hx, 0.7, hz, ["#ffd23f", "#ffffff"], 10, 5, 0.22, 0.5);
            pops.push({ x: hx, z: hz, s: "Bonk!", t: 0.9 });
          }
          if (c.mode === "back" && c.d <= 0) {
            c.d = 0;
            c.mode = "park";
          }
          const d = c.mode === "go" ? Math.min(c.d, c.to) : c.d;
          m.position.x = x0 + (c.v ? 0 : c.dir * d);
          m.position.z = z0 + (c.v ? c.dir * d : 0);
          if (c.mode === "go" && c.d >= c.to) {
            c.mode = "road";
            c.path = route(m.position.x, m.position.z);
            c.sp = 9;
          }
        } else if (c.mode === "road") {
          const [nx, nz] = c.path[1], dx = nx - m.position.x, dz = nz - m.position.z, d = Math.hypot(dx, dz) || 1;
          // Keep a gap behind whoever is nearer the way out.
          const rem = (q: Car) => q.path.reduce((n, p, k) => (k < 1 ? 0 : n + Math.hypot(p[0] - (k > 1 ? q.path[k - 1][0] : q.m.position.x), p[1] - (k > 1 ? q.path[k - 1][1] : q.m.position.z))), 0), mine = rem(c);
          const jam = cars.some((o) => {
            if (o === c || o.mode !== "road" || Math.hypot(o.m.position.x - m.position.x, o.m.position.z - m.position.z) > 6.5) return false;
            const q = mine - rem(o);
            return q >= 0 && q < (c.n + o.n) * C * 0.5 + 1;
          });
          c.sp += ((jam ? 0 : 15) - c.sp) * ease(jam ? 14 : 3, dt);
          const go2 = Math.min(d, c.sp * dt), want = Math.atan2(-dx, -dz);
          m.position.x += (dx / d) * go2;
          m.position.z += (dz / d) * go2;
          m.rotation.y += Math.atan2(Math.sin(want - m.rotation.y), Math.cos(want - m.rotation.y)) * ease(13, dt);
          if (d < 0.12 && c.path.length > 2) c.path.shift();
          if (c.path.length === 2 && c.to !== -1 && m.position.z < gate[1] - 1) {
            c.to = -1;
            h.coin(1);
            h.sound.pop(cars.length - left);
            st.bits.burst(gate[0], 1, gate[1], coinsBurst, 12, 5, 0.22);
          }
          if (m.position.z < gate[1] - 46) {
            c.mode = "gone";
            m.visible = false;
          }
        }
      }
      if (!done && left === 0) {
        done = true;
        h.sound.winner();
      }
      if (done && (doneT += dt) > 1.7) h.win(bumps === 0 ? 3 : bumps < 3 ? 2 : 1, "Lot cleared!");
      h.stat(`${left} ${left === 1 ? "car" : "cars"} left`);
    },
    draw(dt) {
      v.draw(dt, () => {
        for (const p of pops) {
          const q = v.at(p.x, 1.6, p.z);
          v.ov.g.globalAlpha = Math.min(1, p.t * 2.5);
          label(v.ov.g, p.s, q.x, q.y - (0.9 - p.t) * 40, 26, "#ffd23f");
          v.ov.g.globalAlpha = 1;
        }
      });
    },
    poster() {
      h.level = 13;
      this.reset();
      const k = Math.max(W, H) * C * 0.34;
      v.fit([[-k, 0, -k * 0.7], [k, 0, -k * 0.7], [-k, 0, k * 0.8], [k, 0, k * 0.8]], [0.35, 1.05, 0.9], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const X = (W * C) / 2 + ROAD, Z = (H * C) / 2 + ROAD, tall = hh > w;
      v.fit([[-X, 0, -Z], [X, 0, -Z], [-X, 0, Z], [X, 0, Z], [0, 1.5, -Z]], tall ? [0, 1.8, 1] : [0, 1.5, 1], { top: 62, bottom: 14, side: 8 });
    },
    destroy() {
      geos.forEach((g) => g.dispose());
      drops.forEach((d) => d.dispose());
      v.destroy();
    },
  };
}
