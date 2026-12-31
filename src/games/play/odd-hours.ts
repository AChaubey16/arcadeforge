import { Stage, THREE, bake, ball, box, cyl, mat, mesh, rod, tex } from "../kit/three";
import { propGeo, type Prop } from "../kit/props";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 62, root: 33, mood: "minor", chords: [0, 0, 5, 1], lead: [0, -1, -1, -1, 3, -1, -1, -1, 1, -1, -1, -1, -1, -1, -1, -1], beat: "none" };
export const LEVELS = 9;

interface Room { n: string; b: Prop[]; l: Prop[]; r: Prop; c: Prop; t: Prop; f: Prop[]; w: Prop[] }
const PLACES: { name: string; wall: string; low: string; floor: [string, string]; trim: string; lamp: string; rooms: Room[] }[] = [
  { name: "Tilly's Toy Shop", wall: "#8a6fa8", low: "#5d4a7d", floor: ["#d9c7a3", "#b89f78"], trim: "#f0d9a8", lamp: "#ffcf8a", rooms: [
    { n: "Shop floor", b: ["shelf", "gumball", "counter", "plant"], l: ["shelf", "drum"], r: "arcade", c: "table", t: "robot", f: ["horse", "bear"], w: ["poster", "sign", "clock"] },
    { n: "Doll room", b: ["wardrobe", "doll", "shelf", "lamp"], l: ["sofa", "crate"], r: "mannequin", c: "round", t: "vase", f: ["doll", "horse"], w: ["picLady", "mirror", "picCat"] },
    { n: "Workshop", b: ["crate", "barrel", "desk", "shelf"], l: ["crate", "bin"], r: "tv", c: "table", t: "jackbox", f: ["robot", "stool"], w: ["board", "clock", "poster"] },
    { n: "Party corner", b: ["balloons", "piano", "drum", "plant"], l: ["counter", "bear"], r: "jukebox", c: "round", t: "cake", f: ["chair", "bear"], w: ["sign", "picSun", "poster"] },
  ] },
  { name: "Moonlight Diner", wall: "#4f8f8a", low: "#c9584f", floor: ["#efe9dc", "#4a4f5c"], trim: "#fff1d6", lamp: "#ffd9a0", rooms: [
    { n: "Counter", b: ["jukebox", "counter", "counter", "gumball"], l: ["fridge", "plant"], r: "arcade", c: "round", t: "cake", f: ["stool", "chair"], w: ["sign", "clock", "picSun"] },
    { n: "Kitchen", b: ["fridge", "counter", "shelf", "bin"], l: ["counter", "barrel"], r: "crate", c: "table", t: "vase", f: ["stool", "bin"], w: ["clock", "board", "poster"] },
    { n: "Back booth", b: ["sofa", "lamp", "plant", "tv"], l: ["sofa", "gumball"], r: "piano", c: "round", t: "candle", f: ["chair", "stool"], w: ["picShip", "sign", "picCat"] },
    { n: "Storeroom", b: ["crate", "shelf", "barrel", "fridge"], l: ["barrel", "crate"], r: "wardrobe", c: "table", t: "globe", f: ["crate", "bin"], w: ["poster", "clock", "picSun"] },
    { n: "Office", b: ["desk", "grandfather", "shelf", "lamp"], l: ["sofa", "bin"], r: "tv", c: "table", t: "robot", f: ["chair", "plant"], w: ["picLady", "board", "picShip"] },
  ] },
  { name: "Hollow Hall Museum", wall: "#5a7050", low: "#3f3a30", floor: ["#9c5f3c", "#7d4a2f"], trim: "#d9a441", lamp: "#ffc27a", rooms: [
    { n: "Great hall", b: ["armour", "grandfather", "bust", "armour"], l: ["sofa", "vase"], r: "piano", c: "round", t: "globe", f: ["chair", "bust"], w: ["picLady", "picShip", "mirror"] },
    { n: "Library", b: ["shelf", "shelf", "grandfather", "globe"], l: ["shelf", "lamp"], r: "desk", c: "table", t: "candle", f: ["chair", "chair"], w: ["picCat", "picLady", "clock"] },
    { n: "Toy gallery", b: ["horse", "shelf", "doll", "jackbox"], l: ["drum", "bear"], r: "mannequin", c: "round", t: "jackbox", f: ["horse", "robot"], w: ["picSun", "sign", "picCat"] },
    { n: "Bedroom", b: ["wardrobe", "lamp", "plant", "mannequin"], l: ["bed", "bear"], r: "desk", c: "round", t: "vase", f: ["chair", "doll"], w: ["picLady", "picShip", "mirror"] },
    { n: "Vault", b: ["crate", "armour", "barrel", "crate"], l: ["crate", "bust"], r: "armour", c: "table", t: "globe", f: ["barrel", "bust"], w: ["picShip", "clock", "picLady"] },
  ] },
];
const CASES: Record<string, [string, string]> = { slate: ["#2a3040", "#7ff0a8"], cherry: ["#8f2f3c", "#ffd98a"], mint: ["#3f8f80", "#ffffff"], gold: ["#d9a441", "#2a1c10"] };
/** The lamp hangs where it never hides a picture. */
const LX = 0.58;
type Odd = "gone" | "moved" | "turned" | "big" | "small" | "float" | "flip" | "red" | "extra" | "eyes" | "lights" | "visitor";
const SAY: Record<Odd, string> = { gone: "Something was missing", moved: "It moved", turned: "It turned around", big: "It grew", small: "It shrank", float: "It was floating", flip: "It flipped over", red: "It changed colour", extra: "That wasn't here before", eyes: "The picture was watching", lights: "The lights went wrong", visitor: "You sent it away" };

