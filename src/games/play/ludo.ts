import { THREE, bake, box, cyl, lite, mat, mesh, paint, soft } from "../kit/three";
import { rand, type Game, type Host } from "../kit/types";
import { Flow, Pawn, SEAT, Table, V, rim, shadeHex, type Beat, type Look, type Script } from "../kit/board";
import { label, rr } from "../kit/two";
import type { Who } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 48, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 2, 1, -1, 2, 4, -1, 2, -1, 1, 2, -1, 0, -1, -1], beat: "soft" };

/* ---------- the board as numbers ---------- */
/** One quarter of the track from red's first square. The rest is the same, turned. */
const QUARTER: [number, number][] = [[6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6]];
const turn = ([c, r]: [number, number], k: number): [number, number] => (k ? turn([14 - r, c], k - 1) : [c, r]);
const TRACK = [0, 1, 2, 3].flatMap((k) => QUARTER.map((q) => turn(q, k)));
/** Steps from a seat's first square: 0-50 on the track, 51-55 up the middle, 56 home. -1 is the yard. */
const LAST = 50, HOME = 56;
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const ring = (seat: number, s: number) => (seat * 13 + s) % 52;

interface Tok { seat: number; i: number; s: number; pawn: Pawn }

const LOOKS: Record<string, Look> = {
  oak: { table: ["#a8683a", "#5d3317"], frame: "#7a4526", tile: "#fff8ea", line: "#e2d3b4" },
  night: { table: ["#2c3358", "#12162e"], frame: "#1a1f3d", tile: "#e9ecff", line: "#aab2e0" },
  mint: { table: ["#7cc9a8", "#3f8d6e"], frame: "#f4f1e6", tile: "#ffffff", line: "#cfe6da" },
  royal: { table: ["#7d2340", "#3d0c1d"], frame: "#d9a22f", tile: "#fff4dc", line: "#e6cf9a" },
};

const star = (x: number, z: number, y: number, r: number, c: string) => {
  const s = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.45 : r;
    return new THREE.Vector2(Math.cos(a) * q, -Math.sin(a) * q);
  }));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return paint(g, c, [x, y, z]);
};
const arrow = (x: number, z: number, y: number, rot: number, c: string) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.13, -0.28], [0.13, -0.28], [0.13, 0.02], [0.3, 0.02], [0, 0.34], [-0.3, 0.02], [-0.13, 0.02]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.03, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.rotateY(rot);
  return paint(g, c, [x, y, z]);
};

function boardGeo(l: Look) {
  const p = [...rim(8.05, l.frame)];
  const tile = (c: number, r: number, col: string) => p.push(soft(0.95, 0.2, 0.95, 0.06, col, [c - 7, 0.28, r - 7]));
  p.push(box(15, 0.1, 15, l.line, [0, 0.27, 0]));
  TRACK.forEach(([c, r], i) => {
    const own = i % 13 === 0;
    tile(c, r, own ? SEAT[i / 13] : l.tile);
    if (own) p.push(arrow(c - 7, r - 7, 0.38, -(i / 13) * (Math.PI / 2), "#ffffff"));
    else if (SAFE.has(i)) p.push(star(c - 7, r - 7, 0.38, 0.36, shadeHex(SEAT[Math.floor(i / 13)], -0.12)));
  });
  for (let k = 0; k < 4; k++) {
    const c = SEAT[k];
    for (let s = 51; s < HOME; s++) {
      const [a, b] = turn([7, 13 - (s - 51)], k);
      tile(a, b, c);
    }
    // The yard: a coloured block, a pale tray and four dishes.
    const [yc, yr] = turn([2.5, 11.5], k), x = yc - 7, z = yr - 7;
    p.push(soft(5.92, 0.34, 5.92, 0.16, c, [x, 0.3, z]), soft(4.3, 0.12, 4.3, 0.06, l.tile, [x, 0.46, z]));
    for (const [a, b] of DISH) p.push(cyl(0.72, 0.72, 0.05, 30, c, [x + a, 0.525, z + b]), cyl(0.56, 0.56, 0.05, 30, shadeHex(c, 0.45), [x + a, 0.535, z + b]));
    // A quarter of the home square.
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1.44, -1.5), new THREE.Vector2(1.44, -1.5), new THREE.Vector2(0, -0.06)]), { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    g.rotateY(-k * (Math.PI / 2));
    p.push(paint(g, c, [0, 0.22, 0]));
  }
  p.push(cyl(0.34, 0.38, 0.1, 30, "#ffffff", [0, 0.45, 0]), star(0, 0, 0.5, 0.28, "#ffc21a"));
  return bake(p);
}
const DISH: [number, number][] = [[-1.02, -1.02], [1.02, -1.02], [-1.02, 1.02], [1.02, 1.02]];

