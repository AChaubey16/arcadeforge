import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { INK } from "../kit/hud";
import { TAU, clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 92, root: 43, mood: "major", chords: [0, 3, 4, 0], lead: [0, -1, 2, 4, -1, 2, -1, 0, 3, -1, 2, -1, 1, -1, 0, -1], beat: "soft" };

const LOOK: Record<string, { land: Theme; a: string; b: string; s1: string; s2: string; petal: string }> = {
  meadow: { land: PLACES.meadow, a: "#8fd84f", b: "#7fca42", s1: "#e9c892", s2: "#dfbb80", petal: "#ff5f8a" },
  beach: { land: PLACES.beach, a: "#ffe08a", b: "#fbd571", s1: "#8fdcf0", s2: "#7fd0e6", petal: "#ff7a3d" },
  snow: { land: PLACES.snow, a: "#eef6ff", b: "#dfecfb", s1: "#a9c0de", s2: "#9db5d5", petal: "#ff3b5c" },
  night: { land: PLACES.night, a: "#3f9a7d", b: "#378c71", s1: "#5b4f8a", s2: "#53477f", petal: "#ffd23f" },
};
const NUM = ["", "#1f74d8", "#1f8f4a", "#e0353f", "#6a3fc0", "#b0461c", "#0f8f93", "#2b2350", "#7a7a8a"];
export interface Field { w: number; h: number; mole: Uint8Array; n: Uint8Array }
export const around = (w: number, h: number, i: number) => {
  const x = i % w, y = Math.floor(i / w), o: number[] = [];
  for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) o.push((y + b) * w + x + a);
  return o;
};
export function dig(f: Field, seen: Uint8Array, i: number) {
  const q = [i], out: number[] = [];
  while (q.length) {
    const k = q.pop()!;
    if (seen[k] === 1) continue;
    seen[k] = 1;
    out.push(k);
    if (!f.n[k] && !f.mole[k]) q.push(...around(f.w, f.h, k).filter((a) => seen[a] !== 1));
  }
  return out;
}
/** What can be worked out from the open squares, with no guessing. */
export function reason(f: Field, seen: Uint8Array): { safe: number[]; moles: number[] } {
  const safe = new Set<number>(), moles = new Set<number>(), sets: { c: number[]; n: number }[] = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] !== 1 || !f.n[i]) continue;
    const a = around(f.w, f.h, i), c = a.filter((k) => seen[k] === 0), n = f.n[i] - a.filter((k) => seen[k] === 2).length;
    if (!c.length) continue;
    if (n === 0) c.forEach((k) => safe.add(k));
    else if (n === c.length) c.forEach((k) => moles.add(k));
    else sets.push({ c, n });
  }
  if (!safe.size && !moles.size) for (const a of sets) for (const b of sets) {
    if (a === b || a.c.length >= b.c.length || !a.c.every((k) => b.c.includes(k))) continue;
    const d = b.c.filter((k) => !a.c.includes(k)), n = b.n - a.n;
    if (n === 0) d.forEach((k) => safe.add(k));
    else if (n === d.length) d.forEach((k) => moles.add(k));
  }
  return { safe: [...safe], moles: [...moles] };
}
export function grow(w: number, h: number, count: number, start: number, seed: number): Field {
  const r = seeded(seed), keep = new Set([start, ...around(w, h, start)]);
  let last!: Field;
  for (let t = 0; t < 400; t++) {
    const mole = new Uint8Array(w * h), n = new Uint8Array(w * h);
    for (let k = 0; k < count; ) {
      const i = Math.floor(r() * w * h);
      if (mole[i] || keep.has(i)) continue;
      mole[i] = 1;
      k++;
    }
    for (let i = 0; i < n.length; i++) n[i] = around(w, h, i).filter((k) => mole[k]).length;
    last = { w, h, mole, n };
    const seen = new Uint8Array(w * h);
    dig(last, seen, start);
    for (let go = true; go; ) {
      const { safe, moles } = reason(last, seen);
      go = safe.length + moles.length > 0;
      moles.forEach((i) => (seen[i] = 2));
      safe.forEach((i) => dig(last, seen, i));
    }
    if (!seen.includes(0)) return last;
  }
  return last;
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.meadow, 31);
  let W = 9, H = 9, M = 10, f: Field | null = null, seen = new Uint8Array(81), lift: number[] = [], t = 0, secs = 0, plant = false, over = 0, endT = 0, u = 40, bx = 0, by = 0, press = -1, pressT = 0, swipe = false, hit: { id: string; x: number; y: number; w: number; h: number }[] = [], boom: { i: number; t: number }[] = [], spawn: number[] = [], pace = 0, hints = 2, last = -1, used = 0, turned = false;
  const size = () => {
    const l = h.level, small = 7 + Math.floor((l - 1) / 4), big = small + 2 + Math.floor((l - 1) / 5);
    turned = cv.h > cv.w;
    const s = Math.min(11, small), b = Math.min(18, big);
    return turned ? [s, b] : [b, s];
  };
  const layout = () => {
    u = Math.floor(Math.min((cv.w - 24) / W, (cv.h - 64 - 66) / H, 62));
    bx = Math.round((cv.w - u * W) / 2);
    by = Math.round(62 + (cv.h - 62 - 62 - u * H) / 2);
  };
  const xy = (i: number): [number, number] => [bx + ((i % W) + 0.5) * u, by + (Math.floor(i / W) + 0.5) * u];
  function open(i: number) {
    if (seen[i]) return;
    f ??= grow(W, H, M, i, h.level * 131 + Math.floor(h.auto ? 1 : Math.random() * 1e6));
    if (f.mole[i]) {
      seen[i] = 1;
      over = -1;
      cv.shake = 14;
      h.sound.boom();
      const [x, y] = xy(i);
      bits.burst(x, y, ["#8a5a34", "#6d4528", "#c98a4e"], 26, 360, 8, { up: 160 });
      // The rest of the family pops up one by one, nearest first.
      const d = (k: number) => Math.hypot((k % W) - (i % W), Math.floor(k / W) - Math.floor(i / W));
      boom = [...f.mole].map((m, k) => (m ? k : -1)).filter((k) => k >= 0).sort((a, b) => d(a) - d(b)).map((k, q) => ({ i: k, t: -q * 0.07 }));
      h.over("You woke the moles!");
      return;
    }
    const o = dig(f, seen, i), cx = i % W, cy = Math.floor(i / W);
    o.forEach((k) => (lift[k] = 1 + Math.hypot((k % W) - cx, Math.floor(k / W) - cy) * 0.14));
    last = i;
    if (o.length > 3) h.sound.whoosh();
    h.sound.pop(Math.min(12, o.length));
    if (seen.every((s, k) => s === 1 || f!.mole[k])) {
      over = 1;
      spawn = [...f.mole].map((m, k) => (m ? k : -1)).filter((k) => k >= 0);
      spawn.forEach((k) => (seen[k] = 2));
      h.sound.winner();
    }
  }
  function mark(i: number) {
    if (seen[i] === 1) return;
    seen[i] = seen[i] === 2 ? 0 : 2;
    lift[i] = seen[i] === 2 ? 1 : 0;
    h.sound.tone(seen[i] ? 620 : 380, 0.07, { type: "sine", vol: 0.3, to: seen[i] ? 900 : 260 });
  }
  /** Tap a finished number to open everything else around it. */
  function chord(i: number) {
    if (!f || !f.n[i]) return;
    const a = around(W, H, i);
    if (a.filter((k) => seen[k] === 2).length !== f.n[i]) {
      a.forEach((k) => seen[k] === 0 && (lift[k] = 0.3));
      return;
    }
    for (const k of a) if (seen[k] === 0 && !over) open(k);
  }
  function flower(g: Ctx, x: number, y: number, s: number, c: string, k = 1) {
    const sway = Math.sin(t * 2 + x) * 0.08;
    g.save();
    g.translate(x, y + s * 0.34);
    g.rotate(sway);
    g.scale(k, k);
    g.strokeStyle = "#2f8f3f";
    g.lineWidth = s * 0.08;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -s * 0.38);
    g.stroke();
    g.fillStyle = "#3fae4f";
    g.beginPath();
    g.ellipse(s * 0.13, -s * 0.12, s * 0.14, s * 0.06, -0.5, 0, TAU);
    g.fill();
    for (let i = 0; i < 6; i++) disc(g, Math.cos(i * 1.047) * s * 0.17, -s * 0.46 + Math.sin(i * 1.047) * s * 0.17, s * 0.115, i % 2 ? c : shade(c.startsWith("#") ? c : "#ff5f8a", 0.18));
    disc(g, 0, -s * 0.46, s * 0.11, "#ffe06a");
    g.restore();
  }
  function mole(g: Ctx, x: number, y: number, s: number, k: number) {
    g.save();
    g.beginPath();
    g.rect(x - s * 0.5, y - s * 0.7, s, s * 1.06);
    g.clip();
    const yy = y + s * (0.95 - k * 0.75);
    g.fillStyle = "#4a3226";
    g.beginPath();
    g.ellipse(x, y + s * 0.3, s * 0.4, s * 0.13, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(x, yy, s * 0.29, s * 0.42, 0, 0, TAU);
    g.fillStyle = "#7a5a4a";
    g.fill();
    g.beginPath();
    g.ellipse(x, yy + s * 0.06, s * 0.19, s * 0.22, 0, 0, TAU);
    g.fillStyle = "#a98670";
    g.fill();
    for (const q of [-1, 1]) {
      disc(g, x + q * s * 0.11, yy - s * 0.17, s * 0.05, "#1a1320");
      disc(g, x + q * s * 0.12, yy - s * 0.19, s * 0.017, "#ffffff");
      disc(g, x + q * s * 0.27, yy + s * 0.1, s * 0.07, "#ffb3a0");
    }
    disc(g, x, yy - s * 0.06, s * 0.07, "#ff8f9f");
    g.fillStyle = "#ffffff";
    g.fillRect(x - s * 0.045, yy + s * 0.02, s * 0.09, s * 0.08);
    g.restore();
    g.fillStyle = "#6d4528";
    for (let i = 0; i < 5; i++) disc(g, x + (i - 2) * s * 0.17, y + s * 0.36, s * (0.09 + (i % 2) * 0.03), i % 2 ? "#7d5232" : "#6d4528");
  }
  const button = (id: string, s: string, x: number, y: number, w: number, c = "") => {
    hit.push({ id, x, y, w, h: 44 });
    rr(cv.g, x, y, w, 44, 14);
    cv.g.fillStyle = c || INK;
    cv.g.fill();
    cv.g.lineWidth = 1.5;
    cv.g.strokeStyle = "rgba(255,255,255,.35)";
    cv.g.stroke();
    label(cv.g, s, x + w / 2, y + 23, 17, "#fff", "");
  };
  const cell = () => {
    const x = Math.floor((h.input.x - bx) / u), y = Math.floor((h.input.y - by) / u);
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  return {
    reset() {
      [W, H] = size();
      M = Math.round(W * H * Math.min(0.2, 0.11 + h.level * 0.0042));
      f = null;
      seen = new Uint8Array(W * H);
      lift = Array(W * H).fill(0);
      over = 0;
      boom = [];
      spawn = [];
      bits.list = [];
      plant = swipe = false;
      press = last = -1;
      hints = 2;
      t = secs = endT = pace = pressT = used = 0;
      layout();
      h.stat("");
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      for (let i = 0; i < lift.length; i++) lift[i] = Math.max(0, lift[i] - dt * 3.4);
      for (const b of boom) {
        const was = b.t;
        b.t += dt;
        if (was < 0 && b.t >= 0) h.sound.pop(3 + (b.i % 7));
      }
      if (over > 0) {
        const n = Math.floor(endT * 14);
        endT += dt;
        for (let k = n; k < Math.floor(endT * 14) && k < spawn.length; k++) {
          const [x, y] = xy(spawn[k]);
          bits.burst(x, y, ["#ff5f8a", "#ffd23f", "#ffffff", "#8fe06a"], 9, 220, 5, { up: 80 });
          h.sound.pop(k % 12);
        }
        if (endT > Math.min(1.6, spawn.length / 14 + 0.5)) h.win(used ? 2 : secs < W * H * 0.9 ? 3 : 2, "Garden in bloom!");
        return;
      }
      if (over < 0) return;
      if (f) secs += dt;
      h.stat(`Garden ${h.level} · ${Math.max(0, M - seen.filter((s) => s === 2).length)} moles left`);
      if (h.auto) {
        pace += dt;
        if (pace < 0.32) return;
        pace = 0;
        if (!f) return open(Math.floor(H / 2) * W + Math.floor(W / 2));
        const r = reason(f, seen);
        if (r.moles.length) mark(r.moles[0]);
        else if (r.safe.length) open(r.safe[0]);
        else {
          const k = [...seen].findIndex((s, i) => s === 0 && !f!.mole[i]);
          if (k >= 0) open(k);
        }
        return;
      }
      const i = h.input;
      if (i.hit("KeyF", "Space")) {
        const k = cell();
        if (k >= 0 && !i.touch) mark(k);
        else plant = !plant;
      }
      if (i.pressed) {
        const b = hit.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id;
        if (b === "mode") {
          plant = !plant;
          h.sound.pop(6);
          return;
        }
        if (b === "hint" && hints > 0) {
          if (!f) return h.toast("Dig anywhere first. The first square is always safe");
          const r = reason(f, seen), k = r.safe[0] ?? [...seen].findIndex((s, q) => s === 0 && !f!.mole[q]);
          if (k >= 0) {
            hints--;
            used++;
            open(k);
          }
          return;
        }
        if (b) return;
        press = cell();
        pressT = 0;
        swipe = false;
      }
      if (press >= 0 && i.down) {
        pressT += dt;
        if (cell() !== press) press = -1;
        else if (pressT > 0.34 && !swipe) {
          swipe = true;
          if (seen[press] !== 1) mark(press);
        }
      }
      if (i.released && press >= 0) {
        if (!swipe) {
          if (seen[press] === 1) chord(press);
          else if (plant) mark(press);
          else if (seen[press] === 2) h.toast("Lift the flower first: hold, or switch to Plant");
          else open(press);
        }
        press = -1;
      }
    },
    draw(dt) {
      const g = cv.g, L = LOOK[h.skin] ?? LOOK.meadow;
      cv.begin(dt);
      land.set(L.land, 31);
      land.draw(cv, t * 5, t);
      vignette(cv, 0.25);
      rr(g, bx - 12, by - 8, W * u + 24, H * u + 26, 20);
      g.fillStyle = "#5a371f";
      g.fill();
      rr(g, bx - 12, by - 12, W * u + 24, H * u + 24, 20);
      g.fillStyle = "#9a6238";
      g.fill();
      for (let i = 0; i < W * H; i++) {
        const x = bx + (i % W) * u, y = by + Math.floor(i / W) * u, odd = ((i % W) + Math.floor(i / W)) % 2;
        g.fillStyle = odd ? L.s1 : L.s2;
        g.fillRect(x, y, u + 0.5, u + 0.5);
        g.fillStyle = "rgba(90,50,20,.13)";
        disc(g, x + u * (0.2 + ((i * 7) % 5) * 0.12), y + u * (0.25 + ((i * 11) % 5) * 0.12), u * 0.03, "rgba(90,50,20,.2)");
        const n = f?.n[i] ?? 0;
        if (seen[i] === 1 && n && !f!.mole[i]) label(g, String(n), x + u / 2, y + u * 0.54, u * 0.62, NUM[n], "rgba(255,255,255,.55)");
      }
      for (let i = 0; i < W * H; i++) {
        const open1 = seen[i] === 1, a = lift[i];
        if (open1 && a <= 0) continue;
        const odd = ((i % W) + Math.floor(i / W)) % 2, c = odd ? L.a : L.b, x = bx + (i % W) * u, y = by + Math.floor(i / W) * u;
        g.save();
        if (open1) {
          // Turf flies off in a ripple from where you dug.
          const k = clamp(1 - a, 0, 1);
          g.globalAlpha = 1 - k;
          g.translate(x + u / 2, y + u / 2 - k * u * 1.2);
          g.rotate(k * (odd ? 0.9 : -0.9));
          g.scale(1 - k * 0.5, 1 - k * 0.5);
          g.translate(-x - u / 2, -y - u / 2);
        }
        g.fillStyle = shade(c, -0.3);
        g.fillRect(x, y + u * 0.86, u + 0.5, u * 0.2);
        g.fillStyle = c;
        g.fillRect(x, y, u + 0.5, u * 0.94);
        g.fillStyle = "rgba(255,255,255,.2)";
        g.fillRect(x, y, u + 0.5, u * 0.07);
        g.strokeStyle = shade(c, -0.16);
        g.lineWidth = Math.max(1, u * 0.035);
        for (let q = 0; q < 2; q++) {
          const gx = x + u * (0.22 + ((i * 13 + q * 5) % 6) * 0.1), gy = y + u * (0.35 + ((i * 7 + q * 3) % 5) * 0.1);
          g.beginPath();
          g.moveTo(gx - u * 0.05, gy - u * 0.1);
          g.lineTo(gx, gy);
          g.lineTo(gx + u * 0.05, gy - u * 0.1);
          g.stroke();
        }
        if (i === press && !swipe) {
          g.fillStyle = `rgba(255,255,255,${0.25 + Math.min(0.4, pressT)})`;
          g.fillRect(x, y, u, u * 0.94);
        }
        g.restore();
        if (seen[i] === 2) {
          const wrong = over < 0 && !f?.mole[i];
          flower(g, x + u / 2, y + u / 2, u * 0.98, wrong ? "#8a8a9a" : L.petal, 1 + Math.sin(Math.min(1, a) * Math.PI) * 0.35);
          if (wrong) label(g, "×", x + u / 2, y + u / 2, u * 0.8, "#e0353f");
        }
      }
      for (const b of boom) if (b.t > 0 && seen[b.i] !== 2) mole(g, ...xy(b.i), u, Math.min(1, b.t * 5) * (1 + Math.sin(Math.min(1, b.t * 2.4) * Math.PI) * 0.12));
      if (last >= 0 && h.auto) {
        const [x, y] = xy(last);
        g.lineWidth = 3;
        g.strokeStyle = "rgba(255,255,255,.7)";
        rr(g, x - u / 2 + 2, y - u / 2 + 2, u - 4, u - 4, 6);
        g.stroke();
      }
      bits.draw(g);
      hit = [];
      if (h.phase !== "play" || h.auto || over) return;
      const y = cv.h - 50;
      button("mode", plant ? "Planting flowers" : "Digging", cv.w / 2 - 128, y, 168, plant ? "#e0508f" : "#8a5a34");
      button("hint", `Hint ${hints}`, cv.w / 2 + 48, y, 80, hints ? "#2f8bff" : "");
    },
    poster() {
      W = 8;
      H = 6;
      M = 9;
      f = grow(W, H, M, 27, 77);
      seen = new Uint8Array(48);
      lift = Array(48).fill(0);
      dig(f, seen, 27);
      for (let k = 0; k < 2; k++) {
        const r = reason(f, seen);
        r.moles.forEach((i) => (seen[i] = 2));
      }
      u = Math.max(cv.w / 7.6, cv.h / 6.4);
      bx = (cv.w - u * W) / 2;
      by = (cv.h - u * H) / 2;
      boom = [{ i: [...f.mole].findIndex((m, i) => m && i > 16), t: 1 }];
      if (boom[0].i >= 0) seen[boom[0].i] = 1;
      over = -1;
      bits.list = [];
      this.draw(0);
    },
    resize(w, hh, d) {
      const was = turned;
      cv.resize(w, hh, d);
      // A garden nobody has touched yet can still turn to fit the screen.
      if (!f && hh > w !== was && seen.length) this.reset();
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
