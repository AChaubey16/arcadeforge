import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { COL, NAME, Seat } from "../kit/duo";
import { INK, Pad } from "../kit/hud";
import { TAU, clamp, ease, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 130, root: 41, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 2, 4, -1, 2, 5, -1, 4, -1, 2, -1, 0, 1, 2, -1] };

// World: x 0..1000, ground y 0, up is negative
const W = 1000, GY = 0, GW = 78, GH = 205, HR = 46, BR = 27, TIME = 60;
interface Look { n: string; skin: string; hair: string; kit: string; kit2: string; style: number; brow: number }
const ME: Record<string, Look> = {
  sol: { n: "Sol", skin: "#f0b98c", hair: "#4a2a18", kit: "#ff5a36", kit2: "#ffffff", style: 0, brow: 0.1 },
  zuri: { n: "Zuri", skin: "#8a5636", hair: "#1c1420", kit: "#ffc42e", kit2: "#1f8a4a", style: 1, brow: 0 },
  kai: { n: "Kai", skin: "#e8b07a", hair: "#3fd0e8", kit: "#3a2a8a", kit2: "#3fd0e8", style: 2, brow: 0.2 },
  rex: { n: "Rex", skin: "#6fc44a", hair: "#2f7a2a", kit: "#e8413f", kit2: "#ffe27a", style: 5, brow: 0.3 },
};
const FOES: Look[] = [
  { n: "Milo", skin: "#ffd9b8", hair: "#e0902e", kit: "#2f8bff", kit2: "#ffffff", style: 0, brow: -0.2 }, { n: "Bea", skin: "#c98a5a", hair: "#5a2a18", kit: "#22a36a", kit2: "#ffffff", style: 1, brow: 0 },
  { n: "Gordo", skin: "#f0b98c", hair: "#2b2b36", kit: "#8a5bff", kit2: "#ffd23f", style: 3, brow: 0.25 }, { n: "Yuki", skin: "#ffe3c9", hair: "#ff7ab8", kit: "#ffffff", kit2: "#e8413f", style: 2, brow: 0.1 },
  { n: "Omar", skin: "#a86a40", hair: "#15121c", kit: "#16b0c4", kit2: "#0e3f5a", style: 4, brow: 0.2 }, { n: "Frost", skin: "#a8d8ff", hair: "#ffffff", kit: "#3a6aff", kit2: "#dff2ff", style: 2, brow: 0.35 },
  { n: "Mona", skin: "#d8a070", hair: "#8a1f3a", kit: "#2b2038", kit2: "#ff5f9a", style: 1, brow: 0.3 }, { n: "Tank", skin: "#e0a878", hair: "#3a2418", kit: "#5a6a3a", kit2: "#ffc42e", style: 3, brow: 0.5 },
  { n: "Spike", skin: "#c97a5a", hair: "#ff3b3b", kit: "#15121c", kit2: "#ff3b3b", style: 2, brow: 0.6 }, { n: "The King", skin: "#8a5636", hair: "#15121c", kit: "#ffc42e", kit2: "#8a1f2a", style: 6, brow: 0.5 },
];
type Kind = "big" | "ice" | "fire" | "spring";
const GIFT: Record<Kind, [string, string, string]> = { big: ["#3cc98a", "＋", "Giant!"], ice: ["#4fb8ff", "❄", "Frozen!"], fire: ["#ff6a2e", "🔥", "Fireball!"], spring: ["#ffc42e", "⇧", "Super jump!"] };
interface Man { x: number; y: number; vx: number; vy: number; kick: number; cool: number; big: number; ice: number; spring: number; face: number; blink: number; hurt: number; joy: number; ground: boolean }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), pad = new Pad(), seats: [Seat, Seat] = [new Seat(0), new Seat(1)], back = [PLACES.meadow, PLACES.dusk, PLACES.beach, PLACES.night, PLACES.snow].map((p, i) => new Scenery(p, 30 + i));
  const fan = Array.from({ length: 190 }, (_, i) => ({ x: 12 + (Math.floor(i / 4) * 21 + (i % 4) * 9) % W, r: i % 4, c: ["#ff5a4e", "#ffc42e", "#2f8bff", "#ffffff", "#3cc98a", "#ff8ab8"][(i * i + (i >> 2)) % 6], s: ["#f0c19a", "#c98a5a", "#8a5a38", "#ffd9b8"][((i >> 2) * 3 + i) % 4], p: i * 1.7 }));
  const mk = (x: number): Man => ({ x, y: 0, vx: 0, vy: 0, kick: 0, cool: 0, big: 0, ice: 0, spring: 0, face: 0, blink: 0, hurt: 0, joy: 0, ground: true });
  let men: [Man, Man] = [mk(260), mk(740)], looks: [Look, Look] = [ME.sol, FOES[0]], bx = W / 2, by = -300, vx = 0, vy = 0, spin = 0, fire = 0, t = 0, clock = TIME, pts: [number, number] = [0, 0], hold = 1.4, words = "", wordT = 0, gift: { k: Kind; x: number; y: number; t: number } | null = null, giftT = 9, tail: [number, number][] = [], u = 1, ox = 0, oy = 0, gold = false, ended = 0, cheer = 0, netK = [0, 0], think = 0, plan = 0, last: 0 | 1 = 0, stall = 0;
  const SX = (x: number) => ox + x * u, SY = (y: number) => oy + y * u, R = (m: Man) => HR * (1 + 0.55 * Math.min(1, m.big * 2));
  const BTN = (): [number, number, number][] => [[h.w - 62, h.h - 126, 40], [h.w - 142, h.h - 62, 46]];
  let kicked = false;
  function layout() {
    const pads = h.input.touch || h.h > h.w ? Math.min(150, cv.h * 0.24) : 0;
    u = Math.min(cv.w / W, (cv.h - pads) / 430);
    // A tall screen is too thin for the whole pitch, so the view follows play.
    if (h.h > h.w && !h.duo) u = Math.min(cv.w / 560, (cv.h - pads) / 430);
    ox = (cv.w - W * u) / 2;
    oy = h.h > h.w ? cv.h * (h.duo ? 0.6 : 0.68) : Math.min(cv.h - 46 * u - pads * 0.2, cv.h - 40);
  }
  function kickoff() {
    men.forEach((m, k) => Object.assign(m, mk(k ? 740 : 260), { joy: m.joy }));
    bx = W / 2;
    by = -330;
    vx = last ? -60 : 60;
    vy = 0;
    fire = stall = 0;
    tail = [];
    hold = 0.9;
  }
  function goal(k: 0 | 1) {
    pts[k]++;
    last = k;
    words = h.duo ? `${NAME[k]} scores!` : "GOAL!";
    wordT = 1.6;
    hold = 1.7;
    cheer = 1;
    men[k].joy = 1.7;
    netK[k ? 0 : 1] = 1;
    cv.shake = 14;
    bits.burst(SX(bx), SY(by), [looks[k].kit, looks[k].kit2, "#ffd23f"], 60, 620 * u + 200, 8, { up: 200 });
    h.sound.boom();
    h.sound.winner();
    if (!h.duo) {
      h.score(pts[0] * 100);
      if (k === 0) h.coin(2);
    }
    if (gold) ended = 1.8;
  }
  function move(k: 0 | 1, ax: number, jump: boolean, kick: boolean, dt: number) {
    const m = men[k];
    m.cool -= dt;
    if (m.ice > 0) {
      m.ice -= dt;
      ax = 0;
      jump = kick = false;
    }
    m.vx += (ax * 330 - m.vx) * ease(m.ground ? 16 : 9, dt);
    if (jump && m.ground) {
      m.vy = m.spring > 0 ? -900 : -690;
      m.ground = false;
      h.sound.jump();
      bits.burst(SX(m.x), SY(0), ["#ffffff", "#cfe8b0"], 5, 120, 4);
    }
    if (kick && m.cool <= 0) {
      m.kick = 1;
      m.cool = 0.32;
      h.sound.whoosh();
    }
    m.kick = Math.max(0, m.kick - dt * 4.6);
    m.big = Math.max(0, m.big - dt);
    m.spring = Math.max(0, m.spring - dt);
    m.hurt = Math.max(0, m.hurt - dt * 3);
    m.joy = Math.max(0, m.joy - dt);
    m.vy += 2100 * dt;
    m.x = clamp(m.x + m.vx * dt, GW * 0.55 + R(m) * 0.5, W - GW * 0.55 - R(m) * 0.5);
    m.y += m.vy * dt;
    if (m.y >= 0) {
      m.y = 0;
      m.vy = 0;
      m.ground = true;
    } else m.ground = false;
  }
  const head = (m: Man) => ({ x: m.x, y: m.y - 40 - R(m) * 0.92, r: R(m) });
  function robot(k: 0 | 1, lv: number): [number, boolean, boolean] {
    const s = k ? -1 : 1, m = men[k], own = k ? W : 0, hd = head(m), skill = lv / 10, see = 0.12 + skill * 0.45, px = bx + vx * see, far = (bx - own) * s, reach = R(m) + BR;
    let want = px - s * reach * 0.75;
    // Level-headed defenders drop back when the ball is behind them.
    if ((bx - m.x) * s < -10) want = bx - s * 90;
    else if (far > W * 0.62 && skill > 0.3) want = own + s * lerp(430, 330, skill);
    if (gift && Math.abs(gift.x - m.x) < 170 * (0.5 + skill) && far > 300) want = gift.x;
    const d = want - m.x, close = Math.hypot(bx - hd.x, by - hd.y), ax = Math.abs(d) < 12 ? 0 : clamp(d / 40, -1, 1) * (0.62 + skill * 0.38);
    const jump = (by < hd.y - 20 && Math.abs(px - m.x) < 95 && by > hd.y - 260 && vy > -200 && plan < 0.35 + skill * 0.6) || (!!gift && Math.abs(gift.x - m.x) < 40 && plan < skill) || ((bx - m.x) * s < 0 && Math.abs(bx - m.x) < 110 && by > -120);
    return [ax, jump, close < reach + 50 && (bx - m.x) * s > -10 && by > m.y - 125 && plan < 0.4 + skill * 0.6];
  }
  function hit(k: 0 | 1) {
    const m = men[k], s = k ? -1 : 1, q = head(m), push = (cx: number, cy: number, r: number, pop: number, mvx: number, mvy: number) => {
      const dx = bx - cx, dy = by - cy, d = Math.hypot(dx, dy), rr2 = r + BR;
      if (d >= rr2 || d < 0.01) return false;
      const nx = dx / d, ny = dy / d, rel = (vx - mvx) * nx + (vy - mvy) * ny;
      bx = cx + nx * rr2;
      by = Math.min(-BR, cy + ny * rr2);
      if (rel < 0) {
        vx -= nx * rel * 1.62;
        vy -= ny * rel * 1.62;
        if (rel < -160) {
          h.sound.thud(Math.min(0.8, -rel / 900));
          bits.burst(SX(cx + nx * r), SY(cy + ny * r), ["#ffffff"], 4, 130, 3);
        }
      }
      vx += nx * pop;
      vy += ny * pop;
      return true;
    };
    push(q.x, q.y, q.r, 45, m.vx, m.vy);
    push(m.x, m.y - 24, 24, 10, m.vx, m.vy);
    if (m.kick > 0.3) {
      const a = (1 - m.kick) / 0.7, fx = m.x + s * (20 + Math.sin(a * 2.4) * 42), fy = m.y - 12 - Math.max(0, Math.sin(a * 2.2)) * 44;
      if (Math.hypot(bx - fx, by - fy) < BR + 26) {
        const pow = (fire > 0 && last === k ? 1180 : 860) + Math.abs(m.vx) * 0.4, lift = clamp((m.y - 30 - by) / 90, 0.1, 1);
        vx = s * pow * (1 - lift * 0.28);
        vy = -pow * (0.3 + lift * 0.55);
        m.kick = 0.29;
        bits.ring(SX(bx), SY(by), "#ffffff", 50 * u);
        bits.burst(SX(bx), SY(by), ["#ffffff", "#ffe27a"], 10, 260, 5);
        h.sound.thud(1);
        cv.shake = Math.max(cv.shake, 4);
      }
    }
  }
  function face(g: Ctx, k: 0 | 1) {
    const m = men[k], L = looks[k], s = k ? -1 : 1, r = R(m), x = SX(m.x), y = SY(m.y), run = m.ground ? Math.sin(t * 17) * Math.min(1, Math.abs(m.vx) / 200) : 0.5, q = m.kick > 0 ? Math.sin((1 - m.kick) * Math.PI) : 0;
    g.fillStyle = "rgba(0,0,0,.26)";
    g.beginPath();
    g.ellipse(x, SY(3), 42 * u * (1 + m.y / 700), 9 * u, 0, 0, TAU);
    g.fill();
    g.save();
    g.translate(x, y);
    g.scale(s * u, u);
    if (m.joy > 0) g.translate(0, -Math.abs(Math.sin(m.joy * 9)) * 26);
    const boot = (bx2: number, by2: number, a: number) => {
      g.save();
      g.translate(bx2, by2);
      g.rotate(a);
      g.fillStyle = "#ffffff";
      rr(g, -15, -12, 34, 8, 4);
      g.fill();
      g.fillStyle = L.kit === "#15121c" ? "#ff3b3b" : "#1c1a2c";
      rr(g, -16, -8, 42, 17, 8);
      g.fill();
      g.fillStyle = L.kit2;
      g.fillRect(-2, -6, 5, 10);
      g.fillStyle = "#e8e8f2";
      for (const d of [-9, 2, 13]) g.fillRect(d, 8, 5, 4);
      g.restore();
    };
    boot(-13 - run * 15, -11 - Math.max(0, run) * 10, 0);
    g.fillStyle = L.kit2;
    rr(g, -24, -36, 48, 20, 9);
    g.fill();
    const b = g.createLinearGradient(0, -62, 0, -24);
    b.addColorStop(0, shade(L.kit, 0.1));
    b.addColorStop(1, shade(L.kit, -0.14));
    g.fillStyle = b;
    rr(g, -27, -62, 54, 38, 15);
    g.fill();
    g.fillStyle = L.kit2;
    g.fillRect(-4, -60, 9, 34);
    g.fillStyle = L.skin;
    for (const d of [-1, 1]) {
      g.save();
      g.translate(d * 25, -48);
      g.rotate(-d * (m.joy > 0 ? 2.5 : 0.5 + run * d * 0.5));
      rr(g, -7, 0, 14, 28, 7);
      g.fillStyle = L.kit;
      g.fill();
      disc(g, 0, 26, 8, L.skin);
      g.restore();
    }
    boot(10 + run * 15 + q * 44, -11 - Math.max(0, -run) * 10 - q * 38, -q * 0.9);
    // Head
    g.translate(0, -40 - r * 0.92);
    g.rotate(clamp(m.vx * s * 0.0004, -0.12, 0.12) + m.hurt * 0.3);
    g.scale(r / 46, r / 46);
    const sk = g.createRadialGradient(-12, -18, 6, 0, 0, 54);
    sk.addColorStop(0, shade(L.skin, 0.13));
    sk.addColorStop(0.7, L.skin);
    sk.addColorStop(1, shade(L.skin, -0.16));
    if (L.style === 1) {
      g.fillStyle = L.hair;
      g.beginPath();
      g.arc(-6, -8, 54, 0, TAU);
      g.fill();
      for (let i = 0; i < 9; i++) disc(g, -6 + Math.cos(2 + i * 0.42) * 50, -8 + Math.sin(2 + i * 0.42) * 50, 13, L.hair);
    }
    disc(g, -36, 6, 11, shade(L.skin, -0.1));
    g.fillStyle = sk;
    g.beginPath();
    g.ellipse(0, 0, 45, 47, 0, 0, TAU);
    g.fill();
    g.fillStyle = L.hair;
    g.beginPath();
    if (L.style === 0) {
      g.moveTo(-46, 4);
      g.bezierCurveTo(-58, -62, 46, -70, 45, -14);
      g.quadraticCurveTo(28, -18, 20, -30);
      g.quadraticCurveTo(-6, -12, -32, -18);
      g.quadraticCurveTo(-34, -4, -46, 4);
    } else if (L.style === 1) {
      g.moveTo(-46, 2);
      g.bezierCurveTo(-54, -58, 50, -62, 45, -12);
      g.quadraticCurveTo(0, -42, -46, 2);
    } else if (L.style === 2) {
      g.moveTo(-46, 0);
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI * 1.02 + (i / 6) * Math.PI * 0.9;
        g.lineTo(Math.cos(a - 0.12) * 46, Math.sin(a - 0.12) * 46);
        g.lineTo(Math.cos(a) * 72, Math.sin(a) * 72);
      }
      g.lineTo(44, -14);
      g.quadraticCurveTo(0, -32, -46, 0);
    } else if (L.style === 3) {
      g.moveTo(-46, 8);
      g.bezierCurveTo(-52, -20, -40, -34, -34, -32);
      g.quadraticCurveTo(-38, -6, -46, 8);
    } else if (L.style === 4) {
      g.moveTo(-46, 0);
      g.bezierCurveTo(-46, -56, 44, -58, 44, -16);
      g.quadraticCurveTo(0, -26, -46, 0);
    } else if (L.style === 5) for (let i = 0; i < 4; i++) {
      const a = Math.PI * 1.1 + i * 0.42;
      g.moveTo(Math.cos(a - 0.2) * 44, Math.sin(a - 0.2) * 44);
      g.lineTo(Math.cos(a) * 66, Math.sin(a) * 66);
      g.lineTo(Math.cos(a + 0.2) * 44, Math.sin(a + 0.2) * 44);
    }
    g.fill();
    if (L.style === 4 || L.style === 3) {
      g.beginPath();
      g.moveTo(-40, 12);
      g.quadraticCurveTo(-24, 54, 10, 46);
      g.quadraticCurveTo(38, 42, 40, 18);
      g.quadraticCurveTo(14, 26, -4, 22);
      g.quadraticCurveTo(-26, 22, -40, 12);
      g.fill();
    }
    if (L.style === 6) {
      g.fillStyle = "#ffc42e";
      g.beginPath();
      g.moveTo(-38, -26);
      g.lineTo(-42, -66);
      g.lineTo(-20, -48);
      g.lineTo(0, -74);
      g.lineTo(20, -48);
      g.lineTo(42, -66);
      g.lineTo(38, -26);
      g.quadraticCurveTo(0, -40, -38, -26);
      g.fill();
      for (const [dx, c] of [[-22, "#ff4f6e"], [0, "#4fb8ff"], [22, "#3cc98a"]] as [number, string][]) disc(g, dx, -42, 5, c);
    }
    m.blink -= 1 / 60;
    if (m.blink < -0.12) m.blink = rand(1.5, 4);
    const shut = m.blink < 0 || m.hurt > 0.2, lx = clamp((bx - m.x) * s, -200, 200) / 200, ly = clamp(by - m.y + 90, -200, 200) / 200;
    for (const ex of [8, 30]) {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.ellipse(ex, -4, 10.5, shut ? 2 : 12.5, 0, 0, TAU);
      g.fill();
      if (!shut) disc(g, ex + lx * 4, -4 + ly * 5, 5.6, "#1a1420");
      if (!shut) disc(g, ex + lx * 4 + 2, -6 + ly * 5, 1.9, "#ffffff");
      g.strokeStyle = L.style === 3 ? L.hair : shade(L.hair === "#ffffff" ? "#8aa8c8" : L.hair, -0.15);
      g.lineWidth = 5;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(ex - 9, -21 - (ex < 20 ? -L.brow * 10 : L.brow * 10) * -1);
      g.lineTo(ex + 9, -21 + (ex < 20 ? L.brow * 10 : -L.brow * 10));
      g.stroke();
    }
    g.fillStyle = shade(L.skin, -0.13);
    g.beginPath();
    g.ellipse(23, 9, 7, 5, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#6a1f2a";
    g.beginPath();
    if (m.joy > 0 || q > 0.2) {
      g.ellipse(18, 25, 13, 10, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#ffffff";
      g.fillRect(9, 17, 18, 5);
    } else {
      g.strokeStyle = "#6a1f2a";
      g.lineWidth = 4;
      g.arc(18, 17, 12, 0.4, 2.6);
      g.stroke();
    }
    if (m.ice > 0) {
      g.fillStyle = "rgba(150,220,255,.62)";
      rr(g, -56, -66, 112, 184, 16);
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 4;
      g.stroke();
      g.beginPath();
      g.moveTo(-40, -40);
      g.lineTo(-20, -54);
      g.moveTo(-42, -20);
      g.lineTo(-4, -50);
      g.stroke();
    }
    g.restore();
  }
  function net(g: Ctx, k: 0 | 1) {
    const s = k ? -1 : 1, x0 = k ? W : 0, pull = Math.sin(netK[k] * 9) * netK[k] * 18;
    g.save();
    g.translate(SX(x0), SY(0));
    g.scale(s * u, u);
    g.strokeStyle = "rgba(255,255,255,.65)";
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i <= 9; i++) {
      const y = -(GH * i) / 9;
      g.moveTo(GW, y);
      g.quadraticCurveTo(GW * 0.4, y + 6, -pull - 12, y);
    }
    for (let i = 0; i <= 6; i++) {
      const x = GW - ((GW + 12) * i) / 6;
      g.moveTo(x, 0);
      g.quadraticCurveTo(x - pull * (i / 6), -GH / 2, x, -GH);
    }
    g.stroke();
    const p = g.createLinearGradient(GW - 6, 0, GW + 6, 0);
    p.addColorStop(0, "#ffffff");
    p.addColorStop(1, "#b9c6dc");
    g.fillStyle = p;
    rr(g, GW - 6, -GH - 6, 12, GH + 8, 5);
    g.fill();
    rr(g, -20, -GH - 8, GW + 26, 12, 5);
    g.fill();
    g.fillStyle = COL[k];
    for (let i = 0; i < 4; i++) g.fillRect(-10 + i * 26, -GH - 8, 13, 12);
    g.restore();
  }
  return {
    reset() {
      layout();
      men = [mk(260), mk(740)];
      looks = [ME[h.skin] ?? ME.sol, h.duo ? FOES[(Object.keys(ME).indexOf(h.skin) + 5) % 10] : FOES[Math.min(10, h.level) - 1]];
      pts = [0, 0];
      clock = h.duo ? 90 : TIME;
      gold = false;
      t = ended = cheer = wordT = 0;
      gift = null;
      giftT = 8;
      bits.list = [];
      pad.reset();
      seats.forEach((s) => s.reset());
      kickoff();
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      wordT -= dt;
      bits.update(dt);
      cheer = Math.max(0, cheer - dt * 0.5);
      netK = netK.map((n) => Math.max(0, n - dt * 1.3));
      if (ended > 0) {
        men.forEach((m) => (m.joy = Math.max(0, m.joy - dt)));
        if ((ended -= dt) <= 0) {
          const line = `${pts[0]} to ${pts[1]}`;
          if (h.duo) h.duel(pts[0] > pts[1] ? 0 : 1, line);
          else if (pts[0] > pts[1]) h.win(pts[0] - pts[1] > 3 ? 3 : pts[0] - pts[1] > 1 ? 2 : 1, line);
          else h.over(`${looks[1].n} wins ${pts[1]} to ${pts[0]}`);
          ended = -1;
        }
        return;
      }
      if (ended < 0) return;
      if ((think -= dt) <= 0) {
        think = 0.22;
        plan = Math.random();
      }
      if (hold > 0) {
        hold -= dt;
        men.forEach((m, k) => move(k as 0 | 1, 0, false, false, dt));
        if (wordT > 0) {
          bx = clamp(bx + vx * dt * 0.3, -6, W + 6);
          by = Math.min(-BR, by + 400 * dt);
          if (hold < 0.5) {
            kickoff();
            wordT = 0;
          }
        }
        return;
      }
      if (!gold) {
        clock -= dt;
        if (clock <= 0) {
          clock = 0;
          if (pts[0] === pts[1]) {
            gold = true;
            h.toast("Next goal wins!", true);
            kickoff();
            return;
          }
          ended = 1.2;
          words = "Full time";
          wordT = 1.2;
          h.sound.winner();
          return;
        }
      }
      const i = h.input;
      if (h.duo && !h.auto) seats.forEach((s, k) => {
        s.read(i, h.w, h.h);
        move(k as 0 | 1, s.x, s.aHit || s.y < -0.6, s.bHit || (!!k && i.hit("ShiftRight", "Slash")), dt);
      });
      else {
        if (h.auto) move(0, ...robot(0, 8), dt);
        else {
          pad.read(i, h.w);
          let j = false, q = false;
          if (i.touch) for (const f of i.fingers.values()) BTN().forEach(([x, y, r], n) => Math.hypot(f.x - x, f.y - y) < r + 14 && (n ? (q = true) : (j = true)));
          move(0, pad.x, j || i.held("ArrowUp", "KeyW"), i.hit("Space", "KeyX", "KeyJ", "Enter") || (q && !kicked) || (!i.touch && i.pressed), dt);
          kicked = q;
        }
        move(1, ...robot(1, h.auto ? 7 : h.level), dt);
      }
      // Players push each other apart.
      const [a, b] = men, gap = (R(a) + R(b)) * 0.78 - Math.abs(a.x - b.x);
      if (gap > 0 && Math.abs(a.y - b.y) < 110) {
        const s = a.x < b.x ? 1 : -1;
        a.x -= s * gap * 0.5;
        b.x += s * gap * 0.5;
      }
      for (let n = 0; n < 4; n++) {
        const q = dt / 4;
        vy += 1150 * q;
        bx += vx * q;
        by += vy * q;
        vx *= Math.exp(-0.22 * q);
        if (by > GY - BR) {
          by = GY - BR;
          if (vy > 120) h.sound.thud(Math.min(0.4, vy / 2000));
          vy *= -0.66;
          if (Math.abs(vy) < 40) vy = 0;
          vx *= Math.exp(-1.4 * q * 8);
        }
        if (by < -620) {
          by = -620;
          vy = Math.abs(vy) * 0.5;
        }
        const inGoal = by > -GH + 4;
        for (const k of [0, 1] as const) {
          const s = k ? -1 : 1, d = k ? W - bx : bx;
          if (!inGoal && d < GW + BR && by > -GH - BR - 2) {
            // Crossbar and roof of the net
            if (by < -GH + 4 && vy > 0 && d < GW) {
              by = -GH - BR - 2;
              vy *= -0.6;
              vx += s * 70;
            }
          }
          const px = k ? W - GW : GW, dx = bx - px, dy = by + GH + 2, l = Math.hypot(dx, dy);
          if (l < BR + 7 && l > 0) {
            const nx = dx / l, ny = dy / l, rel = vx * nx + vy * ny;
            bx = px + nx * (BR + 7);
            by = -GH - 2 + ny * (BR + 7);
            if (rel < 0) {
              vx -= nx * rel * 1.7;
              vy -= ny * rel * 1.7;
              if (rel < -200) {
                h.sound.tone(520, 0.2, { type: "triangle", vol: 0.3, to: 480 });
                cv.shake = 6;
              }
            }
          }
          if (inGoal && d < GW - BR * 0.7) {
            goal((1 - k) as 0 | 1);
            return;
          }
          if (d < BR) {
            bx = k ? W - BR : BR;
            vx *= -0.75;
          }
        }
        hit(0);
        hit(1);
        const sp = Math.hypot(vx, vy);
        if (sp > 1450) {
          vx *= 1450 / sp;
          vy *= 1450 / sp;
        }
      }
      spin += (vx / BR) * dt;
      fire = Math.max(0, fire - dt);
      tail.unshift([bx, by]);
      tail.length = Math.min(tail.length, 16);
      // A ball wedged between two heads gets popped up.
      stall = Math.hypot(vx, vy) < 70 || (Math.abs(a.x - b.x) < 130 && Math.abs(bx - (a.x + b.x) / 2) < 40) ? stall + dt : Math.max(0, stall - dt * 2);
      if (stall > 1.3) {
        vy = -820;
        vx = rand(-160, 160);
        by -= 30;
        stall = 0;
      }
      if (!gift && (giftT -= dt) <= 0) gift = { k: (["big", "ice", "fire", "spring"] as Kind[])[Math.floor(Math.random() * 4)], x: rand(300, 700), y: rand(-230, -150), t: 0 };
      if (gift) {
        gift.t += dt;
        men.forEach((m, n) => {
          if (!gift) return;
          const q = head(m), k = n as 0 | 1;
          if (Math.hypot(gift.x - q.x, gift.y - q.y) > q.r + 30 && Math.hypot(gift.x - bx, gift.y - by) > BR + 26) return;
          const who = Math.hypot(gift.x - q.x, gift.y - q.y) <= q.r + 30 ? k : men.findIndex((w) => Math.abs(w.x - bx) === Math.min(...men.map((z) => Math.abs(z.x - bx)))), kind = gift.k;
          if (kind === "big") men[who].big = 8;
          if (kind === "spring") men[who].spring = 8;
          if (kind === "ice") men[1 - who].ice = 2.2;
          if (kind === "fire") {
            fire = 7;
            last = who as 0 | 1;
          }
          h.toast(GIFT[kind][2]);
          bits.burst(SX(gift.x), SY(gift.y), [GIFT[kind][0], "#ffffff"], 20, 300, 6);
          h.sound.coin(6);
          gift = null;
          giftT = rand(8, 13);
        });
        if (gift && gift.t > 9) {
          gift = null;
          giftT = 6;
        }
      }
    },
    draw(dt) {
      const g = cv.g, gy = SY(0);
      if (W * u > cv.w + 4 && !h.clean) {
        const mid = clamp(cv.w / 2 - (men[0].x * 0.45 + clamp(bx, men[0].x - 330, men[0].x + 330) * 0.55) * u, cv.w - W * u, 0);
        ox += (mid - ox) * (dt ? ease(6, dt) : 1);
      }
      cv.begin(dt);
      back[h.duo ? 1 : Math.floor((h.level - 1) / 2) % back.length].draw(cv, 120, t, cv.h * 0.14);
      // Stand
      const top = gy - 300 * u;
      g.fillStyle = "#1c2450";
      g.fillRect(-20, top, cv.w + 40, 300 * u);
      const roof = g.createLinearGradient(0, top - 34 * u, 0, top);
      roof.addColorStop(0, "#ffffff");
      roof.addColorStop(1, "#c6d2ea");
      g.fillStyle = roof;
      g.fillRect(-20, top - 26 * u, cv.w + 40, 26 * u);
      for (let i = 0; i < 14; i++) {
        g.fillStyle = i % 2 ? "#e8413f" : "#2f6bff";
        g.beginPath();
        g.moveTo(i * (cv.w / 13) - 20, top);
        g.lineTo(i * (cv.w / 13) + 20, top);
        g.lineTo(i * (cv.w / 13), top + 26 * u);
        g.fill();
      }
      for (let r = 0; r < 4; r++) {
        g.fillStyle = r % 2 ? "#2c3878" : "#26306a";
        g.fillRect(-20, top + (54 + r * 48) * u, cv.w + 40, 48 * u);
        for (const f of fan) if (f.r === r) {
          const y = top + (64 + r * 48) * u - Math.max(0, Math.sin(t * (4 + cheer * 9) + f.p)) * (3 + cheer * 17) * u, x = SX(f.x);
          rr(g, x - 11 * u, y + 8 * u, 22 * u, 30 * u, 7 * u);
          g.fillStyle = f.c;
          g.fill();
          disc(g, x, y, 9.5 * u, f.s);
          if (cheer > 0.1) {
            g.strokeStyle = f.s;
            g.lineWidth = 5 * u;
            g.beginPath();
            g.moveTo(x - 9 * u, y + 12 * u);
            g.lineTo(x - 14 * u, y - 12 * u);
            g.moveTo(x + 9 * u, y + 12 * u);
            g.lineTo(x + 14 * u, y - 12 * u);
            g.stroke();
          }
        }
      }
      g.fillStyle = "rgba(20,24,70,.35)";
      g.fillRect(-20, top, cv.w + 40, 300 * u);
      const names = ["BOPZI CUP", "BIG HEADS", "KICK OFF", "GO GO GO"];
      for (let i = 0; i < 5; i++) {
        const x = (i * cv.w) / 5;
        g.fillStyle = ["#ff5a36", "#1f2a6a", "#ffc42e", "#22a36a", "#8a5bff"][i];
        g.fillRect(x, gy - 78 * u, cv.w / 5 + 1, 48 * u);
        label(g, names[i % 4], x + cv.w / 10, gy - 53 * u, Math.min(24 * u, cv.w * 0.031), i === 2 ? "#3a2410" : "#ffffff", "");
      }
      // Pitch
      const p = g.createLinearGradient(0, gy - 30 * u, 0, cv.h);
      p.addColorStop(0, "#63c94a");
      p.addColorStop(1, "#2c8a34");
      g.fillStyle = p;
      g.fillRect(-20, gy - 30 * u, cv.w + 40, cv.h - gy + 60 * u);
      for (let i = -1; i < 11; i += 2) {
        g.fillStyle = "rgba(255,255,255,.1)";
        g.beginPath();
        g.moveTo(SX(i * 100), gy - 30 * u);
        g.lineTo(SX(i * 100 + 100), gy - 30 * u);
        g.lineTo(SX(i * 120 - 50) + 120 * u, cv.h + 20);
        g.lineTo(SX(i * 120 - 120) + 50 * u, cv.h + 20);
        g.fill();
      }
      g.fillStyle = "rgba(255,255,255,.85)";
      g.fillRect(-20, gy + 16 * u, cv.w + 40, 4 * u);
      g.beginPath();
      g.ellipse(SX(W / 2), gy + 2 * u, 90 * u, 15 * u, 0, 0, TAU);
      g.lineWidth = 3.5 * u;
      g.strokeStyle = "rgba(255,255,255,.7)";
      g.stroke();
      net(g, 0);
      net(g, 1);
      if (gift) {
        const [c, s] = GIFT[gift.k], x = SX(gift.x), y = SY(gift.y + Math.sin(t * 3) * 8), r = 28 * u * Math.min(1, gift.t * 5);
        g.save();
        g.shadowColor = c;
        g.shadowBlur = 24;
        disc(g, x, y, r, c);
        g.restore();
        disc(g, x - r * 0.3, y - r * 0.35, r * 0.28, "rgba(255,255,255,.55)");
        label(g, s, x, y + 1, r * 1.1, "#ffffff", "");
      }
      face(g, 1);
      face(g, 0);
      tail.forEach(([x, y], i) => {
        if (i < 1 || Math.hypot(vx, vy) < 420 && fire <= 0) return;
        g.globalAlpha = (1 - i / 16) * (fire > 0 ? 0.6 : 0.25);
        disc(g, SX(x), SY(y), BR * u * (1 - i * 0.05), fire > 0 ? (i % 3 ? "#ff6a2e" : "#ffd23f") : "#ffffff");
        g.globalAlpha = 1;
      });
      g.fillStyle = "rgba(0,0,0,.25)";
      g.beginPath();
      g.ellipse(SX(bx), SY(3), BR * u * clamp(1 + by / 700, 0.4, 1), 6 * u, 0, 0, TAU);
      g.fill();
      g.save();
      g.translate(SX(bx), SY(by));
      g.rotate(spin);
      disc(g, 0, 0, BR * u, "#ffffff");
      g.beginPath();
      g.arc(0, 0, BR * u, 0, TAU);
      g.clip();
      g.fillStyle = fire > 0 ? "#ff4a1e" : "#20243c";
      for (let i = 0; i < 6; i++) {
        const a = (i / 5) * TAU, r = i < 5 ? BR * u * 0.86 : 0, q = BR * u * 0.34;
        g.beginPath();
        for (let j = 0; j < 5; j++) g.lineTo(Math.cos(a) * r + Math.cos(a + (j / 5) * TAU) * q, Math.sin(a) * r + Math.sin(a + (j / 5) * TAU) * q);
        g.fill();
      }
      g.restore();
      const sh = g.createRadialGradient(SX(bx) - 8 * u, SY(by) - 10 * u, 2, SX(bx), SY(by), BR * u);
      sh.addColorStop(0, "rgba(255,255,255,.4)");
      sh.addColorStop(0.6, "rgba(0,0,0,0)");
      sh.addColorStop(1, "rgba(10,16,50,.35)");
      disc(g, SX(bx), SY(by), BR * u, "rgba(0,0,0,0)");
      g.fillStyle = sh;
      g.beginPath();
      g.arc(SX(bx), SY(by), BR * u, 0, TAU);
      g.fill();
      bits.draw(g);
      vignette(cv, 0.22);
      if (wordT > 0 && !h.clean) label(g, words, cv.w / 2, cv.h * 0.34, Math.min(84, cv.w / (words.length * 0.6)) * (1 + Math.max(0, wordT - 1.35) * 1.6), "#ffd23f");
      if (h.clean || h.phase === "ready") return;
      const w = Math.min(360, cv.w - 24), x = cv.w / 2 - w / 2, n = h.duo ? NAME : ["You", looks[1].n];
      rr(g, x, 56, w, 42, 21);
      g.fillStyle = INK;
      g.fill();
      n.forEach((q, k) => {
        label(g, q, k ? x + w - 18 : x + 18, 78, 16, COL[k], "", k ? "right" : "left");
        label(g, String(pts[k]), cv.w / 2 + (k ? 54 : -54), 78, 28, "#ffffff", "");
      });
      label(g, gold ? "Gold" : `0:${String(Math.ceil(clock) % 60).padStart(2, "0")}`.replace(/^0:/, clock > 60 ? "1:" : "0:"), cv.w / 2, 78, 19, clock < 10 ? "#ff8a7a" : "#ffe27a", "");
      if (h.phase !== "play") return;
      if (h.duo) {
        seats.forEach((s) => s.draw(cv, h.input, "Jump", "Kick"));
      } else if (h.input.touch) {
        pad.draw(cv, h.input);
        BTN().forEach(([x, y, r], n) => {
          g.globalAlpha = 0.9;
          disc(g, x, y + 4, r, "rgba(20,16,40,.45)");
          disc(g, x, y, r, n ? "#ffc42e" : "#ffffff");
          label(g, n ? "Kick" : "Jump", x, y + 1, r * 0.5, "#1a1626", "");
          g.globalAlpha = 1;
        });
      }
    },
    poster() {
      layout();
      u = Math.max(cv.w / 620, cv.h / 420);
      ox = cv.w / 2 - 500 * u;
      oy = cv.h * 0.86;
      Object.assign(men[0], { x: 390, y: -40, vx: 120, kick: 0.55, blink: 2, ground: false });
      Object.assign(men[1], { x: 640, y: 0, vx: -100, blink: 2 });
      looks = [ME.sol, FOES[3]];
      bx = 505;
      by = -185;
      vx = 900;
      fire = 1;
      tail = Array.from({ length: 16 }, (_, i) => [505 - i * 9, -185 + i * 6]);
      const c = h.clean;
      h.clean = true;
      this.draw(0);
      h.clean = c;
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy() {
      cv.destroy();
    },
  };
}
