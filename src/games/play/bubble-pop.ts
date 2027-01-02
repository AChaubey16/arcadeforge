import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [4, -1, 2, 4, 5, -1, 4, -1, 2, -1, 0, 2, 1, -1, -1, -1] };
export const LEVELS = 30;

/** Bubbles in the bag for each level, set from how many a careful player needs. */
const SHOTS = [23, 22, 38, 32, 24, 30, 38, 22, 34, 44, 40, 44, 41, 40, 60, 46, 29, 32, 58, 72, 64, 44, 50, 64, 70, 34, 44, 78, 72, 94];
const COLS = 11, SHOW = 9;
const INK = ["#ff4f6d", "#3fa9ff", "#ffc928", "#3fd07a", "#b06bff", "#ff8f2e"];
const STONE = 8, BOMB = 9;
type Cell = number; // -1 empty, 0-5 colour, 8 stone, 9 bomb
interface Level {
  grid: Cell[][];
  colours: number;
}
const wide = (r: number) => (r % 2 ? COLS - 1 : COLS);
const beside = (r: number, c: number): [number, number][] => {
  const o = r % 2 ? 0 : -1;
  return [[r, c - 1], [r, c + 1], [r - 1, c + o], [r - 1, c + o + 1], [r + 1, c + o], [r + 1, c + o + 1]];
};

function layout(n: number): Level {
  const r = seeded(n * 131 + 7);
  const colours = n < 3 ? 3 : n < 9 ? 4 : n < 20 ? 5 : 6;
  const rows = Math.min(12, 5 + Math.floor(n / 3.4));
  const shape = n < 3 ? 0 : (n - 3) % 9 || (n > 20 ? 4 : 0);
  const ox = r() * 20, oy = r() * 20;
  const grid: Cell[][] = [];
  for (let y = 0; y < rows; y++) {
    const w = wide(y), row: Cell[] = [];
    for (let x = 0; x < w; x++) {
      const u = (x + (y % 2 ? 1 : 0.5)) / COLS - 0.5, v = y / (rows - 1), a = Math.abs(u);
      const on = [
        true,
        a < 0.52 - v * 0.42 || y < 2,
        Math.floor((x + (y % 2 ? 0.5 : 0)) / 2) % 2 === 0 || y % 4 === 0,
        a > 0.13 || y < 2 || y === rows - 1,
        (y + Math.floor(a * 9)) % 4 !== 3 || y < 1,
        Math.abs(Math.sin(y * 0.8) * 0.28 - u) < 0.26 || y < 1,
        (a - 0.24) ** 2 * 9 + (v - 0.3) ** 2 * 2.2 < 0.17 || (a < 0.5 - v * 0.55 && v > 0.25) || y < 1,
        (u * u * 4 + (v - 0.55) ** 2 * 3.2 > 0.2) || Math.hypot(u * 1.6, v - 0.55) < 0.14,
        x % 5 !== 2 || y < 2 || y % 5 === 4,
      ][shape];
      if (!on) {
        row.push(-1);
        continue;
      }
      // Soft blobs of colour, so there is always something to aim for.
      const k = Math.sin((x + ox) * 0.85 + Math.sin(y * 0.7 + oy) * 1.4) + Math.cos((y + oy) * 0.95 + Math.sin(x * 0.6 + ox));
      let c = Math.floor(((k + 2) / 4) * colours * 1.8 + (r() < 0.16 ? r() * colours : 0)) % colours;
      if (n > 6 && r() < 0.028) c = BOMB;
      else if (n > 11 && y > 0 && r() < 0.02 + n * 0.0013) c = STONE;
      row.push(c);
    }
    grid.push(row);
  }
  // Nothing may start in mid-air.
  const hold = held(grid);
  grid.forEach((row, y) => row.forEach((_, x) => {
    if (!hold.has(y * 32 + x)) row[x] = -1;
  }));
  return { grid, colours };
}
function held(grid: Cell[][]) {
  const seen = new Set<number>(), q: number[] = [];
  grid[0]?.forEach((v, x) => {
    if (v >= 0) {
      seen.add(x);
      q.push(x);
    }
  });
  while (q.length) {
    const k = q.pop()!;
    for (const [a, b] of beside(k >> 5, k & 31)) if ((grid[a]?.[b] ?? -1) >= 0 && !seen.has(a * 32 + b)) {
      seen.add(a * 32 + b);
      q.push(a * 32 + b);
    }
  }
  return seen;
}
function group(grid: Cell[][], r: number, c: number) {
  const v = grid[r][c], out = [r * 32 + c], seen = new Set(out);
  for (let i = 0; i < out.length; i++) for (const [a, b] of beside(out[i] >> 5, out[i] & 31)) {
    const k = a * 32 + b;
    if (!seen.has(k) && grid[a]?.[b] === v) {
      seen.add(k);
      out.push(k);
    }
  }
  return out;
}
function blastFrom(grid: Cell[][], start: number[], deep: number) {
  let ring = start;
  const all = new Set(start);
  for (let i = 0; i < deep; i++) {
    const next: number[] = [];
    for (const k of ring) for (const [a, b] of beside(k >> 5, k & 31)) if ((grid[a]?.[b] ?? -1) >= 0 && !all.has(a * 32 + b)) {
      all.add(a * 32 + b);
      next.push(a * 32 + b);
    }
    ring = next;
  }
  return all;
}

