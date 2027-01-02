import { Bits, Canvas2, label, rr } from "../kit/two";
import { Buttons } from "../kit/hud";
import { Letters } from "../kit/letters";
import { type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { CLUES, CROSSWORDS } from "./crossword-list";

export const music: Track = { bpm: 80, root: 45, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, -1, 2, -1, -1, 4, -1, -1, -1, 2, -1, 1, -1, -1, -1], beat: "soft" };

/** Paper, ink, chosen word, chosen square, desk. */
const SKIN: Record<string, [string, string, string, string, string]> = { classic: ["#fffdf6", "#241f33", "#cfe4ff", "#ffd84a", "#3a5a8c"], mint: ["#f7fffa", "#14382c", "#c4f0d8", "#ffcf4a", "#2f7a62"], rose: ["#fff8fa", "#40182a", "#ffd3e0", "#ffcf4a", "#a8456a"], night: ["#2a2740", "#f4f1ff", "#46427a", "#c98a1a", "#14122a"] };
interface Entry { w: string; x: number; y: number; v: boolean; n: number; cells: number[] }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons(), keys = new Letters();
  let list: Entry[] = [], W = 1, H = 1, sol = new Map<number, string>(), put = new Map<number, string>(), good = new Set<number>(), cur = 0, at = 0, t = 0, help = 0, done = 0, pace = 0, bad = new Map<number, number>(), pop = new Map<number, number>(), solved = new Set<Entry>();
  const key = (x: number, y: number) => y * 20 + x, wide = () => cv.w > cv.h * 1.15;
  function area() {
    if (h.clean) {
      const s = Math.min((cv.w - 30) / W, (cv.h - 30) / H);
      return { s, x: (cv.w - s * W) / 2, y: (cv.h - s * H) / 2, cx: 0, cy: 0, cw: 0, ch: 0, kx: 0, ky: 0, kw: 0, kh: 0 };
    }
    if (wide()) {
      const s = Math.min((cv.h - 76) / H, (cv.w * 0.5 - 24) / W, 54);
      return { s, x: 14 + (cv.w * 0.5 - 24 - s * W) / 2, y: 60 + (cv.h - 72 - s * H) / 2, cx: cv.w * 0.5 + 6, cy: 64, cw: cv.w * 0.5 - 18, ch: 74, kx: cv.w * 0.5 + 6, ky: cv.h - 170, kw: cv.w * 0.5 - 18, kh: 162 };
    }
    const kh = Math.min(168, cv.h * 0.25), s = Math.min((cv.w - 20) / W, (cv.h - kh - 62 - 132) / H, 54);
    return { s, x: (cv.w - s * W) / 2, y: 60 + (cv.h - kh - 62 - 130 - s * H) / 2, cx: 8, cy: cv.h - kh - 124, cw: cv.w - 16, ch: 62, kx: 4, ky: cv.h - kh - 4, kw: cv.w - 8, kh };
  }
  const E = () => list[cur];
  function choose(i: number, pos = -1) {
    cur = (i + list.length) % list.length;
    at = pos >= 0 ? pos : Math.max(0, E().cells.findIndex((c) => !put.has(c)));
  }
  function check() {
    for (const e of list) {
      if (solved.has(e) || !e.cells.every((c) => put.get(c) === sol.get(c))) continue;
      solved.add(e);
      e.cells.forEach((c, i) => {
        good.add(c);
        pop.set(c, 1 + i * 0.12);
      });
      h.sound.coin(solved.size % 9);
      const { s, x, y } = area();
      e.cells.forEach((c) => bits.burst(x + ((c % 20) + 0.5) * s, y + (Math.floor(c / 20) + 0.5) * s, ["#ffd23f", "#8dffb0", "#ffffff"], 4, 130, 3.5, { grav: 180 }));
    }
    if (solved.size === list.length && !done) {
      done = 0.01;
      h.sound.winner();
      for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 16, 340, 7, { kind: "chip", life: 1.4 });
    }
  }
  function type(c: string) {
    const e = E();
    if (c === "<") {
      const k = e.cells[at];
      if (put.has(k) && !good.has(k)) put.delete(k);
      else if (at > 0) {
        at--;
        if (!good.has(e.cells[at])) put.delete(e.cells[at]);
      }
      return;
    }
    if (!good.has(e.cells[at])) {
      put.set(e.cells[at], c.toLowerCase());
      h.sound.tone(400 + at * 30, 0.04, { type: "sine", vol: 0.18 });
    }
    check();
    if (done) return;
    const nx = e.cells.findIndex((k, i) => i > at && !good.has(k));
    if (solved.has(e)) {
      const n = list.findIndex((_, i) => !solved.has(list[(cur + i) % list.length]));
      if (n >= 0) choose(cur + n);
    } else if (nx >= 0) at = nx;
    else if (e.cells.every((k) => put.has(k))) {
      h.sound.tone(170, 0.12, { type: "square", vol: 0.05 });
      e.cells.forEach((k) => put.get(k) !== sol.get(k) && bad.set(k, 1));
    }
  }
  return {
    reset() {
      const [w, hh, s] = CROSSWORDS[((h.level || 1) - 1) % CROSSWORDS.length];
      W = w;
      H = hh;
      list = s.split(" ").map((q) => {
        const [word, x, y, v] = q.split(",");
        return { w: word, x: +x, y: +y, v: v === "1", n: 0, cells: [...word].map((_, i) => (v === "1" ? key(+x, +y + i) : key(+x + i, +y))) };
      });
      list.sort((a, b) => a.y - b.y || a.x - b.x || +a.v - +b.v);
      let n = 0;
      list.forEach((e, i) => (e.n = i && list[i - 1].x === e.x && list[i - 1].y === e.y ? n : ++n));
      list.sort((a, b) => +a.v - +b.v || a.n - b.n);
      sol = new Map();
      list.forEach((e) => e.cells.forEach((c, i) => sol.set(c, e.w[i])));
      put = new Map();
      good = new Set();
      solved = new Set();
      bad = new Map();
      pop = new Map();
      bits.list = [];
      t = help = done = pace = 0;
      choose(0);
      h.stat(`Puzzle ${h.level}`);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      for (const m of [bad, pop]) for (const [k, v] of m) {
        if (v - dt * 2 <= 0) {
          m.delete(k);
          if (m === bad && !good.has(k)) put.delete(k);
        } else m.set(k, v - dt * 2);
      }
      if (done) {
        if ((done += dt) > 1.7) h.win(help === 0 ? 3 : help < 4 ? 2 : 1, "All filled in!");
        return;
      }
      h.stat(`${solved.size} of ${list.length} words`);
      if (h.auto) {
        if ((pace += dt) < 0.2) return;
        pace = 0;
        return type(E().w[at].toUpperCase());
      }
      const i = h.input, b = i.pressed ? btn.at(i.x, i.y) : "";
      if (b === "next" || i.hit("Tab", "Enter")) return choose(cur + 1);
      if (b === "prev") return choose(cur - 1);
      if (b === "hint") {
        const e = E(), k = good.has(e.cells[at]) ? e.cells.find((c) => !good.has(c)) : e.cells[at];
        if (k === undefined) return choose(cur + 1);
        put.set(k, sol.get(k)!);
        good.add(k);
        pop.set(k, 1);
        help++;
        h.sound.pop(8);
        check();
        if (!done && solved.has(e)) choose(cur + 1);
        else at = Math.max(0, e.cells.findIndex((c) => !good.has(c)));
        return;
      }
      const A = area(), step = (i.hit("ArrowRight", "ArrowDown") ? 1 : 0) - (i.hit("ArrowLeft", "ArrowUp") ? 1 : 0);
      if (step) at = Math.min(E().cells.length - 1, Math.max(0, at + step));
      if (i.pressed) {
        const k = key(Math.floor((i.x - A.x) / A.s), Math.floor((i.y - A.y) / A.s)), inside = i.x > A.x && i.y > A.y && i.x < A.x + A.s * W && i.y < A.y + A.s * H;
        if (inside && sol.has(k)) {
          const both = list.map((e, n) => ({ n, p: e.cells.indexOf(k) })).filter((q) => q.p >= 0), other = both.find((q) => q.n !== cur) ?? both[0], mine = both.find((q) => q.n === cur), pick = mine && mine.p !== at ? mine : mine && other ? other : both[0];
          choose(pick.n, pick.p);
          h.sound.tone(500, 0.04, { type: "sine", vol: 0.15 });
          return;
        }
      }
      for (const c of keys.read(i)) type(c);
    },
    draw(dt) {
      const g = cv.g, [paper, ink, band, spot, desk] = SKIN[h.skin] ?? SKIN.classic, A = area(), { s, x, y } = A, e = E();
      cv.begin(dt);
      const r = g.createRadialGradient(cv.w / 2, cv.h * 0.4, 10, cv.w / 2, cv.h * 0.5, Math.hypot(cv.w, cv.h) * 0.6);
      r.addColorStop(0, `${desk}`);
      r.addColorStop(1, "#0f1226");
      g.fillStyle = r;
      g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
      // Faint squares on the desk.
      g.strokeStyle = "rgba(255,255,255,.045)";
      g.lineWidth = 2;
      for (let i = -1; i < cv.w / 54 + 1; i++) for (let j = -1; j < cv.h / 54 + 1; j++) if ((i * 7 + j * 3) % 4) {
        rr(g, i * 54 + 4, j * 54 + 4, 46, 46, 6);
        g.stroke();
      }
      const on = new Set(e.cells);
      for (const k of sol.keys()) {
        const px = x + (k % 20) * s, py = y + Math.floor(k / 20) * s, p = pop.get(k) ?? 0, z = p && p < 1 ? Math.sin(p * Math.PI) * s * 0.07 : 0, me = k === e.cells[at] && !done, wob = bad.has(k) ? Math.sin(t * 40) * 2.5 : 0;
        rr(g, px + 1 - z + wob, py + 3 - z, s - 2 + z * 2, s - 2 + z * 2, s * 0.13);
        g.fillStyle = "rgba(8,6,24,.4)";
        g.fill();
        rr(g, px + 1 - z + wob, py + 1 - z, s - 2 + z * 2, s - 2 + z * 2, s * 0.13);
        g.fillStyle = bad.has(k) ? "#ffb3a8" : me ? spot : on.has(k) && !done ? band : good.has(k) ? (h.skin === "night" ? "#2f6a4a" : "#d9f7df") : paper;
        g.fill();
        const q = put.get(k);
        if (q) label(g, q.toUpperCase(), px + s / 2 + wob, py + s * 0.57, s * 0.6, bad.has(k) ? "#a8261a" : good.has(k) && h.skin !== "night" ? "#157a3c" : ink, "");
      }
      for (const q of list) label(g, String(q.n), x + q.x * s + s * 0.1, y + q.y * s + s * 0.2, Math.max(8.5, s * 0.23), ink, "", "left");
      btn.clear();
      keys.hide();
      if (!h.clean) {
        rr(g, A.cx, A.cy, A.cw, A.ch, 16);
        g.fillStyle = paper;
        g.fill();
        const clue = CLUES[e.w] ?? "", size = Math.min(19, (A.cw - 96) / (Math.ceil(clue.length / 2) + 2) / 0.47), cut = clue.length * size * 0.5 > A.cw - 100 ? clue.lastIndexOf(" ", Math.ceil(clue.length / 2) + 4) : -1, mx = A.cx + A.cw / 2, my = A.cy + A.ch / 2;
        label(g, `${e.n} ${e.v ? "down" : "across"} · ${e.w.length} letters`, mx, A.cy + 14, 12, h.skin === "night" ? "#b8b0e0" : "#7a7392", "");
        if (cut > 0) {
          label(g, clue.slice(0, cut), mx, my + 2, Math.min(size, 17), ink, "");
          label(g, clue.slice(cut + 1), mx, my + 20, Math.min(size, 17), ink, "");
        } else label(g, clue, mx, my + 10, Math.min(20, (A.cw - 96) / clue.length / 0.49), ink, "");
        if (h.phase === "play" && !h.auto && !done) {
          btn.add(cv, "prev", "‹", A.cx + 5, my - 20, 38, 42, "#5a6a9a");
          btn.add(cv, "next", "›", A.cx + A.cw - 43, my - 20, 38, 42, "#5a6a9a");
          btn.add(cv, "hint", "Show a letter", mx - 72, A.cy + A.ch + 8, 144, 36, "#2f8bff");
          keys.draw(cv, A.kx, A.ky, A.kw, A.kh);
        }
      }
      bits.draw(g);
    },
    poster() {
      const g = cv.g, s = Math.min(cv.w, cv.h) / 5.3, x = cv.w / 2 - s * 2.5, y = cv.h / 2 - s * 2.5;
      cv.begin(0);
      cv.sky([[0, "#3f6db0"], [1, "#1c2450"]]);
      const rows = ["P##T#", "LEMON", "A##A#", "NEST#", "E##H#"];
      rows.forEach((r, j) => [...r].forEach((c, i) => {
        if (c === "#") return;
        rr(g, x + i * s + 2, y + j * s + 7, s - 4, s - 4, s * 0.14);
        g.fillStyle = "rgba(8,6,30,.4)";
        g.fill();
        rr(g, x + i * s + 2, y + j * s + 2, s - 4, s - 4, s * 0.14);
        g.fillStyle = j === 1 ? (i === 4 ? "#ffd84a" : "#cfe4ff") : "#fffdf6";
        g.fill();
        label(g, c, x + (i + 0.5) * s, y + (j + 0.55) * s, s * 0.66, "#241f33", "");
      }));
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
