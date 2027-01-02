import { Circle, Edge, Vec2, World, type Body } from "planck";
import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { TAU, clamp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 38, mood: "major", chords: [0, 3, 1, 4], lead: [0, 1, 2, -1, 1, -1, 3, -1, 2, 1, 0, -1, 1, -1, -1, -1], beat: "soft" };

const FR = [
  { n: "Cherry", r: 0.25, c: "#e8213f" },
  { n: "Strawberry", r: 0.33, c: "#ff4a5c" },
  { n: "Grape", r: 0.43, c: "#8f4be0" },
  { n: "Lime", r: 0.52, c: "#8fd32f" },
  { n: "Orange", r: 0.64, c: "#ff9320" },
  { n: "Apple", r: 0.76, c: "#f2352f" },
  { n: "Pear", r: 0.88, c: "#d9dc3c" },
  { n: "Peach", r: 1.02, c: "#ffab8f" },
  { n: "Pineapple", r: 1.17, c: "#ffc926" },
  { n: "Melon", r: 1.34, c: "#a8dd6a" },
  { n: "Watermelon", r: 1.56, c: "#3fa845" },
];
const W = 5.6, H = 6.9, LINE = 5.95;
const BGS: Record<string, [string, string, string]> = { picnic: ["#9be0f7", "#d8f5e4", "#e9a45c"], sunset: ["#ff9f80", "#ffe0a8", "#a8583c"], night: ["#3b3f8f", "#8a7fd6", "#5b4a8a"], mint: ["#8fe3c5", "#eafbe4", "#d98f5a"] };
const LANDS: Record<string, Theme> = { picnic: PLACES.meadow, sunset: PLACES.desert, night: PLACES.night, mint: PLACES.beach };
interface F {
  b: Body;
  k: number;
  age: number;
  pop: number;
  over: number;
  dead: boolean;
  blink: number;
}

