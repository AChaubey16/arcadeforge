import { Bits, Canvas2, disc, rr, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { ICONS } from "../kit/icons";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { clamp, ease, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 94, root: 41, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 4, -1, 2, -1, -1, 5, -1, 4, -1, 2, -1, -1, 0, -1], beat: "soft" };

const SLOTS = 7;
/** Tile face, tile edge, scenery. */
const SKIN: Record<string, [string, string, Theme[]]> = { classic: ["#fffaf0", "#3fae6a", [PLACES.meadow, PLACES.beach, PLACES.snow, PLACES.dusk, PLACES.desert]], ocean: ["#f2fcff", "#1f86d8", [PLACES.beach, PLACES.deep]], candy: ["#fff6fb", "#e8569a", [PLACES.candy]], gold: ["#fff8e0", "#d89a1a", [PLACES.night, PLACES.desert]] };
/** Half-tile positions, so a tile can rest on up to four others. */
interface Spot { x: number; y: number; z: number }
interface Tile extends Spot { k: number; px: number; py: number; s: number; at: "pile" | "tray" | "side" | "gone"; to: number[]; out: number; shake: number }

function layout(lv: number, r: () => number): Spot[] {
  const want = Math.min(81, 18 + Math.floor((lv - 1) * 1.2) * 3), deep = lv < 4 ? 2 : lv < 12 ? 3 : lv < 30 ? 4 : 5, wide = lv < 6 ? 4 : lv < 20 ? 5 : 6, kind = Math.floor(r() * 4), out: Spot[] = [];
  const has = (q: Spot) => out.some((p) => p.z === q.z && Math.abs(p.x - q.x) < 2 && Math.abs(p.y - q.y) < 2);
  for (let guard = 0; out.length < want && guard < 9000; guard++) {
    const z = Math.floor(r() ** 1.25 * deep), o = z % 2, X = Math.floor(r() * (wide - o)) * 2 + o, Y = Math.floor(r() * (wide - o)) * 2 + o, mx = (wide - 1) * 2 - X, q = { x: X, y: Y, z };
    // Shapes: full, diamond, ring and two towers.
    const cx = Math.abs(X - (wide - 1)), cy = Math.abs(Y - (wide - 1));
    if (guard < 6000 && ((kind === 1 && cx + cy > wide + 1) || (kind === 2 && Math.max(cx, cy) < 2 && z < 2) || (kind === 3 && cx < 1.5))) continue;
    for (const p of [q, { ...q, x: mx }]) if (out.length < want && !has(p)) out.push(p);
  }
  while (out.length % 3) out.pop();
  return out;
}
const over = (a: Spot, b: Spot) => a.z > b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
/** Play the level backwards in a random order and hand out pictures so that the tray never fills up. */
export function make(lv: number): { spots: Spot[]; kinds: number[]; order: number[] } {
  const r = seeded(lv * 53 + 7), spots = layout(lv, r), n = spots.length, kinds = Array<number>(n).fill(-1), order: number[] = [], left = new Set(spots.map((_, i) => i)), K = clamp(4 + Math.floor(lv / 3), 5, ICONS.length), most = lv < 5 ? 2 : 3, open: { k: number; n: number }[] = [];
  let started = 0;
  while (left.size) {
    const free = [...left].filter((i) => ![...left].some((j) => over(spots[j], spots[i]))), i = free[Math.floor(r() * free.length)];
    left.delete(i);
    order.push(i);
    // Never more than three pictures open at once: that is six tiles at most, and the next one clears three.
    const may = started < n / 3 && open.length < most;
    let o = open[Math.floor(r() * open.length)];
    if (!o || (may && r() < (lv < 20 ? 0.4 : 0.65))) {
      let k = Math.floor(r() * K);
      for (let t = 0; t < K && open.some((q) => q.k === k); t++) k = (k + 1) % K;
      o = { k, n: 0 };
      open.push(o);
      started++;
    }
    kinds[i] = o.k;
    if (++o.n === 3) open.splice(open.indexOf(o), 1);
  }
  return { spots, kinds, order };
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons(), land = new Scenery(PLACES.meadow, 4);
  let tiles: Tile[] = [], order: number[] = [], tray: Tile[] = [], hist: Tile[] = [], t = 0, pace = 0, done = 0, lost = 0, used = 0, have = { undo: 3, mix: 2, lift: 1 }, mx = 1, my = 1, intro = 0, combo = 0;
  const pile = () => tiles.filter((q) => q.at === "pile"), covered = (q: Tile) => q.at === "pile" && tiles.some((p) => p.at === "pile" && over(p, q));
  function area() {
    const wide = cv.w > cv.h * 1.1, ts = Math.min((cv.w - 30) / SLOTS, wide ? 58 : 62), bare = h.clean, ty = cv.h - ts / 2 - (wide || bare ? 16 : 78), top = bare ? 10 : 62, bottom = ty - ts / 2 - (wide || bare ? 22 : 84), side = wide && !bare ? 190 : 16, s = Math.min((cv.w - side) / (mx / 2 + 1), (bottom - top) / (my / 2 + 1.25), 74);
    return { wide, ts, ty, tx: (i: number) => cv.w / 2 + (i - (SLOTS - 1) / 2) * ts, s, x: cv.w / 2 - (mx / 4) * s, y: (top + bottom) / 2 - (my / 4) * s + s * 0.1, sy: ty - ts - 12, bottom };
  }
  function place() {
    const A = area();
    let side = 0;
    for (const q of tiles) {
      let tx = q.px, ty = q.py, ts = q.s;
      if (q.at === "pile") [tx, ty, ts] = [A.x + (q.x / 2) * A.s, A.y + (q.y / 2) * A.s - q.z * A.s * 0.1, A.s];
      else if (q.at === "tray") [tx, ty, ts] = [A.tx(tray.indexOf(q)), A.ty, A.ts * 0.94];
      else if (q.at === "side") [tx, ty, ts] = [cv.w / 2 + (side++ - 1) * A.ts, A.sy, A.ts * 0.9];
      q.to = [tx, ty, ts];
    }
  }
  function take(q: Tile) {
    if (tray.length >= SLOTS) return;
    q.at = "tray";
    const last = tray.map((p) => p.k).lastIndexOf(q.k);
    tray.splice(last >= 0 ? last + 1 : tray.length, 0, q);
    hist.push(q);
    h.sound.tone(380 + tray.length * 40, 0.06, { type: "triangle", vol: 0.2 });
    h.sound.noise(0.04, { f: 2400, vol: 0.16 });
  }
  const settled = (q: Tile) => Math.hypot(q.px - area().tx(tray.indexOf(q)), q.py - area().ty) < 5;
  return {
    reset() {
      const L = make(h.level || 1);
      order = [...L.order];
      mx = Math.max(...L.spots.map((q) => q.x));
      my = Math.max(...L.spots.map((q) => q.y));
      tiles = L.spots.map((q, i) => ({ ...q, k: L.kinds[i], px: cv.w / 2 + Math.sin(i * 2.4) * cv.w * 0.7, py: -90 - q.z * 50 - (i % 9) * 16, s: 60, at: "pile", to: [0, 0, 60], out: 0, shake: 0 }));
      tray = [];
      hist = [];
      have = { undo: 3, mix: 2, lift: 1 };
      bits.list = [];
      t = pace = done = lost = used = intro = combo = 0;
      place();
      h.sound.whoosh();
    },
    update(dt) {
      t += dt;
      intro += dt;
      bits.update(dt);
      place();
      for (const q of tiles) {
        if (q.at === "gone") {
          q.out = Math.min(1, q.out + dt * 4.5);
          continue;
        }
        const [tx, ty, ts] = q.to, e = ease(intro < 1.2 ? 5 + q.z : 15, dt);
        q.px += (tx - q.px) * e;
        q.py += (ty - q.py) * e;
        q.s += (ts - q.s) * e;
        q.shake = Math.max(0, q.shake - dt * 3);
      }
      // Three the same leave together once they have arrived.
      for (const q of tray) {
        const three = tray.filter((p) => p.k === q.k);
        if (three.length < 3 || !three.every(settled)) continue;
        three.slice(0, 3).forEach((p) => {
          p.at = "gone";
          bits.burst(p.px, p.py, ["#ffd23f", "#ffffff", "#ff8ac4"], 8, 190, 4.5, { life: 0.6, grav: 120 });
        });
        tray = tray.filter((p) => p.at !== "gone");
        hist = hist.filter((p) => p.at !== "gone");
        h.sound.coin(combo++ % 9);
        h.coin(1);
        break;
      }
      if (done) {
        if ((done += dt) > 1.3) h.win(used === 0 ? 3 : used < 3 ? 2 : 1, "Table cleared!");
        return;
      }
      if (lost) {
        if ((lost += dt) > 0.9) {
          lost = 0;
          h.over("The tray is full");
        }
        return;
      }
      const left = tiles.filter((q) => q.at !== "gone").length;
      h.stat(`${left} left`);
      if (!left) {
        done = 0.01;
        h.sound.winner();
        for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 15, 340, 7, { kind: "chip", life: 1.4 });
        return;
      }
      if (tray.length >= SLOTS && !tray.some((q) => tray.filter((p) => p.k === q.k).length > 2)) {
        lost = 0.01;
        cv.shake = 8;
        h.sound.thud(1);
        return;
      }
      if (h.auto) {
        if (intro < 1.2 || (pace += dt) < 0.38) return;
        pace = 0;
        const i = order.shift();
        if (i !== undefined) take(tiles[i]);
        return;
      }
      const i = h.input;
      if (!i.pressed && !i.hit("KeyZ")) return;
      const b = i.hit("KeyZ") ? "undo" : btn.at(i.x, i.y);
      if (b === "undo") {
        const q = hist.pop();
        if (!q || !have.undo) return void (q && hist.push(q));
        have.undo--;
        used++;
        tray.splice(tray.indexOf(q), 1);
        q.at = "pile";
        h.sound.whoosh();
        return;
      }
      if (b === "mix") {
        if (!have.mix) return;
        have.mix--;
        used++;
        const p = pile(), ks = p.map((q) => q.k).sort(() => Math.random() - 0.5);
        p.forEach((q, j) => {
          q.k = ks[j];
          q.shake = 1;
        });
        h.sound.noise(0.4, { f: 1800, vol: 0.25 });
        return;
      }
      if (b === "lift") {
        if (!have.lift || tray.length < 3 || tiles.some((q) => q.at === "side")) return;
        have.lift--;
        used++;
        tray.splice(0, 3).forEach((q) => (q.at = "side"));
        hist = hist.filter((q) => q.at === "tray");
        h.sound.whoosh();
        return;
      }
      const hit = tiles.filter((q) => (q.at === "pile" || q.at === "side") && Math.abs(i.x - q.px) < q.s * 0.49 && Math.abs(i.y - q.py) < q.s * 0.52).sort((a, c) => (c.at === "side" ? 99 : c.z) - (a.at === "side" ? 99 : a.z))[0];
      if (!hit) return;
      if (covered(hit)) {
        hit.shake = 1;
        h.sound.tone(160, 0.08, { type: "square", vol: 0.04 });
        return;
      }
      if (hit.at === "side") hist = hist.filter((q) => q !== hit);
      take(hit);
    },
    draw(dt) {
      const g = cv.g, [face, edge, lands] = SKIN[h.skin] ?? SKIN.classic, A = area(), lv = h.level || 1;
      cv.begin(dt);
      land.set(lands[Math.floor((lv - 1) / 4) % lands.length], 4 + Math.floor((lv - 1) / 4));
      land.draw(cv, t * 5, t);
      vignette(cv, 0.35);
      // Tray.
      const W = A.ts * SLOTS + 16;
      rr(g, cv.w / 2 - W / 2, A.ty - A.ts / 2 - 4, W, A.ts + 16, 18);
      g.fillStyle = "#5e3a22";
      g.fill();
      rr(g, cv.w / 2 - W / 2, A.ty - A.ts / 2 - 9, W, A.ts + 16, 18);
      g.fillStyle = tray.length >= 6 ? "#c8553a" : "#a8703f";
      g.fill();
      for (let i = 0; i < SLOTS; i++) {
        rr(g, A.tx(i) - A.ts * 0.46, A.ty - A.ts * 0.47, A.ts * 0.92, A.ts * 0.94, 11);
        g.fillStyle = "rgba(50,24,8,.35)";
        g.fill();
      }
      const one = (q: Tile, dark: boolean) => {
        const s = q.s * (1 - q.out), d = s * 0.1, x = q.px + Math.sin(q.shake * 26) * q.shake * 5, y = q.py, w = s * 0.95;
        if (s < 2) return;
        rr(g, x - w / 2 + s * 0.02, y - w / 2 + d * 1.9, w, w, s * 0.17);
        g.fillStyle = "rgba(20,12,30,.28)";
        g.fill();
        rr(g, x - w / 2, y - w / 2 + d, w, w, s * 0.17);
        g.fillStyle = shade(edge, -0.12);
        g.fill();
        rr(g, x - w / 2, y - w / 2, w, w, s * 0.17);
        g.fillStyle = face;
        g.fill();
        g.lineWidth = Math.max(1, s * 0.022);
        g.strokeStyle = shade(face, -0.13);
        g.stroke();
        g.save();
        g.translate(x, y);
        ICONS[q.k](g, s * 0.33);
        g.restore();
        if (dark) {
          rr(g, x - w / 2, y - w / 2, w, w + d, s * 0.17);
          g.fillStyle = "rgba(28,18,58,.48)";
          g.fill();
        }
      };
      const p = pile().sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
      p.forEach((q) => one(q, covered(q)));
      tiles.filter((q) => q.at === "side" || q.at === "tray" || (q.at === "gone" && q.out < 1)).forEach((q) => one(q, false));
      bits.draw(g);
      btn.clear();
      if (h.clean || h.phase !== "play" || h.auto || done) return;
      const list: [string, string, number, string][] = [["undo", "Undo", have.undo, "#2f8bff"], ["mix", "Mix", have.mix, "#b04bff"], ["lift", "Lift 3", have.lift, "#ff8a2a"]];
      list.forEach(([id, name, c, col], i) => {
        const w = A.wide ? 86 : (cv.w - 40) / 3, x = A.wide ? cv.w - 96 : 10 + i * (w + 10), y = A.wide ? 74 + i * 62 : cv.h - 58;
        btn.add(cv, id, name, x, y, w, 48, c ? col : "");
        if (c) {
          disc(g, x + w - 6, y + 4, 12, "#ffffff");
          g.fillStyle = "#2b2350";
          g.font = "700 14px sans-serif";
          g.textAlign = "center";
          g.fillText(String(c), x + w - 6, y + 5);
        }
      });
    },
    poster() {
      const [face, edge] = SKIN.classic, g = cv.g, s = Math.min(cv.w, cv.h) * 0.36, X = cv.w / 2, Y = cv.h / 2;
      cv.begin(0);
      cv.sky([[0, "#8fe06a"], [1, "#2f9a5a"]]);
      for (const [dx, dy, k] of [[-1.02, -0.95, 3], [0, -0.95, 0], [1.02, -0.95, 10], [-1.02, 0.08, 11], [1.02, 0.08, 4], [-0.52, 1.02, 5], [0.52, 1.02, 1], [0, 0.0, 6]]) {
        const x = X + dx * s, y = Y + dy * s, w = s * 0.97, d = s * 0.1;
        rr(g, x - w / 2, y - w / 2 + d * 2, w, w, s * 0.17);
        g.fillStyle = "rgba(10,40,20,.3)";
        g.fill();
        rr(g, x - w / 2, y - w / 2 + d, w, w, s * 0.17);
        g.fillStyle = shade(edge, -0.25);
        g.fill();
        rr(g, x - w / 2, y - w / 2, w, w, s * 0.17);
        g.fillStyle = face;
        g.fill();
        g.save();
        g.translate(x, y);
        ICONS[k](g, s * 0.34);
        g.restore();
      }
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
