import { Bits, Canvas2, label, rr, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { clamp, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 92, root: 38, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 2, -1, 4, -1, 2, -1, 5, -1, 4, -1, 2, -1, -1, -1], beat: "soft" };

/** Table top, table bottom, board, then a colour for each step from 2. */
const SKIN: Record<string, [string, string, string, string[]]> = {
  classic: ["#fff3e0", "#ffcf9a", "#a88a74", ["#fff6e6", "#ffe6b8", "#ffb36a", "#ff8f4a", "#ff6a48", "#f5433a", "#ffd23f", "#ffc21a", "#8fd14f", "#35b86a", "#1fa8c8", "#2f6fe8", "#8a4bff", "#e23fb8"]],
  ocean: ["#d8f6ff", "#6fc4ea", "#3f7ea8", ["#f2fdff", "#c9f2ff", "#8fe0f5", "#4fc6ea", "#2aa4e0", "#2a7be0", "#4a5be8", "#7a4fe8", "#1fc4a4", "#12a07c", "#ffd23f", "#ff9a3c", "#ff5f5f", "#d83f9a"]],
  berry: ["#ffe6f2", "#ff9ec4", "#a85a80", ["#fff5fa", "#ffdcea", "#ffb0d0", "#ff86b4", "#f55a98", "#d8387c", "#b04be0", "#7f4bf0", "#4b6bf5", "#3fa8f5", "#2fc8b0", "#7fd04a", "#ffc93c", "#ff7a3c"]],
  night: ["#2a2660", "#0e0c2a", "#3a356e", ["#565094", "#6a62b8", "#3f7ae0", "#2fa0f0", "#22c8d8", "#22d89a", "#8ae04a", "#f5dc3a", "#ffae2a", "#ff7a3a", "#ff4a5a", "#ff3fa0", "#d04bff", "#ffffff"]],
};
interface T { v: number; x: number; y: number; fx: number; fy: number; pop: number; born: number; dead?: boolean }
type Dir = 0 | 1 | 2 | 3;
const D: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Slide a plain board one way. Returns the board, points and whether anything moved. */
function slide(b: number[], d: Dir): [number[], number, boolean] {
  const o = Array<number>(16).fill(0);
  let pts = 0, moved = false;
  for (let i = 0; i < 4; i++) {
    const idx = [0, 1, 2, 3].map((j) => (d === 0 ? i * 4 + j : d === 1 ? i * 4 + 3 - j : d === 2 ? j * 4 + i : (3 - j) * 4 + i)), q = idx.map((k) => b[k]).filter(Boolean), r: number[] = [];
    for (let j = 0; j < q.length; j++) if (q[j] === q[j + 1]) {
      r.push(q[j] + 1);
      pts += 2 ** (q[j] + 1);
      j++;
    } else r.push(q[j]);
    idx.forEach((k, j) => {
      o[k] = r[j] ?? 0;
      if (o[k] !== b[k]) moved = true;
    });
  }
  return [o, pts, moved];
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons();
  let tiles: T[] = [], k = 1, score = 0, past: { b: number[]; s: number }[] = [], undos = 3, t = 0, pace = 0, top = 1, next: Dir | -1 = -1, lost = 0, plus: { n: number; t: number; x: number; y: number }[] = [];
  const board = () => {
    const b = Array<number>(16).fill(0);
    tiles.forEach((q) => !q.dead && (b[q.y * 4 + q.x] = q.v));
    return b;
  };
  function area() {
    if (h.clean) {
      const W = Math.min(cv.w, cv.h) - 24;
      return { W, s: (W - 12) / 4, x: (cv.w - W) / 2, y: (cv.h - W) / 2, wide: cv.w > cv.h * 1.1 };
    }
    const W = Math.min(cv.w - 24, cv.h - 82, 560), wide = cv.w > cv.h * 1.1;
    return { W, s: (W - 12) / 4, x: (cv.w - W) / 2, y: wide ? 60 + (cv.h - 70 - W) / 2 : 62 + (cv.h - 62 - 74 - W) * 0.42, wide };
  }
  function spawn() {
    const b = board(), free = b.flatMap((v, i) => (v ? [] : [i]));
    if (!free.length) return;
    const i = free[Math.floor(Math.random() * free.length)];
    tiles.push({ v: Math.random() < 0.9 ? 1 : 2, x: i % 4, y: Math.floor(i / 4), fx: i % 4, fy: Math.floor(i / 4), pop: 0, born: 0 });
  }
  function move(d: Dir) {
    const b = board(), [, pts, ok] = slide(b, d);
    if (!ok) return false;
    past.push({ b, s: score });
    if (past.length > 8) past.shift();
    tiles = tiles.filter((q) => !q.dead);
    tiles.forEach((q) => ((q.fx = q.x), (q.fy = q.y)));
    k = 0;
    const [dx, dy] = D[d], at = (x: number, y: number) => tiles.find((q) => !q.dead && q.x === x && q.y === y), A = area();
    const done = new Set<T>();
    for (let n = 0; n < 16; n++) {
      const x = dx > 0 ? 3 - (n % 4) : n % 4, y = dy > 0 ? 3 - Math.floor(n / 4) : Math.floor(n / 4), q = at(x, y);
      if (!q) continue;
      let nx = x, ny = y;
      while (nx + dx >= 0 && nx + dx < 4 && ny + dy >= 0 && ny + dy < 4) {
        const o = at(nx + dx, ny + dy);
        if (!o) {
          nx += dx;
          ny += dy;
          continue;
        }
        if (o.v === q.v && !done.has(o)) {
          o.v++;
          done.add(o);
          q.dead = true;
          q.x = o.x;
          q.y = o.y;
          o.pop = 1;
          top = Math.max(top, o.v);
          bits.burst(A.x + 6 + (o.x + 0.5) * A.s, A.y + 6 + (o.y + 0.5) * A.s, [(SKIN[h.skin] ?? SKIN.classic)[3][Math.min(o.v - 1, 13)], "#ffffff"], 3 + o.v, 90 + o.v * 18, 4, { life: 0.5 });
          if (o.v >= 7) h.coin(o.v - 6);
          if (o.v === 11) h.toast("2048! Keep going", true);
        }
        break;
      }
      if (!q.dead) {
        q.x = nx;
        q.y = ny;
      }
    }
    if (pts) {
      score += pts;
      h.score(score);
      plus.push({ n: pts, t: 0, x: cv.w / 2, y: A.y - 4 });
      h.sound.tone(220 * 2 ** (Math.min(12, Math.log2(pts)) / 6), 0.12, { type: "triangle", vol: 0.25 });
      if (pts >= 256) {
        cv.shake = 7;
        h.sound.coin(8);
      }
    } else h.sound.noise(0.05, { f: 900, vol: 0.14 });
    spawn();
    return true;
  }
  /** Look a few slides ahead and keep the biggest tile in a corner. */
  const W8 = [64, 32, 16, 8, 1, 2, 3, 6, 0.5, 0.4, 0.3, 0.2, 0, 0, 0, 0];
  const worth = (b: number[]) => b.reduce((a, v, i) => a + (v ? 2 ** v * W8[i] : 220), 0);
  function look(b: number[], n: number): number {
    let best = -1;
    for (const d of [0, 1, 2, 3] as Dir[]) {
      const [o, p, ok] = slide(b, d);
      if (!ok) continue;
      let v = p * 8;
      if (n <= 0) v += worth(o);
      else {
        const f = o.flatMap((q, i) => (q ? [] : [i])), some = f.length > 4 ? f.filter((_, i) => i % Math.ceil(f.length / 4) === 0) : f;
        v += some.reduce((a, i) => {
          const c = [...o];
          c[i] = 1;
          return a + look(c, n - 1);
        }, 0) / some.length;
      }
      if (v > best) best = v;
    }
    return best < 0 ? -50000 : best;
  }
  function think(): Dir | -1 {
    const b = board();
    let best: Dir | -1 = -1, top2 = -1e9;
    for (const d of [0, 2, 1, 3] as Dir[]) {
      const [o, p, ok] = slide(b, d);
      if (!ok) continue;
      const v = p * 8 + look(o, 1) - (d === 3 ? 400 : 0);
      if (v > top2) {
        top2 = v;
        best = d;
      }
    }
    return best;
  }
  function tile(v: number, px: number, py: number, s: number, z = 1) {
    const g = cv.g, c = (SKIN[h.skin] ?? SKIN.classic)[3][Math.min(v - 1, 13)], w = (s - 10) * z, n = String(2 ** v), lum = parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5), 16) * 0.11;
    rr(g, px - w / 2, py - w / 2 + s * 0.045, w, w, s * 0.15);
    g.fillStyle = shade(c, -0.3);
    g.fill();
    rr(g, px - w / 2, py - w / 2, w, w - s * 0.02, s * 0.15);
    const gr = g.createLinearGradient(0, py - w / 2, 0, py + w / 2);
    gr.addColorStop(0, shade(c, 0.22));
    gr.addColorStop(1, c);
    g.fillStyle = gr;
    g.fill();
    rr(g, px - w * 0.4, py - w * 0.43, w * 0.8, w * 0.16, w * 0.08);
    g.fillStyle = "rgba(255,255,255,.28)";
    g.fill();
    label(g, n, px, py + w * 0.05, w * [0.52, 0.52, 0.42, 0.33, 0.27, 0.22][Math.min(n.length, 6) - 1], lum > 168 ? "#5a3f34" : "#ffffff", "");
  }
  return {
    reset() {
      tiles = [];
      score = t = pace = lost = 0;
      top = 1;
      k = 1;
      undos = 3;
      past = [];
      plus = [];
      next = -1;
      bits.list = [];
      spawn();
      spawn();
      h.score(0);
    },
    update(dt) {
      t += dt;
      k = Math.min(1, k + dt * 8.5);
      bits.update(dt);
      tiles.forEach((q) => {
        q.born = Math.min(1, q.born + (k >= 1 ? dt * 7 : 0));
        if (k >= 0.7) q.pop = Math.max(0, q.pop - dt * 5);
      });
      if (k >= 1) tiles = tiles.filter((q) => !q.dead);
      plus = plus.filter((p) => (p.t += dt) < 0.8);
      if (lost) {
        if ((lost += dt) > 1.1) {
          lost = 0;
          h.over("No more moves");
        }
        return;
      }
      h.stat(`Best tile ${2 ** top}`);
      const i = h.input;
      if (!h.auto) {
        if ((i.pressed && btn.at(i.x, i.y) === "undo") || i.hit("KeyZ")) {
          const p = past.pop();
          if (!p || undos <= 0) return;
          undos--;
          score = p.s;
          h.score(score);
          tiles = p.b.flatMap((v, n) => (v ? [{ v, x: n % 4, y: Math.floor(n / 4), fx: n % 4, fy: Math.floor(n / 4), pop: 0.5, born: 1 }] : []));
          h.sound.whoosh();
          return;
        }
        const s = i.swipe, d: Dir | -1 = i.hit("ArrowLeft", "KeyA") || s === "left" ? 0 : i.hit("ArrowRight", "KeyD") || s === "right" ? 1 : i.hit("ArrowUp", "KeyW") || s === "up" ? 2 : i.hit("ArrowDown", "KeyS") || s === "down" ? 3 : -1;
        if (d >= 0) next = d;
      } else if ((pace += dt) > 0.24) {
        pace = 0;
        next = think();
      }
      if (next >= 0 && k >= 1) {
        const d = next as Dir;
        next = -1;
        if (!move(d)) return;
        const b = board();
        if (b.every(Boolean) && ([0, 1, 2, 3] as Dir[]).every((q) => !slide(b, q)[2])) {
          lost = 0.01;
          h.sound.thud(1);
        }
      }
    },
    draw(dt) {
      const g = cv.g, S = SKIN[h.skin] ?? SKIN.classic, { W, s, x, y, wide } = area();
      cv.begin(dt);
      cv.sky([[0, S[0]], [1, S[1]]]);
      for (let i = 0; i < 14; i++) {
        const z = 40 + ((i * 53) % 70), px = (i * 211.7) % cv.w, py = ((i * 131.3 - t * 9) % (cv.h + 160) + cv.h + 160) % (cv.h + 160) - 80;
        g.save();
        g.translate(px, py);
        g.rotate(i + t * 0.05);
        rr(g, -z / 2, -z / 2, z, z, z * 0.2);
        g.fillStyle = h.skin === "night" ? "rgba(255,255,255,.04)" : "rgba(255,255,255,.3)";
        g.fill();
        g.restore();
      }
      rr(g, x, y + 7, W, W, s * 0.2);
      g.fillStyle = shade(S[2], -0.35);
      g.fill();
      rr(g, x, y, W, W, s * 0.2);
      g.fillStyle = S[2];
      g.fill();
      for (let i = 0; i < 16; i++) {
        rr(g, x + 11 + (i % 4) * s, y + 11 + Math.floor(i / 4) * s, s - 10, s - 10, s * 0.15);
        g.fillStyle = h.skin === "night" ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.2)";
        g.fill();
      }
      const e = k * k * (3 - 2 * k), at = (q: T) => [x + 6 + (q.fx + (q.x - q.fx) * e + 0.5) * s, y + 6 + (q.fy + (q.y - q.fy) * e + 0.5) * s] as const;
      for (const q of [...tiles].sort((a, b) => +!!b.dead - +!!a.dead)) {
        const [px, py] = at(q), b = q.born, z = b < 1 ? b * (1 + Math.sin(b * Math.PI) * 0.25) : 1 + Math.sin(q.pop * Math.PI) * 0.16;
        if (z > 0.02) tile(q.dead || k >= 0.7 || !q.pop ? q.v : q.v - 1, px, py, s, z);
      }
      bits.draw(g);
      for (const p of plus) {
        g.globalAlpha = 1 - p.t / 0.8;
        label(g, `+${p.n}`, p.x, Math.max(78, p.y) - p.t * 30 + 20, 30, "#ffffff");
        g.globalAlpha = 1;
      }
      btn.clear();
      if (h.clean || h.phase !== "play" || h.auto) return;
      const on = undos > 0 && past.length > 0;
      if (wide) btn.add(cv, "undo", `Undo ${undos}`, clamp(x + W + 16, 0, cv.w - 104), cv.h - 64, 92, 44, on ? "#2f8bff" : "");
      else btn.add(cv, "undo", `Undo ${undos}`, cv.w / 2 - 60, Math.min(cv.h - 58, y + W + 20), 120, 46, on ? "#2f8bff" : "");
    },
    poster() {
      const s = Math.min(cv.w, cv.h) * 0.47, x = cv.w / 2 - s, y = cv.h / 2 - s;
      cv.begin(0);
      cv.sky([[0, "#c9a890"], [1, "#8f705c"]]);
      [11, 10, 5, 8].forEach((v, i) => tile(v, x + ((i % 2) + 0.5) * s, y + (Math.floor(i / 2) + 0.5) * s, s));
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
