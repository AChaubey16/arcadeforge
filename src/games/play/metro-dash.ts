import { Kid, Pool, Stage, THREE, bake, ball, box, coinGeo, cyl, gemMat, mat, mesh, soft, slab, towerGeo, type Outfit } from "../kit/three";
import { clamp, ease, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 128, root: 33, mood: "minor", chords: [0, 5, 2, 6], lead: [0, -1, 2, -1, 1, -1, 2, 3, -1, 2, -1, 1, 0, -1, 1, -1], beat: "break" };

const LANE = 2.5;
const TOP = 3.3;
const OUTFITS: Record<string, Outfit> = {
  ziggy: { skin: "#ffcfa3", hair: "#7a3b1d", top: "#ff5a36", trim: "#ffd23f", legs: "#2f55c8", shoes: "#ffffff", pack: "#12b886" },
  nova: { skin: "#b9774a", hair: "#241531", top: "#12b886", trim: "#ffffff", legs: "#30224f", shoes: "#ff4f9a", pack: "#ff4f9a" },
  frost: { skin: "#ffe0c4", hair: "#e9f3ff", top: "#2f8bff", trim: "#dff4ff", legs: "#1b2b55", shoes: "#7ce7ff", pack: "#7ce7ff" },
  gold: { skin: "#e6a56d", hair: "#171320", top: "#ffc21a", trim: "#171320", legs: "#171320", shoes: "#ffc21a", pack: "#ffffff" },
};
type Kind = "train" | "ramp" | "low" | "high" | "coin" | "magnet" | "shield";
interface Thing {
  k: Kind;
  s: number;
  len: number;
  lane: number;
  y: number;
  v: number;
  m: THREE.Mesh;
  pool: Pool;
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#2f9bff", "#c9ecff"], fog: [70, 165], fov: 62, bend: [0, 0.0011], sun: { dir: [-10, 24, 14], area: 30, power: 2.9 }, ambient: { sky: "#e6f4ff", ground: "#c9a893", power: 2.3 } });
  const world = new THREE.Group();
  st.scene.add(world);

