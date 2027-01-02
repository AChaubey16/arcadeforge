import { Bits, Canvas2, label, rr, shade } from "../kit/two";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { clamp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 66, root: 45, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, -1, -1, 2, -1, -1, 4, -1, -1, 3, -1, -1, 1, -1, -1], beat: "soft" };

const LANDS: Record<string, Theme> = { dawn: PLACES.candy, sea: PLACES.beach, pine: PLACES.meadow, night: PLACES.night };
const TINT: Record<string, string> = { dawn: "#e0508f", sea: "#1b87d0", pine: "#2c9a5a", night: "#6a5bd8" };
const PEER: number[][] = Array.from({ length: 81 }, (_, i) => {
  const r = Math.floor(i / 9), c = i % 9, s = new Set<number>();
  for (let k = 0; k < 9; k++) {
    s.add(r * 9 + k);
    s.add(k * 9 + c);
    s.add((Math.floor(r / 3) * 3 + Math.floor(k / 3)) * 9 + Math.floor(c / 3) * 3 + (k % 3));
  }
  s.delete(i);
  return [...s];
});
const bits9 = (m: number) => {
  let n = 0;
  for (; m; m &= m - 1) n++;
  return n;
};
/** Count answers, stopping at the limit. Fills g with the last one found when limit is 1. */
export function solve(g: number[], limit: number, r?: () => number): number {
  let at = -1, best = 10, mask = 0;
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    let m = 0x3fe;
    for (const p of PEER[i]) m &= ~(1 << g[p]);
    const n = bits9(m);
    if (!n) return 0;
    if (n < best) {
      best = n;
      at = i;
      mask = m;
      if (n === 1) break;
    }
  }
  if (at < 0) return 1;
  const opts = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => mask & (1 << v));
  if (r) opts.sort(() => r() - 0.5);
  let n = 0;
  for (const v of opts) {
    g[at] = v;
    n += solve(g, limit - n, r);
    if (n >= limit) {
      if (limit > 1 || !r) g[at] = limit > 1 ? 0 : v;
      return n;
    }
  }
  g[at] = 0;
  return n;
}
/** One puzzle per level, always with exactly one answer. */
export function puzzle(level: number): { clue: number[]; full: number[] } {
  const r = seeded(level * 7919 + 13), full: number[] = Array(81).fill(0);
  solve(full, 1, r);
  const clue = [...full], want = Math.round(46 - Math.min(1, (level - 1) / 48) * 20), order = Array.from({ length: 41 }, (_, i) => i).sort(() => r() - 0.5);
  let n = 81;
  for (const i of order) {
    if (n <= want) break;
    // Opposite squares go together, for a tidy pattern.
    const j = 80 - i, a = clue[i], b = clue[j];
    clue[i] = clue[j] = 0;
    if (solve([...clue], 2) === 1) n -= i === j ? 1 : 2;
    else {
      clue[i] = a;
      clue[j] = b;
    }
  }
  return { clue, full };
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.candy, 21);
  let P = puzzle(1), g9: number[] = [], notes: number[] = [], sel = 40, pen = false, hearts = 3, hints = 3, past: { i: number; v: number; n: number }[] = [], t = 0, secs = 0, over = 0, endT = 0, wave: { k: number; t: number }[] = [], flash = 0, u = 40, bx = 0, by = 0, pad: { id: string; x: number; y: number; w: number; h: number }[] = [], pop: number[] = [], pace = 0, wide = true;
  const layout = () => {
    wide = cv.w > cv.h * 1.05;
    u = Math.max(14, Math.floor(wide ? Math.min((cv.h - 72) / 9, (cv.w - 250) / 9) : Math.min((cv.w - 20) / 9, (cv.h - 72 - 186) / 9)));
    bx = Math.round(wide ? (cv.w - u * 9 - Math.min(240, cv.w - u * 9 - 30)) / 2 : (cv.w - u * 9) / 2);
    by = 60 + (wide ? (cv.h - 64 - u * 9) / 2 : 0);
  };
  const clash = (i: number) => g9[i] > 0 && g9[i] !== P.full[i];
  const done = (i: number) => {
    const r = Math.floor(i / 9), c = i % 9, b = Math.floor(r / 3) * 3 + Math.floor(c / 3);

    const full = (f: (k: number) => number) => [0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => g9[f(k)] === P.full[f(k)]);
    const box = (k: number) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3);
    let any = false;
    for (const f of [(k: number) => r * 9 + k, (k: number) => k * 9 + c, box]) if (full(f)) {
      any = true;
      for (let k = 0; k < 9; k++) wave.push({ k: f(k), t: -k * 0.045 });
    }
    if (any) h.sound.winner();
  };
  function put(v: number, hint = false) {
    if (P.clue[sel] || g9[sel] === P.full[sel] || over) return;
    if (pen && !hint && v) {
      past.push({ i: sel, v: g9[sel], n: notes[sel] });
      g9[sel] = 0;
      notes[sel] ^= 1 << v;
      h.sound.tone(700, 0.04, { type: "sine", vol: 0.2 });
      return;
    }
    past.push({ i: sel, v: g9[sel], n: notes[sel] });
    g9[sel] = v;
    notes[sel] = 0;
    pop[sel] = 1;
    if (!v) return;
    if (v === P.full[sel]) {
      for (const p of PEER[sel]) notes[p] &= ~(1 << v);
      h.sound.pop(v);
      bits.burst(bx + ((sel % 9) + 0.5) * u, by + (Math.floor(sel / 9) + 0.5) * u, [TINT[h.skin] ?? "#e0508f", "#ffffff", "#ffd23f"], 8, 130, 4);
      done(sel);
      if (g9.every((q, i) => q === P.full[i])) {
        over = 1;
        for (let k = 0; k < 81; k++) wave.push({ k, t: -((k % 9) + Math.floor(k / 9)) * 0.05 });
      }
    } else {
      hearts--;
      flash = 1;
      cv.shake = 7;
      h.sound.tone(160, 0.2, { type: "square", vol: 0.07, to: 90 });
      if (hearts <= 0) {
        over = -1;
        h.over("Three mistakes");
      } else h.toast(hearts === 1 ? "One heart left" : "Not that one");
    }
  }
  const btn = (id: string, x: number, y: number, w: number, hh: number, main: string, sub: string, on: boolean, dim = false) => {
    const g = cv.g, c = TINT[h.skin] ?? "#e0508f";
    pad.push({ id, x, y, w, h: hh });
    g.globalAlpha = dim ? 0.35 : 1;
    rr(g, x, y + 3, w, hh, 13);
    g.fillStyle = "rgba(30,20,60,.28)";
    g.fill();
    rr(g, x, y, w, hh, 13);
    g.fillStyle = on ? c : "rgba(255,255,255,.95)";
    g.fill();
    const big = main.length < 2;
    label(g, main, x + w / 2, y + hh * (sub ? 0.43 : 0.53), big ? hh * 0.56 : Math.min(17, w / main.length / 0.55), on ? "#ffffff" : big ? c : "#2b2350", "");
    if (sub) label(g, sub, x + w / 2, y + hh * 0.84, hh * 0.19, on ? "#fff" : "#8f86ad", "");
    g.globalAlpha = 1;
  };
  return {
    reset() {
      P = puzzle(h.level);
      g9 = [...P.clue];
      notes = Array(81).fill(0);
      pop = Array(81).fill(0);
      past = [];
      wave = Array.from({ length: 81 }, (_, k) => ({ k, t: -((k % 9) + Math.floor(k / 9)) * 0.04 }));
      bits.list = [];
      hearts = 3;
      hints = 3;
      pen = false;
      over = 0;
      t = secs = endT = flash = pace = 0;
      sel = g9.findIndex((v) => !v);
      layout();
      h.stat("");
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      flash = Math.max(0, flash - dt * 2);
      for (let i = 0; i < 81; i++) pop[i] = Math.max(0, pop[i] - dt * 4);
      for (const w of wave) w.t += dt;
      wave = wave.filter((w) => w.t < 0.5);
      if (over) {
        if (over > 0 && (endT += dt) > 1.3) h.win(hearts === 3 && hints === 3 ? 3 : hearts > 1 ? 2 : 1, "Solved!");
        return;
      }
      secs += dt;
      h.stat(`Puzzle ${h.level} · ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}`);
      if (h.auto) {
        pace += dt;
        if (pace > 0.34) {
          pace = 0;
          const open = g9.map((_, i) => i).filter((i) => !g9[i]).sort((a, b) => PEER[b].filter((p) => g9[p]).length - PEER[a].filter((p) => g9[p]).length);
          if (open.length) {
            sel = open[0];
            put(P.full[sel], true);
          }
        }
        return;
      }
      const i = h.input;
      const mv = (i.hit("ArrowRight", "KeyD") ? 1 : 0) - (i.hit("ArrowLeft", "KeyA") ? 1 : 0), mh = (i.hit("ArrowDown", "KeyS") ? 1 : 0) - (i.hit("ArrowUp", "KeyW") ? 1 : 0);
      if (mv || mh) sel = clamp(Math.floor(sel / 9) + mh, 0, 8) * 9 + clamp((sel % 9) + mv, 0, 8);
      for (let v = 1; v <= 9; v++) if (i.hit(`Digit${v}`, `Numpad${v}`)) put(v);
      if (i.hit("Backspace", "Delete", "Digit0")) put(0);
      if (i.hit("KeyN", "Space")) pen = !pen;
      if (!i.pressed) return;
      const c = Math.floor((i.x - bx) / u), r = Math.floor((i.y - by) / u);
      if (c >= 0 && c < 9 && r >= 0 && r < 9) {
        sel = r * 9 + c;
        h.sound.tone(480, 0.04, { type: "sine", vol: 0.16 });
        return;
      }
      const b = pad.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id;
      if (!b) return;
      if (b === "note") pen = !pen;
      else if (b === "erase") put(0);
      else if (b === "undo") {
        // A right answer stays: only notes and mistakes roll back.
        for (let p = past.pop(); p; p = past.pop()) if (g9[p.i] !== P.full[p.i]) {
          g9[p.i] = p.v;
          notes[p.i] = p.n;
          sel = p.i;
          break;
        }
      } else if (b === "hint") {
        if (hints > 0) {
          if (P.clue[sel] || g9[sel] === P.full[sel]) sel = g9.findIndex((v, k) => v !== P.full[k]);
          hints--;
          put(P.full[sel], true);
        }
      } else put(+b);
    },
    draw(dt) {
      const g = cv.g, c = TINT[h.skin] ?? "#e0508f";
      cv.begin(dt);
      land.set(LANDS[h.skin] ?? PLACES.candy, 21);
      land.draw(cv, t * 6, t);
      vignette(cv, 0.25);
      const S = u * 9;
      rr(g, bx - 8, by - 4, S + 16, S + 16, 20);
      g.fillStyle = "rgba(40,20,70,.3)";
      g.fill();
      rr(g, bx - 8, by - 8, S + 16, S + 16, 20);
      g.fillStyle = "#ffffff";
      g.fill();
      const v = g9[sel] || 0, hi = new Set(PEER[sel]);
      for (let i = 0; i < 81; i++) {
        const x = bx + (i % 9) * u, y = by + Math.floor(i / 9) * u, bad = clash(i), same = v && g9[i] === v, w = wave.filter((q) => q.k === i && q.t > 0)[0];
        g.fillStyle = bad ? "#ffd5d9" : i === sel ? shade(c, 0.62) : same ? shade(c, 0.72) : hi.has(i) ? shade(c, 0.9) : (Math.floor((i % 9) / 3) + Math.floor(i / 27)) % 2 ? "#faf8ff" : "#ffffff";
        g.fillRect(x, y, u, u);
        if (w) {
          g.globalAlpha = Math.sin((w.t / 0.5) * Math.PI) * 0.6;
          g.fillStyle = "#ffd23f";
          g.fillRect(x, y, u, u);
          g.globalAlpha = 1;
        }
        if (g9[i]) {
          const k = 1 + Math.sin(pop[i] * Math.PI) * 0.35;
          label(g, String(g9[i]), x + u / 2, y + u * 0.54, u * 0.6 * k, bad ? "#e0263c" : P.clue[i] ? "#2b2350" : c, "");
        } else if (notes[i]) for (let q = 1; q <= 9; q++) if (notes[i] & (1 << q)) label(g, String(q), x + u * (0.2 + ((q - 1) % 3) * 0.3), y + u * (0.22 + Math.floor((q - 1) / 3) * 0.29), u * 0.23, q === v ? c : "#8f86ad", "");
      }
      for (let k = 0; k <= 9; k++) {
        const bold = k % 3 === 0;
        g.strokeStyle = bold ? "#4a3f78" : "#ddd6ee";
        g.lineWidth = bold ? 2.5 : 1;
        g.beginPath();
        g.moveTo(bx + k * u, by);
        g.lineTo(bx + k * u, by + S);
        g.moveTo(bx, by + k * u);
        g.lineTo(bx + S, by + k * u);
        g.stroke();
      }
      g.lineWidth = 3.5;
      g.strokeStyle = c;
      rr(g, bx + (sel % 9) * u + 1, by + Math.floor(sel / 9) * u + 1, u - 2, u - 2, 5);
      g.stroke();
      if (flash > 0) {
        g.fillStyle = `rgba(255,40,70,${flash * 0.2})`;
        g.fillRect(bx, by, S, S);
      }
      pad = [];
      const left = (n: number) => 9 - g9.filter((q, i) => q === n && q === P.full[i]).length;
      const heart = (x: number, y: number, on: boolean) => {
        g.fillStyle = on ? "#ff3b5c" : "rgba(255,255,255,.55)";
        g.beginPath();
        g.moveTo(x, y + 9);
        g.bezierCurveTo(x - 15, y - 2, x - 7, y - 13, x, y - 5);
        g.bezierCurveTo(x + 7, y - 13, x + 15, y - 2, x, y + 9);
        g.fill();
      };
      if (wide) {
        const w = Math.min(214, cv.w - bx - S - 30), x = bx + S + 24, s = (w - 16) / 3, hh = Math.min(s, (S - 120) / 4);
        for (let k = 0; k < 3; k++) heart(x + 16 + k * 30, by + 12, k < hearts);
        for (let n = 1; n <= 9; n++) btn(String(n), x + ((n - 1) % 3) * (s + 8), by + 34 + Math.floor((n - 1) / 3) * (hh + 8), s, hh, String(n), `${left(n)} left`, false, !left(n));
        const y = by + 34 + 3 * (hh + 8) + 6, bw = (w - 8) / 2, bh = Math.min(44, (by + S - y - 8) / 2);
        btn("note", x, y, bw, bh, pen ? "Notes on" : "Notes", "", pen);
        btn("erase", x + bw + 8, y, bw, bh, "Erase", "", false);
        btn("undo", x, y + bh + 8, bw, bh, "Undo", "", false);
        btn("hint", x + bw + 8, y + bh + 8, bw, bh, `Hint ${hints}`, "", false, !hints);
      } else {
        const y = by + S + 20, bw = (cv.w - 20 - 24) / 4, s = (cv.w - 20 - 32) / 9;
        btn("note", 10, y, bw, 42, pen ? "Notes on" : "Notes", "", pen);
        btn("erase", 10 + bw + 8, y, bw, 42, "Erase", "", false);
        btn("undo", 10 + (bw + 8) * 2, y, bw, 42, "Undo", "", false);
        btn("hint", 10 + (bw + 8) * 3, y, bw, 42, `Hint ${hints}`, "", false, !hints);
        for (let n = 1; n <= 9; n++) btn(String(n), 10 + (n - 1) * (s + 4), y + 54, s, Math.min(64, s * 1.7), String(n), `${left(n)}`, false, !left(n));
        for (let k = 0; k < 3; k++) heart(cv.w / 2 - 30 + k * 30, Math.min(cv.h - 16, y + 54 + Math.min(64, s * 1.7) + 22), k < hearts);
      }
      bits.draw(g);
    },
    poster() {
      P = puzzle(2);
      g9 = [...P.clue];
      for (let i = 0; i < 81; i += 3) g9[i] = P.full[i];
      wave = [];
      sel = 40;
      u = Math.min(cv.w, cv.h) / 6.2;
      bx = cv.w / 2 - u * 4.5;
      by = cv.h / 2 - u * 4.5;
      const g = cv.g;
      wide = true;
      this.draw(0);
      const q = u * 1.9;
      g.save();
      g.translate(cv.w / 2, cv.h / 2);
      g.rotate(-0.1);
      rr(g, -q / 2, -q / 2 + 8, q, q, q * 0.2);
      g.fillStyle = "rgba(40,20,70,.4)";
      g.fill();
      rr(g, -q / 2, -q / 2, q, q, q * 0.2);
      g.fillStyle = TINT[h.skin] ?? "#e0508f";
      g.fill();
      label(g, "9", 0, q * 0.05, q * 0.9, "#ffffff", "");
      g.restore();
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}

