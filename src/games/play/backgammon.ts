import { Tabletop, duel } from "../kit/tabletop";
import { THREE, bake, box, cyl, mesh, paint, soft, tex, type V3 } from "../kit/three";
import { Die, Flow, type Script } from "../kit/board";
import { COL, NAME } from "../kit/duo";
import { ease, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 90, root: 38, mood: "minor", chords: [0, 1, 0, 6], lead: [0, -1, 1, 3, -1, 1, -1, 0, -1, -1, 4, 3, -1, 1, -1, -1], beat: "soft" };

const FOES = [{ name: "Button", n: 26, c: "#ffb01f" }, { name: "Mr Plaid", n: 15, c: "#8fd14a" }, { name: "Nana Jo", n: 9, c: "#ff9a3d" }, { name: "Hopper", n: 5, c: "#3ec6e0" }, { name: "Duchess", n: 2, c: "#c86bff" }, { name: "The Champ", n: 0, c: "#ffd23f" }];
/** Ours, theirs, cloth, two point colours, frame. */
const SETS: Record<string, [string, string, string, string, string, string]> = { classic: ["#f2e3c4", "#3a1c16", "#2e6b4f", "#e3c48a", "#8f2f28", "#5a2f16"], ocean: ["#ff8a4a", "#f2fbff", "#16486f", "#7cc7e8", "#1f86b8", "#22344e"], ruby: ["#ffffff", "#c8273f", "#2a2236", "#b9a58c", "#7a2b3c", "#3a1a14"], royal: ["#ffc933", "#5b3aa8", "#241c44", "#9d8ad8", "#4a3a8a", "#6a4a1a"] };

