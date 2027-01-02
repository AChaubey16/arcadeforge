import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { INK, Pad, meter } from "../kit/hud";
import { COL, NAME, Seat } from "../kit/duo";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 126, root: 46, mood: "minor", chords: [0, 5, 3, 4], lead: [0, 2, 3, -1, 4, 3, 2, -1, 0, -1, 4, 5, 4, -1, 2, -1] };

const SKIN: Record<string, [string, string]> = { sunny: ["#ff4a3e", "#ffd23f"], peacock: ["#12a8a0", "#3a4bd8"], candy: ["#ff5fa8", "#ffffff"], tiger: ["#ffb01c", "#2b2030"] };
const FOES: [string, string, string][] = [["Chintu", "#3cb878", "#ffffff"], ["Bunty", "#5a6ae8", "#ffd23f"], ["Pinky", "#ff6ab0", "#8a3ad0"], ["Golu", "#ff8a2e", "#ffffff"], ["Rocky", "#8a4ad8", "#3cf0c0"], ["Simran", "#18b0d0", "#ffe27a"], ["Bablu", "#c8d83a", "#3a4a2a"], ["Dada Ji", "#f5f0e4", "#c0303a"]];
interface Kite { x: number; y: number; vx: number; vy: number; ax: number; ay: number; a: string; b: string; name: string; pat: number; hp: number; heat: number; pull: boolean; skill: number; out: number; r: number; t: number; cool: number; tail: { x: number; y: number }[]; mode: number; ph: number; hot: boolean; fade: number }
interface Loose { x: number; y: number; vx: number; vy: number; a: string; b: string; pat: number; t: number; r: number; string: number; got: boolean }

