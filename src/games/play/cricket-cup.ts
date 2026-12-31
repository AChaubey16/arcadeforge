import { Kid, Stage, THREE, bake, ball, box, cyl, lite, mat, mesh, soft, type V3 } from "../kit/three";
import { Overlay, meter } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { Crowd, boards, crouch, floodlight, grass, idle, outfit, party, reach, stand, turnTo } from "../kit/stadium";
import { BatControl, Batter, G, LEAD, PLANE, RELEASE, Stumps, bowlPose, cricketBall, delivery, flight, onStumps, strike, type Call, type Delivery } from "../kit/cricket";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 118, root: 38, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, 4, -1, 4, 5, 4, 2, 0, -1, 2, 4, 2, -1, 0, -1] };

const BALLS = 12, WKTS = 3, R = 43, CZ = -8.5;
const KITS: Record<string, [string, string]> = { sky: ["#1f7bff", "#ffd23f"], coral: ["#ff5a36", "#ffffff"], mint: ["#0fae86", "#ffffff"], gold: ["#ffc21a", "#23212e"] };
const TEAMS: { name: string; short: string; kit: [string, string]; legs: string }[] = [
  { name: "Harbour Hawks", short: "HAR", kit: ["#16b8a6", "#ffffff"], legs: "#0d7d72" },
  { name: "Desert Foxes", short: "DES", kit: ["#ff9f1c", "#7a2d12"], legs: "#c96f0b" },
  { name: "Island Kings", short: "ISL", kit: ["#8d1f3f", "#ffd23f"], legs: "#6b142e" },
  { name: "River Rhinos", short: "RIV", kit: ["#7a5cff", "#ffffff"], legs: "#5638d6" },
  { name: "Green Cobras", short: "COB", kit: ["#1d8f4e", "#ffd23f"], legs: "#136a38" },
  { name: "Snow Bears", short: "SNO", kit: ["#e9f1ff", "#2f55c8"], legs: "#c3d3ef" },
  { name: "Thunder Bulls", short: "THU", kit: ["#23262e", "#ffe14a"], legs: "#15171d" },
  { name: "Royal Tigers", short: "ROY", kit: ["#ffd400", "#1a7a3c"], legs: "#1a7a3c" },
];
const FIELD: [number, number][] = [[24, -5], [21, -23], [8, -31], [-11, -45], [-22, -20], [-26, 1], [15, 19], [-15, 20], [16, -46]];

