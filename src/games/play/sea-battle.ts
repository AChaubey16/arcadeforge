import { Bits, Canvas2, disc, label, rr, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { duel } from "../kit/tabletop";
import { COL, NAME, other, type Who } from "../kit/duo";
import { TAU, clamp, ease, pick, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 100, root: 36, mood: "minor", chords: [0, 5, 6, 4], lead: [0, -1, -1, 2, -1, 3, -1, -1, 4, -1, 3, -1, 2, -1, -1, -1] };

const N = 10, FLEET = [5, 4, 3, 3, 2], KIND = ["Carrier", "Battleship", "Cruiser", "Submarine", "Patrol boat"];
const FOES = [{ name: "Cadet Button", s: 0, c: "#ffb01f" }, { name: "Bosun Pickles", s: 1, c: "#ff8ad1" }, { name: "Mate Plaid", s: 1, c: "#8fd14a" }, { name: "Captain Jo", s: 2, c: "#ff9a3d" }, { name: "Commodore Hopper", s: 2, c: "#3ec6e0" }, { name: "Admiral Ida", s: 3, c: "#ffd23f" }];
const SEA: Record<string, [string, string, string]> = { classic: ["#1d7fc4", "#0d4a86", "#0a2748"], tropic: ["#1fb9b4", "#0d7f8c", "#0b3f52"], night: ["#2b3f8f", "#172458", "#0c1230"], sunset: ["#c65a72", "#7a3468", "#2c1638"] };
export interface Ship { k: number; n: number; x: number; y: number; v: boolean; hit: number }
/** shot: 0 unknown, 1 miss, 2 hit, 3 sunk. */
export interface Side { ships: Ship[]; shot: number[] }
export const cells = (s: Ship) => Array.from({ length: s.n }, (_, i) => (s.v ? (s.y + i) * N + s.x : s.y * N + s.x + i));
const fits = (ships: Ship[], s: Ship) => s.x >= 0 && s.y >= 0 && s.x + (s.v ? 1 : s.n) <= N && s.y + (s.v ? s.n : 1) <= N && !ships.some((o) => o !== s && cells(o).some((c) => cells(s).includes(c)));
export function fleet(): Ship[] {
  const out: Ship[] = [];
  FLEET.forEach((n, k) => {
    for (;;) {
      const s = { k, n, x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N), v: Math.random() < 0.5, hit: 0 };
      if (fits(out, s)) {
        out.push(s);
        return;
      }
    }
  });
  return out;
}
export function fire(d: Side, c: number): { hit: boolean; sunk: Ship | null } {
  const s = d.ships.find((q) => cells(q).includes(c));
  d.shot[c] = s ? 2 : 1;
  if (!s) return { hit: false, sunk: null };
  if (++s.hit < s.n) return { hit: true, sunk: null };
  cells(s).forEach((q) => (d.shot[q] = 3));
  return { hit: true, sunk: s };
}
/** skill 0 guesses, 1 follows up hits, 2 also leaves gaps, 3 weighs every way the fleet can lie. */
export function aim(d: Side, skill: number): number {
  const open = d.shot.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0), left = d.ships.filter((s) => s.hit < s.n).map((s) => s.n), wounds = d.shot.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
  if (skill === 0 && (!wounds.length || Math.random() < 0.5)) return pick(open);
  const heat = Array(N * N).fill(0);
  for (const n of left) for (const v of [false, true]) for (let y = 0; y < (v ? N - n + 1 : N); y++) for (let x = 0; x < (v ? N : N - n + 1); x++) {
    const cs = cells({ k: 0, n, x, y, v, hit: 0 });
    if (cs.some((c) => d.shot[c] === 1 || d.shot[c] === 3)) continue;
    const on = cs.filter((c) => d.shot[c] === 2).length;
    if (wounds.length && !on) continue;
    cs.forEach((c) => (heat[c] += wounds.length ? on ** 3 * 10 : 1));
  }
  if (!wounds.length && skill === 1) return pick(open);
  if (!wounds.length && skill === 2) return pick(open.filter((i) => ((i % N) + Math.floor(i / N)) % 2 === 0).concat(open.length < 30 ? open : []));
  const top = Math.max(...open.map((i) => heat[i])), best = open.filter((i) => heat[i] === top);
  return pick(best);
}

