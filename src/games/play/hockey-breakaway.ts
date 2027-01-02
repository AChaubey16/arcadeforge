import { Kid, THREE, bake, box, cyl, light, mat, mesh, paint, rod, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { gridHelmet, pads, stickGeo } from "../kit/gear";
import { Crowd, boards, net, outfit, party, reach, stand } from "../kit/stadium";
import { disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { COL, NAME, Seat, other, type Who } from "../kit/duo";
import { TAU, clamp, ease, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 132, root: 38, mood: "minor", chords: [0, 3, 5, 4], lead: [0, -1, 0, 4, 2, -1, 0, -1, 5, -1, 4, 2, 0, -1, 2, -1] };

const GW = 1.25, GH = 1.62, START = 23, NEAR = 3.2;
const KIT: Record<string, [string, string]> = { maple: ["#e0323c", "#ffffff"], ice: ["#2f7be0", "#ffffff"], pine: ["#12804a", "#ffd23f"], night: ["#1b1a2a", "#ffc933"] };
const FOES: [string, string, string, number][] = [["Pond Ducks", "#8fb04a", "#ffffff", 0.1], ["Snow Plows", "#ffb13a", "#2a2638", 0.2], ["Harbor Seals", "#2fa8a0", "#ffffff", 0.32], ["Timber Kings", "#8a5a34", "#ffe08a", 0.43], ["Polar Foxes", "#eef2fa", "#3a7bd8", 0.54], ["Steel City", "#5d6478", "#ffd23f", 0.65], ["Northern Lights", "#6a3fd0", "#7affc8", 0.78], ["Ice Dragons", "#17161f", "#ff4f5e", 0.92]];

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#0d1638", "#3a5aa8"], fog: [60, 130], fov: 40, sun: { dir: [-6, 20, 9], area: 20, power: 2.1, color: "#f2f6ff" }, ambient: { sky: "#e6efff", ground: "#a8c4e8", power: 2 }, bloom: 0.2, clouds: 0 }), st = v.st, S = st.scene;
  const ice = tex(1024, 1024, (g) => {
    const q = g.createRadialGradient(512, 400, 60, 512, 512, 760);
    q.addColorStop(0, "#f6fbff");
    q.addColorStop(1, "#d3e6f8");
    g.fillStyle = q;
    g.fillRect(0, 0, 1024, 1024);
    g.lineCap = "round";
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = i % 3 ? "rgba(140,180,220,.22)" : "rgba(255,255,255,.7)";
      g.lineWidth = 1 + (i % 3);
      const x = (i * 197.3) % 1024, y = (i * 311.7) % 1024, a = i * 1.7;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * 60, y + Math.sin(a) * 60, x + Math.cos(a + 0.7) * 130, y + Math.sin(a + 0.7) * 130);
      g.stroke();
    }
    // Lines: 30 wide, 60 long, the goal line 8 from the top.
    const X = (x: number) => 512 + (x / 30) * 1024, Z = (z: number) => ((z + 5) / 40) * 1024;
    g.fillStyle = "#d8323c";
    g.fillRect(0, Z(0) - 2, 1024, 4);
    g.fillStyle = "#2f6fe0";
    g.fillRect(0, Z(20) - 9, 1024, 18);
    g.fillStyle = "rgba(90,170,240,.55)";
    g.beginPath();
    g.ellipse(X(0), Z(0), (2.1 / 30) * 1024, (2.1 / 40) * 1024, 0, 0, Math.PI);
    g.fill();
    g.strokeStyle = "#d8323c";
    g.lineWidth = 4;
    g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(X(s * 7), Z(7), (4.2 / 30) * 1024, (4.2 / 40) * 1024, 0, 0, TAU);
      g.stroke();
      g.fillStyle = "#d8323c";
      g.beginPath();
      g.ellipse(X(s * 7), Z(7), 11, 8, 0, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 0.85;
    label(g, "BOPZI", X(0), Z(28), 150, "#3a6ad0", "");
    g.globalAlpha = 1;
  });
  ice.wrapS = ice.wrapT = THREE.ClampToEdgeWrapping;
  const rink = new THREE.Mesh(new THREE.PlaneGeometry(30, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ice, roughness: 0.16, metalness: 0.06 }));
  rink.position.z = 15;
  rink.receiveShadow = true;
  S.add(rink);
  const bd: THREE.BufferGeometry[] = [], gl: THREE.BufferGeometry[] = [];
  const wall = (x: number, z: number, w: number, a: number) => {
    bd.push(box(w, 1.15, 0.2, "#ffffff", [x, 0.57, z], [0, a, 0]), box(w, 0.2, 0.24, "#ffc933", [x, 0.12, z], [0, a, 0]), box(w, 0.1, 0.26, "#2f6fe0", [x, 1.18, z], [0, a, 0]));
    gl.push(box(w, 1.9, 0.05, "#dff2ff", [x, 2.15, z], [0, a, 0]));
  };
  wall(0, -5, 20, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * (Math.PI / 2);
      wall(s * (10 + Math.sin(a) * 5), -Math.cos(a) * 5, 2.06, -s * a);
    }
    wall(s * 15, 17.5, 35, Math.PI / 2);
  }
  S.add(mesh(bake(bd), mat.gloss, true, true), mesh(bake(gl), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.16, roughness: 0.05 }), false));
  const crowd = new Crowd(), ad = boards();
  const ends: THREE.Object3D[] = [];
  for (const [w, x, z, r, n] of [[34, 0, -8.5, 0, 1], [44, -19, 14, Math.PI / 2, 2], [44, 19, 14, -Math.PI / 2, 3], [34, 0, 38, Math.PI, 4]]) {
    const q = stand(crowd, w, 11, n, { ad, trim: "#2f6fe0" });
    q.position.set(x, 0, z);
    q.rotation.y = r;
    S.add(q);
    ends.push(q);
  }
  // Goal.
  const red = "#e0222e";
  S.add(mesh(bake([cyl(0.055, 0.055, GH, 12, red, [-GW, GH / 2, 0]), cyl(0.055, 0.055, GH, 12, red, [GW, GH / 2, 0]), cyl(0.055, 0.055, GW * 2 + 0.11, 12, red, [0, GH, 0], [0, 0, Math.PI / 2]), rod([-GW, GH, 0], [-GW * 0.8, GH, -0.55], 0.03, "#ffffff"), rod([GW, GH, 0], [GW * 0.8, GH, -0.55], 0.03, "#ffffff"), rod([-GW * 0.8, GH, -0.55], [GW * 0.8, GH, -0.55], 0.03, "#ffffff"), rod([-GW * 0.8, 0.04, -1.1], [GW * 0.8, 0.04, -1.1], 0.04, "#ffffff"), rod([-GW, 0.04, 0], [-GW * 0.8, 0.04, -1.1], 0.04, "#ffffff"), rod([GW, 0.04, 0], [GW * 0.8, 0.04, -1.1], 0.04, "#ffffff")]), mat.gloss));
  const bk = net(GW * 1.7, GH * 1.05, 0.11, 8);
  bk.position.set(0, GH / 2, -0.82);
  bk.rotation.x = 0.33;
  S.add(bk);
  for (const s of [-1, 1]) {
    const q = net(0.95, GH, 0.11);
    q.position.set(s * GW * 0.9, GH / 2, -0.45);
    q.rotation.y = Math.PI / 2 - s * 0.2;
    S.add(q);
  }
  const puck = mesh(bake([cyl(0.13, 0.13, 0.075, 24, "#15141c", [0, 0, 0]), cyl(0.09, 0.09, 0.08, 20, "#2c2a3a", [0, 0, 0])]), mat.gloss), aimM = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.21, 28), new THREE.MeshBasicMaterial({ color: "#ffe14a", transparent: true, depthTest: false })), lamp = mesh(new THREE.SphereGeometry(0.28, 18, 12), light("#5a1018"), false), tm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), light("#9fd4ff", { transparent: true, opacity: 0.5, depthWrite: false }), 14), m4 = new THREE.Matrix4();
  aimM.renderOrder = 5;
  lamp.position.set(0, 3.5, -5.1);
  tm.frustumCulled = false;
  S.add(puck, aimM, lamp, tm);
  function skater(a: string, b: string, n: number) {
    const k = new Kid({ ...outfit(a, b, "#23212e", n), shoes: "#15141c", bare: true });
    gridHelmet(k, a, b);
    pads(k, a, b);
    k.shins.forEach((q) => q.add(mesh(bake([box(0.05, 0.1, 0.5, "#cfd8e8", [0, -0.5, -0.07])]), mat.gloss)));
    const s = mesh(stickGeo("#c89a5a", "#23212e"), mat.gloss);
    k.body.add(s);
    (k as Kid & { stick: THREE.Mesh }).stick = s;
    S.add(k.root);
    return k as Kid & { stick: THREE.Mesh };
  }
  function keeper(a: string, b: string, n: number) {
    const k = new Kid({ ...outfit(a, b, "#23212e", n), shoes: "#15141c", bare: true });
    gridHelmet(k, b, a);
    pads(k, a, b);
    k.shins.forEach((q) => q.add(mesh(bake([soft(0.4, 0.74, 0.22, 0.08, "#ffffff", [0, -0.06, -0.2]), box(0.41, 0.07, 0.24, a, [0, 0.1, -0.2]), box(0.41, 0.07, 0.24, a, [0, -0.2, -0.2])]), mat.solid)));
    k.fore[0].add(mesh(bake([paint(new THREE.SphereGeometry(0.24, 16, 12), "#8a4a24", [0, -0.36, -0.06], [0, 0, 0], [1, 1.1, 0.6]), soft(0.22, 0.14, 0.2, 0.05, a, [0, -0.16, 0])])));
    k.fore[1].add(mesh(bake([soft(0.34, 0.46, 0.1, 0.04, "#ffffff", [0, -0.3, -0.16]), box(0.35, 0.07, 0.12, a, [0, -0.28, -0.17])])));
    const s = mesh(stickGeo("#eef2fa", "#eef2fa", true), mat.gloss);
    k.body.add(s);
    (k as Kid & { stick: THREE.Mesh }).stick = s;
    S.add(k.root);
    return k as Kid & { stick: THREE.Mesh };
  }
  type Man = ReturnType<typeof skater>;
  let sk: Man[] = [], gk: Man[] = [], shown = "";
  const lv = () => clamp(h.level || 1, 1, 8), foe = () => FOES[lv() - 1];
  function people() {
    const key = `${h.skin}${lv()}${h.duo}`;
    if (key === shown) return;
    shown = key;
    [...sk, ...gk].forEach((k) => S.remove(k.root));
    const a: [string, string] = h.duo ? [COL[0], "#ffffff"] : KIT[h.skin] ?? KIT.maple, b: [string, string] = h.duo ? [COL[1], "#ffffff"] : [foe()[1], foe()[2]];
    sk = [skater(...a, 0), skater(...b, 3)];
    gk = [keeper(...a, 2), keeper(...b, 1)];
  }
  /** who: the side that is shooting now. */
  const seats = [new Seat(0), new Seat(1)];
  let who: Who = 0, phase: "ready" | "skate" | "shot" | "after" = "ready", goals: [boolean[], boolean[]] = [[], []], tp = 0, t = 0, x = 0, z = START, vx = 0, gx = 0, gvx = 0, tx = 0, ty = 0.5, T = 0.4, sx0 = 0, sz0 = 0, px = 0, py = 0.06, pz = START, res: "goal" | "save" | "post" | "wide" | "poke" = "goal", hx = 0, hy = 0.8, trail: THREE.Vector3[] = [], ph = 0, plan = { z: 9, x: 0, y: 1, deke: 1, n: 0 }, red0 = 0, lean = 0, note = "", noteT = 0, drag = false, over = false, drop = 0, hold = 0, ox = 0, first: Who = 0, snow = 0;
  const human = (w: Who) => !h.auto && (h.duo || w === 0), guard = () => !h.duo && who === 1 && !h.auto;
  function setup() {
    phase = "ready";
    tp = 0;
    x = rand(-1, 1);
    z = START;
    vx = gx = gvx = lean = drop = snow = 0;
    hx = 0;
    hy = 0.75;
    trail = [];
    drag = false;
    hold = 0;
    seats.forEach((q) => q.reset());
    const q = h.auto ? 0.6 : foe()[3];
    plan = { z: rand(4.6, 9 - q * 2), x: (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 0.75 + q * 0.38), y: Math.random() < 0.45 ? rand(0.15, 0.5) : rand(0.8, 1.05 + q * 0.4), deke: Math.random() < 0.5 ? -1 : 1, n: rand(1.6, 2.6 + q) };
    sk.forEach((k, i) => (k.root.visible = i === who));
    gk.forEach((k, i) => (k.root.visible = i !== who));
    const g = guard();
    ends[0].visible = !g;
    ends[3].visible = g;
    lamp.visible = !g;
    camera(1);
  }
  function shoot(ax: number, ay: number) {
    tx = clamp(ax, -2.3, 2.3);
    ty = clamp(ay, 0.08, 2.4);
    sx0 = px;
    sz0 = pz;
    const d = Math.hypot(tx - px, pz);
    T = Math.max(0.2, d / (23 + (who && !h.duo ? foe()[3] * 5 : 3)));
    phase = "shot";
    tp = 0;
    h.sound.noise(0.06, { f: 2100, type: "bandpass", q: 2, vol: 0.6 });
    h.sound.tone(480, 0.06, { type: "square", vol: 0.1, to: 180 });
  }
  function finish(r: typeof res) {
    res = r;
    phase = "after";
    tp = 0;
    goals[who].push(r === "goal");
    const mine = !h.duo && (who === 0 ? r === "goal" : r !== "goal");
    note = r === "goal" ? "GOAL!" : r === "save" ? (guard() ? "What a save!" : "Saved!") : r === "post" ? "Off the post!" : r === "poke" ? "Poked away" : "Wide!";
    noteT = 1.5;
    if (r === "goal") {
      red0 = 1.8;
      crowd.cheer = 2.4;
      h.sound.tone(196, 0.9, { type: "sawtooth", vol: 0.09 });
      h.sound.tone(247, 0.9, { type: "sawtooth", vol: 0.07 });
      st.bits.burst(tx, ty, -0.6, ["#ffffff", "#9fd4ff", "#ffd23f"], 22, 5, 0.12, 0.8);
      for (let i = 0; i < 3; i++) st.bits.burst(rand(-4, 4), rand(3, 5), -3, [...(h.duo ? [COL[who]] : who ? [foe()[1]] : KIT[h.skin] ?? KIT.maple), "#ffffff"], 16, 6, 0.18, 1.5, 6);
    } else {
      crowd.cheer = 0.8;
      h.sound.thud(0.8);
      if (r === "save") st.bits.burst(px, py, 0.5, ["#ffffff", "#dff2ff"], 12, 4, 0.1, 0.5);
      if (r === "post") h.sound.tone(1250, 0.5, { type: "triangle", vol: 0.3 });
    }
    if (mine) h.coin(r === "save" ? 3 : 2);
  }
  function resolve() {
    const g = guard(), q = h.auto ? 0.6 : h.duo ? 0.5 : foe()[3];
    if (Math.abs(tx) > GW + 0.07 || ty > GH + 0.07) return finish("wide");
    if (Math.abs(Math.abs(tx) - GW) < 0.075 || Math.abs(ty - GH) < 0.07) return finish("post");
    if (g) return finish(Math.hypot(tx - hx, (ty - hy) * 0.95) < 0.47 ? "save" : "goal");
    // Body and pads cover the middle, gloves and stretched legs reach out a little.
    const dx = Math.abs(tx - gx), low = ty < 0.55, wide = low ? 0.58 + drop * 0.24 : 0.5 + q * 0.14, hole = low && dx < 0.1 && drop < 0.4, react = clamp((T - 0.24) * 1.6, 0, 0.34) * (0.5 + q * 0.8);
    finish(dx < wide + react * 0.5 && !(ty > 1.3 && dx > 0.3) && !hole ? "save" : "goal");
  }
  function decided(): 0 | 1 | -1 {
    const a = goals[0].filter(Boolean).length, b = goals[1].filter(Boolean).length, N = 5, la = Math.max(0, N - goals[0].length), lb = Math.max(0, N - goals[1].length);
    if (goals[0].length <= N && goals[1].length <= N && (la || lb)) return a > b + lb ? 0 : b > a + la ? 1 : -1;
    return goals[0].length === goals[1].length && a !== b ? (a > b ? 0 : 1) : -1;
  }
  function next() {
    const d = decided(), a = goals[0].filter(Boolean).length, b = goals[1].filter(Boolean).length;
    if (d >= 0) {
      over = true;
      if (h.duo) h.duel(d as Who, `${Math.max(a, b)}-${Math.min(a, b)} in the shootout`);
      else if (d === 0) h.win(a - b >= 3 ? 3 : a - b === 2 ? 2 : 1, `${a}-${b}, you win!`);
      else h.over(`${foe()[0]} won ${b}-${a}`);
      return;
    }
    who = other(who);
    setup();
  }
  /** A point on the goal mouth under the pointer. */
  function mouth(a: number, b: number): [number, number] {
    const p = v.at(0, 0.5, 0), q = v.at(1, 1.5, 0);
    return [(a - p.x) / (q.x - p.x), 0.5 + (b - p.y) / (q.y - p.y)];
  }
  function camera(e: number) {
    const tall = h.h > h.w, c = st.cam;
    let p: [number, number, number], l: [number, number, number], f: number;
    if (guard()) {
      p = [hx * 0.25, 1.75, -4.1];
      l = [hx * 0.1, 0.9, 9];
      f = tall ? 62 : 44;
    } else {
      const d = phase === "shot" || phase === "after" ? Math.max(NEAR + 2.5, z) : Math.max(5, z);
      p = [x * 0.5, tall ? 3.3 : 2.75, Math.min(z, d) + (tall ? 7.4 : 5.6)];
      l = [x * 0.28, 0.75, 0];
      f = tall ? 52 : 40;
    }
    c.position.lerp(new THREE.Vector3(...p), e);
    look.lerp(new THREE.Vector3(...l), e);
    c.fov += (f - c.fov) * e;
    c.updateProjectionMatrix();
    c.lookAt(look);
    st.follow(0, 0, guard() ? 6 : Math.min(12, z * 0.6));
  }
  const look = new THREE.Vector3(0, 1, 0);
  function pose(dt: number) {
    const k = sk[who], g = gk[other(who)], s = phase === "shot" ? clamp(tp / 0.18, 0, 1) : 0;
    // Shooter: long gliding strides, both hands on the stick.
    ph += dt * (phase === "skate" ? 7 : 2);
    const st0 = phase === "skate" ? 1 : 0.15;
    k.root.position.set(x, 0, phase === "after" || phase === "shot" ? Math.max(z, 1.9) : z);
    k.root.rotation.set(0, clamp(-vx * 0.06, -0.5, 0.5), clamp(-lean * 0.05, -0.3, 0.3));
    k.body.rotation.set(-0.42, Math.sin(ph) * 0.12 * st0 + s * 0.5, 0);
    k.body.position.y = 0.64;
    k.legs.forEach((q, i) => {
      const u = Math.sin(ph + i * Math.PI);
      q.rotation.set(0.35 + u * 0.55 * st0, 0, (i ? 1 : -1) * (0.16 + Math.max(0, -u) * 0.3 * st0));
      k.shins[i].rotation.x = -0.62 - Math.max(0, u) * 0.4 * st0;
    });
    k.head.rotation.x = 0.38;
    const sway = clamp(lean * 0.03, -0.3, 0.3);
    k.stick.position.set(0.3 + sway, 0.3, -0.42);
    k.stick.rotation.set(s ? lerp(-0.1, 0.9, s) : 0.08, -0.25 - s * 0.5, 0.12);
    reach(k, 1, 0.3 + sway, 0.42, -0.42);
    reach(k, 0, 0.26 + sway, 0.1, -0.56);
    if (phase === "after" && res === "goal") party(k, t);
    // Keeper.
    const gg = guard();
    g.root.position.set(gg ? hx * 0.7 : gx, 0, 0.62);
    g.root.rotation.set(0, Math.PI, clamp(gvx * 0.05, -0.2, 0.2));
    const d = drop;
    g.body.position.y = lerp(0.56, 0.3, d);
    g.body.rotation.set(-0.38, 0, 0);
    g.head.rotation.x = 0.3;
    g.legs.forEach((q, i) => {
      q.position.y = lerp(0.58, 0.36, d);
      q.rotation.set(lerp(0.72, 1.1, d), 0, (i ? 1 : -1) * lerp(0.25, 0.95, d));
      g.shins[i].rotation.set(lerp(-1.1, -1.25, d), 0, 0);
    });
    if (gg) {
      // Whichever hand is nearer goes for it.
      const lx = (hx - hx * 0.7) * -1, i = lx < 0 ? 0 : 1;
      reach(g, i, clamp(lx + (i ? 0.3 : -0.3), -0.75, 0.75), clamp(hy - 0.56, -0.2, 1.1), -0.35);
      reach(g, 1 - i, (i ? -1 : 1) * 0.5, 0.15, -0.3);
    } else {
      const hi = phase === "shot" || phase === "after" ? clamp(tp * 6, 0, 1) : 0, side = tx - gx;
      for (const i of [0, 1]) {
        const mine = (i ? -1 : 1) * side > 0.05 ? hi : 0;
        reach(g, i, (i ? 1 : -1) * lerp(0.5, 0.78, mine), lerp(0.1, clamp(ty - 0.5, 0, 0.95), mine), -0.3);
      }
    }
    g.stick.position.set(0.34, 0.15, -0.35);
    g.stick.rotation.set(-0.1, 0.5, 0.2);
  }
  return {
    reset() {
      people();
      goals = [[], []];
      over = false;
      crowd.cheer = red0 = noteT = 0;
      who = h.duo ? first : 0;
      if (h.duo) first = other(first);
      setup();
    },
    update(dt) {
      t += dt;
      tp += dt;
      noteT -= dt;
      red0 = Math.max(0, red0 - dt);
      (lamp.material as THREE.MeshBasicMaterial).color.set(red0 > 0 && Math.sin(t * 22) > -0.2 ? "#ff2a3a" : "#5a1018").multiplyScalar(red0 > 0 ? 2.4 : 1);
      crowd.draw(dt);
      if (over) return pose(dt);
      const i = h.input, g = guard(), w = who, q = h.auto ? 0.6 : foe()[3];
      if (h.duo) seats.forEach((k) => k.read(i, h.w, h.h));
      h.stat(h.duo ? `${goals[0].filter(Boolean).length} : ${goals[1].filter(Boolean).length}` : g ? "Stop the shot" : "Score!");
      if (g) {
        // Move the glove: the mouse points, a finger drags.
        if (i.axis || i.held("ArrowUp", "ArrowDown", "KeyW", "KeyS")) {
          hx -= i.axis * 3.6 * dt;
          hy += ((i.held("ArrowUp", "KeyW") ? 1 : 0) - (i.held("ArrowDown", "KeyS") ? 1 : 0)) * 3 * dt;
          drag = true;
        } else if (i.touch) {
          if (i.pressed) {
            ox = hx;
            hold = hy;
          }
          if (i.down) {
            const [a, b] = mouth(i.x, i.y), [c, d] = mouth(i.sx, i.sy);
            hx = ox + (a - c) * 1.25;
            hy = hold + (b - d) * 1.25;
          }
        } else if (!drag) {
          const [a, b] = mouth(i.x, i.y);
          hx += (a - hx) * ease(24, dt);
          hy += (b - hy) * ease(24, dt);
        }
        if (!i.axis && !i.touch && i.pressed) drag = false;
        hx = clamp(hx, -GW, GW);
        hy = clamp(hy, 0.15, GH);
      }
      if (phase === "ready") {
        if (tp > (g ? 0.9 : 0.6)) {
          phase = "skate";
          tp = 0;
          h.sound.tone(2100, 0.25, { type: "square", vol: 0.05 });
        }
      } else if (phase === "skate") {
        const sp = w && !h.duo ? 7.4 + q * 2.2 : 7.6;
        z -= sp * dt;
        let want = 0, go: [number, number] | null = null;
        if (!human(w)) {
          want = clamp((Math.sin(tp * plan.n * 2.2) * 1.9 * plan.deke - x) * 2, -1, 1);
          if (z < plan.z) {
            // Shoots at the side the keeper has left open.
            if (!g && Math.random() < 0.35 + q * 0.6) plan.x = (gx > 0 ? -1 : 1) * Math.abs(plan.x);
            go = [plan.x, plan.y];
          }
        } else if (h.duo) {
          const s = seats[w];
          want = s.x;
          if (s.aHit) go = [(s.x || (gx > 0 ? -0.6 : 0.6)) * 1.02, s.y < -0.3 ? 1.35 : s.y > 0.3 ? 0.14 : 0.62];
        } else {
          want = i.axis;
          if (i.hit("Space", "Enter")) go = [(i.axis || (x > 0 ? -1 : 1)) * 0.98, i.held("ArrowUp", "KeyW") ? 1.36 : i.held("ArrowDown", "KeyS") ? 0.14 : 0.66];
          if (i.touch) {
            if (i.down) want = clamp((i.x - i.sx) / 50, -1, 1);
            // A quick tap on the goal shoots, a drag steers.
            if (i.pressed) hold = 0;
            hold += dt;
            const [a, b] = mouth(i.x, i.y);
            if (i.released && hold < 0.24 && Math.abs(a) < 2.6 && b > -0.4) go = [a, b];
          } else {
            if (!i.axis) want = clamp(((i.x / h.w) * 2 - 1) * 1.5 - x * 0.28, -1, 1);
            if (i.pressed) go = mouth(i.x, i.y);
          }
        }
        vx += (want * 6.4 - vx) * ease(5.5, dt);
        lean += (vx - lean) * ease(6, dt);
        x = clamp(x + vx * dt, -5.5, 5.5);
        snow -= dt;
        if (Math.abs(vx) > 3.5 && snow < 0) {
          snow = 0.05;
          st.bits.one(x - Math.sign(vx) * 0.2, 0.06, z + 0.2, vx * 0.5 + rand(-1, 1), rand(0.8, 2), rand(0, 2), "#ffffff", 0.1, 0.4, 6);
        }
        // The keeper slides across, always a moment behind.
        if (h.duo) {
          gvx += (seats[other(w)].x * 3.1 - gvx) * ease(8, dt);
          drop += ((seats[other(w)].a ? 1 : 0) - drop) * ease(12, dt);
        } else if (!g) {
          const aim = clamp(x * clamp(1.15 - z / 26, 0.25, 0.9) * 0.42, -GW * 0.7, GW * 0.7);
          gvx += (clamp((aim - gx) * (4 + q * 5), -(1.1 + q * 1.6), 1.1 + q * 1.6) - gvx) * ease(3.5 + q * 4, dt);
        }
        gx = clamp(gx + gvx * dt, -0.95, 0.95);
        px = x + 0.34 + clamp(lean * 0.05, -0.35, 0.35) + Math.sin(ph) * 0.07;
        pz = z - 1.15;
        py = 0.06;
        if (go) shoot(go[0], go[1]);
        else if (z < NEAR) {
          if (human(w) || h.duo) finish("poke");
          else shoot(plan.x, plan.y);
        }
      } else if (phase === "shot") {
        const k = clamp(tp / T, 0, 1);
        px = lerp(sx0, tx, k);
        pz = lerp(sz0, 0.05, k);
        py = lerp(0.06, ty, k) + Math.sin(k * Math.PI) * 0.12;
        z = Math.max(z - 4 * dt, 2.4);
        if (!g) {
          const late = h.duo ? 9 : 0.16 - q * 0.06;
          if (tp > late) {
            gx += clamp(tx - gx, -1, 1) * (1.1 + q * 1.7) * dt;
            drop += ((ty < 0.6 ? 1 : 0.3) - drop) * ease(9, dt);
          }
        }
        if (k >= 1) resolve();
      } else {
        // After a long shot the skater follows it in.
        if (z > 4.5) z -= 15 * dt;
        if (res === "goal") {
          pz = Math.max(-0.75, pz - dt * 9);
          py = Math.max(0.06, py - dt * 2);
        } else if (res === "wide") {
          pz = Math.max(-4.8, pz - dt * 20);
        } else {
          pz += dt * (res === "poke" ? 7 : 4);
          px += dt * Math.sign(tx - gx || 1) * 5;
          py = Math.max(0.06, py - dt * 3);
        }
        if (tp > 1.7) next();
      }
      puck.position.set(px, py, pz);
      puck.rotation.y += dt * (phase === "shot" ? 26 : 3);
      if (phase === "shot") trail.unshift(new THREE.Vector3(px, py, pz));
      else trail.pop();
      trail.length = Math.min(14, trail.length);
      trail.forEach((p, k) => tm.setMatrixAt(k, m4.makeScale(1 - k / 15, 1 - k / 15, 1 - k / 15).setPosition(p)));
      tm.count = trail.length;
      tm.instanceMatrix.needsUpdate = true;
      aimM.visible = g || (phase === "skate" && human(w) && !h.duo && !i.touch && !i.axis);
      if (g) aimM.position.set(hx, hy, 0.3);
      else if (aimM.visible) {
        const [a, b] = mouth(i.x, i.y);
        aimM.position.set(clamp(a, -2.3, 2.3), clamp(b, 0.08, 2.4), 0.05);
      }
      aimM.scale.setScalar(g ? 2.1 : 1);
      (aimM.material as THREE.MeshBasicMaterial).color.set(g ? "#7affb0" : "#ffe14a");
      pose(dt);
      camera(ease(g ? 9 : 5, dt));
    },
    draw(dt) {
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g, W = Math.min(370, o.w - 14), x0 = o.w / 2 - W / 2;
        ([0, 1] as Who[]).forEach((w) => {
          const bw = W / 2 - 3, bx = x0 + w * (W / 2 + 3), c = h.duo ? COL[w] : w ? foe()[1] : (KIT[h.skin] ?? KIT.maple)[0], r = goals[w], n = Math.max(5, r.length, goals[1 - w].length), from = Math.max(0, n - 5);
          rr(g, bx, 54, bw, 46, 13);
          g.fillStyle = INK;
          g.fill();
          if (who === w && !over) {
            g.lineWidth = 2.5;
            g.strokeStyle = "#ffffff";
            g.stroke();
          }
          rr(g, bx, 54, 40, 46, 13);
          g.fillStyle = c;
          g.fill();
          label(g, String(r.filter(Boolean).length), bx + 20, 78, 25, "#ffffff");
          const nm = h.duo ? NAME[w] : w ? foe()[0] : "You";
          label(g, nm, bx + 49, 68, Math.min(15, (bw - 56) / nm.length / 0.5), "#ffffff", "", "left");
          for (let i = 0; i < 5; i++) {
            const k = r[from + i];
            disc(g, bx + 55 + i * 17, 87, 5.5, k === undefined ? "rgba(255,255,255,.24)" : k ? "#3fdc7a" : "#ff5a5a");
          }
        });
        if (noteT > 0 && !h.auto) {
          g.globalAlpha = clamp(noteT * 3, 0, 1);
          label(g, note, o.w / 2, o.h * 0.32, Math.min(54, o.w / 8) * (1 + Math.max(0, noteT - 1.3) * 2), res === "goal" ? "#ffd23f" : "#ffffff");
          g.globalAlpha = 1;
        }
        if (!h.duo && goals[0].length + goals[1].length < 2 && (phase === "ready" || phase === "skate") && !h.auto) label(g, guard() ? (h.input.touch ? "Drag to move your glove" : "Move the mouse to block") : h.input.touch ? "Drag to steer, tap the goal to shoot" : "Move to steer, click the goal to shoot", o.w / 2, o.h - 26, 16, "#ffe9a8");
        if (h.duo) seats.forEach((q, i) => q.draw(o, h.input, i === who ? "Shoot" : "Drop", ""));
      });
    },
    poster() {
      who = 0;
      setup();
      phase = "skate";
      x = 0;
      z = 5;
      vx = -4;
      lean = -5;
      ph = 1.1;
      gk[1].root.visible = false;
      pose(0);
      sk[0].root.rotation.y = 2.75;
      puck.position.set(-0.78, 0.07, 5.95);
      puck.scale.setScalar(1.25);
      aimM.visible = false;
      tm.count = 0;
      for (let i = 0; i < 22; i++) st.bits.one(-0.4 + rand(-0.6, 0.6), 0.06, 5.8 + rand(-0.3, 0.3), rand(-2, 2), rand(1, 3.2), rand(-0.5, 2), "#ffffff", 0.1, 0.9, 7);
      st.bits.update(0.16);
      st.cam.position.set(-0.75, 1.25, 8.6);
      look.set(-0.15, 0.98, 5);
      st.cam.fov = 40;
      st.cam.updateProjectionMatrix();
      st.cam.lookAt(look);
      st.follow(0, 0, 5);
      v.draw(0);
    },
    resize: (w, hh, d) => v.resize(w, hh, d),
    destroy: () => v.destroy(),
  };
}
