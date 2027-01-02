import { Bits, Canvas2, label, rr, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { clamp, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { PICTURES } from "./picture-list";

export const music: Track = { bpm: 78, root: 40, mood: "major", chords: [0, 2, 5, 3], lead: [0, -1, -1, 4, -1, -1, 2, -1, -1, 5, -1, -1, 4, -1, -1, -1], beat: "soft" };

/** Paper, ink, filled square, backdrop top and bottom. */
const SKIN: Record<string, [string, string, string, string, string]> = { classic: ["#fffdf7", "#2b2350", "#3a3468", "#7f9bff", "#3f48b0"], mint: ["#f6fffb", "#12443a", "#17806a", "#7fe0c4", "#1f7a70"], peach: ["#fffaf5", "#54261c", "#d85a3a", "#ffc49a", "#d8605a"], night: ["#2c2950", "#efeaff", "#9a8cff", "#2a2560", "#0e0c28"] };
const clue = (q: boolean[]) => {
  const o = q.map((v) => (v ? "1" : " ")).join("").split(" ").filter(Boolean).map((v) => v.length);
  return o.length ? o : [0];
};

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons();
  let N = 5, pic = PICTURES[0], sol: boolean[] = [], rows: number[][] = [], cols: number[][] = [], put: number[] = [], pop: number[] = [], miss = 0, mode = 1, stroke: { v: number; axis: number; x: number; y: number } | null = null, cx = 0, cy = 0, keyed = false, done = 0, t = 0, pace = 0, hurt = 0, hints = 0;
  function area() {
    const wide = cv.w > cv.h * 1.1, k = N === 5 ? 1.7 : N < 9 ? 2.1 : 2.5, bare = h.clean, aw = bare ? cv.w - 14 : wide ? cv.w - 190 : cv.w - 14, ah = bare ? cv.h - 14 : wide ? cv.h - 68 : cv.h - 200, s = Math.min(aw / (N + k), ah / (N + k), 62), W = s * (N + k);
    return { wide, s, k: k * s, x: (wide && !bare ? (cv.w - 170 - W) / 2 : (cv.w - W) / 2 - 2) + k * s, y: (bare ? 5 : 58) + Math.max(0, (ah - W) / 2) + k * s };
  }
  const line = (r: boolean, i: number) => Array.from({ length: N }, (_, j) => (r ? i * N + j : j * N + i)), full = (q: number[]) => q.every((k) => !sol[k] || put[k] === 1);
  function mark(k: number, v: number) {
    const { s, x, y } = area(), px = x + ((k % N) + 0.5) * s, py = y + (Math.floor(k / N) + 0.5) * s;
    if (v === 1 && !sol[k]) {
      put[k] = 3;
      pop[k] = 1;
      miss++;
      hurt = 1;
      cv.shake = 7;
      stroke = null;
      h.sound.tone(150, 0.2, { type: "sawtooth", vol: 0.07, to: 90 });
      if (miss >= 3) h.over("Three wrong squares");
      return;
    }
    put[k] = v;
    pop[k] = 1;
    h.sound.tone(v === 1 ? 420 + (k % N) * 24 : 300, 0.05, { type: "triangle", vol: 0.16 });
    if (v !== 1) return;
    bits.burst(px, py, [(SKIN[h.skin] ?? SKIN.classic)[2], "#ffffff"], 3, 70, 2.5, { life: 0.35 });
    // A finished line crosses out its own gaps.
    for (const q of [line(true, Math.floor(k / N)), line(false, k % N)]) if (full(q)) {
      q.forEach((j) => !put[j] && ((put[j] = 2), (pop[j] = 0.6)));
      h.sound.pop(6);
    }
    if (sol.every((v2, j) => !v2 || put[j] === 1)) {
      done = 0.01;
      h.sound.winner();
      for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 15, 340, 7, { kind: "chip", life: 1.5 });
    }
  }
  return {
    reset() {
      pic = PICTURES[((h.level || 1) - 1) % PICTURES.length];
      N = pic[2].length;
      sol = [...pic[2].join("")].map((c) => c !== ".");
      rows = Array.from({ length: N }, (_, i) => clue(line(true, i).map((k) => sol[k])));
      cols = Array.from({ length: N }, (_, i) => clue(line(false, i).map((k) => sol[k])));
      put = Array(N * N).fill(0);
      pop = Array(N * N).fill(0);
      miss = done = t = pace = hurt = hints = cx = cy = 0;
      mode = 1;
      stroke = null;
      keyed = false;
      bits.list = [];
      h.stat(`Picture ${h.level}`);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      hurt = Math.max(0, hurt - dt * 2);
      pop = pop.map((p) => Math.max(0, p - dt * 4));
      if (done) {
        if ((done += dt) > 2.6) h.win(miss + hints === 0 ? 3 : miss + hints === 1 ? 2 : 1, `It is ${/^[AEIOU]/.test(pic[0]) ? "an" : "a"} ${pic[0].toLowerCase()}!`.replace("a cherries", "cherries"));
        return;
      }
      h.stat(`${Math.round((put.filter((v) => v === 1).length / sol.filter(Boolean).length) * 100)}%`);
      if (h.auto) {
        if ((pace += dt) < (N < 6 ? 0.2 : 0.13)) return;
        pace = 0;
        const k = sol.findIndex((v, j) => v && put[j] !== 1);
        if (k >= 0) mark(k, 1);
        return;
      }
      const i = h.input, A = area(), b = i.pressed ? btn.at(i.x, i.y) : "";
      if (b === "fill" || b === "cross" || i.hit("KeyX", "Tab")) {
        mode = b === "fill" ? 1 : b === "cross" ? 2 : 3 - mode;
        h.sound.pop(5);
        return;
      }
      if (b === "hint") {
        const k = sol.findIndex((v, j) => v && put[j] !== 1);
        hints++;
        if (k >= 0) mark(k, 1);
        return;
      }
      const dx = (i.hit("ArrowRight", "KeyD") ? 1 : 0) - (i.hit("ArrowLeft", "KeyA") ? 1 : 0), dy = (i.hit("ArrowDown", "KeyS") ? 1 : 0) - (i.hit("ArrowUp", "KeyW") ? 1 : 0);
      if (dx || dy) {
        keyed = true;
        cx = clamp(cx + dx, 0, N - 1);
        cy = clamp(cy + dy, 0, N - 1);
      }
      if (i.hit("Space", "Enter")) {
        const k = cy * N + cx;
        if (!put[k]) mark(k, mode);
        else if (put[k] === 2) mark(k, mode === 1 ? 1 : 0);
      }
      const gx = Math.floor((i.x - A.x) / A.s), gy = Math.floor((i.y - A.y) / A.s), on = gx >= 0 && gy >= 0 && gx < N && gy < N;
      if (i.pressed && on) {
        keyed = false;
        const k = gy * N + gx;
        stroke = { v: mode === 2 && put[k] === 2 ? 0 : mode, axis: 0, x: gx, y: gy };
      }
      if (!i.down) stroke = null;
      if (!stroke || !on) return;
      // A stroke keeps to the line it started on.
      if (!stroke.axis && (gx !== stroke.x || gy !== stroke.y)) stroke.axis = gx !== stroke.x ? 1 : 2;
      const k = (stroke.axis === 1 ? stroke.y : gy) * N + (stroke.axis === 2 ? stroke.x : gx), v = stroke.v;
      if (v === 0 ? put[k] === 2 : put[k] === 0) mark(k, v);
    },
    draw(dt) {
      const g = cv.g, [paper, ink, fill, top, low] = SKIN[h.skin] ?? SKIN.classic, { s, x, y, k: K, wide } = area(), W = s * N, e = clamp(done * 1.4 - 0.4, 0, 1);
      cv.begin(dt);
      cv.sky([[0, top], [1, low]]);
      g.fillStyle = "rgba(255,255,255,.07)";
      for (let i = 0; i < 24; i++) {
        const q = 20 + ((i * 37) % 50), a = ((i * 173.3 + t * 5) % (cv.w + 120)) - 60, b = (i * 97.7) % cv.h;
        rr(g, a, b, q, q, 8);
        g.fill();
      }
      rr(g, x - K - 6, y - K - 2, W + K + 14, W + K + 14, 20);
      g.fillStyle = "rgba(14,10,44,.35)";
      g.fill();
      rr(g, x - K - 6, y - K - 7, W + K + 14, W + K + 14, 20);
      g.fillStyle = paper;
      g.fill();
      // Clues.
      const gx = keyed ? cx : Math.floor((h.input.x - x) / s), gy = keyed ? cy : Math.floor((h.input.y - y) / s), hot = !h.auto && !done && gx >= 0 && gy >= 0 && gx < N && gy < N;
      for (let i = 0; i < N; i++) {
        for (const r of [true, false]) {
          const q = r ? rows[i] : cols[i], ok = full(line(r, i)), on = hot && i === (r ? gy : gx), p = i * s + s / 2;
          rr(g, r ? x - K - 1 : x + i * s + 1.5, r ? y + i * s + 1.5 : y - K - 2, r ? K - 2 : s - 3, r ? s - 3 : K - 1, s * 0.16);
          g.fillStyle = ok ? "rgba(60,200,120,.2)" : on ? "rgba(255,200,40,.5)" : h.skin === "night" ? "rgba(255,255,255,.07)" : "rgba(70,60,140,.09)";
          g.fill();
          const z = Math.min(s * 0.5, (K / Math.max(q.length, 2)) * 0.86), gap = Math.min(z * 1.08, (K - 4) / q.length);
          q.forEach((n, j) => {
            const o = (q.length - 1 - j) * gap + z * 0.62;
            label(g, String(n), r ? x - o - 2 : x + p, r ? y + p + 1 : y - o - 2, z, ok ? "#2fa866" : ink, "");
          });
        }
      }
      // Squares.
      for (let i = 0; i < N * N; i++) {
        const px = x + (i % N) * s, py = y + Math.floor(i / N) * s, v = put[i], p = pop[i];
        rr(g, px + 1, py + 1, s - 2, s - 2, s * 0.13 * (1 - e));
        g.fillStyle = h.skin === "night" ? "#3a3668" : "#e9e6f6";
        g.fill();
        if (v === 1) {
          const c = pic[1][pic[2][Math.floor(i / N)][i % N]] ?? fill, z = (s - 2 + e * 2.6) * (1 + Math.sin(p * Math.PI) * 0.16), late = clamp(done * 3 - 1 - ((i % N) + Math.floor(i / N)) * 0.08, 0, 1);
          rr(g, px + s / 2 - z / 2, py + s / 2 - z / 2, z, z, s * 0.13 * (1 - e));
          g.fillStyle = late > 0 ? c : fill;
          g.fill();
          if (!e) {
            rr(g, px + s * 0.14, py + s * 0.12, s * 0.72, s * 0.2, s * 0.08);
            g.fillStyle = "rgba(255,255,255,.16)";
            g.fill();
          }
        } else if (v >= 2 && !done) {
          const r = s * 0.17 * (1 + p * 0.5);
          g.strokeStyle = v === 3 ? "#ff3d4f" : h.skin === "night" ? "#6f68ad" : "#b0a8d0";
          g.lineWidth = v === 3 ? s * 0.11 : s * 0.07;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(px + s / 2 - r, py + s / 2 - r);
          g.lineTo(px + s / 2 + r, py + s / 2 + r);
          g.moveTo(px + s / 2 + r, py + s / 2 - r);
          g.lineTo(px + s / 2 - r, py + s / 2 + r);
          g.stroke();
        }
      }
      if (N > 5 && !done) {
        g.strokeStyle = h.skin === "night" ? "rgba(255,255,255,.35)" : "rgba(60,50,120,.45)";
        g.lineWidth = 2;
        g.beginPath();
        for (let i = 5; i < N; i += 5) {
          g.moveTo(x + i * s, y);
          g.lineTo(x + i * s, y + W);
          g.moveTo(x, y + i * s);
          g.lineTo(x + W, y + i * s);
        }
        g.stroke();
      }
      if (hot) {
        rr(g, x + gx * s + 1, y + gy * s + 1, s - 2, s - 2, s * 0.13);
        g.strokeStyle = "#ffb400";
        g.lineWidth = 3;
        g.stroke();
      }
      bits.draw(g);
      btn.clear();
      if (h.clean) return;
      if (done) {
        g.globalAlpha = e;
        label(g, pic[0], wide ? cv.w - 90 : cv.w / 2, wide ? cv.h / 2 : y + W + 44, 30, "#ffffff");
        g.globalAlpha = 1;
        return;
      }
      // Hearts, then the two tools.
      const hx = wide ? cv.w - 130 : 20, hy = wide ? 84 : cv.h - 116;
      for (let i = 0; i < 3; i++) {
        const r = 11 * (i === 3 - miss && hurt ? 1 + hurt * 0.6 : 1), px = hx + 8 + i * 32, on = i < 3 - miss;
        g.fillStyle = on ? "#ff4f6d" : "rgba(10,8,40,.35)";
        g.beginPath();
        g.moveTo(px, hy + r);
        g.bezierCurveTo(px - r * 2, hy - r * 0.3, px - r * 0.8, hy - r * 1.5, px, hy - r * 0.4);
        g.bezierCurveTo(px + r * 0.8, hy - r * 1.5, px + r * 2, hy - r * 0.3, px, hy + r);
        g.fill();
      }
      if (h.phase !== "play" || h.auto) return;
      const on = shade("#ffb400", 0.05);
      if (wide) {
        btn.add(cv, "fill", "Fill", cv.w - 156, cv.h * 0.36, 136, 54, mode === 1 ? on : "");
        btn.add(cv, "cross", "Cross", cv.w - 156, cv.h * 0.36 + 64, 136, 54, mode === 2 ? on : "");
        btn.add(cv, "hint", "Hint", cv.w - 156, cv.h * 0.36 + 142, 136, 42, "#2f8bff");
      } else {
        const w = (cv.w - 40) / 3;
        btn.add(cv, "fill", "Fill", 12, cv.h - 76, w, 56, mode === 1 ? on : "");
        btn.add(cv, "cross", "Cross", 20 + w, cv.h - 76, w, 56, mode === 2 ? on : "");
        btn.add(cv, "hint", "Hint", 28 + w * 2, cv.h - 76, w, 56, "#2f8bff");
      }
    },
    poster() {
      const g = cv.g, q = PICTURES.find((p) => p[0] === "Fox")!, s = (Math.min(cv.w, cv.h) * 0.94) / 10, x = cv.w / 2 - s * 5, y = cv.h / 2 - s * 5;
      cv.begin(0);
      cv.sky([[0, "#8fb0ff"], [1, "#4450c0"]]);
      q[2].forEach((r, j) => [...r].forEach((c, i) => {
        rr(g, x + i * s + 1.5, y + j * s + 1.5, s - 3, s - 3, s * 0.14);
        g.fillStyle = q[1][c] ?? "rgba(255,255,255,.22)";
        g.fill();
        if (c === ".") return;
        rr(g, x + i * s + s * 0.14, y + j * s + s * 0.12, s * 0.72, s * 0.2, s * 0.08);
        g.fillStyle = "rgba(255,255,255,.22)";
        g.fill();
      }));
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
