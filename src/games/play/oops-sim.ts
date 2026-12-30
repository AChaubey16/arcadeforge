/**
 * Pure rules for Oops Level: no drawing, no randomness, fixed 60 Hz steps.
 * scripts/solve-oops.ts searches this to prove every level can be finished.
 */
export type Rect = [x: number, y: number, w: number, h: number];
interface Move {
  /** Player overlapping this rect starts the move. */
  when: Rect;
  by: [number, number];
  secs: number;
  wait?: number;
}
export interface Ent {
  k: "solid" | "spike" | "door" | "fake" | "flip";
  r: Rect;
  /** Spike direction, for drawing. */
  dir?: "up" | "down" | "right";
  moves?: Move[];
}
export interface Level {
  name: string;
  start: [number, number];
  ents: Ent[];
}
export const GW = 26;
export const GH = 14;
const F = 11; // floor height
const floor = (x: number, w: number): Ent => ({ k: "solid", r: [x, F, w, 3] });
const block = (r: Rect, moves?: Move[]): Ent => ({ k: "solid", r, moves });
const spikes = (x: number, w: number, y = F - 0.7): Ent => ({ k: "spike", r: [x, y, w, 0.7], dir: "up" });
const popup = (x: number, w: number, from: number, wait = 0): Ent => ({ k: "spike", r: [x, F + 0.1, w, 0.7], dir: "up", moves: [{ when: [from, 0, 26 - from, 14], by: [0, -0.8], secs: 0.09, wait }] });
const door = (x: number, y = F - 1.8, moves?: Move[]): Ent => ({ k: "door", r: [x, y, 1.2, 1.8], moves });
const right = (x: number): Rect => [x, 0, GW - x, GH];
const stal = (x: number, from: number, wait = 0): Ent => ({ k: "spike", r: [x, 1, 1, 1.3], dir: "down", moves: [{ when: right(from), by: [0, 14], secs: 0.62, wait }] });

