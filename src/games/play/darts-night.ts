import { THREE, bake, ball, box, cyl, light, mat, mesh, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { COL, NAME, other, type Who } from "../kit/duo";
import { TAU, clamp, ease, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 41, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 2, 4, -1, 2, -1, -1, 5, -1, 4, -1, 2, -1, 1, -1] };

const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Ring edges, in board units (the double ring ends at 1.7). */
const R = { bull: 0.085, outer: 0.19, t0: 0.93, t1: 1.07, d0: 1.56, d1: 1.7 }, BY = 2.35, WALL = -2;
const SETS: Record<string, [string, string]> = { union: ["#2f6bff", "#ff4d5e"], lime: ["#b8f02a", "#14202a"], rose: ["#ff6ab0", "#ffe14a"], gold: ["#ffc933", "#8a2fd0"] };
const FOES: [string, number][] = [["Barry", 0.1], ["Mo", 0.2], ["Sheila", 0.3], ["Big Ken", 0.4], ["Dot", 0.5], ["Callum", 0.6], ["Wes", 0.69], ["Maureen", 0.78], ["The Hammer", 0.87], ["Silky Jim", 0.96]];
interface Spot { n: number; m: number; x: number; y: number }

/** What a dart at (x, y) from the middle scores. */
export function value(x: number, y: number): { s: number; m: number; n: number } {
  const r = Math.hypot(x, y);
  if (r < R.bull) return { s: 50, m: 2, n: 25 };
  if (r < R.outer) return { s: 25, m: 1, n: 25 };
  if (r > R.d1) return { s: 0, m: 0, n: 0 };
  const a = (Math.atan2(x, y) + TAU + Math.PI / 20) % TAU, n = ORDER[Math.floor((a / TAU) * 20) % 20], m = r > R.t0 && r < R.t1 ? 3 : r > R.d0 ? 2 : 1;
  return { s: n * m, m, n };
}
export function spot(n: number, m: number): Spot {
  if (n === 25) return { n, m, x: 0, y: m === 2 ? 0 : 0.14 };
  const a = (ORDER.indexOf(n) / 20) * TAU, r = m === 3 ? 1 : m === 2 ? 1.63 : 1.32;
  return { n, m, x: Math.sin(a) * r, y: Math.cos(a) * r };
}
const ALL: [number, number][] = [];
for (let n = 20; n > 0; n--) ALL.push([n, 3]);
for (let n = 20; n > 0; n--) ALL.push([n, 1]);
ALL.push([25, 2], [25, 1]);
for (let n = 20; n > 0; n--) ALL.push([n, 2]);
const ENDS: [number, number][] = [...[16, 20, 8, 18, 12, 10, 4, 14, 6, 2, 19, 17, 15, 13, 11, 9, 7, 5, 3, 1].map((n) => [n, 2] as [number, number]), [25, 2]];
/** A way to finish from `left` with this many darts, or null. */
export function out(left: number, darts: number, dbl: boolean): [number, number][] | null {
  const ends = dbl ? ENDS : [...ALL].sort((a, b) => a[1] - b[1]);
  for (const e of ends) if (e[0] * e[1] === left) return [e];
  if (darts < 2) return null;
  for (const a of ALL.slice(0, 41)) {
    const q = left - a[0] * a[1];
    if (q < 1) continue;
    const r = out(q, 1, dbl);
    if (r) return [a, ...r];
  }
  if (darts < 3) return null;
  for (const a of [ALL[0], ALL[1], ALL[2], ALL[3], ALL[41], ...ALL.slice(4, 20)]) {
    const q = left - a[0] * a[1];
    if (q < 2) continue;
    const r = out(q, 2, dbl);
    if (r) return [a, ...r];
  }
  return null;
}
const name = ([n, m]: [number, number]) => (n === 25 ? (m === 2 ? "Bull" : "25") : (m === 3 ? "T" : m === 2 ? "D" : "") + n);

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#2a1a14", "#4a2c1c"], fog: [40, 90], fov: 40, sun: { dir: [-3, 6, 9], area: 7, power: 1.9, color: "#ffe2b0" }, ambient: { sky: "#ffe6c8", ground: "#6a3f28", power: 1.15 }, bloom: 0.25, clouds: 0 }), st = v.st, S = st.scene;
  const wood = tex(512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      const q = (i * 37) % 24;
      g.fillStyle = `rgb(${104 + q},${58 + q * 0.6},${34 + q * 0.4})`;
      g.fillRect(i * 64, 0, 64, 512);
      for (let k = 0; k < 26; k++) {
        g.fillStyle = `rgba(40,16,6,${0.05 + (k % 4) * 0.03})`;
        g.fillRect(i * 64 + ((k * 23) % 60), (k * 71 + i * 90) % 512, 1.5, 60 + ((k * 31) % 120));
      }
      g.fillStyle = "rgba(20,8,4,.6)";
      g.fillRect(i * 64, 0, 3, 512);
      g.fillStyle = "rgba(255,200,140,.16)";
      g.fillRect(i * 64 + 3, 0, 2, 512);
    }
  }, 4, 1);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.75 }));
  wall.position.set(0, 3.5, WALL);
  wall.receiveShadow = true;
  S.add(wall);
  const face = tex(1024, 1024, (g) => {
    const k = 1024 / 4.5, c = 512;
    g.fillStyle = "#15131c";
    g.fillRect(0, 0, 1024, 1024);
    const wedge = (i: number, r0: number, r1: number, col: string) => {
      const a = ((i - 0.5) / 20) * TAU - Math.PI / 2, b = a + TAU / 20;
      g.fillStyle = col;
      g.beginPath();
      g.arc(c, c, r1 * k, a, b);
      g.arc(c, c, r0 * k, b, a, true);
      g.fill();
    };
    for (let i = 0; i < 20; i++) {
      const dark = i % 2 === 0;
      wedge(i, 0, R.d1, dark ? "#1b1922" : "#f3e3bd");
      wedge(i, R.t0, R.t1, dark ? "#e0313c" : "#1c9a55");
      wedge(i, R.d0, R.d1, dark ? "#e0313c" : "#1c9a55");
    }
    for (let i = 0; i < 9000; i++) {
      const a = i * 2.399, r = Math.sqrt(i / 9000) * R.d1 * k;
      g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.07)";
      g.fillRect(c + Math.cos(a) * r, c + Math.sin(a) * r, 2, 2);
    }
    disc(g, c, c, R.outer * k, "#1c9a55");
    disc(g, c, c, R.bull * k, "#e0313c");
    g.strokeStyle = "#d5dae6";
    g.lineWidth = 2.6;
    for (const r of [R.bull, R.outer, R.t0, R.t1, R.d0, R.d1]) {
      g.beginPath();
      g.arc(c, c, r * k, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 20; i++) {
      const a = ((i - 0.5) / 20) * TAU;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * R.outer * k, c - Math.cos(a) * R.outer * k);
      g.lineTo(c + Math.sin(a) * R.d1 * k, c - Math.cos(a) * R.d1 * k);
      g.stroke();
      const b = (i / 20) * TAU;
      label(g, String(ORDER[i]), c + Math.sin(b) * 1.94 * k, c - Math.cos(b) * 1.94 * k + 3, 62, "#ffffff", "");
    }
  });
  const board = new THREE.Mesh(new THREE.CircleGeometry(2.2, 72), new THREE.MeshStandardMaterial({ map: face, roughness: 0.8 }));
  board.position.set(0, BY, WALL + 0.36);
  board.receiveShadow = true;
  S.add(board);
  // Surround, cabinet doors and a warm ring of light.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.3, 14, 64), plainM("#8c1f2c"));
  ring.position.set(0, BY, WALL + 0.2);
  ring.castShadow = ring.receiveShadow = true;
  const glow = new THREE.Mesh(new THREE.TorusGeometry(2.86, 0.045, 10, 80), light("#ffd9a0"));
  (glow.material as THREE.MeshBasicMaterial).color.multiplyScalar(1.7);
  glow.position.set(0, BY, WALL + 0.34);
  S.add(ring, glow, mesh(bake([cyl(2.24, 2.24, 0.3, 60, "#17151e", [0, BY, WALL + 0.2], [Math.PI / 2, 0, 0])]), mat.solid, true, true));
  function plainM(c: string) {
    return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  }
  // The rest of the room: a shelf of trophies, frames, lamps and bunting.
  const deco: THREE.BufferGeometry[] = [soft(26, 0.3, 0.25, 0.05, "#3a1d12", [0, -0.9, WALL + 0.1]), soft(26, 0.16, 0.3, 0.05, "#5a3020", [0, 6.1, WALL + 0.12])];
  for (const s of [-1, 1]) {
    deco.push(soft(3.1, 0.14, 0.7, 0.05, "#5a3020", [s * 5.6, 1.1, WALL + 0.35]), soft(1.9, 2.2, 0.12, 0.05, "#2a1710", [s * 5.6, 3.6, WALL + 0.08]), box(1.6, 1.9, 0.04, s < 0 ? "#2f6b5a" : "#2b4a86", [s * 5.6, 3.6, WALL + 0.16]), cyl(0.5, 0.5, 0.03, 30, s < 0 ? "#ffc933" : "#f3e3bd", [s * 5.6, 3.8, WALL + 0.19], [Math.PI / 2, 0, 0]), box(1, 0.12, 0.03, "#f3e3bd", [s * 5.6, 3, WALL + 0.19]));
    for (let i = 0; i < 3; i++) {
      const x = s * 5.6 + (i - 1) * 0.95, t = i === 1 ? 1.25 : 1;
      deco.push(cyl(0.2 * t, 0.26 * t, 0.12, 20, "#2a1710", [x, 1.24, WALL + 0.38]), cyl(0.05, 0.09, 0.26 * t, 14, "#ffc933", [x, 1.42, WALL + 0.38]), cyl(0.25 * t, 0.1, 0.38 * t, 20, "#ffc933", [x, 1.5 + 0.28 * t, WALL + 0.38]), ball(0.07, "#ffc933", [x - 0.27 * t, 1.55 + 0.26 * t, WALL + 0.38]), ball(0.07, "#ffc933", [x + 0.27 * t, 1.55 + 0.26 * t, WALL + 0.38]));
    }
  }
  for (let i = 0; i < 27; i++) {
    const x = (i - 13) * 0.72, sag = Math.sin((((i % 9) + 0.5) / 9) * Math.PI) * 0.45, f = new THREE.ConeGeometry(0.23, 0.45, 3, 1).toNonIndexed(), c = new THREE.Color(["#e0313c", "#ffffff", "#2f6bff", "#ffc933"][i % 4]), a = new Float32Array(f.attributes.position.count * 3);
    for (let k = 0; k < a.length; k += 3) c.toArray(a, k);
    f.setAttribute("color", new THREE.BufferAttribute(a, 3));
    f.deleteAttribute("uv");
    f.rotateX(Math.PI).scale(1, 1, 0.12).translate(x, 5.75 - sag, WALL + 0.5);
    deco.push(f);
  }
  S.add(mesh(bake(deco), mat.gloss, true, true));
  for (const s of [-1, 1]) {
    const l = new THREE.PointLight("#ffb35a", 14, 9, 1.8);
    l.position.set(s * 3.6, 4.9, 0.4);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), light("#ffe2a8"));
    (b.material as THREE.MeshBasicMaterial).color.multiplyScalar(2);
    b.position.set(s * 3.6, 4.9, -0.9);
    S.add(l, b, mesh(bake([cyl(0.1, 0.42, 0.36, 22, "#1f6a4a", [s * 3.6, 5.14, -0.9]), cyl(0.02, 0.02, 2, 6, "#2a1710", [s * 3.6, 6.2, -0.9])]), mat.gloss));
  }
  /** A dart pointing at -z, tip at the origin. */
  function dartGeo(a: string, b: string) {
    const p = [cyl(0.006, 0.02, 0.3, 8, "#dfe5ef", [0, 0, 0.15], [-Math.PI / 2, 0, 0]), cyl(0.05, 0.035, 0.42, 14, "#b9a06a", [0, 0, 0.5], [Math.PI / 2, 0, 0]), cyl(0.03, 0.045, 0.34, 10, b, [0, 0, 0.87], [Math.PI / 2, 0, 0])];
    for (let i = 0; i < 4; i++) p.push(cyl(0.053, 0.053, 0.02, 14, "#7a6434", [0, 0, 0.38 + i * 0.07], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 2; i++) p.push(box(0.46, 0.012, 0.36, a, [0, 0, 1.18], [0, 0, (i * Math.PI) / 2]), box(0.3, 0.014, 0.1, b, [0, 0, 1.3], [0, 0, (i * Math.PI) / 2]), box(0.2, 0.012, 0.16, a, [0, 0, 0.98], [0, 0, (i * Math.PI) / 2]));
    return bake(p);
  }
  let darts: THREE.Mesh[] = [], shown = "";
  const lv = () => clamp(h.level || 1, 1, 10), foe = () => FOES[lv() - 1], dbl = () => h.duo || lv() > 3, start = () => (h.duo || lv() < 6 ? 301 : 501);
  function kit() {
    const key = h.skin + h.duo;
    if (key === shown) return;
    shown = key;
    darts.forEach((d) => S.remove(d));
    const c = SETS[h.skin] ?? SETS.union;
    darts = ([0, 1] as Who[]).flatMap((w) => [0, 1, 2].map(() => {
      const d = mesh(dartGeo(h.duo ? COL[w] : w ? "#e8ecf6" : c[0], h.duo ? "#ffffff" : w ? "#2b3152" : c[1]), mat.gloss);
      S.add(d);
      return d;
    }));
  }
  let left: [number, number] = [301, 301], begin = 301, turn: Who = 0, n = 0, hits: { s: number; m: number; n: number }[] = [], phase: "aim" | "fly" | "after" | "end" = "aim", tp = 0, t = 0, ax = 0, ay = 0.4, hold = 0, fly = { x: 0, y: 0, T: 0.3 }, note = "", sub = "", noteT = 0, won: Who = 0, zoom = 0, last: Who = 1, total = 0, best = 0, botX = 0, botY = 0, keys = false, big = 0, wasDown = false, opened = false;
  const human = () => !h.auto && (h.duo || turn === 0);
  function begins(w: Who) {
    turn = w;
    n = 0;
    hits = [];
    begin = left[w];
    phase = "aim";
    tp = hold = 0;
    wasDown = false;
    think();
  }
  /** Computer: pick a target and spread around it. */
  function think() {
    const q = h.auto && turn === 0 ? 0.72 : foe()[1], way = out(left[turn], 3 - n, dbl());
    let g: Spot;
    if (way && (q > 0.3 || way.length === 1)) g = spot(...way[0]);
    else if (left[turn] > 60) g = q < 0.25 ? spot(Math.random() < 0.5 ? 20 : 25, 1) : spot(Math.random() < 0.85 ? 20 : 19, 3);
    else g = spot(clamp(left[turn] - (dbl() ? 32 : 0), 1, 20), 1);
    const e = lerp(0.52, 0.1, Math.sqrt(q)), a = rand(0, TAU), r = Math.sqrt(-2 * Math.log(Math.max(1e-6, Math.random()))) * e * 0.72;
    botX = g.x + Math.cos(a) * r;
    botY = g.y + Math.sin(a) * r;
  }
  /** How steady the hand is: the ring breathes in and out while you hold. */
  const breath = () => lerp(0.3, 0.035, 0.5 - 0.5 * Math.cos(clamp(hold, 0, 9) * 3.6)) * (hold > 2.6 ? 1 + (hold - 2.6) * 0.5 : 1);
  function throwAt(x: number, y: number) {
    fly = { x, y, T: 0.26 };
    phase = "fly";
    tp = 0;
    h.sound.noise(0.16, { f: 900, to: 2600, type: "bandpass", q: 2, vol: 0.16 });
  }
  function land() {
    const q = value(fly.x, fly.y), w = turn, rest = left[w] - q.s;
    hits.push(q);
    n++;
    h.sound.tone(170, 0.07, { type: "triangle", vol: 0.4, to: 80 });
    h.sound.noise(0.05, { f: 1200, vol: 0.3 });
    st.shake = 0.05;
    st.bits.burst(fly.x, BY + fly.y, WALL + 0.45, q.m === 3 || q.s === 50 ? ["#ffd23f", "#ffffff"] : ["#e8dcc0"], q.m > 1 ? 9 : 4, 1.7, 0.05, 0.4, 3);
    const tag = q.s === 50 ? "Bullseye!" : q.n === 25 ? "Outer bull" : q.m === 3 ? `Treble ${q.n}` : q.m === 2 ? `Double ${q.n}` : q.s ? String(q.s) : "Miss";
    note = tag;
    sub = "";
    noteT = 1;
    big = q.m === 3 || q.s === 50 ? 1 : 0;
    if (big) h.sound.coin(4);
    const bust = rest < 0 || (rest === 0 && dbl() && q.m !== 2) || (rest === 1 && dbl());
    if (bust) {
      left[w] = begin;
      note = "Bust!";
      sub = rest === 0 ? "You must end on a double" : `Back to ${begin}`;
      noteT = 1.6;
      h.sound.tone(160, 0.35, { type: "sawtooth", vol: 0.1, to: 90 });
      phase = "after";
      tp = -0.3;
      return;
    }
    left[w] = rest;
    if (rest === 0) {
      won = w;
      phase = "end";
      tp = 0;
      note = "Game shot!";
      noteT = 2;
      h.sound.winner();
      for (let i = 0; i < 4; i++) st.bits.burst(rand(-3, 3), BY + rand(1, 3), WALL + 1, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 22, 4, 0.12, 1.5, 5);
      return;
    }
    if (n === 3) {
      total = hits.reduce((a, b) => a + b.s, 0);
      if (human() || !h.duo) best = turn === 0 ? Math.max(best, total) : best;
      if (total >= 100) {
        note = total === 180 ? "ONE HUNDRED AND EIGHTY!" : `${total}!`;
        noteT = 1.8;
        big = 1;
        h.sound.winner();
        if (!h.duo && w === 0) h.coin(total === 180 ? 20 : 5);
      } else sub = `${total} scored`;
      phase = "after";
      tp = 0;
      return;
    }
    phase = "aim";
    tp = hold = 0;
    wasDown = false;
    think();
  }
  function frame() {
    const tall = h.h > h.w;
    // Without the score panels the board gets the whole picture.
    if (h.clean) return v.fit([[-2.9, BY + 2.5, WALL], [2.9, BY - 2.5, WALL]], [0, 0.04, 1], { top: 4, bottom: 4, side: 4 });
    v.fit(tall ? [[-2.9, BY + 2.9, WALL], [2.9, BY - 2.9, WALL]] : [[-2.9, BY + 2.42, WALL], [2.9, BY - 2.42, WALL]], [0, 0.04, 1], { top: tall ? 150 : 46, bottom: tall ? 150 : 4, side: tall ? 6 : 176 });
  }
  const camHome = new THREE.Vector3();
  return {
    reset() {
      kit();
      left = [start(), start()];
      best = total = 0;
      noteT = big = 0;
      opened = false;
      if (h.duo) last = other(last);
      frame();
      camHome.copy(st.cam.position);
      ax = 0;
      ay = 0.5;
      darts.forEach((d) => (d.visible = false));
      begins(h.duo ? last : 0);
    },
    update(dt) {
      t += dt;
      tp += dt;
      noteT -= dt;
      big = Math.max(0, big - dt * 0.8);
      const i = h.input;
      h.stat(h.duo ? `${left[0]} : ${left[1]}` : `${left[0]} left`);
      if (phase === "aim") {
        if (human()) {
          const a = v.at(0, BY, WALL + 0.36), b = v.at(1, BY + 1, WALL + 0.36), lift = i.touch ? 62 : 0;
          const kx = i.axis, ky = (i.held("ArrowUp", "KeyW") ? 1 : 0) - (i.held("ArrowDown", "KeyS") ? 1 : 0);
          if (kx || ky) keys = true;
          if (i.pressed) keys = false;
          if (keys) {
            const s = i.held("Space") ? 0.45 : 1.5;
            ax += kx * s * dt;
            ay += ky * s * dt;
          } else if (!i.touch || i.down) {
            ax = (i.x - a.x) / (b.x - a.x);
            ay = (i.y - lift - a.y) / (b.y - a.y);
          }
          ax = clamp(ax, -2.3, 2.3);
          ay = clamp(ay, -2.3, 2.3);
          const dn = i.down || i.held("Space");
          if (i.pressed || i.hit("Space")) {
            hold = 0;
            wasDown = true;
          }
          if (dn && wasDown) hold += dt;
          else if (wasDown) {
            // Let go: the dart lands somewhere inside the ring.
            opened = true;
            const r = breath() * Math.sqrt(Math.random()), q = rand(0, TAU);
            throwAt(ax + Math.cos(q) * r + Math.sin(t * 1.9) * 0.012, ay + Math.sin(q) * r);
          }
        } else {
          ax += (botX - ax) * ease(4, dt);
          ay += (botY - ay) * ease(4, dt);
          hold = Math.max(0, tp - 0.35);
          if (tp > 1.15) throwAt(botX, botY);
        }
      } else if (phase === "fly" && tp >= fly.T) land();
      else if (phase === "after" && tp > 1.35) {
        darts.forEach((d) => (d.visible = false));
        begins(other(turn));
      } else if (phase === "end" && tp > 1.8) {
        tp = -99;
        const l = left[other(won)];
        if (h.duo) h.duel(won, `${l} left on the other side`);
        else if (won === 0) {
          h.coin(10);
          h.win(l >= 100 ? 3 : l >= 40 ? 2 : 1, "Game shot!");
        } else h.over(`${foe()[0]} checked out`);
      }
      // Darts: in the hand, in the air, in the board.
      for (let k = 0; k < 3; k++) {
        const d = darts[turn * 3 + k], tilt = 0.1 + ((k * 7) % 3) * 0.04;
        if (k < n) continue;
        if (phase === "fly" && k === n) {
          const u = clamp(tp / fly.T, 0, 1);
          d.visible = true;
          d.position.set(lerp(0.9, fly.x, u), lerp(BY - 1.6, BY + fly.y, u) + Math.sin(u * Math.PI) * 0.5, lerp(5.6, WALL + 0.34, u));
          d.rotation.set(lerp(0.35, -tilt, u), lerp(-0.1, 0.06, u), u * 5);
          if (u > 0.94) d.rotation.z = 0.78 + k;
        } else if (k >= n) d.visible = false;
      }
      const z = phase === "aim" && hold > 0 && human() ? 1 : phase === "after" ? 0.6 : 0;
      zoom += (z - zoom) * ease(3, dt);
      st.cam.position.set(camHome.x + zoom * clamp(ax, -1, 1) * 0.12, camHome.y + zoom * clamp(ay, -1, 1) * 0.1, camHome.z - zoom * 0.5);
      st.follow(0, 1.5, 0);
    },
    draw(dt) {
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g, tall = o.h > o.w;
        if (phase === "aim") {
          const p = v.at(ax, BY + ay, WALL + 0.36), u = v.at(ax + 1, BY + ay, WALL + 0.36).x - p.x, r = (hold > 0 ? breath() : 0.3) * u;
          g.lineWidth = 3.5;
          g.strokeStyle = "rgba(20,14,30,.55)";
          g.beginPath();
          g.arc(p.x, p.y + 1.5, r, 0, TAU);
          g.stroke();
          g.strokeStyle = r < u * 0.08 ? "#7dffa0" : "#ffe14a";
          g.beginPath();
          g.arc(p.x, p.y, r, 0, TAU);
          g.stroke();
          disc(g, p.x, p.y, 3, "#ffffff");
        }
        ([0, 1] as Who[]).forEach((w) => {
          const W = tall ? o.w / 2 - 12 : 172, x = tall ? 8 + w * (o.w / 2 - 4) + (w ? 4 : 0) : w ? o.w - W - 8 : 8, y = tall ? 54 : o.h / 2 - 86, on = turn === w && phase !== "end", H = tall ? 88 : 172, nm = h.duo ? NAME[w] : w ? foe()[0] : "You";
          rr(g, x, y, W, H, 14);
          g.fillStyle = INK;
          g.fill();
          if (on) {
            g.lineWidth = 3;
            g.strokeStyle = h.duo ? COL[w] : "#ffd23f";
            g.stroke();
          }
          label(g, nm, x + W / 2, y + 18, 16, on ? "#ffffff" : "#b9b2d8", "");
          label(g, String(left[w]), x + W / 2, y + (tall ? 47 : 62), tall ? 34 : 54, "#ffffff", "");
          if (!on) return;
          const bw = (W - 24) / 3;
          for (let k = 0; k < 3; k++) {
            const q = hits[k], yy = y + (tall ? 67 : 98);
            rr(g, x + 9 + k * (bw + 3), yy, bw, tall ? 16 : 26, 6);
            g.fillStyle = q ? (q.m === 3 || q.s === 50 ? "#ffd23f" : "#3a3560") : "rgba(255,255,255,.12)";
            g.fill();
            if (q) label(g, q.s ? name([q.n, q.m]) : "0", x + 9 + k * (bw + 3) + bw / 2, yy + (tall ? 8.5 : 13.5), tall ? 12 : 16, q.m === 3 || q.s === 50 ? "#1a1626" : "#ffffff", "");
          }
          const way = phase === "aim" ? out(left[w], 3 - n, dbl()) : null;
          if (way && !tall) {
            label(g, "Finish", x + W / 2, y + 137, 12, "#b9b2d8", "");
            label(g, way.map(name).join("  "), x + W / 2, y + 155, 18, "#7dffa0", "");
          } else if (way) label(g, `Finish: ${way.map(name).join("  ")}`, o.w / 2, y + 108, 19, "#7dffa0");
        });
        if (noteT > 0 && !h.auto) {
          g.globalAlpha = clamp(noteT * 3, 0, 1);
          const s = Math.min(46, (o.w / note.length) * 1.5) * (1 + big * 0.12);
          label(g, note, o.w / 2, tall ? o.h - 104 : o.h * 0.2, s, big ? "#ffd23f" : "#ffffff");
          if (sub) label(g, sub, o.w / 2, (tall ? o.h - 104 : o.h * 0.2) + s * 0.95, 19, "#ffffff");
          g.globalAlpha = 1;
        }
        if (!opened && human()) label(g, h.input.touch ? "Hold to aim, let go when the ring is small" : "Hold the button, let go when the ring is small", o.w / 2, o.h - 24, Math.min(17, o.w / 26), "#ffe9a8");
      });
    },
    poster() {
      turn = 0;
      [[0, 1.02], [-0.16, 0.97], [0.03, 0.02]].forEach(([x, y], k) => {
        const d = darts[k];
        d.visible = true;
        d.position.set(x, BY + y, WALL + 0.34);
        d.rotation.set(-0.14 - k * 0.04, 0.1 - k * 0.05, 0.78 + k);
      });
      st.cam.clearViewOffset();
      st.cam.fov = 42;
      st.cam.position.set(1.5, BY + 1.35, WALL + 4.6);
      st.cam.lookAt(-0.12, BY + 0.28, WALL + 0.5);
      st.cam.updateProjectionMatrix();
      v.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      frame();
      camHome.copy(st.cam.position);
    },
    destroy: () => v.destroy(),
  };
}
