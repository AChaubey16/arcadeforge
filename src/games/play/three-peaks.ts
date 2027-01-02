import { CardTable, shuffled } from "../kit/cardtable";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { label } from "../kit/two";
import { meter } from "../kit/hud";
import { clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 98, root: 45, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, 4, -1, 5, -1, 4, 2, -1, 0, -1, 2, 4, -1, -1, -1], beat: "soft" };

const LAND: Record<string, Theme> = { classic: PLACES.snow, ocean: PLACES.beach, forest: PLACES.meadow, royal: PLACES.dusk };
const R = (c: number) => c % 13;
/** Where each of the 28 cards lies: column in card widths, and row. */
export const SPOT: [number, number][] = [[1.5, 0], [4.5, 0], [7.5, 0], ...[1, 2, 4, 5, 7, 8].map((x): [number, number] => [x, 1]), ...Array.from({ length: 9 }, (_, i): [number, number] => [i + 0.5, 2]), ...Array.from({ length: 10 }, (_, i): [number, number] => [i, 3])];
const OVER = SPOT.map(([x, r]) => SPOT.map((_, i) => i).filter((i) => SPOT[i][1] === r + 1 && Math.abs(SPOT[i][0] - x) < 0.6));
const WILD_AT = 7;
export interface Lay { tab: number[]; stock: number[]; top: number }
export function lay(seed: number): Lay {
  const a = shuffled(52, seeded(seed));
  return { tab: a.slice(0, 28), stock: a.slice(28, 51), top: a[51] };
}
export const open = (d: Lay, i: number) => d.tab[i] >= 0 && OVER[i].every((k) => d.tab[k] < 0);
export const next = (a: number, b: number) => [1, 12].includes(Math.abs(R(a) - R(b)));
const copy = (d: Lay): Lay => ({ tab: [...d.tab], stock: [...d.stock], top: d.top });
export function act(d: Lay, m: number) {
  if (m < 0) d.top = d.stock.pop()!;
  else {
    d.top = d.tab[m];
    d.tab[m] = -1;
  }
}
export const moves = (d: Lay) => SPOT.map((_, i) => i).filter((i) => open(d, i) && next(d.tab[i], d.top));
/** Moves that clear all three peaks, or null. -1 turns a card. */
export function solve(from: Lay, limit = 20000): number[] | null {
  const seen = new Set<string>(), log: number[] = [];
  let n = 0;
  const go = (d: Lay): boolean => {
    if (d.tab.every((c) => c < 0)) return true;
    if (n++ > limit) return false;
    const k = `${d.tab.map((c) => (c < 0 ? 0 : 1)).join("")}${d.stock.length},${R(d.top)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    for (const m of [...moves(d).sort((a, b) => OVER_BY[b] - OVER_BY[a]), ...(d.stock.length ? [-1] : [])]) {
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
/** How many cards each one is helping to cover. */
const OVER_BY = SPOT.map((_, i) => OVER.filter((o) => o.includes(i)).length);
export function deal(lv: number): { seed: number; log: number[] } {
  for (let s = lv * 40; ; s++) {
    const log = solve(lay(s), 3000);
    if (log) return { seed: s, log };
  }
}

export function create(h: Host): Game {
  const T = new CardTable(h), { cv, bits } = T, land = new Scenery(PLACES.snow, 12);
  let d = lay(1), past: { d: Lay; chain: number; wild: number; used: number[]; best: number }[] = [], used: number[] = [], chain = 0, longest = 0, wild = 0, armed = false, script: number[] = [], si = 0, pace = 0, stuck = false, step = 50, bare = false, peaks = 0, tall = false;
  const X = (i: number) => cv.w / 2 + (SPOT[i][0] - 4.5) * step, Y = (i: number) => 66 + T.ch / 2 + SPOT[i][1] * T.ch * (tall ? 0.74 : 0.52);
  const foot = () => (tall ? Math.min(cv.h - 70 - T.ch / 2 - 46, Y(27) + T.ch * 1.55) : cv.h - 12 - T.ch / 2);
  function layout() {
    tall = cv.h > cv.w;
    T.cw = Math.floor(Math.min((cv.w - 14) / 10.35, (cv.h - 66 - 12) / (1.42 * (tall ? 5 : 3.75)), 116));
    step = Math.min(T.cw * 1.06, (cv.w - T.cw - 8) / 9);
    if (tall) T.cw = Math.min(T.cw * 1.12, 116);
    aim();
    T.snap();
  }
  const open2 = (i: number) => open(d, i);
  function aim() {
    d.tab.forEach((c, i) => c >= 0 && T.put(c, X(i), Y(i), open2(i), i));
    d.stock.forEach((c, i) => T.put(c, cv.w / 2 - T.cw * 0.9 - (d.stock.length - 1 - i) * Math.min(T.cw * 0.13, (cv.w / 2 - T.cw * 1.6) / 23), foot(), false, 100 + i));
    used.forEach((c, i) => T.put(c, cv.w / 2 + T.cw * 0.55, foot(), true, 200 + i, (((c * 29) % 9) - 4) * 0.012));
  }
  function go(m: number, asWild = false) {
    past.push({ d: copy(d), chain, wild, used: [...used], best: longest });
    act(d, m);
    used.push(d.top);
    T.unpoint();
    armed = false;
    if (asWild) wild--;
    if (m < 0) {
      chain = 0;
      h.sound.noise(0.05, { f: 2400, vol: 0.16 });
    } else {
      chain++;
      longest = Math.max(longest, chain);
      h.sound.pop(Math.min(chain, 14));
      bits.burst(X(m), Y(m), ["#ffd23f", "#ffffff"], 8 + chain, 200 + chain * 14, 4.5);
      if (chain >= 3) bits.text(cv.w / 2 + T.cw * 0.55, foot() - T.ch * 0.8, `${chain} in a row`, "#ffd23f", 20 + Math.min(chain, 10));
      if (chain % WILD_AT === 0) {
        wild++;
        h.toast("Joker earned!", true);
        h.coin(1);
      }
      const p = [0, 1, 2].filter((i) => d.tab[i] < 0).length;
      if (p > peaks && p < 3) {
        h.toast(`Peak ${p} of 3`, true);
        bits.burst(X(m), Y(m), ["#4fd1ff", "#ffd23f", "#ff6fae", "#ffffff"], 30, 360, 6, { kind: "chip", life: 1.2 });
        h.sound.winner();
        h.coin(1);
      }
      peaks = p;
    }
    T.look[d.top].z = 3000;
    aim();
    T.look[d.top].z = 3000 + used.length;
    if (d.tab.every((c) => c < 0)) {
      h.coin(3);
      T.party([...used.slice().reverse(), ...d.stock]);
      return;
    }
    stuck = !moves(d).length && !d.stock.length && !wild;
    if (stuck && !h.auto) {
      h.toast("No moves left");
      h.sound.thud(0.6);
    }
  }
  return {
    reset() {
      const w = deal(h.auto && h.phase === "ready" ? 4 : h.level);
      d = lay(w.seed);
      used = [d.top];
      script = w.log;
      si = pace = chain = longest = wild = peaks = 0;
      past = [];
      stuck = armed = false;
      T.fresh(Array.from({ length: 52 }, (_, i) => i), cv.w / 2, -90);
      layout();
      [...d.stock, ...d.tab, d.top].forEach((c, k) => {
        const l = T.look[c];
        l.x = cv.w / 2;
        l.y = cv.h + T.ch;
        l.flip = 0;
        l.wait = k * 0.02;
      });
      h.stat(`Deal ${h.level}`);
    },
    update(dt) {
      T.update(dt);
      if (T.partying) {
        if (T.done(dt)) h.win(d.stock.length >= 6 ? 3 : d.stock.length >= 2 ? 2 : 1, "All three peaks!");
        return;
      }
      if (h.auto) {
        if ((pace += dt) < 0.36 || T.t < 1.5) return;
        pace = 0;
        if (si < script.length) go(script[si++]);
        return;
      }
      h.stat(`${d.tab.filter((c) => c >= 0).length} to clear · best run ${longest}`);
      const b = T.pressed(), i = h.input;
      if (b === "undo" || i.hit("KeyZ")) {
        const p = past.pop();
        if (p) {
          ({ d, chain, wild, used } = p);
          longest = p.best;
          stuck = armed = false;
          peaks = [0, 1, 2].filter((k) => d.tab[k] < 0).length;
          aim();
          h.sound.whoosh();
        }
        return;
      }
      if (b === "end") return h.over("Out of cards");
      if ((b === "joker" || i.hit("KeyJ")) && wild) {
        armed = !armed;
        h.sound.tone(armed ? 700 : 400, 0.08, { type: "sine", vol: 0.25 });
        return;
      }
      if (b === "hint" || i.hit("KeyH")) {
        const m = solve(d, 25000)?.[0];
        if (m === undefined) {
          const o = moves(d);
          if (o.length) T.point([d.tab[o[0]]]);
          else if (wild) h.toast("Use your joker");
          else if (d.stock.length) T.point(d.stock.slice(-1));
        } else T.point(m < 0 ? d.stock.slice(-1) : [d.tab[m]]);
        return;
      }
      if (i.hit("Space") && d.stock.length) return go(-1);
      if (!i.pressed) return;
      for (let k = 27; k >= 0; k--) {
        if (d.tab[k] < 0 || Math.abs(i.x - X(k)) > T.cw / 2 + 1 || Math.abs(i.y - Y(k)) > T.ch / 2 + 1) continue;
        if (open2(k) && (armed || next(d.tab[k], d.top))) go(k, armed && !next(d.tab[k], d.top));
        else {
          h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
          T.look[d.tab[k]].x += 6;
        }
        return;
      }
      if (d.stock.length && i.x < cv.w / 2 - T.cw * 0.3 && Math.abs(i.y - foot()) < T.ch * 0.56) go(-1);
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      land.set(LAND[h.skin] ?? PLACES.snow, 12);
      land.draw(cv, T.t * 5, T.t);
      vignette(cv, 0.35);
      if (!bare) T.slot(cv.w / 2 - T.cw * 0.9, foot());
      T.cards();
      bits.draw(g);
      if (!h.clean && !T.partying) {
        const x = cv.w / 2 + T.cw * 1.25, w = clamp(cv.w - x - 12, 60, 170), y = foot() - 16;
        label(g, `Joker in ${WILD_AT - (chain % WILD_AT)}`, x + w / 2, y - 12, Math.min(15, w / 7), "#fff", "rgba(20,16,40,.75)");
        meter(cv, x, y, w, 15, (chain % WILD_AT) / WILD_AT, "#ffd23f");
        if (d.stock.length) T.tag(String(d.stock.length), cv.w / 2 - T.cw * 0.9, foot() + T.ch * 0.34, 14);
      }
      T.buttons(stuck ? [["undo", "Undo"], ["end", "End the deal", "#e8452f"]] : [["undo", "Undo"], ...(wild ? [["joker", armed ? "Pick any card" : `Joker ${wild}`, armed ? "#ff9a1f" : "#a13fd0"] as [string, string, string]] : []), ["hint", "Hint", "#2f8bff"]], tall ? cv.h - 50 : foot() + T.ch / 2 - 40);
    },
    poster() {
      T.fresh(Array.from({ length: 52 }, (_, i) => i), 0, 0);
      T.look.forEach((l) => (l.gone = true));
      tall = false;
      T.cw = Math.min(cv.w / 5.2, cv.h / 3.3);
      const x0 = cv.w / 2, y0 = cv.h * 0.3, put = (c: number, x: number, y: number, up: boolean, z: number, r = 0, k = 1) => {
        T.look[c].gone = false;
        T.put(c, x0 + x * T.cw, y0 + y * T.ch, up, z, r, k);
      };
      [[-1.5, 0], [1.5, 0]].forEach(([x, y], p) => {
        put(20 + p, x, y - 0.12, false, p);
        put(22 + p, x - 0.55, y + 0.38, false, 4 + p);
        put(24 + p, x + 0.55, y + 0.38, false, 6 + p);
      });
      [4, 5 + 13, 6 + 26, 7 + 13, 8].forEach((c, i) => put(c, (i - 2) * 0.86, 1.12 + Math.abs(i - 2) * 0.06, true, 20 + i, (i - 2) * 0.13, 1.15));
      T.snap();
      bits.list = [];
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
