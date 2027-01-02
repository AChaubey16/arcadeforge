import { Bits, Canvas2, disc, label, rr, shade } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { TAU, clamp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 128, root: 33, mood: "minor", chords: [0, 5, 3, 4], lead: [0, 2, 4, 2, 5, 4, 2, 0, 3, 2, 0, 2, 4, 5, 4, 2] };

const HUE = ["#ff4f6e", "#ff9a2e", "#ffd23f", "#4fe08a", "#3ec6ff", "#8a6bff", "#ff6fd0"];
const LOOK: Record<string, [string, string]> = { neon: ["#3ef0ff", "#8a5bff"], lava: ["#ffb02e", "#ff3b3b"], mint: ["#8affc4", "#12a88a"], gold: ["#ffe9a0", "#e0981c"] };
/** Pictures in bricks: digits are how many hits, x is solid, spaces are gaps. */
const ART = [
  ["1111111111", "1111111111", "1111111111", "1111111111"],
  ["1.1.1.1.1.", ".1.1.1.1.1", "1.1.1.1.1.", ".1.1.1.1.1", "2222222222"],
  ["...1111...", "..111111..", ".11211211.", ".11111111.", ".12111121.", ".11222211.", "..111111.."],
  ["1111111111", "1........1", "1.222222.1", "1.2....2.1", "1.2.33.2.1", "1.2....2.1", "1.222222.1", "1........1", "1111111111"],
  [".11....11.", "1111..1111", "1111111111", "1121111211", ".11111111.", "..111111..", "...1111...", "....11...."],
  ["x.11..11.x", "..2222 2..", "1111111111", "2.2.22.2.2", "1111111111", "x...33...x"],
  ["1........1", "11......11", "121....121", "1221..1221", "1221..1221", "121....121", "11......11", "1........1"],
  ["....11....", "...1221...", "..123321..", ".12333321.", "..123321..", "...1221...", "....11...."],
  ["xx.1111.xx", "...1111...", "1111221111", "1122222211", "1111221111", "...1111...", "xx.1111.xx"],
  ["1212121212", "2121212121", "1212121212", "2121212121", "1212121212", "3333333333"],
  ["..1....1..", "...1..1...", "..111111..", ".11211211.", "1111111111", "1.111111.1", "1.1....1.1", "...11.11.."],
  ["1111111111", "x.x.xx.x.x", "2222222222", "1111111111", "..3.33.3..", "1111111111"],
];
interface Brick { x: number; y: number; hp: number; max: number; c: string; hit: number; solid: boolean; drop: number; w: number; h: number }
interface Ball { x: number; y: number; vx: number; vy: number; stuck: boolean; off: number; tail: [number, number][] }
type Kind = "wide" | "multi" | "fire" | "laser" | "slow" | "life";
const GIFT: Record<Kind, [string, string]> = { wide: ["#3ec6ff", "↔"], multi: ["#ff9a2e", "×3"], fire: ["#ff4f4f", "F"], laser: ["#b06bff", "L"], slow: ["#4fe08a", "S"], life: ["#ff6fa8", "♥"] };

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.space, 71);
  let bricks: Brick[] = [], balls: Ball[] = [], gifts: { x: number; y: number; k: Kind; r: number }[] = [], shots: { x: number; y: number }[] = [], t = 0, px = 0, pw = 0, lives = 3, score = 0, combo = 0, wide = 0, fire = 0, laser = 0, slow = 0, gun = 0, done = 0, over = false, sent = false, aim = 0, flip = 0, X0 = 0, Y0 = 60, AH = 10, u = 1, bounce = 0;
  // The field is 100 wide; its height follows the screen.
  const PH = 2.4, R = 1.35;
  const py = () => AH - 9;
  function layout() {
    const tall = cv.h > cv.w;
    u = tall ? (cv.w - 12) / 100 : Math.min((cv.w - 12) / 100, (cv.h - 64) / 76);
    AH = (cv.h - 60 - 6) / u;
    X0 = (cv.w - 100 * u) / 2;
  }
  const speed = () => Math.min(92, 56 + h.level * 0.9 + t * 0.12) * (slow > 0 ? 0.62 : 1) * (AH > 120 ? 1.18 : 1);
  const half = () => (pw = (wide > 0 ? 13 : 8.6) * (h.level > 20 ? 0.9 : 1));
  const serve = (): Ball => ({ x: px, y: py() - PH / 2 - R, vx: 0, vy: 0, stuck: true, off: rand(-2, 2), tail: [] });
  function launch(b: Ball) {
    b.stuck = false;
    const a = -Math.PI / 2 + clamp(b.off / half(), -1, 1) * 0.7 + 0.08;
    b.vx = Math.cos(a);
    b.vy = Math.sin(a);
    h.sound.pop(4);
  }
  function smash(b: Brick, by: number) {
    b.hit = 1;
    if (b.solid && !(fire > 0)) {
      h.sound.tone(900, 0.05, { type: "square", vol: 0.04 });
      return;
    }
    b.hp -= by;
    const x = X0 + b.x * u, y = Y0 + b.y * u;
    if (b.hp > 0) {
      h.sound.pop(2);
      bits.burst(x, y, [b.c], 4, 160, 3);
      return;
    }
    combo++;
    const gain = 10 * b.max * Math.min(8, 1 + Math.floor(combo / 4));
    score += gain;
    h.score(score);
    h.sound.pop(Math.min(14, 3 + combo));
    bits.burst(x, y, [b.c, shade(b.c, 0.5), "#ffffff"], 12, 260, u * 0.75, { kind: "chip", grav: 620 });
    if (combo % 8 === 0) bits.text(x, y, `x${Math.min(8, 1 + Math.floor(combo / 4))}`, "#ffd23f", 26);
    if (Math.random() < 0.17) gifts.push({ x: b.x, y: b.y, k: pick(["wide", "multi", "multi", "fire", "laser", "slow", lives < 4 ? "life" : "wide"] as Kind[]), r: 0 });
  }
  function take(k: Kind) {
    h.sound.winner();
    h.coin(1);
    bits.ring(X0 + px * u, Y0 + py() * u, GIFT[k][0], 90);
    if (k === "wide") wide = 14;
    else if (k === "fire") fire = 7;
    else if (k === "laser") laser = 8;
    else if (k === "slow") slow = 9;
    else if (k === "life") lives++;
    else {
      const src = balls.filter((b) => !b.stuck).slice(0, 4);
      if (!src.length) balls.forEach(launch);
      (src.length ? src : balls.slice(0, 1)).forEach((b) => {
        for (const d of [-0.42, 0.42]) {
          const a = Math.atan2(b.vy, b.vx) + d;
          if (balls.length < 14) balls.push({ ...b, vx: Math.cos(a), vy: Math.sin(a), tail: [] });
        }
      });
    }
    h.toast({ wide: "Wide paddle", multi: "Multiball", fire: "Fireball", laser: "Lasers", slow: "Slow motion", life: "Extra life" }[k]);
  }
  return {
    reset() {
      layout();
      const l = h.level, art = ART[(l - 1) % ART.length], r = seeded(l * 17), bw = 9.4, bh = AH > 120 ? 5.4 : 4.2;
      bricks = [];
      art.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === "." || c === " ") return;
        const solid = c === "x", hp = solid ? 1 : Math.min(3, +c + (l > 12 && r() < 0.25 ? 1 : 0));
        bricks.push({ x: 3 + bw / 2 + x * bw, y: 7 + y * (bh + 0.5), hp, max: hp, c: solid ? "#8f9ab8" : HUE[(y + Math.floor((l - 1) / ART.length) * 2 + l) % HUE.length], hit: 0, solid, drop: 0.35 + y * 0.06 + x * 0.02, w: bw - 0.5, h: bh });
      }));
      px = 50;
      wide = fire = laser = slow = gun = done = t = score = combo = bounce = 0;
      lives = 3;
      over = sent = false;
      flip = 0;
      gifts = [];
      shots = [];
      bits.list = [];
      half();
      balls = [serve()];
      h.score(0);
    },
    revive() {
      lives = 1;
      over = false;
      balls = [serve()];
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      bounce = Math.max(0, bounce - dt * 5);
      bricks.forEach((b) => {
        b.hit = Math.max(0, b.hit - dt * 6);
        b.drop = Math.max(0, b.drop - dt);
      });
      if (done > 0) {
        if ((done += dt) > 1.5 && !sent) {
          sent = true;
          h.win(lives >= 3 ? 3 : lives === 2 ? 2 : 1, "All smashed!");
        }
        return;
      }
      if (over) return;
      wide -= dt;
      fire -= dt;
      laser -= dt;
      slow -= dt;
      half();
      const i = h.input;
      if (h.auto) {
        const low = balls.filter((b) => b.vy > 0 || b.stuck).sort((a, b) => b.y - a.y)[0];
        flip += dt;
        if (low) {
          let tx = low.x + (low.vy > 0 ? (low.vx / low.vy) * (py() - low.y) : 0);
          for (let k = 0; k < 6 && (tx < 0 || tx > 100); k++) tx = tx < 0 ? -tx : 200 - tx;
          aim = tx + Math.sin(flip * 1.7) * pw * 0.6;
        }
        px += clamp(aim - px, -130 * dt, 130 * dt);
        if (t > 0.9) balls.forEach((b) => b.stuck && launch(b));
      } else {
        const ax = i.axis;
        if (ax) px += ax * 95 * dt;
        else if (i.touch ? i.down : i.x > 0) px += clamp((i.x - X0) / u - px, -420 * dt, 420 * dt);
        if (i.touch ? i.released : i.pressed) balls.forEach((b) => b.stuck && launch(b));
        if (i.hit("Space", "ArrowUp", "Enter")) balls.forEach((b) => b.stuck && launch(b));
      }
      px = clamp(px, pw + 1, 99 - pw);
      const v = speed(), Y = py();
      for (const b of balls) {
        if (b.stuck) {
          b.x = px + b.off;
          b.y = Y - PH / 2 - R;
          continue;
        }
        b.tail.push([b.x, b.y]);
        if (b.tail.length > 12) b.tail.shift();
        const n = Math.ceil((v * dt) / 0.9), q = (v * dt) / n;
        for (let k = 0; k < n; k++) {
          b.x += b.vx * q;
          b.y += b.vy * q;
          if (b.x < R) {
            b.x = R;
            b.vx = Math.abs(b.vx);
            h.sound.tone(340, 0.03, { type: "sine", vol: 0.14 });
          } else if (b.x > 100 - R) {
            b.x = 100 - R;
            b.vx = -Math.abs(b.vx);
            h.sound.tone(340, 0.03, { type: "sine", vol: 0.14 });
          }
          if (b.y < R) {
            b.y = R;
            b.vy = Math.abs(b.vy);
          }
          if (b.vy > 0 && b.y > Y - PH / 2 - R && b.y < Y + PH && Math.abs(b.x - px) < pw + R) {
            // Where it lands on the paddle decides where it goes.
            const a = -Math.PI / 2 + clamp((b.x - px) / pw, -1, 1) * 1.05;
            b.vx = Math.cos(a);
            b.vy = Math.sin(a);
            b.y = Y - PH / 2 - R;
            combo = 0;
            bounce = 1;
            h.sound.tone(520, 0.06, { type: "triangle", vol: 0.25, to: 700 });
          }
          for (const c of bricks) {
            if (c.hp <= 0) continue;
            const w = c.w / 2, hh = c.h / 2, dx = b.x - c.x, dy = b.y - c.y;
            if (Math.abs(dx) > w + R || Math.abs(dy) > hh + R) continue;
            smash(c, fire > 0 ? 9 : 1);
            if (fire > 0) continue;
            const ox = w + R - Math.abs(dx), oy = hh + R - Math.abs(dy);
            if (ox < oy) {
              b.vx = Math.abs(b.vx) * Math.sign(dx || 1);
              b.x += Math.sign(dx || 1) * ox;
            } else {
              b.vy = Math.abs(b.vy) * Math.sign(dy || 1);
              b.y += Math.sign(dy || 1) * oy;
            }
            break;
          }
          // Never let a ball skim sideways for ever.
          if (Math.abs(b.vy) < 0.2) {
            b.vy = 0.24 * (b.vy < 0 ? -1 : 1);
            const l = Math.hypot(b.vx, b.vy);
            b.vx /= l;
            b.vy /= l;
          }
        }
      }
      balls = balls.filter((b) => b.y < AH + 6);
      if (laser > 0 && (gun -= dt) <= 0) {
        gun = 0.26;
        shots.push({ x: px - pw + 1.5, y: Y - 2 }, { x: px + pw - 1.5, y: Y - 2 });
        h.sound.tone(1100, 0.06, { type: "sawtooth", vol: 0.04, to: 400 });
      }
      for (const s of shots) {
        s.y -= 150 * dt;
        const c = bricks.find((q) => q.hp > 0 && Math.abs(q.x - s.x) < 4.6 && Math.abs(q.y - s.y) < 3);
        if (c) {
          smash(c, 1);
          s.y = -99;
        }
      }
      shots = shots.filter((s) => s.y > 0);
      for (const q of gifts) {
        q.y += 24 * dt;
        q.r += dt;
        if (Math.abs(q.y - Y) < 3 && Math.abs(q.x - px) < pw + 3) {
          take(q.k);
          q.y = 999;
        }
      }
      gifts = gifts.filter((q) => q.y < AH + 5);
      bricks = bricks.filter((b) => b.hp > 0);
      if (!bricks.some((b) => !b.solid)) {
        done = 0.01;
        h.sound.winner();
        for (let k = 0; k < 7; k++) bits.burst(X0 + rand(10, 90) * u, Y0 + rand(10, AH * 0.6) * u, HUE, 16, 380, 7, { kind: "chip", life: 1.5 });
        return;
      }
      if (!balls.length) {
        lives--;
        combo = 0;
        cv.shake = 12;
        wide = fire = laser = slow = 0;
        bits.burst(X0 + px * u, Y0 + Y * u, ["#ff4f6e", "#ffffff"], 20, 320, 6);
        h.sound.boom();
        if (lives <= 0) {
          over = true;
          h.over("Out of balls");
        } else balls = [serve()];
      }
    },
    draw(dt) {
      const g = cv.g, [c1, c2] = LOOK[h.skin] ?? LOOK.neon, Y = py();
      cv.begin(dt);
      land.draw(cv, t * 10, t);
      vignette(cv, 0.4);
      const W = 100 * u, H = AH * u;
      rr(g, X0 - 4, Y0 - 4, W + 8, H + 40, 16);
      g.fillStyle = "rgba(10,8,34,.58)";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = c2;
      g.shadowColor = c2;
      g.shadowBlur = 16;
      g.stroke();
      g.shadowBlur = 0;
      g.save();
      g.translate(X0, Y0);
      for (const b of bricks) {
        const { w, h: hh } = b, bw = w * u, bh = hh * u, x = b.x * u - bw / 2, y = (b.y - b.drop * b.drop * 90) * u - bh / 2, r = bh * 0.26, k = b.hit;
        rr(g, x, y + bh * 0.12, bw, bh, r);
        g.fillStyle = shade(b.c, -0.45);
        g.fill();
        const gr = g.createLinearGradient(0, y, 0, y + bh);
        gr.addColorStop(0, shade(b.c, 0.3 + k * 0.5));
        gr.addColorStop(1, shade(b.c, -0.08 + k * 0.5));
        rr(g, x, y, bw, bh * 0.94, r);
        g.fillStyle = gr;
        g.fill();
        rr(g, x + bw * 0.06, y + bh * 0.1, bw * 0.88, bh * 0.22, r * 0.6);
        g.fillStyle = "rgba(255,255,255,.35)";
        g.fill();
        if (b.solid) for (const q of [0.14, 0.86]) disc(g, x + bw * q, y + bh * 0.52, bh * 0.1, "#56607c");
        else for (let n = 1; n < b.hp; n++) {
          g.lineWidth = Math.max(1.5, u * 0.3);
          g.strokeStyle = "rgba(255,255,255,.75)";
          rr(g, x + n * bh * 0.14, y + n * bh * 0.14, bw - n * bh * 0.28, bh * 0.94 - n * bh * 0.28, r * 0.7);
          g.stroke();
        }
      }
      for (const s of shots) {
        g.fillStyle = "#e9c8ff";
        rr(g, s.x * u - 2, s.y * u - 9, 4, 18, 2);
        g.fill();
      }
      for (const q of gifts) {
        const [c, s] = GIFT[q.k], r = 3 * u, x = q.x * u, y = q.y * u;
        g.save();
        g.translate(x, y);
        g.scale(1 + Math.sin(q.r * 7) * 0.07, 1);
        rr(g, -r * 1.35, -r * 0.8, r * 2.7, r * 1.6, r * 0.8);
        g.fillStyle = c;
        g.shadowColor = c;
        g.shadowBlur = 14;
        g.fill();
        g.shadowBlur = 0;
        g.lineWidth = 2;
        g.strokeStyle = "#ffffff";
        g.stroke();
        label(g, s, 0, 1, r * 1.15, "#ffffff", "");
        g.restore();
      }
      for (const b of balls) {
        const hot = fire > 0;
        b.tail.forEach(([x, y], k) => {
          g.globalAlpha = (k / b.tail.length) * 0.4;
          disc(g, x * u, y * u, R * u * (0.3 + (k / b.tail.length) * 0.7) * (hot ? 1.5 : 1), hot ? "#ff8a2e" : c1);
        });
        g.globalAlpha = 1;
        g.shadowColor = hot ? "#ff6a1f" : c1;
        g.shadowBlur = 18;
        disc(g, b.x * u, b.y * u, R * u * (hot ? 1.3 : 1), hot ? "#ffd23f" : "#ffffff");
        g.shadowBlur = 0;
      }
      if (!over) {
        const w = pw * 2 * u, x = (px - pw) * u, y = (Y - PH / 2) * u + bounce * 4, hh = PH * u, gr = g.createLinearGradient(0, y, 0, y + hh);
        gr.addColorStop(0, c1);
        gr.addColorStop(1, c2);
        g.shadowColor = c1;
        g.shadowBlur = 20;
        rr(g, x, y, w, hh, hh / 2);
        g.fillStyle = gr;
        g.fill();
        g.shadowBlur = 0;
        rr(g, x + w * 0.08, y + hh * 0.14, w * 0.84, hh * 0.26, hh * 0.13);
        g.fillStyle = "rgba(255,255,255,.6)";
        g.fill();
        for (const q of [0, 1]) {
          disc(g, x + (q ? w - hh / 2 : hh / 2), y + hh / 2, hh * 0.34, laser > 0 ? "#b06bff" : "#ffffff");
        }
      }
      g.restore();
      bits.draw(g);
      if (h.clean) return;
      for (let k = 0; k < lives; k++) disc(g, X0 + 14 + k * 17, cv.h - 14, 5.5, c1);
      const on = ([["wide", wide, 14], ["fire", fire, 7], ["laser", laser, 8], ["slow", slow, 9]] as [Kind, number, number][]).filter((q) => q[1] > 0);
      on.forEach(([k, v, m], n) => {
        const x = X0 + W - 20 - n * 32, y = cv.h - 20;
        disc(g, x, y, 13, "rgba(10,8,34,.8)");
        g.strokeStyle = GIFT[k][0];
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(x, y, 12, -Math.PI / 2, -Math.PI / 2 + (v / m) * TAU);
        g.stroke();
        label(g, GIFT[k][1], x, y + 1, 12, "#fff", "");
      });
      if (h.phase === "play" && !h.auto && balls.some((b) => b.stuck) && !over) label(g, h.input.touch ? "Let go to launch" : "Click to launch", cv.w / 2, Y0 + (Y - 12) * u, 22);
    },
    poster() {
      h.level = 5;
      this.reset();
      bricks.forEach((b) => (b.drop = 0));
      bricks = bricks.filter((_, i) => ![44, 45, 52, 53].includes(i));
      const c = h.clean;
      h.clean = true;
      // Crop in on the action.
      u = Math.max(cv.w / 100, cv.h / 92);
      AH = cv.h / u + 2;
      X0 = (cv.w - 100 * u) / 2;
      Y0 = -6;
      px = 62;
      balls = [0, 1, 2].map((i) => ({ x: 56 + i * 9, y: AH * (0.58 + i * 0.08), vx: 0.5, vy: -0.8, stuck: false, off: 0, tail: Array.from({ length: 12 }, (_, k) => [56 + i * 9 - (12 - k) * 0.8, AH * (0.58 + i * 0.08) + (12 - k) * 1.2] as [number, number]) }));
      for (let i = 0; i < 3; i++) bits.burst(X0 + (40 + i * 14) * u, AH * 0.42 * u, HUE, 9, 1, u * 0.9, { kind: "chip", life: 3 });
      bits.list.forEach((b) => {
        b.x += b.vx * 30 * (u / 5);
        b.y += b.vy * 30 * (u / 5);
      });
      this.draw(0);
      bits.list = [];
      Y0 = 60;
      h.clean = c;
    },
    resize(w, hh, d) {
      const old = AH;
      cv.resize(w, hh, d);
      layout();
      if (old > 11) balls.forEach((b) => !b.stuck && b.y > AH - 12 && (b.y = AH * 0.6));
    },
    destroy: () => cv.destroy(),
  };
}
