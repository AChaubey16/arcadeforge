import { Bits, Canvas2, label, rr } from "../kit/two";
import { Buttons } from "../kit/hud";
import { PLACES, Scenery, vignette, type Theme } from "../kit/scenery";
import { clamp, ease, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 82, root: 41, mood: "major", chords: [0, 3, 5, 4], lead: [0, -1, 2, -1, -1, 4, -1, 2, -1, -1, 5, -1, 4, -1, -1, -1], beat: "soft" };

/** Name, then the words to find. */
export const THEMES: [string, string][] = [
  ["On the farm", "cow pig hen goat sheep horse barn tractor"], ["Fruit bowl", "apple pear plum grape lemon peach mango cherry"], ["At the beach", "sand wave shell towel crab bucket surf sun"], ["Colours", "red blue green pink white black brown purple"],
  ["In the sky", "cloud bird plane kite moon star comet rocket"], ["Breakfast", "toast egg milk honey cereal bacon juice waffle"], ["Pets", "cat dog rabbit hamster parrot goldfish pony turtle"], ["Weather", "rain snow storm wind frost thunder fog breeze sunny"],
  ["At school", "pencil ruler teacher book desk lesson chalk paper class"], ["Music", "piano drum guitar violin flute trumpet harp banjo cello"], ["Sports", "tennis golf rugby hockey boxing rowing skiing cricket judo"], ["In the kitchen", "oven spoon kettle fork plate fridge whisk bowl toaster"],
  ["Under the sea", "whale shark coral squid dolphin lobster seal octopus oyster"], ["Camping trip", "tent torch map campfire hammock lantern trail compass boots"], ["Body parts", "elbow ankle shoulder finger knee thumb wrist chin eyebrow"], ["Clothes", "jacket scarf gloves jeans shirt sweater socks dress sandals"],
  ["On the road", "truck bridge tunnel traffic engine signal highway garage bus taxi"], ["Vegetables", "carrot potato onion spinach pepper celery pumpkin radish leek garlic"], ["Trees and flowers", "oak maple willow tulip daisy rose orchid lily birch sunflower"], ["Jobs", "nurse pilot farmer baker plumber lawyer dentist chef painter firefighter"],
  ["Safari", "lion zebra giraffe elephant hippo rhino cheetah monkey antelope hyena"], ["Birds", "eagle robin penguin flamingo owl sparrow pelican swan woodpecker heron"], ["Space", "planet orbit galaxy astronaut telescope saturn meteor gravity eclipse mars"], ["Winter", "snowman mittens icicle sledge blizzard skates fireplace scarf penguin cocoa"],
  ["Round the house", "window curtain sofa staircase mirror carpet cushion doorbell chimney attic lamp"], ["Big cities", "london paris tokyo sydney toronto chicago dublin madrid boston vancouver rome"], ["Baking day", "flour sugar butter vanilla muffin cinnamon frosting cookie yeast pastry oven"], ["Fairy tales", "castle dragon princess wizard giant unicorn mermaid knight goblin treasure wand"],
  ["Holidays", "suitcase passport airport hotel postcard sunscreen camera ticket island museum beach"], ["Inventions", "telephone bicycle computer lightbulb steam camera battery airplane television printer wheel"], ["On the water", "sailboat canoe anchor lighthouse harbor ferry paddle captain yacht lifeboat buoy"], ["Countries", "canada france brazil japan australia ireland norway mexico egypt germany iceland"],
  ["Insects", "butterfly beetle dragonfly ladybug cricket mosquito spider grasshopper moth ant wasp"], ["Dinner time", "spaghetti burger salad lasagna chicken noodles omelette dumpling taco risotto pizza"], ["Toys", "puzzle robot teddy marbles skipping scooter dominoes puppet trampoline yoyo blocks"], ["Garden", "shovel rake hedge compost greenhouse watering wheelbarrow seeds mower fence gnome"],
  ["Feelings", "happy excited nervous proud curious grateful jealous surprised calm lonely hopeful"], ["At the theater", "curtain stage costume audience actor spotlight director ballet scenery applause script"], ["Gemstones", "diamond ruby emerald sapphire opal amethyst pearl topaz garnet turquoise jade"], ["Long words", "adventure chocolate crocodile orchestra basketball strawberry microscope motorcycle helicopter kangaroo"],
];
const HUES = ["#ff5f6d", "#ffb01f", "#2fbf71", "#2f8bff", "#b05bff", "#ff7ac0", "#14b8b0", "#f07a2a", "#6a7cff", "#a3c42a", "#e0483f"];
const SKIN: Record<string, { paper: string; ink: string; lands: Theme[] }> = { classic: { paper: "#fffaf0", ink: "#33284a", lands: [PLACES.meadow, PLACES.beach, PLACES.snow, PLACES.desert] }, ocean: { paper: "#effaff", ink: "#123a5a", lands: [PLACES.beach, PLACES.deep] }, berry: { paper: "#fff3f9", ink: "#4a1c3c", lands: [PLACES.candy, PLACES.dusk] }, night: { paper: "#25224a", ink: "#f0edff", lands: [PLACES.night, PLACES.space] } };
export interface Found { w: string; x: number; y: number; dx: number; dy: number }
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]];
/** Later levels use more directions and bigger grids. */
export function grid(lv: number): { n: number; cells: string[]; at: Found[] } {
  const words = THEMES[(lv - 1) % THEMES.length][1].split(" "), far = lv <= 4 ? 2 : lv <= 12 ? 4 : 8, r = seeded(lv * 71), long = Math.max(...words.map((w) => w.length));
  for (let n = Math.max(long, lv <= 8 ? 8 : lv <= 20 ? 10 : 11), tries = 0; ; tries++) {
    if (tries > 40) {
      n++;
      tries = 0;
    }
    const c: string[] = Array(n * n).fill(""), at: Found[] = [];
    const ok = [...words].sort((a, b) => b.length - a.length).every((w) => {
      for (let k = 0; k < 160; k++) {
        const [dx, dy] = DIRS[Math.floor(r() * far)], x = Math.floor(r() * n), y = Math.floor(r() * n), ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
        if (ex < 0 || ey < 0 || ex >= n || ey >= n || [...w].some((q, i) => c[(y + dy * i) * n + x + dx * i] && c[(y + dy * i) * n + x + dx * i] !== q)) continue;
        [...w].forEach((q, i) => (c[(y + dy * i) * n + x + dx * i] = q));
        at.push({ w, x, y, dx, dy });
        return true;
      }
      return false;
    });
    if (!ok) continue;
    // Fill the gaps with everyday letters, but never spell a listed word twice.
    const fill = "eeeaaiioottnnrrsslldhcumpgbfywkv", full = c.map((q) => q || fill[Math.floor(r() * fill.length)]);
    const twice = words.some((w) => {
      let m = 0;
      for (let i = 0; i < n * n; i++) for (const [dx, dy] of DIRS) {
        const x = i % n, y = Math.floor(i / n);
        if ([...w].every((q, k) => x + dx * k >= 0 && x + dx * k < n && y + dy * k >= 0 && y + dy * k < n && full[(y + dy * k) * n + x + dx * k] === q)) m++;
      }
      return m > 1;
    });
    if (!twice) return { n, cells: full, at };
  }
}

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), btn = new Buttons(), land = new Scenery(PLACES.meadow, 31);
  let G = grid(1), found = new Map<string, { f: Found; c: string; k: number }>(), drag: { x: number; y: number } | null = null, end = { x: 0, y: 0 }, t = 0, clock = 0, done = 0, pace = 0, hints = 0, hint: { f: Found; t: number } | null = null, pop: number[] = [], show = 0;
  const words = () => THEMES[((h.level || 1) - 1) % THEMES.length][1].split(" "), par = () => words().length * (h.level < 9 ? 7 : h.level < 21 ? 9 : 11);
  function area() {
    const wide = cv.w > cv.h * 1.15, n = G.n;
    if (h.clean) {
      const s = (Math.min(cv.w, cv.h) - 30) / n;
      return { s, x: (cv.w - s * n) / 2, y: (cv.h - s * n) / 2, lx: 0, ly: 0, lw: 0, lh: 0, wide };
    }
    if (wide) {
      const s = Math.min((cv.h - 76) / n, (cv.w * 0.66 - 30) / n);
      return { s, x: 22, y: 60 + (cv.h - 70 - s * n) / 2, lx: 22 + s * n + 24, ly: 66, lw: cv.w - s * n - 60, lh: cv.h - 80, wide };
    }
    const s = Math.min((cv.w - 24) / n, (cv.h - 60 - 170) / n);
    return { s, x: (cv.w - s * n) / 2, y: 64, lx: 12, ly: 64 + s * n + 18, lw: cv.w - 24, lh: cv.h - 64 - s * n - 24, wide };
  }
  const cell = () => {
    const { s, x, y } = area();
    return { x: clamp(Math.floor((h.input.x - x) / s), 0, G.n - 1), y: clamp(Math.floor((h.input.y - y) / s), 0, G.n - 1) };
  };
  function get(f: Found) {
    const c = HUES[found.size % HUES.length], { s, x, y } = area();
    found.set(f.w, { f, c, k: 0 });
    hint = null;
    h.sound.coin(found.size % 9);
    [...f.w].forEach((_, i) => {
      pop[(f.y + f.dy * i) * G.n + f.x + f.dx * i] = 1 + i * 0.08;
      bits.burst(x + (f.x + f.dx * i + 0.5) * s, y + (f.y + f.dy * i + 0.5) * s, [c, "#ffffff"], 4, 130, 3.5, { grav: 160 });
    });
    if (found.size === words().length) {
      done = 0.01;
      h.sound.winner();
      for (let i = 0; i < 6; i++) bits.burst(cv.w * (0.1 + i * 0.16), cv.h * 0.35, HUES, 16, 340, 7, { kind: "chip", life: 1.4 });
    }
  }
  return {
    reset() {
      G = grid(h.level || 1);
      found = new Map();
      drag = null;
      hint = null;
      bits.list = [];
      pop = [];
      t = clock = done = pace = hints = show = 0;
      h.stat(THEMES[((h.level || 1) - 1) % THEMES.length][0]);
    },
    update(dt) {
      t += dt;
      show = Math.min(1, show + dt * 1.6);
      bits.update(dt);
      pop = pop.map((p) => Math.max(0, p - dt * 2.4));
      for (const q of found.values()) q.k += (1 - q.k) * ease(11, dt);
      if (hint && (hint.t -= dt) <= 0) hint = null;
      if (done) {
        if ((done += dt) > 1.7) h.win(!hints && clock < par() ? 3 : clock < par() * 2 && hints < 3 ? 2 : 1, "Every word found!");
        return;
      }
      clock += dt;
      h.stat(`${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, "0")}`);
      if (h.auto) {
        const f = G.at.find((q) => !found.has(q.w));
        if (!f) return;
        pace += dt;
        drag = pace > 0.3 ? { x: f.x, y: f.y } : null;
        const k = clamp((pace - 0.35) * 9, 0, f.w.length - 1);
        end = { x: f.x + f.dx * Math.round(k), y: f.y + f.dy * Math.round(k) };
        if (pace > 0.6 + f.w.length / 9) {
          drag = null;
          pace = 0;
          get(f);
        }
        return;
      }
      const i = h.input, A = area();
      if (i.pressed) {
        if (btn.at(i.x, i.y) === "hint") {
          const f = G.at.find((q) => !found.has(q.w));
          if (f) {
            hint = { f, t: 3 };
            hints++;
            h.sound.pop(8);
          }
          return;
        }
        if (i.x > A.x - 8 && i.x < A.x + A.s * G.n + 8 && i.y > A.y - 8 && i.y < A.y + A.s * G.n + 8) {
          drag = cell();
          h.sound.tone(480, 0.04, { type: "sine", vol: 0.15 });
        }
      }
      if (!drag) return;
      // Snap to the nearest of eight directions.
      const fx = (i.x - A.x) / A.s - 0.5 - drag.x, fy = (i.y - A.y) / A.s - 0.5 - drag.y, a = Math.round(Math.atan2(fy, fx) / (Math.PI / 4)), dx = Math.round(Math.cos((a * Math.PI) / 4)), dy = Math.round(Math.sin((a * Math.PI) / 4));
      let n = Math.round(Math.max(Math.abs(fx), Math.abs(fy)));
      while (n > 0 && (drag.x + dx * n < 0 || drag.y + dy * n < 0 || drag.x + dx * n >= G.n || drag.y + dy * n >= G.n)) n--;
      const was = `${end.x},${end.y}`;
      end = { x: drag.x + dx * n, y: drag.y + dy * n };
      if (was !== `${end.x},${end.y}` && n) h.sound.tone(480 + n * 40, 0.03, { type: "sine", vol: 0.12 });
      if (i.down) return;
      const s = Array.from({ length: n + 1 }, (_, k) => G.cells[(drag!.y + dy * k) * G.n + drag!.x + dx * k]).join(""), back = [...s].reverse().join(""), f = G.at.find((q) => !found.has(q.w) && (q.w === s || q.w === back));
      if (f) get(f);
      else if (n > 1) h.sound.tone(170, 0.1, { type: "square", vol: 0.045 });
      drag = null;
    },
    draw(dt) {
      const g = cv.g, L = SKIN[h.skin] ?? SKIN.classic, { s, x, y, lx, ly, lw, lh, wide } = area(), n = G.n, lv = h.level || 1;
      cv.begin(dt);
      land.set(L.lands[Math.floor((lv - 1) / 4) % L.lands.length], 31 + lv);
      land.draw(cv, t * 5, t);
      vignette(cv, 0.35);
      rr(g, x - 10, y - 6, s * n + 20, s * n + 20, 20);
      g.fillStyle = "rgba(16,10,40,.35)";
      g.fill();
      rr(g, x - 10, y - 10, s * n + 20, s * n + 20, 20);
      g.fillStyle = L.paper;
      g.fill();
      const pill = (ax: number, ay: number, bx: number, by: number, c: string, a: number, k = 1) => {
        g.globalAlpha = a;
        g.strokeStyle = c;
        g.lineWidth = s * 0.78;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x + (ax + 0.5) * s, y + (ay + 0.5) * s);
        g.lineTo(x + (ax + (bx - ax) * k + 0.5) * s + 0.01, y + (ay + (by - ay) * k + 0.5) * s);
        g.stroke();
        g.globalAlpha = 1;
      };
      for (const { f, c, k } of found.values()) pill(f.x, f.y, f.x + f.dx * (f.w.length - 1), f.y + f.dy * (f.w.length - 1), c, 0.5, k);
      if (drag) pill(drag.x, drag.y, end.x, end.y, HUES[found.size % HUES.length], 0.75);
      if (hint) pill(hint.f.x, hint.f.y, hint.f.x, hint.f.y, "#ffd23f", 0.5 + Math.sin(t * 9) * 0.3);
      const hot = new Set<number>();
      if (drag) {
        const m = Math.max(Math.abs(end.x - drag.x), Math.abs(end.y - drag.y));
        for (let k = 0; k <= m; k++) hot.add((drag.y + Math.sign(end.y - drag.y) * k) * n + drag.x + Math.sign(end.x - drag.x) * k);
      }
      G.cells.forEach((c, i) => {
        const cx = i % n, cy = Math.floor(i / n), p = pop[i] ?? 0, z = p && p < 1 ? 1 + Math.sin(p * Math.PI) * 0.4 : 1, k = clamp(show * 3.2 - (cx + cy) / n, 0, 1);
        if (k <= 0) return;
        label(g, c.toUpperCase(), x + (cx + 0.5) * s, y + (cy + 0.54) * s, s * 0.6 * z * k, hot.has(i) ? "#ffffff" : L.ink, "");
      });
      // The list.
      if (!h.clean) {
        const ws = words(), cols = wide ? (lw > 250 ? 2 : 1) : lw > 420 ? 4 : 3, rows = Math.ceil(ws.length / cols), rh = clamp((lh - (wide ? 90 : 52)) / rows, 17, 34), H = rows * rh + 44;
        rr(g, lx, ly, lw, H, 18);
        g.fillStyle = "rgba(20,14,44,.78)";
        g.fill();
        label(g, THEMES[(lv - 1) % THEMES.length][0], lx + lw / 2, ly + 19, 18, "#ffd23f", "");
        ws.forEach((w, i) => {
          const q = found.get(w), px = lx + 14 + ((i % cols) * (lw - 20)) / cols, py = ly + 40 + (Math.floor(i / cols) + 0.4) * rh, z = Math.min(16, ((lw - 20) / cols - 12) / Math.max(7, w.length) / 0.54, rh * 0.66);
          label(g, w, px, py, z, q ? q.c : "#ffffff", "", "left");
          if (q) {
            g.strokeStyle = q.c;
            g.lineWidth = 2.5;
            g.beginPath();
            g.moveTo(px - 2, py);
            g.lineTo(px - 2 + (g.measureText(w).width + 4) * q.k, py);
            g.stroke();
          }
        });
        btn.clear();
        if (h.phase === "play" && !h.auto && !done) btn.add(cv, "hint", "Hint", wide ? lx + lw / 2 - 45 : cv.w - 88, wide ? cv.h - 54 : cv.h - 48, wide ? 90 : 76, 38, "#2f8bff");
      }
      bits.draw(g);
    },
    poster() {
      const g = cv.g, s = Math.min(cv.w, cv.h) / 5.4, x = cv.w / 2 - s * 2.5, y = cv.h / 2 - s * 2.5, rows = ["SWORD", "TEARS", "ALIGN", "RUNES", "SOUTH"];
      cv.begin(0);
      cv.sky([[0, "#4aa8f0"], [1, "#2f5fc0"]]);
      rr(g, x - s * 0.15, y - s * 0.1, s * 5.3, s * 5.3, s * 0.4);
      g.fillStyle = "rgba(10,12,50,.35)";
      g.fill();
      rr(g, x - s * 0.15, y - s * 0.15, s * 5.3, s * 5.3, s * 0.4);
      g.fillStyle = "#fffaf0";
      g.fill();
      g.lineCap = "round";
      g.lineWidth = s * 0.8;
      for (const [a, b, c, d, q] of [[0, 0, 4, 0, "#ff5f6d"], [0, 0, 0, 4, "#2f8bff"], [0, 4, 4, 4, "#ffb01f"]] as [number, number, number, number, string][]) {
        g.globalAlpha = 0.6;
        g.strokeStyle = q;
        g.beginPath();
        g.moveTo(x + (a + 0.5) * s, y + (b + 0.5) * s);
        g.lineTo(x + (c + 0.5) * s, y + (d + 0.5) * s);
        g.stroke();
      }
      g.globalAlpha = 1;
      rows.forEach((r, j) => [...r].forEach((c, i) => label(g, c, x + (i + 0.5) * s, y + (j + 0.54) * s, s * 0.64, "#33284a", "")));
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
