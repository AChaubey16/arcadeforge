import { CardTable, shuffled } from "../kit/cardtable";
import { sheet, type Panel } from "../kit/tricks";
import { NAME, other, type Who } from "../kit/duo";
import { duel } from "../kit/tabletop";
import { COL } from "../kit/duo";
import { label, rr } from "../kit/two";
import { clamp, pick, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 88, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 4, -1, 2, -1, -1, 5, -1, 4, -1, 2, -1, -1, 1, -1], beat: "soft" };

const GOAL = 100, FOES = ["Maple", "Otis", "Juno", "Basil", "Hazel"];
const S = (c: number) => Math.floor(c / 13), R = (c: number) => c % 13;
export const worth = (c: number) => Math.min(10, R(c) + 1);
const total = (q: number[]) => q.reduce((a, c) => a + worth(c), 0);
function groups(q: number[]): number[][] {
  const out: number[][] = [], has = new Set(q);
  for (let r = 0; r < 13; r++) {
    const s = q.filter((c) => R(c) === r);
    if (s.length >= 3) out.push(s);
    if (s.length === 4) s.forEach((x) => out.push(s.filter((c) => c !== x)));
  }
  for (const c of q) for (let n = 3, k = c; R(c) + n <= 13; n++) {
    k = c + n - 1;
    if (!has.has(c + 1) || !has.has(c + 2) || !has.has(k)) break;
    out.push(Array.from({ length: n }, (_, i) => c + i));
  }
  return out;
}
/** The way to lay out a hand that leaves the fewest points over. */
export function arrange(q: number[]): { melds: number[][]; rest: number[]; dead: number } {
  const G = groups(q);
  let best = { melds: [] as number[][], rest: q, dead: total(q) };
  const go = (i: number, used: Set<number>, melds: number[][], d: number) => {
    if (d < best.dead) best = { melds: [...melds], rest: q.filter((c) => !used.has(c)), dead: d };
    for (let k = i; k < G.length; k++) {
      if (G[k].some((c) => used.has(c))) continue;
      go(k + 1, new Set([...used, ...G[k]]), [...melds, G[k]], d - total(G[k]));
    }
  };
  go(0, new Set(), [], best.dead);
  return best;
}
const joins = (m: number[], c: number) => (R(m[0]) === R(m[1]) ? m.length < 4 && R(c) === R(m[0]) : S(c) === S(m[0]) && (c === Math.min(...m) - 1 || c === Math.max(...m) + 1));

