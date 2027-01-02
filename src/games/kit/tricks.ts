import { CardTable, shuffled } from "./cardtable";
import { disc, label, rr } from "./two";
import { TAU, clamp, ease, type Host } from "./types";

export const S = (c: number) => Math.floor(c / 13);
/** Ace is high: 2 is 0, ace is 12. */
export const V = (c: number) => ((c % 13) + 12) % 13;
const FOES: [string, string][] = [["Maple", "#ff9a3d"], ["Otis", "#3ec6e0"], ["Juno", "#c86bff"], ["Scout", "#ff5f8a"], ["Basil", "#7bc043"], ["Hazel", "#c98a4b"]];
export interface Play { k: number; c: number }
export interface Row { name: string; cells: string[]; hot?: boolean }

export interface Panel { title: string; head: string[]; rows: Row[]; note: string; go: string }
/** Four players, thirteen cards each. You sit at the bottom, the turn goes to the left. */
export class TrickTable {
  T: CardTable;
  hands: number[][] = [[], [], [], []];
  trick: Play[] = [];
  turn = 0;
  names: [string, string][] = [];
  /** Counts down while cards are in the air. */
  wait = 0;
  picked = new Set<number>();
  sub = ["", "", "", ""];
  mood = [0, 0, 0, 0];
  private done: { c: number; to: number }[] = [];
  private n = 0;
  private winner = -1;
  private grow = 0;
  panel: Panel | null = null;
  constructor(public h: Host) {
    this.T = new CardTable(h);
  }
  get tall() {
    return this.T.cv.h > this.T.cv.w;
  }
  start() {
    const r = [...FOES].sort(() => Math.random() - 0.5);
    this.names = [["You", "#2f8bff"], r[0], r[1], r[2]];
    this.panel = null;
    this.mood = [0, 0, 0, 0];
  }
  deal() {
    const a = shuffled(52, Math.random), { cv } = this.T;
    this.hands = [0, 1, 2, 3].map((k) => a.slice(k * 13, k * 13 + 13));
    this.hands.forEach((q) => this.sort(q));
    this.trick = [];
    this.done = [];
    this.n = 0;
    this.picked.clear();
    this.panel = null;
    this.T.fresh(Array.from({ length: 52 }, (_, i) => i), cv.w / 2, cv.h * 0.42);
    for (let i = 0; i < 13; i++) for (let k = 0; k < 4; k++) this.T.look[this.hands[k][i]].wait = (i * 4 + k) * 0.02;
    this.aim();
    this.wait = 1.5;
    this.h.sound.whoosh();
  }
  /** Black and red suits side by side, high cards to the right. */
  sort(q: number[]) {
    const o = [2, 1, 3, 0];
    q.sort((a, b) => o[S(a)] - o[S(b)] || V(a) - V(b));
  }
  seat(k: number): [number, number] {
    const { cv, ch } = this.T;
    return [[cv.w / 2, cv.h - ch * 0.6], [this.tall ? 34 : 62, cv.h * (this.tall ? 0.42 : 0.33)], [cv.w / 2, 92], [cv.w - (this.tall ? 34 : 62), cv.h * (this.tall ? 0.42 : 0.33)]][k] as [number, number];
  }
  private mid(k: number): [number, number, number] {
    const { cv, cw, ch } = this.T, x = cv.w / 2, y = this.tall ? cv.h * 0.43 : cv.h * 0.44, d = this.tall ? 0.72 : 0.9;
    return [[x, y + ch * 0.36, 0.03], [x - cw * d, y, -0.09], [x, y - ch * 0.36, -0.04], [x + cw * d, y, 0.08]][k] as [number, number, number];
  }
  aim() {
    const T = this.T, { cv } = T;
    T.cw = clamp(Math.min(cv.w / (this.tall ? 5.1 : 9), cv.h / (this.tall ? 7.6 : 5.3)), 46, 112);
    const me = this.hands[0], rows = this.tall && me.length > 7 ? [me.slice(0, Math.ceil(me.length / 2)), me.slice(Math.ceil(me.length / 2))] : [me];
    rows.forEach((q, r) => {
      const step = Math.min(T.cw * 0.66, (cv.w - T.cw - 16) / Math.max(1, q.length - 1)), y = cv.h - T.ch * 0.56 - (rows.length - 1 - r) * T.ch * 0.56 - 4;
      q.forEach((c, i) => T.put(c, cv.w / 2 + (i - (q.length - 1) / 2) * step, y - (this.picked.has(c) ? T.ch * 0.24 : 0), true, 400 + r * 40 + i));
    });
    [1, 2, 3].forEach((k) => {
      const q = this.hands[k], [x, y] = this.seat(k), up = k === 2, s = Math.min(T.cw * 0.13, (this.tall ? 90 : 120) / 13);
      q.forEach((c, i) => {
        const o = i - (q.length - 1) / 2;
        T.put(c, up ? x + o * s * 1.3 : x + (k === 1 ? -26 : 26), up ? y - 62 : y + o * s * 1.3, false, 100 + k * 20 + i, up ? Math.PI : k === 1 ? Math.PI / 2 : -Math.PI / 2, 0.5);
      });
    });
    this.trick.forEach(({ k, c }, i) => {
      const [x, y, a] = this.mid(k);
      T.put(c, x, y, true, 600 + i, a, 1);
    });
    this.done.forEach(({ c, to }, i) => {
      const [x, y] = this.seat(to);
      T.put(c, x, to ? y : cv.h + T.ch, true, 50 + i, 0.3, 0.2);
    });
  }
  has = (k: number, s: number) => this.hands[k].some((c) => S(c) === s);
  lay(k: number, c: number) {
    this.hands[k].splice(this.hands[k].indexOf(c), 1);
    this.trick.push({ k, c });
    this.T.unpoint();
    this.aim();
    this.turn = (k + 1) % 4;
    this.wait = this.trick.length === 4 ? 0.85 : 0.42;
    this.h.sound.noise(0.06, { f: 2100, vol: 0.2 });
    this.h.sound.tone(240 + V(c) * 14, 0.06, { type: "triangle", vol: 0.14 });
  }
  /** The winner of the full trick. Trumps is a suit, or -1 for none. */
  best(trump = -1, trick = this.trick): Play {
    return trick.reduce((a, b) => (S(b.c) === S(a.c) ? (V(b.c) > V(a.c) ? b : a) : S(b.c) === trump ? b : a));
  }
  take(k: number) {
    const cs = this.trick.map((q) => q.c);
    cs.forEach((c) => this.done.push({ c, to: k }));
    this.trick = [];
    this.turn = this.winner = k;
    this.grow = 1;
    this.n++;
    this.aim();
    this.wait = 0.35;
    this.h.sound.whoosh();
    return cs;
  }
  over() {
    return this.hands.every((q) => !q.length) && !this.trick.length;
  }
  update(dt: number) {
    this.T.update(dt);
    this.grow *= 1 - ease(5, dt);
    this.mood.forEach((m, k) => (this.mood[k] = m * (1 - ease(0.35, dt))));
    for (const { c } of this.done) if (Math.abs(this.T.look[c].k - 0.2) < 0.03) this.T.look[c].gone = true;
    if (this.wait > 0) this.wait -= dt;
  }
  /** Card of yours under the pointer when it is pressed, or -1. */
  tap() {
    const i = this.h.input;
    return i.pressed ? this.T.at(i.x, i.y, this.hands[0]) : -1;
  }
  no(c: number, why: string) {
    this.T.look[c].y -= 9;
    this.h.toast(why);
    this.h.sound.tone(150, 0.1, { type: "square", vol: 0.05 });
  }
  /** A round face with a name below it. Lights up on its turn. */
  private face(k: number) {
    const { cv, t } = this.T, g = cv.g, [x0, y0] = this.seat(k), on = this.turn === k && !this.panel && this.trick.length < 4, r = this.tall ? 21 : 26, m = this.mood[k];
    const x = k === 0 ? (this.tall ? 34 : clamp(cv.w / 2 - this.T.cw * 4.6, 48, 999)) : x0, y = k === 0 ? cv.h - this.T.ch * (this.tall && this.hands[0].length > 7 ? 1.66 : 1.1) - r - 48 : k === 2 ? y0 + 4 : y0;
    const s = r * (1 + (k === this.winner ? this.grow * 0.25 : 0));
    if (on) {
      g.globalAlpha = 0.35 + Math.sin(t * 6) * 0.15;
      disc(g, x, y, s * 1.35, "#ffd23f");
      g.globalAlpha = 1;
    }
    disc(g, x, y + 3, s, "rgba(0,0,0,.3)");
    disc(g, x, y, s, "#ffffff");
    disc(g, x, y, s * 0.89, this.names[k]?.[1] ?? "#888");
    g.fillStyle = "#1a1230";
    const blink = (t * 0.7 + k * 0.37) % 3 < 0.1 ? 0.15 : 1;
    for (const q of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + q * s * 0.3, y - s * 0.12, s * 0.1, s * 0.15 * blink, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = "#1a1230";
    g.lineWidth = s * 0.11;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x - s * 0.3, y + s * 0.34);
    g.quadraticCurveTo(x, y + s * (0.34 + 0.26 * clamp(m + 0.5, -1, 1)), x + s * 0.3, y + s * 0.34);
    g.stroke();
    const w = this.tall ? 66 : 96, left = k === 1 ? Math.max(x, w / 2 + 4) : k === 3 ? Math.min(x, cv.w - w / 2 - 4) : Math.max(x, w / 2 + 4);
    if (k === 2) {
      rr(g, x + r + 6, y - 19, w + 18, 38, 12);
      g.fillStyle = "rgba(14,10,32,.72)";
      g.fill();
      label(g, this.names[k]?.[0] ?? "", x + r + 15 + w / 2, y - 8, 15, "#fff", "");
      label(g, this.sub[k], x + r + 15 + w / 2, y + 9, 13, "#ffd98a", "");
    } else {
      rr(g, left - w / 2, y + r + 4, w, 37, 11);
      g.fillStyle = "rgba(14,10,32,.72)";
      g.fill();
      label(g, this.names[k]?.[0] ?? "", left, y + r + 15, 14.5, "#fff", "");
      label(g, this.sub[k], left, y + r + 31, 12.5, "#ffd98a", "");
    }
  }
  draw(dt: number, legal?: (c: number) => boolean) {
    const T = this.T, { cv } = T, g = cv.g;
    T.begin(dt);
    // A ring in the cloth where the cards are played.
    g.strokeStyle = "rgba(255,255,255,.13)";
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(cv.w / 2, cv.h * (this.tall ? 0.43 : 0.44), T.cw * (this.tall ? 1.55 : 2), T.ch * 1.02, 0, 0, TAU);
    g.stroke();
    const mine = new Set(this.hands[0]), dim = legal && this.turn === 0 && this.wait <= 0 && !this.h.auto;
    T.cards((c) => !!dim && mine.has(c) && !legal!(c));
    if (this.names.length && !this.h.clean) for (let k = 0; k < 4; k++) this.face(k);
    T.bits.draw(g);
    T.btn.clear();
    if (this.panel && !this.h.clean) sheet(T, this.panel);
  }
  destroy() {
    this.T.destroy();
  }
}
/** Score sheet between two hands. */
export function sheet(T: Pick<CardTable, "cv" | "btn">, p: Panel) {
  const { cv } = T, g = cv.g, w = Math.min(460, cv.w - 24), rh = clamp((cv.h - 200) / (p.rows.length + 1), 24, 38), H = 62 + rh * (p.rows.length + 1) + (p.note ? 26 : 6) + 62, x = (cv.w - w) / 2, y = Math.max(54, (cv.h - H) / 2);
  g.fillStyle = "rgba(8,6,24,.5)";
  g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
  rr(g, x, y, w, H, 22);
  g.fillStyle = "#221a44";
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "rgba(255,255,255,.22)";
  g.stroke();
  label(g, p.title, cv.w / 2, y + 32, 27, "#ffd23f", "");
  const cols = p.head.length, cx = (i: number) => x + w * (0.42 + (0.56 * (i + 0.5)) / cols);
  p.head.forEach((s, i) => label(g, s, cx(i), y + 62 + rh * 0.35, 13, "#a79fd0", ""));
  p.rows.forEach((r, k) => {
    const yy = y + 62 + rh * (k + 0.9);
    rr(g, x + 12, yy, w - 24, rh - 4, 9);
    g.fillStyle = r.hot ? "rgba(255,210,63,.2)" : "rgba(255,255,255,.07)";
    g.fill();
    label(g, r.name, x + 24, yy + rh / 2 - 1, 17, "#fff", "", "left");
    r.cells.forEach((s, i) => label(g, s, cx(i), yy + rh / 2 - 1, 17, i === cols - 1 ? "#ffd23f" : "#fff", ""));
  });
  if (p.note) label(g, p.note, cv.w / 2, y + H - 76, Math.min(15, (w - 20) / p.note.length / 0.5), "#cfe6ff", "");
  T.btn.add(cv, "go", p.go, cv.w / 2 - 90, y + H - 58, 180, 44, "#e8452f");
}
