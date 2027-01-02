import { S, TrickTable, V } from "../kit/tricks";
import { label, rr } from "../kit/two";
import { clamp, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 96, root: 38, mood: "minor", chords: [0, 3, 5, 4], lead: [0, -1, 2, -1, 4, -1, 3, 2, -1, -1, 0, -1, 2, -1, 1, -1], beat: "soft" };

const GOAL = 250, FLOOR = -150;
/** What a hand is worth in tricks. 0 means go for nil. */
export function bidFor(q: number[]): number {
  const of = (s: number) => q.filter((c) => S(c) === s).map(V).sort((a, b) => b - a), sp = of(0);
  let n = 0;
  if (sp.length <= 3 && (sp[0] ?? 0) < 8 && q.filter((c) => S(c) && V(c) >= 11).length === 0 && q.filter((c) => V(c) === 10).length <= 1 && [1, 2, 3].every((s) => !of(s).length || of(s)[of(s).length - 1] < 5)) return 0;
  for (const s of [1, 2, 3]) {
    const a = of(s);
    if (a[0] === 12) n += a.length > 6 ? 0.6 : 0.95;
    if (a.includes(11) && a.length > 1) n += a.length > 5 ? 0.35 : 0.72;
    if (a.includes(10) && a.length > 2 && a.length < 5) n += 0.25;
    if (a.length <= 1 && sp.length > 2) n += 0.55;
    else if (a.length === 2 && sp.length > 3) n += 0.25;
  }
  sp.forEach((v, i) => (n += v === 12 ? 1 : v === 11 ? (sp.length > 1 ? 0.95 : 0.5) : v === 10 ? (sp.length > 2 ? 0.8 : 0.25) : i >= 3 ? 0.85 : 0));
  return clamp(Math.round(n), 1, 13);
}

