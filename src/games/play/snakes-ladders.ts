import { THREE, bake, ball, box, lite, mat, mesh, rod, soft, type V3 } from "../kit/three";
import { clamp, rand, pick, type Game, type Host } from "../kit/types";
import { Flow, Pawn, SEAT, Table, V, rim, shadeHex, type Beat, type Look, type Script } from "../kit/board";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import type { Who } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 112, root: 45, mood: "minor", chords: [0, 3, 0, 4], lead: [0, 2, -1, 1, 2, -1, 4, -1, 3, 2, -1, 1, 0, -1, -1, -1], beat: "soft" };

/** Square size, and the height of the playing surface. */
const S = 1.5, Y = 0.4;
/** Square 1 is bottom left. Rows snake upwards. Everyone starts on 1. */
const col = (n: number) => {
  const r = Math.floor((n - 1) / 10), c = (n - 1) % 10;
  return r % 2 ? 9 - c : c;
};
const row = (n: number) => Math.floor((n - 1) / 10);
const spot = (n: number) => V((col(n) - 4.5) * S, Y, (4.5 - row(n)) * S);

/* ---------- a new board every match ---------- */
type Link = { a: number; b: number };
interface Plan { up: Link[]; down: Link[] }
const cross = (p: Link, q: Link) => {
  const [a, b, c, d] = [p.a, p.b, q.a, q.b].map(spot), o = (u: THREE.Vector3, v: THREE.Vector3, w: THREE.Vector3) => (v.x - u.x) * (w.z - u.z) - (v.z - u.z) * (w.x - u.x);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const gap = (p: THREE.Vector3, l: Link) => {
  const a = spot(l.a), b = spot(l.b), d = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1);
  return p.distanceTo(a.addScaledVector(d, t)) / S;
};
/** Draw many boards and keep the tidiest: few crossings, nothing hiding a mouth or a foot. */
function plan(): Plan {
  let best: Plan | null = null, low = 1e9;
  for (let k = 0; k < 260; k++) {
    const used = new Set([1, 100]), up: Link[] = [], down: Link[] = [];
    const add = (list: Link[], a0: number, a1: number, r0: number, r1: number, dir: 1 | -1) => {
      for (let t = 0; t < 40; t++) {
        const a = Math.floor(rand(a0, a1 + 1)), rr2 = row(a) + dir * Math.floor(rand(r0, r1 + 1));
        if (rr2 < 0 || rr2 > 9) continue;
        const c = clamp(col(a) + Math.floor(rand(-3, 4)), 0, 9), b = rr2 * 10 + (rr2 % 2 ? 9 - c : c) + 1;
        if (b < 2 || b > 98 || used.has(a) || used.has(b)) continue;
        used.add(a).add(b);
        list.push({ a, b });
        return;
      }
    };
    // Always a snake near the top, and a long ladder near the bottom.
    add(down, 93, 99, 3, 7, -1);
    add(down, 72, 90, 2, 5, -1);
    add(down, 50, 70, 2, 4, -1);
    add(down, 62, 89, 2, 4, -1);
    add(down, 32, 49, 1, 3, -1);
    add(down, 15, 31, 1, 2, -1);
    add(up, 2, 10, 3, 5, 1);
    add(up, 4, 20, 1, 3, 1);
    add(up, 21, 40, 2, 4, 1);
    add(up, 28, 50, 1, 3, 1);
    add(up, 51, 70, 1, 2, 1);
    add(up, 62, 79, 1, 2, 1);
    const all = [...up, ...down];
    let cost = (12 - all.length) * 60;
    all.forEach((p, i) => all.forEach((q, j) => {
      if (i < j && cross(p, q)) cost += 14;
      if (i !== j) for (const n of [q.a, q.b]) cost += Math.max(0, 0.95 - gap(spot(n), p)) * 16;
      // Two running side by side are hard to tell apart.
      if (i !== j) for (const t of [0.3, 0.5, 0.7]) cost += Math.max(0, 0.9 - gap(spot(p.a).lerp(spot(p.b), t), q)) * 5;
    }));
    const net = up.reduce((s, l) => s + l.b - l.a, 0) - down.reduce((s, l) => s + l.a - l.b, 0);
    cost += Math.max(0, Math.abs(net + 25) - 20) * 0.25;
    if (cost < low) {
      low = cost;
      best = { up, down };
    }
  }
  return best!;
}

