import { Tabletop, duel } from "../kit/tabletop";
import { THREE, bake, box, cyl, mesh, paint, soft, tex, type V3 } from "../kit/three";
import { NAME, COL } from "../kit/duo";
import { ease, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 96, root: 43, mood: "major", chords: [0, 3, 4, 0], lead: [0, -1, 2, 1, -1, 2, 4, -1, 3, -1, 2, -1, 1, 2, 0, -1], beat: "soft" };

const FOES = [
  { name: "Button", d: 1, n: 90, c: "#ffb01f" }, { name: "Pickles", d: 1, n: 40, c: "#ff8ad1" }, { name: "Mr Plaid", d: 2, n: 30, c: "#8fd14a" }, { name: "Nana Jo", d: 3, n: 20, c: "#ff9a3d" },
  { name: "Hopper", d: 4, n: 12, c: "#3ec6e0" }, { name: "Duchess", d: 5, n: 0, c: "#c86bff" }, { name: "Iron Ida", d: 7, n: 0, c: "#ff5f6d" }, { name: "The Champ", d: 9, n: 0, c: "#ffd23f" },
];
/** Ours, theirs, light squares, dark squares, frame. */
const SETS: Record<string, [string, string, string, string, string]> = { classic: ["#e23b3b", "#26232f", "#f0dcb4", "#4f7d52", "#5a3018"], candy: ["#ff6fae", "#5ad1e8", "#fff3e6", "#b98ae0", "#6a3d9a"], wood: ["#f0cf98", "#5a2c18", "#e8c792", "#94603a", "#40200f"], royal: ["#ffc933", "#4b2fb0", "#efe6ff", "#6d55b8", "#2a1a5e"] };
/** Man 1, king 2; ours positive. Row 0 is our back row. Only dark squares (x + y even) are used. */
type Grid = Int8Array;
interface Go { path: number[]; took: number[] }
const xy = (i: number) => [i & 7, i >> 3];

function jumps(g: Grid, i: number, v: number, w: number, path: number[], took: number[], out: Go[]) {
  const [x, y] = xy(i);
  let any = false;
  for (const dy of v * w === 2 ? [1, -1] : [w]) for (const dx of [-1, 1]) {
    const a = x + dx, b = y + dy, c = x + dx * 2, e = y + dy * 2;
    if (c < 0 || c > 7 || e < 0 || e > 7) continue;
    const m = b * 8 + a, t = e * 8 + c;
    if (g[m] * w >= 0 || took.includes(m) || (g[t] && t !== path[0])) continue;
    any = true;
    // Reaching the far row ends the turn, so a man never jumps on as a king.
    if (v * w === 1 && e === (w > 0 ? 7 : 0)) out.push({ path: [...path, t], took: [...took, m] });
    else jumps(g, t, v, w, [...path, t], [...took, m], out);
  }
  if (!any && took.length) out.push({ path, took });
}
export function moves(g: Grid, w: number): Go[] {
  const j: Go[] = [], s: Go[] = [];
  for (let i = 0; i < 64; i++) {
    if (g[i] * w <= 0) continue;
    jumps(g, i, g[i], w, [i], [], j);
    if (j.length) continue;
    const [x, y] = xy(i);
    for (const dy of g[i] * w === 2 ? [1, -1] : [w]) for (const dx of [-1, 1]) {
      const a = x + dx, b = y + dy;
      if (a >= 0 && a < 8 && b >= 0 && b < 8 && !g[b * 8 + a]) s.push({ path: [i, b * 8 + a], took: [] });
    }
  }
  return j.length ? j : s;
}
export function apply(g: Grid, m: Go): Grid {
  const n = g.slice(), f = m.path[0], t = m.path[m.path.length - 1];
  n[t] = n[f];
  if (f !== t) n[f] = 0;
  m.took.forEach((k) => (n[k] = 0));
  if (Math.abs(n[t]) === 1 && t >> 3 === (n[t] > 0 ? 7 : 0)) n[t] *= 2;
  return n;
}
function score(g: Grid, w: number) {
  let v = 0, a = 0, b = 0;
  for (let i = 0; i < 64; i++) {
    const p = g[i];
    if (!p) continue;
    const s = p > 0 ? 1 : -1, x = i & 7, y = s > 0 ? i >> 3 : 7 - (i >> 3);
    if (s > 0) a++;
    else b++;
    v += s * (Math.abs(p) === 2 ? 165 + (3.5 - Math.abs(x - 3.5)) * 3 : 100 + y * 3 + (y === 0 ? 9 : 0) + (x > 1 && x < 6 ? 2 : 0));
  }
  // Swapping pieces helps whoever is ahead.
  v += a > b ? (24 - a - b) * 2 : a < b ? -(24 - a - b) * 2 : 0;
  return v * w;
}
function search(g: Grid, w: number, d: number, a: number, z: number): number {
  const ms = moves(g, w);
  if (!ms.length) return -9000 - d;
  if (d <= 0 && !ms[0].took.length) return score(g, w);
  if (d < -6) return score(g, w);
  for (const m of ms) {
    const v = -search(apply(g, m), -w, d - 1, -z, -a);
    if (v >= z) return v;
    if (v > a) a = v;
  }
  return a;
}
function* think(g: Grid, w: number, depth: number, noise: number): Generator<void, Go, void> {
  let list = moves(g, w).map((m) => ({ m, v: 0, n: (Math.random() - 0.5) * 2 * noise + Math.random() }));
  const t0 = performance.now();
  for (let d = 1; d <= depth && list.length > 1; d++) {
    for (const q of list) {
      q.v = -search(apply(g, q.m), -w, d - 1, -1e6, 1e6);
      yield;
      if (d > 3 && performance.now() - t0 > 1100) return list[0].m;
    }
    list = list.sort((p, q) => q.v + q.n - p.v - p.n);
  }
  return list[0].m;
}

