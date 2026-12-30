import { Bits, Canvas2, disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 126, root: 35, mood: "major", chords: [0, 5, 3, 4], lead: [0, 2, 1, -1, 2, 3, -1, 1, 0, 2, -1, 4, 3, -1, 2, -1], beat: "break" };
export const LEVELS = 20;

const BODY: Record<string, [string, string]> = { inky: ["#1d1a2b", "#ff3b5c"], mint: ["#0e7f6b", "#ffd23f"], sunny: ["#ff7a1a", "#ffffff"], royal: ["#5a2fd0", "#ffc21a"] };
const SKIES = [
  ["#ffcf6b", "#ff8f6b", "#e8644f", "#c94a4a"],
  ["#8fe0ff", "#d5f6ec", "#7cc9c0", "#4fa3a5"],
  ["#c3b2ff", "#ffd1dc", "#a487e0", "#7a5fc4"],
  ["#b7ec9a", "#f7ffd6", "#7fc56c", "#4c9c56"],
];
interface Hook {
  x: number;
  y: number;
  bx: number;
  amp: number;
}
interface Pad {
  x: number;
  y: number;
  k: number;
}
interface Map2 {
  hooks: Hook[];
  pads: Pad[];
  saws: { x: number; y: number; r: number }[];
  coins: { x: number; y: number; got: boolean }[];
  end: number;
}
function make(n: number): Map2 {
  const r = seeded(n * 53 + 7);
  const R = (a: number, b: number) => a + r() * (b - a);
  const d = (n - 1) / (LEVELS - 1);
  const m: Map2 = { hooks: [], pads: [], saws: [], coins: [], end: 0 };
  let x = 210;
  const count = Math.round(lerp(9, 24, d));
  for (let i = 0; i < count; i++) {
    const y = i < 2 ? 190 : R(130, 270);
    m.hooks.push({ x, bx: x, y, amp: i > 2 && r() < d * 0.4 ? 46 : 0 });
    if (r() < 0.75) for (let k = -1; k <= 1; k++) m.coins.push({ x: x + 150 + k * 42, y: y + 190 - Math.abs(k) * -14, got: false });
    if (i > 2 && i < count - 1 && r() < 0.25) {
      // Swap a hook for a bounce pad to break up the rhythm.
      m.pads.push({ x: x + R(300, 340), y: 610, k: 0 });
      x += R(610, 660);
    } else {
      if (i > 3 && r() < d * 0.6) m.saws.push({ x: x + R(130, 180), y: r() < 0.6 ? 640 : 70, r: 40 });
      x += R(lerp(290, 330, d), lerp(330, 390, d));
    }
  }
  m.end = x + 90;
  return m;
}
interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  on: number;
  len: number;
  t: number;
  stand: boolean;
  was: boolean;
  dead: boolean;
  bounced: number;
}
interface Joint {
  x: number;
  y: number;
  px: number;
  py: number;
}
const G = 1500;