  const trainGeo = (c: string, d: string) => {
    const p = [
      soft(2.2, 2.75, 15.6, 0.32, c, [0, 1.9, 0]),
      soft(1.7, 0.3, 15, 0.12, "#d7dde6", [0, 3.2, 0]),
      box(2.24, 0.34, 15.1, "#ffffff", [0, 1.18, 0]),
      box(2.0, 0.6, 14.6, "#23262e", [0, 0.42, 0]),
      soft(1.8, 1.05, 0.14, 0.16, "#14243a", [0, 2.35, 7.78]),
      soft(0.42, 0.24, 0.14, 0.08, "#fff6c2", [-0.68, 1.12, 7.8]),
      soft(0.42, 0.24, 0.14, 0.08, "#fff6c2", [0.68, 1.12, 7.8]),
      box(1.0, 0.24, 0.1, d, [0, 1.12, 7.82]),
      box(2.1, 0.22, 0.3, "#ffd23f", [0, 0.62, 7.75]),
    ];
    for (let i = 0; i < 6; i++) p.push(soft(2.26, 0.85, 1.55, 0.1, i % 3 === 1 ? d : "#14243a", [0, 2.36, -6 + i * 2.35]));
    return bake(p);
  };
  const pools = {
    train: [trainGeo("#ff4d3d", "#a3182a"), trainGeo("#1fa971", "#0c6b48"), trainGeo("#3b6cf6", "#1d3da8"), trainGeo("#ffb01f", "#b46a00")].map((g) => new Pool(world, () => mesh(g, mat.gloss, true, true))),
    ramp: new Pool(world, () => mesh(rampG, mat.solid, true, true)),
    low: new Pool(world, () => mesh(lowG)),
    high: new Pool(world, () => mesh(highG)),
    coin: new Pool(world, () => mesh(coinG, gemMat)),
    magnet: new Pool(world, () => mesh(magG, mat.gloss)),
    shield: new Pool(world, () => mesh(shieldG, mat.gloss)),
  };
  const coinG = coinGeo();
  const rampG = bake([slab([[-3.4, 0], [3.4, 0], [3.4, TOP]], 2.2, 0.03, "#ff9f1c"), ...[0, 1, 2].map((i) => box(2.24, 0.08, 0.7, "#ffffff", [0, 0.75 + i * 0.93, 1.9 - i * 1.9], [0.452, 0, 0]))]);
  const stripes = (w: number, y: number, z = 0) => [soft(w, 0.55, 0.22, 0.08, "#ffffff", [0, y, z]), ...[-0.8, -0.27, 0.27, 0.8].map((x) => box(0.24, 0.5, 0.25, "#ff3b3b", [x, y, z], [0, 0, 0.35]))];
  const lowG = bake([...stripes(2.2, 0.78), box(0.16, 0.9, 0.3, "#4a5160", [-0.9, 0.4, 0]), box(0.16, 0.9, 0.3, "#4a5160", [0.9, 0.4, 0]), ball(0.13, "#ffb01f", [-0.9, 1.15, 0]), ball(0.13, "#ffb01f", [0.9, 1.15, 0])]);
  const highG = bake([...stripes(2.3, 1.75), soft(2.3, 0.9, 0.2, 0.1, "#2f55c8", [0, 2.4, 0]), box(0.9, 0.34, 0.26, "#ffffff", [0, 2.42, 0]), box(0.16, 2.8, 0.2, "#4a5160", [-1.08, 1.4, 0]), box(0.16, 2.8, 0.2, "#4a5160", [1.08, 1.4, 0])]);
  const magG = bake([cyl(0.42, 0.42, 0.26, 18, "#ff3b3b", [0, 0.1, 0], [Math.PI / 2, 0, 0]), box(0.34, 0.6, 0.27, "#ff3b3b", [-0.25, -0.25, 0]), box(0.34, 0.6, 0.27, "#ff3b3b", [0.25, -0.25, 0]), box(0.34, 0.2, 0.29, "#ffffff", [-0.25, -0.6, 0]), box(0.34, 0.2, 0.29, "#ffffff", [0.25, -0.6, 0]), box(0.18, 0.8, 0.3, "#c9ecff", [0, -0.4, 0])]);
  const shieldG = bake([soft(0.95, 0.14, 2.1, 0.07, "#12b886"), soft(0.5, 0.16, 1.5, 0.06, "#ffd23f"), cyl(0.16, 0.16, 0.1, 12, "#7ce7ff", [0, -0.1, 0.7]), cyl(0.16, 0.16, 0.1, 12, "#7ce7ff", [0, -0.1, -0.7])]);

  // Scenery is prebuilt in a few variants and shuffled down the line.
  const SEG = 36;
  const scenery = [0, 1, 2].map((v) => {
    const p: THREE.BufferGeometry[] = [box(8.6, 0.3, SEG, "#b08a68", [0, -0.16, 0])];
    for (const l of [-1, 0, 1]) {
      for (let i = 0; i < 18; i++) p.push(box(1.75, 0.1, 0.5, i % 2 ? "#7b5539" : "#865f40", [l * LANE, 0.03, -SEG / 2 + 1 + i * 2]));
      for (const s of [-0.62, 0.62]) p.push(box(0.13, 0.16, SEG, "#d9e0ea", [l * LANE + s, 0.12, 0]));
    }
    for (const s of [-1, 1]) {
      p.push(soft(4, 1.1, SEG, 0.05, "#e8dccb", [s * 6.4, 0.35, 0]), box(0.5, 1.14, SEG, "#ffd23f", [s * 4.55, 0.35, 0]), box(10, 0.4, SEG, "#7fcf6a", [s * 13.2, 0.4, 0]));
      const cols = ["#ff8f6b", "#5fc9c0", "#ffd27a", "#f27aa0", "#8fb8ff", "#f4f1e8"];
      for (let i = 0; i < 3; i++) {
        const H = 9 + ((v * 5 + i * 7 + (s > 0 ? 3 : 0)) % 5) * 2.6;
        p.push(towerGeo(6.5, H, 10.4, cols[(v * 2 + i + (s > 0 ? 3 : 0)) % 6], "#ffe9a8", "#fffaf0", v * 3 + i + (s > 0 ? 4 : 1)).translate(s * 12.2, 0.6, -12 + i * 12));
        p.push(soft(1.5, 0.16, 6.4, 0.06, i % 2 ? "#ff4d3d" : "#12b886", [s * 8.6, 3.6, -12 + i * 12]));
        p.push(cyl(0.08, 0.1, 5, 8, "#3c4454", [s * 5.6, 3.2, -9 + i * 12]), soft(1.1, 0.14, 0.24, 0.05, "#3c4454", [s * 5.1, 5.7, -9 + i * 12]), ball(0.2, "#fff6c2", [s * 4.7, 5.6, -9 + i * 12]));
      }
      p.push(soft(0.7, 0.5, 2.2, 0.08, "#a0673f", [s * 7.2, 1.15, 5]), ball(0.65, "#3da34c", [s * 7.3, 1.7, -4]), soft(1, 0.7, 1, 0.1, "#f4f1e8", [s * 7.3, 1.2, -4]));
    }
    if (v === 1) p.push(soft(12.4, 1.5, 1.2, 0.2, "#ff5a36", [0, 7.4, 0]), box(5, 0.7, 1.3, "#ffffff", [0, 7.4, 0]), soft(0.8, 7.4, 0.9, 0.1, "#fffaf0", [-5.9, 3.7, 0]), soft(0.8, 7.4, 0.9, 0.1, "#fffaf0", [5.9, 3.7, 0]));
    return mesh(bake(p), mat.solid, true, true);
  });
  const segs: { m: THREE.Mesh; at: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const m = scenery[i % 3].clone();
    world.add(m);
    segs.push({ m, at: 0 });
  }

