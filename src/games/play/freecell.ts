import { CardTable, shuffled } from "../kit/cardtable";
import { RED } from "../kit/cards";
import { clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 82, root: 43, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 2, -1, -1, 4, -1, -1, 2, -1, -1, 1, -1, -1, -1, -1], beat: "soft" };

const R = (c: number) => c % 13, S = (c: number) => Math.floor(c / 13);
/** free: four cells, -1 when empty. home: cards put away per suit. */
export interface Lay { cols: number[][]; free: number[]; home: number[] }
/** Places: 0-7 columns, 8-11 cells, 12-15 home. */
export interface Move { from: number; n: number; to: number }
const copy = (d: Lay): Lay => ({ cols: d.cols.map((c) => [...c]), free: [...d.free], home: [...d.home] });
export function lay(seed: number): Lay {
  const a = shuffled(52, seeded(seed)), cols: number[][] = Array.from({ length: 8 }, () => []);
  a.forEach((c, i) => cols[i % 8].push(c));
  return { cols, free: [-1, -1, -1, -1], home: [0, 0, 0, 0] };
}
const top = (c: number[]) => c[c.length - 1];
export const sits = (c: number, on: number | undefined) => on === undefined || (RED(on) !== RED(c) && R(on) === R(c) + 1);
export function run(c: number[]) {
  let k = c.length ? 1 : 0;
  while (k < c.length && sits(c[c.length - k], c[c.length - k - 1])) k++;
  return k;
}
/** The most cards that can travel together right now. */
export const room = (d: Lay, toEmpty: boolean) => (d.free.filter((c) => c < 0).length + 1) * 2 ** Math.max(0, d.cols.filter((c) => !c.length).length - (toEmpty ? 1 : 0));
export function can(d: Lay, m: Move) {
  const c = m.from < 8 ? d.cols[m.from][d.cols[m.from].length - m.n] : d.free[m.from - 8];
  if (c === undefined || c < 0 || m.from === m.to) return false;
  if (m.to >= 12) return m.n === 1 && m.to - 12 === S(c) && d.home[S(c)] === R(c);
  if (m.to >= 8) return m.n === 1 && d.free[m.to - 8] < 0;
  return sits(c, top(d.cols[m.to])) && m.n <= (m.from < 8 ? room(d, !d.cols[m.to].length) : 1);
}
export function act(d: Lay, m: Move) {
  const cs = m.from < 8 ? d.cols[m.from].splice(-m.n) : [d.free[m.from - 8]];
  if (m.from >= 8) d.free[m.from - 8] = -1;
  if (m.to >= 12) d.home[m.to - 12]++;
  else if (m.to >= 8) d.free[m.to - 8] = cs[0];
  else d.cols[m.to].push(...cs);
}
/** A card nobody below will need again can go home at once. */
export function free(d: Lay): Move | null {
  const ok = (c: number) => d.home[S(c)] === R(c) && (R(c) < 2 || (RED(c) ? [0, 3] : [1, 2]).every((s) => d.home[s] >= R(c)));
  for (let i = 0; i < 8; i++) if (d.cols[i].length && ok(top(d.cols[i]))) return { from: i, n: 1, to: 12 + S(top(d.cols[i])) };
  for (let i = 0; i < 4; i++) if (d.free[i] >= 0 && ok(d.free[i])) return { from: 8 + i, n: 1, to: 12 + S(d.free[i]) };
  return null;
}
function options(d: Lay): Move[] {
  const out: Move[] = [], cell = d.free.indexOf(-1), gap = d.cols.findIndex((c) => !c.length);
  for (let f = 0; f < 12; f++) {
    const c = f < 8 ? top(d.cols[f]) : d.free[f - 8];
    if (c === undefined || c < 0) continue;
    if (d.home[S(c)] === R(c)) out.push({ from: f, n: 1, to: 12 + S(c) });
    const k = f < 8 ? run(d.cols[f]) : 1;
    for (let t = 0; t < 8; t++) {
      if (t === f || !d.cols[t].length) continue;
      const need = R(top(d.cols[t])) - R(c);
      if (need >= 1 && need <= k && can(d, { from: f, n: need, to: t })) out.push({ from: f, n: need, to: t });
    }
    if (gap >= 0 && f < 8 && k < d.cols[f].length) out.push({ from: f, n: Math.min(k, room(d, true)), to: gap });
    if (gap >= 0 && f >= 8) out.push({ from: f, n: 1, to: gap });
    if (cell >= 0 && f < 8) out.push({ from: f, n: 1, to: 8 + cell });
  }
  return out;
}
const key = (d: Lay) => d.cols.map((c) => String.fromCharCode(...c.map((v) => v + 48))).sort().join("|") + "/" + d.free.filter((c) => c >= 0).sort((a, b) => a - b).join();
/** Lower is closer to done. */
function worth(d: Lay) {
  let v = 0;
  for (const c of d.cols) for (let i = 0; i < c.length; i++) {
    if (d.home[S(c[i])] === R(c[i])) v += (c.length - 1 - i) * 2.2;
    if (i && !sits(c[i], c[i - 1])) v += 1.4;
    for (let k = 0; k < i; k++) if (R(c[k]) < R(c[i])) {
      v += 1.1;
      break;
    }
  }
  return v + (52 - d.home.reduce((a, b) => a + b, 0)) * 3 + d.free.filter((c) => c >= 0).length * 2.4 - d.cols.filter((c) => !c.length).length * 3;
}
/** Best-first search. Returns the moves to the end, or null when it gives up. */
export function solve(from: Lay, limit = 5000): Move[] | null {
  interface Node { d: Lay; v: number; up: Node | null; ms: Move[] }
  const settle = (d: Lay, ms: Move[]) => {
    for (let m = free(d); m; m = free(d)) {
      act(d, m);
      ms.push(m);
    }
  };
  const heap: Node[] = [], push = (n: Node) => {
    heap.push(n);
    for (let i = heap.length - 1; i; ) {
      const p = (i - 1) >> 1;
      if (heap[p].v <= heap[i].v) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  }, pull = () => {
    const a = heap[0], z = heap.pop()!;
    if (heap.length) {
      heap[0] = z;
      for (let i = 0; ; ) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1].v < heap[c].v) c++;
        if (heap[i].v <= heap[c].v) break;
        [heap[c], heap[i]] = [heap[i], heap[c]];
        i = c;
      }
    }
    return a;
  };
  const seen = new Set<string>(), d0 = copy(from), m0: Move[] = [];
  settle(d0, m0);
  push({ d: d0, v: worth(d0), up: null, ms: m0 });
  for (let k = 0; k < limit && heap.length; k++) {
    const n = pull();
    if (n.d.home.every((x) => x === 13)) {
      const out: Move[] = [];
      for (let q: Node | null = n; q; q = q.up) out.unshift(...q.ms);
      return out;
    }
    for (const m of options(n.d)) {
      const d = copy(n.d), ms = [m];
      act(d, m);
      settle(d, ms);
      const s = key(d);
      if (seen.has(s)) continue;
      seen.add(s);
      push({ d, v: worth(d), up: n, ms });
    }
  }
  return null;
}
export function deal(lv: number): { seed: number; log: Move[] } {
  for (let s = lv * 50; ; s++) {
    const log = solve(lay(s), 2500);
    if (log) return { seed: s, log };
  }
}

