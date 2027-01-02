import { Bits, Canvas2, label, rr, shade } from "../kit/two";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { clamp, pick, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { ANSWERS, WORDS } from "./word-list";

export const music: Track = { bpm: 88, root: 41, mood: "major", chords: [0, 5, 1, 4], lead: [0, -1, 2, -1, 4, 5, -1, 4, -1, 2, -1, -1, 1, -1, 2, -1], beat: "soft" };

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", ">ZXCVBNM<"];
/** right place, in the word, not in the word */
const SKIN: Record<string, { land: Theme; c: [string, string, string] }> = { classic: { land: PLACES.dusk, c: ["#22b573", "#ffb01f", "#5b5578"] }, ocean: { land: PLACES.deep, c: ["#19c0c9", "#ff8a4a", "#3f5f8f"] }, berry: { land: PLACES.candy, c: ["#8a5bff", "#ff6fae", "#7b6f86"] }, forest: { land: PLACES.meadow, c: ["#2f9a4f", "#f0a51c", "#5f6b62"] } };
export function marks(guess: string, word: string): number[] {
  const left = [...word], out = Array(5).fill(2);
  [...guess].forEach((c, i) => {
    if (word[i] === c) {
      out[i] = 0;
      left[i] = "";
    }
  });
  [...guess].forEach((c, i) => {
    if (out[i] === 0) return;
    const k = left.indexOf(c);
    if (k >= 0) {
      out[i] = 1;
      left[k] = "";
    }
  });
  return out;
}
const known = (w: string) => {
  for (let i = WORDS.indexOf(w); i >= 0; i = WORDS.indexOf(w, i + 1)) if (i % 5 === 0) return true;
  return ANSWERS.includes(w);
};

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.dusk, 41);
  let word = "apple", rows: { w: string; m: number[]; t: number }[] = [], cur = "", keys = new Map<string, number>(), t = 0, shake = 0, next = 0, score = 0, streak = 0, used: string[] = [], over = false, s = 50, bx = 0, by = 0, kw = 30, kh = 46, ky = 0, pad: { k: string; x: number; y: number; w: number; h: number }[] = [], pool: string[] = [], pace = 0, plan = "", popT: number[] = [], hints = 2, shown: number[] = [], jump = 0;
  function layout() {
    const wide = cv.w > cv.h * 1.25;
    kw = Math.min(wide ? 44 : 58, (Math.min(cv.w, wide ? cv.w * 0.5 : 560) - 12) / 10 - 5);
    kh = clamp(cv.h * 0.075, 34, 56);
    if (wide) {
      s = Math.min((cv.h - 84) / 6 - 6, 66);
      bx = cv.w * 0.25 - (s * 5 + 24) / 2 + 10;
      by = 62 + (cv.h - 72 - (s + 6) * 6) / 2;
      ky = cv.h / 2 - kh * 1.1;
    } else {
      ky = cv.h - (kh + 7) * 3 - 12;
      s = Math.min((cv.w - 60) / 5 - 6, (ky - 126) / 6 - 6, 66);
      bx = (cv.w - s * 5 - 24) / 2;
      by = 62 + (ky - 114 - (s + 6) * 6) / 2;
    }
  }
  const fresh = () => {
    const left = ANSWERS.filter((w) => !used.includes(w));
    word = pick(left.length ? left : ANSWERS);
    used.push(word);
    rows = [];
    cur = "";
    keys = new Map();
    shown = [];
    pool = ANSWERS;
    plan = "";
  };
  function enter() {
    if (cur.length < 5) return bad("Five letters, please");
    if (!known(cur)) return bad("Not in the word list");
    if (rows.some((r) => r.w === cur)) return bad("You tried that one");
    rows.push({ w: cur, m: marks(cur, word), t: 0 });
    cur = "";
    h.sound.whoosh();
  }
  const bad = (m: string) => {
    shake = 1;
    h.toast(m);
    h.sound.tone(150, 0.14, { type: "square", vol: 0.06 });
  };
  const type = (c: string) => {
    if (cur.length < 5 && rows.length < 6) {
      cur += c.toLowerCase();
      popT[cur.length - 1] = 1;
      h.sound.tone(420 + cur.length * 40, 0.04, { type: "sine", vol: 0.2 });
    }
  };
  function settle() {
    const r = rows[rows.length - 1];
    [...r.w].forEach((c, i) => keys.set(c, Math.min(keys.get(c) ?? 9, r.m[i])));
    pool = pool.filter((w) => rows.every((q) => marks(q.w, w).join() === q.m.join()));
    if (r.w === word) {
      const gain = (7 - rows.length) * 100 + streak * 50;
      streak++;
      score += gain;
      h.score(score);
      h.coin(7 - rows.length);
      h.toast(["Genius!", "Brilliant!", "Great!", "Nice!", "Good!", "Phew!"][rows.length - 1], true);
      bits.text(bx + s * 2.5 + 12, by - 6, `+${gain}`, "#ffd23f", 32);
      for (let i = 0; i < 5; i++) bits.burst(bx + (i + 0.5) * (s + 6), by + (rows.length - 0.5) * (s + 6), ["#ffd23f", "#ffffff", "#ff6fae", "#4fd1ff"], 14, 320, 6, { kind: "chip", life: 1.2 });
      h.sound.winner();
      jump = 1;
      next = 1.9;
    } else if (rows.length === 6) {
      over = true;
      h.over(`The word was ${word.toUpperCase()}`);
    }
  }
  return {
    reset() {
      used = [];
      score = streak = t = shake = next = pace = jump = 0;
      hints = 2;
      over = false;
      bits.list = [];
      popT = Array(5).fill(0);
      fresh();
      layout();
      h.score(0);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      shake = Math.max(0, shake - dt * 2.5);
      jump = Math.max(0, jump - dt * 0.9);
      popT = popT.map((p) => Math.max(0, p - dt * 6));
      const r = rows[rows.length - 1];
      if (r && r.t < 1.6) {
        const was = r.t;
        r.t += dt * (h.auto ? 1.8 : 1.15);
        for (let i = 0; i < 5; i++) if (was < i * 0.22 + 0.18 && r.t >= i * 0.22 + 0.18) h.sound.pop(r.m[i] === 0 ? 7 + i : r.m[i] === 1 ? 3 : 0);
        if (was < 1.3 && r.t >= 1.3) settle();
        return;
      }
      if (over) return;
      if (next > 0) {
        if ((next -= dt) <= 0) fresh();
        return;
      }
      h.stat(`Word ${streak + 1}`);
      if (h.auto) {
        pace += dt;
        if (pace < 0.13) return;
        pace = 0;
        if (!plan) plan = rows.length ? pick(pool.length ? pool : [word]) : pick(["crane", "slate", "audio", "train"]);
        if (cur.length < 5) type(plan[cur.length]);
        else {
          enter();
          plan = "";
        }
        return;
      }
      const i = h.input;
      for (const c of ROWS.join("")) if (c !== ">" && c !== "<" && i.hit(`Key${c}`)) type(c);
      if (i.hit("Enter", "NumpadEnter")) enter();
      if (i.hit("Backspace")) cur = cur.slice(0, -1);
      if (!i.pressed) return;
      const k = pad.find((q) => i.x >= q.x - 2.5 && i.x <= q.x + q.w + 2.5 && i.y >= q.y - 3 && i.y <= q.y + q.h + 3)?.k;
      if (!k) return;
      if (k === ">") enter();
      else if (k === "<") cur = cur.slice(0, -1);
      else if (k === "?") {
        const o = [0, 1, 2, 3, 4].filter((q) => !shown.includes(q) && !rows.some((x) => x.m[q] === 0));
        if (hints > 0 && o.length) {
          hints--;
          shown.push(pick(o));
          h.sound.winner();
        }
      } else type(k);
    },
    draw(dt) {
      const g = cv.g, L = SKIN[h.skin] ?? SKIN.classic;
      cv.begin(dt);
      land.set(L.land, 41);
      land.draw(cv, t * 8, t);
      vignette(cv, 0.35);
      const tile = (x: number, y: number, c: string, bg: string, line: string, ink: string, k = 1, ky2 = 1) => {
        g.save();
        g.translate(x + s / 2, y + s / 2);
        g.scale(k, k * Math.max(0.03, ky2));
        rr(g, -s / 2, -s / 2 + 3, s, s, s * 0.2);
        g.fillStyle = "rgba(16,10,40,.35)";
        g.fill();
        rr(g, -s / 2, -s / 2, s, s, s * 0.2);
        g.fillStyle = bg;
        g.fill();
        if (line) {
          g.lineWidth = 2.5;
          g.strokeStyle = line;
          g.stroke();
        } else {
          rr(g, -s * 0.42, -s * 0.44, s * 0.84, s * 0.2, s * 0.1);
          g.fillStyle = "rgba(255,255,255,.22)";
          g.fill();
        }
        if (c) label(g, c.toUpperCase(), 0, s * 0.05, s * 0.66, ink, "");
        g.restore();
      };
      rr(g, bx - 12, by - 12, (s + 6) * 5 + 18, (s + 6) * 6 + 18, 22);
      g.fillStyle = "rgba(24,16,56,.42)";
      g.fill();
      for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) {
        const r = rows[y], live = y === rows.length && !next, px = bx + x * (s + 6) + (live ? Math.sin(shake * 26) * shake * 9 : 0);
        let py = by + y * (s + 6);
        if (r) {
          const q = clamp((r.t - x * 0.22) / 0.36, 0, 1), up = q >= 0.5;
          if (jump > 0 && y === rows.length - 1) py -= Math.max(0, Math.sin(clamp((1 - jump) * 3.2 - x * 0.28, 0, 1) * Math.PI)) * s * 0.34;
          tile(px, py, r.w[x], up ? L.c[r.m[x]] : "rgba(255,255,255,.16)", up ? "" : "rgba(255,255,255,.6)", "#fff", 1, Math.abs(Math.cos(q * Math.PI)));
        } else if (live && cur[x]) tile(px, py, cur[x], "rgba(255,255,255,.18)", "#ffffff", "#fff", 1 + popT[x] * 0.14);
        else if (live && shown.includes(x)) tile(px, py, word[x], "rgba(255,255,255,.08)", L.c[0], shade(L.c[0], 0.35));
        else tile(px, py, "", "rgba(255,255,255,.08)", live && x === cur.length ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.18)", "");
      }
      pad = [];
      if (!h.clean) {
        const cx = cv.w > cv.h * 1.25 ? cv.w * 0.7 : cv.w / 2, key = (k: string, x: number, y: number, w: number, txt: string, c: string, ink = "#2b2350") => {
          pad.push({ k, x, y, w, h: kh });
          rr(g, x, y + 3, w, kh, 9);
          g.fillStyle = "rgba(16,10,40,.4)";
          g.fill();
          rr(g, x, y, w, kh, 9);
          g.fillStyle = c;
          g.fill();
          label(g, txt, x + w / 2, y + kh * 0.54, txt.length > 1 ? Math.min(15, w / txt.length / 0.6) : Math.min(22, kw * 0.62), ink, "");
        };
        ROWS.forEach((row, y) => {
          const big = kw * 1.55, W = [...row].reduce((a, c) => a + (c === ">" || c === "<" ? big : kw) + 5, -5);
          let x = cx - W / 2;
          for (const c of row) {
            const w = c === ">" || c === "<" ? big : kw, m = keys.get(c.toLowerCase());
            key(c, x, ky + y * (kh + 7), w, c === ">" ? "Enter" : c === "<" ? "Del" : c, c === ">" ? "#2f8bff" : m === undefined ? "#f6f3ff" : L.c[m], c === ">" || m !== undefined ? "#ffffff" : "#2b2350");
            x += w + 5;
          }
        });
        if (h.phase === "play" && !h.auto) key("?", cx - 62, ky - kh - 10, 124, `Show a letter ${hints}`, hints ? "#ffb01f" : "#b9b2cf");
      }
      bits.draw(g);
    },
    poster() {
      word = "crown";
      rows = ["cloud", "crane", "crown"].map((w) => ({ w, m: marks(w, word), t: 2 }));
      next = 1;
      jump = 0;
      s = Math.min(cv.w / 5.9, cv.h / 3.9);
      bx = (cv.w - (s + 6) * 5) / 2;
      by = (cv.h - (s + 6) * 3) / 2;
      bits.list = [];
      const c = h.clean;
      h.clean = true;
      this.draw(0);
      h.clean = c;
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