  let kid = new Kid(OUTFITS.ziggy);
  let shown = "-";
  const board = mesh(shieldG, mat.gloss);
  st.scene.add(kid.root, board);

  let things: Thing[] = [];
  let path: { s: number; lane: number }[] = [];
  let s = 0, x = 0, y = 0, vy = 0, lane = 1, from = 1, speed = 0, slideT = 0, t = 0, gen = 0, coins = 0, chain = 0, chainT = 0;
  let magnet = 0, shield = 0, safe = 0, stumble = 0, dead = false, deadT = 0, camX = 0, camY = 0, grounded = true;

  const lx = (l: number) => (l - 1) * LANE;
  const safeAt = (d: number) => {
    let l = 1;
    for (const p of path) if (p.s <= d) l = p.lane;
    return l;
  };
  function put(k: Kind, at: number, l: number, o: { y?: number; len?: number; v?: number } = {}) {
    const pool = k === "train" ? pick(pools.train) : pools[k];
    const m = pool.add(lx(l), o.y ?? 0, -at);
    things.push({ k, s: at, len: o.len ?? (k === "train" ? 15.6 : k === "ramp" ? 6.8 : 0.6), lane: l, y: o.y ?? 0, v: o.v ?? 0, m, pool });
  }
  const busy = (l: number, a: number, b: number) => things.some((o) => o.lane === l && o.k !== "coin" && o.s + o.len / 2 > a && o.s - o.len / 2 < b);

