import { Bits, Canvas2, disc, label, shade } from "../kit/two";
import { PLACES, Scenery, hexA } from "../kit/scenery";
import { TAU, clamp, ease, lerp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 150, root: 33, mood: "minor", chords: [0, 5, 6, 4], lead: [0, 2, 4, 2, 1, 2, 4, 3, 0, 2, 4, 2, 5, 4, 2, 1] };
export const LEVELS = 24;

const THEMES = [
  { a: "#1b2f8f", b: "#3b7bf0", wall: "#0f1d5e", edge: "#7ff0ff", bad: "#ff4f7b" },
  { a: "#0d5a4c", b: "#2fbf86", wall: "#073a33", edge: "#d6ff5c", bad: "#ff6a3d" },
  { a: "#8a2432", b: "#ff7a4d", wall: "#551020", edge: "#ffe08a", bad: "#ffffff" },
  { a: "#0c4a6e", b: "#22b8cf", wall: "#062c46", edge: "#ffffff", bad: "#ffb01f" },
  { a: "#6b3d0c", b: "#f2a52b", wall: "#40220a", edge: "#fff3c2", bad: "#e8213f" },
  { a: "#26262e", b: "#6d7488", wall: "#121217", edge: "#b6ff3a", bad: "#ff3b5c" },
];
const SHIPS: Record<string, [string, string]> = { dart: ["#ffffff", "#ffd23f"], ember: ["#ffd23f", "#ff4a1f"], frost: ["#e9fbff", "#3ab6ff"], venom: ["#d4ff3a", "#1fc46b"] };
interface Level {
  len: number;
  v: number;
  px: number[];
  py: number[];
  top: number[];
  bot: number[];
  saws: { x: number; y: number; r: number; spin: number }[];
  gems: { x: number; y: number; got: boolean }[];
  steep: number;
}
const ST = 24; // corridor sample spacing
const H = 460; // playfield height in world units

/** Fly a pretend run first, then build walls around it, so every level can be beaten. */
function make(n: number): Level {
  const r = seeded(n * 97 + 5);
  const R = (a: number, b: number) => a + r() * (b - a);
  const d = (n - 1) / (LEVELS - 1);
  const v = lerp(330, 440, d), len = lerp(5200, 11500, Math.min(1, d * 1.5));
  const steep = n % 5 === 0 ? 1.45 : 1;
  const px = [0, 500], py = [0, 0];
  let x = 500, y = 0, dir = 1;
  while (x < len - 500) {
    let dy = R(lerp(60, 34, d), lerp(210, 130, d));
    if (Math.abs(y + dir * dy) > 172) dy = Math.max(26, 172 - dir * y);
    y += dir * dy;
    x += dy / steep;
    px.push(x);
    py.push(y);
    dir = -dir;
  }
  // Level out with a quick zig-zag to the finish.
  while (x < len + 1200) {
    const dy = clamp(-y, -60, 60) || dir * 26;
    y += dy;
    x += Math.abs(dy) / steep;
    px.push(x);
    py.push(y);
    dir = -Math.sign(dy);
  }
  const at = (q: number) => {
    let i = 1;
    while (i < px.length - 1 && px[i] < q) i++;
    return lerp(py[i - 1], py[i], clamp((q - px[i - 1]) / (px[i] - px[i - 1]), 0, 1));
  };
  const gap = lerp(88, 50, Math.min(1, d * 1.15));
  const top: number[] = [], bot: number[] = [];
  for (let i = 0; i * ST < len + 1200; i++) {
    let hi = -1e9, lo = 1e9;
    for (let k = -2; k <= 2; k++) {
      const p = at(i * ST + k * ST * 0.6);
      hi = Math.max(hi, p);
      lo = Math.min(lo, p);
    }
    const open = i * ST < 420 || i * ST > len ? 60 : 0;
    const noise = 14 * Math.sin(i * 0.7 + n) + (i % 9 < 4 ? 16 : 0);
    bot.push(Math.min(H / 2 - 6, hi + gap + noise + open));
    top.push(Math.max(-H / 2 + 6, lo - gap - noise * 0.8 - open));
  }
  const saws: Level["saws"] = [];
  const nSaw = Math.floor(lerp(2, 26, d));
  for (let i = 0; i < nSaw * 6 && saws.length < nSaw; i++) {
    const sx = R(900, len - 400), k = Math.round(sx / ST), rr = R(20, 34);
    const sy = r() < 0.5 ? top[k] + rr * 0.2 : bot[k] - rr * 0.2;
    let ok = !saws.some((s) => Math.abs(s.x - sx) < 160);
    for (let q = -3; q <= 3; q++) if (Math.hypot(q * 16, at(sx + q * 16) - sy) < rr + lerp(46, 28, d)) ok = false;
    if (ok) saws.push({ x: sx, y: sy, r: rr, spin: r() < 0.5 ? 1 : -1 });
  }
  const gems = [0.25, 0.52, 0.8].map((f) => ({ x: len * f, y: at(len * f), got: false }));
  return { len, v, px, py, top, bot, saws, gems, steep };
}

