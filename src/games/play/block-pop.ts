import { Bits, Canvas2, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { clamp, ease, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 96, root: 36, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 2, -1, 1, -1, -1, 2, 3, -1, 2, -1, 1, -1, -1, -1], beat: "soft" };

const N = 8;
const PALS: Record<string, string[]> = {
  candy: ["#ff4f6d", "#ff9f1c", "#ffd23f", "#2fcf74", "#2fa8ff", "#8a5bff", "#ff6fd0"],
  ocean: ["#0fa3b1", "#2f6df6", "#5cc9f5", "#13d6a6", "#6f7bff", "#ff8f6b", "#ffd27a"],
  sunset: ["#ff3d5a", "#ff7a1a", "#ffb01f", "#f25fa0", "#b04bff", "#ff9d7a", "#ffe08a"],
  jungle: ["#3da34c", "#a4d037", "#ffc21a", "#e8743b", "#1fa98f", "#77c94b", "#d94f70"],
};
type Shape = [number, number][];
const S = (rows: string): Shape => rows.split("/").flatMap((r, y) => [...r].flatMap((c, x) => (c === "x" ? [[x, y] as [number, number]] : [])));
const SHAPES = ["x", "xx", "x/x", "xxx", "x/x/x", "xxxx", "x/x/x/x", "xxxxx", "x/x/x/x/x", "xx/xx", "xx/xx", "xxx/xxx/xxx", "xxx/xxx", "xx/xx/xx", "x./xx", ".x/xx", "xx/x.", "xx/.x", "x../xxx", "..x/xxx", "xxx/x..", "xxx/..x", "x./x./xx", ".x/.x/xx", "xx/x./x.", "xx/.x/.x", ".x./xxx", "xxx/.x.", "x./xx/x.", ".x/xx/.x", "xx./.xx", ".xx/xx.", "x../x../xxx", "xxx/..x/..x"].map(S);
interface Piece {
  s: Shape;
  c: number;
  w: number;
  h: number;
  x: number;
  y: number;
  k: number;
}
interface Pop {
  x: number;
  y: number;
  c: string;
  t: number;
}

