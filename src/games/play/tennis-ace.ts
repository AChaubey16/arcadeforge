import { Kid, THREE, bake, ball, box, cyl, light, mat, mesh, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { racketGeo } from "../kit/gear";
import { Crowd, boards, crouch, floodlight, idle, net, outfit, party, stand } from "../kit/stadium";
import { disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { COL, NAME, Seat, other, type Who } from "../kit/duo";
import { TAU, clamp, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 116, root: 43, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 4, 2, -1, 4, -1, 5, 4, -1, 2, -1, 0, 2, -1, -1] };

const HW = 4.1, HL = 11.9, G = 13, REACH = 12.6;
/** Court, surround, sky top, sky low. */
const COURT: [string, string, string, string][] = [["#2f6fc4", "#2f9a62", "#2a7bd8", "#cfeaff"], ["#c8683c", "#a8502c", "#3a7bd0", "#ffe0b8"], ["#4fa84a", "#3b8a3c", "#3f9ae8", "#e4f6e0"], ["#5a4bc0", "#2c2a68", "#141a4a", "#6a4a9a"]];
const KIT: Record<string, [string, string, string]> = { classic: ["#ffffff", "#2f8bff", "#ff5a36"], coral: ["#ff6a5a", "#ffffff", "#2a2638"], lime: ["#b8e83a", "#2a2638", "#ffffff"], gold: ["#ffc933", "#ffffff", "#8a3ffc"] };
const FOES: [string, string, number][] = [["Rosie", "#ff8ab8", 0.1], ["Archie", "#8fb04a", 0.2], ["Nell", "#ffb13a", 0.3], ["Fergus", "#2fa8a0", 0.4], ["Ines", "#c85ae0", 0.5], ["Theo", "#e0483f", 0.58], ["Sloane", "#3a6ad8", 0.66], ["Bram", "#5d6478", 0.75], ["Vesna", "#2c2f4a", 0.84], ["The Wall", "#17161f", 0.94]];
const PTS = ["0", "15", "30", "40"];
interface Side { k: Kid; r: THREE.Group; x: number; tx: number; sw: number; hand: 1 | -1; ph: number }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#2a7bd8", "#cfeaff"], fog: [70, 150], fov: 36, sun: { dir: [-10, 18, 8], area: 19, power: 2.7, color: "#fff0d0" }, ambient: { sky: "#e8f1ff", ground: "#7fa88a", power: 1.9 }, bloom: 0.15 }), st = v.st, S = st.scene;
  const courtM = new THREE.MeshStandardMaterial({ roughness: 0.8, color: "#2f6fc4" }), outM = new THREE.MeshStandardMaterial({ roughness: 0.9, color: "#2f9a62" }), grain = tex(256, 256, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = i % 2 ? "rgba(0,0,0,.05)" : "rgba(0,0,0,.02)";
      g.fillRect((i * 71.3) % 256, (i * 43.7) % 256, 2, 2);
    }
  }, 6, 12);
  courtM.map = outM.map = grain;
  const floor = (w: number, d: number, y: number, m: THREE.Material) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
    f.position.y = y;
    f.receiveShadow = true;
    S.add(f);
  };
  floor(40, 52, 0, outM);
  floor(HW * 2 + 2.7, HL * 2, 0.008, courtM);
  const ln = (w: number, d: number, x: number, z: number) => box(w, 0.012, d, "#ffffff", [x, 0.016, z]), D = HW + 1.35;
  S.add(mesh(bake([ln(0.07, HL * 2, -HW, 0), ln(0.07, HL * 2, HW, 0), ln(0.07, HL * 2, -D, 0), ln(0.07, HL * 2, D, 0), ln(D * 2, 0.11, 0, HL), ln(D * 2, 0.11, 0, -HL), ln(HW * 2, 0.07, 0, 6.4), ln(HW * 2, 0.07, 0, -6.4), ln(0.07, 12.8, 0, 0), ln(0.07, 0.3, 0, HL - 0.15), ln(0.07, 0.3, 0, 0.15 - HL)]), mat.solid, false, true));
  const n1 = net(D * 2 + 0.9, 0.95, 0.12);
  n1.position.set(0, 0.5, 0);
  S.add(n1, mesh(bake([soft(D * 2 + 0.9, 0.11, 0.05, 0.02, "#ffffff", [0, 0.99, 0]), cyl(0.06, 0.06, 1.1, 12, "#2b3152", [-D - 0.45, 0.55, 0]), cyl(0.06, 0.06, 1.1, 12, "#2b3152", [D + 0.45, 0.55, 0]), box(0.07, 0.95, 0.02, "#ffffff", [0, 0.48, 0])])));
  // Umpire chair and benches.
  S.add(mesh(bake([box(0.08, 2, 0.08, "#8a5a34", [-7.1, 1, -0.4]), box(0.08, 2, 0.08, "#8a5a34", [-7.1, 1, 0.4]), box(0.08, 2, 0.08, "#8a5a34", [-7.9, 1, -0.4]), box(0.08, 2, 0.08, "#8a5a34", [-7.9, 1, 0.4]), soft(0.9, 0.12, 0.95, 0.04, "#2f8b5a", [-7.5, 2.05, 0]), soft(0.12, 0.8, 0.95, 0.04, "#2f8b5a", [-7.95, 2.5, 0]), ...[3, -3].map((z) => soft(0.6, 0.45, 2.2, 0.06, "#b9c4dc", [-8, 0.24, z]))])));
  const crowd = new Crowd(), ad = boards();
  for (const [w, x, z, r, n] of [[30, 0, -19, 0, 1], [40, -14.5, -1, Math.PI / 2, 2], [40, 14.5, -1, -Math.PI / 2, 3]]) {
    const q = stand(crowd, w, 9, n, { ad, trim: "#2f6fc4" });
    q.position.set(x, 0, z);
    q.rotation.y = r;
    S.add(q);
  }
  for (const s of [-1, 1]) {
    const f = floodlight(19);
    f.position.set(s * 17, 0, -21);
    f.rotation.y = -s * 0.5;
    S.add(f);
  }
  const ballM = mesh(bake([ball(0.13, "#d8f02a", [0, 0, 0], undefined, 18)]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: "#8a9a10", emissiveIntensity: 0.5 })), shadow = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.4, depthWrite: false })), spot = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2), light("#ffe14a", { transparent: true, opacity: 0.9, depthWrite: false })), tm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), light("#f4ff9a", { transparent: true, opacity: 0.4 }), 16), m4 = new THREE.Matrix4();
  tm.frustumCulled = false;
  S.add(ballM, shadow, spot, tm);
  let sides: [Side, Side] | null = null, shown = "";
  const lv = () => clamp(h.level || 1, 1, 10), foe = () => FOES[lv() - 1];
  function people() {
    const key = `${h.skin}${lv()}${h.duo}`;
    if (key === shown) return;
    shown = key;
    sides?.forEach((s) => S.remove(s.k.root));
    const mk = (who: Who): Side => {
      const c = h.duo ? [COL[who], "#ffffff", "#ffffff"] : who ? [foe()[1], "#ffffff", "#ffffff"] : KIT[h.skin] ?? KIT.classic, k = new Kid(outfit(c[0], c[1], c[0] === "#ffffff" ? "#3a4468" : "#f4f6fc", who ? lv() : 0)), r = new THREE.Group();
      r.add(mesh(racketGeo(c[2] === "#ffffff" ? "#ffd23f" : c[2], "#23212e"), mat.gloss));
      r.position.set(0, -0.3, 0);
      r.rotation.x = -1.57;
      k.fore[1].add(r);
      k.root.position.set(0, 0, who ? -REACH : REACH);
      k.root.rotation.y = who ? Math.PI : 0;
      S.add(k.root);
      return { k, r, x: 0, tx: 0, sw: 9, hand: 1, ph: 0 };
    };
    sides = [mk(0), mk(1)];
    const [a, b, c, d] = COURT[h.duo ? 0 : (lv() - 1) % COURT.length];
    courtM.color.set(a);
    outM.color.set(b);
    st.setSky(c, d);
  }
  /** One flight: from a racket, one bounce, and on past the other baseline. */
  interface Shot { x0: number; y0: number; z0: number; x: number; z: number; T: number; cx: number; cz: number; cy: number; Tc: number; by: Who; out: boolean; net: boolean; serve: boolean }
  const seats = [new Seat(0), new Seat(1)];
  let shot: Shot | null = null, s = 0, phase: "serve" | "rally" | "point" | "over" = "serve", tp = 0, t = 0, server: Who = 0, points: [number, number] = [0, 0], games: [number, number] = [0, 0], lost = 0, bx = 0, by = 1, bz = REACH, aim: { x: number; z: number; q: number } | null = null, rally = 0, bounced = false, trail: THREE.Vector3[] = [], botAim = 0, note = "", noteT = 0, flash = 0, fault = 0, decided = false, will = true;
  const human = (w: Who) => !h.auto && (h.duo || w === 0), sgn = (w: Who) => (w ? -1 : 1);
  function hit(w: Who, x: number, z: number, pace: number, serve = false) {
    const me = sides![w], y0 = serve ? 2.5 : clamp(by, 0.6, 1.6), z0 = bz, x0 = bx;
    const d = Math.hypot(x - x0, z - z0);
    const T = clamp(d / lerp(13, 21, pace), 0.5, 1.7) * (serve ? 0.86 : 1);
    // After the bounce the ball keeps its line but loses some speed.
    const vx = ((x - x0) / T) * 0.72, vz = ((z - z0) / T) * 0.72, cz = -sgn(w) * REACH, Tb = Math.max(0.12, Math.abs(cz - z) / Math.abs(vz)), up = clamp(G * T * 0.36, 2.6, 5.2);
    shot = { x0, y0, z0, x, z, T, cx: x + vx * Tb, cz, cy: clamp(up * Tb - 0.5 * G * Tb * Tb, 0.45, 2.2), Tc: T + Tb, by: w, out: Math.abs(x) > HW + 0.1 || Math.abs(z) > HL + 0.1, net: false, serve };
    // Does it clear the net?
    const kn = (0 - z0) / (z - z0), yn = y0 + (0.06 - y0) * kn + 0.5 * G * T * T * kn * (1 - kn);
    if (yn < 1.06) shot.net = true;
    s = 0;
    bounced = false;
    aim = null;
    trail = [];
    me.sw = 0;
    rally++;
    botAim = rand(-1, 1);
    decided = false;
    h.sound.noise(0.05, { f: 1300 + pace * 900, type: "bandpass", q: 1.5, vol: 0.5 });
    h.sound.tone(300 + pace * 160, 0.07, { type: "triangle", vol: 0.3, to: 170 });
    if (pace > 0.8) {
      st.shake = 0.07;
      st.bits.burst(bx, by, bz, ["#ffffff", "#f4ff9a"], 8, 3, 0.07, 0.35, 2);
    }
    const o = sides![other(w)];
    o.tx = clamp(shot.cx - 0.5 * o.hand, -6.5, 6.5);
  }
  const say = (q: string) => {
    note = q;
    noteT = 1.1;
  };
  function point(w: Who, why: string) {
    phase = "point";
    tp = 0;
    const o = other(w);
    points[w]++;
    if (!h.duo && w === 1) lost++;
    say(why);
    crowd.cheer = 1.3;
    h.sound.noise(0.9, { f: 800, to: 1300, type: "bandpass", q: 0.7, vol: 0.2 });
    if (w === 0 && !h.duo) h.coin(rally > 7 ? 2 : 1);
    if (points[w] >= 4 && points[w] - points[o] >= 2) {
      games[w]++;
      points = [0, 0];
      server = other(server);
      note = h.duo ? `Game, ${NAME[w]}!` : w ? `Game to ${foe()[0]}` : "Your game!";
      noteT = 1.8;
      h.sound.winner();
      crowd.cheer = 2.5;
      if (games[w] === 2) phase = "over";
    } else if (points[0] >= 3 && points[1] >= 3 && points[0] === points[1]) points = [3, 3];
  }
  function serveUp() {
    phase = "serve";
    tp = 0;
    rally = 0;
    shot = null;
    aim = null;
    trail = [];
    const w = server, right = (points[0] + points[1]) % 2 === 0 ? 1 : -1, q = sides![w], o = sides![other(w)];
    q.x = q.tx = right * sgn(w) * 1.1;
    o.tx = -right * sgn(w) * 2.2;
    bx = q.x + 0.3 * sgn(w);
    bz = sgn(w) * (HL + 0.25);
    by = 1.2;
    botAim = rand(-1, 1);
    will = true;
  }
  /** Read a player's wish: where to put the next ball. */
  function wish(w: Who): { x: number; z: number } | null {
    const i = h.input, far = -sgn(w);
    if (h.duo) {
      const q = seats[w];
      return q.aHit ? { x: q.x * 3.3, z: far * (q.y * sgn(w) > 0.4 ? 4 : 9.8) } : null;
    }
    if (i.hit("Space", "Enter")) return { x: i.axis * 3.35, z: far * (i.held("ArrowDown", "KeyS") ? 3.8 : 10) };
    if (i.pressed) {
      const p = v.pick(i.x, i.y);
      if (i.touch && p.z > -1) return { x: clamp(((i.x / h.w) * 2 - 1) * 5, -3.6, 3.6), z: far * 9.5 };
      return { x: clamp(p.x, -4.6, 4.6), z: clamp(p.z, -12.8, -2.4) };
    }
    return null;
  }
  function serveStep() {
    const w = server, q = sides![w], bs = -Math.sign(q.x || 1);
    // Toss goes up, then meet it at the top.
    const toss = tp < 0.7 ? 0 : (tp - 0.7) / 0.95, y = 1.3 + Math.sin(clamp(toss, 0, 1) * Math.PI) * 1.75;
    by = tp < 0.7 ? 1.2 : y;
    bx = q.x + 0.28 * sgn(w);
    bz = sgn(w) * (HL + 0.25);
    const top = 0.7 + 0.475;
    let go: { e: number; x: number | null } | null = null;
    if (human(w)) {
      const a = wish(w);
      if (a && tp > 0.72) go = { e: tp - top, x: a.x };
      else if (tp > 1.64) {
        tp = 0;
        say("Hit it at the top");
      }
    } else if (tp > top + botAim * 0.06) go = { e: botAim * 0.06, x: null };
    if (!go) return;
    const g = 1 - clamp(Math.abs(go.e) / 0.34, 0, 1), sk = w && !h.duo ? foe()[2] : 0.5, wide = go.x === null ? rand(0.6, 3.4) : clamp(Math.abs(go.x), 0.5, 3.7), bad = g < 0.25 && Math.random() < 0.5 - fault;
    by = 2.5;
    q.hand = 1;
    hit(w, bs * wide, -sgn(w) * (bad ? 7.3 : lerp(4.6, 6, g)), go.x === null ? 0.25 + sk * 0.7 : 0.25 + g * 0.75, true);
    phase = "rally";
    if (human(w) && g > 0.85) say("Great serve");
  }
  function rallyStep(dt: number) {
    const q = shot!, w = other(q.by), me = sides![w], left = q.Tc - s;
    // Flight.
    if (s <= q.T) {
      const k = s / q.T;
      bx = lerp(q.x0, q.x, k);
      bz = lerp(q.z0, q.z, k);
      by = Math.max(0.1, q.y0 + (0.12 - q.y0) * k + 0.5 * G * q.T * q.T * k * (1 - k));
      if (q.net && Math.sign(bz) !== Math.sign(q.z0)) {
        by = 0.5;
        bz = Math.sign(q.z0) * 0.25;
        shot = null;
        h.sound.noise(0.1, { f: 420, vol: 0.3 });
        if (q.serve && fault < 0.4) return again();
        fault = 0;
        return point(w, "Into the net");
      }
    } else {
      const u = s - q.T, up = clamp(G * q.T * 0.36, 2.6, 5.2), k = u / (q.Tc - q.T);
      if (!bounced) {
        bounced = true;
        h.sound.tone(190, 0.05, { type: "sine", vol: 0.3, to: 110 });
        st.bits.burst(q.x, 0.08, q.z, ["#ffffff", "#e8e0c0"], 5, 1.6, 0.07, 0.35, 4);
        if (q.out || (q.serve && Math.abs(q.z) > 6.5)) {
          shot = null;
          if (q.serve && fault < 0.4) return again();
          fault = 0;
          return point(w, "Out!");
        }
        fault = 0;
      }
      bx = lerp(q.x, q.cx, k);
      bz = lerp(q.z, q.cz, k);
      by = Math.max(0.1, 0.12 + up * u - 0.5 * G * u * u);
    }
    // Early taps are kept and played when the ball arrives.
    if (human(w) && !aim && left > -0.13 && left < 0.95) {
      const a = wish(w);
      if (a) aim = { ...a, q: 1 - clamp((Math.abs(left) - 0.07) / 0.42, 0, 1) };
    }
    if (!human(w) && left <= 0.02 && !aim) {
      const sk = h.auto ? 0.6 : foe()[2];
      if (!decided) {
        decided = true;
        // Long rallies and wide balls wear the computer down.
        const run = Math.abs(me.x - me.tx), miss = (1 - sk) * 0.24 + Math.min(0.55, Math.max(0, rally - 2) * 0.035) * (1 - sk * 0.4) + clamp(run - 0.35, 0, 1) * 0.35;
        will = Math.random() > miss * 0.8;
        const o = sides![other(w)], away = o.x > 0 ? -1 : 1, x = (Math.random() < 0.35 + sk * 0.5 ? away : -away) * rand(0.8, lerp(2.2, 3.6, sk)), e = Math.random() < miss * 0.5 ? 1.8 : 0.15;
        aim = { x: x + rand(-e, e), z: -sgn(w) * (Math.random() < 0.1 ? 4 : rand(8, 10.8)) + rand(-e, e), q: rand(0.35, 0.55 + sk * 0.5) };
      }
    }
    const gap = Math.abs(q.cx - me.x - 0.5 * me.hand), can = gap < 1.25;
    if (left <= 0 && aim && will && can) {
      const good = aim.q * clamp(1.35 - gap * 0.55, 0.4, 1), e = (1 - good) * 0.9;
      bx = q.cx;
      by = q.cy;
      bz = q.cz;
      if (human(w)) {
        flash = good;
        say(good > 0.86 ? "Perfect!" : good > 0.5 ? "Good" : "Late");
      }
      return hit(w, aim.x + rand(-e, e), aim.z + rand(-e, e) * 0.8, 0.15 + good * 0.8);
    }
    s += dt;
    if (left < -0.3) {
      const own = q.by;
      shot = null;
      point(own, rally === 1 ? "Ace!" : can ? (h.duo || w === 0 ? "Too late" : "Winner!") : "Winner!");
    }
  }
  function again() {
    fault = 0.5;
    say("Fault. Second serve");
    phase = "point";
    tp = 0.4;
  }
  function pose(w: Who, dt: number) {
    const q = sides![w], k = q.k, mv = q.tx - q.x, sp = Math.abs(mv) > 0.08 ? clamp(mv * 7, -(h.duo ? 6.4 : w ? 5 + foe()[2] * 2 : 6.6), h.duo ? 6.4 : w ? 5 + foe()[2] * 2 : 6.6) : 0, d = sgn(w);
    q.x += sp * dt;
    q.ph += dt * (5 + Math.abs(sp) * 1.5);
    q.sw += dt;
    k.root.position.set(q.x, 0, d * REACH + (phase === "serve" && server === w ? -d * 0.35 : 0));
    k.legs.forEach((l) => (l.position.y = 0.74));
    k.body.rotation.set(0, 0, 0);
    k.head.rotation.set(0, 0, 0);
    if (phase === "over" || (phase === "point" && noteT > 0 && games[w] > games[other(w)] && /ame/.test(note))) party(k, t);
    else if (Math.abs(sp) > 1) k.run(q.ph, clamp(Math.abs(sp) / 6, 0.4, 1));
    else if (phase === "rally") crouch(k, t + w, 0.55);
    else idle(k, t + w);
    k.root.rotation.y = (w ? Math.PI : 0) + (Math.abs(sp) > 1 ? -Math.sign(sp) * 0.5 * (w ? -1 : 1) : 0);
    // Forehand or backhand, whichever side the ball comes to.
    const coming = shot && shot.by !== w, pre = coming ? clamp(1 - (shot!.Tc - s) / 0.45, 0, 1) : 0;
    if (coming) q.hand = (shot!.cx - q.x) * d >= -0.1 ? 1 : -1;
    const f = clamp(q.sw / 0.3, 0, 1), swing = q.sw < 0.45;
    if (phase === "serve" && server === w) {
      const u = clamp((tp - 0.6) / 0.5, 0, 1);
      k.arms[0].rotation.set(lerp(0.6, 2.9, u), 0, -0.1);
      k.arms[1].rotation.set(lerp(0.4, 3.9, u), 0, 0.3);
      k.fore[1].rotation.x = lerp(0.4, 1.7, u);
    } else if (swing && rally === 1) {
      k.arms[1].rotation.set(lerp(3.6, 0.5, f), 0, 0.2);
      k.fore[1].rotation.x = 0.15;
      k.body.rotation.x = -0.35 * Math.sin(f * Math.PI);
    } else if (swing || pre > 0) {
      const a = swing ? lerp(-1.25, 1.5, f) : lerp(0, -1.25, pre);
      k.body.rotation.y = -a * 0.55 * q.hand;
      k.arms[1].rotation.set(1.25, 0, q.hand > 0 ? 1.15 - (a + 1.25) * 0.55 : -0.9 + (a + 1.25) * 0.6);
      k.fore[1].rotation.x = 0.25;
      k.arms[0].rotation.set(0.9, 0, -0.5);
    } else k.fore[1].rotation.x = Math.max(0.7, k.fore[1].rotation.x);
  }
  function frame() {
    const tall = h.h > h.w;
    v.fit([[-5.2, 0, 13.6], [5.2, 0, 13.6], [-5.4, 0, -12.6], [5.4, 0, -12.6], [0, 3.4, -12.6]], tall ? [0, 0.95, 1.25] : [0, 0.44, 1.3], { top: 70, bottom: h.duo && h.input.touch ? 70 : 12, side: 6 });
  }
  return {
    reset() {
      people();
      points = [0, 0];
      games = [0, 0];
      lost = fault = noteT = flash = 0;
      server = 0;
      crowd.cheer = 0;
      seats.forEach((q) => q.reset());
      sides!.forEach((q) => {
        q.x = q.tx = 0;
        q.sw = 9;
      });
      frame();
      serveUp();
    },
    update(dt) {
      t += dt;
      tp += dt;
      noteT -= dt;
      flash = Math.max(0, flash - dt * 2);
      if (h.duo) seats.forEach((q) => q.read(h.input, h.w, h.h));
      h.stat(h.duo ? `${games[0]} : ${games[1]}` : `Games ${games[0]}-${games[1]}`);
      if (phase === "serve") serveStep();
      else if (phase === "rally") rallyStep(dt);
      else if (phase === "point") {
        by = Math.max(0.12, by - dt * 3);
        if (tp > 1.15) serveUp();
      } else if (phase === "over" && tp > 1.7) {
        tp = -99;
        const w: Who = games[0] > games[1] ? 0 : 1, line = `${games[w]} games to ${games[other(w)]}`;
        if (h.duo) h.duel(w, line);
        else if (w === 0) h.win(games[1] ? 1 : lost <= 4 ? 3 : 2, "Match point, you win!");
        else h.over(`${foe()[0]} won ${line}`);
      }
      // Drift back to the middle after hitting.
      if (phase === "rally" && shot) {
        const q = sides![shot.by];
        if (q.sw > 0.35) q.tx = shot.x * -0.12;
      }
      pose(0, dt);
      pose(1, dt);
      ballM.position.set(bx, by, bz);
      ballM.rotation.x += dt * 14;
      shadow.position.set(bx, 0.022, bz);
      shadow.scale.setScalar(1 + by * 0.25);
      if (phase === "rally") {
        trail.unshift(new THREE.Vector3(bx, by, bz));
        trail.length = Math.min(16, trail.length);
      } else trail.pop();
      trail.forEach((p, i) => tm.setMatrixAt(i, m4.makeScale(1 - i / 17, 1 - i / 17, 1 - i / 17).setPosition(p)));
      tm.count = trail.length;
      tm.instanceMatrix.needsUpdate = true;
      // Where your shot will go, or where the ball will land on your side.
      const mine = phase === "rally" && shot && human(other(shot.by));
      spot.visible = !!mine;
      if (mine) {
        const on = !!aim;
        spot.position.set(on ? aim!.x : shot!.x, 0.03, on ? aim!.z : shot!.z);
        spot.scale.setScalar(1 + Math.sin(t * 10) * 0.1);
        (spot.material as THREE.MeshBasicMaterial).color.set(on ? "#8dff9a" : "#ffe14a");
      }
      crowd.draw(dt);
      st.follow(0, 0, 0);
    },
    draw(dt) {
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g, W = Math.min(330, o.w - 16), x = o.w / 2 - W / 2, y = 54, adv = points[0] > 3 || points[1] > 3;
        ([0, 1] as Who[]).forEach((w) => {
          const yy = y + w * 25, nm = h.duo ? NAME[w] : w ? foe()[0] : "You";
          rr(g, x, yy, W, 23, 8);
          g.fillStyle = INK;
          g.fill();
          disc(g, x + 14, yy + 12, 6, h.duo ? COL[w] : w ? foe()[1] : (KIT[h.skin] ?? KIT.classic)[1]);
          label(g, nm, x + 28, yy + 12.5, 15, "#ffffff", "", "left");
          if (server === w) disc(g, x + W - 104, yy + 12, 4.5, "#d8f02a");
          label(g, String(games[w]), x + W - 74, yy + 12.5, 17, "#ffffff", "");
          rr(g, x + W - 52, yy + 2, 48, 19, 6);
          g.fillStyle = "#ffd23f";
          g.fill();
          label(g, adv ? (points[w] > points[other(w)] ? "Ad" : points[w] === points[other(w)] ? "40" : "-") : PTS[points[w]], x + W - 28, yy + 12.5, 15, "#1a1626", "");
        });
        const need = phase === "rally" && shot && human(other(shot.by)) ? shot.Tc - s : phase === "serve" && human(server) && tp > 0.6 ? 1.175 - tp : -1;
        if (need > -0.1 && need < 0.95 && !aim) {
          // The ring closes as the ball comes within reach.
          const p = phase === "serve" ? v.at(bx, 3.05, bz) : v.at(shot!.cx, shot!.cy, shot!.cz), r = 15 + Math.max(0, need) * 74;
          g.lineWidth = 4;
          g.strokeStyle = need < 0.1 ? "#8dff9a" : "#ffffff";
          g.globalAlpha = clamp((0.95 - need) * 4, 0, 1);
          g.beginPath();
          g.arc(p.x, p.y, r, 0, TAU);
          g.stroke();
          g.lineWidth = 2;
          g.beginPath();
          g.arc(p.x, p.y, 15, 0, TAU);
          g.stroke();
          g.globalAlpha = 1;
        }
        if (noteT > 0 && !h.auto) {
          g.globalAlpha = clamp(noteT * 3, 0, 1);
          label(g, note, o.w / 2, o.h * 0.36, Math.min(40, o.w / 11) * (1 + flash * 0.15), flash > 0.8 ? "#8dff9a" : "#ffffff");
          g.globalAlpha = 1;
        }
        if (phase === "serve" && human(server) && games[0] + games[1] === 0 && points[0] + points[1] < 2 && !h.duo) label(g, h.input.touch ? "Tap the far side as the ring closes" : "Click where you want it, or Space", o.w / 2, o.h - 24, 16, "#ffe9a8");
        if (h.duo) seats.forEach((q) => q.draw(o, h.input, "Hit", ""));
      });
    },
    poster() {
      const q = sides![0];
      sides![1].k.root.visible = false;
      spot.visible = false;
      shot = null;
      rally = 3;
      q.x = q.tx = 0;
      q.sw = 0.1;
      q.hand = 1;
      phase = "rally";
      pose(0, 0);
      q.k.root.rotation.y = 2.5;
      q.k.head.rotation.y = -0.2;
      bx = -1.05;
      ballM.position.set(-1.0, 1.45, REACH + 0.95);
      ballM.scale.setScalar(1.25);
      shadow.visible = false;
      tm.count = 0;
      st.cam.clearViewOffset();
      st.cam.fov = 38;
      st.cam.position.set(-0.55, 1.25, REACH + 3.4);
      st.cam.lookAt(-0.3, 1.22, REACH);
      st.cam.updateProjectionMatrix();
      const f = st.scene.fog as THREE.Fog;
      f.near = 70;
      f.far = 150;
      st.follow(0, 0, REACH);
      v.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      frame();
    },
    destroy: () => v.destroy(),
  };
}
