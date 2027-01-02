import { Bits, Canvas2, rr, label, shade } from "../kit/two";
import { Buttons } from "../kit/hud";
import { PLACES, Scenery } from "../kit/scenery";
import { clamp, ease, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 72, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, -1, -1, 4, -1, -1, 2, -1, -1, 5, -1, -1, -1, 4, -1], beat: "soft" };

/** Pictures from around the site, easiest first. */
const PICS = ["cube-isle", "deep-hook", "happy-mart", "mahjong-garden", "kart-cup", "sugar-swap", "snow-sled-3d", "castle-guard", "mini-putt", "helix-drop", "midnight-drift", "carrom-king", "road-hopper", "potion-sort", "sky-pilot", "chess-royal", "ludo", "parking-jam", "strike-alley", "donut-clicker", "hill-truck", "snakes-and-ladders", "fruit-drop-merge", "last-ember"];
const grid = (lv: number) => (lv <= 3 ? 3 : lv <= 8 ? 4 : lv <= 14 ? 5 : lv <= 20 ? 6 : 7);
/** Table, board. */
const SKIN: Record<string, [string, string]> = { classic: ["#8a5a38", "#f3e6d0"], slate: ["#3a4460", "#dfe6f5"], mint: ["#2f7a68", "#e0f7ee"], plum: ["#5a2f6a", "#f5e4fa"] };
interface Piece { i: number; j: number; x: number; y: number; tx: number; ty: number; home: boolean; lift: number; glow: number; e: number[]; off: boolean }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons();
  let N = 3, ps: Piece[] = [], img: HTMLImageElement | HTMLCanvasElement | null = null, hold: Piece | null = null, ox = 0, oy = 0, t = 0, done = 0, pace = 0, peek = 0, peeks = 0, edges = false, art: HTMLCanvasElement[] = [], artS = 0, page = 0;
  const wide = () => cv.w > cv.h * 1.1;
  function area() {
    const w = wide(), W = w ? Math.min(cv.h - 76, cv.w * 0.58) : Math.min(cv.w - 20, cv.h * 0.56), s = W / N, x = w ? 16 : (cv.w - W) / 2, y = w ? 60 + (cv.h - 70 - W) / 2 : 62;
    return { W, s, x, y, tx: w ? x + W + 14 : 6, ty: w ? 60 : y + W + 14, tw: w ? cv.w - W - 42 : cv.w - 12, th: w ? cv.h - 128 : cv.h - y - W - 78 };
  }
  /** Outline of one piece. Each side bulges out (1), in (-1) or is flat (0). */
  function path(g: CanvasRenderingContext2D, s: number, e: number[]) {
    g.beginPath();
    g.moveTo(-s / 2, -s / 2);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a), p = (u: number, v: number): [number, number] => [(u * c - v * n) * s, (u * n + v * c) * s], d = -e[k];
      if (d) {
        g.lineTo(...p(-0.12, -0.5));
        g.bezierCurveTo(...p(-0.06, -0.5 + d * 0.06), ...p(-0.2, -0.5 + d * 0.13), ...p(-0.12, -0.5 + d * 0.2));
        g.bezierCurveTo(...p(-0.07, -0.5 + d * 0.27), ...p(0.07, -0.5 + d * 0.27), ...p(0.12, -0.5 + d * 0.2));
        g.bezierCurveTo(...p(0.2, -0.5 + d * 0.13), ...p(0.06, -0.5 + d * 0.06), ...p(0.12, -0.5));
      }
      g.lineTo(...p(0.5, -0.5));
    }
    g.closePath();
  }
  /** Cut the picture once for the current size. */
  function cut() {
    const { s } = area(), q = Math.min(2, window.devicePixelRatio || 1), R = Math.ceil(s * 1.6 * q);
    artS = s;
    art = ps.map((p) => {
      const c = document.createElement("canvas");
      c.width = c.height = R;
      const g = c.getContext("2d")!;
      g.scale(q, q);
      g.translate(s * 0.8, s * 0.8);
      path(g, s, p.e);
      g.save();
      g.clip();
      if (img) {
        const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
        g.fillStyle = "#888";
        g.fillRect(-s, -s, s * 2, s * 2);
        // Draw the whole picture shifted, so the tabs carry on from the next piece.
        g.drawImage(img, 0, 0, iw, iw, -s / 2 - p.i * s, -s / 2 - p.j * s, s * N, s * N);
      }
      g.lineWidth = s * 0.035;
      g.strokeStyle = "rgba(255,255,255,.5)";
      g.translate(s * 0.012, s * 0.016);
      path(g, s, p.e);
      g.stroke();
      g.translate(-s * 0.026, -s * 0.034);
      g.strokeStyle = "rgba(0,0,0,.35)";
      path(g, s, p.e);
      g.stroke();
      g.restore();
      path(g, s, p.e);
      g.lineWidth = 1;
      g.strokeStyle = "rgba(20,10,30,.55)";
      g.stroke();
      return c;
    });
  }
  const home = (p: Piece) => {
    const { s, x, y } = area();
    return [x + (p.i + 0.5) * s, y + (p.j + 0.5) * s] as const;
  };
  const loose = () => ps.filter((p) => !p.home);
  const shown = () => loose().filter((p) => !edges || p.e.includes(0));
  function trayGrid() {
    const A = area(), q = A.s * (wide() ? 0.82 : 0.66), pad = q * 1.32, c = Math.max(1, Math.floor(A.tw / pad)), r = Math.max(1, Math.floor(A.th / pad));
    return { A, k: q / A.s, c, r, per: c * r, px: A.tw / c, py: A.th / r };
  }
  /** Pieces wait in pages beside the board. */
  function settle() {
    const G = trayGrid(), list = shown(), pages = Math.max(1, Math.ceil(list.length / G.per));
    page = clamp(page, 0, pages - 1);
    ps.forEach((p) => (p.off = !p.home));
    list.forEach((p, n) => {
      const k = n - page * G.per;
      if (k < 0 || k >= G.per || p === hold) return;
      p.tx = G.A.tx + ((k % G.c) + 0.5) * G.px;
      p.ty = G.A.ty + (Math.floor(k / G.c) + 0.5) * G.py;
      p.off = false;
    });
    if (hold) hold.off = false;
    return pages;
  }
  function lock(p: Piece) {
    p.home = true;
    p.glow = 1;
    [p.tx, p.ty] = home(p);
    h.sound.noise(0.05, { f: 2600, type: "bandpass", vol: 0.35 });
    h.sound.coin((N * N - loose().length) % 9);
    bits.burst(p.tx, p.ty, ["#ffffff", "#ffd23f"], 8, 150, 4, { life: 0.5 });
    if (!loose().length) {
      done = 0.01;
      h.sound.winner();
      for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 15, 340, 7, { kind: "chip", life: 1.5 });
    }
  }
  function load(slug: string) {
    // A painted scene stands in until the picture is there.
    const c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = c.height = 640;
    const o = { w: 640, h: 640, g, sky: cv.sky } as unknown as Canvas2;
    new Scenery(PLACES.meadow, 5).draw(o, 0, 2);
    img = c;
    const im = new Image();
    im.onload = () => {
      if (slug !== PICS[((h.level || 1) - 1) % PICS.length]) return;
      img = im;
      cut();
    };
    im.src = `/games/${slug}.webp`;
  }
  return {
    reset() {
      const lv = h.level || 1, r = seeded(lv * 31 + Math.floor(Math.random() * 999));
      N = grid(lv);
      const H = Array.from({ length: N * N }, () => (r() < 0.5 ? 1 : -1)), V = Array.from({ length: N * N }, () => (r() < 0.5 ? 1 : -1));
      ps = Array.from({ length: N * N }, (_, n) => {
        const i = n % N, j = Math.floor(n / N);
        return { i, j, x: cv.w / 2, y: cv.h / 2, tx: 0, ty: 0, home: false, lift: 0, glow: 0, off: false, e: [j ? -V[n - N] : 0, i < N - 1 ? H[n] : 0, j < N - 1 ? V[n] : 0, i ? -H[n - 1] : 0] };
      }).sort(() => r() - 0.5);
      ps.forEach((p) => ([p.x, p.y] = home(p)));
      hold = null;
      bits.list = [];
      edges = false;
      t = done = pace = peek = peeks = page = 0;
      load(PICS[(lv - 1) % PICS.length]);
      cut();
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      if (Math.abs(area().s - artS) > 0.5) cut();
      const pages = settle(), G = trayGrid();
      peek = Math.max(0, peek - dt);
      for (const p of ps) {
        if (p.home) [p.tx, p.ty] = home(p);
        const e = ease(p === hold ? 40 : 9, dt), k = p.home || p === hold ? 1 : G.k;
        if (t > 0.9 || p.home) {
          p.x += (p.tx - p.x) * e;
          p.y += (p.ty - p.y) * e;
          p.lift += (k - 1 - p.lift) * e;
        }
        p.glow = Math.max(0, p.glow - dt * 2);
      }
      if (done) {
        if ((done += dt) > 2.4) h.win(peeks === 0 ? 3 : peeks < 3 ? 2 : 1, "Picture complete!");
        return;
      }
      h.stat(`${N * N - loose().length} of ${N * N}`);
      if (t < 1.3) return;
      if (h.auto) {
        pace += dt;
        const p = hold ?? shown()[0];
        if (!p) return;
        if (!hold && pace > 0.25) {
          hold = p;
          pace = 0;
        }
        if (hold) {
          const [x, y] = home(hold);
          hold.tx += (x - hold.tx) * ease(7, dt);
          hold.ty += (y - hold.ty) * ease(7, dt);
          if (Math.hypot(hold.x - x, hold.y - y) < 4) {
            const q = hold;
            hold = null;
            pace = 0;
            lock(q);
          }
        }
        return;
      }
      const i = h.input;
      if (i.pressed) {
        const b = btn.at(i.x, i.y);
        if (b === "next") {
          page = (page + 1) % pages;
          h.sound.whoosh();
          return;
        }
        if (b === "edge") {
          edges = !edges;
          page = 0;
          h.sound.pop(5);
          return;
        }
        if (b === "peek") {
          if (!peek) peeks++;
          peek = 3;
          h.sound.pop(8);
          return;
        }
        const q = loose().filter((p) => !p.off && Math.hypot(i.x - p.x, i.y - p.y) < artS * (1 + p.lift) * 0.66).sort((a, c) => Math.hypot(i.x - a.x, i.y - a.y) - Math.hypot(i.x - c.x, i.y - c.y))[0];
        if (q) {
          hold = q;
          ox = i.x - q.x;
          oy = i.y - q.y;
          h.sound.tone(420, 0.05, { type: "sine", vol: 0.16 });
        }
      }
      if (!hold) return;
      // A finger covers the piece, so hold it a little above.
      hold.tx = i.x - ox;
      hold.ty = i.y - oy - (i.touch ? artS * 0.3 : 0);
      if (i.down) return;
      const q = hold, [x, y] = home(q);
      hold = null;
      if (Math.hypot(q.tx - x, q.ty - y) < artS * 0.38) lock(q);
      else {
        const A = area();
        if (q.tx > A.x && q.tx < A.x + A.W && q.ty > A.y && q.ty < A.y + A.W) h.sound.tone(170, 0.08, { type: "square", vol: 0.04 });
      }
    },
    draw(dt) {
      const g = cv.g, [table, board] = SKIN[h.skin] ?? SKIN.classic, { W, s, x, y } = area(), G = trayGrid();
      cv.begin(dt);
      const r = g.createRadialGradient(cv.w * 0.4, cv.h * 0.35, 20, cv.w / 2, cv.h / 2, Math.hypot(cv.w, cv.h) * 0.62);
      r.addColorStop(0, shade(table, 0.14));
      r.addColorStop(1, shade(table, -0.42));
      g.fillStyle = r;
      g.fillRect(0, 0, cv.w, cv.h);
      // Planks.
      g.strokeStyle = "rgba(0,0,0,.14)";
      g.lineWidth = 2;
      for (let q = 0; q < cv.h; q += 74) {
        g.beginPath();
        g.moveTo(0, q);
        g.lineTo(cv.w, q);
        for (let p = ((q * 7) % 300) - 60; p < cv.w; p += 330) {
          g.moveTo(p, q);
          g.lineTo(p, q + 74);
        }
        g.stroke();
      }
      rr(g, x - 7, y - 3, W + 14, W + 14, 12);
      g.fillStyle = "rgba(0,0,0,.35)";
      g.fill();
      rr(g, x - 7, y - 7, W + 14, W + 14, 12);
      g.fillStyle = board;
      g.fill();
      if (img) {
        g.globalAlpha = peek ? 0.85 : 0.13;
        const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
        g.drawImage(img, 0, 0, iw, iw, x, y, W, W);
        g.globalAlpha = 1;
      }
      g.strokeStyle = "rgba(90,70,50,.16)";
      g.lineWidth = 1;
      for (let i = 1; i < N; i++) {
        g.beginPath();
        g.moveTo(x + i * s, y);
        g.lineTo(x + i * s, y + W);
        g.moveTo(x, y + i * s);
        g.lineTo(x + W, y + i * s);
        g.stroke();
      }
      const one = (p: Piece, k: number) => {
        const z = s * 1.6 * (1 + p.lift) * (1 + Math.sin(p.glow * Math.PI) * 0.05) * (p === hold ? 1.05 : 1);
        if (!p.home) {
          g.save();
          g.shadowColor = "rgba(0,0,0,.45)";
          g.shadowBlur = p === hold ? 18 : 7;
          g.shadowOffsetY = p === hold ? 12 : 4;
          g.drawImage(art[k], p.x - z / 2, p.y - z / 2, z, z);
          g.restore();
        } else g.drawImage(art[k], p.x - z / 2, p.y - z / 2, z, z);
      };
      const all = ps.map((p, k) => ({ p, k }));
      all.filter(({ p }) => p.home).forEach(({ p, k }) => one(p, k));
      all.filter(({ p }) => !p.home && p !== hold && (t < 1 || !p.off)).forEach(({ p, k }) => one(p, k));
      if (done && img) {
        // The cuts fade away.
        const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
        g.globalAlpha = clamp(done * 1.2 - 0.3, 0, 1);
        g.drawImage(img, 0, 0, iw, iw, x, y, W, W);
        g.globalAlpha = 1;
      }
      bits.draw(g);
      all.filter(({ p }) => p === hold).forEach(({ p, k }) => one(p, k));
      btn.clear();
      if (h.clean || h.phase !== "play" || h.auto || done) return;
      const pages = Math.max(1, Math.ceil(shown().length / G.per)), by = cv.h - 56, bw = Math.min(118, (G.A.tw - 16) / 3), bx = G.A.tx + (G.A.tw - bw * 3 - 16) / 2;
      btn.add(cv, "peek", "Peek", bx, by, bw, 44, "#2f8bff");
      btn.add(cv, "edge", "Edges", bx + bw + 8, by, bw, 44, edges ? "#ffb400" : "#5a6a9a");
      if (pages > 1) btn.add(cv, "next", `${page + 1}/${pages} ›`, bx + bw * 2 + 16, by, bw, 44, "#35a86a");
      if (!shown().length && loose().length) label(g, "All edges are in", G.A.tx + G.A.tw / 2, G.A.ty + G.A.th / 2, 18, "#ffffff");
    },
    poster() {
      const g = cv.g, mid = Math.floor(N / 2);
      const A = area(), z = (Math.min(cv.w, cv.h) * 1.02) / A.W;
      ps.forEach((p) => {
        p.home = true;
        [p.x, p.y] = home(p);
        p.lift = 0;
      });
      const pop = ps.findIndex((p) => p.i === mid && p.j === mid), q = ps[pop];
      cv.begin(0);
      cv.sky([[0, "#ffd27a"], [1, "#f09a4a"]]);
      g.save();
      g.translate(cv.w / 2, cv.h / 2);
      g.scale(z, z);
      g.translate(-A.x - A.W / 2, -A.y - A.W / 2);
      ps.forEach((p, i) => p !== q && g.drawImage(art[i], p.x - artS * 0.8, p.y - artS * 0.8, artS * 1.6, artS * 1.6));
      g.save();
      g.translate(q.x, q.y);
      path(g, artS, q.e);
      g.fillStyle = "#7a5230";
      g.fill();
      g.restore();
      g.translate(q.x + artS * 0.42, q.y + artS * 0.34);
      g.rotate(0.22);
      g.shadowColor = "rgba(20,8,0,.6)";
      g.shadowBlur = 26;
      g.shadowOffsetY = 14;
      g.drawImage(art[pop], -artS * 0.88, -artS * 0.88, artS * 1.76, artS * 1.76);
      g.restore();
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      if (ps.length) cut();
    },
    destroy: () => cv.destroy(),
  };
}
