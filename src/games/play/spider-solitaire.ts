import { CardTable, shuffled } from "../kit/cardtable";
import { clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 80, root: 38, mood: "minor", chords: [0, 5, 3, 4], lead: [0, -1, -1, 2, -1, -1, 4, -1, 3, -1, -1, 2, -1, 1, -1, -1], beat: "soft" };

/** Levels 1-20 use one suit, 21-40 two, 41-60 all four. */
export const suits = (lv: number) => (lv <= 20 ? 1 : lv <= 40 ? 2 : 4);
/** down: how many cards of a column are still face down. */
export interface Spread { cols: number[][]; down: number[]; stock: number[]; home: number[][] }
export interface Move { from: number; n: number; to: number }
export const DEAL: Move = { from: -1, n: 0, to: -1 };
const R = (c: number) => c % 13;
export const suitOf = (c: number, n: number) => { const k = Math.floor(c / 13); return n === 1 ? 0 : n === 2 ? k % 2 : k % 4; };
const copy = (d: Spread): Spread => ({ cols: d.cols.map((c) => [...c]), down: [...d.down], stock: [...d.stock], home: d.home.map((c) => [...c]) });
export function spread(seed: number): Spread {
  const a = shuffled(104, seeded(seed)), cols = Array.from({ length: 10 }, (_, i) => a.splice(0, i < 4 ? 6 : 5));
  return { cols, down: cols.map((c) => c.length - 1), stock: a, home: [] };
}
/** How many cards at the end of a column move as one. */
export function run(d: Spread, i: number, n: number) {
  const c = d.cols[i];
  let k = c.length ? 1 : 0;
  while (k < c.length - d.down[i] && R(c[c.length - k - 1]) === R(c[c.length - k]) + 1 && suitOf(c[c.length - k - 1], n) === suitOf(c[c.length - k], n)) k++;
  return k;
}
export const fits = (d: Spread, c: number, to: number) => !d.cols[to].length || R(d.cols[to][d.cols[to].length - 1]) === R(c) + 1;
export function act(d: Spread, m: Move, n: number): number[] {
  if (m.from < 0) d.cols.forEach((c) => d.stock.length && c.push(d.stock.pop()!));
  else {
    d.cols[m.to].push(...d.cols[m.from].splice(-m.n));
    d.down[m.from] = Math.min(d.down[m.from], Math.max(0, d.cols[m.from].length - 1));
  }
  // King to ace in one suit leaves the table.
  const out: number[] = [];
  for (let i = 0; i < 10; i++) if (run(d, i, n) >= 13) {
    const cs = d.cols[i].splice(-13);
    d.home.push(cs);
    d.down[i] = Math.min(d.down[i], Math.max(0, d.cols[i].length - 1));
    out.push(...cs);
  }
  return out;
}
export function ideas(d: Spread, n: number): [Move, number][] {
  const out: [Move, number][] = [];
  for (let f = 0; f < 10; f++) {
    const c = d.cols[f], k = run(d, f, n);
    if (!k) continue;
    for (let q = k; q >= 1; q--) for (let t = 0; t < 10; t++) {
      const top = c[c.length - q], o = d.cols[t];
      if (t === f || !fits(d, top, t)) continue;
      const clear = q === c.length, flip = !clear && c.length - q === d.down[f], under = c[c.length - q - 1];
      let v = q === k ? 0 : -60;
      if (o.length) v += suitOf(o[o.length - 1], n) === suitOf(top, n) ? 60 + run(d, t, n) * 2 : 12;
      else if (clear) continue;
      else v += -25 + R(top);
      if (flip) v += 40 - d.down[f] * 2;
      if (clear) v += 45;
      // Moving between two equal places gets nobody anywhere.
      if (!flip && !clear && under !== undefined && R(under) === R(top) + 1 && !(o.length && suitOf(o[o.length - 1], n) === suitOf(top, n))) v -= 80;
      if (v > 0) out.push([{ from: f, n: q, to: t }, v]);
    }
  }
  return out.sort((a, b) => b[1] - a[1]);
}
/** Lower is closer to done. */
function worth(d: Spread, n: number) {
  let v = d.stock.length * 5 - d.home.length * 130;
  for (let i = 0; i < 10; i++) {
    const c = d.cols[i], a = d.down[i];
    if (!c.length) {
      v -= 10;
      continue;
    }
    v += a * 11;
    for (let k = a + 1, len = 1; k < c.length; k++) {
      const gap = R(c[k - 1]) - R(c[k]);
      if (gap === 1 && suitOf(c[k - 1], n) === suitOf(c[k], n)) v -= ++len;
      else {
        len = 1;
        v += gap === 1 ? 4 : 8;
      }
    }
  }
  return v;
}
/** Keeps the best few tables at every step. Returns the moves if every suit goes home. */
export function solve(from: Spread, n: number, wide: number, deep = 400): Move[] | null {
  interface Node { d: Spread; v: number; up: Node | null; m: Move | null }
  const seen = new Set<string>(), key = (d: Spread) => d.stock.length + d.cols.map((c, i) => String.fromCharCode(d.down[i] + 40, ...c.map((x) => suitOf(x, n) * 13 + R(x) + 48))).sort().join("|");
  let row: Node[] = [{ d: copy(from), v: 0, up: null, m: null }];
  for (let step = 0; step < deep && row.length; step++) {
    const next: Node[] = [];
    for (const q of row) {
      const ms: Move[] = q.d.stock.length ? [DEAL] : [];
      let hole = false;
      for (let t = 0; t < 10; t++) {
        if (!q.d.cols[t].length) {
          if (hole) continue;
          hole = true;
        }
        for (let f = 0; f < 10; f++) {
          if (f === t) continue;
          const c = q.d.cols[f], k = run(q.d, f, n);
          if (!q.d.cols[t].length) {
            if (k < c.length && k) ms.push({ from: f, n: k, to: t });
          } else {
            const need = R(q.d.cols[t][q.d.cols[t].length - 1]) - (k ? R(c[c.length - 1]) : 99);
            if (need >= 1 && need <= k) ms.push({ from: f, n: need, to: t });
          }
        }
      }
      for (const m of ms) {
        const d = copy(q.d);
        act(d, m, n);
        const s = key(d);
        if (seen.has(s)) continue;
        seen.add(s);
        const node = { d, v: worth(d, n), up: q, m };
        if (d.home.length === 8) {
          const out: Move[] = [];
          for (let z: Node | null = node; z?.m; z = z.up) out.unshift(z.m);
          return out;
        }
        next.push(node);
      }
    }
    row = next.sort((a, b) => a.v - b.v).slice(0, wide);
  }
  return null;
}
/** Every one of these deals was played to the end by the search above, so there is always a way. */
const DEALS = [
  100, 101, 102, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121,
  1000, 1001, 1002, 1004, 1005, 1006, 1007, 1008, 1010, 1011, 1012, 1014, 1015, 1016, 1017, 1018, 1020, 1021, 1022, 1023,
  10000, 10010, 10019, 10024, 10028, 10030, 10031, 10038, 20009, 20012, 20014, 20022, 20029, 20033, 20039, 30007, 30014, 30018, 30028, 40009,
];

