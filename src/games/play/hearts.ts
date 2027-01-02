import { S, TrickTable, V } from "../kit/tricks";
import type { Game, Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 92, root: 41, mood: "major", chords: [0, 5, 1, 4], lead: [0, -1, 2, 4, -1, -1, 5, -1, 4, -1, 2, -1, -1, 1, -1, -1], beat: "soft" };

const GOAL = 50, QUEEN = 11, CLUB2 = 40;
const SPADE = 0, HEART = 1, CLUB = 3;
export const cost = (c: number) => (S(c) === HEART ? 1 : c === QUEEN ? 13 : 0);
const WAY = ["to the left", "to the right", "across"];

export function create(h: Host): Game {
  const B = new TrickTable(h), { T } = B;
  let total = [0, 0, 0, 0], got = [0, 0, 0, 0], round = 0, passing = false, broken = false, first = true, seen = new Set<number>(), void_: boolean[][] = [], pause = 0, ended = false;
  const legal = (k: number): number[] => {
    const q = B.hands[k];
    if (!B.trick.length) {
      if (first) return [CLUB2];
      const o = q.filter((c) => S(c) !== HEART);
      return broken || !o.length ? q : o;
    }
    const s = S(B.trick[0].c), f = q.filter((c) => S(c) === s);
    if (f.length) return f;
    if (first) {
      const o = q.filter((c) => !cost(c));
      return o.length ? o : q;
    }
    return q;
  };
  const queenOut = () => seen.has(QUEEN);
  /** What a careful player would do. */
  function think(k: number): number {
    const L = legal(k), hi = [...L].sort((a, b) => V(b) - V(a)), lo = [...hi].reverse(), q = B.hands[k], others = got.filter((g, i) => i !== k && g > 0).length;
    // Someone is collecting everything: take a heart to spoil it.
    const shooter = got.findIndex((g, i) => g >= 14 && got.every((x, j) => j === i || x === 0));
    if (!B.trick.length) {
      const risk = (c: number) => {
        const s = S(c), left = Array.from({ length: 13 }, (_, r) => s * 13 + r).filter((x) => !seen.has(x) && !q.includes(x)), under = left.filter((x) => V(x) < V(c)).length;
        let v = left.length ? (under / left.length) * 10 : 14;
        if (s === SPADE && !queenOut()) v += q.includes(QUEEN) ? 30 : V(c) > 10 ? 40 : -4;
        if (s === HEART) v += 2;
        v += void_.filter((x, i) => i !== k && x[s]).length * 2.5;
        return v + q.filter((x) => S(x) === s).length * 0.4;
      };
      return [...L].sort((a, b) => risk(a) - risk(b))[0];
    }
    const s = S(B.trick[0].c), top = B.best().c, pts = B.trick.reduce((a, x) => a + cost(x.c), 0), last = B.trick.length === 3;
    if (S(L[0]) === s) {
      const under = hi.filter((c) => V(c) < V(top)), over = hi.filter((c) => V(c) > V(top));
      if (shooter >= 0 && shooter !== k && B.best().k === shooter && over.length && pts) return over[over.length - 1];
      if (s === SPADE && under.includes(QUEEN)) return QUEEN;
      if (last && !pts) return hi.find((c) => c !== QUEEN) ?? hi[0];
      if (under.length) return under[0];
      // Early on it is cheap to be rid of a high card.
      const safe = over.filter((c) => c !== QUEEN);
      if (last) return safe[0] ?? QUEEN;
      if (first) return hi.find((c) => c !== QUEEN)!;
      return safe[safe.length - 1] ?? QUEEN;
    }
    if (L.includes(QUEEN)) return QUEEN;
    if (!queenOut()) {
      const big = L.find((c) => S(c) === SPADE && V(c) > 10);
      if (big !== undefined) return big;
    }
    const hearts = hi.filter((c) => S(c) === HEART);
    if (hearts.length && (V(hearts[0]) > 5 || others)) return hearts[0];
    const len = (c: number) => q.filter((x) => S(x) === S(c)).length;
    return hi.length ? [...hi].sort((a, b) => V(b) - V(a) - (len(b) - len(a)) * 0.8)[0] : lo[0];
  }
  function give(k: number): number[] {
    const q = B.hands[k], sp = q.filter((c) => S(c) === SPADE).length;
    const v = (c: number) => (S(c) === SPADE ? (V(c) >= 10 ? (sp > 4 ? 2 : 30) : -6) : V(c) + (S(c) === HEART ? 2 : 0) + (q.filter((x) => S(x) === S(c)).length <= 3 ? 5 : 0));
    return [...q].sort((a, b) => v(b) - v(a)).slice(0, 3);
  }
  function plate() {
    for (let k = 0; k < 4; k++) B.sub[k] = `${total[k]}${got[k] ? ` +${got[k]}` : ""} pts`;
  }
  function begin() {
    got = [0, 0, 0, 0];
    broken = false;
    first = true;
    seen = new Set();
    void_ = [0, 1, 2, 3].map(() => [false, false, false, false]);
    passing = round % 4 !== 3;
    B.deal();
    B.turn = B.hands.findIndex((q) => q.includes(CLUB2));
    plate();
    if (!passing && !h.auto) h.toast("No passing this time");
  }
  function pass() {
    const to = [1, 3, 2][round % 4], out = [0, 1, 2, 3].map((k) => (k === 0 && B.picked.size === 3 ? [...B.picked] : give(k)));
    B.picked.clear();
    out.forEach((cs, k) => {
      B.hands[k] = B.hands[k].filter((c) => !cs.includes(c));
      B.hands[(k + to) % 4].push(...cs);
    });
    B.hands.forEach((q) => B.sort(q));
    B.aim();
    const got3 = out[(4 - to) % 4];
    if (!h.auto) T.point(got3);
    passing = false;
    B.turn = B.hands.findIndex((q) => q.includes(CLUB2));
    B.wait = 1.3;
    h.sound.whoosh();
  }
  function play(k: number, c: number) {
    if (B.trick.length && S(c) !== S(B.trick[0].c)) void_[k][S(B.trick[0].c)] = true;
    if (S(c) === HEART && !broken) {
      broken = true;
      if (!h.auto) h.toast("Hearts are broken");
    }
    seen.add(c);
    if (c === QUEEN) {
      T.cv.shake = 7;
      h.sound.thud(0.8);
    }
    B.lay(k, c);
  }
  function close() {
    const w = B.best().k, pts = B.trick.reduce((a, q) => a + cost(q.c), 0);
    got[w] += pts;
    if (pts) {
      const [x, y] = B.seat(w);
      T.bits.text(x, w === 2 ? y + 50 : y - 46, `+${pts}`, pts > 9 ? "#ff6a5a" : "#ffb0a0", pts > 9 ? 34 : 24);
      B.mood[w] = pts > 9 ? -1.6 : -0.9;
      if (pts > 9) {
        T.bits.burst(x, y, ["#ff3d5a", "#1c2140"], 22, 260, 6);
        h.sound.tone(200, 0.3, { type: "sawtooth", vol: 0.1, to: 90 });
      }
    }
    first = false;
    B.take(w);
    plate();
    if (!B.over()) return;
    const moon = got.findIndex((g) => g === 26), add = moon >= 0 ? got.map((_, k) => (k === moon ? 0 : 26)) : got;
    total = total.map((v, k) => v + add[k]);
    const end = total.some((v) => v >= GOAL), low = Math.min(...total), won = total[0] === low;
    round++;
    B.panel = {
      title: end ? (won ? "You win!" : "Game over") : `Hand ${round}`, head: ["This hand", "Total"], note: moon >= 0 ? `${B.names[moon][0]} shot the moon: 26 to everyone else` : end ? "" : `First to ${GOAL} ends the game. Lowest wins.`, go: end ? "Finish" : "Next hand",
      rows: [0, 1, 2, 3].sort((a, b) => total[a] - total[b]).map((k) => ({ name: B.names[k][0], cells: [`+${add[k]}`, String(total[k])], hot: k === 0 })),
    };
    if (moon === 0 || (end && won)) {
      h.sound.winner();
      for (let i = 0; i < 5; i++) T.bits.burst(T.cv.w * (0.15 + i * 0.17), T.cv.h * 0.3, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 16, 320, 7, { kind: "chip", life: 1.4 });
    }
    if (moon === 0) h.coin(5);
    if (got[0] === 0) h.coin(1);
    got = [0, 0, 0, 0];
    plate();
    pause = 0;
  }
  function next() {
    const end = total.some((v) => v >= GOAL);
    B.panel = null;
    if (!end) return begin();
    ended = true;
    const o = [...total].slice(1).sort((a, b) => a - b), won = total[0] <= o[0];
    if (won) {
      h.score(Math.max(1, o[0] - total[0]));
      h.coin(6);
      h.win(o[0] - total[0] >= 15 ? 3 : o[0] - total[0] >= 6 ? 2 : 1, "Lowest score wins!");
    } else h.over(`${B.names[total.indexOf(Math.min(...total))][0]} had the lowest score`);
  }
  return {
    reset() {
      total = [0, 0, 0, 0];
      round = 0;
      ended = false;
      B.start();
      begin();
      h.stat("Hand 1");
    },
    update(dt) {
      B.update(dt);
      B.aim();
      if (ended) return;
      const i = h.input;
      if (B.panel) {
        pause += dt;
        if (h.auto ? pause > 1.8 : (T.pressed() === "go" || i.hit("Space", "Enter")) && pause > 0.3) next();
        return;
      }
      if (B.wait > 0) return;
      if (passing) {
        if (h.auto) return pass();
        h.stat(`Pass 3 ${WAY[round % 4]}`);
        if ((T.pressed() === "pass" || i.hit("Enter", "Space")) && B.picked.size === 3) return pass();
        const c = B.tap();
        if (c < 0) return;
        if (B.picked.has(c)) B.picked.delete(c);
        else if (B.picked.size < 3) B.picked.add(c);
        else h.toast("Three cards are enough");
        h.sound.tone(500, 0.04, { type: "sine", vol: 0.15 });
        return;
      }
      if (B.trick.length === 4) return close();
      h.stat(`Hand ${round + 1}${broken ? " · hearts broken" : ""}`);
      if (B.turn !== 0 || h.auto) return play(B.turn, think(B.turn));
      if (T.pressed() === "hint" || i.hit("KeyH")) return T.point([think(0)]);
      const L = legal(0);
      if (L.length === 1 && B.hands[0].length === 1) return play(0, L[0]);
      const c = B.tap();
      if (c < 0) return;
      if (L.includes(c)) play(0, c);
      else if (B.trick.length && L.every((x) => S(x) === S(B.trick[0].c))) B.no(c, `Follow suit: play a ${["spade", "heart", "diamond", "club"][S(L[0])]}`);
      else if (first) B.no(c, B.trick.length ? "No points in the first trick" : "The 2 of clubs goes first");
      else B.no(c, "Hearts are not broken yet");
    },
    draw(dt) {
      const L = passing || B.panel ? null : new Set(legal(0));
      B.draw(dt, L ? (c) => L.has(c) : undefined);
      if (B.panel || ended || h.clean || h.auto || h.phase !== "play") return;
      const { cv } = T, y = B.tall ? cv.h - T.ch * 1.72 - 20 : cv.h - T.ch * 1.34 - 8;
      if (passing && B.wait <= 0) T.btn.add(cv, "pass", B.picked.size === 3 ? `Pass ${WAY[round % 4]}` : `Pick ${3 - B.picked.size} to pass`, cv.w / 2 - 100, cv.h * 0.44 - 24, 200, 48, B.picked.size === 3 ? "#e8452f" : "");
      else if (!passing && B.turn === 0 && B.wait <= 0) T.btn.add(cv, "hint", "Hint", cv.w - 84, y, 72, 38, "#2f8bff");
    },
    poster() {
      B.deal();
      B.wait = 0;
      T.look.forEach((l) => (l.gone = true));
      T.cw = Math.min(T.cv.w / 4.1, T.cv.h / 2.7);
      const { w, h: H } = T.cv;
      [22, 23, 11, 24, 25, 13].forEach((c, i) => {
        const o = i - 2.5;
        T.look[c].gone = false;
        T.put(c, w / 2 + o * T.cw * 0.5, H * 0.53 + o * o * T.cw * 0.045, true, i, o * 0.13, 1.15);
      });
      T.snap();
      T.begin(0);
      T.bits.list = [];
      T.cards();
    },
    resize(w, hh, dp) {
      T.cv.resize(w, hh, dp);
      if (T.look.length) {
        B.aim();
        T.snap();
      }
    },
    destroy: () => B.destroy(),
  };
}