export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const bits = new Bits();
  let M = make(1), x = 0, y = 0, vx = 0, vy = 0, on = -1, t = 0, dead = false, done = false, stand = true, camX = 0, camY = 0, zoom = 1, got = 0, spin = 0, spinV = 0, near = -1, start = 0, posing = false;
  let B: Body = { x: 0, y: 300, vx: 0, vy: 0, on: -1, len: 0, t: 0, stand: true, was: false, dead: false, bounced: -1 };
  let plan: boolean[] = [];
  // Loose limbs trail behind the body.
  let limbs: Joint[] = [];
  const mk = (): Joint => ({ x, y, px: x, py: y });

  const hookX = (i: number, at: number) => M.hooks[i].bx + Math.sin(at * 1.6 + i) * M.hooks[i].amp;
  function nearest(q: Body) {
    let b = -1, bd = 430;
    M.hooks.forEach((k, i) => {
      const kx = hookX(i, q.t), d = Math.hypot(kx - q.x, k.y - q.y) + (kx < q.x - 40 ? 260 : 0);
      if (d < bd) {
        bd = d;
        b = i;
      }
    });
    return b;
  }
  /** One frame of physics. The demo bot runs the same code ahead of time to plan. */
  function advance(q: Body, hold: boolean, dt: number) {
    q.t += dt;
    q.bounced = -1;
    if (hold && !q.was && q.on < 0) {
      q.on = nearest(q);
      if (q.on >= 0) {
        q.len = Math.max(90, Math.hypot(hookX(q.on, q.t) - q.x, M.hooks[q.on].y - q.y));
        if (q.stand) q.vx = 260;
        q.stand = false;
      }
    } else if (!hold && q.on >= 0) {
      q.on = -1;
      q.vx *= 1.06;
      q.vy = q.vy * 1.06 - 60;
    }
    q.was = hold;
    if (q.stand) return;
    const n = 4, s = dt / n;
    for (let i = 0; i < n; i++) {
      q.vy += G * s;
      if (q.on >= 0) {
        // A gentle push along the arc keeps swings lively.
        const sp = Math.hypot(q.vx, q.vy) || 1;
        if (sp < 900) {
          q.vx += (q.vx / sp) * 330 * s;
          q.vy += (q.vy / sp) * 330 * s;
        }
        q.len = Math.max(110, q.len - 46 * s);
      }
      q.x += q.vx * s;
      q.y += q.vy * s;
      if (q.on >= 0) {
        const kx = hookX(q.on, q.t), ky = M.hooks[q.on].y;
        const dx = q.x - kx, dy = q.y - ky, d = Math.hypot(dx, dy) || 1;
        if (d > q.len) {
          q.x = kx + (dx / d) * q.len;
          q.y = ky + (dy / d) * q.len;
          const out = (q.vx * dx + q.vy * dy) / d;
          if (out > 0) {
            q.vx -= (dx / d) * out;
            q.vy -= (dy / d) * out;
          }
        }
      }
      for (let k = 0; k < M.pads.length; k++) {
        const p = M.pads[k];
        if (q.vy > 0 && Math.abs(q.x - p.x) < 88 && q.y > p.y - 26 && q.y < p.y + 24) {
          q.y = p.y - 26;
          q.vy = -940;
          q.vx = Math.max(q.vx, 330);
          q.on = -1;
          q.bounced = k;
        }
      }
    }
    q.vx *= Math.exp(-0.12 * dt);
    q.dead = q.y > 790 || M.saws.some((w) => Math.hypot(w.x - q.x, w.y - q.y) < w.r + 15);
  }
  /** Look a few swings ahead and return frames to hold / let go, first swing only. */
  function think(): boolean[] {
    let beam: { q: Body; first: boolean[] }[] = [{ q: { ...B }, first: [] }];
    let best = beam[0];
    for (let depth = 0; depth < 4; depth++) {
      const next: typeof beam = [];
      for (const b of beam)
        for (let r = depth ? 6 : 0; r <= 42; r += 6) {
          // let go for r frames, then hold; every few frames of holding is a possible next step
          const q = { ...b.q };
          for (let i = 0; i < r && !q.dead; i++) advance(q, false, 1 / 60);
          for (let i = 1; i <= 78 && !q.dead; i++) {
            advance(q, true, 1 / 60);
            if (q.x > M.end) i = 78;
            if ((i % 6 === 0 && i > 10 && q.vx > 0) || q.x > M.end)
              next.push({ q: { ...q }, first: depth ? b.first : [...Array<boolean>(r).fill(false), ...Array<boolean>(i).fill(true), false] });
          }
        }
      if (!next.length) break;
      const val = (q: Body) => q.x + q.vx * 0.25 - Math.max(0, q.y - 420) * 0.6 - Math.max(0, q.vy) * 0.1;
      next.sort((u, v) => val(v.q) - val(u.q));
      best = next[0];
      if (best.q.x > M.end) break;
      beam = next.filter((_, i) => i < 14 || i % Math.ceil(next.length / 14) === 0);
    }
    return best.first.length ? best.first : [true];
  }
  function die() {
    if (dead || done) return;
    dead = true;
    on = -1;
    cv.shake = 12;
    bits.burst(x, Math.min(y, 720), [...(BODY[h.skin] ?? BODY.inky), "#fff"], 30, 460, 8, { up: 200 });
    h.sound.boom();
    h.over(`${Math.floor((x / M.end) * 100)}% there`);
  }
  return {
    reset() {
      M = make(h.level);
      x = 0;
      y = 300;
      vx = vy = t = got = spin = spinV = 0;
      on = near = -1;
      dead = done = false;
      stand = true;
      B = { x, y, vx, vy, on, len: 0, t: 0, stand, was: false, dead: false, bounced: -1 };
      plan = [];
      posing = false;
      camX = 180;
      camY = 340;
      zoom = 1;
      start = 0;
      limbs = Array.from({ length: 6 }, mk);
      bits.list = [];
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      M.hooks.forEach((k, i) => (k.x = hookX(i, B.t)));
      M.pads.forEach((p) => (p.k = Math.max(0, p.k - dt * 4)));
      if (dead) return;
      const i = h.input;
      let hold = !done && (i.down || i.held("Space", "ArrowUp", "KeyW"));
      if (h.auto) {
        if (!plan.length && !done) plan = think();
        hold = plan.shift() ?? false;
      }
      const wasOn = B.on;
      advance(B, hold, dt);
      ({ x, y, vx, vy, on, stand } = B);
      near = nearest(B);
      if (on >= 0 && wasOn < 0) {
        h.sound.tone(700, 0.07, { type: "triangle", vol: 0.12, to: 1000 });
        bits.ring(M.hooks[on].x, M.hooks[on].y, "#fff", 36);
      } else if (on < 0 && wasOn >= 0) {
        spinV = clamp(vx * 0.008, -7, 7);
        h.sound.whoosh();
      }
      if (B.bounced >= 0) {
        const p = M.pads[B.bounced];
        p.k = 1;
        spinV = 9;
        h.sound.pop(9);
        h.sound.jump();
        bits.burst(p.x, p.y, ["#fff", "#ffd23f"], 14, 300, 6);
      }
      if (stand) return;
      if (B.dead && !done) return die();
      for (const c of M.coins)
        if (!c.got && Math.hypot(c.x - x, c.y - y) < 48) {
          c.got = true;
          got++;
          h.coin();
          h.sound.coin(got % 8);
          bits.burst(c.x, c.y, ["#ffd23f", "#fff"], 7, 180, 4, { life: 0.35 });
        }
      const pc = clamp((x - start) / (M.end - start), 0, 1);
      h.score(Math.floor(pc * 100) + got * 5);
      h.stat(`Level ${h.level} · ${Math.floor(pc * 100)}%`);
      if (x > M.end && !done) {
        done = true;
        on = B.on = -1;
        for (let k = 0; k < 6; k++) bits.burst(x, y - 120 + k * 60, ["#ffd23f", "#ff4f7b", "#2fa8ff", "#2fcf74"], 14, 480, 8, { kind: "chip", life: 1.4 });
        const f = got / M.coins.length;
        h.win(f > 0.55 ? 3 : f > 0.25 ? 2 : 1);
      }
      if (done) {
        B.vx *= Math.exp(-2 * dt);
        if (B.y > 560) {
          B.y = 560;
          B.vy = -500;
        }
      }
    },
    draw(dt) {
      const g = cv.g;
      const sky = SKIES[Math.floor((h.level - 1) / 5) % 4];
      cv.begin(dt);
      const k = dt || 0.016;
      const far = clamp(Math.hypot(vx, vy) / 1500, 0, 0.16);
      zoom += (1 - far - zoom) * ease(2, k);
      camX += (x + clamp(vx * 0.24, -40, 230) + 60 - camX) * ease(6, k);
      camY += (clamp(y, 160, 520) * 0.45 + 200 - camY) * ease(4, k);
      const s = Math.min(cv.h / 760, cv.w / 620) * zoom;
      cv.sky([[0, sky[0]], [1, sky[1]]]);
      disc(g, cv.w * 0.74, cv.h * 0.3, cv.h * 0.13, "rgba(255,255,255,.55)");
      for (const [par, c, hh, w] of [[0.16, sky[2], 0.42, 150], [0.34, sky[3], 0.27, 190]] as [number, string, number, number][]) {
        g.globalAlpha = par < 0.2 ? 0.5 : 0.72;
        const off = camX * s * par;
        for (let i = Math.floor(off / w) - 1; i < (off + cv.w) / w + 1; i++) {
          const q = ((i * 83) % 97 + 97) % 97;
          const H = cv.h * hh * (0.6 + q / 120), bx = i * w - off;
          g.fillStyle = c;
          rr(g, bx, cv.h - H, w * 0.76, H + 30, 12);
          g.fill();
          g.fillStyle = "rgba(255,255,255,.2)";
          for (let a = 0; a < 3; a++) for (let b = 0; b < H / 40 - 1; b++) if ((a * 7 + b * 5 + q) % 3) g.fillRect(bx + 18 + a * w * 0.22, cv.h - H + 22 + b * 38, w * 0.1, 17);
        }
      }
      g.globalAlpha = 1;
      g.save();
      g.translate(cv.w * 0.4, cv.h / 2);
      g.scale(s, s);
      g.translate(-camX, -camY);
      const x0 = camX - cv.w / s, x1 = camX + cv.w / s;
      const [c1, c2] = BODY[h.skin] ?? BODY.inky;
      // Spiky floor
      g.fillStyle = "#1d1a2b";
      g.fillRect(x0, 762, x1 - x0, 500);
      g.beginPath();
      for (let q = Math.floor(x0 / 38) * 38; q < x1; q += 38) {
        g.moveTo(q, 764);
        g.lineTo(q + 19, 724);
        g.lineTo(q + 38, 764);
      }
      g.fill();
      rr(g, -150, 352, 200, 900, 20);
      g.fillStyle = "#1d1a2b";
      g.fill();
      rr(g, -150, 352, 200, 26, 12);
      g.fillStyle = c2;
      g.fill();
      // Finish
      for (let a = 0; a < 26; a++) for (let b = 0; b < 2; b++) {
        g.fillStyle = (a + b) % 2 ? "#1d1a2b" : "#fff";
        g.fillRect(M.end + b * 22, -40 + a * 31, 22, 31);
      }
      label(g, "FINISH", M.end + 22, 90, 40, "#ffd23f");
      for (const p of M.pads) {
        const q = Math.sin(p.k * Math.PI) * 16;
        g.fillStyle = "#1d1a2b";
        g.fillRect(p.x - 9, p.y + 8, 18, 200);
        rr(g, p.x - 82, p.y - 6 + q, 164, 28, 14);
        g.fill();
        rr(g, p.x - 76, p.y - 12 + q, 152, 20, 10);
        g.fillStyle = "#2fcf74";
        g.fill();
        g.fillStyle = "#d5ffe0";
        for (const a of [-38, 0, 38]) {
          g.beginPath();
          g.moveTo(p.x + a - 9, p.y + 3 + q);
          g.lineTo(p.x + a, p.y - 8 + q);
          g.lineTo(p.x + a + 9, p.y + 3 + q);
          g.fill();
        }
      }
      for (const w of M.saws) {
        g.save();
        g.translate(w.x, w.y);
        g.rotate(t * 6);
        g.fillStyle = "#1d1a2b";
        g.beginPath();
        for (let a = 0; a < 24; a++) g.lineTo(Math.cos((a / 24) * TAU) * (a % 2 ? w.r : w.r * 1.26), Math.sin((a / 24) * TAU) * (a % 2 ? w.r : w.r * 1.26));
        g.fill();
        disc(g, 0, 0, w.r * 0.6, "#ff3b5c");
        disc(g, 0, 0, w.r * 0.22, "#1d1a2b");
        g.restore();
      }
      for (const c of M.coins)
        if (!c.got) {
          const w = Math.abs(Math.cos(t * 3 + c.x));
          g.save();
          g.translate(c.x, c.y);
          g.scale(0.25 + w * 0.75, 1);
          disc(g, 0, 0, 17, "#c97a00");
          disc(g, 0, -1, 14, "#ffc21a");
          disc(g, 0, -1, 9, "#ffe37a");
          g.restore();
        }
      M.hooks.forEach((q, i) => {
        if (q.x < x0 || q.x > x1) return;
        const hot = i === (on >= 0 ? on : near) && !dead && !done;
        if (hot && on < 0) {
          g.strokeStyle = "rgba(255,255,255,.75)";
          g.lineWidth = 4;
          g.setLineDash([12, 10]);
          g.lineDashOffset = -t * 40;
          g.beginPath();
          g.arc(q.x, q.y, 34 + Math.sin(t * 6) * 3, 0, TAU);
          g.stroke();
          g.setLineDash([]);
        }
        disc(g, q.x, q.y, 20, "#1d1a2b");
        disc(g, q.x, q.y, 13, hot ? c2 : "#fff");
        disc(g, q.x, q.y, 5, "#1d1a2b");
      });
      if (!dead) {
        // Body axis: hang from the rope, or tumble in the air.
        let a: number;
        if (on >= 0) {
          const q = M.hooks[on];
          a = Math.atan2(x - q.x, -(y - q.y)) + Math.PI;
          spin = a;
          g.strokeStyle = "#1d1a2b";
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(q.x, q.y);
          g.lineTo(x, y - 6);
          g.stroke();
        } else if (stand) a = 0;
        else {
          spin += spinV * dt;
          spinV *= Math.exp(-0.7 * dt);
          a = spin;
        }
        const ux = Math.sin(a), uy = -Math.cos(a); // towards the head
        const P = (f: number, sd = 0) => [x + ux * f - uy * sd, y + uy * f + ux * sd] as const;
        const hang = on >= 0;
        const sh = P(hang ? -26 : 14), hip = P(hang ? -62 : -22), head = P(hang ? -8 : 36, hang ? 15 : 0);
        const anchor = [sh, sh, hip, hip];
        const rest = stand ? [[-16, 26], [16, 26], [-9, 34], [9, 34]] : hang ? [[0, 0], [-18, 26], [-20, 32], [-6, 36]] : [[-26, -8], [26, -8], [-18, 28], [18, 28]];
        g.lineCap = "round";
        g.lineJoin = "round";
        const draw = (w: number, col: string) => {
          g.strokeStyle = col;
          g.lineWidth = w;
          g.beginPath();
          g.moveTo(sh[0], sh[1]);
          g.lineTo(hip[0], hip[1]);
          g.stroke();
          for (let q = 0; q < 4; q++) {
            const l = limbs[q];
            const A = anchor[q];
            g.beginPath();
            g.moveTo(A[0], A[1]);
            if (q === 0 && hang) g.lineTo(x, y - 4);
            else {
              const mx = (A[0] + l.x) / 2 + (q < 2 ? -6 : 7), my = (A[1] + l.y) / 2;
              g.quadraticCurveTo(mx, my, l.x, l.y);
            }
            g.stroke();
          }
        };
        for (let q = 0; q < 4; q++) {
          const l = limbs[q], A = anchor[q], [rx, ry] = rest[q];
          const tx = A[0] + (hang || stand ? rx - vx * 0.03 : ux * -ry - uy * rx), ty = A[1] + (hang || stand ? ry : uy * -ry + ux * rx);
          const e = ease(stand ? 40 : 16, dt || 0.016);
          l.x += (tx - l.x) * e + vx * (dt || 0) * 0.72;
          l.y += (ty - l.y) * e + vy * (dt || 0) * 0.72;
          const d = Math.hypot(l.x - A[0], l.y - A[1]) || 1, mx = q < 2 ? 34 : 42;
          if (d > mx) {
            l.x = A[0] + ((l.x - A[0]) / d) * mx;
            l.y = A[1] + ((l.y - A[1]) / d) * mx;
          }
        }
        draw(17, "rgba(255,255,255,.9)");
        disc(g, head[0], head[1], 21, "rgba(255,255,255,.9)");
        draw(11, c1);
        disc(g, head[0], head[1], 17.5, c1);
        // Headband with fluttering tails.
        g.strokeStyle = c2;
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(head[0] - 16, head[1] - 4);
        g.lineTo(head[0] + 16, head[1] - 4);
        g.stroke();
        g.lineWidth = 5;
        for (const o of [0, 7]) {
          g.beginPath();
          g.moveTo(head[0] - 15, head[1] - 4);
          g.quadraticCurveTo(head[0] - 26, head[1] - 10 + o + Math.sin(t * 13 + o) * 5, head[0] - 38 - clamp(vx * 0.02, 0, 18), head[1] - 2 + o + Math.sin(t * 11 + o) * 7);
          g.stroke();
        }
      }
      bits.draw(g);
      g.restore();
      if (h.phase === "play" && !posing && (stand || (h.level === 1 && x < 700)) && !dead) label(g, on >= 0 ? "Release on the upswing!" : h.input.touch ? "HOLD to swing" : "HOLD click or Space to swing", cv.w / 2, cv.h * 0.87, 26);
    },
    poster() {
      const q = M.hooks[1];
      stand = false;
      on = 1;
      const len = 215;
      posing = true;
      x = q.x + Math.sin(0.72) * len;
      y = q.y + Math.cos(0.72) * len;
      vx = 560;
      vy = -300;
      limbs = Array.from({ length: 6 }, mk);
      bits.list = [];
      const s = Math.min(cv.h / 760, cv.w / 620);
      this.draw(0.03);
      zoom = Math.min(cv.w, cv.h) / 385 / s;
      camX = (x + q.x) / 2 + (cv.w * -0.1) / (s * zoom) + 6;
      camY = (y + q.y) / 2 + 22;
      M.coins = [0, 1, 2].map((i) => ({ x: x + 34 + i * 34, y: y - 92 - i * 42, got: false }));
      vx = 0;
      vy = 0;
      const cx = camX, cy = camY;
      this.draw(1e-6);
      camX = cx;
      camY = cy;
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