export function create(h: Host): Game {
  const T = new CardTable(h), { cv, bits } = T;
  let d = spread(1), n = 1, x0 = 0, gap = 6, past: Spread[] = [], moves = 0, script: Move[] = [], si = 0, pace = 0, tip = 0, deep = false;
  const colX = (i: number) => x0 + i * (T.cw + gap) + T.cw / 2, colY = () => 60 + T.ch / 2, footY = () => cv.h - 12 - T.ch * 0.33;
  const footX = (i: number) => cv.w / 2 - T.cw * 1.9 + i * T.cw * 0.42;
  function layout() {
    gap = clamp(cv.w * 0.008, 2, 12);
    T.cw = Math.floor(Math.min((cv.w - gap * 11) / 10, cv.h / 5.6, 104));
    x0 = (cv.w - T.cw * 10 - gap * 9) / 2;
    aim();
    T.snap();
  }
  function aim() {
    const foot = Math.max(54, T.ch * 0.62), room = cv.h - 60 - T.ch - foot;
    d.cols.forEach((c, i) => {
      const a = d.down[i], b = c.length - a;
      let fd = T.cw * 0.16, fu = T.cw * (cv.h > cv.w ? 0.66 : 0.36);
      const need = a * fd + Math.max(0, b - 1) * fu;
      if (need > room) {
        fd *= room / need;
        fu *= room / need;
      }
      c.forEach((id, k) => T.put(id, colX(i), colY() + Math.min(k, a) * fd + Math.max(0, k - a) * fu, k >= a, i * 200 + k));
    });
    const row = Math.ceil(d.stock.length / 10);
    d.stock.forEach((id, k) => T.put(id, cv.w / 2 + T.cw * 1.9 - (row - 1 - Math.floor(k / 10)) * T.cw * 0.2, footY() + T.ch * 0.2, false, 3000 + k));
    d.home.forEach((c, i) => c.forEach((id, k) => T.put(id, footX(i), footY() + T.ch * 0.2, true, 3200 + i * 20 + (12 - R(id)) + k * 0)));
  }
  function go(m: Move) {
    past.push(copy(d));
    const away = act(d, m, n);
    moves++;
    T.unpoint();
    aim();
    if (m.from < 0) d.cols.forEach((c, i) => (T.look[c[c.length - 1]].wait = 0.001 + i * 0.05));
    else h.sound.noise(0.05, { f: 2400, vol: 0.16 });
    if (away.length) {
      away.forEach((id, k) => (T.look[id].wait = 0.15 + k * 0.035));
      h.coin(4);
      h.toast(d.home.length === 8 ? "All eight!" : `${d.home.length} of 8 home`, true);
      h.sound.winner();
      bits.burst(cv.w / 2, cv.h * 0.6, ["#ffd23f", "#ffffff", "#ff5a7a"], 26, 320, 6, { kind: "chip", life: 1.1 });
    }
    if (d.home.length === 8) T.party(d.home.flatMap((c) => c));
    else if (!d.stock.length && !ideas(d, n).length && !h.auto) {
      for (let f = 0; f < 10; f++) for (let t = 0; t < 10; t++) if (f !== t && d.cols[f].length && fits(d, d.cols[f][d.cols[f].length - 1], t)) return;
      h.toast("No moves left. Undo and try another way");
    }
  }
  return {
    reset() {
      const lv = h.auto && h.phase === "ready" ? 3 : h.level, seed = DEALS[(lv - 1) % 60];
      n = suits(lv);
      d = spread(seed);
      script = h.auto && n < 4 ? solve(d, n, n === 1 ? 8 : 20) ?? [] : [];
      si = moves = pace = tip = 0;
      past = [];
      T.fresh(Array.from({ length: 104 }, (_, c) => suitOf(c, n) * 13 + R(c)), cv.w / 2, cv.h + 100);
      layout();
      T.look.forEach((l) => {
        l.x = cv.w / 2 + T.cw * 1.9;
        l.y = footY();
        l.flip = 0;
      });
      let k = 0;
      for (let r = 0; r < 6; r++) for (const c of d.cols) if (c[r] !== undefined) T.look[c[r]].wait = k++ * 0.018;
      h.stat(`${["", "One suit", "Two suits", "", "Four suits"][n]}`);
    },
    update(dt) {
      T.update(dt);
      if (T.partying) {
        if (T.done(dt)) h.win(moves < [0, 170, 200, 0, 270][n] ? 3 : moves < [0, 230, 280, 0, 380][n] ? 2 : 1, "All suits home!");
        return;
      }
      if (h.auto) {
        if ((pace += dt) < 0.28 || T.t < 1.6) return;
        pace = 0;
        const m = si < script.length ? script[si++] : ideas(d, n)[0]?.[0] ?? (d.stock.length ? DEAL : null);
        if (m) go(m);
        return;
      }
      const b = T.pressed(), i = h.input;
      if (b === "undo" || i.hit("KeyZ")) {
        const p = past.pop();
        if (p) {
          d = p;
          moves++;
          aim();
          h.sound.whoosh();
        }
        return;
      }
      if (b === "hint" || i.hit("KeyH")) {
        const ms = ideas(d, n), m = ms[tip++ % Math.max(1, Math.min(3, ms.length))]?.[0];
        if (m) {
          const o = d.cols[m.to];
          T.point(d.cols[m.from].slice(-m.n), o.length ? [T.look[o[o.length - 1]].tx, T.look[o[o.length - 1]].ty] : [colX(m.to), colY()]);
        } else if (d.stock.length) T.point(d.stock.slice(-1));
        else h.toast("Try Undo and another way");
        return;
      }
      const inStock = d.stock.length && Math.abs(i.x - cv.w / 2 - T.cw * 1.6) < T.cw * 0.95 && i.y > footY() - T.ch * 0.34;
      if (i.hit("Space") || (i.pressed && inStock)) {
        if (d.stock.length) go(DEAL);
        return;
      }
      T.handle(
        (x, y) => {
          for (let c = 0; c < 10; c++) {
            const id = T.at(x, y, d.cols[c].slice(d.down[c]));
            if (id < 0) continue;
            const k = d.cols[c].length - d.cols[c].indexOf(id);
            if (k <= run(d, c, n)) return { ids: d.cols[c].slice(-k), from: c, n: k };
            h.toast(n > 1 ? "Only cards of one suit in order move together" : "Only cards in order move together");
            return null;
          }
          return null;
        },
        (q, x) => {
          const to = [...Array(10).keys()].filter((t) => t !== q.from && fits(d, q.ids[0], t)).sort((a, c) => Math.abs(colX(a) - x) - Math.abs(colX(c) - x))[0];
          if (to === undefined || Math.abs(colX(to) - x) > T.cw * 0.95) return false;
          go({ from: q.from, n: q.n, to });
          return true;
        },
        (q) => {
          const s = suitOf(q.ids[0], n), v = (t: number) => (d.cols[t].length ? (suitOf(d.cols[t][d.cols[t].length - 1], n) === s ? 2 : 1) : 0), to = [...Array(10).keys()].filter((t) => t !== q.from && fits(d, q.ids[0], t)).sort((a, c) => v(c) - v(a))[0];
          if (to === undefined) return false;
          go({ from: q.from, n: q.n, to });
          return true;
        },
        aim,
      );
      h.stat(`${n} suit${n > 1 ? "s" : ""} · ${moves} moves`);
    },
    draw(dt) {
      T.begin(dt);
      if (!deep) for (let i = 0; i < 10; i++) T.slot(colX(i), colY());
      T.cards((c) => {
        if (n === 1 || h.auto) return false;
        for (let i = 0; i < 10; i++) {
          const k = d.cols[i].indexOf(c);
          if (k >= 0) return k >= d.down[i] && d.cols[i].length - k > run(d, i, n);
        }
        return false;
      });
      bits.draw(cv.g);
      if (!h.clean && !T.partying && d.stock.length) T.tag(`${Math.ceil(d.stock.length / 10)} more`, cv.w / 2 + T.cw * 1.75, footY() - T.ch * 0.38, 13);
      T.buttons([["undo", "Undo"], ["hint", "Hint", "#2f8bff"]]);
    },
    poster() {
      n = 2;
      d = spread(1004);
      const log = solve(d, 2, 20) ?? [];
      log.slice(0, Math.floor(log.length * 0.5)).forEach((m) => act(d, m, 2));
      T.fresh(Array.from({ length: 104 }, (_, c) => suitOf(c, 2) * 13 + R(c)), 0, 0);
      T.cw = Math.min(cv.w / 5.6, cv.h / 3.6);
      gap = T.cw * 0.07;
      x0 = (cv.w - T.cw * 10 - gap * 9) / 2;
      deep = true;
      const H = cv.h;
      d.stock = [];
      d.home = [];
      cv.h = H * 1.5;
      aim();
      cv.h = H;
      T.snap();
      const used = new Set(d.cols.flat());
      T.look.forEach((l, i) => (l.gone = !used.has(i)));
      [12, 11, 10, 9, 8].forEach((r, i) => {
        const l = T.look[r + 13];
        l.gone = false;
        l.flip = 1;
        l.x = cv.w * 0.5 + (i - 2) * T.cw * 0.62;
        l.y = cv.h * 0.7 + Math.abs(i - 2) * T.cw * 0.09;
        l.rot = (i - 2) * 0.15;
        l.k = 1.25;
        l.z = 9000 + i;
      });
      this.draw(0);
      deep = false;
    },
    resize(w, hh, dp) {
      cv.resize(w, hh, dp);
      if (T.look.length) layout();
    },
    destroy: () => T.destroy(),
  };
}