type Ph = "intro" | "wait" | "run" | "air" | "play" | "dead" | "break";
interface Inn { runs: number; wkts: number; balls: number; log: string[] }
interface Man { k: Kid; hx: number; hz: number; tx: number; tz: number; go: number; dive: number }

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#2a6fe0", "#cfeaff"], fog: [110, 260], fov: 36, sun: { dir: [-14, 24, 10], area: 30, power: 2.7 }, ambient: { sky: "#e8f1ff", ground: "#86c77a", power: 2.0 } });
  const ui = new Overlay(h), S = st.scene, crowd = new Crowd();

  /* ground */
  const gt = grass("#63c456", "#54b54c", 8);
  gt.repeat.set(10, 10);
  const field = new THREE.Mesh(new THREE.CircleGeometry(R + 9, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }));
  field.position.set(0, 0, CZ);
  field.receiveShadow = true;
  S.add(field);
  const flat = (w: number, d: number, x: number, y: number, z: number, c: string) => box(w, 0.012, d, c, [x, y, z]);
  const lines: THREE.BufferGeometry[] = [flat(3.3, 22, 0, 0.01, -9, "#d9b77e"), flat(2.7, 21, 0, 0.014, -9, "#e6c891")];
  for (const [z, s] of [[-1.25, 1], [-16.9, -1]]) lines.push(flat(2.7, 0.07, 0, 0.024, z, "#ffffff"), flat(2.7, 0.07, 0, 0.024, z + s * 1.25, "#ffffff"), flat(0.07, 2.2, -1.1, 0.024, z + s, "#ffffff"), flat(0.07, 2.2, 1.1, 0.024, z + s, "#ffffff"));
  S.add(mesh(bake(lines), mat.solid, false, true));
  const inner = new THREE.Mesh(new THREE.RingGeometry(25.8, 26, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#d9ffd0", transparent: true, opacity: 0.55 }));
  inner.position.set(0, 0.02, CZ);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(R, 0.17, 8, 110).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 }));
  rope.position.set(0, 0.16, CZ);
  S.add(inner, rope);
  const ad = boards(), N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, rad = R + 7;
    const s = stand(crowd, 2 * rad * Math.tan(Math.PI / N) + 0.3, 9, i + 3, { ad, roof: i % 2 ? "#ffffff" : "#e6ecff", trim: ["#1f7bff", "#ff4f7b", "#ffb01f"][i % 3] });
    s.position.set(Math.sin(a) * rad, 0, CZ + Math.cos(a) * rad);
    s.rotation.y = a + Math.PI;
    S.add(s);
  }
  for (const a of [0.8, 2.35, 3.95, 5.5]) {
    const f = floodlight(30);
    f.position.set(Math.sin(a) * (R + 19), 0, CZ + Math.cos(a) * (R + 19));
    f.rotation.y = a + Math.PI;
    S.add(f);
  }
  /* sight screen and big board straight ahead */
  const screen = mesh(bake([box(11, 5, 0.3, "#ffffff", [0, 2.7, 0]), box(11.4, 0.4, 0.5, "#cfd6e4", [0, 0.2, 0])]), mat.solid, false);
  screen.position.set(0, 0, CZ - R - 3.4);
  S.add(screen);

  const wk = [new Stumps(), new Stumps()];
  wk[0].g.position.set(0, 0, 0);
  wk[1].g.position.set(0, 0, -18.15);
  wk.forEach((w) => S.add(w.g));
  const ballM = cricketBall("#f4f6fc");
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#10201a", transparent: true, opacity: 0.4, depthWrite: false }));
  S.add(ballM, shade);
  const trailM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.35, depthWrite: false }), 22);
  trailM.frustumCulled = false;
  S.add(trailM);
  let trail: THREE.Vector3[] = [];
  const flatMat = (c: string, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const mark = new THREE.Group();
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 32).rotateX(-Math.PI / 2), flatMat("#ff3b46")), dotM = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20).rotateX(-Math.PI / 2), flatMat("#ff3b46"));
  mark.add(ringM, dotM);
  mark.position.y = 0.04;
  const arrowS = new THREE.Shape();
  [[-0.09, 0], [-0.09, 1.7], [-0.3, 1.7], [0, 2.35], [0.3, 1.7], [0.09, 1.7], [0.09, 0]].forEach(([x, y], i) => (i ? arrowS.lineTo(x, y) : arrowS.moveTo(x, y)));
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowS).rotateX(-Math.PI / 2), flatMat("#ffd23f", 0.85));
  arrow.position.set(-0.05, 0.05, PLANE);
  S.add(mark, arrow);

  /* people */
  let men: Man[] = [], keeper: Man, bowler: Kid, bat1: Batter, bat2: Batter, ump: Kid, cast = "";
  const crew = new THREE.Group();
  S.add(crew);
  const T = () => TEAMS[(h.level - 1) % TEAMS.length], mine = () => KITS[h.skin] ?? KITS.sky;
  function people() {
    const key = `${h.skin}|${h.level}|${meBat}`;
    if (key === cast) return;
    cast = key;
    crew.clear();
    const me = { kit: mine(), legs: mine()[0] }, them = { kit: T().kit, legs: T().legs };
    const b = meBat ? me : them, f = meBat ? them : me, sh = meBat ? 0 : h.level;
    const man = (n: number, x: number, z: number): Man => {
      const k = lite(() => new Kid(outfit(f.kit[0], f.kit[1], f.legs, n + (meBat ? h.level : 0))));
      k.root.position.set(x, 0, z);
      crew.add(k.root);
      return { k, hx: x, hz: z, tx: x, tz: z, go: -1, dive: 0 };
    };
    men = FIELD.map(([x, z], i) => man(i, x, z));
    // Standing well back when you bat, so nobody blocks the view.
    keeper = man(4, meBat ? 1.6 : 0.95, meBat ? 11 : 3.5);
    keeper.k.fore.forEach((q) => q.add(mesh(soft(0.26, 0.28, 0.2, 0.09, "#ffb01f", [0, -0.34, 0]))));
    bowler = new Kid(outfit(f.kit[0], f.kit[1], f.legs, 2 + sh));
    bat1 = new Batter(outfit(b.kit[0], b.kit[1], b.legs, 1 + sh), "#ecc98f", b.kit[1]);
    bat2 = new Batter(outfit(b.kit[0], b.kit[1], b.legs, 3 + sh), "#ecc98f", b.kit[1]);
    ump = lite(() => new Kid({ skin: "#e0a578", hair: "#dfe5ef", top: "#ffffff", trim: "#f4e6c0", legs: "#23262e", shoes: "#23262e" }));
    ump.root.position.set(-0.35, 0, -20.8);
    ump.root.rotation.y = Math.PI;
    crew.add(bowler.root, bat1.kid.root, bat2.kid.root, ump.root);
  }

  /* match state */
  let meBat = true, first: Inn, second: Inn | null = null, ph: Ph = "wait", tm = 0, t = 0, d: Delivery = delivery(0, -5, 1), pressAt = -1, aim = 0, loft = true, said = "", call: Call | "" = "", callT = 0;
  let path: { p: THREE.Vector3; hit: boolean }[] = [], res: { type: "four" | "six" | "catch" | "field" | "none"; t: number; who: Man | null; runs: number } = { type: "none", t: 0, who: null, runs: 0 };
  let v = new THREE.Vector3(), back = 0, ran = 0, cheer = 0, big = "", bigT = 0, bigC = "#ffffff", over = false, umpT = 0, umpS = "", cheerT = 0;
  let mx = 0, mz = -5, curl = 0, pace = 0, stopAt = 0, seen: number[] = [], runT = 1.35, bot = 0, away = 0, introT = 0;
  const b = new THREE.Vector3(), tmp = new THREE.Vector3(), look = new THREE.Vector3(0, 1, -10), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  const inn = () => second ?? first, live = () => h.phase === "play", lvl = () => h.level - 1;
  const fresh = (): Inn => ({ runs: 0, wkts: 0, balls: 0, log: [] });
  const need = () => (second ? first.runs + 1 - second.runs : 0);
  const overs = (i: Inn) => `${Math.floor(i.balls / 6)}.${i.balls % 6}`;

  function shout(s: string, c = "#ffffff", time = 1.4) {
    big = s;
    bigC = c;
    bigT = time;
  }
  function plan() {
    // Their bowler: more pace, swing and spin as the cup goes on.
    const L = lvl(), kind = Math.random(), T0 = lerp(1.12, 0.74, Math.min(1, L / 7));
    if (kind < 0.18 + L * 0.02) d = delivery(rand(-0.25, 0.4), rand(-2, -1.6), T0 * 0.96, 0, 0, "Yorker");
    else if (kind < 0.36) d = delivery(rand(-0.3, 0.4), rand(-9.2, -7.8), T0 * 0.95, 0, 0, "Short ball");
    else if (kind < 0.52 && L > 1) d = delivery(rand(-0.4, 0.5), rand(-5.5, -4), T0 * 1.32, 0, pick([-1, 1]) * rand(0.5, 1.2), "Spin");
    else if (kind < 0.72 && L > 0) d = delivery(rand(-0.3, 0.45), rand(-5.5, -3), T0, pick([-1, 1]) * rand(0.25, 0.3 + L * 0.06), 0, "Swing");
    else d = delivery(rand(-0.4, 0.5), rand(-6.4, -2.8), T0 * rand(0.96, 1.08), 0, 0, "");
    if (L > 3 && Math.random() < 0.16) d = { ...d, T: d.T * 1.25, name: "Slower ball" };
  }
  function next() {
    ph = "wait";
    tm = 0;
    pressAt = -1;
    call = "";
    trail = [];
    back = ran = 0;
    away = 0;
    curl = 0;
    pace = stopAt = 0;
    res = { type: "none", t: 0, who: null, runs: 0 };
    path = [];
    wk.forEach((w) => w.reset());
    bat1.rest();
    bat2.rest();
    aim = 0;
    [...men, keeper].forEach((m) => {
      m.go = -1;
      m.dive = 0;
      m.tx = m.hx;
      m.tz = m.hz;
      m.k.root.rotation.x = 0;
    });
    if (meBat) plan();
    else {
      mx = clamp(mx, -0.7, 0.9);
      mz = clamp(mz, -9.5, -1.5);
      bot = rand(0.5, 1);
    }
    b.set(0.55, 1.2, -24);
  }
  function startInnings(bat: boolean) {
    meBat = bat;
    people();
    [...men, keeper].forEach((m) => m.k.root.position.set(m.hx, 0, m.hz));
    seen = [];
    next();
    camera(1);
  }
  function reset() {
    over = false;
    first = fresh();
    second = null;
    cast = "";
    bigT = cheerT = 0;
    meBat = h.level % 2 === 1 || h.auto;
    startInnings(meBat);
    ph = "intro";
    introT = 0;
    if (h.phase === "ready") ph = "wait";
  }

  /* what the ball will do once struck, worked out in one go */
  function track(p0: THREE.Vector3, v0: THREE.Vector3) {
    path = [];
    const p = p0.clone(), u = v0.clone(), dt = 1 / 60;
    let bounced = false;
    res = { type: "field", t: 7, who: null, runs: 0 };
    for (let i = 0; i < 420; i++) {
      u.y -= G * dt;
      p.addScaledVector(u, dt);
      if (p.y < 0.105) {
        p.y = 0.105;
        bounced = true;
        if (u.y < -1.6) {
          u.y *= -0.46;
          u.x *= 0.8;
          u.z *= 0.8;
        } else {
          u.y = 0;
          const s = Math.hypot(u.x, u.z), k = Math.max(0, s - 4.4 * dt) / Math.max(s, 0.01);
          u.x *= k;
          u.z *= k;
        }
      }
      path.push({ p: p.clone(), hit: bounced });
      if (Math.hypot(p.x, p.z - CZ) > R) {
        res = { type: bounced ? "four" : "six", t: (i + 1) * dt, who: null, runs: bounced ? 4 : 6 };
        break;
      }
    }
    // First fielder who can get to the ball.
    const quick = (meBat ? 6.3 + lvl() * 0.13 : 6.9);
    let bt = res.type === "field" ? 99 : res.t;
    for (const m of [...men, keeper]) {
      const react = m === keeper ? 0.12 : 0.3;
      for (let i = 0; i < path.length; i += 2) {
        const time = (i + 1) * dt;
        if (time >= bt) break;
        const q = path[i], dist = Math.hypot(q.p.x - m.k.root.position.x, q.p.z - m.k.root.position.z);
        const up = q.hit ? 1.7 : 2.25;
        if (q.p.y > up || dist > 0.7 + quick * Math.max(0, time - react)) continue;
        if (!q.hit && time < 0.25 && m !== keeper) break;
        bt = time;
        res = { type: q.hit ? "field" : "catch", t: time, who: m, runs: 0 };
        break;
      }
    }
    if (res.type === "catch" && Math.random() < 0.1) {
      // Spilled: it drops at their feet.
      res.type = "field";
      said = "Dropped!";
      res.t += 0.5;
    }
    if (res.type === "field") {
      const at = path[Math.min(path.length - 1, Math.floor(res.t / dt))].p;
      if (!res.who) res.who = [...men].sort((a, c) => Math.hypot(a.hx - at.x, a.hz - at.z) - Math.hypot(c.hx - at.x, c.hz - at.z))[0];
      back = res.t + 0.4 + Math.min(Math.hypot(at.x, at.z), Math.hypot(at.x, at.z + 18)) / 21;
      res.runs = clamp(Math.floor((back - 0.1) / 1.72), 0, 3);
    }
    const end = path[Math.min(path.length - 1, Math.floor(res.t / dt))].p;
    const near = [...men, keeper].filter((m) => m !== res.who).sort((a, c) => Math.hypot(a.hx - end.x, a.hz - end.z) - Math.hypot(c.hx - end.x, c.hz - end.z));
    if (res.who) {
      res.who.tx = end.x;
      res.who.tz = end.z;
      res.who.go = res.t;
    }
    near.slice(0, res.who ? 1 : 2).forEach((m) => {
      m.tx = lerp(m.hx, end.x, 0.7);
      m.tz = lerp(m.hz, end.z, 0.7);
      m.go = res.t + 0.5;
    });
  }
  function contact() {
    const off = pressAt + LEAD - d.T;
    const shot = strike(d, off, aim, loft);
    call = shot.call;
    callT = 0.9;
    if (shot.call === "miss") return false;
    v = shot.v;
    flight(d, d.T, b);
    ph = "play";
    tm = 0;
    trail = [];
    track(b, v);
    st.bits.burst(b.x, b.y, b.z, shot.call === "perfect" ? ["#ffd23f", "#ffffff", "#ff8f2a"] : ["#ffffff"], shot.call === "perfect" ? 22 : 8, shot.call === "perfect" ? 7 : 4, 0.13, 0.45);
    st.shake = shot.call === "perfect" ? 0.2 : 0.07;
    if (live()) {
      h.sound.tone(shot.call === "edge" ? 1500 : 980, 0.07, { type: "square", vol: 0.16, to: 420 });
      h.sound.thud(shot.call === "perfect" ? 1.4 : 0.8);
      if (shot.call === "perfect") h.sound.whoosh();
    }
    return true;
  }
  function wicket(how: string) {
    const i = inn();
    i.wkts++;
    i.log.push("W");
    i.balls++;
    if (!meBat || h.auto) crowd.cheer = 1.8;
    shout(how, "#ff5a5a", 1.7);
    umpS = "out";
    umpT = 1.6;
    if (live()) {
      h.sound.boom();
      if (!meBat) {
        h.coin(4);
        h.sound.winner();
      } else h.sound.noise(1, { f: 420, to: 260, type: "bandpass", q: 0.8, vol: 0.26 });
    }
    ph = "dead";
    tm = 0;
  }
  function runs(n: number, extra = "") {
    const i = inn();
    i.runs += n;
    if (extra !== "Wide") i.balls++;
    i.log.push(extra === "Wide" ? "Wd" : n ? String(n) : "·");
    if (n >= 4) {
      crowd.cheer = n === 6 ? 2.6 : 1.7;
      umpS = n === 6 ? "six" : "four";
      umpT = 1.7;
      shout(n === 6 ? "SIX!" : "FOUR!", n === 6 ? "#ffd23f" : "#ffffff", 1.6);
      if (live()) {
        h.sound.noise(1.6, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.32 });
        if (meBat) {
          h.sound.winner();
          h.coin(n === 6 ? 4 : 2);
        }
      }
    } else if (extra) shout(extra, "#ffffff", 1);
    else if (said) shout(said, "#ffd23f", 1.1);
    else if (n) shout(n === 1 ? "1 run" : `${n} runs`, "#ffffff", 1);
    else shout("No run", "#cfd6e4", 0.8);
    if (n && live() && meBat && n < 4) h.sound.coin(n);
    said = "";
    ph = "dead";
    tm = 0;
  }
  function settle() {
    const i = inn();
    if (second) {
      const mineI = meBat ? second : first, theirs = meBat ? first : second;
      if (second.runs > first.runs || second.wkts >= WKTS || second.balls >= BALLS) {
        over = true;
        if (mineI.runs >= theirs.runs) {
          const m = meBat ? (WKTS - second.wkts) * 3 + (BALLS - second.balls) : mineI.runs - theirs.runs;
          crowd.cheer = 4;
          h.coin(12);
          h.win(m >= 10 ? 3 : m >= 5 ? 2 : 1, mineI.runs === theirs.runs ? "Tied! You go through" : meBat ? `Won with ${BALLS - second.balls} balls left` : `Won by ${m} run${m === 1 ? "" : "s"}`);
        } else h.over(meBat ? `Lost by ${theirs.runs - mineI.runs} run${theirs.runs - mineI.runs === 1 ? "" : "s"}` : `${T().name} got there`);
        return;
      }
    } else if (i.wkts >= WKTS || i.balls >= BALLS) {
      second = fresh();
      ph = "break";
      tm = 0;
      return;
    }
    next();
  }

  function bowlInput(dt: number) {
    const i = h.input;
    if (ph === "wait") {
      if (h.auto) {
        if (tm > 0.7) {
          mx = rand(-0.2, 0.2);
          mz = rand(-6.5, -1.6);
          go();
        }
        return;
      }
      const dy = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0);
      // The camera looks the other way from behind the bowler, so screen right is -x.
      mx = clamp(mx - i.axis * dt * 1.4, -0.8, 1);
      mz = clamp(mz - dy * dt * 6, -10, -1.4);
      if (i.down || (!i.touch && (i.x !== lastX || i.y !== lastY))) {
        const p = ground(i.x, i.y);
        if (p && p.z < 2 && p.z > -13) {
          mx = clamp(p.x, -0.8, 1);
          mz = clamp(p.z, -10, -1.4);
        }
      }
      lastX = i.x;
      lastY = i.y;
      if (tm > 0.25 && (i.hit("Space", "Enter") || (i.touch ? i.released : i.pressed))) go();
    } else if (ph === "run") {
      curl = clamp(curl - i.axis * dt * 1.4 - (i.down && i.touch ? ((i.x - i.sx) / h.w) * dt * 5 : 0), -0.6, 0.6);
      if (!stopAt) {
        pace = Math.min(1, 1 - Math.abs(1 - (tm / runT) * 1.18));
        const tap = h.auto ? tm / runT > bot * 0.86 : tm > 0.3 && (i.hit("Space", "Enter") || (i.touch ? i.released : i.pressed));
        if (tap || tm >= runT * 0.985) {
          stopAt = tm;
          pace = clamp(pace, 0.05, 1);
          if (live()) h.sound.click();
        }
      }
      if (tm >= runT) {
        // Good timing means pace and accuracy together.
        const wild = (1 - pace) * 0.5;
        d = delivery(clamp(mx + rand(-1, 1) * wild, -1.5, 1.7), clamp(mz + rand(-1, 1) * wild * 3, -11, -1.3), lerp(1.2, 0.74, pace), curl, 0, pace > 0.93 ? "Perfect release!" : "");
        d.lx += curl * -0.5;
        if (pace > 0.93 && live()) shout("Perfect release!", "#ffd23f", 0.7);
        release();
        botBat();
      }
    }
  }
  let lastX = 0, lastY = 0;
  function go() {
    ph = "run";
    tm = 0;
    stopAt = 0;
    if (live()) h.sound.click();
  }
  function release() {
    ph = "air";
    tm = 0;
    flight(d, 0, b);
    if (live()) h.sound.noise(0.16, { f: 900, to: 2200, type: "bandpass", q: 1.4, vol: 0.12 });
  }
  /** Their batter: good balls and variety make the timing worse. */
  function botBat() {
    const same = seen.slice(-3).filter((z) => Math.abs(z - d.bz) < 0.9).length;
    seen.push(d.bz);
    const hardness = (d.bz > -2.1 ? 1 : d.bz < -3.6 && d.bz > -6.2 ? 0.75 : d.bz < -7.6 ? 0.55 : 0.05) + (1.2 - d.T) * 1.3 + Math.abs(d.curl) * 1.1 + Math.min(0.5, Math.abs(d.lx) * 0.5) - same * 0.35;
    const sigma = lerp(0.062, 0.03, Math.min(1, lvl() / 7)) * (0.55 + Math.max(0, hardness) * 0.85);
    if (Math.abs(d.lx) > 1.02) {
      pressAt = 99;
      return;
    }
    const gauss = (Math.random() + Math.random() + Math.random() - 1.5) * 1.35;
    pressAt = d.T - LEAD + gauss * sigma * 1.25;
    aim = clamp(d.lx * 2.6 + rand(-0.9, 0.9), -2, 2);
    loft = Math.random() < (second && need() / Math.max(1, BALLS - second.balls) > 1.6 ? 0.7 : 0.3);
  }
  function batInput() {
    if (h.auto) {
      if (ph === "air" && pressAt < 0 && tm >= d.T - LEAD - 0.012) {
        aim = clamp(d.lx * 2.6 + rand(-0.8, 0.8), -1.7, 1.7);
        loft = Math.random() < 0.7;
        press(tm + rand(-0.05, 0.05));
      }
      return;
    }
    ctl.read(ph === "air" && pressAt < 0, (ago) => {
      aim = ctl.aim;
      loft = ctl.loft;
      press(tm - ago);
    });
    if (pressAt < 0) aim = ctl.aim;
  }
  let cut = false;
  const ctl = new BatControl(h, st.cam);
  const v3 = new THREE.Vector3();
  function ground(x: number, y: number) {
    v3.set((x / h.w) * 2 - 1, 1 - (y / h.h) * 2, 0.5).unproject(st.cam).sub(st.cam.position);
    if (v3.y >= -0.001) return null;
    return v3.multiplyScalar(-st.cam.position.y / v3.y).add(st.cam.position);
  }
  function press(at: number) {
    pressAt = at;
    bat1.swing(aim);
    if (live()) h.sound.noise(0.14, { f: 700, to: 2400, type: "bandpass", q: 1.2, vol: 0.16 });
  }

  function camera(k: number) {
    const tall = st.cam.aspect < 0.9, c = st.cam;
    let p: V3, l: V3, fov = tall ? 50 : 36;
    if ((ph === "play" || (ph === "dead" && away > 0)) && res.type !== "none") {
      // Television angle: pull up and chase the ball.
      const far = Math.hypot(b.x, b.z);
      const f = clamp(far / 24, 0, 1);
      p = [b.x * 0.42 * f, 3.1 + f * 7.5 + b.y * 0.25, (meBat ? 7.8 : 9) + b.z * 0.36 * f];
      l = [b.x * lerp(0.4, 0.94, f), 1 + b.y * 0.72, lerp(-9, b.z, 0.35 + f * 0.6)];
      fov = tall ? 54 : 40;
    } else if (meBat) {
      p = tall ? [0.25, 3.1, 8.8] : [0.25, 2.45, 6.3];
      l = tall ? [0.05, 0.7, -8] : [0.02, 0.8, -9];
    } else {
      p = tall ? [0.7, 4.4, -27.5] : [0.35, 3.6, -25.2];
      l = tall ? [0, 0.3, -5] : [0, 0.4, -4];
      fov = tall ? 48 : 32;
    }
    if (ph === "intro") {
      const s = Math.min(1, introT / 2.3), e = s * s * (3 - 2 * s);
      p = [lerp(34, p[0], e), lerp(17, p[1], e), lerp(22, p[2], e)];
      l = [0, 1, lerp(-12, l[2], e)];
      k = 1;
    }
    // From the bowler's end, cut like television does instead of flying through the pitch.
    const cutTo = !meBat && res.type !== "none";
    if (cutTo !== cut) k = 1;
    cut = cutTo;
    c.position.lerp(v3.set(...p), k);
    look.lerp(v3.set(...l), k);
    c.fov += (fov - c.fov) * k;
    c.updateProjectionMatrix();
    c.lookAt(look);
  }

  function move(m: Man, dt: number) {
    const r = m.k.root.position, dx = m.tx - r.x, dz = m.tz - r.z, dist = Math.hypot(dx, dz);
    if (m.dive > 0) {
      m.dive -= dt;
      return;
    }
    if (dist > 0.12 && (ph === "play" || ph === "dead")) {
      // Arrive exactly when the ball does.
      const left = m.go > 0 ? m.go - tm : 0, sp = clamp(left > 0.05 ? dist / left : 8, 2.4, 9.5);
      const s = Math.min(dist, sp * dt) / dist;
      r.x += dx * s;
      r.z += dz * s;
      turnTo(m.k, dx, dz, ease(12, dt));
      m.k.run(t * 15 + m.hx, 1);
      m.k.root.position.y = 0;
      if (res.type === "catch" && m === res.who && left < 0.5) for (const i of [0, 1]) reach(m.k, i, (i ? 1 : -1) * 0.1, 0.95, -0.38);
    } else if (dist > 0.12) {
      r.x += dx * ease(2.6, dt);
      r.z += dz * ease(2.6, dt);
      m.k.run(t * 11, 0.7);
    } else {
      turnTo(m.k, b.x - r.x, b.z - r.z, ease(5, dt));
      if (ph === "dead" && crowd.cheer > 0 && !meBat && umpS === "out") party(m.k, t + m.hx);
      else if (ph === "run" || ph === "air") crouch(m.k, t + m.hx, m === keeper ? 1 : 0.7);
      else {
        idle(m.k, t + m.hx);
        m.k.root.position.y = 0;
      }
    }
  }

  return {
    reset,
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      callT = Math.max(0, callT - dt);
      umpT = Math.max(0, umpT - dt);
      if (over) return;
      tm += dt;
      if (ph === "intro") {
        introT += dt;
        if (introT > 2.7 || (introT > 0.4 && (h.input.pressed || h.input.hit("Space")))) {
          ph = "wait";
          tm = 0;
        }
      } else if (ph === "break") {
        if (tm > (h.auto ? 0.4 : 2.6) || (tm > 0.6 && (h.input.pressed || h.input.hit("Space")))) startInnings(!meBat);
      } else {
        if (meBat) batInput();
        else bowlInput(dt);
        if (ph === "wait" && meBat && tm > 0.85) {
          ph = "run";
          tm = 0;
        } else if (ph === "run" && meBat && tm >= runT) {
          release();
          if (live() && d.name) h.stat(d.name);
        }
        if (ph === "air") {
          const was = tm - dt, tb = d.T * clamp((d.bz - RELEASE) / (PLANE - RELEASE), 0.3, 0.985);
          flight(d, tm, b);
          if (was < tb && tm >= tb) {
            st.bits.burst(b.x, 0.05, b.z, ["#d9b77e", "#c9a163"], 7, 2.4, 0.1, 0.4);
            if (live()) h.sound.thud(0.4);
          }
          if (!meBat && pressAt >= 0 && pressAt < 90 && bat1.sw < 0 && tm >= pressAt) bat1.swing(aim);
          let gone = false;
          if (tm >= d.T && pressAt >= 0 && call === "" && tm >= pressAt + LEAD - 0.001) gone = contact();
          else if (tm >= d.T + 0.2 && call === "") call = "miss";
          if (!gone && ph === "air" && b.z > 0 && was < d.T + 0.09 && !wk[0].down && onStumps(d) && (call === "miss" || (pressAt < 0 && tm > d.T + 0.06))) {
            wk[0].smash();
            wicket("BOWLED!");
          }
          if (ph === "air" && b.z > 3.1) {
            if (Math.abs(d.lx) > 1.02 && pressAt < 0 || pressAt > 90) runs(1, "Wide");
            else runs(0, pressAt < 0 ? "" : "Missed it");
            if (live()) h.sound.thud(0.5);
          }
        } else if (ph === "play") {
          const i = Math.floor(tm * 60), at = path[Math.min(i, path.length - 1)];
          if (tm < res.t) b.copy(at.p);
          else if (res.type === "six" || res.type === "four") {
            v.set(at.p.x - path[Math.max(0, path.length - 6)].p.x, at.p.y - path[Math.max(0, path.length - 6)].p.y, at.p.z - path[Math.max(0, path.length - 6)].p.z).multiplyScalar(12);
            away = 1;
            runs(res.runs);
            break_();
          } else if (res.type === "catch") {
            away = 1;
            wicket("CAUGHT!");
          } else if (res.type === "field") {
            // In the hands, then back to the stumps.
            const w = res.who!.k.root.position, k2 = clamp((tm - res.t - 0.35) / Math.max(0.2, back - res.t - 0.35), 0, 1), end = w.z < -9 ? -18 : 0;
            b.set(lerp(w.x, 0.3, k2), 1.1 + Math.sin(k2 * Math.PI) * Math.min(5, Math.hypot(w.x, w.z - end) * 0.09), lerp(w.z, end, k2));
            if (tm > back) {
              away = 0;
              runs(res.runs);
            }
          }
          ran = clamp(tm / 1.72, 0, res.type === "field" ? res.runs : res.type === "catch" ? 0.45 : 0.6);
        } else if (ph === "dead") {
          if ((res.type === "six" || res.type === "four") && away) {
            v.y -= G * dt;
            b.addScaledVector(v, dt);
            if (b.y < 0.1) {
              b.y = 0.1;
              v.y = Math.abs(v.y) * 0.4;
              v.x *= 0.6;
              v.z *= 0.6;
            }
            const rd = Math.hypot(b.x, b.z - CZ);
            if (rd > R + 6.4 && b.y < 1.4 + (rd - R - 6) * 0.6) v.set(0, 0, 0);
          } else if (res.type === "catch" && res.who) b.copy(res.who.k.root.position).setY(1.75);
          if (tm > (umpS === "out" || res.type === "six" ? 1.75 : 1.15)) {
            umpS = "";
            settle();
          }
        }
      }
      const i = meBat ? inn() : second ? first : null;
      h.score(i ? i.runs : 0);
      if (!(ph === "air" && d.name && meBat)) h.stat(second ? (meBat ? `Need ${Math.max(0, need())} off ${BALLS - second.balls}` : `Defending ${first.runs}`) : meBat ? `Batting · ${overs(first)}` : `Bowling · ${overs(first)}`);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30);
      crowd.draw(e);
      camera(ease(ph === "play" ? 5 : ph === "wait" ? 6 : 8, e));
      /* batters */
      const air = ph === "air" || ph === "play";
      const foot = air ? clamp(d.lx, -0.5, 0.85) - 0.62 : -0.62;
      bat1.pose(t, e, ph === "run" || ph === "air" ? 1 : 0);
      const far = Math.floor(ran) % 2, part = ran - Math.floor(ran), a = far ? 1 - part : part;
      const between = ran > 0.02;
      const z1 = lerp(-1.05, -16.6, a), z2 = lerp(-17.2, -1.4, a), way = far ? 1 : -1;
      if (between && ph !== "dead") {
        for (const [q, z, s] of [[bat1, z1, way], [bat2, z2, -way]] as [Batter, number, number][]) {
          q.kid.root.position.set(q === bat1 ? -0.75 : -1.7, 0, z);
          if (tm > LEAD * 1.8 || q === bat2) {
            q.kid.run(t * 15, 1);
            q.kid.root.rotation.y = s < 0 ? 0 : Math.PI;
          }
        }
      } else {
        const r1 = bat1.kid.root;
        r1.position.x += (foot - r1.position.x) * ease(ph === "wait" ? 30 : 11, e);
        r1.position.z = -1.05;
        r1.position.y = 0;
        r1.rotation.y = -Math.PI / 2;
        bat2.kid.root.position.set(-1.75, 0, -17.4);
        bat2.kid.root.rotation.y = Math.PI + 0.3;
        bat2.pose(t + 2, e, 0);
        if (ph === "dead" && meBat && crowd.cheer > 0 && umpS !== "out") {
          bat1.kid.arms[0].rotation.set(0, 0, -2.6);
          bat1.kid.fore[0].rotation.x = 0.2;
        }
      }
      /* bowler */
      const bw = bowler.root;
      if (ph === "run" || ph === "wait" || ph === "intro" || ph === "break") {
        const k = ph === "run" ? clamp(tm / runT, 0, 1) : 0;
        bw.position.set(lerp(1.3, 0.75, k), 0, lerp(-28.5, RELEASE - 0.6, k));
        bw.rotation.set(0, Math.PI, 0);
        if (k) bowlPose(bowler, k, 0);
        else idle(bowler, t);
        if (ph === "run" || !meBat) {
          bowler.root.updateWorldMatrix(true, true);
          b.set(0, -0.36, 0).applyMatrix4(bowler.fore[1].matrixWorld);
        }
      } else {
        const s = ph === "air" ? tm : 1;
        bw.position.z = Math.min(-13.6, RELEASE - 0.6 + s * 2.4);
        if (s < 0.65) bowlPose(bowler, 1, s);
        else if (umpS === "out" && !meBat) party(bowler, t);
        else idle(bowler, t);
      }
      [...men, keeper].forEach((m) => move(m, e));
      if (res.type === "catch" && ph === "dead" && res.who) party(res.who.k, t);
      /* umpire signals */
      ump.root.visible = meBat || cut;
      idle(ump, t);
      if (umpT > 0 && umpS === "six") ump.arms.forEach((q, i) => q.rotation.set(0, 0, (i ? 1 : -1) * 2.95));
      if (umpT > 0 && umpS === "four") ump.arms[1].rotation.set(1.5, Math.sin(t * 10) * 0.7, 0);
      if (umpT > 0 && umpS === "out") ump.arms[1].rotation.set(2.7, 0, 0);
      if (umpT > 0) ump.fore.forEach((f) => (f.rotation.x = 0.05));
      wk.forEach((w) => w.update(e));

      const showBall = !(ph === "wait" && meBat) && ph !== "intro" && ph !== "break";
      ballM.visible = shade.visible = showBall;
      ballM.position.copy(b);
      ballM.scale.setScalar(ph === "play" || ph === "dead" ? 1.25 + clamp(Math.hypot(b.x, b.z) / 34, 0, 1.5) : 1.55);
      ballM.rotation.x -= e * 18;
      shade.position.set(b.x, 0.03, b.z);
      if (ph === "air" || ph === "play") {
        trail.unshift(b.clone());
        if (trail.length > 22) trail.pop();
      } else if (ph === "dead" && away && trail.length) trail.pop();
      trail.forEach((p, i) => trailM.setMatrixAt(i, m4.compose(p, q0, tmp.setScalar(Math.max(0.01, (1 - i / 22) * ballM.scale.x)))));
      trailM.count = trail.length;
      trailM.instanceMatrix.needsUpdate = true;
      (trailM.material as THREE.MeshBasicMaterial).color.set(call === "perfect" && ph !== "air" ? "#ffd23f" : "#ffffff");
      /* bounce marker and shot arrow */
      const hintIn = Math.max(0, 0.45 - lvl() * 0.05);
      mark.visible = (meBat && ph === "air" && tm < d.T * 0.8) || (meBat && ph === "run" && tm > runT * (1 - hintIn)) || (!meBat && (ph === "wait" || ph === "run"));
      mark.position.x = meBat ? d.bx : mx;
      mark.position.z = meBat ? d.bz : mz;
      ringM.scale.setScalar(1 + Math.sin(t * 9) * 0.12);
      arrow.visible = live() && !h.auto && meBat && !h.input.touch && (ph === "run" || ph === "air" || ph === "wait") && pressAt < 0;
      arrow.rotation.y = -aim;
      st.follow(ph === "play" || ph === "dead" ? b.x * 0.8 : 0, 0, ph === "play" || ph === "dead" ? b.z * 0.8 - 3 : -8);
      st.render(dt);

      /* scoreboard */
      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, W = ui.w, H = ui.h, I = inn(), k = Math.min(1, W / 520);
      const bw2 = Math.min(480, W - 20), x0 = (W - bw2) / 2, y0 = 60;
      rr(g, x0, y0, bw2, 50, 14);
      g.fillStyle = "rgba(20,16,40,.82)";
      g.fill();
      const kit = meBat ? mine() : T().kit, nm = meBat ? "YOU" : T().short;
      rr(g, x0 + 6, y0 + 6, 8, 38, 4);
      g.fillStyle = kit[0];
      g.fill();
      label(g, nm, x0 + 24, y0 + 26, 19 * Math.max(0.85, k), "#ffffff", "", "left");
      label(g, `${I.runs}/${I.wkts}`, x0 + 76, y0 + 26, 27 * Math.max(0.85, k), "#ffd23f", "", "left");
      label(g, `${overs(I)} ov`, x0 + 142 * Math.max(0.94, k), y0 + 27, 15, "#cfd6e4", "", "left");
      const dots = I.log.slice(-6);
      for (let i = 0; i < 6; i++) {
        const cx = x0 + bw2 - 22 - (5 - i) * 27 * Math.max(0.86, k), s = dots[i];
        disc(g, cx, y0 + 25, 11.5, !s ? "rgba(255,255,255,.14)" : s === "W" ? "#ff4f5e" : s === "6" ? "#ffb01f" : s === "4" ? "#2f8bff" : "rgba(255,255,255,.3)");
        if (s) label(g, s, cx, y0 + 26, s.length > 1 ? 10 : 14, "#ffffff", "");
      }
      if (second && ph !== "break") {
        const n = Math.max(0, need()), s = meBat ? `Need ${n} from ${BALLS - second.balls}` : `${T().short} need ${n} from ${BALLS - second.balls}`;
        rr(g, W / 2 - 96, y0 + 55, 192, 26, 13);
        g.fillStyle = "rgba(20,16,40,.7)";
        g.fill();
        label(g, s, W / 2, y0 + 69, 15, "#ffffff", "");
      }
      if (ph === "intro" && live()) {
        label(g, `Match ${h.level}`, W / 2, H * 0.4, Math.min(30, W * 0.065), "#ffd23f");
        label(g, `vs ${T().name}`, W / 2, H * 0.4 + 46, Math.min(52, W * 0.105));
        label(g, meBat ? "You bat first" : "You bowl first", W / 2, H * 0.4 + 92, Math.min(24, W * 0.055));
      }
      if (ph === "break") {
        label(g, `Target ${first.runs + 1}`, W / 2, H * 0.42, Math.min(64, W * 0.13), "#ffd23f");
        label(g, meBat ? `Now stop them: ${BALLS} balls` : `Now chase it: ${BALLS} balls`, W / 2, H * 0.42 + 54, Math.min(26, W * 0.055));
      }
      if (bigT > 0 && ph !== "break") {
        const z = big.length < 8 ? 1 : 0.6, pop = 1 + clamp((bigT - 1.15) * 3, 0, 0.5);
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, H * 0.36, Math.min(92, W * 0.19) * z * pop, bigC);
        g.globalAlpha = 1;
      }
      if (callT > 0 && call && call !== "miss" && ph === "play" && meBat) {
        g.globalAlpha = Math.min(1, callT * 3);
        label(g, { perfect: "Perfect!", good: "Good timing", early: "Early", late: "Late", edge: "Edge!" }[call], W / 2, H * 0.24 + 40, Math.min(30, W * 0.07), call === "perfect" ? "#ffd23f" : call === "good" ? "#8dffb0" : "#ffb3a8");
        g.globalAlpha = 1;
      }
      if (!live() || h.auto) return;
      const size = Math.min(22, W * 0.047), touch = h.input.touch;
      if (meBat && I.balls < 3 && lvl() < 2 && (ph === "run" || ph === "air" || ph === "wait")) label(g, touch ? "Swipe the way you want to hit, as the ball arrives" : "Point and click as the ball arrives (or arrows + Space)", W / 2, H * 0.93, size * 0.9);
      if (!meBat && ph === "wait") label(g, touch ? "Drag to pick a spot, let go to bowl" : "Pick a spot, then click to bowl", W / 2, H * 0.93, size);
      if (!meBat && ph === "run") {
        const w = Math.min(320, W * 0.7), x = (W - w) / 2, y = H - 62;
        meter(ui, x, y, w, 26, pace, pace > 0.93 ? "#ffd23f" : pace > 0.7 ? "#2fd36b" : "#2f8bff");
        g.fillStyle = "#ffffff";
        g.fillRect(x + w * 0.93, y - 4, 3, 34);
        label(g, stopAt ? (pace > 0.93 ? "Perfect!" : "Released") : "Tap at the line", W / 2, y - 18, size);
      }
    },
    revive() {
      over = false;
      const s = second!;
      s.balls = Math.max(0, s.balls - 4);
      if (meBat) s.wkts = Math.min(s.wkts, WKTS - 1);
      else {
        s.runs = Math.max(0, Math.min(s.runs, first.runs - 8));
        s.wkts = Math.max(s.wkts, 0);
      }
      s.log = [];
      next();
    },
    poster() {
      meBat = true;
      cast = "";
      people();
      next();
      d = delivery(0.2, -4, 1);
      ph = "play";
      t = 4;
      tm = 0.05;
      res = { type: "six", t: 3, who: null, runs: 6 };
      crowd.cheer = 2;
      bat1.swing(-0.4);
      bat1.sw = LEAD + 0.035;
      bat1.pose(t, 0, 1);
      bat1.sw = LEAD + 0.05;
      ran = 0;
      b.set(1.28, 1.72, -3.2);
      trail = [];
      for (let i = 0; i < 9; i++) trail.push(new THREE.Vector3(1.28 - i * 0.07, 1.72 - i * 0.075, -3.2 + i * 0.14));
      this.draw(0);
      mark.visible = arrow.visible = false;
      keeper.k.root.visible = false;
      bat1.kid.root.position.set(-0.45, 0, -1.05);
      st.bits.update(9);
      for (let i = 0; i < 26; i++) st.bits.one(0.55 + rand(-0.5, 0.5), 1 + rand(-0.4, 0.6), -1.5 + rand(-0.8, 0.4), 0, 0, 0, pick(["#ffd23f", "#ffffff", "#ff8f2a"]), rand(0.04, 0.11), 2, 0);
      st.bits.update(0);
      ballM.scale.setScalar(1.5);
      st.cam.fov = 38;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(2.1, 1.0, -5.6);
      st.cam.lookAt(0.12, 1.12, -1.2);
      st.follow(0, 0, -3);
      st.r.render(S, st.cam);
      keeper.k.root.visible = true;
      ui.clear(0);
    },
    resize(w, hh, dp) {
      st.resize(w, hh, dp);
      ui.resize(w, hh, dp);
      camera(1);
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
  function break_() {
    trail.length = Math.min(trail.length, 14);
  }
}
