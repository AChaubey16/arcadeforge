import { View } from "../kit/view";
import { THREE, bake, mesh, plain, soft, tex } from "../kit/three";
import { Die, Flow, type Script } from "../kit/board";
import { reflections } from "../kit/look";
import { COL, NAME, type Who } from "../kit/duo";
import { label, rr } from "../kit/two";
import { clamp, pick, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 41, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, -1, 4, -1, 2, 5, -1, 4, -1, 2, -1, 0, -1, -1, -1], beat: "soft" };

const ROWS = ["Ones", "Twos", "Threes", "Fours", "Fives", "Sixes", "Three alike", "Four alike", "Full house", "Small run", "Large run", "Five alike", "Anything"];
const NOTE = ["", "", "", "", "", "", "sum", "sum", "25", "30", "40", "50", "sum"];
const PAR = [1.9, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 29.5, 32.7, 16.9, 22];
/** What five dice are worth in a row of the card. */
export function worth(d: number[], r: number): number {
  const n = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const v of d) {
    n[v]++;
    sum += v;
  }
  if (r < 6) return n[r + 1] * (r + 1);
  const top = Math.max(...n);
  if (r === 6) return top >= 3 ? sum : 0;
  if (r === 7) return top >= 4 ? sum : 0;
  if (r === 8) return (top === 3 && n.includes(2)) || top === 5 ? 25 : 0;
  if (r === 11) return top === 5 ? 50 : 0;
  if (r === 12) return sum;
  let run = 0, best = 0;
  for (let v = 1; v <= 6; v++) best = Math.max(best, (run = n[v] ? run + 1 : 0));
  return r === 9 ? (best >= 4 ? 30 : 0) : best >= 5 ? 40 : 0;
}
const rate = (d: number[], card: number[]) => {
  let best = -99, row = -1;
  for (let r = 0; r < 13; r++) {
    if (card[r] >= 0) continue;
    const v = worth(d, r), q = v - PAR[r] + (r < 6 ? (v / (r + 1) - 3) * (r + 1) * 0.6 : 0);
    if (q > best) {
      best = q;
      row = r;
    }
  }
  return { best, row };
};
/** Which dice to keep, by trying every way the others could land. */
export function keep(d: number[], card: number[]): boolean[] {
  let top = -99, out = [true, true, true, true, true];
  const seen = new Set<string>();
  for (let m = 31; m >= 0; m--) {
    const k = d.filter((_, i) => m & (1 << i)), id = [...k].sort().join("");
    if (seen.has(id)) continue;
    seen.add(id);
    const free = 5 - k.length, all = 6 ** free, step = all > 1300 ? 7 : 1;
    let sum = 0, n = 0;
    for (let q = 0; q < all; q += step) {
      const r = [...k];
      for (let i = 0, v = q; i < free; i++, v = Math.floor(v / 6)) r.push(1 + (v % 6));
      sum += rate(r, card).best;
      n++;
    }
    if (sum / n > top + 0.01) {
      top = sum / n;
      out = d.map((_, i) => !!(m & (1 << i)));
    }
  }
  return out;
}
const upper = (c: number[]) => c.slice(0, 6).reduce((a, v) => a + Math.max(0, v), 0), bonus = (c: number[]) => (upper(c) >= 63 ? 35 : 0), sum = (c: number[]) => c.reduce((a, v) => a + Math.max(0, v), 0) + bonus(c);
const LOOK: Record<string, [tray: string, rim: string, room: string]> = { classic: ["#1f7a52", "#6a3a1c", "#2a1a30"], ocean: ["#1c62a8", "#28405e", "#0e2340"], berry: ["#8a2a5c", "#4a1c3c", "#2c1030"], gold: ["#2c2848", "#b8862c", "#16122c"] };
const FOES: [string, string][] = [["Maple", "#ff9a3d"], ["Otis", "#3ec6e0"], ["Juno", "#c86bff"], ["Basil", "#7bc043"]];

