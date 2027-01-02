/** Full chess rules and a small engine. Squares are 0x88: file + rank * 16, rank 0 is White's back row. */
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export interface Move { f: number; t: number; p: number; c: number; pr: number; /** 1 double step, 2 en passant, 3 castle */ k: number }
interface Undo { m: Move; castle: number; ep: number; half: number; key: string }
const DIR: Record<number, number[]> = { [N]: [31, 33, 14, 18, -31, -33, -14, -18], [B]: [15, 17, -15, -17], [R]: [1, -1, 16, -16], [Q]: [1, -1, 16, -16, 15, 17, -15, -17], [K]: [1, -1, 16, -16, 15, 17, -15, -17] };
const WORTH = [0, 100, 320, 330, 500, 900, 20000];
const PST: Record<number, number[]> = {
  [P]: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, -22, -22, 10, 10, 5, 5, -5, -10, 0, 0, -10, -5, 5, 0, 0, 0, 24, 24, 0, 0, 0, 5, 5, 10, 27, 27, 10, 5, 5, 10, 10, 20, 32, 32, 20, 10, 10, 50, 50, 50, 50, 50, 50, 50, 50, 0, 0, 0, 0, 0, 0, 0, 0],
  [N]: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 5, 5, 0, -20, -40, -30, 5, 10, 15, 15, 10, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 10, 15, 15, 10, 0, -30, -40, -20, 0, 0, 0, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [B]: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 5, 0, 0, 0, 0, 5, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 0, 0, 0, 0, 0, 0, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [R]: [0, 0, 0, 5, 5, 0, 0, 0, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 5, 10, 10, 10, 10, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [Q]: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 5, 0, 0, 0, 0, -10, -10, 5, 5, 5, 5, 5, 0, -10, 0, 0, 5, 5, 5, 5, 0, -5, -5, 0, 5, 5, 5, 5, 0, -5, -10, 0, 5, 5, 5, 5, 0, -10, -10, 0, 0, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  [K]: [20, 30, 10, 0, 0, 10, 30, 20, 20, 20, 0, 0, 0, 0, 20, 20, -10, -20, -20, -20, -20, -20, -20, -10, -20, -30, -30, -40, -40, -30, -30, -20, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30],
};
const KEND = (i: number) => 24 - 8 * (Math.abs((i & 7) - 3.5) + Math.abs((i >> 4) - 3.5));