export const LEVELS: Level[] = [
  { name: "Just walk to the door", start: [2, 10], ents: [floor(0, 13), floor(16, 10), block([13, F, 3, 3], [{ when: right(12.3), by: [0, 9], secs: 0.45 }]), door(23)] },
  { name: "Nice flat floor", start: [2, 10], ents: [floor(0, 26), popup(8, 1.4, 6.3), popup(14, 1.4, 12.6), popup(19.4, 1, 17.2, 0.12), door(23)] },
  { name: "The door is shy", start: [2, 10], ents: [floor(0, 26), spikes(12, 1), door(21, F - 1.8, [{ when: right(18.6), by: [-19, 0], secs: 0.55 }]), { k: "spike", r: [7, F + 0.1, 1.4, 0.7], dir: "up", moves: [{ when: right(18.6), by: [0, -0.8], secs: 0.1 }] }] },
  { name: "Mind your head", start: [2, 10], ents: [floor(0, 26), block([7, -5, 3, 8], [{ when: right(6.4), by: [0, 8], secs: 0.34 }, { when: right(0), by: [0, -8], secs: 0.8, wait: 0.5 }]), block([14, -5, 3, 8], [{ when: right(14.4), by: [0, 8], secs: 0.5 }]), popup(18.5, 1.2, 17), door(23)] },
  { name: "Platform with opinions", start: [2, 10], ents: [floor(0, 8), floor(18, 8), { k: "spike", r: [8, 13, 10, 0.7], dir: "up" }, block([10, 10.6, 3, 0.6], [{ when: [8.2, 0, 18, 14], by: [2.4, 0], secs: 0.5 }]), popup(19.6, 1.2, 17.4), door(23)] },
  { name: "Left is the new right", start: [2, 10], ents: [floor(0, 11), floor(13.4, 12.6), { k: "flip", r: [6, 0, 0.6, 14] }, spikes(17, 1), door(23)] },
  { name: "Do not look back", start: [4, 10], ents: [{ k: "spike", r: [-2, 0, 2, 14], dir: "right", moves: [{ when: right(5), by: [30, 0], secs: 5 }] }, floor(0, 9), floor(11.6, 5), floor(19.4, 7), spikes(13.6, 0.8), block([16.6, F, 2.8, 3], [{ when: right(15.6), by: [0, 9], secs: 0.5 }]), door(23.6)] },
  { name: "Pick a door", start: [2, 10], ents: [floor(0, 26), { k: "fake", r: [13, F - 1.8, 1.2, 1.8], moves: [{ when: right(18), by: [6, 0], secs: 0.9 }] }, block([16, 8.2, 3, 0.6]), door(23, F - 1.8, [{ when: right(20.6), by: [-5.6, -2.8], secs: 0.5 }])] },
  { name: "Wobbly stairs", start: [1.6, 10], ents: [floor(0, 5), { k: "spike", r: [5, 13, 21, 0.7], dir: "up" }, ...[0, 1, 2, 3].map((i) => block([6 + i * 4, 9.6 - i * 1.3, 2.2, 0.6], [{ when: [6 + i * 4, 7.6 - i * 1.3, 2.2, 2.1], by: [0, 9], secs: 0.8, wait: 0.22 }])), block([22, 6.4, 4, 0.8]), door(24, 4.6)] },
  { name: "Weather warning", start: [1.6, 10], ents: [floor(0, 26), stal(6, 4.4), stal(9.4, 7.2), stal(10.6, 7.6, 0.25), stal(14, 12.4), stal(17, 15.2, 0.3), popup(19.6, 1.2, 18), door(23)] },
  { name: "Backwards and chased", start: [4, 10], ents: [{ k: "flip", r: [3.2, 0, 0.6, 14] }, { k: "flip", r: [15, 0, 0.6, 14] }, { k: "spike", r: [-3, 0, 2, 14], dir: "right", moves: [{ when: right(5.4), by: [30, 0], secs: 5.4 }] }, floor(0, 10), floor(12.2, 14), popup(18.4, 1.2, 16.4), door(23.6)] },
  { name: "Trust nothing", start: [2, 10], ents: [floor(0, 7), block([7, F, 3, 3], [{ when: right(6.4), by: [0, 9], secs: 0.45 }]), floor(10, 9), popup(12.6, 1.2, 10.8), block([15, -5, 2.4, 8], [{ when: right(14.6), by: [0, 8], secs: 0.62 }]), { k: "fake", r: [23, F - 1.8, 1.2, 1.8] }, floor(21.4, 4.6), block([19, F, 2.4, 3], [{ when: right(18.2), by: [0, 9], secs: 0.5 }]), block([20.4, 8.8, 2.4, 0.6]), door(0.4, 3, [{ when: right(18.6), by: [20.6, 4], secs: 0.8 }])] },
];

export const PW = 0.66;
export const PH = 0.92;
export interface State {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ground: boolean;
  coyote: number;
  buffer: number;
  held: boolean;
  flipped: boolean;
  /** Per entity: which move is next, and seconds since it triggered (-1 while waiting). */
  i: number[];
  c: number[];
  dead: boolean;
  won: boolean;
  by: number;
}
export function init(l: Level): State {
  return { x: l.start[0], y: l.start[1], vx: 0, vy: 0, ground: true, coyote: 0, buffer: 0, held: false, flipped: false, i: l.ents.map(() => 0), c: l.ents.map(() => -1), dead: false, won: false, by: -1 };
}
export const clone = (s: State): State => ({ ...s, i: s.i.slice(), c: s.c.slice() });

/** Where entity n is right now. */
export function where(l: Level, s: State, n: number): Rect {
  const e = l.ents[n];
  let [x, y] = e.r;
  for (let k = 0; e.moves && k < s.i[n]; k++) {
    x += e.moves[k].by[0];
    y += e.moves[k].by[1];
  }
  const m = e.moves?.[s.i[n]];
  if (m && s.c[n] >= 0) {
    const t = Math.max(0, Math.min(1, (s.c[n] - (m.wait ?? 0)) / m.secs));
    x += m.by[0] * t;
    y += m.by[1] * t;
  }
  return [x, y, e.r[2], e.r[3]];
}
const hit = (a: Rect, x: number, y: number, w: number, h: number) => x < a[0] + a[2] && x + w > a[0] && y < a[1] + a[3] && y + h > a[1];
const DT = 1 / 60;

