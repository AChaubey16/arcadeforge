import { Tabletop, duel } from "../kit/tabletop";
import { THREE, bake, ball, box, mesh, paint, soft, tex, type V3 } from "../kit/three";
import { Buttons, INK } from "../kit/hud";
import { label, rr } from "../kit/two";
import { NAME, COL } from "../kit/duo";
import { clamp, ease, pick, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { B, Chess, K, N, P, Q, R, type Move } from "./chess-rules";

export const music: Track = { bpm: 78, root: 40, mood: "minor", chords: [0, 5, 3, 4], lead: [0, -1, 2, -1, 4, -1, 2, -1, 5, -1, 4, -1, 2, -1, 1, -1], beat: "soft" };

const FOES = [
  { name: "Pawnie", d: 1, n: 170, c: "#ffb01f" }, { name: "Biscuit", d: 1, n: 80, c: "#ff8ad1" }, { name: "Otto", d: 2, n: 60, c: "#8fd14a" }, { name: "Marigold", d: 2, n: 18, c: "#ff9a3d" }, { name: "Bishop Bo", d: 3, n: 22, c: "#3ec6e0" },
  { name: "Lady Rook", d: 3, n: 0, c: "#c86bff" }, { name: "The Count", d: 4, n: 0, c: "#ff5f6d" }, { name: "Grandmaster", d: 6, n: 0, c: "#ffd23f" },
];
/** White, black, light squares, dark squares, frame. */
const SETS: Record<string, [string, string, string, string, string]> = { classic: ["#f3e3c3", "#3a2420", "#ecd2a4", "#8d5230", "#4a2617"], marble: ["#f6f4f0", "#2b3242", "#e6e8ec", "#5b6f8a", "#2a3344"], forest: ["#f7eccd", "#1f4a38", "#eadfb8", "#3f7d5a", "#1d3a2c"], royal: ["#ffe9b0", "#5a1740", "#f5dfc0", "#a1385f", "#3d1030"] };
const OPEN = ["e2e4 e7e5 g1f3 b8c6 f1b5 a7a6", "d2d4 d7d5 c2c4 e7e6 b1c3 g8f6", "e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4", "c2c4 e7e5 b1c3 g8f6 g1f3 b8c6"];
const SAY = { mate: "Checkmate!", stale: "Stalemate: no legal move", fifty: "Draw: fifty quiet moves", three: "Draw: same position three times", bare: "Draw: not enough pieces" };
const sq = (s: string) => s.charCodeAt(0) - 97 + (+s[1] - 1) * 16;
const X = (s: number) => (s & 7) - 3.5, Z = (s: number) => 3.5 - (s >> 4);

const turned = (pts: [number, number][], c: string) => paint(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 32), c);
function piece(p: number, c: string, face: number) {
  const foot: [number, number][] = [[0, 0], [0.33, 0], [0.34, 0.05], [0.31, 0.09], [0.3, 0.12], [0.25, 0.15], [0.22, 0.2]];
  const felt = paint(new THREE.CylinderGeometry(0.325, 0.325, 0.015, 28), "#2c6a4a", [0, 0.004, 0]);
  if (p === P) return bake([felt, turned([...foot, [0.12, 0.34], [0.1, 0.42], [0.17, 0.45], [0.17, 0.48], [0.09, 0.5], [0, 0.5]], c), ball(0.145, c, [0, 0.6, 0], undefined, 22)]);
  if (p === R) return bake([felt, turned([...foot, [0.17, 0.4], [0.165, 0.56], [0.24, 0.6], [0.24, 0.8], [0.17, 0.8], [0.17, 0.7], [0, 0.7]], c), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.11, 0.1, 0.07, c, [Math.cos((i / 6) * 6.283) * 0.205, 0.83, Math.sin((i / 6) * 6.283) * 0.205], [0, -(i / 6) * 6.283 + Math.PI / 2, 0]))]);
  if (p === B) return bake([felt, turned([...foot, [0.13, 0.4], [0.1, 0.6], [0.19, 0.64], [0.19, 0.67], [0.1, 0.7], [0.155, 0.79], [0.16, 0.86], [0.11, 0.97], [0.04, 1.05], [0, 1.06]], c), ball(0.05, c, [0, 1.09, 0]), box(0.02, 0.17, 0.2, "#1a1216", [0.085, 0.94, face * 0.05], [0, 0, -0.5])]);
  if (p === N) {
    const s = new THREE.Shape();
    ([[-0.2, 0.2], [-0.21, 0.36], [-0.12, 0.52], [-0.02, 0.6], [-0.12, 0.6], [-0.25, 0.55], [-0.31, 0.62], [-0.29, 0.72], [-0.13, 0.86], [-0.06, 0.98], [0.0, 0.9], [0.12, 0.84], [0.21, 0.68], [0.24, 0.46], [0.22, 0.2]] as [number, number][]).forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.06, bevelSegments: 4 });
    g.translate(0, 0, -0.065);
    // White horses look up the board, black horses down it.
    const ry = face > 0 ? -Math.PI / 2 : Math.PI / 2, side = (x: number, y: number, z: number): V3 => (face > 0 ? [-z, y, x] : [z, y, -x]);
    return bake([felt, turned([...foot, [0.2, 0.24], [0, 0.24]], c), paint(g, c, [0, 0, 0], [0, ry, 0]), ...[-1, 1].map((k) => ball(0.028, "#1a1216", side(-0.14, 0.75, k * 0.125))), ...[0, 1, 2, 3].map((i) => soft(0.05, 0.13, 0.09, 0.02, c, side(0.17 + i * 0.035, 0.84 - i * 0.12, 0), [0, ry, 0]))]);
  }
  const tall = p === K ? 1.14 : 1.02, body: [number, number][] = [...foot, [0.15, 0.4], [0.11, 0.66], [0.2, 0.7], [0.21, 0.74], [0.12, 0.78], [0.14, 0.86]];
  if (p === Q) return bake([felt, turned([...body, [0.21, tall], [0.15, tall - 0.01], [0.13, tall - 0.06], [0, tall - 0.05]], c), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ball(0.042, c, [Math.cos(i * 0.785) * 0.19, tall + 0.015, Math.sin(i * 0.785) * 0.19])), ball(0.07, c, [0, tall + 0.04, 0])]);
  return bake([felt, turned([...body, [0.19, tall - 0.12], [0.2, tall - 0.06], [0.12, tall], [0, tall + 0.02]], c), soft(0.07, 0.25, 0.06, 0.015, c, [0, tall + 0.12, 0]), soft(0.19, 0.07, 0.06, 0.015, c, [0, tall + 0.14, 0])]);
}