interface Item { k: Prop | "bulb" | "door"; m: THREE.Mesh; x: number; y: number; z: number; ry: number; odd: Odd | null; at: number; ox: number; oz: number; wall: boolean; hit: THREE.Mesh; extra?: boolean; fix: number }
interface View { room: Room; g: THREE.Group; items: Item[]; stalk: number; stalkT: number; seen: number }

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#05060c", "#05060c"], fog: [16, 40], fov: 57, sun: { dir: [3.5, 9, 5], area: 7, power: 1.35, color: "#bcd0ff" }, ambient: { sky: "#cdd6ff", ground: "#6a5560", power: 0.85 } });
  const ui = new Overlay(h), S = st.scene, lamp = new THREE.PointLight("#ffcf8a", 26, 13, 1.5), ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  S.add(lamp);
  let place = PLACES[0], views: View[] = [], cur = 0, t = 0, clock = 0, night = 120, next = 0, dread = 0, wrong = 0, fixed = 0, noise = 0, over = false, big = "", bigC = "#fff", bigT = 0, scare = 0, photo = 0, photos = 3, study = 0, botT = 0, botSeen = 0, peak = 0, lastHour = -1, sway = 0, built = "", swipeLock = false, warned = false, posed = false, marks: { x: number; y: number; t: number; ok: boolean }[] = [], vp = { x: 0, y: 0, w: 1, h: 1 }, tabs: { x: number; y: number; w: number; h: number }[] = [], shot = { x: 0, y: 0, w: 1, h: 1 };
  const live = () => h.phase === "play";
  const redM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, color: "#ff5a4a", emissive: "#5a0808" }), ceilM = new THREE.MeshStandardMaterial({ color: "#2c2434", roughness: 1 }), hitM = new THREE.MeshBasicMaterial({ visible: false });

  /* the thing that visits */
  const guest = new THREE.Group(), eyes: THREE.Mesh[] = [];
  {
    const c = "#0c0b12", p = [ball(0.2, c, [0, 2.12, 0], [0.85, 1.25, 0.9]), cyl(0.16, 0.3, 1.1, 12, c, [0, 1.45, 0]), cyl(0.28, 0.42, 0.95, 12, c, [0, 0.5, 0]), ...[-1, 1].flatMap((s) => [rod([s * 0.2, 1.86, 0], [s * 0.42, 1.2, 0.14], 0.055, c, 8), rod([s * 0.42, 1.2, 0.14], [s * 0.34, 0.5, 0.3], 0.045, c, 8), ...[-1, 0, 1].map((f) => rod([s * 0.34, 0.5, 0.3], [s * 0.34 + f * 0.07, 0.2, 0.38], 0.016, c, 5))])];
    guest.add(mesh(bake(p), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
    for (const s of [-1, 1]) {
      const e = mesh(ball(0.034, "#fff6d0", [s * 0.075, 2.14, 0.165], [1, 1.35, 0.6]), mat.glow, false, false);
      eyes.push(e);
      guest.add(e);
    }
    const grin = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 6, 18, Math.PI).rotateZ(Math.PI), new THREE.MeshBasicMaterial({ color: "#fff6d0" }));
    grin.position.set(0, 2.05, 0.17);
    guest.add(grin);
    guest.visible = false;
    S.add(guest);
  }
  const faceTex = tex(128, 160, (g) => {
    g.fillStyle = "#1c1418";
    g.fillRect(0, 0, 128, 160);
    const q = g.createRadialGradient(64, 78, 8, 64, 78, 62);
    q.addColorStop(0, "#e9dfd0");
    q.addColorStop(1, "rgba(120,90,90,0)");
    g.fillStyle = q;
    g.beginPath();
    g.ellipse(64, 78, 42, 60, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#0a0608";
    for (const x of [46, 82]) {
      g.beginPath();
      g.ellipse(x, 66, 12, 15, 0, 0, TAU);
      g.fill();
    }
    g.fillStyle = "#ffffff";
    for (const x of [47, 83]) {
      g.beginPath();
      g.arc(x, 67, 3.4, 0, TAU);
      g.fill();
    }
    g.strokeStyle = "#0a0608";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(64, 84, 26, 0.35, Math.PI - 0.35);
    g.stroke();
  });
  const faces = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.6), new THREE.MeshBasicMaterial({ map: faceTex }));
  faces.visible = false;
  S.add(faces);

  const wallTex = (a: string, low: string, trim: string) => tex(256, 256, (g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "rgba(255,255,255,.055)";
    for (let i = 0; i < 8; i += 2) g.fillRect(i * 32, 0, 32, 256);
    g.fillStyle = "rgba(255,240,210,.12)";
    for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
      const u = x * 32 + 16, v = y * 34 + (x % 2) * 17 + 10;
      g.beginPath();
      g.moveTo(u, v - 7);
      g.lineTo(u + 4.5, v);
      g.lineTo(u, v + 7);
      g.lineTo(u - 4.5, v);
      g.fill();
    }
    g.fillStyle = low;
    g.fillRect(0, 172, 256, 84);
    g.fillStyle = trim;
    g.fillRect(0, 166, 256, 8);
    g.fillRect(0, 244, 256, 12);
    g.strokeStyle = "rgba(0,0,0,.22)";
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) g.strokeRect(i * 64 + 8, 184, 48, 50);
  });
  function build() {
    views.forEach((v) => S.remove(v.g));
    views = [];
    const P = place, L = h.level, n = Math.min(P.rooms.length, L < 2 ? 3 : 4 + (L % 3 === 0 ? 1 : 0));
    const wt = wallTex(P.wall, P.low, P.trim), wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9 }), ft = tex(128, 128, (g) => {
      g.fillStyle = P.floor[0];
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = P.floor[1];
      g.fillRect(0, 0, 64, 64);
      g.fillRect(64, 64, 64, 64);
      g.strokeStyle = "rgba(0,0,0,.18)";
      g.lineWidth = 2;
      g.strokeRect(0, 0, 64, 64);
      g.strokeRect(64, 64, 64, 64);
    });
    wt.repeat.set(2, 1);
    ft.repeat.set(4, 3);
    const fm = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.5 });
    for (let r = 0; r < n; r++) {
      const g = new THREE.Group(), room = P.rooms[r], items: Item[] = [];
      const wall = (w: number, x: number, z: number, ry: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 3.3), wm);
        m.position.set(x, 1.65, z);
        m.rotation.y = ry;
        m.receiveShadow = true;
        g.add(m);
      };
      wall(7.4, 0, -2.9, 0);
      wall(7.4, -3.7, 0.8, Math.PI / 2);
      wall(7.4, 3.7, 0.8, -Math.PI / 2);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4).rotateX(-Math.PI / 2), fm);
      fl.position.z = 0.8;
      fl.receiveShadow = true;
      g.add(fl);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 7.4).rotateX(Math.PI / 2), ceilM);
      top.position.set(0, 3.3, 0.8);
      g.add(top, mesh(bake([-2.4, -0.8, 0.8, 2.4].map((q) => box(7.4, 0.12, 0.16, "#3a2c3c", [0, 3.24, q]))), mat.solid, false));
      const rug = mesh(bake([cyl(1.75, 1.75, 0.02, 40, P.low, [0, 0.012, 0]), cyl(1.55, 1.55, 0.022, 40, P.trim, [0, 0.014, 0]), cyl(1.45, 1.45, 0.024, 40, P.wall, [0, 0.016, 0])]), mat.solid, false, true);
      rug.scale.z = 0.72;
      g.add(rug, mesh(bake([box(7.4, 0.14, 0.1, P.trim, [0, 3.25, -2.85]), box(0.1, 0.14, 7.4, P.trim, [-3.65, 3.25, 0.8]), rod([LX, 3.4, 0], [LX, 2.78, 0], 0.015, "#23212e"), cyl(0.09, 0.42, 0.24, 24, P.low, [LX, 2.72, 0])]), mat.solid, false, false));
      const add = (k: Item["k"], geo: THREE.BufferGeometry, x: number, y: number, z: number, ry: number, isWall = false, s = 1) => {
        const m = mesh(geo, k === "bulb" ? new THREE.MeshBasicMaterial({ color: P.lamp }) : mat.solid, k !== "bulb", true);
        m.position.set(x, y, z);
        m.rotation.y = ry;
        m.scale.setScalar(s);
        geo.computeBoundingBox();
        const b = geo.boundingBox!, sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.42, sz.x), Math.max(0.42, sz.y), Math.max(0.3, sz.z)), hitM);
        hit.position.set(x + c.x * Math.cos(ry) + c.z * Math.sin(ry), y + c.y, z - c.x * Math.sin(ry) + c.z * Math.cos(ry));
        hit.rotation.y = ry;
        g.add(m, hit);
        const it: Item = { k, m, x, y, z, ry, odd: null, at: 0, ox: 0, oz: 0, wall: isWall, hit, fix: 0 };
        items.push(it);
        return it;
      };
      room.b.forEach((k, i) => add(k, propGeo(k), -2.75 + i * 1.78, 0, -2.3, 0));
      room.l.forEach((k, i) => add(k, propGeo(k), -3.1, 0, -0.65 + i * 1.75, Math.PI / 2));
      add(room.r, propGeo(room.r), 3.1, 0, -0.75, -Math.PI / 2);
      add(room.c, propGeo(room.c), 0, 0, 0, 0);
      add(room.t, propGeo(room.t), room.c === "table" ? -0.4 : 0, 0.83, 0, 0.15);
      add(room.f[0], propGeo(room.f[0]), -1.45, 0, 0.75, 2.2);
      add(room.f[1], propGeo(room.f[1]), 1.55, 0, 0.1, -0.7);
      room.w.forEach((k, i) => add(k, propGeo(k), [-2.4, 0.4, 2.15][i], k === "board" ? 2.6 : 2.52, -2.84, 0, true));
      add(place.rooms[(r + 1) % n].w[0] === "sign" ? "picShip" : "picSun", propGeo(place.rooms[(r + 1) % n].w[0] === "sign" ? "picShip" : "picSun"), -3.64, 2.25, 1.1, Math.PI / 2, true);
      add("bulb", ball(0.14, "#ffffff"), LX, 2.58, 0, 0);
      // Something that only turns up later.
      const ex = pick(["doll", "bear", "mannequin", "jackbox", "robot"] as Prop[]), e = add(ex, propGeo(ex), pick([-0.75, 0.75]), 0, 1.25, rand(0.1, 0.7));
      e.extra = true;
      e.m.visible = false;
      g.visible = false;
      S.add(g);
      views.push({ room, g, items, stalk: 0, stalkT: 0, seen: 0 });
    }
    built = `${h.level}`;
    show(0, true);
  }
  function show(i: number, quiet = false) {
    if (views[cur]) views[cur].g.visible = false;
    cur = (i + views.length) % views.length;
    views[cur].g.visible = true;
    noise = quiet ? 0 : 0.26;
    sway = rand(0, 6);
    if (live() && !quiet) {
      h.sound.noise(0.16, { f: 2600, to: 900, type: "bandpass", q: 0.8, vol: 0.13 });
      h.sound.click();
    }
  }
  const active = () => views.reduce((n, v) => n + v.items.filter((i) => i.odd).length + (v.stalk ? 1.6 : 0), 0);
  /** Put one item into its odd state, or back. `on` lets the reference photo hide everything for a moment. */
  function dress(i: Item, on: boolean) {
    const o = on ? i.odd : null, m = i.m;
    m.visible = i.extra ? o === "extra" : o !== "gone";
    m.position.set(i.x + (o === "moved" ? i.ox : 0), i.y + (o === "float" ? 0.55 + Math.sin(t * 1.6 + i.x) * 0.09 : 0) + (o === "flip" && !i.wall ? m.geometry.boundingBox!.max.y : 0), i.z + (o === "moved" ? i.oz : 0));
    m.rotation.set(0, i.ry + (o === "turned" ? Math.PI * 0.94 : 0) + (o === "float" ? t * 0.35 : 0), o === "flip" ? Math.PI : 0);
    m.scale.setScalar(o === "big" ? 1.5 : o === "small" ? 0.55 : 1 + (i.fix > 0 ? Math.sin(i.fix * 22) * i.fix * 0.14 : 0));
    if (i.k !== "bulb") m.material = o === "red" ? redM : mat.solid;
  }
  function cause() {
    // Only where nobody is looking.
    const L = h.level, others = views.filter((_, i) => i !== cur), v = pick(others.length ? others : views);
    if (L >= 3 && !views.some((q) => q.stalk) && Math.random() < 0.1 + L * 0.018) {
      v.stalk = 1;
      v.stalkT = 0;
      return;
    }
    // Narrow screens cut off the sides of a room; leave alone what cannot be seen.
    const shown = (i: Item) => {
      i.hit.updateMatrixWorld();
      v3.setFromMatrixPosition(i.hit.matrixWorld).project(st.cam);
      return Math.abs(v3.x) < 0.9 && Math.abs(v3.y) < 0.93;
    };
    const pool = v.items.filter((i) => !i.odd && !i.fix && shown(i) && (!i.extra || Math.random() < 0.8));
    if (v.items.filter((i) => i.odd).length > 2 || !pool.length) return;
    const i = pick(pool);
    let k: Odd;
    if (i.extra) k = "extra";
    else if (i.k === "bulb") k = "lights";
    else if (i.wall) k = pick(i.k.startsWith("pic") ? (["eyes", "gone", "flip", "eyes"] as Odd[]) : (["gone", "flip", "red", "big"] as Odd[]));
    else {
      const sym = ["round", "stool", "barrel", "vase", "plant", "cake", "candle", "bin", "crate", "globe", "gumball", "balloons", "lamp", "table", "drum"].includes(i.k);
      const all: Odd[] = ["gone", "big", "red", "float", ...(L > 1 ? (["flip", "small"] as Odd[]) : []), ...(sym || i.wall ? [] : (["turned"] as Odd[])), ...(L > 2 && i.y === 0 ? (["moved"] as Odd[]) : [])];
      k = pick(all);
      // Things carrying other things stay on the ground.
      if (i.k === v.room.c && i.x === 0) k = pick(["red", "red", "gone"] as Odd[]);
    }
    if (k === "gone" && i.k === v.room.c && i.x === 0) k = "red";
    i.odd = k;
    i.at = t;
    if (k === "moved") {
      i.ox = Math.abs(i.x) > 2.9 ? 0.95 * -Math.sign(i.x) : pick([-0.8, 0.8]);
      i.oz = Math.abs(i.x) > 2.9 ? 0.2 : i.z < -2 ? 0.95 : -0.5;
    }
  }
  function shout(s: string, c = "#ffffff", d = 1.1) {
    big = s;
    bigC = c;
    bigT = d;
  }
  function solve(v: View, i: Item | null, x: number, y: number) {
    marks.push({ x, y, t: 0.7, ok: true });
    fixed++;
    noise = 0.34;
    dread = Math.max(0, dread - 9);
    if (i) {
      shout(SAY[i.odd!], "#8dffb0", 1.3);
      i.odd = null;
      i.fix = 0.5;
    } else {
      shout(SAY.visitor, "#8dffb0", 1.3);
      v.stalk = 0;
      st.shake = 0.12;
    }
    h.coin(1);
    if (live()) {
      h.sound.noise(0.3, { f: 3200, to: 500, type: "bandpass", q: 1, vol: 0.2 });
      h.sound.coin(4);
    }
  }
  function tap(x: number, y: number) {
    if (x < vp.x || y < vp.y || x > vp.x + vp.w || y > vp.y + vp.h || photo > 0) return;
    v2.set(((x - vp.x) / vp.w) * 2 - 1, 1 - ((y - vp.y) / vp.h) * 2);
    ray.setFromCamera(v2, st.cam);
    const v = views[cur];
    v.items.forEach((i) => dress(i, true));
    if (v.stalk) {
      guest.updateMatrixWorld(true);
      if (ray.intersectObject(guest, true).length) return solve(v, null, x, y);
    }
    // Nearest real thing first; an empty spot counts when something should be standing there.
    const seen: { i: Item; d: number }[] = [];
    for (const i of v.items) {
      if (i.extra && !i.odd) continue;
      i.m.updateMatrixWorld();
      i.hit.updateMatrixWorld();
      const a = i.odd === "gone" ? [] : ray.intersectObject(i.m), b = i.odd ? ray.intersectObject(i.hit) : [];
      if (i.odd && !a.length) {
        // A little forgiveness for thumbs.
        v3.copy(i.m.position).setY(i.m.position.y + (i.wall ? 0 : 0.35)).project(st.cam);
        if (Math.hypot((v3.x - v2.x) * vp.w * 0.5, (v3.y - v2.y) * vp.h * 0.5) < 26 && i.odd !== "gone") a.push({ distance: v3.z * 5 } as THREE.Intersection);
      }
      const d = Math.min(a[0]?.distance ?? 99, i.odd === "gone" || i.odd === "moved" ? (b[0]?.distance ?? 99) + 0.2 : 99);
      if (d < 99) seen.push({ i, d });
    }
    seen.sort((a, b) => a.d - b.d);
    const odd = seen.find((s) => s.i.odd);
    if (odd && odd.d - seen[0].d < 2.2) return solve(v, odd.i, x, y);
    const li = v.items.find((i) => i.odd === "lights");
    if (li && y < vp.y + vp.h * 0.4 && !seen.length) return solve(v, li, x, y);
    if (!seen.length) return;
    marks.push({ x, y, t: 0.6, ok: false });
    if (study > 0) return;
    wrong++;
    dread = Math.min(100, dread + 7);
    shout("Nothing odd there", "#ff8a8a", 0.8);
    if (live()) h.sound.tone(170, 0.18, { type: "square", vol: 0.07, to: 110 });
  }
  function lose() {
    if (scare || over) return;
    scare = 0.0001;
    noise = 0;
    guest.visible = true;
    if (live()) {
      h.sound.noise(0.9, { f: 600, to: 2600, type: "bandpass", q: 0.7, vol: 0.4 });
      h.sound.tone(220, 0.8, { type: "sawtooth", vol: 0.14, to: 640 });
      h.sound.boom();
    }
  }
  function layout() {
    const W = h.w, H = h.h, tall = W < H * 0.9, n = views.length || 4;
    if (tall) {
      const vh = Math.min(W * 1.02, H - 330);
      vp = { x: 0, y: Math.max(112, (H - vh) * 0.4), w: W, h: vh };
    } else vp = { x: 0, y: 0, w: W, h: H };
    const tw = tall ? (W - 24 - (n - 1) * 7) / n : clamp((W * 0.7) / n, 84, 138), y = tall ? vp.y + vp.h + 22 : H - 52, x0 = tall ? 12 : W / 2 - (tw * n + 7 * (n - 1) + 62) / 2;
    tabs = Array.from({ length: n }, (_, i) => ({ x: x0 + i * (tw + 7), y, w: tw, h: tall ? 50 : 38 }));
    shot = tall ? { x: W / 2 - 92, y: y + 64, w: 184, h: 44 } : { x: x0 + n * (tw + 7), y, w: 55, h: 38 };
  }
  function snap() {
    if (photos <= 0 || photo > 0 || over || scare) return;
    photos--;
    photo = 2;
    if (live()) {
      h.sound.noise(0.09, { f: 5000, type: "highpass", vol: 0.25 });
      h.sound.click();
    }
  }
  const boo = () => {
    const c = Math.min(1, scare * 3.4);
    guest.position.set(lerp(-0.3, 1.85, c), lerp(-0.2, 0.62, c), lerp(-1.4, 2.75, c));
  };

  return {
    reset() {
      place = PLACES[Math.floor((h.level - 1) / 3) % 3];
      if (built !== `${h.level}`) build();
      for (const v of views) {
        v.stalk = v.stalkT = v.seen = 0;
        for (const i of v.items) {
          i.odd = null;
          i.fix = 0;
        }
      }
      show(0, true);
      t = clock = dread = wrong = fixed = noise = scare = photo = peak = botT = 0;
      night = 96 + h.level * 6;
      next = h.auto ? 0.2 : 2;
      photos = 3;
      over = warned = false;
      lastHour = -1;
      marks = [];
      bigT = 0;
      study = h.phase === "play" ? (h.auto ? 1 : h.level === 1 ? 14 : 11) : 0;
      if (h.phase === "play") shout(h.level === 1 ? "Learn every room" : `Night ${h.level}`, "#ffd98a", 2);
      layout();
    },
    revive() {
      scare = 0;
      over = false;
      dread = 25;
      photo = 0;
      for (const v of views) {
        v.stalk = 0;
        v.items.forEach((i) => (i.odd = null));
      }
      next = 4;
      shout("Deep breath", "#8dffb0", 1.2);
    },
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      noise = Math.max(0, noise - dt);
      photo = Math.max(0, photo - dt);
      marks.forEach((m) => (m.t -= dt));
      marks = marks.filter((m) => m.t > 0);
      for (const v of views) for (const i of v.items) i.fix = Math.max(0, i.fix - dt);
      if (scare) {
        scare += dt;
        if (scare > 1.25 && !over) {
          over = true;
          h.over("It got in");
        }
        return;
      }
      if (over) return;
      /* input */
      if (h.auto) {
        botT -= dt;
        botSeen += dt;
        if (botT <= 0 && study <= 0) {
          const v = views[cur], bad = v.items.filter((i) => i.odd);
          if (v.stalk && botSeen > 0.7) {
            v3.set(guest.position.x, guest.position.y + 1.3 * guest.scale.y, guest.position.z).project(st.cam);
            tap(vp.x + ((v3.x + 1) / 2) * vp.w, vp.y + ((1 - v3.y) / 2) * vp.h);
            if (v.stalk) solve(v, null, vp.x + vp.w / 2, vp.y + vp.h / 2);
            botT = 0.8;
          } else if (bad.length && botSeen > 1) {
            const i = bad[0], bb = i.hit;
            bb.updateMatrixWorld();
            v3.setFromMatrixPosition(bb.matrixWorld);
            if (i.odd === "moved") v3.add(new THREE.Vector3(i.ox, 0, i.oz));
            if (i.odd === "float") v3.y += 0.55;
            if (i.odd === "small") v3.y *= 0.55;
            v3.project(st.cam);
            const n = fixed;
            tap(vp.x + ((v3.x + 1) / 2) * vp.w, vp.y + ((1 - v3.y) / 2) * vp.h);
            if (fixed === n) solve(v, i, vp.x + vp.w / 2, vp.y + vp.h / 2);
            botT = 0.8;
          } else if (botSeen > 2.1) {
            show(cur + 1);
            botSeen = 0;
            botT = 0.4;
          }
        } else if (study > 0 && botSeen > 1.6) {
          show(cur + 1);
          botSeen = 0;
        }
      } else {
        const i = h.input;
        if (i.hit("ArrowRight", "KeyD")) show(cur + 1);
        if (i.hit("ArrowLeft", "KeyA")) show(cur - 1);
        for (let k = 0; k < views.length; k++) if (i.hit(`Digit${k + 1}`) && k !== cur) show(k);
        if (i.hit("Space", "KeyF")) snap();
        const inside = (q: { x: number; y: number; w: number; h: number }) => i.x > q.x - 3 && i.x < q.x + q.w + 3 && i.y > q.y - 6 && i.y < q.y + q.h + 8;
        if (i.pressed) {
          swipeLock = false;
          const k = tabs.findIndex(inside);
          if (k >= 0) {
            swipeLock = true;
            if (k !== cur) show(k);
          } else if (inside(shot)) {
            swipeLock = true;
            snap();
          } else if (!i.touch) tap(i.x, i.y);
        }
        if (i.touch && !swipeLock) {
          if (i.swipe === "left" || i.swipe === "right") {
            swipeLock = true;
            show(cur + (i.swipe === "left" ? 1 : -1));
          } else if (i.released && Math.hypot(i.x - i.sx, i.y - i.sy) < 18) {
            swipeLock = true;
            tap(i.x, i.y);
          }
        }
      }
      /* time to look around first */
      if (study > 0) {
        study -= dt;
        if (!h.auto && h.input.hit("Enter")) study = 0;
        h.stat("Before midnight");
        if (study <= 0) {
          shout("Midnight", "#ff9f8a", 1.6);
          if (live()) for (let k = 0; k < 3; k++) h.sound.tone(196, 1.3, { type: "sine", vol: 0.13, at: k * 0.55 });
        }
        return;
      }
      clock += dt;
      const L = h.level, hr = Math.floor((clock / night) * 6);
      if (hr !== lastHour && hr < 6) {
        lastHour = hr;
        if (hr && live()) h.sound.tone(262, 0.9, { type: "sine", vol: 0.09 });
      }
      next -= dt;
      if (next <= 0) {
        cause();
        const push = clock / night;
        next = lerp(9.5, 5.8, (L - 1) / (LEVELS - 1)) * lerp(1.15, 0.72, push) * rand(0.75, 1.25) * (h.clean ? 0.3 : 1);
      }
      for (const v of views) if (v.stalk) {
        v.stalkT += dt * (v === views[cur] ? 1.25 : 1);
        if (v.stalkT > 5.5) {
          v.stalkT = 0;
          v.stalk++;
          if (v === views[cur] && live()) h.sound.thud(0.7);
          if (v.stalk > 4) {
            show(views.indexOf(v), true);
            return lose();
          }
        }
      }
      const a = active();
      dread = clamp(dread + (a > 0 ? (0.35 + a * 0.62) * (1 + L * 0.045) : -1.6) * dt, 0, 100);
      peak = Math.max(peak, dread);
      if (dread > 70 && !warned) {
        warned = true;
        shout("Too many things are wrong", "#ff8a8a", 1.6);
      } else if (dread < 50) warned = false;
      if (dread > 55 && live() && Math.floor(t * 1.5) !== Math.floor((t - dt) * 1.5)) h.sound.tone(58, 0.16, { type: "sine", vol: 0.12 + dread * 0.0012, to: 40 });
      if (live() && Math.random() < dt * 0.05) h.sound.tone(rand(300, 900), 1.6, { type: "sine", vol: 0.012, to: rand(200, 500) });
      if (dread >= 100) {
        const v = views.find((q) => q.stalk) ?? views[cur];
        show(views.indexOf(v), true);
        return lose();
      }
      h.score(fixed * 50 + Math.floor(clock));
      h.stat(`${hr === 0 ? 12 : Math.min(5, hr)} AM`);
      if (clock >= night) {
        over = true;
        h.score(fixed * 50 + Math.floor(clock) + Math.round(100 - peak) * 3);
        h.coin(8);
        h.win(peak < 45 && wrong < 4 ? 3 : peak < 72 ? 2 : 1, `6 AM. You caught ${fixed} odd thing${fixed === 1 ? "" : "s"}`);
      }
    },
    draw(dt) {
      const v = views[cur], ref = photo > 0, W = h.w, H = h.h;
      for (const i of v.items) dress(i, !ref);
      const li = !ref && v.items.some((i) => i.odd === "lights"), flick = dread > 60 && Math.sin(t * 31) * Math.sin(t * 7.3) > 0.72 ? 0.35 : 1, bulb = v.items.find((i) => i.k === "bulb")!;
      lamp.position.set(LX, 2.45, 0.15);
      lamp.color.set(li ? "#ff2a2a" : place.lamp);
      lamp.intensity = (li ? 20 : 30) * flick;
      (bulb.m.material as THREE.MeshBasicMaterial).color.set(li ? "#ff3a2a" : place.lamp);
      st.hemi.intensity = (posed ? 0.5 : 1) * (li ? 0.25 : 0.5) * (0.6 + flick * 0.4);
      st.sun.intensity = li ? 0.3 : 0.8;
      const ey = ref ? undefined : v.items.find((i) => i.odd === "eyes");
      faces.visible = !!ey;
      if (ey) {
        const b = ey.m.geometry.boundingBox!;
        faces.position.set(ey.x + Math.sin(ey.ry) * 0.075, ey.y, ey.z + Math.cos(ey.ry) * 0.075);
        faces.rotation.y = ey.ry;
        faces.scale.set((b.max.x - b.min.x - 0.12) / 0.56, (b.max.y - b.min.y - 0.12) / 0.6, 1);
      }
      if (scare) {
        guest.visible = true;
        guest.scale.setScalar(1);
        boo();
        guest.position.x += rand(-0.03, 0.03);
        guest.rotation.y = Math.atan2(st.cam.position.x - guest.position.x, st.cam.position.z - guest.position.z);
        lamp.intensity = Math.random() < 0.4 ? 5 : 30;
      } else {
        guest.visible = !!v.stalk && !ref;
        if (guest.visible) {
          const s = [[-2.2, -1.75], [-1.05, -1.1], [0.35, 1.0], [1.35, 1.75]][Math.min(3, v.stalk - 1)];
          if (posed) [s[0], s[1]] = [0.75, 1.55];
          guest.position.set(s[0], 0, s[1]);
          guest.rotation.y = Math.atan2(st.cam.position.x - s[0], st.cam.position.z - s[1]);
          guest.rotation.z = Math.sin(t * 0.9) * 0.02;
        }
      }
      /* the camera on the wall */
      const pan = Math.sin((t + sway) * 0.32) * 0.05, tall = vp.w < W * 0.99 || vp.h < H;
      st.cam.aspect = vp.w / vp.h;
      st.cam.fov = st.cam.aspect < 1.25 ? 57 * (1 + (1.25 - st.cam.aspect) * 1.35) : 57 - Math.min(9, (st.cam.aspect - 1.25) * 9);
      if (posed) st.cam.fov = st.cam.aspect < 1.25 ? 50 : 40;
      st.cam.updateProjectionMatrix();
      st.cam.position.set(2.75, 2.95, 4.15);
      st.cam.lookAt(-0.3 + pan * 9, posed ? 1.5 : st.cam.aspect < 1.25 ? 1.35 : 1.02, -0.9);
      st.follow(0, 0, 0);
      st.r.setScissorTest(false);
      st.r.setViewport(0, 0, W, H);
      if (tall) {
        st.r.setClearColor("#0d0b14");
        st.r.clear();
      }
      st.r.setViewport(vp.x, H - vp.y - vp.h, vp.w, vp.h);
      if (tall) {
        st.r.setScissor(vp.x, H - vp.y - vp.h, vp.w, vp.h);
        st.r.setScissorTest(true);
      }
      st.render(dt);

      ui.clear(dt);
      const g = ui.g, [c1, c2] = CASES[h.skin] ?? CASES.slate;
      g.save();
      g.beginPath();
      g.rect(vp.x, vp.y, vp.w, vp.h);
      g.clip();
      if (ref) {
        g.fillStyle = "rgba(120,80,30,.24)";
        g.fillRect(vp.x, vp.y, vp.w, vp.h);
        g.strokeStyle = "#fff6e2";
        g.lineWidth = 16;
        g.strokeRect(vp.x + 4, vp.y + 4, vp.w - 8, vp.h - 8);
        if (photo > 1.88) {
          g.fillStyle = `rgba(255,255,255,${(photo - 1.88) * 7})`;
          g.fillRect(vp.x, vp.y, vp.w, vp.h);
        }
      }
      // Lens: darker corners, faint lines, a slow band.
      const q = g.createRadialGradient(vp.x + vp.w / 2, vp.y + vp.h / 2, Math.min(vp.w, vp.h) * 0.36, vp.x + vp.w / 2, vp.y + vp.h / 2, Math.hypot(vp.w, vp.h) * 0.56);
      q.addColorStop(0, "rgba(4,4,12,0)");
      q.addColorStop(1, `rgba(${dread > 60 ? "40,0,6" : "4,4,12"},.86)`);
      g.fillStyle = q;
      g.fillRect(vp.x, vp.y, vp.w, vp.h);
      g.fillStyle = "rgba(0,0,0,.075)";
      for (let y = vp.y + ((t * 14) % 4); y < vp.y + vp.h; y += 4) g.fillRect(vp.x, y, vp.w, 1.4);
      g.fillStyle = "rgba(190,220,255,.035)";
      g.fillRect(vp.x, vp.y + ((t * 60) % (vp.h + 90)) - 90, vp.w, 90);
      const nz = Math.max(noise > 0 ? Math.min(1, noise * 5) : 0, dread > 75 ? (dread - 75) * 0.008 : 0, scare > 0.75 ? Math.min(1, (scare - 0.75) * 3) : 0);
      if (nz > 0.01) for (let y = vp.y; y < vp.y + vp.h; y += 7) for (let x = vp.x + rand(-20, 0); x < vp.x + vp.w; ) {
        const w = rand(6, 46), s = Math.floor(rand(20, 210));
        g.fillStyle = `rgba(${s},${s},${s + 12},${nz * rand(0.25, 0.95)})`;
        g.fillRect(x, y, w, 7);
        x += w;
      }
      g.restore();
      if (tall) {
        g.strokeStyle = c1;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(0, vp.y - 3);
        g.lineTo(W, vp.y - 3);
        g.moveTo(0, vp.y + vp.h + 3);
        g.lineTo(W, vp.y + vp.h + 3);
        g.stroke();
      }
      for (const m of marks) {
        const y = 1 - m.t / 0.7;
        g.globalAlpha = Math.min(1, m.t * 3);
        g.strokeStyle = m.ok ? "#8dffb0" : "#ff6b6b";
        g.lineWidth = 5;
        g.beginPath();
        if (m.ok) g.arc(m.x, m.y, 18 + y * 34, 0, TAU);
        else {
          g.moveTo(m.x - 12, m.y - 12);
          g.lineTo(m.x + 12, m.y + 12);
          g.moveTo(m.x + 12, m.y - 12);
          g.lineTo(m.x - 12, m.y + 12);
        }
        g.stroke();
        g.globalAlpha = 1;
      }
      if (h.phase === "ready" || h.clean) return;
      /* desk controls */
      const small = W < 600, ty = 80;
      const pw = Math.min(300, W - 40), px = (W - pw) / 2;
      rr(g, px, ty - 18, pw, 36, 12);
      g.fillStyle = "rgba(14,12,24,.86)";
      g.fill();
      label(g, "Dread", px + 34, ty + 1, 15, "#ffffff", "");
      rr(g, px + 66, ty - 5, pw - 80, 10, 5);
      g.fillStyle = "rgba(255,255,255,.16)";
      g.fill();
      if (dread > 1) {
        rr(g, px + 66, ty - 5, Math.max(10, ((pw - 80) * dread) / 100), 10, 5);
        g.fillStyle = dread > 70 ? (Math.sin(t * 9) > 0 ? "#ff3b4f" : "#ff8a8a") : dread > 40 ? "#ffb02e" : "#7ff0a8";
        g.fill();
      }
      if (Math.sin(t * 4) > -0.2) disc(g, small ? 20 : 26, vp.y + (tall ? 22 : 78), 6, "#ff3b4f");
      label(g, ref ? `${v.room.n}, as it should be` : v.room.n, (small ? 20 : 26) + 15, vp.y + (tall ? 23 : 79), small ? 17 : 21, "#ffffff", "", "left");
      tabs.forEach((b, i) => {
        const on = i === cur;
        rr(g, b.x, b.y + 3, b.w, b.h, 11);
        g.fillStyle = "rgba(6,4,14,.6)";
        g.fill();
        rr(g, b.x, b.y + (on ? 2 : 0), b.w, b.h, 11);
        g.fillStyle = on ? c2 : c1;
        g.fill();
        label(g, b.w < 80 ? `${i + 1}` : views[i].room.n, b.x + b.w / 2, b.y + b.h / 2 + (on ? 3 : 1), b.w < 80 ? 21 : Math.min(15, b.w * 0.135), on ? "#17131f" : "#ffffff", "");
      });
      rr(g, shot.x, shot.y, shot.w, shot.h, 11);
      g.globalAlpha = photos ? 1 : 0.45;
      g.fillStyle = "#fff1d6";
      g.fill();
      const ix = shot.x + (shot.w > 100 ? 30 : 19), iy = shot.y + shot.h / 2;
      g.fillStyle = "#2a2036";
      rr(g, ix - 11, iy - 7, 22, 15, 4);
      g.fill();
      g.fillRect(ix - 5, iy - 10, 10, 5);
      disc(g, ix, iy + 0.5, 5, "#fff1d6");
      disc(g, ix, iy + 0.5, 2.6, "#2a2036");
      label(g, shot.w > 100 ? `Old photo ×${photos}` : `${photos}`, shot.w > 100 ? shot.x + 108 : shot.x + 41, iy + 1, shot.w > 100 ? 17 : 18, "#2a2036", "");
      g.globalAlpha = 1;
      if (study > 0 && live()) {
        const m = tall ? vp.y + vp.h - 40 : H - 88;
        label(g, `Doors close in ${Math.ceil(study)}. Remember where things are.`, W / 2, m, Math.min(20, W * 0.043), "#ffffff");
      } else if (h.level === 1 && live() && !fixed && !h.auto && clock < 40) label(g, "Something will change. Switch rooms, then tap it.", W / 2, tall ? vp.y + vp.h - 40 : H - 88, Math.min(20, W * 0.043), "#ffffff");
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, vp.y + vp.h * 0.3, Math.min(50, W * 0.088) * (big.length > 16 ? 0.7 : 1), bigC);
        g.globalAlpha = 1;
      }
    },
    poster() {
      place = PLACES[0];
      const keep = h.level;
      h.level = 1;
      build();
      h.level = keep;
      built = "";
      layout();
      show(1, true);
      const v = views[1];
      v.items.find((i) => i.k === "horse")!.odd = "float";
      v.items.find((i) => i.k === "picLady")!.odd = "eyes";
      v.stalk = 3;
      t = 1.2;
      dread = 0;
      noise = photo = scare = 0;
      marks = [];
      posed = true;
      this.draw(0);
      posed = false;
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      ui.resize(w, hh, d);
      layout();
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
}