export class Chess {
  b = new Int8Array(128);
  /** 1 White, -1 Black. */
  turn = 1;
  /** Bits: 1 White short, 2 White long, 4 Black short, 8 Black long. */
  castle = 15;
  ep = -1;
  half = 0;
  log: Undo[] = [];
  king = [4, 116];
  nodes = 0;
  constructor(fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -") {
    const [rows, t, c, e] = fen.split(" ");
    rows.split("/").forEach((r, i) => {
      let x = 0;
      for (const ch of r) {
        if (/\d/.test(ch)) x += +ch;
        else {
          const v = ".pnbrqk".indexOf(ch.toLowerCase()), s = (7 - i) * 16 + x++;
          this.b[s] = ch === ch.toLowerCase() ? -v : v;
          if (v === K) this.king[this.b[s] > 0 ? 0 : 1] = s;
        }
      }
    });
    this.turn = t === "b" ? -1 : 1;
    this.castle = (c.includes("K") ? 1 : 0) | (c.includes("Q") ? 2 : 0) | (c.includes("k") ? 4 : 0) | (c.includes("q") ? 8 : 0);
    this.ep = e && e !== "-" ? e.charCodeAt(0) - 97 + (+e[1] - 1) * 16 : -1;
  }
  key() {
    return this.b.join("") + this.turn + this.castle + this.ep;
  }
  /** Is square s attacked by side w? */
  hit(s: number, w: number) {
    const b = this.b;
    for (const d of [15, 17]) {
      const f = s - d * w;
      if (!(f & 0x88) && b[f] === w * P) return true;
    }
    for (const d of DIR[N]) if (!((s + d) & 0x88) && b[s + d] === w * N) return true;
    for (const d of DIR[K]) {
      let t = s + d, n = 0;
      while (!(t & 0x88)) {
        const v = b[t] * w;
        if (v) {
          if (v > 0 && (v === Q || (v === K && !n) || v === (d === 1 || d === -1 || d === 16 || d === -16 ? R : B))) return true;
          break;
        }
        t += d;
        n++;
      }
    }
    return false;
  }
  check(side = this.turn) {
    return this.hit(this.king[side > 0 ? 0 : 1], -side);
  }
  private gen(caps = false) {
    const out: Move[] = [], b = this.b, w = this.turn;
    const add = (f: number, t: number, p: number, k = 0) => {
      const c = k === 2 ? -w * P : b[t];
      if (p === P && (t >> 4 === 7 || t >> 4 === 0)) for (const pr of caps ? [Q] : [Q, N, R, B]) out.push({ f, t, p, c, pr, k });
      else out.push({ f, t, p, c, pr: 0, k });
    };
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) continue;
      const p = b[s] * w;
      if (p <= 0) continue;
      if (p === P) {
        const a = s + 16 * w;
        if (!b[a] && (!caps || a >> 4 === 7 || a >> 4 === 0)) {
          add(s, a, P);
          if (!caps && s >> 4 === (w > 0 ? 1 : 6) && !b[a + 16 * w]) add(s, a + 16 * w, P, 1);
        }
        for (const d of [15, 17]) {
          const t = s + d * w;
          if (t & 0x88) continue;
          if (b[t] * w < 0) add(s, t, P);
          else if (t === this.ep) add(s, t, P, 2);
        }
        continue;
      }
      for (const d of DIR[p]) for (let t = s + d; !(t & 0x88); t += d) {
        if (b[t] * w > 0) break;
        if (b[t]) {
          add(s, t, p);
          break;
        }
        if (!caps) add(s, t, p);
        if (p === N || p === K) break;
      }
      if (p === K && !caps && !this.check()) {
        const bit = w > 0 ? 1 : 4;
        if (this.castle & bit && !b[s + 1] && !b[s + 2] && !this.hit(s + 1, -w)) add(s, s + 2, K, 3);
        if (this.castle & (bit * 2) && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.hit(s - 1, -w)) add(s, s - 2, K, 3);
      }
    }
    return out;
  }
  moves() {
    return this.gen().filter((m) => {
      this.make(m, false);
      const ok = !this.check(-this.turn);
      this.undo();
      return ok;
    });
  }
  make(m: Move, track = true) {
    const b = this.b, w = this.turn;
    this.log.push({ m, castle: this.castle, ep: this.ep, half: this.half, key: track ? this.key() : "" });
    b[m.t] = m.pr ? m.pr * w : b[m.f];
    b[m.f] = 0;
    if (m.k === 2) b[m.t - 16 * w] = 0;
    if (m.k === 3) {
      const r = m.t > m.f ? m.t + 1 : m.t - 2, q = m.t > m.f ? m.t - 1 : m.t + 1;
      b[q] = b[r];
      b[r] = 0;
    }
    if (m.p === K) {
      this.king[w > 0 ? 0 : 1] = m.t;
      this.castle &= w > 0 ? 12 : 3;
    }
    for (const s of [m.f, m.t]) this.castle &= s === 0 ? 13 : s === 7 ? 14 : s === 112 ? 7 : s === 119 ? 11 : 15;
    this.ep = m.k === 1 ? m.f + 16 * w : -1;
    this.half = m.p === P || m.c ? 0 : this.half + 1;
    this.turn = -w;
  }
  undo() {
    const u = this.log.pop();
    if (!u) return null;
    const { m } = u, b = this.b, w = (this.turn = -this.turn);
    b[m.f] = m.p * w;
    b[m.t] = m.k === 2 ? 0 : m.c;
    if (m.k === 2) b[m.t - 16 * w] = m.c;
    if (m.k === 3) {
      const r = m.t > m.f ? m.t + 1 : m.t - 2, q = m.t > m.f ? m.t - 1 : m.t + 1;
      b[r] = b[q];
      b[q] = 0;
    }
    if (m.p === K) this.king[w > 0 ? 0 : 1] = m.f;
    this.castle = u.castle;
    this.ep = u.ep;
    this.half = u.half;
    return m;
  }
  /** "" while the game goes on. */
  state(): "" | "mate" | "stale" | "fifty" | "three" | "bare" {
    if (!this.moves().length) return this.check() ? "mate" : "stale";
    if (this.half >= 100) return "fifty";
    const k = this.key();
    if (this.log.filter((u) => u.key === k).length >= 2) return "three";
    const men = [...this.b].filter(Boolean).map(Math.abs).filter((v) => v !== K);
    if (!men.length || (men.length === 1 && (men[0] === N || men[0] === B))) return "bare";
    return "";
  }
  private score() {
    const b = this.b;
    let v = 0, heavy = 0;
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && (Math.abs(b[s]) > 3 && Math.abs(b[s]) < 6)) heavy++;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88 || !b[s]) continue;
      const w = b[s] > 0 ? 1 : -1, p = b[s] * w, q = w > 0 ? s : s ^ 112;
      v += w * (WORTH[p] + (p === K && heavy < 3 ? KEND(q) : PST[p][(q >> 4) * 8 + (q & 7)]));
    }
    return v * this.turn;
  }
  private quiet(a: number, z: number, d: number): number {
    this.nodes++;
    const s = this.score();
    if (s >= z || d <= 0) return s;
    if (s > a) a = s;
    for (const m of this.gen(true).sort((x, y) => Math.abs(y.c) * 10 - y.p - (Math.abs(x.c) * 10 - x.p))) {
      this.make(m, false);
      if (this.check(-this.turn)) {
        this.undo();
        continue;
      }
      const v = -this.quiet(-z, -a, d - 1);
      this.undo();
      if (v >= z) return v;
      if (v > a) a = v;
    }
    return a;
  }
  search(d: number, a: number, z: number): number {
    if (d <= 0) return this.quiet(a, z, 5);
    this.nodes++;
    const ms = this.gen().sort((x, y) => Math.abs(y.c) * 10 + y.pr * 8 - y.p - (Math.abs(x.c) * 10 + x.pr * 8 - x.p));
    let any = false;
    for (const m of ms) {
      this.make(m, false);
      if (this.check(-this.turn)) {
        this.undo();
        continue;
      }
      any = true;
      const v = -this.search(d - 1, -z, -a);
      this.undo();
      if (v >= z) return v;
      if (v > a) a = v;
    }
    if (!any) return this.check() ? -90000 - d : 0;
    return a;
  }
  /** Thinks one reply at a time, so the picture never freezes. */
  *think(depth: number, noise: number, ms: number): Generator<void, Move | null, void> {
    let list = this.moves().map((m) => ({ m, v: 0, n: (Math.random() - 0.5) * 2 * noise }));
    if (!list.length) return null;
    let best = list[0].m;
    const t0 = performance.now();
    for (let d = 1; d <= depth; d++) {
      let a = -1e6;
      for (const q of list) {
        this.make(q.m, false);
        const seen = this.log.length > 4 && this.half > 3 && this.log.some((u) => u.key === this.key());
        // A wide window keeps every score true when the opponent is meant to wobble.
        q.v = seen ? -20 : -this.search(d - 1, -1e6, noise ? 1e6 : -a + 1);
        this.undo();
        a = Math.max(a, q.v);
        yield;
        if (d > 2 && performance.now() - t0 > ms) return best;
      }
      list = list.sort((x, y) => y.v + y.n - x.v - x.n);
      best = list[0].m;
      if (list[0].v > 80000) break;
    }
    return best;
  }
}
