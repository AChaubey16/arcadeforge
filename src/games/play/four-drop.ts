import { Tabletop, duel } from "../kit/tabletop";
import { THREE, bake, cyl, mesh, paint, soft } from "../kit/three";
import { NAME, COL } from "../kit/duo";
import { clamp, ease, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 108, root: 45, mood: "major", chords: [0, 4, 5, 3], lead: [0, 2, -1, 4, -1, 2, -1, 0, 1, 3, -1, 4, -1, 3, 1, -1] };

const W = 7, H = 6;
const FOES = [
  { name: "Dot", d: 1, n: 60, c: "#ffb01f" }, { name: "Plink", d: 2, n: 30, c: "#ff8ad1" }, { name: "Domino", d: 3, n: 16, c: "#8fd14a" }, { name: "Zig", d: 4, n: 10, c: "#ff9a3d" },
  { name: "Zag", d: 5, n: 5, c: "#3ec6e0" }, { name: "Trixie", d: 6, n: 2, c: "#c86bff" }, { name: "Gravity", d: 8, n: 0, c: "#ff5f6d" }, { name: "Mother Board", d: 10, n: 0, c: "#ffd23f" },
];
/** Ours, theirs, frame. */
const SETS: Record<string, [string, string, string]> = { classic: ["#ff3f4f", "#ffcf26", "#2463e0"], candy: ["#ff70b4", "#63e0c8", "#8a5bff"], sunset: ["#ff7a1a", "#fff0d0", "#b12f63"], midnight: ["#3ee0ff", "#ff4fd8", "#272a52"] };
const LINES: number[][] = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const e = x + a * 3, f = y + b * 3;
  if (e < W && f >= 0 && f < H) LINES.push([0, 1, 2, 3].map((k) => (y + b * k) * W + x + a * k));
}
const THRU: number[][][] = Array.from({ length: W * H }, (_, i) => LINES.filter((l) => l.includes(i)));
const ORDER = [3, 2, 4, 1, 5, 0, 6];
type Grid = Int8Array;
export const row = (g: Grid, x: number) => {
  for (let y = 0; y < H; y++) if (!g[y * W + x]) return y;
  return -1;
};
export const wins = (g: Grid, i: number) => THRU[i].find((l) => l.every((k) => g[k] === g[i]));
function score(g: Grid, w: number) {
  let v = 0;
  for (const l of LINES) {
    let a = 0, b = 0;
    for (const k of l) if (g[k] === 1) a++;
    else if (g[k]) b++;
    if (a && !b) v += a === 3 ? 30 : a === 2 ? 6 : 1;
    else if (b && !a) v -= b === 3 ? 30 : b === 2 ? 6 : 1;
  }
  return v * w;
}
function search(g: Grid, w: number, d: number, a: number, z: number): number {
  let any = false;
  for (const x of ORDER) {
    const y = row(g, x);
    if (y < 0) continue;
    any = true;
    const i = y * W + x;
    g[i] = w;
    const v = wins(g, i) ? 10000 + d : d <= 0 ? score(g, w) : -search(g, -w, d - 1, -z, -a);
    g[i] = 0;
    if (v >= z) return v;
    if (v > a) a = v;
  }
  return any ? a : 0;
}
export function* think(g: Grid, w: number, depth: number, noise: number): Generator<void, number, void> {
  let list = ORDER.filter((x) => row(g, x) >= 0).map((x) => ({ x, v: 0, n: (Math.random() - 0.5) * 2 * noise }));
  const t0 = performance.now();
  for (let d = 0; d < depth; d++) {
    for (const q of list) {
      const i = row(g, q.x) * W + q.x, c = g.slice();
      c[i] = w;
      q.v = wins(c, i) ? 1e5 : d ? -search(c, -w, d - 1, -1e6, 1e6) : score(c, w);
      yield;
      if (d > 4 && performance.now() - t0 > 1000) return list[0].x;
    }
    list = list.sort((a, b) => b.v + b.n - a.v - a.n);
  }
  return list[0].x;
}