export function create(h: Host): Game {
  const V = new View(h, { raw: true, sky: ["#2a1a30", "#1a1020"], fog: [80, 160], fov: 30, sun: { dir: [-7, 15, 5], area: 12, power: 2.8, color: "#ffedd0" }, ambient: { sky: "#fff0e0", ground: "#6a5070", power: 0.95 } }), scene = V.st.scene, off = reflections(V.st, "#8a7498", "#3a2430", [["#fff2d8", 7], ["#ffd9a8", 4], ["#a8c4ff", 3]], 0.6);
  const root = new THREE.Group(), dice = Array.from({ length: 5 }, () => new Die(scene)), P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  scene.add(root);
  dice.forEach((d) => (d.size = 1.35));
  const ring = dice.map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.2, 40), new THREE.MeshBasicMaterial({ color: "#ffe14d", transparent: true, opacity: 0.9 }));
    m.rotation.x = -Math.PI / 2;
    scene.add(m);
    return m;
  });
  let cards: number[][] = [[], []], turn: Who = 0, rolls = 0, held = [false, false, false, false, false], flow: Flow | null = null, mode: "wait" | "ready" | "busy" = "busy", choice = -1, go = false, skin = "", foe = FOES[0], t = 0, flash = [-1, -1], ft = 0, ended = false, box = { x: 0, y: 0, w: 300, h: 400 }, rowsAt: { r: number; x: number; y: number; w: number; h: number }[] = [], wide = true, over = -1;
  const spot = (i: number, k = held[i]) => P((i - 2) * 1.95, 0.02, k ? 2.35 : -0.6 + (i % 2) * 0.5), vals = () => dice.map((d) => d.n), human = () => !h.auto && (h.duo || turn === 0);
  function build() {
    if (skin === h.skin && root.children.length) return;
    skin = h.skin;
    root.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    root.clear();
    const [c, f, room] = LOOK[skin] ?? LOOK.classic;
    V.wash(room, "#120a1a");
    const cloth = tex(512, 512, (g) => {
      g.fillStyle = c;
      g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,.04)" : "rgba(0,0,0,.06)";
        g.fillRect((i * 97.3) % 512, (i * 61.7) % 512, 3, 1);
      }
    }), face = mesh(new THREE.PlaneGeometry(11, 7.2), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.95 }), false, true);
    face.rotation.x = -Math.PI / 2;
    const rim = (x: number, z: number, w: number, d: number) => soft(w, 1.3, d, 0.3, f, [x, 0.2, z]), line = mesh(new THREE.PlaneGeometry(10.2, 0.07), plain("#ffffff", { transparent: true, opacity: 0.35 }), false);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.012, 1.25);
    root.add(face, line, mesh(bake([rim(0, -3.9, 12.2, 0.7), rim(0, 3.9, 12.2, 0.7), rim(-5.75, 0, 0.7, 8.2), rim(5.75, 0, 0.7, 8.2)]), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.7 }), true, true));
  }
  function frame() {
    wide = h.w > h.h * 1.1;
    const top = 50;
    if (h.clean) {
      V.fit([[-6.2, 0.8, -4.2], [6.2, 0.8, -4.2], [-6.2, 0.8, 4.2], [6.2, 0.8, 4.2]], [0, 1, 0.5], { top: 6, bottom: 6, side: 4 });
    } else if (wide) {
      const w = clamp(h.w * 0.44, 240, 400);
      box = { x: h.w - w - 10, y: top, w, h: h.h - top - 8 };
      V.fit([[-6.2, 0.8, -4.2], [6.2, 0.8, -4.2], [-6.2, 0.8, 4.2], [6.2, 0.8, 4.2]], [0, 1, 0.5], { top: top + 6, bottom: 70, side: (w + 34) / 2 });
      const c = V.cam, v = c.view!;
      c.setViewOffset(h.w, h.h, v.offsetX + (w + 10) / 2, v.offsetY, h.w, h.h);
    } else {
      box = { x: 6, y: top + 2, w: h.w - 12, h: Math.min(h.h * 0.47, 400) };
      V.fit([[-6.2, 0.8, -4.2], [6.2, 0.8, -4.2], [-6.2, 0.8, 4.2], [6.2, 0.8, 4.2]], [0, 1, 0.5], { top: box.y + box.h + 8, bottom: 74, side: 4 });
    }
  }
  function* throwAll(): Script {
    const loose = dice.map((_, i) => i).filter((i) => !held[i]), fl = loose.map((i) => new Flow(dice[i].roll(h, P((i - 2) * 1.2 + 1, 2, 7), spot(i, false), 1 + Math.floor(Math.random() * 6))));
    let q = 0;
    yield (dt) => {
      fl.forEach((f) => f.tick(dt));
      return (q += dt) > 0.85;
    };
    rolls++;
    const v = vals();
    if (worth(v, 11)) {
      h.toast("Five alike!", true);
      h.sound.winner();
      V.st.bits.burst(0, 1.5, 0, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 50, 7, 0.16, 1.4, 9);
    } else if (worth(v, 10) && cards[turn][10] < 0) h.toast("Large run!");
    else if (worth(v, 8) && cards[turn][8] < 0) h.toast("Full house!");
  }
  function* script(): Script {
    yield 0.4;
    for (let n = 0; n < 26; n++) {
      rolls = 0;
      held = held.map(() => false);
      choice = -1;
      go = false;
      for (;;) {
        if (human()) {
          mode = "ready";
          yield () => go || choice >= 0;
          mode = "busy";
          if (choice >= 0) break;
          go = false;
          yield* throwAll();
        } else {
          yield rolls ? 0.7 : 0.45;
          if (rolls) {
            const k = rolls < 3 ? keep(vals(), cards[turn]) : [true, true, true, true, true];
            if (k.every(Boolean)) {
              choice = rate(vals(), cards[turn]).row;
              break;
            }
            held = k;
            h.sound.tone(480, 0.05, { type: "sine", vol: 0.2 });
            yield 0.55;
          }
          yield* throwAll();
        }
      }
      const was = bonus(cards[turn]), pts = worth(vals(), choice);
      cards[turn][choice] = pts;
      flash = [turn, choice];
      ft = 1;
      if (pts) h.sound.coin(Math.min(9, Math.floor(pts / 5)));
      else h.sound.tone(190, 0.2, { type: "triangle", vol: 0.2, to: 110 });
      if (!was && bonus(cards[turn])) {
        if (human()) h.toast("Top half bonus: +35!", true);
        h.sound.winner();
      }
      if (!h.duo && turn === 0) h.score(sum(cards[0]));
      held = held.map(() => false);
      yield 0.7;
      turn = turn ? 0 : 1;
      if (h.duo && n < 25) h.toast(`${NAME[turn]}, your roll`);
    }
    ended = true;
    const [a, b] = cards.map(sum);
    over = a === b ? -1 : a > b ? 0 : 1;
    if (h.duo) return h.duel(over as Who | -1, `${a} to ${b}`);
    if (a >= b) {
      h.coin(Math.round(a / 40));
      h.win(a >= 240 ? 3 : a >= 200 ? 2 : 1, `${a} to ${b}!`);
    } else h.over(`${foe[0]} wins ${b} to ${a}`);
  }
  function sheetDraw() {
    const g = V.ov.g, { x, y, w, h: H } = box, two = !wide, per = two ? 8 : 15, rh = (H - 30) / per, v = vals(), you = human() && mode === "ready" && rolls > 0, names = [h.duo ? NAME[0] : "You", h.duo ? NAME[1] : foe[0]], cols = [h.duo ? COL[0] : "#2f8bff", h.duo ? COL[1] : foe[1]];
    rr(g, x, y, w, H, 16);
    g.fillStyle = "rgba(24,16,48,.92)";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "rgba(255,255,255,.16)";
    g.stroke();
    rowsAt = [];
    const blocks = two ? [[0, 1, 2, 3, 4, 5, 20], [6, 7, 8, 9, 10, 11, 12, 21]] : [[0, 1, 2, 3, 4, 5, 20, 6, 7, 8, 9, 10, 11, 12, 21]], bw = (w - 12) / blocks.length;
    blocks.forEach((rows, b) => {
      const bx = x + 6 + b * bw, cw = Math.min(56, bw * 0.26), nx = bx + 8, c0 = bx + bw - cw * 1.5 - 4;
      names.forEach((s, k) => {
        rr(g, c0 + (k - 0.5) * cw + 2, y + 5, cw - 4, 20, 7);
        g.fillStyle = turn === k && !ended ? cols[k] : "rgba(255,255,255,.1)";
        g.fill();
        label(g, two ? (h.duo ? `P${k + 1}` : s.slice(0, 5)) : s, c0 + k * cw, y + 16, Math.min(13, (cw - 6) / (two ? 3.2 : s.length * 0.55)), "#fff", "");
      });
      rows.forEach((r, i) => {
        const yy = y + 28 + i * rh, f = Math.min(16, rh * 0.62), sp = r >= 20;
        if (!sp) rowsAt.push({ r, x: bx, y: yy, w: bw - 4, h: rh });
        const open = you && !sp && cards[turn][r] < 0, pts = open ? worth(v, r) : 0;
        rr(g, bx + 2, yy + 1, bw - 8, rh - 2, 7);
        g.fillStyle = flash[1] === r && ft > 0 ? `rgba(255,210,63,${ft * 0.6})` : open && pts ? "rgba(79,209,255,.2)" : sp ? "rgba(255,210,63,.13)" : "rgba(255,255,255,.055)";
        g.fill();
        label(g, r === 20 ? "63 up: +35" : r === 21 ? "Total" : ROWS[r], nx, yy + rh / 2, Math.min(f, two ? 13.5 : 16), sp ? "#ffd98a" : "#ffffff", "", "left");
        if (!two && !sp && NOTE[r]) label(g, NOTE[r], c0 - cw * 0.5 - 8, yy + rh / 2, f * 0.72, "#9a90c4", "", "right");
        [0, 1].forEach((k) => {
          const c = cards[k], cx = c0 + k * cw;
          if (r === 20) label(g, bonus(c) ? "+35" : `${upper(c)}`, cx, yy + rh / 2, f, bonus(c) ? "#8dffb0" : "#d9d4f2", "");
          else if (r === 21) label(g, String(sum(c)), cx, yy + rh / 2, f * 1.15, "#ffd23f", "");
          else if (c[r] >= 0) label(g, String(c[r]), cx, yy + rh / 2, f * 1.05, c[r] ? "#ffffff" : "#776f9c", "");
          else if (open && k === turn) label(g, String(pts), cx, yy + rh / 2, f, pts ? "#7be0ff" : "rgba(255,255,255,.32)", "");
        });
      });
    });
  }
  return {
    reset() {
      build();
      cards = [Array(13).fill(-1), Array(13).fill(-1)];
      turn = 0;
      foe = pick(FOES);
      rolls = 0;
      held = held.map(() => false);
      ended = false;
      over = -1;
      ft = 0;
      mode = "busy";
      dice.forEach((d, i) => {
        d.busy = false;
        d.put(spot(i, false), i + 1);
      });
      flow = new Flow(script());
      frame();
      h.score(0);
    },
    update(dt) {
      t += dt;
      ft = Math.max(0, ft - dt);
      V.st.bits.update(dt);
      if (ended) return;
      flow?.tick(dt);
      dice.forEach((d, i) => {
        if (d.busy) return;
        const s = spot(i), p = d.m.position, k = Math.min(1, dt * 11);
        p.x += (s.x - p.x) * k;
        p.z += (s.z - p.z) * k;
      });
      h.stat(rolls ? `Roll ${rolls} of 3` : "");
      if (mode !== "ready" || !human()) return;
      const i = h.input, b = i.pressed ? V.btn.at(i.x, i.y) : "";
      if ((b === "roll" || i.hit("Space")) && rolls < 3) {
        if (rolls && held.every(Boolean)) h.toast("You are keeping all five");
        else go = true;
        return;
      }
      for (let k = 0; k < 5; k++) if (rolls && rolls < 3 && i.hit(`Digit${k + 1}`)) held[k] = !held[k];
      if (!i.pressed || !rolls) return;
      const r = rowsAt.find((q) => i.x >= q.x && i.x <= q.x + q.w && i.y >= q.y && i.y < q.y + q.h);
      if (r) {
        if (cards[turn][r.r] < 0) choice = r.r;
        return;
      }
      if (rolls >= 3) return;
      let near = -1, far = 1e9;
      dice.forEach((d, k) => {
        const p = V.at(d.m.position.x, 0.7, d.m.position.z), q = Math.hypot(p.x - i.x, p.y - i.y);
        if (q < far) {
          far = q;
          near = k;
        }
      });
      const size = Math.abs(V.at(1.95, 0.7, 0).x - V.at(0, 0.7, 0).x);
      if (far < size * 0.75) {
        held[near] = !held[near];
        h.sound.tone(held[near] ? 560 : 380, 0.05, { type: "sine", vol: 0.25 });
      }
    },
    draw(dt) {
      ring.forEach((m, i) => {
        m.visible = held[i] && rolls > 0;
        m.position.set(dice[i].m.position.x, 0.03, dice[i].m.position.z);
      });
      V.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        sheetDraw();
        if (h.phase !== "play" || !human() || mode !== "ready") return;
        const cx = wide ? box.x / 2 : h.w / 2, s = rolls === 0 ? "Roll" : rolls < 3 ? `Roll again (${3 - rolls})` : "";
        if (s) V.btn.add(V.ov, "roll", s, cx - 95, h.h - 64, 190, 50, "#e8452f");
        label(V.ov.g, rolls === 0 ? "" : rolls < 3 ? "Tap dice to keep them, or pick a row" : "Pick a row for your score", cx, h.h - 78 + (s ? 0 : 40), 15, "#ffffff", "rgba(20,16,40,.8)");
      });
    },
    poster() {
      [6, 6, 6, 6, 5].forEach((n, i) => {
        dice[i].busy = false;
        dice[i].size = 2.1;
        dice[i].put(P([-2.3, 0.2, 2.6, -1.1, 1.5][i], 0, [-1.2, -1.5, -0.9, 1.2, 1.4][i]), n);
        dice[i].m.rotateY([0.3, -0.4, 0.5, -0.2, 0.6][i]);
        dice[i].size = 1.35;
      });
      held = held.map(() => false);
      V.fit([[-3.4, 0, -2.6], [3.6, 0, -2.6], [-3, 2, 2.6], [3.2, 2, 2.6]], [0.15, 1, 0.75], { top: 4, bottom: 4, side: 4 });
      this.draw(0);
    },
    resize(w, hh, q) {
      V.resize(w, hh, q);
      frame();
    },
    destroy() {
      off();
      V.destroy();
    },
  };
}
