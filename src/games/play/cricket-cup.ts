import { Kid, Stage, THREE, bake, box, lite, mat, mesh, soft, tex, type V3 } from "../kit/three";
import { Overlay, meter } from "../kit/hud";
import { label, rr } from "../kit/two";
import { Replay } from "../kit/replay";
import { Buttons, INK, card, fresh, overs, race, scorebar, timing, type Inn } from "./cricket-tv";
import { read, write } from "@/lib/store";
import { Crowd, boards, crouch, floodlight, idle, outfit, party, reach, stand, turnTo } from "../kit/stadium";
import { BatControl, Batter, G, LEAD, PLANE, RELEASE, Stumps, athlete, bowlPose, cricketBall, delivery, flight, helmet, number, onStumps, shotName, strike, type Call, type Delivery } from "../kit/cricket";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 118, root: 38, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, 4, -1, 4, 5, 4, 2, 0, -1, 2, 4, 2, -1, 0, -1] };

const R = 43, CZ = -8.5, RT = 1.72;
/** Match lengths: overs a side and wickets in hand. */
const FORMATS = [{ ov: 2, wk: 3 }, { ov: 5, wk: 5 }, { ov: 10, wk: 9 }];
const STAGE = ["Group match 1", "Group match 2", "Group match 3", "Group match 4", "Group match 5", "Quarter-final", "Semi-final", "The final"];
const NAMES = ["Arlo", "Dev", "Kiran", "Theo", "Zane", "Omar", "Milo", "Ravi", "Jude", "Noel", "Finn", "Sami", "Luca", "Ishan", "Cole", "Tariq", "Remy", "Nico", "Asad", "Beau"];
/** What you can bowl. turn and curl: + goes away from the batter, towards the off side. */
const BALL_TYPES = [
  { name: "Fast", sub: "Straight", slow: 1, curl: 0, turn: 0 },
  { name: "Inswing", sub: "Curls in", slow: 1.06, curl: -0.42, turn: 0 },
  { name: "Outswing", sub: "Curls away", slow: 1.06, curl: 0.42, turn: 0 },
  { name: "Off spin", sub: "Turns in", slow: 1.36, curl: 0, turn: -0.95 },
  { name: "Leg spin", sub: "Turns away", slow: 1.4, curl: 0, turn: 0.95 },
  { name: "Slower", sub: "Fools them", slow: 1.3, curl: 0, turn: 0 },
];
/** Light for each match: day, evening or under the lights. */
const LIGHT = {
  day: { sky: ["#2a6fe0", "#cfeaff"], sun: "#fff3d6", sp: 2.7, hemi: "#e8f1ff", hp: 2.0 },
  dusk: { sky: ["#4b4fb8", "#ffb98a"], sun: "#ffc98f", sp: 2.5, hemi: "#ffdcc8", hp: 1.75 },
  night: { sky: ["#060b26", "#1d2c66"], sun: "#eaf1ff", sp: 2.5, hemi: "#a9bdf5", hp: 1.5 },
} as const;
const WHEN: (keyof typeof LIGHT)[] = ["day", "dusk", "night", "day", "dusk", "night", "dusk", "night"];
const SAY: Record<string, string[]> = {
  six: ["That has gone a very long way!", "Into the crowd. Somebody is taking that home.", "Cleared the rope with plenty to spare.", "What a strike! The bowler just watches it go."],
  four: ["Races away to the rope.", "Nobody is stopping that one.", "Beautifully placed. Four all the way.", "Through the gap and gone."],
  caught: ["Up in the air, and safely taken.", "Straight down the throat.", "What a catch! The fielders go wild."],
  bowled: ["Right through the gate!", "Timber! The stumps are everywhere.", "Beaten, and bowled."],
  dot: ["Good ball. Nothing on offer.", "Dot ball. The pressure builds.", "Straight to the fielder."],
  run: ["Good running between the wickets.", "Pushed into the gap.", "They keep the score moving."],
  lbw: ["Trapped right in front.", "That was going on to hit the stumps.", "Plumb. No arguing with that one."],
  runout: ["Direct hit, and the batter is well short!", "There was never a run there."],
  drop: ["Oh, it has been put down!", "That should have been taken."],
};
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
const FIELDS: { name: string; at: [number, number][] }[] = [
  { name: "Balanced", at: [[24, -5], [21, -23], [8, -31], [-11, -45], [-22, -20], [-26, 1], [15, 19], [-15, 20], [16, -46]] },
  { name: "Attacking", at: [[11, -5], [12, -14], [5, -25], [-9, -24], [-11, -9], [-26, 3], [3.4, 8.5], [5.4, 7.6], [30, -28]] },
  { name: "Defensive", at: [[37, -4], [31, -32], [12, -46], [-13, -46], [-33, -28], [-36, 2], [24, 20], [-24, 19], [15, -22]] },
];

