import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { felt } from "../kit/cards";
import { Buttons } from "../kit/hud";
import { duel } from "../kit/tabletop";
import { sheet, type Panel } from "../kit/tricks";
import { COL, NAME, other, type Who } from "../kit/duo";
import { clamp, ease, pick, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 96, root: 40, mood: "major", chords: [0, 5, 1, 4], lead: [0, -1, 2, -1, 4, 2, -1, -1, 5, -1, 4, -1, 2, -1, -1, -1], beat: "soft" };

const GOAL = 100, FOES = ["Maple", "Otis", "Juno", "Basil", "Hazel"];
/** Tile, pips, cloth. */
const SETS: Record<string, [string, string, string]> = { classic: ["#fbf6ea", "#1c1a26", "#7a4a2a"], ebony: ["#2a2733", "#ffffff", "#9a6a3c"], jade: ["#d8f5e4", "#0f6a4a", "#1d5a4a"], cherry: ["#d8344a", "#fff4e8", "#3a2440"] };
const PIPS: [number, number][][] = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, -1], [0, 1]]];
/** a is towards the left end of the line. */
export interface Tile { a: number; b: number; x: number; y: number; r: number; s: number; tx: number; ty: number; tr: number; ts: number; up: number; face: boolean }
const sum = (q: Tile[]) => q.reduce((n, t) => n + t.a + t.b, 0);
/** Lay a line of tiles that turns before it runs off the table. Sizes are in half tiles. */
export function trail(list: { a: number; b: number }[], start: number, L: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  const dbl = (t: { a: number; b: number }) => t.a === t.b;
  out[start] = [0, 0, dbl(list[start]) ? Math.PI / 2 : 0];
  for (const side of [1, -1]) {
    let d: [number, number] = [side, 0], e: [number, number] = [(dbl(list[start]) ? 0.5 : 1) * side, 0], was = dbl(list[start]), down = 0, way = side;
    for (let i = start + side; i >= 0 && i < list.length; i += side) {
      const two = dbl(list[i]), len = two ? 1 : 2;
      let n: [number, number] | null = null;
      if (d[0] && Math.abs(e[0] + d[0] * len) > L && Math.sign(e[0]) === d[0]) n = [0, side];
      else if (d[1] && down >= 1) {
        way = -way;
        n = [way, 0];
      }
      if (n) {
        const reach = was ? 1 : 0.5;
        e = [e[0] - d[0] * 0.5 + n[0] * reach, e[1] - d[1] * 0.5 + n[1] * reach];
        d = n;
        down = 0;
      }
      if (d[1] && !two) down++;
      const c: [number, number] = [e[0] + (d[0] * len) / 2, e[1] + (d[1] * len) / 2], run = Math.atan2(d[1], d[0]) + (side < 0 ? Math.PI : 0);
      out[i] = [c[0], c[1], run + (two ? Math.PI / 2 : 0)];
      e = [e[0] + d[0] * len, e[1] + d[1] * len];
      was = two;
    }
  }
  return out;
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons(), T = { cv, btn };
  let hands: [Tile[], Tile[]] = [[], []], line: Tile[] = [], start = 0, stock: Tile[] = [], turn: Who = 0, score = [0, 0], wait = 0, pace = 0, sel: Tile | null = null, cover = false, panel: Panel | null = null, show = false, foe = "Maple", lead: Who = 0, ended = false, hand = 0, t = 0, ends: { x: number; y: number; s: number; left: boolean }[] = [], lacks: [Set<number>, Set<number>] = [new Set(), new Set()], say = "", sayT = 0, pause = 0, glow: Tile | null = null, glowT = 0;
  const tall = () => cv.h > cv.w, me = (): Who => (h.duo ? turn : 0), human = () => !h.auto && (h.duo || turn === 0), who = (k: Who) => (h.duo ? NAME[k] : k ? foe : "You");
  const L = () => (line.length ? line[0].a : -1), Rr = () => (line.length ? line[line.length - 1].b : -1);
  const fits = (q: Tile) => !line.length || [q.a, q.b].some((v) => v === L() || v === Rr());
  function paint(g: Ctx, q: Tile, hot = false, dim = false) {
    const [c, p] = SETS[h.skin] ?? SETS.classic, s = q.s, f = q.up;
    g.save();
    g.translate(q.x, q.y);
    g.rotate(q.r);
    g.scale(1, Math.max(0.05, Math.abs(Math.cos((1 - f) * Math.PI))));
    const w = s * 2 - s * 0.06, hh = s - s * 0.06;
    rr(g, -w / 2, -hh / 2, w, hh, s * 0.17);
    g.save();
    g.shadowColor = "rgba(0,0,0,.45)";
    g.shadowBlur = s * 0.16;
    g.shadowOffsetY = s * 0.09;
    g.fillStyle = shade(c, -0.25);
    g.fill();
    g.restore();
    rr(g, -w / 2, -hh / 2, w, hh - s * 0.06, s * 0.17);
    const gr = g.createLinearGradient(0, -hh / 2, 0, hh / 2);
    gr.addColorStop(0, shade(c, 0.25));
    gr.addColorStop(1, shade(c, -0.04));
    g.fillStyle = gr;
    g.fill();
    if (f > 0.5) {
      g.fillStyle = shade(c, -0.35);
      g.fillRect(-s * 0.02, -hh * 0.36, s * 0.04, hh * 0.7);
      disc(g, 0, -s * 0.03, s * 0.055, "#d8a038");
      [q.a, q.b].forEach((v, k) => PIPS[v].forEach(([x, y]) => {
        const px = (k ? 0.5 : -0.5) * s + x * s * 0.25, py = y * s * 0.25 - s * 0.03;
        disc(g, px, py + s * 0.012, s * 0.095, "rgba(255,255,255,.35)");
        disc(g, px, py, s * 0.088, p);
      }));
    } else {
      rr(g, -w * 0.4, -hh * 0.3, w * 0.8, hh * 0.54, s * 0.1);
      g.strokeStyle = shade(c, -0.22);
      g.lineWidth = s * 0.04;
      g.stroke();
    }
    if (dim) {
      rr(g, -w / 2, -hh / 2, w, hh, s * 0.17);
      g.fillStyle = "rgba(20,12,24,.42)";
      g.fill();
    }
    if (hot) {
      rr(g, -w / 2 - 2, -hh / 2 - 2, w + 4, hh + 3, s * 0.19);
      g.strokeStyle = `rgba(255,214,60,${0.75 + Math.sin(t * 7) * 0.25})`;
      g.lineWidth = Math.max(3, s * 0.07);
      g.stroke();
    }
    g.restore();
  }
  const put = (q: Tile, x: number, y: number, r: number, s: number, face: boolean) => Object.assign(q, { tx: x, ty: y, tr: r, ts: s, face });
  function aim() {
    const near = me(), far = other(near), mine = hands[near], ms = Math.min(clamp(cv.h * 0.115, 38, 66), ((cv.w - 24) / Math.ceil(mine.length / (tall() && mine.length > 7 ? 2 : 1))) * 0.93), rows = tall() && mine.length > 7 ? 2 : 1, per = Math.ceil(mine.length / rows);
    mine.forEach((q, i) => {
      const r = Math.floor(i / per), n = r ? mine.length - per : Math.min(per, mine.length);
      put(q, cv.w / 2 + ((i % per) - (n - 1) / 2) * ms * 1.08, cv.h - ms * 1.1 - 8 - (rows - 1 - r) * ms * 2.08 - (q === sel ? ms * 0.35 : 0), Math.PI / 2, ms, !cover);
    });
    const fs = Math.min(tall() ? 20 : 26, (cv.w * 0.7) / Math.max(1, hands[far].length));
    hands[far].forEach((q, i) => put(q, cv.w / 2 + (i - (hands[far].length - 1) / 2) * fs * (show ? 1.25 : 1.1), 112 + fs * (show ? 1.2 : 1), Math.PI / 2, fs * (show ? 1.2 : 1), show));
    const bs = tall() ? 17 : 22;
    stock.forEach((q, i) => put(q, tall() ? cv.w - 24 - (i % 7) * bs * 1.2 : cv.w - 26 - (i % 2) * bs * 2.15, tall() ? cv.h - ms * 2.3 * rows - 34 - Math.floor(i / 7) * bs * 2.2 : cv.h * 0.5 + (Math.floor(i / 2) - 3) * bs * 1.1, tall() ? Math.PI / 2 : 0, bs, false));
    ends = [];
    const top = 118 + fs * 2, bottom = cv.h - ms * 2.15 * rows - (tall() ? 78 : 26), aw = cv.w - (tall() ? 24 : 130), ah = bottom - top, cx = tall() ? cv.w / 2 : (cv.w - 110) / 2 + 6;
    if (!line.length) {
      ends = [{ x: cx, y: (top + bottom) / 2, s: Math.min(44, ah / 3), left: false }];
      return;
    }
    // Try a few widths and keep whichever makes the tiles biggest.
    let best: { p: [number, number, number][]; s: number; x: number; y: number } | null = null;
    for (const lim of [3.5, 4.5, 5.5, 7, 9, 11]) {
      const p = trail(line, start, lim), x0 = Math.min(...p.map((q) => q[0])) - 1.6, x1 = Math.max(...p.map((q) => q[0])) + 1.6, y0 = Math.min(...p.map((q) => q[1])) - 1.2, y1 = Math.max(...p.map((q) => q[1])) + 1.2, s = Math.min(aw / (x1 - x0), ah / (y1 - y0), ms * 0.92);
      if (!best || s > best.s + 0.5) best = { p, s, x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    }
    const b = best!, at = (x: number, y: number): [number, number] => [cx + (x - b.x) * b.s, (top + bottom) / 2 + (y - b.y) * b.s];
    line.forEach((q, i) => {
      const [x, y] = at(b.p[i][0], b.p[i][1]);
      put(q, x, y, b.p[i][2], b.s, true);
    });
    // Landing places at both ends.
    for (const left of [true, false]) {
      const q = b.p[left ? 0 : line.length - 1], tile = line[left ? 0 : line.length - 1], two = tile.a === tile.b, r = q[2] - (two ? Math.PI / 2 : 0) + (left ? Math.PI : 0), d = two ? 1.02 : 1.52, [x, y] = at(q[0] + Math.cos(r) * d, q[1] + Math.sin(r) * d);
      ends.push({ x, y, s: b.s, left });
    }
  }
  function deal() {
    const all: Tile[] = [];
    for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) all.push({ a, b, x: cv.w / 2, y: cv.h / 2, r: Math.random() * 3, s: 30, tx: 0, ty: 0, tr: 0, ts: 30, up: 0, face: false });
    all.sort(() => Math.random() - 0.5);
    hands = [all.slice(0, 7), all.slice(7, 14)];
    hands.forEach((q) => q.sort((x, y) => x.a + x.b - y.a - y.b));
    stock = all.slice(14);
    line = [];
    start = 0;
    turn = lead;
    lacks = [new Set(), new Set()];
    sel = null;
    show = false;
    panel = null;
    cover = h.duo;
    wait = 1.1;
    aim();
    h.sound.noise(0.5, { f: 2600, type: "bandpass", vol: 0.2 });
  }
  function play(q: Tile, left: boolean) {
    hands[turn].splice(hands[turn].indexOf(q), 1);
    if (!line.length) line = [q];
    else if (left) {
      if (q.b !== L()) [q.a, q.b] = [q.b, q.a];
      line.unshift(q);
      start++;
    } else {
      if (q.a !== Rr()) [q.a, q.b] = [q.b, q.a];
      line.push(q);
    }
    sel = null;
    glow = null;
    aim();
    h.sound.noise(0.05, { f: 2900, type: "bandpass", q: 2, vol: 0.5 });
    h.sound.tone(260, 0.06, { type: "sine", vol: 0.3, to: 120 });
    bits.burst(q.tx, q.ty, ["#ffffff", "#ffd23f"], 7, 130, 3, { grav: 200 });
    if (!hands[turn].length) return finish(turn);
    pass();
  }
  function pass() {
    turn = other(turn);
    wait = 0.55;
    pace = 0;
    if (h.duo) cover = true;
    if (!stock.length && !hands[0].some(fits) && !hands[1].some(fits)) finish(-1);
  }
  function draw() {
    const q = stock.pop()!;
    hands[turn].push(q);
    lacks[turn].add(L());
    lacks[turn].add(Rr());
    wait = 0.35;
    h.sound.noise(0.05, { f: 2300, type: "bandpass", vol: 0.3 });
    aim();
  }
  function finish(w: Who | -1) {
    show = true;
    cover = false;
    const a = sum(hands[0]), b = sum(hands[1]), stuck = w < 0;
    if (stuck) w = a === b ? -1 : a < b ? 0 : 1;
    const pts = w < 0 ? 0 : stuck ? Math.abs(a - b) : sum(hands[other(w as Who)]);
    if (w >= 0) score[w] += pts;
    wait = 1.3;
    pause = 0;
    if (w === 0 || h.duo) {
      h.sound.winner();
      if (!h.duo) h.coin(2);
      for (let i = 0; i < 5; i++) bits.burst(cv.w * (0.15 + i * 0.17), cv.h * 0.4, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 14, 320, 6, { kind: "chip", life: 1.4 });
    } else h.sound.thud(1);
    if (!h.auto) h.toast(stuck ? "Blocked!" : `${who(w as Who)} ${w === 0 && !h.duo ? "are" : "is"} out!`, true);
    const end = score.some((s) => s >= GOAL);
    lead = w < 0 ? other(lead) : (w as Who);
    panel = { title: stuck ? "Blocked!" : "Domino!", head: ["Dots left", "Hand", "Total"], rows: ([0, 1] as Who[]).map((k) => ({ name: who(k), cells: [String(k ? b : a), k === w ? `+${pts}` : "0", String(score[k])], hot: k === w })), note: stuck ? "Nobody can move. Fewer dots wins the difference." : `First to ${GOAL} wins`, go: end ? "Finish" : "Next hand" };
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
  function best(k: Who): { q: Tile; left: boolean } | null {
    let out: { q: Tile; left: boolean } | null = null, top = -1e9;
    for (const q of hands[k]) for (const left of [true, false]) {
      const end = left ? L() : Rr(), join = line.length ? (q.a === end ? q.b : q.b === end ? q.a : -1) : q.b;
      if (join < 0 || (!line.length && left)) continue;
      const o = left ? Rr() : L(), rest = hands[k].filter((x) => x !== q);
      let v = (q.a + q.b) * 0.9 + (q.a === q.b ? 5 : 0);
      v += rest.filter((x) => x.a === join || x.b === join || x.a === o || x.b === o).length * 2.2;
      // Leave ends the other side had to draw on.
      if (lacks[other(k)].has(join)) v += 5;
      if (lacks[other(k)].has(o)) v += 3;
      if (v > top) {
        top = v;
        out = { q, left };
      }
    }
    return out;
  }
  const tell = (s: string) => {
    say = s;
    sayT = 1.6;
  };
  return {
    reset() {
      score = [0, 0];
      hand = 0;
      lead = 0;
      ended = false;
      foe = pick(FOES);
      bits.list = [];
      deal();
    },
    update(dt) {
      t += dt;
      sayT -= dt;
      if ((glowT -= dt) <= 0) glow = null;
      bits.update(dt);
      aim();
      for (const q of [...hands[0], ...hands[1], ...line, ...stock]) {
        const e = ease(12, dt);
        q.x += (q.tx - q.x) * e;
        q.y += (q.ty - q.y) * e;
        q.s += (q.ts - q.s) * e;
        q.r += Math.atan2(Math.sin(q.tr - q.r), Math.cos(q.tr - q.r)) * e;
        q.up += ((q.face ? 1 : 0) - q.up) * ease(10, dt);
      }
      if (ended) return;
      if (wait > 0) {
        wait -= dt;
        return;
      }
      const i = h.input, b = i.pressed ? btn.at(i.x, i.y) : "";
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
      const q = hands[turn], stuck = !q.some(fits);
      if (!human()) {
        if ((pace += dt) < 0.6) return;
        pace = 0;
        if (!stuck) {
          const m = best(turn)!;
          play(m.q, m.left);
        } else if (stock.length) {
          tell(`${who(turn)} draws`);
          draw();
        } else {
          tell(`${who(turn)} passes`);
          lacks[turn].add(L()).add(Rr());
          pass();
        }
        return;
      }
      if (stuck && !stock.length) {
        h.toast("Nothing fits, so you pass");
        lacks[turn].add(L()).add(Rr());
        pass();
        return;
      }
      if (b === "draw" || (stuck && i.hit("Space"))) return draw();
      if (b === "hint" || i.hit("KeyH")) {
        glow = best(turn)?.q ?? null;
        glowT = 2;
        return;
      }
      if (!i.pressed) return;
      if (sel && line.length) {
        const e = ends.filter((x) => Math.hypot(x.x - i.x, x.y - i.y) < Math.max(34, x.s * 1.1)).sort((x, y) => Math.hypot(x.x - i.x, x.y - i.y) - Math.hypot(y.x - i.x, y.y - i.y))[0];
        if (e) return play(sel, e.left);
      }
      const c = q.find((x) => Math.abs(i.x - x.tx) < x.ts * 0.54 && Math.abs(i.y - x.ty) < x.ts * 1.08);
      if (!c) {
        sel = null;
        return;
      }
      if (!fits(c)) {
        c.y -= 10;
        h.sound.tone(150, 0.1, { type: "square", vol: 0.05 });
        h.toast(stuck ? "Draw a tile" : `You need a ${L()}${L() === Rr() ? "" : ` or a ${Rr()}`}`);
        return;
      }
      const l = line.length && [c.a, c.b].includes(L()), r = !line.length || [c.a, c.b].includes(Rr());
      if (l && r && L() !== Rr()) {
        sel = sel === c ? null : c;
        h.sound.pop(4);
      } else play(c, !r);
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      felt(g, cv.w, cv.h, (SETS[h.skin] ?? SETS.classic)[2]);
      const mine = human() && wait <= 0 && !cover && !panel, hand = new Set(hands[me()]);
      stock.forEach((q) => paint(g, q));
      if (!line.length && !h.clean) {
        rr(g, ends[0].x - ends[0].s, ends[0].y - ends[0].s / 2, ends[0].s * 2, ends[0].s, ends[0].s * 0.17);
        g.strokeStyle = "rgba(255,255,255,.3)";
        g.lineWidth = 2.5;
        g.setLineDash([8, 7]);
        g.stroke();
        g.setLineDash([]);
      }
      line.forEach((q) => paint(g, q));
      if (sel) ends.forEach((e) => {
        const r = e.s * 0.42 * (1 + Math.sin(t * 7) * 0.12);
        disc(g, e.x, e.y, r + 4, "rgba(20,10,20,.4)");
        disc(g, e.x, e.y, r, "#ffd23f");
        label(g, String(e.left ? L() : Rr()), e.x, e.y + 1, r * 1.2, "#3a2408", "");
      });
      [...hands[other(me())], ...hands[me()]].forEach((q) => paint(g, q, mine && hand.has(q) && (q === sel || q === glow), mine && hand.has(q) && !fits(q)));
      bits.draw(g);
      btn.clear();
      if (h.clean || h.phase === "ready") return;
      const sub = (k: Who) => `${score[k]} points · ${hands[k].length} left`;
      duel(cv, { name: who(0), sub: sub(0), color: h.duo ? COL[0] : "#2f8bff", on: turn === 0 && !panel }, { name: who(1), sub: sub(1), color: h.duo ? COL[1] : "#c86bff", on: turn === 1 && !panel }, 54);
      if (h.phase !== "play") return;
      if (panel && wait <= 0) return sheet(T, panel);
      if (sayT > 0 && !human()) label(g, say, cv.w / 2, 112 + (tall() ? 58 : 70), 17, "#ffe9a8");
      const ms = hands[me()][0]?.ts ?? 50, y = cv.h - ms * 2.2 - 52;
      if (cover) {
        rr(g, cv.w / 2 - 150, cv.h - ms * 1.9, 300, 62, 18);
        g.fillStyle = COL[turn];
        g.fill();
        label(g, `${NAME[turn]}, tap to see your tiles`, cv.w / 2, cv.h - ms * 1.9 + 32, 18, "#fff", "");
        return;
      }
      if (!mine) return;
      if (!hands[turn].some(fits) && stock.length) btn.add(cv, "draw", `Draw a tile (${stock.length})`, cv.w / 2 - 95, y, 190, 44, "#e8452f");
      else {
        btn.add(cv, "hint", "Hint", 10, cv.h - (tall() ? ms * (hands[turn].length > 7 ? 4.4 : 2.3) + 46 : 54), 70, 38, "#2f8bff");
        if (sel) label(g, "Which end?", cv.w / 2, y + 20, 18, "#ffe9a8");
      }
    },
    poster() {
      deal();
      const mk = (a: number, b: number, x: number, y: number, r: number, s: number): Tile => ({ a, b, x, y, r, s, tx: x, ty: y, tr: r, ts: s, up: 1, face: true }), s = Math.min(cv.w, cv.h) * 0.27, cx = cv.w / 2, cy = cv.h / 2;
      cv.begin(0);
      felt(cv.g, cv.w, cv.h, (SETS[h.skin] ?? SETS.classic)[2]);
      [mk(3, 5, cx - s * 1.55, cy - s * 0.95, 0, s), mk(5, 5, cx, cy - s * 0.95, Math.PI / 2, s), mk(5, 6, cx + s * 1.55, cy - s * 0.95, 0, s), mk(6, 4, cx + s * 1.25, cy + s * 0.75, 0.35 + Math.PI / 2, s * 1.15), mk(6, 6, cx - s * 0.1, cy + s * 0.85, -0.12 + Math.PI / 2, s * 1.15), mk(2, 1, cx - s * 1.45, cy + s * 0.78, -0.5 + Math.PI / 2, s * 1.15)].forEach((q) => paint(cv.g, q));
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      if (hands[0].length) aim();
    },
    destroy: () => cv.destroy(),
  };
}
