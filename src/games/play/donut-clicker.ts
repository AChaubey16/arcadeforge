import { K, read, write } from "@/lib/store";
import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 98, root: 41, mood: "major", chords: [0, 3, 5, 4], lead: [2, -1, 4, -1, 5, 4, 2, -1, 0, -1, 2, 4, 2, -1, -1, -1] };

const SAVE = "donut";
interface Save {
  d: number;
  all: number;
  own: number[];
  at: number;
  lv: number;
}
interface Item {
  name: string;
  cost: number;
  rate: number;
  color: string;
  note: string;
}
const ITEMS: Item[] = [
  { name: "Rolling Pin", cost: 20, rate: 1, color: "#e8a552", note: "per tap" },
  { name: "Baker", cost: 60, rate: 1, color: "#ff7ab8", note: "a second" },
  { name: "Oven", cost: 650, rate: 8, color: "#ff6a3d", note: "a second" },
  { name: "Food Truck", cost: 7500, rate: 52, color: "#2fc4a4", note: "a second" },
  { name: "Donut Farm", cost: 90000, rate: 340, color: "#6fce3f", note: "a second" },
  { name: "Factory", cost: 1.1e6, rate: 2300, color: "#5b7bff", note: "a second" },
  { name: "Sprinkle Rocket", cost: 15e6, rate: 17000, color: "#ff4f5e", note: "a second" },
  { name: "Donut Moon", cost: 220e6, rate: 130000, color: "#a06bff", note: "a second" },
];
const SKINS: Record<string, { ice: string; dots: string[]; dough: string }> = {
  berry: { ice: "#ff7ab8", dots: ["#ffffff", "#ffd23f", "#6fe3ff", "#8dff7a", "#ff4f5e"], dough: "#e9a956" },
  choco: { ice: "#6b3a22", dots: ["#ffffff", "#ffc9d9", "#ffd23f", "#8fe3ff", "#ff8a5c"], dough: "#dc9a4c" },
  matcha: { ice: "#9ccf5a", dots: ["#ffffff", "#fff3b0", "#ff9fc0", "#5f8f2f", "#ffffff"], dough: "#e6ad62" },
  cosmic: { ice: "#4b2fd0", dots: ["#6ff7ff", "#ffffff", "#ff7af0", "#ffd23f", "#9f8bff"], dough: "#b98adf" },
};
const UNITS = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc"];
export function short(n: number) {
  if (n < 1000) return n < 10 && n % 1 > 0.05 ? n.toFixed(1) : String(Math.floor(n));
  const e = Math.min(UNITS.length - 1, Math.floor(Math.log10(n) / 3)), v = n / 1000 ** e;
  return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : String(Math.floor(v))) + UNITS[e];
}
const cost = (i: number, n: number) => Math.ceil(ITEMS[i].cost * 1.15 ** n);
/** Each tenth helper doubles that crew. */
const crew = (n: number) => 2 ** Math.floor(n / 10);
const levelAt = (all: number) => (all < 30 ? 1 : 1 + Math.floor(Math.log(all / 30) / Math.log(2.6)) + 1);
const goal = (lv: number) => 30 * 2.6 ** (lv - 1);

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits();
  let s: Save = { d: 0, all: 0, own: ITEMS.map(() => 0), at: 0, lv: 1 }, demo = true, t = 0;
  let squash = 0, vs = 0, spin = 0, heat = 0, frenzy = 0, frenzyX = 1, saveT = 0, tapT = 0, hold = 0, pulse: number[] = ITEMS.map(() => 0), shown = 0, hover = -1, real = 0, botT = 0, taps = 0, posed = false;
  let gold: { x: number; y: number; t: number; a: number } | null = null, goldT = 18;
  let rain: { x: number; y: number; v: number; r: number; a: number; s: number }[] = [];
  let W = 1, H = 1, wide = true, CX = 0, CY = 0, R = 100, shop = { x: 0, y: 0, w: 0, h: 0, cols: 1, rows: 8 };

  const perSec = () => s.own.reduce((a, n, i) => (i ? a + n * ITEMS[i].rate * crew(n) : a), 0);
  const perTap = () => (1 + s.own[0] * crew(s.own[0])) + perSec() * 0.04;
  const boost = () => (frenzy > 0 ? frenzyX : 1) * (heat >= 1 ? 2 : 1);

  /* art */
  let art: HTMLCanvasElement | null = null, tiny: HTMLCanvasElement | null = null, goldArt: HTMLCanvasElement | null = null, artKey = "";
  function donut(px: number, k: { ice: string; dots: string[]; dough: string }, many: number) {
    const o = document.createElement("canvas");
    o.width = o.height = px;
    const g = o.getContext("2d")!;
    g.scale(px / 400, px / 400);
    g.translate(200, 200);
    const ring = (r: number, hole: number) => {
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.arc(0, 0, hole, 0, TAU, true);
    };
    const dough = g.createRadialGradient(-50, -60, 30, 0, 0, 190);
    dough.addColorStop(0, shade(k.dough.slice(0, 7), 0.35));
    dough.addColorStop(0.65, k.dough);
    dough.addColorStop(1, shade(k.dough, -0.32));
    ring(188, 56);
    g.fillStyle = dough;
    g.fill("evenodd");
    // Pale belt where the dough rose out of the oil.
    g.strokeStyle = "rgba(255,236,190,.55)";
    g.lineWidth = 9;
    g.beginPath();
    g.arc(0, 0, 176, 0.3, 2.7);
    g.stroke();
    const edge = (base: number, amp: number, n: number, ph: number) => {
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * TAU, r = base + Math.sin(a * n + ph) * amp + Math.sin(a * (n * 2 - 3) + 1) * amp * 0.45;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    };
    const ice = (dy: number, fill: string | CanvasGradient) => {
      g.save();
      g.translate(0, dy);
      g.beginPath();
      edge(163, 8, 9, 0.6);
      g.closePath();
      g.moveTo(70, 0);
      g.arc(0, 0, 69, 0, TAU, true);
      g.fillStyle = fill;
      g.fill("evenodd");
      g.restore();
    };
    ice(8, shade(k.ice, -0.38));
    const top = g.createRadialGradient(-60, -80, 20, 0, 0, 180);
    top.addColorStop(0, shade(k.ice, 0.42));
    top.addColorStop(0.55, k.ice);
    top.addColorStop(1, shade(k.ice, -0.12));
    ice(0, top);
    // Inner rim shadow gives the ring its roundness.
    g.lineWidth = 12;
    g.strokeStyle = shade(k.ice, -0.25);
    g.globalAlpha = 0.45;
    g.beginPath();
    g.arc(0, 0, 76, 0, TAU);
    g.stroke();
    g.globalAlpha = 1;
    const r = seeded(12);
    for (let i = 0; i < many; i++) {
      const a = (i / many) * TAU * 7.03 + r() * 0.5, q = 88 + ((i * 37) % 62) + r() * 6;
      g.save();
      g.translate(Math.cos(a) * q, Math.sin(a) * q);
      g.rotate(r() * TAU);
      const c = k.dots[i % k.dots.length];
      rr(g, -12, -3, 24, 10, 5);
      g.fillStyle = "rgba(0,0,0,.2)";
      g.fill();
      rr(g, -12, -5, 24, 10, 5);
      g.fillStyle = c;
      g.fill();
      rr(g, -8, -4, 12, 3, 1.5);
      g.fillStyle = "rgba(255,255,255,.55)";
      g.fill();
      g.restore();
    }
    g.lineCap = "round";
    g.strokeStyle = "rgba(255,255,255,.62)";
    g.lineWidth = 15;
    g.beginPath();
    g.arc(0, 0, 130, 3.55, 4.35);
    g.stroke();
    g.lineWidth = 13;
    g.beginPath();
    g.arc(0, 0, 130, 4.56, 4.66);
    g.stroke();
    return o;
  }
  function paint() {
    const px = Math.round(R * 2 * Math.min(2, window.devicePixelRatio || 1)), key = `${px}${h.skin}`;
    if (key === artKey) return;
    artKey = key;
    const k = SKINS[h.skin] ?? SKINS.berry;
    art = donut(px, k, 46);
    tiny = donut(96, k, 16);
    goldArt = donut(220, { ice: "#ffd23f", dots: ["#ffffff", "#fff3b0", "#ffb01f"], dough: "#f0a020" }, 26);
  }
  /** Little drawings for the shop, in a 48 unit box. */
  function icon(g: Ctx, i: number, x: number, y: number, k: number) {
    g.save();
    g.translate(x, y);
    g.scale(k / 48, k / 48);
    g.lineJoin = g.lineCap = "round";
    const box = (c: string, a: number, b: number, w: number, hh: number, r: number) => {
      rr(g, a, b, w, hh, r);
      g.fillStyle = c;
      g.fill();
    };
    const poly = (c: string, p: number[][]) => {
      g.beginPath();
      p.forEach(([a, b]) => g.lineTo(a, b));
      g.closePath();
      g.fillStyle = c;
      g.fill();
    };
    if (i === 0) {
      g.rotate(-0.72);
      box("#8a5228", -23, -3.5, 46, 7, 3.5);
      box("#d99a55", -15, -8, 30, 16, 5);
      box("#f0bd7e", -13, -6, 26, 4.5, 2);
    } else if (i === 1) {
      box("#ffffff", -14, 7, 28, 17, 8);
      disc(g, 0, 0, 11, "#f6c6a2");
      box("#ffffff", -10, -15, 20, 11, 3);
      for (const [a, b, r] of [[-8, -16, 7], [8, -16, 7], [0, -19, 8]]) disc(g, a, b, r, "#ffffff");
      disc(g, -4, 0, 1.8, "#1a1626");
      disc(g, 4, 0, 1.8, "#1a1626");
      g.strokeStyle = "#5b3420";
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(-6, 5);
      g.quadraticCurveTo(0, 8.5, 6, 5);
      g.stroke();
      poly("#ff4f5e", [[-6, 11], [6, 11], [0, 17]]);
    } else if (i === 2) {
      box("#5b6480", -20, -21, 40, 43, 6);
      box("#3c4454", -20, -21, 40, 10, 5);
      for (const a of [-12, -4, 4]) disc(g, a, -16, 2.4, "#ffd23f");
      disc(g, 13, -16, 2.6, "#ff4f5e");
      box("#2a2036", -15, -6, 30, 22, 4);
      box("#ff8a2a", -12, -3, 24, 16, 3);
      disc(g, 0, 6, 6, "#ffd98a");
      disc(g, 0, 6, 2.2, "#ff8a2a");
    } else if (i === 3) {
      box("#ffffff", -23, -13, 32, 26, 4);
      box("#ffb7d3", 7, -5, 16, 18, 4);
      box("#8fe3ff", 11, -2, 9, 8, 2);
      box("#4a3a5c", -19, -7, 22, 11, 2);
      for (let q = 0; q < 6; q++) box(q % 2 ? "#ffffff" : "#ff5f7e", -23 + q * 5.4, -17, 5.4, 9, 2);
      for (const a of [-12, 13]) {
        disc(g, a, 14, 6, "#2a2036");
        disc(g, a, 14, 2.6, "#dfe5ef");
      }
    } else if (i === 4) {
      box("#9a5b30", -22, 12, 44, 10, 4);
      for (const a of [-13, 0, 13]) {
        g.strokeStyle = "#3f9a35";
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(a, 13);
        g.lineTo(a, -4);
        g.stroke();
        const y2 = a ? -7 : -13;
        disc(g, a, y2, 7.5, "#e9a956");
        disc(g, a, y2 - 0.6, 6, "#ff7ab8");
        disc(g, a, y2, 2.4, "#6fce3f");
      }
    } else if (i === 5) {
      box("#7b8bb8", 8, -21, 8, 24, 2);
      disc(g, 13, -23, 5, "#ffffff");
      poly("#8fa2e6", [[-22, 20], [-22, -4], [-10, -11], [-10, -4], [2, -11], [2, -4], [22, -4], [22, 20]]);
      for (const a of [-17, -5, 7]) box("#ffe37a", a, 2, 8, 7, 1.5);
      box("#4a5aa8", -4, 11, 9, 9, 1.5);
    } else if (i === 6) {
      g.rotate(0.6);
      poly("#ffb01f", [[-6, 15], [6, 15], [0, 25]]);
      poly("#3fa9ff", [[-15, 16], [-8, 2], [8, 2], [15, 16]]);
      g.beginPath();
      g.moveTo(0, -24);
      g.bezierCurveTo(14, -10, 10, 10, 7, 15);
      g.lineTo(-7, 15);
      g.bezierCurveTo(-10, 10, -14, -10, 0, -24);
      g.fillStyle = "#ffffff";
      g.fill();
      disc(g, 0, -5, 5, "#ff5f7e");
      disc(g, 0, -5, 2.6, "#8fe3ff");
    } else {
      disc(g, 0, 0, 20, "#cfc0ff");
      disc(g, 0, 0, 7, "#3a2a7a");
      for (const [a, b, r] of [[-11, -8, 3.4], [11, 8, 4], [10, -10, 2.4], [-9, 11, 2.6]]) disc(g, a, b, r, "#a893f0");
      g.strokeStyle = "#ffd23f";
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(0, 0, 25, 8, -0.4, 0.5, 3.6);
      g.stroke();
    }
    g.restore();
  }
  function fit() {
    W = cv.w;
    H = cv.h;
    wide = W > H * 1.05;
    if (demo && !wide && H < 420) {
      // Square previews show the donut only.
      shop = { x: 0, y: H + 80, w: W, h: 200, cols: 2, rows: 4 };
      CX = W / 2;
      CY = H * 0.6;
      R = H * 0.27;
    } else if (wide) {
      const w = clamp(W * 0.37, 250, 370);
      shop = { x: W - w - 12, y: 66, w, h: H - 78, cols: 1, rows: 8 };
      CX = (W - w - 12) / 2;
      CY = H * 0.57;
      R = Math.min((W - w) * 0.34, H * 0.27);
    } else {
      const hh = clamp(H * 0.4, 240, 340);
      shop = { x: 10, y: H - hh - 10, w: W - 20, h: hh, cols: 2, rows: 4 };
      CX = W / 2;
      const top = 150, bot = shop.y - 40;
      R = Math.min(W * 0.33, (bot - top) * 0.46);
      CY = (top + bot) / 2 + 12;
    }
    paint();
  }
  const slot = (i: number) => {
    const gap = 6, w = (shop.w - gap * (shop.cols - 1)) / shop.cols, hh = (shop.h - gap * (shop.rows - 1)) / shop.rows;
    return { x: shop.x + (i % shop.cols) * (w + gap), y: shop.y + Math.floor(i / shop.cols) * (hh + gap), w, h: hh };
  };
  /** Items appear once they are nearly affordable, with one mystery slot after that. */
  const known = () => {
    let n = 2;
    while (n < ITEMS.length && (s.own[n - 1] > 0 || s.all >= ITEMS[n].cost * 0.35)) n++;
    return n;
  };
  const live = () => h.phase === "play" && !demo;
  function store() {
    if (demo) return;
    s.at = Date.now();
    write(SAVE, s);
    if (s.lv > read(K.best("donut-clicker"), 0)) write(K.best("donut-clicker"), s.lv);
  }
  function away() {
    const gone = (Date.now() - s.at) / 1000, rate = perSec();
    if (s.at && gone > 60 && rate > 0) {
      const got = rate * Math.min(gone, 8 * 3600) * 0.5;
      s.d += got;
      s.all += got;
      h.toast(`Your crew baked ${short(got)} while you were away`, true);
    }
  }
  function reset() {
    store();
    demo = h.auto || h.phase !== "play";
    bits.list = [];
    rain = [];
    gold = null;
    goldT = demo ? 5 : 16;
    heat = frenzy = squash = vs = saveT = tapT = botT = taps = 0;
    pulse = ITEMS.map(() => 0);
    if (demo) s = { d: 4.2e6, all: 9e6, own: [14, 21, 17, 12, 8, 3, 0, 0], at: 0, lv: levelAt(9e6) };
    else {
      const o = read<Partial<Save>>(SAVE, {});
      const num = (v: unknown) => (typeof v === "number" && isFinite(v) && v >= 0 ? v : 0);
      s = { d: num(o.d), all: num(o.all), own: ITEMS.map((_, i) => Math.floor(num(o.own?.[i]))), at: num(o.at), lv: 1 };
      s.lv = levelAt(s.all);
      away();
      store();
    }
    shown = s.d;
    real = Date.now();
    fit();
  }
  function earn(n: number) {
    s.d += n;
    s.all += n;
    const lv = levelAt(s.all);
    if (lv > s.lv) {
      const up = lv - s.lv;
      s.lv = lv;
      if (live()) {
        h.toast(`Bakery level ${lv}!`, true);
        h.coin(3 * up);
        h.sound.winner();
        store();
      }
      for (let i = 0; i < 3; i++) bits.burst(CX + rand(-R, R), CY + rand(-R, R), ["#ffd23f", "#ff7ab8", "#6fe3ff", "#8dff7a", "#ffffff"], 18, 380, 7, { kind: "chip", life: 1.2, up: 160 });
    }
  }
  function tap(x: number, y: number) {
    const n = perTap() * boost();
    earn(n);
    taps++;
    vs = Math.max(-3.6, vs - 3);
    tapT = 0.35;
    heat = Math.min(1.25, heat + (heat >= 1 ? 0.035 : 0.05));
    bits.text(x + rand(-16, 16), y - 14, `+${short(n)}`, heat >= 1 ? "#ffd23f" : "#ffffff", 24 + (heat >= 1 ? 8 : 0));
    bits.burst(x, y, [...(SKINS[h.skin] ?? SKINS.berry).dots], 5, 260, 5, { kind: "chip", life: 0.7, up: 120 });
    if (rain.length < 60) drop();
    if (live()) h.sound.tone(rand(300, 340) * (heat >= 1 ? 1.35 : 1), 0.07, { type: "sine", vol: 0.16, to: 170 });
  }
  function drop() {
    rain.push({ x: rand(0, wide ? shop.x : W), y: -30, v: rand(150, 330), r: rand(9, 19), a: rand(0, 6), s: rand(-2, 2) });
  }
  function buy(i: number) {
    const c = cost(i, s.own[i]);
    if (s.d < c) {
      if (live()) h.sound.tone(150, 0.12, { type: "square", vol: 0.06 });
      return false;
    }
    s.d -= c;
    s.own[i]++;
    pulse[i] = 1;
    const b = slot(i);
    bits.burst(b.x + 34, b.y + b.h / 2, [ITEMS[i].color, "#ffffff", "#ffd23f"], 14, 240, 6, { life: 0.6 });
    if (live()) {
      h.sound.coin(Math.min(9, s.own[i] % 10));
      if (s.own[i] % 10 === 0) {
        h.toast(`${s.own[i]} ${ITEMS[i].name}s! Output doubled`, true);
        h.sound.winner();
        h.coin(5);
      }
      store();
    }
    return true;
  }
  function grab() {
    if (!gold) return;
    bits.burst(gold.x, gold.y, ["#ffd23f", "#fff3b0", "#ffffff"], 34, 420, 8, { life: 1 });
    bits.ring(gold.x, gold.y, "#ffd23f", 130);
    if (Math.random() < 0.5 && perSec() > 0) {
      const n = Math.max(perTap() * 25, perSec() * 70);
      earn(n);
      if (live()) h.toast(`Golden donut! +${short(n)}`, true);
    } else {
      frenzy = 14;
      frenzyX = 7;
      if (live()) h.toast("Golden rush! Everything ×7", true);
    }
    if (live()) {
      h.sound.winner();
      h.coin(2);
    }
    gold = null;
    goldT = rand(35, 70);
  }

  return {
    reset,
    update(dt) {
      t += dt;
      // The loop sleeps in hidden tabs; the bakery does not.
      const now = Date.now();
      if (!demo && now - real > 60000) {
        s.at = real;
        away();
      }
      real = now;
      earn(perSec() * boost() * dt);
      frenzy = Math.max(0, frenzy - dt);
      tapT = Math.max(0, tapT - dt);
      heat = Math.max(0, heat - dt * (tapT > 0 ? 0.05 : 0.45));
      vs += (-squash * 260 - vs * 13) * dt;
      squash += vs * dt;
      spin += dt * (0.1 + (frenzy > 0 ? 0.9 : 0));
      pulse = pulse.map((p) => Math.max(0, p - dt * 3));
      shown += (s.d - shown) * ease(14, dt);
      const i = h.input;
      if (demo) {
        botT -= dt;
        if (botT < 0) {
          botT = rand(0.09, 0.17);
          const a = rand(0, TAU), q = rand(0.35, 0.8) * R;
          tap(CX + Math.cos(a) * q, CY + Math.sin(a) * q);
          if (Math.random() < 0.13) for (let k = 6; k >= 0; k--) if (Math.random() < 0.5 && s.d >= cost(k, s.own[k])) {
            buy(k);
            break;
          }
          if (gold && gold.t > 1.2) grab();
        }
      } else {
        hover = -1;
        for (let k = 0; k < known(); k++) {
          const b = slot(k);
          if (i.x > b.x && i.x < b.x + b.w && i.y > b.y && i.y < b.y + b.h) hover = k;
        }
        if (i.pressed) {
          if (gold && Math.hypot(i.x - gold.x, i.y - gold.y) < 58) grab();
          else if (hover >= 0) {
            buy(hover);
            hold = -0.45;
          } else if (Math.hypot(i.x - CX, i.y - CY) < R * 1.12) tap(i.x, i.y);
        } else if (i.down && hover >= 0) {
          // Hold to keep buying.
          hold += dt;
          if (hold > 0.09) {
            hold = 0;
            buy(hover);
          }
        }
        if (i.hit("Space")) tap(CX + rand(-R, R) * 0.5, CY + rand(-R, R) * 0.4);
        for (let k = 0; k < known(); k++) if (i.hit(`Digit${k + 1}`)) buy(k);
      }
      goldT -= dt;
      if (goldT < 0 && !gold) {
        const a = rand(0, TAU);
        gold = { x: clamp(CX + Math.cos(a) * R * 1.35, 50, (wide ? shop.x : W) - 50), y: clamp(CY + Math.sin(a) * R * 1.2, 170, wide ? H - 60 : shop.y - 50), t: 0, a: rand(0, 6) };
        if (live()) h.sound.tone(1200, 0.4, { type: "sine", vol: 0.12, to: 1800 });
      }
      if (gold && (gold.t += dt) > 11) {
        gold = null;
        goldT = rand(25, 50);
      }
      if (perSec() > 0 && Math.random() < dt * Math.min(9, 0.6 + Math.log10(perSec() + 1) * 1.5) * (frenzy > 0 ? 3 : 1) && rain.length < 60) drop();
      for (const r of rain) {
        r.y += r.v * dt;
        r.a += r.s * dt;
      }
      rain = rain.filter((r) => r.y < H + 40);
      bits.update(dt);
      saveT += dt;
      if (saveT > 5) {
        saveT = 0;
        store();
      }
      h.score(s.lv);
      h.stat(`${short(perSec() * boost())} a second`);
    },
    draw(dt) {
      cv.begin(dt);
      const g = cv.g;
      const night = clamp((s.lv - 14) / 8, 0, 1);
      const mix = (a: string, b: string) => {
        const p = (c: string, q: number) => parseInt(c.slice(1 + q * 2, 3 + q * 2), 16);
        return `rgb(${[0, 1, 2].map((q) => Math.round(lerp(p(a, q), p(b, q), night))).join()})`;
      };
      cv.sky([[0, mix("#ff9ecb", "#241a5e")], [0.55, mix("#ffd0a8", "#6b3fa8")], [1, mix("#fff0c9", "#ff8fb0")]]);
      // Sun rays behind the donut.
      g.save();
      g.translate(CX, CY);
      g.rotate(t * 0.06);
      g.fillStyle = frenzy > 0 ? "rgba(255,210,63,.34)" : "rgba(255,255,255,.17)";
      const far = Math.hypot(W, H);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a) * far, Math.sin(a) * far);
        g.lineTo(Math.cos(a + 0.22) * far, Math.sin(a + 0.22) * far);
        g.fill();
      }
      g.restore();
      if (night > 0) {
        const r = seeded(5);
        for (let i = 0; i < 50; i++) disc(g, r() * W, r() * H * 0.7, r() * 1.8 + 0.5, `rgba(255,255,255,${night * (0.4 + 0.5 * Math.sin(t * 2 + i))})`);
      }
      if (s.own[7]) {
        const mx = CX - R * 1.3, my = CY - R * 1.05;
        icon(g, 7, mx, my + Math.sin(t) * 5, R * 0.75);
      }
      if (s.own[6]) for (let i = 0; i < Math.min(4, s.own[6]); i++) {
        const u = (t * 0.13 + i * 0.27) % 1;
        icon(g, 6, lerp(-60, wide ? shop.x + 40 : W + 60, u), lerp(H * 0.8, 60, u) + Math.sin(u * 9 + i) * 20, 52);
      }
      for (const r of rain) {
        g.save();
        g.globalAlpha = 0.75;
        g.translate(r.x, r.y);
        g.rotate(r.a);
        g.drawImage(tiny!, -r.r, -r.r, r.r * 2, r.r * 2);
        g.restore();
      }
      // Bakers and pins circle the donut.
      const n1 = Math.min(14, s.own[1]), n0 = Math.min(18, s.own[0]);
      for (let i = 0; i < n0; i++) {
        const a = (i / n0) * TAU + t * 0.25, poke = Math.max(0, Math.sin(t * 5 - i * 0.8)) * 7;
        const q = R * 1.14 + 10 - poke;
        g.save();
        g.translate(CX + Math.cos(a) * q, CY + Math.sin(a) * q);
        g.rotate(a + 0.72);
        icon(g, 0, 0, 0, R * 0.17);
        g.restore();
      }
      // The donut.
      const hot = heat >= 1, sx = 1 - squash * 0.5, sy = 1 + squash;
      g.save();
      g.translate(CX, CY + R * 1.03);
      g.scale(1, 0.16);
      disc(g, 0, 0, R * 0.92 * sx, "rgba(90,30,60,.2)");
      g.restore();
      if (hot || frenzy > 0) {
        const gr = g.createRadialGradient(CX, CY, R * 0.6, CX, CY, R * 1.5);
        gr.addColorStop(0, "rgba(255,190,40,.75)");
        gr.addColorStop(1, "rgba(255,190,40,0)");
        g.fillStyle = gr;
        g.fillRect(CX - R * 1.6, CY - R * 1.6, R * 3.2, R * 3.2);
      }
      g.save();
      g.translate(CX, CY + Math.sin(t * 1.8) * 4);
      g.scale(clamp(sx, 0.7, 1.3), clamp(sy, 0.7, 1.3));
      g.rotate(Math.sin(spin) * 0.22);
      g.drawImage(art!, -R, -R, R * 2, R * 2);
      g.restore();
      for (let i = 0; i < n1; i++) {
        const x = CX + (i - (n1 - 1) / 2) * Math.min(R * 0.3, (R * 2.5) / n1);
        icon(g, 1, x, Math.min(CY + R * 1.16, wide ? H - 26 : shop.y - 22) - Math.abs(Math.sin(t * 5 + i * 1.3)) * 8, R * 0.3);
      }
      if (gold) {
        const p = Math.min(1, gold.t * 4) * (gold.t > 9 ? 0.8 + Math.sin(t * 18) * 0.15 : 1), r = 42 * p * (1 + Math.sin(t * 6) * 0.06);
        const gr = g.createRadialGradient(gold.x, gold.y, 10, gold.x, gold.y, 82);
        gr.addColorStop(0, "rgba(255,236,140,.95)");
        gr.addColorStop(1, "rgba(255,220,80,0)");
        g.fillStyle = gr;
        g.fillRect(gold.x - 84, gold.y - 84, 168, 168);
        g.save();
        g.translate(gold.x, gold.y);
        g.rotate(Math.sin(t * 3) * 0.3);
        g.drawImage(goldArt!, -r, -r, r * 2, r * 2);
        g.restore();
      }
      if (posed || h.clean) return;
      /* counters */
      const cy = wide ? 98 : 92, big = Math.min(wide ? 52 : 46, W * 0.12);
      const txt = short(shown);
      label(g, txt, CX + 20, cy, big, "#ffffff", "rgba(90,30,70,.9)");
      g.drawImage(tiny!, CX + 20 - g.measureText(txt).width / 2 - big * 1.15, cy - big * 0.46, big * 0.9, big * 0.9);
      // Level bar.
      const lw = Math.min(250, (wide ? shop.x : W) * 0.62), ly = cy + big * 0.62 + 8, from = s.lv > 1 ? goal(s.lv - 1) : 0, prog = clamp((s.all - from) / (goal(s.lv) - from), 0, 1);
      rr(g, CX - lw / 2, ly, lw, 20, 10);
      g.fillStyle = "rgba(90,30,70,.45)";
      g.fill();
      rr(g, CX - lw / 2 + 3, ly + 3, Math.max(14, (lw - 6) * prog), 14, 7);
      g.fillStyle = "#ffd23f";
      g.fill();
      label(g, `Bakery level ${s.lv}`, CX, ly + 11, 13, "#ffffff", "rgba(90,30,70,.9)");
      if (frenzy > 0) {
        const q = 1 + Math.sin(t * 10) * 0.05;
        label(g, `×${frenzyX}  ${Math.ceil(frenzy)}s`, CX, CY, R * 0.34 * q, "#ffd23f");
      } else if (heat > 0.15) {
        g.lineCap = "round";
        g.lineWidth = 9;
        g.strokeStyle = "rgba(90,30,70,.4)";
        g.beginPath();
        g.arc(CX, CY, R * 0.25, 0, TAU);
        g.stroke();
        g.strokeStyle = hot ? "#ffd23f" : "#ffffff";
        g.beginPath();
        g.arc(CX, CY, R * 0.25, -Math.PI / 2, -Math.PI / 2 + Math.min(1, heat) * TAU);
        g.stroke();
        if (hot) label(g, "×2", CX, CY + 1, R * 0.23, "#ffd23f");
      }
      /* shop */
      const seen = known();
      ITEMS.forEach((it, i) => {
        const b = slot(i), n = s.own[i], c = cost(i, n), can = s.d >= c, on = i < seen;
        if (i > seen) return;
        const p = pulse[i], lift = hover === i && on && !h.input.touch ? 2 : 0;
        rr(g, b.x, b.y + 4, b.w, b.h, 13);
        g.fillStyle = "rgba(90,30,70,.32)";
        g.fill();
        rr(g, b.x, b.y - lift, b.w, b.h, 13);
        g.fillStyle = !on ? "rgba(255,255,255,.4)" : can ? "#ffffff" : "rgba(255,248,240,.72)";
        g.fill();
        if (can && on) {
          g.lineWidth = 2.5;
          g.strokeStyle = it.color;
          g.stroke();
        }
        const cyy = b.y + b.h / 2 - lift, is = Math.min(b.h * 0.86, shop.cols > 1 ? 40 : 48), ix = b.x + is * 0.5 + 9;
        rr(g, ix - is / 2, cyy - is / 2, is, is, 10);
        g.fillStyle = on ? it.color : "rgba(90,30,70,.3)";
        g.globalAlpha = can || !on ? 1 : 0.6;
        g.fill();
        g.globalAlpha = 1;
        if (!on) {
          label(g, "?", ix, cyy + 1, is * 0.6, "#ffffff", "");
          label(g, `Unlocks at ${short(it.cost * 0.35)}`, ix + is * 0.5 + 10, cyy, shop.cols > 1 ? 12 : 15, "#5b2a4a", "", "left");
          return;
        }
        g.globalAlpha = can ? 1 : 0.75;
        icon(g, i, ix, cyy, is * 0.84 * (1 + p * 0.3));
        g.globalAlpha = 1;
        const tx = ix + is * 0.5 + 9, fs = clamp(b.h * 0.33, 13, shop.cols > 1 ? 14 : 18), ink = can ? "#3a1c33" : "#8a6a7e";
        label(g, it.name, tx, cyy - b.h * 0.19, fs, ink, "", "left");
        g.drawImage(tiny!, tx, cyy + b.h * 0.2 - fs * 0.5, fs, fs);
        label(g, short(c), tx + fs + 4, cyy + b.h * 0.21, fs * 0.95, can ? "#d1407f" : "#a5899a", "", "left");
        if (shop.cols === 1) {
          g.font = `600 ${fs * 0.72}px system-ui, sans-serif`;
          g.textAlign = "left";
          g.fillStyle = "#9a7a8d";
          g.fillText(`+${short(it.rate * crew(n))} ${it.note}`, tx + fs + 14 + short(c).length * fs * 0.58, cyy + b.h * 0.21);
        }
        label(g, String(n), b.x + b.w - 12, cyy, shop.cols > 1 ? 21 : 27, n ? it.color : "#d8c4d0", "", "right");
        // Ten steps to the next doubling.
        if (n) {
          rr(g, b.x + 12, b.y + b.h - 5 - lift, ((b.w - 24) * (n % 10)) / 10, 3, 1.5);
          g.fillStyle = it.color;
          g.fill();
        }
      });
      if (live() && taps < 4 && s.all < 30) label(g, h.input.touch ? "Tap the donut!" : "Click the donut!", CX, wide ? H - 34 : shop.y - 20, 24, "#ffffff", "rgba(90,30,70,.9)");
      bits.draw(g);
    },
    poster() {
      s = { d: 7.7e6, all: 6e8, own: [16, 11, 14, 12, 9, 6, 3, 1], at: 0, lv: 9 };
      shown = s.d;
      heat = 1.1;
      frenzy = 0;
      hover = -1;
      t = 6.5;
      vs = 0;
      squash = 0.04;
      rain = [];
      bits.list = [];
      const keep = { CX, CY, R, wide, shop };
      // Covers show the donut alone, big and centred.
      wide = false;
      CX = W * 0.5;
      CY = H * 0.55;
      R = H * 0.36;
      shop = { ...shop, y: H + 60 };
      paint();
      const r = seeded(3);
      for (let i = 0; i < 24; i++) rain.push({ x: r() * W, y: r() * H, v: 0, r: 12 + r() * 16, a: r() * 6, s: 0 });
      gold = { x: W * 0.84, y: H * 0.3, t: 2, a: 0 };
      posed = true;
      this.draw(0);
      posed = false;
      gold = null;
      ({ CX, CY, R, wide, shop } = keep);
      paint();
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      fit();
    },
    destroy() {
      store();
      cv.destroy();
    },
  };
}