  /** Lay a guaranteed-open route first, then fill the other lanes with trouble. */
  function generate() {
    while (gen < s + 170) {
      const a = gen;
      const cur = safeAt(a);
      const nxt = clamp(cur + pick([-1, 0, 1]), 0, 2);
      const L = rand(34, 52);
      path.push({ s: a + L, lane: nxt });
      const hard = Math.min(1, a / 1400);
      if (a > 30) {
        const r = Math.random();
        const mid = a + L * 0.5;
        if (r < 0.42) {
          put("low", mid, cur);
          for (let i = -3; i <= 3; i++) put("coin", mid + i * 1.7, cur, { y: 1 + Math.max(0, 1.9 - i * i * 0.24) });
        } else if (r < 0.66) {
          put("high", mid, cur);
          for (let i = -3; i <= 3; i++) put("coin", mid + i * 1.8, cur, { y: 0.7 });
        } else for (let i = 0; i < 8; i++) put("coin", a + 8 + i * 2, cur, { y: 0.9 });
        for (let l = 0; l < 3; l++) {
          if (l === cur || l === nxt) {
            if (l !== cur && Math.random() < 0.45) put(pick(["low", "high"] as Kind[]), a + L * 0.35, l);
            continue;
          }
          const q = Math.random();
          if (q < 0.72 + hard * 0.2 && !busy(l, a - 4, a + L)) {
            if (Math.random() < 0.42) {
              put("ramp", a + 5, l);
              put("train", a + 16.2, l);
              for (let i = 0; i < 7; i++) put("coin", a + 10 + i * 2, l, { y: TOP + 1 });
              if (L > 41) put("train", a + 32.4, l);
            } else {
              const moving = Math.random() < 0.25 + hard * 0.25 && safeAt(a - 40) !== l && a > 120 && !busy(l, a - 60, a + L);
              put("train", a + 14, l, { v: moving ? 9 : 0 });
            }
          } else if (q > 0.9 && a > 100 && !busy(l, a, a + L)) put(Math.random() < 0.5 ? "magnet" : "shield", a + L * 0.5, l, { y: 1.2 });
          else if (!busy(l, a, a + L)) put(pick(["low", "high"] as Kind[]), a + L * 0.6, l);
        }
        if (Math.random() < 0.1) put(Math.random() < 0.5 ? "magnet" : "shield", a + L * 0.86, cur, { y: 1.2 });
      }
      gen = a + L;
    }
  }

  function drop(o: Thing) {
    o.pool.remove(o.m);
    things.splice(things.indexOf(o), 1);
  }
  function move(d: number) {
    const n = clamp(lane + d, 0, 2);
    if (n === lane) return;
    from = lane;
    lane = n;
    h.sound.whoosh();
  }
  function jump() {
    if (!grounded) return;
    vy = 13.2;
    slideT = 0;
    grounded = false;
    h.sound.jump();
  }
  function duck() {
    slideT = 0.62;
    if (!grounded) vy = -22;
    h.sound.whoosh();
  }
  function crash() {
    if (dead) return;
    if (shield > 0 || safe > 0) {
      if (shield > 0) {
        shield = 0;
        safe = 1.6;
        st.shake = 0.3;
        h.sound.boom();
        h.toast("Board smashed!");
        st.bits.burst(x, y + 0.6, 0, ["#12b886", "#ffd23f", "#7ce7ff"], 26, 8);
      }
      for (const o of [...things]) if (o.k !== "coin" && Math.abs(o.s - s) < o.len / 2 + 3 && o.lane === lane) drop(o);
      return;
    }
    dead = true;
    deadT = 0;
    st.shake = 0.6;
    h.sound.boom();
    st.bits.burst(x, y + 1, 0, ["#ffd23f", "#ffffff", "#ff5a36"], 30, 9);
    h.over("Wiped out!");
  }

  function bot() {
    const want = safeAt(s + speed * 0.42);
    if (want !== lane && !busy(want, s - 1, s + 6)) move(Math.sign(want - lane));
    for (const o of things) {
      const d = o.s - s;
      if (o.lane !== lane || d < 0 || d > speed * 0.26) continue;
      if (o.k === "low" && grounded) jump();
      if (o.k === "high" && slideT <= 0) duck();
    }
  }

  function reset() {
    things.forEach((o) => o.pool.remove(o.m));
    things = [];
    path = [{ s: 0, lane: 1 }];
    s = x = y = vy = slideT = t = gen = coins = chain = magnet = shield = safe = stumble = deadT = camX = camY = 0;
    lane = from = 1;
    speed = 16;
    dead = false;
    grounded = true;
    if (shown !== h.skin) {
      st.scene.remove(kid.root);
      kid = new Kid(OUTFITS[h.skin] ?? OUTFITS.ziggy);
      st.scene.add(kid.root);
      shown = h.skin;
    }
    segs.forEach((g, i) => (g.at = i * SEG - 10));
    st.bend(0, 0.0011);
    generate();
  }