/* ---------- models ---------- */
const LOOKS: Record<string, Look & { tiles: string[]; snakes: [string, string][] }> = {
  jungle: { table: ["#8a5a34", "#4b2c14"], frame: "#5d3a1e", tile: "#fff6df", line: "#c9b387", tiles: ["#ffe9a8", "#9fdc8c", "#ffb98a", "#8fd3e8", "#f6a5b5"], snakes: [["#2fb457", "#d9f25b"], ["#e0455e", "#ffd23f"], ["#7a4be0", "#ff9ad5"], ["#f08a1d", "#3b2314"], ["#1d8fb8", "#e8fbff"], ["#c93a9b", "#ffe14d"]] },
  beach: { table: ["#e3c48d", "#b98d4e"], frame: "#2b8fb0", tile: "#ffffff", line: "#bfe3ea", tiles: ["#ffffff", "#9be3ef", "#ffe59a", "#ffb5a3", "#b9f0d0"], snakes: [["#ff6b4a", "#ffe9c9"], ["#12a5a0", "#eaff7a"], ["#2f6bff", "#9fe8ff"], ["#e9406f", "#ffd1dd"], ["#8a5bff", "#ffe14d"], ["#1fa35c", "#fff3a0"]] },
  candy: { table: ["#f4a6cf", "#d0679f"], frame: "#ffffff", tile: "#fff1f8", line: "#ffd3e8", tiles: ["#fff1f8", "#ffb3d4", "#c9b2ff", "#a8ecff", "#fff0a3"], snakes: [["#ff3d7f", "#ffffff"], ["#7d4dff", "#ffd9f4"], ["#15b7c9", "#ffffff"], ["#ff8a1f", "#fff1b8"], ["#32b864", "#eaffd1"], ["#e23bd0", "#ffe7fb"]] },
  night: { table: ["#242a4f", "#0f1228"], frame: "#12152c", tile: "#3a4380", line: "#171b3a", tiles: ["#39427f", "#4b3f8f", "#2d5f8c", "#5a3a7e", "#2f6f73"], snakes: [["#3dff9a", "#0c5b3b"], ["#ff4f7b", "#ffd23f"], ["#37c6ff", "#173a7a"], ["#ffb020", "#5b2a00"], ["#c77dff", "#3a1170"], ["#f4f6ff", "#6573c9"]] },
};
type Theme = (typeof LOOKS)["jungle"];