export function create(h: Host): Game {
  const T = new Tabletop(h, { size: [8.9, 2.6, 8.1], tilt: 13, fov: 28, table: ["#b98a58", "#5a3418"], room: "#1c1440", bokeh: ["#4a2a5e", "#ffb35c", "#ff6f9f", "#7ad0ff", "#ffe08a"], pad: { top: 116, bottom: 14, side: 12 } });
  const scene = T.st.scene, root = new THREE.Group(), gloss = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  scene.add(root);
  T.st.sun.position.set(-5, 11, 12);
  type Chip = { m: THREE.Mesh; x: number; y: number; to: number; v: number; rest: boolean; i: number };
  let g: Grid = new Int8Array(W * H), chips: Chip[] = [], turn = 1, hover = 3, skin = "", brain: Generator<void, number, void> | null = null, line: number[] | null = null, full = false, wait = 0, pace = 0, ended = false, t = 0, geo: THREE.BufferGeometry[] = [], ghost: THREE.Mesh, moves = 0, mx = 0, my = 0;
  const Y0 = 1.05, px = (x: number) => x - 3, py = (y: number) => Y0 + y;
  function build() {
    if (skin === h.skin && root.children.length) return;
    skin = h.skin;
    root.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    root.clear();
    const [a, b, f] = SETS[skin] ?? SETS.classic, dark = `#${new THREE.Color(f).multiplyScalar(0.55).getHexString()}`;
    const s = new THREE.Shape();
    s.moveTo(-3.75, 0.4);
    s.lineTo(3.75, 0.4);
    s.lineTo(3.75, 6.5);
    s.quadraticCurveTo(3.75, 6.75, 3.5, 6.75);
    s.lineTo(-3.5, 6.75);
    s.quadraticCurveTo(-3.75, 6.75, -3.75, 6.5);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = new THREE.Path();
      o.absarc(px(x), py(y), 0.4, 0, Math.PI * 2, true);
      s.holes.push(o);
    }
    const plate = (z: number) => {
      const e = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 28 });
      return paint(e, f, [0, 0, z]);
    };
    const parts = [plate(0.17), plate(-0.27)];
    for (const k of [-1, 1]) parts.push(soft(0.34, 7, 0.9, 0.12, f, [k * 3.9, 3.5, 0]), soft(0.8, 0.34, 2.5, 0.15, dark, [k * 3.9, 0.17, 0]), cyl(0.2, 0.2, 0.3, 20, "#ffd23f", [k * 3.9, 7.1, 0]));
    parts.push(soft(7.6, 0.3, 0.6, 0.1, dark, [0, 0.35, 0]));
    root.add(mesh(bake(parts), gloss, true, true));
    const chip = (c: string) => {
      const l = `#${new THREE.Color(c).lerp(new THREE.Color("#fff"), 0.35).getHexString()}`, d = `#${new THREE.Color(c).multiplyScalar(0.72).getHexString()}`, star: THREE.BufferGeometry[] = [];
      for (const z of [-1, 1]) star.push(paint(new THREE.TorusGeometry(0.33, 0.035, 10, 40), l, [0, 0, z * 0.09]), paint(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 5), d, [0, 0, z * 0.095], [Math.PI / 2, 0, 0]));
      return bake([cyl(0.43, 0.43, 0.18, 44, c, [0, 0, 0], [Math.PI / 2, 0, 0]), ...star]);
    };
    geo.forEach((q) => q.dispose());
    geo = [chip(a), chip(b)];
    if (ghost) scene.remove(ghost);
    ghost = mesh(geo[0], gloss, false);
    scene.add(ghost);
  }
  function drop(x: number) {
    const y = row(g, x);
    if (y < 0) return h.toast("That column is full");
    const i = y * W + x, m = mesh(geo[turn > 0 ? 0 : 1], gloss, true, true);
    g[i] = turn;
    moves++;
    scene.add(m);
    chips.push({ m, x: px(x), y: 7.9, to: py(y), v: 0, rest: false, i });
    line = wins(g, i) ?? null;
    full = !line && g.every(Boolean);
    wait = 0.75;
    brain = null;
    pace = 0;
    h.sound.whoosh();
  }
  const human = () => !h.auto && !ended && !line && !full && wait <= 0 && (h.duo || turn > 0);
  // The rack stands up, so read the column from the screen instead of the table.
  const aim = () => {
    const a = T.at(px(0), 4, 0).x, b = T.at(px(6), 4, 0).x;
    return clamp(Math.round(((h.input.x - a) / (b - a)) * 6), 0, 6);
  };
  return {
    reset() {
      build();
      chips.forEach((c) => scene.remove(c.m));
      chips = [];
      g = new Int8Array(W * H);
      turn = h.duo && Math.random() < 0.5 ? -1 : 1;
      line = brain = null;
      full = ended = false;
      wait = 0.3;
      pace = moves = 0;
      if (!h.duo) h.stat(`Opponent ${h.level} of ${FOES.length}`);
    },
    update(dt) {
      t += dt;
      for (const c of chips) if (!c.rest) {
        c.v -= 42 * dt;
        c.y += c.v * dt;
        if (c.y <= c.to) {
          c.y = c.to;
          h.sound.tone(260 + (c.i % W) * 22, 0.08, { type: "triangle", vol: Math.min(0.4, Math.abs(c.v) * 0.035), to: 140 });
          h.sound.noise(0.04, { f: 2600, vol: Math.min(0.3, Math.abs(c.v) * 0.02) });
          if (Math.abs(c.v) < 2.4) c.rest = true;
          else c.v *= -0.28;
        }
      }
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0 && !ended) {
          if (line || full) {
            if (line && !ended) {
              for (const k of line) T.st.bits.burst(px(k % W), py(Math.floor(k / W)), 0.5, ["#ffd23f", "#ffffff", "#ff5f8a", "#4fd1ff"], 12, 5, 0.13, 1.2, 9);
              h.sound.winner();
            }
            ended = true;
            wait = 1.2;
          } else turn = -turn;
        } else if (wait <= 0) {
          if (h.duo) h.duel(line ? (turn > 0 ? 0 : 1) : -1, line ? "Four in a row!" : "The rack is full");
          else if (line && turn > 0) h.win(moves < 20 ? 3 : moves < 30 ? 2 : 1, "Four in a row!");
          else h.over(line ? "They got four" : "A draw: the rack is full");
        }
        return;
      }
      if (ended) return;
      if (human()) {
        const i = h.input;
        if (i.hit("ArrowLeft", "KeyA")) hover = clamp(hover - 1, 0, 6);
        if (i.hit("ArrowRight", "KeyD")) hover = clamp(hover + 1, 0, 6);
        if (i.hit("Space", "ArrowDown", "Enter")) return drop(hover);
        if (!i.touch && (i.x !== mx || i.y !== my)) hover = aim();
        mx = i.x;
        my = i.y;
        if (i.down) hover = aim();
        if (i.released) drop(hover);
        return;
      }
      const f = h.auto ? { d: 4, n: 8 } : FOES[h.level - 1] ?? FOES[0];
      brain ??= think(g, turn, f.d, f.n);
      pace += dt;
      for (const t0 = performance.now(); performance.now() - t0 < 8; ) {
        const r = brain.next();
        if (!r.done) continue;
        const x = r.value;
        if (pace < 0.6) {
          hover = x;
          brain = (function* () {
            return x;
          })();
        } else drop(x);
        break;
      }
    },
    draw(dt) {
      for (const c of chips) {
        const win = line && ended && line.includes(c.i);
        c.m.position.set(c.x, c.y, win ? 0.0 : 0);
        c.m.rotation.y = win ? t * 5 : 0;
        c.m.scale.setScalar(win ? 1 + Math.sin(t * 9) * 0.05 : 1);
      }
      const on = !line && !full && wait <= 0 && !ended;
      ghost.visible = on;
      ghost.geometry = geo[turn > 0 ? 0 : 1];
      ghost.position.x += (px(hover) - ghost.position.x) * ease(20, dt || 0.016);
      ghost.position.y = 7.55 + Math.sin(t * 5) * 0.07;
      T.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const f = FOES[h.level - 1] ?? FOES[0], cs = SETS[skin] ?? SETS.classic, n = (w: number) => g.filter((v) => v === w).length;
        duel(T.ov, { name: h.duo ? NAME[0] : "You", sub: turn > 0 ? "Your drop" : `${n(1)} placed`, color: h.duo ? COL[0] : cs[0], on: turn > 0 }, { name: h.duo ? NAME[1] : f.name, sub: turn < 0 && !h.duo ? "Thinking…" : turn < 0 ? "Your drop" : `${n(-1)} placed`, color: h.duo ? COL[1] : f.c, on: turn < 0 });
      });
    },
    poster() {
      chips.forEach((c) => scene.remove(c.m));
      chips = [];
      g = new Int8Array(W * H);
      ["0012210", "0021100", "0001200", "0002100"].forEach((r, y) => [...r].forEach((c, x) => {
        if (c === "0") return;
        const m = mesh(geo[+c - 1], gloss, true, true);
        scene.add(m);
        chips.push({ m, x: px(x), y: py(y), to: py(y), v: 0, rest: true, i: y * W + x });
      }));
      line = null;
      wait = 0;
      ended = full = false;
      turn = 1;
      hover = 5;
      ghost.position.x = px(5);
      T.st.cam.fov = 25;
      T.st.cam.updateProjectionMatrix();
      this.draw(0);
    },
    resize: (w, hh, d) => T.resize(w, hh, d),
    destroy: () => T.destroy(),
  };
}