export function create(h: Host): Game {
  const T = new Tabletop(h, { size: [9.4, 9.4, 0.5], tilt: 56, table: ["#8a5a34", "#3a1c0c"], room: "#1e1410" });
  const scene = T.st.scene, root = new THREE.Group(), shine = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  scene.add(root);
  type Man = { m: THREE.Group; crown: THREE.Mesh; i: number; w: number; king: boolean; hops: V3[]; k: number; from: V3; p: V3; gone: boolean };
  let g: Grid = new Int8Array(64), men: Man[] = [], turn = 1, sel = -1, legal: Go[] = [], step: Go | null = null, brain: Generator<void, Go, void> | null = null, skin = "", wait = 0, pace = 0, over = 0, done = false, quiet = 0, t = 0, taken = [0, 0], undone = 0, past: { g: Grid; quiet: number }[] = [], geoA: THREE.BufferGeometry, geoB: THREE.BufferGeometry, last: number[] = [];
  const crownGeo = bake([cyl(0.24, 0.2, 0.09, 24, "#ffc933", [0, 0.05, 0]), ...[0, 1, 2, 3, 4].map((i) => paint(new THREE.ConeGeometry(0.075, 0.17, 10), "#ffd95e", [Math.cos(i * 1.2566) * 0.17, 0.16, Math.sin(i * 1.2566) * 0.17])), cyl(0.1, 0.1, 0.05, 14, "#e23b5a", [0, 0.1, 0])]);
  const flat = (geo: THREE.BufferGeometry, c: string, o = 0.8) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  const dots = Array.from({ length: 16 }, () => flat(new THREE.CircleGeometry(0.17, 28), "#ffe14d")), glow = Array.from({ length: 12 }, () => flat(new THREE.RingGeometry(0.42, 0.49, 40), "#ffe14d")), trail = Array.from({ length: 10 }, () => flat(new THREE.PlaneGeometry(0.98, 0.98), "#ffd23f", 0.28));
  const TOP = 0.25, at = (i: number): V3 => [(i & 7) - 3.5, TOP, 3.5 - (i >> 3)];
  const disc = (c: string, d: string) => bake([cyl(0.39, 0.41, 0.17, 40, c, [0, 0.085, 0]), paint(new THREE.TorusGeometry(0.35, 0.035, 10, 40), d, [0, 0.172, 0], [Math.PI / 2, 0, 0]), paint(new THREE.TorusGeometry(0.2, 0.028, 10, 32), d, [0, 0.172, 0], [Math.PI / 2, 0, 0]), ...Array.from({ length: 18 }, (_, i) => box(0.03, 0.12, 0.05, d, [Math.cos(i * 0.349) * 0.4, 0.085, Math.sin(i * 0.349) * 0.4], [0, -i * 0.349, 0]))]);
  const tint = (c: string, k: number) => `#${new THREE.Color(c).lerp(new THREE.Color(k > 0 ? "#ffffff" : "#000000"), Math.abs(k)).getHexString()}`;
  function board() {
    if (skin === h.skin && root.children.length) return;
    skin = h.skin;
    root.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    root.clear();
    const [a, b, l, d, f] = SETS[skin] ?? SETS.classic;
    geoA = disc(a, tint(a, 0.28));
    geoB = disc(b, tint(b, 0.24));
    const top = tex(1024, 1024, (q) => {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        q.fillStyle = (x + y) % 2 ? d : l;
        q.fillRect(x * 128, y * 128, 128, 128);
        for (let i = 0; i < 16; i++) {
          q.fillStyle = (x + y) % 2 ? "rgba(255,255,255,.04)" : "rgba(90,40,10,.05)";
          q.fillRect(x * 128, y * 128 + ((i * 53 + x * 29 + y * 11) % 128), 128, 1 + (i % 3));
        }
        q.strokeStyle = "rgba(0,0,0,.14)";
        q.strokeRect(x * 128 + 0.5, y * 128 + 0.5, 127, 127);
      }
    });
    const face = mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshPhysicalMaterial({ map: top, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.35 }), false, true);
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.246;
    root.add(mesh(bake([soft(9.3, 0.5, 9.3, 0.14, f, [0, -0.02, 0]), box(8.24, 0.02, 8.24, "#e0b060", [0, 0.232, 0])]), shine, true, true), face);
  }
  function add(i: number, v: number) {
    const m = new THREE.Group(), crown = mesh(crownGeo, shine);
    m.add(mesh(v > 0 ? geoA : geoB, shine, true, true), crown);
    crown.position.y = 0.19;
    scene.add(m);
    const q: Man = { m, crown, i, w: v > 0 ? 1 : -1, king: Math.abs(v) === 2, hops: [], k: 1, from: at(i), p: at(i), gone: false };
    men.push(q);
    return q;
  }
  function place() {
    men.forEach((q) => scene.remove(q.m));
    men = [];
    taken = [0, 0];
    for (let i = 0; i < 64; i++) if (g[i]) add(i, g[i]);
    for (const w of [1, -1]) {
      const n = men.filter((q) => q.w === w).length;
      for (let k = n; k < 12 && past.length; k++) {
        const q = add(0, w);
        bury(q);
        q.p = q.hops[0];
        q.hops = [];
      }
    }
  }
  function bury(q: Man) {
    const k = q.w > 0 ? 0 : 1, n = taken[k]++, s = q.w > 0 ? -1 : 1;
    q.gone = true;
    q.i = -1;
    q.hops = [[s * 5.25, 0.01 + (n % 4) * 0.19, s * (3.2 - Math.floor(n / 4) * 0.95)]];
    q.from = [...q.p];
    q.k = 0;
  }
  function play(m: Go) {
    past.push({ g: g.slice(), quiet });
    const q = men.find((x) => x.i === m.path[0])!;
    quiet = m.took.length || Math.abs(g[m.path[0]]) === 1 ? 0 : quiet + 1;
    q.i = m.path[m.path.length - 1];
    q.hops = m.path.slice(1).map(at);
    q.from = [...q.p];
    q.k = 0;
    step = m;
    g = apply(g, m);
    last = m.path;
    sel = -1;
    legal = [];
    if (m.took.length > 1) h.toast(m.took.length > 2 ? `${m.took.length} jumps!` : "Double jump!", true);
  }
  function settle() {
    step = null;
    turn = -turn;
    if (!moves(g, turn).length) over = -turn;
    else if (quiet >= 60) over = 2;
    if (over) {
      wait = 1;
      if (Math.abs(over) === 1) for (let i = 0; i < 4; i++) T.st.bits.burst((i - 1.5) * 2, 0.6, 0, ["#ffd23f", "#ff5f8a", "#4fd1ff"], 16, 6, 0.14, 1.3, 8);
      return;
    }
    if (h.duo) T.spin = turn > 0 ? 0 : 1;
    if (!h.auto && (h.duo || turn > 0) && moves(g, turn)[0].took.length) h.toast("You must jump");
  }
  const human = () => !h.auto && !over && !step && (h.duo || turn > 0);
  const spot = () => {
    const p = T.pick(h.input.x, h.input.y, TOP + 0.1), x = Math.floor(p.x + 4), y = Math.floor(4 - p.z);
    return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x;
  };
  function finish() {
    if (done) return;
    done = true;
    const won = over === 2 ? 0 : over;
    if (h.duo) return h.duel(won ? (won > 0 ? 0 : 1) : -1, won ? "All jumped out!" : "Draw: nobody is getting anywhere");
    if (won > 0) h.win(undone ? (undone < 3 ? 2 : 1) : 3, "You win!");
    else h.over(won ? "Out of moves" : "Draw: nobody is getting anywhere");
  }
  return {
    reset() {
      board();
      g = new Int8Array(64);
      for (let i = 0; i < 64; i++) if (((i & 7) + (i >> 3)) % 2 === 0) g[i] = i >> 3 < 3 ? 1 : i >> 3 > 4 ? -1 : 0;
      past = [];
      place();
      turn = 1;
      sel = -1;
      legal = [];
      last = [];
      step = brain = null;
      over = quiet = undone = pace = 0;
      done = false;
      wait = 0.4;
      T.spin = 0;
      if (!h.duo) h.stat(`Opponent ${h.level} of ${FOES.length}`);
    },
    update(dt) {
      t += dt;
      for (const q of men) {
        if (q.hops.length) {
          q.k = Math.min(1, q.k + dt * (q.gone ? 2.2 : 3.6));
          const e = q.k * q.k * (3 - 2 * q.k), to = q.hops[0], far = Math.hypot(to[0] - q.from[0], to[2] - q.from[2]);
          q.p = [q.from[0] + (to[0] - q.from[0]) * e, q.from[1] + (to[1] - q.from[1]) * e + Math.sin(e * Math.PI) * (q.gone ? 1.7 : far > 1.6 ? 0.95 : 0.28), q.from[2] + (to[2] - q.from[2]) * e];
          if (q.k >= 1) {
            q.p = [...to];
            q.from = [...to];
            q.hops.shift();
            q.k = 0;
            h.sound.tone(210, 0.07, { type: "sine", vol: 0.4, to: 90 });
            h.sound.noise(0.05, { f: 1300, vol: 0.2 });
            if (!q.gone && step) {
              const n = step.path.length - 1 - q.hops.length, dead = step.took.length ? men.find((x) => x.i === step!.took[n - 1] && x.w !== q.w) : undefined;
              if (dead) {
                T.st.bits.burst(dead.p[0], 0.5, dead.p[2], ["#ffd23f", "#ffffff"], 10, 3, 0.09, 0.6, 7);
                h.sound.coin(n * 2);
                bury(dead);
              }
              if (!q.hops.length) {
                if (!q.king && Math.abs(g[q.i]) === 2) {
                  q.king = true;
                  h.toast("King!", true);
                  h.sound.winner();
                  T.st.bits.burst(to[0], 0.7, to[2], ["#ffd23f", "#fff3b0"], 20, 3, 0.1, 0.9, 5);
                }
                settle();
              }
            }
          }
        }
        q.crown.scale.setScalar(q.crown.scale.x + ((q.king ? 1 : 0.001) - q.crown.scale.x) * ease(9, dt));
        q.m.position.set(q.p[0], q.p[1] + (q.i === sel && sel >= 0 ? 0.14 + Math.sin(t * 6) * 0.03 : 0), q.p[2]);
      }
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0 && over) finish();
        return;
      }
      if (over || step) return;
      if (human()) {
        if (!h.input.pressed) return;
        if (T.btn.at(h.input.x, h.input.y) === "undo") {
          const n = h.duo ? 1 : 2;
          if (past.length < n) return;
          const p = past[past.length - n];
          past.length -= n;
          g = p.g;
          quiet = p.quiet;
          if (h.duo) turn = -turn;
          T.spin = h.duo && turn < 0 ? 1 : 0;
          undone++;
          last = [];
          sel = -1;
          legal = [];
          place();
          h.sound.whoosh();
          return;
        }
        const s = spot(), m = legal.filter((q) => q.path[q.path.length - 1] === s).sort((a, b) => b.took.length - a.took.length)[0] ?? legal.find((q) => q.path.includes(s) && s !== sel);
        if (m) return play(m);
        const all = moves(g, turn);
        legal = all.filter((q) => q.path[0] === s);
        sel = legal.length ? s : -1;
        if (sel >= 0) h.sound.pop(4);
        else if (s >= 0 && g[s] * turn > 0) h.toast(all[0].took.length ? "Another piece has to jump" : "That piece is stuck");
        return;
      }
      const f = h.auto ? { d: 4, n: 14 } : FOES[h.level - 1] ?? FOES[0];
      brain ??= think(g, turn, f.d, f.n);
      pace += dt;
      for (const t0 = performance.now(); performance.now() - t0 < 9; ) {
        const r = brain.next();
        if (r.done) {
          if (pace < 0.45) {
            const m = r.value;
            brain = (function* () {
              return m;
            })();
            break;
          }
          brain = null;
          pace = 0;
          play(r.value);
          break;
        }
      }
    },
    draw(dt) {
      for (const a of [dots, glow, trail]) a.forEach((m) => (m.visible = false));
      const put = (m: THREE.Mesh | undefined, i: number, y: number) => {
        if (!m) return;
        const p = at(i);
        m.visible = true;
        m.position.set(p[0], y, p[2]);
      };
      last.forEach((i, n) => put(trail[n], i, 0.2505));
      if (human()) {
        if (sel >= 0) legal.forEach((m, n) => put(dots[n], m.path[m.path.length - 1], 0.253));
        else [...new Set(moves(g, turn).map((m) => m.path[0]))].forEach((i, n) => {
          put(glow[n], i, 0.253);
          if (glow[n]) (glow[n].material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 4) * 0.3;
        });
      }
      T.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const f = FOES[h.level - 1] ?? FOES[0], n = (w: number) => g.filter((v) => v * w > 0).length, left = (w: number) => `${n(w)} left`;
        duel(T.ov, { name: h.duo ? NAME[0] : "You", sub: left(1), color: h.duo ? COL[0] : "#2f8bff", on: turn > 0 }, { name: h.duo ? NAME[1] : f.name, sub: brain && pace > 0.3 ? "Thinking…" : left(-1), color: h.duo ? COL[1] : f.c, on: turn < 0 });
        if (human() && past.length > 1) T.btn.add(T.ov, "undo", "Undo", h.w > h.h * 1.15 ? 14 : h.w / 2 - 46, h.h - 58, 92, 44);
      });
    },
    poster() {
      g = new Int8Array(64);
      const row = ["........", "1.1.2.1.", ".1...1..", "..-.1...", ".1.-.-..", "-.....-.", ".-.-.-.-", "....=..."];
      row.forEach((r, y) => [...r].forEach((c, x) => (g[y * 8 + x] = c === "1" ? 1 : c === "2" ? 2 : c === "-" ? -1 : c === "=" ? -2 : 0)));
      past = [];
      place();
      men.forEach((q) => {
        q.crown.scale.setScalar(q.king ? 1 : 0.001);
        q.m.position.set(...q.p);
      });
      const q = men.find((m) => m.w > 0 && m.i === 28);
      if (q) q.m.position.set(q.p[0] - 0.9, 1.15, q.p[2] - 0.9);
      T.spin = 0;
      T.close(0.56, 42, 0.45, -0.2, 0.2, 0.2);
      last = [];
      this.draw(0);
    },
    resize: (w, hh, d) => T.resize(w, hh, d),
    destroy: () => T.destroy(),
  };
}