export function create(h: Host): Game {
  const T = new Tabletop(h, { size: [9.4, 9.4, 0.9], tilt: 54, table: ["#7a4a2c", "#2c1308"], room: "#1c1216" });
  const scene = T.st.scene, root = new THREE.Group();
  scene.add(root);
  const shine = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  type Man = { m: THREE.Mesh; s: number; v: number; x: number; z: number; y: number; from: V3 | null; to: V3; k: number; gone: boolean };
  let c = new Chess(), men: Man[] = [], skin = "", sel = -1, legal: Move[] = [], last: Move | null = null, think: Generator<void, Move | null, void> | null = null, wait = 0, ask: Move[] | null = null, over = "", undone = 0, t = 0, book: string[] = [], lost: [number[], number[]] = [[], []], dragging = false, pace = 0, hint: Move | null = null, hintGen: Generator<void, Move | null, void> | null = null, hints = 3;
  const geo = new Map<string, THREE.BufferGeometry>();
  const mark = (w: number, col: string, ring = false) => {
    const m = new THREE.Mesh(ring ? new THREE.RingGeometry(w * 0.78, w, 36) : new THREE.CircleGeometry(w, 30), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  const tile = (col: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const dots = Array.from({ length: 28 }, () => mark(0.15, "#2fe08a")), rings = Array.from({ length: 12 }, () => mark(0.47, "#ff4d5e", true)), tA = tile("#ffd23f"), tB = tile("#ffd23f"), tS = tile("#3ee08f"), tC = tile("#ff2b45"), tH = tile("#4fb8ff"), tH2 = tile("#4fb8ff");

  function board() {
    if (skin === h.skin && root.children.length) return;
    skin = h.skin;
    root.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
    root.clear();
    geo.forEach((g) => g.dispose());
    geo.clear();
    const [, , l, d, f] = SETS[skin] ?? SETS.classic;
    const top = tex(1024, 1024, (g) => {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 ? d : l;
        g.fillRect(x * 128, y * 128, 128, 128);
        for (let i = 0; i < 20; i++) {
          g.fillStyle = (x + y) % 2 ? "rgba(255,220,170,.05)" : "rgba(90,40,10,.05)";
          const yy = y * 128 + ((i * 47 + x * 31 + y * 17) % 128);
          g.fillRect(x * 128, yy, 128, 1 + (i % 3));
        }
      }
      g.font = "700 20px sans-serif";
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? l : d;
        g.fillText(String(8 - i), 6, i * 128 + 24);
        g.fillStyle = i % 2 ? d : l;
        g.fillText("abcdefgh"[i], i * 128 + 108, 1016);
      }
    });
    const wood = mesh(bake([soft(9.3, 0.5, 9.3, 0.14, f, [0, -0.02, 0]), box(8.24, 0.02, 8.24, "#d8a24a", [0, 0.232, 0])]), shine, true, true);
    const face = mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshPhysicalMaterial({ map: top, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }), false, true);
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.246;
    root.add(wood, face);
  }
  const TOP = 0.25;
  const geom = (v: number) => {
    const k = `${v}`, w = SETS[skin] ?? SETS.classic;
    if (!geo.has(k)) geo.set(k, piece(Math.abs(v), v > 0 ? w[0] : w[1], v > 0 ? 1 : -1));
    return geo.get(k)!;
  };
  function place() {
    men.forEach((q) => scene.remove(q.m));
    men = [];
    lost = [[], []];
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && c.b[s]) {
      const m = mesh(geom(c.b[s]), shine, true, true);
      scene.add(m);
      men.push({ m, s, v: c.b[s], x: X(s), z: Z(s), y: TOP, from: null, to: [X(s), TOP, Z(s)], k: 1, gone: false });
    }
  }
  const go = (q: Man, to: V3) => {
    q.from = [q.x, q.y, q.z];
    q.to = to;
    q.k = 0;
  };
  function bury(q: Man) {
    const side = q.v > 0 ? 0 : 1, n = lost[side].push(Math.abs(q.v)) - 1;
    q.gone = true;
    q.s = -1;
    const k = side ? 1 : -1;
    go(q, [k * (5.25 + (n % 2) * 0.62), 0, k * (3.7 - Math.floor(n / 2) * 0.72)]);
  }
  function play(m: Move) {
    const w = c.turn, at = (s: number) => men.find((q) => q.s === s), me = at(m.f)!;
    const dead = m.k === 2 ? at(m.t - 16 * w) : m.c ? at(m.t) : undefined;
    if (dead) bury(dead);
    me.s = m.t;
    go(me, [X(m.t), TOP, Z(m.t)]);
    if (m.k === 3) {
      const r = at(m.t > m.f ? m.t + 1 : m.t - 2)!;
      r.s = m.t > m.f ? m.t - 1 : m.t + 1;
      go(r, [X(r.s), TOP, Z(r.s)]);
    }
    if (m.pr) {
      me.v = m.pr * w;
      me.m.geometry = geom(me.v);
      T.st.bits.burst(X(m.t), TOP + 0.5, Z(m.t), ["#ffd23f", "#fff3b0", "#ffffff"], 22, 3, 0.1, 0.9, 5);
      h.sound.winner();
    }
    c.make(m);
    last = m;
    sel = -1;
    legal = [];
    hint = null;
    hintGen = null;
    h.sound.tone(190, 0.07, { type: "sine", vol: 0.4, to: 90 });
    h.sound.noise(0.05, { f: 1500, vol: 0.2 });
    if (dead) h.sound.thud(0.7);
    const st = c.state();
    wait = 0.45;
    if (st) {
      over = st;
      wait = 1.1;
      if (st === "mate") {
        const k = at(c.king[c.turn > 0 ? 0 : 1])!;
        k.gone = true;
        T.st.bits.burst(X(m.t), 1, Z(m.t), ["#ffd23f", "#ff5f8a", "#4fd1ff", "#8fe06a"], 50, 6, 0.14, 1.4, 7);
      }
    } else if (c.check()) {
      h.toast("Check!", true);
      h.sound.tone(660, 0.12, { type: "square", vol: 0.06 });
      h.sound.tone(880, 0.16, { type: "square", vol: 0.05 });
    }
    if (h.duo && !over) T.spin = c.turn > 0 ? 0 : 1;
  }
  function end() {
    const won = over === "mate" ? -c.turn : 0;
    if (h.duo) return h.duel(won ? (won > 0 ? 0 : 1) : -1, won ? "Checkmate!" : SAY[over as keyof typeof SAY]);
    if (won > 0) h.win(undone === 0 ? 3 : undone < 3 ? 2 : 1, SAY.mate);
    else h.over(won ? "Checkmate. Good fight!" : SAY[over as keyof typeof SAY]);
  }
  const human = () => !h.auto && !over && (h.duo || c.turn > 0);
  function tap(s: number) {
    const own = s >= 0 && c.b[s] * c.turn > 0;
    const ms = legal.filter((m) => m.t === s);
    if (sel >= 0 && ms.length) {
      if (ms.length > 1) ask = ms;
      else play(ms[0]);
      return true;
    }
    if (own) {
      const same = sel === s;
      sel = same && !dragging ? -1 : s;
      legal = sel < 0 ? [] : c.moves().filter((m) => m.f === s);
      if (sel >= 0) {
        h.sound.pop(4);
        if (!legal.length) h.toast(c.check() ? "You must get out of check" : "That piece has no move");
      }
    } else {
      sel = -1;
      legal = [];
    }
    return false;
  }
  function back() {
    if (c.log.length < 2 || think || over) return;
    c.undo();
    if (!h.duo) c.undo();
    undone++;
    last = c.log.length ? c.log[c.log.length - 1].m : null;
    sel = -1;
    legal = [];
    hint = null;
    place();
    // Put the taken pieces back beside the board without any fuss.
    const log: Move[] = c.log.map((u) => u.m), side = log.map((_, i) => (i % 2 ? 1 : 0));
    log.forEach((m, i) => {
      if (!m.c) return;
      const v = m.c, q: Man = { m: mesh(geom(v), shine, true, true), s: -1, v, x: 0, y: 0, z: 0, from: null, to: [0, 0, 0], k: 1, gone: true };
      void side[i];
      scene.add(q.m);
      men.push(q);
      bury(q);
      [q.x, q.y, q.z] = q.to;
      q.k = 1;
    });
    if (h.duo) T.spin = c.turn > 0 ? 0 : 1;
    h.sound.whoosh();
  }
  return {
    reset() {
      board();
      c = new Chess();
      place();
      sel = -1;
      legal = [];
      last = think = ask = hint = hintGen = null;
      over = "";
      undone = 0;
      hints = 3;
      wait = 0.6;
      pace = 0;
      T.spin = 0;
      book = h.auto ? pick(OPEN).split(" ") : [];
      if (!h.duo) h.stat(`Opponent ${h.level} of ${FOES.length}`);
    },
    update(dt) {
      t += dt;
      for (const q of men) {
        if (q.k < 1 && q.from) {
          q.k = Math.min(1, q.k + dt * 3.4);
          const e = q.k * q.k * (3 - 2 * q.k), far = Math.hypot(q.to[0] - q.from[0], q.to[2] - q.from[2]);
          q.x = q.from[0] + (q.to[0] - q.from[0]) * e;
          q.z = q.from[2] + (q.to[2] - q.from[2]) * e;
          q.y = q.from[1] + (q.to[1] - q.from[1]) * e + Math.sin(e * Math.PI) * (q.gone ? 1.5 : Math.abs(q.v) === N ? 1.1 : Math.min(0.5, far * 0.2));
        }
        const held = dragging && sel >= 0 && q.s === sel && h.input.down;
        if (held) {
          const p = T.pick(h.input.x, h.input.y, 0.7);
          q.m.position.set(clamp(p.x, -4.4, 4.4), 0.7, clamp(p.z, -4.4, 4.4));
        } else q.m.position.lerp(new THREE.Vector3(q.x, q.y + (q.s === sel && sel >= 0 ? 0.16 : 0), q.z), q.k < 1 ? 1 : ease(22, dt));
        if (Math.abs(q.v) === N) q.m.rotation.y = q.v > 0 ? 0.75 : 0.6;
        const fall = over === "mate" && Math.abs(q.v) === K && q.v * c.turn > 0;
        q.m.rotation.z += ((fall ? 1.45 : 0) - q.m.rotation.z) * ease(4, dt);
      }
      if (wait > 0) {
        wait -= dt;
        if (wait <= 0 && over) end();
        return;
      }
      if (over) return;
      if (ask) return pickPiece();
      if (human()) {
        const i = h.input;
        if (hintGen) {
          const r = hintGen.next();
          if (r.done) {
            hintGen = null;
            hint = r.value;
          }
        }
        if (i.pressed) {
          const b = T.btn.at(i.x, i.y);
          if (b === "undo") return back();
          if (b === "hint" && hints > 0 && !hint && !hintGen) {
            hints--;
            hintGen = c.think(4, 0, 700);
            return;
          }
          const s = spot(i.x, i.y);
          dragging = false;
          if (!tap(s) && sel >= 0 && s === sel) dragging = true;
        }
        if (i.released && dragging) {
          const s = spot(i.x, i.y);
          dragging = false;
          if (s !== sel && legal.some((m) => m.t === s)) tap(s);
        }
        return;
      }
      if (book.length) {
        if ((pace += dt) < 0.5) return;
        pace = 0;
        const s = book.shift()!, m = c.moves().find((q) => q.f === sq(s.slice(0, 2)) && q.t === sq(s.slice(2)));
        if (m) play(m);
        else book = [];
        return;
      }
      const f = h.auto ? { d: 2, n: 30 } : FOES[h.level - 1] ?? FOES[0];
      think ??= c.think(f.d, f.n, 1400);
      pace += dt;
      for (let i = 0, t0 = performance.now(); i < 40 && performance.now() - t0 < 9; i++) {
        const r = think.next();
        if (r.done) {
          // Even an easy opponent should seem to think.
          const m = r.value;
          think = null;
          if (m) play(m);
          break;
        }
      }
    },
    draw(dt) {
      const show = (m: THREE.Mesh, s: number, y = 0.25) => {
        m.visible = s >= 0;
        if (s >= 0) m.position.set(X(s), y, Z(s));
      };
      show(tA, last ? last.f : -1);
      show(tB, last ? last.t : -1);
      show(tS, sel, 0.251);
      show(tH, hint ? hint.f : -1, 0.252);
      show(tH2, hint ? hint.t : -1, 0.252);
      (tH.material as THREE.MeshBasicMaterial).opacity = (tH2.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 6) * 0.25;
      show(tC, c.check() ? c.king[c.turn > 0 ? 0 : 1] : -1, 0.2515);
      const seen = new Set<number>();
      let a = 0, b = 0;
      dots.forEach((m) => (m.visible = false));
      rings.forEach((m) => (m.visible = false));
      for (const m of legal) {
        if (seen.has(m.t)) continue;
        seen.add(m.t);
        if (m.c) show(rings[b++ % 12], m.t, 0.254);
        else show(dots[a++ % 28], m.t, 0.254);
      }
      T.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const f = FOES[h.level - 1] ?? FOES[0], worth = (k: 0 | 1) => lost[k].reduce((s, p) => s + [0, 1, 3, 3, 5, 9, 0][p], 0), lead = worth(1) - worth(0), sub = (k: number) => (c.turn > 0 === !k ? (think ? "Thinking…" : c.check() ? "In check!" : "To move") : lead * (k ? -1 : 1) > 0 ? `+${Math.abs(lead)} ahead` : "Waiting");
        duel(T.ov, { name: h.duo ? NAME[0] : "You", sub: sub(0), color: h.duo ? COL[0] : "#2f8bff", on: c.turn > 0 }, { name: h.duo ? NAME[1] : f.name, sub: sub(1), color: h.duo ? COL[1] : f.c, on: c.turn < 0 });
        if (human() && !ask) {
          const wide = h.w > h.h * 1.15, w = 92, y = wide ? h.h - 62 : h.h - 58;
          T.btn.add(T.ov, "undo", "Undo", wide ? 14 : h.w / 2 - w - 6, wide ? y - 54 : y, w, 44);
          if (!h.duo) T.btn.add(T.ov, "hint", hintGen ? "…" : `Hint ${hints}`, wide ? 14 : h.w / 2 + 6, y, w, 44, hints ? "#2f8bff" : "");
        }
        if (ask) menu(T.btn);
      });
    },
    poster() {
      c = new Chess("r2q1rk1/ppp2ppp/2npbn2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - -");
      place();
      last = null;
      T.spin = 0;
      men.forEach((m) => m.m.position.set(m.x, m.y, m.z));
      T.close(0.52, 34, 0.5, 0.3, 0.7, 0.3);
      const q = men.find((m) => m.s === sq("d1"))!;
      q.x = X(sq("g5"));
      q.z = Z(sq("g5"));
      q.y = 1;
      q.m.position.set(q.x, 1, q.z);
      sel = q.s = sq("g5");
      this.draw(0);
    },
    resize: (w, hh, d) => T.resize(w, hh, d),
    destroy: () => T.destroy(),
  };
  function spot(x: number, y: number) {
    const p = T.pick(x, y, TOP + 0.12), f = Math.floor(p.x + 4), r = Math.floor(4 - p.z);
    return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : f + r * 16;
  }
  function pickPiece() {
    if (!h.input.pressed) return;
    const b = T.btn.at(h.input.x, h.input.y);
    const m = ask!.find((q) => b === `p${q.pr}`);
    ask = null;
    if (m) play(m);
  }
  function menu(b: Buttons) {
    const g = T.ov.g, w = Math.min(430, h.w - 20), x = (h.w - w) / 2, y = h.h / 2 - 70, bw = (w - 50) / 4;
    rr(g, x, y, w, 130, 20);
    g.fillStyle = INK;
    g.fill();
    label(g, "Promote your pawn", h.w / 2, y + 28, 20, "#ffd23f", "");
    [[Q, "Queen"], [R, "Rook"], [B, "Bishop"], [N, "Knight"]].forEach(([p, s], i) => b.add(T.ov, `p${p}`, s as string, x + 10 + i * (bw + 10), y + 54, bw, 58, i ? "#4a3f78" : "#2f8bff"));
  }
}