/** p: our checkers positive, theirs negative. We run from 23 down to 0, they run up. */
export interface Lay { p: number[]; bar: [number, number]; off: [number, number] }
export interface Step { from: number; to: number; die: number }
export const BAR = 24, OFF = 25;
const start = (): Lay => {
  const p = Array(24).fill(0);
  p[23] = 2;
  p[12] = 5;
  p[7] = 3;
  p[5] = 5;
  p[0] = -2;
  p[11] = -5;
  p[16] = -3;
  p[18] = -5;
  return { p, bar: [0, 0], off: [0, 0] };
};
const copy = (d: Lay): Lay => ({ p: [...d.p], bar: [...d.bar], off: [...d.off] });
/** One checker, one die. w is 1 for us and -1 for them. */
export function steps(d: Lay, w: number, die: number): Step[] {
  const k = w > 0 ? 0 : 1, free = (i: number) => d.p[i] * w >= -1;
  if (d.bar[k]) {
    const to = w > 0 ? 24 - die : die - 1;
    return free(to) ? [{ from: BAR, to, die }] : [];
  }
  const out: Step[] = [], home = d.p.every((n, i) => n * w <= 0 || (w > 0 ? i < 6 : i > 17));
  for (let i = 0; i < 24; i++) {
    if (d.p[i] * w <= 0) continue;
    const to = i - die * w;
    if (to >= 0 && to < 24) {
      if (free(to)) out.push({ from: i, to, die });
    } else if (home) {
      const need = w > 0 ? i + 1 : 24 - i;
      // A bigger number takes the furthest checker off.
      if (need === die || !d.p.some((n, q) => n * w > 0 && (w > 0 ? q > i : q < i))) out.push({ from: i, to: OFF, die });
    }
  }
  return out;
}
export function act(d: Lay, s: Step, w: number): boolean {
  const k = w > 0 ? 0 : 1;
  if (s.from === BAR) d.bar[k]--;
  else d.p[s.from] -= w;
  if (s.to === OFF) {
    d.off[k]++;
    return false;
  }
  const hit = d.p[s.to] * w < 0;
  if (hit) {
    d.p[s.to] = 0;
    d.bar[1 - k]++;
  }
  d.p[s.to] += w;
  return hit;
}
/** Every full turn, as many dice as the rules demand. */
export function turns(d: Lay, w: number, dice: number[]): Step[][] {
  const out: Step[][] = [], seen = new Set<string>();
  const go = (q: Lay, left: number[], log: Step[]) => {
    const key = `${q.p}|${q.bar}|${q.off}|${left}`;
    if (seen.has(key)) return;
    seen.add(key);
    let any = false;
    for (const die of new Set(left)) for (const s of steps(q, w, die)) {
      any = true;
      const n = copy(q), l = [...left];
      act(n, s, w);
      l.splice(l.indexOf(die), 1);
      go(n, l, [...log, s]);
    }
    if (!any) out.push(log);
  };
  go(d, dice, []);
  const most = Math.max(...out.map((o) => o.length)), best = out.filter((o) => o.length === most);
  if (most === 1) {
    const top = Math.max(...best.map((o) => o[0].die));
    return best.filter((o) => o[0].die === top);
  }
  return best;
}
const pips = (d: Lay, w: number) => d.p.reduce((a, n, i) => a + (n * w > 0 ? Math.abs(n) * (w > 0 ? i + 1 : 24 - i) : 0), 0) + d.bar[w > 0 ? 0 : 1] * 25;
const HIT = [0, 0.31, 0.34, 0.39, 0.42, 0.42, 0.47, 0.17, 0.17, 0.14, 0.08, 0.06, 0.08];
function value(d: Lay, w: number) {
  const me = (i: number) => d.p[w > 0 ? i : 23 - i] * w, mine = pips(d, w), yours = pips(d, -w);
  let v = (yours - mine) * 1.0 + d.off[w > 0 ? 0 : 1] * 3, wall = 0, closed = 0;
  let low = 24;
  for (let i = 0; i < 24; i++) if (me(i) < 0) {
    low = i;
    break;
  }
  if (d.bar[w > 0 ? 1 : 0]) low = -1;
  for (let i = 0; i < 24; i++) {
    const n = me(i);
    if (n >= 2) {
      wall++;
      if (i < 6) closed++;
      if (low < i) v += [2, 2.5, 4.5, 7, 9, 7, 7, 5, 3, 1, 1, 1, 0, 0, 0, 0, 1, 1, 3, 5, 4, 3, 1, 0][i] + (wall > 2 ? wall * 1.6 : 0) - Math.max(0, n - 4) * 1.5;
    } else {
      wall = 0;
      if (n === 1) {
        let miss = 1;
        for (let k = 1; k <= 12; k++) if (i - k >= 0 ? me(i - k) < 0 : k === i + 1 && d.bar[w > 0 ? 1 : 0]) miss *= 1 - HIT[k];
        v -= (1 - miss) * (24 - i + 7);
      }
    }
  }
  v += d.bar[w > 0 ? 1 : 0] * (7 + closed * 4.5);
  return v;
}
function choose(d: Lay, w: number, dice: number[], noise: number): Step[] {
  let best: Step[] = [], top = -1e9;
  for (const t of turns(d, w, dice)) {
    const q = copy(d);
    t.forEach((s) => act(q, s, w));
    const v = value(q, w) + (Math.random() - 0.5) * 2 * noise;
    if (v > top) {
      top = v;
      best = t;
    }
  }
  return best;
}

