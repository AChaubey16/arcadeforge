import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { INK } from "../kit/hud";
import { TAU, clamp, pick, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 112, root: 45, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, 4, -1, 2, 4, 5, -1, 4, 2, 0, -1, 1, 2, -1, -1] };

const N = 8, HUE = ["#ff3b5c", "#ff8a1c", "#ffd21c", "#3cc94b", "#2f9bff", "#a24bff"];
const LAND: Record<string, Theme> = { candy: PLACES.candy, beach: PLACES.beach, night: PLACES.night, meadow: PLACES.meadow };
/** sp: 0 plain, 1 clears its row, 2 its column, 3 the squares around, 4 a whole colour. */
interface Sweet { k: number; sp: number; x: number; y: number; vy: number; pop: number; born: number }
/** First and last row of every column, so a board can have shape. */
const SHAPE = [
  [[0, 7], [0, 7], [0, 7], [0, 7], [0, 7], [0, 7], [0, 7], [0, 7]],
  [[2, 5], [1, 6], [0, 7], [0, 7], [0, 7], [0, 7], [1, 6], [2, 5]],
  [[1, 7], [0, 7], [0, 7], [1, 7], [1, 7], [0, 7], [0, 7], [1, 7]],
  [[0, 5], [0, 6], [0, 7], [0, 7], [0, 7], [0, 7], [0, 6], [0, 5]],
  [[3, 7], [2, 7], [1, 7], [0, 7], [0, 7], [1, 7], [2, 7], [3, 7]],
  [[0, 7], [0, 7], [2, 7], [2, 7], [2, 7], [2, 7], [0, 7], [0, 7]],
];
type Cell = Sweet | null;

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.candy, 51), sprites = new Map<string, HTMLCanvasElement>();
  let b: Cell[][] = [], shape = SHAPE[0], ice: number[][] = [], t = 0, s = 50, bx = 0, by = 0, moves = 20, score = 0, want: { k: number; n: number }[] = [], iceLeft = 0, goal = 0, sel: [number, number] | null = null, busy: "idle" | "swap" | "clear" | "fall" | "party" | "done" = "idle", clock = 0, sw: { a: [number, number]; b: [number, number]; back: boolean } | null = null, chain = 0, gone: Set<Sweet> = new Set(), idle = 0, tip: [number, number][] | null = null, beams: { x: number; y: number; d: 0 | 1 | 2; t: number; c: string }[] = [], make: { x: number; y: number; k: number; sp: number }[] = [], tray = { x: 0, y: 0, w: 0, h: 0, side: false }, left = 0, drag = false, kinds = 6, won = false;
  const inside = (x: number, y: number) => x >= 0 && x < N && y >= shape[x][0] && y <= shape[x][1];
  const at = (x: number, y: number) => (inside(x, y) ? b[x][y] : null);
  const sweet = (k: number, x: number, y: number): Sweet => ({ k, sp: 0, x, y, vy: 0, pop: 0, born: 0 });

  function body(g: Ctx, k: number, r: number) {
    g.beginPath();
    if (k === 0) {
      g.moveTo(0, r * 0.92);
      g.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.8, -r * 1.2, 0, -r * 0.5);
      g.bezierCurveTo(r * 0.8, -r * 1.2, r * 1.5, -r * 0.1, 0, r * 0.92);
    } else if (k === 1) g.arc(0, 0, r * 0.86, 0, TAU);
    else if (k === 2) for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU - 1.571, q = r * (0.78 + Math.cos((i / 40) * TAU * 5) * 0.2);
      g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    } else if (k === 3) g.roundRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56, r * 0.34);
    else if (k === 4) {
      g.moveTo(0, -r);
      g.bezierCurveTo(r * 0.35, -r * 0.4, r * 0.86, -r * 0.1, r * 0.8, r * 0.34);
      g.bezierCurveTo(r * 0.72, r * 1.12, -r * 0.72, r * 1.12, -r * 0.8, r * 0.34);
      g.bezierCurveTo(-r * 0.86, -r * 0.1, -r * 0.35, -r * 0.4, 0, -r);
    } else for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.047) * r * 0.94, Math.sin(i * 1.047) * r * 0.94);
    g.closePath();
  }
  function art(k: number, sp: number, z: number) {
    const key = `${k}${sp}${z}`;
    let c = sprites.get(key);
    if (c) return c;
    if (sprites.size > 90) sprites.clear();
    const q = Math.min(2, window.devicePixelRatio || 1) * 1.2;
    c = document.createElement("canvas");
    c.width = c.height = Math.ceil(z * q);
    const g = c.getContext("2d")!, r = z * 0.43;
    g.scale(q, q);
    g.translate(z / 2, z / 2);
    if (sp === 4) {
      // A chocolate ball with sprinkles of every colour.
      const gr = g.createRadialGradient(-r * 0.3, -r * 0.4, 0, 0, 0, r);
      gr.addColorStop(0, "#8a5638");
      gr.addColorStop(1, "#3a1d12");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, r * 0.95, 0, TAU);
      g.fill();
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4, d = Math.sqrt(i / 22) * r * 0.84;
        disc(g, Math.cos(a) * d, Math.sin(a) * d, r * 0.1, HUE[i % 6]);
      }
      g.fillStyle = "rgba(255,255,255,.4)";
      g.beginPath();
      g.ellipse(-r * 0.3, -r * 0.48, r * 0.34, r * 0.17, -0.5, 0, TAU);
      g.fill();
      sprites.set(key, c);
      return c;
    }
    const col = HUE[k], gr = g.createLinearGradient(0, -r, 0, r);
    gr.addColorStop(0, shade(col, 0.34));
    gr.addColorStop(0.5, col);
    gr.addColorStop(1, shade(col, -0.24));
    if (sp === 3) {
      // Wrapped: twisted paper either side.
      g.fillStyle = shade(col, 0.45);
      for (const d of [-1, 1]) {
        g.beginPath();
        g.moveTo(d * r * 0.55, 0);
        g.lineTo(d * r * 1.14, -r * 0.55);
        g.lineTo(d * r * 0.95, 0);
        g.lineTo(d * r * 1.14, r * 0.55);
        g.fill();
      }
      g.scale(0.84, 0.84);
    }
    g.save();
    g.translate(0, r * 0.08);
    body(g, k, r);
    g.fillStyle = shade(col, -0.42);
    g.fill();
    g.restore();
    body(g, k, r);
    g.fillStyle = gr;
    g.fill();
    g.save();
    g.clip();
    if (sp === 1 || sp === 2) {
      g.fillStyle = "rgba(255,255,255,.85)";
      for (const q2 of [-0.62, -0.14, 0.34]) g.fillRect(...((sp === 1 ? [-r, r * q2, r * 2, r * 0.24] : [r * q2, -r, r * 0.24, r * 2]) as [number, number, number, number]));
    } else if (k === 1) {
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = r * 0.16;
      g.beginPath();
      for (let i = 0; i < 46; i++) g.lineTo(Math.cos(i * 0.28) * i * r * 0.017, Math.sin(i * 0.28) * i * r * 0.017);
      g.stroke();
    } else if (k === 3) {
      g.fillStyle = "rgba(255,255,255,.22)";
      g.beginPath();
      g.roundRect(-r * 0.5, -r * 0.5, r, r, r * 0.2);
      g.fill();
    } else if (k === 5) {
      g.fillStyle = "rgba(255,255,255,.2)";
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.047) * r * 0.55, Math.sin(i * 1.047) * r * 0.55);
      g.fill();
    }
    g.fillStyle = "rgba(0,0,0,.1)";
    g.beginPath();
    g.ellipse(0, r * 1.02, r * 1.1, r * 0.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.62)";
    g.beginPath();
    g.ellipse(-r * 0.3, -r * 0.5, r * 0.32, r * 0.15, -0.5, 0, TAU);
    g.fill();
    g.restore();
    disc(g, r * 0.24, -r * 0.6, r * 0.07, "rgba(255,255,255,.7)");
    sprites.set(key, c);
    return c;
  }
  function layout() {
    const wide = cv.w > cv.h * 1.1;
    s = Math.floor(wide ? Math.min((cv.h - 72) / N, (cv.w - 190) / N) : Math.min((cv.w - 20) / N, (cv.h - 190) / N));
    const S = s * N;
    if (wide) {
      bx = Math.round((cv.w - S - 160) / 2 + 160);
      by = 58 + (cv.h - 64 - S) / 2;
      tray = { x: bx - 160, y: by, w: 142, h: Math.min(S, 290), side: true };
    } else {
      bx = Math.round((cv.w - S) / 2);
      tray = { x: bx, y: 58, w: S, h: 84, side: false };
      by = 58 + 84 + 14 + Math.max(0, (cv.h - 176 - S) * 0.35);
    }
  }
  /** Every run of three or more, and what it should leave behind. */
  function runs() {
    const out: { cells: [number, number][]; h: boolean }[] = [];
    for (const hz of [true, false]) for (let i = 0; i < N; i++) {
      let run: [number, number][] = [];
      const flush = () => {
        if (run.length > 2) out.push({ cells: run, h: hz });
        run = [];
      };
      for (let j = 0; j < N; j++) {
        const x = hz ? j : i, y = hz ? i : j, c = at(x, y);
        if (!c || c.sp === 4) {
          flush();
          continue;
        }
        const p = run[run.length - 1];
        if (p && at(...p)!.k !== c.k) flush();
        run.push([x, y]);
      }
      flush();
    }
    return out;
  }
  function blast(list: [number, number][], keep: Set<Sweet> = new Set()) {
    const q = [...list];
    while (q.length) {
      const [x, y] = q.pop()!, c = at(x, y);
      if (!c || gone.has(c) || keep.has(c)) continue;
      gone.add(c);
      if (c.sp === 1) {
        beams.push({ x, y, d: 0, t: 0, c: HUE[c.k] });
        for (let i = 0; i < N; i++) q.push([i, y]);
      } else if (c.sp === 2) {
        beams.push({ x, y, d: 1, t: 0, c: HUE[c.k] });
        for (let i = 0; i < N; i++) q.push([x, i]);
      } else if (c.sp === 3) {
        beams.push({ x, y, d: 2, t: 0, c: HUE[c.k] });
        cv.shake = 8;
        for (let a = -1; a < 2; a++) for (let d = -1; d < 2; d++) q.push([x + a, y + d]);
      } else if (c.sp === 4) {
        const k = Math.floor(Math.random() * kinds);
        for (let a = 0; a < N; a++) for (let d = 0; d < N; d++) if (at(a, d)?.k === k) q.push([a, d]);
      }
      if (c.sp) h.sound.whoosh();
    }
  }
  function matchUp(): boolean {
    const r = runs();
    if (!r.length) return false;
    gone = new Set();
    make = [];
    const used = new Set<object>(), keep = new Set<Sweet>();
    const spot = (cells: [number, number][]) => cells.find(([x, y]) => sw && [sw.a, sw.b].some((q) => q[0] === x && q[1] === y)) ?? cells[cells.length >> 1];
    for (const a of r) if (a.cells.length > 4) {
      const [x, y] = spot(a.cells);
      make.push({ x, y, k: at(x, y)!.k, sp: 4 });
      used.add(a);
    }
    for (const a of r) for (const d of r) if (a.h && !d.h && !used.has(a) && !used.has(d)) {
      const c = a.cells.find(([x, y]) => d.cells.some(([p, q]) => p === x && q === y));
      if (!c) continue;
      make.push({ x: c[0], y: c[1], k: at(...c)!.k, sp: 3 });
      used.add(a);
      used.add(d);
    }
    for (const a of r) if (a.cells.length === 4 && !used.has(a)) {
      const [x, y] = spot(a.cells);
      make.push({ x, y, k: at(x, y)!.k, sp: a.h ? 2 : 1 });
    }
    blast(r.flatMap((a) => a.cells), keep);
    return true;
  }
  function begin() {
    chain++;
    clock = 0;
    busy = "clear";
    idle = 0;
    tip = null;
    for (const c of gone) {
      const x = Math.round(c.x), y = Math.round(c.y), px = bx + (x + 0.5) * s, py = by + (y + 0.5) * s;
      score += 20 * chain;
      const w = want.find((q) => q.k === c.k && q.n > 0 && c.sp !== 4);
      if (w) w.n--;
      if (ice[x]?.[y] > 0) {
        ice[x][y]--;
        iceLeft--;
        bits.burst(px, py, ["#e8f8ff", "#bfe8ff"], 7, 190, 5, { kind: "chip" });
      }
      bits.burst(px, py, [HUE[c.k], shade(HUE[c.k], 0.5)], 5, 170, 5);
    }
    h.score(score);
    h.sound.pop(Math.min(14, chain * 2 + 1));
    const c = [...gone][gone.size >> 1];
    if (c) bits.text(bx + (c.x + 0.5) * s, by + (c.y + 0.5) * s, `+${gone.size * 20 * chain}`, HUE[c.k] === "#ffd21c" ? "#ffd21c" : shade(HUE[c.k], 0.3), 20 + Math.min(18, chain * 4));
    if (chain === 3) h.toast("Sweet!", true);
    else if (chain === 5) h.toast("Delicious!", true);
    else if (chain === 7) h.toast("Sugar storm!", true);
  }
  function settle() {
    for (let x = 0; x < N; x++) {
      const [y0, y1] = shape[x];
      for (let y = y0; y <= y1; y++) if (b[x][y] && gone.has(b[x][y]!)) b[x][y] = null;
    }
    for (const m of make) {
      const c = sweet(m.k, m.x, m.y);
      c.sp = m.sp;
      c.born = 1;
      b[m.x][m.y] = c;
    }
    make = [];
    gone = new Set();
    for (let x = 0; x < N; x++) {
      const [y0, y1] = shape[x];
      let w = y1;
      for (let y = y1; y >= y0; y--) if (b[x][y]) {
        const c = b[x][y]!;
        b[x][y] = null;
        b[x][w--] = c;
      }
      for (let n = 1; w >= y0; w--, n++) b[x][w] = sweet(Math.floor(Math.random() * kinds), x, y0 - n - 0.3);
    }
    busy = "fall";
  }
  function swapCells(a: [number, number], c: [number, number]) {
    const p = b[a[0]][a[1]];
    b[a[0]][a[1]] = b[c[0]][c[1]];
    b[c[0]][c[1]] = p;
  }
  const special = (a: Sweet, c: Sweet) => a.sp === 4 || c.sp === 4 || (a.sp > 0 && c.sp > 0);
  /** Every swap that does something, best first. */
  function plays() {
    const out: { a: [number, number]; b: [number, number]; v: number }[] = [];
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const p = at(x, y), q = at(x + dx, y + dy);
      if (!p || !q) continue;
      const a: [number, number] = [x, y], c: [number, number] = [x + dx, y + dy];
      if (special(p, q)) {
        out.push({ a, b: c, v: 30 });
        continue;
      }
      if (p.k === q.k) continue;
      swapCells(a, c);
      const r = runs();
      if (r.length) {
        const cells = r.flatMap((i) => i.cells);
        out.push({ a, b: c, v: cells.length + r.length * 2 + cells.filter(([i, j]) => ice[i][j] > 0 || want.some((w) => w.n > 0 && w.k === at(i, j)!.k)).length * 1.5 + cells.filter(([i, j]) => at(i, j)!.sp).length * 5 });
      }
      swapCells(a, c);
    }
    return out.sort((a, c) => c.v - a.v);
  }
  function trySwap(a: [number, number], c: [number, number]) {
    if (!at(...a) || !at(...c)) return;
    sel = null;
    swapCells(a, c);
    sw = { a, b: c, back: false };
    busy = "swap";
    clock = 0;
    h.sound.tone(500, 0.06, { type: "sine", vol: 0.2, to: 700 });
  }
  function power(p: Sweet, q: Sweet) {
    gone = new Set();
    const [x, y] = sw!.b, all: [number, number][] = [];
    const every = (f: (i: number, j: number, c: Sweet) => void) => {
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (at(i, j)) f(i, j, at(i, j)!);
    };
    if (p.sp === 4 && q.sp === 4) every((i, j) => all.push([i, j]));
    else if (p.sp === 4 || q.sp === 4) {
      const ball = p.sp === 4 ? p : q, o = p.sp === 4 ? q : p;
      gone.add(ball);
      every((i, j, c) => {
        if (c.k !== o.k || c === ball) return;
        if (o.sp && !c.sp) c.sp = o.sp === 3 ? 3 : 1 + Math.floor(Math.random() * 2);
        all.push([i, j]);
      });
    } else if (p.sp === 3 && q.sp === 3) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) all.push([x + i, y + j]);
    else {
      const r = p.sp === 3 || q.sp === 3 ? 1 : 0;
      for (let k = -r; k <= r; k++) {
        beams.push({ x, y: y + k, d: 0, t: 0, c: HUE[p.k] }, { x: x + k, y, d: 1, t: 0, c: HUE[q.k] });
        for (let i = 0; i < N; i++) all.push([i, y + k], [x + k, i]);
      }
      // Already spent: they must not fire again on their own.
      p.sp = q.sp = 0;
    }
    cv.shake = 10;
    blast(all);
    h.sound.boom();
  }
  const met = () => score >= goal && iceLeft <= 0 && want.every((w) => w.n <= 0);
  function calm() {
    chain = 0;
    sw = null;
    if (won) {
      busy = "party";
      clock = 0.3;
      return;
    }
    if (met()) {
      won = true;
      busy = "party";
      left = moves;
      clock = 0;
      h.sound.winner();
      h.toast(moves > 0 ? "Sugar rush!" : "Done!", true);
      return;
    }
    if (moves <= 0) {
      busy = "done";
      h.over("Out of moves");
      return;
    }
    busy = "idle";
    for (let i = 0; i < 40 && !plays().length; i++) {
      if (!i) h.toast("Mixing it up");
      const all = b.flatMap((c, x) => c.map((q, y) => [x, y] as [number, number]).filter(([, y]) => inside(x, y))), ks = all.map(([x, y]) => b[x][y]!).sort(() => Math.random() - 0.5);
      all.forEach(([x, y], j) => (b[x][y] = ks[j]));
      if (runs().length) continue;
    }
  }
  return {
    reset() {
      const l = h.level, r = seeded(l * 97 + 3);
      shape = SHAPE[l < 3 ? 0 : (l - 1) % SHAPE.length];
      kinds = l < 6 ? 5 : 6;
      t = score = clock = chain = idle = left = 0;
      moves = 22 + (l % 3) * 2;
      sel = tip = sw = null;
      won = false;
      gone = new Set();
      beams = [];
      make = [];
      bits.list = [];
      b = Array.from({ length: N }, () => Array(N).fill(null));
      for (let x = 0; x < N; x++) for (let y = shape[x][0]; y <= shape[x][1]; y++) {
        let k = 0;
        do k = Math.floor(Math.random() * kinds);
        while ((at(x - 1, y)?.k === k && at(x - 2, y)?.k === k) || (at(x, y - 1)?.k === k && at(x, y - 2)?.k === k));
        b[x][y] = sweet(k, x, y - 9 - (7 - y) * 0.35 - x * 0.2);
      }
      const mode = (l - 1) % 4;
      goal = mode === 0 ? 2200 + l * 130 : 0;
      want = mode === 1 || mode === 3 ? [0, 1, 2, 3, 4].sort(() => r() - 0.5).slice(0, mode === 1 ? 2 : 1).map((k) => ({ k, n: Math.round(20 + Math.min(14, l * 0.45)) })) : [];
      ice = Array.from({ length: N }, () => Array(N).fill(0));
      iceLeft = 0;
      if (mode >= 2) for (let x = 0; x < N; x++) for (let y = shape[x][0]; y <= shape[x][1]; y++) if ((mode === 2 ? y > 3 || (l > 12 && r() < 0.3) : x > 1 && x < 6 && y > 2) && r() < 0.86) {
        ice[x][y] = l > 14 && r() < 0.3 ? 2 : 1;
        iceLeft += ice[x][y];
      }
      busy = "fall";
      layout();
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      beams.forEach((q) => (q.t += dt * 2.6));
      beams = beams.filter((q) => q.t < 1);
      let moving = false;
      for (let x = 0; x < N; x++) for (let y = shape[x][0]; y <= shape[x][1]; y++) {
        const c = b[x][y];
        if (!c) continue;
        c.born = Math.max(0, c.born - dt * 3);
        if (gone.has(c)) c.pop = Math.min(1, c.pop + dt * 5);
        if (busy === "swap") continue;
        c.x += clamp(x - c.x, -dt * 9, dt * 9);
        if (c.y < y - 0.001) {
          c.vy += 46 * dt;
          c.y += c.vy * dt;
          if (c.y >= y) {
            c.y = y;
            if (c.vy > 8 && c.pop >= 0) c.pop = -0.25;
            c.vy = 0;
          } else moving = true;
        } else c.y = y;
        if (c.pop < 0) c.pop = Math.min(0, c.pop + dt * 1.6);
      }
      if (busy === "swap" && sw) {
        clock += dt / 0.17;
        const k = Math.min(1, clock), e = k * k * (3 - 2 * k), [a, c] = [sw.a, sw.b], p = b[c[0]][c[1]]!, q = b[a[0]][a[1]]!;
        p.x = a[0] + (c[0] - a[0]) * e;
        p.y = a[1] + (c[1] - a[1]) * e;
        q.x = c[0] + (a[0] - c[0]) * e;
        q.y = c[1] + (a[1] - c[1]) * e;
        if (k < 1) return;
        if (sw.back) {
          sw = null;
          busy = "idle";
        } else if (special(p, q)) {
          moves--;
          power(p, q);
          begin();
        } else if (matchUp()) {
          moves--;
          begin();
        } else {
          swapCells(a, c);
          sw = { a: sw.a, b: sw.b, back: true };
          clock = 0;
          h.sound.tone(200, 0.1, { type: "square", vol: 0.05, to: 140 });
        }
        return;
      }
      if (busy === "clear") {
        if ((clock += dt) > 0.24) settle();
        return;
      }
      if (busy === "fall") {
        if (moving) return;
        sw = null;
        if (matchUp()) begin();
        else calm();
        return;
      }
      if (busy === "party") {
        // Moves left over turn into striped sweets and go off one after another.
        clock += dt;
        if (left > 0 && clock > 0.1) {
          clock = 0;
          left--;
          moves--;
          score += 200;
          const cells = b.flatMap((q, x) => q.map((c, y) => ({ c, x, y }))).filter((q) => q.c && !q.c.sp && !gone.has(q.c));
          if (cells.length) {
            const q = pick(cells);
            gone = new Set(gone);
            q.c!.sp = 1 + Math.floor(Math.random() * 2);
            blast([[q.x, q.y]]);
            bits.burst(bx + (q.x + 0.5) * s, by + (q.y + 0.5) * s, HUE, 10, 300, 6);
            h.sound.pop(12 - (left % 12));
          }
          h.score(score);
        } else if (left <= 0 && gone.size && clock > 0.25) settle();
        else if (left <= 0 && clock > 0.9) {
          busy = "done";
          const par = goal || 2600 + h.level * 60;
          h.win(score > par * 2.1 ? 3 : score > par * 1.35 ? 2 : 1, "Level sweetened!");
        }
        return;
      }
      if (busy !== "idle") return;
      idle += dt;
      if (h.auto) {
        if (idle > 0.45) {
          const p = plays()[0];
          idle = 0;
          if (p) trySwap(p.a, p.b);
        }
        return;
      }
      if (idle > 6 && !tip) {
        const p = plays()[0];
        if (p) tip = [p.a, p.b];
      }
      const i = h.input, x = Math.floor((i.x - bx) / s), y = Math.floor((i.y - by) / s);
      if (i.pressed && at(x, y)) {
        idle = 0;
        tip = null;
        drag = true;
        if (sel && Math.abs(sel[0] - x) + Math.abs(sel[1] - y) === 1) {
          drag = false;
          trySwap(sel, [x, y]);
        } else {
          sel = [x, y];
          h.sound.tone(440, 0.05, { type: "sine", vol: 0.2 });
        }
      } else if (drag && i.down && sel) {
        const dx = i.x - i.sx, dy = i.y - i.sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > s * 0.42) {
          drag = false;
          const c: [number, number] = Math.abs(dx) > Math.abs(dy) ? [sel[0] + Math.sign(dx), sel[1]] : [sel[0], sel[1] + Math.sign(dy)];
          if (at(...c)) trySwap(sel, c);
          else sel = null;
        }
      }
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      land.set(LAND[h.skin] ?? PLACES.candy, 51);
      land.draw(cv, t * 8, t);
      vignette(cv, 0.25);
      // Board: one rounded shadow piece per column, so shaped boards read as one tray.
      for (const [grow, c] of [[7, "rgba(255,255,255,.55)"], [3, "rgba(58,22,92,.82)"]] as [number, string][]) {
        g.fillStyle = c;
        g.beginPath();
        for (let x = 0; x < N; x++) g.roundRect(bx + x * s - grow, by + shape[x][0] * s - grow, s + grow * 2, (shape[x][1] - shape[x][0] + 1) * s + grow * 2, 12);
        g.fill("nonzero");
      }
      for (let x = 0; x < N; x++) for (let y = shape[x][0]; y <= shape[x][1]; y++) {
        rr(g, bx + x * s + 1.5, by + y * s + 1.5, s - 3, s - 3, s * 0.18);
        g.fillStyle = (x + y) % 2 ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.16)";
        g.fill();
        if (ice[x][y]) {
          g.fillStyle = ice[x][y] > 1 ? "rgba(190,236,255,.92)" : "rgba(190,236,255,.55)";
          g.fill();
          g.strokeStyle = "rgba(255,255,255,.9)";
          g.lineWidth = 2;
          g.stroke();
          g.beginPath();
          g.moveTo(bx + x * s + s * 0.16, by + y * s + s * 0.34);
          g.lineTo(bx + x * s + s * 0.34, by + y * s + s * 0.16);
          g.stroke();
        }
      }
      g.save();
      g.beginPath();
      for (let x = 0; x < N; x++) g.rect(bx + x * s, by + shape[x][0] * s - 3, s, (shape[x][1] - shape[x][0] + 1) * s + 6);
      g.clip();
      for (let x = 0; x < N; x++) for (let y = shape[x][0]; y <= shape[x][1]; y++) {
        const c = b[x][y];
        if (!c) continue;
        const on = sel && sel[0] === x && sel[1] === y, hint = tip?.some((q) => q[0] === x && q[1] === y), sq = c.pop < 0 ? Math.sin((c.pop / 0.25) * Math.PI) * 0.2 : 0, k = c.pop > 0 ? 1 - c.pop : 1 + c.born * 0.5 + (on ? Math.sin(t * 9) * 0.06 + 0.06 : 0) + (hint ? Math.abs(Math.sin(t * 5)) * 0.13 : 0);
        if (k <= 0) continue;
        g.save();
        g.translate(bx + (c.x + 0.5) * s, by + (c.y + 0.5) * s);
        if (on) {
          g.lineWidth = 3;
          g.strokeStyle = "#ffffff";
          rr(g, -s / 2 + 2, -s / 2 + 2, s - 4, s - 4, s * 0.2);
          g.stroke();
        }
        if (c.sp === 4) g.rotate(t * 1.2);
        g.scale(k * (1 - sq), k * (1 + sq));
        g.drawImage(art(c.k, c.sp, s), -s / 2, -s / 2, s, s);
        g.restore();
      }
      g.restore();
      for (const q of beams) {
        const px = bx + (q.x + 0.5) * s, py = by + (q.y + 0.5) * s, a = 1 - q.t;
        g.globalAlpha = a;
        g.fillStyle = "#ffffff";
        if (q.d === 2) {
          g.strokeStyle = q.c;
          g.lineWidth = s * 0.3 * a;
          g.beginPath();
          g.arc(px, py, s * 2 * Math.sqrt(q.t), 0, TAU);
          g.stroke();
        } else {
          const len = N * s * Math.min(1, q.t * 3), th = s * 0.5 * a;
          for (const [w, c] of [[th, q.c], [th * 0.45, "#ffffff"]] as [number, string][]) {
            g.fillStyle = c;
            if (q.d === 0) rr(g, Math.max(bx, px - len), py - w / 2, Math.min(bx + N * s, px + len) - Math.max(bx, px - len), w, w / 2);
            else rr(g, px - w / 2, Math.max(by, py - len), w, Math.min(by + N * s, py + len) - Math.max(by, py - len), w / 2);
            g.fill();
          }
        }
        g.globalAlpha = 1;
      }
      bits.draw(g);
      if (h.clean) return;
      // Goals and moves
      const { x, y, w, h: th, side } = tray;
      rr(g, x, y, w, th, 18);
      g.fillStyle = INK;
      g.fill();
      g.strokeStyle = "rgba(255,255,255,.3)";
      g.lineWidth = 2;
      g.stroke();
      const mx = side ? x + w / 2 : x + 58, my = side ? y + 54 : y + th / 2 - 8;
      label(g, String(Math.max(0, moves)), mx, my, side ? 58 : 44, moves < 6 && busy !== "party" ? (Math.sin(t * 8) > 0 ? "#ff5b6e" : "#ffffff") : "#ffffff", "");
      label(g, "moves", mx, my + (side ? 40 : 30), 15, "#c9c0e8", "");
      const items: { a: (px: number, py: number) => void; n: string; ok: boolean }[] = [];
      if (goal) items.push({ a: (px, py) => label(g, "★", px, py, 34, "#ffd21c", ""), n: score >= goal ? "" : String(goal - score), ok: score >= goal });
      want.forEach((q) => items.push({ a: (px, py) => g.drawImage(art(q.k, 0, 40), px - 20, py - 20, 40, 40), n: String(Math.max(0, q.n)), ok: q.n <= 0 }));
      if (ice.some((c) => c.some(Boolean)) || iceLeft > 0 || (h.level - 1) % 4 >= 2) items.push({ a: (px, py) => {
        rr(g, px - 16, py - 16, 32, 32, 7);
        g.fillStyle = "rgba(190,236,255,.9)";
        g.fill();
        g.strokeStyle = "#fff";
        g.stroke();
      }, n: String(iceLeft), ok: iceLeft <= 0 });
      items.forEach((q, i) => {
        const px = side ? x + 40 : x + 150 + i * 118, py = side ? y + 138 + i * 52 : y + th / 2;
        q.a(px, py);
        label(g, q.ok ? "Done" : q.n, px + 30, py + 2, q.ok ? 18 : 24, q.ok ? "#7ee0a0" : "#ffffff", "", "left");
      });
    },
    poster() {
      shape = SHAPE[0];
      s = Math.ceil(Math.max(cv.w, cv.h) / 5.4);
      bx = Math.round(cv.w / 2 - s * 4);
      by = Math.round(cv.h / 2 - s * 4);
      const K = [[4, 0, 2, 5, 3, 1, 0, 4], [1, 3, 5, 0, 4, 2, 3, 1], [5, 2, 4, 1, 0, 3, 5, 2], [3, 0, 1, 2, 5, 4, 1, 0], [2, 4, 3, 0, 1, 5, 2, 3], [0, 1, 5, 4, 3, 2, 0, 5], [4, 3, 0, 2, 5, 1, 4, 2], [1, 5, 2, 3, 0, 4, 3, 1]];
      b = K.map((c, x) => c.map((k, y) => sweet(k, x, y)));
      b[3][3]!.sp = 4;
      b[4][4]!.sp = 1;
      b[4][2]!.sp = 3;
      b[2][4]!.sp = 2;
      ice = K.map((c) => c.map(() => 0));
      beams = [];
      bits.list = [];
      gone = new Set();
      sel = tip = null;
      const c = h.clean;
      h.clean = true;
      this.draw(0);
      h.clean = c;
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
