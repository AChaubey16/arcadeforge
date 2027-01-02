import { Bits, Canvas2, disc, label, rr, shade } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 112, root: 43, mood: "major", chords: [0, 3, 4, 0], lead: [0, -1, 2, -1, 4, 2, -1, 0, 3, -1, 5, 4, 2, -1, -1, -1] };

const SKINS: Record<string, [string, string]> = { lime: ["#58c93a", "#3ea52a"], coral: ["#ff7a5c", "#ffd9a0"], ocean: ["#3f8bff", "#8fd6ff"], candy: ["#ff6ab8", "#ffffff"] };
/** Two lawn colours, hedge, page top, page bottom. */
const YARDS: [string, string, string, string, string][] = [["#b4e06a", "#a6d65c", "#3f8f3a", "#8fd6ff", "#d8f6c0"], ["#ffe0a0", "#fbd48c", "#b06a3a", "#ffb27a", "#fff0c8"], ["#bfe6f5", "#aedcf0", "#3f6fb0", "#6a8fe8", "#e0f4ff"], ["#e2c8ff", "#d6b6fb", "#6a3fb0", "#8a5ae0", "#ffd8f4"]];
type P = [number, number];
type Kind = "apple" | "pear" | "berry" | "gold";

function drawFruit(g: CanvasRenderingContext2D, k: Kind, x: number, y: number, s: number, t: number) {
  g.save();
  g.translate(x, y);
  g.fillStyle = "rgba(20,40,10,.22)";
  g.beginPath();
  g.ellipse(0, s * 0.44, s * 0.34, s * 0.11, 0, 0, TAU);
  g.fill();
  g.translate(0, -Math.abs(Math.sin(t * 3)) * s * 0.07);
  const c = k === "apple" ? "#f0323e" : k === "pear" ? "#b8d832" : k === "berry" ? "#7a4fe0" : "#ffc21a", q = g.createRadialGradient(-s * 0.13, -s * 0.16, s * 0.04, 0, 0, s * 0.5);
  q.addColorStop(0, shade(c, 0.5));
  q.addColorStop(0.45, c);
  q.addColorStop(1, shade(c, -0.3));
  g.fillStyle = q;
  g.beginPath();
  if (k === "pear") {
    g.arc(0, s * 0.1, s * 0.31, 0, TAU);
    g.arc(0, -s * 0.16, s * 0.2, 0, TAU);
  } else if (k === "berry") for (const [a, b] of [[-0.17, -0.06], [0.17, -0.06], [0, 0.18], [0, -0.14]]) {
    g.moveTo(a * s + s * 0.19, b * s);
    g.arc(a * s, b * s, s * 0.19, 0, TAU);
  } else {
    g.arc(-s * 0.13, 0, s * 0.27, 0, TAU);
    g.arc(s * 0.13, 0, s * 0.27, 0, TAU);
    g.ellipse(0, s * 0.1, s * 0.3, s * 0.27, 0, 0, TAU);
  }
  g.fill();
  g.strokeStyle = "#6a4020";
  g.lineWidth = s * 0.07;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(0, -s * 0.24);
  g.quadraticCurveTo(s * 0.02, -s * 0.36, s * 0.08, -s * 0.42);
  g.stroke();
  g.fillStyle = "#3fa83a";
  g.beginPath();
  g.ellipse(s * 0.19, -s * 0.34, s * 0.14, s * 0.07, -0.4, 0, TAU);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.75)";
  g.beginPath();
  g.ellipse(-s * 0.17, -s * 0.12, s * 0.06, s * 0.1, 0.5, 0, TAU);
  g.fill();
  if (k === "gold") {
    g.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 8) * 0.4})`;
    g.lineWidth = s * 0.05;
    for (let i = 0; i < 4; i++) {
      const a = i * (TAU / 4) + t;
      g.beginPath();
      g.moveTo(Math.cos(a) * s * 0.46, Math.sin(a) * s * 0.46);
      g.lineTo(Math.cos(a) * s * 0.58, Math.sin(a) * s * 0.58);
      g.stroke();
    }
  }
  g.restore();
}

export function create(h: Host): Game {
  const c = new Canvas2(h), g = c.g, bits = new Bits();
  let W = 19, H = 12, cell = 30, ox = 0, oy = 0, body: P[] = [], prev: P = [0, 0], dir: P = [1, 0], queue: P[] = [], grow = 0, f = 0, t = 0, eaten = 0, score = 0, food: { x: number; y: number; k: Kind; born: number }[] = [], rocks: P[] = [], yard = 0, dead = 0, mouth = 0, gulp: number[] = [], goldT = 0, started = false, blink = 2, tongue = 0, combo = 0, last = 0, lawn: HTMLCanvasElement | null = null, moved = 0;
  const same = (a: P, b: P) => a[0] === b[0] && a[1] === b[1], inb = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const blocked = (x: number, y: number, skip = 0) => !inb(x, y) || rocks.some((r) => r[0] === x && r[1] === y) || body.some((b, i) => i < body.length - skip && b[0] === x && b[1] === y);
  const step = () => lerp(0.155, 0.083, clamp(eaten / 70, 0, 1));
  function size() {
    const tall = c.h > c.w, top = h.clean ? 18 : 60, side = 14, bottom = 18;
    cell = Math.floor(Math.min((c.w - side * 2) / W, (c.h - top - bottom) / H) * 2) / 2;
    ox = (c.w - cell * W) / 2;
    oy = top + (c.h - top - bottom - cell * H) / 2;
    if (tall) oy = Math.min(oy, 110);
    paintLawn();
  }
  function paintLawn() {
    const [a, b, hedge] = YARDS[yard], m = 2, q = (lawn = document.createElement("canvas")), pad = cell * 0.55;
    q.width = (cell * W + pad * 2) * m;
    q.height = (cell * H + pad * 2) * m;
    const k = q.getContext("2d")!;
    k.scale(m, m);
    // A hedge all around, then the checkered lawn.
    k.fillStyle = shade(hedge, -0.25);
    rr(k, 0, cell * 0.12, cell * W + pad * 2, cell * H + pad * 2 - cell * 0.12, cell * 0.6);
    k.fill();
    for (let i = 0; i < (W + H) * 4; i++) {
      const L = (W + H) * 2, d = (i / ((W + H) * 4)) * L, x = d < W ? d : d < W + H ? W : d < W * 2 + H ? W * 2 + H - d : 0, y = d < W ? 0 : d < W + H ? d - W : d < W * 2 + H ? H : L - d;
      disc(k, pad + x * cell + (x === 0 ? -pad * 0.45 : x === W ? pad * 0.45 : 0), pad + y * cell + (y === 0 ? -pad * 0.45 : y === H ? pad * 0.45 : 0), cell * (0.3 + ((i * 7) % 5) * 0.018), i % 3 ? hedge : shade(hedge, 0.14));
    }
    k.save();
    rr(k, pad, pad, cell * W, cell * H, cell * 0.25);
    k.clip();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      k.fillStyle = (x + y) % 2 ? a : b;
      k.fillRect(pad + x * cell, pad + y * cell, cell + 0.5, cell + 0.5);
      const r = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1;
      if (r < 0.1) {
        k.strokeStyle = shade(b, -0.14);
        k.lineWidth = cell * 0.05;
        k.lineCap = "round";
        for (const o of [-0.1, 0, 0.1]) {
          k.beginPath();
          k.moveTo(pad + (x + 0.5 + o) * cell, pad + (y + 0.68) * cell);
          k.lineTo(pad + (x + 0.5 + o * 1.9) * cell, pad + (y + 0.46) * cell);
          k.stroke();
        }
      }
    }
    const s = k.createLinearGradient(0, pad, 0, pad + cell);
    s.addColorStop(0, "rgba(20,40,0,.26)");
    s.addColorStop(1, "rgba(20,40,0,0)");
    k.fillStyle = s;
    k.fillRect(pad, pad, cell * W, cell);
    k.restore();
  }
  function free(): P | null {
    const list: P[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!blocked(x, y) && !food.some((q) => q.x === x && q.y === y)) list.push([x, y]);
    return list.length ? pick(list) : null;
  }
  function serve(k: Kind) {
    const p = free();
    if (p) food.push({ x: p[0], y: p[1], k, born: t });
  }
  function place(len: number) {
    const y = Math.floor(H / 2);
    body = [[4, y], [3, y], [2, y]];
    prev = [1, y];
    grow = len - 3;
    dir = [1, 0];
    queue = [];
    f = 0;
    rocks = rocks.filter((r) => r[1] !== y);
  }
  function turn(x: number, y: number) {
    const l = queue[queue.length - 1] ?? dir;
    if (queue.length < 2 && l[0] !== -x && l[1] !== -y) queue.push([x, y]);
    started = true;
  }
  /** Shortest way to the fruit, but never into a pocket smaller than the snake. */
  function bot() {
    const [hx, hy] = body[0], dist = new Int16Array(W * H).fill(-1), D: P[] = [[1, 0], [-1, 0], [0, 1], [0, -1]], goal = food[food.length - 1];
    if (goal) {
      const q: P[] = [[goal.x, goal.y]];
      dist[goal.y * W + goal.x] = 0;
      for (let i = 0; i < q.length; i++) for (const [a, b] of D) {
        const x = q[i][0] + a, y = q[i][1] + b;
        if (inb(x, y) && dist[y * W + x] < 0 && !blocked(x, y, 1)) {
          dist[y * W + x] = dist[q[i][1] * W + q[i][0]] + 1;
          q.push([x, y]);
        }
      }
    }
    const room = (x: number, y: number) => {
      const seen = new Uint8Array(W * H), q: P[] = [[x, y]];
      seen[y * W + x] = 1;
      let tail = false;
      const e = body[body.length - 1];
      for (let i = 0; i < q.length; i++) for (const [a, b] of D) {
        const u = q[i][0] + a, w = q[i][1] + b;
        if (u === e[0] && w === e[1]) tail = true;
        if (inb(u, w) && !seen[w * W + u] && !blocked(u, w, 1)) {
          seen[w * W + u] = 1;
          q.push([u, w]);
        }
      }
      return q.length + (tail ? 400 : 0);
    };
    const moves = D.filter(([a, b]) => !(a === -dir[0] && b === -dir[1]) && !blocked(hx + a, hy + b, 1)).map((d) => {
      const x = hx + d[0], y = hy + d[1], r = room(x, y), e = dist[y * W + x];
      return { d, v: (r < body.length ? r - 2000 : 0) + (r >= 400 ? 300 : 0) - (e < 0 ? 200 : e) };
    }).sort((a, b) => b.v - a.v);
    if (moves[0]) queue = [moves[0].d];
  }
  function advance() {
    if (h.auto) bot();
    const n = queue.shift();
    if (n) dir = n;
    const x = body[0][0] + dir[0], y = body[0][1] + dir[1];
    if (blocked(x, y, grow > 0 ? 0 : 1)) {
      dead = 0.001;
      c.shake = 9;
      h.sound.thud(1);
      bits.burst(ox + (body[0][0] + 0.5 + dir[0] * 0.5) * cell, oy + (body[0][1] + 0.5 + dir[1] * 0.5) * cell, ["#ffffff", "#ffe14a"], 14, 170, 5, { kind: "chip" });
      return;
    }
    moved++;
    prev = body[body.length - 1];
    body.unshift([x, y]);
    if (grow > 0) {
      grow--;
      prev = body[body.length - 1];
    } else body.pop();
    gulp = gulp.map((v) => v + 1).filter((v) => v < body.length);
    const i = food.findIndex((q) => q.x === x && q.y === y);
    if (i < 0) return;
    const q = food[i], gold = q.k === "gold", px = ox + (x + 0.5) * cell, py = oy + (y + 0.5) * cell;
    food.splice(i, 1);
    combo = t - last < 3.2 ? Math.min(5, combo + 1) : 1;
    last = t;
    const add = gold ? 10 : combo;
    score += add;
    h.score(score);
    grow += gold ? 1 : 2;
    gulp.push(0);
    h.coin(gold ? 5 : 1);
    bits.text(px, py - cell * 0.6, `+${add}`, gold ? "#ffe14a" : "#ffffff", Math.max(20, cell * 0.8));
    bits.burst(px, py, gold ? ["#ffc21a", "#ffffff"] : q.k === "apple" ? ["#f0323e", "#ffffff"] : q.k === "pear" ? ["#b8d832", "#ffffff"] : ["#7a4fe0", "#ffffff"], 12, 150, cell * 0.13);
    if (gold) {
      goldT = 0;
      h.sound.winner();
      return;
    }
    h.sound.pop(combo * 2);
    eaten++;
    serve(pick(["apple", "apple", "pear", "berry"]));
    if (eaten % 6 === 0) {
      serve("gold");
      goldT = 7;
    }
    if (eaten % 15 === 0) {
      // A new garden, and two more rocks to go around.
      yard = (yard + 1) % YARDS.length;
      paintLawn();
      for (let k = 0; k < 2; k++) {
        const p = free();
        if (p && Math.abs(p[0] - x) + Math.abs(p[1] - y) > 5 && p[0] > 0 && p[1] > 0 && p[0] < W - 1 && p[1] < H - 1) rocks.push(p);
      }
      if (!h.auto) h.toast("New garden!");
    }
  }
  /** Snake spine as smooth points, tail first. */
  function spine(): [number, number, number][] {
    const pts: P[] = body.map((b) => [b[0] + 0.5, b[1] + 0.5]), k = dead ? 1 : f, out: [number, number, number][] = [];
    // The head slides in from the cell before it, the tail slides out of the cell behind it.
    const e: P = [prev[0] + 0.5, prev[1] + 0.5], all: P[] = [...pts, e];
    const L = all.length, at = (d: number): P => {
      const i = clamp(Math.floor(d), 0, L - 1), u = d - i, a = all[i], b = all[Math.min(L - 1, i + 1)];
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
    };
    const from = 1 - k, to = Math.max(from + 0.2, L - 1 - k + (same(prev, body[body.length - 1]) ? k : 0));
    for (let d = to; d >= from; d -= 0.16) {
      // Averaging two nearby points rounds every corner.
      const a = at(Math.max(from, d - 0.3)), b = at(Math.min(to, d + 0.3));
      out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d - from]);
    }
    const q = at(from);
    out.push([q[0], q[1], 0]);
    return out;
  }
  return {
    reset() {
      const tall = c.h > c.w * 1.05;
      W = tall ? 13 : 20;
      H = tall ? 18 : 12;
      if (!tall && c.h < 420) [W, H] = [18, 10];
      score = eaten = dead = mouth = combo = last = goldT = tongue = moved = 0;
      yard = 0;
      started = h.auto;
      food = [];
      rocks = [];
      gulp = [];
      bits.list = [];
      place(4);
      size();
      serve("apple");
      food[0].x = Math.floor(W * 0.65);
      food[0].y = Math.floor(H / 2);
      h.score(0);
    },
    revive() {
      const n = Math.min(body.length + grow, Math.max(6, Math.floor((body.length + grow) * 0.6)));
      dead = 0;
      place(n);
      food = food.filter((q) => q.y !== Math.floor(H / 2) || q.x > 5);
      if (!food.some((q) => q.k !== "gold")) serve("apple");
      started = false;
    },
    update(dt) {
      const i = h.input;
      t += dt;
      bits.update(dt);
      blink -= dt;
      if (blink < -0.12) blink = rand(1.5, 4);
      tongue = Math.max(0, tongue - dt);
      if (tongue <= 0 && Math.random() < dt * 0.5) tongue = 0.5;
      if (dead) {
        dead += dt;
        if (dead > 0.9) h.over(`${eaten} snacks, length ${body.length + grow}`);
        return;
      }
      if (i.hit("ArrowLeft", "KeyA") || i.swipe === "left") turn(-1, 0);
      if (i.hit("ArrowRight", "KeyD") || i.swipe === "right") turn(1, 0);
      if (i.hit("ArrowUp", "KeyW") || i.swipe === "up") turn(0, -1);
      if (i.hit("ArrowDown", "KeyS") || i.swipe === "down") turn(0, 1);
      if (i.hit("Space")) started = true;
      h.stat(`Length ${body.length + grow}`);
      if (!started) return;
      if (goldT > 0) {
        goldT -= dt;
        if (goldT <= 0) food = food.filter((q) => q.k !== "gold");
      }
      f += dt / step();
      while (f >= 1 && !dead) {
        f -= 1;
        advance();
      }
      const near = food.some((q) => Math.abs(q.x - body[0][0]) + Math.abs(q.y - body[0][1]) <= 2);
      mouth += ((near ? 1 : 0) - mouth) * ease(14, dt);
    },
    draw(dt) {
      c.begin(dt);
      const Y = YARDS[yard];
      c.sky([[0, Y[3]], [1, Y[4]]]);
      const pad = cell * 0.55;
      if (lawn) g.drawImage(lawn, ox - pad, oy - pad, cell * W + pad * 2, cell * H + pad * 2);
      const X = (x: number) => ox + x * cell, YY = (y: number) => oy + y * cell;
      for (const [x, y] of rocks) {
        const a = X(x + 0.5), b = YY(y + 0.5);
        g.fillStyle = "rgba(20,40,10,.25)";
        g.beginPath();
        g.ellipse(a, b + cell * 0.34, cell * 0.44, cell * 0.14, 0, 0, TAU);
        g.fill();
        disc(g, a, b, cell * 0.43, "#767f92");
        disc(g, a - cell * 0.05, b - cell * 0.07, cell * 0.36, "#98a2b6");
        disc(g, a - cell * 0.13, b - cell * 0.16, cell * 0.15, "#c0c9da");
      }
      for (const q of food) {
        const s = cell * clamp((t - q.born) * 5, 0, 1) * (q.k === "gold" ? 1.12 : 1);
        if (q.k === "gold" && goldT < 2 && Math.sin(t * 22) < -0.2) continue;
        drawFruit(g, q.k, X(q.x + 0.5), YY(q.y + 0.5), s, t + q.x);
        if (q.k === "gold") {
          g.strokeStyle = "#ffffff";
          g.lineWidth = 3;
          g.beginPath();
          g.arc(X(q.x + 0.5), YY(q.y + 0.5), cell * 0.66, -Math.PI / 2, -Math.PI / 2 + (TAU * goldT) / 7);
          g.stroke();
        }
      }
      // Snake: shadow, body with bands, then the head.
      const [a, b] = SKINS[h.skin] ?? SKINS.lime, sp = spine(), total = sp[0][2] || 1;
      const wide = (d: number) => {
        let r = 0.4 * clamp(0.42 + (total - d) * 0.3, 0.3, 1);
        for (const q of gulp) r += 0.12 * Math.exp(-((d - q - f) ** 2) * 1.6);
        return r * cell;
      };
      for (const [x, y, d] of sp) disc(g, X(x), YY(y) + cell * 0.13, wide(d) * 1.02, "rgba(20,40,10,.16)");
      for (const [x, y, d] of sp) disc(g, X(x), YY(y), wide(d) + Math.max(1.5, cell * 0.05), shade(a, -0.42));
      for (const [x, y, d] of sp) disc(g, X(x), YY(y), wide(d), (((d + moved + f) % 2) + 2) % 2 < 0.7 && d > 0.7 ? b : a);
      // One soft shine along the back.
      g.strokeStyle = "rgba(255,255,255,.26)";
      g.lineWidth = cell * 0.2;
      g.lineCap = g.lineJoin = "round";
      g.beginPath();
      sp.forEach(([x, y, d]) => d < total - 0.9 && g.lineTo(X(x) - cell * 0.07, YY(y) - cell * 0.12));
      g.stroke();
      const hd = sp[sp.length - 1], nk = sp[Math.max(0, sp.length - 4)], an = Math.atan2(hd[1] - nk[1], hd[0] - nk[0]), s = cell;
      g.save();
      g.translate(X(hd[0]), YY(hd[1]));
      g.rotate(an);
      if (tongue > 0 && mouth < 0.3) {
        g.strokeStyle = "#ff3d5e";
        g.lineWidth = s * 0.07;
        g.lineCap = "round";
        const l = s * (0.5 + 0.35 * Math.sin((tongue / 0.5) * Math.PI));
        g.beginPath();
        g.moveTo(s * 0.35, 0);
        g.lineTo(l, 0);
        g.lineTo(l + s * 0.12, -s * 0.09);
        g.moveTo(l, 0);
        g.lineTo(l + s * 0.12, s * 0.09);
        g.stroke();
      }
      g.fillStyle = shade(a, -0.42);
      g.beginPath();
      g.ellipse(s * 0.06, 0, s * 0.56, s * 0.5, 0, 0, TAU);
      g.fill();
      g.fillStyle = a;
      g.beginPath();
      g.ellipse(s * 0.06, 0, s * 0.5, s * 0.44, 0, 0, TAU);
      g.fill();
      if (mouth > 0.05) {
        g.fillStyle = "#7a1430";
        g.beginPath();
        g.moveTo(s * 0.12, 0);
        g.arc(s * 0.06, 0, s * 0.52, -0.62 * mouth, 0.62 * mouth);
        g.fill();
      } else {
        g.strokeStyle = shade(a, -0.5);
        g.lineWidth = s * 0.05;
        g.beginPath();
        g.arc(s * 0.16, 0, s * 0.3, -0.7, 0.7);
        g.stroke();
      }
      const look = food[0] ? Math.atan2(food[0].y + 0.5 - hd[1], food[0].x + 0.5 - hd[0]) - an : 0;
      for (const o of [-1, 1]) {
        disc(g, s * 0.04, o * s * 0.27, s * 0.19, shade(a, -0.42));
        disc(g, s * 0.04, o * s * 0.27, s * 0.16, "#ffffff");
        if (dead) {
          g.strokeStyle = "#1c1630";
          g.lineWidth = s * 0.05;
          g.beginPath();
          g.moveTo(-s * 0.04, o * s * 0.27 - s * 0.08);
          g.lineTo(s * 0.12, o * s * 0.27 + s * 0.08);
          g.moveTo(s * 0.12, o * s * 0.27 - s * 0.08);
          g.lineTo(-s * 0.04, o * s * 0.27 + s * 0.08);
          g.stroke();
        } else if (blink < 0) disc(g, s * 0.04, o * s * 0.27, s * 0.165, shade(a, -0.15));
        else {
          disc(g, s * 0.04 + Math.cos(look) * s * 0.06, o * s * 0.27 + Math.sin(look) * s * 0.06, s * 0.09, "#1c1630");
          disc(g, s * 0.01 + Math.cos(look) * s * 0.06, o * s * 0.27 + Math.sin(look) * s * 0.06 - s * 0.03, s * 0.03, "#ffffff");
        }
      }
      g.restore();
      bits.draw(g);
      if (h.clean || h.phase === "ready") return;
      if (!started) label(g, h.input.touch ? "Swipe to turn" : "Arrow keys to turn", c.w / 2, oy + cell * H * 0.24, Math.min(30, c.w / 15), "#ffffff");
      else if (combo > 1 && t - last < 1.2) label(g, `Quick snack x${combo}`, c.w / 2, oy - 2, Math.min(22, cell * 0.8), "#ffe14a");
    },
    poster() {
      W = 9;
      H = 9;
      body = [[6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [2, 5], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6], [6, 7], [5, 7]];
      prev = [5, 7];
      dir = [1, 0];
      f = 0.999;
      rocks = [];
      gulp = [4];
      moved = 0;
      food = [{ x: 7, y: 3, k: "apple", born: -9 }, { x: 2, y: 2, k: "gold", born: -9 }, { x: 5, y: 2, k: "berry", born: -9 }];
      goldT = 7;
      mouth = 1;
      blink = 2;
      cell = Math.max(c.w, c.h) / 6.6;
      ox = c.w / 2 - cell * 4.7;
      oy = c.h / 2 - cell * 4.6;
      paintLawn();
      bits.list = [];
      this.draw(0);
    },
    resize(w, hh, d) {
      c.resize(w, hh, d);
      if (body.length) size();
    },
    destroy: () => c.destroy(),
  };
}
