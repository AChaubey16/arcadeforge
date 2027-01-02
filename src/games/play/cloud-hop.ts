import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 132, root: 45, mood: "major", chords: [0, 3, 4, 3], lead: [0, 2, 4, 5, -1, 4, 2, -1, 0, 2, 4, 7, -1, 5, 4, -1] };

const VW = 420, GRAV = 1500, JUMP = 830;
const BIRD: Record<string, [body: string, belly: string, beak: string]> = { pip: ["#ffb81c", "#fff0c2", "#ff7a2e"], frost: ["#4fb8ff", "#e6f6ff", "#ffb02e"], berry: ["#ff6fa8", "#ffe3ee", "#ffb02e"], night: ["#5a4bd8", "#d9d2ff", "#ffd23f"] };
/** Sky from the ground up to space: height, top, bottom. */
const AIR: [number, string, string][] = [[0, "#3aa0f5", "#bfe9ff"], [4000, "#5a7cf0", "#ffc9d8"], [8000, "#4a2f9a", "#ff8f8a"], [12500, "#141a52", "#5a4f9a"], [18000, "#060520", "#2a1555"]];
type Kind = "cloud" | "slide" | "crumb" | "fade" | "spring";
interface Pad { x: number; y: number; w: number; k: Kind; v: number; hit: number; gone: number; seed: number }
interface Item { x: number; y: number; k: "coin" | "balloon" | "shield"; t: number }
interface Foe { x: number; y: number; k: "storm" | "bee"; v: number; t: number; dead: number }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.meadow, 81), R = seeded(4);
  const puffs = Array.from({ length: 16 }, (_, i) => ({ x: R() * 1.2 - 0.1, y: R() * 1400, s: 0.5 + R() * 1.1, p: 0.18 + (i % 4) * 0.12 })), stars = Array.from({ length: 110 }, () => ({ x: R(), y: R(), r: 0.5 + R() * 1.5, p: R() * 6 }));
  let t = 0, x = 0, y = 0, vx = 0, vy = 0, cam = 0, top = 0, pads: Pad[] = [], items: Item[] = [], foes: Foe[] = [], face = 1, squash = 0, fly = 0, shield = 0, dead = false, u = 1, X0 = 0, VH = 700, last = 0, lastX = 0, score = 0, extra = 0, safe = 0, goal = 0, flap = 0, mx = -1, used = false;
  const layout = () => {
    u = Math.min(cv.w / VW, cv.h / 560);
    X0 = (cv.w - VW * u) / 2;
    VH = cv.h / u;
  };
  const SX = (a: number) => X0 + a * u, SY = (b: number) => cv.h - (b - cam) * u;
  function grow() {
    while (last < cam + VH + 300) {
      const k = clamp(last / 14000, 0, 1), step = last < 300 ? 78 : rand(56, lerp(96, 176, k));
      last += step;
      const r = Math.random();
      let kind: Kind = r < 0.5 - k * 0.2 ? "cloud" : r < 0.68 ? "slide" : r < 0.82 ? "fade" : r < 0.9 ? "spring" : "crumb";
      if (last < 600) kind = r > 0.9 ? "spring" : "cloud";
      const w = kind === "spring" ? 74 : lerp(86, 64, k) * rand(0.9, 1.15), nx = clamp(lastX + rand(-1, 1) * 190, 46, VW - 46);
      lastX = nx;
      pads.push({ x: nx, y: last, w, k: kind, v: kind === "slide" ? pick([-1, 1]) * rand(50, 70 + k * 80) : 0, hit: 0, gone: 0, seed: Math.random() * 9 });
      // A crumbling cloud never stands alone: there is always a solid one close by.
      if (kind === "crumb") pads.push({ x: clamp(nx + (nx > VW / 2 ? -150 : 150), 46, VW - 46), y: last + rand(-14, 14), w, k: "cloud", v: 0, hit: 0, gone: 0, seed: 3 });
      const q = Math.random();
      if (q < 0.2) for (let i = 0; i < 3; i++) items.push({ x: nx + (i - 1) * 26, y: last + 46 + (i === 1 ? 12 : 0), k: "coin", t: i * 0.4 });
      else if (q < 0.225 && last > 900) items.push({ x: nx, y: last + 40, k: "balloon", t: 0 });
      else if (q < 0.25 && last > 1500) items.push({ x: nx, y: last + 40, k: "shield", t: 0 });
      else if (q < 0.29 + k * 0.08 && last > 1800) {
        const far = nx > VW / 2 ? rand(50, 130) : rand(VW - 130, VW - 50);
        foes.push({ x: far, y: last + 60, k: Math.random() < 0.5 ? "storm" : "bee", v: pick([-1, 1]) * rand(30, 70), t: rand(0, 6), dead: 0 });
      }
    }
  }
  function hop(p: Pad) {
    vy = p.k === "spring" ? JUMP * 1.62 : JUMP;
    squash = 1;
    p.hit = 1;
    if (p.k === "spring") {
      h.sound.tone(260, 0.3, { type: "triangle", vol: 0.3, to: 900 });
      bits.burst(SX(x), SY(p.y), ["#ffffff", "#ffd23f"], 12, 260, 5);
    } else {
      h.sound.jump();
      bits.burst(SX(x), SY(p.y), "#ffffff", 6, 130, 5, { grav: 200 });
    }
    if (p.k === "fade") p.gone = 0.001;
  }
  function die(why: string) {
    dead = true;
    h.sound.lose();
    h.over(why);
  }
  function puff(g: Ctx, px: number, py: number, w: number, c: string, lo: string) {
    // A flat-bottomed cloud w wide, its walking surface at py.
    const r = w * 0.17;
    for (const [pass, col] of [[1, lo], [0, c]] as [number, string][]) {
      g.fillStyle = col;
      g.beginPath();
      for (const [a, b, q] of [[-0.36, 0.5, 0.92], [-0.14, 0.34, 1.16], [0.13, 0.3, 1.22], [0.36, 0.5, 0.95], [0, 0.7, 1.1]]) {
        g.moveTo(px + a * w + q * r, py + b * r * 1.6);
        g.arc(px + a * w, py + (b * 1.6 + pass * 0.42) * r, q * r, 0, TAU);
      }
      g.fill();
    }
  }
  function bird(g: Ctx, px: number, py: number, s: number) {
    const [c, belly, beak] = BIRD[h.skin] ?? BIRD.pip, q = 1 + Math.sin(squash * Math.PI) * 0.22, st = clamp(vy / 1800, -0.14, 0.2);
    g.save();
    g.translate(px, py);
    g.scale(face * s * q * (1 - st), s * (2 - q) * (1 + st));
    // Feet
    g.strokeStyle = beak;
    g.lineWidth = 3.6;
    g.lineCap = "round";
    for (const f of [-7, 7]) {
      const k = vy > 0 ? 3 : 7;
      g.beginPath();
      g.moveTo(f, 16);
      g.lineTo(f - 1, 18 + k);
      g.lineTo(f + 5, 18 + k);
      g.stroke();
    }
    const wing = Math.sin(flap) * 0.7;
    const w = (d: number) => {
      g.save();
      g.translate(-9 + d * 3, 1 - d);
      g.rotate(-0.5 - wing * (d ? 0.8 : 1));
      g.fillStyle = shade(c, d ? -0.3 : -0.14);
      g.beginPath();
      g.ellipse(-9, 2, 14, 7.5, 0.25, 0, TAU);
      g.fill();
      g.restore();
    };
    w(1);
    g.fillStyle = shade(c, -0.22);
    g.beginPath();
    g.ellipse(0, 1.5, 21, 20, 0, 0, TAU);
    g.fill();
    const gr = g.createRadialGradient(-5, -9, 2, 0, 0, 23);
    gr.addColorStop(0, shade(c, 0.35));
    gr.addColorStop(1, c);
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(0, 0, 21, 20, 0, 0, TAU);
    g.fill();
    g.fillStyle = belly;
    g.beginPath();
    g.ellipse(5, 7, 12, 10.5, 0, 0, TAU);
    g.fill();
    g.strokeStyle = c;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-2, -18);
    g.quadraticCurveTo(-8, -28, -13, -25);
    g.moveTo(1, -18);
    g.quadraticCurveTo(0, -31, -5, -32);
    g.stroke();
    disc(g, 9, -6, 6.6, "#ffffff");
    disc(g, 10.8 + (vy < 0 ? 0 : 0.5), -6 + (vy < 0 ? 1.8 : -1.5), 3.6, "#1a1626");
    disc(g, 12, -7.6 + (vy < 0 ? 1.8 : -1.5), 1.2, "#ffffff");
    disc(g, 2.5, 3, 3.2, "rgba(255,90,110,.35)");
    g.fillStyle = beak;
    g.beginPath();
    g.moveTo(16, -4);
    g.lineTo(28, 0.5);
    g.lineTo(16, 4.5);
    g.fill();
    g.fillStyle = shade(beak, -0.2);
    g.beginPath();
    g.moveTo(16, 0.5);
    g.lineTo(28, 0.5);
    g.lineTo(16, 4.5);
    g.fill();
    w(0);
    g.restore();
  }
  function balloon(g: Ctx, px: number, py: number, s: number) {
    g.strokeStyle = "rgba(255,255,255,.85)";
    g.lineWidth = 2;
    for (const [a, b, c] of [[-15, -52, "#ff4f6e"], [15, -54, "#3ec6ff"], [0, -66, "#ffd23f"]] as [number, number, string][]) {
      g.beginPath();
      g.moveTo(px, py - 12 * s);
      g.lineTo(px + a * s, py + (b + 16) * s);
      g.stroke();
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(px + a * s, py + b * s, 14 * s, 17 * s, 0, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.55)";
      g.beginPath();
      g.ellipse(px + (a - 5) * s, py + (b - 6) * s, 3.4 * s, 5.5 * s, 0.4, 0, TAU);
      g.fill();
    }
  }
  return {
    reset() {
      layout();
      pads = [{ x: VW / 2, y: 40, w: 150, k: "cloud", v: 0, hit: 0, gone: 0, seed: 1 }];
      items = [];
      foes = [];
      bits.list = [];
      t = cam = top = score = extra = fly = shield = squash = safe = flap = goal = 0;
      last = 40;
      lastX = VW / 2;
      x = VW / 2;
      y = 62;
      vx = 0;
      vy = JUMP;
      dead = used = false;
      mx = -1;
      face = 1;
      grow();
      h.score(0);
    },
    revive() {
      dead = false;
      y = cam + 140;
      x = VW / 2;
      vy = JUMP;
      fly = 2;
      safe = 2.5;
      foes = foes.filter((f) => f.y > cam + VH);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      squash = Math.max(0, squash - dt * 5);
      flap += dt * (fly > 0 ? 30 : vy > 0 ? 18 : 7);
      for (const p of pads) {
        p.hit = Math.max(0, p.hit - dt * 4);
        if (p.gone > 0) {
          p.gone += dt * 2.6;
          if (p.k === "crumb") p.y -= p.gone * 260 * dt;
        }
        p.x += p.v * dt;
        if (p.x < p.w / 2 || p.x > VW - p.w / 2) {
          p.v = -p.v;
          p.x = clamp(p.x, p.w / 2, VW - p.w / 2);
        }
      }
      pads = pads.filter((p) => p.gone < 1 && p.y > cam - 60);
      for (const f of foes) {
        f.t += dt;
        if (f.dead) {
          f.dead += dt;
          f.y -= f.dead * 700 * dt;
          continue;
        }
        f.x += f.v * dt;
        f.y += Math.sin(f.t * 3) * 14 * dt;
        if (f.x < 30 || f.x > VW - 30) f.v = -f.v;
      }
      foes = foes.filter((f) => f.y > cam - 80);
      if (dead) {
        vy -= GRAV * dt;
        y += vy * dt;
        return;
      }
      safe -= dt;
      const i = h.input;
      let ax = 0;
      if (h.auto) {
        // Highest cloud the bird can still get over to before it drops past it.
        const way = (px: number) => Math.min(Math.abs(px - x), VW - Math.abs(px - x)), fit = pads.filter((p) => {
          const q = vy * vy - 2 * GRAV * (p.y + 24 - y);
          return p.k !== "crumb" && !p.gone && q > 0 && way(p.x) - p.w * 0.4 < ((vy + Math.sqrt(q)) / GRAV) * 330 && !foes.some((f) => !f.dead && Math.hypot(f.x - p.x, f.y - p.y) < 90);
        }), aim = fit.sort((p, q) => q.y - p.y)[0];
        goal = aim ? aim.x + aim.v * 0.2 : x;
        const d = goal - x;
        ax = clamp((Math.abs(d) > VW / 2 ? -Math.sign(d) * 99 : d) / 30, -1, 1);
      } else {
        ax = i.axis;
        if (ax) used = true;
        if (i.touch) {
          if (i.down) ax = clamp(((i.x - X0) / u - x) / 46, -1, 1);
        } else if (!ax) {
          if (i.x !== mx && mx >= 0) used = false;
          mx = i.x;
          if (!used && i.x > 0) ax = clamp(((i.x - X0) / u - x) / 60, -1, 1);
        }
      }
      vx += (ax * 430 - vx) * ease(9, dt);
      if (Math.abs(vx) > 25) face = Math.sign(vx);
      x += vx * dt;
      if (x < -16) x = VW + 16;
      if (x > VW + 16) x = -16;
      const py = y;
      if (fly > 0) {
        fly -= dt;
        vy += (880 - vy) * ease(4, dt);
        if (Math.random() < dt * 26) bits.burst(SX(x), SY(y - 18), ["#ffffff", "#bfe9ff"], 1, 60, 6);
        if (fly <= 0) bits.burst(SX(x), SY(y + 60), ["#ff4f6e", "#3ec6ff", "#ffd23f"], 20, 300, 6);
      } else vy -= GRAV * dt;
      y += vy * dt;
      if (vy < 0) for (const p of pads) {
        if (p.gone || Math.abs(p.x - x) > p.w / 2 + 11 || py - 22 < p.y - 2 || y - 22 > p.y) continue;
        if (p.k === "crumb") {
          p.gone = 0.001;
          h.sound.noise(0.12, { f: 700, vol: 0.2 });
          bits.burst(SX(p.x), SY(p.y), ["#c9a07a", "#a87f5c"], 8, 160, 5);
          continue;
        }
        y = p.y + 22;
        hop(p);
        break;
      }
      for (const q of items) {
        q.t += dt;
        if (Math.hypot(q.x - x, q.y - y) > 34) continue;
        q.y = -1e6;
        if (q.k === "coin") {
          extra += 10;
          h.coin(1);
          h.sound.coin(Math.floor(t * 4) % 6);
          bits.burst(SX(x), SY(y), "#ffd23f", 6, 170, 4);
        } else if (q.k === "balloon") {
          fly = 2.6;
          h.sound.winner();
          h.toast("Up, up, up!");
        } else {
          shield = 1;
          h.sound.winner();
          h.toast("Bubble shield");
        }
      }
      items = items.filter((q) => q.y > cam - 60);
      for (const f of foes) {
        if (f.dead || Math.hypot(f.x - x, (f.y - y) * 1.1) > 38) continue;
        if (fly > 0 || (vy < 0 && y > f.y + 12)) {
          f.dead = 0.001;
          vy = Math.max(vy, JUMP);
          extra += 50;
          bits.text(SX(f.x), SY(f.y), "+50", "#ffd23f", 26);
          bits.burst(SX(f.x), SY(f.y), ["#ffffff", "#ffd23f"], 14, 280, 6);
          h.sound.pop(8);
        } else if (shield || safe > 0) {
          f.dead = 0.001;
          if (safe <= 0) shield = 0;
          h.sound.pop(3);
          bits.ring(SX(x), SY(y), "#bfe9ff", 70);
        } else {
          cv.shake = 10;
          vy = 300;
          die(f.k === "storm" ? "Zapped by a storm cloud" : "Stung!");
          return;
        }
      }
      top = Math.max(top, y);
      const want = top - VH * 0.46;
      if (want > cam) cam += (want - cam) * ease(10, dt);
      score = Math.floor(top / 10) + extra;
      h.score(score);
      h.stat(top > 18000 ? "Space" : top > 12500 ? "Night sky" : top > 8000 ? "Sunset" : top > 4000 ? "High clouds" : "Meadow");
      grow();
      if (y < cam - 40) {
        if (h.auto) this.revive!();
        else die("Mind the gap");
      }
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      land.draw(cv, t * 4, t, cam * 1.6);
      const n = Math.max(0, AIR.findIndex((a, k) => cam < (AIR[k + 1]?.[0] ?? 1e9))), a = AIR[n], b = AIR[n + 1] ?? a, k = b === a ? 0 : (cam - a[0]) / (b[0] - a[0]), mix = (p: string, q: string) => {
        const A = parseInt(p.slice(1), 16), B = parseInt(q.slice(1), 16), c = (s: number) => Math.round(lerp((A >> s) & 255, (B >> s) & 255, k));
        return `rgb(${c(16)},${c(8)},${c(0)})`;
      };
      const over = clamp((cam - 250) / 900, 0, 1);
      if (over > 0) {
        g.globalAlpha = over;
        const s = g.createLinearGradient(0, 0, 0, cv.h);
        s.addColorStop(0, mix(a[1], b[1]));
        s.addColorStop(1, mix(a[2], b[2]));
        g.fillStyle = s;
        g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
        g.globalAlpha = 1;
      }
      const night = clamp((cam - 8500) / 4000, 0, 1);
      if (night > 0) for (const s of stars) {
        g.globalAlpha = night * (0.5 + Math.sin(t * 2 + s.p) * 0.4);
        disc(g, s.x * cv.w, (((s.y * cv.h + cam * 0.03 * u) % cv.h) + cv.h) % cv.h, s.r, "#ffffff");
      }
      if (cam > 13000) {
        const py = cv.h * 0.9 - (cam - 13000) * 0.03, pr = cv.h * 0.14;
        g.globalAlpha = clamp((cam - 13000) / 1500, 0, 1);
        disc(g, cv.w * 0.8, py, pr, "#c86bff");
        disc(g, cv.w * 0.8 - pr * 0.25, py - pr * 0.2, pr * 0.72, "#e09aff");
        g.strokeStyle = "#ffd9a0";
        g.lineWidth = pr * 0.16;
        g.beginPath();
        g.ellipse(cv.w * 0.8, py, pr * 1.7, pr * 0.4, -0.35, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
      for (const p of puffs) {
        const yy = ((p.y + cam * p.p) % 1400) / 1400, c = night > 0.5 ? "#3c3f86" : cam > 6500 ? "#ffc0b8" : "#ffffff";
        g.globalAlpha = 0.14 + p.p * 0.3;
        puff(g, p.x * cv.w + Math.sin(t * 0.1 + p.s * 9) * 24, (yy * 1.4 - 0.2) * cv.h, 150 * p.s * u, c, shade(c, -0.08));
        g.globalAlpha = 1;
      }
      if (X0 > 30) {
        // Soft edges show where the bird wraps round.
        for (const s of [0, 1]) {
          const e = s ? X0 + VW * u : X0, gr = g.createLinearGradient(e, 0, e + (s ? 60 : -60), 0);
          gr.addColorStop(0, "rgba(20,16,60,.2)");
          gr.addColorStop(1, "rgba(20,16,60,.36)");
          g.fillStyle = gr;
          g.fillRect(s ? e : -20, -20, X0 + 20, cv.h + 40);
        }
      }
      for (const p of pads) {
        const px = SX(p.x), py = SY(p.y) + Math.sin(p.hit * Math.PI) * 9 * u, w = p.w * u;
        g.globalAlpha = p.gone ? Math.max(0, 1 - p.gone) : 1;
        const [c, lo] = { cloud: ["#ffffff", "#cfe0f6"], slide: ["#bfe6ff", "#7fbdf0"], crumb: ["#d9b48c", "#a87f5c"], fade: ["#ffe0f0", "#ffaed2"], spring: ["#ffffff", "#cfe0f6"] }[p.k];
        puff(g, px, py + w * 0.03, w, c, lo);
        // A turf top says "stand here", so scenery clouds never fool anyone.
        const cap = { cloud: ["#6fd14a", "#3f9e35"], slide: ["#3fa8ff", "#1f6fc4"], crumb: ["#c98a4e", "#8a5a30"], fade: ["#ff7ab8", "#c8458a"], spring: ["#6fd14a", "#3f9e35"] }[p.k], ch = w * 0.17;
        g.fillStyle = cap[1];
        g.beginPath();
        g.roundRect(px - w * 0.5, py - ch * 0.1, w, ch, ch * 0.5);
        for (let q = 0; q < 5; q++) g.arc(px + (q - 2) * w * 0.19, py + ch * 0.75, w * 0.075, 0, TAU);
        g.fill();
        g.fillStyle = cap[0];
        g.beginPath();
        g.roundRect(px - w * 0.5, py - ch * 0.3, w, ch * 0.85, ch * 0.42);
        for (let q = 0; q < 5; q++) g.arc(px + (q - 2) * w * 0.19, py + ch * 0.45, w * 0.06, 0, TAU);
        g.fill();
        g.fillStyle = "rgba(255,255,255,.4)";
        rr(g, px - w * 0.42, py - ch * 0.18, w * 0.84, ch * 0.2, ch * 0.1);
        g.fill();
        if (p.k === "slide") {
          g.fillStyle = "#4a90d8";
          for (const d of [-1, 1]) {
            g.beginPath();
            g.moveTo(px + d * w * 0.24, py + w * 0.27);
            g.lineTo(px + d * w * 0.12, py + w * 0.21);
            g.lineTo(px + d * w * 0.12, py + w * 0.33);
            g.fill();
          }
        } else if (p.k === "crumb") {
          g.strokeStyle = "#7a5a3e";
          g.lineWidth = 2 * u;
          g.beginPath();
          g.moveTo(px - w * 0.24, py + w * 0.02);
          g.lineTo(px - w * 0.1, py + w * 0.16);
          g.lineTo(px + w * 0.02, py + w * 0.06);
          g.lineTo(px + w * 0.16, py + w * 0.2);
          g.stroke();
        } else if (p.k === "spring") {
          const H = (16 + p.hit * 16) * u;
          g.strokeStyle = "#ff4f6e";
          g.lineWidth = 4 * u;
          g.beginPath();
          for (let q = 0; q <= 5; q++) g.lineTo(px + (q % 2 ? 9 : -9) * u, py - (q / 5) * H + 4 * u);
          g.stroke();
          rr(g, px - 17 * u, py - H - 2 * u, 34 * u, 8 * u, 4 * u);
          g.fillStyle = "#ffd23f";
          g.fill();
        }
        g.globalAlpha = 1;
      }
      for (const q of items) {
        const px = SX(q.x), py = SY(q.y) + Math.sin(q.t * 3) * 4 * u;
        if (q.k === "coin") {
          g.save();
          g.translate(px, py);
          g.scale(Math.max(0.15, Math.abs(Math.cos(q.t * 3))), 1);
          disc(g, 0, 0, 11 * u, "#e08a00");
          disc(g, 0, 0, 9 * u, "#ffc42e");
          disc(g, -2 * u, -3 * u, 3 * u, "#fff0b0");
          g.restore();
        } else if (q.k === "balloon") balloon(g, px, py + 34 * u, u * 0.8);
        else {
          disc(g, px, py, 17 * u, "rgba(150,225,255,.6)");
          g.strokeStyle = "#ffffff";
          g.lineWidth = 3;
          g.stroke();
          label(g, "★", px, py + 1, 18 * u, "#ffffff", "");
        }
      }
      for (const f of foes) {
        const px = SX(f.x), py = SY(f.y);
        g.save();
        g.translate(px, py);
        if (f.dead) g.rotate(f.dead * 6);
        g.scale(u, u);
        if (f.k === "storm") {
          const zap = Math.sin(f.t * 9) > 0.2;
          if (zap) {
            g.fillStyle = "#ffe14a";
            g.beginPath();
            [[-4, 12], [8, 12], [2, 24], [10, 24], [-8, 44], [-2, 28], [-10, 28]].forEach(([p, q]) => g.lineTo(p, q));
            g.fill();
          }
          puff(g, 0, -18, 76, "#6b6f96", "#4a4d72");
          for (const d of [-1, 1]) {
            disc(g, d * 11, -2, 6.5, "#ffffff");
            disc(g, d * 10 + Math.sign(f.v) * 2, -1, 3, "#1a1626");
            g.strokeStyle = "#23243e";
            g.lineWidth = 4;
            g.beginPath();
            g.moveTo(d * 18, -13);
            g.lineTo(d * 5, -8);
            g.stroke();
          }
        } else {
          g.scale(Math.sign(f.v) || 1, 1);
          g.fillStyle = "rgba(255,255,255,.75)";
          for (const d of [0, 1]) {
            g.beginPath();
            g.ellipse(-4 + d * 9, -19, 8, 14, (d ? 0.4 : -0.4) + Math.sin(f.t * 50) * 0.3, 0, TAU);
            g.fill();
          }
          g.fillStyle = "#2b2038";
          g.beginPath();
          g.moveTo(-21, -3);
          g.lineTo(-33, 1);
          g.lineTo(-21, 5);
          g.fill();
          g.beginPath();
          g.ellipse(0, 0, 23, 16, 0, 0, TAU);
          g.fillStyle = "#ffcf2e";
          g.fill();
          g.save();
          g.clip();
          g.fillStyle = "#2b2038";
          for (const d of [-16, -3]) g.fillRect(d, -20, 7, 40);
          g.restore();
          disc(g, 13, -4, 5, "#ffffff");
          disc(g, 15, -3, 2.6, "#1a1626");
          g.strokeStyle = "#2b2038";
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(7, -12);
          g.lineTo(18, -8);
          g.stroke();
        }
        g.restore();
      }
      const px = SX(x), py = SY(y);
      if (fly > 0) balloon(g, px, py - 6 * u, u * Math.min(1, fly * 2));
      bird(g, px, py, u * 1.06);
      if (shield || safe > 0) {
        g.strokeStyle = `rgba(190,240,255,${0.7 + Math.sin(t * 8) * 0.3})`;
        g.lineWidth = 3;
        g.fillStyle = "rgba(150,225,255,.2)";
        g.beginPath();
        g.arc(px, py, 32 * u, 0, TAU);
        g.fill();
        g.stroke();
      }
      bits.draw(g);
      vignette(cv, 0.2);
    },
    poster() {
      cam = 0;
      pads = [{ x: 90, y: 90, w: 110, k: "cloud", v: 0, hit: 0, gone: 0, seed: 1 }, { x: 330, y: 190, w: 90, k: "spring", v: 0, hit: 0, gone: 0, seed: 1 }, { x: 110, y: 330, w: 90, k: "slide", v: 0, hit: 0, gone: 0, seed: 1 }, { x: 330, y: 420, w: 90, k: "fade", v: 0, hit: 0, gone: 0, seed: 1 }];
      items = [0, 1, 2].map((i) => ({ x: 100 + i * 30, y: 395 + (i === 1 ? 14 : 0), k: "coin" as const, t: 0.2 }));
      foes = [{ x: 345, y: 320, k: "storm", v: -1, t: 0.2, dead: 0 }];
      u = Math.max(cv.w / VW, cv.h / 470);
      X0 = (cv.w - VW * u) / 2;
      x = 205;
      y = 235;
      vy = 500;
      flap = 1.2;
      safe = shield = fly = 0;

      bits.list = [];
      this.draw(0);

    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}

