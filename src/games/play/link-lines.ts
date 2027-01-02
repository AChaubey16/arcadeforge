import { Bits, Canvas2, disc, label, rr, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { TAU, clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 86, root: 42, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, -1, 2, -1, 4, -1, -1, 5, -1, -1, 4, -1, 2, -1, -1], beat: "soft" };

const COLS = ["#ff4a5a", "#2f8bff", "#ffc61f", "#35c46a", "#b04bff", "#ff8a2a", "#22c8d8", "#ff7ac0", "#9a6a3c", "#e8ecff", "#7a86a8", "#a8e03a"];
const SKIN: Record<string, { b: string; lands: Theme[] }> = { classic: { b: "#1d1a38", lands: [PLACES.dusk, PLACES.meadow, PLACES.snow, PLACES.desert, PLACES.beach] }, ocean: { b: "#0c2a48", lands: [PLACES.deep, PLACES.beach] }, candy: { b: "#3a1838", lands: [PLACES.candy] }, space: { b: "#100e24", lands: [PLACES.space, PLACES.night] } };
const size = (lv: number) => (lv <= 10 ? 5 : lv <= 30 ? 6 : lv <= 55 ? 7 : lv <= 80 ? 8 : 9);
/** A board cut out of one long path, so every level can be filled completely. */
export function make(lv: number): { n: number; paths: number[][] } {
  const n = size(lv), r = seeded(lv * 97 + 5), N = n * n, near = (k: number) => [k % n ? k - 1 : -1, k % n < n - 1 ? k + 1 : -1, k >= n ? k - n : -1, k < N - n ? k + n : -1].filter((v) => v >= 0);
  const want = n + (lv % 3 === 0 && n > 5 ? 0 : -1) + (n > 7 ? 1 : 0);
  let best: number[][] = [], top = 1e9;
  let p = Array.from({ length: N }, (_, i) => Math.floor(i / n) * n + (Math.floor(i / n) % 2 ? n - 1 - (i % n) : i % n));
  for (let tries = 0; tries < 260; tries++) {
    // Shuffle the long path: join its end to a neighbour and turn the rest round.
    for (let k = 0; k < 40; k++) {
      if (r() < 0.5) p.reverse();
      const q = near(p[N - 1]).filter((v) => v !== p[N - 2]), at = p.indexOf(q[Math.floor(r() * q.length)]);
      p = [...p.slice(0, at + 1), ...p.slice(at + 1).reverse()];
    }
    // Cut it so that no piece runs beside itself, if that is possible.
    const out: number[][] = [];
    let bad = 0;
    for (let i = 0; i < want; i++) {
      const from = out.reduce((a, q) => a + q.length, 0), left = want - i, room = N - from, len = i === want - 1 ? room : clamp(Math.round((room / left) * (0.55 + r() * 0.9)), 3, room - (left - 1) * 3);
      out.push(p.slice(from, from + len));
    }
    for (const q of out) {
      const on = new Map(q.map((v, i) => [v, i]));
      q.forEach((v, i) => near(v).forEach((w) => on.has(w) && Math.abs(on.get(w)! - i) > 1 && (bad += i === 0 || i === q.length - 1 ? 3 : 1)));
      if (q.length < 3) bad += 30;
      let bends = 0;
      for (let i = 2; i < q.length; i++) if (q[i] - q[i - 1] !== q[i - 1] - q[i - 2]) bends++;
      if (!bends) bad += 2;
    }
    if (bad < top) {
      top = bad;
      best = out;
      if (!bad) break;
    }
  }
  return { n, paths: best };
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons(), land = new Scenery(PLACES.dusk, 9);
  let B = make(1), line: number[][] = [], hold = -1, t = 0, done = 0, pace = 0, hints = 0, used = 0, moves = 0, step = 0, glow: number[] = [], px = 0, py = 0, fixed = new Set<number>();
  const ends = (c: number) => [B.paths[c][0], B.paths[c][B.paths[c].length - 1]], dot = (k: number) => B.paths.findIndex((p) => p[0] === k || p[p.length - 1] === k), linked = (c: number) => line[c].length > 1 && ends(c).includes(line[c][0]) && ends(c).includes(line[c][line[c].length - 1]) && line[c][0] !== line[c][line[c].length - 1];
  const beside = (a: number, b: number) => (Math.abs(a - b) === B.n ? true : Math.abs(a - b) === 1 && Math.floor(a / B.n) === Math.floor(b / B.n));
  function area() {
    const wide = cv.w > cv.h * 1.1, W = Math.min(cv.w - (wide ? 210 : 20), cv.h - (wide ? 74 : 200), 640);
    if (h.clean) {
      const q = Math.min(cv.w, cv.h) - 24;
      return { s: q / B.n, W: q, x: (cv.w - q) / 2, y: (cv.h - q) / 2, wide };
    }
    return { s: W / B.n, W, x: wide ? (cv.w - W - 150) / 2 : (cv.w - W) / 2, y: wide ? 62 + (cv.h - 70 - W) / 2 : 116 + Math.max(0, (cv.h - 196 - W) / 2), wide };
  }
  const tell = (k: number) => h.sound.tone(300 + (k % 14) * 32, 0.05, { type: "sine", vol: 0.16 });
  /** Draw one colour on to a square. */
  function go(c: number, k: number): boolean {
    const q = line[c], was = q.indexOf(k);
    if (was >= 0) {
      if (was === q.length - 1) return true;
      q.length = was + 1;
      tell(q.length);
      return true;
    }
    if (!beside(q[q.length - 1], k) || linked(c)) return false;
    const d = dot(k);
    if (d >= 0 && d !== c) return false;
    for (let o = 0; o < line.length; o++) {
      const i = line[o].indexOf(k);
      if (o === c || i < 0) continue;
      if (fixed.has(o)) return false;
      // Cut a line that is in the way. Keep the side that starts at its first dot.
      line[o] = line[o].slice(0, i);
      if (line[o].length < 2) line[o] = [];
      h.sound.noise(0.06, { f: 1400, vol: 0.2 });
    }
    q.push(k);
    tell(q.length);
    if (linked(c)) {
      glow[c] = 1;
      h.sound.coin(c % 9);
      const { s, x, y } = area();
      ends(c).forEach((e) => bits.burst(x + ((e % B.n) + 0.5) * s, y + (Math.floor(e / B.n) + 0.5) * s, [COLS[c], "#ffffff"], 9, 160, 4, { life: 0.5 }));
    }
    return true;
  }
  function check() {
    const all = line.every((_, c) => linked(c)), n = line.reduce((a, q) => a + q.length, 0);
    if (!all || done) return;
    if (n < B.n * B.n) {
      if (!h.auto) h.toast(`All joined, but ${B.n * B.n - n} square${B.n * B.n - n > 1 ? "s are" : " is"} empty`);
      return;
    }
    done = 0.01;
    h.sound.winner();
    for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, COLS, 15, 340, 7, { kind: "chip", life: 1.4 });
  }
  return {
    reset() {
      B = make(h.level || 1);
      line = B.paths.map(() => []);
      glow = B.paths.map(() => 0);
      fixed = new Set();
      hold = -1;
      t = done = pace = used = moves = step = 0;
      hints = 3;
      bits.list = [];
      h.stat(`Level ${h.level}`);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      glow = glow.map((q) => Math.max(0, q - dt * 1.6));
      if (done) {
        if ((done += dt) > 1.6) h.win(used ? (used > 1 ? 1 : 2) : moves <= B.paths.length + 2 ? 3 : 2, moves <= B.paths.length && !used ? "Perfect!" : "All joined!");
        return;
      }
      h.stat(`${line.filter((_, c) => linked(c)).length} of ${B.paths.length} pairs`);
      if (h.auto) {
        if ((pace += dt) < 0.12) return;
        pace = 0;
        const c = line.findIndex((_, i) => !linked(i));
        if (c < 0) return check();
        hold = c;
        if (!line[c].length) {
          line[c] = [B.paths[c][0]];
          moves++;
        } else go(c, B.paths[c][line[c].length]);
        if (linked(c)) {
          hold = -1;
          pace = -0.25;
          check();
        }
        return;
      }
      const i = h.input, { s, x, y } = area(), b = i.pressed ? btn.at(i.x, i.y) : "";
      if (b === "clear" || i.hit("KeyR")) {
        line = line.map((q, c) => (fixed.has(c) ? q : []));
        h.sound.whoosh();
        return;
      }
      if (b === "hint") {
        const c = line.findIndex((q, k) => !fixed.has(k) && !(linked(k) && q.length === B.paths[k].length && q.every((v) => B.paths[k].includes(v))));
        if (c < 0 || hints <= 0) return;
        hints--;
        used++;
        fixed.add(c);
        line.forEach((q, o) => {
          if (o !== c && q.some((v) => B.paths[c].includes(v))) line[o] = [];
        });
        line[c] = [...B.paths[c]];
        glow[c] = 1;
        h.sound.pop(8);
        check();
        return;
      }
      const gx = Math.floor((i.x - x) / s), gy = Math.floor((i.y - y) / s), on = gx >= 0 && gy >= 0 && gx < B.n && gy < B.n, k = gy * B.n + gx;
      px = i.x;
      py = i.y;
      if (i.pressed && on) {
        const d = dot(k), c = d >= 0 ? d : line.findIndex((q) => q.includes(k));
        if (c < 0 || fixed.has(c)) return;
        hold = c;
        if (step !== c + 1) moves++;
        step = c + 1;
        if (d >= 0) line[c] = [k];
        else line[c].length = line[c].indexOf(k) + 1;
        tell(line[c].length);
      }
      if (hold < 0) return;
      if (!i.down) {
        if (line[hold].length < 2) line[hold] = [];
        hold = -1;
        check();
        return;
      }
      if (!on) return;
      // Walk towards the finger one square at a time, so a fast swipe does not skip.
      for (let n = 0; n < B.n * 2; n++) {
        const q = line[hold], e = q[q.length - 1];
        if (e === k) break;
        if (q.includes(k)) {
          go(hold, k);
          break;
        }
        const ex = e % B.n, ey = Math.floor(e / B.n), h1 = ey * B.n + ex + Math.sign(gx - ex), v1 = (ey + Math.sign(gy - ey)) * B.n + ex, wide = Math.abs(gx - ex) >= Math.abs(gy - ey);
        if (!(wide ? (gx !== ex && go(hold, h1)) || (gy !== ey && go(hold, v1)) : (gy !== ey && go(hold, v1)) || (gx !== ex && go(hold, h1)))) break;
      }
    },
    draw(dt) {
      const g = cv.g, L = SKIN[h.skin] ?? SKIN.classic, { s, W, x, y, wide } = area(), at = (k: number) => [x + ((k % B.n) + 0.5) * s, y + (Math.floor(k / B.n) + 0.5) * s] as const, lv = h.level || 1;
      cv.begin(dt);
      land.set(L.lands[Math.floor((lv - 1) / 5) % L.lands.length], 9 + Math.floor((lv - 1) / 5));
      land.draw(cv, t * 5, t);
      vignette(cv, 0.45);
      rr(g, x - 9, y - 5, W + 18, W + 22, 22);
      g.fillStyle = "rgba(8,6,24,.45)";
      g.fill();
      rr(g, x - 9, y - 9, W + 18, W + 18, 22);
      g.fillStyle = L.b;
      g.fill();
      for (let k = 0; k < B.n * B.n; k++) {
        const [a, b] = at(k), c = line.findIndex((q) => q.includes(k));
        rr(g, a - s / 2 + 1.5, b - s / 2 + 1.5, s - 3, s - 3, s * 0.16);
        g.fillStyle = "rgba(255,255,255,.07)";
        g.fill();
        if (c >= 0) {
          g.globalAlpha = 0.2 + glow[c] * 0.3;
          g.fillStyle = COLS[c];
          g.fill();
          g.globalAlpha = 1;
        }
      }
      line.forEach((q, c) => {
        if (!q.length) return;
        for (const [w, col, off] of [[0.36, shade(COLS[c], -0.35), s * 0.04], [0.34, COLS[c], 0], [0.1, shade(COLS[c], 0.4), -s * 0.06]] as [number, string, number][]) {
          g.strokeStyle = col;
          g.globalAlpha = w === 0.1 ? 0.5 : 1;
          g.lineWidth = s * w * (1 + Math.sin(glow[c] * Math.PI) * 0.2);
          g.lineCap = g.lineJoin = "round";
          g.beginPath();
          q.forEach((k) => g.lineTo(at(k)[0], at(k)[1] + off));
          if (q.length === 1) g.lineTo(at(q[0])[0] + 0.1, at(q[0])[1] + off);
          g.stroke();
        }
        g.globalAlpha = 1;
      });
      B.paths.forEach((_, c) => ends(c).forEach((k) => {
        const [a, b] = at(k), r = s * 0.34 * (1 + Math.sin(glow[c] * Math.PI) * 0.18 + (hold === c ? 0.06 + Math.sin(t * 8) * 0.04 : 0));
        disc(g, a, b + r * 0.14, r, shade(COLS[c], -0.4));
        disc(g, a, b, r, COLS[c]);
        disc(g, a, b - r * 0.08, r * 0.7, shade(COLS[c], 0.14));
        g.fillStyle = "rgba(255,255,255,.6)";
        g.beginPath();
        g.ellipse(a - r * 0.3, b - r * 0.42, r * 0.26, r * 0.15, -0.6, 0, TAU);
        g.fill();
      }));
      if (hold >= 0 && !h.auto) {
        g.globalAlpha = 0.3;
        disc(g, px, py, s * 0.62, COLS[hold]);
        g.globalAlpha = 1;
      }
      bits.draw(g);
      btn.clear();
      if (h.clean) return;
      const k = line.reduce((a, q) => a + q.length, 0) / (B.n * B.n), bx = wide ? x + W + 28 : x, by = wide ? y + 30 : y - 34, bw = wide ? 132 : W;
      if (wide) label(g, `${Math.round(k * 100)}%`, bx + bw / 2, by - 12, 30, "#ffffff");
      rr(g, bx, by + (wide ? 12 : 0), bw, 14, 7);
      g.fillStyle = "rgba(10,8,30,.6)";
      g.fill();
      if (k > 0.03) {
        rr(g, bx + 2, by + (wide ? 14 : 2), (bw - 4) * k, 10, 5);
        g.fillStyle = "#ffd23f";
        g.fill();
      }
      if (h.phase !== "play" || h.auto || done) return;
      if (wide) {
        btn.add(cv, "hint", `Hint ${hints}`, bx, y + W - 116, bw, 46, hints ? "#2f8bff" : "");
        btn.add(cv, "clear", "Clear", bx, y + W - 60, bw, 46, "#5a6a9a");
      } else {
        btn.add(cv, "hint", `Hint ${hints}`, x, Math.min(cv.h - 60, y + W + 20), W / 2 - 6, 48, hints ? "#2f8bff" : "");
        btn.add(cv, "clear", "Clear", x + W / 2 + 6, Math.min(cv.h - 60, y + W + 20), W / 2 - 6, 48, "#5a6a9a");
      }
    },
    poster() {
      const g = cv.g, s = Math.min(cv.w, cv.h) / 4.25, x = cv.w / 2 - s * 2, y = cv.h / 2 - s * 2, P: [string, number[][]][] = [["#ff4a5a", [[0, 0], [1, 0], [2, 0], [2, 1]]], ["#2f8bff", [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3]]], ["#ffc61f", [[1, 1], [1, 2], [2, 2], [3, 2], [3, 3]]], ["#35c46a", [[3, 0], [3, 1]]]];
      cv.begin(0);
      cv.sky([[0, "#3a2f78"], [1, "#171230"]]);
      for (let i = 0; i < 16; i++) {
        rr(g, x + (i % 4) * s + 3, y + Math.floor(i / 4) * s + 3, s - 6, s - 6, s * 0.16);
        g.fillStyle = "rgba(255,255,255,.08)";
        g.fill();
      }
      for (const [c, q] of P) {
        for (const [w, col] of [[0.4, shade(c, -0.35)], [0.36, c]] as [number, string][]) {
          g.strokeStyle = col;
          g.lineWidth = s * w;
          g.lineCap = g.lineJoin = "round";
          g.beginPath();
          q.forEach(([a, b]) => g.lineTo(x + (a + 0.5) * s, y + (b + 0.5) * s));
          g.stroke();
        }
        for (const [a, b] of [q[0], q[q.length - 1]]) {
          const X = x + (a + 0.5) * s, Y = y + (b + 0.5) * s, r = s * 0.37;
          disc(g, X, Y + r * 0.14, r, shade(c, -0.4));
          disc(g, X, Y, r, c);
          disc(g, X, Y - r * 0.08, r * 0.7, shade(c, 0.14));
          g.fillStyle = "rgba(255,255,255,.6)";
          g.beginPath();
          g.ellipse(X - r * 0.3, Y - r * 0.42, r * 0.26, r * 0.15, -0.6, 0, TAU);
          g.fill();
        }
      }
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