export function create(h: Host): Game {
  const T = new Tabletop(h, { size: [16.9, 13.2, 0.6], tilt: 63, table: ["#8a5a34", "#3a1c0c"], room: "#1a1210", pad: { top: 110, bottom: 10, side: 6 } }), scene = T.st.scene, root = new THREE.Group(), shine = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.22 });
  scene.add(root);
  interface Man { m: THREE.Mesh; w: number; at: number; p: V3; to: V3; from: V3; k: number }
  let d = start(), men: Man[] = [], turn = 1, dice: number[] = [], all: Step[][] = [], made: Step[] = [], undo: Lay[] = [], sel = -1, flow: Flow | null = null, mode: "roll" | "move" | "busy" | "done" = "busy", skin = "", geo: THREE.BufferGeometry[] = [], t = 0, over = 0, rolled = [0, 0], idle = 0, ended = false;
  const die = [new Die(scene), new Die(scene)];
  die.forEach((q) => (q.size = 0.95));
  const Y = 0.3, R = 0.47;
  const colX = (i: number) => (i < 6 ? 6 - i : i < 12 ? 5 - i : i < 18 ? i - 18 : i - 17);
  /** Place k of n checkers on a point, bar or tray. */
  function spot(at: number, k: number, n: number, w: number): V3 {
    if (at === OFF) return [7.65, Y + 0.1, w > 0 ? 5.55 - k * 0.3 : -5.55 + k * 0.3];
    if (at === BAR) return [0, Y + 0.17, w > 0 ? -1 - k * 0.75 : 1 + k * 0.75];
    const gap = Math.min(R * 2, 4.5 / Math.max(1, n - 1)), low = at < 12;
    return [colX(at), Y + 0.1 + (n > 5 ? (k % 2) * 0.02 : 0), low ? 5.45 - k * gap : -5.45 + k * gap];
  }
  function seat(quick = false) {
    const n = new Map<string, number>();
    for (const q of men) {
      const id = `${q.at},${q.w}`, k = n.get(id) ?? 0, size = men.filter((o) => o.at === q.at && o.w === q.w).length;
      n.set(id, k + 1);
      const s = spot(q.at, k, size, q.w);
      if (quick) q.p = q.to = s;
      else if (s.some((v, i) => Math.abs(v - q.to[i]) > 0.01)) {
        q.from = [...q.p];
        q.to = s;
        q.k = 0;
      }
    }
  }
  function build() {
    if (skin !== h.skin || !root.children.length) {
      skin = h.skin;
      root.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
      root.clear();
      const [a, b, felt, c1, c2, f] = SETS[skin] ?? SETS.classic;
      geo = [a, b].map((c) => {
        const e = `#${new THREE.Color(c).lerp(new THREE.Color(new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l > 0.5 ? "#000000" : "#ffffff"), 0.2).getHexString()}`;
        return bake([cyl(R * 0.97, R, 0.2, 40, c), paint(new THREE.TorusGeometry(R * 0.82, 0.045, 10, 40), e, [0, 0.095, 0], [Math.PI / 2, 0, 0]), cyl(R * 0.42, R * 0.42, 0.03, 28, e, [0, 0.1, 0])]);
      });
      const top = tex(1300, 1180, (g) => {
        g.fillStyle = felt;
        g.fillRect(0, 0, 1300, 1180);
        for (let i = 0; i < 16000; i++) {
          g.fillStyle = i % 2 ? "rgba(255,255,255,.03)" : "rgba(0,0,0,.05)";
          g.fillRect((i * 97.3) % 1300, (i * 61.7) % 1180, 3, 1);
        }
        for (let i = 0; i < 24; i++) {
          const x = (colX(i) + 6.5) * 100, low = i < 12, y0 = low ? 1174 : 6, y1 = low ? 690 : 490, s = g.createLinearGradient(0, y0, 0, y1);
          s.addColorStop(0, i % 2 ? c1 : c2);
          s.addColorStop(1, i % 2 ? c1 : c2);
          g.fillStyle = s;
          g.beginPath();
          g.moveTo(x - 46, y0);
          g.quadraticCurveTo(x - 30, (y0 + y1) / 2, x, y1);
          g.quadraticCurveTo(x + 30, (y0 + y1) / 2, x + 46, y0);
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = "rgba(255,255,255,.25)";
          g.stroke();
        }
      }), face = mesh(new THREE.PlaneGeometry(13, 11.9), new THREE.MeshStandardMaterial({ map: top, roughness: 0.85 }), false, true);
      face.rotation.x = -Math.PI / 2;
      face.position.y = Y;
      const rim = (x: number, z: number, w: number, l: number, H = 0.62) => soft(w, H, l, 0.1, f, [x, 0.3, z]);
      root.add(mesh(bake([soft(15.9, 0.56, 12.9, 0.16, f, [0.8, 0, 0]), rim(0.8, 6.25, 15.9, 0.5), rim(0.8, -6.25, 15.9, 0.5), rim(-6.9, 0, 0.5, 12.9), rim(0, 0, 0.94, 12.4, 0.66), rim(6.8, 0, 0.5, 12.4), rim(8.5, 0, 0.5, 12.9), rim(7.65, 0, 1.5, 0.7), ...[-4, 4].map((z) => box(0.5, 0.05, 0.9, "#d8a850", [0, 0.64, z]))]), shine, true, true), face);
    }
    men.forEach((q) => scene.remove(q.m));
    men = [];
    for (let i = 0; i < 24; i++) for (let k = 0; k < Math.abs(d.p[i]); k++) add(Math.sign(d.p[i]), i);
    [1, -1].forEach((w, j) => {
      for (let k = 0; k < d.bar[j]; k++) add(w, BAR);
      for (let k = 0; k < d.off[j]; k++) add(w, OFF);
    });
    seat(true);
  }
  function add(w: number, at: number) {
    const m = mesh(geo[w > 0 ? 0 : 1], shine, true, true);
    scene.add(m);
    men.push({ m, w, at, p: [0, 1, 0], to: [0, 1, 0], from: [0, 1, 0], k: 1 });
  }
  const flat = (q: THREE.BufferGeometry, c: string, o: number) => {
    const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const glow = Array.from({ length: 16 }, () => flat(new THREE.RingGeometry(R * 1.02, R * 1.2, 36), "#ffe14d", 0.9)), goal = Array.from({ length: 6 }, () => flat(new THREE.PlaneGeometry(0.94, 4.9), "#ffe14d", 0.38));
  const who = (w: number) => (h.duo ? NAME[w > 0 ? 0 : 1] : w > 0 ? "You" : foe().name), foe = () => FOES[h.level - 1] ?? FOES[0], human = () => !h.auto && (h.duo || turn > 0);
  /** Next single steps that still fit a full turn. */
  const next = () => {
    const out: Step[] = [], seen = new Set<string>();
    for (const a of all) {
      if (a.length <= made.length) continue;
      const s = a[made.length], id = `${s.from},${s.to},${s.die}`;
      if (made.every((m, i) => m.from === a[i].from && m.to === a[i].to && m.die === a[i].die) && !seen.has(id)) {
        seen.add(id);
        out.push(s);
      }
    }
    return out;
  };
  function move(s: Step) {
    const top = [...men].filter((q) => q.w === turn && q.at === s.from).pop()!, foeMan = s.to < 24 && d.p[s.to] * turn < 0 ? men.find((q) => q.w === -turn && q.at === s.to) : undefined;
    const hit = act(d, s, turn);
    top.at = s.to;
    // Last to arrive lies on top.
    men.splice(men.indexOf(top), 1);
    men.push(top);
    seat();
    h.sound.tone(230, 0.07, { type: "sine", vol: 0.4, to: 90 });
    h.sound.noise(0.05, { f: 1500, vol: 0.22 });
    if (hit && foeMan) {
      foeMan.at = BAR;
      seat();
      const [x, , z] = foeMan.from;
      T.st.bits.burst(x, 0.7, z, ["#ffd23f", "#ff5f6d", "#ffffff"], 16, 4, 0.11, 0.8, 7);
      h.sound.thud(0.8);
      h.toast(turn > 0 && !h.duo ? "Hit!" : `${who(turn)} hit`, true);
    }
    if (s.to === OFF) h.sound.coin(d.off[turn > 0 ? 0 : 1] % 8);
  }
  /** All turns from here with the dice that are left, so any order of steps works. */
  const plan = () => {
    const left = [...dice];
    made.forEach((m) => left.splice(left.indexOf(m.die), 1));
    const q = turns(d, turn, left);
    all = q.map((a) => [...made, ...a]);
  };
  function* script(): Script {
    yield 0.6;
    for (;;) {
      mode = "roll";
      idle = 0;
      if (human()) yield () => mode !== "roll";
      else yield 0.55;
      mode = "busy";
      rolled = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
      const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), side = turn > 0 ? 1 : -1;
      const a = die[0].roll(h, V(side * 9, 3, 3), V(side * 2.8, Y, 0.3), rolled[0]), b = die[1].roll(h, V(side * 9, 3, -3), V(side * 4.2, Y, -0.25), rolled[1]);
      const fa = new Flow(a), fb = new Flow(b);
      let run = 0;
      yield (dt) => {
        fa.tick(dt);
        fb.tick(dt);
        return (run += dt) > 0.85;
      };
      dice = rolled[0] === rolled[1] ? [rolled[0], rolled[0], rolled[0], rolled[0]] : [...rolled];
      if (rolled[0] === rolled[1] && human()) h.toast(`Double ${rolled[0]}s: move four times`, true);
      made = [];
      undo = [];
      plan();
      if (!all[0]?.length) {
        if (!h.auto) h.toast(`${who(turn)}: no move`);
        yield 1.1;
      } else if (human()) {
        mode = "move";
        sel = -1;
        yield () => mode === "done";
      } else {
        for (const s of choose(d, turn, dice, h.auto ? 4 : foe().n)) {
          yield 0.35;
          move(s);
          made.push(s);
          yield 0.3;
        }
      }
      mode = "busy";
      yield 0.35;
      if (d.off[turn > 0 ? 0 : 1] === 15) break;
      turn = -turn;
      if (h.duo) T.spin = turn > 0 ? 0 : 1;
    }
    over = turn;
    for (let i = 0; i < 5; i++) T.st.bits.burst((i - 2) * 2.5, 0.8, 0, ["#ffd23f", "#ff5f8a", "#4fd1ff"], 16, 6, 0.14, 1.3, 8);
    yield 1;
    ended = true;
    const left = pips(d, -over), none = !d.off[over > 0 ? 1 : 0];
    if (h.duo) return h.duel(over > 0 ? 0 : 1, none ? "A gammon: nobody else got one off" : `${15 - d.off[over > 0 ? 1 : 0]} checkers still on the board`);
    if (over > 0) h.win(none || left > 60 ? 3 : left > 25 ? 2 : 1, none ? "Gammon!" : "All off first!");
    else h.over(`${foe().name} got home first`);
  }
  function tapped(x: number, z: number): number {
    if (Math.abs(x) < 0.6) return BAR;
    if (x > 6.75) return OFF;
    const c = x > 0 ? Math.floor(x - 0.5) + 1 : Math.ceil(x + 0.5) - 1, n = Math.min(6, Math.max(1, Math.abs(c)));
    return z > 0 ? (x > 0 ? 6 - n + 0 : 5 + n) : x > 0 ? 17 + n : 18 - n;
  }
  return {
    reset() {
      d = start();
      build();
      turn = 1;
      dice = [];
      made = [];
      undo = [];
      sel = -1;
      over = 0;
      ended = false;
      mode = "busy";
      T.spin = 0;
      die.forEach((q, i) => {
        q.busy = false;
        q.put(new THREE.Vector3(3.1 + i * 1.3, Y, 0.2), 6 - i);
      });
      flow = new Flow(script());
      if (!h.duo) h.stat(`Opponent ${h.level} of ${FOES.length}`);
    },
    update(dt) {
      t += dt;
      for (const q of men) {
        q.k = Math.min(1, q.k + dt * 3.4);
        const e = q.k * q.k * (3 - 2 * q.k), far = Math.hypot(q.to[0] - q.from[0], q.to[2] - q.from[2]);
        q.p = [q.from[0] + (q.to[0] - q.from[0]) * e, q.from[1] + (q.to[1] - q.from[1]) * e + Math.sin(e * Math.PI) * Math.min(1.5, far * 0.3), q.from[2] + (q.to[2] - q.from[2]) * e];
        if (q.k >= 1) q.p = [...q.to];
        q.m.position.set(...q.p);
        q.m.rotation.x += ((q.at === OFF ? Math.PI / 2 : 0) - q.m.rotation.x) * ease(9, dt);
      }
      if (ended) return;
      flow?.tick(dt);
      if (!human()) return;
      const i = h.input, b = i.pressed ? T.btn.at(i.x, i.y) : "";
      if (mode === "roll") {
        idle += dt;
        if (b === "roll" || i.hit("Space", "Enter") || (i.pressed && idle > 0.25)) mode = "busy";
        return;
      }
      if (mode !== "move") return;
      if (b === "undo" || i.hit("KeyZ")) {
        const p = undo.pop();
        if (p) {
          d = p;
          made.pop();
          plan();
          sel = -1;
          build();
          h.sound.whoosh();
        }
        return;
      }
      const n = next();
      if (!n.length) {
        if (b === "done" || i.hit("Space", "Enter")) mode = "done";
        return;
      }
      if (!i.pressed || b) return;
      const p = T.pick(i.x, i.y, Y + 0.15), at = tapped(p.x, p.z), go = (s: Step) => {
        undo.push(copy(d));
        move(s);
        made.push(s);
        plan();
        sel = next().some((q) => q.from === s.to) ? s.to : -1;
      };
      const to = n.filter((s) => s.from === sel && s.to === at).sort((a, c) => a.die - c.die)[0];
      if (to) return go(to);
      const mine = n.filter((s) => s.from === at);
      if (mine.length) {
        // Only one place to go: a second tap sends it there.
        if (sel === at || (at === BAR && mine.length === 1)) return go(mine.sort((a, c) => c.die - a.die)[0]);
        sel = at;
        h.sound.pop(4);
      } else {
        if (d.bar[turn > 0 ? 0 : 1]) h.toast("Bring your checker in from the bar first");
        else if (at < 24 && d.p[at] * turn > 0) h.toast("That one has nowhere to go");
        sel = -1;
      }
    },
    draw(dt) {
      glow.forEach((m) => (m.visible = false));
      goal.forEach((m) => (m.visible = false));
      if (human() && mode === "move") {
        const n = next(), froms = [...new Set(n.map((s) => s.from))];
        (sel >= 0 ? [sel] : froms).forEach((f, k) => {
          const q = [...men].filter((m) => m.at === f && m.w === turn).pop();
          if (!q || !glow[k]) return;
          glow[k].visible = true;
          glow[k].position.set(q.p[0], q.p[1] + 0.13, q.p[2]);
          (glow[k].material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(t * 5) * 0.3;
        });
        if (sel >= 0) [...new Set(n.filter((s) => s.from === sel).map((s) => s.to))].forEach((to, k) => {
          const m = goal[k];
          if (!m) return;
          m.visible = true;
          if (to === OFF) m.position.set(7.65, Y + 0.35, turn > 0 ? 3.2 : -3.2);
          else m.position.set(colX(to), Y + 0.012, to < 12 ? 3.4 : -3.4);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.34 + Math.sin(t * 5) * 0.12;
        });
      }
      T.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const left = [...dice];
        made.forEach((m) => left.splice(left.indexOf(m.die), 1));
        duel(T.ov, { name: who(1), sub: `${pips(d, 1)} steps to go`, color: h.duo ? COL[0] : "#2f8bff", on: turn > 0 && !over }, { name: who(-1), sub: `${pips(d, -1)} steps to go`, color: h.duo ? COL[1] : foe().c, on: turn < 0 && !over });
        if (h.phase !== "play" || !human()) return;
        const y = h.h - 56;
        if (mode === "roll") T.btn.add(T.ov, "roll", "Roll", h.w / 2 - 75, h.h > h.w ? y - 20 : h.h * 0.56 - 26, 150, 52, "#e8452f");
        if (mode === "move" && made.length) T.btn.add(T.ov, "undo", "Undo", 12, y, 92, 44);
        if (mode === "move" && !next().length) T.btn.add(T.ov, "done", "Done", h.w - 120, y, 108, 44, "#16ab5c");
      });
    },
    poster() {
      d = start();
      d.p[7] = 2;
      d.p[4] = 2;
      d.p[5] = 4;
      build();
      men.forEach((q) => q.m.position.set(...q.p));
      die.forEach((q) => (q.busy = false));
      die[0].size = die[1].size = 1.3;
      die[0].put(new THREE.Vector3(2.7, Y, 0.6), 6);
      die[1].put(new THREE.Vector3(4.5, Y, -0.1), 5);
      T.close(0.52, 46, 0.3, 3.6, 1.6, 0.2);
      mode = "busy";
      this.draw(0);
      die[0].size = die[1].size = 0.95;
    },
    resize: (w, hh, q) => T.resize(w, hh, q),
    destroy: () => T.destroy(),
  };
}
