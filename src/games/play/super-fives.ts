import { Kid, Stage, THREE, bake, box, cyl, lite, mat, mesh, rod, soft, type V3 } from "../kit/three";
import { Overlay, meter } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { Crowd, boards, floodlight, footballGeo, grass, idle, net, outfit, party, stand, turnTo } from "../kit/stadium";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import { COL, NAME, Seat } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 132, root: 40, mood: "major", chords: [0, 5, 3, 4], lead: [4, -1, 4, 2, 0, 2, 4, -1, 5, 4, 2, 4, 0, -1, -1, -1] };

/** Half length, half width, half goal, goal height, ball radius. */
const L = 18, W = 11.5, GW = 2.9, GH = 2.35, BR = 0.24, TIME = 100;
const KITS: Record<string, [string, string]> = { sunrise: ["#ff5a36", "#ffffff"], ocean: ["#1f7bff", "#ffd23f"], mint: ["#12b886", "#ffffff"], gold: ["#ffc21a", "#23212e"] };
const TEAMS: { name: string; short: string; kit: [string, string] }[] = [
  { name: "Puddle Park", short: "PUD", kit: ["#8fb7ff", "#ffffff"] },
  { name: "Lantern City", short: "LAN", kit: ["#a04be0", "#ffd23f"] },
  { name: "Cactus FC", short: "CAC", kit: ["#1d8f4e", "#d4ff3a"] },
  { name: "Polar Ten", short: "POL", kit: ["#e9f4ff", "#2f55c8"] },
  { name: "Cobalt Crew", short: "COB", kit: ["#2338b8", "#7ce7ff"] },
  { name: "Raven Rovers", short: "RAV", kit: ["#23262e", "#ff4f5e"] },
  { name: "Emerald Athletic", short: "EME", kit: ["#00c08b", "#103c33"] },
  { name: "Crown United", short: "CRO", kit: ["#6b1fb8", "#ffc21a"] },
];
/** Where each outfield player likes to be, as a share of the pitch, attacking +x. */
const HOME: [number, number][] = [[-0.5, 0], [-0.05, -0.55], [-0.05, 0.55], [0.32, 0.05]];