/** Hand-drawn fruit on a unit circle; every sprite is rendered once and reused. */
function paintFruit(g: Ctx, k: number, r: number) {
  const c = FR[k].c;
  const base = (col = c) => {
    const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    gr.addColorStop(0, shade(col, 0.35));
    gr.addColorStop(0.55, col);
    gr.addColorStop(1, shade(col, -0.26));
    disc(g, 0, 0, r, "#000");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
  };
  const leaf = (x: number, y: number, a: number, s: number, col = "#3da34c") => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(s * 0.5, -s * 0.5, s, 0);
    g.quadraticCurveTo(s * 0.5, s * 0.5, 0, 0);
    g.fill();
    g.restore();
  };
  const stem = (l: number, w: number, bend = 0.2) => {
    g.strokeStyle = "#6b4426";
    g.lineWidth = w;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -r * 0.88);
    g.quadraticCurveTo(r * bend * 0.4, -r * (0.95 + l * 0.6), r * bend, -r * (0.88 + l));
    g.stroke();
  };
  g.save();
  if (k === 0) {
    stem(0.65, r * 0.12, 0.5);
    leaf(r * 0.5, -r * 1.5, -0.3, r * 0.8);
    base();
  } else if (k === 1) {
    base();
    g.fillStyle = "#ffe08a";
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, d = Math.sqrt(i / 15) * r * 0.86;
      g.beginPath();
      g.ellipse(Math.cos(a) * d, Math.sin(a) * d + r * 0.08, r * 0.05, r * 0.08, 0, 0, TAU);
      g.fill();
    }
    for (let i = -2; i <= 2; i++) leaf(0, -r * 0.85, Math.PI / 2 + i * 0.62, r * 0.62);
  } else if (k === 2) {
    base();
    g.globalAlpha = 0.4;
    [[-0.45, -0.3], [0.05, -0.52], [0.5, -0.22], [-0.58, 0.22], [0.55, 0.3], [-0.2, 0.6], [0.25, 0.62]].forEach(([x, y]) => disc(g, x * r, y * r, r * 0.27, shade(c, 0.3)));
    g.globalAlpha = 1;
    stem(0.25, r * 0.12);
    leaf(0, -r * 0.92, -0.35, r * 0.7);
  } else if (k === 3) {
    base();
    g.globalAlpha = 0.3;
    for (let i = 0; i < 22; i++) disc(g, Math.cos(i * 2.4) * r * Math.sqrt(i / 22) * 0.9, Math.sin(i * 2.4) * r * Math.sqrt(i / 22) * 0.9, r * 0.035, "#3f7a0e");
    g.globalAlpha = 1;
    leaf(0, -r * 0.9, -0.5, r * 0.62);
  } else if (k === 4) {
    base();
    g.globalAlpha = 0.28;
    for (let i = 0; i < 34; i++) disc(g, Math.cos(i * 2.4) * r * Math.sqrt(i / 34) * 0.92, Math.sin(i * 2.4) * r * Math.sqrt(i / 34) * 0.92, r * 0.028, "#a84a00");
    g.globalAlpha = 1;
    stem(0.1, r * 0.14);
    leaf(0, -r * 0.9, -0.4, r * 0.66);
  } else if (k === 5) {
    base();
    g.fillStyle = shade(c, -0.35);
    g.beginPath();
    g.ellipse(0, -r * 0.84, r * 0.3, r * 0.1, 0, 0, TAU);
    g.fill();
    stem(0.24, r * 0.1);
    leaf(r * 0.06, -r * 1.0, -0.3, r * 0.58);
  } else if (k === 6) {
    base();
    g.globalAlpha = 0.25;
    for (let i = 0; i < 26; i++) disc(g, Math.cos(i * 2.4) * r * Math.sqrt(i / 26) * 0.92, Math.sin(i * 2.4) * r * Math.sqrt(i / 26) * 0.92, r * 0.026, "#7a6a10");
    g.globalAlpha = 1;
    stem(0.22, r * 0.09, -0.12);
    leaf(0, -r * 0.98, -0.25, r * 0.5);
  } else if (k === 7) {
    base();
    g.strokeStyle = shade(c, -0.2);
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.moveTo(0, -r * 0.95);
    g.quadraticCurveTo(r * 0.36, -r * 0.4, r * 0.16, r * 0.1);
    g.stroke();
    g.globalAlpha = 0.35;
    disc(g, r * 0.45, r * 0.3, r * 0.4, "#ff6f6b");
    g.globalAlpha = 1;
    leaf(0, -r * 0.92, -0.5, r * 0.55);
    leaf(0, -r * 0.92, -2.6, r * 0.55);
  } else if (k === 8) {
    for (let i = -3; i <= 3; i++) leaf(0, -r * 0.75, -Math.PI / 2 + i * 0.3, r * (0.72 - Math.abs(i) * 0.08), i % 2 ? "#2f9a47" : "#47b85c");
    base();
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.clip();
    g.strokeStyle = "rgba(190,105,0,.42)";
    g.lineWidth = r * 0.045;
    for (let i = -7; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * r * 0.32 - r, -r);
      g.lineTo(i * r * 0.32 + r, r);
      g.moveTo(i * r * 0.32 + r, -r);
      g.lineTo(i * r * 0.32 - r, r);
      g.stroke();
    }
    g.restore();
  } else if (k === 9) {
    base();
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.clip();
    g.strokeStyle = "rgba(250,255,225,.55)";
    g.lineWidth = r * 0.035;
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.ellipse(0, 0, Math.abs(i) * r * 0.24, r, 0, 0, TAU);
      g.stroke();
      g.beginPath();
      g.moveTo(-r, i * r * 0.23);
      g.quadraticCurveTo(0, i * r * 0.3, r, i * r * 0.23);
      g.stroke();
    }
    g.restore();
    stem(0.14, r * 0.09);
  } else {
    base();
    g.save();
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.clip();
    g.strokeStyle = "#1f6b2c";
    g.lineWidth = r * 0.13;
    for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
      g.beginPath();
      for (let y = -10; y <= 10; y++) g.lineTo(i * r * 0.32 * Math.cos((y / 10) * 1.35) + Math.sin(y * 1.9 + i) * r * 0.045, (y / 10) * r);
      g.stroke();
    }
    g.restore();
    stem(0.12, r * 0.07);
  }
  g.globalAlpha = 0.5;
  g.fillStyle = "#fff";
  g.beginPath();
  g.ellipse(-r * 0.42, -r * 0.5, r * 0.22, r * 0.12, -0.7, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.restore();
}
function face(g: Ctx, r: number, mood: "ok" | "wow" | "blink" | "worry") {
  const e = Math.max(1.6, r * 0.1);
  for (const s of [-1, 1]) {
    if (mood === "blink") {
      g.strokeStyle = "#2a1626";
      g.lineWidth = e * 0.6;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(s * r * 0.3 - e, r * 0.06);
      g.lineTo(s * r * 0.3 + e, r * 0.06);
      g.stroke();
    } else {
      disc(g, s * r * 0.3, r * 0.05, e * (mood === "wow" ? 1.25 : 1), "#2a1626");
      disc(g, s * r * 0.3 - e * 0.3, r * 0.05 - e * 0.35, e * 0.36, "#fff");
    }
    g.globalAlpha = 0.32;
    disc(g, s * r * 0.47, r * 0.24, r * 0.1, "#ff2f55");
    g.globalAlpha = 1;
  }
  g.strokeStyle = "#2a1626";
  g.lineWidth = Math.max(1.3, r * 0.055);
  g.lineCap = "round";
  g.beginPath();
  if (mood === "wow") {
    g.fillStyle = "#7a1230";
    g.ellipse(0, r * 0.3, r * 0.1, r * 0.13, 0, 0, TAU);
    g.fill();
  } else if (mood === "worry") g.arc(0, r * 0.42, r * 0.13, Math.PI * 1.15, Math.PI * 1.85);
  else g.arc(0, r * 0.17, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
  g.stroke();
}

export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const land = new Scenery(PLACES.meadow, 5);
  const bits = new Bits();
  let world = new World({ gravity: new Vec2(0, -17) });
  let fs: F[] = [], merges: [F, F][] = [], x = 0, cur = 0, next = 1, wait = 0, score = 0, t = 0, acc = 0, dead = false, deadT = 0, combo = 0, comboT = 0, biggest = 0, u = 60, ox = 0, oy = 0, botX = 0, botW = 0, sprites: HTMLCanvasElement[] = [], spr = 0;
  const X = (v: number) => ox + v * u, Y = (v: number) => oy - v * u;
  const roll = () => {
    const r = Math.random();
    return r < 0.32 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.93 ? 3 : 4;
  };
  function layout() {
    u = Math.min((cv.h - 78) / (H + 1.15), (cv.w - 30) / (W + 0.6));
    ox = cv.w / 2 - (W / 2) * u;
    oy = cv.h - u * 0.55 - (cv.h - 78 - u * (H + 1.15)) * 0.35;
    const want = Math.round(u * Math.min(2, window.devicePixelRatio || 1));
    if (Math.abs(want - spr) > 3) {
      spr = want;
      sprites = FR.map((f, k) => {
        const c = document.createElement("canvas");
        c.width = c.height = Math.ceil(f.r * want * 4);
        const g = c.getContext("2d")!;
        g.translate(c.width / 2, c.height / 2);
        paintFruit(g, k, f.r * want);
        return c;
      });
    }
  }
  function add(k: number, px: number, py: number, vy = 0): F {
    const b = world.createBody({ type: "dynamic", position: new Vec2(px, py), linearVelocity: new Vec2(0, vy), angularVelocity: rand(-1, 1), bullet: true });
    b.createFixture({ shape: new Circle(FR[k].r), density: 1, friction: 0.35, restitution: 0.14 });
    const f: F = { b, k, age: 0, pop: 0, over: 0, dead: false, blink: rand(0, 5) };
    b.setUserData(f);
    fs.push(f);
    return f;
  }
  function kill(f: F) {
    f.dead = true;
    world.destroyBody(f.b);
    fs.splice(fs.indexOf(f), 1);
  }
  function reset() {
    world = new World({ gravity: new Vec2(0, -17) });
    const s = world.createBody();
    for (const [a, b] of [[[0, 0], [W, 0]], [[0, 0], [0, 14]], [[W, 0], [W, 14]]]) s.createFixture({ shape: new Edge(new Vec2(a[0], a[1]), new Vec2(b[0], b[1])), friction: 0.5 });
    world.on("begin-contact", (c) => {
      const a = c.getFixtureA().getBody().getUserData() as F | null, b = c.getFixtureB().getBody().getUserData() as F | null;
      if (a && b && a.k === b.k && a.k < FR.length - 1) merges.push([a, b]);
      else if ((a && a.age < 1 && a.pop === 0) || (b && b.age < 1 && b.pop === 0)) h.sound.thud(0.25);
    });
    fs = [];
    merges = [];
    bits.list = [];
    x = botX = W / 2;
    cur = 0;
    next = 1;
    wait = score = t = acc = deadT = combo = comboT = biggest = botW = 0;
    dead = false;
    if (h.phase === "ready") for (let i = 0; i < 16; i++) add(Math.floor(rand(0, 6)), rand(0.6, W - 0.6), 1 + i * 0.7);
  }
  function release() {
    if (wait > 0 || dead) return;
    add(cur, x, LINE + 0.55, -3);
    h.sound.whoosh();
    cur = next;
    next = roll();
    wait = 0.55;
  }
  return {
    reset,
    update(dt) {
      t += dt;
      bits.update(dt);
      wait -= dt;
      if ((comboT -= dt) < 0) combo = 0;
      const r = FR[cur].r;
      if (dead) {
        deadT += dt;
        // Pop the pile from the top for a satisfying finish.
        if (deadT > 0.35 && fs.length && Math.floor(deadT * 22) !== Math.floor((deadT - dt) * 22)) {
          const f = fs.reduce((a, b) => (a.b.getPosition().y > b.b.getPosition().y ? a : b));
          const p = f.b.getPosition();
          bits.burst(X(p.x), Y(p.y), [FR[f.k].c, "#ffffff"], 9, 240, 5);
          h.sound.pop(10 - f.k);
          kill(f);
        }
      } else if (h.auto) {
        if ((botW -= dt) < 0) {
          botW = 0.9;
          let bs = -1e9;
          for (let px = r; px <= W - r; px += 0.14) {
            let top = 0, hit: F | null = null;
            for (const f of fs) {
              const p = f.b.getPosition(), d = Math.abs(p.x - px), R = FR[f.k].r + r;
              if (d < R) {
                const y = p.y + Math.sqrt(R * R - d * d);
                if (y > top) {
                  top = y;
                  hit = f;
                }
              }
            }
            const sc = -top * 1.4 + (hit?.k === cur ? 7 : hit?.k === cur + 1 ? 2.2 : 0) - (hit && hit.k < cur ? 2 : 0) + (cur > 2 ? -px * 0.25 : px * 0.1) + Math.random() * 0.4;
            if (sc > bs) {
              bs = sc;
              botX = px;
            }
          }
        }
        x += clamp(botX - x, -7 * dt, 7 * dt);
        if (Math.abs(botX - x) < 0.03 && botW < 0.35) release();
      } else {
        const i = h.input;
        x += i.axis * 5 * dt;
        if (i.down || (!i.touch && !i.axis && i.x && i.x !== lastX)) x = (i.x - ox) / u;
        lastX = i.x;
        if (i.released || i.hit("Space", "ArrowDown", "Enter")) release();
      }
      x = clamp(x, r + 0.02, W - r - 0.02);
      acc += dt;
      while (acc > 0) {
        world.step(1 / 90, 8, 4);
        acc -= 1 / 90;
        for (const [a, b] of merges.splice(0)) {
          if (a.dead || b.dead) continue;
          const p = a.b.getPosition(), q = b.b.getPosition();
          const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, k = a.k + 1;
          kill(a);
          kill(b);
          const n = add(k, clamp(mx, FR[k].r, W - FR[k].r), Math.max(my, FR[k].r));
          n.pop = 1;
          // Nudge the neighbours so big merges feel heavy.
          for (const f of fs) {
            if (f === n) continue;
            const c = f.b.getPosition(), dx = c.x - mx, dy = c.y - my, d = Math.hypot(dx, dy);
            if (d < FR[k].r + 0.9) f.b.applyLinearImpulse(new Vec2((dx / d) * f.b.getMass() * 1.7, (dy / d) * f.b.getMass() * 1.7), c, true);
          }
          combo++;
          comboT = 1.3;
          const gain = ((k * (k + 1)) / 2) * Math.min(combo, 6);
          score += gain;
          h.score(score);
          h.sound.pop(k * 2 + combo);
          bits.burst(X(mx), Y(my), [FR[k - 1].c, shade(FR[k - 1].c, 0.5), "#ffffff"], 10 + k * 3, 190 + k * 26, 4 + k * 0.6);
          bits.ring(X(mx), Y(my), "#ffffff", FR[k].r * u * 1.7);
          if (k >= 3) bits.text(X(mx), Y(my), `+${gain}`, "#fff", 18 + k * 1.6);
          if (combo > 2) h.toast(`Chain x${combo}`);
          if (k >= 6) {
            cv.shake = k;
            h.coin(k - 4);
          } else if (combo > 1) h.coin();
          if (k > biggest && k > 4) {
            biggest = k;
            h.toast(`${FR[k].n}!`, true);
          }
          if (k === 10) h.sound.winner();
        }
      }
      let danger = false;
      for (const f of fs) {
        f.age += dt;
        f.pop = Math.max(0, f.pop - dt * 4);
        const p = f.b.getPosition();
        if (f.age > 1 && p.y + FR[f.k].r * 0.6 > LINE) {
          f.over += dt;
          danger = true;
          if (f.over > 1.8 && !dead) {
            dead = true;
            h.over("Jar overflow!");
          }
        } else f.over = 0;
      }
      h.stat(danger ? "Careful, almost full!" : "");
    },
    draw(dt) {
      const g = cv.g;
      const table = (BGS[h.skin] ?? BGS.picnic)[2];
      cv.begin(dt);
      land.set(LANDS[h.skin] ?? PLACES.meadow, 5);
      land.draw(cv, 0, t, -cv.h * 0.3);
      // Table with a gingham cloth.
      const ty = oy - u * 0.2;
      g.fillStyle = table;
      g.fillRect(-20, ty, cv.w + 40, cv.h - ty + 20);
      g.fillStyle = shade(table, 0.25);
      g.fillRect(-20, ty, cv.w + 40, 8);
      g.fillStyle = shade(table, -0.12);
      for (let i = 0; i < 4; i++) g.fillRect(-20, ty + 24 + i * 26, cv.w + 40, 3);
      const tg = g.createLinearGradient(0, ty, 0, cv.h);
      tg.addColorStop(0, "rgba(255,255,255,.16)");
      tg.addColorStop(1, "rgba(60,20,10,.3)");
      g.fillStyle = tg;
      g.fillRect(-20, ty, cv.w + 40, cv.h - ty + 20);
      const L = X(0), T = Y(H), Wd = W * u, Hd = H * u;
      g.fillStyle = "rgba(60,30,20,.2)";
      g.beginPath();
      g.ellipse(cv.w / 2, oy + u * 0.16, Wd * 0.62, u * 0.26, 0, 0, TAU);
      g.fill();
      rr(g, L - 9, T, Wd + 18, Hd + 10, 26);
      g.fillStyle = "rgba(255,255,255,.45)";
      g.fill();
      const danger = fs.some((f) => f.over > 0.15);
      g.setLineDash([11, 9]);
      g.lineWidth = 3;
      g.strokeStyle = danger ? `rgba(255,50,70,${0.6 + Math.sin(t * 14) * 0.35})` : "rgba(255,95,95,.42)";
      g.beginPath();
      g.moveTo(L + 6, Y(LINE));
      g.lineTo(L + Wd - 6, Y(LINE));
      g.stroke();
      g.setLineDash([]);
      const spriteOf = (k: number, px: number, py: number, ang: number, s: number, mood: "ok" | "wow" | "blink" | "worry") => {
        g.save();
        g.translate(px, py);
        g.rotate(ang);
        const q = FR[k].r * u * 4 * s;
        g.drawImage(sprites[k], -q / 2, -q / 2, q, q);
        face(g, FR[k].r * u * s, mood);
        g.restore();
      };
      if (!dead) {
        const px = X(x), py = Y(LINE + 0.55);
        const gr = g.createLinearGradient(0, py, 0, oy);
        gr.addColorStop(0, "rgba(255,255,255,.75)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.fillRect(px - 1.5, py, 3, oy - py);
        if (wait < 0.3) spriteOf(cur, px, py, Math.sin(t * 3) * 0.08, clamp(1 - wait * 3, 0, 1), "ok");
      }
      for (const f of fs) {
        const p = f.b.getPosition();
        const v = f.b.getLinearVelocity().length();
        const s = 1 + Math.sin(f.pop * Math.PI) * 0.2 - f.pop * 0.22;
        spriteOf(f.k, X(p.x), Y(p.y), -f.b.getAngle(), s, f.over > 0.2 ? "worry" : f.pop > 0 || v > 4.5 ? "wow" : (t + f.blink) % 4 < 0.13 ? "blink" : "ok");
      }
      // Glass highlights over the fruit.
      g.lineWidth = 9;
      g.strokeStyle = "rgba(255,255,255,.92)";
      g.beginPath();
      g.moveTo(L - 5, T + 4);
      g.lineTo(L - 5, oy - 16);
      g.quadraticCurveTo(L - 5, oy + 5, L + 18, oy + 5);
      g.lineTo(L + Wd - 18, oy + 5);
      g.quadraticCurveTo(L + Wd + 5, oy + 5, L + Wd + 5, oy - 16);
      g.lineTo(L + Wd + 5, T + 4);
      g.stroke();
      rr(g, L + 10, T + 40, 9, Hd * 0.55, 5);
      g.fillStyle = "rgba(255,255,255,.4)";
      g.fill();
      bits.draw(g);
      const side = cv.w > Wd + 250;
      const nx = side ? L + Wd + 78 : L + Wd - 26, ny = side ? T + 62 : T - 18;
      if (side) {
        rr(g, nx - 48, ny - 54, 96, 112, 20);
        g.fillStyle = "rgba(255,255,255,.75)";
        g.fill();
        label(g, "NEXT", nx, ny - 34, 17, "#5a3b52", "");
      }
      const ns = side ? Math.min(1, 34 / (FR[next].r * u)) : 17 / (FR[next].r * u);
      spriteOf(next, nx, ny + (side ? 12 : 0), 0, ns, "ok");
      if (side) {
        const R = Math.min(78, L * 0.36), cx = L - R - 34, cy = T + Hd * 0.52;
        rr(g, cx - R - 6, cy - R - 26, R * 2 + 12, R * 2 + 36, 24);
        g.fillStyle = "rgba(255,255,255,.6)";
        g.fill();
        FR.forEach((f, k) => {
          const an = -Math.PI / 2 + (k / FR.length) * TAU;
          spriteOf(k, cx + Math.cos(an) * R * 0.72, cy - 4 + Math.sin(an) * R * 0.72, 0, (8 + k * 0.95) / (f.r * u), "ok");
        });
      }
    },
    poster() {
      fs.slice().forEach(kill);
      const s = Math.min(cv.w, cv.h);
      const l: [number, number, number, number][] = [[10, 0.36, 0.7, 0.27], [8, 0.8, 0.72, 0.19], [7, 0.66, 0.33, 0.15], [4, 0.33, 0.29, 0.12], [2, 0.12, 0.38, 0.085], [1, 0.9, 0.42, 0.075], [5, 0.94, 0.95, 0.11], [0, 0.5, 0.1, 0.05], [3, 0.06, 0.95, 0.1], [0, 0.88, 0.16, 0.05]];
      const g = cv.g;
      cv.begin(0);
      cv.sky([[0, "#ffd45e"], [1, "#ff9a4d"]]);
      g.translate(cv.w / 2, cv.h / 2);
      g.fillStyle = "rgba(255,255,255,.22)";
      for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, cv.w, (i / 14) * TAU, ((i + 0.5) / 14) * TAU);
        g.fill();
      }
      for (const [k, px, py, r] of l) {
        g.save();
        g.translate((px - 0.5) * s * (cv.w > cv.h * 1.2 ? 1.5 : 1), (py - 0.5) * s);
        g.rotate((px - 0.5) * 0.5);
        g.shadowColor = "rgba(120,40,0,.35)";
        g.shadowBlur = s * 0.05;
        g.shadowOffsetY = s * 0.02;
        paintFruit(g, k, r * s);
        g.shadowColor = "transparent";
        face(g, r * s, k === 4 || k === 0 ? "wow" : "ok");
        g.restore();
      }
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
let lastX = 0;
