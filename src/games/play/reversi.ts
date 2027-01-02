import { Tabletop, duel } from "../kit/tabletop";
import { THREE, bake, box, cyl, mesh, paint, soft, tex } from "../kit/three";
import { COL, NAME } from "../kit/duo";
import type { Game, Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 94, root: 40, mood: "minor", chords: [0, 5, 3, 4], lead: [0, -1, 2, 4, -1, 2, -1, -1, 3, -1, 1, -1, 0, -1, -1, -1], beat: "soft" };

const FOES = [
  { name: "Button", d: 1, n: 60, c: "#ffb01f" }, { name: "Pickles", d: 1, n: 25, c: "#ff8ad1" }, { name: "Mr Plaid", d: 1, n: 6, c: "#8fd14a" }, { name: "Nana Jo", d: 2, n: 8, c: "#ff9a3d" },
  { name: "Hopper", d: 3, n: 4, c: "#3ec6e0" }, { name: "Duchess", d: 4, n: 0, c: "#c86bff" }, { name: "Iron Ida", d: 5, n: 0, c: "#ff5f6d" }, { name: "The Champ", d: 6, n: 0, c: "#ffd23f" },
];
/** Our side, their side, cloth, lines, frame. */
const SETS: Record<string, [string, string, string, string, string]> = { classic: ["#23202c", "#f6f1e4", "#1f8a55", "#0f5b36", "#4a2814"], ocean: ["#ff7a3d", "#f2fbff", "#1c74b8", "#0e4a80", "#22314a"], candy: ["#e0357f", "#fff3d8", "#8f6ae0", "#5b3aa8", "#6a3d9a"], gold: ["#2a1a5e", "#ffc933", "#3a3550", "#221e36", "#8a6420"] };
type Grid = Int8Array;
const DIRS = [-9, -8, -7, -1, 1, 7, 8, 9];
/** Discs that turn over when w plays at i. */
export function flips(g: Grid, i: number, w: number): number[] {
  if (g[i]) return [];
  const out: number[] = [];
  for (const d of DIRS) {
    const line: number[] = [];
    for (let k = i, x = i & 7; ; ) {
      const n = k + d, nx = n & 7;
      if (n < 0 || n > 63 || Math.abs(nx - x) > 1) break;
      if (g[n] === -w) line.push(n);
      else {
        if (g[n] === w) out.push(...line);
        break;
      }
      k = n;
      x = nx;
    }
  }
  return out;
}
export const moves = (g: Grid, w: number) => Array.from({ length: 64 }, (_, i) => i).filter((i) => !g[i] && flips(g, i, w).length);
const put = (g: Grid, i: number, w: number) => {
  const n = g.slice();
  flips(g, i, w).forEach((k) => (n[k] = w));
  n[i] = w;
  return n;
};
const W = [120, -25, 18, 6, 6, 18, -25, 120, -25, -48, -4, -4, -4, -4, -48, -25, 18, -4, 12, 3, 3, 12, -4, 18, 6, -4, 3, 2, 2, 3, -4, 6];
const weigh = (i: number) => W[i < 32 ? i : ((7 - (i >> 3)) * 8) + (i & 7)];
function value(g: Grid, w: number) {
  let v = 0, n = 0, d = 0;
  for (let i = 0; i < 64; i++) if (g[i]) {
    n++;
    d += g[i];
    let q = weigh(i);
    // Squares round a corner are fine once the corner is taken.
    if (q < 0) {
      const c = ((i >> 3) > 3 ? 56 : 0) + ((i & 7) > 3 ? 7 : 0);
      if (g[c]) q = g[c] === g[i] ? 12 : -4;
    }
    v += q * g[i];
  }
  if (n > 54) return d * w * 30 + v * w * 0.3;
  return v * w + (moves(g, w).length - moves(g, -w).length) * 9 - (n < 40 ? d * w * 2 : 0);
}
function search(g: Grid, w: number, d: number, a: number, b: number, passed = false): number {
  if (d <= 0) return value(g, w);
  const ms = moves(g, w).sort((x, y) => weigh(y) - weigh(x));
  if (!ms.length) {
    if (passed) return g.reduce((s, v) => s + v, 0) * w * 1000;
    return -search(g, -w, d, -b, -a, true);
  }
  for (const m of ms) {
    const v = -search(put(g, m, w), -w, d - 1, -b, -a);
    if (v >= b) return v;
    if (v > a) a = v;
  }
  return a;
}
function* think(g: Grid, w: number, depth: number, noise: number): Generator<void, number, void> {
  const left = g.reduce((s, v) => s + (v ? 0 : 1), 0), D = depth >= 4 && left <= 9 ? 9 : depth;
  let best = -1, top = -1e9;
  for (const m of moves(g, w).sort((x, y) => weigh(y) - weigh(x))) {
    const v = -search(put(g, m, w), -w, D - 1, -1e9, noise ? 1e9 : -top) + (Math.random() - 0.5) * 2 * noise;
    if (v > top) {
      top = v;
      best = m;
    }
    yield;
  }
  return best;
}