type Ph = "setup" | "intro" | "wait" | "run" | "air" | "play" | "dead" | "appeal" | "replay" | "break";
interface Man { k: Kid; hx: number; hz: number; tx: number; tz: number; go: number; dive: number }

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#2a6fe0", "#cfeaff"], fog: [110, 260], fov: 36, sun: { dir: [-14, 24, 10], area: 30, power: 2.7 }, ambient: { sky: "#e8f1ff", ground: "#86c77a", power: 2.0 } });
  const ui = new Overlay(h), S = st.scene, crowd = new Crowd();

  /* ground */
  const gt = tex(512, 512, (g) => {
    // Mown both ways, like a ground ready for television.
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = ["#62bb50", "#58b048", "#58b048", "#4ca33e"][i * 2 + j];
      g.fillRect(i * 256, j * 256, 256, 256);
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,200,.055)" : "rgba(0,45,0,.075)";
      g.fillRect(Math.random() * 512, Math.random() * 512, 2, 6);
    }
  });
  gt.repeat.set(9, 9);
  const field = new THREE.Mesh(new THREE.CircleGeometry(R + 9, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }));
  field.position.set(0, 0, CZ);
  field.receiveShadow = true;
  S.add(field);
  const flat = (w: number, d: number, x: number, y: number, z: number, c: string) => box(w, 0.012, d, c, [x, y, z]);
  const pt = tex(256, 1024, (g) => {
    g.fillStyle = "#dcbf8a";
    g.fillRect(0, 0, 256, 1024);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = ["rgba(120,90,45,.10)", "rgba(255,240,205,.16)", "rgba(125,150,70,.07)"][i % 3];
      g.fillRect(Math.random() * 256, Math.random() * 1024, 2 + Math.random() * 3, 5 + Math.random() * 16);
    }
    // Worn patches on a good length, then the cracks.
    for (const y of [230, 300, 740, 800]) for (let i = 0; i < 26; i++) {
      g.fillStyle = "rgba(150,112,62,.10)";
      g.beginPath();
      g.ellipse(70 + Math.random() * 120, y + Math.random() * 60 - 30, 10 + Math.random() * 16, 5 + Math.random() * 12, 0, 0, TAU);
      g.fill();
    }
    g.strokeStyle = "rgba(105,76,38,.28)";
    for (let i = 0; i < 26; i++) {
      let x = Math.random() * 256, y = Math.random() * 1024;
      g.lineWidth = 1 + Math.random();
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) g.lineTo((x += Math.random() * 22 - 11), (y += Math.random() * 20));
      g.stroke();
    }
  });
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(3, 22).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.95 }));
  pitch.position.set(0, 0.015, -9);
  pitch.receiveShadow = true;
  S.add(pitch);
  const lines: THREE.BufferGeometry[] = [];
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
    const s = stand(crowd, 2 * rad * Math.tan(Math.PI / N) + 0.3, 9, i + 3, { ad, tier: 6, roof: i % 2 ? "#ffffff" : "#e6ecff", trim: ["#1f7bff", "#ff4f7b", "#ffb01f"][i % 3] });
    s.position.set(Math.sin(a) * rad, 0, CZ + Math.cos(a) * rad);
    s.rotation.y = a + Math.PI;
    S.add(s);
  }
  for (const a of [0.8, 2.35, 3.95, 5.5]) {
    const f = floodlight(34);
    f.position.set(Math.sin(a) * (R + 24), 0, CZ + Math.cos(a) * (R + 24));
    f.rotation.y = a + Math.PI;
    S.add(f);
  }
  /* sight screen and big board straight ahead */
  const screen = mesh(bake([box(11, 5, 0.3, "#1b2140", [0, 2.7, 0]), box(11.4, 0.4, 0.5, "#cfd6e4", [0, 0.2, 0]), box(0.3, 5.2, 0.5, "#cfd6e4", [-5.6, 2.7, 0]), box(0.3, 5.2, 0.5, "#cfd6e4", [5.6, 2.7, 0])]), mat.solid, false);
  screen.position.set(0, 0, CZ - R - 3.4);
  S.add(screen);
  const bcv = document.createElement("canvas");
  bcv.width = 512;
  bcv.height = 256;
  const bt = new THREE.CanvasTexture(bcv);
  bt.colorSpace = THREE.SRGBColorSpace;
  for (const a of [Math.PI - 0.52, Math.PI + 0.52, 0.5, -0.5]) {
    const big2 = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: bt, fog: false }));
    face.position.z = 0.32;
    big2.add(mesh(bake([box(12.8, 6.8, 0.6, "#20263f"), box(0.5, 8, 0.5, "#aab3c8", [-4, -6.5, -0.4]), box(0.5, 8, 0.5, "#aab3c8", [4, -6.5, -0.4])]), mat.solid, false), face);
    big2.position.set(Math.sin(a) * (R + 9.5), 16.2, CZ + Math.cos(a) * (R + 9.5));
    big2.lookAt(0, 5, CZ);
    S.add(big2);
  }
  let boardKey = "";
  function board() {
    const i = inn(), key = `${i.runs}/${i.wkts}/${i.balls}/${bigT > 0 && ph !== "wait" ? big : ""}/${meBat}`;
    if (key === boardKey) return;
    boardKey = key;
    const g = bcv.getContext("2d")!, hot = bigT > 0 && (big === "SIX!" || big === "FOUR!" || umpS === "out");
    g.fillStyle = hot ? "#5b2df0" : "#0c1230";
    g.fillRect(0, 0, 512, 256);
    if (hot) label(g, big, 256, 134, Math.min(150, 800 / big.length), "#ffd23f", "");
    else {
      label(g, meBat ? "YOU" : T().short, 34, 50, 48, "#ffffff", "", "left");
      label(g, `${overs(i)} ov`, 478, 50, 40, "#9fb4ff", "", "right");
      label(g, `${i.runs}/${i.wkts}`, 256, 158, 128, "#ffd23f", "");
    }
    bt.needsUpdate = true;
  }
  /* sky dressing */
  const stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: "#ffffff", size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }));
  stars.geometry.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 360 }, () => {
    const a = rand(0, TAU), e = rand(0.12, 1.3);
    return [Math.sin(a) * Math.cos(e) * 600, Math.sin(e) * 600, Math.cos(a) * Math.cos(e) * 600];
  }).flat(), 3));
  const clouds = new THREE.Group(), cm = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false, transparent: true, opacity: 0.85 }), cg = new THREE.SphereGeometry(1, 12, 8);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rand(-0.2, 0.2), c = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const q = new THREE.Mesh(cg, cm);
      q.position.set((k - 2) * 9, rand(-1, 2), 0);
      q.scale.set(rand(9, 13), rand(3, 5.5) * (1.3 - Math.abs(k - 2) * 0.25), 5);
      c.add(q);
    }
    c.position.set(Math.sin(a) * 330, rand(85, 130), Math.cos(a) * 330);
    c.lookAt(0, c.position.y, 0);
    clouds.add(c);
  }
  S.add(stars, clouds);
  let night = false;
  function weather() {
    const k = WHEN[(h.level - 1) % WHEN.length], L = LIGHT[k];
    st.setSky(L.sky[0], L.sky[1]);
    st.sun.color.set(L.sun);
    st.sun.intensity = L.sp;
    st.hemi.color.set(L.hemi);
    st.hemi.intensity = L.hp;
    night = k === "night";
    stars.visible = night;
    clouds.visible = !night;
    cm.color.set(k === "dusk" ? "#ffd2b8" : "#ffffff");
  }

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
  /* ball tracking for reviews, and the line your own ball will take */
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }), 180);
  beads.frustumCulled = false;
  beads.visible = false;
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1).rotateX(-Math.PI / 2), flatMat("#ffd23f", 0.75));
  lane.visible = false;
  S.add(beads, lane);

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
      const k = lite(() => athlete(new Kid(outfit(f.kit[0], f.kit[1], f.legs, n + (meBat ? h.level : 0)))));
      number(k, 2 + n * 7, f.kit[1]);
      k.root.position.set(x, 0, z);
      crew.add(k.root);
      return { k, hx: x, hz: z, tx: x, tz: z, go: -1, dive: 0 };
    };
    men = FIELDS[meBat ? 0 : layout].at.map(([x, z], i) => man(i, x, z));
    // Standing well back when you bat, so nobody blocks the view.
    keeper = man(4, meBat ? 2.1 : 0.95, meBat ? 11 : 3.5);
    keeper.k.fore.forEach((q) => q.add(mesh(soft(0.26, 0.28, 0.2, 0.09, "#ffb01f", [0, -0.34, 0]))));
    bowler = athlete(new Kid(outfit(f.kit[0], f.kit[1], f.legs, 2 + sh)));
    number(bowler, 99, f.kit[1]);
    bat1 = new Batter(outfit(b.kit[0], b.kit[1], b.legs, 1 + sh), "#ecc98f", b.kit[1]);
    bat2 = new Batter(outfit(b.kit[0], b.kit[1], b.legs, 3 + sh), "#ecc98f", b.kit[1]);
    [bat1, bat2].forEach((q, i) => {
      athlete(q.kid);
      helmet(q.kid, b.legs);
      number(q.kid, i ? 18 : 7, b.kit[1]);
    });
    ump = lite(() => new Kid({ skin: "#e0a578", hair: "#dfe5ef", top: "#ffffff", trim: "#f4e6c0", legs: "#23262e", shoes: "#23262e" }));
    athlete(ump);
    ump.root.position.set(-0.35, 0, -20.8);
    ump.root.rotation.y = Math.PI;
    crew.add(bowler.root, bat1.kid.root, bat2.kid.root, ump.root);
    rep.watch(crew, wk[0].g, wk[1].g, ballM);
  }

  /* match state */
  const rep = new Replay(5), but = new Buttons();
  let fmt = clamp(read("cricket_overs", 0), 0, 2), layout = 0, BALLS = 12, WKTS = 3;
  let meBat = true, first: Inn, second: Inn | null = null, ph: Ph = "wait", tm = 0, t = 0, d: Delivery = delivery(0, -5, 1), pressAt = -1, aim = 0, loft = true, said = "", call: Call | "" = "", callT = 0;
  let path: { p: THREE.Vector3; hit: boolean }[] = [], res: { type: "four" | "six" | "catch" | "field" | "none"; t: number; who: Man | null; runs: number } = { type: "none", t: 0, who: null, runs: 0 };
  /** Runs the batters are going for, when the throw gets back, and whether it will hit. */
  let want = 0, hitS = true, auto1 = 0, catchTap = 0, offs = 0, shotN = "", dist = 0, slowT = 0, line = "", lineT = 0, hadSix = false, swapNext = false, style: "drive" | "cross" | "sweep" | "block" = "drive", kind = 0, kinds: number[] = [], loftOn = true, recHit = -1, cutKind: "" | "hero" | "ump" | "man" | "stumps" = "", nb = false, overEnd = false;
  let lb = { truth: false, given: false, stage: 0, pitched: true };
  let v = new THREE.Vector3(), back = 0, ran = 0, big = "", bigT = 0, bigC = "#ffffff", over = false, umpT = 0, umpS = "";
  const runT = 1.35;
  let mx = 0, mz = -5, pace = 0, stopAt = 0, seen: number[] = [], bot = 0, away = 0, introT = 0;
  const b = new THREE.Vector3(), tmp = new THREE.Vector3(), look = new THREE.Vector3(0, 1, -10), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  const inn = () => second ?? first, live = () => h.phase === "play", lvl = () => h.level - 1;
  const names = (mineI: boolean) => Array.from({ length: 10 }, (_, i) => NAMES[((mineI ? 0 : h.level * 3 + 7) + i) % NAMES.length]);
  const size = () => {
    BALLS = FORMATS[h.auto ? 0 : fmt].ov * 6;
    WKTS = FORMATS[h.auto ? 0 : fmt].wk;
  };
  const say = (k: string, time = 2.6) => {
    line = pick(SAY[k]);
    lineT = time;
  };
  /** A human is in charge of this. */
  const human = () => live() && !h.auto;
  const need = () => (second ? first.runs + 1 - second.runs : 0);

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
    nb = human() && Math.random() < 0.035;
    if (L > 3 && Math.random() < 0.16) d = { ...d, T: d.T * 1.25, name: "Slower ball" };
  }
  function next() {
    ph = "wait";
    tm = 0;
    if (swapNext !== overEnd) {
      // The other batter is on strike now.
      inn().on.reverse();
      [bat1, bat2] = [bat2, bat1];
    }
    swapNext = overEnd = false;
    want = auto1 = catchTap = slowT = 0;
    shotN = "";
    cutKind = "";
    recHit = -1;
    nb = false;
    beads.visible = false;
    lb.stage = 0;
    rep.clear();
    pressAt = -1;
    call = "";
    trail = [];
    back = ran = 0;
    away = 0;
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
      const at = FIELDS[layout].at;
      men.forEach((m, i) => ([m.hx, m.hz] = [m.tx, m.tz] = at[i]));
      bot = rand(0.5, 1);
    }
    b.set(0.55, 1.2, -24);
  }
  function toss(bat: boolean) {
    size();
    write("cricket_overs", fmt);
    first = fresh(names(bat), WKTS);
    startInnings(bat);
    ph = "intro";
    introT = 0;
    h.sound.click();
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
    size();
    swapNext = overEnd = false;
    layout = 0;
    kinds = [];
    weather();
    cast = "";
    bigT = 0;
    meBat = h.level % 2 === 1 || h.auto;
    first = fresh(names(meBat), WKTS);
    second = null;
    startInnings(meBat);
    ph = human() ? "setup" : "intro";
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
    if (res.type === "catch" && (meBat || !human()) && Math.random() < 0.1) {
      // Spilled: it drops at their feet.
      res.type = "field";
      said = "Dropped!";
      res.t += 0.5;
    }
    if (res.type === "field") {
      const at = path[Math.min(path.length - 1, Math.floor(res.t / dt))].p;
      if (!res.who) res.who = [...men].sort((a, c) => Math.hypot(a.hx - at.x, a.hz - at.z) - Math.hypot(c.hx - at.x, c.hz - at.z))[0];
      back = res.t + 0.4 + Math.min(Math.hypot(at.x, at.z), Math.hypot(at.x, at.z + 18)) / 21;
      res.runs = clamp(Math.floor((back - 0.22) / RT), 0, 3);
      want = res.runs;
      hitS = Math.random() < 0.62;
      // Their batters sometimes chance one more.
      if (!meBat && want < 3 && (want + 1) * RT - back < 0.5 && Math.random() < 0.3) want++;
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
    const shot = strike(d, off, aim, loft, meBat ? 1.05 : 1);
    call = shot.call;
    callT = 1.5;
    offs = off;
    if (shot.call === "miss") return false;
    recHit = rep.now;
    v = shot.v;
    flight(d, d.T, b);
    ph = "play";
    tm = 0;
    trail = [];
    track(b, v);
    const sn = shotName(d, aim, loft, shot.call === "perfect");
    shotN = shot.call === "edge" ? "Off the edge" : sn.name;
    dist = Math.round(((v.x * v.x + v.y * v.y + v.z * v.z) * Math.sin(2 * Math.asin(clamp(v.y / v.length(), 0, 1))) * 1.55) / G);
    if (shot.call === "perfect" && live()) slowT = 0.16;
    st.bits.burst(b.x, b.y, b.z, shot.call === "perfect" ? ["#ffd23f", "#ffffff", "#ff8f2a"] : ["#ffffff"], shot.call === "perfect" ? 22 : 8, shot.call === "perfect" ? 7 : 4, 0.13, 0.45);
    st.shake = shot.call === "perfect" ? 0.2 : 0.07;
    if (live()) {
      h.sound.tone(shot.call === "edge" ? 1500 : 980, 0.07, { type: "square", vol: 0.16, to: 420 });
      h.sound.thud(shot.call === "perfect" ? 1.4 : 0.8);
      if (shot.call === "perfect") h.sound.whoosh();
    }
    return true;
  }
  const striker = () => inn().bats[inn().on[0]];
  /** Count the ball, and change ends after six. */
  function count(extra: boolean) {
    const i = inn();
    if (extra) i.extras++;
    else {
      i.balls++;
      if (i.balls % 6 === 0) overEnd = true;
    }
    i.free = nb;
  }
  function wicket(how: string, done = 0) {
    const i = inn();
    if ((i.free || nb) && how !== "RUN OUT!") {
      said = nb ? "No ball! Not out" : "Free hit! Not out";
      return runs(0);
    }
    const s = striker();
    s.b++;
    s.r += done;
    s.out = true;
    i.runs += done + (nb ? 1 : 0);
    i.wkts++;
    i.log.push("W");
    count(nb);
    // The next batter walks in.
    if (i.wkts + 1 < i.bats.length) i.on[0] = i.wkts + 1;
    if (!meBat || h.auto) crowd.cheer = 2.6;
    shout(how, "#ff5a5a", 1.7);
    say(how === "CAUGHT!" ? "caught" : how === "RUN OUT!" ? "runout" : how === "LBW!" ? "lbw" : "bowled");
    umpS = "out";
    umpT = 2.2;
    if (live()) {
      h.sound.boom();
      if (!meBat) {
        h.coin(4);
        h.sound.winner();
      } else h.sound.noise(1, { f: 420, to: 260, type: "bandpass", q: 0.8, vol: 0.26 });
    }
    cutKind = how === "CAUGHT!" ? "man" : how === "BOWLED!" ? "stumps" : "";
    ph = "dead";
    tm = 0;
  }
  function runs(n: number, extra = "") {
    const i = inn(), wide = extra === "Wide", s = striker();
    i.runs += n + (nb ? 1 : 0);
    if (!wide) {
      s.b++;
      s.r += n;
      if (n === 4) s.f++;
      if (n === 6) s.s++;
    }
    if (n && !wide) {
      const q = path[Math.min(path.length - 1, Math.floor(res.t * 60))].p;
      i.shots.push({ a: Math.atan2(q.x, -q.z - 1), d: n >= 4 ? 44 : Math.hypot(q.x, q.z), r: n });
      if (n < 4 && n % 2) swapNext = true;
    }
    const was = nb;
    i.log.push(wide ? "Wd" : was ? "Nb" : n ? String(n) : "·");
    count(wide || was);
    if (n >= 4) {
      crowd.cheer = n === 6 ? 3.4 : 2;
      umpS = n === 6 ? "six" : "four";
      umpT = 3;
      shout(n === 6 ? "SIX!" : "FOUR!", n === 6 ? "#ffd23f" : "#ffffff", 1.6);
      say(n === 6 ? "six" : "four");
      cutKind = Math.random() < 0.5 ? "hero" : "ump";
      if (live()) {
        h.sound.noise(1.6, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.32 });
        if (meBat) {
          h.sound.winner();
          h.coin(n === 6 ? 4 : 2);
        }
      }
    } else if (extra) shout(extra, "#ffffff", 1);
    else if (said) shout(said, "#ffd23f", 1.3);
    else if (n) {
      shout(n === 1 ? "1 run" : `${n} runs`, "#ffffff", 1);
      if (Math.random() < 0.4) say("run", 1.8);
    } else {
      shout("No run", "#cfd6e4", 0.8);
      if (Math.random() < 0.4) say("dot", 1.8);
    }
    if (was) {
      line = "No ball. One extra, and the next ball is a free hit.";
      lineT = 2.6;
    }
    if (n && live() && meBat && n < 4) h.sound.coin(n);
    said = "";
    ph = "dead";
    tm = 0;
  }
  /** The ball has hit the pads and everyone is shouting. */
  function appeal() {
    lb = { truth: Math.abs(d.lx + (d.lx - d.bx) * 0.08) < 0.2 && d.hy < 0.74 && d.bx > -0.26, given: false, stage: 0, pitched: d.bx > -0.26 };
    lb.given = Math.random() < 0.76 ? lb.truth : !lb.truth;
    ph = "appeal";
    tm = 0;
    b.set(d.lx, 0.11, -0.72);
    shout("HOWZAT!", "#ffd23f", 1.2);
    if (live()) {
      h.sound.thud(0.7);
      h.sound.noise(0.9, { f: 600, to: 1300, type: "bandpass", q: 0.8, vol: 0.3 });
    }
  }
  function verdict() {
    beads.visible = false;
    if (lb.given) wicket("LBW!");
    else {
      said = "Not out";
      runs(0);
    }
  }
  const canReview = () => human() && inn().free === false && !nb && inn().reviews > 0 && (meBat ? lb.given : !lb.given);
  function appealStep() {
    const i = h.input, hit = i.pressed ? but.at(i.x, i.y) : "";
    if (lb.stage === 0) {
      if (tm < 1.4) return;
      shout(lb.given ? "OUT!" : "NOT OUT", lb.given ? "#ff5a5a" : "#8dffb0", 1.1);
      umpS = lb.given ? "out" : "";
      umpT = 2;
      lb.stage = 1;
      tm = 0;
    } else if (lb.stage === 1) {
      if (!canReview()) {
        if (tm > 1) verdict();
      } else if (hit === "review" || i.hit("KeyR")) {
        lb.stage = 2;
        tm = 0;
        h.sound.click();
      } else if (tm > 5 || hit === "accept" || i.hit("Space", "Enter")) verdict();
    } else if (tm > 5.6) {
      const changed = lb.truth !== lb.given;
      if (!changed) inn().reviews--;
      lb.given = lb.truth;
      shout(changed ? "Decision changed!" : "Decision stands", "#ffd23f", 1.4);
      verdict();
    }
  }
  /** Finish the rest of the over quickly when you are bowling a long match. */
  function skipOver() {
    const i = inn();
    do {
      const q = Math.random(), k = lvl() * 0.012;
      if (q < 0.085 - k * 0.4) {
        striker().out = true;
        striker().b++;
        i.wkts++;
        i.log.push("W");
        if (i.wkts + 1 < i.bats.length) i.on[0] = i.wkts + 1;
      } else {
        const n = q < 0.38 - k ? 0 : q < 0.69 ? 1 : q < 0.79 ? 2 : q < 0.93 - k ? 4 : 6, s = striker();
        s.r += n;
        s.b++;
        if (n === 4) s.f++;
        if (n === 6) s.s++;
        i.runs += n;
        i.log.push(n ? String(n) : "·");
        if (n === 1) i.on.reverse();
      }
      i.balls++;
      i.free = false;
    } while (i.balls % 6 && i.wkts < WKTS && !(second && second.runs > first.runs));
    i.on.reverse();
    shout(`${i.runs}/${i.wkts}`, "#ffd23f", 1.2);
    settle();
  }
  function settle() {
    const i = inn();
    if (second) {
      const mineI = meBat ? second : first, theirs = meBat ? first : second;
      if (second.runs > first.runs || second.wkts >= WKTS || second.balls >= BALLS) {
        over = true;
        if (mineI.runs >= theirs.runs) {
          const m = meBat ? ((WKTS - second.wkts) * 9) / WKTS + ((BALLS - second.balls) * 12) / BALLS : ((mineI.runs - theirs.runs) * 12) / BALLS, by = mineI.runs - theirs.runs;
          crowd.cheer = 4;
          h.coin(12);
          h.win(m >= 10 ? 3 : m >= 5 ? 2 : 1, h.level === TEAMS.length ? "You won the cup!" : mineI.runs === theirs.runs ? "Tied! You go through" : meBat ? `Won with ${BALLS - second.balls} balls left` : `Won by ${by} run${by === 1 ? "" : "s"}`);
        } else h.over(meBat ? `Lost by ${theirs.runs - mineI.runs} run${theirs.runs - mineI.runs === 1 ? "" : "s"}` : `${T().name} got there`);
        return;
      }
    } else if (i.wkts >= WKTS || i.balls >= BALLS) {
      swapNext = overEnd = false;
      second = fresh(names(!meBat), WKTS);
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
        kind = Math.floor(Math.random() * 6);
        if (tm > 0.7) {
          mx = rand(-0.2, 0.2);
          mz = rand(-6.5, -1.6);
          go();
        }
        return;
      }
      const on = but.at(i.x, i.y), tap = i.pressed ? on : "";
      BALL_TYPES.forEach((_, n) => {
        if (tap === `k${n}` || i.hit(`Digit${n + 1}`)) {
          kind = n;
          h.sound.click();
        }
      });
      if (tap === "field" || i.hit("KeyV")) {
        layout = (layout + 1) % 3;
        men.forEach((m, n) => ([m.hx, m.hz] = [m.tx, m.tz] = FIELDS[layout].at[n]));
        h.sound.click();
      }
      if (tap === "skip" || i.hit("KeyN")) return skipOver();
      // A press that began on a button never aims or bowls.
      if (on || but.at(i.sx, i.sy) && (i.down || i.released)) {
        lastX = i.x;
        lastY = i.y;
        if (!i.hit("Space", "Enter")) return;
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
      if (!stopAt) {
        pace = Math.min(1, 1 - Math.abs(1 - (tm / runT) * 1.18));
        const tap = h.auto ? tm / runT > bot * 0.86 : tm > 0.3 && (i.hit("Space", "Enter") || (i.touch ? i.released : i.pressed));
        if (tap || tm >= runT - dt * 1.5) {
          stopAt = tm;
          // Never letting go means stepping over the line.
          if (!tap && human()) nb = true;
          pace = clamp(pace, 0.05, 1);
          if (live()) h.sound.click();
        }
      }
      if (tm >= runT) {
        // Good timing means pace and accuracy together.
        const wild = (1 - pace) * 0.5;
        const B = BALL_TYPES[kind], bite = lerp(0.5, 1, pace);
        kinds.push(kind);
        d = delivery(clamp(mx + rand(-1, 1) * wild, -1.5, 1.7), clamp(mz + rand(-1, 1) * wild * 3, -11, -1.3), lerp(1.2, 0.74, pace) * B.slow, B.curl * bite, B.turn * bite, B.name);
        d.lx += d.curl * 0.35;
        if (nb) shout("No ball!", "#ff9f3f", 0.9);
        if (pace > 0.93 && live() && !nb) shout("Perfect release!", "#ffd23f", 0.7);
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
    // Spin and slower balls only surprise people who were expecting pace.
    const last = kinds.slice(-4, -1), fool = (kind === last[last.length - 1] ? -0.15 : 0.12) + (kind === 5 ? (last.includes(5) ? -0.2 : 0.5) : kind > 2 ? 0.3 : 0);
    const same = seen.slice(-3).filter((z) => Math.abs(z - d.bz) < 0.9).length;
    seen.push(d.bz);
    const hardness = (d.bz > -2.1 ? 1 : d.bz < -3.6 && d.bz > -6.2 ? 0.75 : d.bz < -7.6 ? 0.55 : 0.05) + (1.2 - d.T) * 1.3 + Math.abs(d.curl) * 1.1 + Math.min(0.5, Math.abs(d.lx) * 0.5) - same * 0.35 + fool;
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
    const i = h.input, on = but.at(i.x, i.y);
    if ((i.pressed && on === "loft") || i.hit("KeyG")) {
      loftOn = !loftOn;
      h.sound.click();
    }
    // Presses that began on a button are not swings.
    const busy = !!on && (i.pressed || i.down) || ((i.down || i.released) && !!but.at(i.sx, i.sy));
    ctl.read(ph === "air" && pressAt < 0 && !busy, (ago) => {
      aim = ctl.aim;
      loft = ctl.loft && loftOn;
      press(tm - ago);
    });
    if (pressAt < 0) aim = ctl.aim;
  }
  let cut = false, wasTv = "";
  const ctl = new BatControl(h, st.cam);
  const v3 = new THREE.Vector3();
  function ground(x: number, y: number) {
    v3.set((x / h.w) * 2 - 1, 1 - (y / h.h) * 2, 0.5).unproject(st.cam).sub(st.cam.position);
    if (v3.y >= -0.001) return null;
    return v3.multiplyScalar(-st.cam.position.y / v3.y).add(st.cam.position);
  }
  function press(at: number) {
    pressAt = at;
    style = shotName(d, aim, loft, false).style;
    bat1.swing(aim, style);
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
      p = tall ? [0.5, 3.5, 8.6] : [0.62, 2.75, 6.2];
      l = tall ? [0.12, 0.6, -8] : [0.16, 0.7, -9];
    } else {
      p = tall ? [0.5, 4.5, -25.5] : [0.35, 3.6, -25.2];
      l = tall ? [0.1, -0.6, -5] : [0, 0.1, -4];
      fov = tall ? 42 : 32;
    }
    /* television cuts */
    let tv = "";
    const tv1 = (name: string, a: V3, c2: V3, f: number) => {
      tv = name;
      p = a;
      l = c2;
      fov = tall ? f * 1.35 : f;
    };
    if (ph === "setup") {
      const a = t * 0.07 + 0.6;
      tv1("setup", [Math.sin(a) * 30, 13, CZ + Math.cos(a) * 30], [0, 3.5, CZ], 44);
    } else if (ph === "replay") {
      if (umpS === "out") tv1("rep", [0.8, 0.7, 4.4], [0, 0.95, -3], 38);
      else tv1("rep", [5.4, 1.35, -3.6], [b.x * 0.35 - 0.1, clamp(b.y, 0.9, 1.8), -1.3 + (b.z + 1.3) * 0.3], 34);
    } else if (ph === "appeal") {
      if (lb.stage < 2) tv1(tm < 0.55 && !lb.stage ? "pad" : "ump", ...(tm < 0.55 && !lb.stage ? [[2.6, 1.3, -4.8], [0, tall ? 0.8 : 1, -0.7]] as [V3, V3] : [[0.5, 1.75, -16.6], [-0.3, 1.3, -20.8]] as [V3, V3]), 36);
      else tv1("track", [1.3, 3.1, -13.5 + Math.min(1, tm / 4) * 4.5], [0, 0.45, -0.6], 34);
    } else if (ph === "dead" && cutKind === "stumps") tv1("st", [1.7, 0.8, 3.9], [0, 0.95, -2], 42);
    else if (ph === "dead" && cutKind === "man" && res.who) {
      const w = res.who.k.root.position, r = Math.hypot(w.x, w.z + 8) || 1;
      tv1("man", [w.x - (w.x / r) * 8, 1.7, w.z - ((w.z + 8) / r) * 8], [w.x, tall ? 1.5 : 1.85, w.z], 34);
    } else if (ph === "dead" && tm > 1.5 && (cutKind === "hero" || cutKind === "ump")) {
      if (cutKind === "hero") tv1("hero", [3.3, 1.15, -4.3], [-0.5, tall ? 1.5 : 1.75, -1.05], 36);
      else tv1("ump", [0.5, 1.6, -15.6], [-0.3, tall ? 1.5 : 1.85, -20.8], 36);
    }
    if (tv !== wasTv) k = 1;
    wasTv = tv;
    if (ph === "intro") {
      const s = Math.min(1, introT / 2.3), e = s * s * (3 - 2 * s);
      p = [lerp(34, p[0], e), lerp(17, p[1], e), lerp(22, p[2], e)];
      l = [0, 1, lerp(-12, l[2], e)];
      k = 1;
    }
    // From the bowler's end, cut like television does instead of flying through the pitch.
    const cutTo = !meBat && res.type !== "none" && (ph === "play" || (ph === "dead" && away > 0));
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

  const game: Game = {
    reset,
    update(dt) {
      slowT = Math.max(0, slowT - dt);
      if (slowT > 0) dt *= 0.3;
      t += dt;
      lineT = Math.max(0, lineT - dt);
      bigT = Math.max(0, bigT - dt);
      callT = Math.max(0, callT - dt);
      umpT = Math.max(0, umpT - dt);
      if (over) return;
      tm += dt;
      const hit = h.input.pressed ? but.at(h.input.x, h.input.y) : "";
      if (ph === "setup") {
        for (let i = 0; i < 3; i++) if (hit === `f${i}` || h.input.hit(`Digit${i + 1}`)) {
          fmt = i;
          h.sound.click();
        }
        if (h.input.hit("ArrowRight", "KeyD")) fmt = (fmt + 1) % 3;
        if (h.input.hit("ArrowLeft", "KeyA")) fmt = (fmt + 2) % 3;
        if (tm > 0.3 && (hit === "bat" || h.input.hit("Space", "Enter"))) toss(true);
        else if (tm > 0.3 && (hit === "bowl" || h.input.hit("KeyB"))) toss(false);
      } else if (ph === "appeal") appealStep();
      else if (ph === "replay") {
        if (rep.at < 0 || (tm > 0.3 && (h.input.pressed || h.input.hit("Space", "Enter")))) {
          rep.stop();
          umpS = "";
          settle();
        }
      } else if (ph === "intro") {
        introT += dt;
        if (introT > 2.7 || (introT > 0.4 && (h.input.pressed || h.input.hit("Space")))) {
          ph = "wait";
          tm = 0;
        }
      } else if (ph === "break") {
        if (tm > (h.auto ? 0.4 : 14) || (tm > 0.9 && (h.input.pressed || h.input.hit("Space")))) startInnings(!meBat);
      } else {
        if (meBat) batInput();
        else bowlInput(dt);
        if (ph === "wait" && meBat && tm > 0.85) {
          ph = "run";
          tm = 0;
        } else if (ph === "run" && meBat && tm >= runT) {
          release();
          if (live() && d.name) h.stat(d.name);
          if (nb) shout("No ball!", "#ff9f3f", 0.9);
        }
        if (ph === "air") {
          const was = tm - dt, tb = d.T * clamp((d.bz - RELEASE) / (PLANE - RELEASE), 0.3, 0.985);
          flight(d, tm, b);
          if (was < tb && tm >= tb) {
            st.bits.burst(b.x, 0.05, b.z, ["#d9b77e", "#c9a163"], 7, 2.4, 0.1, 0.4);
            if (live()) h.sound.thud(0.4);
          }
          if (!meBat && pressAt >= 0 && pressAt < 90 && bat1.sw < 0 && tm >= pressAt) bat1.swing(aim, (style = shotName(d, aim, loft, false).style));
          let gone = false;
          if (tm >= d.T && pressAt >= 0 && call === "" && tm >= pressAt + LEAD - 0.001) gone = contact();
          else if (tm >= d.T + 0.2 && call === "") call = "miss";
          if (!gone && ph === "air" && b.z > 0 && was < d.T + 0.09 && !wk[0].down && onStumps(d) && (call === "miss" || (pressAt < 0 && tm > d.T + 0.06))) {
            if (call === "miss" && d.hy < 0.72 && Math.random() < 0.4) appeal();
            else {
              wk[0].smash();
              recHit = rep.now;
              if (live()) slowT = 0.5;
              wicket("BOWLED!");
            }
          } else if (!gone && ph === "air" && call === "miss" && !lb.stage && b.z > -0.75 && was < d.T + 0.03 && !onStumps(d) && Math.abs(d.lx) < 0.32 && d.hy < 0.74 && Math.random() < 0.3) appeal();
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
            // Bowling: a well-timed tap is a safe pair of hands.
            const safe = meBat || !human() || (catchTap ? Math.abs(catchTap - res.t) < 0.2 : Math.random() < 0.5);
            if (safe) {
              away = 1;
              if (!meBat && human() && catchTap) h.toast("Great catch!", true);
              wicket("CAUGHT!");
            } else {
              said = "Dropped!";
              say("drop");
              res.type = "field";
              back = res.t + 1.5;
              res.runs = want = clamp(Math.floor((back - 0.1) / RT), 0, 3);
              hitS = false;
            }
          } else if (res.type === "field") {
            // In the hands, then back to the stumps.
            const w = res.who!.k.root.position, k2 = clamp((tm - res.t - 0.35) / Math.max(0.2, back - res.t - 0.35), 0, 1), end = w.z < -9 ? -18 : 0;
            b.set(lerp(w.x, 0.3, k2), 1.1 + Math.sin(k2 * Math.PI) * Math.min(5, Math.hypot(w.x, w.z - end) * 0.09), lerp(w.z, end, k2));
            const done = tm >= want * RT;
            if (tm > back && !auto1 && !done) {
              // The throw is in and somebody is still running.
              auto1 = 1;
              if (hitS) {
                wk[end ? 1 : 0].smash(end ? -1 : 1);
                away = 0;
                res.runs = want - 1;
                if ((want - 1) % 2) swapNext = true;
                wicket("RUN OUT!", want - 1);
              } else {
                said = "Missed the stumps!";
                if (live()) h.sound.thud(0.6);
              }
            } else if (tm > back && done) {
              away = 0;
              res.runs = want;
              runs(want);
            }
          }
          ran = clamp(tm / 1.72, 0, res.type === "field" ? want : res.type === "catch" ? 0.45 : 0.6);
          if (ph === "play" && human()) {
            // Call one more, as long as they have not settled in.
            if (meBat && res.type === "field" && want < 3 && tm > 0.35 && tm < back - 0.25 && (hit === "run" || h.input.hit("Space", "KeyR"))) {
              want++;
              h.sound.pop(4);
            }
            if (!meBat && res.type === "catch" && !catchTap && tm > 0.4 && (h.input.pressed || h.input.hit("Space", "Enter"))) {
              catchTap = tm;
              h.sound.click();
            }
          }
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
          const show = cutKind === "hero" || cutKind === "ump", len = h.auto ? 1.5 : cutKind === "man" ? 2.5 : show ? 3.1 : umpS === "out" ? 1.9 : 1.1;
          const skip = human() && tm > 0.55 && (h.input.pressed || h.input.hit("Space", "Enter"));
          if (tm > len || skip) {
            const tell = human() && !skip && recHit >= 0 && ((umpS === "out" && cutKind === "stumps") || (umpS === "six" && (!hadSix || Math.random() < 0.3)));
            if (tell && rep.play(recHit - 0.75, recHit + (umpS === "out" ? 0.6 : 0.3), 0.33)) {
              if (umpS === "six") hadSix = true;
              ph = "replay";
              tm = 0;
            } else {
              umpS = "";
              settle();
            }
          }
        }
      }
      const i = meBat ? inn() : second ? first : null;
      h.score(i ? i.runs : 0);
      if (ph === "setup") h.stat(STAGE[(h.level - 1) % 8]);
      else if (!(ph === "air" && d.name && meBat)) h.stat(second ? (meBat ? `Need ${Math.max(0, need())} off ${BALLS - second.balls}` : `Defending ${first.runs}`) : meBat ? `Batting · ${overs(first)}` : `Bowling · ${overs(first)}`);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30) * (slowT > 0 ? 0.3 : 1);
      if (dt > 0 && live() && !h.auto) h.sound.crowd(clamp(crowd.cheer / 2, 0, 1) + (ph === "air" ? 0.12 : 0), 0.045);
      board();
      const replay = ph === "replay";
      if (replay) {
        rep.step(dt);
        b.copy(ballM.position);
      }
      crowd.draw(e);
      camera(ease(ph === "play" ? 5 : ph === "wait" ? 6 : 8, e));
      if (!replay) {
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
        // Forward to a full ball, back to a short one.
        const step = !air ? 0 : d.bz > -3.6 ? -0.24 : d.bz < -6.6 ? 0.2 : -0.08;
        r1.position.z += (-1.05 + step - r1.position.z) * ease(9, e);
        r1.position.y = 0;
        r1.rotation.y = -Math.PI / 2;
        bat2.kid.root.position.set(meBat ? -1.75 : -2.3, 0, meBat ? -17.4 : -16.2);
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
      if (ph === "appeal" && lb.stage < 2) [bowler, keeper.k, men[0].k].forEach((q) => q.arms.forEach((a, n) => a.rotation.set(0, 0, (n ? 1 : -1) * 2.75)));
      /* umpire signals */
      ump.root.visible = meBat || cut || ph === "appeal" || cutKind === "ump";
      idle(ump, t);
      if (umpT > 0 && umpS === "six") ump.arms.forEach((q, i) => q.rotation.set(0, 0, (i ? 1 : -1) * 2.95));
      if (umpT > 0 && umpS === "four") ump.arms[1].rotation.set(1.5, Math.sin(t * 10) * 0.7, 0);
      if (umpT > 0 && umpS === "out") ump.arms[1].rotation.set(2.7, 0, 0);
      if (umpT > 0) ump.fore.forEach((f) => (f.rotation.x = 0.05));
      wk.forEach((w) => w.update(e));
      }

      const showBall = !(ph === "wait" && meBat) && ph !== "intro" && ph !== "break" && ph !== "setup" && !(ph === "appeal" && lb.stage > 1);
      ballM.visible = shade.visible = showBall;
      if (!replay) ballM.position.copy(b);
      if (!replay) ballM.scale.setScalar(ph === "appeal" ? 1 : ph === "play" || ph === "dead" ? 1.25 + (cutKind === "man" && ph === "dead" ? 0 : clamp(Math.hypot(b.x, b.z) / 34, 0, 1.5)) : 1.55);
      ballM.rotation.x -= e * 18;
      shade.position.set(b.x, 0.03, b.z);
      if (!replay && !h.auto && (ph === "run" || ph === "air" || ph === "play" || ph === "dead")) rep.record(dt * (slowT > 0 ? 0.3 : 1));
      if (ph === "air" || ph === "play") {
        trail.unshift(b.clone());
        if (trail.length > 22) trail.pop();
      } else if (ph === "dead" && away && trail.length) trail.pop();
      if (replay || ph === "appeal" || (ph === "dead" && (cutKind === "man" || cutKind === "stumps"))) trail = [];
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
      // Where your ball is heading after it lands.
      const B = BALL_TYPES[kind];
      lane.visible = !meBat && human() && (ph === "wait" || ph === "run");
      if (lane.visible) {
        const q = delivery(mx, mz, 1, B.curl, B.turn), x2 = q.lx + B.curl * 0.35, dz = PLANE + 0.9 - mz;
        lane.position.set((mx + x2) / 2, 0.045, mz + dz / 2);
        lane.scale.set(1, 1, Math.hypot(dz, x2 - mx));
        lane.rotation.y = Math.atan2(x2 - mx, dz);
      }
      beads.visible = ph === "appeal" && lb.stage > 1;
      if (beads.visible) {
        const q = new THREE.Color(), K = 170, upto = clamp(tm / 2.6, 0, 1) * K;
        let n = 0;
        for (let i = 0; i < upto; i++) {
          // Real flight up to the pads, then where it was going.
          const u = (i / K) * (d.T + 0.09);
          flight(d, u, v3);
          const s = clamp((v3.z + 0.8) / 0.9, 0, 1);
          if (v3.z > 0.15) break;
          if (s > 0) v3.x += (d.lx - d.bx) * 0.08 * s;
          beads.setMatrixAt(n, m4.compose(v3, q0, tmp.setScalar(1)));
          beads.setColorAt(n++, q.set(v3.z > -0.8 ? (lb.truth ? "#ff3b46" : "#ffd23f") : "#2f8bff"));
        }
        beads.count = n;
        beads.instanceMatrix.needsUpdate = true;
        if (beads.instanceColor) beads.instanceColor.needsUpdate = true;
      }
      arrow.visible = live() && !h.auto && meBat && !h.input.touch && (ph === "run" || ph === "air" || ph === "wait") && pressAt < 0;
      arrow.rotation.y = -aim;
      if (night && crowd.cheer > 0.4 && ph === "dead" && umpS === "six" && Math.random() < e * 5) {
        const a = Math.PI + rand(-0.7, 0.7);
        st.bits.burst(Math.sin(a) * 62, rand(26, 36), CZ + Math.cos(a) * 62, [pick(["#ffd23f", "#ff4f7b", "#7cd0ff", "#b58bff"]), "#ffffff"], 34, 15, 0.8, 1.5, 7);
        if (live()) h.sound.noise(0.5, { f: 1400, to: 140, vol: 0.16 });
      }
      st.follow(ph === "play" || ph === "dead" ? b.x * 0.8 : 0, 0, ph === "play" || ph === "dead" ? b.z * 0.8 - 3 : -8);
      st.render(dt);

      /* scoreboard */
      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      but.clear();
      const g = ui.g, W = ui.w, H = ui.h, I = inn(), mid = W / 2, touch = h.input.touch, slim = W < 560;
      if (ph === "setup") {
        const pw = Math.min(540, W - 24), ph2 = 306, x = (W - pw) / 2, y = Math.max(50, (H - ph2) / 2), bw = (pw - 52) / 3;
        rr(g, x, y, pw, ph2, 22);
        g.fillStyle = "rgba(18,14,38,.88)";
        g.fill();
        label(g, `${STAGE[(h.level - 1) % 8]}${WHEN[(h.level - 1) % 8] === "night" ? " under the lights" : ""}`, mid, y + 32, 18, "#ffd23f", "");
        label(g, `vs ${T().name}`, mid, y + 68, Math.min(36, W * 0.085), "#ffffff", "");
        label(g, "How long a match?", mid, y + 110, 16, "#d9d4f2", "");
        FORMATS.forEach((f, n) => but.add(ui, `f${n}`, `${f.ov} overs`, x + 16 + n * (bw + 10), y + 128, bw, 54, n === fmt ? "#5b3df5" : "", `${f.wk} wickets`));
        label(g, "You won the toss", mid, y + 208, 16, "#d9d4f2", "");
        const w2 = (pw - 42) / 2;
        but.add(ui, "bat", "Bat first", x + 16, y + 226, w2, 58, "#ff5a36", touch ? "" : "Space");
        but.add(ui, "bowl", "Bowl first", x + 26 + w2, y + 226, w2, 58, "#12a06f", touch ? "" : "B");
        return;
      }
      if (ph === "break") {
        card(ui, first, `${meBat ? "Your" : T().name + ":"} innings`, `${meBat ? T().short + " need" : "You need"} ${first.runs + 1} to win`, touch ? "Tap to carry on" : "Click to carry on");
        return;
      }
      const left = second ? BALLS - second.balls : 0;
      const kit = meBat ? mine() : T().kit;
      scorebar(ui, I, { short: meBat ? "YOU" : T().short, kit: kit[0] }, second ? `Need ${Math.max(0, need())} off ${left}` : I.balls ? `Run rate ${((I.runs / I.balls) * 6).toFixed(1)}` : `${BALLS / 6} overs`);
      if (I.free && (ph === "wait" || ph === "run" || ph === "air")) {
        rr(g, mid - 56, 134, 112, 28, 14);
        g.fillStyle = "#ff9f1c";
        g.fill();
        label(g, "Free hit", mid, 149, 17, "#23180a", "");
      }
      if (ph === "intro" && live()) {
        label(g, STAGE[(h.level - 1) % 8], mid, H * 0.42, Math.min(28, W * 0.062), "#ffd23f");
        label(g, meBat ? "You bat first" : "You bowl first", mid, H * 0.42 + 46, Math.min(50, W * 0.1));
      }
      if (ph === "replay") {
        if (Math.sin(t * 7) > -0.5) {
          rr(g, 16, 138, 92, 30, 8);
          g.fillStyle = "#ff3b46";
          g.fill();
          label(g, "REPLAY", 62, 154, 18, "#ffffff", "");
        }
        g.fillStyle = "rgba(0,0,0,.75)";
        g.fillRect(0, H - 34, W, 34);
        label(g, umpS === "six" ? `${shotN}, ${dist} m` : touch ? "Tap to skip" : "Click to skip", mid, H - 16, 16, "#ffffff", "");
        return;
      }
      if (bigT > 0) {
        const z = big.length < 8 ? 1 : 0.6, pop = 1 + clamp((bigT - 1.25) * 3, 0, 0.35);
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, mid, H * (ph === "appeal" || cutKind === "man" ? 0.66 : 0.37), Math.min(92, W * 0.17) * z * pop, bigC);
        g.globalAlpha = 1;
      }
      /* review panel */
      if (ph === "appeal" && lb.stage === 1 && canReview()) {
        const w = Math.min(190, W / 2 - 18), y = H - 92;
        but.add(ui, "review", "Review it", mid - w - 6, y, w, 54, "#5b3df5", touch ? "1 left" : "R");
        but.add(ui, "accept", "Accept", mid + 6, y, w, 54, "", touch ? "" : "Space");
        meter(ui, mid - w - 6, y - 16, w * 2 + 12, 9, 1 - tm / 5, "#ffd23f");
      }
      if (ph === "appeal" && lb.stage === 2) {
        const rows: [string, string, boolean, number][] = [["Pitching", lb.pitched ? "In line" : "Outside leg", lb.pitched, 1.5], ["Impact", "In line", true, 2.5], ["Wickets", Math.abs(d.lx) < 0.2 && d.hy < 0.74 ? "Hitting" : "Missing", Math.abs(d.lx) < 0.2 && d.hy < 0.74, 3.5]];
        const w = Math.min(230, W - 30), x = slim ? mid - w / 2 : W - w - 18, y = slim ? H - 196 : H * 0.42;
        rr(g, x, y, w, 128, 16);
        g.fillStyle = INK;
        g.fill();
        rows.forEach(([a, c, ok, at], n) => {
          label(g, a, x + 16, y + 26 + n * 38, 17, "#ffffff", "", "left");
          if (tm > at) {
            rr(g, x + w - 122, y + 11 + n * 38, 110, 29, 9);
            g.fillStyle = ok ? "#ff3b46" : "#1fa862";
            g.fill();
            label(g, c, x + w - 67, y + 26 + n * 38, 15, "#ffffff", "");
          }
        });
      }
      /* how the shot went */
      if (callT > 0 && call && call !== "miss" && ph === "play" && meBat) {
        g.globalAlpha = Math.min(1, callT * 3);
        const y = Math.max(158, H * 0.27);
        label(g, shotN, mid, y, Math.min(32, W * 0.07), call === "perfect" ? "#ffd23f" : "#ffffff");
        timing(ui, offs, y + 30);
        g.globalAlpha = 1;
      }
      if (ph === "dead" && umpS === "six" && tm > 0.35 && tm < 1.5) label(g, `${dist} m`, mid, H * 0.37 + Math.min(70, W * 0.14), Math.min(38, W * 0.09), "#ffffff");
      if (lineT > 0 && (ph === "dead" || ph === "appeal" || ph === "wait")) {
        const z = Math.min(18, W * 0.04);
        g.font = "400 10px sans-serif";
        g.globalAlpha = Math.min(1, lineT * 3);
        label(g, line, mid, H - 24, z, "#ffffff");
        g.globalAlpha = 1;
      }
      if (!human()) return;
      const size2 = Math.min(21, W * 0.045);
      if (meBat) {
        const ready = ph === "wait" || ph === "run" || ph === "air";
        if (ready) but.add(ui, "loft", loftOn ? "In the air" : "Along ground", 14, H - 70, slim ? 124 : 140, 50, loftOn ? "#5b3df5" : "#12a06f", touch ? "Tap to change" : "G to change");
        if (I.balls < 3 && !second && lvl() < 2 && ready) label(g, touch ? "Swipe where you want to hit, as the ball arrives" : "Point and click as the ball arrives", mid, H - (slim ? 96 : 26), size2 * 0.92);
        if (ph === "air" && pressAt < 0 && (lvl() < 2 && I.balls < 6)) {
          // A ring that closes at the moment to swing.
          const k = clamp((d.T - LEAD - tm) / (d.T * 0.7), 0, 1);
          v3.set(clamp(d.lx, -0.6, 0.8), Math.max(0.45, d.hy), PLANE).project(st.cam);
          const x = (v3.x * 0.5 + 0.5) * W, y = (0.5 - v3.y * 0.5) * H;
          g.lineWidth = 4;
          g.strokeStyle = k < 0.09 ? "#2fd36b" : "rgba(255,255,255,.85)";
          g.beginPath();
          g.arc(x, y, 22 + k * 80, 0, TAU);
          g.stroke();
          g.strokeStyle = "rgba(255,210,63,.9)";
          g.beginPath();
          g.arc(x, y, 22, 0, TAU);
          g.stroke();
        }
        if (ph === "play" && res.type === "field" && tm > 0.3) {
          race(ui, want ? clamp(tm / (want * RT), 0, 1) : 0, clamp(tm / back, 0, 1), H - 148);
          if (want < 3 && tm < back - 0.25) {
            const risk = (want + 1) * RT - back, c = risk < 0 ? "#12a06f" : risk < 0.32 ? "#ff9f1c" : "#e23b4a";
            but.add(ui, "run", want ? "One more!" : "Run!", mid - 92, H - 96, 184, 62, c, `${risk < 0 ? "Safe" : risk < 0.32 ? "Tight" : "Very risky"}${touch ? "" : " · Space"}`);
          }
        }
      } else {
        if (ph === "wait") {
          const rows = slim ? 2 : 1, per = 6 / rows, bw = Math.min(104, (W - 20 - (per - 1) * 6) / per), x0 = mid - (bw * per + 6 * (per - 1)) / 2, y0 = H - 62 * rows - 8;
          BALL_TYPES.forEach((q, n) => but.add(ui, `k${n}`, q.name, x0 + (n % per) * (bw + 6), y0 + Math.floor(n / per) * 60, bw, 52, n === kind ? "#5b3df5" : "", q.sub));
          but.add(ui, "field", FIELDS[layout].name, 12, y0 - 62, 116, 50, "", touch ? "Field" : "Field · V");
          if (BALLS > 12) but.add(ui, "skip", "Skip over", W - 128, y0 - 62, 116, 50, "", touch ? "Play it fast" : "Fast · N");
          label(g, touch ? "Drag to aim, let go to bowl" : "Aim, then click to bowl", mid, y0 - (slim ? 80 : 20), size2 * 0.9);
        } else if (ph === "run") {
          const w = Math.min(320, W * 0.7), x = (W - w) / 2, y = H - 62;
          meter(ui, x, y, w, 26, pace, nb ? "#ff5d5d" : pace > 0.93 ? "#ffd23f" : pace > 0.7 ? "#2fd36b" : "#2f8bff");
          g.fillStyle = "#ffffff";
          g.fillRect(x + w * 0.93, y - 4, 3, 34);
          label(g, nb ? "Over the line!" : stopAt ? (pace > 0.93 ? "Perfect!" : "Released") : "Tap at the line", mid, y - 18, size2);
        } else if (ph === "play" && res.type === "catch" && res.who) {
          const q = res.who.k.root.position, k = clamp((res.t - tm) / 1.1, 0, 1), near = Math.abs(res.t - tm) < 0.2;
          v3.set(q.x, 1.3, q.z).project(st.cam);
          const x = clamp((v3.x * 0.5 + 0.5) * W, 40, W - 40), y = clamp((0.5 - v3.y * 0.5) * H, 120, H - 60);
          g.lineWidth = 5;
          g.strokeStyle = near ? "#2fd36b" : "#ffffff";
          g.beginPath();
          g.arc(x, y, 24 + k * 90, 0, TAU);
          g.stroke();
          g.strokeStyle = "#ffd23f";
          g.beginPath();
          g.arc(x, y, 24, 0, TAU);
          g.stroke();
          label(g, catchTap ? "..." : touch ? "Tap when the rings meet!" : "Click when the rings meet!", mid, H - 70, size2 * 1.15, "#ffd23f");
        }
      }
    },
    revive() {
      over = false;
      const s = second!;
      s.balls = Math.max(0, s.balls - 6);
      swapNext = overEnd = false;
      if (meBat) {
        s.wkts = Math.min(s.wkts, WKTS - 1);
        for (const n of s.on) s.bats[n].out = false;
      }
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
      big = "SIX!";
      bigT = 1;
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
  // Lets the test scripts see the state of play.
  if (window.location.hash === "#capture") Object.assign(game, { force: (w: string) => {
      if (w === "lbw") {
        ph = "air";
        d = delivery(rand(-0.1, 0.1), -3.4, 1);
        call = "miss";
        appeal();
      } else if (w === "bowled") {
        ph = "air";
        d = delivery(0.02, -2.4, 1);
        pressAt = 0.01;
        tm = 0.3;
      }
    }, debug: () => ({ ph, tm, meBat, pressAt, T: d.T, pace, stopAt, res: res.type, rt: res.t, catchTap, canRun: res.type === "field" && want < 3 && tm > 0.35 && tm < back - 0.25, risk: (want + 1) * RT - back, stage: lb.stage, cut: cutKind, inn: [`${first.runs}/${first.wkts} (${overs(first)})`, second ? `${second.runs}/${second.wkts} (${overs(second)})` : ""] }) });
  return game;
  function break_() {
    trail.length = Math.min(trail.length, 14);
  }
}
