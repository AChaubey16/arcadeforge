import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 88, root: 45, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 4, -1, 2, -1, 5, 4, -1, 2, -1, 0, 1, -1, 2, -1] };
export const LEVELS = 50;

const CAP = 4;
const LIQ = ["#ff4f5e", "#2f8bff", "#ffd21f", "#2fcf74", "#a04be0", "#ff8f2a", "#ff8ad1", "#17c3c9", "#8b5a3c", "#c8f03c", "#5a63f0", "#f4f1ea"];
const GLASS: Record<string, [string, string]> = { cork: ["#c98a4a", "#8a5a2c"], ruby: ["#ff4f7b", "#a8204a"], jade: ["#2fd3a0", "#12805e"], gold: ["#ffd23f", "#c98a12"] };

type State = number[][];
const top = (b: number[]) => b[b.length - 1];
const run = (b: number[]) => {
  let n = 0;
  while (n < b.length && b[b.length - 1 - n] === top(b)) n++;
  return n;
};
const full = (b: number[]) => b.length === CAP && run(b) === CAP;
const can = (a: number[], b: number[]) => a.length > 0 && b.length < CAP && !full(a) && (!b.length || top(b) === top(a));
const solved = (s: State) => s.every((b) => !b.length || full(b));
function pour(s: State, i: number, j: number) {
  const n = Math.min(run(s[i]), CAP - s[j].length), o = s.map((b) => b.slice());
  for (let k = 0; k < n; k++) o[j].push(o[i].pop()!);
  return o;
}
/** Depth-first search with memory. Returns the moves, or null when it runs out of patience. */
export function solve(start: State, budget = 60000): [number, number][] | null {
  const seen = new Set<string>(), path: [number, number][] = [];
  let left = budget;
  const go = (s: State): boolean => {
    if (solved(s)) return true;
    const key = s.map((b) => b.join(",")).sort().join("|");
    if (seen.has(key) || left-- < 0) return false;
    seen.add(key);
    const moves: [number, number, number][] = [];
    const spare = s.findIndex((b) => !b.length);
    for (let i = 0; i < s.length; i++) for (let j = 0; j < s.length; j++) {
      if (i === j || !can(s[i], s[j])) continue;
      const r = run(s[i]);
      if (!s[j].length) {
        if (r === s[i].length || j !== spare) continue;
        moves.push([i, j, 5 - r]);
      } else moves.push([i, j, (r === s[i].length ? -6 : 0) + (r <= CAP - s[j].length ? -2 : 3) - run(s[j])]);
    }
    moves.sort((a, b) => a[2] - b[2]);
    for (const [i, j] of moves) {
      path.push([i, j]);
      if (go(pour(s, i, j))) return true;
      path.pop();
    }
    return false;
  };
  return go(start) ? path : null;
}
export interface Deal { bottles: State; hidden: boolean; best: number }
/** The same puzzle for everyone on a given level, always checked to be solvable. */
export function deal(level: number): Deal {
  const colors = Math.min(LIQ.length, level < 3 ? level + 1 : 3 + Math.floor((level - 1) / 3.4)), empty = level === 1 ? 1 : 2, hidden = level >= 9 && level % 4 === 1;
  for (let k = 0; ; k++) {
    const r = seeded(level * 101 + k * 7 + 3), pool: number[] = [];
    for (let c = 0; c < colors; c++) for (let i = 0; i < CAP; i++) pool.push(c);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const bottles: State = Array.from({ length: colors }, (_, i) => pool.slice(i * CAP, i * CAP + CAP));
    for (let i = 0; i < empty; i++) bottles.push([]);
    if (bottles.some((b) => b.length && full(b))) continue;
    const s = solve(bottles, 20000);
    if (s) return { bottles, hidden, best: s.length };
  }
}