function boardGeo(l: Theme) {
  const p = [...rim(5 * S + 0.45, l.frame), box(10 * S, 0.1, 10 * S, l.line, [0, 0.27, 0])];
  for (let n = 1; n <= 100; n++) {
    const q = spot(n), c = n === 100 ? "#ffc21a" : l.tiles[(col(n) * 2 + row(n) * 3) % 5];
    p.push(soft(S * 0.965, 0.2, S * 0.965, 0.06, c, [q.x, 0.3, q.z]));
  }
  return bake(p);
}
/** All hundred numbers, printed on one clear sheet over the tiles. */
function numbers(l: Theme) {
  const cv = document.createElement("canvas"), dark = l.tiles[0] === "#39427f";
  cv.width = cv.height = 2048;
  const g = cv.getContext("2d")!, u = 204.8;
  for (let n = 1; n <= 100; n++) {
    const x = col(n) * u, y = (9 - row(n)) * u;
    label(g, String(n), x + 20, y + 42, 54, n === 100 ? "#7a3d00" : dark ? "#cdd4ff" : "rgba(40,28,60,.72)", "", "left");
    if (n === 1 || n === 100) label(g, n === 1 ? "GO" : "FINISH", x + u / 2, y + u * 0.66, n === 1 ? 62 : 46, n === 1 ? (dark ? "#ffffff" : "#1d7a3e") : "#7a3d00", "");
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(10 * S, 10 * S), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = Y + 0.012;
  return m;
}
function ladderGeo(l: Link) {
  const a = spot(l.a), b = spot(l.b), d = b.clone().sub(a), n = Math.max(3, Math.round(d.length() / 0.62)), side = V(-d.z, 0, d.x).normalize().multiplyScalar(0.3), p = [];
  d.normalize();
  a.addScaledVector(d, -0.25), b.addScaledVector(d, 0.3);
  const at = (t: number, s: number, y: number): V3 => {
    const q = a.clone().lerp(b, t).addScaledVector(side, s);
    return [q.x, Y + y, q.z];
  };
  for (const s of [-1, 1]) p.push(rod(at(0, s, 0.2), at(1, s, 0.3), 0.085, "#c9803a", 10), ball(0.11, "#8f5220", at(0, s, 0.2)), ball(0.11, "#8f5220", at(1, s, 0.3)));
  for (let i = 0; i < n; i++) p.push(rod(at((i + 0.5) / n, -1, 0.22), at((i + 0.5) / n, 1, 0.22), 0.062, "#f0b36a", 8));
  return bake(p);
}
/** A tapering tube with scales, head first. */
function snakeBody(path: THREE.CatmullRomCurve3, len: number, [c1, c2]: [string, string]) {
  const N = Math.round(len * 9), R = 12, pos: number[] = [], clr: number[] = [], idx: number[] = [], a = new THREE.Color(c1), b = new THREE.Color(c2), belly = new THREE.Color(c1).lerp(new THREE.Color("#fff6d8"), 0.65), up = V(0, 1, 0);
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = path.getPointAt(t), d = path.getTangentAt(t), side = V().crossVectors(d, up).normalize(), top = V().crossVectors(side, d), r = 0.235 * (t < 0.1 ? 0.72 + t * 2.8 : t > 0.6 ? Math.max(0.06, 1 - ((t - 0.6) / 0.4) ** 1.5) : 1);
    for (let k = 0; k <= R; k++) {
      const q = (k / R) * Math.PI * 2, x = Math.cos(q), y = Math.sin(q);
      const v = p.clone().addScaledVector(side, x * r).addScaledVector(top, y * r * 0.86);
      pos.push(v.x, v.y, v.z);
      // Diamonds down the back, pale underneath.
      const w = (t * len * 1.5) % 1, dia = Math.abs(w - 0.5) * 2 + Math.abs(x) * 0.9 < 0.85 && y > 0;
      (y < -0.35 ? belly : dia ? b : a).toArray(clr, clr.length);
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < R; k++) {
    const q = i * (R + 1) + k, w = q + R + 1;
    idx.push(q, w, q + 1, q + 1, w, w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(clr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Nose along -z, looking up a little so both eyes show. */
function headGeo([c1, c2]: [string, string]) {
  const e = [-1, 1].flatMap((s) => [ball(0.15, c1, [s * 0.17, 0.2, -0.02]), ball(0.125, "#ffffff", [s * 0.18, 0.26, -0.06]), ball(0.068, "#17131f", [s * 0.18, 0.345, -0.11]), ball(0.022, "#17131f", [s * 0.07, 0.17, -0.47])]);
  return bake([ball(0.32, c1, [0, 0, 0], [1, 0.72, 1.15], 20), ball(0.27, c1, [0, -0.01, -0.27], [1, 0.62, 1.05], 18), ball(0.13, c2, [0, 0.17, 0.16], [1, 0.5, 1.3]), ...e]);
}
const tongueGeo = () => bake([soft(0.05, 0.03, 0.34, 0.012, "#ff2b4a", [0, 0, -0.17]), soft(0.04, 0.03, 0.14, 0.012, "#ff2b4a", [-0.045, 0, -0.37], [0, 0.6, 0]), soft(0.04, 0.03, 0.14, 0.012, "#ff2b4a", [0.045, 0, -0.37], [0, -0.6, 0])]);

interface Snake { l: Link; path: THREE.CatmullRomCurve3; head: THREE.Group; tongue: THREE.Mesh; yaw: number; bite: number; t: number }
type Card = "shield" | "pick" | "swap";
const CARD: Record<Card, { name: string; sub: string; c: string }> = {
  shield: { name: "Shield", sub: "Stops a snake", c: "#12a5a0" },
  pick: { name: "Pick", sub: "Choose your roll", c: "#8a4dff" },
  swap: { name: "Swap", sub: "With the leader", c: "#ff4f9a" },
};
const giftGeo = (c: string) => bake([soft(0.56, 0.46, 0.56, 0.07, c, [0, 0.23, 0]), soft(0.62, 0.15, 0.62, 0.05, shadeHex(c, 0.2), [0, 0.48, 0]), box(0.13, 0.57, 0.64, "#ffffff", [0, 0.28, 0]), box(0.64, 0.57, 0.13, "#ffffff", [0, 0.28, 0]), ball(0.11, "#ffffff", [-0.1, 0.62, 0], [1.2, 0.7, 0.8]), ball(0.11, "#ffffff", [0.1, 0.62, 0], [1.2, 0.7, 0.8])]);

export function create(h: Host): Game {
  const T = new Table(h, "snakes_setup", [["Classic", "Just the dice"], ["Power cards", "Shield, Pick and Swap"]], 5 * S + 0.5);
  const fixed = new THREE.Group(), live = new THREE.Group();
  T.board.add(fixed);
  T.st.scene.add(live);
  let map: Plan = { up: [], down: [] }, snakes: Snake[] = [], flow: Flow | null = null, skin = "", score = 0, time = 0, round = 0, rolls = 0, climbs = 0;
  let pawns: (Pawn | null)[] = [], gifts: { n: number; m: THREE.Mesh }[] = [];
  const at = [1, 1, 1, 1];
  let hand: Card[][] = [[], [], [], []];
  /** Choosing a number with the Pick card. */
  let picking = false, chosen = 0, used: Card | null = null;

  const scrap = (g: THREE.Group) => {
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const t = (m.material as THREE.MeshBasicMaterial | undefined)?.map;
      if (t) t.dispose();
    });
    g.clear();
  };
  const powered = () => !h.auto && T.mode === 1;

  function build() {
    const l = LOOKS[h.skin] ?? LOOKS.jungle;
    if (skin !== h.skin || !fixed.children.length) {
      skin = h.skin;
      scrap(fixed);
      fixed.add(mesh(lite(() => boardGeo(l)), mat.gloss, true, true), numbers(l));
      T.paintTable(l);
    }
    scrap(live);
    map = plan();
    live.add(mesh(bake(map.up.map(ladderGeo)), mat.solid));
    snakes = map.down.map((k, i) => {
      const a = spot(k.a), b = spot(k.b), d = b.clone().sub(a), len = d.length(), side = V(-d.z, 0, d.x).normalize(), n = Math.max(4, Math.round(len / 0.55)), waves = Math.max(1, Math.round(len / 3.1)), flip = i % 2 ? 1 : -1;
      const pts = Array.from({ length: n + 1 }, (_, q) => {
        const t = q / n, p = a.clone().lerp(b, t).addScaledVector(side, Math.sin(t * Math.PI * 2 * waves) * 0.44 * flip * Math.min(1, t * 5) * Math.min(1, (1 - t) * 4 + 0.2));
        p.y = Y + 0.24 + Math.max(0, 1 - t * 9) * 0.16;
        return p;
      });
      const path = new THREE.CatmullRomCurve3(pts), tone = l.snakes[i % l.snakes.length], head = new THREE.Group(), tongue = mesh(tongueGeo(), mat.solid), nose = path.getTangentAt(0);
      live.add(mesh(snakeBody(path, path.getLength(), tone), mat.gloss, true, true));
      tongue.position.set(0, -0.02, -0.5);
      head.add(mesh(headGeo(tone), mat.gloss), tongue);
      head.position.copy(path.getPointAt(0));
      const yaw = Math.atan2(nose.x, nose.z);
      head.rotation.y = yaw;
      live.add(head);
      return { l: k, path, head, tongue, yaw, bite: 0, t: rand(0, 9) };
    });
  }
  const taken = (n: number) => map.up.some((l) => l.a === n || l.b === n) || map.down.some((l) => l.a === n || l.b === n) || gifts.some((g) => g.n === n) || at.includes(n);
  const gift = (lo: number, hi: number) => {
    for (let k = 0; k < 50; k++) {
      const n = Math.floor(rand(lo, hi + 1));
      if (taken(n)) continue;
      const m = mesh(giftGeo(pick(["#ff4f9a", "#8a4dff", "#12a5a0", "#ff8a1f"])), mat.gloss);
      m.position.copy(spot(n));
      live.add(m);
      gifts.push({ n, m });
      return;
    }
  };

  const status = () => T.order.forEach((i) => {
    T.sub[i] = `Square ${at[i]}`;
    T.prog[i] = at[i] / 100;
  });
  /** Friends on one square stand side by side. */
  const rest = (i: number) => {
    const p = spot(at[i]), pals = T.order.filter((k) => at[k] === at[i]), k = pals.indexOf(i), n = pals.length;
    if (n > 1) {
      const a = (k / n) * Math.PI * 2 + 0.6;
      p.x += Math.cos(a) * 0.36;
      p.z += Math.sin(a) * 0.36;
    } else p.z += 0.14;
    pawns[i]!.size = n > 2 ? 0.74 : n > 1 ? 0.85 : 1.05;
    return p;
  };
  let moving = -1;

  function setup() {
    pawns.forEach((p) => {
      if (!p) return;
      T.st.scene.remove(p.root);
      p.body.geometry.dispose();
    });
    at.fill(1);
    hand = [[], [], [], []];
    gifts = [];
    picking = false;
    used = null;
    moving = -1;
    rolls = climbs = 0;
    build();
    pawns = [0, 1, 2, 3].map((i) => (T.seats[i] === "empty" ? null : new Pawn(i, T.st.scene)));
    T.order.forEach((i) => pawns[i]!.at.copy(rest(i)));
    if (powered()) for (const [a, b] of [[4, 14], [15, 28], [29, 42], [43, 56], [57, 70], [71, 86]]) gift(a, b);
    T.turn = T.order[0];
    T.die.put(T.tableSpot(T.turn), 6);
    status();
  }
  const snap = () => T.order.forEach((i) => pawns[i]!.at.copy(rest(i)));

  function* steps(i: number, to: number): Generator<Beat, void, void> {
    const p = pawns[i]!, dir = Math.sign(to - at[i]);
    while (at[i] !== to) {
      at[i] += dir;
      yield* T.hop(p, spot(at[i]), 0.75, 0.17);
      h.sound.tone(330 * 2 ** ((at[i] % 12) / 12), 0.07, { type: "sine", vol: 0.22 });
    }
  }
  function* climb(i: number, l: Link): Generator<Beat, void, void> {
    const p = pawns[i]!, a = spot(l.a), b = spot(l.b), n = Math.max(3, Math.round(a.distanceTo(b) / 0.62));
    T.pop("Up you go!", a, "#8dff9a", 32);
    yield 0.12;
    for (let k = 1; k <= n; k++) {
      const q = a.clone().lerp(b, k / n);
      if (k < n) q.y += 0.28;
      yield* T.hop(p, q, 0.34, Math.max(0.06, 0.11 - n * 0.003));
      h.sound.tone(392 * 2 ** ((k * 2) / 12), 0.08, { type: "square", vol: 0.05 });
    }
    at[i] = l.b;
    climbs++;
    T.cheer(b, 22, ["#8dff9a", "#ffd23f", "#ffffff"]);
  }
  function* slide(i: number, s: Snake): Generator<Beat, void, void> {
    const p = pawns[i]!, len = s.path.getLength();
    s.bite = 1;
    T.st.shake = 0.14;
    h.sound.noise(0.5, { f: 5200, to: 2400, type: "highpass", vol: 0.16 });
    T.pop("Snake!", s.path.getPointAt(0), "#ff9a8a", 38);
    yield 0.3;
    let t = 0;
    h.sound.tone(700, 0.5 + len * 0.05, { type: "triangle", vol: 0.2, to: 130 });
    yield (dt) => {
      t = Math.min(1, t + dt / (0.55 + len * 0.055));
      const k = t * t * (3 - 2 * t);
      p.at.copy(s.path.getPointAt(k));
      p.at.y += 0.16;
      p.body.rotation.y = k * Math.PI * 2 * Math.round(len / 4 + 1);
      return t >= 1;
    };
    p.body.rotation.y = 0;
    at[i] = s.l.b;
    yield* T.hop(p, spot(at[i]), 0.8, 0.2);
    h.sound.thud();
  }

  /** What a roll leads to, for the computer and for the Pick card. */
  const ends = (i: number, n: number) => {
    let to = at[i] + n;
    if (to > 100) to = 200 - to;
    const up = map.up.find((l) => l.a === to), down = map.down.find((l) => l.a === to);
    return up ? up.b : down && !hand[i].includes("shield") ? down.b : to;
  };
  const leader = (i: number) => T.order.filter((k) => k !== i).sort((a, b) => at[b] - at[a])[0];
  const spend = (i: number, c: Card) => hand[i].splice(hand[i].indexOf(c), 1);

  function* swap(i: number): Generator<Beat, void, void> {
    const o = leader(i), a = pawns[i]!, b = pawns[o]!, p = a.at.clone(), q = b.at.clone();
    spend(i, "swap");
    T.pop("Swap!", p, "#ff9ad0", 38);
    h.sound.whoosh();
    let t = 0;
    yield (dt) => {
      t = Math.min(1, t + dt / 0.6);
      a.at.lerpVectors(p, q, t).y += Math.sin(t * Math.PI) * 4;
      b.at.lerpVectors(q, p, t).y += Math.sin(t * Math.PI) * 2;
      return t >= 1;
    };
    [at[i], at[o]] = [at[o], at[i]];
    a.land();
    b.land();
    status();
    yield 0.2;
  }
  /** Everything that happens before the throw. Gives back a number when it was chosen. */
  function* before(i: number): Generator<Beat, number, void> {
    chosen = 0;
    if (T.isBot(i)) {
      if (hand[i].includes("swap") && at[leader(i)] - at[i] > 18) yield* swap(i);
      const vals = [1, 2, 3, 4, 5, 6].map((n) => ends(i, n) + (n === 6 ? 3 : 0)), top = Math.max(...vals);
      const use = hand[i].includes("pick") && (top >= 100 || top - at[i] > 14);
      yield* T.ready(i);
      if (!use) return 0;
      spend(i, "pick");
      T.pop("Picked a number", pawns[i]!.at, "#d3b8ff", 24);
      return vals.indexOf(top) + 1;
    }
    for (;;) {
      used = null;
      yield* T.ready(i, () => used === "swap" || chosen > 0);
      if (used === "swap") {
        yield* swap(i);
        continue;
      }
      picking = false;
      if (chosen) spend(i, "pick");
      return chosen;
    }
  }

  function* match(): Script {
    yield 0.35;
    for (let k = 0; ; k++) {
      const i = T.order[k % T.order.length];
      round = Math.floor(k / T.order.length);
      let sixes = 0;
      for (;;) {
        h.stat(T.name(i) === "You" ? "Your turn" : `${T.name(i)}’s turn`);
        T.focus = null;
        const n = (yield* before(i)) || 1 + Math.floor(Math.random() * 6);
        rolls += i === 0 ? 1 : 0;
        yield* T.throwDie(i, n);
        const die = T.tableSpot(i);
        if (n === 6 && ++sixes === 3) {
          T.pop("Three sixes! Turn over", V(0, 0, 0), "#ffb3a8", 27);
          yield 0.8;
          break;
        }
        moving = i;
        pawns[i]!.size = 1.05;
        T.focus = pawns[i]!.at;
        const to = at[i] + n;
        yield* steps(i, Math.min(100, to));
        if (to > 100) {
          T.pop("Too many! Back you go", spot(100), "#ffffff", 24);
          yield 0.25;
          yield* steps(i, 200 - to);
        }
        const up = map.up.find((l) => l.a === at[i]), down = snakes.find((s) => s.l.a === at[i]), g = gifts.find((q) => q.n === at[i]);
        if (up) {
          yield* climb(i, up);
          if (!T.isBot(i)) h.coin(3);
        } else if (down && hand[i].includes("shield")) {
          spend(i, "shield");
          down.bite = 1;
          h.sound.tone(880, 0.3, { type: "square", vol: 0.06, to: 1320 });
          T.cheer(pawns[i]!.at, 24, ["#7ff5ee", "#ffffff"]);
          T.pop("Shield! Safe", pawns[i]!.at, "#7ff5ee", 34);
          yield 0.6;
        } else if (down) yield* slide(i, down);
        else if (g) {
          gifts = gifts.filter((q) => q !== g);
          live.remove(g.m);
          g.m.geometry.dispose();
          const c = pick(["shield", "pick", "swap"] as const);
          h.sound.coin(5);
          T.cheer(spot(g.n), 20);
          if (hand[i].length < 2) {
            hand[i].push(c);
            T.pop(`${CARD[c].name} card!`, spot(g.n), "#ffd23f", 30);
          } else T.pop("Hands full", spot(g.n), "#ffffff", 24);
          gift(Math.max(3, g.n - 12), Math.min(90, g.n + 14));
          yield 0.45;
        }
        moving = -1;
        status();
        if (T.people === 1 && !h.duo) h.score((score = at[0] + climbs * 10));
        if (at[i] === 100) return yield* crown(i);
        if (n !== 6) {
          yield 0.16;
          break;
        }
        T.pop("Six! Roll again", die, "#ffffff", 22);
        yield 0.2;
      }
    }
  }
  function* crown(i: number): Script {
    T.phase = "done";
    T.focus = pawns[i]!.at;
    T.lean = 0.2;
    for (let k = 0; k < 4; k++) {
      T.cheer(spot(100), 40);
      h.sound.pop(k * 4);
      yield* T.hop(pawns[i]!, spot(100), 1.4, 0.3);
    }
    if (h.duo) return h.duel((i === 0 ? 0 : 1) as Who, "First to square 100");
    if (T.people > 1) return h.win(0, `${T.name(i)} wins!`);
    if (i === 0) {
      h.coin(20);
      // Fewer rolls, more points.
      h.score(score + Math.max(20, 300 - rolls * 6));
      return h.win(0, "You win!");
    }
    const rank = T.order.slice().sort((a, b) => at[b] - at[a]).indexOf(0) + 1;
    h.over(`${T.name(i)} wins. You came ${["1st", "2nd", "3rd", "4th"][rank - 1]}`);
  }

  const act = (c: Card, i: number) => {
    if (c === "shield") T.pop("Works by itself on a snake", pawns[i]!.at, "#7ff5ee", 20);
    else if (c === "pick") picking = !picking;
    else if (at[leader(i)] > at[i]) used = "swap";
    else T.pop("You are in front!", pawns[i]!.at, "#ffffff", 22);
    h.sound.click();
  };
  const game: Game = {
    reset() {
      score = 0;
      T.lean = 0.1;
      T.open();
      T.fit();
      setup();
      flow = null;
      if (T.phase === "on") {
        // The demo joins a match already under way.
        [22, 41, 12, 57].forEach((n, i) => {
          while (taken(n)) n++;
          at[i] = n;
        });
        snap();
        status();
        flow = new Flow(match());
      } else h.stat("Snakes & Ladders");
    },
    update(dt) {
      time += dt;
      if (T.update(dt)) {
        setup();
        flow = new Flow(match());
      }
      const inp = h.input, i = T.turn;
      T.strict = picking;
      if (T.ask) {
        const id = inp.pressed ? T.btn.at(inp.x, inp.y) : "";
        const c = hand[i][inp.hit("KeyC") ? 0 : inp.hit("KeyV") ? 1 : id.startsWith("card") ? +id[4] : 9];
        if (c) act(c, i);
        const key = [1, 2, 3, 4, 5, 6].find((n) => inp.hit(`Digit${n}`) || id === `num${n}`);
        if (picking && key) chosen = key;
        else if (picking && inp.pressed && !id) picking = false;
      }
      const quick = T.phase === "on" && !h.auto && T.isBot(i) && (inp.down || inp.held("Space")) ? 3.2 : 1;
      if (T.phase !== "setup") flow?.tick(dt * quick);
      T.order.forEach((k) => {
        const p = pawns[k]!;
        // While someone moves, or two swap, leave them to it.
        if (k !== moving && T.phase === "on" && (moving >= 0 || T.ask)) p.at.lerp(rest(k), 1 - Math.exp(-10 * dt));
        p.update(dt);
      });
      for (const s of snakes) {
        s.t += dt;
        s.bite = Math.max(0, s.bite - dt * 2.2);
        const b = Math.sin(s.bite * Math.PI);
        s.head.rotation.set(-b * 0.5, s.yaw + Math.sin(s.t * 1.3) * 0.16, 0);
        s.head.scale.setScalar(1.12 + b * 0.5);
        s.tongue.scale.z = Math.max(0.01, Math.sin(s.t * 2.1) > 0.55 ? 0.7 + Math.sin(s.t * 34) * 0.3 : 0.01);
      }
      gifts.forEach((g, k) => {
        g.m.rotation.y = time * 1.2 + k;
        g.m.position.y = Y + 0.06 + Math.abs(Math.sin(time * 2 + k)) * 0.16;
      });
    },
    draw(dt) {
      T.draw(dt, (ui) => {
        const g = ui.g, i = T.turn;
        if (powered()) for (const k of T.order) {
          const open = k === i && T.ask;
          if (T.tall && k !== i) continue;
          const b = T.cardBox(k), w = T.tall ? 150 : (b.w - 6) / 2;
          hand[k].forEach((c, n) => {
            const q = CARD[c], x = b.x + n * (w + 6);
            if (open) T.btn.add(ui, `card${n}`, q.name, x, b.y, w, 44, q.c, T.tall || w > 105 ? q.sub : undefined);
            else {
              rr(g, x, b.y + 8, w, 28, 9);
              g.fillStyle = INK;
              g.fill();
              label(g, q.name, x + w / 2, b.y + 23, 14, "#ffffff", "");
            }
          });
        }
        if (picking && T.ask) {
          const z = Math.min(58, (ui.w - 60) / 6 - 8), w = (z + 8) * 6 + 16, x = (ui.w - w) / 2, y = ui.h * (T.tall ? 0.4 : 0.44);
          rr(g, x, y - 40, w, z + 54, 18);
          g.fillStyle = "rgba(18,14,38,.92)";
          g.fill();
          label(g, "Pick your number", ui.w / 2, y - 18, 20, "#ffffff", "");
          for (let n = 1; n <= 6; n++) {
            const e = ends(i, n), to = at[i] + n;
            T.btn.add(ui, `num${n}`, String(n), x + 12 + (n - 1) * (z + 8), y, z, z, e > to ? "#1fa35c" : e < to ? "#e0455e" : "#6a3dff");
          }
        } else if (T.phase === "on" && !h.auto && T.isBot(i) && round < 2) T.hint("Hold to hurry them up", 0.75);
      });
    },
    resize: (w, hh, dpr) => T.resize(w, hh, dpr),
    poster() {
      // A snake near the middle, with room around its head.
      const s = snakes.slice().sort((q, r) => Math.hypot(spot(q.l.a).x, spot(q.l.a).z - 1) - Math.hypot(spot(r.l.a).x, spot(r.l.a).z - 1))[0], p = spot(s.l.a);
      s.bite = 0.5;
      game.update(0);
      pawns.forEach((w, i) => {
        if (!w) return;
        w.at.copy(p).add([V(-1.5, 0, 1.3), V(1.6, 0, -0.9), V(1.5, 0, 1.5), V(-1.9, 0, -1.2)][i]);
        w.at.y = Y;
        w.size = 1.35;
        for (let k = 0; k < 20; k++) w.update(0.05);
      });
      T.die.size = 1.5;
      T.die.busy = false;
      T.die.put(V(p.x + 0.2, Y, p.z + 3.5), 6);
      T.hero = h.w > h.h * 1.3 ? [V(p.x * 0.6 - 2, 8.6, p.z + 11.5), V(p.x * 0.8, 0.3, p.z - 0.4), 34] : [V(p.x * 0.6 - 1.6, 11.2, p.z + 10.2), V(p.x * 0.9, 0.3, p.z + 0.9), 36];
      game.draw(0);
    },
    destroy() {
      scrap(fixed);
      T.destroy();
    },
  };
  if (window.location.hash === "#capture") Object.assign(game, { __ask: () => T.ask, debug: () => ({ at: [...at], map, hand, gifts: gifts.map((g) => g.n), phase: T.phase, turn: T.turn, order: T.order }) });
  return game;
}