interface Shot { x0: number; y0: number; x1: number; y1: number; t: number; c: number; on: Who }
export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons();
  let side: [Side, Side] = [{ ships: [], shot: [] }, { ships: [], shot: [] }], turn: Who = 0, mode: "place" | "play" | "cover" | "end" = "place", placing: Who = 0, drag: { s: Ship; dx: number; dy: number; x: number; y: number; vx: number; vy: number; moved: boolean; was: [number, number, boolean] } | null = null, shots: Shot[] = [], wait = 0, t = 0, fires: { x: number; y: number; on: Who; t: number }[] = [], own: Who = 0, hover = -1, fired = 0, note = "", noteT = 0, after: (() => void) | null = null, ended = false, sink: { s: Ship; on: Who; t: number }[] = [], poster = false;
  const tall = () => cv.h > cv.w * 1.05, foe = () => FOES[h.level - 1] ?? FOES[0];
  /** Where a fleet's map is drawn. big is the one being shot at. */
  function map(of: Who): { x: number; y: number; s: number } {
    const top = h.clean ? 10 : mode === "place" ? 64 : 112;
    if (mode === "place") {
      const s = Math.min((cv.w - 24) / N, (cv.h - top - 76) / N);
      return { x: cv.w / 2 - s * 5, y: top + (cv.h - top - 76 - s * N) / 2, s };
    }
    const mine = of === own, big = tall() ? Math.min((cv.w - 20) / N, (cv.h - top - 14) / 16.2) : Math.min((cv.h - top - 14) / N, (cv.w - 46) / 17.4), small = tall() ? big * 0.58 : big * 0.72;
    if (tall()) return mine ? { x: cv.w / 2 - small * 5, y: top + big * N + 20, s: small } : { x: cv.w / 2 - big * 5, y: top, s: big };
    const W = big * N + small * N + 24, x = (cv.w - W) / 2, y = top + (cv.h - top - 8 - big * N) / 2;
    return mine ? { x, y: y + big * N - small * N, s: small } : { x: x + small * N + 24, y, s: big };
  }
  const at = (of: Who, px: number, py: number) => {
    const m = map(of), x = Math.floor((px - m.x) / m.s), y = Math.floor((py - m.y) / m.s);
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  };
  const human = () => !h.auto && (h.duo || turn === 0);
  function ship(s: Ship, m: { x: number; y: number; s: number }, a = 1, col = "#8d9db5", px = m.x + s.x * m.s, py = m.y + s.y * m.s) {
    const g = cv.g, u = m.s, L = s.n * u;
    g.save();
    g.globalAlpha = a;
    g.translate(px, py);
    if (s.v) {
      g.translate(u, 0);
      g.rotate(Math.PI / 2);
    }
    const hull = (i: number) => {
      g.beginPath();
      g.moveTo(u * 0.1 + i, u * 0.24 + i);
      g.quadraticCurveTo(u * 0.06 + i, u * 0.5, u * 0.1 + i, u * 0.76 - i);
      g.lineTo(L - u * 0.62, u * 0.83 - i);
      g.quadraticCurveTo(L - u * 0.24, u * 0.78 - i, L - u * 0.05 - i, u * 0.5);
      g.quadraticCurveTo(L - u * 0.24, u * 0.22 + i, L - u * 0.62, u * 0.17 + i);
      g.closePath();
    };
    g.save();
    g.translate(0, s.v ? -u * 0.06 : u * 0.06);
    hull(0);
    g.fillStyle = "rgba(0,10,30,.35)";
    g.fill();
    g.restore();
    hull(0);
    g.fillStyle = shade(col, -0.35);
    g.fill();
    hull(u * 0.07);
    const gr = g.createLinearGradient(0, 0, 0, u);
    gr.addColorStop(0, shade(col, 0.28));
    gr.addColorStop(1, shade(col, -0.08));
    g.fillStyle = gr;
    g.fill();
    if (s.k === 0) {
      rr(g, u * 0.3, u * 0.3, L - u * 1.1, u * 0.4, u * 0.06);
      g.fillStyle = "#4a5468";
      g.fill();
      g.strokeStyle = "#ffe08a";
      g.lineWidth = u * 0.045;
      g.setLineDash([u * 0.22, u * 0.16]);
      g.beginPath();
      g.moveTo(u * 0.45, u * 0.5);
      g.lineTo(L - u, u * 0.5);
      g.stroke();
      g.setLineDash([]);
      rr(g, L * 0.55, u * 0.17, u * 0.62, u * 0.2, u * 0.05);
      g.fillStyle = shade(col, 0.5);
      g.fill();
    } else {
      const gun = (x: number, d: number) => {
        g.fillStyle = shade(col, -0.45);
        g.fillRect(d > 0 ? x : x - u * 0.44, u * 0.44, u * 0.44, u * 0.045);
        g.fillRect(d > 0 ? x : x - u * 0.44, u * 0.52, u * 0.44, u * 0.045);
        disc(g, x, u * 0.5, u * 0.16, shade(col, 0.1));
        disc(g, x, u * 0.5, u * 0.09, shade(col, 0.35));
      };
      rr(g, L * 0.38, u * 0.31, L * 0.24, u * 0.38, u * 0.09);
      g.fillStyle = shade(col, 0.5);
      g.fill();
      rr(g, L * 0.43, u * 0.38, L * 0.12, u * 0.24, u * 0.06);
      g.fillStyle = shade(col, 0.05);
      g.fill();
      if (s.n > 2) {
        gun(L * 0.74, 1);
        gun(L * 0.25, -1);
      } else gun(L * 0.7, 1);
      if (s.n > 3) gun(L * 0.16, -1);
    }
    g.restore();
  }
  function water(m: { x: number; y: number; s: number }, big: boolean) {
    const g = cv.g, [a, b] = SEA[h.skin] ?? SEA.classic, L = m.s * N, R = seeded(big ? 3 : 8);
    rr(g, m.x - 7, m.y - 7, L + 14, L + 14, 14);
    g.fillStyle = "rgba(255,255,255,.16)";
    g.fill();
    rr(g, m.x - 2, m.y - 2, L + 4, L + 4, 8);
    const gr = g.createLinearGradient(m.x, m.y, m.x + L, m.y + L);
    gr.addColorStop(0, shade(a, 0.12));
    gr.addColorStop(1, b);
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    g.lineWidth = Math.max(1.5, m.s * 0.05);
    g.lineCap = "round";
    for (let i = 0; i < 44; i++) {
      const x = m.x + ((R() * L + t * (5 + R() * 7)) % L), y = m.y + R() * L, w = m.s * (0.25 + R() * 0.4);
      g.strokeStyle = `rgba(255,255,255,${0.07 + 0.09 * Math.abs(Math.sin(t * 0.9 + i))})`;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + w / 2, y - m.s * 0.12, x + w, y);
      g.stroke();
    }
    g.strokeStyle = "rgba(255,255,255,.17)";
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < N; i++) {
      g.moveTo(m.x + i * m.s, m.y);
      g.lineTo(m.x + i * m.s, m.y + L);
      g.moveTo(m.x, m.y + i * m.s);
      g.lineTo(m.x + L, m.y + i * m.s);
    }
    g.stroke();
    g.restore();
  }
  function marks(of: Who, m: { x: number; y: number; s: number }) {
    const g = cv.g, flying = new Set(shots.filter((q) => q.on === of).map((q) => q.c));
    side[of].shot.forEach((v, i) => {
      if (!v || flying.has(i)) return;
      const x = m.x + ((i % N) + 0.5) * m.s, y = m.y + (Math.floor(i / N) + 0.5) * m.s;
      if (v === 1) {
        g.globalAlpha = 0.9;
        disc(g, x, y, m.s * 0.14, "#ffffff");
        g.globalAlpha = 0.35;
        g.strokeStyle = "#ffffff";
        g.lineWidth = m.s * 0.06;
        g.beginPath();
        g.arc(x, y, m.s * (0.25 + 0.05 * Math.sin(t * 2 + i)), 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
      } else {
        rr(g, x - m.s * 0.44, y - m.s * 0.44, m.s * 0.88, m.s * 0.88, m.s * 0.14);
        g.fillStyle = v === 3 ? "rgba(30,12,20,.5)" : "rgba(255,70,50,.42)";
        g.fill();
        const f = 1 + Math.sin(t * 11 + i * 2) * 0.12;
        for (const [r, c, dy] of [[0.3, "#ff5a1f", 0], [0.21, "#ffb01f", 0.05], [0.11, "#fff3b0", 0.09]] as [number, string, number][]) {
          g.fillStyle = v === 3 ? shade(c, -0.25) : c;
          g.beginPath();
          g.moveTo(x, y - m.s * r * 1.35 * f);
          g.quadraticCurveTo(x + m.s * r * 1.1, y, x, y + m.s * (r + dy) * 0.9);
          g.quadraticCurveTo(x - m.s * r * 1.1, y, x, y - m.s * r * 1.35 * f);
          g.fill();
        }
      }
    });
  }
  function shoot(c: number) {
    const on = other(turn), b = map(on), s = side[turn].ships.filter((q) => q.hit < q.n), q = pick(s), m = map(turn);
    const from = q ? cells(q)[Math.floor(q.n / 2)] : 45;
    shots.push({ x0: m.x + ((from % N) + 0.5) * m.s, y0: m.y + (Math.floor(from / N) + 0.5) * m.s, x1: b.x + ((c % N) + 0.5) * b.s, y1: b.y + (Math.floor(c / N) + 0.5) * b.s, t: 0, c, on });
    wait = 9;
    if (turn === 0) fired++;
    h.sound.noise(0.2, { f: 900, vol: 0.35 });
    h.sound.tone(180, 0.15, { type: "triangle", vol: 0.3, to: 60 });
  }
  function land(q: Shot) {
    const r = fire(side[q.on], q.c), m = map(q.on), name = h.duo ? NAME[turn] : turn ? foe().name.split(" ").pop()! : "You";
    wait = 0.55;
    if (!r.hit) {
      bits.burst(q.x1, q.y1, ["#ffffff", "#bfeaff"], 12, m.s * 4, m.s * 0.1, { grav: 420, up: 120 });
      bits.ring(q.x1, q.y1, "#ffffff", m.s);
      h.sound.noise(0.22, { f: 1400, vol: 0.22 });
      turn = q.on;
      note = `${name}: splash`;
      if (h.duo) {
        wait = 0.9;
        after = () => (mode = "cover");
      } else wait = turn ? 0.85 : 0.5;
    } else {
      cv.shake = 7;
      fires.push({ x: q.x1, y: q.y1, on: q.on, t: 0 });
      bits.burst(q.x1, q.y1, ["#ff5a1f", "#ffb01f", "#fff3b0", "#3a3a44"], 20, m.s * 7, m.s * 0.16, { grav: 200 });
      bits.ring(q.x1, q.y1, "#ffd23f", m.s * 1.5);
      h.sound.thud(1);
      h.sound.noise(0.3, { f: 500, vol: 0.4 });
      note = `${name}: a hit! Go again`;
      if (r.sunk) {
        cv.shake = 14;
        note = `${name} sank the ${KIND[r.sunk.k].toLowerCase()}`;
        sink.push({ s: r.sunk, on: q.on, t: 0 });
        if (!h.auto) h.toast(`${KIND[r.sunk.k]} sunk!`, true);
        for (const c of cells(r.sunk)) bits.burst(m.x + ((c % N) + 0.5) * m.s, m.y + (Math.floor(c / N) + 0.5) * m.s, ["#ff5a1f", "#ffb01f", "#55607a"], 12, m.s * 6, m.s * 0.15);
        if (!h.duo && q.on === 1) h.coin(1);
        h.sound.winner();
        wait = 0.9;
      }
      if (side[q.on].ships.every((s) => s.hit >= s.n)) {
        mode = "end";
        wait = 1.5;
      }
    }
    noteT = 2.2;
  }
  const newPlace = (w: Who) => {
    placing = own = w;
    side[w].ships = fleet();
    mode = "place";
    drag = null;
  };
  return {
    reset() {
      side = [{ ships: fleet(), shot: Array(100).fill(0) }, { ships: fleet(), shot: Array(100).fill(0) }];
      turn = own = 0;
      shots = [];
      fires = [];
      sink = [];
      bits.list = [];
      wait = 0.6;
      fired = 0;
      note = "";
      after = null;
      ended = false;
      hover = -1;
      if (h.auto) mode = "play";
      else newPlace(0);
      if (!h.duo) h.stat(`Battle ${h.level} of ${FOES.length}`);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      noteT -= dt;
      sink.forEach((q) => (q.t += dt));
      if (ended) return;
      for (const q of [...shots]) if ((q.t += dt * 1.75) >= 1) {
        shots.splice(shots.indexOf(q), 1);
        land(q);
      }
      const i = h.input, b = i.pressed ? btn.at(i.x, i.y) : "";
      if (mode === "place") {
        const ms = map(placing), me = side[placing].ships;
        if (b === "mix") {
          side[placing].ships = fleet();
          h.sound.whoosh();
          return;
        }
        if (b === "go") {
          h.sound.winner();
          if (h.duo && placing === 0) {
            turn = 1;
            mode = "cover";
          } else {
            turn = own = 0;
            mode = h.duo ? "cover" : "play";
            wait = 0.6;
          }
          return;
        }
        if (i.pressed) {
          const c = at(placing, i.x, i.y), s = me.find((q) => cells(q).includes(c));
          if (s) drag = { s, dx: i.x - ms.x - s.x * ms.s, dy: i.y - ms.y - s.y * ms.s, x: 0, y: 0, vx: ms.x + s.x * ms.s, vy: ms.y + s.y * ms.s, moved: false, was: [s.x, s.y, s.v] };
        }
        if (drag) {
          const d = drag;
          if (Math.hypot(i.x - i.sx, i.y - i.sy) > 7) d.moved = true;
          d.x = i.x - d.dx;
          d.y = i.y - d.dy;
          d.vx += ((d.moved ? d.x : ms.x + d.s.x * ms.s) - d.vx) * ease(26, dt);
          d.vy += ((d.moved ? d.y : ms.y + d.s.y * ms.s) - d.vy) * ease(26, dt);
          if (!i.down) {
            if (d.moved) {
              d.s.x = clamp(Math.round((d.x - ms.x) / ms.s), 0, N - (d.s.v ? 1 : d.s.n));
              d.s.y = clamp(Math.round((d.y - ms.y) / ms.s), 0, N - (d.s.v ? d.s.n : 1));
            } else {
              d.s.v = !d.s.v;
              d.s.x = Math.min(d.s.x, N - (d.s.v ? 1 : d.s.n));
              d.s.y = Math.min(d.s.y, N - (d.s.v ? d.s.n : 1));
            }
            if (!fits(me, d.s)) {
              [d.s.x, d.s.y, d.s.v] = d.was;
              h.sound.tone(150, 0.1, { type: "square", vol: 0.06 });
              if (!d.moved) h.toast("No room to turn here");
            } else h.sound.pop(4);
            drag = null;
          }
        }
        return;
      }
      if (mode === "cover") {
        if (b === "ok") {
          own = turn;
          if (!side[turn].shot.some(Boolean) && !side[other(turn)].shot.some(Boolean) && placing === 0 && turn === 1) newPlace(1);
          else mode = "play";
          wait = 0.3;
          h.sound.pop(5);
        }
        return;
      }
      if (shots.length) return;
      if (wait > 0) {
        if ((wait -= dt) > 0) return;
        if (after) {
          after();
          after = null;
          return;
        }
        if (mode === "end") {
          ended = true;
          const w: Who = side[1].ships.every((s) => s.hit >= s.n) ? 0 : 1, left = side[w].ships.filter((s) => s.hit < s.n).length;
          if (h.duo) return h.duel(w, `${left} ship${left === 1 ? "" : "s"} still afloat`);
          if (w === 0) {
            h.coin(left);
            h.win(left >= 4 ? 3 : left >= 2 ? 2 : 1, "Fleet sunk!");
          } else h.over(`${foe().name} wins`);
          return;
        }
      }
      if (!human()) return shoot(aim(side[other(turn)], h.auto ? 3 : foe().s));
      const c = at(other(turn), i.x, i.y);
      hover = c >= 0 && !side[other(turn)].shot[c] ? c : -1;
      if (!i.pressed || c < 0) return;
      if (side[other(turn)].shot[c]) h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
      else shoot(c);
    },
    draw(dt) {
      const g = cv.g, [a, , deep] = SEA[h.skin] ?? SEA.classic;
      cv.begin(dt);
      cv.sky([[0, shade(deep, 0.1)], [1, shade(deep, -0.35)]]);
      // A slow radar sweep behind the maps.
      g.save();
      g.translate(cv.w / 2, cv.h / 2);
      g.strokeStyle = `${a}44`;
      g.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        g.beginPath();
        g.arc(0, 0, i * 110, 0, TAU);
        g.stroke();
      }
      g.rotate(t * 0.5);
      const cg = g.createConicGradient(0, 0, 0);
      cg.addColorStop(0, `${a}00`);
      cg.addColorStop(0.86, `${a}00`);
      cg.addColorStop(1, `${a}55`);
      g.fillStyle = cg;
      g.beginPath();
      g.arc(0, 0, Math.hypot(cv.w, cv.h) / 2, 0, TAU);
      g.fill();
      g.restore();
      btn.clear();
      if (mode === "cover") {
        label(g, `${NAME[turn]}'s turn`, cv.w / 2, cv.h / 2 - 46, 40, COL[turn]);
        label(g, `Hand over the screen. ${NAME[other(turn)]}, look away!`, cv.w / 2, cv.h / 2 - 4, Math.min(18, cv.w / 24), "#ffffff", "");
        btn.add(cv, "ok", "I'm ready", cv.w / 2 - 90, cv.h / 2 + 26, 180, 52, COL[turn]);
        return;
      }
      if (mode === "place") {
        const m = map(placing);
        water(m, true);
        for (const s of side[placing].ships) {
          if (s === drag?.s) continue;
          ship(s, m);
        }
        if (drag) {
          const s = drag.s;
          if (drag.moved) {
            const q = { ...s, x: clamp(Math.round((drag.x - m.x) / m.s), 0, N - (s.v ? 1 : s.n)), y: clamp(Math.round((drag.y - m.y) / m.s), 0, N - (s.v ? s.n : 1)) }, ok = fits(side[placing].ships.filter((o) => o !== s), q);
            for (const c of cells(q)) {
              rr(g, m.x + (c % N) * m.s + 2, m.y + Math.floor(c / N) * m.s + 2, m.s - 4, m.s - 4, 6);
              g.fillStyle = ok ? "rgba(140,255,170,.45)" : "rgba(255,80,70,.5)";
              g.fill();
            }
          }
          ship(s, m, 0.95, "#a9b8cf", drag.vx, drag.vy);
        }
        if (!h.clean) {
          const y = cv.h - 62;
          btn.add(cv, "mix", "Shuffle", cv.w / 2 - 160, y, 120, 48);
          btn.add(cv, "go", h.duo ? "Ready" : "Start the battle", cv.w / 2 - 30, y, 190, 48, "#e8452f");
          label(g, `${h.duo ? `${NAME[placing]}: drag` : "Drag"} ships to move them, tap to turn`, cv.w / 2, m.y - 16, Math.min(16, cv.w / 24), "#ffffff", "rgba(10,20,50,.7)");
        }
        return;
      }
      const them = other(own);
      for (const who of [own, them] as Who[]) {
        const m = map(who);
        water(m, who !== own);
        for (const s of side[who].ships) {
          const q = sink.find((x) => x.s === s);
          if (who === own || s.hit >= s.n || mode === "end" || poster) ship(s, m, s.hit >= s.n ? Math.max(0.5, 1 - (q?.t ?? 1) * 0.5) : who === own ? 1 : 0.75, s.hit >= s.n ? "#5d5563" : "#8d9db5");
        }
        marks(who, m);
        if (who === them && hover >= 0 && human() && !shots.length && wait <= 0 && !h.input.touch) {
          const x = m.x + ((hover % N) + 0.5) * m.s, y = m.y + (Math.floor(hover / N) + 0.5) * m.s;
          g.strokeStyle = "#ffd23f";
          g.lineWidth = 2.5;
          g.beginPath();
          g.arc(x, y, m.s * 0.34, 0, TAU);
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            g.moveTo(x + ax * m.s * 0.2, y + ay * m.s * 0.2);
            g.lineTo(x + ax * m.s * 0.52, y + ay * m.s * 0.52);
          }
          g.stroke();
        }
        if (who === them && human() && !shots.length && wait <= 0) {
          rr(g, m.x - 6, m.y - 6, m.s * N + 12, m.s * N + 12, 13);
          g.strokeStyle = `rgba(255,210,63,${0.55 + Math.sin(t * 5) * 0.3})`;
          g.lineWidth = 3.5;
          g.stroke();
        }
      }
      // What is left of each fleet, as little silhouettes.
      if (!h.clean) {
        const m = map(own), b = map(them), u = tall() ? Math.min(13, (m.x - 16) / 5) : m.s * 0.42, x0 = tall() ? 8 : m.x, y0 = tall() ? m.y + 14 : b.y + 8;
        if (u > 5) {
          label(g, "Still out there", tall() ? 8 : x0, y0, tall() ? 11 : 14, "#ffffff", "", "left");
          side[them].ships.forEach((s, i) => {
            const q = { ...s, x: 0, y: 0, v: false };
            ship(q, { x: x0 + (tall() ? 0 : (i % 2) * u * 6), y: y0 + 12 + (tall() ? i : Math.floor(i / 2)) * u * (tall() ? 1.5 : 1.3), s: u }, s.hit >= s.n ? 0.3 : 1, s.hit >= s.n ? "#ff6a5a" : "#b9c6da");
          });
        }
      }
      for (const q of shots) {
        const e = q.t, x = q.x0 + (q.x1 - q.x0) * e, y = q.y0 + (q.y1 - q.y0) * e - Math.sin(e * Math.PI) * cv.h * 0.24, r = (5 + Math.sin(e * Math.PI) * 6) * 1;
        g.globalAlpha = 0.3;
        disc(g, x, q.y0 + (q.y1 - q.y0) * e, r * 0.8, "#001028");
        g.globalAlpha = 1;
        disc(g, x, y, r, "#1c2233");
        disc(g, x - r * 0.3, y - r * 0.3, r * 0.35, "#8a96ad");
        if (Math.random() < 0.7) bits.burst(x, y, "#c9d4e6", 1, 20, 4, { grav: -20, life: 0.5 });
      }
      bits.draw(g);
      if (h.clean || h.phase === "ready") return;
      const left = (w: Who) => `${side[w].ships.filter((s) => s.hit < s.n).length} ships afloat`;
      duel(cv, { name: h.duo ? NAME[0] : "You", sub: left(0), color: h.duo ? COL[0] : "#2f8bff", on: turn === 0 && mode !== "end" }, { name: h.duo ? NAME[1] : foe().name, sub: left(1), color: h.duo ? COL[1] : foe().c, on: turn === 1 && mode !== "end" }, 54);
      if (noteT > 0 && !tall()) label(g, note, map(own).x + map(own).s * 5, map(own).y - 14, 14, "#ffe9a8", "rgba(10,20,50,.8)");
    },
    poster() {
      mode = "play";
      own = 0;
      side[1] = { ships: [{ k: 0, n: 5, x: 3, y: 4, v: false, hit: 2 }, { k: 1, n: 4, x: 3, y: 5, v: true, hit: 0 }, { k: 2, n: 3, x: 5, y: 6, v: false, hit: 3 }], shot: Array(100).fill(0) };
      side[1].shot[44] = side[1].shot[45] = 2;
      [65, 66, 67].forEach((c) => (side[1].shot[c] = 3));
      [34, 57, 77, 36].forEach((c) => (side[1].shot[c] = 1));
      const w = cv.w, hh = cv.h;
      poster = true;
      shots = [];
      bits.list = [];
      const s = Math.max(w, hh) / 5.2, m = { x: w / 2 - s * 5.45, y: hh / 2 - s * 5.9, s };
      cv.begin(0);
      water(m, true);
      side[1].ships.forEach((q) => ship(q, m, 1, q.hit >= q.n ? "#5d5563" : "#9fb0c9"));
      marks(1, m);
      for (let i = 0; i < 3; i++) bits.burst(m.x + 4.5 * s, m.y + 4.4 * s, ["#ff5a1f", "#ffb01f", "#fff3b0"], 14, s * 3, s * 0.1);
      bits.update(0.12);
      bits.draw(cv.g);
      poster = false;
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