interface Fall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  v: number;
  wait: number;
  spin: number;
}

const LANDS: Theme[] = [PLACES.candy, PLACES.deep, PLACES.beach, PLACES.meadow, PLACES.night];
export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits();
  const place = new Scenery(PLACES.candy, 6);
  let grid: Cell[][] = [], colours = 3, bag = 0, start = 1, total = 1;
  let R = 20, X0 = 0, Y0 = 70, SX = 0, SY = 0, W = 1, H = 1, RH = 34, scroll = 0, scrollTo = 0;
  let cur = 0, nxt = 1, ang = 0, recoil = 0, swapT = 0, t = 0, fly: { x: number; y: number; vx: number; vy: number; v: number } | null = null;
  let falls: Fall[] = [], pops: { x: number; y: number; v: number; t: number }[] = [], wob: { r: number; c: number; dx: number; dy: number; t: number }[] = [], done = false, finT = 0, chain = 0, wait = 0, plan: { a: number; swap: boolean } | null = null, endT = 0, bombs = 0, left = 0, aiming = false, mouse = 0, tapSwap = false;

  /* sprites, redrawn when the size or skin changes */
  let art: HTMLCanvasElement[] = [], artKey = "";
  function sprite(v: number, px: number) {
    const o = document.createElement("canvas");
    o.width = o.height = px;
    const g = o.getContext("2d")!;
    g.scale(px / 100, px / 100);
    const c = v === STONE ? "#8b93a8" : v === BOMB ? "#33304a" : INK[v];
    const ballOf = (hi: number, lo: number) => {
      const gr = g.createRadialGradient(36, 30, 4, 50, 50, 49);
      gr.addColorStop(0, shade(c, hi));
      gr.addColorStop(0.5, c);
      gr.addColorStop(1, shade(c, lo));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(50, 50, 48, 0, TAU);
      g.fill();
    };
    const gloss = () => {
      g.fillStyle = "rgba(255,255,255,.62)";
      g.beginPath();
      g.ellipse(35, 25, 17, 9.5, -0.55, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.28)";
      g.beginPath();
      g.arc(50, 50, 42, 0.45, 1.5);
      g.arc(50, 46, 40, 1.45, 0.55, true);
      g.fill();
    };
    // One mark per colour, so the game never depends on hue alone.
    const mark = (fill: string, s = 1) => {
      g.save();
      g.translate(50, 52);
      g.scale(s, s);
      g.fillStyle = g.strokeStyle = fill;
      g.lineWidth = 7;
      g.lineCap = g.lineJoin = "round";
      g.beginPath();
      if (v === 0) {
        g.moveTo(0, 17);
        g.bezierCurveTo(-30, -4, -15, -24, 0, -9);
        g.bezierCurveTo(15, -24, 30, -4, 0, 17);
        g.fill();
      } else if (v === 1) {
        g.moveTo(0, -20);
        g.bezierCurveTo(22, 4, 14, 18, 0, 18);
        g.bezierCurveTo(-14, 18, -22, 4, 0, -20);
        g.fill();
      } else if (v === 2) {
        for (let i = 0; i < 10; i++) g.lineTo(Math.sin((i * TAU) / 10) * (i % 2 ? 9 : 20), -Math.cos((i * TAU) / 10) * (i % 2 ? 9 : 20));
        g.closePath();
        g.fill();
      } else if (v === 3) {
        for (const [a, b] of [[0, -9], [-9, 5], [9, 5]]) {
          g.moveTo(a + 9.5, b);
          g.arc(a, b, 9.5, 0, TAU);
        }
        g.rect(-2.5, 4, 5, 15);
        g.fill();
      } else if (v === 4) {
        for (const [a, b] of [[0, -20], [16, 0], [0, 20], [-16, 0]]) g.lineTo(a, b);
        g.closePath();
        g.fill();
      } else if (v === 5) {
        g.arc(0, 0, 9, 0, TAU);
        g.fill();
        for (let i = 0; i < 8; i++) {
          g.moveTo(Math.cos((i * TAU) / 8) * 15, Math.sin((i * TAU) / 8) * 15);
          g.lineTo(Math.cos((i * TAU) / 8) * 20, Math.sin((i * TAU) / 8) * 20);
        }
        g.stroke();
      }
      g.restore();
    };
    if (v === STONE) {
      ballOf(0.4, -0.35);
      g.strokeStyle = "rgba(40,44,70,.5)";
      g.lineWidth = 4;
      g.lineCap = "round";
      for (const p of [[[28, 40], [44, 50], [40, 66]], [[60, 22], [66, 38], [80, 44]], [[58, 82], [64, 66]]]) {
        g.beginPath();
        p.forEach(([a, b]) => g.lineTo(a, b));
        g.stroke();
      }
      return o;
    }
    if (v === BOMB) {
      ballOf(0.45, -0.4);
      g.strokeStyle = "#ffd23f";
      g.lineWidth = 6;
      g.beginPath();
      g.arc(50, 50, 30, 0, TAU);
      g.stroke();
      g.fillStyle = "#ff5a36";
      g.beginPath();
      for (let i = 0; i < 16; i++) g.lineTo(50 + Math.sin((i * TAU) / 16) * (i % 2 ? 11 : 22), 50 - Math.cos((i * TAU) / 16) * (i % 2 ? 11 : 22));
      g.fill();
      disc(g, 50, 50, 8, "#ffd23f");
      gloss();
      return o;
    }
    if (h.skin === "candy") {
      ballOf(0.25, -0.2);
      g.save();
      g.beginPath();
      g.arc(50, 50, 47, 0, TAU);
      g.clip();
      g.fillStyle = "rgba(255,255,255,.72)";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        g.beginPath();
        g.moveTo(50, 50);
        g.quadraticCurveTo(50 + Math.cos(a) * 30, 50 + Math.sin(a) * 30, 50 + Math.cos(a + 0.75) * 52, 50 + Math.sin(a + 0.75) * 52);
        g.lineTo(50 + Math.cos(a + 1.2) * 52, 50 + Math.sin(a + 1.2) * 52);
        g.quadraticCurveTo(50 + Math.cos(a + 0.5) * 26, 50 + Math.sin(a + 0.5) * 26, 50, 50);
        g.fill();
      }
      g.restore();
      disc(g, 50, 51, 25, c);
      mark("#ffffff", 0.82);
      gloss();
    } else if (h.skin === "planet") {
      ballOf(0.5, -0.5);
      g.save();
      g.beginPath();
      g.arc(50, 50, 47, 0, TAU);
      g.clip();
      g.fillStyle = shade(c, -0.18);
      if (v % 2) for (const y of [24, 46, 70]) {
        g.beginPath();
        g.ellipse(50, y, 60, 6.5, -0.2, 0, TAU);
        g.fill();
      } else for (const [a, b, d] of [[30, 62, 10], [68, 36, 12], [62, 76, 7], [24, 36, 6]]) disc(g, a, b, d, shade(c, -0.2));
      g.restore();
      mark("rgba(255,255,255,.92)", 0.8);
      g.strokeStyle = "rgba(255,255,255,.35)";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(50, 50, 45, 2.6, 5.2);
      g.stroke();
    } else if (h.skin === "paws") {
      ballOf(0.35, -0.22);
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.ellipse(50, 62, 18, 15, 0, 0, TAU);
      g.fill();
      for (const [a, b, q] of [[26, 46, -0.4], [41, 31, -0.12], [59, 31, 0.12], [74, 46, 0.4]]) {
        g.beginPath();
        g.ellipse(a, b, 7.5, 10.5, q, 0, TAU);
        g.fill();
      }
      g.translate(0, 11);
      mark(shade(c, -0.12), 0.5);
      g.translate(0, -11);
      gloss();
    } else {
      ballOf(0.55, -0.28);
      mark("rgba(255,255,255,.9)", 0.95);
      gloss();
    }
    return o;
  }
  function paintArt() {
    const px = Math.round(R * 2 * Math.min(2, window.devicePixelRatio || 1) * 1.1), key = `${px}${h.skin}`;
    if (key === artKey) return;
    artKey = key;
    art = Array.from({ length: 10 }, (_, v) => (v < 6 || v > 7 ? sprite(v, px) : document.createElement("canvas")));
  }
  const put = (g: Ctx, v: number, x: number, y: number, r = R * 0.97) => g.drawImage(art[v], x - r, y - r, r * 2, r * 2);

  function fit() {
    W = cv.w;
    H = cv.h;
    Y0 = 72;
    R = Math.min((W - 20) / (COLS * 2), (H - Y0 - 24) / (2 + (SHOW + 3.4) * 1.732));
    RH = R * 1.732;
    X0 = W / 2 - R * COLS;
    SX = W / 2;
    SY = H - R * 1.9 - 12;
    paintArt();
  }
  const cx = (r: number, c: number) => X0 + R + c * R * 2 + (r % 2 ? R : 0);
  const cy = (r: number) => Y0 + R + r * RH - scroll;
  const lowest = (g = grid) => {
    for (let r = g.length - 1; r >= 0; r--) if (g[r].some((v) => v >= 0)) return r;
    return -1;
  };
  const alive = () => grid.reduce((a, r) => a + r.filter((v) => v >= 0).length, 0);
  function deal() {
    // Only colours that are still up there.
    const on = [...new Set(grid.flat().filter((v) => v >= 0 && v < 6))];
    return on.length ? pick(on) : Math.floor(rand(0, colours));
  }
  function reset() {
    const L = layout(h.level);
    grid = L.grid;
    colours = L.colours;
    total = Math.max(1, alive());
    bag = start = SHOTS[(h.level - 1) % LEVELS];
    cur = deal();
    nxt = deal();
    falls = [];
    pops = [];
    wob = [];
    bits.list = [];
    fly = plan = null;
    ang = 0;
    done = false;
    chain = bombs = left = finT = endT = 0;
    wait = 0.6;
    aiming = false;
    paintArt();
    scrollTo = Math.max(0, (lowest() - SHOW + 1) * RH);
    // Start at the top of tall boards and pan down.
    scroll = h.phase === "play" && !h.auto ? 0 : scrollTo;
  }
  /** Follow a shot. Returns the path corners and the cell it settles in. */
  function trace(a: number, g = grid) {
    const v = R * 0.45, pts: [number, number][] = [[SX, SY]];
    let x = SX, y = SY, dx = Math.sin(a) * v, dy = -Math.cos(a) * v;
    if (dy > -0.05 * v) dy = -0.05 * v;
    for (let i = 0; i < 1400; i++) {
      x += dx;
      y += dy;
      if (x < X0 + R || x > X0 + COLS * 2 * R - R) {
        x = clamp(x, X0 + R, X0 + COLS * 2 * R - R);
        dx = -dx;
        pts.push([x, y]);
      }
      if (y <= cy(0) || touches(x, y, g)) break;
    }
    pts.push([x, y]);
    return { pts, cell: settle(x, y, g), x, y };
  }
  function touches(x: number, y: number, g = grid) {
    const r0 = Math.round((y - cy(0)) / RH);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(g.length - 1, r0 + 1); r++) for (let c = Math.max(0, Math.floor((x - X0) / R / 2) - 2); c < Math.min(wide(r), Math.floor((x - X0) / R / 2) + 3); c++) if (g[r][c] >= 0 && Math.hypot(cx(r, c) - x, cy(r) - y) < R * 1.72) return true;
    return false;
  }
  function settle(x: number, y: number, g = grid): [number, number] {
    let best = 1e9, out: [number, number] = [0, 0];
    const r0 = Math.round((y - cy(0)) / RH);
    for (let r = Math.max(0, r0 - 1); r <= Math.max(0, r0) + 1; r++) for (let c = 0; c < wide(r); c++) {
      if ((g[r]?.[c] ?? -1) >= 0) continue;
      if (r > 0 && !beside(r, c).some(([a, b]) => (g[a]?.[b] ?? -1) >= 0)) continue;
      const d = Math.hypot(cx(r, c) - x, cy(r) - y);
      if (d < best) {
        best = d;
        out = [r, c];
      }
    }
    return out;
  }
  /** Work out what a bubble does to a board. Mutates g; returns popped and dropped cells. */
  function resolve(g: Cell[][], r: number, c: number, v: number) {
    while (g.length <= r) g.push(Array(wide(g.length)).fill(-1));
    g[r][c] = v;
    let gone: number[] = [];
    if (v === BOMB) gone = [...blastFrom(g, [r * 32 + c], 2)];
    else {
      const m = group(g, r, c);
      if (m.length >= 3) gone = m;
      // A match cracks stones beside it and sets off bombs.
      if (gone.length) {
        const all = new Set(gone);
        for (const k of [...gone]) for (const [a, b] of beside(k >> 5, k & 31)) if (g[a]?.[b] === STONE) all.add(a * 32 + b);
        else if (g[a]?.[b] === BOMB && !all.has(a * 32 + b)) blastFrom(g, [a * 32 + b], 1).forEach((q) => all.add(q));
        gone = [...all];
      }
    }
    const vals = gone.map((k) => g[k >> 5][k & 31]);
    for (const k of gone) g[k >> 5][k & 31] = -1;
    const drop: number[] = [], dv: number[] = [];
    if (gone.length) {
      const ok = held(g);
      g.forEach((row, y) => row.forEach((q, x) => {
        if (q >= 0 && !ok.has(y * 32 + x)) {
          drop.push(y * 32 + x);
          dv.push(q);
          row[x] = -1;
        }
      }));
    }
    return { gone, vals, drop, dv };
  }
  function think() {
    let best = -1e9, res = { a: 0, swap: false };
    for (const swap of [false, true]) {
      const v = swap ? nxt : cur;
      if (swap && v === cur) continue;
      for (let i = -38; i <= 38; i++) {
        const a = i * 0.036, { cell: [r, c] } = trace(a);
        const g = grid.map((q) => [...q]);
        const near = beside(r, c).filter(([p, q]) => g[p]?.[q] === v).length;
        const o = resolve(g, r, c, v);
        const s = o.gone.length + o.drop.length * 1.6 + (o.gone.length ? 6 + [...o.gone, ...o.drop].reduce((q, k) => q + (k >> 5) * 0.25, 0) : near * 2.5 - r * 0.3 - (r ? 0 : 5)) - Math.abs(a) * 0.2 - (swap ? 0.3 : 0);
        if (s > best) {
          best = s;
          res = { a, swap };
        }
      }
    }
    return res;
  }
  const live = () => h.phase === "play";
  function shoot(a: number) {
    if (fly || done || bag <= 0) return;
    const v = R * 62;
    fly = { x: SX, y: SY, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, v: cur };
    ang = a;
    recoil = 1;
    bag--;
    cur = nxt;
    nxt = bombs > 0 ? BOMB : deal();
    if (nxt === BOMB) bombs--;
    swapT = 1;
    if (live()) h.sound.tone(330, 0.1, { type: "sine", vol: 0.2, to: 720 });
  }
  function swap() {
    if (bag < 2) return;
    [cur, nxt] = [nxt, cur];
    swapT = 1;
    if (live()) h.sound.pop(3);
  }
  function land() {
    const f = fly!;
    fly = null;
    const [r, c] = settle(f.x, f.y);
    const x = cx(r, c), y = cy(r);
    for (const [a, b] of beside(r, c)) if ((grid[a]?.[b] ?? -1) >= 0) {
      const dx = cx(a, b) - x, dy = cy(a) - y, l = Math.hypot(dx, dy) || 1;
      wob.push({ r: a, c: b, dx: dx / l, dy: dy / l, t: 0.3 });
    }
    const o = resolve(grid, r, c, f.v);
    if (!o.gone.length) {
      chain = 0;
      if (live()) h.sound.thud(0.5);
    } else {
      chain++;
      o.gone.forEach((k, i) => pops.push({ x: cx(k >> 5, k & 31), y: cy(k >> 5), v: o.vals[i], t: -i * 0.028 }));
      o.drop.forEach((k, i) => falls.push({ x: cx(k >> 5, k & 31), y: cy(k >> 5), vx: rand(-70, 70), vy: rand(-140, -20), v: o.dv[i], wait: 0.08 + o.gone.length * 0.02 + rand(0, 0.12), spin: rand(-4, 4) }));
      const n = o.gone.length + o.drop.length;
      if (f.v === BOMB || o.vals.includes(BOMB)) {
        cv.shake = 12;
        if (live()) h.sound.boom();
      }
      if (n >= 10) {
        cv.shake = Math.max(cv.shake, 6);
        bits.text(x, y - 10, n >= 22 ? "Bubble storm!" : n >= 15 ? "Huge drop!" : "Nice drop!", "#ffd23f", 34);
        if (n >= 12) bombs = Math.min(2, bombs + 1);
        if (live()) h.coin(Math.floor(n / 5));
      } else if (chain > 1) bits.text(x, y - 10, `${chain} in a row`, "#ffffff", 22);
    }
    scrollTo = Math.max(0, (lowest() - SHOW + 1) * RH);
    const n = alive();
    if (cur < 6 && n && !grid.some((q) => q.includes(cur))) cur = deal();
    if (nxt < 6 && n && !grid.some((q) => q.includes(nxt))) nxt = deal();
    if (!n || !grid.some((q) => q.some((v) => v >= 0 && v < 6))) {
      // Stones alone do not count: let them drop.
      grid.forEach((row, y2) => row.forEach((v, x2) => {
        if (v >= 0) {
          falls.push({ x: cx(y2, x2), y: cy(y2), vx: rand(-60, 60), vy: -60, v, wait: rand(0, 0.2), spin: 0 });
          row[x2] = -1;
        }
      }));
      done = true;
      left = bag;
      finT = 0.5;
    } else if (bag <= 0) {
      done = true;
      endT = 0.8;
    }
  }

  return {
    reset,
    update(dt) {
      t += dt;
      const i = h.input;
      recoil = Math.max(0, recoil - dt * 6);
      swapT = Math.max(0, swapT - dt * 5);
      const settled = Math.abs(scroll - scrollTo) < 1;
      if (!fly) scroll = settled ? scrollTo : scroll + (scrollTo - scroll) * ease(3.4, dt);
      if (!done) {
        if (h.auto) {
          wait -= dt;
          if (!fly && settled) {
            if (!plan) {
              plan = think();
              wait = 0.42;
              if (plan.swap) swap();
            }
            ang += (plan.a - ang) * ease(13, dt);
            if (wait < 0) {
              shoot(plan.a);
              plan = null;
            }
          }
        } else {
          const kx = i.axis;
          if (kx) {
            ang = clamp(ang + kx * dt * 1.5, -1.42, 1.42);
            aiming = true;
          }
          const over = Math.hypot(i.x - SX, i.y - SY) < R * 2.1 || Math.hypot(i.x - (SX - R * 4), i.y - SY - R * 0.3) < R * 1.5;
          const free = i.y > 60;
          if (!kx && !over && free && (i.touch ? i.down : mouse !== i.x * 9999 + i.y)) {
            ang = clamp(Math.atan2(i.x - SX, Math.max(8, SY - i.y)), -1.42, 1.42);
            aiming = true;
          }
          mouse = i.x * 9999 + i.y;
          if (i.hit("ArrowUp", "KeyW", "Enter") && settled) shoot(ang);
          if (i.hit("Space", "ArrowDown", "KeyS")) swap();
          if (i.pressed && over) {
            swap();
            tapSwap = true;
          }
          if (i.released) {
            // Pulling back down to the shooter cancels the shot.
            if (!tapSwap && !over && free && settled) shoot(ang);
            tapSwap = false;
          }
        }
      }
      if (fly) {
        const n = 4;
        for (let k = 0; k < n && fly; k++) {
          fly.x += (fly.vx * dt) / n;
          fly.y += (fly.vy * dt) / n;
          if (fly.x < X0 + R || fly.x > X0 + COLS * 2 * R - R) {
            fly.x = clamp(fly.x, X0 + R, X0 + COLS * 2 * R - R);
            fly.vx = -fly.vx;
            if (live()) h.sound.tone(520, 0.05, { type: "sine", vol: 0.12 });
          }
          if (fly.y <= cy(0) || touches(fly.x, fly.y)) land();
        }
      }
      for (const p of pops) {
        const was = p.t;
        p.t += dt;
        if (was <= 0 && p.t > 0) {
          bits.burst(p.x, p.y, p.v < 6 ? [INK[p.v], "#ffffff"] : ["#ffd23f", "#ff5a36", "#ffffff"], 7, 190, R * 0.24, { grav: 380, life: 0.5 });
          if (live()) h.sound.pop(Math.min(16, pops.indexOf(p)));
        }
      }
      pops = pops.filter((p) => p.t < 0.14);
      for (const f of falls) {
        f.wait -= dt;
        if (f.wait > 0) continue;
        f.vy += 1500 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < X0 + R || f.x > X0 + COLS * 2 * R - R) f.vx = -f.vx;
        if (f.y > H - R * 0.7) {
          f.y = 1e6;
          bits.burst(clamp(f.x, 0, W), H - R * 0.6, f.v < 6 ? INK[f.v] : "#c5cbe0", 6, 170, R * 0.26, { up: 160, life: 0.6 });
          if (live()) h.sound.tone(260 + Math.min(18, falls.length) * 28, 0.05, { type: "triangle", vol: 0.07 });
        }
      }
      falls = falls.filter((f) => f.y < 1e5);
      wob.forEach((w) => (w.t -= dt));
      wob = wob.filter((w) => w.t > 0);
      bits.update(dt);
      if (done && live()) {
        if (finT > 0) {
          // Leftover bubbles go up as fireworks.
          finT -= dt;
          if (finT <= 0) {
            if (bag > 0) {
              bag--;
              finT = Math.min(0.12, 1.6 / Math.max(1, left));
              const x = rand(X0 + R * 2, X0 + R * 20), y = rand(Y0 + 30, H * 0.6);
              const c = pick(INK);
              bits.burst(x, y, [c, "#ffffff", shade(INK[0], 0.4)], 16, 260, R * 0.26, { grav: 200, life: 0.8 });
              bits.ring(x, y, c, 70);
              h.sound.pop(Math.min(20, left - bag));
            } else {
              const k = left / start;
              h.coin(5 + Math.floor(left / 3));
              h.win(k >= 0.34 ? 3 : k >= 0.15 ? 2 : 1, left ? `Cleared with ${left} left!` : "Cleared!");
            }
          }
        } else if (endT > 0 && !pops.length) {
          endT -= dt;
          if (endT <= 0) h.over("Out of bubbles");
        }
      } else if (done && h.phase === "ready" && !falls.length && !pops.length) reset();
      h.score(Math.max(0, Math.floor((1 - alive() / total) * 100)));
      h.stat(`${bag} left`);
    },
    draw(dt) {
      cv.begin(dt);
      const g = cv.g;
      place.set(LANDS[Math.floor((h.level - 1) / 6) % 5]);
      place.draw(cv, t * 12, t);
      for (let i = 0; i < 12; i++) {
        const s = 8 + ((i * 53) % 22), y = (((i * 197 - t * (16 + (i % 5) * 7)) % (H + 200)) + H + 200) % (H + 200) - 100, x = ((i * 311) % (W + 100)) - 50 + Math.sin(t * 0.7 + i) * 16;
        disc(g, x, y, s, "rgba(255,255,255,.13)");
        disc(g, x - s * 0.34, y - s * 0.36, s * 0.24, "rgba(255,255,255,.5)");
      }
      vignette(cv, 0.3);
      const bw = COLS * R * 2, bx = X0;
      rr(g, bx - 9, Y0 - 12, bw + 18, H - Y0 + 60, 22);
      g.fillStyle = "rgba(16,10,50,.34)";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(255,255,255,.28)";
      g.stroke();
      g.save();
      g.beginPath();
      g.rect(bx - 8, Y0 - 11, bw + 16, H);
      g.clip();
      // Ceiling rail.
      const top = cy(0) - R - 9;
      rr(g, bx - 8, top, bw + 16, 9, 4);
      g.fillStyle = "rgba(255,255,255,.75)";
      g.fill();
      for (let r = 0; r < grid.length; r++) {
        const y = cy(r);
        if (y < Y0 - R * 2 || y > H) continue;
        for (let c = 0; c < grid[r].length; c++) {
          const v = grid[r][c];
          if (v < 0) continue;
          let x = cx(r, c), yy = y + Math.sin(t * 1.6 + c * 0.6 + r * 0.4) * R * 0.022;
          for (const w of wob) if (w.r === r && w.c === c) {
            const k = Math.sin((1 - w.t / 0.3) * Math.PI) * R * 0.2;
            x += w.dx * k;
            yy += w.dy * k;
          }
          put(g, v, x, yy);
        }
      }
      for (const p of pops) put(g, p.v, p.x, p.y, R * (p.t < 0 ? 0.97 : 0.97 + p.t * 3.2));
      g.restore();
      for (const f of falls) if (f.y < H + R) put(g, f.v, f.x, f.y);
      /* aim line */
      const can = !done && !fly && bag > 0 && Math.abs(scroll - scrollTo) < 1;
      if (can && (h.auto || !h.input.touch || h.input.down || aiming)) {
        const tr = trace(ang);
        const col = cur < 6 ? shade(INK[cur], 0.45) : "#ffd23f";
        let left2 = R * 26, off = (t * 60) % 22;
        for (let i = 1; i < tr.pts.length && left2 > 0; i++) {
          const [ax, ay] = tr.pts[i - 1], [ex, ey] = tr.pts[i], l = Math.hypot(ex - ax, ey - ay);
          for (let q = off; q < l && left2 > 0; q += 22) {
            if (i === 1 && q < R * 3.6) continue;
            disc(g, ax + ((ex - ax) * q) / l, ay + ((ey - ay) * q) / l, 3.8, col);
            left2 -= 22;
          }
          off = 22 - ((l - off) % 22);
        }
        if (left2 > 0) {
          const [r, c] = tr.cell;
          g.globalAlpha = 0.34;
          put(g, cur, cx(r, c), cy(r));
          g.globalAlpha = 1;
          g.lineWidth = 2.5;
          g.strokeStyle = "rgba(255,255,255,.8)";
          g.beginPath();
          g.arc(cx(r, c), cy(r), R * 0.95, 0, TAU);
          g.stroke();
        }
      }
      if (fly) {
        for (let k = 3; k > 0; k--) {
          g.globalAlpha = 0.14 * (4 - k);
          put(g, fly.v, fly.x - fly.vx * 0.008 * k, fly.y - fly.vy * 0.008 * k, R * (1 - k * 0.12));
        }
        g.globalAlpha = 1;
        put(g, fly.v, fly.x, fly.y);
      }
      /* launcher */
      g.save();
      g.translate(SX, SY);
      const base = g.createLinearGradient(0, -R, 0, R * 2.6);
      base.addColorStop(0, "#6b56e8");
      base.addColorStop(1, "#2f2390");
      rr(g, -R * 5.6, R * 0.75, R * 11.2, R * 3, R * 0.9);
      g.fillStyle = base;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(255,255,255,.35)";
      g.stroke();
      g.save();
      g.rotate(ang);
      g.translate(0, recoil * R * 0.35);
      rr(g, -R * 1.28, -R * 3, R * 2.56, R * 3.7, R * 0.7);
      const tube = g.createLinearGradient(-R * 1.3, 0, R * 1.3, 0);
      tube.addColorStop(0, "#ffb01f");
      tube.addColorStop(0.35, "#ffe58a");
      tube.addColorStop(1, "#f08a00");
      g.fillStyle = tube;
      g.fill();
      rr(g, -R * 1.5, -R * 3.3, R * 3, R * 0.8, R * 0.3);
      g.fillStyle = "#ff5a7d";
      g.fill();
      g.restore();
      disc(g, 0, R * 0.12, R * 1.62, "#ffffff");
      disc(g, 0, R * 0.12, R * 1.42, "#43349c");
      g.restore();
      if (bag > 0 || h.phase === "ready") put(g, cur, SX, SY + R * 0.12, R * (1.08 - swapT * 0.35));
      if (bag > 1) {
        disc(g, SX - R * 4, SY + R * 0.95, R * 1.05, "rgba(255,255,255,.25)");
        put(g, nxt, SX - R * 4, SY + R * 0.95, R * (0.78 - swapT * 0.2));
        g.strokeStyle = "rgba(255,255,255,.85)";
        g.lineWidth = Math.max(2, R * 0.13);
        g.lineCap = "round";
        const q = SX - R * 2.35, y = SY + R * 0.95;
        g.beginPath();
        g.moveTo(q - R * 0.4, y - R * 0.2);
        g.lineTo(q + R * 0.4, y - R * 0.2);
        g.lineTo(q + R * 0.15, y - R * 0.45);
        g.moveTo(q + R * 0.4, y + R * 0.2);
        g.lineTo(q - R * 0.4, y + R * 0.2);
        g.lineTo(q - R * 0.15, y + R * 0.45);
        g.stroke();
      }
      label(g, String(bag), SX + R * 4, SY + R * 0.95, R * 1.35, bag <= 5 && !done ? (Math.sin(t * 9) > 0 ? "#ff8a9a" : "#ffffff") : "#ffffff");
      if (h.level === 1 && live() && !h.auto && bag === start && !fly) label(g, h.input.touch ? "Slide to aim, lift to shoot" : "Aim and click. Match three!", W / 2, SY - R * 5.4, Math.min(24, W * 0.055));
      bits.draw(g);
    },
    poster() {
      reset();
      // Zoom in until the board fills the frame.
      R = W / (COLS * 2);
      RH = R * 1.732;
      X0 = 0;
      Y0 = 6;
      SX = W * 0.36;
      SY = H - R * 1.7;
      paintArt();
      const r = seeded(21);
      grid = Array.from({ length: 5 }, (_, y) => Array.from({ length: wide(y) }, (_, x) => (y === 4 && (x < 2 || x > 7) ? -1 : y === 1 && x === 6 ? BOMB : Math.floor((Math.sin(x * 0.9 + y) + Math.cos(y * 1.3 + x * 0.5) + 2) * 2.2 + r()) % 6)));
      for (const [y, x] of [[4, 6], [4, 7], [3, 7], [3, 8], [2, 8]]) grid[y][x] = -1;
      scroll = scrollTo = 0;
      cur = 0;
      nxt = 3;
      ang = 0.52;
      bag = 24;
      falls = [[0.68, 0.7, 2], [0.8, 0.6, 1], [0.9, 0.76, 4], [0.77, 0.86, 0], [0.62, 0.88, 3]].map(([x, y, v]) => ({ x: W * x, y: H * y, vx: 0, vy: 0, v, wait: 0, spin: 0 }));
      this.draw(0);
      fit();
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      fit();
      scrollTo = grid.length ? Math.max(0, (lowest() - SHOW + 1) * RH) : 0;
      scroll = scrollTo;
    },
    destroy: () => cv.destroy(),
  };
}