/** Where a token stands, before sharing the square with others. */
function place(t: { seat: number; i: number; s: number }) {
  if (t.s < 0) {
    const [c, r] = turn([2.5, 11.5], t.seat), d = DISH[t.i];
    return V(c - 7 + d[0], 0.56, r - 7 + d[1]);
  }
  if (t.s === HOME) {
    const a = [[-0.55, 1.18], [0.55, 1.18], [0, 1.2], [0, 0.72]][t.i], [x, z] = [a[0], a[1]];
    const c = Math.cos(-t.seat * (Math.PI / 2)), s = Math.sin(-t.seat * (Math.PI / 2));
    return V(x * c + z * s, 0.46, -x * s + z * c);
  }
  const [c, r] = t.s <= LAST ? TRACK[ring(t.seat, t.s)] : turn([7, 13 - (t.s - 51)], t.seat);
  return V(c - 7, 0.38, r - 7);
}

export function create(h: Host): Game {
  const T = new Table(h, "ludo_setup", [["Quick", "2 tokens, one is out"], ["Classic", "4 tokens, all the way"]], 8.1);
  const marks = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 28), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    T.st.scene.add(m);
    return m;
  });
  let toks: Tok[] = [], flow: Flow | null = null, top: THREE.Mesh | null = null, skin = "", score = 0, rolled = 0, time = 0, round = 0;
  /** Tokens the current person may move, and with what roll. */
  let choice: { t: Tok; to: number }[] = [], took: Tok | null = null;
  const caught = [0, 0, 0, 0];

  const dress = () => {
    if (skin === h.skin && top) return;
    skin = h.skin;
    const l = LOOKS[skin] ?? LOOKS.oak;
    if (top) {
      T.board.remove(top);
      top.geometry.dispose();
    }
    top = mesh(lite(() => boardGeo(l)), mat.gloss, true, true);
    T.board.add(top);
    T.paintTable(l);
  };
  const mine = (i: number) => toks.filter((t) => t.seat === i);
  const walked = (i: number) => mine(i).reduce((a, t) => a + t.s + 1, 0) / (mine(i).length * (HOME + 1) || 1);
  const moves = (i: number, n: number) => mine(i).flatMap((t) => (t.s < 0 ? (n === 6 ? [{ t, to: 0 }] : []) : t.s + n <= HOME ? [{ t, to: t.s + n }] : []));
  const victims = (seat: number, s: number) => (s < 0 || s > LAST || SAFE.has(ring(seat, s)) ? [] : toks.filter((o) => o.seat !== seat && o.s >= 0 && o.s <= LAST && ring(o.seat, o.s) === ring(seat, s)));
  /** How many enemies could land here on their next roll. */
  const danger = (seat: number, s: number) => {
    if (s < 0 || s > LAST || SAFE.has(ring(seat, s))) return 0;
    return toks.filter((o) => {
      if (o.seat === seat || o.s > LAST) return false;
      const gap = (ring(seat, s) - ring(o.seat, Math.max(0, o.s)) + 52) % 52;
      return o.s >= 0 && gap > 0 && gap <= 6 && o.s + gap <= LAST;
    }).length;
  };
  const points = () => {
    if (T.people !== 1 || h.duo) return;
    score = Math.round(walked(0) * 200) + caught[0] * 25 + mine(0).filter((t) => t.s === HOME).length * 50;
    h.score(score);
  };
  const status = () => T.order.forEach((i) => {
    const m = mine(i), home = m.filter((t) => t.s === HOME).length;
    T.sub[i] = `${home} of ${m.length} home${caught[i] ? ` · ${caught[i]} caught` : ""}`;
    T.prog[i] = walked(i);
  });
  /** Tokens on one square shuffle up to make room. */
  const settle = (snap = false) => {
    const by = new Map<string, Tok[]>();
    toks.forEach((t) => {
      const p = place(t), k = t.s < 0 || t.s === HOME ? `${t.seat}-${t.i}-${t.s}` : `${p.x},${p.z}`;
      by.set(k, [...(by.get(k) ?? []), t]);
    });
    by.forEach((g) => g.forEach((t, i) => {
      const p = place(t), n = g.length;
      t.pawn.size = t.s === HOME ? 0.72 : t.s < 0 ? 1.12 : n === 1 ? 1 : n < 3 ? 0.82 : 0.66;
      if (n > 1) {
        const a = (i / n) * Math.PI * 2 + (n === 2 ? 0 : 0.8), r = n === 2 ? 0.23 : 0.27;
        p.x += Math.cos(a) * r;
        p.z += Math.sin(a) * r;
      }
      if (snap) t.pawn.at.copy(p);
      goal.set(t, p);
    }));
  };
  const goal = new Map<Tok, THREE.Vector3>();

  function setup() {
    toks.forEach((t) => T.st.scene.remove(t.pawn.root));
    toks.forEach((t) => t.pawn.body.geometry.dispose());
    const n = h.auto || T.mode === 0 ? 2 : 4;
    toks = T.order.flatMap((seat) => Array.from({ length: n }, (_, i) => ({ seat, i: n === 2 ? [0, 3][i] : i, s: n === 2 && i === 0 ? 0 : -1, pawn: new Pawn(seat, T.st.scene) })));
    goal.clear();
    caught.fill(0);
    choice = [];
    took = null;
    settle(true);
    status();
    T.turn = T.order[0];
    T.die.put(T.tableSpot(T.turn), 6);
  }

  function* walk(t: Tok, to: number): Generator<Beat, void, void> {
    T.focus = t.pawn.at;
    t.pawn.size = 1;
    goal.delete(t);
    if (t.s < 0) {
      t.s = 0;
      h.sound.jump();
      yield* T.hop(t.pawn, place(t), 2, 0.36);
      return;
    }
    while (t.s < to) {
      t.s++;
      const p = place(t);
      yield* T.hop(t.pawn, p, t.s === HOME ? 1.8 : 0.6, t.s === HOME ? 0.34 : 0.15);
      h.sound.tone(420 * 2 ** ((to - t.s < 7 ? 7 - (to - t.s) : 0) / 12), 0.07, { type: "sine", vol: 0.22 });
    }
  }
  function* sendBack(list: Tok[]): Generator<Beat, void, void> {
    const from = list.map((t) => t.pawn.at.clone()), spin = list.map(() => rand(2, 3) * Math.PI * 2);
    list.forEach((t) => {
      t.s = -1;
      goal.delete(t);
      t.pawn.size = 1.12;
    });
    let k = 0;
    yield (dt) => {
      k = Math.min(1, k + dt / 0.62);
      list.forEach((t, i) => {
        t.pawn.at.lerpVectors(from[i], place(t), k);
        t.pawn.at.y += Math.sin(k * Math.PI) * 4.5;
        t.pawn.body.rotation.set((1 - k) * spin[i], 0, (1 - k) * spin[i] * 0.5);
      });
      return k >= 1;
    };
    list.forEach((t) => {
      t.pawn.body.rotation.set(0, 0, 0);
      t.pawn.land();
    });
    h.sound.land();
  }

  /** The computer weighs each move the way a decent player would. */
  const think = (i: number, list: typeof choice) => {
    const val = ({ t, to }: (typeof choice)[0]) => {
      let v = to * 0.12 + rand(0, 3);
      for (const o of victims(i, to)) v += 30 + o.s * 0.6;
      if (to === HOME) v += 34;
      else if (to > LAST && t.s <= LAST) v += 20;
      if (t.s < 0) v += 26;
      if (to <= LAST && SAFE.has(ring(i, to))) v += 12;
      v += danger(i, t.s) * (8 + t.s * 0.35) - danger(i, to) * (9 + to * 0.4);
      if (t.s >= 0 && t.s <= LAST && SAFE.has(ring(i, t.s))) v -= 5;
      return v;
    };
    return list.map((m) => ({ m, v: val(m) })).sort((a, b) => b.v - a.v)[0].m;
  };

  function* pickOne(i: number, list: typeof choice): Generator<Beat, (typeof choice)[0], void> {
    const same = new Set(list.map((m) => m.t.s)).size === 1;
    if (same) return list[0];
    if (T.isBot(i)) {
      yield 0.22;
      return think(i, list);
    }
    choice = list;
    took = null;
    list.forEach((m) => (m.t.pawn.eager = true));
    yield () => took !== null;
    const m = list.find((q) => q.t === took)!;
    list.forEach((q) => (q.t.pawn.eager = false));
    choice = [];
    h.sound.click();
    return m;
  }

  function* match(): Script {
    yield 0.35;
    let at = 0;
    for (;;) {
      const i = T.order[at % T.order.length];
      let sixes = 0, tries = 0;
      round = Math.floor(at / T.order.length);
      for (;;) {
        h.stat(T.name(i) === "You" ? "Your turn" : `${T.name(i)}’s turn`);
        yield* T.ready(i);
        const n = 1 + Math.floor(Math.random() * 6);
        rolled = n;
        yield* T.throwDie(i, n);
        const die = T.tableSpot(i);
        if (n === 6 && ++sixes === 3) {
          T.pop("Three sixes! Turn over", V(0, 0, 0), "#ffb3a8", 27);
          h.sound.lose();
          yield 0.9;
          break;
        }
        const list = moves(i, n);
        if (!list.length) {
          const stuck = !mine(i).some((t) => t.s >= 0 && t.s < HOME);
          if (stuck && ++tries < 3) {
            T.pop(`Needs a 6 · try ${tries + 1} of 3`, die, "#ffffff", 20);
            yield 0.3;
            continue;
          }
          T.pop("No move", die, "#ffffff", 24);
          yield 0.5;
          break;
        }
        const m = yield* pickOne(i, list);
        const hit = victims(i, m.to);
        yield* walk(m.t, m.to);
        let again = n === 6;
        if (hit.length) {
          again = true;
          caught[i] += hit.length;
          T.st.shake = 0.16;
          h.sound.thud(1.3);
          T.cheer(m.t.pawn.at, 22, [SEAT[hit[0].seat], "#ffffff"]);
          T.pop("Caught!", m.t.pawn.at, "#ffd23f", 38);
          if (!T.isBot(i)) h.coin(3 * hit.length);
          yield* sendBack(hit);
        }
        if (m.to === HOME) {
          again = true;
          h.sound.coin(6);
          T.cheer(m.t.pawn.at, 34);
          T.pop("Home!", m.t.pawn.at, "#ffd23f", 38);
          if (!T.isBot(i)) h.coin(5);
          yield 0.5;
        }
        settle();
        status();
        points();
        T.focus = null;
        if (mine(i).every((t) => t.s === HOME)) return yield* crown(i);
        if (!again) {
          yield 0.16;
          break;
        }
        if (n === 6 && !hit.length && m.to !== HOME) T.pop("Six! Roll again", die, "#ffffff", 22);
        yield 0.2;
      }
      T.focus = null;
      at++;
    }
  }
  function* crown(i: number): Script {
    T.phase = "done";
    for (let k = 0; k < 3; k++) {
      T.cheer(V(rand(-5, 5), 1, rand(-5, 5)), 40);
      h.sound.pop(k * 4);
      mine(i).forEach((t) => t.pawn.land());
      yield 0.25;
    }
    if (h.duo) return h.duel((i === 0 ? 0 : 1) as Who, "All tokens home first");
    if (T.people > 1) return h.win(0, `${T.name(i)} wins!`);
    if (i === 0) {
      h.coin(25);
      h.score(score + 200);
      return h.win(0, "You win!");
    }
    const rank = T.order.slice().sort((a, b) => walked(b) - walked(a)).indexOf(0) + 1;
    h.over(`${T.name(i)} wins. You came ${["1st", "2nd", "3rd", "4th"][rank - 1]}`);
  }

  const start = () => {
    setup();
    flow = new Flow(match());
  };
  const game: Game = {
    reset() {
      dress();
      score = 0;
      T.open();
      T.fit();
      setup();
      flow = null;
      if (T.phase === "on") {
        // The demo joins a match already under way.
        if (h.auto) {
          toks.forEach((t, k) => (t.s = [14, -1, 30, 9, 5, 52, 41, 19][k % 8]));
          settle(true);
          status();
        }
        flow = new Flow(match());
      } else h.stat("Ludo 3D");
    },
    update(dt) {
      time += dt;
      if (T.update(dt)) start();
      const i = h.input;
      if (choice.length) {
        const k = ["Digit1", "Digit2", "Digit3", "Digit4"].findIndex((c) => i.hit(c));
        if (k >= 0 && choice[k]) took = choice[k].t;
        else if (i.hit("Space", "Enter")) took = choice[0].t;
        else if (i.pressed) {
          // Whichever token, or landing ring, is nearest to the finger.
          let best = 54;
          for (const m of choice) for (const p of [m.t.pawn.at.clone().add(V(0, 0.55, 0)), place({ ...m.t, s: m.to })]) {
            const q = T.screen(p), d = Math.hypot(q.x - i.x, q.y - i.y);
            if (d < best) {
              best = d;
              took = m.t;
            }
          }
        }
      }
      // Holding a finger down hurries the computer players along.
      const quick = T.phase === "on" && !h.auto && T.isBot(T.turn) && (i.down || i.held("Space")) ? 3.2 : 1;
      if (T.phase !== "setup") flow?.tick(dt * quick);
      toks.forEach((t) => {
        const g = goal.get(t);
        if (g) t.pawn.at.lerp(g, 1 - Math.exp(-10 * dt));
        t.pawn.update(dt);
      });
      marks.forEach((m, k) => {
        const c = choice[k];
        m.visible = !!c;
        if (!c) return;
        m.position.copy(place({ ...c.t, s: c.to })).y += 0.05;
        (m.material as THREE.MeshBasicMaterial).color.set(victims(c.t.seat, c.to).length ? "#ff2b4a" : "#1a1626");
        m.scale.setScalar(1 + Math.sin(time * 6) * 0.1);
      });
    },
    draw(dt) {
      T.draw(dt, (ui) => {
        const g = ui.g;
        choice.forEach((c, k) => {
          const q = T.screen(c.t.pawn.at.clone().add(V(0, 1.5, 0)));
          if (!h.input.touch) {
            q.y -= 18;
            rr(g, q.x - 11, q.y - 11, 22, 22, 7);
            g.fillStyle = "#ffffff";
            g.fill();
            label(g, String(k + 1), q.x, q.y + 1, 15, "#1a1626", "");
          }
        });
        if (choice.length) T.hint( `You rolled a ${rolled}. Which token?`);
        else if (T.phase === "on" && !h.auto && T.isBot(T.turn) && round < 2) T.hint( "Hold to hurry them up", 0.75);
      });
    },
    resize(w, hh, dpr) {
      T.resize(w, hh, dpr);
    },
    poster() {
      const p: [number, number][] = [[50, 1], [-1, 0], [4, 0], [-1, 0], [8, 0], [-1, 0], [14, 0], [-1, 0]];
      toks.forEach((t, k) => (t.s = p[k % 8][0]));
      goal.clear();
      settle(true);
      toks.forEach((t) => {
        t.pawn.size = 1.25;
        for (let k = 0; k < 20; k++) t.pawn.update(0.05);
      });
      T.die.size = 2;
      T.die.busy = false;
      T.die.put(V(0.2, 0, 0.6), 6);
      T.die.m.position.y += 0.35;
      T.cheer(V(0.2, 1, 0), 40);
      T.hero = h.w > h.h * 1.3 ? [V(-3.4, 8.6, 15.5), V(-0.2, 0.2, 1.4), 32] : [V(-4, 11.5, 15.5), V(-0.1, 0.1, 0.9), 36];
      T.st.bits.update(0.12);
      game.draw(0);
    },
    destroy: () => T.destroy(),
  };
  if (window.location.hash === "#capture") Object.assign(game, { __choice: () => choice.length, debug: () => ({ toks: toks.map((t) => [t.seat, t.i, t.s]), phase: T.phase, turn: T.turn, caught: [...caught], order: T.order }) });
  return game;
}
