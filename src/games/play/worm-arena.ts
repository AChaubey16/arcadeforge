import { Pad, meter } from "../kit/hud";
import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 112, root: 38, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 2, 4, -1, 2, 5, 4, -1, 2, 0, -1, 2, -1, 1, -1] };

const R = 2300, STEP = 7, CELL = 110, N = Math.ceil((R * 2) / CELL) + 2;
const SKINS: Record<string, string[]> = { mint: ["#2fe0b5", "#2fe0b5", "#0f9d86"], bee: ["#ffd23f", "#ffd23f", "#3a3140"], coral: ["#ff5f7e", "#ff5f7e", "#ffe1c9"], galaxy: ["#7a4bff", "#5a35e0", "#6ff7ff"] };
const WILD = [["#ff4f5e", "#ffffff"], ["#3fa9ff", "#3fa9ff", "#ffffff"], ["#8fd957", "#5fb038"], ["#ff9f1c", "#ff9f1c", "#fff0c4"], ["#ff7ab8", "#c94bff"], ["#b98aff", "#ffffff"], ["#19c8c0", "#ffd23f"], ["#f4f6fa", "#ff4f5e", "#3fa9ff"], ["#ffcf1f", "#ff7a1a"], ["#ff5f9e", "#ff5f9e", "#ffd23f"], ["#5b6bff", "#2fe0ff"], ["#a9e34b", "#2b8a3e", "#ffd23f"]];
const NAMES = ["Noodle", "Wigglesworth", "Sir Slurp", "Biscuit", "Spaghetti", "Zigzag", "Munch", "Doris", "Turbo Worm", "Pickle", "Long Greg", "Banana", "Snackson", "Loopy", "Mr Wiggle", "Dumpling", "Ribbon", "Slinky", "Gummy", "Captain Coil", "Waffles", "Tofu", "Squiggle", "Bendy", "Peanut", "Jellybean"];
const SWEETS = ["#ff5f7e", "#ffd23f", "#4de08a", "#4db8ff", "#c47bff", "#ff9f43", "#5ff0e0"];