/** One paper kite, centred, nose up. */
function paper(g: Ctx, s: number, a: string, b: string, pat: number) {
  const w = s * 0.92, tip = -s, foot = s * 0.86, d = () => {
    g.beginPath();
    g.moveTo(0, tip);
    g.quadraticCurveTo(w * 0.34, -s * 0.42, w, -s * 0.1);
    g.lineTo(0, foot);
    g.lineTo(-w, -s * 0.1);
    g.quadraticCurveTo(-w * 0.34, -s * 0.42, 0, tip);
    g.closePath();
  };
  d();
  const q = g.createLinearGradient(-w, tip, w, foot);
  q.addColorStop(0, shade(a, 0.14));
  q.addColorStop(1, shade(a, -0.12));
  g.fillStyle = q;
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = b;
  if (pat === 0) {
    g.fillRect(0, -s * 2, s * 2, s * 1.9);
    g.fillRect(-s * 2, -s * 0.1, s * 2, s * 2);
  } else if (pat === 1) {
    disc(g, 0, -s * 0.14, s * 0.36, b);
    disc(g, 0, -s * 0.14, s * 0.2, a);
  } else if (pat === 2) for (const o of [-0.62, -0.08, 0.42]) {
    g.beginPath();
    g.moveTo(-w, s * (o + 0.26));
    g.lineTo(0, s * o);
    g.lineTo(w, s * (o + 0.26));
    g.lineTo(w, s * (o + 0.46));
    g.lineTo(0, s * (o + 0.2));
    g.lineTo(-w, s * (o + 0.46));
    g.fill();
  } else {
    for (const k of [-1, 1]) {
      disc(g, k * s * 0.32, -s * 0.22, s * 0.16, "#ffffff");
      disc(g, k * s * 0.29, -s * 0.2, s * 0.08, "#1d1530");
    }
    g.beginPath();
    g.moveTo(-s * 0.5, s * 0.16);
    g.lineTo(s * 0.5, s * 0.16);
    g.lineTo(0, s);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,.16)";
  g.fillRect(-s * 2, -s * 2, s * 2, s * 4);
  g.restore();
  g.strokeStyle = "rgba(70,40,30,.75)";
  g.lineWidth = s * 0.05;
  g.beginPath();
  g.moveTo(0, tip);
  g.lineTo(0, foot);
  g.moveTo(-w, -s * 0.1);
  g.quadraticCurveTo(0, -s * 0.86, w, -s * 0.1);
  g.stroke();
  d();
  g.strokeStyle = "rgba(255,255,255,.55)";
  g.lineWidth = s * 0.045;
  g.stroke();
  g.fillStyle = b;
  g.beginPath();
  g.moveTo(0, foot - s * 0.14);
  g.lineTo(s * 0.26, foot + s * 0.28);
  g.lineTo(-s * 0.26, foot + s * 0.28);
  g.fill();
}
/** Where two strings cross, or nothing. */
function cross(p: Kite, q: Kite) {
  const ax = p.x - p.ax, ay = p.y - p.ay, bx = q.x - q.ax, by = q.y - q.ay, d = ax * by - ay * bx;
  if (Math.abs(d) < 1e-6) return null;
  const u = ((q.ax - p.ax) * by - (q.ay - p.ay) * bx) / d, k = ((q.ax - p.ax) * ay - (q.ay - p.ay) * ax) / d;
  return u > 0.06 && u < 1 && k > 0.06 && k < 1 ? { x: p.ax + ax * u, y: p.ay + ay * u, u, k } : null;
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), pad = new Pad(), seats: [Seat, Seat] = [new Seat(0), new Seat(1)], skies = [PLACES.dusk, PLACES.meadow, PLACES.desert, PLACES.night].map((p, i) => new Scenery(p, 60 + i));
  let s = 50, W = 16, H = 10, roofs: HTMLCanvasElement | null = null, kites: Kite[] = [], loose: Loose[] = [], queue: number[] = [], t = 0, cuts = 0, left = 3, total = 3, score = 0, pts: [number, number] = [0, 0], wait = 0, end = 0, gust = 0, gustT = 7, slow = 0, tickT = 0, combo = 0, lamps: { x: number; y: number; s: number }[] = [], far: { x: number; y: number; c: string; p: number; s: number }[] = [], say: { s: string; t: number; c: string } = { s: "", t: 0, c: "#fff" }, next = 0;
  const X = (x: number) => x * s, Y = (y: number) => h.h - y * s, floor = 2.35;
  const spots = () => (h.duo ? [W * 0.22, W * 0.78] : W < 8 ? [W * 0.5, W * 0.16, W * 0.86, W * 0.3, W * 0.72] : [W * 0.5, W * 0.14, W * 0.86, W * 0.31, W * 0.69]);
  const make = (x: number, a: string, b: string, name: string, pat: number, skill: number): Kite => ({ x: x + rand(-1, 1), y: floor + 1.6, vx: 0, vy: 2, ax: x, ay: floor, a, b, name, pat, hp: 1, heat: 1, pull: false, skill, out: 0, r: 0, t: rand(0, 9), cool: 1.2, tail: [], mode: 0, ph: rand(0, 6), hot: false, fade: 0 });
  function mine(k = 0) {
    const c = SKIN[h.skin] ?? SKIN.sunny;
    return h.duo ? make(spots()[k], COL[k as 0 | 1], k ? "#dff0ff" : "#ffe27a", NAME[k as 0 | 1], k ? 1 : 0, 0) : make(spots()[0], c[0], c[1], "You", h.skin === "tiger" ? 2 : h.skin === "peacock" ? 1 : 0, 0);
  }
  function foe() {
    if (!queue.length) return;
    const f = queue.shift()!, q = FOES[f % FOES.length], used = kites.filter((k) => !k.out).map((k) => k.ax), free = spots().slice(1).filter((x) => !used.some((u) => Math.abs(u - x) < 0.1));
    kites.push(make(pick(free.length ? free : spots().slice(1)), q[1], q[2], q[0], (f + 1) % 4, clamp(0.12 + h.level * 0.04 + rand(-0.05, 0.05), 0.1, 0.95)));
  }
  /** The houses along the bottom, drawn once. */
  function town() {
    const q = Math.min(2, window.devicePixelRatio || 1), c = document.createElement("canvas"), hh = s * 4.2;
    c.width = Math.ceil(h.w * q);
    c.height = Math.ceil(hh * q);
    const g = c.getContext("2d")!, r = seeded(12), by = hh;
    g.scale(q, q);
    const block = (x: number, w: number, top: number, col: string, front: boolean) => {
      const y = by - top * s, gr = g.createLinearGradient(0, y, 0, by);
      gr.addColorStop(0, col);
      gr.addColorStop(1, shade(col, -0.35));
      g.fillStyle = gr;
      g.fillRect(x * s, y, w * s, top * s);
      g.fillStyle = shade(col, 0.2);
      g.fillRect(x * s - s * 0.06, y - s * 0.08, w * s + s * 0.12, s * 0.16);
      if (front) {
        for (let k = 0; k < Math.floor(w / 0.26); k++) {
          g.fillStyle = shade(col, 0.1);
          g.fillRect((x + 0.08 + k * 0.26) * s, y - s * 0.3, s * 0.09, s * 0.24);
        }
        g.fillStyle = shade(col, 0.28);
        g.fillRect(x * s, y - s * 0.36, w * s, s * 0.09);
      }
      const n = Math.max(1, Math.floor(w / 0.85));
      for (let row = 0; row < 3; row++) for (let k = 0; k < n; k++) {
        const wx = (x + (k + 0.5) * (w / n)) * s, wy = y + s * (0.42 + row * 0.92), lit = r() < 0.72;
        if (wy > by) continue;
        g.fillStyle = shade(col, -0.25);
        rr(g, wx - s * 0.21, wy - s * 0.05, s * 0.42, s * 0.56, s * 0.2);
        g.fill();
        g.fillStyle = lit ? "#ffdf8a" : "#4a3a6a";
        rr(g, wx - s * 0.155, wy, s * 0.31, s * 0.46, s * 0.15);
        g.fill();
        if (lit) {
          g.fillStyle = "rgba(255,210,110,.14)";
          disc(g, wx, wy + s * 0.2, s * 0.42, "rgba(255,210,110,.13)");
        }
      }
    };
    for (let x = -0.4; x < W; ) {
      const w = 0.9 + r() * 1.3;
      block(x, w, 2.1 + r() * 1.5, ["#5a3f78", "#6b4680", "#4d3a72"][Math.floor(r() * 3)], false);
      const top = by - s * 2.6;
      if (r() < 0.4) {
        g.strokeStyle = "#4d3a72";
        g.lineWidth = s * 0.04;
        g.beginPath();
        g.moveTo((x + w / 2) * s, top);
        g.lineTo((x + w / 2) * s, top - s * 1.5);
        for (const o of [1.2, 1.35]) {
          g.moveTo((x + w / 2 - 0.25) * s, top - s * o);
          g.lineTo((x + w / 2 + 0.25) * s, top - s * o);
        }
        g.stroke();
      }
      x += w;
    }
    // Front row: a flat roof under every flyer
    const cols = ["#d8684e", "#2f9a94", "#d89a3a", "#a8508a", "#5a78c8", "#c85a6a"];
    let i = 0;
    for (let x = -0.3; x < W; i++) {
      const w = W < 8 ? 1.6 : 2.3;
      block(x, w - 0.05, 1.65, cols[i % 6], true);
      if (i % 3 === 1) {
        g.fillStyle = "#26222e";
        rr(g, (x + w * 0.74) * s, by - s * 2.46, s * 0.5, s * 0.62, s * 0.1);
        g.fill();
        g.fillStyle = "#3d3748";
        g.fillRect((x + w * 0.74) * s, by - s * 2.3, s * 0.5, s * 0.06);
        g.fillRect((x + w * 0.74) * s, by - s * 2.1, s * 0.5, s * 0.06);
      }
      x += w;
    }
    for (let k = 0; k * 0.42 < W; k++) {
      const u = (k * 0.42) % 2.3, y = by - s * (1.5 - Math.sin((u / 2.3) * Math.PI) * 0.34);
      disc(g, k * 0.42 * s, y, s * 0.11, "rgba(255,220,120,.25)");
      disc(g, k * 0.42 * s, y, s * 0.05, ["#ffe27a", "#ff8ac0", "#7fe0ff"][k % 3]);
    }
    roofs = c;
  }
  function person(g: Ctx, k: Kite, left2: boolean) {
    const x = X(k.ax), y = Y(1.95), q = s * 0.3, sway = Math.sin(t * 4 + k.ph) * q * 0.05, dx = clamp((k.x - k.ax) * 0.08, -0.3, 0.3) * q;
    g.lineCap = "round";
    g.strokeStyle = "#3a3050";
    g.lineWidth = q * 0.3;
    for (const o of [-0.2, 0.2]) {
      g.beginPath();
      g.moveTo(x + o * q, y + q * 0.6);
      g.lineTo(x + o * q * 1.3, y + q * 1.25);
      g.stroke();
    }
    g.fillStyle = k.a;
    rr(g, x - q * 0.42 + dx * 0.4, y - q * 0.34, q * 0.84, q * 1.05, q * 0.3);
    g.fill();
    g.fillStyle = k.b;
    g.fillRect(x - q * 0.42 + dx * 0.4, y + q * 0.3, q * 0.84, q * 0.13);
    // Both hands up on the string
    g.strokeStyle = "#b87a4e";
    g.lineWidth = q * 0.2;
    const hx = X(k.ax), hy = Y(k.ay) + sway;
    for (const o of [-0.34, 0.34]) {
      g.beginPath();
      g.moveTo(x + o * q + dx * 0.4, y - q * 0.16);
      g.quadraticCurveTo(x + o * q * 2.2, y - q * 0.7, hx + o * q * 0.3, hy);
      g.stroke();
    }
    disc(g, x + dx, y - q * 0.72, q * 0.42, "#c98a5a");
    g.fillStyle = "#241820";
    g.beginPath();
    g.arc(x + dx, y - q * 0.78, q * 0.43, Math.PI * (left2 ? 0.95 : 1), TAU);
    g.fill();
    for (const o of [-0.14, 0.14]) disc(g, x + dx + o * q, y - q * 0.68, q * 0.05, "#1a1020");
    disc(g, hx, hy, q * 0.17, "#ffe27a");
  }
  function think(k: Kite, dt: number, target: Kite | undefined, sk: number): [number, number, boolean] {
    k.t += dt;
    k.cool -= dt;
    const home: [number, number] = [clamp(k.ax + Math.sin(k.t * 0.7 + k.ph) * 2.1, 0.8, W - 0.8), H * 0.66 + Math.sin(k.t * 0.9 + k.ph) * 1.2];
    if (!target || k.cool > 0) return [...home, false];
    if (k.hp < 0.34 && Math.random() < dt * (1 + sk * 4)) k.cool = rand(1.2, 2.4);
    if (Math.random() < dt * 0.16 * (1 - sk)) k.cool = rand(0.8, 2);
    // Lay my string across theirs, a good way down, then saw to and fro.
    const u = 0.66, mx = lerp(target.ax, target.x, u), my = lerp(target.ay, target.y, u), dx = mx - k.ax, dy = my - k.ay, l = Math.hypot(dx, dy) || 1, far2 = l + 1.5, saw = Math.sin(k.t * (3.4 + sk * 3)) * (0.5 + sk * 1.3), on = !!cross(k, target);
    return [clamp(k.ax + (dx / l) * far2 - (dy / l) * saw, 0.5, W - 0.5), clamp(k.ay + (dy / l) * far2 + (dx / l) * saw, floor + 1, H - 0.7), on && k.heat > 0.3 && Math.random() < 0.3 + sk * 0.6];
  }
  function fly(k: Kite, tx: number, ty: number, pull: boolean, dt: number) {
    if (k.heat <= 0.02) k.hot = true;
    if (k.hot && k.heat > 0.35) k.hot = false;
    k.pull = pull && !k.hot;
    k.heat = clamp(k.heat + (k.pull ? -0.5 : 0.3) * dt, 0, 1);
    const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy), v = Math.min(k.pull ? 13 : 7.6, d * 5.2), e = ease(k.pull ? 7 : 4.6, dt);
    k.vx += ((dx / (d || 1)) * v + gust * 1.5 - k.vx) * e;
    k.vy += ((dy / (d || 1)) * v - k.vy) * e;
    k.x = clamp(k.x + k.vx * dt, 0.35, W - 0.35);
    k.y = clamp(k.y + k.vy * dt, floor + 0.5, H - 0.35);
    const lean = Math.atan2(k.x - k.ax, k.y - k.ay) * 0.75 + k.vx * 0.055 + Math.sin(t * 9 + k.ph) * 0.05;
    k.r += (clamp(lean, -1.5, 1.5) - k.r) * ease(9, dt);
    k.hp = Math.min(1, k.hp + dt * 0.05);
    k.fade = Math.min(1, k.fade + dt * 2);
  }
  function cut(k: Kite, by: Kite) {
    k.out = 1;
    loose.push({ x: k.x, y: k.y, vx: k.vx * 0.3 + gust, vy: 0.6, a: k.a, b: k.b, pat: k.pat, t: 0, r: k.r, string: 1.6, got: false });
    const c = cross(k, by), px = X(c?.x ?? k.x), py = Y(c?.y ?? k.y);
    bits.burst(px, py, ["#ffffff", "#ffe27a", by.a], 34, s * 7, s * 0.09);
    bits.ring(px, py, "#ffffff", s * 1.6);
    cv.shake = s * 0.14;
    slow = 0.5;
    h.sound.noise(0.18, { f: 2400, vol: 0.3 });
    h.sound.tone(900, 0.3, { type: "triangle", vol: 0.16, to: 300 });
  }
  return {
    reset() {
      this.resize(h.w, h.h, 1);
      t = cuts = score = wait = end = gust = slow = tickT = combo = next = 0;
      gustT = 7;
      pts = [0, 0];
      left = 3;
      total = Math.min(10, 2 + Math.ceil(h.level * 0.7));
      queue = Array.from({ length: total }, (_, i) => i + h.level * 3);
      kites = h.duo ? [mine(0), mine(1)] : [mine()];
      loose = [];
      bits.list = [];
      say = { s: h.duo ? "First to three" : `Cut ${total} kites`, t: 2, c: "#ffffff" };
      pad.reset();
      seats.forEach((q) => q.reset());
      if (!h.duo) for (let i = 0; i < Math.min(3, 1 + Math.floor((h.level + 1) / 3)); i++) foe();
      h.score(0);
      h.stat("");
    },
    update(real) {
      slow = Math.max(0, slow - real);
      const dt = real * (slow > 0.1 ? 0.35 : 1), i = h.input, me = kites[0];
      t += dt;
      bits.update(dt);
      say.t -= real;
      if ((gustT -= dt) < 0) {
        gustT = rand(7, 12);
        gust = pick([-1, 1]) * Math.min(2.4, 0.9 + h.level * 0.1);
        h.sound.noise(0.9, { f: 500, vol: 0.1 });
      }
      gust *= Math.exp(-0.5 * dt);
      if (end > 0 && (end -= real) <= 0) {
        end = -1;
        if (h.duo) h.duel(pts[0] > pts[1] ? 0 : 1, `${pts[0]} to ${pts[1]}`);
        else if (left > 0) h.win(left, left === 3 ? "Not one kite lost" : `${total} kites cut`);
        else h.over(`${cuts} of ${total} cut`);
      }
      if (wait > 0 && (wait -= dt) <= 0) {
        if (h.duo) [0, 1].forEach((k) => kites[k].out && (kites[k] = mine(k)));
        else if (left > 0) kites[0] = mine();
      }
      kites.forEach((k, n) => {
        if (k.out) return;
        let m: [number, number, boolean];
        const human = n === 0 || (h.duo && n === 1);
        if (!human) m = think(k, dt, n <= (h.level > 8 ? 2 : 1) && !me.out ? me : undefined, k.skill);
        else if (h.auto || h.phase === "ready") m = think(k, dt, kites.filter((q) => q !== k && !q.out).sort((a, b) => a.hp - b.hp)[0], n ? 0.7 : 0.85);
        else if (h.duo) {
          const q = seats[n];
          q.read(i, h.w, h.h);
          m = [k.x + q.x * 3, k.y - q.y * 3, q.a];
        } else {
          pad.read(i, h.w);
          const keys = pad.x || pad.y;
          m = i.touch ? [k.x + pad.x * 3, k.y - pad.y * 3, pad.held] : keys ? [k.x + pad.x * 3, k.y - pad.y * 3, pad.held || i.down] : [i.x / s, (h.h - i.y) / s, pad.held || i.down];
          if (!i.touch && !keys && i.x <= 0 && i.y <= 0) m = [k.x, k.y, false];
        }
        fly(k, ...m, dt);
      });
      tickT -= dt;
      for (let a = 0; a < kites.length; a++) for (let b = a + 1; b < kites.length; b++) {
        const p = kites[a], q = kites[b];
        if (p.out || q.out || (!h.duo && a > 0)) continue;
        const c = cross(p, q);
        if (!c) continue;
        // The string that slides faster does the cutting. Pulling makes it bite.
        const bite = (k: Kite) => (0.05 + Math.hypot(k.vx, k.vy) * 0.052) * (k.pull ? 2.1 : 1), P = bite(p), Q = bite(q) * (q.skill ? 0.42 + q.skill * 0.4 : 1);
        q.hp -= P * dt * 1.15;
        p.hp -= Q * dt * 1.15;
        if (Math.random() < (P + Q) * dt * 26) bits.burst(X(c.x), Y(c.y), ["#ffffff", "#ffe27a", "#ff9a3a"], 3, s * 4, s * 0.05, { life: 0.35 });
        if (tickT < 0) {
          tickT = 0.09;
          h.sound.noise(0.04, { f: 2600 + P * 1500, vol: 0.04 + Math.min(0.1, (P + Q) * 0.06) });
        }
        if (p.hp > 0 && q.hp > 0) continue;
        const loser = p.hp < q.hp ? p : q, hero = loser === p ? q : p;
        cut(loser, hero);
        if (h.duo) {
          pts[loser === p ? 1 : 0]++;
          say = { s: `${hero.name} cuts!`, t: 1.5, c: hero.a };
          h.sound.winner();
          hero.hp = 1;
          if (Math.max(...pts) >= 3) end = 2;
          else wait = 1.8;
        } else if (loser === q) {
          cuts++;
          combo++;
          const n = 100 + (combo - 1) * 25 + Math.round(p.hp * 50);
          score += n;
          h.score(score);
          h.coin(2);
          p.hp = Math.min(1, p.hp + 0.6);
          bits.text(X(c.x), Y(c.y) - s * 0.5, `+${n}`, "#ffe27a", s * 0.55);
          say = { s: pick(["Kai po che!", "Bo kata!", "Aaibo!", "Cut!"]), t: 1.5, c: "#ffe27a" };
          h.sound.winner();
          next = 1.3;
          if (cuts >= total) end = 2.4;
        } else {
          left--;
          combo = 0;
          say = { s: left ? `${q.name} cut you!` : "Last kite gone", t: 1.6, c: "#ff9a8a" };
          h.sound.lose();
          q.hp = 1;
          q.cool = 3;
          if (left > 0) wait = 1.3;
          else end = 1.8;
        }
      }
      if (!h.duo) {
        kites = kites.filter((k, n) => n === 0 || !k.out);
        if (next > 0 && (next -= dt) <= 0) foe();
        else if (next <= 0 && queue.length && kites.length < 2) next = 0.6;
      }
      for (const l of loose) {
        l.t += dt;
        l.vx += (Math.sin(l.t * 1.9) * 1.7 + gust * 1.3 - l.vx) * ease(1.4, dt);
        l.vy += (-0.85 + Math.cos(l.t * 2.3) * 0.7 - l.vy) * ease(2, dt);
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.r += Math.sin(l.t * 2.6) * 1.6 * dt;
        // A cut kite belongs to whoever catches it.
        if (!h.duo && !l.got && l.t > 0.7 && !me.out && Math.hypot(l.x - me.x, l.y - me.y) < 1) {
          l.got = true;
          score += 50;
          h.score(score);
          h.coin(3);
          bits.text(X(l.x), Y(l.y), "Caught! +50", "#8affc0", s * 0.5);
          bits.burst(X(l.x), Y(l.y), [l.a, l.b, "#ffffff"], 20, s * 5, s * 0.08);
          h.sound.coin(9);
        }
      }
      loose = loose.filter((l) => !l.got && l.y > 0.6);
      for (const k of kites) {
        k.tail.unshift({ x: k.x - Math.sin(k.r) * 0.55, y: k.y - Math.cos(k.r) * 0.55 });
        k.tail.length = Math.min(k.tail.length, 16);
      }
      for (const l of lamps) {
        l.y += l.s * 0.22 * dt;
        l.x += (gust * 0.2 + Math.sin(t * 0.4 + l.s * 9) * 0.1) * dt;
        if (l.y > H + 1) {
          l.y = 1;
          l.x = rand(0, W);
        }
      }
    },
    draw(dt) {
      cv.begin(dt);
      const g = cv.g, th = h.duo ? 0 : Math.floor((h.level - 1) / 3) % 4, sm = cv.h * 0.5;
      skies[th].draw(cv, t * 6, t, sm * 0.18);
      for (const f of far) {
        g.save();
        g.translate(X(f.x + Math.sin(t * 0.5 + f.p) * 0.4), Y(f.y + Math.cos(t * 0.7 + f.p) * 0.3));
        g.globalAlpha = 0.55;
        g.strokeStyle = "rgba(255,255,255,.35)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(s * 0.4, s * 2, s * (f.p % 3) - s, Y(1) - Y(f.y));
        g.stroke();
        g.rotate(Math.sin(t * 0.8 + f.p) * 0.4);
        paper(g, s * f.s, f.c, shade(f.c, 0.35), Math.floor(f.p) % 3);
        g.restore();
      }
      if (th === 0 || th === 3) for (const l of lamps) {
        const x = X(l.x), y = Y(l.y), q = s * 0.16 * l.s, gl = g.createRadialGradient(x, y, 0, x, y, q * 4.5);
        gl.addColorStop(0, "rgba(255,190,90,.5)");
        gl.addColorStop(1, "rgba(255,160,60,0)");
        g.fillStyle = gl;
        g.fillRect(x - q * 5, y - q * 5, q * 10, q * 10);
        g.fillStyle = "#ffcf7a";
        rr(g, x - q * 0.7, y - q, q * 1.4, q * 1.9, q * 0.5);
        g.fill();
        g.fillStyle = "#ff8a3a";
        rr(g, x - q * 0.5, y + q * 0.5, q, q * 0.4, q * 0.1);
        g.fill();
      }
      if (roofs) g.drawImage(roofs, 0, h.h - s * 4.2, h.w, s * 4.2);
      for (const k of kites) person(g, k, k.ax > W / 2);
      if (Math.abs(gust) > 0.35) {
        g.strokeStyle = `rgba(255,255,255,${Math.min(0.4, Math.abs(gust) * 0.2)})`;
        g.lineWidth = s * 0.04;
        for (let k = 0; k < 9; k++) {
          const q = (((k * 3.7 + t * gust * 7) % (W + 4)) + W + 4) % (W + 4) - 2, y = 3.5 + ((k * 2.3) % (H - 4));
          g.beginPath();
          g.moveTo(X(q), Y(y));
          g.quadraticCurveTo(X(q + 0.6), Y(y + 0.15), X(q + 1.3), Y(y));
          g.stroke();
        }
      }
      const line = (k: Kite) => {
        const x0 = X(k.ax), y0 = Y(k.ay), x1 = X(k.x), y1 = Y(k.y), sag = k.pull ? 0 : s * 0.22;
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
        if (k.pull) {
          g.strokeStyle = k.a;
          g.globalAlpha = 0.5;
          g.lineWidth = s * 0.14;
          g.stroke();
          g.globalAlpha = 1;
        }
        const weak = k.hp < 0.4 && Math.sin(t * 24) > 0;
        g.strokeStyle = weak ? "#ff6a5a" : "#fffdf2";
        g.lineWidth = Math.max(1.4, s * 0.034);
        g.stroke();
      };
      for (const k of kites) if (!k.out) line(k);
      for (const l of loose) {
        g.save();
        g.translate(X(l.x), Y(l.y));
        g.strokeStyle = "rgba(255,255,255,.7)";
        g.lineWidth = Math.max(1, s * 0.03);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(Math.sin(t * 5) * s * 0.5, s * 0.8, Math.sin(t * 4 + 1) * s * 0.3, s * l.string);
        g.stroke();
        g.rotate(l.r);
        paper(g, s * 0.66, l.a, l.b, l.pat);
        g.restore();
        if (!h.duo && !h.clean && l.t > 0.6) {
          g.strokeStyle = "rgba(138,255,192,.8)";
          g.lineWidth = s * 0.05;
          g.setLineDash([s * 0.16, s * 0.12]);
          g.beginPath();
          g.arc(X(l.x), Y(l.y), s * (0.95 + Math.sin(t * 6) * 0.06), 0, TAU);
          g.stroke();
          g.setLineDash([]);
        }
      }
      for (const k of kites) {
        if (k.out) continue;
        g.lineCap = "round";
        k.tail.forEach((p, n) => {
          const o = k.tail[n - 1];
          if (!o) return;
          g.globalAlpha = 1 - n / 16;
          g.strokeStyle = n % 4 < 2 ? k.b : k.a;
          g.lineWidth = s * 0.11 * (1 - n / 22);
          g.beginPath();
          g.moveTo(X(o.x), Y(o.y));
          g.lineTo(X(p.x), Y(p.y));
          g.stroke();
        });
        g.globalAlpha = k.fade;
        g.save();
        g.translate(X(k.x), Y(k.y));
        g.rotate(k.r);
        g.shadowColor = "rgba(20,10,40,.35)";
        g.shadowBlur = s * 0.16;
        g.shadowOffsetY = s * 0.1;
        paper(g, s * 0.72, k.a, k.b, k.pat);
        g.restore();
        g.globalAlpha = 1;
      }
      bits.draw(g);
      vignette(cv, 0.18);
      if (h.clean || h.phase === "ready") return;
      for (const k of kites) {
        if (k.out) continue;
        const x = X(k.x), y = Math.max(s * 0.5, Y(k.y) - s * 1.02), self = k === kites[0] || h.duo;
        if (k.hp < 0.98 || self) {
          const w = s * 0.95;
          meter(cv, x - w / 2, y - s * 0.04, w, Math.max(6, s * 0.13), clamp(k.hp, 0, 1), k.hp < 0.35 ? "#ff5a4e" : k.hp < 0.65 ? "#ffc42e" : "#5fe08a");
        }
        if (!self || h.duo) label(g, k.name, x, y - s * 0.18, clamp(s * 0.28, 11, 17), "#ffffff", shade(k.a, -0.45));
      }
      if (h.duo) {
        const x = h.w / 2;
        rr(g, x - 70, 56, 140, 40, 20);
        g.fillStyle = INK;
        g.fill();
        label(g, `${pts[0]}`, x - 34, 77, 26, COL[0], "");
        label(g, "to", x, 77, 14, "#c9c4dc", "");
        label(g, `${pts[1]}`, x + 34, 77, 26, COL[1], "");
        [0, 1].forEach((n) => {
          const k = kites[n];
          if (!k.out) meter(cv, X(k.ax) - 34, h.h - 20, 68, 9, k.heat, k.hot ? "#8a84a0" : "#ffb02e");
        });
        if (h.phase === "play") seats.forEach((q) => q.draw(cv, h.input, "Pull", ""));
      } else {
        const x = h.w / 2;
        rr(g, x - 92, 56, 184, 34, 17);
        g.fillStyle = INK;
        g.fill();
        for (let k = 0; k < 3; k++) {
          g.save();
          g.globalAlpha = k < left ? 1 : 0.22;
          g.translate(x - 74 + k * 21, 73);
          paper(g, 10, kites[0].a, kites[0].b, kites[0].pat);
          g.restore();
        }
        label(g, `${cuts} of ${total} cut`, x + 36, 74, 16, "#ffffff", "");
        if (!kites[0].out) {
          const w = Math.min(200, h.w * 0.4);
          if (!h.input.touch) {
            meter(cv, x - w / 2, h.h - 28, w, 14, kites[0].heat, kites[0].hot ? "#8a84a0" : "#ffb02e");
            label(g, kites[0].hot ? "Too hot!" : "Pull", x, h.h - 40, 14, "#ffffff");
          } else meter(cv, x - w / 2, h.h - 20, w, 10, kites[0].heat, kites[0].hot ? "#8a84a0" : "#ffb02e");
        }
        if (h.phase === "play") pad.draw(cv, h.input, "pull");
      }
      if (say.t > 0) label(g, say.s, h.w / 2, h.h * 0.3, clamp(h.w / 12, 28, 60) * (1 + Math.max(0, say.t - 1.3) * 0.5), say.c);
    },
    poster() {
      h.level = 1;
      this.reset();
      kites = [mine(), make(W * 0.14, FOES[1][1], FOES[1][2], "Bunty", 1, 0.5), make(W * 0.86, FOES[2][1], FOES[2][2], "Pinky", 3, 0.5)];
      Object.assign(kites[0], { x: W * 0.36, y: H * 0.72, r: -0.45, pull: true, fade: 1 });
      Object.assign(kites[1], { x: W * 0.62, y: H * 0.8, r: 0.62, fade: 1 });
      Object.assign(kites[2], { x: W * 0.84, y: H * 0.5, r: -0.12, fade: 1 });
      for (const k of kites) k.tail = Array.from({ length: 15 }, (_, n) => ({ x: k.x - Math.sin(k.r) * (0.55 + n * 0.13) + Math.sin(n * 0.7) * 0.12, y: k.y - Math.cos(k.r) * (0.55 + n * 0.13) }));
      const c = cross(kites[0], kites[1]);
      if (c) bits.burst(X(c.x), Y(c.y), ["#ffffff", "#ffe27a", "#ff9a3a"], 34, s * 4, s * 0.1, { life: 2 });
      bits.update(0.12);
      loose = [{ x: W * 0.15, y: H * 0.56, vx: 0, vy: 0, a: "#3cb878", b: "#ffffff", pat: 2, t: 0, r: 1.1, string: 1.5, got: false }];
      this.draw(0);
    },
    resize(w, hh) {
      cv.resize(w, hh, Math.min(2, window.devicePixelRatio || 1));
      const oW = W;
      s = Math.min(hh / 10, w / (hh > w ? 6.6 : 11));
      W = w / s;
      H = hh / s;
      if (kites.length && oW !== W) for (const k of kites) {
        k.ax *= W / oW;
        k.x *= W / oW;
      }
      const r = seeded(5);
      lamps = Array.from({ length: 12 }, () => ({ x: r() * W, y: 2 + r() * (H - 2), s: 0.6 + r() }));
      far = Array.from({ length: Math.round(W * 0.8) }, () => ({ x: r() * W, y: H * (0.42 + r() * 0.5), c: pick(["#ff8a6a", "#ffd27a", "#8ad0ff", "#c09aff", "#8ae0b0"]), p: r() * 9, s: 0.13 + r() * 0.14 }));
      town();
    },
    destroy() {
      cv.destroy();
    },
  };
}
