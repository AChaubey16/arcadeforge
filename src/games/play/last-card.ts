import { Bits, Canvas2, label, rr, shade, type Ctx } from "../kit/two";
import { felt } from "../kit/cards";
import { INK } from "../kit/hud";
import { COL, NAME } from "../kit/duo";
import { TAU, clamp, ease, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 116, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [0, 2, -1, 4, 2, -1, 5, -1, 4, 2, -1, 1, -1, 2, 0, -1] };

const HUE = ["#ff4a4a", "#ffb81c", "#22b573", "#2f8bff"], WILD = 4;
/** v: 0-9 numbers, 10 skip, 11 turn round, 12 take two, 13 wild, 14 wild take four. */
interface Card { id: number; c: number; v: number; x: number; y: number; a: number; s: number; flip: number; tx: number; ty: number; ta: number; ts: number; up: boolean; z: number; paint: number }
const FOES = [["Mango", "#ff9a3d"], ["Pixel", "#3ec6e0"], ["Tofu", "#c86bff"], ["Nacho", "#ff5f8a"], ["Kiwi", "#7bc043"], ["Bean", "#b0764a"]];
const TABLE: Record<string, string> = { classic: "#1f6f78", sunset: "#a8433f", grape: "#4b2f8f", mint: "#2c7d58" };
const points = (v: number) => (v < 10 ? v : v < 13 ? 20 : 50);

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits();
  let deck: Card[] = [], pile: Card[] = [], hands: Card[][] = [], n = 4, turn = 0, dir = 1, color = 0, t = 0, wait = 0, choose: Card | null = null, over = -1, called: boolean[] = [], clock = 0, names: string[][] = [], drew: Card | null = null, W = 80, spinner = 0, cover = false, say: { who: number; s: string; t: number }[] = [], ended = false, slow = 0, hit: { id: string; x: number; y: number; w: number; h: number }[] = [], plays = 0, swirl = 0, hoverI = -1, fan = 0, risk = -1, shuffled = false;
  const sprites = new Map<string, HTMLCanvasElement>();
  const midY = () => Math.max(cv.h * 0.44, 62 + W * 1.62);
  const me = () => (h.duo ? turn : 0);
  const people = (k: number) => !h.auto && (h.duo ? true : k === 0);

  function symbol(g: Ctx, v: number, w: number, c: string) {
    g.strokeStyle = g.fillStyle = c;
    g.lineWidth = w * 0.13;
    g.lineCap = "round";
    if (v === 10) {
      g.beginPath();
      g.arc(0, 0, w * 0.36, 0, TAU);
      g.moveTo(-w * 0.25, w * 0.25);
      g.lineTo(w * 0.25, -w * 0.25);
      g.stroke();
    } else if (v === 11) for (const k of [0, Math.PI]) {
      g.save();
      g.rotate(k);
      g.beginPath();
      g.arc(0, 0, w * 0.32, -2.6, -0.5);
      g.stroke();
      g.beginPath();
      g.moveTo(w * 0.48, -w * 0.28);
      g.lineTo(w * 0.28, w * 0.1);
      g.lineTo(w * 0.08, -w * 0.22);
      g.fill();
      g.restore();
    } else if (v === 13) [0, 1, 2, 3].forEach((i) => {
      g.fillStyle = HUE[i];
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, w * 0.46, (i * TAU) / 4 - 0.4, ((i + 1) * TAU) / 4 - 0.4);
      g.fill();
    });
    else label(g, v === 12 ? "+2" : v === 14 ? "+4" : String(v), 0, w * 0.04, w * (v > 9 ? 0.72 : 1), c, v === 14 ? "#15122a" : "");
  }
  function art(c: Card, face: boolean, w: number) {
    const key = face ? `${c.c === WILD ? `w${c.paint}` : c.c}-${c.v}-${w}` : `b${w}`;
    let s = sprites.get(key);
    if (s) return s;
    if (sprites.size > 200) sprites.clear();
    const q = Math.min(2, window.devicePixelRatio || 1) * 1.2, H = w * 1.5;
    s = document.createElement("canvas");
    s.width = Math.ceil((w + 4) * q);
    s.height = Math.ceil((H + 4) * q);
    const g = s.getContext("2d")!;
    g.scale(q, q);
    g.translate(2 + w / 2, 2 + H / 2);
    rr(g, -w / 2, -H / 2, w, H, w * 0.15);
    g.fillStyle = "#ffffff";
    g.fill();
    g.strokeStyle = "rgba(20,16,40,.3)";
    g.stroke();
    rr(g, -w * 0.44, -H / 2 + w * 0.06, w * 0.88, H - w * 0.12, w * 0.11);
    const base = !face ? "#4a31a8" : c.c === WILD ? (c.paint >= 0 ? HUE[c.paint] : "#1c1838") : HUE[c.c], p = g.createLinearGradient(-w / 2, -H / 2, w / 2, H / 2);
    p.addColorStop(0, shade(base, 0.16));
    p.addColorStop(1, shade(base, -0.16));
    g.fillStyle = p;
    g.fill();
    g.save();
    g.clip();
    // A tilted blob behind the number, and little confetti dots.
    g.fillStyle = "rgba(255,255,255,.14)";
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc((((i * 37) % 80) / 80 - 0.5) * w, (((i * 53) % 90) / 90 - 0.5) * H, w * (0.03 + (i % 3) * 0.02), 0, TAU);
      g.fill();
    }
    if (face) {
      // A paper lantern shape for the number to sit on.
      g.fillStyle = "#ffffff";
      g.beginPath();
      for (let i = 0; i < 48; i++) {
        const q = (i / 48) * TAU, r = w * (0.35 + Math.cos(q * 8) * 0.022);
        g.lineTo(Math.cos(q) * r, Math.sin(q) * r);
      }
      g.fill();
    } else {
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? "#5b3fc4" : "#4a31a8";
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, H, (i / 12) * TAU, ((i + 1) / 12) * TAU);
        g.fill();
      }
      HUE.forEach((c, i) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(Math.cos((i + 0.5) * 1.5708) * w * 0.17, Math.sin((i + 0.5) * 1.5708) * w * 0.17, w * 0.17, 0, TAU);
        g.fill();
      });
    }
    g.restore();
    if (face) {
      symbol(g, c.v, w * 0.52, c.c === WILD ? (c.v === 14 ? "#ffd23f" : "#fff") : HUE[c.c]);
      for (const k of [0, Math.PI]) {
        g.save();
        g.rotate(k);
        g.translate(-w * 0.3, -H / 2 + w * 0.24);
        symbol(g, c.v, w * 0.24, c.v === 14 ? "#ffd23f" : "#ffffff");
        g.restore();
      }
    } else {
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(0, 0, w * 0.17, 0, TAU);
      g.fill();
      label(g, "1", 0, w * 0.015, w * 0.28, "#4a31a8", "");
    }
    sprites.set(key, s);
    return s;
  }
  function paintCard(g: Ctx, c: Card, o: { glow?: string; dim?: boolean; lift?: number } = {}) {
    const w = Math.round(W), s = art(c, c.flip > 0.5, w), k = Math.abs(Math.cos((1 - c.flip) * Math.PI)), H = w * 1.5;
    g.save();
    g.translate(c.x, c.y - (o.lift ?? 0));
    g.rotate(c.a);
    g.scale(c.s * Math.max(0.03, k), c.s);
    g.fillStyle = "rgba(0,0,0,.22)";
    rr(g, -w / 2 + 2, -H / 2 + 4 + (o.lift ?? 0) * 0.3, w, H, w * 0.15);
    g.fill();
    g.drawImage(s, -w / 2 - 2, -H / 2 - 2, w + 4, H + 4);
    if (o.dim) {
      g.fillStyle = "rgba(16,12,40,.42)";
      rr(g, -w / 2, -H / 2, w, H, w * 0.15);
      g.fill();
    }
    if (o.glow) {
      g.strokeStyle = o.glow;
      g.lineWidth = w * 0.055;
      rr(g, -w / 2, -H / 2, w, H, w * 0.15);
      g.stroke();
    }
    g.restore();
  }
  const ok = (c: Card) => c.c === WILD || c.c === color || (pile.length > 0 && c.v === pile[pile.length - 1].v && pile[pile.length - 1].c !== WILD);
  const seatAt = (k: number): [number, number, number] => {
    const r = (k - (h.duo ? me() : 0) + n) % n;
    if (r === 0) return [cv.w / 2, cv.h - W * 0.72, 0];
    if (n === 2) return [cv.w / 2, 58 + W * 0.3, Math.PI];
    return [[cv.w - 46, cv.h * 0.4, -Math.PI / 2], [cv.w / 2, 58 + W * 0.3, Math.PI], [46, cv.h * 0.4, Math.PI / 2]][n === 4 ? [2, 1, 0][r - 1] : [2, 0][r - 1]] as [number, number, number];
  };
  function arrange() {
    W = clamp(Math.min(cv.w / 5, cv.h / 5.6), 50, 118);
    const mid = midY();
    deck.forEach((c, i) => Object.assign(c, { tx: cv.w / 2 - W * 0.72 - Math.min(i, 10) * 0.3, ty: mid - Math.min(i, 10) * 0.6, ta: 0, ts: 1, up: false, z: i }));
    pile.forEach((c, i) => Object.assign(c, { tx: cv.w / 2 + W * 0.62 + (((c.id * 37) % 11) - 5) * 0.8, ty: mid + (((c.id * 53) % 11) - 5) * 0.8, ta: ((((c.id * 29) % 13) - 6) / 6) * 0.22, ts: 1, up: true, z: 200 + i }));
    hands.forEach((hd, k) => {
      const mine = k === (h.duo ? me() : 0), [x, y, a] = seatAt(k);
      if (mine) {
        const show = !cover, room = cv.w - W * 1.15, step = Math.min(W * 0.78, room / Math.max(1, hd.length - 1));
        fan = step;
        hd.forEach((c, i) => {
          const q = i - (hd.length - 1) / 2;
          Object.assign(c, { tx: x + q * step, ty: y + q * q * Math.min(1.1, 22 / (hd.length * hd.length + 1)) * 2, ta: q * 0.022, ts: 1, up: show, z: 400 + i });
        });
      } else hd.forEach((c, i) => {
        const q = i - (hd.length - 1) / 2, s = Math.min(W * 0.2, 130 / hd.length), e = 0.52;
        Object.assign(c, { tx: x + Math.cos(a) * -q * s, ty: y + Math.sin(a) * -q * s + (a === Math.PI || n === 2 ? q * q * -0.4 : 0), ta: a + q * 0.05, ts: e, up: over >= 0 && ended, z: 300 + i });
      });
    });
  }
  const talk = (who: number, s: string) => {
    say = say.filter((q) => q.who !== who);
    say.push({ who, s, t: 1.5 });
  };
  function give(k: number, m: number) {
    for (let i = 0; i < m; i++) {
      if (!deck.length) {
        if (pile.length < 2) return;
        const top = pile.pop()!;
        deck = pile.sort(() => Math.random() - 0.5);
        deck.forEach((c) => (c.paint = -1));
        pile = [top];
        shuffled = true;
      }
      const c = deck.pop()!;
      hands[k].push(c);
      drew = c;
    }
    if (shuffled) {
      shuffled = false;
      h.toast("Shuffled the pile");
    }
    hands[k].sort((a, b) => a.c - b.c || a.v - b.v);
    called[k] = false;
    h.sound.noise(0.07, { f: 2200, vol: 0.2 });
  }
  const next = (k = 1) => (((turn + dir * k) % n) + n) % n;
  function pass(k = 1) {
    turn = next(k);
    drew = null;
    clock = 0;
    wait = 0.45;
    slow = rand(0.5, 1.1);
    if (h.duo && over < 0) cover = true;
  }
  function play(c: Card, paint = -1) {
    const k = turn;
    hands[k].splice(hands[k].indexOf(c), 1);
    pile.push(c);
    c.paint = paint;
    color = c.c === WILD ? paint : c.c;
    plays++;
    swirl = 1;
    h.sound.tone(300 + Math.min(c.v, 9) * 30, 0.09, { type: "triangle", vol: 0.25, to: 180 });
    h.sound.noise(0.05, { f: 2600, vol: 0.2 });
    if (!hands[k].length) {
      over = k;
      wait = 1.5;
      if (people(k)) for (let i = 0; i < 6; i++) bits.burst(rand(0.1, 0.9) * cv.w, rand(0.1, 0.5) * cv.h, HUE, 16, 340, 8, { kind: "chip", life: 1.5 });
      h.sound.winner();
      return;
    }
    if (hands[k].length === 1) {
      // Someone who forgets to call can be caught before the next card goes down.
      if (people(k)) risk = called[k] ? -1 : k;
      else if (Math.random() < 0.82) {
        called[k] = true;
        talk(k, "Last card!");
      } else risk = k;
      clock = 0;
    }
    const v = c.v, o = next();
    if (v === 10) {
      talk(o, "Skipped!");
      h.sound.tone(220, 0.16, { type: "square", vol: 0.06, to: 120 });
      pass(2);
    } else if (v === 11) {
      dir = -dir;
      talk(k, "Turn round!");
      h.sound.whoosh();
      pass(n === 2 ? 2 : 1);
    } else if (v === 12 || v === 14) {
      give(o, v === 12 ? 2 : 4);
      talk(o, v === 12 ? "+2" : "+4");
      cv.shake = v === 12 ? 5 : 11;
      h.sound.thud(1);
      const [x, y] = seatAt(o);
      bits.burst(x, y, HUE, 16, 260, 6);
      pass(2);
    } else pass();
  }
  function brain() {
    const hd = hands[turn], can = hd.filter(ok);
    if (!can.length) return null;
    const near = Math.min(...hands.filter((_, k) => k !== turn).map((q) => q.length)), count = [0, 1, 2, 3].map((c) => hd.filter((q) => q.c === c).length);
    const rate = (c: Card) => (c.c === WILD ? (near < 3 ? 30 : -20) : count[c.c] * 3) + (c.v >= 10 && c.v < 13 ? (near < 3 ? 25 : 4) : 0) + points(c.v) * 0.25 + Math.random() * 4;
    return can.sort((a, b) => rate(b) - rate(a))[0];
  }
  const hue = (k: number) => {
    const c = [0, 1, 2, 3].map((q) => hands[k].filter((x) => x.c === q).length);
    return c.indexOf(Math.max(...c));
  };
  function finish() {
    ended = true;
    arrange();
    const sum = hands.flat().reduce((s, c) => s + points(c.v), 0);
    if (h.duo) return h.duel(over as 0 | 1, `${sum} points left in the other hand`);
    if (over === 0) {
      h.score(sum);
      h.coin(Math.max(1, Math.round(sum / 20)));
      h.win(sum > 110 ? 3 : sum > 60 ? 2 : 1, "You are out first!");
    } else h.over(`${names[over][0]} went out first`);
  }
  const button = (id: string, s: string, x: number, y: number, w: number, hh: number, c: string, size = 18) => {
    hit.push({ id, x, y, w, h: hh });
    rr(cv.g, x, y + 4, w, hh, hh * 0.35);
    cv.g.fillStyle = "rgba(10,8,26,.5)";
    cv.g.fill();
    rr(cv.g, x, y, w, hh, hh * 0.35);
    cv.g.fillStyle = c;
    cv.g.fill();
    label(cv.g, s, x + w / 2, y + hh / 2 + 1, size, "#fff", "rgba(20,16,40,.5)");
  };
  return {
    reset() {
      n = h.duo ? 2 : 4;
      let id = 0;
      const mk = (c: number, v: number): Card => ({ id: id++, c, v, x: cv.w / 2, y: cv.h / 2, a: 0, s: 1, flip: 0, tx: 0, ty: 0, ta: 0, ts: 1, up: false, z: 0, paint: -1 });
      deck = [];
      for (let c = 0; c < 4; c++) for (let v = 0; v < 13; v++) for (let k = 0; k < (v ? 2 : 1); k++) deck.push(mk(c, v));
      for (let k = 0; k < 4; k++) deck.push(mk(WILD, 13), mk(WILD, 14));
      deck.sort(() => Math.random() - 0.5);
      pile = [];
      hands = Array.from({ length: n }, () => []);
      called = Array(n).fill(false);
      const f = [...FOES].sort(() => Math.random() - 0.5);
      names = [["You", "#2f8bff"], ...f.slice(0, n - 1)];
      if (h.duo) names = [[NAME[0], COL[0]], [NAME[1], COL[1]]];
      for (let i = 0; i < 7; i++) hands.forEach((q) => q.push(deck.pop()!));
      hands.forEach((q) => q.sort((a, b) => a.c - b.c || a.v - b.v));
      const s = deck.findIndex((c) => c.v < 10);
      pile = deck.splice(s, 1);
      color = pile[0].c;
      turn = 0;
      dir = 1;
      over = risk = -1;
      choose = drew = null;
      cover = h.duo;
      ended = false;
      plays = t = clock = 0;
      wait = 1;
      say = [];
      bits.list = [];
      arrange();

      [...deck, ...pile, ...hands.flat()].forEach((c) => Object.assign(c, { x: deck[0].tx, y: deck[0].ty }));
      h.stat("");
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      swirl = Math.max(0, swirl - dt * 2);
      spinner += dt * dir * 0.7;
      say.forEach((q) => (q.t -= dt));
      say = say.filter((q) => q.t > 0);
      arrange();
      for (const c of [...deck, ...pile, ...hands.flat()]) {
        const e = ease(11, dt);
        c.x += (c.tx - c.x) * e;
        c.y += (c.ty - c.y) * e;
        c.a += Math.atan2(Math.sin(c.ta - c.a), Math.cos(c.ta - c.a)) * e;
        c.s += (c.ts - c.s) * e;
        c.flip += ((c.up ? 1 : 0) - c.flip) * ease(12, dt);
      }
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0 && over >= 0 && !ended) finish();
        if (over >= 0) return;
      }
      if (over >= 0) return;
      const i = h.input, b = i.pressed && !h.auto ? hit.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y <= q.y + q.h)?.id ?? "" : "";
      if (cover) {
        if (i.pressed && !h.auto) {
          cover = false;
          h.sound.pop(5);
        }
        return;
      }
      clock += dt;
      if (b === "call") {
        const k = me();
        called[k] = true;
        if (risk === k) risk = -1;
        talk(k, "Last card!");
        h.sound.winner();
        return;
      }
      if (b === "catch" && risk > 0) {
        talk(risk, "Caught! +2");
        give(risk, 2);
        risk = -1;
        cv.shake = 6;
        h.coin(1);
        h.sound.thud(1);
        return;
      }
      if (risk === 0 && people(0) && !h.duo && clock > 2.6) {
        h.toast("You forgot to call! +2", true);
        give(0, 2);
        risk = -1;
        h.sound.thud(1);
      }
      if (risk > 0 && clock > 2.4) risk = -1;
      if (wait > 0) return;
      if (choose) {
        if (b.startsWith("c")) {
          const c = choose;
          choose = null;
          play(c, +b[1]);
        } else if (b === "" && i.pressed) choose = null;
        return;
      }
      if (people(turn)) {
        const hd = hands[turn];
        hoverI = -1;
        if (i.y > cv.h - W * 1.75) {
          const x0 = cv.w / 2 - ((hd.length - 1) / 2) * fan - (i.x > 0 ? fan / 2 : 0), q = Math.floor((i.x - x0) / fan);
          if (q >= 0 && q < hd.length) hoverI = q;
          else if (q === hd.length && i.x < x0 + hd.length * fan + W / 2) hoverI = hd.length - 1;
        }
        if (b === "pass") return pass();
        if (i.pressed && !b) {
          if (hoverI >= 0) {
            const c = hd[hoverI];
            if (!ok(c) || (drew && c !== drew)) {
              c.y -= 14;
              h.sound.tone(150, 0.1, { type: "square", vol: 0.05 });
              h.toast(drew && c !== drew ? "Play the new card, or pass" : "Match the colour or the number");
            } else if (c.c === WILD) choose = c;
            else play(c);
          } else if (Math.hypot(i.x - (cv.w / 2 - W * 0.72), i.y - midY()) < W * 0.85 && !drew) {
            give(turn, 1);
            if (!hd.some((c) => c === drew && ok(c))) {
              h.toast("No luck. Next player");
              pass();
            }
          }
        }
        return;
      }
      if (clock < slow) return;
      const c = brain();
      if (c && (!drew || c === drew || ok(drew))) {
        const q = drew && ok(drew) ? drew : c;
        play(q, q.c === WILD ? hue(turn) : -1);
      } else if (!drew) {
        give(turn, 1);
        clock = slow - 0.45;
      } else pass();
    },
    draw(dt) {
      const g = cv.g, mid = midY();
      cv.begin(dt);
      felt(g, cv.w, cv.h, TABLE[h.skin] ?? TABLE.classic);
      // The live colour glows under the pile, with arrows showing which way play runs.
      const gl = g.createRadialGradient(cv.w / 2, mid, W * 0.5, cv.w / 2, mid, W * 2.5);
      gl.addColorStop(0, HUE[color] + "aa");
      gl.addColorStop(1, HUE[color] + "00");
      g.fillStyle = gl;
      g.fillRect(0, 0, cv.w, cv.h);
      g.save();
      g.translate(cv.w / 2, mid);
      g.scale(1, 0.82);
      g.rotate(spinner);
      g.strokeStyle = g.fillStyle = HUE[color];
      g.lineWidth = W * 0.09;
      g.lineCap = "round";
      for (const k of [0, 1, 2]) {
        g.beginPath();
        g.arc(0, 0, W * 1.72, (k * TAU) / 3, (k * TAU) / 3 + 1.5);
        g.stroke();
        const a = (k * TAU) / 3 + (dir > 0 ? 1.5 : 0), r = W * 1.72, f = dir;
        g.beginPath();
        g.moveTo(Math.cos(a + f * 0.16) * r, Math.sin(a + f * 0.16) * r);
        g.lineTo(Math.cos(a) * (r - W * 0.16), Math.sin(a) * (r - W * 0.16));
        g.lineTo(Math.cos(a) * (r + W * 0.16), Math.sin(a) * (r + W * 0.16));
        g.fill();
      }
      g.restore();
      deck.slice(-11).forEach((c) => paintCard(g, c));
      if (people(turn) && over < 0 && !cover && !drew && !hands[turn].some(ok) && deck.length) paintCard(g, deck[deck.length - 1], { glow: `rgba(255,255,255,${0.6 + Math.sin(t * 7) * 0.4})` });
      pile.slice(-9).forEach((c) => paintCard(g, c));
      const mine = h.duo ? me() : 0;
      hands.forEach((hd, k) => {
        const own = k === mine;
        if (!own) hd.forEach((c) => paintCard(g, c));
      });
      const act = turn === mine && over < 0 && wait <= 0 && !cover;
      hands[mine].forEach((c, i) => {
        const can = ok(c) && (!drew || c === drew), up = act && can;
        paintCard(g, c, { dim: act && !can && people(mine), lift: (up ? 9 : 0) + (i === hoverI && act && !h.input.touch ? 12 : 0) });
      });
      // Name tags
      if (!h.clean) hands.forEach((hd, k) => {
        const own = k === mine;
        const [x, y] = seatAt(k), on = turn === k && over < 0, side = !own && n > 2 && Math.abs(x - cv.w / 2) > 60, tx = own ? cv.w / 2 : side ? clamp(x, 60, cv.w - 60) : x + Math.min(cv.w / 2 - 62, W * 0.35 + 110), ty = own ? cv.h - W * 1.68 : side ? y + Math.min(95, W * 1.05) : y, s = own ? `${names[k][0]}${act ? ": your turn" : ""}` : `${names[k][0]}  ${hd.length}`, w = Math.max(88, s.length * 9 + 22);
        rr(g, tx - w / 2, ty - 15, w, 30, 15);
        g.fillStyle = on ? names[k][1] : INK;
        g.fill();
        if (on) {
          g.lineWidth = 2.5;
          g.strokeStyle = "#fff";
          g.stroke();
        }
        label(g, s, tx, ty + 1, 16, "#fff", "");
        if (hd.length === 1 && Math.sin(t * 9) > 0) label(g, "!", tx + w / 2 + 12, ty, 30, "#ffd23f");
      });
      say.forEach((q) => {
        const [x, y] = seatAt(q.who), w = q.s.length * 12 + 26, px = clamp(x, w / 2 + 6, cv.w - w / 2 - 6), py = q.who === mine ? cv.h - W * 2.15 : y + (y < 160 ? W * 1.1 : -W * 0.9), k = Math.min(1, (1.5 - q.t) * 8);
        g.save();
        g.translate(px, py);
        g.scale(k, k);
        rr(g, -w / 2, -19, w, 38, 19);
        g.fillStyle = "#ffffff";
        g.fill();
        label(g, q.s, 0, 1, 20, "#e0353f", "");
        g.restore();
      });
      bits.draw(g);
      hit = [];
      if (h.auto || h.phase !== "play" || over >= 0) return;
      const by = cv.h - W * 2.28;
      if (cover) {
        g.fillStyle = "rgba(14,10,36,.82)";
        g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
        label(g, `${NAME[turn as 0 | 1]}'s turn`, cv.w / 2, cv.h / 2 - 20, 42, COL[turn as 0 | 1]);
        label(g, "Pass the screen, then tap to see your cards", cv.w / 2, cv.h / 2 + 26, Math.min(20, cv.w / 21), "#ffffff", "");
        return;
      }
      if ((hands[mine].length === 2 && act && hands[mine].some(ok) && !called[mine]) || risk === mine) button("call", "Last card!", cv.w - 148, by, 138, 46, risk === mine && Math.sin(t * 14) > 0 ? "#ffb81c" : "#e0353f", 20);
      if (risk > 0 && !h.duo) button("catch", `Catch ${names[risk][0]}!`, 10, by, 148, 46, "#e0353f", 18);
      if (drew && act) button("pass", "Pass", cv.w / 2 - 50, by, 100, 44, "#4a3f78");
      if (choose) {
        g.fillStyle = "rgba(14,10,36,.6)";
        g.fillRect(-20, -20, cv.w + 40, cv.h + 40);
        label(g, "Pick a colour", cv.w / 2, mid - 92, 30, "#ffffff");
        const s = Math.min(78, cv.w / 5);
        HUE.forEach((c, k) => button(`c${k}`, "", cv.w / 2 + (k - 2) * (s + 8) + 4, mid - s / 2, s, s, c));
      }

    },
    poster() {
      cv.shake = 0;
      arrange();
      W = Math.min(cv.w, cv.h) * 0.3;
      sprites.clear();
      const sh: [number, number][] = [[0, 7], [1, 12], [4, 13], [2, 4], [3, 11]];
      hands.forEach((q) => (q.length = 0));
      over = 9;
      const all = [...deck, ...pile];
      const five = sh.map(([c, v]) => all.find((q) => q.c === c && q.v === v) ?? all[0]);
      five.forEach((c, i) => {
        const q = i - 2;
        Object.assign(c, { x: cv.w / 2 + q * W * 0.66, y: cv.h * 0.56 + Math.abs(q) * W * 0.14, a: q * 0.19, s: 1.18, flip: 1, paint: -1 });
      });
      deck = [];
      pile = five;
      say = [];
      color = 1;
      n = 2;
      names = [["", ""], ["", ""]];
      hands = [];
      const w = h.clean;
      h.clean = true;
      hands = [[], []];
      this.draw(0);
      h.clean = w;
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      if (hands.length) arrange();
    },
    destroy: () => cv.destroy(),
  };
}

