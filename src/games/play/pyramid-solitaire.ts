import { CardTable, shuffled } from "../kit/cardtable";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 86, root: 40, mood: "minor", chords: [0, 1, 0, 6], lead: [0, -1, 1, -1, 3, -1, 1, 0, -1, -1, 4, -1, 3, 1, 0, -1], beat: "soft" };

const LAND: Record<string, Theme> = { classic: PLACES.desert, ocean: PLACES.beach, forest: PLACES.meadow, royal: PLACES.dusk };
const V = (c: number) => (c % 13) + 1;
const ROUNDS = 3;
/** pyr: 28 places, top first, -1 when cleared. */
export interface Lay { pyr: number[]; stock: number[]; waste: number[]; round: number }
/** Places: 0-27 pyramid, 28 waste, 29 stock top. a alone is a king; a = -1 turns a card. */
export interface Move { a: number; b: number }
export const TURN: Move = { a: -1, b: -1 };
const row = (i: number) => Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
export const open = (d: Lay, i: number) => {
  if (d.pyr[i] < 0) return false;
  const r = row(i);
  return r === 6 || (d.pyr[i + r + 1] < 0 && d.pyr[i + r + 2] < 0);
};
const copy = (d: Lay): Lay => ({ pyr: [...d.pyr], stock: [...d.stock], waste: [...d.waste], round: d.round });
export function lay(seed: number): Lay {
  const a = shuffled(52, seeded(seed));
  return { pyr: a.slice(0, 28), stock: a.slice(28), waste: [], round: 1 };
}
const card = (d: Lay, p: number) => (p < 28 ? (open(d, p) ? d.pyr[p] : -1) : p === 28 ? d.waste[d.waste.length - 1] ?? -1 : d.stock[d.stock.length - 1] ?? -1);
function take(d: Lay, p: number) {
  if (p < 28) d.pyr[p] = -1;
  else (p === 28 ? d.waste : d.stock).pop();
}
export const canTurn = (d: Lay) => d.stock.length > 0 || (d.waste.length > 0 && d.round < ROUNDS);
export function act(d: Lay, m: Move) {
  if (m.a < 0) {
    if (d.stock.length) d.waste.push(d.stock.pop()!);
    else {
      d.stock = d.waste.reverse();
      d.waste = [];
      d.round++;
    }
    return;
  }
  take(d, m.a);
  if (m.b >= 0) take(d, m.b);
}
/** Every match on the table. The stock card counts once it is the only other partner. */
export function matches(d: Lay): Move[] {
  const at: number[] = [], out: Move[] = [];
  for (let i = 0; i < 30; i++) if (card(d, i) >= 0) at.push(i);
  at.forEach((p, k) => {
    const v = V(card(d, p));
    if (v === 13) out.push({ a: p, b: -1 });
    else at.slice(k + 1).forEach((q) => v + V(card(d, q)) === 13 && out.push({ a: p, b: q }));
  });
  return out;
}
const clear = (d: Lay) => d.pyr[0] < 0;
/** Depth-first search with a memory. */
export function solve(from: Lay, limit = 30000): Move[] | null {
  const seen = new Set<string>(), log: Move[] = [];
  let n = 0;
  const go = (d: Lay): boolean => {
    if (clear(d)) return true;
    if (n++ > limit) return false;
    const k = String.fromCharCode(...d.pyr.map((c) => c + 2), 99, ...d.stock.map((c) => c + 2), 99, ...d.waste.map((c) => c + 2), d.round);
    if (seen.has(k)) return false;
    seen.add(k);
    const ms = matches(d).sort((a, b) => worth(b) - worth(a));
    // A king in the open never helps by staying.
    const king = ms.find((m) => m.b < 0);
    for (const m of king ? [king] : canTurn(d) ? [...ms, TURN] : ms) {
      const q = copy(d);
      act(q, m);
      log.push(m);
      if (go(q)) return true;
      log.pop();
    }
    return false;
  };
  return go(copy(from)) ? log : null;
}
const worth = (m: Move) => (m.a < 28 ? 2 : 0) + (m.b >= 0 && m.b < 28 ? 2 : 0);
export function deal(lv: number): { seed: number; log: Move[] } {
  for (let s = lv * 60; ; s++) {
    const log = solve(lay(s), 1500);
    if (log) return { seed: s, log };
  }
}