export function create(h: Host): Game {
  const T = new Tabletop(h, { size: [9.5, 9.5, 0.5], tilt: 58, table: ["#9a6a40", "#40200e"], room: "#1c1512" }), scene = T.st.scene, root = new THREE.Group(), shine = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.2 });
  scene.add(root);
  interface Piece { m: THREE.Mesh; a: number; want: number; wait: number; y: number; vy: number; i: number }
  let g: Grid = new Int8Array(64), set: Piece[] = [], turn = 1, brain: Generator<void, number, void> | null = null, pace = 0, wait = 0, over = false, done = false, skin = "", t = 0, geo: THREE.BufferGeometry, last = -1, past: { g: Grid; turn: number }[] = [], undone = 0;
  const TOP = 0.275, px = (i: number) => (i & 7) - 3.5, pz = (i: number) => 3.5 - (i >> 3);
  const flat = (q: THREE.BufferGeometry, c: string, o: number) => {
    const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const dots = Array.from({ length: 24 }, () => flat(new THREE.CircleGeometry(0.15, 26), "#ffe14d", 0.8)), mark = flat(new THREE.RingGeometry(0.43, 0.48, 36), "#ffd23f", 0.9);
  function board() {
    if (skin === h.skin && root.children.length) return;
    skin = h.skin;
    root.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    root.clear();
    const [a, b, c, l, f] = SETS[skin] ?? SETS.classic;
    geo = bake([cyl(0.41, 0.41, 0.08, 44, a, [0, 0.04, 0]), cyl(0.41, 0.41, 0.08, 44, b, [0, -0.04, 0]), paint(new THREE.TorusGeometry(0.385, 0.035, 10, 44), a, [0, 0.07, 0], [Math.PI / 2, 0, 0]), paint(new THREE.TorusGeometry(0.385, 0.035, 10, 44), b, [0, -0.07, 0], [Math.PI / 2, 0, 0])]);
    const top = tex(1024, 1024, (q) => {
      q.fillStyle = c;
      q.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 14000; i++) {
        q.fillStyle = i % 2 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.05)";
        q.fillRect((i * 97.3) % 1024, (i * 61.7) % 1024, 3, 1);
      }
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const s = q.createRadialGradient(x * 128 + 64, y * 128 + 64, 10, x * 128 + 64, y * 128 + 64, 90);
        s.addColorStop(0, "rgba(255,255,255,.07)");
        s.addColorStop(1, "rgba(0,0,0,.08)");
        q.fillStyle = s;
        q.fillRect(x * 128, y * 128, 128, 128);
      }
      q.strokeStyle = l;
      q.lineWidth = 5;
      for (let i = 0; i <= 8; i++) {
        q.strokeRect(i * 128, -9, 0.01, 1050);
        q.strokeRect(-9, i * 128, 1050, 0.01);
      }
      q.fillStyle = l;
      for (const x of [2, 6]) for (const y of [2, 6]) {
        q.beginPath();
        q.arc(x * 128, y * 128, 11, 0, 7);
        q.fill();
      }
    }), face = mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: top, roughness: 0.85 }), false, true);
    face.rotation.x = -Math.PI / 2;
    face.position.y = TOP;
    root.add(mesh(bake([soft(9.4, 0.56, 9.4, 0.16, f, [0, -0.02, 0]), box(8.2, 0.02, 8.2, "#d8a850", [0, 0.25, 0])]), shine, true, true), face);
  }
  function place() {
    set.forEach((p) => scene.remove(p.m));
    set = [];
    for (let i = 0; i < 64; i++) if (g[i]) add(i, g[i], 0);
  }
  function add(i: number, w: number, y: number) {
    const m = mesh(geo, shine, true, true), a = w > 0 ? 0 : Math.PI;
    scene.add(m);
    set.push({ m, a, want: a, wait: 0, y, vy: 0, i });
  }
  function play(i: number) {
    const f = flips(g, i, turn);
    past.push({ g: g.slice(), turn });
    add(i, turn, 1.5);
    f.forEach((k) => {
      const p = set.find((q) => q.i === k)!, d = Math.max(Math.abs((k & 7) - (i & 7)), Math.abs((k >> 3) - (i >> 3)));
      p.want = turn > 0 ? 0 : Math.PI;
      p.wait = 0.16 + d * 0.085;
    });
    g = put(g, i, turn);
    last = i;
    wait = 0.75;
    if (!h.auto && !h.duo && turn > 0 && f.length > 5) {
      h.toast(`${f.length} flipped!`, true);
      h.coin(1);
    }
    if ([0, 7, 56, 63].includes(i)) T.st.bits.burst(px(i), 0.6, pz(i), ["#ffd23f", "#ffffff"], 16, 3.4, 0.1, 0.8, 6);
    turn = -turn;
    if (!moves(g, turn).length) {
      if (!moves(g, -turn).length) {
        over = true;
        wait = 1.6;
      } else {
        if (!h.auto) h.toast(`${h.duo ? NAME[turn > 0 ? 0 : 1] : turn > 0 ? "You" : foe().name} can't move`);
        turn = -turn;
      }
    }
    if (h.duo && !over) T.spin = turn > 0 ? 0 : 1;
  }
  const foe = () => FOES[h.level - 1] ?? FOES[0], n = (w: number) => g.reduce((s, v) => s + (v === w ? 1 : 0), 0), human = () => !h.auto && !over && wait <= 0 && (h.duo || turn > 0);
  return {
    reset() {
      board();
      g = new Int8Array(64);
      g[27] = g[36] = -1;
      g[28] = g[35] = 1;
      place();
      turn = 1;
      last = -1;
      over = done = false;
      past = [];
      undone = pace = 0;
      wait = 0.3;
      brain = null;
      T.spin = 0;
      if (!h.duo) h.stat(`Opponent ${h.level} of ${FOES.length}`);
    },
    update(dt) {
      t += dt;
      for (const p of set) {
        if (p.wait > 0) {
          if ((p.wait -= dt) <= 0) h.sound.tone(520 + (p.i % 8) * 30, 0.05, { type: "sine", vol: 0.16 });
          continue;
        }
        const gap = p.want - p.a;
        if (Math.abs(gap) > 0.01) p.a += Math.sign(gap) * Math.min(Math.abs(gap), dt * 9);
        else p.a = p.want;
        if (p.y > 0 || p.vy) {
          p.vy -= 26 * dt;
          p.y += p.vy * dt;
          if (p.y <= 0) {
            p.y = 0;
            p.vy = p.vy < -3 ? -p.vy * 0.25 : 0;
            if (p.vy) {
              h.sound.tone(190, 0.07, { type: "sine", vol: 0.4, to: 80 });
              h.sound.noise(0.04, { f: 1500, vol: 0.2 });
            }
          }
        }
      }
      if (wait > 0) {
        if ((wait -= dt) > 0) return;
        if (over && !done) {
          done = true;
          const a = n(1), b = n(-1);
          if (h.duo) return h.duel(a === b ? -1 : a > b ? 0 : 1, `${a} discs to ${b}`);
          if (a > b) h.win(a - b >= 20 && !undone ? 3 : a - b >= 8 ? 2 : 1, `${a} to ${b}!`);
          else h.over(a === b ? `A draw at ${a} each` : `${foe().name} wins ${b} to ${a}`);
        }
        return;
      }
      if (over) return;
      if (human()) {
        if (!h.input.pressed) return;
        if (T.btn.at(h.input.x, h.input.y) === "undo") {
          let p = past.pop();
          while (p && !h.duo && p.turn < 0) p = past.pop();
          if (!p) return;
          g = p.g;
          turn = p.turn;
          if (h.duo) T.spin = turn > 0 ? 0 : 1;
          undone++;
          last = -1;
          place();
          h.sound.whoosh();
          return;
        }
        const p = T.pick(h.input.x, h.input.y, TOP), x = Math.floor(p.x + 4), y = Math.floor(4 - p.z);
        if (x < 0 || x > 7 || y < 0 || y > 7) return;
        const i = y * 8 + x;
        if (!g[i] && flips(g, i, turn).length) play(i);
        else if (!g[i]) {
          h.toast("That square traps nothing");
          h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
        }
        return;
      }
      const f = h.auto ? { d: 2, n: 10 } : foe();
      brain ??= think(g, turn, f.d, f.n);
      pace += dt;
      for (const t0 = performance.now(); performance.now() - t0 < 10; ) {
        if (pace < 0.5) break;
        const r = brain.next();
        if (r.done) {
          brain = null;
          pace = 0;
          play(r.value);
          break;
        }
      }
    },
    draw(dt) {
      for (const p of set) {
        const q = Math.sin(p.a);
        p.m.position.set(px(p.i), TOP + 0.09 + p.y + q * 0.85, pz(p.i));
        p.m.rotation.set(0, 0, p.a);
      }
      dots.forEach((m) => (m.visible = false));
      if (human()) moves(g, turn).forEach((i, k) => {
        if (!dots[k]) return;
        dots[k].visible = true;
        dots[k].position.set(px(i), TOP + 0.01, pz(i));
        dots[k].scale.setScalar(1 + Math.sin(t * 4 + i) * 0.14);
      });
      mark.visible = last >= 0;
      if (last >= 0) mark.position.set(px(last), TOP + 0.008, pz(last));
      T.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        duel(T.ov, { name: h.duo ? NAME[0] : "You", sub: `${n(1)} discs`, color: h.duo ? COL[0] : "#2f8bff", on: turn > 0 && !over }, { name: h.duo ? NAME[1] : foe().name, sub: brain && pace > 0.5 ? "Thinking…" : `${n(-1)} discs`, color: h.duo ? COL[1] : foe().c, on: turn < 0 && !over });
        if (human() && past.length) T.btn.add(T.ov, "undo", "Undo", h.w > h.h * 1.15 ? 14 : h.w / 2 - 46, h.h - 58, 92, 44);
      });
    },
    poster() {
      g = new Int8Array(64);
      ["........", "..0.1...", "..0010..", ".111010.", "..10110.", "..01110.", "....1...", "........"].forEach((r, y) => [...r].forEach((c, x) => (g[y * 8 + x] = c === "1" ? 1 : c === "0" ? -1 : 0)));
      place();
      for (const k of [20, 29, 38]) {
        const p = set.find((q) => q.i === k);
        if (p) p.a = 0.7 + ((k - 20) / 9) * 0.55;
      }
      last = -1;
      turn = 1;
      T.close(0.55, 44, 0.4, 0, 0, 0.3);
      wait = 1;
      this.draw(0);
    },
    resize: (w, hh, d) => T.resize(w, hh, d),
    destroy: () => T.destroy(),
  };
}