export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const land = new Scenery(PLACES.space, 9);
  const bits = new Bits();
  let L = make(1), x = 0, y = 0, t = 0, dead = false, done = false, up = false, trail: { x: number; y: number }[] = [], pulse = 0, ang = 0, gems = 0, tries = 1, lastLevel = 0;
  const at = (a: number[], q: number) => {
    const i = clamp(q / ST, 0, a.length - 1.001);
    return lerp(a[Math.floor(i)], a[Math.floor(i) + 1], i % 1);
  };
  const pathAt = (q: number) => {
    let i = 1;
    while (i < L.px.length - 1 && L.px[i] < q) i++;
    return lerp(L.py[i - 1], L.py[i], clamp((q - L.px[i - 1]) / (L.px[i] - L.px[i - 1]), 0, 1));
  };
  function die() {
    if (dead || done) return;
    dead = true;
    tries++;
    cv.shake = 14;
    const c = SHIPS[h.skin] ?? SHIPS.dart;
    bits.burst(x, y, [...c, "#fff"], 34, 420, 7, { kind: "chip", grav: 200 });
    bits.ring(x, y, "#fff", 130);
    h.sound.boom();
    h.over(`${Math.floor((x / L.len) * 100)}% done`);
  }
  return {
    reset() {
      if (h.level !== lastLevel) tries = 1;
      lastLevel = h.level;
      L = make(h.level);
      x = y = t = pulse = ang = gems = 0;
      dead = done = up = false;
      trail = [{ x: 0, y: 0 }];
      bits.list = [];
    },
    update(dt) {
      t += dt;
      pulse = Math.max(0, pulse - dt * 3);
      if (Math.floor((t * music.bpm) / 60) !== Math.floor(((t - dt) * music.bpm) / 60)) pulse = 1;
      bits.update(dt);
      if (dead) return;
      const i = h.input;
      const was = up;
      if (h.auto) {
        const aim = pathAt(x + L.v * 0.03);
        up = y > aim + (up ? -3 : 3);
        if (Math.abs(y - aim) < 3) up = pathAt(x + 26) < y;
      } else up = i.down || i.held("Space", "ArrowUp", "KeyW");
      const steps = 3;
      for (let k = 0; k < steps; k++) {
        const s = dt / steps;
        x += L.v * s;
        if (done) y += -y * ease(4, s);
        else if (x < 330 && !up && h.phase === "play" && !h.auto) y += 0;
        else y += L.v * L.steep * s * (up ? -1 : 1);
        if (done) continue;
        const r = 8;
        const a = at(L.top, x) + r, b = at(L.bot, x) - r;
        if (x > 380 && (y < a || y > b)) return die();
        y = clamp(y, a, b);
        if (L.saws.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r - 3)) return die();
      }
      if (was !== up || trail.length < 2) trail.push({ x, y });
      trail[trail.length - 1] = { x, y };
      if (was !== up) {
        trail.push({ x, y });
        if (!h.auto) h.sound.tone(up ? 520 : 390, 0.05, { type: "square", vol: 0.03 });
      }
      if (trail.length > 90) trail.shift();
      for (const g of L.gems)
        if (!g.got && Math.hypot(g.x - x, g.y - y) < 40) {
          g.got = true;
          gems++;
          h.coin(5);
          h.sound.coin(gems * 3);
          bits.burst(g.x, g.y, ["#ffd23f", "#fff"], 18, 260, 5);
          h.toast(`Gem ${gems}/3`);
        }
      const pc = clamp(x / L.len, 0, 1);
      h.score(pc * 100);
      h.stat(`Level ${h.level} · Try ${tries}`);
      if (x >= L.len && !done) {
        done = true;
        h.coin(5);
        for (let k = 0; k < 5; k++) bits.burst(x + 60 + k * 50, (k - 2) * 50, ["#ffd23f", "#ff4f7b", "#7ff0ff", "#b6ff3a"], 18, 380, 7, { kind: "chip", grav: 260, life: 1.3 });
        h.win(gems === 3 ? 3 : gems >= 1 ? 2 : 1);
      }
    },
    draw(dt) {
      const th = THEMES[(h.level - 1) % THEMES.length];
      const g = cv.g;
      cv.begin(dt);
      // Tall phones still need to see what is coming.
      const s = Math.min(cv.h / (H + 24), cv.w / 490);
      const edge = Math.max(H, cv.h / 2 / s + 40);
      const ox = cv.w * (cv.w < 600 ? 0.24 : 0.32);
      land.draw(cv, 0, t);
      // The level's own colour washes over the stars, and breathes with the beat.
      const wash = g.createRadialGradient(cv.w * 0.5, cv.h * 0.5, 0, cv.w * 0.5, cv.h * 0.5, cv.w * 0.75);
      wash.addColorStop(0, hexA(th.b, 0.72 + pulse * 0.2));
      wash.addColorStop(0.6, hexA(th.a, 0.66));
      wash.addColorStop(1, hexA(th.a, 0.3));
      g.fillStyle = wash;
      g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
      g.save();
      g.globalAlpha = 0.13 + pulse * 0.07;
      for (let k = 0; k < 12; k++) {
        const q = (k * 260 - x * 0.22 * s) % (12 * 260);
        const bx = q < -260 ? q + 12 * 260 : q, z = 50 + ((k * 53) % 90);
        g.save();
        g.translate(bx, (k * 187) % cv.h);
        g.rotate(k + t * 0.15);
        g.strokeStyle = "#fff";
        g.lineWidth = 5;
        if (k % 3) g.strokeRect(-z / 2, -z / 2, z, z);
        else {
          g.beginPath();
          for (let j = 0; j < 3; j++) g.lineTo(Math.cos((j / 3) * TAU) * z * 0.6, Math.sin((j / 3) * TAU) * z * 0.6);
          g.closePath();
          g.stroke();
        }
        g.restore();
      }
      g.restore();
      g.translate(ox - x * s, cv.h / 2);
      g.scale(s, s);
      const vx0 = x - ox / s - 30, vx1 = x + (cv.w - ox) / s + 30;
      const i0 = Math.max(0, Math.floor(vx0 / ST)), i1 = Math.min(L.top.length - 1, Math.ceil(vx1 / ST));
      for (const [arr, e] of [[L.top, -1], [L.bot, 1]] as [number[], number][]) {
        g.beginPath();
        g.moveTo(vx0, e * edge);
        g.lineTo(vx0, arr[i0]);
        for (let k = i0; k <= i1; k++) {
          g.lineTo(k * ST, arr[k]);
          // Teeth along the wall make the edge read as deadly.
          if (k < i1 && k % 2 === 0) {
            const my = (arr[k] + arr[k + 1]) / 2;
            g.lineTo(k * ST + ST * 0.5, my - e * 9);
          }
        }
        g.lineTo(vx1, arr[i1]);
        g.lineTo(vx1, e * edge);
        g.closePath();
        const wg = g.createLinearGradient(0, e * 60, 0, e * edge);
        wg.addColorStop(0, shade(th.wall, 0.22));
        wg.addColorStop(1, th.wall);
        g.fillStyle = wg;
        g.fill();
        g.lineJoin = "round";
        g.strokeStyle = th.edge;
        for (const [lw, a] of [[26, 0.1], [14, 0.2], [8, 0.3]]) {
          g.globalAlpha = a;
          g.lineWidth = lw + pulse * 6;
          g.stroke();
        }
        g.globalAlpha = 1;
        g.lineWidth = 3.5;
        g.stroke();
      }
      for (const q of L.saws) {
        if (q.x < vx0 - 40 || q.x > vx1 + 40) continue;
        g.save();
        g.translate(q.x, q.y);
        g.rotate(t * 5 * q.spin);
        g.fillStyle = th.bad;
        g.beginPath();
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * TAU, r = k % 2 ? q.r : q.r * 1.28;
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        disc(g, 0, 0, q.r * 0.62, th.wall);
        disc(g, 0, 0, q.r * 0.26, th.bad);
        g.restore();
      }
      for (const m of L.gems) {
        if (m.got) continue;
        const k = 1 + pulse * 0.18, c = Math.abs(Math.cos(t * 2.4));
        g.save();
        g.translate(m.x, m.y);
        g.scale(k, k);
        g.globalAlpha = 0.25;
        disc(g, 0, 0, 28, "#ffd23f");
        g.globalAlpha = 1;
        g.fillStyle = "#ffd23f";
        g.strokeStyle = "#fff";
        g.lineWidth = 3;
        g.beginPath();
        for (const [a, b] of [[0, -18], [13, 0], [0, 18], [-13, 0]]) g.lineTo(a * (0.4 + c * 0.6), b);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      // Finish portal
      if (L.len < vx1) {
        for (let k = 0; k < 3; k++) {
          g.strokeStyle = k % 2 ? "#fff" : th.edge;
          g.lineWidth = 7 - k * 2;
          g.beginPath();
          g.ellipse(L.len, 0, 26 + k * 13 + pulse * 5, 120 + k * 16, 0, 0, TAU);
          g.stroke();
        }
      }
      const [c1, c2] = SHIPS[h.skin] ?? SHIPS.dart;
      g.lineCap = "round";
      g.lineJoin = "round";
      if (trail.length) {
        const line = () => {
          g.beginPath();
          trail.forEach((p) => g.lineTo(p.x, p.y));
          if (!dead) g.lineTo(x, y);
          g.stroke();
        };
        g.globalAlpha = 0.35;
        g.strokeStyle = c2;
        g.lineWidth = 20;
        line();
        g.globalAlpha = 1;
        g.lineWidth = 11;
        line();
        g.strokeStyle = c1;
        g.lineWidth = 4.5;
        line();
      }
      if (!dead) {
        const want = done || (x < 330 && !up) ? 0 : Math.atan(L.steep) * (up ? -1 : 1);
        ang += (want - ang) * ease(28, dt || 0.016);
        g.save();
        g.translate(x, y);
        g.rotate(ang);
        g.beginPath();
        for (const [a, b] of [[21, 0], [-13, -14], [-6, 0], [-13, 14]]) g.lineTo(a, b);
        g.closePath();
        g.fillStyle = c1;
        g.strokeStyle = "#1a1626";
        g.lineWidth = 5;
        g.stroke();
        g.fill();
        g.restore();
      }
      bits.draw(g);
      if (x < 700 && h.phase === "play" && !dead) label(g, h.input.touch ? "HOLD to rise" : "HOLD click or Space to rise", cv.w < cv.h ? 125 : 460, 105, cv.w < cv.h ? 28 : 24);
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (h.phase !== "ready") {
        const k = cv.cv.width / cv.w, W = Math.min(360, cv.w * 0.4), bx = (cv.w - W) / 2, by = 56;
        g.scale(k, k);
        g.fillStyle = "rgba(0,0,0,.35)";
        g.beginPath();
        g.roundRect(bx, by, W, 12, 6);
        g.fill();
        g.fillStyle = th.edge;
        g.beginPath();
        g.roundRect(bx, by, Math.max(12, W * clamp(x / L.len, 0, 1)), 12, 6);
        g.fill();
      }
    },
    poster() {
      x = 1210;
      y = pathAt(x);
      trail = [];
      for (let k = 0; k < L.px.length && L.px[k] < x; k++) trail.push({ x: L.px[k], y: L.py[k] });
      trail.push({ x, y });
      dead = done = false;
      up = pathAt(x + 5) < y;
      ang = up ? -0.78 : 0.78;
      L.gems[0].x = x + 150;
      L.gems[0].y = pathAt(x + 150);
      L.saws = [{ x: x + 95, y: L.bot[Math.round((x + 95) / ST)] - 8, r: 34, spin: 1 }, { x: x - 60, y: L.top[Math.round((x - 60) / ST)] + 6, r: 30, spin: 1 }];
      this.draw(0);
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
