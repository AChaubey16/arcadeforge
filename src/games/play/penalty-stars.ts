import { Kid, Stage, THREE, bake, ball, box, cyl, lite, mat, mesh, soft, tex, type Outfit } from "../kit/three";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, pick, rand, seeded, type Game, type Host } from "../kit/types";
import { COL, NAME, Seat, other, type Who } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 124, root: 36, mood: "major", chords: [0, 4, 5, 3], lead: [0, 0, 4, -1, 2, 2, 4, -1, 5, 4, 2, -1, 4, 2, 1, -1] };

const GW = 3.7, GH = 2.5, SPOT = 11, DEEP = -1.7;
const KITS: Record<string, [string, string]> = { sunrise: ["#ff5a36", "#ffffff"], ocean: ["#1f7bff", "#ffd23f"], forest: ["#1d8f4e", "#ffffff"], gold: ["#ffc21a", "#23212e"] };
const TEAMS: { name: string; kit: [string, string]; skin: string; hair: string }[] = [
  { name: "Pebble Town", kit: ["#8b93a8", "#ffffff"], skin: "#f3b98c", hair: "#8a5a36" },
  { name: "Lobster Bay", kit: ["#e8344a", "#ffd9c0"], skin: "#c98a5e", hair: "#23212e" },
  { name: "Mint Rovers", kit: ["#16c4a0", "#ffffff"], skin: "#f6c6a2", hair: "#ff8f2a" },
  { name: "Night Owls", kit: ["#3a2f7a", "#ffd23f"], skin: "#8a5a3c", hair: "#1a1320" },
  { name: "Royal Geese", kit: ["#ffffff", "#ff8a1f"], skin: "#e0a578", hair: "#f4e08a" },
  { name: "Thunder Park", kit: ["#ffcf1f", "#2b2f45"], skin: "#c98a5e", hair: "#5b3420" },
  { name: "Violet United", kit: ["#a04be0", "#ffffff"], skin: "#f3b98c", hair: "#23212e" },
  { name: "Iron Bears", kit: ["#2b2f45", "#ff4f5e"], skin: "#8a5a3c", hair: "#1a1320" },
];
const suit = (k: [string, string], skin: string, hair: string): Outfit => ({ skin, hair, top: k[0], trim: k[1], legs: k[1], shoes: "#23212e" });

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#2a5bd7", "#ffd3a8"], fog: [60, 130], fov: 38, sun: { dir: [-9, 16, 12], area: 17, power: 2.7 }, ambient: { sky: "#e4edff", ground: "#7fc08a", power: 2.0 } });
  const ui = new Overlay(h);
  const S = st.scene;

  /* pitch */
  const grass = tex(512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#58c255" : "#4bb34b";
      g.fillRect(0, i * 64, 512, 64);
    }
    const r = seeded(9);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,50,0,.06)";
      g.fillRect(r() * 512, r() * 512, 2, 5);
    }
  });
  grass.repeat.set(5, 5);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2).translate(0, 0, 12), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }));
  pitch.receiveShadow = true;
  S.add(pitch);
  const line = (w: number, d: number, x: number, z: number) => box(w, 0.012, d, "#ffffff", [x, 0.012, z]);
  const spotG = [line(50, 0.13, 0, 0), line(18.4, 0.13, 0, 5.5), line(0.13, 5.5, -9.2, 2.75), line(0.13, 5.5, 9.2, 2.75), line(34, 0.13, 0, 16.5), line(0.13, 16.5, -17, 8.25), line(0.13, 16.5, 17, 8.25), cyl(0.14, 0.14, 0.014, 18, "#ffffff", [0, 0.012, SPOT])];
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * 1.86 + 0.64;
    const x = Math.cos(a) * 9.15, z = SPOT + Math.sin(a) * 9.15;
    if (z > 16.4) spotG.push(box(1.12, 0.012, 0.13, "#ffffff", [x, 0.012, z], [0, -a + Math.PI / 2, 0]));
  }
  S.add(mesh(bake(spotG), mat.solid, false, true));

  /* goal */
  const post = "#ffffff";
  const frame = mesh(
    bake([
      cyl(0.075, 0.075, GH + 0.08, 14, post, [-GW - 0.07, GH / 2, 0]),
      cyl(0.075, 0.075, GH + 0.08, 14, post, [GW + 0.07, GH / 2, 0]),
      cyl(0.075, 0.075, GW * 2 + 0.29, 14, post, [0, GH + 0.05, 0], [0, 0, Math.PI / 2]),
      cyl(0.035, 0.035, GH, 8, "#cfd6e4", [-GW - 0.07, GH / 2, DEEP]),
      cyl(0.035, 0.035, GH, 8, "#cfd6e4", [GW + 0.07, GH / 2, DEEP]),
      cyl(0.03, 0.03, -DEEP, 8, "#cfd6e4", [-GW - 0.07, GH + 0.04, DEEP / 2], [Math.PI / 2, 0, 0]),
      cyl(0.03, 0.03, -DEEP, 8, "#cfd6e4", [GW + 0.07, GH + 0.04, DEEP / 2], [Math.PI / 2, 0, 0]),
    ]),
    mat.gloss
  );
  S.add(frame);
  const netT = tex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 7;
    g.strokeRect(0, 0, 64, 64);
  });
  const netMat = (u: number, v: number) => {
    const t = netT.clone();
    t.repeat.set(u, v);
    t.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 });
  };
  const back = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2 + 0.14, GH, 40, 14), netMat(37, 12.5));
  back.position.set(0, GH / 2, DEEP);
  const nets = [back];
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(-DEEP, GH), netMat(8.5, 12.5));
    m.rotation.y = Math.PI / 2;
    m.position.set(s * (GW + 0.07), GH / 2, DEEP / 2);
    nets.push(m);
  }
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(GW * 2 + 0.14, -DEEP), netMat(37, 8.5));
  roof.rotation.x = Math.PI / 2;
  roof.position.set(0, GH + 0.04, DEEP / 2);
  nets.push(roof);
  nets.forEach((n) => S.add(n));
  const bp = back.geometry.attributes.position as THREE.BufferAttribute;
  let ripX = 0, ripY = 0, ripT = 9, ripA = 0;

  /* stadium: one stand per side; the one behind the camera is hidden */
  const crowdM: { m: THREE.InstancedMesh; base: Float32Array; ph: Float32Array }[] = [];
  const shirts = ["#ff4f7b", "#ffd23f", "#2f8bff", "#2fd36b", "#ffffff", "#a04be0", "#ff8f2a", "#ff3b46"];
  const fan = () => lite(() => bake([soft(0.62, 0.72, 0.42, 0.16, "#ffffff", [0, 0.36, 0]), box(0.16, 0.5, 0.16, "#ffffff", [-0.36, 0.78, 0], [0, 0, 0.35]), box(0.16, 0.5, 0.16, "#ffffff", [0.36, 0.78, 0], [0, 0, -0.35])]));
  const headG = () => ball(0.24, "#ffffff", [0, 0.98, 0], undefined, 8);
  const adT = tex(1024, 64, (g) => {
    ["#5b3df5", "#ff4f7b", "#12b886", "#ff9f1c"].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(i * 256, 0, 256, 64);
      g.fillStyle = "#ffffff";
      g.font = "900 38px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(["BOPZI", "PLAY ON!", "BOPZI", "GOOAL!"][i], i * 256 + 128, 35);
    });
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  function stand(w: number, dist: number, turn: number, cx: number, cz: number, seed: number) {
    const G = new THREE.Group();
    const parts: THREE.BufferGeometry[] = [];
    const rows = 9;
    for (let i = 0; i < rows; i++) parts.push(box(w, 1 + i * 0.72, 1.25, i % 2 ? "#46507a" : "#3d4670", [0, (1 + i * 0.72) / 2 + 0.5, -dist - i * 1.25]));
    parts.push(box(w, 0.35, 13, "#f4f6fc", [0, 12.4, -dist - 7], [0.13, 0, 0]), box(w, 0.7, 0.3, "#5b3df5", [0, 11.7, -dist - 0.7]));
    for (let i = 0; i <= 4; i++) parts.push(box(0.35, 12, 0.35, "#dfe5ef", [(i / 4 - 0.5) * w, 6, -dist - 11.5]));
    G.add(mesh(bake(parts), mat.solid, false, true));
    const adc = adT.clone();
    adc.repeat.set(Math.round(w / 16), 1);
    adc.needsUpdate = true;
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), new THREE.MeshStandardMaterial({ map: adc, emissive: "#ffffff", emissiveMap: adc, emissiveIntensity: 0.35, roughness: 0.6 }));
    ad.position.set(0, 0.55, -dist + 0.9);
    G.add(ad);
    const r = seeded(seed), n = Math.floor(w / 0.92) * rows;
    for (const part of [0, 1]) {
      const m = new THREE.InstancedMesh(part ? headG() : fan(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), n);
      const base = new Float32Array(n * 3), ph = new Float32Array(n), rr2 = seeded(seed + 5);
      let k = 0;
      for (let i = 0; i < rows; i++) for (let j = 0; j < Math.floor(w / 0.92); j++) {
        if (rr2() < 0.09) continue;
        base[k * 3] = (j + 0.5 + (rr2() - 0.5) * 0.3) * 0.92 - w / 2;
        base[k * 3 + 1] = 1.45 + i * 0.72;
        base[k * 3 + 2] = -dist - i * 1.25 + 0.1;
        ph[k] = rr2() * TAU;
        m.setMatrixAt(k, m4.makeTranslation(base[k * 3], base[k * 3 + 1], base[k * 3 + 2]));
        m.setColorAt(k, col.set(part ? ["#f3c19b", "#c98a5e", "#8a5a3c", "#e0a578"][Math.floor(r() * 4)] : shirts[Math.floor(r() * shirts.length)]));
        k++;
      }
      m.count = k;
      m.computeBoundingSphere();
      G.add(m);
      crowdM.push({ m, base, ph });
    }
    G.rotation.y = turn;
    G.position.set(cx, 0, cz);
    S.add(G);
    return G;
  }
  const endA = stand(48, 6.5, 0, 0, 0, 3);
  const endB = stand(48, 9, Math.PI, 0, 24, 7);
  stand(46, 0, Math.PI / 2, -24, 12, 11);
  stand(46, 0, -Math.PI / 2, 24, 12, 13);
  const lampG = bake([cyl(0.35, 0.5, 21, 10, "#dfe5ef", [0, 10.5, 0]), soft(6, 3.4, 0.5, 0.2, "#dfe5ef", [0, 21.5, 0])]);
  const bulbs: THREE.BufferGeometry[] = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) bulbs.push(cyl(0.58, 0.58, 0.2, 16, "#fffbe0", [(a - 1.5) * 1.4, 20.8 + b * 1.4, 0.3], [Math.PI / 2, 0, 0]));
  const bulbG = bake(bulbs);
  for (const [x, z] of [[-27, -13], [27, -13], [-27, 40], [27, 40]]) {
    const g = new THREE.Group();
    g.add(mesh(lampG, mat.solid, false), mesh(bulbG, mat.glow, false));
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, 12 - z);
    S.add(g);
  }

  /* ball, gloves, aim */
  const phi = (1 + Math.sqrt(5)) / 2, L0 = Math.hypot(1, phi);
  const spots: THREE.BufferGeometry[] = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) for (const p of [[0, a, b], [a, b, 0], [b, 0, a]]) {
    const g = new THREE.CylinderGeometry(0.075, 0.085, 0.02, 5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(p[0] / L0, p[1] / L0, p[2] / L0)));
    g.translate((p[0] / L0) * 0.212, (p[1] / L0) * 0.212, (p[2] / L0) * 0.212);
    const c = new Float32Array(g.attributes.position.count * 3);
    col.set("#23212e");
    for (let i = 0; i < c.length; i += 3) col.toArray(c, i);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.deleteAttribute("uv");
    spots.push(g.toNonIndexed());
  }
  const ballM = mesh(bake([ball(0.215, "#ffffff", [0, 0, 0], undefined, 24), ...spots]), mat.gloss);
  S.add(ballM);
  const gloveG = (s: number, a: string, b: string) => bake([soft(0.42, 0.46, 0.2, 0.09, a, [0, 0, 0]), ...[-1.5, -0.5, 0.5, 1.5].map((k) => soft(0.115, 0.34 - Math.abs(k) * 0.03, 0.17, 0.05, a, [k * 0.108, 0.35, 0], [0, 0, -k * 0.07])), soft(0.13, 0.32, 0.18, 0.05, a, [s * -0.27, 0.06, 0], [0, 0, s * 0.75]), soft(0.34, 0.3, 0.05, 0.02, b, [0, 0.02, 0.1]), soft(0.34, 0.3, 0.05, 0.02, b, [0, 0.02, -0.1]), soft(0.38, 0.17, 0.24, 0.06, b, [0, -0.29, 0])]);
  let gloves: THREE.Mesh[] = [];
  const ring = (c: string) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.39, 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, side: THREE.DoubleSide }));
    m.renderOrder = 5;
    S.add(m);
    return m;
  };
  const aimM = ring("#ffffff"), warnM = ring("#ff3b46");
  const trailM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.32, depthWrite: false }), 18);
  trailM.frustumCulled = false;
  S.add(trailM);
  let trail: THREE.Vector3[] = [];

  /* people */
  let me: Kid | null = null, foe: Kid | null = null, shown = "";
  const tilt = new THREE.Group();
  S.add(tilt);
  const keepers: Kid[] = [];
  let foeKeeper: Kid | null = null, foeShown = -1;
  const team = () => TEAMS[(match - 1) % TEAMS.length];
  const mine = () => KITS[h.skin] ?? KITS.sunrise;
  function pair() {
    const keep = other(kicker);
    if (!shooters[kicker]) shooters[kicker] = new Kid(suit(DKIT[kicker], kicker ? "#c98a5e" : "#f3b98c", kicker ? "#23212e" : "#5b3420"));
    if (!divers[keep]) {
      const d = (divers[keep] = new Kid({ skin: keep ? "#c98a5e" : "#f3b98c", hair: keep ? "#23212e" : "#5b3420", top: COL[keep], trim: "#23212e", legs: "#23212e", shoes: "#ffffff" }));
      d.root.rotation.y = Math.PI;
      for (const f of d.fore) f.add(mesh(ball(0.19, "#ffffff", [0, -0.36, 0], [1, 1.1, 0.8], 14), mat.gloss));
    }
    if (me) S.remove(me.root);
    if (foeKeeper) tilt.remove(foeKeeper.root);
    S.add((me = shooters[kicker]).root);
    tilt.add((foeKeeper = divers[keep]).root);
    // Solo play builds its own people again afterwards.
    shown = "duo";
    foeShown = -1;
    if (!foe) {
      foe = new Kid(suit(team().kit, team().skin, team().hair));
      S.add(foe.root);
    }
  }
  function people() {
    if (h.duo) return pair();
    if (shown !== h.skin) {
      shown = h.skin;
      if (me) S.remove(me.root);
      gloves.forEach((g) => S.remove(g));
      me = new Kid(suit(mine(), "#f3b98c", "#5b3420"));
      S.add(me.root);
      gloves = [-1, 1].map((s) => mesh(gloveG(s, mine()[0], mine()[1] === "#ffffff" ? "#ffd23f" : mine()[1]), mat.gloss));
      gloves.forEach((g) => S.add(g));
    }
    if (foeShown !== match) {
      foeShown = match;
      if (foe) S.remove(foe.root);
      if (foeKeeper) tilt.remove(foeKeeper.root);
      const T = team();
      foe = new Kid(suit(T.kit, T.skin, T.hair));
      S.add(foe.root);
      foeKeeper = new Kid({ skin: T.skin, hair: T.hair, top: match % 2 ? "#d4ff3a" : "#ff8ad1", trim: "#23212e", legs: "#23212e", shoes: "#ffffff" });
      foeKeeper.root.rotation.y = Math.PI;
      for (const f of foeKeeper.fore) f.add(mesh(ball(0.19, "#ffffff", [0, -0.36, 0], [1, 1.1, 0.8], 14), mat.gloss));
      tilt.add(foeKeeper.root);
      keepers[0] = foeKeeper;
    }
  }

  type Result = "goal" | "save" | "post" | "miss";
  let match = 1, my: boolean[] = [], their: boolean[] = [], turn: "shoot" | "save" = "shoot", ph: "intro" | "aim" | "run" | "fly" | "after" = "intro";
  let tm = 0, t = 0, pts = 0, T = 0.8, tx = 0, ty = 1, bend = 0, k = 0, result: Result | null = null, fade = 0, cheer = 0, sad = 0;
  let hx = 0, hy = 1.75, kDelay = 0, kErrX = 0, kErrY = 0, kFall = 0, kLean = 0, sway = 0;
  let gx = 0, gy = 1.2, ax = 0, ay = 1.2, charge = 0, keyAim = false, path: { x: number; y: number; t: number }[] = [], drag = false, wait = 0, slow = 1, over = false, foeT = 0, botX = 0, botY = 0, tip = 0;
  const b = new THREE.Vector3(0, 0.215, SPOT), bv = new THREE.Vector3();
  /* two players: one shoots, the other dives, and they swap after every kick */
  const seats = [new Seat(0), new Seat(1)];
  const DKIT: [string, string][] = [["#ff5a36", "#ffffff"], ["#2f8bff", "#ffffff"]];
  const shooters: Kid[] = [], divers: Kid[] = [];
  let kicker: Who = 0, opens = 0, kBase = 0, flickId = -1, diveId = -1;
  const hard = () => match - 1 + (h.auto ? 1 : 0);
  const live = () => h.phase === "play";

  function camera(snap: number) {
    const tall = st.cam.aspect < 0.9, asp = st.cam.aspect;
    let px, py, pz, lx, ly, lz, f;
    if (turn === "shoot") {
      const close = ph === "fly" || ph === "after" ? 1 : 0;
      px = close ? 1.25 + b.x * 0.12 : 0;
      py = 2.35;
      pz = 16.6 - close * 2.6;
      lx = close ? b.x * 0.2 : 0;
      ly = tall ? 0.9 : 0.45;
      lz = 0;
      f = tall ? clamp((2 * Math.atan(0.31 / asp) * 180) / Math.PI, 38, 66) : 38;
    } else {
      px = gx * 0.12;
      py = tall ? 2.3 : 1.95;
      pz = tall ? -9.4 : -6.7;
      lx = gx * 0.05;
      ly = tall ? 1.6 : 1.35;
      lz = 11;
      f = tall ? clamp((2 * Math.atan(0.47 / asp) * 180) / Math.PI, 40, 84) : 42;
    }
    const c = st.cam;
    c.position.lerp(v.set(px, py, pz), snap);
    look.lerp(v.set(lx, ly, lz), snap);
    c.fov += (f - c.fov) * snap;
    c.updateProjectionMatrix();
    c.lookAt(look);
  }
  const look = new THREE.Vector3(0, 0.5, 0);
  function setup() {
    people();
    ph = tm < -1 ? "intro" : "aim";
    result = null;
    k = charge = 0;
    b.set(0, 0.215, SPOT);
    bv.set(0, 0, 0);
    trail = [];
    slow = 1;
    drag = false;
    path = [];
    kFall = kLean = 0;
    hx = 0;
    hy = 1.75;
    gx = gy = 0;
    gy = 1.2;
    ax = 0;
    ay = 1.2;
    keyAim = false;
    wait = rand(0.7, 1.4);
    foeT = 0;
    kBase = 0;
    flickId = diveId = -1;
    if (h.duo) seats.forEach((q) => q.reset());
    const s = turn === "shoot";
    me!.root.visible = s;
    foe!.root.visible = !s;
    tilt.visible = s;
    gloves.forEach((g) => (g.visible = !s));
    st.hemi.intensity = s ? 2 : 3;
    endA.visible = s;
    endB.visible = !s;
    nets.forEach((n) => ((n.material as THREE.MeshBasicMaterial).opacity = s ? 0.85 : 0.3));
    me!.root.position.set(-1.15, 0, SPOT + 1.7);
    me!.root.rotation.set(0, -0.55, 0);
    foe!.root.position.set(1.1, 0, SPOT + 3);
    foe!.root.rotation.set(0, 0.3, 0);
    if (!s) {
      // Where they will put it: later teams find the corners and hit harder.
      const d = hard(), r = Math.min(1, 0.45 + d * 0.09);
      tx = rand(0.35, 1) * pick([-1, 1]) * (GW - 0.45) * (0.45 + r * 0.55);
      ty = rand(0.35, lerp(1.5, GH - 0.3, r));
      T = Math.max(0.56, 1.02 - d * 0.055) * rand(0.94, 1.08);
      bend = rand(-1, 1) * Math.min(2.6, 0.5 + d * 0.35);
      botX = tx + rand(-1, 1) * 0.7;
      botY = ty + rand(-0.5, 0.5);
    }
    camera(1);
  }
  function reset() {
    match = 1;
    pts = 0;
    my = [];
    their = [];
    turn = "shoot";
    if (h.duo) kicker = (opens++ % 2) as Who;
    over = false;
    cheer = sad = fade = 0;
    tip = 0;
    tm = -2;
    if (h.auto) match = 3;
    if (h.phase !== "play") tm = 0;
    setup();
    tm = 0;
  }
  function toGoal(sx: number, sy: number): [number, number] {
    v.set((sx / h.w) * 2 - 1, 1 - (sy / h.h) * 2, 0.5).unproject(st.cam).sub(st.cam.position);
    const s = -st.cam.position.z / v.z;
    return [st.cam.position.x + v.x * s, st.cam.position.y + v.y * s];
  }
  function strike(x: number, y: number, time: number, bd: number) {
    tx = x;
    ty = Math.max(0.215, y);
    T = time;
    bend = bd;
    ph = "run";
    tm = 0;
    aimM.visible = false;
    const d = hard();
    kDelay = Math.max(0.1, 0.36 - d * 0.028) * rand(0.8, 1.2);
    // Bend fools the keeper, so does pace.
    const e = Math.max(0.3, 1.55 - d * 0.13) + Math.abs(bd) * 0.3;
    kErrX = rand(-1, 1) * e;
    kErrY = rand(-0.7, 0.7) * Math.min(1, e);
    if (Math.random() < Math.max(0.06, 0.3 - d * 0.03)) kErrX = -2 * Math.sign(tx || 1) * rand(0.8, 1.4) - tx * 0.6;
  }
  function pos(kk: number, out: THREE.Vector3) {
    const c = 4 * kk * (1 - kk);
    return out.set(tx * kk + bend * c * 0.5, lerp(0.215, ty, kk) + c * (0.35 + ty * 0.1), SPOT * (1 - kk));
  }
  function finish(r: Result) {
    result = r;
    ph = "after";
    tm = 0;
    if (h.duo) {
      (kicker ? their : my).push(r === "goal");
      cheer = 1.8;
      if (live()) {
        h.toast(r === "goal" ? "GOAL!" : r === "save" ? `${NAME[other(kicker)]} saves it!` : r === "post" ? "Off the post!" : "Missed!", r === "goal" || r === "save");
        h.sound.winner();
        h.sound.noise(1.5, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.3 });
      }
      if (r !== "miss") for (let i = 0; i < 4; i++) st.bits.burst(rand(-4, 4), rand(2.6, 4), 0.5, [COL[r === "goal" ? kicker : other(kicker)], "#ffffff", "#ffd23f"], 16, 6, 0.16, 1.4, 6);
      return;
    }
    const good = turn === "shoot" ? r === "goal" : r !== "goal";
    (turn === "shoot" ? my : their).push(r === "goal");
    const corner = clamp((Math.abs(tx) / GW) * 0.6 + (Math.abs(ty - GH / 2) / (GH / 2)) * 0.5 - 0.2, 0, 1);
    if (good) {
      cheer = 1.8;
      const p = turn === "shoot" ? 10 + Math.round(corner * 15) : r === "save" ? 15 : 5;
      pts += p;
      if (live()) {
        h.toast(turn === "shoot" ? (corner > 0.72 ? `Top corner! +${p}` : `Goal! +${p}`) : r === "save" ? `Saved! +${p}` : `${r === "post" ? "Off the post" : "Wide"}! +${p}`, corner > 0.72 || r === "save");
        h.coin(turn === "shoot" ? (corner > 0.72 ? 3 : 1) : 2);
        h.sound.winner();
        h.sound.noise(1.5, { f: 900, to: 1500, type: "bandpass", q: 0.7, vol: 0.3 });
      }
    } else {
      sad = 1.5;
      if (live()) {
        h.toast(turn === "save" ? "They scored" : r === "save" ? "Keeper got it" : r === "post" ? "Off the post!" : "Missed!");
        h.sound.noise(1, { f: 420, to: 260, type: "bandpass", q: 0.8, vol: 0.26 });
      }
    }
    if (r === "goal") {
      for (let i = 0; i < 4; i++) st.bits.burst(rand(-4, 4), rand(2.6, 4), turn === "shoot" ? 0.5 : 3, turn === "shoot" ? [mine()[0], mine()[1], "#ffd23f"] : [...team().kit], turn === "shoot" ? 18 : 6, 6, 0.16, 1.4, 6);
    }
  }
  function decided() {
    const a = my.filter(Boolean).length, c = their.filter(Boolean).length;
    const la = Math.max(0, 5 - my.length), lc = Math.max(0, 5 - their.length);
    if (my.length <= 5 && their.length <= 5 && (la || lc)) return a > c + lc ? 1 : c > a + la ? -1 : 0;
    return my.length === their.length && a !== c ? Math.sign(a - c) : 0;
  }
  function next() {
    const d = decided();
    if (h.duo) {
      const a = my.filter(Boolean).length, c = their.filter(Boolean).length;
      if (d) {
        over = true;
        h.duel(d > 0 ? 0 : 1, `${Math.max(a, c)}-${Math.min(a, c)} on penalties`);
        return;
      }
      kicker = other(kicker);
      setup();
      tm = 0;
      return;
    }
    if (d) {
      const a = my.filter(Boolean).length, c = their.filter(Boolean).length;
      if (d > 0) {
        pts += 50;
        if (live()) {
          h.toast(`${team().name} are out! +50`, true);
          h.coin(10);
        }
        match++;
        my = [];
        their = [];
        turn = "shoot";
        tm = -2;
      } else {
        over = true;
        h.over(`${team().name} won ${c}-${a}`);
        return;
      }
    } else turn = turn === "shoot" ? "save" : "shoot";
    setup();
    tm = 0;
  }
  function kick(kid: Kid, kk: number) {
    // Run-up, then the right leg swings through.
    if (kk < 0.7) kid.run(kk * 22, 0.9);
    else {
      const s = (kk - 0.7) / 0.3;
      kid.legs[1].rotation.x = lerp(-1, 1.5, s);
      kid.shins[1].rotation.x = lerp(-1.4, 0, s);
      kid.legs[0].rotation.x = -0.15;
      kid.arms[0].rotation.set(0.9, 0, -0.9);
      kid.arms[1].rotation.set(-0.7, 0, 0.6);
      kid.body.rotation.x = lerp(0.1, -0.25, s);
    }
  }
  function idle(kid: Kid, s: number) {
    kid.run(0, 0);
    kid.arms.forEach((a, i) => a.rotation.set(0.1, 0, (i ? 1 : -1) * (0.3 + Math.sin(t * 2 + s) * 0.04)));
    kid.fore.forEach((f) => (f.rotation.x = 0.35));
    kid.body.position.y = 0.72 + Math.sin(t * 2.4 + s) * 0.012;
    kid.body.rotation.x = -0.05;
  }
  function party(kid: Kid) {
    kid.run(t * 11, 0.4);
    kid.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * (2.7 + Math.sin(t * 12) * 0.2)));
    kid.fore.forEach((f) => (f.rotation.x = 0.1));
  }

  /** Turn a swipe into a shot. */
  function flick() {
    const a = path[0], z = path[path.length - 1];
    const len = a && z ? Math.hypot(z.x - a.x, z.y - a.y) : 0;
    if (len > 34 && a.y - z.y > 20) {
      const time = Math.max(0.05, z.t - a.t), speed = len / h.h / time;
      let ex = z.x, ey = z.y, [wx, wy] = toGoal(ex, ey);
      // A short flick still reaches the goal, along the same line.
      const ux = (z.x - a.x) / len, uy = (z.y - a.y) / len;
      for (let n = 0; n < 160 && wy < 0.32; n++) {
        ex += ux * 6;
        ey += uy * 6;
        [wx, wy] = toGoal(ex, ey);
      }
      let dev = 0;
      for (const p of path) {
        const e = (p.x - a.x) * -uy + (p.y - a.y) * ux;
        if (Math.abs(e) > Math.abs(dev)) dev = e;
      }
      strike(clamp(wx, -9, 9), clamp(wy, 0.215, 6), clamp(1.02 - speed * 0.2, 0.46, 1.02), clamp((dev / h.h) * 16, -3, 3));
    }
    path = [];
  }
  function duoTurn(dt: number) {
    const i = h.input, K = seats[kicker], D = seats[other(kicker)], air = ph === "run" || ph === "fly";
    seats.forEach((q) => q.read(i, h.w, h.h));
    if (ph === "aim" && h.auto) {
      wait -= dt;
      if (wait < 0) {
        strike(rand(0.3, 0.93) * pick([-1, 1]) * GW, rand(0.4, GH - 0.35), rand(0.6, 0.85), rand(-1, 1));
        botX = Math.random() < 0.55 ? tx : -tx;
      }
    } else if (ph === "aim" && tm > 0.25) {
      // Swipes: the lower part of the screen belongs to the shooter.
      if (flickId < 0) i.fingers.forEach((f, id) => {
        if (id !== diveId && flickId < 0 && f.y > h.h * (i.touch ? 0.55 : 0.36)) {
          flickId = id;
          path = [];
          keyAim = false;
        }
      });
      if (flickId >= 0) {
        const f = i.fingers.get(flickId);
        drag = !!f;
        if (f) {
          const l = path[path.length - 1];
          if (!l || Math.hypot(l.x - f.x, l.y - f.y) > 3) path.push({ x: f.x, y: f.y, t });
        } else {
          flickId = -1;
          flick();
        }
      } else if (!i.touch) {
        if (K.x || K.y || K.a) keyAim = true;
        if (keyAim) {
          ax = clamp(ax + K.x * 5 * dt, -GW - 0.4, GW + 0.4);
          ay = clamp(ay - K.y * 3.4 * dt, 0.25, GH + 0.3);
          if (K.a) charge = Math.min(1, charge + dt * 1.15);
          else if (K.aUp && charge > 0) strike(ax, ay, lerp(1, 0.52, charge), 0);
        }
      }
    }
    /* the keeper: shuffle along the line, then one dive */
    let wx = 0, wy = 0;
    if (h.auto) {
      if (ph === "fly" && tm > 0.16) {
        wx = clamp(botX - hx, -1, 1);
        wy = clamp(ty - hy, -1, 1);
      }
    } else if (i.touch) {
      if (diveId < 0) i.fingers.forEach((f, id) => {
        if (id !== flickId && diveId < 0 && (f.y <= h.h * 0.55 || ph !== "aim")) diveId = id;
      });
      const f = i.fingers.get(diveId);
      if (f) {
        const [gx1, gy1] = toGoal(f.x, f.y), dx = gx1 - hx, dy = gy1 + 0.3 - hy, d = Math.hypot(dx, dy);
        if (d > 0.08) {
          const q = Math.min(1, d / 0.3) / d;
          wx = dx * q;
          wy = dy * q;
        }
      } else diveId = -1;
    } else {
      wx = D.x;
      wy = -D.y;
    }
    if (ph === "aim") {
      hx = clamp(hx + clamp(wx, -1, 1) * 3.2 * dt, -1.3, 1.3);
      kBase = hx;
    } else if (air && !result) {
      const sp = ph === "run" ? 5 : 9.2;
      hx = clamp(hx + wx * sp * dt, -GW + 0.2, GW - 0.2);
      hy = clamp(hy + wy * sp * 0.8 * dt, 0.35, GH + 0.05);
    }
    if (ph === "run") runUp();
  }
  function runUp() {
    const k2 = clamp(tm / 0.34, 0, 1);
    kick(me!, k2);
    me!.root.position.set(lerp(-1.15, -0.24, k2), 0, lerp(SPOT + 1.7, SPOT + 0.28, k2));
    if (k2 >= 1) {
      ph = "fly";
      tm = 0;
      thump();
    }
  }
  function shootTurn(dt: number) {
    if (h.duo) return duoTurn(dt);
    const i = h.input;
    if (ph === "aim") {
      if (h.auto) {
        wait -= dt;
        if (wait < 0) strike(rand(0.5, 0.93) * pick([-1, 1]) * GW, rand(0.4, GH - 0.35), rand(0.55, 0.85), rand(-1.6, 1.6));
        return;
      }
      if (i.pressed && i.y > h.h * 0.36) {
        drag = true;
        path = [];
        keyAim = false;
      }
      if (drag) {
        const l = path[path.length - 1];
        if (!l || Math.hypot(l.x - i.x, l.y - i.y) > 3) path.push({ x: i.x, y: i.y, t });
        if (!i.down) {
          drag = false;
          flick();
        }
        return;
      }
      const my2 = (i.held("ArrowUp", "KeyW") ? 1 : 0) - (i.held("ArrowDown", "KeyS") ? 1 : 0);
      if (i.axis || my2 || i.held("Space")) keyAim = true;
      if (keyAim) {
        ax = clamp(ax + i.axis * 4.4 * dt, -GW - 0.4, GW + 0.4);
        ay = clamp(ay + my2 * 3 * dt, 0.25, GH + 0.3);
        if (i.held("Space")) charge = Math.min(1, charge + dt * 1.15);
        else if (charge > 0) strike(ax, ay, lerp(1, 0.48, charge), 0);
      }
    } else if (ph === "run") runUp();
  }
  function thump() {
    st.bits.burst(0, 0.15, SPOT, ["#7fdc6a", "#4bb34b", "#ffffff"], 9, 3, 0.11, 0.4);
    if (live()) {
      h.sound.thud(1.1);
      h.sound.whoosh();
    }
  }
  function saveTurn(dt: number) {
    const i = h.input;
    if (h.auto) {
      if (ph === "fly") {
        gx += (botX - gx) * ease(7, dt);
        gy += (botY - gy) * ease(7, dt);
      }
    } else {
      const dy = (i.held("ArrowUp", "KeyW") ? 1 : 0) - (i.held("ArrowDown", "KeyS") ? 1 : 0);
      // The camera faces the other way here, so screen right is minus x.
      if (i.axis || dy) keyAim = true;
      else if (i.down || !i.touch) {
        const [wx, wy] = toGoal(i.x, i.y);
        if (!keyAim || i.pressed) {
          keyAim = false;
          ax = wx;
          ay = wy + (i.touch ? 0.35 : 0);
        }
      }
      if (keyAim) {
        ax = gx - i.axis * 1.5;
        ay = gy + dy * 1.5;
      }
      const dx = clamp(ax, -GW, GW) - gx, d2 = clamp(ay, 0.3, GH) - gy, d = Math.hypot(dx, d2);
      if (d > 0.001) {
        const s = Math.min(d, Math.max(d * ease(18, dt), 0), 13 * dt) / d;
        gx += dx * s;
        gy += d2 * s;
      }
    }
    if (ph === "aim") {
      foeT += dt;
      idle(foe!, 1);
      if (foeT > wait + 0.6) {
        ph = "run";
        tm = 0;
        if (live()) h.sound.tone(2100, 0.3, { type: "square", vol: 0.04 });
      }
    } else if (ph === "run") {
      const k2 = clamp(tm / 0.62, 0, 1);
      kick(foe!, k2);
      foe!.root.position.set(lerp(1.1, 0.2, k2), 0, lerp(SPOT + 3, SPOT + 0.3, k2));
      if (k2 >= 1) {
        ph = "fly";
        tm = 0;
        thump();
      }
    }
  }
  const touchKeeper = () => {
    // Hands first, then anything between hands and feet.
    if (Math.hypot(b.x - hx, b.y - hy) < 0.56) return true;
    const fx = hx - Math.sin(kLean) * 2.05, fy = Math.max(0.1, hy - Math.cos(kLean) * 2.05);
    const dx = hx - fx, dy = hy - fy, s = clamp(((b.x - fx) * dx + (b.y - fy) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(b.x - fx - dx * s, b.y - fy - dy * s) < 0.46;
  };

  return {
    reset,
    update(dt) {
      t += dt;
      cheer = Math.max(0, cheer - dt);
      sad = Math.max(0, sad - dt);
      fade = Math.max(0, fade - dt * 4);
      ripT += dt;
      if (over) return;
      const real = dt;
      dt *= slow;
      tm += dt;
      tip += real;
      if (ph === "intro") {
        if (tm > (match > 1 ? 1.8 : 1.3)) {
          ph = "aim";
          tm = 0;
        }
        idle(me!, 0);
      }
      const s = turn === "shoot";
      if (s) {
        if (ph === "aim") idle(me!, 0);
        shootTurn(dt);
      } else saveTurn(dt);
      /* the keeper */
      if (s) {
        sway = Math.sin(t * 2.6) * 0.32 * (ph === "aim" || ph === "intro" ? 1 : 0.4);
        if (h.duo && ph !== "after") {
          // Moved by the other player.
        } else if (ph === "fly" && !result && tm > kDelay) {
          const gxx = clamp(tx + kErrX * (1 - k * 0.45), -GW + 0.2, GW - 0.2), gyy = clamp(ty + kErrY, 0.35, GH + 0.05);
          const v2 = (4.9 + Math.min(4.2, hard() * 0.42)) * dt, dx = gxx - hx, dy = gyy - hy, d = Math.hypot(dx, dy);
          if (d > 0.01) {
            hx += (dx / d) * Math.min(d, v2);
            hy += (dy / d) * Math.min(d, v2);
          }
        } else if (ph !== "fly" && ph !== "after") hx += (sway - hx) * ease(6, dt);
        kLean += (clamp(h.duo ? (hx - kBase) / 1.7 : hx / 2.1, -1, 1) * 1.38 * (ph === "fly" || ph === "after" ? 1 : 0) - kLean) * ease(16, dt);
        if (ph === "after") {
          kFall += dt;
          const rest = Math.abs(kLean) > 0.5 ? 0.36 : 1.75;
          if (kFall > 0.12) hy += (rest - hy) * ease(7, dt);
        }
      }
      /* the ball */
      if (ph === "fly") {
        k = Math.min(1, tm / T);
        const was = v.copy(b).clone();
        pos(k, b);
        bv.copy(b).sub(was).divideScalar(Math.max(dt, 1e-4));
        const near = s ? Math.hypot(tx - hx, ty - hy) < 1.3 : Math.hypot(tx - gx, ty - gy) < 1.4;
        slow = k > 0.72 && near ? 0.38 : 1;
        if (k >= 0.965) {
          slow = 1;
          const inside = Math.abs(b.x) < GW - 0.05 && b.y < GH - 0.05;
          const frameHit = !inside && Math.abs(b.x) < GW + 0.26 && b.y < GH + 0.26;
          const stop = s ? touchKeeper() : Math.hypot(b.x - gx, b.y - gy) < 0.74;
          if (stop && (inside || frameHit)) {
            bv.set((b.x - (s ? hx - Math.sin(kLean) : gx)) * 5 + rand(-1, 1), rand(2, 4.5), rand(4, 7));
            st.bits.burst(b.x, b.y, 0.4, ["#ffffff", "#ffd23f"], 14, 5, 0.13, 0.45);
            st.shake = 0.22;
            if (live()) h.sound.thud(1.3);
            finish("save");
          } else if (inside) {
            bv.multiplyScalar(0.9);
            finish("goal");
          } else if (frameHit) {
            bv.set(-Math.sign(b.x) * rand(1, 3), rand(1, 3), rand(5, 8));
            st.shake = 0.2;
            if (live()) h.sound.tone(720, 0.5, { type: "triangle", vol: 0.25, to: 690 });
            finish("post");
          } else finish("miss");
        }
      } else if (ph === "after") {
        bv.y -= 11 * dt;
        b.addScaledVector(bv, dt);
        if (result === "goal") {
          if (b.z < DEEP + 0.28 && bv.z < 0) {
            ripX = b.x;
            ripY = b.y;
            ripA = Math.min(0.75, Math.abs(bv.z) * 0.045);
            ripT = 0;
            b.z = DEEP + 0.28;
            bv.z *= -0.12;
            bv.x *= 0.25;
            bv.y *= 0.3;
            if (live()) h.sound.noise(0.3, { f: 3800, to: 900, vol: 0.2 });
          }
          b.x = clamp(b.x, -GW + 0.2, GW - 0.2);
          if (b.y > GH - 0.2) {
            b.y = GH - 0.2;
            bv.y = Math.min(0, bv.y);
          }
        }
        if (b.y < 0.215) {
          b.y = 0.215;
          bv.y = Math.abs(bv.y) * 0.5;
          bv.x *= 0.82;
          bv.z *= 0.82;
        }
        const good = s ? result === "goal" : result !== "goal";
        if (s) {
          if (good) party(me!);
          else idle(me!, 0);
        } else if (good) idle(foe!, 0);
        else party(foe!);
        if (tm > 1.55) {
          fade = 1;
          next();
        }
      }
      if (ph === "fly" || ph === "after") {
        trail.unshift(b.clone());
        if (trail.length > 18) trail.pop();
      }
      h.score(pts);
      h.stat(h.duo ? `${my.filter(Boolean).length}-${their.filter(Boolean).length}` : `Round ${match} · ${my.filter(Boolean).length}-${their.filter(Boolean).length}`);
    },
    draw(dt) {
      const d = Math.min(dt || 0.016, 1 / 30);
      const s = turn === "shoot";
      camera(ease(ph === "aim" ? 9 : 4, d));
      ballM.position.copy(b);
      ballM.rotation.x -= bv.length() * d * 0.7 * (s ? 1 : -1);
      ballM.rotation.y += bend * d * 3;
      if (foeKeeper) {
        const kd = foeKeeper;
        const air = ph === "fly" || ph === "after";
        kd.body.rotation.x = air ? 0 : -0.2;
        kd.body.position.y = 0.72 - (air ? 0 : 0.07 + Math.abs(Math.sin(t * 5)) * 0.04);
        kd.legs.forEach((l, i) => l.rotation.set(air ? (i ? 0.5 : -0.2) : 0.4, 0, (i ? 1 : -1) * (air ? 0.12 : 0.22)));
        kd.shins.forEach((l) => (l.rotation.x = air ? -0.4 : -0.7));
        kd.legs.forEach((l) => (l.position.y = air ? 0.74 : 0.68));
        const upW = air ? clamp(Math.abs(kLean) * 1.6 + (hy - 1.75), 0.35, 1) : 0;
        kd.arms.forEach((a, i) => a.rotation.set(air ? 0 : 0.7, 0, (i ? 1 : -1) * lerp(0.95, 2.95, upW)));
        kd.fore.forEach((f) => (f.rotation.x = air ? 0.05 : 0.9));
        tilt.rotation.z = -kLean;
        const reach = lerp(1.75, 2.05, upW);
        tilt.position.set(hx - Math.sin(kLean) * reach, Math.max(Math.abs(kLean) > 0.9 ? 0.26 : 0, hy - Math.cos(kLean) * reach), 0.35);
      }
      gloves.forEach((g, i) => {
        const s2 = i ? 1 : -1, hit = ph === "after" && result === "save" ? Math.max(0, 0.2 - tm) * 2 : 0;
        g.position.set(gx + s2 * 0.27, gy + Math.sin(t * 5 + i) * 0.015, 0.1 - hit);
        g.rotation.set(-0.1, 0, -s2 * 0.16 - gx * 0.06);
        g.scale.setScalar(1.18 + hit);
      });
      const show = s && ph === "aim" && (keyAim || (drag && path.length > 3)) && !h.auto;
      aimM.visible = show;
      // The other player is watching: no marker while you swipe or charge.
      if (h.duo && (charge > 0 || drag)) aimM.visible = false;
      else if (show) {
        const [wx, wy] = keyAim ? [ax, ay] : toGoal(h.input.x, h.input.y);
        aimM.visible = wy > 0;
        aimM.position.set(wx, wy, 0.02);
        aimM.scale.setScalar(1 + Math.sin(t * 9) * 0.08 - charge * 0.35);
        (aimM.material as THREE.MeshBasicMaterial).color.set(Math.abs(wx) < GW && wy < GH ? "#ffffff" : "#ff4f5e");
      }
      // Early teams show where the ball is going; later ones show it later.
      const hintAt = Math.min(0.62, 0.1 + (match - 1) * 0.09);
      warnM.visible = !s && ph === "fly" && k > hintAt && !h.auto;
      warnM.position.set(tx, ty, 0);
      warnM.scale.setScalar(2.2 - k * 1.1);
      trail.forEach((p, i) => trailM.setMatrixAt(i, m4.compose(p, q.identity(), v.setScalar(Math.max(0.01, 1 - i / 18)))));
      trailM.count = ph === "fly" || tm < 0.35 ? trail.length : 0;
      trailM.instanceMatrix.needsUpdate = true;
      // Net: a damped ring wave out from where the ball hit.
      if (ripT < 1.6) {
        for (let i = 0; i < bp.count; i++) {
          const x = bp.getX(i), y = bp.getY(i) + GH / 2, r = Math.hypot(x - ripX, y - ripY);
          const edge = clamp((GW - Math.abs(x)) * 1.2, 0, 1) * clamp((GH - y) * 1.6, 0, 1);
          bp.setZ(i, -ripA * edge * Math.exp(-r * 1.1) * Math.exp(-ripT * 2.6) * Math.cos(ripT * 11 - r * 2.2));
        }
        bp.needsUpdate = true;
      }
      const jump = cheer > 0 ? 0.42 : sad > 0 ? 0.01 : 0.07, sp = cheer > 0 ? 11 : 3.2;
      for (const c of crowdM) {
        if (!c.m.parent!.visible) continue;
        for (let i = 0; i < c.m.count; i++) {
          m4.compose(v.set(c.base[i * 3], c.base[i * 3 + 1] + Math.abs(Math.sin(t * sp + c.ph[i])) * jump - (sad > 0 ? 0.12 : 0), c.base[i * 3 + 2]), q.identity(), one);
          c.m.setMatrixAt(i, m4);
        }
        c.m.instanceMatrix.needsUpdate = true;
      }
      if (cheer > 0.3 && Math.random() < 0.6) st.bits.one(rand(-9, 9), rand(6, 8), s ? rand(-4, 2) : rand(5, 13), rand(-1, 1), -1, 0, pick(shirts), 0.17, 1.6, 2);
      st.follow(0, 0, s ? 5 : 6);
      st.render(dt);

      ui.clear(dt);
      const g = ui.g, W = ui.w, H = ui.h;
      if (h.phase === "ready" || h.clean) return;
      const K = team(), w = Math.min(430, W - 24), x0 = (W - w) / 2, y0 = 62;
      const row = (x: number, name: string, kit: [string, string], res: boolean[], left: boolean, on: boolean) => {
        const cw = w / 2 - 4;
        rr(g, x, y0, cw, 54, 14);
        g.fillStyle = on ? "rgba(20,16,40,.86)" : "rgba(20,16,40,.6)";
        g.fill();
        if (on) {
          g.lineWidth = 2.5;
          g.strokeStyle = "#ffd23f";
          g.stroke();
        }
        disc(g, left ? x + 22 : x + cw - 22, y0 + 18, 9, "#ffffff");
        disc(g, left ? x + 22 : x + cw - 22, y0 + 18, 7, kit[0]);
        label(g, name, left ? x + 38 : x + cw - 38, y0 + 19, Math.min(18, w * 0.042), "#ffffff", "", left ? "left" : "right");
        const n = Math.max(5, res.length + (on && ph !== "after" ? 1 : 0)), from = Math.max(0, n - 7);
        for (let i = from; i < n; i++) {
          const cx = left ? x + 22 + (i - from) * 21 : x + cw - 22 - (i - from) * 21, cy = y0 + 39;
          disc(g, cx, cy, 7.5, i < res.length ? (res[i] ? "#2fd36b" : "#ff4f5e") : "rgba(255,255,255,.25)");
          if (i < res.length) {
            g.strokeStyle = "#ffffff";
            g.lineWidth = 2.4;
            g.lineCap = "round";
            g.beginPath();
            if (res[i]) {
              g.moveTo(cx - 3.4, cy);
              g.lineTo(cx - 0.8, cy + 2.7);
              g.lineTo(cx + 3.6, cy - 2.7);
            } else {
              g.moveTo(cx - 2.6, cy - 2.6);
              g.lineTo(cx + 2.6, cy + 2.6);
              g.moveTo(cx + 2.6, cy - 2.6);
              g.lineTo(cx - 2.6, cy + 2.6);
            }
            g.stroke();
          }
        }
      };
      row(x0, h.duo ? NAME[0] : "You", h.duo ? DKIT[0] : mine(), my, true, h.duo ? !kicker : s);
      row(x0 + w / 2 + 4, h.duo ? NAME[1] : K.name, h.duo ? DKIT[1] : K.kit, their, false, h.duo ? !!kicker : !s);
      if (h.duo) {
        if ((ph === "intro" || (ph === "aim" && tm < 1.6)) && !drag) {
          g.globalAlpha = ph === "aim" ? clamp((1.6 - tm) * 3, 0, 1) : 1;
          label(g, `${NAME[kicker]} shoots`, W / 2, H * 0.34, Math.min(44, W * 0.09), COL[kicker], "rgba(255,255,255,.95)");
          label(g, `${NAME[other(kicker)]} in goal`, W / 2, H * 0.34 + Math.min(44, W * 0.09), Math.min(26, W * 0.055), "#ffffff");
          g.globalAlpha = 1;
        }
        if (ph === "aim" && my.length + their.length < 2 && !h.auto && !drag && charge <= 0) {
          const z = Math.min(21, W * 0.043), keys = (w: Who) => (w ? ["arrows", "L"] : ["WASD", "F"]);
          if (h.input.touch) {
            label(g, `${NAME[other(kicker)]}: drag here to move`, W / 2, H * 0.52, z, "#ffffff");
            label(g, `${NAME[kicker]}: swipe up from the ball`, W / 2, H * 0.93, z, "#ffd23f");
          } else label(g, `${NAME[kicker]}: swipe with the mouse, or ${keys(kicker)[0]} to aim and hold ${keys(kicker)[1]}. ${NAME[other(kicker)]}: ${keys(other(kicker))[0]}`, W / 2, H * 0.94, Math.min(20, W * 0.024), "#ffffff");
        }
      } else if (ph === "intro" && !h.auto) {
        label(g, `Round ${match}`, W / 2, H * 0.36, Math.min(34, W * 0.07), "#ffd23f");
        label(g, `vs ${K.name}`, W / 2, H * 0.36 + 50, Math.min(58, W * 0.115), "#ffffff");
      }
      if (h.phase === "play" && !h.duo && !h.auto && ph === "aim" && match === 1 && my.length < 2) {
        const size = Math.min(24, W * 0.05);
        if (s) {
          if (!drag && !keyAim) {
            label(g, "Swipe from the ball to the goal", W / 2, H * 0.62, size);
            const f = (tip % 1.5) / 1.1;
            if (f < 1) {
              g.globalAlpha = 1 - f * 0.6;
              const e = f * f * (3 - 2 * f), hxx = W / 2 + e * Math.min(W * 0.17, 130), hyy = lerp(H * 0.86, H * 0.42, e);
              disc(g, hxx, hyy, 17, "rgba(255,255,255,.35)");
              disc(g, hxx, hyy, 10, "#ffffff");
              g.globalAlpha = 1;
            }
          }
        } else label(g, h.input.touch ? "Slide to move the gloves" : "Move the gloves to block the shot", W / 2, H * 0.84, size);
      }
      if (drag && path.length > 1) {
        g.lineCap = g.lineJoin = "round";
        for (const [c, lw] of [["rgba(20,16,40,.4)", 15], ["#ffffff", 8]] as [string, number][]) {
          g.strokeStyle = c;
          g.lineWidth = lw;
          g.beginPath();
          path.forEach((p) => g.lineTo(p.x, p.y));
          g.stroke();
        }
      }
      if (keyAim && s && charge > 0 && ph === "aim") {
        rr(g, W / 2 - 80, H - 58, 160, 18, 9);
        g.fillStyle = "rgba(20,16,40,.6)";
        g.fill();
        rr(g, W / 2 - 77, H - 55, Math.max(12, 154 * charge), 12, 6);
        g.fillStyle = charge > 0.85 ? "#ff5a36" : "#ffd23f";
        g.fill();
      }
      if (fade > 0) {
        g.fillStyle = `rgba(20,16,40,${fade})`;
        g.fillRect(0, 0, W, H);
      }
    },
    revive() {
      // Same opponent, clean slate.
      over = false;
      my = [];
      their = [];
      turn = "shoot";
      tm = -2;
      setup();
      tm = 0;
    },
    poster() {
      match = 2;
      turn = "shoot";
      tm = 0;
      setup();
      tx = 2.7;
      ty = 2.0;
      bend = 1.4;
      ph = "fly";
      cheer = 2;
      kLean = 1.05;
      hx = 1.75;
      hy = 1.95;
      t = 3.3;
      trail = [];
      for (let i = 0; i < 9; i++) trail.push(pos(0.72 - i * 0.018, new THREE.Vector3()));
      k = 0.72;
      pos(k, b);
      kick(me!, 1);
      me!.root.position.set(-0.5, 0, SPOT + 0.1);
      this.draw(0);
      endB.visible = false;
      warnM.visible = aimM.visible = false;
      for (let i = 0; i < 60; i++) st.bits.one(rand(-9, 9), rand(2, 8), rand(-3, 3), 0, 0, 0, pick(shirts), rand(0.1, 0.22), 2, 0);
      st.bits.update(0);
      st.cam.fov = 40;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(1.9, 0.75, 7.4);
      st.cam.lookAt(1.5, 1.75, 0);
      ballM.scale.setScalar(1.5);
      st.r.render(S, st.cam);
      ballM.scale.setScalar(1);
      ui.clear(0);
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      ui.resize(w, hh, d);
      camera(1);
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
}