interface Food {
  x: number;
  y: number;
  v: number;
  c: number;
  ph: number;
  pull: Worm | null;
  gone: boolean;
  born: number;
}
type Power = "magnet" | "double" | "ghost";
interface Worm {
  me: boolean;
  name: string;
  skin: string[];
  x: number;
  y: number;
  a: number;
  want: number;
  mass: number;
  pts: number[];
  boost: boolean;
  dead: boolean;
  think: number;
  gx: number;
  gy: number;
  mood: number;
  safe: number;
  magnet: number;
  double: number;
  spill: number;
  chew: number;
  blink: number;
  born: number;
}
const girth = (m: number) => 12 + Math.sqrt(m) * 0.62;
const length = (m: number) => 95 + m * 1.9 * (m > 600 ? 600 / m + (1 - 600 / m) * 0.45 : 1);

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), pad = new Pad(true);
  /* sprites */
  const orbs = new Map<string, HTMLCanvasElement>();
  function segment(c: string) {
    let o = orbs.get(c);
    if (o) return o;
    o = document.createElement("canvas");
    o.width = o.height = 96;
    const g = o.getContext("2d")!;
    const gr = g.createRadialGradient(40, 34, 4, 48, 48, 46);
    gr.addColorStop(0, shade(c, 0.45));
    gr.addColorStop(0.42, c);
    gr.addColorStop(1, shade(c, -0.3));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(48, 48, 46, 0, TAU);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = shade(c, -0.42);
    g.globalAlpha = 0.55;
    g.stroke();
    orbs.set(c, o);
    return o;
  }
  const glows = SWEETS.map((c) => {
    const o = document.createElement("canvas");
    o.width = o.height = 64;
    const g = o.getContext("2d")!;
    const gr = g.createRadialGradient(32, 32, 6, 32, 32, 32);
    gr.addColorStop(0, c);
    gr.addColorStop(0.35, c + "88");
    gr.addColorStop(1, c + "00");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    disc(g, 32, 32, 13, c);
    disc(g, 28, 28, 4.5, "rgba(255,255,255,.85)");
    return o;
  });
  const tile = document.createElement("canvas");
  {
    // Honeycomb floor.
    const s = 46, w = s * 3, hh = s * Math.sqrt(3);
    tile.width = Math.round(w * 2);
    tile.height = Math.round(hh * 2);
    const g = tile.getContext("2d")!;
    g.scale(tile.width / w, tile.height / hh);
    g.fillStyle = "#1c2050";
    g.fillRect(0, 0, w, hh);
    for (const [x, y, k] of [[0, 0, 0], [w, 0, 0], [0, hh, 0], [w, hh, 0], [w / 2, hh / 2, 1]]) {
      const hex = (r: number) => {
        g.beginPath();
        for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos((i * TAU) / 6) * r, y + Math.sin((i * TAU) / 6) * r);
        g.closePath();
      };
      hex(s - 3);
      g.fillStyle = k ? "#272c69" : "#242861";
      g.fill();
      hex(s - 9);
      g.fillStyle = k ? "#2b3173" : "#282d6b";
      g.fill();
    }
  }
  let floor: CanvasPattern | null = null;

  let worms: Worm[] = [], food: Food[][] = [], count = 0, me: Worm, cam = { x: 0, y: 0, z: 1 }, t = 0, over = false, killer: Worm | null = null, kills = 0, combo = 0, comboT = 0, top: Worm[] = [], powers: { x: number; y: number; k: Power; t: number }[] = [], kingT = 0;
  let body: { w: Worm; x: number; y: number }[][] = [];
  const cellOf = (x: number, y: number) => clamp(Math.floor((x + R) / CELL) + 1, 0, N - 1) + clamp(Math.floor((y + R) / CELL) + 1, 0, N - 1) * N;
  function around<T>(grid: T[][], x: number, y: number, r: number, f: (o: T) => boolean | void) {
    const x0 = clamp(Math.floor((x - r + R) / CELL) + 1, 0, N - 1), x1 = clamp(Math.floor((x + r + R) / CELL) + 1, 0, N - 1);
    const y0 = clamp(Math.floor((y - r + R) / CELL) + 1, 0, N - 1), y1 = clamp(Math.floor((y + r + R) / CELL) + 1, 0, N - 1);
    for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) for (const o of grid[a + b * N]) if (f(o)) return;
  }
  function sweet(x: number, y: number, v: number, c = Math.floor(rand(0, SWEETS.length))) {
    if (Math.hypot(x, y) > R - 20) return;
    food[cellOf(x, y)].push({ x, y, v, c, ph: rand(0, 6), pull: null, gone: false, born: t });
    count++;
  }
  function scatter() {
    const a = rand(0, TAU), r = Math.sqrt(Math.random()) * (R - 60);
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (Math.random() < 0.12) {
      const c = Math.floor(rand(0, SWEETS.length));
      for (let i = 0; i < 7; i++) sweet(x + rand(-46, 46), y + rand(-46, 46), 1, c);
    } else sweet(x, y, 1);
  }
  function worm(mine: boolean, mass: number, x?: number, y?: number): Worm {
    let bx = x ?? 0, by = y ?? 0;
    if (x === undefined) {
      // The roomiest of a few random places.
      let best = -1;
      for (let i = 0; i < 12; i++) {
        const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R * 0.85, px = Math.cos(a) * r, py = Math.sin(a) * r;
        let d = 1e9;
        for (const w of worms) if (!w.dead) for (let k = 0; k < w.pts.length; k += 24) d = Math.min(d, Math.hypot(w.pts[k] - px, w.pts[k + 1] - py));
        if (d > best) {
          best = d;
          bx = px;
          by = py;
        }
      }
    }
    const a = Math.atan2(-by, -bx) + rand(-0.6, 0.6);
    const w: Worm = { me: mine, name: mine ? "You" : pick(NAMES.filter((n) => !worms.some((q) => q.name === n))) ?? "Worm", skin: mine ? SKINS[h.skin] ?? SKINS.mint : pick(WILD), x: bx, y: by, a, want: a, mass, pts: [], boost: false, dead: false, think: rand(0, 0.3), gx: 0, gy: 0, mood: rand(0, 1), safe: mine ? 2.5 : 1.5, magnet: 0, double: 0, spill: 0, chew: 0, blink: rand(1, 4), born: t };
    const n = Math.floor(length(mass) / STEP);
    for (let i = n; i > 0; i--) w.pts.push(bx - Math.cos(a) * i * STEP, by - Math.sin(a) * i * STEP);
    worms.push(w);
    return w;
  }
  const COUNT = 17;
  function reset() {
    worms = [];
    food = Array.from({ length: N * N }, () => []);
    body = Array.from({ length: N * N }, () => []);
    powers = [];
    bits.list = [];
    count = t = kills = combo = comboT = kingT = 0;
    over = false;
    killer = null;
    pad.reset();
    const demo = h.auto || h.phase !== "play";
    me = worm(true, demo ? 260 : 12, demo ? 0 : undefined, demo ? 0 : undefined);
    for (let i = 0; i < COUNT; i++) worm(false, pick([14, 22, 35, 50, 80, 130, 220, 380]) * rand(0.8, 1.2));
    while (count < 950) scatter();
    cam = { x: me.x, y: me.y, z: zoom() };
    rank();
  }
  const zoom = () => (Math.min(h.w, h.h * 1.25) / (640 + girth(me.mass) * 15)) * (h.w < h.h ? 1.12 : 1);
  const rank = () => {
    top = worms.filter((w) => !w.dead).sort((a, b) => b.mass - a.mass);
  };
  function die(w: Worm, by: Worm | null) {
    if (w.dead) return;
    w.dead = true;
    const n = w.pts.length / 2, step = Math.max(2, Math.floor(n / Math.min(70, 8 + w.mass / 5))), each = (w.mass * 0.62) / (n / step), c = Math.floor(rand(0, SWEETS.length)), r = girth(w.mass) * 0.6;
    for (let i = 0; i < n; i += step) sweet(w.pts[i * 2] + rand(-r, r), w.pts[i * 2 + 1] + rand(-r, r), Math.max(1, each), Math.random() < 0.7 ? c : undefined);
    const near = Math.hypot(w.x - me.x, w.y - me.y) < 900;
    if (near) for (let i = 0; i < n; i += step * 3) bits.burst(w.pts[i * 2], w.pts[i * 2 + 1], w.skin, 4, 160, 9, { grav: 0, life: 0.6 });
    if (w.me) {
      over = true;
      killer = by;
      cv.shake = 14;
      h.sound.boom();
      h.over(by ? `Popped by ${by.name}` : "You hit the wall");
    } else if (by?.me) {
      kills++;
      if (h.phase === "play") {
        h.sound.winner();
        h.toast(`You popped ${w.name}!`, w.mass > 300);
        h.coin(3 + Math.min(12, Math.floor(w.mass / 60)));
      }
      cv.shake = 6;
    }
  }
  /** How much room is there ahead in direction a? */
  function clear(w: Worm, a: number, far: number) {
    const r = girth(w.mass);
    let best = far;
    for (let d = r * 1.6; d <= far; d += 34) {
      const x = w.x + Math.cos(a) * d, y = w.y + Math.sin(a) * d;
      if (Math.hypot(x, y) > R - r * 1.6) return Math.min(best, d);
      let hit = false;
      around(body, x, y, r + 40, (p) => {
        if (p.w !== w && !p.w.dead && Math.hypot(p.x - x, p.y - y) < r + girth(p.w.mass) + 12) return (hit = true);
      });
      if (hit) {
        best = d;
        break;
      }
    }
    return best;
  }
  function brain(w: Worm, dt: number) {
    w.think -= dt;
    if (w.think > 0) return;
    w.think = rand(0.09, 0.18);
    const far = 210 + girth(w.mass) * 4;
    const ahead = clear(w, w.want, far);
    w.boost = false;
    if (ahead < far) {
      let best = -1, dir = w.a;
      for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
        const s = clear(w, w.a + o, far) - Math.abs(o) * 22;
        if (s > best) {
          best = s;
          dir = w.a + o;
        }
      }
      w.want = dir;
      if (ahead < 110 && w.mass > 30 && Math.random() < 0.5) w.boost = true;
      return;
    }
    // Hunt: aim across the nose of somebody close by.
    if (w.mood > 0.45) {
      const prey = worms.find((o) => o !== w && !o.dead && o.safe <= 0 && Math.hypot(o.x - w.x, o.y - w.y) < 340 && (!o.me || t > 12 || h.auto));
      if (prey && Math.random() < 0.6) {
        const lead = 130 + girth(prey.mass) * 2;
        const px = prey.x + Math.cos(prey.a) * lead, py = prey.y + Math.sin(prey.a) * lead;
        const a = Math.atan2(py - w.y, px - w.x);
        if (clear(w, a, 150) >= 150) {
          w.want = a;
          w.boost = w.mass > 45 && Math.random() < w.mood * 0.6;
          return;
        }
      }
    }
    // Food: the best value for the distance, preferring what is in front.
    let score = 0, gx = 0, gy = 0;
    around(food, w.x, w.y, 260, (f) => {
      if (f.gone) return;
      const dx = f.x - w.x, dy = f.y - w.y, d = Math.hypot(dx, dy), turn = Math.abs(diff(Math.atan2(dy, dx), w.a));
      if (d < 60 && turn > 1.2) return;
      const s = (f.v + 0.6) / (d + 60) / (1 + turn);
      if (s > score) {
        score = s;
        gx = f.x;
        gy = f.y;
      }
    });
    if (score) w.want = Math.atan2(gy - w.y, gx - w.x);
    else if (Math.random() < 0.1) w.want = Math.atan2(-w.y, -w.x) + rand(-1.4, 1.4);
    if (score > 0.03 && w.mass > 60) w.boost = Math.random() < 0.3;
  }
  const diff = (a: number, b: number) => {
    const d = (((a - b + Math.PI) % TAU) + TAU) % TAU;
    return d - Math.PI;
  };
  function player(w: Worm) {
    const i = h.input;
    if (i.touch) {
      pad.read(i, h.w);
      if (Math.hypot(pad.x, pad.y) > 0.25) w.want = Math.atan2(pad.y, pad.x);
      w.boost = i.fingers.size > 1;
    } else {
      if (i.axis) w.want = w.a + i.axis * 1.3;
      else if (keys) w.want = w.a;
      if (Math.hypot(i.x - mx, i.y - my) > 2) keys = false;
      if (i.axis) keys = true;
      mx = i.x;
      my = i.y;
      if (!keys && (i.x || i.y)) {
        const [sx, sy] = [(w.x - cam.x) * cam.z + h.w / 2, (w.y - cam.y) * cam.z + h.h / 2];
        if (Math.hypot(i.x - sx, i.y - sy) > 14) w.want = Math.atan2(i.y - sy, i.x - sx);
      }
      w.boost = i.down || i.held("Space", "ArrowUp", "KeyW");
    }
  }
  let keys = false, mx = 0, my = 0, posed = false;

  function eyes(g: Ctx, w: Worm, x: number, y: number, r: number) {
    const near = w.me ? diff(w.want, w.a) * 0.4 : 0, blink = w.blink < 0.12 ? 0.12 : 1;
    g.save();
    g.translate(x, y);
    g.rotate(w.a);
    for (const s of [-1, 1]) {
      g.save();
      g.translate(r * 0.36, s * r * 0.5);
      g.scale(blink, 1);
      disc(g, 0, 0, r * 0.44, "#1a1626");
      disc(g, 0, 0, r * 0.38, "#ffffff");
      disc(g, Math.cos(near) * r * 0.15, Math.sin(near) * r * 0.2, r * 0.22, "#1a1626");
      disc(g, Math.cos(near) * r * 0.15 + r * 0.06, Math.sin(near) * r * 0.2 - r * 0.08, r * 0.08, "#ffffff");
      g.restore();
    }
    g.strokeStyle = "#1a1626";
    g.lineWidth = r * 0.12;
    g.lineCap = "round";
    g.beginPath();
    if (w.chew > 0) g.ellipse(r * 0.86, 0, r * 0.1, r * 0.2, 0, 0, TAU);
    else g.arc(r * 0.62, 0, r * 0.3, -0.7, 0.7);
    g.stroke();
    g.restore();
  }
  function drawWorm(g: Ctx, w: Worm) {
    const r = girth(w.mass) * Math.min(1, (t - w.born) * 3 + 0.2), n = w.pts.length / 2;
    if (!n) return;
    const gap = Math.max(1, Math.round((r * 0.5) / STEP));
    const vw = h.w / cam.z / 2 + r + 20, vh = h.h / cam.z / 2 + r + 20;
    // Shadow in one stroke, then beads from tail to head.
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = w.boost && w.mass > 16 ? shade(w.skin[0], 0.2) : "rgba(8,8,30,.35)";
    g.globalAlpha = w.boost && w.mass > 16 ? 0.35 : 1;
    g.lineWidth = r * (w.boost && w.mass > 16 ? 2.9 : 2.1);
    const o = w.boost ? 0 : r * 0.28;
    g.beginPath();
    let pen = false;
    for (let i = 0; i < n; i += 4) {
      const x = w.pts[i * 2], y = w.pts[i * 2 + 1];
      if (Math.abs(x - cam.x) < vw + 60 && Math.abs(y - cam.y) < vh + 60) {
        if (pen) g.lineTo(x + o, y + o);
        else g.moveTo(x + o, y + o);
        pen = true;
      } else pen = false;
    }
    g.stroke();
    g.globalAlpha = w.safe > 0 && Math.floor(t * 9) % 2 ? 0.55 : 1;
    for (let k = Math.floor((n - 1) / gap); k >= 0; k--) {
      const i = n - 1 - k * gap, x = w.pts[i * 2], y = w.pts[i * 2 + 1];
      if (Math.abs(x - cam.x) > vw || Math.abs(y - cam.y) > vh) continue;
      const tail = Math.min(1, 0.4 + (i / Math.min(n, 26)) * 0.6), rr2 = r * tail;
      g.drawImage(segment(w.skin[Math.floor(k / 3) % w.skin.length]), x - rr2, y - rr2, rr2 * 2, rr2 * 2);
    }
    const hr = r * 1.14;
    g.drawImage(segment(w.skin[0]), w.x - hr, w.y - hr, hr * 2, hr * 2);
    eyes(g, w, w.x, w.y, hr);
    g.globalAlpha = 1;
    if (w.magnet > 0 || w.double > 0) {
      g.strokeStyle = w.magnet > 0 ? "#6ff7ff" : "#ffd23f";
      g.lineWidth = 3;
      g.globalAlpha = 0.6;
      g.beginPath();
      g.arc(w.x, w.y, r * 2 + Math.sin(t * 6) * 4, 0, TAU);
      g.stroke();
      g.globalAlpha = 1;
    }
  }
  const PC: Record<Power, string> = { magnet: "#ff4f5e", double: "#ffb01f", ghost: "#a78bff" };

  return {
    reset,
    update(dt) {
      t += dt;
      comboT -= dt;
      if (comboT < 0) combo = 0;
      for (const c of body) c.length = 0;
      for (const w of worms) {
        if (w.dead) continue;
        for (let i = 0; i < w.pts.length; i += 6) body[cellOf(w.pts[i], w.pts[i + 1])].push({ w, x: w.pts[i], y: w.pts[i + 1] });
      }
      for (const w of worms) {
        if (w.dead) continue;
        if (w.me && !h.auto) player(w);
        else brain(w, dt);
        w.safe -= dt;
        w.magnet -= dt;
        w.double -= dt;
        w.chew -= dt;
        w.blink -= dt;
        if (w.blink < 0) w.blink = rand(1.5, 4.5);
        const r = girth(w.mass), go = w.boost && w.mass > 16;
        const turn = 5.4 / (1 + r * 0.026);
        w.a += clamp(diff(w.want, w.a), -turn * dt, turn * dt);
        const v = go ? 335 : 182;
        w.x += Math.cos(w.a) * v * dt;
        w.y += Math.sin(w.a) * v * dt;
        if (go) {
          const cost = (2.2 + w.mass * 0.011) * dt;
          w.mass -= cost;
          w.spill += cost;
          if (w.spill > 1) {
            w.spill -= 1;
            sweet(w.pts[0], w.pts[1], 1);
          }
        }
        const p = w.pts, n = p.length;
        let lx = p[n - 2] ?? w.x, ly = p[n - 1] ?? w.y, d = Math.hypot(w.x - lx, w.y - ly);
        while (d >= STEP) {
          lx += ((w.x - lx) / d) * STEP;
          ly += ((w.y - ly) / d) * STEP;
          p.push(lx, ly);
          d -= STEP;
        }
        const extra = p.length - Math.floor(length(w.mass) / STEP) * 2;
        if (extra > 0) p.splice(0, Math.min(extra, 6) & ~1 || 2);
        if (Math.hypot(w.x, w.y) > R - r * 0.8) {
          if (w.safe > 0 || (w.me && h.auto)) {
            w.a = w.want = Math.atan2(-w.y, -w.x);
            w.x *= 0.99;
            w.y *= 0.99;
          } else {
            die(w, null);
            continue;
          }
        }
        /* eat */
        const reach = r + (w.magnet > 0 ? 230 : 30);
        around(food, w.x, w.y, reach, (f) => {
          if (!f.pull && !f.gone && t - f.born > 0.25 && Math.hypot(f.x - w.x, f.y - w.y) < reach) f.pull = w;
        });
        for (const q of [...powers]) if (Math.hypot(q.x - w.x, q.y - w.y) < r + 30) {
          powers.splice(powers.indexOf(q), 1);
          if (q.k === "magnet") w.magnet = 9;
          else if (q.k === "double") w.double = 10;
          else w.safe = 5;
          if (w.me && h.phase === "play") {
            h.toast(q.k === "magnet" ? "Magnet!" : q.k === "double" ? "Double food!" : "Ghost! Nothing can pop you");
            h.sound.coin(9);
          }
        }
      }
      for (let c = 0; c < food.length; c++) {
        const list = food[c];
        for (let i = list.length - 1; i >= 0; i--) {
          const f = list[i];
          if (!f.pull) continue;
          const w = f.pull;
          if (w.dead) {
            f.pull = null;
            continue;
          }
          const d = Math.hypot(w.x - f.x, w.y - f.y);
          if (d < 16 + girth(w.mass) * 0.4) {
            f.gone = true;
            list.splice(i, 1);
            count--;
            const v = f.v * (w.double > 0 ? 2 : 1);
            w.mass += v;
            w.chew = 0.12;
            if (w.me && h.phase === "play") {
              combo = comboT > 0 ? combo + 1 : 0;
              comboT = 0.5;
              h.sound.tone(420 * 2 ** (Math.min(combo, 20) / 16), 0.06, { type: "sine", vol: 0.1, to: 640 * 2 ** (Math.min(combo, 20) / 16) });
              if (v >= 3) bits.text(f.x, f.y - 20, `+${Math.round(v)}`, SWEETS[f.c], 22);
            }
          } else {
            const s = Math.min(1, ((520 + 200) * dt) / d);
            f.x += (w.x - f.x) * s;
            f.y += (w.y - f.y) * s;
          }
        }
      }
      /* heads against bodies */
      for (const w of worms) {
        // The demo worm is never popped, so previews do not end early.
        if (w.dead || w.safe > 0 || (w.me && h.auto)) continue;
        const r = girth(w.mass) * 0.78;
        const hx = w.x + Math.cos(w.a) * r * 0.4, hy = w.y + Math.sin(w.a) * r * 0.4;
        around(body, hx, hy, r + 45, (p) => {
          if (p.w === w || p.w.dead || p.w.safe > 0) return;
          if (Math.hypot(p.x - hx, p.y - hy) < r + girth(p.w.mass) * 0.86) {
            die(w, p.w);
            return true;
          }
        });
      }
      worms = worms.filter((w) => !w.dead || w.me);
      while (worms.filter((w) => !w.me).length < COUNT) worm(false, pick([12, 16, 24, 40, 70, 120]) * rand(0.8, 1.3) + Math.min(120, t * 0.4));
      for (let i = 0; i < 6 && count < 950; i++) scatter();
      if (powers.length < 7 && Math.random() < dt * 0.4) {
        const a = rand(0, TAU), q = Math.sqrt(Math.random()) * R * 0.9;
        powers.push({ x: Math.cos(a) * q, y: Math.sin(a) * q, k: pick(["magnet", "magnet", "double", "ghost"] as Power[]), t: 0 });
      }
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) {
        rank();
        if (top[0] === me && !me.dead) {
          if (kingT === 0 && h.phase === "play" && t > 3) {
            h.toast("You are the biggest worm!", true);
            h.sound.winner();
            h.coin(10);
          }
          kingT++;
        }
      }
      bits.update(dt);
      h.score(me.mass);
      h.stat(`${top.indexOf(me) + 1 || "-"} of ${top.length} · ${kills} popped`);
    },
    draw(dt) {
      const d = Math.min(dt || 0.016, 1 / 30);
      const focus = over && killer && !killer.dead ? killer : me;
      if (!posed) {
        const k = ease(over ? 2 : 14, d);
        cam.x += (focus.x - cam.x) * k;
        cam.y += (focus.y - cam.y) * k;
        cam.z += (zoom() * (me.boost && !over ? 0.93 : 1) - cam.z) * ease(2.5, d);
      }
      cv.begin(dt);
      const g = cv.g, W = cv.w, H = cv.h, z = cam.z;
      g.fillStyle = "#12143a";
      g.fillRect(-20, -20, W + 40, H + 40);
      g.save();
      g.translate(W / 2, H / 2);
      g.scale(z, z);
      g.translate(-cam.x, -cam.y);
      floor ??= g.createPattern(tile, "repeat");
      g.save();
      g.beginPath();
      g.arc(0, 0, R, 0, TAU);
      g.clip();
      g.scale(0.5, 0.5);
      g.fillStyle = floor!;
      const vw = W / z / 2 + 30, vh = H / z / 2 + 30;
      g.fillRect((cam.x - vw) * 2, (cam.y - vh) * 2, vw * 4, vh * 4);
      g.restore();
      // Wall: a glowing red band.
      if (Math.hypot(cam.x, cam.y) + Math.hypot(vw, vh) > R - 80) {
        for (const [w, c] of [[90, "rgba(255,70,110,.12)"], [46, "rgba(255,70,110,.22)"], [16, "#ff4670"], [5, "#ffd0da"]] as [number, string][]) {
          g.lineWidth = w;
          g.strokeStyle = c;
          g.beginPath();
          g.arc(0, 0, R + 4, 0, TAU);
          g.stroke();
        }
      }
      around(food, cam.x, cam.y, Math.max(vw, vh), (f) => {
        if (Math.abs(f.x - cam.x) > vw || Math.abs(f.y - cam.y) > vh) return;
        const s = (15 + Math.min(20, Math.sqrt(f.v) * 5.5)) * (1 + Math.sin(t * 4 + f.ph) * 0.12) * Math.min(1, (t - f.born) * 4 + 0.1);
        g.drawImage(glows[f.c], f.x - s, f.y - s + Math.sin(t * 2 + f.ph) * 2, s * 2, s * 2);
      });
      for (const p of powers) {
        const y = p.y + Math.sin(t * 3 + p.x) * 5;
        disc(g, p.x, y + 5, 25, "rgba(8,8,30,.4)");
        disc(g, p.x, y, 25, "#ffffff");
        disc(g, p.x, y, 21, PC[p.k]);
        g.strokeStyle = g.fillStyle = "#ffffff";
        g.lineWidth = 7;
        g.lineCap = "butt";
        if (p.k === "magnet") {
          g.beginPath();
          g.arc(p.x, y - 1, 8, 0, Math.PI);
          g.moveTo(p.x - 8, y - 1);
          g.lineTo(p.x - 8, y - 11);
          g.moveTo(p.x + 8, y - 1);
          g.lineTo(p.x + 8, y - 11);
          g.stroke();
        } else if (p.k === "double") label(g, "×2", p.x, y + 1, 22, "#ffffff", "");
        else {
          g.beginPath();
          g.arc(p.x, y - 2, 10, Math.PI, 0);
          g.lineTo(p.x + 10, y + 11);
          g.lineTo(p.x + 5, y + 7);
          g.lineTo(p.x, y + 11);
          g.lineTo(p.x - 5, y + 7);
          g.lineTo(p.x - 10, y + 11);
          g.fill();
          disc(g, p.x - 4, y - 2, 2.4, "#4b3a8a");
          disc(g, p.x + 4, y - 2, 2.4, "#4b3a8a");
        }
      }
      for (const w of [...worms].sort((a, b) => a.mass - b.mass)) if (!w.dead) drawWorm(g, w);
      for (const w of worms) if (!w.dead && !w.me && Math.abs(w.x - cam.x) < vw && Math.abs(w.y - cam.y) < vh) label(g, w.name, w.x, w.y - girth(w.mass) * 1.5 - 14, 17 / Math.max(0.7, z), "#ffffff");
      if (top[0] && !top[0].dead) {
        // Crown for the leader.
        const w = top[0], r = girth(w.mass) * 1.1;
        g.save();
        g.translate(w.x - Math.cos(w.a) * r * 0.25, w.y - Math.sin(w.a) * r * 0.25);
        g.rotate(w.a + Math.PI / 2);
        g.fillStyle = "#ffc21a";
        g.strokeStyle = "#8a5a00";
        g.lineWidth = r * 0.07;
        g.beginPath();
        for (const [a, b] of [[-0.55, 0.3], [-0.62, -0.32], [-0.28, -0.02], [0, -0.48], [0.28, -0.02], [0.62, -0.32], [0.55, 0.3]]) g.lineTo(a * r, b * r + r * 0.2);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }
      bits.draw(g);
      g.restore();

      if (h.phase === "ready" || h.clean) return;
      /* leaderboard and map */
      const small = W < 620, rows = small ? 3 : 5, bw = small ? 148 : 186, rowH = small ? 19 : 23, x0 = W - bw - 12, y0 = 66;
      rr(g, x0, y0, bw, rowH * (rows + 1.6) + 12, 14);
      g.fillStyle = "rgba(12,12,40,.55)";
      g.fill();
      const line = (w: Worm, i: number, y: number) => {
        const c = w.me ? "#7dffd8" : "#ffffff", s = small ? 13 : 16;
        label(g, `${i + 1}`, x0 + 20, y, s, i === 0 ? "#ffd23f" : c, "", "right");
        label(g, w.name, x0 + 28, y, s, c, "", "left");
        label(g, String(Math.floor(w.mass)), x0 + bw - 10, y, s, c, "", "right");
      };
      top.slice(0, rows).forEach((w, i) => line(w, i, y0 + 16 + i * rowH));
      const mine = top.indexOf(me);
      if (mine >= rows) line(me, mine, y0 + 20 + rows * rowH);
      else label(g, "Top worms", x0 + bw / 2, y0 + 20 + rows * rowH, small ? 11 : 13, "#a9b0ff", "");
      const mr = small ? 38 : 54, cx = small ? 52 : 70, cy = small ? 112 : H - 72;
      disc(g, cx, cy, mr + 3, "rgba(255,255,255,.25)");
      disc(g, cx, cy, mr, "rgba(12,12,40,.7)");
      for (const w of top) if (!w.me) disc(g, cx + (w.x / R) * mr, cy + (w.y / R) * mr, 1.5 + Math.min(3, w.mass / 200), w === top[0] ? "#ffd23f" : "rgba(255,255,255,.5)");
      disc(g, cx + (me.x / R) * mr, cy + (me.y / R) * mr, 4.5, "#7dffd8");
      if (h.phase === "play" && !h.auto) {
        pad.draw(cv, h.input);
        if (t < 6) label(g, h.input.touch ? "Drag to steer, second finger to boost" : "Follow the mouse, hold click to boost", W / 2, H * 0.8, Math.min(24, W * 0.047));
      }
      const buff = me.magnet > 0 ? me.magnet / 9 : me.double > 0 ? me.double / 10 : 0;
      if (buff > 0 && !over) meter(cv, W / 2 - 60, 66, 120, 12, buff, me.magnet > 0 ? PC.magnet : PC.double);
      if (me.safe > 0 && me.safe < 4.9 && t > 3 && !over) meter(cv, W / 2 - 60, 84, 120, 12, me.safe / 5, PC.ghost);
    },
    revive() {
      const m = Math.max(20, me.mass * 0.7);
      worms = worms.filter((w) => !w.me);
      me = worm(true, m);
      me.safe = 4;
      over = false;
      killer = null;
      pad.reset();
    },
    poster() {
      reset();
      worms = [];
      const lay = (mine: boolean, mass: number, skin: string[], f: (u: number) => [number, number], name = "") => {
        const w = worm(mine, mass, 0, 0);
        w.skin = skin;
        w.name = name;
        w.safe = 0;
        w.pts = [];
        let [lx, ly] = f(0);
        for (let i = 0; i <= 3000; i++) {
          const [a, b] = f(i / 3000);
          if (i && Math.hypot(a - lx, b - ly) < STEP) continue;
          w.pts.push(a, b);
          [lx, ly] = [a, b];
        }
        const [x, y] = f(1), [px, py] = f(0.985);
        w.x = x;
        w.y = y;
        w.a = w.want = Math.atan2(y - py, x - px);
        w.born = -9;
        w.blink = 2;
        return w;
      };
      t = 50;
      cam = { x: 0, y: 0, z: 1 };
      lay(false, 900, ["#ff9f1c", "#ff9f1c", "#fff0c4"], (u) => [lerp(420, 150, u) + Math.sin(u * 5) * 40, lerp(-520, -95, u)]);
      lay(false, 700, ["#ff5f9e", "#c94bff"], (u) => [lerp(560, 235, u), 170 + Math.sin(u * 6 + 1) * 55]);
      me = lay(true, 1500, SKINS[h.skin] ?? SKINS.mint, (u) => {
        const a = 2.3 + u * 4.6, r = 205 - u * 45;
        return [Math.cos(a) * r - 95, Math.sin(a) * r * 0.86 + 12];
      });
      food.forEach((c) => (c.length = 0));
      for (let i = 0; i < 46; i++) sweet(rand(-420, 420), rand(-260, 260), pick([1, 2, 5, 9]));
      food.flat().forEach((f) => (f.born = -5));
      top = [me];
      powers = [];
      cam.z = Math.min(h.w / 760, h.h / 470);
      const ph = h.phase;
      h.phase = "ready";
      posed = true;
      this.draw(0);
      posed = false;
      h.phase = ph;
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