export function create(h: Host): Game {
  const B = new TrickTable(h), { T } = B;
  let total = [0, 0], bags = [0, 0], bid = [-1, -1, -1, -1], won = [0, 0, 0, 0], round = 0, broken = false, seen = new Set<number>(), void_: boolean[][] = [], ended = false, pause = 0, tip = 0;
  const bidding = () => bid.some((b) => b < 0), team = (k: number) => k % 2;
  const legal = (k: number) => {
    const q = B.hands[k];
    if (!B.trick.length) {
      const o = q.filter((c) => S(c));
      return broken || !o.length ? q : o;
    }
    const f = q.filter((c) => S(c) === S(B.trick[0].c));
    return f.length ? f : q;
  };
  /** True when nobody still holds anything higher in that suit. */
  const boss = (k: number, c: number) => Array.from({ length: 13 }, (_, r) => S(c) * 13 + r).every((x) => V(x) <= V(c) || seen.has(x) || B.hands[k].includes(x));
  function think(k: number): number {
    const L = legal(k), q = B.hands[k], p = (k + 2) % 4, hi = [...L].sort((a, b) => V(b) - V(a)), lo = [...hi].reverse(), len = (c: number) => q.filter((x) => S(x) === S(c)).length;
    const nil = bid[k] === 0 && won[k] === 0, mateNil = bid[p] === 0 && won[p] === 0, need = Math.max(0, bid[k]) + Math.max(0, bid[p]) - won[k] - won[p], foeNil = [1, 3].some((d) => bid[(k + d) % 4] === 0 && won[(k + d) % 4] === 0);
    const junk = () => [...lo].sort((a, b) => (S(a) === 0 ? 20 : 0) - (S(b) === 0 ? 20 : 0) + V(a) - V(b) + (len(a) - len(b)) * 0.4)[0];
    if (!B.trick.length) {
      if (nil) return [...lo].sort((a, b) => V(a) + (S(a) ? 0 : 6) - V(b) - (S(b) ? 0 : 6))[0];
      if (mateNil) return hi.find((c) => S(c)) ?? hi[0];
      const sure = hi.find((c) => S(c) && boss(k, c) && !void_.some((v, i) => i % 2 !== k % 2 && v[S(c)]));
      if (need > 0 && sure !== undefined) return sure;
      if (foeNil) return junk();
      const trump = hi.find((c) => !S(c) && boss(k, c));
      if (need > 0 && trump !== undefined && q.filter((c) => !S(c)).length > 3) return trump;
      return [...lo].sort((a, b) => V(a) - V(b) - (len(a) - len(b)) * 0.7 + (S(a) ? 0 : 9) - (S(b) ? 0 : 9))[0];
    }
    const b = B.best(0), beats = (c: number) => (S(c) === S(b.c) ? V(c) > V(b.c) : S(c) === 0), win = lo.filter(beats), lose = hi.filter((c) => !beats(c)), last = B.trick.length === 3;
    if (nil) return lose[0] ?? lo[0];
    const cheap = [...win].sort((x, y) => (S(x) ? 0 : 20) + V(x) - (S(y) ? 0 : 20) - V(y))[0];
    if (mateNil && b.k === p && win.length) return cheap;
    if (!win.length) return junk();
    if (need <= 0 && !foeNil) return lose[0] ?? lo[0];
    if (b.k === p && !mateNil && (last || boss(k, b.c) || V(b.c) > 9)) return lose.length ? junk2(lose) : lo[0];
    if (last) return cheap;
    const top = win.filter((c) => boss(k, c));
    if (S(win[0]) === S(B.trick[0].c)) return top[0] ?? (V(win[win.length - 1]) >= 10 && B.trick.length === 2 ? win[win.length - 1] : lose.length ? lose[lose.length - 1] : lo[0]);
    return cheap;
  }
  const junk2 = (l: number[]) => [...l].sort((a, b) => (S(a) ? 0 : 20) + V(a) - (S(b) ? 0 : 20) - V(b))[0];
  function plate() {
    for (let k = 0; k < 4; k++) B.sub[k] = bid[k] < 0 ? "thinking" : `${won[k]} of ${bid[k] === 0 ? "nil" : bid[k]}`;
  }
  function begin() {
    bid = [-1, -1, -1, -1];
    won = [0, 0, 0, 0];
    broken = false;
    seen = new Set();
    void_ = [0, 1, 2, 3].map(() => [false, false, false, false]);
    B.deal();
    B.turn = (round + 1) % 4;
    tip = bidFor(B.hands[0]);
    plate();
  }
  function say(k: number, n: number) {
    bid[k] = n;
    const [x, y] = B.seat(k);
    T.bits.text(x, k === 2 ? y + 52 : y - 42, n ? `I bid ${n}` : "Nil!", "#ffd23f", 24);
    h.sound.pop(Math.min(n + 2, 12));
    B.turn = (k + 1) % 4;
    B.wait = 0.5;
    plate();
    if (!bidding()) {
      B.turn = (round + 1) % 4;
      B.wait = 1;
      if (!h.auto) h.toast(`Your side needs ${bid[0] + bid[2]}`, true);
    }
  }
  function play(k: number, c: number) {
    if (B.trick.length && S(c) !== S(B.trick[0].c)) void_[k][S(B.trick[0].c)] = true;
    if (!S(c) && !broken) {
      broken = true;
      if (!h.auto) h.toast("Spades are broken");
    }
    if (!S(c) && B.trick.length && S(B.trick[0].c)) {
      T.cv.shake = 4;
      h.sound.thud(0.5);
    }
    seen.add(c);
    B.lay(k, c);
  }
  function close() {
    const w = B.best(0).k;
    won[w]++;
    const [x, y] = B.seat(w);
    T.bits.text(x, w === 2 ? y + 50 : y - 44, "+1", team(w) ? "#ffb0a0" : "#9dffb0", 24);
    if (bid[w] === 0 && won[w] === 1) {
      B.mood[w] = -1.6;
      h.toast(`${B.names[w][0]} lost the nil`);
      h.sound.thud(1);
    } else B.mood[w] = 0.9;
    B.take(w);
    plate();
    if (!B.over()) return;
    const note: string[] = [], add = [0, 1].map((t) => {
      const ks = [t, t + 2], need = bid[t] + bid[t + 2], have = ks.reduce((a, k) => a + (bid[k] === 0 ? 0 : won[k]), 0) + ks.reduce((a, k) => a + (bid[k] === 0 ? won[k] : 0), 0);
      let v = 0;
      for (const k of ks) if (bid[k] === 0) v += won[k] ? -50 : 50;
      if (!need) return v;
      if (have < need) return v - need * 10;
      const over = have - need;
      bags[t] += over;
      v += need * 10 + over;
      if (bags[t] >= 10) {
        bags[t] -= 10;
        v -= 100;
        note.push(`${t ? "They" : "You"} collected ten bags: minus 100`);
      }
      return v;
    });
    total = total.map((v, t) => v + add[t]);
    round++;
    const end = over();
    B.panel = {
      title: end ? (total[0] > total[1] ? "You win!" : "Game over") : `Hand ${round}`, head: ["Bid", "Took", "Hand", "Total"], note: note[0] ?? (end ? "" : `First side to ${GOAL} wins. Extra tricks are bags.`), go: end ? "Finish" : "Next hand",
      rows: [0, 1].map((t) => ({ name: t ? `${B.names[1][0]} & ${B.names[3][0]}` : `You & ${B.names[2][0]}`, cells: [String(bid[t] + bid[t + 2]), String(won[t] + won[t + 2]), `${add[t] > 0 ? "+" : ""}${add[t]}`, String(total[t])], hot: !t })),
    };
    if (add[0] > 0) {
      h.coin(2);
      h.sound.winner();
      for (let i = 0; i < 4; i++) T.bits.burst(T.cv.w * (0.2 + i * 0.2), T.cv.h * 0.3, ["#ffd23f", "#4fd1ff", "#ffffff"], 14, 300, 6, { kind: "chip", life: 1.3 });
    }
    pause = 0;
  }
  const over = () => total[0] !== total[1] && (total.some((v) => v >= GOAL) || total.some((v) => v <= FLOOR));
  function next() {
    B.panel = null;
    if (!over()) return begin();
    ended = true;
    if (total[0] > total[1]) {
      const d = total[0] - total[1];
      h.score(total[0]);
      h.coin(6);
      h.win(d > 130 ? 3 : d > 50 ? 2 : 1, "Your side wins!");
    } else h.over(`${B.names[1][0]} and ${B.names[3][0]} win`);
  }
  return {
    reset() {
      total = [0, 0];
      bags = [0, 0];
      round = 0;
      ended = false;
      B.start();
      begin();
    },
    update(dt) {
      B.update(dt);
      B.aim();
      if (ended) return;
      const i = h.input;
      h.stat(`You ${total[0]} · Them ${total[1]}`);
      if (B.panel) {
        pause += dt;
        if (h.auto ? pause > 1.8 : (T.pressed() === "go" || i.hit("Space", "Enter")) && pause > 0.3) next();
        return;
      }
      if (B.wait > 0) return;
      if (bidding()) {
        if (B.turn || h.auto) return say(B.turn, bidFor(B.hands[B.turn]));
        const b = T.pressed();
        if (b.startsWith("b")) say(0, +b.slice(1));
        return;
      }
      if (B.trick.length === 4) return close();
      if (B.turn || h.auto) return play(B.turn, think(B.turn));
      if (T.pressed() === "hint" || i.hit("KeyH")) return T.point([think(0)]);
      if (B.hands[0].length === 1) return play(0, B.hands[0][0]);
      const c = B.tap(), L = legal(0);
      if (c < 0) return;
      if (L.includes(c)) play(0, c);
      else if (B.trick.length) B.no(c, `Follow suit: play a ${["spade", "heart", "diamond", "club"][S(L[0])]}`);
      else B.no(c, "Spades are not broken yet");
    },
    draw(dt) {
      const L = bidding() || B.panel ? null : new Set(legal(0)), { cv } = T, g = cv.g;
      B.draw(dt, L ? (c) => L.has(c) : undefined);
      if (B.panel || ended || h.clean || h.auto || h.phase !== "play" || B.wait > 0 || B.turn) return;
      if (!bidding()) return T.btn.add(cv, "hint", "Hint", cv.w - 84, B.tall ? cv.h - T.ch * 1.72 - 20 : cv.h - T.ch * 1.34 - 8, 72, 38, "#2f8bff");
      const n = 7, s = Math.min(50, (cv.w - 60) / n - 6), w = n * (s + 6) + 18, x = cv.w / 2 - w / 2, y = clamp(cv.h * 0.42 - s * 1.3, 120, 999);
      rr(g, x, y, w, s * 2 + 56, 18);
      g.fillStyle = "rgba(24,18,52,.94)";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "rgba(255,255,255,.25)";
      g.stroke();
      label(g, `How many tricks will you take? Try ${tip || "nil"}`, cv.w / 2, y + 21, Math.min(17, w / 22), "#fff", "");
      for (let k = 0; k < 14; k++) T.btn.add(cv, `b${k}`, k ? String(k) : "Nil", x + 12 + (k % n) * (s + 6), y + 38 + Math.floor(k / n) * (s + 6), s, s, k === tip ? "#e8452f" : "#4a3c8a");
    },
    poster() {
      const { cv } = T;
      B.deal();
      T.look.forEach((l) => (l.gone = true));
      T.cw = Math.min(cv.w / 3.9, cv.h / 2.6);
      [9, 10, 11, 12, 0].forEach((c, i) => {
        const o = i - 2;
        T.look[c].gone = false;
        T.put(c, cv.w / 2 + o * T.cw * 0.56, cv.h * 0.53 + o * o * T.cw * 0.055, true, i, o * 0.15, 1.15);
      });
      T.snap();
      T.begin(0);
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
