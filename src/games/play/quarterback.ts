import { Kid, THREE, bake, box, cyl, light, mat, mesh, tex } from "../kit/three";
import { View } from "../kit/view";
import { gridBall, gridHelmet, pads } from "../kit/gear";
import { Crowd, boards, crouch, floodlight, idle, outfit, party, stand, turnTo } from "../kit/stadium";
import { disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 128, root: 36, mood: "minor", chords: [0, 5, 3, 4], lead: [0, 0, -1, 4, -1, 2, 0, -1, 5, -1, 4, 2, -1, 4, 0, -1] };

const KIT: Record<string, [string, string]> = { storm: ["#2456e0", "#ffd23f"], blaze: ["#e8402e", "#ffffff"], viper: ["#128a5a", "#c9ff4a"], royal: ["#5a2fb8", "#ffc933"] };
const FOES: [string, string, string][] = [["Maple Moose", "#9a5a3c", "#fff0d8"], ["Harbor Gulls", "#e9eef8", "#3a7bd8"], ["Desert Hawks", "#e88a2a", "#3a2410"], ["Iron Mules", "#5d6478", "#ffffff"], ["River Otters", "#1f9aa8", "#ffe08a"], ["Night Wolves", "#2c2f4a", "#8fd8ff"], ["Lake Bears", "#7a3fc0", "#ffffff"], ["Copper Bulls", "#b84a2a", "#ffd9a0"], ["Frost Giants", "#8fd0f0", "#1f3f7a"], ["Black Comets", "#17161f", "#ff4f5e"]];
const GOALS = [14, 14, 14, 21, 21, 21, 21, 28, 28, 28];
/** Steps of each route: sideways (towards the middle is +) and yards forward. */
const ROUTES: [string, [number, number][]][] = [["Go", [[0, 40]]], ["Slant", [[0, 4], [16, 16]]], ["Out", [[0, 9], [-9, 10]]], ["Post", [[0, 12], [14, 34]]], ["Hook", [[0, 11], [2, 8]]], ["Cross", [[2, 5], [28, 9]]], ["Corner", [[0, 11], [-10, 26]]], ["Drag", [[1, 3], [24, 5]]]];
interface Man { k: Kid; x: number; z: number; vx: number; vz: number; ph: number; role: "qb" | "line" | "wr" | "rush" | "corner" | "safe"; i: number; route: [number, number][]; leg: number; down: number; x0: number; z0: number; slip: number }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#1c2f7a", "#f2a27a"], fog: [90, 190], fov: 46, sun: { dir: [-12, 20, 9], area: 24, power: 2.5, color: "#ffe2b8" }, ambient: { sky: "#dfe6ff", ground: "#5f9a68", power: 1.9 }, bloom: 0.16 }), st = v.st, S = st.scene;
  // One texture for the whole field: stripes, yard lines, hash marks, numbers.
  const field = tex(1024, 2048, (g) => {
    const Y = (yd: number) => ((yd + 10) / 120) * 2048;
    for (let i = 0; i < 24; i++) {
      g.fillStyle = i % 2 ? "#3f9a48" : "#378f42";
      g.fillRect(0, (i * 2048) / 24, 1024, 2048 / 24 + 1);
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.045)" : "rgba(0,40,0,.07)";
      g.fillRect((i * 379.7) % 1024, (i * 211.3) % 2048, 2, 5);
    }
    g.fillStyle = "#2f52d8";
    g.fillRect(0, 0, 1024, Y(0));
    g.fillStyle = "#c83a4a";
    g.fillRect(0, Y(100), 1024, 2048);
    label(g, "BOPZI BOWL", 512, Y(-5) + 4, 118, "#ffffff", "");
    g.fillStyle = "#ffffff";
    for (let y = 0; y <= 100; y += 5) g.fillRect(0, Y(y) - 2, 1024, y % 100 ? 4 : 9);
    for (let y = 1; y < 100; y++) for (const x of [20, 390, 622, 992]) g.fillRect(x, Y(y) - 1.5, 14, 3);
    g.fillRect(0, 0, 9, 2048);
    g.fillRect(1015, 0, 9, 2048);
    for (let y = 10; y < 100; y += 10) for (const s of [-1, 1]) {
      g.save();
      g.translate(512 + s * 330, Y(y));
      g.rotate((s * -Math.PI) / 2);
      g.scale(1, 0.62);
      label(g, String(y > 50 ? 100 - y : y).split("").join(" "), 0, 0, 84, "rgba(255,255,255,.95)", "");
      g.restore();
    }
  });
  field.wrapS = field.wrapT = THREE.ClampToEdgeWrapping;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(53.3, 120).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: field, roughness: 0.95 }));
  floor.position.z = 50;
  floor.receiveShadow = true;
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(170, 240).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#2c6f42", roughness: 1 }));
  apron.position.set(0, -0.03, 50);
  apron.receiveShadow = true;
  S.add(floor, apron);
  const crowd = new Crowd(), ad = boards();
  for (const [w, x, z, r, n] of [[62, 0, -17, 0, 1], [60, -33, 20, Math.PI / 2, 2], [60, 33, 20, -Math.PI / 2, 3], [60, -33, 80, Math.PI / 2, 4], [60, 33, 80, -Math.PI / 2, 5]]) {
    const s = stand(crowd, w, 11, n, { ad, trim: n % 2 ? "#2f52d8" : "#c83a4a" });
    s.position.set(x, 0, z);
    s.rotation.y = r;
    S.add(s);
  }
  for (const [x, z] of [[-34, -14], [34, -14], [-38, 50], [38, 50]]) {
    const f = floodlight(24);
    f.position.set(x, 0, z);
    f.rotation.y = Math.atan2(-x, 30 - z);
    S.add(f);
  }
  const post = "#ffd23f";
  S.add(mesh(bake([cyl(0.16, 0.16, 3.2, 12, post, [0, 1.6, -11.5]), cyl(0.1, 0.1, 1.5, 12, post, [0, 3.2, -10.8], [Math.PI / 2, 0, 0]), cyl(0.1, 0.1, 5.8, 12, post, [0, 3.2, -10.1], [0, 0, Math.PI / 2]), cyl(0.09, 0.09, 7, 12, post, [-2.9, 6.7, -10.1]), cyl(0.09, 0.09, 7, 12, post, [2.9, 6.7, -10.1])]), mat.gloss));
  const pyl: THREE.BufferGeometry[] = [];
  for (const x of [-26.4, 26.4]) for (const z of [0, -10]) pyl.push(box(0.35, 0.8, 0.35, "#ff7a1f", [x, 0.4, z]));
  S.add(mesh(bake(pyl)));
  const strip = (c: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(53, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false }));
    m.position.y = 0.02;
    S.add(m);
    return m;
  };
  const losM = strip("#3f8bff"), firstM = strip("#ffd23f");
  const ballM = mesh(gridBall(1.25), mat.gloss), mark = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 36).rotateX(-Math.PI / 2), light("#ffffff", { transparent: true, opacity: 0.8 }));
  mark.position.y = 0.04;
  S.add(ballM, mark);

  let men: Man[] = [], shown = "", carrier: Man | null = null, phase: "set" | "pass" | "fly" | "run" | "dead" | "between" = "set", los = 60, first = 50, down = 1, drive = 1, score = 0, t = 0, tp = 0, by = 1, bx = 0, bz = 60, aim: Man | null = null, fly = { x0: 0, z0: 0, x: 0, z: 0, T: 1, t: 0 }, names = ["", "", ""], msg = "", spin = 0, cool = 0, gone = 0, cam = { x: 0, y: 6, z: 70, lx: 0, lz: 40 }, press = 0, steer = 0, rush = 4, end = 0, hits = 0, trail: THREE.Vector3[] = [], botT = 0, won = false, after: (() => void) | null = null, fresh = true;
  const lv = () => clamp(h.level || 1, 1, 10), drives = () => goal() / 7 + 2, goal = () => GOALS[lv() - 1];
  const tm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), light("#ffffff", { transparent: true, opacity: 0.4 }), 16);
  tm.frustumCulled = false;
  tm.count = 0;
  S.add(tm);
  function people() {
    const key = h.skin + lv();
    if (shown === key) return;
    shown = key;
    men.forEach((m) => S.remove(m.k.root));
    const [a, b] = KIT[h.skin] ?? KIT.storm, [, c, d] = FOES[lv() - 1];
    const mk = (role: Man["role"], i: number, n: number, mine: boolean): Man => {
      const k = new Kid({ ...outfit(mine ? a : c, mine ? b : d, mine ? b : d, n), bare: true });
      gridHelmet(k, mine ? a : c, mine ? b : d);
      pads(k, mine ? a : c, mine ? b : d);
      if (role === "line" || role === "rush") k.root.scale.set(1.2, 1.1, 1.2);
      S.add(k.root);
      return { k, x: 0, z: 0, vx: 0, vz: 0, ph: rand(0, 6), role, i, route: [], leg: 0, down: 0, x0: 0, z0: 0, slip: 0 };
    };
    men = [mk("qb", 0, 0, true), ...[0, 1, 2].map((i) => mk("line", i, i + 2, true)), ...[0, 1, 2].map((i) => mk("wr", i, i + 1, true)), ...[0, 1, 2].map((i) => mk("rush", i, i + 1, false)), ...[0, 1, 2].map((i) => mk("corner", i, i, false)), mk("safe", 0, 4, false)];
  }
  const of = (r: Man["role"]) => men.filter((m) => m.role === r), qb = () => men[0], foes = () => men.filter((m) => m.role === "rush" || m.role === "corner" || m.role === "safe");
  const PLAYS = [[0, 1, 4], [3, 2, 1], [6, 5, 0], [2, 7, 3], [1, 0, 2], [4, 3, 7], [5, 6, 1], [0, 4, 6]];
  function lineUp() {
    people();
    phase = "set";
    tp = 0;
    carrier = qb();
    aim = null;
    spin = cool = gone = press = steer = botT = 0;
    trail = [];
    const play = pick(PLAYS), xs = [-18, 9.5, 19];
    men.forEach((m) => {
      m.vx = m.vz = m.down = m.leg = m.slip = 0;
      m.k.root.rotation.set(0, 0, 0);
      m.k.root.position.y = 0;
      const i = m.i;
      if (m.role === "qb") [m.x, m.z] = [0, los + 5];
      if (m.role === "line") [m.x, m.z] = [(i - 1) * 1.9, los + 1];
      if (m.role === "rush") [m.x, m.z] = [(i - 1) * 2.1, los - 1.1];
      if (m.role === "wr") {
        [m.x, m.z] = [xs[i], los + 0.8];
        const r = ROUTES[play[i]], s = m.x < 0 ? 1 : -1;
        names[i] = r[0];
        m.route = r[1].map(([x, y]) => [clamp(m.x + x * s, -24.5, 24.5), Math.max(-8.5, los - y)]);
      }
      if (m.role === "corner") [m.x, m.z] = [xs[i] * 0.97, los - rand(3.5, 6.5)];
      if (m.role === "safe") [m.x, m.z] = [rand(-4, 4), Math.max(-6, los - 15)];
      m.x0 = m.x;
      m.z0 = m.z;
    });
    // A defence that gets home a little sooner each week.
    rush = Math.max(2.7, 4.9 - lv() * 0.2) + rand(-0.2, 0.5);
    losM.position.z = los;
    firstM.position.z = Math.max(0, first);
    firstM.visible = first > 0;
    if (fresh) {
      camera(1);
      fresh = false;
    }
  }
  function newDrive() {
    los = 55;
    first = 45;
    down = 1;
    lineUp();
  }
  const say = (s: string, big = false) => {
    msg = s;
    if (!h.auto) h.toast(s, big);
  };
  function dead(s: string, next: () => void, big = false, wait = 1.5) {
    phase = "dead";
    tp = 0;
    after = next;
    end = wait;
    say(s, big);
  }
  function spot(z: number, why: string) {
    const gain = Math.round(los - z), made = z <= first;
    los = clamp(z, 1, 95);
    down++;
    if (made) {
      down = 1;
      first = los - 10;
      if (!h.auto) h.coin(2);
      h.sound.coin(3);
    }
    if (down > 4) return dead("Turnover on downs", failed);
    dead(made ? `First down! ${gain} yards` : why || (gain > 0 ? `${gain} yard gain` : gain < 0 ? `Loss of ${-gain}` : "No gain"), lineUp, made);
  }
  function failed() {
    hits++;
    nextDrive();
  }
  function nextDrive() {
    if (score >= goal()) {
      won = true;
      phase = "between";
      h.win(hits === 0 ? 3 : hits === 1 ? 2 : 1, `${score} points, you win!`);
      return;
    }
    if (drive >= drives()) {
      phase = "between";
      h.over(`${FOES[lv() - 1][0]} hold on`);
      return;
    }
    drive++;
    newDrive();
  }
  function touchdown(m: Man) {
    score += 7;
    h.score(score);
    h.coin(8);
    crowd.cheer = 4;
    h.sound.winner();
    h.sound.noise(1.8, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.3 });
    for (let i = 0; i < 6; i++) st.bits.burst(rand(-12, 12), rand(2, 6), rand(-9, -2), [...(KIT[h.skin] ?? KIT.storm), "#ffffff"], 20, 9, 0.28, 1.8, 7);
    m.vx = m.vz = 0;
    dead("TOUCHDOWN!", nextDrive, true, 2.6);
  }
  /** Where a receiver will be after s seconds. */
  function ahead(m: Man, s: number): [number, number] {
    let x = m.x, z = m.z, leg = m.leg, left = s * 7.4;
    while (left > 0 && leg < m.route.length) {
      const [a, b] = m.route[leg], d = Math.hypot(a - x, b - z);
      if (d > left) {
        x += ((a - x) / d) * left;
        z += ((b - z) / d) * left;
        left = 0;
      } else {
        x = a;
        z = b;
        left -= d;
        leg++;
      }
    }
    return [x, z];
  }
  const room = (x: number, z: number) => Math.min(...foes().filter((f) => f.role !== "rush").map((f) => Math.hypot(f.x - x, f.z - z)));
  function pass(m: Man) {
    const q = qb();
    let T = 1, x = m.x, z = m.z;
    for (let n = 0; n < 5; n++) {
      [x, z] = ahead(m, T);
      T = clamp(Math.hypot(x - q.x, z - q.z) / 25, 0.5, 1.75);
    }
    const e = 0.25 + lv() * 0.03;
    fly = { x0: q.x + 0.3, z0: q.z - 0.3, x: clamp(x + rand(-e, e), -25.5, 25.5), z: Math.max(-9, z + rand(-e, e)), T, t: 0 };
    aim = m;
    phase = "fly";
    tp = 0;
    q.ph = 0;
    h.sound.whoosh();
    h.sound.tone(210, 0.12, { type: "triangle", vol: 0.25, to: 420 });
  }
  function caught() {
    const m = aim!, d = room(fly.x, fly.z), r = Math.random(), good = d > 2.4 ? 0.98 : d > 1 ? lerp(0.55, 0.95, (d - 1) / 1.4) : 0.38, steal = d < 1 ? 0.2 + lv() * 0.01 : d < 1.7 ? 0.06 : 0;
    m.x = fly.x;
    m.z = fly.z;
    if (r < good) {
      carrier = m;
      phase = "run";
      tp = 0;
      cool = 0;
      crowd.cheer = 1.2;
      h.sound.pop(4);
      st.bits.burst(m.x, 1.6, m.z, ["#ffffff", "#ffd23f"], 8, 3, 0.14, 0.5);
      if (m.z <= 0) return touchdown(m);
      if (!h.auto && m === aim) h.toast("Caught! Run!");
      return;
    }
    if (r > 1 - steal) {
      const f = foes().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
      carrier = f;
      h.sound.thud(1);
      return dead("Intercepted!", failed, true, 1.9);
    }
    carrier = null;
    by = 1.4;
    h.sound.thud(0.5);
    down++;
    dead(down > 4 ? "Turnover on downs" : d < 1.7 ? "Knocked down" : "Dropped it", down > 4 ? failed : lineUp);
  }
  function go(m: Man, x: number, z: number, sp: number, dt: number, turn = 9) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), want = d > 0.15 ? Math.min(sp, d * 5) : 0, e = ease(turn, dt);
    m.vx += ((d ? dx / d : 0) * want - m.vx) * e;
    m.vz += ((d ? dz / d : 0) * want - m.vz) * e;
    m.x += m.vx * dt;
    m.z += m.vz * dt;
  }
  function ai(dt: number) {
    const live = phase === "pass" || phase === "fly" || phase === "run";
    for (const m of men) {
      if (m.down > 0) {
        m.down -= dt;
        m.vx *= 1 - ease(5, dt);
        m.vz *= 1 - ease(5, dt);
        m.x += m.vx * dt;
        m.z += m.vz * dt;
        continue;
      }
      m.slip = Math.max(0, m.slip - dt);
      if (!live || m === carrier) continue;
      if (m.role === "wr") {
        if (phase === "fly" && m === aim) {
          const left = fly.T - fly.t;
          go(m, fly.x, fly.z, clamp(Math.hypot(fly.x - m.x, fly.z - m.z) / Math.max(0.08, left), 2, 9.5), dt, 12);
        } else if (phase === "run" && carrier) {
          const f = foes().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
          go(m, f.x, f.z + 0.7, 5.6, dt);
          if (Math.hypot(f.x - m.x, f.z - m.z) < 1.1) f.slip = Math.max(f.slip, 0.25);
        } else if (m.leg < m.route.length) {
          const [x, z] = m.route[m.leg];
          const d = Math.hypot(x - m.x, z - m.z);
          const k = d > 0.01 ? 7.4 / d : 0;
          m.vx += ((x - m.x) * k - m.vx) * ease(11, dt);
          m.vz += ((z - m.z) * k - m.vz) * ease(11, dt);
          m.x += m.vx * dt;
          m.z += m.vz * dt;
          if (d < 0.7) m.leg++;
        } else go(m, m.x, m.z, 0, dt);
      } else if (m.role === "line") {
        const f = of("rush")[m.i], late = tp > rush;
        go(m, f.x + (late ? 1.1 * (m.i - 1 || 1) : 0), f.z + 1.05, 3.5, dt);
      } else if (m.role === "rush") {
        if (phase === "run") chase(m, dt, 5.9);
        else {
          const through = phase === "pass" && tp > rush - (m.i === 1 ? 0 : 0.3), q = qb();
          if (through) go(m, q.x, q.z, 6.6, dt, 6);
          else go(m, m.x0 + Math.sin(t * 3 + m.i * 2) * 0.5, los + 0.3 + Math.min(2.4, tp * 0.8) + Math.sin(t * 5 + m.i) * 0.2, 2.4, dt);
        }
      } else if (phase === "run") chase(m, dt, 7.05 + lv() * 0.13);
      else if (m.role === "corner") {
        // Follows the man with a delay that shrinks as the league gets tougher.
        const w = of("wr")[m.i], lag = Math.max(0.1, 0.46 - lv() * 0.037), x = w.x - w.vx * lag, z = w.z - w.vz * lag - 0.7;
        if (phase === "fly" && aim === w && fly.t > 0.25) go(m, fly.x, fly.z - 0.3, 7.6 + lv() * 0.09, dt, 7);
        else go(m, x, z, 7.5 + lv() * 0.07, dt, 6);
      } else if (phase === "fly") go(m, fly.x, fly.z - 1, 6.6 + lv() * 0.12, dt, 5);
      else {
        const deep = of("wr").sort((a, b) => a.z - b.z)[0];
        go(m, deep.x * 0.5, Math.max(-7, Math.min(los - 15, deep.z - 6)), 6.2, dt, 4);
      }
    }
    // Nobody stands inside anybody else.
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
      const a = men[i], b = men[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, r = 0.78;
      if (d < r && a.down <= 0 && b.down <= 0) {
        const p = (r - d) / 2 / d;
        a.x -= dx * p;
        a.z -= dz * p;
        b.x += dx * p;
        b.z += dz * p;
      }
    }
  }
  function chase(m: Man, dt: number, sp: number) {
    const c = carrier!, d = Math.hypot(c.x - m.x, c.z - m.z), lead = clamp(d / 11, 0, 0.9);
    if (m.slip > 0) {
      m.vx *= 1 - ease(4, dt);
      m.vz *= 1 - ease(4, dt);
      m.x += m.vx * dt;
      m.z += m.vz * dt;
      return;
    }
    go(m, c.x + c.vx * lead, c.z + c.vz * lead, sp, dt, 7);
    if (d > 1.02 || phase !== "run") return;
    if (spin > 0) {
      m.slip = 1.1;
      m.vx *= 1.6;
      h.sound.whoosh();
      if (!h.auto) h.coin(1);
      return;
    }
    c.down = m.down = 9;
    c.vx = c.vz = 0;
    st.shake = 0.25;
    h.sound.thud(1);
    st.bits.burst(c.x, 0.5, c.z, ["#3f9a48", "#8a5a34", "#ffffff"], 14, 4, 0.18, 0.7);
    spot(Math.ceil(c.z), "");
  }
  function play(dt: number) {
    const i = h.input, q = qb();
    t += dt;
    tp += dt;
    if (phase === "set") {
      if (tp > 1.1) {
        phase = "pass";
        tp = 0;
        h.sound.tone(520, 0.07, { type: "square", vol: 0.08 });
      }
    } else if (phase === "pass") {
      if (!h.auto) {
        const list = of("wr");
        let m: Man | undefined = list[["Digit1", "Digit2", "Digit3"].findIndex((k) => i.hit(k))];
        if (i.hit("ArrowLeft", "KeyA")) m = list[0];
        if (i.hit("ArrowUp", "KeyW", "Space")) m = list[1];
        if (i.hit("ArrowRight", "KeyD")) m = list[2];
        if (i.pressed) {
          const near = list.map((w) => ({ w, d: Math.hypot(v.at(w.x, 1.2, w.z).x - i.x, v.at(w.x, 1.2, w.z).y - i.y) })).sort((a, b) => a.d - b.d)[0];
          if (near.d < Math.max(90, h.w * 0.12)) m = near.w;
        }
        if (m) pass(m);
      } else {
        botT += dt;
        const best = of("wr").map((w) => {
          const T = clamp(Math.hypot(w.x - q.x, w.z - q.z) / 25, 0.5, 1.75), [x, z] = ahead(w, T);
          return { w, s: room(x, z) + (los - z) * 0.06 };
        }).sort((a, b) => b.s - a.s)[0];
        if (botT > 1.5 && (best.s > 4 || tp > rush - 0.3)) pass(best.w);
      }
      if (phase !== "pass") return;
      const f = of("rush").find((r) => Math.hypot(r.x - q.x, r.z - q.z) < 1.1);
      if (f) {
        q.down = f.down = 9;
        st.shake = 0.3;
        h.sound.thud(1);
        crowd.cheer = 0.4;
        spot(Math.round(q.z), `Sacked! Loss of ${Math.round(q.z - los)}`);
      }
      // Step back into the pocket.
      q.z += (los + 7 - q.z) * ease(1.6, dt);
    } else if (phase === "fly") {
      fly.t += dt;
      const k = clamp(fly.t / fly.T, 0, 1);
      if (k >= 1) caught();
    } else if (phase === "run") {
      const c = carrier!;
      spin = Math.max(0, spin - dt);
      cool = Math.max(0, cool - dt);
      let want = i.axis;
      if (h.auto) {
        // Lean away from whoever is closest in front.
        let push = 0;
        foes().forEach((f) => {
          const d = Math.hypot(f.x - c.x, f.z - c.z);
          if (d < 9 && f.down <= 0) push += (Math.sign(c.x - f.x) || 1) * (9 - d) * (f.z < c.z + 1 ? 1 : 0.3);
        });
        want = clamp(push * 0.25 - c.x * 0.03, -1, 1);
        if (cool <= 0 && foes().some((f) => Math.hypot(f.x - c.x, f.z - c.z) < 1.7)) spin = 0.01;
      } else {
        if (i.pressed) press = 0;
        if (i.down) {
          press += dt;
          if (Math.abs(i.x - i.sx) > 10 || press > 0.22) want = i.touch ? clamp((i.x - i.sx) / 55, -1, 1) : clamp((i.x - v.at(c.x, 1, c.z).x) / 80, -1, 1);
        }
        if (cool <= 0 && (i.hit("Space") || (i.released && press < 0.22 && Math.hypot(i.x - i.sx, i.y - i.sy) < 14))) spin = 0.01;
      }
      if (spin > 0 && cool <= 0) {
        spin = 0.55;
        cool = 3.4;
        h.sound.whoosh();
      }
      steer += (want - steer) * ease(8, dt);
      c.vx = steer * 6;
      c.vz = -Math.sqrt(Math.max(20, 7.2 * 7.2 - c.vx * c.vx * 0.5)) * (spin > 0 ? 1.12 : 1);
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      if (c.z <= 0) return touchdown(c);
      if (Math.abs(c.x) > 26.2) {
        c.vx = 0;
        spot(Math.ceil(c.z), "Out of bounds");
      }
    } else if (phase === "dead" && tp > end) {
      const n = after;
      after = null;
      phase = "between";
      n?.();
    }
  }
  function pose(m: Man, dt: number) {
    const k = m.k, sp = Math.hypot(m.vx, m.vz), R = k.root;
    R.position.x = m.x;
    R.position.z = m.z;
    k.legs.forEach((l) => ((l.position.y = 0.74), (l.rotation.z = 0)));
    k.body.rotation.set(0, 0, 0);
    k.head.rotation.set(0, 0, 0);
    if (m.down > 0) {
      R.rotation.x += (-1.45 - R.rotation.x) * ease(9, dt);
      R.position.y += (0.3 - R.position.y) * ease(9, dt);
      return;
    }
    R.rotation.x = 0;
    R.position.y = 0;
    m.ph += dt * (4 + sp * 1.6);
    if (phase === "dead" && msg === "TOUCHDOWN!" && m === carrier) {
      party(k, t);
      return;
    }
    if (sp > 0.7) {
      k.run(m.ph, clamp(sp / 7, 0.3, 1.1));
      turnTo(k, m.vx, m.vz, ease(12, dt));
    } else if (phase === "set" && m.role !== "qb") {
      crouch(k, t, m.role === "line" || m.role === "rush" ? 1 : 0.5);
      R.rotation.y = m.role === "rush" || m.role === "corner" || m.role === "safe" ? Math.PI : 0;
    } else {
      idle(k, t + m.ph * 0.01);
      if (m.role === "qb" || m.role === "line") turnTo(k, 0, -1, ease(8, dt));
      else if (m.role !== "wr") turnTo(k, 0, 1, ease(6, dt));
      else turnTo(k, qb().x - m.x, qb().z - m.z, ease(6, dt));
    }
    if (m.role === "line" || (m.role === "rush" && phase !== "run")) k.arms.forEach((a) => a.rotation.set(1.35, 0, 0));
    if (m.role === "qb" && (phase === "pass" || phase === "fly")) {
      // Ball cocked beside the ear, then the arm comes through.
      const f = phase === "fly" ? clamp(fly.t / 0.28, 0, 1) : 0;
      const a = f ? Math.atan2(-(fly.x - m.x), -(fly.z - m.z)) : 0;
      R.rotation.y += (a - R.rotation.y) * ease(14, dt);
      k.arms[1].rotation.set(lerp(3.5, 0.9, f), 0, 0.35);
      k.fore[1].rotation.x = lerp(1.3, 0.1, f);
      k.arms[0].rotation.set(lerp(1.3, 0.2, f), 0, -0.3);
      k.body.rotation.y = lerp(-0.5, 0.45, f);
    }
    if (m === carrier && phase === "run") {
      k.arms[1].rotation.set(0.5, 0, 0.1);
      k.fore[1].rotation.x = 1.9;
      if (spin > 0) R.rotation.y += dt * 24;
    }
    if (m === aim && phase === "fly" && fly.T - fly.t < 0.5) k.arms.forEach((a) => a.rotation.set(2.4, 0, 0));
  }
  function camera(e: number) {
    const tall = h.h > h.w, c = carrier ?? qb(), run = phase === "run" || (phase === "dead" && c !== qb() && !!carrier), f = phase === "fly" ? clamp(fly.t / fly.T, 0, 1) : 0;
    const X = run ? c.x * 0.86 : lerp(0, fly.x * 0.6, f), Z = run ? c.z : lerp(los + 5, fly.z + 7, f * f);
    const want = { x: X, y: tall ? 12 : run ? 6.2 : 7.6, z: Z + (tall ? 15 : run ? 9.5 : 11), lx: run ? c.x : lerp(0, fly.x, f), lz: Z - (tall ? 13 : run ? 7 : 11) };
    (Object.keys(cam) as (keyof typeof cam)[]).forEach((k) => (cam[k] += (want[k] - cam[k]) * e));
    st.cam.position.set(cam.x, cam.y, cam.z);
    st.cam.lookAt(cam.lx, 0.8, cam.lz);
    st.follow(run ? c.x : 0, 0, Z - 6);
  }
  return {
    reset() {
      score = hits = 0;
      drive = 1;
      won = false;
      fresh = true;
      crowd.cheer = 0;
      h.score(0);
      newDrive();
    },
    update(dt) {
      if (won || phase === "between") {
        t += dt;
        men.forEach((m) => pose(m, dt));
        return;
      }
      play(dt);
      ai(dt);
      men.forEach((m) => pose(m, dt));
      h.stat(`${score} of ${goal()} points`);
      // The ball.
      const c = carrier;
      if (phase === "fly") {
        const k = clamp(fly.t / fly.T, 0, 1), top = 0.7 + fly.T * fly.T * 2.5;
        bx = lerp(fly.x0, fly.x, k);
        bz = lerp(fly.z0, fly.z, k);
        by = lerp(1.9, 1.5, k) + 4 * k * (1 - k) * top;
        ballM.rotation.set(Math.atan2((1 - 2 * k) * top * 4, Math.hypot(fly.x - fly.x0, fly.z - fly.z0)), Math.atan2(-(fly.x - fly.x0), -(fly.z - fly.z0)), fly.t * 16, "YXZ");
        trail.unshift(new THREE.Vector3(bx, by, bz));
        trail.length = Math.min(trail.length, 16);
      } else if (c) {
        const r = c.k.root.rotation.y, qbPass = c.role === "qb" && phase !== "set", s = qbPass ? 0.42 : 0.34, f = qbPass ? -0.35 : 0.3;
        bx = c.x + Math.cos(r) * s - Math.sin(r) * f;
        bz = c.z - Math.sin(r) * s - Math.cos(r) * f;
        by = c.down > 0 ? 0.3 : qbPass ? 1.95 : phase === "set" ? 1.05 : 1.12;
        ballM.rotation.set(0.3, r, 0);
        if (trail.length) trail.pop();
      } else {
        by = Math.max(0.2, by - dt * 5);
        trail.pop();
      }
      ballM.position.set(bx, by, bz);
      const m4 = new THREE.Matrix4();
      trail.forEach((p, i) => tm.setMatrixAt(i, m4.makeScale(1 - i / 17, 1 - i / 17, 1 - i / 17).setPosition(p)));
      tm.count = trail.length;
      tm.instanceMatrix.needsUpdate = true;
      mark.visible = phase === "fly" || phase === "run";
      if (phase === "fly") mark.position.set(fly.x, 0.04, fly.z);
      else if (c) mark.position.set(c.x, 0.04, c.z);
      mark.scale.setScalar(phase === "fly" ? 1.1 + Math.sin(t * 9) * 0.12 : 0.85);
      (mark.material as THREE.MeshBasicMaterial).color.set(phase === "run" && cool <= 0 ? "#ffd23f" : "#ffffff");
      crowd.draw(dt);
      camera(ease(phase === "set" ? 4 : 5, dt));
    },
    draw(dt) {
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g, w = 300, x = o.w / 2 - w / 2, y = 54;
        rr(g, x, y, w, 46, 14);
        g.fillStyle = INK;
        g.fill();
        rr(g, x, y, 88, 46, 14);
        g.fillStyle = (KIT[h.skin] ?? KIT.storm)[0];
        g.fill();
        label(g, `${score}`, x + 44, y + 17, 23, "#ffffff", "");
        label(g, `need ${goal()}`, x + 44, y + 36, 12, "rgba(255,255,255,.85)", "");
        const nth = ["1st", "2nd", "3rd", "4th"][Math.min(3, down - 1)];
        label(g, `${nth} & ${first <= 0 ? "goal" : Math.max(1, Math.round(los - first))}`, x + 158, y + 16, 19, "#ffd23f", "");
        label(g, `${Math.round(los)} yards to go`, x + 158, y + 35, 12.5, "#d9d4f2", "");
        label(g, "Drive", x + 258, y + 14, 12, "#d9d4f2", "");
        for (let i = 0; i < drives(); i++) disc(g, x + 258 + (i - (drives() - 1) / 2) * 15, y + 32, 5, i < drive - 1 ? "#6a6488" : i === drive - 1 ? "#ffd23f" : "#ffffff");
        if (phase === "set" || phase === "pass") {
          of("wr").forEach((m, i) => {
            const p = v.at(m.x, 2.75, m.z);
            if (!p.ok) return;
            const d = phase === "set" ? 9 : room(...ahead(m, 0.9)), c = d > 2.6 ? "#3fdc7a" : d > 1.4 ? "#ffc93c" : "#ff5a5a", px = clamp(p.x, 26, o.w - 26), py = Math.max(118, p.y);
            disc(g, px, py, 17, "rgba(14,10,32,.8)");
            disc(g, px, py, 14, c);
            label(g, String(i + 1), px, py + 1, 17, "#14102a", "");
            if (phase === "set") label(g, names[i], px, py + 28, 14, "#ffffff");
          });
          if (phase === "pass") {
            const k = clamp(1 - tp / rush, 0, 1), bw = 150;
            rr(g, o.w / 2 - bw / 2, o.h - 26, bw, 12, 6);
            g.fillStyle = INK;
            g.fill();
            if (k > 0.05) {
              rr(g, o.w / 2 - bw / 2 + 2, o.h - 24, (bw - 4) * k, 8, 4);
              g.fillStyle = k > 0.4 ? "#3fdc7a" : "#ff5a5a";
              g.fill();
            }
            label(g, "Pocket", o.w / 2, o.h - 38, 13, "#ffffff");
          }
        }
        if (phase === "run" && !h.auto) label(g, cool > 0 ? "" : h.input.touch ? "Tap to spin past a tackle" : "Space or click: spin", o.w / 2, o.h - 30, 16, "#ffe9a8");
      });
    },
    poster() {
      newDrive();
      phase = "pass";
      tp = 1;
      const q = qb();
      q.x = 0;
      q.z = los + 5;
      men.forEach((m) => {
        pose(m, 0.5);
        m.k.root.visible = m.role !== "line";
      });
      of("rush").forEach((m, i) => {
        m.x = [-2.5, 1.9, 3.6][i];
        m.z = los + [1.2, 0.2, 2.2][i];
        m.k.run(i * 2 + 1, 1);
        m.k.root.rotation.y = Math.PI;
        m.k.root.position.set(m.x, 0, m.z);
        m.k.arms.forEach((a) => a.rotation.set(1.5, 0, 0));
      });
      q.k.root.rotation.y = 2.75;
      q.k.body.rotation.y = -0.3;
      q.k.root.position.set(0, 0, los + 5);
      ballM.position.set(-0.42, 2.12, los + 5.25);
      ballM.rotation.set(0.5, 2.6, 0);
      mark.visible = false;
      st.cam.position.set(-1.1, 1.75, los + 8.7);
      st.cam.lookAt(0.15, 1.5, los + 4);
      st.cam.fov = 40;
      st.cam.updateProjectionMatrix();
      st.follow(0, 0, los + 4);
      v.draw(0);
    },
    resize: (w, hh, d) => v.resize(w, hh, d),
    destroy: () => v.destroy(),
  };
}