interface Man {
  k: Kid;
  side: 1 | -1;
  /** 0 is the keeper. */
  n: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  dx: number;
  dz: number;
  no: number;
  slide: number;
  down: number;
  kick: number;
  dive: number;
  dz1: number;
  run: number;
  wob: number;
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#1e4fc4", "#bfe4ff"], fog: [70, 170], fov: 34, sun: { dir: [-10, 22, 13], area: 27, power: 2.7 }, ambient: { sky: "#e8f1ff", ground: "#86c77a", power: 2.05 } });
  const ui = new Overlay(h), S = st.scene, crowd = new Crowd();
  const gt = grass("#5cc558", "#4db44d", 8);
  gt.repeat.set(2.5, 2.5);
  gt.rotation = Math.PI / 2;
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 }));
  pitch.receiveShadow = true;
  S.add(pitch);
  const ln = (w: number, d: number, x: number, z: number) => box(w, 0.012, d, "#ffffff", [x, 0.012, z]);
  const lines = [ln(L * 2, 0.1, 0, -W), ln(L * 2, 0.1, 0, W), ln(0.1, W * 2, 0, 0), cyl(0.16, 0.16, 0.014, 16, "#ffffff", [0, 0.012, 0])];
  const arc = (cx: number, cz: number, r: number, a: number, b: number) => {
    const n = Math.ceil((b - a) * 7);
    for (let i = 0; i < n; i++) {
      const u = a + ((i + 0.5) / n) * (b - a);
      lines.push(box(((b - a) / n) * r * 1.04, 0.012, 0.1, "#ffffff", [cx + Math.cos(u) * r, 0.012, cz + Math.sin(u) * r], [0, -u + Math.PI / 2, 0]));
    }
  };
  arc(0, 0, 3.4, 0, TAU);
  for (const s of [-1, 1]) {
    lines.push(ln(0.1, W * 2, s * L, 0));
    arc(s * L, 0, 6.6, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2);
  }
  S.add(mesh(bake(lines), mat.solid, false, true));

  /* boards and goals */
  const bd: THREE.BufferGeometry[] = [];
  const cols = ["#5b3df5", "#ff4f7b", "#12b886", "#ff9f1c"];
  const B = 1.0;
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) bd.push(soft((L * 2) / 14 - 0.06, B, 0.16, 0.05, cols[(i + (s > 0 ? 2 : 0)) % 4], [((i + 0.5) / 14 - 0.5) * L * 2, B / 2, s * (W + 0.12)]));
  for (const s of [-1, 1]) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) {
    const w = (W - GW - 0.1) / 3;
    bd.push(soft(0.16, B, w - 0.06, 0.05, cols[(i + (e > 0 ? 1 : 3)) % 4], [s * (L + 0.12), B / 2, e * (GW + 0.1 + (i + 0.5) * w)]));
  }
  for (const s of [-1, 1]) {
    const x = s * (L + 0.1), r = 0.08;
    bd.push(rod([x, 0, -GW - r], [x, GH + r, -GW - r], r, "#ffffff", 12), rod([x, 0, GW + r], [x, GH + r, GW + r], r, "#ffffff", 12), rod([x, GH + r, -GW - r], [x, GH + r, GW + r], r, "#ffffff", 12));
    for (const e of [-1, 1]) bd.push(rod([x, GH, e * GW], [x + s * 1.5, GH * 0.86, e * GW], 0.035, "#cfd6e4"), rod([x + s * 1.5, 0, e * GW], [x + s * 1.5, GH * 0.86, e * GW], 0.035, "#cfd6e4"));
  }
  S.add(mesh(bake(bd), mat.gloss, true, true));
  const nets: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const back = net(GW * 2, GH * 0.86, 0.22, 14);
    back.rotation.y = (-s * Math.PI) / 2;
    back.position.set(s * (L + 1.6), GH * 0.43, 0);
    const top = net(1.55, GW * 2, 0.22);
    top.rotation.set(-Math.PI / 2, s * 0.21, 0);
    top.position.set(s * (L + 0.85), GH * 0.93, 0);
    S.add(back, top);
    nets.push(back);
    for (const e of [-1, 1]) {
      const q = net(1.5, GH * 0.9, 0.22);
      q.position.set(s * (L + 0.85), GH * 0.45, e * GW);
      S.add(q);
    }
  }
  const ad = boards();
  const place = (w: number, x: number, z: number, ry: number, seed: number, rows = 9) => {
    const g = stand(crowd, w, rows, seed, { ad, roof: seed % 2 ? "#ffffff" : "#e6ecff", trim: "#ff4f7b" });
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    S.add(g);
    return g;
  };
  place(52, 0, -W - 5, 0, 3);
  const near = place(52, 0, W + 5, Math.PI, 5), endMine = place(34, -L - 6, 0, Math.PI / 2, 7);
  place(34, L + 6, 0, -Math.PI / 2, 9);
  for (const [x, z] of [[-29, -21], [29, -21]]) {
    const f = floodlight(22);
    f.position.set(x, 0, z);
    f.rotation.y = Math.atan2(-x, -z);
    S.add(f);
  }

  const ballM = mesh(footballGeo(BR), mat.gloss);
  S.add(ballM);
  const flatMat = (c: string, o = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.68, 32).rotateX(-Math.PI / 2), flatMat("#ffd23f"));
  const tri = mesh(cyl(0.24, 0.02, 0.34, 4, "#ffd23f"), mat.glow, false);
  const passM = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2), flatMat("#ffffff", 0.6));
  const aS = new THREE.Shape();
  [[-0.07, 0.8], [-0.07, 1.9], [-0.24, 1.9], [0, 2.4], [0.24, 1.9], [0.07, 1.9], [0.07, 0.8]].forEach(([x, y], i) => (i ? aS.lineTo(x, y) : aS.moveTo(x, y)));
  const dirM = new THREE.Mesh(new THREE.ShapeGeometry(aS).rotateX(-Math.PI / 2), flatMat("#ffd23f", 0.75));
  S.add(ring, tri, passM, dirM);
  const trailM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.32, depthWrite: false }), 16);
  trailM.frustumCulled = false;
  S.add(trailM);
  let trail: THREE.Vector3[] = [];
  // Player 2's markers, in two-player games.
  const flat2 = flatMat(COL[1]), ring2 = new THREE.Mesh(ring.geometry, flat2), dir2 = new THREE.Mesh(dirM.geometry, flat2), pass2 = new THREE.Mesh(passM.geometry, flatMat("#ffffff", 0.6)), tri2 = mesh(cyl(0.24, 0.02, 0.34, 4, COL[1]), mat.glow, false), tri1 = mesh(cyl(0.24, 0.02, 0.34, 4, COL[0]), mat.glow, false);
  S.add(ring2, dir2, pass2, tri2, tri1);

  /* teams */
  const crew = new THREE.Group();
  S.add(crew);
  let men: Man[] = [], cast = "";
  const T = () => TEAMS[(h.level - 1) % TEAMS.length], mine = () => (h.duo ? KITS.sunrise : KITS[h.skin] ?? KITS.sunrise), rival = (): [string, string] => (h.duo ? [COL[1], "#ffffff"] : T().kit), lv = () => (h.duo ? 0.4 : Math.min(1, (h.level - 1) / 7)), live = () => h.phase === "play";
  function people() {
    const key = h.duo ? "duo" : `${h.skin}|${h.level}`;
    if (cast === key) return;
    cast = key;
    crew.clear();
    men = [];
    for (const side of [1, -1] as const) for (let n = 0; n < 5; n++) {
      const kit = side > 0 ? mine() : rival(), o = n ? outfit(kit[0], kit[1], kit[1] === "#ffffff" ? "#f4f6fc" : kit[1], n + (side > 0 ? 0 : h.level)) : outfit(side > 0 ? "#d4ff3a" : "#ff8ad1", "#23212e", "#23212e", 5 + side);
      o.shoes = "#23212e";
      const k = lite(() => new Kid(o));
      if (!n) k.fore.forEach((f) => f.add(mesh(soft(0.24, 0.27, 0.2, 0.08, "#ffffff", [0, -0.34, 0]))));
      crew.add(k.root);
      men.push({ k, side, n, x: 0, z: 0, vx: 0, vz: 0, dx: side, dz: 0, no: 0, slide: 0, down: 0, kick: 0, dive: 0, dz1: 0, run: rand(0, 6), wob: rand(0, 9) });
    }
  }

  /* state */
  type Ph = "kick" | "play" | "goal" | "end";
  let ph: Ph = "kick", tm = 0, t = 0, clock = TIME, us = 0, them = 0, golden = false, over = false, turn: 1 | -1 = 1, owner: Man | null = null, last: Man | null = null, cheer = 0, big = "", bigT = 0, bigC = "#ffffff", hold = 0, shotBy = 0, scorer: Man | null = null, ripT = 9, ripS = 1, ripZ = 0, stuck = 0, think = 0;
  const b = new THREE.Vector3(), v = new THREE.Vector3(), look = new THREE.Vector3(), v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), tmp = new THREE.Vector3();
  /** Who each human is steering, and what they are holding. The second is only used by two players. */
  interface Pilot { side: 1 | -1; me: Man; charge: number; passTo: Man | null; btn: boolean; pass: boolean; x: number; z: number; seat: Seat }
  const pilots: Pilot[] = ([1, -1] as const).map((side, i) => ({ side, me: null as unknown as Man, charge: -1, passTo: null, btn: false, pass: false, x: 0, z: 0, seat: new Seat(i as 0 | 1) }));
  let matches = 0, even = false;
  const P1 = pilots[0], crewed = () => (h.auto ? [] : h.duo ? pilots : [P1]), flown = (m: Man) => crewed().some((p) => p.me === m);
  let stick: { id: number; x: number; y: number } | null = null;
  const tall = () => st.cam.aspect < 0.9;
  const D = (a: { x: number; z: number }, c: { x: number; z: number }) => Math.hypot(a.x - c.x, a.z - c.z);

  function shout(s: string, c = "#ffffff", time = 1.4) {
    big = s;
    bigC = c;
    bigT = time;
  }
  function kickoff(to: 1 | -1) {
    turn = to;
    ph = "kick";
    tm = 0;
    owner = null;
    hold = 0;
    pilots.forEach((p) => {
      p.charge = -1;
      p.passTo = null;
      if (h.duo) p.seat.reset();
    });
    trail = [];
    b.set(0, BR, 0);
    v.set(0, 0, 0);
    for (const m of men) {
      const [hx, hz] = m.n ? HOME[m.n - 1] : [-0.96, 0];
      m.x = m.side * (m.n === 4 ? (to === m.side ? -0.7 : -4.4) : Math.min(-1.6, hx * L - 1.5));
      m.z = m.n === 4 ? (to === m.side ? 0.5 : 0) : hz * W * m.side;
      m.vx = m.vz = m.slide = m.down = m.kick = m.no = m.dive = 0;
      m.dx = m.side;
      m.dz = 0;
      m.k.root.rotation.set(0, (-m.side * Math.PI) / 2, 0);
    }
    for (const p of pilots) p.me = men.find((m) => m.side === p.side && m.n === (to === p.side ? 4 : 1))!;
  }
  function reset() {
    people();
    us = them = 0;
    clock = TIME;
    golden = over = false;
    cheer = bigT = 0;
    // Take it in turns to start, match by match.
    kickoff(h.duo && matches++ % 2 ? -1 : 1);
    camera(1);
    if (h.phase === "play") shout(h.duo ? "Kick off!" : `vs ${T().name}`, "#ffd23f", 1.7);
  }

  function send(from: Man, vx: number, vy: number, vz: number, wait = 0.38) {
    owner = null;
    last = from;
    from.no = wait;
    from.kick = 0.32;
    v.set(vx, vy, vz);
    if (live()) h.sound.thud(0.6 + Math.hypot(vx, vz) / 28);
  }
  function shoot(m: Man, power: number, aimZ: number, err: number) {
    const gx = m.side * (L + 0.3), dx = gx - b.x, dz = clamp(aimZ, -GW + 0.35, GW - 0.35) + rand(-1, 1) * err - b.z, d = Math.hypot(dx, dz), sp = lerp(15, 25, power);
    send(m, (dx / d) * sp, lerp(1.6, 5.4, power) * clamp(d / 15, 0.4, 1.1), (dz / d) * sp, 0.45);
    shotBy = m.side;
    m.dx = dx / d;
    m.dz = dz / d;
    st.bits.burst(b.x, 0.12, b.z, ["#7fdc6a", "#4bb34b", "#ffffff"], 8, 3, 0.11, 0.4);
    if (live()) h.sound.whoosh();
  }
  /** Best team-mate roughly in a direction, weighing how open they are. */
  function choose(m: Man, dx: number, dz: number, ai = false) {
    let best: Man | null = null, bs = -1e9;
    const l = Math.hypot(dx, dz) || 1;
    for (const o of men) {
      if (o.side !== m.side || o === m || !o.n) continue;
      const ex = o.x - m.x, ez = o.z - m.z, d = Math.hypot(ex, ez), al = (ex * dx + ez * dz) / (l * (d || 1));
      let open = 9;
      for (const f of men) {
        if (f.side === m.side) continue;
        const s = clamp(((f.x - m.x) * ex + (f.z - m.z) * ez) / (d * d || 1), 0, 1);
        open = Math.min(open, Math.hypot(f.x - m.x - ex * s, f.z - m.z - ez * s));
      }
      const sc = al * (ai ? 1.2 : 5) + Math.min(open, 3) * 0.8 + ((ex * m.side) / L) * (ai ? 3 : 0.4) - Math.abs(d - 9) * 0.05;
      if (sc > bs) {
        bs = sc;
        best = o;
      }
    }
    return best;
  }
  function pass(m: Man, o: Man, err = 0) {
    const d = D(m, o), sp = clamp(8.5 + d * 0.72, 10, 19), time = d / (sp * 0.82);
    const tx = clamp(o.x + o.vx * time * 0.8 + rand(-1, 1) * err, -L + 0.6, L - 0.6), tz = clamp(o.z + o.vz * time * 0.8 + rand(-1, 1) * err, -W + 0.6, W - 0.6), dx = tx - b.x, dz = tz - b.z, q = Math.hypot(dx, dz) || 1;
    send(m, (dx / q) * sp, d > 13 ? 3 : 0.4, (dz / q) * sp, 0.4);
    m.dx = dx / q;
    m.dz = dz / q;
    for (const p of pilots) if (p.side === m.side) p.me = p.passTo = o;
  }
  function goal(side: 1 | -1) {
    ph = "goal";
    tm = 0;
    scorer = last && last.side === side ? last : men.find((m) => m.side === side && m.n === 4)!;
    if (side > 0) us++;
    else them++;
    const ours = side > 0 || h.duo;
    cheer = ours ? 3 : 1;
    crowd.cheer = ours ? 3 : 0.6;
    shout("GOAL!", h.duo ? COL[side > 0 ? 0 : 1] : ours ? "#ffd23f" : "#ff8a8a", 2);
    ripT = 0;
    ripS = side;
    ripZ = b.z;
    owner = null;
    st.shake = 0.3;
    const c = side > 0 ? mine() : rival();
    for (let i = 0; i < 6; i++) st.bits.burst(side * (L - 1), rand(1.5, 3.5), rand(-3, 3), [c[0], c[1], "#ffd23f"], 20, 7, 0.17, 1.6, 6);
    if (live()) {
      h.sound.noise(2.2, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.34 });
      if (ours) {
        h.sound.winner();
        h.coin(8);
      } else h.sound.lose();
    }
  }
  function finish() {
    over = true;
    ph = "end";
    if (h.duo) {
      crowd.cheer = 5;
      h.duel(us > them ? 0 : 1, `Full time: ${us}-${them}`);
    } else if (us > them) {
      h.coin(12);
      crowd.cheer = 5;
      h.win(us - them >= 3 ? 3 : us - them === 2 ? 2 : 1, `Won ${us}-${them}`);
    } else h.over(`Lost ${us}-${them}`);
  }

  /** Player input in pitch space, plus the two buttons. */
  function read(p: Pilot) {
    const i = h.input;
    if (h.duo) {
      const s = p.seat;
      s.read(i, h.w, h.h);
      return { x: tall() ? -s.y : s.x, z: tall() ? s.x : s.y, A: s.a, P: s.b };
    }
    let x = i.axis, y = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0), A = i.held("Space", "KeyK"), P = i.held("KeyX", "KeyE", "KeyJ", "ShiftLeft", "ShiftRight");
    if (i.touch) {
      if (stick && !i.fingers.has(stick.id)) stick = null;
      i.fingers.forEach((f, id) => {
        if (stick?.id === id) return;
        if (Math.hypot(f.x - (h.w - 70), f.y - (h.h - 84)) < 62) A = true;
        else if (Math.hypot(f.x - (h.w - 160), f.y - (h.h - 56)) < 48) P = true;
        else if (!stick && f.x < h.w * 0.62) stick = { id, x: f.x, y: f.y };
      });
      const f = stick && i.fingers.get(stick.id);
      if (f && stick) {
        const dx = f.x - stick.x, dy = f.y - stick.y, d = Math.hypot(dx, dy);
        if (d > 7) {
          x = (dx / d) * Math.min(1, d / 40);
          y = (dy / d) * Math.min(1, d / 40);
        }
        if (d > 60) {
          stick.x += (dx / d) * (d - 60);
          stick.y += (dy / d) * (d - 60);
        }
      }
    } else if (i.down) A = A || true;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return { x: tall() ? -y : x, z: tall() ? x : y, A, P };
  }
  function drive(m: Man, wx: number, wz: number, sp: number, dt: number) {
    const a = ease(owner === m ? 8 : 10, dt);
    m.vx += (wx * sp - m.vx) * a;
    m.vz += (wz * sp - m.vz) * a;
    const l = Math.hypot(wx, wz);
    if (l > 0.15) {
      m.dx = lerp(m.dx, wx / l, ease(12, dt));
      m.dz = lerp(m.dz, wz / l, ease(12, dt));
    }
  }
  function goTo(m: Man, x: number, z: number, sp: number, dt: number, stop = 0.35) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
    if (d < stop) return drive(m, 0, 0, 0, dt);
    drive(m, dx / d, dz / d, sp * Math.min(1, d / 1.4), dt);
  }
  function tackle(m: Man) {
    if (m.slide > 0 || m.down > 0) return;
    const dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz) || 1, near2 = d < 5;
    if (near2) {
      m.dx = dx / d;
      m.dz = dz / d;
    }
    m.slide = 0.46;
    m.vx = m.dx * 11.5;
    m.vz = m.dz * 11.5;
    if (live()) h.sound.noise(0.3, { f: 900, to: 300, vol: 0.12 });
  }

  function user(p: Pilot, dt: number) {
    const i = read(p), m = p.me, s = p.side;
    p.x = i.x;
    p.z = i.z;
    const hitA = i.A && !p.btn, relA = !i.A && p.btn, hitP = i.P && !p.pass;
    p.btn = i.A;
    p.pass = i.P;
    if (m.slide > 0 || m.down > 0) return;
    if (owner === m) {
      p.passTo = choose(m, i.x || m.dx, i.z || m.dz);
      if (hitA) p.charge = 0;
      if (p.charge >= 0) {
        p.charge = Math.min(1, p.charge + dt * 1.7);
        if (relA) {
          const far = Math.hypot(s * L - m.x, m.z), charge = p.charge;
          shoot(m, 0.25 + charge * 0.75, Math.abs(i.z) > 0.25 ? Math.sign(i.z) * (GW - 0.55) : clamp(m.z * -0.3, -1.6, 1.6), 0.25 + Math.max(0, far - 9) * 0.1 + (charge > 0.95 ? 0.8 : 0));
          p.charge = -1;
          return;
        }
      }
      if (hitP && p.passTo) {
        p.charge = -1;
        pass(m, p.passTo, 0.3);
        return;
      }
      drive(m, i.x, i.z, p.charge >= 0 ? 4.7 : 6.35, dt);
    } else {
      p.charge = -1;
      if (hitA) return tackle(m);
      if (hitP && (!owner || owner.side !== s)) {
        const o = men.filter((q) => q.side === s && q.n && q !== m).sort((a, c) => D(a, b) - D(c, b))[0];
        if (o) p.me = o;
      }
      let x = i.x, z = i.z;
      // A loose ball rolling to you: with no input, step to it.
      if (!owner && Math.hypot(x, z) < 0.1 && D(m, b) < 9 && last && last.side === s) {
        const d = D(m, b) || 1;
        x = (b.x + v.x * 0.15 - m.x) / d;
        z = (b.z + v.z * 0.15 - m.z) / d;
      }
      drive(m, x, z, 7.1, dt);
    }
  }
  function brain(m: Man, dt: number, rank: number) {
    const s = m.side, foe = s < 0 && !h.duo, sp = foe ? lerp(5.2, 6.9, lv()) : 6.3, opp = men.filter((q) => q.side !== s && q.n);
    if (m.slide > 0 || m.down > 0) return;
    if (owner === m) {
      const gx = s * L - m.x, gz = -m.z, d = Math.hypot(gx, gz), press = opp.reduce((a, q) => Math.min(a, D(q, m) + (((q.x - m.x) * s > -0.4) ? 0 : 1.2)), 99);
      if (tm > 0.4 && think <= 0) {
        think = rand(0.14, 0.28);
        const range = foe ? lerp(11, 15, lv()) : 14;
        if (d < range && Math.abs(m.z) < 8.5 && Math.random() < (d < 8 ? 0.95 : 0.6)) return shoot(m, rand(0.3, 0.85), pick([-1, 1]) * (GW - 0.6), foe ? lerp(1.9, 0.55, lv()) : 0.6);
        if (press < 1.9 && Math.random() < (foe ? lerp(0.35, 0.7, lv()) : 0.65)) {
          const o = choose(m, s, 0, true);
          if (o) return pass(m, o, foe ? lerp(1.5, 0.4, lv()) : 0.5);
        }
      }
      // Head for goal, sliding round whoever is in the way.
      let wx = gx / d, wz = gz / d;
      for (const q of opp) {
        const ex = m.x - q.x, ez = m.z - q.z, e = Math.hypot(ex, ez);
        if (e < 3.4) {
          const side = Math.sign(ez || m.wob - 4.5);
          wz += ((3.4 - e) / 3.4) * 1.5 * side;
          wx += (ex / (e || 1)) * ((3.4 - e) / 3.4) * 0.4;
        }
      }
      if (Math.abs(m.z) > W - 1.4) wz = -Math.sign(m.z);
      const q = Math.hypot(wx, wz) || 1;
      return drive(m, wx / q, wz / q, foe ? lerp(4.9, 6.1, lv()) : 5.8, dt);
    }
    const ours = owner ? owner.side === s : false;
    if (rank === 0 && !ours) {
      // Press the ball, arriving goal side.
      const lead = owner ? 0.18 : 0.32, px = b.x + (owner ? owner.vx : v.x) * lead - s * (owner ? 0.35 : 0), pz = b.z + (owner ? owner.vz : v.z) * lead;
      if (owner && owner.side !== s && D(m, b) < 2.2 && Math.random() < dt * (foe ? lerp(0.12, 0.7, lv()) : 0.4)) return tackle(m);
      return goTo(m, px, pz, sp * (foe ? 0.94 : 0.97), dt, 0.1);
    }
    const [hx, hz] = HOME[m.n - 1];
    const push = ours ? 0.36 : -0.14;
    let x = clamp(hx * L * s + b.x * 0.55 + s * push * L, -L + 2, L - 2), z = hz * W + b.z * 0.22 + Math.sin(t * 0.6 + m.wob) * 1.3;
    if (!ours && rank === 1) {
      // Second defender stays between the ball and the goal.
      x = lerp(b.x, -s * L, 0.42);
      z = b.z * 0.55;
    }
    if (ours && m.n === 4) x = clamp(b.x + s * 8.5, -L + 3, L - 3.4);
    goTo(m, x, z, sp * 0.94, dt, 0.5);
  }
  function keeper(m: Man, dt: number) {
    const s = m.side, gx = -s * L, skill = (golden ? 0.4 : 1) * (s < 0 && !h.duo ? lerp(0.05, 0.75, lv()) : 0.45);
    if (owner === m) {
      hold += dt;
      drive(m, 0, 0, 0, dt);
      m.dx = s;
      m.dz = 0;
      if (hold > 1) {
        hold = 0;
        const o = choose(m, s, rand(-1, 1), true) ?? men.find((q) => q.side === s && q.n === 1)!;
        b.set(m.x + s * 0.7, 1, m.z);
        pass(m, o, 0.3);
        v.y = 3.4;
      }
      return;
    }
    if (m.dive > 0) return;
    const toward = v.x * -s, dist = Math.abs(b.x - m.x);
    if (!owner && toward > 7 && dist < 14 && dist > 0.2) {
      // A shot: read where it crosses, then go.
      const time = dist / toward, z1 = b.z + v.z * time, y1 = b.y + v.y * time - 5.5 * time * time;
      if (Math.abs(z1) < GW + 0.9 && time < 0.2 + skill * 0.32) {
        const need = z1 - m.z, can = lerp(1.35, 2.75, skill);
        if (Math.abs(need) > 0.45 || y1 > 1.9) {
          m.dive = 0.85;
          m.dz1 = clamp(need, -can, can);
          return;
        }
      }
      goTo(m, m.x, clamp(z1, -GW, GW), lerp(2.6, 5, skill), dt, 0.05);
      m.dx = s;
      m.dz = 0;
      return;
    }
    const near2 = !owner && D(m, b) < 4.4 && Math.abs(b.x - gx) < 5 && Math.hypot(v.x, v.z) < 7;
    if (near2) return goTo(m, b.x, b.z, 6.2, dt, 0.1);
    const ex = b.x - gx, ez = b.z, d = Math.hypot(ex, ez) || 1, out = clamp(d * 0.13, 0.5, 2.3);
    goTo(m, gx + (ex / d) * out, clamp((ez / d) * out * 1.4, -GW + 0.3, GW - 0.3), lerp(3, 5, skill), dt, 0.06);
    m.dx = lerp(m.dx, ex / d, ease(8, dt));
    m.dz = lerp(m.dz, ez / d, ease(8, dt));
  }

  function step(dt: number) {
    think -= dt;
    // Who you are: the ball carrier, or whoever can get there first.
    for (const p of pilots) {
      if (owner && owner.side === p.side && owner.n) p.me = owner;
      else if (!p.passTo || owner || (last && last.side !== p.side)) {
        const c = men.filter((m) => m.side === p.side && m.n && m.down <= 0).sort((a, q) => D(a, b) - D(q, b))[0];
        if (c && c !== p.me && D(c, b) < D(p.me, b) - 1.6 && p.me.slide <= 0) p.me = c;
      }
      if (owner && owner !== p.me) p.passTo = null;
    }
    // Two players: neither team always gets to react to the other.
    even = !even;
    for (const s of h.duo && even ? ([-1, 1] as const) : ([1, -1] as const)) {
      const f = men.filter((m) => m.side === s && m.n).sort((a, c) => D(a, b) - D(c, b));
      const p = crewed().find((q) => q.side === s);
      f.forEach((m, r) => (p && m === p.me ? user(p, dt) : brain(m, dt, p ? r + (f[0] === p.me ? 0 : 1) : r)));
      keeper(men.find((m) => m.side === s && !m.n)!, dt);
    }
    for (const m of men) {
      m.no = Math.max(0, m.no - dt);
      m.kick = Math.max(0, m.kick - dt);
      if (m.slide > 0) {
        m.slide -= dt;
        m.vx *= 1 - dt * 1.6;
        m.vz *= 1 - dt * 1.6;
        if (m.slide <= 0) m.down = 0.42;
      } else if (m.down > 0) {
        m.down -= dt;
        m.vx *= Math.exp(-9 * dt);
        m.vz *= Math.exp(-9 * dt);
      }
      if (m.dive > 0) {
        m.dive -= dt;
        const k = m.dive > 0.45 ? 1 : 0;
        m.vx = 0;
        m.vz = (m.dz1 / 0.32) * k;
        if (m.dive < 0.53 && k) m.vz = 0;
      }
      m.x = clamp(m.x + m.vx * dt, -L + 0.2, L - 0.2);
      m.z = clamp(m.z + m.vz * dt, -W + 0.3, W - 0.3);
    }
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
      const a = men[i], c = men[j], d = D(a, c), min = 0.72;
      if (d >= min || d < 0.001) continue;
      const p = (min - d) / 2 / d;
      a.x += (a.x - c.x) * p;
      a.z += (a.z - c.z) * p;
      c.x -= (a.x - c.x) * p;
      c.z -= (a.z - c.z) * p;
    }

    /* ball */
    if (owner) {
      const m = owner, r = m.n ? 0.62 + Math.sin(m.run * 2) * 0.08 : 0.42;
      const k = ease(m.n ? 17 : 26, dt);
      b.x += (m.x + m.dx * r - b.x) * k;
      b.z += (m.z + m.dz * r - b.z) * k;
      b.y += ((m.n ? BR : 1.05) - b.y) * k;
      v.set(m.vx, 0, m.vz);
      b.x = clamp(b.x, -L + BR, L - BR);
      b.z = clamp(b.z, -W + BR, W - BR);
      if (m.n) for (const q of men) {
        if (q.side === m.side || !q.n || q.no > 0 || q.down > 0) continue;
        const d = D(q, b), foe = q.side < 0 && !h.duo;
        if ((q.slide > 0 && d < 1.05) || (d < 0.74 && Math.random() < dt * (foe ? lerp(0.5, 1.5, lv()) : flown(q) ? 3.4 : 1.1))) {
          const won = q.slide > 0;
          m.no = 0.55;
          if (won) {
            m.down = 0.55;
            q.slide = 0.05;
          }
          owner = q;
          last = q;
          q.no = 0;
          think = 0.35;
          if (live()) {
            h.sound.thud(0.8);
            if (!foe && won) h.toast("Clean tackle!");
          }
          st.bits.burst(b.x, 0.12, b.z, ["#7fdc6a", "#ffffff"], 8, 3, 0.11, 0.4);
          break;
        }
      }
    } else {
      const sp = Math.hypot(v.x, v.z);
      v.y -= 11 * dt;
      b.addScaledVector(v, dt);
      if (b.y < BR) {
        b.y = BR;
        v.y = v.y < -1.2 ? -v.y * 0.52 : 0;
        const k = Math.max(0, sp - (v.y ? 5 : 3.6) * dt) / (sp || 1);
        v.x *= k;
        v.z *= k;
      }
      if (Math.abs(b.z) > W - BR) {
        b.z = Math.sign(b.z) * (W - BR);
        v.z *= -0.72;
        if (live() && sp > 4) h.sound.thud(0.5);
      }
      const inGoal = Math.abs(b.z) < GW - 0.05 && b.y < GH - 0.05;
      if (Math.abs(b.x) > L - BR) {
        const s = Math.sign(b.x) as 1 | -1;
        if (inGoal) {
          if (Math.abs(b.x) > L + BR * 0.6) return goal(s);
        } else {
          const post = Math.abs(b.z) < GW + 0.32 && b.y < GH + 0.3;
          b.x = s * (L - BR);
          v.x *= post ? -0.8 : -0.65;
          if (post) {
            v.z += rand(-3, 3);
            st.shake = 0.2;
            if (live()) {
              h.sound.tone(720, 0.5, { type: "triangle", vol: 0.25, to: 690 });
              h.toast("Off the post!");
            }
          } else if (live() && sp > 4) h.sound.thud(0.5);
        }
      }
      // Whoever reaches it first.
      let best: Man | null = null, bd2 = 9;
      for (const m of men) {
        if (m.no > 0 || (m.down > 0 && m.n)) continue;
        let reachR = m.n ? 0.72 : 0.62, top = m.n ? 1.25 : 2.1, d = D(m, b);
        if (!m.n && m.dive > 0) {
          // A diving keeper covers the line of the body.
          const z0 = m.z - Math.sign(m.dz1) * 0.4, z1 = m.z + Math.sign(m.dz1) * 1.15;
          d = Math.hypot(m.x - b.x, b.z - clamp(b.z, Math.min(z0, z1), Math.max(z0, z1)));
          reachR = 0.55;
          top = 1.9;
        }
        if (m.slide > 0) reachR = 1;
        if (b.y > top || d > reachR || d > bd2) continue;
        bd2 = d;
        best = m;
      }
      if (best) {
        const fast = Math.hypot(v.x, v.z);
        if (!best.n && fast > 9 && shotBy === -best.side) {
          crowd.cheer = Math.max(crowd.cheer, 0.8);
          if (live()) {
            h.sound.thud(1.2);
            h.toast(best.side > 0 || h.duo ? "What a save!" : "Saved!");
          }
          st.bits.burst(b.x, b.y, b.z, ["#ffffff", "#ffd23f"], 12, 5, 0.12, 0.4);
        }
        if (!best.n && fast > 17 && Math.random() < 0.4) {
          // Too hot to hold.
          v.set(best.side * rand(5, 8), rand(2, 4), rand(-6, 6));
          best.no = 0.4;
          last = best;
        } else if (best.n && fast > 15 && best.side !== last?.side && Math.random() < 0.55) {
          v.set(-v.x * 0.25 + rand(-3, 3), rand(1, 3), v.z * 0.4 + rand(-3, 3));
          best.no = 0.3;
          last = best;
        } else {
          owner = last = best;
          hold = 0;
          think = 0.25;
          pilots.forEach((p) => (p.passTo = null));
          shotBy = 0;
        }
      }
    }
    // Nobody can win a ball wedged in a crowd for ever.
    stuck = !owner && Math.hypot(v.x, v.z) < 0.5 ? stuck + dt : 0;
    if (stuck > 2.5) {
      stuck = 0;
      v.set(rand(-4, 4), 3, rand(-4, 4));
    }
  }

  function camera(k: number) {
    const c = st.cam, g = ph === "goal" && scorer && tm > 0.7;
    let p: V3, l: V3;
    if (g) {
      const s = scorer!;
      p = tall() ? [s.x - 8.5, 4.2, s.z * 0.6] : [s.x * 0.86, 3.6, s.z + 10.5];
      l = [s.x, 1.1, s.z];
    } else if (tall()) {
      p = [clamp(b.x, -L, L) * 0.82 - 15.5, 14.5, b.z * 0.5];
      l = [clamp(b.x, -L, L) * 0.86 + 3.6, 0, b.z * 0.6];
    } else {
      p = [b.x * 0.78, 11.6, 20.5 + b.z * 0.42];
      l = [b.x * 0.86, 0, b.z * 0.56 - 1.4];
    }
    c.position.lerp(v3.set(...p), k);
    look.lerp(v3.set(...l), k);
    c.lookAt(look);
    near.visible = tall();
    endMine.visible = !tall();
  }
  function pose(m: Man, dt: number) {
    const k = m.k, sp = Math.hypot(m.vx, m.vz), r = k.root;
    m.run += dt * (3 + sp * 2.1);
    r.position.set(m.x, 0, m.z);
    if (m.slide > 0 || (m.down > 0 && m.slide <= 0 && m.down > 0.12)) {
      turnTo(k, m.dx, m.dz, ease(20, dt));
      k.slide();
      r.position.y = 0.05;
      if (m.slide > 0) st.bits.one(m.x, 0.08, m.z, rand(-1, 1), rand(1, 2), rand(-1, 1), pick(["#4bb34b", "#7fdc6a"]), 0.09, 0.4);
      return;
    }
    r.rotation.x = 0;
    if (!m.n && m.dive > 0) {
      const s = Math.sign(m.dz1) || 1, a = Math.sin(clamp((0.85 - m.dive) / 0.62, 0, 1) * Math.PI * 0.5), big2 = Math.abs(m.dz1) > 0.6;
      r.rotation.set(0, (-m.side * Math.PI) / 2, 0);
      idle(k, t);
      k.arms.forEach((q, i) => q.rotation.set(0.1, 0, (i ? 1 : -1) * 2.9));
      k.legs.forEach((q, i) => q.rotation.set(i ? 0.5 : -0.3, 0, 0));
      if (big2) {
        r.rotation.z = (s * m.side > 0 ? -1 : 1) * a * 1.35;
        r.position.y = 0.25 + Math.sin(clamp((0.85 - m.dive) / 0.6, 0, 1) * Math.PI) * 0.7;
      } else r.position.y = Math.sin(clamp((0.85 - m.dive) / 0.6, 0, 1) * Math.PI) * 0.6;
      return;
    }
    r.rotation.z = 0;
    turnTo(k, m.dx, m.dz, ease(14, dt));
    if (ph === "goal" && scorer && m.side === scorer.side && tm > 0.4) return party(k, t + m.wob);
    if (sp > 0.7) k.run(m.run, clamp(sp / 6, 0.4, 1));
    else idle(k, t + m.wob);
    if (m.kick > 0) {
      const s = 1 - m.kick / 0.32;
      k.legs[1].rotation.x = s < 0.4 ? lerp(-0.9, 1.5, s / 0.4) : lerp(1.5, 0, (s - 0.4) / 0.6);
      k.shins[1].rotation.x = s < 0.3 ? -1.2 : -0.1;
      k.arms[0].rotation.set(0.9, 0, -0.9);
      k.arms[1].rotation.set(-0.7, 0, 0.6);
    }
    if (!m.n && owner === m) {
      k.arms.forEach((q, i) => q.rotation.set(1.15, 0, (i ? -1 : 1) * 0.25));
      k.fore.forEach((f) => (f.rotation.x = 0.5));
    }
  }

  return {
    reset,
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      cheer = Math.max(0, cheer - dt);
      ripT += dt;
      if (over) return;
      tm += dt;
      if (ph === "kick") {
        for (const m of men) m.vx = m.vz = 0;
        if (tm > (t < 3 ? 1.6 : 0.9)) {
          ph = "play";
          tm = 0;
          owner = last = men.find((m) => m.side === turn && m.n === 4)!;
          think = 0.6;
          pilots.forEach((p) => (p.btn = p.pass = true));
          if (live()) h.sound.tone(2100, 0.35, { type: "square", vol: 0.05 });
        }
      } else if (ph === "play") {
        const was = clock;
        if (!golden) clock = Math.max(0, clock - dt);
        if (live() && clock <= 10 && Math.ceil(was) !== Math.ceil(clock) && clock > 0) h.sound.tone(880, 0.08, { type: "square", vol: 0.05 });
        step(dt);
        if (ph === "play" && clock <= 0 && !golden) {
          if (us !== them) {
            if (live()) h.sound.tone(2100, 0.9, { type: "square", vol: 0.05 });
            finish();
          } else {
            golden = true;
            shout("Next goal wins!", "#ffd23f", 1.8);
          }
        }
      } else if (ph === "goal") {
        // The ball settles in the net while they celebrate.
        v.y -= 11 * dt;
        b.addScaledVector(v, dt);
        const s = Math.sign(b.x);
        if (Math.abs(b.x) > L + 1.3) {
          b.x = s * (L + 1.3);
          v.x *= -0.12;
          v.z *= 0.4;
        }
        b.z = clamp(b.z, -GW + BR, GW - BR);
        if (b.y < BR) {
          b.y = BR;
          v.y = Math.abs(v.y) * 0.4;
          v.x *= 0.9;
          v.z *= 0.9;
        }
        for (const m of men) {
          if (scorer && m.side === scorer.side && m.n) goTo(m, scorer.x + (m === scorer ? 0 : Math.cos(m.n * 1.6) * 1.3), scorer.z + (m === scorer ? 0 : Math.sin(m.n * 1.6) * 1.3), 5, dt, 0.3);
          else drive(m, 0, 0, 0, dt);
          m.slide = m.down = m.dive = 0;
          m.x += m.vx * dt;
          m.z += m.vz * dt;
        }
        if (tm > 2.9) {
          if (golden) finish();
          else kickoff(scorer!.side > 0 ? -1 : 1);
        }
      }
      h.score(us * 100);
      const s = Math.ceil(clock);
      h.stat(golden ? "Golden goal" : `${us}-${them} · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
    },
    draw(dt) {
      const e = Math.min(dt || 0.016, 1 / 30);
      crowd.draw(e);
      camera(ease(ph === "goal" ? 3 : 4.5, e));
      men.forEach((m) => pose(m, e));
      ballM.position.copy(b);
      ballM.rotation.x += v.z * e * 3;
      ballM.rotation.z -= v.x * e * 3;
      const sp = Math.hypot(v.x, v.z);
      if (!owner && sp > 9 && ph === "play") trail.unshift(b.clone());
      else trail.pop();
      if (trail.length > 16) trail.pop();
      trail.forEach((p, i) => trailM.setMatrixAt(i, m4.compose(p, q0, tmp.setScalar(Math.max(0.01, 1 - i / 16)))));
      trailM.count = trail.length;
      trailM.instanceMatrix.needsUpdate = true;
      const on = live() && ph !== "goal" && ph !== "end" && !h.auto;
      const me = P1.me;
      tri.visible = tri1.visible = false;
      (ring.material as THREE.MeshBasicMaterial).color.set(h.duo ? COL[0] : "#ffd23f");
      (dirM.material as THREE.MeshBasicMaterial).color.set(h.duo ? COL[0] : "#ffd23f");
      pilots.forEach((p, i) => {
        const [r, a, q, d] = i ? [ring2, tri2, pass2, dir2] : [ring, h.duo ? tri1 : tri, passM, dirM], m = p.me, up = on && (!i || h.duo), own = up && owner === m;
        r.visible = a.visible = up;
        r.position.set(m.x, 0.03, m.z);
        a.position.set(m.x, 2.45 + Math.sin(t * 6) * 0.08, m.z);
        a.rotation.y = t * 2;
        q.visible = own && !!p.passTo;
        if (p.passTo) q.position.set(p.passTo.x, 0.03, p.passTo.z);
        d.visible = own;
        d.position.set(m.x, 0.03, m.z);
        d.rotation.y = Math.atan2(-m.dx, -m.dz);
      });
      if (ripT < 1.6) {
        const bp = nets[ripS > 0 ? 1 : 0].geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < bp.count; i++) {
          const x = bp.getX(i) * -ripS, y = bp.getY(i), r = Math.hypot(x - ripZ, y);
          bp.setZ(i, -0.7 * clamp((GW - Math.abs(x)) * 1.4, 0, 1) * Math.exp(-r) * Math.exp(-ripT * 2.6) * Math.cos(ripT * 11 - r * 2.2));
        }
        bp.needsUpdate = true;
      }
      st.follow(b.x * 0.7, 0, 0);
      st.render(dt);

      ui.clear(dt);
      if (h.phase === "ready" || h.clean) return;
      const g = ui.g, w = ui.w, H = ui.h, bw = Math.min(380, w - 24), x0 = (w - bw) / 2, y0 = 60, c = w / 2;
      rr(g, x0, y0, bw, 46, 14);
      g.fillStyle = "rgba(20,16,40,.84)";
      g.fill();
      for (const [x, k] of [[x0 + 18, mine()], [x0 + bw - 18, rival()]] as [number, [string, string]][]) {
        disc(g, x, y0 + 23, 9, k[1]);
        disc(g, x, y0 + 23, 7, k[0]);
      }
      label(g, h.duo ? "P1" : "YOU", x0 + 34, y0 + 24, 19, "#ffffff", "", "left");
      label(g, h.duo ? "P2" : T().short, x0 + bw - 34, y0 + 24, 19, "#ffffff", "", "right");
      rr(g, c - 78, y0 + 5, 156, 36, 10);
      g.fillStyle = "rgba(255,255,255,.12)";
      g.fill();
      label(g, `${us}`, c - 56, y0 + 25, 28, "#ffd23f", "");
      label(g, `${them}`, c + 56, y0 + 25, 28, "#ffffff", "");
      const s = Math.ceil(clock);
      label(g, golden ? "GOLD" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, c, y0 + 24, 18, clock < 10 ? "#ff8a8a" : "#dfe5ff", "");
      if (bigT > 0) {
        const z = big.length < 8 ? 1 : 0.55, pop = 1 + clamp((bigT - 1.5) * 2, 0, 0.5);
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, c, H * 0.35, Math.min(96, w * 0.2) * z * pop, bigC);
        g.globalAlpha = 1;
      }
      if (!on) return;
      for (const { me, charge } of h.duo ? pilots : [P1]) if (charge >= 0) {
        v3.set(me.x, 2.9, me.z).project(st.cam);
        meter(ui, (v3.x * 0.5 + 0.5) * w - 38, (0.5 - v3.y * 0.5) * H - 8, 76, 14, charge, charge > 0.95 ? "#ff5a36" : charge > 0.6 ? "#2fd36b" : "#ffd23f");
      }
      if (h.duo) {
        pilots.forEach((p) => {
          const own = owner === p.me;
          p.seat.draw(ui, h.input, own ? "Shoot" : "Tackle", own ? "Pass" : "Switch");
        });
        if (!h.input.touch && clock > TIME - 12) {
          label(g, `${NAME[0]}: WASD, F shoot, G pass`, 20, H - 28, Math.min(20, w * 0.022), "#ffffff", undefined, "left");
          label(g, `${NAME[1]}: arrows, L shoot, K pass`, w - 20, H - 28, Math.min(20, w * 0.022), "#ffffff", undefined, "right");
        }
      } else if (h.input.touch) {
        const { x: sx, z: sz } = P1;
        const bx = stick?.x ?? 84, by = stick?.y ?? H - 92;
        g.globalAlpha = stick ? 0.4 : 0.22;
        disc(g, bx, by, 54, "#ffffff");
        g.globalAlpha = stick ? 0.95 : 0.5;
        disc(g, bx + (tall() ? sz : sx) * 36, by + (tall() ? -sx : sz) * 36, 25, "#ffffff");
        g.globalAlpha = 0.92;
        const own = owner === me;
        for (const [x, y, r, s2, col, dn] of [[w - 70, H - 84, 44, own ? "Shoot" : "Tackle", "#ffd23f", P1.btn], [w - 160, H - 56, 33, own ? "Pass" : "Switch", "#ffffff", P1.pass]] as [number, number, number, string, string, boolean][]) {
          disc(g, x, y + 4, r, "rgba(20,16,40,.5)");
          disc(g, x, y + (dn ? 3 : 0), r, col);
          label(g, s2, x, y + (dn ? 3 : 0), r * 0.43, "#1a1626", "");
        }
        g.globalAlpha = 1;
      } else if (h.level < 3 && clock > TIME - 14) label(g, owner === me ? "Hold Space to shoot, X to pass" : "Space to slide in, X to switch player", c, H * 0.93, Math.min(21, w * 0.045));
    },
    revive() {
      // Half a minute more, all square.
      over = golden = false;
      them = us;
      clock = 30;
      kickoff(1);
    },
    poster() {
      kickoff(1);
      t = 2.35;
      cheer = 2;
      crowd.cheer = 2;
      const [k, d1, d2, s1] = [men[4], men[6], men[7], men[5]];
      men.forEach((m) => (m.x = m.side * -30));
      const set = (m: Man, x: number, z: number, dx: number, dz: number) => {
        Object.assign(m, { x, z, dx, dz, vx: dx * 6, vz: dz * 6 });
        m.k.root.rotation.y = Math.atan2(-dx, -dz);
      };
      set(k, 13.2, 1.1, 0.96, -0.25);
      set(d1, 11.6, -0.7, 0.8, 0.5);
      set(d2, 11.9, 2.9, 0.9, -0.6);
      set(s1, 17.4, -4.2, -1, 0);
      set(men[2], 9, -3.4, 1, 0);
      set(men[3], 9.4, 4.4, 1, -0.2);
      set(men[8], 10.6, 4.9, 1, -0.2);
      
      k.kick = 0.2;
      k.run = 1;
      b.set(14.3, 0.62, 0.55);
      v.set(16, 3, -4);
      trail = [];
      for (let i = 0; i < 9; i++) trail.push(new THREE.Vector3(14.3 - i * 0.13, 0.62 - i * 0.035, 0.55 + i * 0.035));
      ph = "play";
      this.draw(0);
      st.bits.update(9);
      for (let i = 0; i < 26; i++) st.bits.one(13.8 + rand(-0.5, 0.4), rand(0.05, 0.6), 0.8 + rand(-0.4, 0.5), 0, 0, 0, pick(["#7fdc6a", "#4bb34b", "#ffffff"]), rand(0.04, 0.1), 2, 0);
      st.bits.update(0);
      ring.visible = tri.visible = passM.visible = dirM.visible = false;
      ballM.scale.setScalar(1.25);
      const f = st.cam.fov;
      st.cam.fov = 40;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(17.4, 1.0, 3.3);
      st.cam.lookAt(13.3, 1.15, 0.6);
      st.follow(13, 0, 0);
      st.r.render(S, st.cam);
      ballM.scale.setScalar(1);
      st.cam.fov = f;
      st.cam.updateProjectionMatrix();
      ui.clear(0);
    },
    resize(w, hh, dp) {
      st.resize(w, hh, dp);
      ui.resize(w, hh, dp);
      if (men.length) camera(1);
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
}