export function create(h: Host): Game {
  const T = new CardTable(h), { cv, bits } = T, land = new Scenery(PLACES.desert, 7);
  let d = lay(1), past: Lay[] = [], sel = -1, script: Move[] = [], si = 0, pace = 0, chain = 0, stuck = false, left = 28, gone = 0, tall = false, poster = false;
  const px = (i: number) => cv.w / 2 + (i - (row(i) * (row(i) + 1)) / 2 - row(i) / 2) * T.cw * 1.1, py = (i: number) => 62 + T.ch / 2 + row(i) * T.ch * (tall ? 0.56 : 0.42);
  const sx = (k: number) => (tall ? cv.w / 2 + (k ? 0.75 : -0.75) * T.cw * 1.3 : cv.w / 2 - T.cw * 4.9 + (k ? T.cw * 1.15 : 0)), sy = () => (tall ? py(27) + T.ch * 1.45 : 62 + T.ch / 2);
  function layout() {
    tall = cv.w < cv.h * 1.25;
    T.cw = Math.floor(Math.min((cv.w - 12) / (tall ? 7.8 : 11.2), (cv.h - 62 - (tall ? 60 : 14)) / (1.42 * (tall ? 5.9 : 3.6)), 128));
    aim();
    T.snap();
  }
  function aim() {
    d.pyr.forEach((c, i) => c >= 0 && T.put(c, px(i), py(i), true, i));
    d.stock.forEach((c, i) => T.put(c, sx(0) - Math.min(i, 8) * 0.4, sy() - Math.min(i, 8) * 0.6, i === d.stock.length - 1, 100 + i));
    d.waste.forEach((c, i) => T.put(c, sx(1) - Math.min(i, 8) * 0.4, sy() - Math.min(i, 8) * 0.6, true, 200 + i));
    const on = new Set([...d.pyr, ...d.stock, ...d.waste]);
    T.look.forEach((l, c) => {
      if (on.has(c)) {
        l.gone = false;
        return;
      }
      // Cleared cards fly off over the top.
      if (!l.gone && l.ty > -100) {
        T.put(c, cv.w / 2 + (l.x - cv.w / 2) * 1.6, -T.ch * 2, true, 900 + gone++, (c % 7) * 0.2 - 0.6);
      }
    });
  }
  function go(m: Move) {
    past.push(copy(d));
    sel = -1;
    T.unpoint();
    if (m.a >= 0) {
      chain++;
      for (const p of [m.a, m.b]) if (p >= 0) {
        const l = T.look[card(d, p)];
        bits.burst(l.x, l.y, ["#ffd23f", "#ffffff", "#ff8a4a"], 12, 260, 5);
        bits.ring(l.x, l.y, "#fff2b0", T.cw);
      }
      h.sound.pop(Math.min(chain, 12));
      if (chain > 2) bits.text(cv.w / 2, cv.h * 0.45, `${chain} in a row`, "#ffd23f", 26);
    } else {
      chain = 0;
      if (!d.stock.length) {
        h.toast(d.round + 1 === ROUNDS ? "Last time through" : "Once more through the deck");
        h.sound.whoosh();
      } else h.sound.noise(0.05, { f: 2400, vol: 0.16 });
    }
    act(d, m);
    aim();
    left = d.pyr.filter((c) => c >= 0).length;
    if (clear(d)) {
      h.coin(5);
      T.party([...d.stock, ...d.waste, ...Array.from({ length: 52 }, (_, i) => i).filter((c) => !d.stock.includes(c) && !d.waste.includes(c))]);
      return;
    }
    stuck = !matches(d).length && !canTurn(d);
    if (stuck && !h.auto) {
      h.toast("No matches left");
      h.sound.thud(0.6);
    }
  }
  return {
    reset() {
      const w = deal(h.auto && h.phase === "ready" ? 3 : h.level);
      d = lay(w.seed);
      script = w.log;
      si = pace = chain = gone = 0;
      left = 28;
      sel = -1;
      past = [];
      stuck = false;
      T.fresh(Array.from({ length: 52 }, (_, i) => i), cv.w / 2, -90);
      layout();
      [...d.stock, ...d.pyr].forEach((c, k) => {
        const l = T.look[c];
        l.x = cv.w / 2;
        l.y = -T.ch;
        l.flip = 0;
        l.wait = k * 0.02;
      });
      h.stat(`Deal ${h.level}`);
    },
    update(dt) {
      T.update(dt);
      if (T.partying) {
        if (T.done(dt)) h.win(d.round === 1 ? 3 : d.round === 2 ? 2 : 1, "Pyramid cleared!");
        return;
      }
      if (h.auto) {
        if ((pace += dt) < 0.42 || T.t < 1.5) return;
        pace = 0;
        if (si < script.length) go(script[si++]);
        return;
      }
      h.stat(`${left} to clear · Round ${d.round} of ${ROUNDS}`);
      const b = T.pressed(), i = h.input;
      if (b === "undo" || i.hit("KeyZ")) {
        const p = past.pop();
        if (p) {
          d = p;
          sel = -1;
          stuck = false;
          T.look.forEach((l) => (l.gone = false));
          left = d.pyr.filter((c) => c >= 0).length;
          aim();
          h.sound.whoosh();
        }
        return;
      }
      if (b === "end") return h.over("The pyramid stands");
      if (b === "hint" || i.hit("KeyH")) {
        const m = solve(d, 20000)?.[0];
        if (!m) h.toast("No way out from here. Undo a few moves");
        else if (m.a < 0) T.point(d.stock.length ? d.stock.slice(-1) : [], [sx(0), sy()]);
        else T.point([card(d, m.a), ...(m.b >= 0 ? [card(d, m.b)] : [])]);
        return;
      }
      const near = (x: number) => Math.abs(i.x - x) < T.cw * 0.58 && Math.abs(i.y - sy()) < T.ch * 0.56;
      if (i.hit("Space") && canTurn(d)) return go(TURN);
      if (!i.pressed) return;
      let p = -1;
      for (let k = 27; k >= 0 && p < 0; k--) if (d.pyr[k] >= 0 && Math.abs(i.x - px(k)) < T.cw / 2 + 2 && Math.abs(i.y - py(k)) < T.ch / 2 + 2) p = k;
      if (p >= 0 && !open(d, p)) {
        h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
        T.look[d.pyr[p]].x += 6;
        return;
      }
      if (p < 0 && near(sx(1)) && d.waste.length) p = 28;
      if (p < 0 && near(sx(0))) {
        // The deck card can be matched where it lies. Tapping it with nothing to match turns it.
        if (!d.stock.length) {
          if (canTurn(d)) go(TURN);
          return;
        }
        if (V(card(d, 29)) === 13) return go({ a: 29, b: -1 });
        if (sel >= 0 && sel !== 29 && V(card(d, sel)) + V(card(d, 29)) === 13) return go({ a: sel, b: 29 });
        return go(TURN);
      }
      if (p < 0) {
        sel = -1;
        return;
      }
      if (V(card(d, p)) === 13) return go({ a: p, b: -1 });
      if (sel === p) sel = -1;
      else if (sel >= 0 && V(card(d, sel)) + V(card(d, p)) === 13) go({ a: sel, b: p });
      else {
        sel = p;
        h.sound.tone(420 + V(card(d, p)) * 30, 0.05, { type: "sine", vol: 0.2 });
      }
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      land.set(LAND[h.skin] ?? PLACES.desert, 7);
      land.draw(cv, T.t * 5, T.t);
      vignette(cv, 0.4);
      if (!poster) {
        T.slot(sx(0), sy(), -1, canTurn(d));
        T.slot(sx(1), sy());
      }
      const s = sel >= 0 ? card(d, sel) : -1;
      if (s >= 0) T.hot.add(s);
      const shut = new Set(d.pyr.filter((c, i) => c >= 0 && !open(d, i)));
      T.cards((c) => shut.has(c) && !poster);
      if (s >= 0) T.hot.delete(s);
      bits.draw(g);
      if (!h.clean && !T.partying) {
        T.tag(d.stock.length ? `${d.stock.length} left` : canTurn(d) ? "Again" : "Empty", sx(0), sy() + T.ch * 0.66, 13);
        if (s >= 0) T.tag(`Find ${["", "a queen", "a jack", "a 10", "a 9", "an 8", "a 7", "a 6", "a 5", "a 4", "a 3", "a 2", "an ace"][V(s)]}`, tall ? cv.w / 2 : sx(0) + T.cw * 0.57, tall ? sy() - T.ch * 0.74 : sy() + T.ch * 1.02, 15, "#ffd23f", "#2a1a08");
      }
      T.buttons(stuck ? [["undo", "Undo"], ["end", "End the deal", "#e8452f"]] : [["undo", "Undo"], ["hint", "Hint", "#2f8bff"]]);
    },
    poster() {
      d = lay(deal(3).seed);
      d.pyr = [12, 25, 11, 7, 40, 9, 48, 33, 23, 0].concat(Array(18).fill(-1));
      T.fresh(Array.from({ length: 52 }, (_, i) => i), 0, -999);
      T.look.forEach((l) => (l.gone = true));
      tall = true;
      T.cw = clamp(cv.h / 4.1, 30, cv.w / 4.7);
      d.pyr.slice(0, 10).forEach((c, i) => {
        T.look[c].gone = false;
        T.put(c, px(i), cv.h / 2 - T.ch * 1.02 + row(i) * T.ch * 0.56 + T.ch * 0.16, true, i);
      });
      d.stock = [];
      d.waste = [];
      T.snap();
      poster = true;
      bits.list = [];
      this.draw(0);
      poster = false;
    },
    resize(w, hh, dp) {
      cv.resize(w, hh, dp);
      if (T.look.length) layout();
    },
    destroy: () => T.destroy(),
  };
}