export function create(h: Host): Game {
  const T = new CardTable(h), { cv, bits } = T;
  let d = lay(1), x0 = 0, gap = 8, past: Lay[] = [], moves = 0, script: Move[] = [], si = 0, pace = 0, auto = 0, plan: Move[] = [], ending = false, bare = false;
  const colX = (i: number) => x0 + i * (T.cw + gap) + T.cw / 2, topY = () => 60 + T.ch / 2, colY = () => 60 + T.ch * 1.5 + Math.max(10, T.cw * 0.16);
  const spot = (p: number): [number, number] => (p >= 8 ? [colX(p - 8), topY()] : d.cols[p].length ? [colX(p), T.look[top(d.cols[p])].ty] : [colX(p), colY()]);
  function layout() {
    gap = clamp(cv.w * 0.01, 3, 16);
    T.cw = Math.floor(Math.min((cv.w - gap * 9) / 8, (cv.h - 60) / (cv.h > cv.w ? 5.4 : 4.9), 112));
    x0 = (cv.w - T.cw * 8 - gap * 7) / 2;
    aim();
    T.snap();
  }
  function aim() {
    const room = cv.h - colY() - T.ch / 2 - (cv.h > cv.w ? 62 : 8);
    d.cols.forEach((c, i) => {
      const f = Math.min(T.cw * 0.4, room / Math.max(1, c.length - 1));
      c.forEach((id, k) => T.put(id, colX(i), colY() + k * f, true, i * 100 + k));
    });
    d.free.forEach((c, i) => c >= 0 && T.put(c, colX(i), topY(), true, 900 + i));
    d.home.forEach((n, s) => {
      for (let r = 0; r < n; r++) T.put(s * 13 + r, colX(4 + s), topY(), true, 1000 + r);
    });
  }
  function go(m: Move, own = true) {
    if (own) past.push(copy(d));
    const c = m.from < 8 ? top(d.cols[m.from]) : d.free[m.from - 8];
    act(d, m);
    if (own) moves++;
    T.unpoint();
    aim();
    if (m.to >= 12) {
      h.sound.pop(d.home[m.to - 12] - 1);
      T.look[c].z = 2000;
      bits.burst(colX(m.to - 8), topY(), ["#ffd23f", "#ffffff"], 9, 170, 3.5);
    } else h.sound.noise(0.05, { f: 2400, vol: 0.16 });
    auto = 0.22;
    if (d.home.every((n) => n === 13)) T.party(Array.from({ length: 52 }, (_, i) => (i % 4) * 13 + 12 - Math.floor(i / 4)));
  }
  return {
    reset() {
      const w = deal(h.auto && h.phase === "ready" ? 5 : h.level);
      d = lay(w.seed);
      script = w.log;
      si = moves = pace = auto = 0;
      past = [];
      plan = [];
      ending = false;
      T.fresh(Array.from({ length: 52 }, (_, i) => i), cv.w / 2, -80);
      layout();
      T.look.forEach((l) => {
        l.x = cv.w / 2;
        l.y = -T.ch;
        l.flip = 0;
      });
      let k = 0;
      for (let r = 0; r < 7; r++) for (const c of d.cols) if (c[r] !== undefined) T.look[c[r]].wait = k++ * 0.022;
      h.stat(`Deal ${h.level}`);
    },
    update(dt) {
      T.update(dt);
      if (T.partying) {
        if (T.done(dt)) h.win(moves < 70 ? 3 : moves < 100 ? 2 : 1, "All home!");
        return;
      }
      if (h.auto) {
        if ((pace += dt) < 0.3 || T.t < 1.5) return;
        pace = 0;
        if (si < script.length) go(script[si++]);
        return;
      }
      if (!T.hold && T.t > 1.4 && (auto -= dt) <= 0) {
        const m = free(d);
        if (m) return go(m, false);
        if (ending) {
          for (let f = 0; f < 12; f++) {
            const c = f < 8 ? top(d.cols[f]) : d.free[f - 8];
            if (c !== undefined && c >= 0 && d.home[S(c)] === R(c)) return go({ from: f, n: 1, to: 12 + S(c) }, false);
          }
          ending = false;
        }
      }
      const b = T.pressed(), i = h.input;
      if (b === "undo" || i.hit("KeyZ")) {
        const p = past.pop();
        if (p) {
          d = p;
          moves++;
          auto = 1.2;
          aim();
          h.sound.whoosh();
        }
        return;
      }
      if (b === "hint" || i.hit("KeyH")) {
        plan = solve(d, 6000) ?? [];
        const m = plan[0];
        if (m) T.point(m.from < 8 ? d.cols[m.from].slice(-m.n) : [d.free[m.from - 8]], spot(m.to));
        else h.toast("No way out from here. Undo a few moves");
        return;
      }
      T.handle(
        (x, y) => {
          for (let f = 0; f < 4; f++) if (d.free[f] >= 0 && T.at(x, y, [d.free[f]]) >= 0) return { ids: [d.free[f]], from: 8 + f, n: 1 };
          for (let c = 0; c < 8; c++) {
            const id = T.at(x, y, d.cols[c]);
            if (id < 0) continue;
            const k = d.cols[c].length - d.cols[c].indexOf(id);
            if (k <= run(d.cols[c])) return { ids: d.cols[c].slice(-k), from: c, n: k };
            return null;
          }
          return null;
        },
        (q, x, y) => {
          let best = -1, far = T.cw * 1.05;
          for (let to = 0; to < 16; to++) {
            if (to === q.from) continue;
            const [a, c] = spot(to), dist = Math.hypot(x - a, (y - c) * 0.55);
            if (dist < far && can(d, { from: q.from, n: q.n, to })) {
              far = dist;
              best = to;
            }
          }
          if (best < 0) {
            if (q.n > room(d, false) ) h.toast(`Room for ${room(d, false)} card${room(d, false) > 1 ? "s" : ""} at once`);
            return false;
          }
          go({ from: q.from, n: q.n, to: best });
          return true;
        },
        (q) => {
          const v = (to: number) => (to >= 12 ? 4 : to >= 8 ? 1 : d.cols[to].length ? 3 : 2), to = Array.from({ length: 16 }, (_, k) => k).filter((k) => can(d, { from: q.from, n: q.n, to: k })).sort((a, c) => v(c) - v(a))[0];
          if (to === undefined || (q.from >= 8 && to >= 8 && to < 12)) return false;
          go({ from: q.from, n: q.n, to });
          return true;
        },
        aim,
      );
      h.stat(`Deal ${h.level} · ${moves} moves`);
    },
    draw(dt) {
      T.begin(dt);
      if (!bare) for (let i = 0; i < 8; i++) {
        T.slot(colX(i), topY(), i >= 4 ? i - 4 : -1);
        T.slot(colX(i), colY());
      }
      T.cards();
      bits.draw(cv.g);
      T.buttons([["undo", "Undo"], ["hint", "Hint", "#2f8bff"]]);
    },
    poster() {
      const w = deal(5);
      d = lay(w.seed);
      w.log.slice(0, Math.floor(w.log.length * 0.35)).forEach((m) => act(d, m));
      T.fresh(Array.from({ length: 52 }, (_, i) => i), 0, 0);
      T.cw = Math.min(cv.w / 5.4, cv.h / 3.5);
      gap = T.cw * 0.07;
      x0 = (cv.w - T.cw * 8 - gap * 7) / 2;
      aim();
      T.snap();
      T.look.forEach((l) => (l.y -= T.cw * 0.9));
      [0, 13, 26, 39].forEach((c, i) => {
        const l = T.look[c];
        l.flip = 1;
        l.k = 1.35;
        l.x = cv.w * 0.5 + (i - 1.5) * T.cw * 0.95;
        l.y = cv.h * 0.66 + Math.abs(i - 1.5) * T.cw * 0.1;
        l.rot = (i - 1.5) * 0.14;
        l.z = 5000 + i;
      });
      bare = true;
      this.draw(0);
      bare = false;
    },
    resize(w, hh, dp) {
      cv.resize(w, hh, dp);
      if (T.look.length) layout();
    },
    destroy: () => T.destroy(),
  };
}
