import { Bits, Canvas2, disc, label, rr } from "../kit/two";
import { Deck, RED, felt, suit } from "../kit/cards";
import { clamp, ease, seeded, type Game, type Host } from "../kit/types";
import { INK } from "../kit/hud";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 84, root: 41, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, -1, 2, -1, 4, -1, -1, 3, -1, 2, -1, -1, 1, -1, -1], beat: "soft" };

const FELT: Record<string, string> = { classic: "#1f7a4d", ocean: "#1c5fa0", forest: "#2c6a3a", royal: "#4b2a86" };
/** Table of one deal. down and up are bottom card first. */
export interface Deal { stock: number[]; waste: number[]; home: number[]; down: number[][]; up: number[][] }
/** from: -1 waste, 0..6 column, 10..13 home. to: 0..6 column, 10..13 home. draw: turn the stock. */
export interface Step { from: number; n: number; to: number }
export const DRAW: Step = { from: -2, n: 0, to: -2 };
const R = (c: number) => c % 13, S = (c: number) => Math.floor(c / 13);
export const onto = (d: Deal, c: number, col: number) => {
  const u = d.up[col];
  return u.length ? RED(u[u.length - 1]) !== RED(c) && R(u[u.length - 1]) === R(c) + 1 : !d.down[col].length && R(c) === 12;
};
export function deal(seed: number): Deal {
  const r = seeded(seed), a = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  const d: Deal = { stock: [], waste: [], home: [0, 0, 0, 0], down: [], up: [] };
  for (let i = 0; i < 7; i++) {
    d.down.push(a.splice(0, i));
    d.up.push(a.splice(0, 1));
  }
  d.stock = a;
  return d;
}
export const copy = (d: Deal): Deal => ({ stock: [...d.stock], waste: [...d.waste], home: [...d.home], down: d.down.map((x) => [...x]), up: d.up.map((x) => [...x]) });
export function act(d: Deal, m: Step) {
  if (m === DRAW || m.from === -2) {
    if (d.stock.length) d.waste.push(d.stock.pop()!);
    else {
      d.stock = d.waste.reverse();
      d.waste = [];
    }
    return;
  }
  const cs = m.from === -1 ? [d.waste.pop()!] : m.from >= 10 ? [(m.from - 10) * 13 + --d.home[m.from - 10]] : d.up[m.from].splice(-m.n);
  if (m.to >= 10) d.home[m.to - 10]++;
  else d.up[m.to].push(...cs);
  if (m.from >= 0 && m.from < 7 && !d.up[m.from].length && d.down[m.from].length) d.up[m.from].push(d.down[m.from].pop()!);
}
/** Every move worth making, best first. */
export function ideas(d: Deal): Step[] {
  const out: [Step, number][] = [], safe = (c: number) => {
    const o = RED(c) ? [0, 3] : [1, 2];
    return R(c) < 2 || o.every((s) => d.home[s] >= R(c) - 1);
  };
  const w = d.waste[d.waste.length - 1];
  if (w !== undefined) {
    if (d.home[S(w)] === R(w)) out.push([{ from: -1, n: 1, to: 10 + S(w) }, safe(w) ? 99 : 52]);
    for (let t = 0; t < 7; t++) if (onto(d, w, t)) out.push([{ from: -1, n: 1, to: t }, 40 + (R(w) === 12 ? 4 : 0)]);
  }
  for (let f = 0; f < 7; f++) {
    const u = d.up[f];
    if (!u.length) continue;
    const top = u[u.length - 1];
    if (d.home[S(top)] === R(top)) out.push([{ from: f, n: 1, to: 10 + S(top) }, safe(top) ? 98 : u.length === 1 && d.down[f].length ? 75 : 30]);
    for (let t = 0; t < 7; t++) if (t !== f && onto(d, u[0], t) && !(R(u[0]) === 12 && !d.down[f].length)) out.push([{ from: f, n: u.length, to: t }, d.down[f].length ? 80 + d.down[f].length : 20]);
  }
  return out.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
export const solved = (d: Deal) => d.home.every((n) => n === 13);
/** Play a deal by rule of thumb with a dash of luck. Returns the moves if it works out. */
export function attempt(seed: number, luck: number): Step[] | null {
  const d = deal(seed), r = seeded(luck * 977 + seed), log: Step[] = [];
  let idle = 0;
  for (let i = 0; i < 420; i++) {
    if (solved(d)) return log;
    const ms = ideas(d).filter((m) => m.from < 0 || m.from >= 7 || d.down[m.from].length || m.to >= 10 || (r() < 0.08));
    const m = ms.length && !(r() < 0.07 && ms[0].from === -1) ? ms[r() < 0.86 ? 0 : Math.floor(r() * ms.length)] : DRAW;
    idle = m === DRAW ? idle + 1 : 0;
    if (idle > d.stock.length + d.waste.length + 2) return null;
    act(d, m);
    log.push(m);
  }
  return null;
}
/** The nth deal that is known to work out. */
export function winnable(n: number): { seed: number; log: Step[] } {
  for (let s = n * 1000; ; s++) for (let k = 0; k < 5; k++) {
    const log = attempt(s, k);
    if (log) return { seed: s, log };
  }
}

interface Look { x: number; y: number; tx: number; ty: number; flip: number; up: boolean; z: number; wait: number; vx: number; vy: number; rot: number }
export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), deck = new Deck();
  let d = deal(1), look: Look[] = [], cw = 60, x0 = 0, gap = 8, top = 64, t = 0, moves = 0, secs = 0, past: Deal[] = [], drag: { m: Step; cs: number[]; dx: number; dy: number; moved: boolean } | null = null, hint: Step | null = null, hintT = 0, script: Step[] = [], si = 0, pace = 0, done = false, party = 0, fly: number[] = [], finishing = false, hit: { id: string; x: number; y: number; w: number; h: number }[] = [], order = 0, used = 0;
  const colX = (i: number) => x0 + i * (cw + gap) + cw / 2, ch = () => cw * 1.42, topY = () => top + ch() / 2, colY = () => top + ch() + Math.max(12, cw * 0.2);
  function layout() {
    gap = clamp(cv.w * 0.012, 4, 16);
    top = 62;
    cw = Math.floor(Math.min((cv.w - gap * 8) / 7, (cv.h - top) / (cv.h > cv.w ? 5.2 : 4.6) / 1.0, 118));
    x0 = (cv.w - cw * 7 - gap * 6) / 2;
    aim(true);
  }
  /** Work out where every card belongs. */
  function aim(snap = false) {
    const put = (c: number, x: number, y: number, up: boolean, z: number) => {
      const l = look[c];
      if (!l) return;
      l.tx = x;
      l.ty = y;
      l.up = up;
      if (!(drag && drag.cs.includes(c))) l.z = z;
      if (snap) {
        l.x = x;
        l.y = y;
      }
    };
    d.stock.forEach((c, i) => put(c, colX(0) - Math.min(i, 8) * 0.35, topY() - Math.min(i, 8) * 0.5, false, i));
    d.waste.forEach((c, i) => put(c, colX(1) + Math.max(0, i - d.waste.length + 3) * cw * 0.28, topY(), true, 60 + i));
    d.home.forEach((n, s) => {
      for (let r = 0; r < n; r++) put(s * 13 + r, colX(3 + s), topY(), true, 100 + r);
    });
    for (let i = 0; i < 7; i++) {
      const a = d.down[i].length, b = d.up[i].length, room = cv.h - colY() - ch() - 10;
      let fd = cw * 0.16, fu = cw * 0.38;
      const need = a * fd + Math.max(0, b - 1) * fu;
      if (need > room) {
        const k = room / need;
        fd *= k;
        fu *= k;
      }
      d.down[i].forEach((c, k) => put(c, colX(i), colY() + ch() / 2 + k * fd, false, 200 + k));
      d.up[i].forEach((c, k) => put(c, colX(i), colY() + ch() / 2 + a * fd + k * fu, true, 230 + k));
    }
  }
  function doStep(m: Step, quiet = false) {
    past.push(copy(d));
    if (past.length > 400) past.shift();
    const c = m.from === -2 ? -1 : m.from === -1 ? d.waste[d.waste.length - 1] : m.from >= 10 ? -1 : d.up[m.from][d.up[m.from].length - 1], flips = m.from >= 0 && m.from < 7 && d.up[m.from].length === m.n && d.down[m.from].length;
    act(d, m);
    moves++;
    hint = null;
    aim();
    if (m.to >= 10) {
      const k = d.home[m.to - 10];
      h.sound.pop(k);
      look[c].z = 500 + order++;
      bits.burst(colX(3 + m.to - 10), topY(), ["#ffd23f", "#ffffff"], 9, 170, 3.5);
    } else if (!quiet) h.sound.noise(0.05, { f: 2400, vol: 0.16 });
    if (flips) h.sound.noise(0.06, { f: 3600, vol: 0.12 });
    if (solved(d) && !done) {
      done = true;
      party = 0;
      h.sound.winner();
      fly = Array.from({ length: 52 }, (_, i) => (i % 4) * 13 + 12 - Math.floor(i / 4));
    }
  }
  const ready = () => d.stock.length + d.waste.length === 0 && d.down.every((x) => !x.length);
  const can = (m: Step) => {
    const cs = m.from === -1 ? d.waste.slice(-1) : m.from >= 10 ? (d.home[m.from - 10] ? [(m.from - 10) * 13 + d.home[m.from - 10] - 1] : []) : d.up[m.from].slice(-m.n);
    if (!cs.length) return false;
    return m.to >= 10 ? cs.length === 1 && m.to - 10 === S(cs[0]) && d.home[S(cs[0])] === R(cs[0]) : onto(d, cs[0], m.to);
  };
  function grab(x: number, y: number): { m: Step; cs: number[] } | "stock" | null {
    const near = (cx: number, cy: number) => Math.abs(x - cx) < cw / 2 + gap / 2 && Math.abs(y - cy) < ch() / 2 + 4;
    if (near(colX(0), topY())) return "stock";
    if (d.waste.length && near(look[d.waste[d.waste.length - 1]].tx, topY())) return { m: { from: -1, n: 1, to: 0 }, cs: d.waste.slice(-1) };
    for (let s = 0; s < 4; s++) if (d.home[s] && near(colX(3 + s), topY())) return { m: { from: 10 + s, n: 1, to: 0 }, cs: [s * 13 + d.home[s] - 1] };
    for (let i = 0; i < 7; i++) for (let k = d.up[i].length - 1; k >= 0; k--) {
      const l = look[d.up[i][k]];
      if (near(l.tx, l.ty)) return { m: { from: i, n: d.up[i].length - k, to: 0 }, cs: d.up[i].slice(k) };
    }
    return null;
  }
  function best(m: Step): Step | null {
    const tos = [...(m.n === 1 && m.from < 10 ? [10, 11, 12, 13] : []), 0, 1, 2, 3, 4, 5, 6].map((to) => ({ ...m, to })).filter((q) => q.to !== m.from && can(q));
    // Prefer building on a card over filling an empty column.
    return tos.sort((a, b) => (b.to >= 10 ? 2 : d.up[b.to].length ? 1 : 0) - (a.to >= 10 ? 2 : d.up[a.to].length ? 1 : 0))[0] ?? null;
  }
  const button = (id: string, s: string, x: number, y: number, w: number, c = "") => {
    hit.push({ id, x, y, w, h: 40 });
    rr(cv.g, x, y, w, 40, 13);
    cv.g.fillStyle = c || INK;
    cv.g.fill();
    cv.g.lineWidth = 1.5;
    cv.g.strokeStyle = "rgba(255,255,255,.3)";
    cv.g.stroke();
    label(cv.g, s, x + w / 2, y + 21, 16, "#fff", "");
  };
  return {
    reset() {
      const w = winnable(h.auto && h.phase === "ready" ? 7 : h.level);
      script = w.log;
      si = 0;
      d = deal(w.seed);
      look = Array.from({ length: 52 }, () => ({ x: cv.w / 2, y: cv.h + 200, tx: 0, ty: 0, flip: 0, up: false, z: 0, wait: 0, vx: 0, vy: 0, rot: 0 }));
      deck.back = h.skin;
      past = [];
      moves = secs = party = t = order = used = 0;
      done = finishing = false;
      drag = hint = null;
      bits.list = [];
      layout();
      // Deal them out one by one.
      look.forEach((l) => {
        l.x = colX(0);
        l.y = topY();
      });
      let n = 0;
      for (let k = 0; k < 7; k++) for (let i = k; i < 7; i++) look[[...d.down[i], ...d.up[i]][k]].wait = n++ * 0.028;
      h.stat(`Deal ${h.level}`);
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      for (const l of look) {
        if (l.wait > 0) {
          if ((l.wait -= dt) <= 0) h.sound.noise(0.03, { f: 3000, vol: 0.06 });
          continue;
        }
        if (done && l.vx) continue;
        l.x += (l.tx - l.x) * ease(17, dt);
        l.y += (l.ty - l.y) * ease(17, dt);
        l.flip += ((l.up ? 1 : 0) - l.flip) * ease(13, dt);
      }
      if (done) {
        party += dt;
        const n = Math.min(52, Math.floor(party * 16));
        fly.slice(0, n).forEach((c, i) => {
          const l = look[c];
          if (!l.vx) {
            l.vx = ((i * 73) % 2 ? 1 : -1) * (90 + ((i * 37) % 200));
            l.vy = -120 - ((i * 53) % 260);
            l.z = 900 + i;
            l.flip = 1;
          }
          l.vy += 1250 * dt;
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          l.rot += l.vx * dt * 0.004;
          if (l.y > cv.h - ch() / 2 && l.vy > 0) {
            l.y = cv.h - ch() / 2;
            l.vy *= -0.78;
          }
        });
        if (party > 2.6) h.win(used ? 1 : moves < 150 ? 3 : moves < 210 ? 2 : 1, "All home!");
        return;
      }
      if (h.auto || finishing) {
        pace += dt;
        if (pace < (finishing ? 0.09 : 0.3) || (!finishing && t < 1.3)) return;
        pace = 0;
        if (finishing) {
          const m = ideas(d).find((q) => q.to >= 10);
          if (m) doStep(m, true);
          else finishing = false;
        } else if (si < script.length) doStep(script[si++]);
        return;
      }
      secs += dt;
      if (hintT > 0 && (hintT -= dt) <= 0) hint = null;
      const i = h.input;
      if (i.pressed) {
        const b = hit.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id;
        if (b === "undo") {
          const p = past.pop();
          if (p) {
            d = p;
            moves++;
            aim();
            h.sound.whoosh();
          }
          return;
        }
        if (b === "hint") {
          const m = ideas(d).find((q) => q.from < 0 || q.from > 6 || q.to >= 10 || d.down[q.from].length || R(d.up[q.from][0]) !== 12) ?? DRAW;
          hint = m;
          hintT = 2.4;
          if (m === DRAW && !d.stock.length && !d.waste.length) h.toast("Try Undo and another way");
          return;
        }
        if (b === "auto") {
          finishing = true;
          return;
        }
        const q = grab(i.x, i.y);
        if (q === "stock") {
          if (d.stock.length || d.waste.length) doStep(DRAW);
          return;
        }
        if (q) {
          drag = { ...q, dx: look[q.cs[0]].x - i.x, dy: look[q.cs[0]].y - i.y, moved: false };
          q.cs.forEach((c, k) => (look[c].z = 800 + k));
          h.sound.noise(0.03, { f: 3000, vol: 0.1 });
        }
      }
      if (i.hit("KeyZ")) {
        const p = past.pop();
        if (p) {
          d = p;
          aim();
        }
      }
      if (i.hit("Space") && (d.stock.length || d.waste.length) && !drag) doStep(DRAW);
      if (drag) {
        if (Math.hypot(i.x - i.sx, i.y - i.sy) > 8) drag.moved = true;
        if (drag.moved) drag.cs.forEach((c, k) => {
          look[c].tx = look[c].x = i.x + drag!.dx;
          look[c].ty = look[c].y = i.y + drag!.dy + k * cw * 0.38;
        });
        if (!i.down) {
          const { m, cs, moved } = drag, l = look[cs[0]];
          drag = null;
          let go: Step | null = null;
          if (moved) {
            let far = cw * 1.1;
            for (const to of [0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 13]) {
              const u = to < 10 ? d.up[to] : [], y = to >= 10 ? topY() : u.length ? look[u[u.length - 1]].ty : colY() + ch() / 2, dist = Math.hypot(l.x - colX(to >= 10 ? to - 7 : to), (l.y - y) * 0.6);
              if (to !== m.from && dist < far && can({ ...m, to })) {
                far = dist;
                go = { ...m, to };
              }
            }
          } else go = best(m);
          if (go) doStep(go);
          else {
            aim();
            if (!moved) {
              h.sound.tone(150, 0.08, { type: "square", vol: 0.05 });
              cs.forEach((c) => (look[c].x += 7));
            }
          }
        }
      }
      h.stat(`Deal ${h.level} · ${moves} moves`);
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      felt(g, cv.w, cv.h, FELT[h.skin] ?? FELT.classic);
      const slot = (x: number, y: number, s = -1, ring = false) => {
        rr(g, x - cw / 2, y - ch() / 2, cw, ch(), cw * 0.1);
        g.fillStyle = "rgba(0,0,0,.16)";
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = "rgba(255,255,255,.22)";
        g.stroke();
        g.globalAlpha = 0.25;
        if (s >= 0) suit(g, s, x, y, cw * 0.24, "#ffffff");
        if (ring) {
          g.strokeStyle = "#ffffff";
          g.lineWidth = cw * 0.07;
          g.beginPath();
          g.arc(x, y, cw * 0.2, 0.6, 5.7);
          g.stroke();
        }
        g.globalAlpha = 1;
      };
      slot(colX(0), topY(), -1, true);
      for (let s = 0; s < 4; s++) slot(colX(3 + s), topY(), s);
      for (let i = 0; i < 7; i++) slot(colX(i), colY() + ch() / 2);
      const hot = new Set<number>();
      if (hint && hint.from !== -2) (hint.from === -1 ? d.waste.slice(-1) : d.up[hint.from].slice(-hint.n)).forEach((c) => hot.add(c));
      const ids = look.map((_, i) => i).sort((a, b) => look[a].z - look[b].z);
      const held = drag?.moved ? drag.cs : [];
      for (const c of ids) {
        const l = look[c];
        if (l.y > cv.h + 250) continue;
        const moving = Math.hypot(l.tx - l.x, l.ty - l.y) > 4;
        deck.draw(g, c, l.x, l.y, cw, l.flip, { lift: held.includes(c) ? 1 : moving && !done ? 0.4 : 0, rot: l.rot, glow: hot.has(c) ? `rgba(255,214,60,${0.65 + Math.sin(t * 9) * 0.35})` : undefined });
      }
      if (hint) {
        const to = hint.from === -2 ? [colX(0), topY()] : hint.to >= 10 ? [colX(hint.to - 7), topY()] : [colX(hint.to), d.up[hint.to].length ? look[d.up[hint.to][d.up[hint.to].length - 1]].ty : colY() + ch() / 2];
        rr(g, to[0] - cw / 2 - 3, to[1] - ch() / 2 - 3, cw + 6, ch() + 6, cw * 0.12);
        g.lineWidth = 4;
        g.strokeStyle = `rgba(90,220,255,${0.65 + Math.sin(t * 9) * 0.35})`;
        g.stroke();
      }
      bits.draw(g);
      hit = [];
      if (h.phase === "play" && !h.auto && !done) {
        const y = cv.h - 48;
        if (ready() && !finishing) button("auto", "Finish for me", cv.w / 2 - 75, y, 150, "#e8452f");
        button("undo", "Undo", 10, y, 74);
        button("hint", "Hint", cv.w - 84, y, 74, "#2f8bff");
        if (d.stock.length) {
          disc(g, colX(0) + cw * 0.36, topY() + ch() * 0.4, cw * 0.17, "#ffd23f");
          label(g, String(d.stock.length), colX(0) + cw * 0.36, topY() + ch() * 0.41, cw * 0.19, "#3a2a10", "");
        }
      }
    },
    poster() {
      const w = winnable(3);
      d = deal(w.seed);
      w.log.slice(0, Math.floor(w.log.length * 0.55)).forEach((m) => act(d, m));
      cw = Math.min(cv.w / 5.1, cv.h / 3.1);
      gap = cw * 0.08;
      x0 = (cv.w - cw * 7 - gap * 6) / 2;
      top = -cw * 0.2;
      look.forEach((l) => {
        l.rot = l.vx = 0;
        l.wait = 0;
      });
      done = false;
      drag = null;
      aim(true);
      look.forEach((l) => (l.flip = l.up ? 1 : 0));
      const f = [12, 25, 38, 51];
      f.forEach((c, i) => {
        const l = look[c];
        l.x = cv.w * 0.5 + (i - 1.5) * cw * 0.62;
        l.y = cv.h * 0.66 + Math.abs(i - 1.5) * cw * 0.1;
        l.rot = (i - 1.5) * 0.17;
        l.flip = 1;
        l.z = 990 + i;
      });
      this.draw(0);
    },
    resize(w, hh, dp) {
      cv.resize(w, hh, dp);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