export function create(h: Host): Game {
  const T = new CardTable(h), { cv } = T;
  let hands: [number[], number[]] = [[], []], stock: number[] = [], pile: number[] = [], turn: Who = 0, step: "draw" | "drop" | "end" = "draw", score = [0, 0], sel = -1, wait = 0, pace = 0, panel: Panel | null = null, cover = false, knock = -1, melds: number[][][] = [[], []], hand = 0, lead: Who = 0, foe = "Maple", ended = false, fresh = -1, turns = 0, pause = 0, took: number[] = [], show = false;
  const tall = () => cv.h > cv.w, me = (): Who => (h.duo ? turn : 0), human = () => !h.auto && (h.duo || turn === 0), midY = () => cv.h * (tall() ? 0.44 : 0.5);
  const need = (k: Who) => arrange(hands[k]).dead;
  function sort(k: Who) {
    const a = arrange(hands[k]);
    hands[k] = [...a.melds.flat(), ...a.rest.sort((x, y) => R(x) - R(y) || S(x) - S(y))];
    melds[k] = a.melds;
  }
  function aim() {
    T.cw = clamp(Math.min(cv.w / (tall() ? 5.2 : 9.5), cv.h / (tall() ? 6.9 : 4.9)), 44, 112);
    const { cw, ch } = T, near = me();
    stock.forEach((c, i) => T.put(c, cv.w / 2 - cw * 0.62 - Math.min(i, 9) * 0.35, midY() - Math.min(i, 9) * 0.6, false, i));
    pile.forEach((c, i) => T.put(c, cv.w / 2 + cw * 0.62 - Math.min(i, 9) * 0.3, midY() - Math.min(i, 9) * 0.5, true, 100 + i));
    for (const k of [0, 1] as Who[]) {
      const q = hands[k], mine = k === near, gaps = melds[k].length, two = mine && tall() && !show, f = show ? (tall() ? 0.72 : 0.8) : mine ? 1 : 0.5;
      const row = (list: number[], y: number, extra: number) => {
        const g = (c: number) => {
          let n = 0;
          for (const m of melds[k]) if (!m.includes(c)) n++;
            else return n;
          return gaps;
        }, base = g(list[0] ?? 0), step = Math.min(cw * f * 0.72, (cv.w - cw * f - 18 - extra * 10) / Math.max(1, list.length - 1)), W = (list.length - 1) * step + (g(list[list.length - 1] ?? 0) - base) * 10;
        list.forEach((c, i) => T.put(c, cv.w / 2 - W / 2 + i * step + (g(c) - base) * 10, y - (c === sel ? ch * 0.2 : 0), mine ? !cover : show, (mine ? 400 : 200) + i + (y > cv.h * 0.8 ? 40 : 0), 0, f));
      };
      if (two && q.length > 6) {
        row(q.slice(0, 6), cv.h - ch * 1.62, gaps);
        row(q.slice(6), cv.h - ch * 0.58 - 8, gaps);
      } else row(q, mine ? cv.h - ch * (show ? 0.5 : 0.58) - 10 : 112 + ch * f * 0.5, gaps);
    }
  }
  function deal() {
    const a = shuffled(52, Math.random);
    hands = [a.slice(0, 10), a.slice(10, 20)];
    pile = [a[20]];
    stock = a.slice(21);
    turn = lead;
    step = "draw";
    sel = knock = fresh = -1;
    turns = 0;
    took = [];
    melds = [[], []];
    show = false;
    panel = null;
    sort(0);
    sort(1);
    cover = h.duo;
    T.fresh(Array.from({ length: 52 }, (_, i) => i), cv.w / 2, midY());
    for (let i = 0; i < 10; i++) for (const k of [0, 1]) T.look[hands[k][i]].wait = (i * 2 + k) * 0.05;
    aim();
    wait = 1.3;
    h.sound.whoosh();
  }
  function draw(open: boolean) {
    const c = (open ? pile : stock).pop()!;
    hands[turn].push(c);
    if (open) took.push(c);
    fresh = open ? c : -1;
    sort(turn);
    step = "drop";
    sel = -1;
    T.unpoint();
    if (human()) T.point([c]);
    h.sound.noise(0.06, { f: 2300, vol: 0.2 });
    wait = 0.3;
  }
  function drop(c: number, end = false) {
    hands[turn].splice(hands[turn].indexOf(c), 1);
    pile.push(c);
    sort(turn);
    sel = -1;
    T.unpoint();
    h.sound.noise(0.05, { f: 1900, vol: 0.22 });
    turns++;
    if (end) {
      knock = turn;
      return finish();
    }
    if (stock.length <= 2) {
      knock = -1;
      return finish();
    }
    turn = other(turn);
    step = "draw";
    wait = 0.45;
    if (h.duo) cover = true;
  }
  function finish() {
    step = "end";
    show = true;
    cover = false;
    wait = 1.6;
    pause = 0;
    const who = (k: Who) => (h.duo ? NAME[k] : k ? foe : "You");
    if (knock < 0) {
      panel = { title: "No winner", head: ["Left over"], rows: ([0, 1] as Who[]).map((k) => ({ name: who(k), cells: [String(need(k))], hot: !k })), note: "The deck ran out, so nobody scores.", go: "Next hand" };
      return;
    }
    const k = knock as Who, o = other(k), a = arrange(hands[k]), gin = a.dead === 0;
    let b = arrange(hands[o]);
    const off: number[] = [];
    if (!gin) {
      // The other side may add to the knocker's groups.
      const M = a.melds.map((m) => [...m]);
      for (let again = true; again; ) {
        again = false;
        for (const c of [...b.rest].sort((x, y) => worth(y) - worth(x))) {
          const m = M.find((q) => joins(q, c));
          if (!m) continue;
          m.push(c);
          off.push(c);
          b = { ...b, rest: b.rest.filter((x) => x !== c), dead: b.dead - worth(c) };
          again = true;
          break;
        }
      }
    }
    const under = !gin && b.dead <= a.dead, w = under ? o : k, pts = gin ? b.dead + 25 : under ? a.dead - b.dead + 25 : b.dead - a.dead;
    score[w] += pts;
    if (h.duo || w === 0) {
      h.sound.winner();
      if (!h.duo) h.coin(gin ? 4 : 2);
      for (let i = 0; i < 5; i++) T.bits.burst(cv.w * (0.15 + i * 0.17), cv.h * 0.4, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 14, 320, 6, { kind: "chip", life: 1.4 });
    } else h.sound.thud(1);
    h.toast(gin ? `${who(k)}: Gin!` : under ? `${who(o)} undercut!` : `${who(k)} knocked`, true);
    const end = score.some((s) => s >= GOAL);
    panel = { title: gin ? "Gin!" : under ? "Undercut!" : "Knock", head: ["Left over", "Hand", "Total"], rows: ([0, 1] as Who[]).map((q) => ({ name: who(q), cells: [String(q === k ? a.dead : b.dead), q === w ? `+${pts}` : "0", String(score[q])], hot: q === w })), note: off.length ? `${off.length} card${off.length > 1 ? "s" : ""} added to the other hand's groups` : gin ? "Gin is worth 25 extra" : under ? "An undercut is worth 25 extra" : `First to ${GOAL} wins`, go: end ? "Finish" : "Next hand" };
    lead = w;
  }
  function next() {
    panel = null;
    hand++;
    if (!score.some((s) => s >= GOAL)) return deal();
    ended = true;
    const w: Who = score[0] > score[1] ? 0 : 1, d = Math.abs(score[0] - score[1]);
    if (h.duo) return h.duel(w, `${score[0]} to ${score[1]}`);
    if (w === 0) {
      h.score(score[0]);
      h.coin(6);
      h.win(d >= 60 ? 3 : d >= 25 ? 2 : 1, "You win!");
    } else h.over(`${foe} reached ${score[1]} first`);
  }
  const best = (q: number[], not = -1) => q.filter((c) => c !== not).map((c) => ({ c, a: arrange(q.filter((x) => x !== c)) })).sort((x, y) => x.a.dead - y.a.dead)[0];
  function choose(q: number[], not = -1) {
    const dead = new Set([...pile]);
    const rate = (c: number) => {
      const r = q.filter((x) => x !== c), v = arrange(r).dead;
      let use = 0;
      for (const x of r) {
        if (R(x) === R(c)) use += 2.2;
        if (S(x) === S(c) && Math.abs(x - c) <= 2) use += Math.abs(x - c) === 1 ? 2.4 : 1.4;
      }
      for (let s = 0; s < 4; s++) if (dead.has(s * 13 + R(c))) use -= 0.8;
      const gift = took.some((x) => R(x) === R(c) || (S(x) === S(c) && Math.abs(x - c) === 1)) ? 3 : 0;
      return v * (turns > 9 ? 1.4 : 0.8) + use + gift;
    };
    return q.filter((c) => c !== not).sort((a, b) => rate(a) - rate(b))[0];
  }
  function bot() {
    const q = hands[turn];
    if (step === "draw") {
      const c = pile[pile.length - 1], now = arrange(q), w = best([...q, c], c);
      return draw(w.a.dead < now.dead - 3 && w.a.melds.flat().includes(c));
    }
    const w = best(q, fresh);
    if (w.a.dead === 0 || (w.a.dead <= 10 && (turns < 12 || w.a.dead <= 5))) return drop(w.c, true);
    drop(choose(q, fresh));
  }
  return {
    reset() {
      score = [0, 0];
      hand = 0;
      lead = 0;
      ended = false;
      foe = pick(FOES);
      deal();
    },
    update(dt) {
      T.update(dt);
      aim();
      if (ended) return;
      const i = h.input, b = T.pressed();
      if (wait > 0) {
        wait -= dt;
        return;
      }
      if (panel) {
        pause += dt;
        if (h.auto ? pause > 2 : b === "go" || i.hit("Space", "Enter")) next();
        return;
      }
      if (cover) {
        if (i.pressed || h.auto) {
          cover = false;
          h.sound.pop(5);
        }
        return;
      }
      h.stat(h.duo ? `${score[0]} : ${score[1]}` : `Hand ${hand + 1}`);
      if (!human()) {
        if ((pace += dt) < 0.65) return;
        pace = 0;
        return bot();
      }
      const q = hands[turn];
      if (step === "draw") {
        if (b === "hint") {
          const c = pile[pile.length - 1], w = best([...q, c], c);
          const open = w.a.dead < arrange(q).dead - 3 && w.a.melds.flat().includes(c);
          return T.point([open ? c : stock[stock.length - 1]]);
        }
        if (!i.pressed) return;
        const near = (x: number) => Math.abs(i.x - x) < T.cw * 0.6 && Math.abs(i.y - midY()) < T.ch * 0.6;
        if (near(cv.w / 2 - T.cw * 0.62)) draw(false);
        else if (near(cv.w / 2 + T.cw * 0.62)) draw(true);
        else if (T.at(i.x, i.y, q) >= 0) h.toast("Take a card first: the deck or the pile");
        return;
      }
      if (b === "hint") return T.point([choose(q, fresh)]);
      if (b === "knock" || b === "gin") return drop(sel >= 0 && sel !== fresh && arrange(q.filter((c) => c !== sel)).dead <= 10 ? sel : best(q, fresh).c, true);
      if (b === "drop" && sel >= 0) return drop(sel);
      if (!i.pressed) return;
      const c = T.at(i.x, i.y, q);
      if (c < 0) {
        if (sel >= 0 && Math.abs(i.y - midY()) < T.ch * 0.6) drop(sel);
        else sel = -1;
        return;
      }
      if (c === fresh) {
        h.toast("You just took that one. Drop another");
        return;
      }
      if (c === sel) return drop(c);
      sel = c;
      h.sound.tone(500, 0.04, { type: "sine", vol: 0.15 });
    },
    draw(dt) {
      const g = cv.g, k = me();
      T.begin(dt);
      T.slot(cv.w / 2 - T.cw * 0.62, midY());
      T.slot(cv.w / 2 + T.cw * 0.62, midY());
      // A coloured shelf under every finished group.
      const shelf = (q: Who) => melds[q].forEach((m, n) => {
        const a = m.map((c) => T.look[c]), rows = [...new Set(a.map((l) => Math.round(l.ty / 20)))];
        for (const r of rows) {
          const e = a.filter((l) => Math.round(l.ty / 20) === r), w = T.cw * e[0].k, x0 = Math.min(...e.map((l) => l.x)) - w / 2 - 4, x1 = Math.max(...e.map((l) => l.x)) + w / 2 + 4, y = Math.max(...e.map((l) => l.y)), H = T.ch * e[0].k;
          rr(g, x0, y - H / 2 - 5, x1 - x0, H + 10, 10);
          g.fillStyle = ["rgba(255,210,63,.55)", "rgba(79,209,255,.5)", "rgba(255,111,174,.5)"][n % 3];
          g.fill();
        }
      });
      if (!cover && T.t > 1.2) shelf(k);
      if (show) shelf(other(k));
      T.cards();
      T.bits.draw(g);
      T.btn.clear();
      if (h.clean || h.phase === "ready") return;
      const left = (q: Who) => `${score[q]} points`;
      duel(cv, { name: h.duo ? NAME[0] : "You", sub: left(0), color: h.duo ? COL[0] : "#2f8bff", on: turn === 0 && step !== "end" }, { name: h.duo ? NAME[1] : foe, sub: left(1), color: h.duo ? COL[1] : "#c86bff", on: turn === 1 && step !== "end" }, 54);
      if (h.phase !== "play") return;
      if (panel && wait <= 0) return sheet(T, panel);
      if (show) return;
      T.tag(String(stock.length), cv.w / 2 - T.cw * 0.62, midY() + T.ch * 0.33, 13);
      if (cover) {
        rr(g, cv.w / 2 - 150, cv.h - T.ch * 1.25, 300, 64, 18);
        g.fillStyle = COL[turn];
        g.fill();
        label(g, `${NAME[turn]}, tap to see your cards`, cv.w / 2, cv.h - T.ch * 1.25 + 33, 18, "#fff", "");
        return;
      }
      if (!human() || wait > 0) return;
      const d = step === "drop" ? best(hands[k], fresh).a.dead : need(k), y = cv.h - T.ch * (tall() ? 2.2 : 1.12) - 40, x = cv.w / 2;
      const txt = step === "draw" ? "Take from the deck or the pile" : d === 0 ? "Gin! Nothing left over" : `${d} left over${d <= 10 ? ". You may knock" : ""}`;
      T.tag(txt, x, midY() + T.ch * 0.66, tall() ? 14 : 15, d <= 10 && step === "drop" ? "#16ab5c" : undefined);
      T.btn.add(cv, "hint", "Hint", cv.w - 82, y, 72, 38, "#2f8bff");
      if (step !== "drop") return;
      if (d <= 10) T.btn.add(cv, d ? "knock" : "gin", d ? "Knock" : "Gin!", 10, y, 92, 38, "#e8452f");
      if (sel >= 0) T.btn.add(cv, "drop", "Drop it", x + T.cw * 1.35, midY() - 19, Math.min(88, cv.w / 2 - T.cw * 1.4), 38, "#ff9a1f");
    },
    poster() {
      deal();
      T.look.forEach((l) => (l.gone = true));
      T.cw = Math.min(cv.w / 4.1, cv.h / 3.1);
      const put = (q: number[], y: number, up: number) => q.forEach((c, i) => {
        const o = i - (q.length - 1) / 2;
        T.look[c].gone = false;
        T.put(c, cv.w / 2 + o * T.cw * 0.66, cv.h * y + o * o * T.cw * 0.04 * up, true, i + y * 100, o * 0.1 * up, 1.05);
      });
      put([11, 24, 37, 50], 0.31, 1);
      put([17, 18, 19, 20], 0.72, 1);
      T.snap();
      T.begin(0);
      T.cards();
    },
    resize(w, hh, dp) {
      cv.resize(w, hh, dp);
      if (T.look.length) {
        aim();
        T.snap();
      }
    },
    destroy: () => T.destroy(),
  };
}
