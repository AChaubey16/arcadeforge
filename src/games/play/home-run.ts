import { Kid, THREE, bake, ball, box, cyl, light, mat, mesh, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { batGeo } from "../kit/gear";
import { Crowd, boards, crouch, floodlight, idle, outfit, party, reach, stand } from "../kit/stadium";
import { disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 120, root: 41, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, 4, -1, 5, -1, 4, 2, 0, -1, 2, 4, 2, -1, 0, -1] };

const KIT: Record<string, [string, string, string]> = { classic: ["#f6f4ee", "#d8323c", "#d9a05e"], navy: ["#25407f", "#ffffff", "#c98a4a"], lime: ["#1f9a5a", "#ffd23f", "#2a2638"], gold: ["#ffc933", "#2a2638", "#f4f0e6"] };
const ARMS: [string, string][] = [["Slow Joe", "#3a7bd8"], ["Biscuit", "#e88a2a"], ["Pepper", "#c8323c"], ["Lefty Lou", "#1f9aa8"], ["Dutch", "#5d6478"], ["Rattler", "#7a9a2a"], ["Ghost", "#8a7fc8"], ["Magpie", "#2c2f4a"], ["The Dentist", "#12a878"], ["Whistler", "#b84a8a"], ["Big Thunder", "#4a2f7a"], ["Zero", "#17161f"]];
const NEED = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], PITCHES = 10, FENCE = 63, G = 20, MOUND = -18.4;
type Kind = "Fastball" | "Curveball" | "Slider" | "Changeup" | "Sinker";

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#1f3f9a", "#ffb98a"], fog: [120, 260], fov: 44, sun: { dir: [16, 20, 10], area: 20, power: 2.6, color: "#ffe6c0" }, ambient: { sky: "#e4ecff", ground: "#7aa86a", power: 1.9 }, bloom: 0.2 }), st = v.st, S = st.scene;
  const turf = tex(1024, 1024, (g) => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      g.fillStyle = (i + j) % 2 ? "#4aa84e" : "#419b47";
      g.fillRect(i * 64, j * 64, 64, 64);
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,40,0,.07)";
      g.fillRect((i * 379.7) % 1024, (i * 211.3) % 1024, 2, 5);
    }
  }, 2, 2);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(190, 190).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95 }));
  lawn.receiveShadow = true;
  lawn.position.z = -40;
  S.add(lawn);
  const dirt = "#c98a5a", ring: THREE.BufferGeometry[] = [cyl(4.3, 4.3, 0.04, 40, dirt, [0, 0.01, 0]), cyl(2.7, 2.9, 0.34, 32, dirt, [0, 0.12, MOUND]), box(0.9, 0.05, 0.22, "#ffffff", [0, 0.31, MOUND])];
  // Infield path: the diamond turned on its corner.
  const B = 27.4 / Math.SQRT2;
  for (const [x, z, a] of [[B / 2, -B / 2, -Math.PI / 4], [-B / 2, -B / 2, Math.PI / 4], [B / 2, -B * 1.5, Math.PI / 4], [-B / 2, -B * 1.5, -Math.PI / 4]]) ring.push(box(2.3, 0.03, 27, dirt, [x, 0.012, z], [0, a, 0]));
  for (const [x, z] of [[B, -B], [0, -B * 2], [-B, -B]]) ring.push(cyl(3.1, 3.1, 0.035, 30, dirt, [x, 0.013, z]), soft(0.8, 0.14, 0.8, 0.05, "#ffffff", [x, 0.08, z], [0, Math.PI / 4, 0]));
  for (const s of [-1, 1]) ring.push(box(0.13, 0.02, 90, "#ffffff", [s * 31.8, 0.035, -31.8], [0, s * -Math.PI / 4, 0]), box(0.08, 0.02, 2.5, "#ffffff", [s * 0.72, 0.045, 0.1]), box(0.08, 0.02, 2.5, "#ffffff", [s * 1.95, 0.045, 0.1]), box(1.3, 0.02, 0.08, "#ffffff", [s * 1.33, 0.045, 1.35]), box(1.3, 0.02, 0.08, "#ffffff", [s * 1.33, 0.045, -1.15]));
  ring.push(box(0.5, 0.05, 0.28, "#ffffff", [0, 0.05, 0.02]), box(0.34, 0.05, 0.34, "#ffffff", [0, 0.05, 0.16], [0, Math.PI / 4, 0]));
  S.add(mesh(bake(ring), mat.solid, false, true));
  // Outfield wall and stands on an arc.
  const wall: THREE.BufferGeometry[] = [], N = 14, crowd = new Crowd(), ad = boards();
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N - 0.5) * (Math.PI / 2 + 0.24), x = Math.sin(a) * FENCE, z = -Math.cos(a) * FENCE, w = (FENCE * (Math.PI / 2 + 0.24)) / N + 0.4;
    wall.push(box(w, 2.8, 0.5, i % 2 ? "#1f5f43" : "#226a4a", [x, 1.4, z], [0, -a, 0]), box(w, 0.24, 0.6, "#ffd23f", [x, 2.9, z], [0, -a, 0]));
  }
  for (const s of [-1, 1]) wall.push(cyl(0.16, 0.16, 15, 10, "#ffd23f", [s * 44.5, 7.5, -44.5]));
  S.add(mesh(bake(wall), mat.solid, true, true));
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.4, s = stand(crowd, 27, 10, i + 3, { ad, tier: i % 2 ? 0 : 4, trim: i % 2 ? "#c8323c" : "#25407f" });
    s.position.set(Math.sin(a) * (FENCE + 4), 0, -Math.cos(a) * (FENCE + 4));
    s.rotation.y = -a;
    S.add(s);
  }
  for (const s of [-1, 1]) for (const i of [0, 1]) {
    const q = stand(crowd, 34, 10, 20 + i + s, { ad });
    q.position.set(s * (25 + i * 24), 0, -6 - i * 24);
    q.rotation.y = (-s * Math.PI) / 4;
    S.add(q);
  }
  for (const a of [-0.95, -0.38, 0.38, 0.95]) {
    const f = floodlight(30);
    f.position.set(Math.sin(a) * 88, 0, -Math.cos(a) * 88);
    f.rotation.y = -a;
    S.add(f);
  }
  const screen = tex(512, 256, () => {}), sg = (screen.image as HTMLCanvasElement).getContext("2d")!, big = new THREE.Mesh(new THREE.PlaneGeometry(22, 11), new THREE.MeshBasicMaterial({ map: screen }));
  big.position.set(-31, 19.5, -FENCE - 6);
  big.rotation.y = 0.4;
  const frame = mesh(bake([box(23.4, 12.4, 1, "#2b3152", [0, 0, -0.7]), box(1, 14, 1, "#2b3152", [-7, -12, -0.7]), box(1, 14, 1, "#2b3152", [7, -12, -0.7])]), mat.solid, false);
  big.add(frame);
  S.add(big);
  const write = (a: string, b: string, c: string) => {
    sg.fillStyle = "#0f1638";
    sg.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 20; i++) {
      sg.fillStyle = i % 2 ? "rgba(255,255,255,.03)" : "rgba(80,120,255,.07)";
      sg.fillRect(0, i * 13, 512, 7);
    }
    label(sg, a, 256, 60, 44, "#ffd23f", "");
    label(sg, b, 256, 140, 92, c, "");
    label(sg, `${homers} home runs`, 256, 220, 34, "#d9e4ff", "");
    screen.needsUpdate = true;
  };

  let bat = new THREE.Group(), me: Kid | null = null, foe: Kid | null = null, catcher: Kid | null = null, fields: Kid[] = [], shown = "";
  function people() {
    const lv = clamp(h.level || 1, 1, 12), key = h.skin + lv;
    if (key === shown) return;
    shown = key;
    [me, foe, catcher, ...fields].forEach((k) => k && S.remove(k.root));
    const [a, b, c] = KIT[h.skin] ?? KIT.classic, f = ARMS[lv - 1][1];
    me = new Kid(outfit(a, b, "#f6f4ee", 0));
    me.head.add(mesh(bake([ball(0.4, b, [0, 0.4, 0.03], [1, 0.9, 1], 20), soft(0.56, 0.06, 0.3, 0.03, b, [0, 0.4, -0.4]), soft(0.09, 0.28, 0.26, 0.04, b, [-0.36, 0.22, -0.02])]), mat.gloss));
    me.root.position.set(-1.05, 0, 0.1);
    me.root.rotation.y = -Math.PI / 2;
    bat = new THREE.Group();
    bat.add(mesh(batGeo(c, b), mat.gloss));
    me.body.add(bat);
    foe = new Kid(outfit(f, "#ffffff", "#eef0f6", lv));
    foe.root.rotation.y = Math.PI;
    foe.root.position.set(0, 0.28, MOUND);
    catcher = new Kid(outfit(f, "#2a2638", "#eef0f6", lv + 2));
    catcher.fore[0].add(mesh(ball(0.22, "#8a4a24", [0, -0.34, -0.04], [1, 1.1, 0.6]), mat.solid));
    catcher.root.position.set(0.35, 0, 2.7);
    fields = [[-16, -27], [17, -27], [-33, -42], [0, -50], [33, -42], [-7.5, -33], [8, -34]].map(([x, z], i) => {
      const k = new Kid(outfit(f, "#ffffff", "#eef0f6", i));
      k.root.position.set(x, 0, z);
      k.root.rotation.y = Math.atan2(-(0 - x), -(0 - z));
      k.fore[0].add(mesh(ball(0.2, "#8a4a24", [0, -0.34, 0], [1, 1.1, 0.6]), mat.solid));
      return k;
    });
    [me, foe, catcher, ...fields].forEach((k) => S.add(k!.root));
  }
  const ballM = mesh(bake([ball(0.115, "#ffffff", [0, 0, 0], undefined, 18), ...[-1, 1].map((s) => {
    const g = new THREE.TorusGeometry(0.1, 0.011, 6, 20).rotateY(s * 0.9).translate(s * 0.035, 0, 0).toNonIndexed(), a = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color("#d8323c");
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    g.deleteAttribute("uv");
    return g;
  })]), mat.gloss), shade = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.35, depthWrite: false })), tm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), light("#ffffff", { transparent: true, opacity: 0.5 }), 40), m4 = new THREE.Matrix4();
  tm.frustumCulled = false;
  shade.position.y = 0.05;
  S.add(ballM, shade, tm);

  const p = new THREE.Vector3(), vel = new THREE.Vector3(), cam = new THREE.Vector3(0.5, 2.1, 5.6), look = new THREE.Vector3(0, 1.3, -10);
  let n = 0, homers = 0, total = 0, longest = 0, phase: "wait" | "wind" | "pitch" | "hit" | "miss" | "end" = "wait", tp = 0, t = 0, T = 0.9, kind: Kind = "Fastball", tx = 0, ty = 1, brX = 0, brY = 0, wide = false, swing = -1, dist = 0, landed = 0, gone = false, trail: THREE.Vector3[] = [], word = "", sub = "", wordT = 0, mx = 0, my = 1, botE = 0, marks: number[] = [], foul = false, pop = 0;
  const lv = () => clamp(h.level || 1, 1, 12), need = () => NEED[lv() - 1];
  function next() {
    if (n >= PITCHES || (homers + PITCHES - n < need())) {
      phase = "end";
      if (homers >= need()) h.win(homers >= need() + 3 ? 3 : homers >= need() + 1 ? 2 : 1, `${homers} home runs!`);
      else h.over(`${homers} of ${need()} home runs`);
      return;
    }
    n++;
    phase = "wait";
    tp = 0;
    swing = -1;
    gone = foul = false;
    trail = [];
    const L = lv(), kinds: Kind[] = L < 2 ? ["Fastball"] : L < 4 ? ["Fastball", "Changeup"] : L < 6 ? ["Fastball", "Changeup", "Curveball"] : ["Fastball", "Changeup", "Curveball", "Slider", "Sinker"];
    kind = pick(kinds);
    T = (1.16 - L * 0.038) * (kind === "Changeup" ? 1.3 : kind === "Curveball" ? 1.16 : kind === "Fastball" ? 0.94 : 1.02);
    wide = L > 3 && Math.random() < 0.13;
    tx = wide ? pick([-1, 1]) * rand(0.75, 1) : rand(-0.36, 0.36);
    ty = rand(0.72, 1.45);
    const b = 0.5 + L * 0.06;
    brX = kind === "Slider" ? b * 1.1 * pick([-1, 1]) : kind === "Curveball" ? b * 0.3 : 0;
    brY = kind === "Curveball" ? b * 1.25 : kind === "Sinker" ? b * 0.75 : kind === "Changeup" ? 0.25 : 0;
    botE = rand(-1, 1);
    write(ARMS[L - 1][0], `${homers} / ${need()}`, "#ffffff");
  }
  /** Ball position k of the way to the plate. Breaking pitches bend late. */
  function at(k: number, o: THREE.Vector3) {
    const q = k - k * k * (2 - k);
    return o.set(lerp(-0.45, tx, k) + brX * q * 2.2, lerp(2.15, ty, k) + 0.28 * Math.sin(k * Math.PI) * (T > 1 ? 1.5 : 1) + brY * q * 2.2, lerp(MOUND + 1.2, 0, k));
  }
  const plate = (sx: number, sy: number) => {
    // Where the pointer meets the upright plane over the plate.
    const a = v.at(0, 0.5, 0), b = v.at(1, 1.5, 0);
    return [(sx - a.x) / (b.x - a.x), 0.5 + (sy - a.y) / (b.y - a.y)];
  };
  function contact(e: number, dx: number, dy: number) {
    // e: seconds late (+) or early (-). dx, dy: how far the tap was from the ball.
    const off = Math.hypot(dx, dy), W = 0.125, q = clamp(1 - Math.abs(e) / W, 0, 1) * clamp(1.15 - off / 0.5, 0, 1);
    if (Math.abs(e) > W || off > 0.52) return false;
    const an = clamp(e / W, -1, 1) * 0.86 + clamp(dx, -0.3, 0.3) * 0.4 + rand(-0.05, 0.05), el = clamp(0.56 - dy * 1.5 + rand(-0.06, 0.06), -0.15, 1.25), sp = 23 + 21 * Math.min(1, q * 1.12);
    vel.set(Math.sin(an) * Math.cos(el) * sp, Math.sin(el) * sp, -Math.cos(an) * Math.cos(el) * sp);
    phase = "hit";
    tp = 0;
    landed = 0;
    trail = [];
    pop = 1;
    st.shake = 0.1 + q * 0.3;
    h.sound.noise(0.07, { f: 1500 + q * 1400, type: "bandpass", q: 1.4, vol: 0.8 });
    h.sound.tone(320 + q * 260, 0.1, { type: "triangle", vol: 0.5, to: 140 });
    st.bits.burst(p.x, p.y, p.z, ["#ffffff", "#ffe08a"], 10 + q * 14, 6, 0.1, 0.4, 3);
    word = q > 0.82 ? "Perfect!" : q > 0.55 ? "Crushed it" : q > 0.3 ? "Good contact" : "Weak hit";
    wordT = 1;
    sub = "";
    return true;
  }
  function result() {
    const d = Math.hypot(p.x, p.z), ang = Math.abs(Math.atan2(p.x, -p.z));
    dist = Math.round(d * 6);
    foul = ang > Math.PI / 4 + 0.015;
    landed = 0.01;
    if (gone) return;
    word = foul ? "Foul ball" : d > FENCE - 7 ? "So close!" : d > 40 ? "Caught at the wall" : d > 20 ? "Base hit" : "Ground ball";
    sub = `${dist} ft`;
    wordT = 1.4;
    marks.push(0);
  }
  function homer() {
    gone = true;
    homers++;
    // How far it would have carried.
    const tl = (vel.y + Math.sqrt(vel.y * vel.y + 2 * G * p.y)) / G;
    dist = Math.round(Math.hypot(p.x + vel.x * tl, p.z + vel.z * tl) * 6);
    total += dist;
    longest = Math.max(longest, dist);
    marks.push(1);
    h.score(total);
    h.coin(dist > 440 ? 6 : 4);
    word = dist > 460 ? "MOON SHOT!" : "HOME RUN!";
    sub = `${dist} ft`;
    wordT = 2.6;
    crowd.cheer = 3.4;
    h.sound.winner();
    h.sound.noise(2, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.34 });
    write(word, `${dist} ft`, "#ffd23f");
  }
  function pose() {
    const k = me!, s = swing < 0 ? 0 : clamp((t - swing) / 0.3, 0, 1), e = s < 0.5 ? 2 * s * s : 1 - (1 - s) ** 2 * 2, load = phase === "pitch" || phase === "wind" ? clamp(tp * 2, 0, 1) : 0;
    idle(k, t);
    k.legs[0].rotation.set(0.15, 0, -0.28 - s * 0.1);
    k.legs[1].rotation.set(0.15, 0, 0.28);
    k.shins.forEach((q) => (q.rotation.x = -0.35));
    k.body.position.y = 0.66;
    const a = lerp(2.35 + load * 0.25, -2.3, e);
    k.body.rotation.set(-0.16, clamp(a, -1.5, 1.5) * -0.42, 0);
    k.head.rotation.set(0, 1.15 - (s > 0 ? e * 0.6 : 0), 0);
    // Hands travel round in front of the chest and the barrel follows.
    const hx = Math.sin(a) * 0.3, hz = -0.2 - Math.cos(a) * 0.24, hy = lerp(0.62, 0.36, Math.sin(e * Math.PI)) + (e > 0.6 ? (e - 0.6) * 0.5 : 0);
    bat.position.set(hx, hy, hz);
    const up = lerp(1.15, 0.05, Math.min(1, e * 2.4)) + Math.max(0, e - 0.6) * 1.4;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(up), Math.sin(up), -Math.cos(a) * Math.cos(up)).normalize();
    bat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    reach(k, 0, hx - 0.03, hy, hz);
    reach(k, 1, hx + dir.x * 0.13, hy + dir.y * 0.13, hz + dir.z * 0.13);
    // Pitcher.
    const f = foe!;
    idle(f, t + 1);
    if (phase === "wind") {
      const w = clamp(tp / 0.95, 0, 1), lift = Math.sin(Math.min(1, w * 1.5) * Math.PI);
      f.legs[0].rotation.x = 1.5 * lift;
      f.shins[0].rotation.x = -1.4 * lift;
      const th = clamp((w - 0.62) / 0.38, 0, 1);
      f.arms[1].rotation.set(lerp(-1.3 * w, 3.4, Math.min(1, th * 1.6)) - (th > 0.62 ? (th - 0.62) * 5 : 0), 0, 0.5 - th * 0.3);
      f.fore[1].rotation.x = th < 0.6 ? 0.9 : 0.1;
      f.arms[0].rotation.set(0.9, 0, -0.5);
      f.body.rotation.set(-0.45 * th, lerp(-0.5, 0.4, th), 0);
      f.root.position.z = MOUND + th * 0.9;
    } else if (phase === "pitch" && tp < 0.4) {
      f.body.rotation.set(-0.7, 0.4, 0);
      f.arms[1].rotation.set(0.5, 0, 0.1);
      f.legs[1].rotation.x = -0.7;
      f.root.position.z = MOUND + 0.9;
    } else f.root.position.z += (MOUND - f.root.position.z) * ease(4, 0.016);
    catcher!.root.visible = phase === "hit" && tp > 0.7;
    crouch(catcher!, t, 1.25);
    reach(catcher!, 0, clamp((phase === "pitch" ? tx : 0) - 0.35, -0.5, 0.5), phase === "pitch" ? ty - 0.75 : 0.25, -0.5);
    fields.forEach((q, i) => (phase === "hit" && !gone && !landed && i > 1 ? (idle(q, t + i), (q.head.rotation.x = -0.3)) : crouch(q, t + i, 0.55)));
    if (gone && phase === "hit" && tp > 1) {
      party(k, t);
      bat.position.set(0.4, 0.2, -0.2);
      bat.rotation.set(0, 0, -2);
    }
  }
  const lookTo = new THREE.Vector3(), camTo = new THREE.Vector3();
  function camera(e: number) {
    const tall = h.h > h.w;
    if (phase === "hit" && tp > 0.12) {
      const d = new THREE.Vector3(vel.x, 0, vel.z).normalize(), far = clamp(Math.hypot(p.x, p.z), 0, FENCE + 14);
      camTo.set(d.x * far * 0.62 - d.x * 3, 3.2 + far * 0.13 + Math.max(0, p.y - 4) * 0.35, d.z * far * 0.62 + (tall ? 11 : 7));
      lookTo.copy(p);
      lookTo.y = Math.max(1, p.y);
      cam.lerp(camTo, e * 0.6);
      look.lerp(lookTo, Math.min(1, e * 2.2));
    } else {
      cam.lerp(camTo.set(tall ? 0.25 : 0.62, tall ? 2.0 : 1.85, tall ? 6.6 : 4.7), e);
      look.lerp(lookTo.set(0, tall ? 1.15 : 1.25, -9), e);
    }
    st.cam.position.copy(cam);
    st.cam.lookAt(look);
    st.follow(phase === "hit" ? p.x : 0, 0, phase === "hit" ? p.z : -5);
  }
  return {
    reset() {
      people();
      n = homers = total = longest = 0;
      marks = [];
      crowd.cheer = 0;
      word = "";
      wordT = pop = 0;
      h.score(0);
      next();
      cam.set(h.h > h.w ? 0.25 : 0.62, 1.9, h.h > h.w ? 6.6 : 4.7);
      look.set(0, 1.2, -9);
      pose();
      camera(1);
    },
    update(dt) {
      t += dt;
      tp += dt;
      wordT -= dt;
      pop = Math.max(0, pop - dt * 2);
      crowd.draw(dt);
      h.stat(`Pitch ${Math.min(n, PITCHES)} of ${PITCHES}`);
      const i = h.input;
      [mx, my] = plate(i.x, i.y);
      if (phase === "wait") {
        p.set(0.28, 1.5, MOUND - 0.35);
        if (tp > 0.9) {
          phase = "wind";
          tp = 0;
        }
      } else if (phase === "wind") {
        p.set(-0.35, 1.8 + tp * 0.4, MOUND + 0.1);
        if (tp > 0.95) {
          phase = "pitch";
          tp = 0;
          h.sound.whoosh();
        }
      } else if (phase === "pitch") {
        const k = tp / T;
        at(Math.min(1.12, k), p);
        if (k > 1) p.z = (tp - T) * 17;
        if (swing < 0) {
          const e = 0.055 * (1 - lv() * 0.01) * botE;
          let hit = false, tap = false, dx = 0, dy = 0, late = 0;
          if (h.auto) {
            if (!wide && tp >= T + e) {
              tap = true;
              late = e;
              dx = botE * 0.1;
              dy = -Math.abs(botE) * 0.1;
            }
          } else if (i.pressed) {
            tap = true;
            late = tp - T;
            dx = mx - tx;
            dy = my - ty;
          } else if (i.hit("Space", "Enter")) {
            // The keyboard only has to get the timing right.
            tap = true;
            late = tp - T;
            dx = rand(-0.1, 0.1);
            dy = rand(-0.12, 0.08);
          }
          if (tap && tp > T * 0.35) {
            swing = t - (h.auto ? 0.1 : 0.12);
            h.sound.noise(0.12, { f: 700, to: 1800, type: "bandpass", vol: 0.2 });
            hit = contact(late, dx, dy);
            if (!hit) {
              word = late < -0.125 ? "Too early" : late > 0.125 ? "Too late" : "Missed it";
              sub = kind;
              wordT = 1.2;
            }
          }
        }
        if (phase === "pitch" && p.z > 2.1) {
          phase = "miss";
          tp = 0;
          h.sound.thud(0.5);
          if (wide && swing < 0) {
            // A ball outside does not use up a pitch.
            n--;
            word = "Ball. Good eye";
            sub = "That one is free";
            wordT = 1.3;
          } else {
            marks.push(0);
            if (swing < 0) {
              word = "Strike";
              sub = kind;
              wordT = 1.2;
            }
          }
        }
      } else if (phase === "miss") {
        p.z = 2.2;
        if (tp > 1.1) next();
      } else if (phase === "hit") {
        if (!landed) {
          vel.y -= G * dt;
          p.addScaledVector(vel, dt);
          trail.unshift(p.clone());
          trail.length = Math.min(40, trail.length);
          const d = Math.hypot(p.x, p.z), a = Math.abs(Math.atan2(p.x, -p.z));
          if (!gone && d > FENCE && a <= Math.PI / 4 + 0.015) {
            if (p.y > 2.9) homer();
            else {
              vel.x *= -0.25;
              vel.z *= -0.25;
              p.x *= 0.99;
              p.z *= 0.99;
              h.sound.thud(0.6);
            }
          }
          if (gone && p.y < 6 + (d - FENCE) * 0.5 && vel.y < 0) {
            landed = 0.01;
            st.bits.burst(p.x, p.y, p.z, ["#ffd23f", "#ff5f8a", "#4fd1ff", "#ffffff"], 40, 11, 0.5, 1.6, 7);
          } else if (p.y < 0.12) {
            p.y = 0.12;
            result();
          }
        } else {
          landed += dt;
          trail.pop();
          if (gone && Math.floor(landed * 3) !== Math.floor((landed - dt) * 3)) {
            const a = rand(-0.5, 0.5);
            st.bits.burst(Math.sin(a) * 60, rand(14, 26), -Math.cos(a) * 60, [pick(["#ffd23f", "#ff5f8a", "#4fd1ff", "#7bff9a"]), "#ffffff"], 34, 10, 0.5, 1.3, 5);
            h.sound.noise(0.25, { f: 500, vol: 0.25 });
          }
          if (landed > (gone ? 2 : 0.9)) next();
        }
      }
      ballM.position.copy(p);
      ballM.rotation.x -= dt * 22;
      ballM.visible = phase !== "wait" && phase !== "end" && !(gone && landed > 0);
      ballM.scale.setScalar(phase === "hit" ? 1 + clamp(Math.hypot(p.x, p.z) / 22, 0, 2.6) : 1);
      shade.visible = phase === "hit" && !gone;
      shade.position.set(p.x, 0.05, p.z);
      shade.scale.setScalar(1 + p.y * 0.06);
      trail.forEach((q, k) => tm.setMatrixAt(k, m4.makeScale(1 + Math.hypot(q.x, q.z) * 0.03, 1 + Math.hypot(q.x, q.z) * 0.03, 1 + Math.hypot(q.x, q.z) * 0.03).scale(new THREE.Vector3().setScalar(1 - k / 42)).setPosition(q)));
      tm.count = trail.length;
      tm.instanceMatrix.needsUpdate = true;
      pose();
      camera(ease(phase === "hit" ? 7 : 6, dt));
    },
    draw(dt) {
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g;
        if (phase === "pitch" && swing < 0) {
          // A ring closes on the spot where the ball will arrive.
          const q = v.at(tx, ty, 0), k = clamp(tp / T, 0, 1), unit = Math.abs(v.at(1, 1, 0).x - v.at(0, 1, 0).x), help = lv() < 4 ? 1 : lv() < 8 ? 0.75 : 0.5;
          if (k > 1 - help) {
            g.globalAlpha = clamp((k - (1 - help)) * 5, 0, 1);
            g.lineWidth = 4;
            g.strokeStyle = k > 0.88 ? "#ffd23f" : "#ffffff";
            g.beginPath();
            g.arc(q.x, q.y, unit * (0.16 + (1 - k) * 1.1), 0, TAU);
            g.stroke();
            g.lineWidth = 2;
            g.strokeStyle = "rgba(255,255,255,.6)";
            g.beginPath();
            g.arc(q.x, q.y, unit * 0.15, 0, TAU);
            g.stroke();
            g.globalAlpha = 1;
          }
          if (!h.input.touch && !h.auto) {
            g.strokeStyle = "#ffd23f";
            g.lineWidth = 3;
            g.beginPath();
            g.arc(h.input.x, h.input.y, 15, 0, TAU);
            g.moveTo(h.input.x - 22, h.input.y);
            g.lineTo(h.input.x - 8, h.input.y);
            g.moveTo(h.input.x + 8, h.input.y);
            g.lineTo(h.input.x + 22, h.input.y);
            g.stroke();
          }
        }
        const w = 250, x = o.w / 2 - w / 2, y = 54;
        rr(g, x, y, w, 50, 14);
        g.fillStyle = INK;
        g.fill();
        label(g, `${homers}`, x + 30, y + 26, 30, "#ffd23f", "");
        label(g, `of ${need()} homers`, x + 52, y + 17, 14, "#ffffff", "", "left");
        label(g, `vs ${ARMS[lv() - 1][0]}`, x + 52, y + 35, 12.5, "#cfc8ee", "", "left");
        for (let i = 0; i < PITCHES; i++) disc(g, x + 166 + (i % 5) * 16, y + 17 + Math.floor(i / 5) * 17, 5.5, marks[i] === undefined ? "rgba(255,255,255,.25)" : marks[i] ? "#ffd23f" : "#ff6a5a");
        if (wordT > 0 && !h.auto) {
          const s = 1 + Math.max(0, wordT - 2.3) * 1.5 + pop * 0.12, yy = o.h * 0.3;
          g.globalAlpha = clamp(wordT * 3, 0, 1);
          label(g, word, o.w / 2, yy, Math.min(50, o.w / 9) * s, gone ? "#ffd23f" : "#ffffff");
          if (sub) label(g, sub, o.w / 2, yy + 42, 26, "#ffffff");
          g.globalAlpha = 1;
        }
        if (phase === "hit" && !landed && !gone) label(g, `${Math.round(Math.hypot(p.x, p.z) * 6)} ft`, o.w / 2, o.h - 40, 30, "#ffffff");
        if (longest) label(g, `Longest ${longest} ft`, 16, o.h - 20, 15, "#ffffff", "rgba(20,16,40,.85)", "left");
      });
    },
    poster() {
      phase = "pitch";
      tp = 0.3;
      swing = t - 0.14;
      pose();
      p.set(0.15, 1.35, -0.75);
      ballM.visible = true;
      ballM.scale.setScalar(1.5);
      ballM.position.copy(p);
      big.visible = false;
      catcher!.root.visible = false;
      st.bits.burst(p.x, p.y, p.z, ["#ffffff", "#ffe08a", "#ffb02e"], 22, 3, 0.1, 0.6, 0);
      st.bits.update(0.12);
      st.cam.position.set(1.25, 1.35, -3.3);
      st.cam.lookAt(-0.62, 1.22, 0.1);
      st.cam.fov = 44;
      st.cam.updateProjectionMatrix();
      st.follow(0, 0, 0);
      v.draw(0);
    },
    resize: (w, hh, d) => v.resize(w, hh, d),
    destroy: () => {
      screen.dispose();
      v.destroy();
    },
  };
}