const DREAM = { ...PLACES.night, sky: [[0, "#2436a8"], [0.55, "#6a5be8"], [1, "#ff9ad0"]] as [number, string][], clouds: "#8f8bff", ridges: [{ par: 0.08, base: 0.7, amp: 0.05, color: "#7f74ee", deco: "domes" as const }, { par: 0.2, base: 0.86, amp: 0.04, color: "#5546c4", deco: "domes" as const }] };
export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const land = new Scenery(DREAM, 8);
  const bits = new Bits();
  let grid: number[][] = [], tray: (Piece | null)[] = [], drag = -1, pops: Pop[] = [], score = 0, shown = 0, streak = 0, dead = false, t = 0, cell = 40, bx = 0, by = 0, tx: [number, number][] = [], tk = 0.5, botT = 0, botTo: { i: number; x: number; y: number } | null = null, fillT = 0, best = 0, squash: number[][] = [];
  let gx = -1, gy = -1;
  const pal = () => PALS[h.skin] ?? PALS.candy;

  function layout() {
    const wide = cv.w > cv.h * 1.05;
    const top = 62;
    if (wide) {
      cell = Math.min((cv.h - top - 26) / N, (cv.w * 0.6) / N);
      const total = cell * N + 40 + cell * 3.4;
      bx = (cv.w - total) / 2;
      by = top + (cv.h - top - cell * N) / 2 - 4;
      const x = bx + cell * N + 40 + cell * 1.7;
      tx = [0, 1, 2].map((i) => [x, by + cell * N * ((i + 0.5) / 3)]);
      tk = 0.5;
    } else {
      cell = Math.min((cv.w - 28) / N, (cv.h - top - 30) / (N + 3.3));
      bx = (cv.w - cell * N) / 2;
      by = top + 6;
      tx = [0, 1, 2].map((i) => [cv.w * ((i + 0.5) / 3), by + cell * N + (cv.h - by - cell * N) * 0.48]);
      tk = Math.min(0.56, cv.w / 3 / (cell * 5.2));
    }
  }
  const fits = (g: number[][], s: Shape, x: number, y: number) => s.every(([a, b]) => x + a >= 0 && x + a < N && y + b >= 0 && y + b < N && g[y + b][x + a] < 0);
  const spots = (g: number[][], s: Shape) => {
    const o: [number, number][] = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(g, s, x, y)) o.push([x, y]);
    return o;
  };
  const lines = (g: number[][]) => ({ r: g.flatMap((r, i) => (r.every((v) => v >= 0) ? [i] : [])), c: [...Array(N).keys()].filter((x) => g.every((r) => r[x] >= 0)) });
  function mk(s: Shape): Piece {
    return { s, c: Math.floor(rand(0, 7)), w: Math.max(...s.map((p) => p[0])) + 1, h: Math.max(...s.map((p) => p[1])) + 1, x: 0, y: 0, k: 0 };
  }
  /** Deal three pieces that can all be placed in turn, leaning towards ones that clear lines. */
  function deal() {
    const g = grid.map((r) => [...r]);
    tray = [0, 1, 2].map(() => {
      for (let k = 0; k < 40; k++) {
        let s = pick(SHAPES);
        if (Math.random() < 0.4)
          for (let j = 0; j < 14; j++) {
            const q = pick(SHAPES);
            if (spots(g, q).some(([x, y]) => clears(g, q, x, y))) {
              s = q;
              break;
            }
          }
        const o = spots(g, s);
        if (!o.length) continue;
        const good = o.filter(([x, y]) => clears(g, s, x, y));
        const [x, y] = pick(good.length ? good : o);
        put(g, s, x, y);
        return mk(s);
      }
      return mk(SHAPES[0]);
    });
    tray = tray.sort(() => Math.random() - 0.5);
    tray.forEach((p, i) => {
      p!.x = tx[i][0] + (cv.w > cv.h ? 160 : 0);
      p!.y = tx[i][1] + (cv.w > cv.h ? 0 : 140);
    });
  }
  function put(g: number[][], s: Shape, x: number, y: number, c = 0) {
    s.forEach(([a, b]) => (g[y + b][x + a] = c));
    const l = lines(g);
    l.r.forEach((r) => g[r].fill(-1));
    l.c.forEach((q) => g.forEach((r) => (r[q] = -1)));
    return l;
  }
  function clears(g: number[][], s: Shape, x: number, y: number) {
    const q = g.map((r) => [...r]);
    const l = put(q, s, x, y);
    return l.r.length + l.c.length;
  }
  function drop(i: number, x: number, y: number) {
    const p = tray[i]!;
    const before = grid.map((r) => [...r]);
    p.s.forEach(([a, b]) => {
      before[y + b][x + a] = p.c;
      squash[y + b][x + a] = 1;
    });
    const l = put(grid, p.s, x, y, p.c);
    tray[i] = null;
    score += p.s.length;
    const n = l.r.length + l.c.length;
    h.sound.thud(0.5);
    if (n) {
      streak++;
      const gain = n * n * 10 * Math.min(streak, 8);
      score += gain;
      const cells = new Set<number>();
      l.r.forEach((r) => [...Array(N).keys()].forEach((q) => cells.add(r * N + q)));
      l.c.forEach((q) => [...Array(N).keys()].forEach((r) => cells.add(r * N + q)));
      cells.forEach((k) => {
        const cx = k % N, cy = Math.floor(k / N);
        const c = pal()[before[cy][cx]];
        const X = bx + (cx + 0.5) * cell, Y = by + (cy + 0.5) * cell;
        pops.push({ x: X, y: Y, c, t: -Math.hypot(cx - x, cy - y) * 0.028 });
        bits.burst(X, Y, [c, shade(c, 0.5)], 5, 260, cell * 0.13, { kind: "chip", grav: 800, up: 120 });
      });
      const mx = bx + (x + p.w / 2) * cell, my = by + (y + p.h / 2) * cell;
      bits.text(clamp(mx, 60, cv.w - 60), my - 10, `+${gain}`, "#ffe37a", 34);
      cv.shake = 3 + n * 3;
      for (let k = 0; k < n + 1; k++) window.setTimeout(() => h.sound.pop(streak * 2 + k * 4), k * 70);
      if (n > 1 || streak > 2) h.toast(streak > 2 ? `Combo x${streak}` : ["", "", "Double!", "Triple!", "Quad!!"][n] ?? "Unreal!!", true);
      h.coin(n);
      if (grid.every((r) => r.every((v) => v < 0))) {
        score += 300;
        h.toast("Board clear! +300", true);
        h.coin(10);
        h.sound.winner();
      }
    } else if (tray.every((q) => !q) || Math.random() < 0.34) streak = 0;
    h.score(score);
    h.stat(streak > 1 ? `Combo x${streak}` : "");
    if (tray.every((q) => !q)) deal();
    if (!tray.some((q) => q && spots(grid, q.s).length)) {
      dead = true;
      fillT = 0;
      h.over("No room left!");
    }
  }
  function block(g: Ctx, x: number, y: number, s: number, c: string, a = 1) {
    g.globalAlpha = a;
    const p = s * 0.04, w = s - p * 2, r = s * 0.2;
    rr(g, x + p, y + p, w, w, r);
    g.fillStyle = shade(c, -0.32);
    g.fill();
    rr(g, x + p, y + p, w, w - s * 0.1, r);
    const q = g.createLinearGradient(0, y, 0, y + s);
    q.addColorStop(0, shade(c, 0.3));
    q.addColorStop(0.5, c);
    q.addColorStop(1, shade(c, -0.14));
    g.fillStyle = q;
    g.fill();
    rr(g, x + p + s * 0.14, y + p + s * 0.12, w - s * 0.28, w - s * 0.38, r * 0.7);
    g.fillStyle = "rgba(255,255,255,.14)";
    g.fill();
    rr(g, x + p + s * 0.13, y + p + s * 0.08, w - s * 0.42, s * 0.1, s * 0.05);
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fill();
    g.globalAlpha = 1;
  }
  const lift = () => (h.input.touch ? cell * 1.9 : 0);
  function target(p: Piece) {
    const x = Math.round((p.x - bx) / cell - p.w / 2), y = Math.round((p.y - by) / cell - p.h / 2);
    return fits(grid, p.s, x, y) ? [x, y] : null;
  }
  return {
    reset() {
      grid = Array.from({ length: N }, () => Array(N).fill(-1));
      squash = Array.from({ length: N }, () => Array(N).fill(0));
      pops = [];
      bits.list = [];
      score = shown = streak = t = 0;
      dead = false;
      drag = -1;
      botTo = null;
      botT = 0.6;
      best = h.best;
      // A light scatter so the first clears come quickly.
      for (let i = 0; i < 9; i++) grid[Math.floor(rand(0, N))][Math.floor(rand(0, N))] = Math.floor(rand(0, 7));
      deal();
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      shown += (score - shown) * ease(8, dt);
      pops.forEach((p) => (p.t += dt * 3.4));
      pops = pops.filter((p) => p.t < 1);
      squash.forEach((r) => r.forEach((v, i) => (r[i] = Math.max(0, v - dt * 5))));
      if (dead) {
        fillT += dt;
        return;
      }
      if (h.auto) {
        if (!botTo && (botT -= dt) < 0) {
          let bs = -1e9;
          tray.forEach((p, i) => {
            if (p)
              for (const [x, y] of spots(grid, p.s)) {
                const g = grid.map((r) => [...r]);
                const l = put(g, p.s, x, y);
                let holes = 0, edge = 0;
                for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
                  if (g[b][a] >= 0) continue;
                  const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([c, d]) => (g[b + d]?.[a + c] ?? 0) >= 0).length;
                  if (nb >= 3) holes++;
                  edge += nb;
                }
                const sc = (l.r.length + l.c.length) * 30 - holes * 9 - edge * 0.8 + Math.random();
                if (sc > bs) {
                  bs = sc;
                  botTo = { i, x, y };
                }
              }
          });
          if (botTo) drag = (botTo as { i: number }).i;
        }
        if (botTo && drag >= 0) {
          const p = tray[drag]!;
          const X = bx + (botTo.x + p.w / 2) * cell, Y = by + (botTo.y + p.h / 2) * cell;
          p.x += (X - p.x) * ease(9, dt);
          p.y += (Y - p.y) * ease(9, dt);
          if (Math.hypot(X - p.x, Y - p.y) < 3) {
            const b = botTo;
            botTo = null;
            drag = -1;
            botT = 0.22;
            drop(b.i, b.x, b.y);
          }
        }
      } else {
        const i = h.input;
        if (i.pressed && drag < 0) {
          const slot = tx.findIndex(([x, y], k) => tray[k] && Math.abs(i.x - x) < cell * 1.75 && Math.abs(i.y - y) < cell * 1.5);
          if (slot >= 0) {
            drag = slot;
            h.sound.click();
          }
        }
        if (drag >= 0) {
          const p = tray[drag]!;
          p.x += (i.x - p.x) * ease(40, dt);
          p.y += (i.y - lift() - p.y) * ease(40, dt);
          if (i.released) {
            p.x = i.x;
            p.y = i.y - lift();
            const q = target(p);
            const d = drag;
            drag = -1;
            if (q) drop(d, q[0], q[1]);
            else h.sound.tone(200, 0.12, { vol: 0.12, to: 140 });
          }
        }
      }
      tray.forEach((p, i) => {
        if (!p) return;
        const on = i === drag;
        p.k += ((on ? 1 : 0) - p.k) * ease(16, dt);
        if (!on) {
          p.x += (tx[i][0] - p.x) * ease(12, dt);
          p.y += (tx[i][1] - p.y) * ease(12, dt);
        }
      });
      gx = gy = -1;
      if (drag >= 0 && tray[drag]) {
        const q = target(tray[drag]!);
        if (q) [gx, gy] = q;
      }
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      land.draw(cv, t * 10, t);
      vignette(cv, 0.42, "20,12,70");
      const W = cell * N;
      rr(g, bx - 11, by - 7, W + 22, W + 22, 20);
      g.fillStyle = "#1a2563";
      g.fill();
      rr(g, bx - 11, by - 11, W + 22, W + 22, 20);
      g.fillStyle = "#24327f";
      g.fill();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        rr(g, bx + x * cell + cell * 0.04, by + y * cell + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.18);
        g.fillStyle = "#17215a";
        g.fill();
        g.fillStyle = "rgba(255,255,255,.07)";
        g.fillRect(bx + x * cell + cell * 0.16, by + y * cell + cell * 0.93, cell * 0.68, 1.5);
      }
      const p = drag >= 0 ? tray[drag] : null;
      let hot: ReturnType<typeof lines> | null = null;
      if (p && gx >= 0) {
        const q = grid.map((r) => [...r]);
        p.s.forEach(([a, b]) => (q[gy + b][gx + a] = 0));
        hot = lines(q);
      }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const v = grid[y][x];
        if (v < 0) continue;
        const lit = hot && (hot.r.includes(y) || hot.c.includes(x));
        const k = 1 + Math.sin(squash[y][x] * Math.PI) * 0.12;
        const c = dead && fillT * 14 > N - y ? "#7b84a8" : lit ? pal()[p!.c] : pal()[v];
        block(g, bx + (x + 0.5 - k / 2) * cell, by + (y + 0.5 - k / 2) * cell, cell * k, c);
        if (lit) {
          rr(g, bx + x * cell + 2, by + y * cell + 2, cell - 4, cell - 4, cell * 0.2);
          g.fillStyle = `rgba(255,255,255,${0.25 + Math.sin(t * 12) * 0.12})`;
          g.fill();
        }
      }
      if (p && gx >= 0) p.s.forEach(([a, b]) => block(g, bx + (gx + a) * cell, by + (gy + b) * cell, cell, pal()[p.c], 0.42));
      for (const q of pops) {
        if (q.t < 0) {
          block(g, q.x - cell / 2, q.y - cell / 2, cell, "#ffffff");
          continue;
        }
        const s = cell * (1 + q.t * 0.35) * (1 - q.t);
        block(g, q.x - s / 2, q.y - s / 2, s, q.c, 1 - q.t);
      }
      tray.forEach((q, i) => {
        if (!q || i === drag) return;
        const can = spots(grid, q.s).length > 0;
        piece(q, can ? 1 : 0.35);
      });
      if (p) piece(p, 1);
      function piece(q: Piece, a: number) {
        const s = cell * (tk + (1 - tk) * q.k);
        if (q.k > 0.4) {
          g.fillStyle = "rgba(0,0,0,.22)";
          q.s.forEach(([u, v]) => {
            rr(g, q.x + (u - q.w / 2) * s + 5, q.y + (v - q.h / 2) * s + 12, s * 0.94, s * 0.94, s * 0.2);
            g.fill();
          });
        }
        q.s.forEach(([u, v]) => block(g, q.x + (u - q.w / 2) * s, q.y + (v - q.h / 2) * s, s, pal()[q.c], a));
      }
      bits.draw(g);
      if (h.phase === "play" && best > 0 && score > best) label(g, "NEW BEST!", cv.w / 2, by - 24, 17, "#ffe37a");
    },
    poster() {
      const m = ["........", "44......", "446..11.", "66633111", "0063.553", "00333553", "2222.553", "11144466"];
      grid = m.map((r) => [...r].map((c) => (c === "." ? -1 : +c)));
      tray = [null, null, null];
      cv.shake = 0;
      const s = Math.min(cv.w, cv.h);
      cell = s / 7.1;
      bx = (cv.w - cell * N) / 2 + cell * 0.1;
      by = cv.h - cell * 6.55;
      bits.list = [];
      const p = mk(S("x./x./xx"));
      p.c = 2;
      p.k = 1;
      p.x = cv.w / 2 + cell * 0.6;
      p.y = by + cell * 1.05;
      tray[0] = p;
      drag = 0;
      gx = -1;
      for (let i = 0; i < 6; i++) bits.burst(rand(0.1, 0.9) * cv.w, by + rand(-0.5, 2) * cell, pal(), 9, 500, cell * 0.14, { kind: "chip", grav: 0 });
      bits.update(0.12);
      this.draw(0);
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