/** Lowest point set so that a share of a tilted bottle lies under it. */
function area(poly: [number, number][], y: number) {
  // Polygon clipped to everything below the line (screen y grows downwards).
  const o: [number, number][] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ia = a[1] >= y, ib = b[1] >= y;
    if (ia) o.push(a);
    if (ia !== ib) {
      const t = (y - a[1]) / (b[1] - a[1]);
      o.push([a[0] + (b[0] - a[0]) * t, y]);
    }
  }
  let s = 0;
  for (let i = 0; i < o.length; i++) {
    const a = o[i], b = o[(i + 1) % o.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(s) / 2;
}

interface Pour { i: number; j: number; n: number; c: number; t: number; side: number; k: number; done: boolean }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits();
  let B: State = [], seen: number[] = [], deal0: Deal = { bottles: [], hidden: false, best: 1 }, sel = -1, hover = -1, key = 0, keys = false, lift: number[] = [], shake: number[] = [], doneT: number[] = [], pours: Pour[] = [], undo: { b: State; seen: number[] }[] = [], moves = 0, t = 0, over = false, winT = 0, extra = false, plan: [number, number][] = [], wait = 0, streak = 0, big = "", bigT = 0, stuck = false;
  let at: { x: number; y: number }[] = [], bw = 60, bh = 200, btn: { x: number; y: number; r: number; k: "undo" | "extra" | "again" }[] = [];
  const live = () => h.phase === "play";
  /* room painted once per size */
  let room: HTMLCanvasElement | null = null;
  const bubbles = Array.from({ length: 26 }, () => ({ b: Math.random(), x: Math.random(), p: Math.random(), s: rand(0.25, 0.6) }));

  function layout() {
    const W = cv.w, H = cv.h, n = B.length || 5, topM = h.clean ? 76 : 118, botM = h.clean ? 56 : 104, tall = W < H && !h.clean;
    let rows = 1;
    // Pick the row count that leaves the biggest bottles.
    let best = 0;
    for (let r = 1; r <= 4; r++) {
      const per = Math.ceil(n / r), hh = Math.min((H - topM - botM) / r - (tall ? 40 : 34), 270), w = Math.min(hh / 3.25, (W - 40) / (per * 1.42), h.clean ? 110 : 84);
      if (w > best) {
        best = w;
        rows = r;
      }
    }
    bw = best;
    bh = bw * 3.25;
    const per = Math.ceil(n / rows), gapY = Math.min(bh + 58, (H - topM - botM) / rows), y0 = topM + (H - topM - botM - gapY * rows) / 2 + gapY - 14;
    at = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / per), c = i % per, m = Math.min(per, n - r * per), sp = Math.min(bw * 1.75, (W - 40) / Math.max(1, m));
      at.push({ x: W / 2 + (c - (m - 1) / 2) * sp, y: y0 + r * gapY });
    }
    const rb = 27;
    btn = [{ x: W / 2 - 76, y: H - 48, r: rb, k: "undo" }, { x: W / 2, y: H - 48, r: rb, k: "extra" }, { x: W / 2 + 76, y: H - 48, r: rb, k: "again" }];
    paint();
  }
  function paint() {
    const W = cv.w, H = cv.h, c = document.createElement("canvas"), g = c.getContext("2d")!, d = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * d;
    c.height = H * d;
    g.scale(d, d);
    const q = g.createLinearGradient(0, 0, 0, H);
    q.addColorStop(0, "#3a2466");
    q.addColorStop(1, "#6b3a7d");
    g.fillStyle = q;
    g.fillRect(0, 0, W, H);
    // Stone wall.
    const r = seeded(9), sz = 64;
    for (let y = -1; y < H / (sz * 0.55); y++) for (let x = -1; x < W / sz + 1; x++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,255,255,.028)" : "rgba(0,0,0,.05)";
      rr(g, x * sz + (y % 2) * sz * 0.5 + 2, y * sz * 0.55 + 2, sz - 4, sz * 0.55 - 4, 7);
      g.fill();
    }
    // Round window with a moon.
    const wx = W * 0.5, wy = H * 0.3, wr = Math.min(W, H) * 0.33;
    const halo = g.createRadialGradient(wx, wy, wr * 0.4, wx, wy, wr * 2.3);
    halo.addColorStop(0, "rgba(150,170,255,.34)");
    halo.addColorStop(1, "rgba(150,170,255,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    disc(g, wx, wy, wr + 13, "#2a1746");
    const sky = g.createLinearGradient(0, wy - wr, 0, wy + wr);
    sky.addColorStop(0, "#1d2a78");
    sky.addColorStop(1, "#7a68d8");
    g.save();
    g.beginPath();
    g.arc(wx, wy, wr, 0, TAU);
    g.clip();
    g.fillStyle = sky;
    g.fillRect(wx - wr, wy - wr, wr * 2, wr * 2);
    for (let i = 0; i < 50; i++) {
      g.globalAlpha = 0.3 + r() * 0.7;
      disc(g, wx + (r() * 2 - 1) * wr, wy + (r() * 2 - 1) * wr, r() * 1.6 + 0.4, "#ffffff");
    }
    g.globalAlpha = 1;
    disc(g, wx + wr * 0.42, wy - wr * 0.38, wr * 0.24, "#fff3c4");
    disc(g, wx + wr * 0.35, wy - wr * 0.42, wr * 0.05, "#f0dc9a");
    disc(g, wx + wr * 0.48, wy - wr * 0.3, wr * 0.035, "#f0dc9a");
    g.fillStyle = "#2b2260";
    g.beginPath();
    g.moveTo(wx - wr, wy + wr);
    for (let i = 0; i <= 12; i++) g.lineTo(wx - wr + (i / 12) * wr * 2, wy + wr * (0.55 + Math.sin(i * 1.7) * 0.13));
    g.lineTo(wx + wr, wy + wr);
    g.fill();
    for (const [a, b, s] of [[-0.45, 0.32, 1], [-0.2, 0.2, 1.4], [0.02, 0.36, 0.9]]) {
      const x = wx + a * wr, y = wy + b * wr, u = wr * 0.11 * s;
      g.fillRect(x - u / 2, y, u, wr);
      g.beginPath();
      g.moveTo(x - u * 0.8, y);
      g.lineTo(x, y - u * 1.7);
      g.lineTo(x + u * 0.8, y);
      g.fill();
      g.fillStyle = "#ffd98a";
      g.fillRect(x - u * 0.14, y + u * 0.6, u * 0.28, u * 0.5);
      g.fillStyle = "#2b2260";
    }
    g.restore();
    g.strokeStyle = "#2a1746";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(wx, wy - wr);
    g.lineTo(wx, wy + wr);
    g.moveTo(wx - wr, wy);
    g.lineTo(wx + wr, wy);
    g.stroke();
    // Shelves under every row.
    for (const y of [...new Set(at.map((p) => p.y))]) {
      const xs = at.filter((p) => p.y === y).map((p) => p.x), a = Math.max(8, Math.min(...xs) - bw * 1.15), b = Math.min(W - 8, Math.max(...xs) + bw * 1.15);
      g.fillStyle = "rgba(20,8,40,.35)";
      rr(g, a + 6, y + 14, b - a - 12, 22, 8);
      g.fill();
      for (const x of [a + 26, b - 26]) {
        g.fillStyle = "#4a2a1f";
        g.beginPath();
        g.moveTo(x - 6, y + 14);
        g.lineTo(x + 6, y + 14);
        g.lineTo(x + 6, y + 40);
        g.quadraticCurveTo(x - 4, y + 34, x - 6, y + 14);
        g.fill();
      }
      g.fillStyle = "#6d3f26";
      rr(g, a, y + 2, b - a, 17, 6);
      g.fill();
      g.fillStyle = "#a8683c";
      rr(g, a, y, b - a, 10, 5);
      g.fill();
      g.strokeStyle = "rgba(70,34,16,.28)";
      g.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(a + 10, y + 2.5 + i * 2.4);
        g.bezierCurveTo(lerp(a, b, 0.3), y + 1 + i * 2.8, lerp(a, b, 0.6), y + 5 + i * 1.6, b - 10, y + 2.5 + i * 2.2);
        g.stroke();
      }
    }
    // Candles at the edges.
    if (W > 620) for (const x of [W * 0.05, W * 0.95]) {
      const y = H * 0.93, l = g.createRadialGradient(x, y - 74, 4, x, y - 74, 190);
      l.addColorStop(0, "rgba(255,190,90,.5)");
      l.addColorStop(1, "rgba(255,170,80,0)");
      g.fillStyle = l;
      g.fillRect(x - 190, y - 264, 380, 380);
      g.fillStyle = "#fff0d2";
      rr(g, x - 13, y - 52, 26, 60, 6);
      g.fill();
      g.fillStyle = "#e9cfa0";
      rr(g, x + 3, y - 52, 10, 60, 5);
      g.fill();
      disc(g, x, y - 64, 7, "#ffb02e");
      g.fillStyle = "#ffb02e";
      g.beginPath();
      g.moveTo(x - 7, y - 65);
      g.quadraticCurveTo(x - 4, y - 78, x, y - 86);
      g.quadraticCurveTo(x + 5, y - 78, x + 7, y - 65);
      g.fill();
      disc(g, x, y - 63, 3.6, "#fff6c2");
    }
    room = c;
  }

  function reset() {
    deal0 = deal(h.level);
    B = deal0.bottles.map((b) => b.slice());
    seen = B.map((b) => (deal0.hidden ? Math.max(0, b.length - run(b)) : 0));
    lift = B.map(() => 0);
    shake = B.map(() => 0);
    doneT = B.map(() => 0);
    sel = hover = -1;
    key = 0;
    keys = false;
    pours = [];
    undo = [];
    moves = streak = 0;
    over = stuck = extra = false;
    winT = 0;
    bits.list = [];
    plan = h.auto ? (solve(B, 60000) ?? []) : [];
    wait = 0.6;
    layout();
    if (deal0.hidden && h.phase === "play") {
      big = "Mystery bottles!";
      bigT = 1.8;
    }
  }
  const busy = (i: number) => pours.some((p) => p.i === i || p.j === i);
  function tap(i: number) {
    if (busy(i) && pours.some((p) => p.i === i)) return;
    if (sel < 0) {
      if (!B[i].length || full(B[i])) {
        shake[i] = 0.3;
        return;
      }
      sel = i;
      if (live()) h.sound.click();
      return;
    }
    if (sel === i) {
      sel = -1;
      return;
    }
    if (can(B[sel], B[i])) start(sel, i);
    else {
      shake[i] = 0.35;
      if (live()) h.sound.tone(190, 0.14, { type: "square", vol: 0.06, to: 140 });
      sel = B[i].length && !full(B[i]) ? i : -1;
    }
  }
  function start(i: number, j: number) {
    undo.push({ b: B.map((b) => b.slice()), seen: seen.slice() });
    const n = Math.min(run(B[i]), CAP - B[j].length), c = top(B[i]);
    pours.push({ i, j, n, c, t: 0, side: at[j].x > at[i].x || (at[j].x === at[i].x && at[j].x >= cv.w / 2) ? 1 : -1, k: 0, done: false });
    // The rules move on at once; the drawing catches up.
    B = pour(B, i, j);
    sel = -1;
    moves++;
  }
  function act(k: "undo" | "extra" | "again") {
    if (pours.length || over || winT) return;
    if (k === "undo" && undo.length) {
      const u = undo.pop()!;
      B = u.b;
      seen = u.seen;
      doneT = B.map((b, i) => (full(b) ? doneT[i] || 1 : 0));
      sel = -1;
      stuck = false;
      h.sound.whoosh();
    } else if (k === "extra" && !extra) {
      extra = true;
      stuck = false;
      B.push([]);
      seen.push(0);
      lift.push(0);
      shake.push(0);
      doneT.push(0);
      undo = undo.map((u) => ({ b: [...u.b, []], seen: [...u.seen, 0] }));
      layout();
      bits.burst(at[B.length - 1].x, at[B.length - 1].y - bh / 2, ["#ffd23f", "#ffffff", "#a98bff"], 22, 190, 7, { grav: 260 });
      h.sound.coin(6);
    } else if (k === "again" && moves) {
      h.sound.whoosh();
      const keep = extra;
      reset();
      extra = false;
      if (keep) act("extra");
    }
  }
  /** Bottle outline in its own space: origin at the foot, y up is negative. */
  function shape(g: Ctx, w: number, hh: number) {
    const n = w * 0.33, s = hh * 0.8, r = w * 0.32;
    g.beginPath();
    g.moveTo(-n, -hh);
    g.lineTo(-n, -hh * 0.9);
    g.quadraticCurveTo(-n, -s - 2, -w / 2, -s + w * 0.12);
    g.lineTo(-w / 2, -r);
    g.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
    g.lineTo(w / 2 - r, 0);
    g.quadraticCurveTo(w / 2, 0, w / 2, -r);
    g.lineTo(w / 2, -s + w * 0.12);
    g.quadraticCurveTo(n, -s - 2, n, -hh * 0.9);
    g.lineTo(n, -hh);
    g.closePath();
  }
  const LEVEL = 0.175;
  function bottle(g: Ctx, i: number, x: number, y: number, a: number, liquid: { c: number; v: number; hide: boolean }[]) {
    const w = bw, hh = bh, ca = Math.cos(a), sa = Math.sin(a);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    if (!a) {
      g.globalAlpha = 0.3;
      g.fillStyle = "#120626";
      g.beginPath();
      g.ellipse(0, 3, w * 0.55, 5, 0, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    }
    shape(g, w, hh);
    g.fillStyle = "rgba(205,220,255,.17)";
    g.fill();
    g.save();
    g.clip();
    g.rotate(-a);
    // Liquid stays level however far the bottle leans.
    const pts = ([[-w / 2, 0], [w / 2, 0], [w / 2, -hh], [-w / 2, -hh]] as [number, number][]).map(([u, v]): [number, number] => [u * ca - v * sa, u * sa + v * ca]), lo = Math.max(...pts.map((p) => p[1])), hi = Math.min(...pts.map((p) => p[1])), x0 = Math.min(...pts.map((p) => p[0])) - 4, x1 = Math.max(...pts.map((p) => p[0])) + 4;
    let sum = 0, y1 = lo + 2;
    for (let k = 0; k < liquid.length; k++) {
      const L = liquid[k];
      if (L.v <= 0.001) continue;
      sum += L.v * LEVEL * w * hh;
      let p = hi, q = lo;
      if (!a) p = q = -sum / w;
      else
        for (let s = 0; s < 13; s++) {
          const m = (p + q) / 2;
          if (area(pts, m) > sum) p = m;
          else q = m;
        }
      const y2 = (p + q) / 2, c = L.hide ? "#4b3a6e" : LIQ[L.c], next = liquid.slice(k + 1).find((o) => o.v > 0.001), wave = (u: number) => (next ? 0 : Math.sin(u * 0.13 + t * 4 + i) * Math.min(2.2, w * 0.03));
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x0, y1 + 1);
      for (let u = x0; u <= x1; u += 6) g.lineTo(u, y2 + wave(u));
      g.lineTo(x1, y2);
      g.lineTo(x1, y1 + 1);
      g.fill();
      g.fillStyle = shade(c, -0.13);
      g.fillRect(x0, y1 - Math.min(5, (y1 - y2) * 0.18), x1 - x0, Math.min(5, (y1 - y2) * 0.18) + 1);
      if (!next || next.c !== L.c || next.hide !== L.hide) {
        g.fillStyle = shade(c, 0.3);
        g.beginPath();
        g.moveTo(x0, y2 + 4);
        for (let u = x0; u <= x1; u += 6) g.lineTo(u, y2 + wave(u));
        g.lineTo(x1, y2 + 4);
        g.fill();
      }
      if (L.hide) label(g, "?", 0, (y1 + y2) / 2, Math.min(w * 0.4, (y1 - y2) * 0.85), "#b9a3ea", "");
      else if (!a) {
        for (const o of bubbles) {
          if (Math.floor(o.b * B.length) !== i) continue;
          const f = (o.p + t * o.s) % 1, by = lerp(y1, y2, f);
          g.globalAlpha = 0.5 * Math.sin(f * Math.PI);
          disc(g, (o.x - 0.5) * w * 0.7 + Math.sin(t * 3 + o.p * 9) * 2, by, 1.2 + o.s * 3, "#ffffff");
        }
        g.globalAlpha = 1;
      }
      y1 = y2;
    }
    g.restore();
    // Glass: rim light, streaks and outline.
    g.save();
    shape(g, w, hh);
    g.clip();
    g.fillStyle = "rgba(255,255,255,.36)";
    rr(g, -w * 0.38, -hh * 0.73, w * 0.11, hh * 0.52, w * 0.05);
    g.fill();
    rr(g, -w * 0.38, -hh * 0.17, w * 0.11, hh * 0.05, w * 0.05);
    g.fill();
    g.fillStyle = "rgba(20,8,50,.14)";
    g.fillRect(w * 0.3, -hh, w * 0.2, hh);
    g.restore();
    shape(g, w, hh);
    g.lineWidth = Math.max(2.4, w * 0.055);
    g.lineJoin = "round";
    g.strokeStyle = i === sel ? "#ffd23f" : "rgba(238,242,255,.9)";
    g.stroke();
    g.fillStyle = i === sel ? "#ffd23f" : "#eef2ff";
    rr(g, -w * 0.41, -hh - w * 0.07, w * 0.82, w * 0.15, w * 0.07);
    g.fill();
    const f = doneT[i];
    if (f > 0) {
      // Stopper pops in once a bottle is finished.
      const [c1, c2] = GLASS[h.skin] ?? GLASS.cork, e = Math.min(1, f * 3.2), dy = (1 - e) * (1 - e) * -60 + (e < 1 ? 0 : Math.sin(Math.min(1, (f - 0.31) * 4) * Math.PI) * -3);
      g.globalAlpha = e;
      g.fillStyle = c2;
      rr(g, -w * 0.25, -hh - w * 0.38 + dy, w * 0.5, w * 0.5, w * 0.09);
      g.fill();
      g.fillStyle = c1;
      rr(g, -w * 0.29, -hh - w * 0.46 + dy, w * 0.58, w * 0.31, w * 0.12);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.35)";
      rr(g, -w * 0.21, -hh - w * 0.41 + dy, w * 0.2, w * 0.07, w * 0.03);
      g.fill();
      g.globalAlpha = 1;
    }
    g.restore();
  }
  const place = (i: number) => ({ x: at[i].x + (shake[i] > 0 ? Math.sin(shake[i] * 60) * 5 : 0), y: at[i].y - lift[i] * bh * 0.12 });
  const layers = (i: number) => B[i].map((c, k) => ({ c, v: 1, hide: k < seen[i] }));

  return {
    reset,
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      bits.update(dt);
      for (let i = 0; i < B.length; i++) {
        lift[i] += ((i === sel ? 1 : i === hover && !keys ? 0.18 : keys && i === key ? 0.28 : 0) - lift[i]) * ease(16, dt);
        shake[i] = Math.max(0, shake[i] - dt);
        if (full(B[i]) && !busy(i)) {
          if (!doneT[i]) {
            streak++;
            const p = at[i];
            bits.burst(p.x, p.y - bh, [LIQ[top(B[i])], "#ffffff", "#ffd23f"], 26, 260, 7, { grav: 420, up: -120 });
            if (live()) {
              h.sound.coin(Math.min(8, streak + 1));
              h.sound.pop(2);
              h.coin(1);
            }
          }
          doneT[i] += dt;
        }
      }
      for (const p of pours) {
        p.t += dt;
        const total = 0.52 + p.n * 0.17;
        const was = p.k;
        p.k = clamp((p.t - 0.24) / (p.n * 0.17), 0, 1);
        if (p.k > 0 && p.k < 1 && Math.random() < 0.6) {
          const q = at[p.j], lvl = (B[p.j].length - p.n + p.n * p.k) * LEVEL * bh;
          bits.burst(q.x + rand(-3, 3), q.y - lvl - 4, [LIQ[p.c], shade(LIQ[p.c], 0.35)], 1, 60, 4, { grav: 380, up: -70, life: 0.35 });
        }
        if (was === 0 && p.k > 0 && live()) h.sound.noise(p.n * 0.17 + 0.05, { f: 500, to: 1300 + p.n * 220, type: "bandpass", q: 3, vol: 0.2 });
        if (p.t >= total) p.done = true;
      }
      if (pours.some((p) => p.done)) {
        for (const p of pours) if (p.done && deal0.hidden && B[p.i].length && seen[p.i] >= B[p.i].length) {
          // Uncover the next colour.
          seen[p.i] = B[p.i].length - run(B[p.i]);
          if (live()) h.sound.tone(700, 0.12, { type: "sine", vol: 0.1, to: 1100 });
          bits.burst(at[p.i].x, at[p.i].y - B[p.i].length * LEVEL * bh, ["#b9a3ea", "#ffffff"], 9, 120, 5, { grav: 100 });
        }
        pours = pours.filter((p) => !p.done);
      }
      if (over) return;
      if (winT > 0) {
        winT += dt;
        if (Math.random() < 0.25) bits.burst(rand(cv.w * 0.2, cv.w * 0.8), rand(cv.h * 0.2, cv.h * 0.5), LIQ, 12, 240, 8, { grav: 380, kind: "chip", life: 1.3 });
        if (winT > 1.3) {
          over = true;
          h.coin(5);
          h.win(moves <= deal0.best * 1.1 + 1 && !extra ? 3 : moves <= deal0.best * 1.6 + 2 ? 2 : 1, `${moves} pours`);
        }
      } else if (B.length && !pours.length && solved(B)) {
        winT = 0.001;
        if (live()) h.sound.winner();
      } else if (h.auto) {
        wait -= dt;
        if (wait <= 0 && !pours.length && plan.length) {
          if (sel < 0) {
            sel = plan[0][0];
            wait = 0.22;
          } else {
            const m = plan.shift()!;
            start(m[0], m[1]);
            wait = 0.12;
          }
        }
      } else {
        const i = h.input, pick2 = (px: number, py: number) => at.findIndex((p) => Math.abs(px - p.x) < bw * 0.72 && py < p.y + 24 && py > p.y - bh * 1.16);
        hover = i.touch ? -1 : pick2(i.x, i.y);
        if (i.pressed) {
          keys = false;
          const b = btn.find((q) => Math.hypot(i.x - q.x, i.y - q.y) < q.r + 9), k = pick2(i.x, i.y);
          if (b) act(b.k);
          else if (k >= 0) tap(k);
          else sel = -1;
        }
        const n = B.length, per = at.filter((p) => p.y === at[0].y).length;
        const mv = (i.hit("ArrowRight", "KeyD") ? 1 : 0) - (i.hit("ArrowLeft", "KeyA") ? 1 : 0) + ((i.hit("ArrowDown", "KeyS") ? 1 : 0) - (i.hit("ArrowUp", "KeyW") ? 1 : 0)) * per;
        if (mv) {
          keys = true;
          key = clamp(key + mv, 0, n - 1);
        }
        if (i.hit("Space", "Enter")) {
          keys = true;
          tap(key);
        }
        if (i.hit("KeyU", "KeyZ", "Backspace")) act("undo");
        if (i.hit("KeyE")) act("extra");
        if (i.hit("KeyR")) act("again");
        if (!pours.length && !stuck && !B.some((a, x) => B.some((c, y) => x !== y && can(a, c) && !(c.length === 0 && run(a) === a.length)))) {
          stuck = true;
          big = extra ? "No pours left. Undo?" : "Stuck? Add a bottle";
          bigT = 2.6;
        }
      }
      const fin = B.filter((b, i) => full(b) && !busy(i)).length;
      h.score(fin * 20 + (winT ? Math.max(0, 60 - Math.max(0, moves - deal0.best) * 4) : 0));
      h.stat(`${moves} pours`);
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      if (room) g.drawImage(room, 0, 0, cv.w, cv.h);
      const moving = new Set(pours.map((p) => p.i));
      B.forEach((_, i) => {
        if (moving.has(i)) return;
        const p = place(i), inn = pours.filter((q) => q.j === i), l = layers(i);
        // Colours still in the air have not landed yet.
        let k = l.length;
        for (const q of inn.slice().reverse()) for (let c = 0; c < q.n; c++) l[--k].v = clamp(q.k * q.n - (q.n - 1 - c), 0, 1);
        bottle(g, i, p.x, p.y, 0, l);
      });
      for (const p of pours) {
        const a0 = at[p.i], a1 = at[p.j], l: { c: number; v: number; hide: boolean }[] = layers(p.i), total = 0.52 + p.n * 0.17, inT = clamp(p.t / 0.24, 0, 1), outT = clamp((p.t - (total - 0.28)) / 0.28, 0, 1), s = (inT * inT * (3 - 2 * inT)) * (1 - outT * outT * (3 - 2 * outT));
        for (let c = 0; c < p.n; c++) l.push({ c: p.c, v: clamp(p.n - c - p.k * p.n, 0, 1), hide: false });
        const vol = l.reduce((q, x) => q + x.v, 0), ang = -p.side * -1 * lerp(0, lerp(1.52, 1.02, vol / CAP), s) * 1;
        // Keep the lip over the other bottle's mouth while it leans.
        const lipX = p.side * -1 * bw * 0.33, lx = lipX * Math.cos(ang) + bh * Math.sin(ang), ly = lipX * Math.sin(ang) - bh * Math.cos(ang), tx = a1.x - lx, ty = a1.y - bh * 1.1 - ly;
        const x = lerp(a0.x, tx, s), y = lerp(a0.y - bh * 0.12 * (1 - outT), ty, s);
        if (p.k > 0 && p.k < 1) {
          const y0 = a1.y - bh * 1.1, y2 = a1.y - (B[p.j].length - p.n + p.n * p.k) * LEVEL * bh, w = bw * 0.13 * Math.min(1, (1 - p.k) * 6);
          g.fillStyle = LIQ[p.c];
          g.beginPath();
          g.moveTo(a1.x - w * 0.8, y0);
          g.quadraticCurveTo(a1.x - w * 0.4, (y0 + y2) / 2, a1.x - w * 0.55, y2 + 3);
          g.lineTo(a1.x + w * 0.55, y2 + 3);
          g.quadraticCurveTo(a1.x + w * 0.4, (y0 + y2) / 2, a1.x + w * 0.8, y0);
          g.fill();
          g.fillStyle = shade(LIQ[p.c], 0.4);
          g.fillRect(a1.x - w * 0.3, y0, w * 0.22, y2 - y0);
        }
        bottle(g, p.i, x, y, ang, l);
      }
      bits.draw(g);
      if (h.phase === "ready" || h.clean) return;
      const W = cv.w, H = cv.h, fin = B.filter(full).length, all = deal0.bottles.filter((b) => b.length).length, pw = Math.min(300, W - 60);
      rr(g, W / 2 - pw / 2, 62, pw, 34, 12);
      g.fillStyle = "rgba(28,14,54,.82)";
      g.fill();
      label(g, `${fin}/${all}`, W / 2 - pw / 2 + 30, 80, 17, "#ffd23f", "");
      rr(g, W / 2 - pw / 2 + 58, 74, pw - 74, 10, 5);
      g.fillStyle = "rgba(255,255,255,.18)";
      g.fill();
      if (fin) {
        rr(g, W / 2 - pw / 2 + 58, 74, Math.max(10, ((pw - 74) * fin) / all), 10, 5);
        g.fillStyle = "#2fd3a0";
        g.fill();
      }
      if (live() && !h.auto) {
        for (const b of btn) {
          const on = b.k === "undo" ? undo.length > 0 : b.k === "extra" ? !extra : moves > 0, call = b.k === "extra" && stuck && on;
          g.globalAlpha = on ? 1 : 0.4;
          const r = b.r * (call ? 1 + Math.sin(t * 8) * 0.08 : 1);
          disc(g, b.x, b.y + 4, r, "rgba(20,8,40,.55)");
          disc(g, b.x, b.y, r, call ? "#ffd23f" : "#ffffff");
          g.strokeStyle = g.fillStyle = "#3a2466";
          g.lineWidth = 4;
          g.lineCap = g.lineJoin = "round";
          g.beginPath();
          if (b.k === "undo") {
            g.arc(b.x + 1, b.y + 2, 8, -Math.PI * 0.8, Math.PI * 0.55);
            g.stroke();
            g.beginPath();
            g.moveTo(b.x - 13, b.y - 1);
            g.lineTo(b.x - 4, b.y - 10);
            g.lineTo(b.x - 2, b.y + 1);
            g.fill();
          } else if (b.k === "extra") {
            g.moveTo(b.x - 9, b.y);
            g.lineTo(b.x + 9, b.y);
            g.moveTo(b.x, b.y - 9);
            g.lineTo(b.x, b.y + 9);
            g.stroke();
          } else {
            g.arc(b.x, b.y, 9, -0.3, Math.PI * 1.55);
            g.stroke();
            g.beginPath();
            g.moveTo(b.x + 1, b.y - 15);
            g.lineTo(b.x + 10, b.y - 8);
            g.lineTo(b.x, b.y - 2);
            g.fill();
          }
          g.globalAlpha = 1;
        }
        if (h.level === 1 && moves === 0) label(g, sel < 0 ? "Tap a bottle to pick it up" : "Now tap where to pour it", W / 2, H - 96, Math.min(22, W * 0.05));
      }
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, H * 0.24, Math.min(44, W * 0.075), "#ffd23f");
        g.globalAlpha = 1;
      }
    },
    poster() {
      const W = cv.w, H = cv.h;
      B = [[0, 0, 0, 0], [3, 2, 4, 1], [5, 1, 1], [2, 2, 2, 2], [4, 6, 3, 5]];
      deal0 = { bottles: B.map((b) => b.slice()), hidden: false, best: 1 };
      seen = B.map(() => 0);
      lift = B.map(() => 0);
      shake = B.map(() => 0);
      doneT = [1, 0, 0, 1, 0];
      t = 2;
      sel = -1;
      bw = Math.min(W * 0.125, H * 0.2);
      bh = bw * 3.25;
      const y = H * 0.93;
      at = [0, 1, 2, 3, 4].map((i) => ({ x: W * (0.12 + i * 0.19), y }));
      paint();
      B = [[0, 0, 0, 0], [3, 2, 4], [5, 1, 1, 1], [2, 2, 2, 2], [4, 6, 3, 5]];
      pours = [{ i: 1, j: 2, n: 1, c: 1, t: 0.33, side: 1, k: 0.5, done: false }];
      for (let i = 0; i < 14; i++) bits.burst(at[2].x + rand(-20, 20), at[2].y - bh * rand(0.55, 0.8), ["#2f8bff", "#8fc2ff", "#ffffff"], 1, 30, 7, { life: 3 });
      bits.update(0.05);
      this.draw(0);
      pours = [];
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      if (B.length) layout();
    },
    destroy() {
      cv.destroy();
    },
  };
}
