import { Bits, Canvas2, disc, label, rr, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { TAU, clamp, ease, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { WHEELS } from "./wheel-list";

export const music: Track = { bpm: 84, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, -1, 4, -1, 2, -1, -1, 5, -1, -1, 4, -1, -1, 2, -1], beat: "soft" };

const SKIN: Record<string, { c: string; lands: Theme[] }> = { classic: { c: "#ff7a2f", lands: [PLACES.meadow, PLACES.beach, PLACES.snow, PLACES.desert, PLACES.dusk] }, ocean: { c: "#1aa7d8", lands: [PLACES.beach, PLACES.deep] }, berry: { c: "#d83f8a", lands: [PLACES.candy, PLACES.dusk] }, night: { c: "#7a5bff", lands: [PLACES.night, PLACES.space] } };
interface Slot { w: string; cells: [number, number][]; found: boolean }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons(), land = new Scenery(PLACES.meadow, 21);
  let letters: string[] = [], ring: { c: string; a: number; ta: number; s: number }[] = [], slots: Slot[] = [], extra = new Set<string>(), bonus: string[] = [], W = 1, H = 1, shown = new Map<string, number>(), path: number[] = [], t = 0, note = { s: "", c: "#fff", t: 0, shake: 0 }, hints = 3, used = 0, done = 0, pace = 0, plan: number[] = [], typed = "", fly: { c: string; x: number; y: number; tx: number; ty: number; t: number; wait: number; key: string }[] = [];
  const word = () => path.map((i) => ring[i].c).join("");
  function area() {
    if (h.clean && cv.w < cv.h * 1.15) {
      const R = cv.h * 0.24, gh = cv.h - R * 2 - 66, s = Math.min((cv.w - 30) / W, gh / H, 58);
      return { R, wx: cv.w / 2, wy: cv.h - R - 10, s, x: (cv.w - s * W) / 2, y: 12 + (gh - s * H) / 2, wide: false };
    }
    const wide = cv.w > cv.h * 1.15, R = wide ? Math.min(cv.h * 0.31, cv.w * 0.2) : Math.min(cv.w * 0.33, cv.h * 0.19), wx = wide ? cv.w - R - 34 : cv.w / 2, wy = wide ? cv.h * 0.56 : cv.h - R - 30;
    const gx = wide ? 14 : 10, gy = 58, gw = wide ? wx - R - 34 : cv.w - 20, gh = wide ? cv.h - 72 : wy - R - 62 - gy, s = Math.min(gw / W, gh / H, 58);
    return { R, wx, wy, s, x: gx + (gw - s * W) / 2, y: gy + (gh - s * H) / 2, wide };
  }
  const spot = (i: number) => {
    const { R, wx, wy } = area(), q = ring[i], r = ring.length < 5 ? R * 0.6 : R * 0.68;
    return [wx + Math.cos(q.a) * r, wy + Math.sin(q.a) * r] as const;
  };
  function shuffle() {
    const a = ring.map((_, i) => i).sort(() => Math.random() - 0.5);
    a.forEach((k, i) => (ring[k].ta = (i / ring.length) * TAU - Math.PI / 2));
    h.sound.whoosh();
  }
  const say = (s: string, c: string, shake = 0) => (note = { s, c, t: 1.3, shake });
  function check(w: string, from: number[]) {
    if (w.length < 2) return;
    const q = slots.find((x) => x.w === w);
    if (q && !q.found) {
      q.found = true;
      const { x, y, s } = area();
      q.cells.forEach(([cx, cy], i) => {
        const [sx, sy] = from[i] !== undefined ? spot(from[i]) : [cv.w / 2, cv.h / 2];
        fly.push({ c: w[i], x: sx, y: sy, tx: x + (cx + 0.5) * s, ty: y + (cy + 0.5) * s, t: 0, wait: i * 0.05, key: `${cx},${cy}` });
      });
      h.sound.coin(w.length);
      say(w.toUpperCase(), "#8dffb0");
      return;
    }
    if (q) {
      q.cells.forEach(([cx, cy]) => shown.set(`${cx},${cy}`, 1));
      return say("Already there", "#ffe08a");
    }
    if (extra.has(w)) {
      if (bonus.includes(w)) return say("Extra word, already counted", "#ffe08a");
      bonus.push(w);
      h.coin(1);
      h.sound.pop(6);
      return say(`Extra word: ${w}`, "#7be0ff");
    }
    h.sound.tone(170, 0.14, { type: "square", vol: 0.05 });
    say(w.length < 3 ? "Three letters or more" : "Not in this puzzle", "#ffb0a0", 1);
  }
  return {
    reset() {
      const lv = WHEELS[((h.level || 1) - 1) % WHEELS.length];
      letters = [...lv[0]];
      [W, H] = lv[1];
      slots = lv[2].split(" ").map((q) => {
        const [w, x, y, v] = q.split(",");
        return { w, found: false, cells: [...w].map((_, i): [number, number] => (v === "1" ? [+x, +y + i] : [+x + i, +y])) };
      });
      extra = new Set(lv[3] ? lv[3].split(" ") : []);
      ring = letters.map((c, i) => ({ c, a: (i / letters.length) * TAU - Math.PI / 2, ta: (i / letters.length) * TAU - Math.PI / 2, s: 1 }));
      bonus = [];
      shown = new Map();
      path = [];
      fly = [];
      bits.list = [];
      plan = [];
      typed = "";
      hints = 3;
      used = done = pace = t = 0;
      note.t = 0;
      h.stat(`Puzzle ${h.level}`);
    },
    update(dt) {
      t += dt;
      note.t -= dt;
      note.shake = Math.max(0, note.shake - dt * 3);
      bits.update(dt);
      const A = area();
      ring.forEach((q, i) => {
        q.a += Math.atan2(Math.sin(q.ta - q.a), Math.cos(q.ta - q.a)) * ease(10, dt);
        q.s += ((path.includes(i) ? 1.16 : 1) - q.s) * ease(16, dt);
      });
      for (const [k, v] of shown) if (v > 0) shown.set(k, Math.max(0, v - dt * 2));
      for (const f of [...fly]) {
        if ((f.wait -= dt) > 0) continue;
        if ((f.t += dt * 3) < 1) continue;
        fly.splice(fly.indexOf(f), 1);
        shown.set(f.key, 1);
        bits.burst(f.tx, f.ty, ["#ffffff", (SKIN[h.skin] ?? SKIN.classic).c], 5, 110, 3, { grav: 150 });
      }
      if (!done && !fly.length && slots.every((q) => q.cells.every(([x, y]) => shown.has(`${x},${y}`)))) {
        done = 0.01;
        h.sound.winner();
        for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 16, 340, 7, { kind: "chip", life: 1.4 });
      }
      if (done) {
        if ((done += dt) > 1.7) h.win(used === 0 ? 3 : used < 3 ? 2 : 1, "Every word found!");
        return;
      }
      h.stat(`${slots.filter((q) => q.found).length} of ${slots.length} words`);
      if (h.auto) {
        if ((pace += dt) < 0.16 || t < 0.8) return;
        pace = 0;
        if (!plan.length) {
          if (path.length) {
            check(word(), path);
            path = [];
            pace = -0.7;
            return;
          }
          const q = slots.find((x) => !x.found);
          if (!q) return;
          for (const c of q.w) plan.push(ring.findIndex((r, i) => r.c === c && !plan.includes(i)));
        }
        path.push(plan.shift()!);
        h.sound.tone(380 + path.length * 60, 0.05, { type: "sine", vol: 0.2 });
        return;
      }
      const i = h.input, b = i.pressed ? btn.at(i.x, i.y) : "";
      if (b === "mix" || i.hit("Space")) return shuffle();
      if (b === "hint") {
        const q = slots.find((x) => !x.found && x.cells.some(([cx, cy]) => !shown.has(`${cx},${cy}`)));
        if (hints && q) {
          const c = q.cells.find(([cx, cy]) => !shown.has(`${cx},${cy}`))!;
          shown.set(`${c[0]},${c[1]}`, 1);
          hints--;
          used++;
          h.sound.pop(8);
          if (q.cells.every(([cx, cy]) => shown.has(`${cx},${cy}`))) q.found = true;
        } else if (!hints) h.toast("No hints left. Try an extra word or two");
        return;
      }
      // Typing works too.
      for (const c of new Set(letters)) if (i.hit(`Key${c.toUpperCase()}`)) {
        const k = ring.findIndex((r, n) => r.c === c && !path.includes(n));
        if (k >= 0) {
          path.push(k);
          typed = word();
          h.sound.tone(380 + path.length * 60, 0.05, { type: "sine", vol: 0.2 });
        }
      }
      if (typed) {
        if (i.hit("Backspace")) {
          path.pop();
          typed = word();
        }
        if (i.hit("Enter", "NumpadEnter")) {
          check(typed, path);
          path = [];
          typed = "";
        }
        if (!i.pressed) return;
        typed = "";
        path = [];
      }
      if (i.down) {
        const big = A.R * (ring.length > 6 ? 0.24 : 0.28);
        ring.forEach((_, k) => {
          const [x, y] = spot(k);
          if (Math.hypot(i.x - x, i.y - y) > big) return;
          if (!path.includes(k)) {
            path.push(k);
            h.sound.tone(380 + path.length * 60, 0.05, { type: "sine", vol: 0.2 });
          } else if (path[path.length - 2] === k) path.pop();
        });
      } else if (path.length) {
        check(word(), path);
        path = [];
      }
    },
    draw(dt) {
      const g = cv.g, L = SKIN[h.skin] ?? SKIN.classic, { R, wx, wy, s, x, y, wide } = area();
      cv.begin(dt);
      land.set(L.lands[Math.floor((h.level - 1) / 5) % L.lands.length], 21 + Math.floor((h.level - 1) / 5));
      land.draw(cv, t * 6, t);
      vignette(cv, 0.38);
      const seen = new Set<string>();
      for (const q of slots) q.cells.forEach(([cx, cy], i) => {
        const k = `${cx},${cy}`;
        if (seen.has(k)) return;
        seen.add(k);
        const on = shown.has(k), pop = shown.get(k) ?? 0, z = s * (0.92 + Math.sin(pop * Math.PI) * 0.14), px = x + (cx + 0.5) * s, py = y + (cy + 0.5) * s;
        rr(g, px - z / 2, py - z / 2 + s * 0.05, z, z, s * 0.18);
        g.fillStyle = "rgba(20,14,44,.35)";
        g.fill();
        rr(g, px - z / 2, py - z / 2, z, z, s * 0.18);
        g.fillStyle = on ? L.c : "rgba(255,255,255,.86)";
        g.fill();
        if (on) {
          rr(g, px - z * 0.42, py - z * 0.44, z * 0.84, z * 0.22, s * 0.1);
          g.fillStyle = "rgba(255,255,255,.25)";
          g.fill();
          label(g, q.w[i].toUpperCase(), px, py + s * 0.03, s * 0.64, "#ffffff", "");
        }
      });
      for (const f of fly) if (f.wait <= 0) {
        const e = f.t * f.t * (3 - 2 * f.t), fx = f.x + (f.tx - f.x) * e, fy = f.y + (f.ty - f.y) * e - Math.sin(e * Math.PI) * 40;
        label(g, f.c.toUpperCase(), fx, fy, R * 0.4 * (1 - e) + s * 0.64 * e, "#ffffff", shade(L.c, -0.3));
      }
      // The wheel.
      g.globalAlpha = 0.3;
      disc(g, wx, wy + 6, R, "#140c30");
      g.globalAlpha = 0.9;
      disc(g, wx, wy, R, "#ffffff");
      g.globalAlpha = 1;
      if (path.length) {
        g.strokeStyle = L.c;
        g.lineWidth = R * 0.1;
        g.lineCap = g.lineJoin = "round";
        g.beginPath();
        path.forEach((k) => g.lineTo(...spot(k)));
        if (h.input.down && !h.auto && !typed) g.lineTo(h.input.x, h.input.y);
        g.stroke();
      }
      ring.forEach((q, k) => {
        const [px, py] = spot(k), on = path.includes(k), r = R * (ring.length > 6 ? 0.235 : 0.265) * q.s;
        if (on) disc(g, px, py, r, L.c);
        label(g, q.c.toUpperCase(), px, py + r * 0.06, r * 1.55, on ? "#ffffff" : "#2b2350", "");
      });
      const w = path.length ? word().toUpperCase() : note.t > 0 ? note.s : "";
      if (w) {
        const z = path.length ? 27 : 20, tw = w.length * z * 0.62 + 34, ny = wy - R - 32;
        g.globalAlpha = path.length ? 1 : clamp(note.t * 3, 0, 1);
        rr(g, wx - tw / 2 + Math.sin(note.shake * 24) * note.shake * 8, ny - z * 0.8, tw, z * 1.6, z * 0.8);
        g.fillStyle = path.length ? L.c : "rgba(20,14,44,.88)";
        g.fill();
        label(g, w, wx + Math.sin(note.shake * 24) * note.shake * 8, ny + 1, z, path.length ? "#ffffff" : note.c, "");
        g.globalAlpha = 1;
      }
      bits.draw(g);
      btn.clear();
      if (h.clean || h.phase !== "play" || h.auto || done) return;
      const bx = wide ? wx - R + 4 : 10, by = cv.h - 50, far = wide ? wx + R - 4 : cv.w - 10;
      btn.add(cv, "mix", "Mix", bx - (wide ? 20 : 0), by, 62, 40);
      btn.add(cv, "hint", `Hint ${hints}`, far - 72 + (wide ? 20 : 0), by, 72, 40, hints ? "#2f8bff" : "");
    },
    poster() {
      const g = cv.g, L = SKIN.classic, R = Math.min(cv.w, cv.h) * 0.43, x = cv.w / 2, y = cv.h / 2;
      cv.begin(0);
      land.set(PLACES.meadow, 21);
      land.draw(cv, 0, 1);
      disc(g, x, y + R * 0.04, R, "rgba(20,12,48,.35)");
      disc(g, x, y, R, "#ffffff");
      const P = [..."SMILE"].map((c, i) => ({ c, x: x + Math.cos((i / 5) * TAU - Math.PI / 2) * R * 0.66, y: y + Math.sin((i / 5) * TAU - Math.PI / 2) * R * 0.66 }));
      g.strokeStyle = L.c;
      g.lineWidth = R * 0.12;
      g.lineCap = g.lineJoin = "round";
      g.beginPath();
      P.forEach((p) => g.lineTo(p.x, p.y));
      g.stroke();
      P.forEach((p) => {
        disc(g, p.x, p.y + R * 0.03, R * 0.26, shade(L.c, -0.3));
        disc(g, p.x, p.y, R * 0.26, L.c);
        label(g, p.c, p.x, p.y + R * 0.02, R * 0.4, "#ffffff", "");
      });
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