  return {
    reset,
    update(dt) {
      t += dt;
      if (dead) {
        deadT += dt;
        return;
      }
      if (h.auto) bot();
      else {
        const i = h.input;
        if (i.hit("ArrowLeft", "KeyA") || i.swipe === "left") move(-1);
        if (i.hit("ArrowRight", "KeyD") || i.swipe === "right") move(1);
        if (i.hit("ArrowUp", "KeyW", "Space") || i.swipe === "up") jump();
        if (i.hit("ArrowDown", "KeyS") || i.swipe === "down") duck();
      }
      speed = Math.min(33, speed + dt * 0.22);
      s += speed * dt;
      slideT -= dt;
      magnet -= dt;
      shield -= dt;
      safe -= dt;
      stumble -= dt;
      if ((chainT -= dt) < 0) chain = 0;
      const tx = lx(lane);
      x += clamp(tx - x, -17 * dt, 17 * dt);

      let floor = 0;
      for (const o of things) {
        if (o.v && o.s - s < 95) o.s -= o.v * dt;
        const d = o.s - s;
        if (Math.abs(x - lx(o.lane)) > 1.5 || Math.abs(d) > o.len / 2 + 0.3) continue;
        if (o.k === "ramp") floor = Math.max(floor, clamp((s - (o.s - 3.4)) / 6.8, 0, 1) * TOP);
        if (o.k === "train" && y > TOP - 0.9) {
          floor = Math.max(floor, TOP);
        }
      }
      if (grounded && y > floor + 0.4) grounded = false;
      if (grounded) y = floor;
      else {
        vy -= 38 * dt;
        y += vy * dt;
        if (y <= floor && vy <= 0) {
          if (vy < -15) h.sound.land();
          y = floor;
          vy = 0;
          grounded = true;
          for (let i = 0; i < 5; i++) st.bits.one(x + rand(-0.3, 0.3), y + 0.1, 0, rand(-2, 2), rand(1, 2), rand(1, 4), "#e8dccb", 0.18, 0.4, 5);
        }
      }

      for (const o of [...things]) {
        const d = o.s - s;
        if (d < (o.k === "train" || o.k === "ramp" ? -26 : -2.2)) {
          drop(o);
          continue;
        }
        if (o.k === "coin") {
          if (magnet > 0 && d < 16 && d > -1) {
            o.m.position.x += (x - o.m.position.x) * ease(9, dt);
            o.m.position.y += (y + 0.9 - o.m.position.y) * ease(9, dt);
          }
          if (Math.abs(d) < 0.95 && Math.abs(o.m.position.x - x) < 0.95 && Math.abs(o.m.position.y - (y + (slideT > 0 ? 0.5 : 0.9))) < 1.3) {
            coins++;
            chain++;
            chainT = 1;
            h.coin();
            h.sound.coin(chain);
            for (let i = 0; i < 5; i++) st.bits.one(o.m.position.x, o.m.position.y, 0, rand(-4, 4), rand(0, 5), rand(-1, 4) - speed * 0.3, "#ffe37a", 0.18, 0.45, 8);
            drop(o);
          }
          continue;
        }
        if (Math.abs(d) > o.len / 2 + 0.35) continue;
        const dx = Math.abs(x - lx(o.lane));
        if (o.k === "magnet" || o.k === "shield") {
          if (dx < 1.2 && y < 2.4) {
            if (o.k === "magnet") magnet = 9;
            else shield = 14;
            h.toast(o.k === "magnet" ? "Coin magnet!" : "Hoverboard!", true);
            h.sound.winner();
            st.bits.burst(x, y + 1, 0, ["#ffffff", "#ffd23f"], 20, 7);
            drop(o);
          }
          continue;
        }
        if (dx > 1.55) continue;
        if (o.k === "low" && y < 0.95 && dx < 1.3) crash();
        else if (o.k === "high" && dx < 1.3 && y < 2.4 && (slideT <= 0 || y > 0.6)) crash();
        else if (o.k === "train" && y < TOP - 0.95) {
          const front = d > o.len / 2 - 1.1 - speed * dt;
          if (front && dx < 1.35) crash();
          else if (lane === o.lane && from !== lane) {
            // Clipped the side: bounce back once, crash if it happens again soon.
            if (stumble > 0) crash();
            else {
              lane = from;
              stumble = 3;
              st.shake = 0.25;
              h.sound.thud();
              h.toast("Careful!");
            }
          }
        }
        if (dead) break;
      }
      generate();
      while (path.length > 2 && path[1].s < s - 60) path.shift();
      h.score(s * 2 + coins * 5);
      h.stat(shield > 0 ? `Board ${Math.ceil(shield)}s` : magnet > 0 ? `Magnet ${Math.ceil(magnet)}s` : `${Math.floor(s)} m`);
    },
    draw(dt) {
      world.position.z = s;
      for (const g of segs) {
        while (g.at < s - SEG) g.at += SEG * segs.length;
        g.m.position.z = -g.at;
      }
      for (const o of things) {
        o.m.position.z = -o.s;
        if (o.k === "coin" || o.k === "magnet" || o.k === "shield") o.m.rotation.y = t * 3.4 + o.s * 0.2;
      }
      const riding = shield > 0;
      kid.root.position.set(x, y + (riding ? 0.5 : 0), 0);
      kid.root.rotation.set(0, -(lx(lane) - x) * 0.22, -(lx(lane) - x) * 0.07);
      if (dead) {
        kid.air(0);
        kid.root.rotation.x = -Math.min(1.45, deadT * 6);
        kid.root.position.z = Math.min(1.4, deadT * 5);
        kid.root.position.y = y + Math.max(0.15, Math.sin(Math.min(1, deadT * 2.4) * 3.14) * 1.1);
      } else if (riding) {
        kid.sit();
        kid.legs.forEach((l, i) => l.rotation.set(i ? -0.35 : 0.4, 0, 0));
        kid.shins.forEach((l) => (l.rotation.x = -0.3));
        kid.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * 1.25));
        kid.root.rotation.y += -0.9;
      } else if (slideT > 0 && grounded) {
        kid.slide();
        kid.root.position.z = -0.5;
      } else if (!grounded) kid.air(vy * 0.05);
      else kid.run(t * (9 + speed * 0.32));
      kid.root.visible = safe <= 0 || Math.floor(t * 14) % 2 === 0;
      board.visible = riding;
      board.position.set(x, y + 0.36 + Math.sin(t * 7) * 0.05, 0);
      board.rotation.set(0, 0, -(lx(lane) - x) * 0.2);
      camX += (x * 0.72 - camX) * ease(9, dt);
      camY += (y * 0.75 - camY) * ease(6, dt);
      const zoom = h.phase === "ready" ? 1.1 : 1;
      st.cam.position.set(camX, 4.5 * zoom + camY, 6.6 * zoom);
      st.cam.lookAt(camX * 0.92, 1.7 + camY * 0.85, -7);
      st.follow(camX * 0.4, 0, -14);
      st.render(dt);
    },
    revive() {
      dead = false;
      deadT = 0;
      safe = 2.6;
      y = 0;
      grounded = true;
      for (const o of [...things]) if (o.k !== "coin" && o.s - s < 46) drop(o);
      lane = from = safeAt(s + 8);
    },
    poster() {
      things.forEach((o) => o.pool.remove(o.m));
      things = [];
      s = 400;
      x = 0.2;
      y = 0.95;
      grounded = false;
      lane = 1;
      put("train", 376, 0);
      put("train", 380, 2);
      put("train", 350, 1);
      for (let i = 0; i < 7; i++) put("coin", 403 - i * 2.1, i % 2 ? 1 : 1, { y: 0.8 + (i < 3 ? 0 : 0.3) });
      this.draw(0);
      kid.run(1.15, 1.15);
      kid.arms[1].rotation.set(2.7, 0, 0.35);
      kid.fore[1].rotation.x = 0.2;
      kid.root.rotation.set(-0.12, 0.28, 0.06);
      kid.root.position.set(0.15, 0.55, 0);
      things.filter((o) => o.k === "coin").forEach((o, i) => o.m.position.set(-1.7 + i * 0.62, 0.45 + Math.sin(i * 0.52) * 1.9, -(s - 0.5 - (i % 3) * 0.5)));
      st.bend(0, 0);
      st.cam.position.set(1.15, 0.8, -3.1);
      st.cam.lookAt(0.05, 1.6, 0);
      st.follow(0, 0, 4);
      st.r.render(st.scene, st.cam);
    },
    resize: (w, hh, d) => st.resize(w, hh, d),
    destroy: () => st.destroy(),
  };
}