export function step(l: Level, s: State, dir: number, jump: boolean) {
  if (s.dead || s.won) return;
  const n = l.ents.length;
  const old: Rect[] = [];
  for (let k = 0; k < n; k++) {
    old.push(where(l, s, k));
    const m = l.ents[k].moves?.[s.i[k]];
    if (!m) continue;
    if (s.c[k] < 0) {
      if (hit(m.when, s.x, s.y, PW, PH)) s.c[k] = 0;
    } else {
      s.c[k] += DT;
      if (s.c[k] >= m.secs + (m.wait ?? 0)) {
        s.i[k]++;
        s.c[k] = -1;
      }
    }
  }
  const now = l.ents.map((_, k) => where(l, s, k));
  const solids = l.ents.flatMap((e, k) => (e.k === "solid" ? [k] : []));
  // Ride whatever we stand on, then get shoved by moving walls.
  for (const k of solids) {
    const dx = now[k][0] - old[k][0], dy = now[k][1] - old[k][1];
    if (!dx && !dy) continue;
    if (s.ground && Math.abs(s.y + PH - old[k][1]) < 0.03 && s.x < old[k][0] + old[k][2] && s.x + PW > old[k][0]) {
      s.x += dx;
      if (dy < 0) s.y += dy;
    }
    if (hit(now[k], s.x, s.y, PW, PH)) {
      if (dy > 0) s.y = now[k][1] + now[k][3];
      else if (dy < 0) s.y = now[k][1] - PH;
      else s.x = dx > 0 ? now[k][0] + now[k][2] : now[k][0] - PW;
      if (solids.some((q) => q !== k && hit(now[q], s.x + 0.04, s.y + 0.04, PW - 0.08, PH - 0.08))) {
        s.dead = true;
        s.by = k;
        return;
      }
    }
  }
  const d = s.flipped ? -dir : dir;
  s.vx += (d * 7.4 - s.vx) * (s.ground ? 0.3 : 0.17);
  if (Math.abs(s.vx) < 0.05) s.vx = 0;
  s.buffer = jump && !s.held ? 0.11 : Math.max(0, s.buffer - DT);
  s.held = jump;
  s.coyote = s.ground ? 0.09 : Math.max(0, s.coyote - DT);
  if (s.buffer > 0 && s.coyote > 0) {
    s.vy = -14.4;
    s.buffer = s.coyote = 0;
  }
  if (!jump && s.vy < -5) s.vy = -5;
  s.vy = Math.min(20, s.vy + 41 * DT);
  s.x += s.vx * DT;
  s.x = Math.max(0, Math.min(GW - PW, s.x));
  for (const k of solids)
    if (hit(now[k], s.x, s.y + 0.02, PW, PH - 0.04)) {
      s.x = s.vx > 0 ? now[k][0] - PW : now[k][0] + now[k][2];
      s.vx = 0;
    }
  s.y += s.vy * DT;
  s.ground = false;
  for (const k of solids)
    if (hit(now[k], s.x, s.y, PW, PH)) {
      if (s.vy >= 0) {
        s.y = now[k][1] - PH;
        s.ground = true;
      } else s.y = now[k][1] + now[k][3];
      s.vy = 0;
    }
  if (s.y > GH + 1) {
    s.dead = true;
    return;
  }
  for (let k = 0; k < n; k++) {
    const e = l.ents[k], r = now[k];
    if (e.k === "spike" && hit([r[0] + 0.12, r[1] + 0.12, r[2] - 0.24, r[3] - 0.12], s.x + 0.06, s.y + 0.06, PW - 0.12, PH - 0.06)) {
      s.dead = true;
      s.by = k;
    } else if (e.k === "fake" && hit([r[0] + 0.3, r[1] + 0.2, r[2] - 0.6, r[3] - 0.2], s.x, s.y, PW, PH)) {
      s.dead = true;
      s.by = k;
    } else if (e.k === "door" && hit([r[0] + 0.35, r[1] + 0.3, r[2] - 0.7, r[3] - 0.3], s.x, s.y, PW, PH)) s.won = true;
    else if (e.k === "flip" && s.i[k] === 0 && hit(r, s.x, s.y, PW, PH)) {
      s.i[k] = 1;
      s.flipped = !s.flipped;
    }
  }
}
