import { Stage, THREE, mat, mesh, soft, bake, box, ball } from "../kit/three";
import { Glow } from "../kit/look";
import { Buttons, INK, Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { Walker } from "../kit/walker";
import { TAU, clamp, ease, lerp, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { read, write } from "@/lib/store";
import * as C from "./cube-isle-world";

const { W, T, SEA, HALF, KINDS } = C;
export const music: Track = { bpm: 76, root: 45, mood: "major", beat: "none", chords: [0, 3, 5, 4], lead: [0, -1, -1, 4, -1, -1, 2, -1, -1, 5, -1, -1, 4, -1, -1, -1] };

/* ---------- what you can make ---------- */
interface Recipe { n: string; out: number; qty: number; need: [number, number][]; tool?: "pick" | "sword"; tier?: number }
const RECIPES: Recipe[] = [
  { n: "Planks", out: C.PLANK, qty: 4, need: [[C.LOG, 1]] },
  { n: "Stone pick", out: -1, qty: 1, need: [[C.PLANK, 3], [C.STONE, 3]], tool: "pick", tier: 1 },
  { n: "Lamp", out: C.LAMP, qty: 2, need: [[C.PLANK, 2], [C.COAL, 1]] },
  { n: "Stone sword", out: -1, qty: 1, need: [[C.PLANK, 2], [C.STONE, 4]], tool: "sword", tier: 1 },
  { n: "Stone bricks", out: C.BRICK, qty: 4, need: [[C.STONE, 4]] },
  { n: "Glass", out: C.GLASS, qty: 4, need: [[C.SAND, 4], [C.COAL, 1]] },
  { n: "Roof tiles", out: C.ROOF, qty: 6, need: [[C.DIRT, 4], [C.COAL, 1]] },
  { n: "Gold pick", out: -1, qty: 1, need: [[C.PLANK, 3], [C.GOLD, 3]], tool: "pick", tier: 2 },
  { n: "Gem sword", out: -1, qty: 1, need: [[C.PLANK, 2], [C.GEM, 2]], tool: "sword", tier: 2 },
];
const BUILDS = [C.GRASS, C.DIRT, C.STONE, C.SAND, C.SNOW, C.LOG, C.PLANK, C.BRICK, C.ROOF, C.GLASS, C.LAMP, C.LEAF, C.PINK, C.RED, C.YELLOW, C.BLUE, C.WHITE, C.GOLD, C.GEM, C.FLOWER, C.DAISY, C.TUFT];

interface Save { seed: number; edits: string; bag: Record<string, number>; slots: number[]; time: number; day: number; goal: number; seen: Record<string, number>; pick: number; sword: number; hp: number; pos: [number, number, number] | null }
type Mode = "live" | "make";
const KEY = { live: "isle-live", make: "isle-make" };
const fresh = (m: Mode): Save => ({ seed: 1 + Math.floor(Math.random() * 90000), edits: "", bag: {}, slots: m === "make" ? [C.PLANK, C.BRICK, C.ROOF, C.GLASS, C.LOG, C.LAMP, C.WHITE, C.LEAF, C.FLOWER] : [0, 0, 0, 0, 0, 0, 0, 0, 0], time: 0.07, day: 1, goal: 0, seen: {}, pick: 0, sword: 0, hp: 10, pos: null });
const GOALS: { s: string; k: string; n: number }[] = [
  { s: "Chop a tree: collect logs", k: "got" + C.LOG, n: 4 }, { s: "Open your bag and make planks", k: "made" + C.PLANK, n: 8 }, { s: "Dig down: collect stone", k: "got" + C.STONE, n: 8 }, { s: "Make a stone pick", k: "pick1", n: 1 },
  { s: "Find coal in the rock", k: "got" + C.COAL, n: 2 }, { s: "Make a lamp and place it", k: "put" + C.LAMP, n: 1 }, { s: "Build a shelter: place blocks", k: "put", n: 24 }, { s: "Make a stone sword", k: "sword1", n: 1 },
  { s: "Live through a night", k: "night", n: 1 }, { s: "Pop slimes", k: "pop", n: 5 }, { s: "Make glass for a window", k: "made" + C.GLASS, n: 4 }, { s: "Find gold, deep down", k: "got" + C.GOLD, n: 3 }, { s: "Make a gold pick", k: "pick2", n: 1 },
  { s: "Find a gem", k: "got" + C.GEM, n: 1 }, { s: "Live through five nights", k: "night", n: 5 },
];
interface Body { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; h: number; ground: boolean; bump: boolean; wet: boolean }
interface Mob extends Body { kind: "slime" | "sheep"; g: THREE.Group; skin: THREE.Mesh; legs: THREE.Mesh[]; yaw: number; hp: number; t: number; hurt: number; sq: number; size: number }
const SLEEVE: Record<string, [string, string]> = { maker: ["#2f9be0", "#f0b088"], ember: ["#e8503a", "#8a5638"], moss: ["#4fae4a", "#f6cfae"], star: ["#8a4fe0", "#5a3a28"] };

export function create(h: Host): Game {
  const st = new Stage(h, { raw: true, sky: ["#3f9bff", "#cdeeff"], fog: [34, 92], fov: 68, sun: { dir: [-14, 26, 12], area: 34, power: 3, color: "#fff0cf" }, ambient: { sky: "#d8ecff", ground: "#a39a8a", power: 1.5 } });
  const glow = new Glow(st, 0.34, 0.65, 1.05, 1.02), ui = new Overlay(h), S = st.scene, walk = new Walker(h, ui), keys = new Buttons();
  walk.span = [-1.5, 1.5];
  st.r.toneMapping = THREE.NeutralToneMapping;
  st.sun.shadow.normalBias = 0.06;

  /* ---------- materials ---------- */
  const atlas = new THREE.CanvasTexture(C.sheet());
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.magFilter = THREE.NearestFilter;
  atlas.anisotropy = 4;
  const clock = { value: 0 }, lampOn = { value: 1 };
  /** Lamplight is baked per corner and added on top of the sun. */
  const lit = (m: THREE.Material, sway = false) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uT = clock;
      s.uniforms.uL = lampOn;
      s.vertexShader = "attribute float lamp; varying float vLamp; uniform float uT;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n vLamp = lamp;${sway ? " float up = fract(position.y + 0.05) > 0.5 ? 1. : 0.; transformed.x += up * sin(uT * 1.7 + position.x * 0.7 + position.z) * 0.09; transformed.z += up * cos(uT * 1.3 + position.z) * 0.05;" : ""}`);
      s.fragmentShader = "varying float vLamp; uniform float uL;\n" + s.fragmentShader.replace("#include <color_fragment>", "vec3 raw = diffuseColor.rgb;\n#include <color_fragment>").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += raw * vec3(1.25, 0.86, 0.5) * vLamp * vLamp * uL;");
      // Leaves of grass catch the sky from either side.
      if (sway) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);");
    };
    return m;
  };
  const solidM = lit(new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.5 })), plantM = lit(new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }), true), handM = lit(new THREE.MeshLambertMaterial({ map: atlas, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide }));
  const waterM = new THREE.MeshStandardMaterial({ color: "#1f9fd6", roughness: 0.16, metalness: 0, transparent: true, opacity: 0.74 });
  waterM.onBeforeCompile = (s) => {
    s.uniforms.uT = clock;
    s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vW = (modelMatrix * vec4(position, 1.)).xyz;");
    s.fragmentShader = "varying vec3 vW; uniform float uT;\n" + s.fragmentShader
      .replace("#include <normal_fragment_maps>", "vec2 q = vW.xz; float a = sin(q.x * 1.9 + uT * 1.3) + sin(q.y * 2.3 - uT * 1.1) + sin((q.x + q.y) * 3.7 + uT * 1.9) * .5, b = cos(q.y * 1.7 + uT * 1.2) + cos(q.x * 2.6 - uT) + cos((q.x - q.y) * 3.3 - uT * 1.7) * .5; normal = normalize((viewMatrix * vec4(normalize(vec3(a * .05, 1., b * .05)), 0.)).xyz);")
      .replace("#include <color_fragment>", "#include <color_fragment>\n vec2 p = floor(vW.xz * 8.) / 8.; float f = sin(p.x * 2.1 + uT * .9) * sin(p.y * 1.7 - uT * .7) + sin((p.x + p.y) * 1.3 + uT * .5) * .5; diffuseColor.rgb *= 1. + .1 * step(.72, f) * 4. * .4 + f * .04;");
  };
  /* ---------- sky ---------- */
  const SKY = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, t: clock };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKY,
    vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform vec3 top, hor, sun; uniform float night, t; varying vec3 d;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      void main(){ vec3 n = normalize(d); vec3 c = mix(hor, top, smoothstep(-.02, .55, n.y));
        vec3 r = normalize(cross(sun, vec3(0., 0., 1.))), u = cross(r, sun);
        float s = dot(n, sun); vec2 q = vec2(dot(n, r), dot(n, u));
        c += vec3(1., .62, .3) * pow(max(s, 0.), 14.) * .32 * (1. - night);
        if (s > 0. && max(abs(q.x), abs(q.y)) < .052) c = mix(vec3(5., 4.1, 2.5), c, night * .0);
        if (s < 0. && max(abs(q.x), abs(q.y)) < .042) { vec2 k = floor(q * 95.); c = vec3(1.25, 1.35, 1.6) * (h(vec3(k, 1.)) > .72 ? .78 : 1.); }
        vec3 g = floor(n * 120.); float st = step(.9978, h(g)) * night * smoothstep(0., .2, n.y); c += st * (.7 + .5 * sin(t * 2. + h(g + 3.) * 40.));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  dome.renderOrder = -9;
  const cloudM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.85 }), clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cloudM, 90), m4 = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) {
    const c = Math.floor(i / 5), x = Math.sin(c * 5.3) * 130, z = Math.cos(c * 3.1) * 130;
    clouds.setMatrixAt(i, m4.makeScale(rand(7, 18), rand(1.6, 2.6), rand(6, 13)).setPosition(x + rand(-9, 9), 47 + (c % 4) * 2.2 + rand(-0.6, 0.6), z + rand(-7, 7)));
  }
  clouds.frustumCulled = false;
  // Open sea and sea bed beyond the blocks.
  const ring = (y: number, m: THREE.Material) => {
    for (const [x, z, w, d] of [[0, -160 - HALF, 400, 320], [0, 160 + HALF, 400, 320], [-160 - HALF, 0, 320, W], [160 + HALF, 0, 320, W]]) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
      g.position.set(x, y, z);
      S.add(g);
    }
  };
  ring(SEA + 0.86, waterM);
  ring(3.5, new THREE.MeshLambertMaterial({ color: "#b8a574" }));
  S.add(dome, clouds);

  /* ---------- world ---------- */
  let w: C.World, chunks: THREE.Mesh[][] = [], mode: Mode = "live", s: Save = fresh("live"), menu: "start" | "bag" | "" = "start", sel = 0, sure = false;
  function wipe() {
    chunks.flat().forEach((m) => {
      m.geometry.dispose();
      m.removeFromParent();
    });
    chunks = [];
  }
  function remesh(max: number) {
    let n = 0;
    for (const c of w.dirty) {
      if (n++ >= max) break;
      w.dirty.delete(c);
      chunks[c]?.forEach((m) => {
        m.geometry.dispose();
        m.removeFromParent();
      });
      chunks[c] = C.build(w, c % C.NC, Math.floor(c / C.NC)).map((g, i) => {
        const m = new THREE.Mesh(g, [solidM, plantM, waterM][i]);
        m.castShadow = i === 0;
        m.receiveShadow = i < 2;
        S.add(m);
        return m;
      });
    }
  }
  const me: Body = { x: 0, y: 20, z: 0, vx: 0, vy: 0, vz: 0, r: 0.3, h: 1.75, ground: false, bump: false, wet: false };
  const cellOf = (v: number) => Math.floor(v + HALF), solidAt = (x: number, y: number, z: number) => x < 0 || z < 0 || x >= W || z >= W || (y < T && KINDS[w.get(x, y, z)].solid);
  const clear = (x: number, y: number, z: number, r: number, hh: number) => {
    for (let a = cellOf(x - r); a <= cellOf(x + r); a++) for (let c = cellOf(z - r); c <= cellOf(z + r); c++) for (let b = Math.floor(y); b <= Math.floor(y + hh); b++) if (solidAt(a, b, c)) return false;
    return true;
  };
  function move(e: Body, dt: number) {
    const n = Math.ceil((Math.abs(e.vx) + Math.abs(e.vy) + Math.abs(e.vz)) * dt / 0.35) || 1, d = dt / n, was = e.vy;
    e.bump = e.ground = false;
    for (let i = 0; i < n; i++) {
      if (clear(e.x + e.vx * d, e.y, e.z, e.r, e.h)) e.x += e.vx * d;
      else e.bump = true;
      if (clear(e.x, e.y, e.z + e.vz * d, e.r, e.h)) e.z += e.vz * d;
      else e.bump = true;
      const y = e.y + e.vy * d;
      if (clear(e.x, y, e.z, e.r, e.h)) e.y = y;
      else {
        if (e.vy < 0) {
          e.y = Math.floor(e.y + 1e-4) + 1e-4;
          e.ground = true;
        }
        e.vy = 0;
      }
    }
    e.wet = w.get(cellOf(e.x), Math.floor(e.y + 0.45), cellOf(e.z)) === C.WATER;
    return was;
  }
  const surface = (x: number, z: number) => {
    let y = T - 1;
    while (y > 0 && !solidAt(x, y, z)) y--;
    return y + 1;
  };

  /* ---------- looking, breaking, placing ---------- */
  interface Aim { x: number; y: number; z: number; n: [number, number, number]; d: number }
  function cast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): Aim | null {
    const p = [ox + HALF, oy, oz + HALF], d = [dx, dy, dz], c = p.map(Math.floor), step = d.map(Math.sign), inv = d.map((v) => Math.abs(1 / (v || 1e-9))), t = p.map((v, i) => (d[i] > 0 ? c[i] + 1 - v : v - c[i]) * inv[i]), n: [number, number, number] = [0, 0, 0];
    for (let i = 0, far = 0; i < 64 && far <= max; i++) {
      const b = w.get(c[0], c[1], c[2]);
      if (b && b !== C.WATER) return { x: c[0], y: c[1], z: c[2], n, d: far };
      const a = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : t[1] < t[2] ? 1 : 2;
      far = t[a];
      c[a] += step[a];
      t[a] += inv[a];
      n.fill(0);
      n[a] = -step[a];
    }
    return null;
  }
  let aim: Aim | null = null, crack = 0, digKey = "", digT = 0, putT = 0, swing = 0, hitT = 0, mine = false, place = false, late = 0, hurtT = 0, heal = 0, step = 0, bob = 0, tip = "", tipT = 0, saveT = 0, changed = false, slow = 0;
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75 }));
  const cracks = [0, 1, 2, 3].map((k) => {
    const c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = c.height = 16;
    g.fillStyle = "rgba(15,12,20,.75)";
    for (let i = 0; i < 3 + k * 3; i++) {
      let x = 8, y = 8;
      for (let j = 0; j < 4 + k * 3; j++) {
        g.fillRect(x, y, 1, 1);
        if (Math.random() > 0.5) x += Math.cos(i * 2.1) > 0 ? 1 : -1;
        else y += Math.sin(i * 2.1) > 0 ? 1 : -1;
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    return t;
  }), crackM = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  S.add(frame, crackM);
  const look = (): [number, number, number] => [-Math.sin(walk.yaw) * Math.cos(walk.pitch), Math.sin(walk.pitch), -Math.cos(walk.yaw) * Math.cos(walk.pitch)];
  const eye = () => me.y + 1.6;
  const have = (b: number) => (mode === "make" ? 99 : s.bag[b] ?? 0);
  const note = (k: string, n = 1) => {
    s.seen[k] = (s.seen[k] ?? 0) + n;
    if (mode !== "live") return;
    while (GOALS[s.goal] && (s.seen[GOALS[s.goal].k] ?? 0) >= GOALS[s.goal].n) {
      s.goal++;
      h.coin(6 + s.goal);
      h.toast(GOALS[s.goal] ? "Goal done!" : "Every goal done. The island is yours.", true);
      h.sound.winner();
    }
  };
  function gain(b: number, n = 1) {
    if (!b) return;
    s.bag[b] = (s.bag[b] ?? 0) + n;
    if (KINDS[b].place && !s.slots.includes(b)) {
      const i = s.slots.findIndex((q) => !q || !have(q));
      if (i >= 0) s.slots[i] = b;
    }
  }
  function chips(x: number, y: number, z: number, b: number, n: number) {
    const k = KINDS[b].c;
    st.bits.burst(x - HALF + 0.5, y + 0.5, z - HALF + 0.5, [k, k, "#" + new THREE.Color(k).multiplyScalar(0.7).getHexString()], n, 3.2, 0.13, 0.7, 14);
  }
  function knock(b: number, k: number) {
    // Wood, earth and stone each have their own sound.
    const stone = [C.STONE, C.BRICK, C.COALORE, C.GOLDORE, C.GEMORE, C.ROOF, C.GOLD, C.GEM].includes(b), wood = [C.LOG, C.PLANK].includes(b);
    if (b === C.GLASS) h.sound.tone(1700, 0.08, { type: "triangle", vol: 0.12 * k });
    else h.sound.noise(stone ? 0.05 : 0.09, { f: stone ? 2100 : wood ? 700 : 480, type: "bandpass", q: wood ? 4 : 1.4, vol: 0.5 * k });
  }
  function dig(a: Aim) {
    const b = w.get(a.x, a.y, a.z), d = KINDS[b].drop;
    w.set(a.x, a.y, a.z, C.AIR);
    // Flowers fall when the ground under them goes, and the sea flows in.
    if (KINDS[w.get(a.x, a.y + 1, a.z)].plant) w.set(a.x, a.y + 1, a.z, C.AIR);
    flow(a.x, a.y, a.z);
    remesh(6);
    chips(a.x, a.y, a.z, b, 14);
    knock(b, 1);
    changed = true;
    if (mode === "live" && d) {
      gain(d);
      note("got" + d);
      h.sound.pop(4);
      tip = `+1 ${KINDS[d].n}`;
      tipT = 1;
    }
  }
  function flow(x: number, y: number, z: number) {
    let n = 0;
    const Q: [number, number, number][] = [[x, y, z]];
    while (Q.length && n < 300) {
      const [a, b, c] = Q.pop()!;
      if (b > SEA || b < 1 || w.get(a, b, c) !== C.AIR || a < 0 || c < 0 || a >= W || c >= W) continue;
      const N = [[a + 1, b, c], [a - 1, b, c], [a, b + 1, c], [a, b, c + 1], [a, b, c - 1]] as [number, number, number][];
      if (!N.some((q) => w.get(...q) === C.WATER)) continue;
      w.set(a, b, c, C.WATER, true);
      n++;
      Q.push(...N, [a, b - 1, c]);
    }
    if (n) w.light();
  }
  function lay(a: Aim) {
    const b = s.slots[sel], over = KINDS[w.get(a.x, a.y, a.z)].plant, x = a.x + (over ? 0 : a.n[0]), y = a.y + (over ? 0 : a.n[1]), z = a.z + (over ? 0 : a.n[2]);
    if (!b || have(b) < 1) {
      tip = mode === "live" ? "Nothing in this pocket" : "Choose a block";
      tipT = 1;
      return;
    }
    const old = w.get(x, y, z);
    if (x < 1 || z < 1 || x >= W - 1 || z >= W - 1 || y >= T - 1 || (old && old !== C.WATER && !KINDS[old].plant)) return;
    if (KINDS[b].plant && !solidAt(x, y - 1, z)) return;
    if (KINDS[b].solid) {
      const hit = (e: Body) => e.x + HALF + e.r > x && e.x + HALF - e.r < x + 1 && e.z + HALF + e.r > z && e.z + HALF - e.r < z + 1 && e.y + e.h > y && e.y < y + 1;
      if (hit(me) || mobs.some(hit)) return;
    }
    w.set(x, y, z, b);
    remesh(6);
    swing = 1;
    knock(b, 0.8);
    changed = true;
    if (mode === "live") {
      s.bag[b]--;
      note("put");
      note("put" + b);
    }
  }

  /* ---------- creatures ---------- */
  let mobs: Mob[] = [];
  const jelly = new THREE.MeshPhysicalMaterial({ color: "#63dd5a", transparent: true, opacity: 0.72, roughness: 0.15, clearcoat: 1, emissive: "#1f7a2a", emissiveIntensity: 0.35 }), jellyB = new THREE.MeshPhysicalMaterial({ color: "#b06aff", transparent: true, opacity: 0.74, roughness: 0.15, clearcoat: 1, emissive: "#5a1fa0", emissiveIntensity: 0.5 });
  function spawn(kind: Mob["kind"], x: number, z: number) {
    const g = new THREE.Group(), legs: THREE.Mesh[] = [], big = kind === "slime" && s.day > 2 && Math.random() < 0.3, size = big ? 1.35 : 1;
    let skin: THREE.Mesh;
    if (kind === "slime") {
      skin = mesh(new THREE.BoxGeometry(0.86, 0.72, 0.86).translate(0, 0.36, 0), big ? jellyB : jelly);
      const core = mesh(bake([soft(0.46, 0.4, 0.46, 0.08, big ? "#6a2ab8" : "#2f9a3a", [0, 0.34, 0]), box(0.13, 0.17, 0.06, "#14101e", [-0.2, 0.45, 0.43]), box(0.13, 0.17, 0.06, "#14101e", [0.2, 0.45, 0.43]), box(0.05, 0.05, 0.07, "#ffffff", [-0.17, 0.5, 0.43]), box(0.05, 0.05, 0.07, "#ffffff", [0.23, 0.5, 0.43]), box(0.14, 0.05, 0.06, "#14101e", [0, 0.28, 0.43])]), mat.solid);
      skin.add(core);
      skin.scale.setScalar(size);
    } else {
      const wool = pick(["#fffaf0", "#fffaf0", "#e9d9c2", "#5a4a4a"]);
      skin = mesh(bake([soft(0.8, 0.68, 1.06, 0.12, wool, [0, 0.72, 0]), soft(0.46, 0.46, 0.42, 0.08, "#f2c9a8", [0, 1.04, 0.66]), soft(0.52, 0.26, 0.4, 0.08, wool, [0, 1.26, 0.6]), box(0.09, 0.09, 0.04, "#1c1626", [-0.13, 1.08, 0.87]), box(0.09, 0.09, 0.04, "#1c1626", [0.13, 1.08, 0.87]), box(0.16, 0.06, 0.04, "#e59a8a", [0, 0.94, 0.88]), ball(0.14, wool, [0, 0.8, -0.58])]), mat.solid);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const l = mesh(box(0.2, 0.42, 0.2, "#d9ac8a").translate(0, -0.2, 0), mat.solid);
        l.position.set(a * 0.24, 0.42, b * 0.33);
        legs.push(l);
        g.add(l);
      }
    }
    g.add(skin);
    S.add(g);
    mobs.push({ kind, g, skin, legs, x, z, y: surface(cellOf(x), cellOf(z)) + 0.1, vx: 0, vy: 0, vz: 0, r: kind === "slime" ? 0.38 * size : 0.38, h: kind === "slime" ? 0.66 * size : 1.1, ground: false, bump: false, wet: false, yaw: rand(0, 6), hp: kind === "slime" ? (big ? 7 : 4) : 4, t: rand(0.3, 2), hurt: 0, sq: 0, size });
  }
  function gone(m: Mob) {
    m.g.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    m.g.removeFromParent();
  }
  function strike(): boolean {
    const [dx, dy, dz] = look();
    let best: Mob | null = null, bd = aim ? Math.min(3.4, aim.d + 0.2) : 3.4;
    for (const m of mobs) {
      const rx = m.x - me.x, ry = m.y + m.h / 2 - eye(), rz = m.z - me.z, u = rx * dx + ry * dy + rz * dz;
      if (u < 0 || u > bd + 0.5 || Math.hypot(rx - dx * u, ry - dy * u, rz - dz * u) > m.r + 0.3) continue;
      best = m;
      bd = u;
    }
    if (!best) return false;
    if (hitT > 0) return true;
    hitT = 0.36;
    swing = 1;
    if (best.kind === "sheep") {
      best.vy = 5;
      best.t = 2;
      best.hurt = 0;
      h.sound.tone(420, 0.25, { type: "sawtooth", vol: 0.07, to: 330 });
      st.bits.burst(best.x, best.y + 1, best.z, ["#ff7aa0"], 6, 2, 0.14, 0.8, -1);
      return true;
    }
    best.hp -= [1, 2, 4][s.sword];
    best.hurt = 0.25;
    const l = Math.hypot(best.x - me.x, best.z - me.z) || 1;
    best.vx = ((best.x - me.x) / l) * 7;
    best.vz = ((best.z - me.z) / l) * 7;
    best.vy = 4.5;
    h.sound.thud(0.8);
    st.bits.burst(best.x, best.y + 0.5, best.z, ["#8cf07a", "#4fc24a"], 10, 4, 0.16, 0.6, 14);
    if (best.hp <= 0) {
      st.bits.burst(best.x, best.y + 0.5, best.z, ["#8cf07a", "#4fc24a", "#d8ffd0"], 34, 6, 0.2, 0.9, 14);
      h.sound.pop(8);
      gone(best);
      mobs = mobs.filter((m) => m !== best);
      h.coin(2);
      note("pop");
    }
    return true;
  }
  const night = () => clamp(-Math.sin(s.time * TAU) * 4 + 0.35, 0, 1);
  function herd(dt: number) {
    const n = night(), slimes = mobs.filter((m) => m.kind === "slime").length;
    if (mode === "live" && n > 0.8 && slimes < Math.min(9, 2 + s.day) && Math.random() < dt * 0.45) {
      const a = rand(0, TAU), d = rand(13, 24), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, i = cellOf(x), j = cellOf(z);
      if (i > 2 && j > 2 && i < W - 3 && j < W - 3) {
        const y = surface(i, j);
        // Lamps keep them away.
        if (y > SEA + 1 && y < T - 2 && w.lamp[C.at(i, y, j)] < 5) spawn("slime", x, z);
      }
    }
    for (const m of mobs) {
      m.t -= dt;
      m.hurt = Math.max(0, m.hurt - dt);
      const dx = me.x - m.x, dz = me.z - m.z, d = Math.hypot(dx, dz);
      m.vy -= (m.wet ? 4 : 24) * dt;
      if (m.wet) m.vy = Math.max(m.vy, -1) + 9 * dt;
      if (m.kind === "slime") {
        const k = m.ground && m.hurt <= 0 ? ease(12, dt) : 0;
        m.vx = lerp(m.vx, 0, k);
        m.vz = lerp(m.vz, 0, k);
        if (m.ground && m.t < 0) {
          const chase = d < 20 && n > 0.2, a = chase ? Math.atan2(dx, dz) + rand(-0.25, 0.25) : rand(0, TAU), v = chase ? 4.1 + Math.min(1.6, s.day * 0.2) : 2.4;
          m.yaw = a;
          m.vx = Math.sin(a) * v;
          m.vz = Math.cos(a) * v;
          m.vy = m.bump ? 8.8 : 7.2;
          m.t = chase ? rand(0.5, 0.95) : rand(1, 2.4);
          m.sq = -0.35;
        }
        if (d < m.r + 0.75 && Math.abs(me.y - m.y) < 1.5 && hurtT <= 0) harm(m.size > 1 ? 3 : 2, dx / (d || 1), dz / (d || 1));
        // Daylight melts them.
        if (n < 0.1) {
          m.hp -= dt * 2;
          if (Math.random() < dt * 9) st.bits.burst(m.x, m.y + 0.6, m.z, ["#ffffff", "#c8ffc0"], 2, 1, 0.14, 0.7, -3);
        }
      } else {
        if (m.t < 0) {
          m.t = rand(1.5, 5);
          m.yaw += rand(-1.6, 1.6);
          m.hurt = Math.random() < 0.55 ? 0 : 99;
        }
        const go = m.hurt > 50 ? 0 : 1.1;
        m.vx = Math.sin(m.yaw) * go;
        m.vz = Math.cos(m.yaw) * go;
        if (m.hurt > 50) m.hurt = 99 + dt;
        if (go && m.bump && m.ground) m.vy = 7.6;
        if (go && m.ground && w.get(cellOf(m.x + m.vx), SEA, cellOf(m.z + m.vz)) === C.WATER && surface(cellOf(m.x + m.vx), cellOf(m.z + m.vz)) <= SEA) m.yaw += Math.PI * 0.7;
        m.legs.forEach((l, i) => (l.rotation.x = go ? Math.sin(clock.value * 8 + (i % 3 ? Math.PI : 0)) * 0.55 : 0));
      }
      const fell = move(m, dt);
      if (m.ground && fell < -4) m.sq = 0.4;
      m.sq = lerp(m.sq, 0, ease(9, dt));
      m.g.position.set(m.x, m.y, m.z);
      m.g.rotation.y += Math.atan2(Math.sin(m.yaw - m.g.rotation.y), Math.cos(m.yaw - m.g.rotation.y)) * ease(8, dt);
      if (m.kind === "slime") m.skin.scale.set(m.size * (1 + m.sq * 0.6), m.size * (1 - m.sq + Math.sin(clock.value * 5 + m.x) * 0.03), m.size * (1 + m.sq * 0.6));
    }
    mobs = mobs.filter((m) => {
      if (m.hp > 0 && m.y > -5 && (m.kind === "sheep" || Math.hypot(m.x - me.x, m.z - me.z) < 46)) return true;
      gone(m);
      return false;
    });
  }
  function harm(n: number, kx = 0, kz = 0) {
    if (mode !== "live" || h.phase !== "play") return;
    s.hp -= n;
    hurtT = 0.9;
    heal = 0;
    me.vx += kx * 7;
    me.vz += kz * 7;
    if (kx || kz) me.vy = 5;
    st.shake = 0.14;
    h.sound.tone(210, 0.22, { type: "sawtooth", vol: 0.16, to: 90 });
    if (s.hp > 0) return;
    s.hp = 10;
    s.pos = null;
    s.time = 0.06;
    store();
    walk.free();
    h.over(`Day ${s.day}. Your island is saved`);
  }

  /* ---------- your hands ---------- */
  const hand = new THREE.Group(), sleeve = new THREE.Group(), held = new THREE.Mesh(new THREE.BufferGeometry(), handM), tools = new THREE.Group();
  let heldId = -1, dressed = "", toolKey = "";
  S.add(hand);
  hand.add(sleeve, held, tools);
  const handLight = new THREE.PointLight("#ffc878", 0, 9, 1.4);
  S.add(handLight);
  function dressHand() {
    if (dressed !== h.skin) {
      dressed = h.skin;
      const [a, b] = SLEEVE[h.skin] ?? SLEEVE.maker;
      sleeve.children.forEach((o) => (o as THREE.Mesh).geometry.dispose());
      sleeve.clear();
      sleeve.add(mesh(bake([soft(0.15, 0.15, 0.3, 0.02, b, [0, 0, -0.06]), soft(0.19, 0.19, 0.5, 0.02, a, [0, 0, 0.28]), soft(0.2, 0.2, 0.06, 0.02, "#ffffff", [0, 0, 0.05])]), mat.solid, false));
    }
    const b = s.slots[sel], id = b && have(b) > 0 ? b : 0, k = id ? "" : s.sword && night() > 0.5 ? "sword" + s.sword : s.pick || mode === "make" ? "pick" + (s.pick || 1) : "";
    if (id !== heldId) {
      heldId = id;
      held.geometry.dispose();
      held.geometry = id ? C.cube(id, 0.2) : new THREE.BufferGeometry();
    }
    if (k !== toolKey) {
      toolKey = k;
      tools.children.forEach((o) => (o as THREE.Mesh).geometry.dispose());
      tools.clear();
      const c = k.endsWith("2") ? (k[0] === "s" ? "#5ff0ff" : "#ffd23f") : "#a9aebb";
      if (k[0] === "p") tools.add(mesh(bake([box(0.05, 0.62, 0.05, "#8a5a30", [0, 0.16, 0]), box(0.07, 0.08, 0.3, c, [0, 0.46, 0]), box(0.06, 0.07, 0.12, c, [0, 0.42, 0.19]), box(0.06, 0.07, 0.12, c, [0, 0.42, -0.19]), box(0.05, 0.06, 0.06, c, [0, 0.36, -0.26]), box(0.05, 0.06, 0.06, c, [0, 0.36, 0.26])]), mat.gloss, false));
      if (k[0] === "s") tools.add(mesh(bake([box(0.05, 0.2, 0.05, "#6a4526", [0, -0.02, 0]), box(0.06, 0.05, 0.24, "#c9963a", [0, 0.1, 0]), box(0.035, 0.6, 0.1, c, [0, 0.42, 0]), box(0.036, 0.08, 0.05, c, [0, 0.75, 0])]), mat.gloss, false));
    }
  }

  /* ---------- starting, saving ---------- */
  function store() {
    if (h.auto || menu === "start" || !w) return;
    s.edits = w.save();
    write(KEY[mode], s);
    changed = false;
  }
  const load = (m: Mode): Save => {
    const d = read<Partial<Save> | null>(KEY[m], null), f = fresh(m);
    return d && typeof d.edits === "string" && Number.isFinite(d.seed) && Array.isArray(d.slots) ? { ...f, ...d } : f;
  };
  let saved = { live: null as Partial<Save> | null, make: null as Partial<Save> | null };
  function enter(n: Save) {
    s = n;
    wipe();
    mobs.forEach(gone);
    mobs = [];
    w = new C.World(s.seed);
    if (s.edits) w.load(s.edits);
    for (let i = 0; i < C.NC * C.NC; i++) w.dirty.add(i);
    remesh(99);
    w.dirty.clear();
    if (s.pos) [me.x, me.y, me.z] = s.pos;
    else {
      me.x = w.home[0] + 0.5 - HALF;
      me.z = w.home[1] + 0.5 - HALF;
      me.y = surface(...w.home) + 0.2;
    }
    me.vx = me.vy = me.vz = 0;
    while (!clear(me.x, me.y, me.z, me.r, me.h) && me.y < T) me.y++;
    for (let i = 0, k = 0; i < 60 && k < 6; i++) {
      const x = rand(-24, 24), z = rand(-24, 24), y = surface(cellOf(x), cellOf(z));
      if (w.get(cellOf(x), y - 1, cellOf(z)) !== C.GRASS) continue;
      spawn("sheep", x, z);
      k++;
    }
    // Start off looking out over the island, away from any wall.
    let best = 0;
    walk.reset(0);
    for (let a = 0; a < 12; a++) {
      const q = (a * TAU) / 12, hit = cast(me.x, eye(), me.z, -Math.sin(q), 0, -Math.cos(q), 30), d = hit?.d ?? 30;
      if (d > best) {
        best = d;
        walk.yaw = q;
      }
    }
  }
  let demo: { list: [number, number, number, number][]; i: number; t: number; x: number; z: number; y: number } | null = null;
  function reset() {
    if (changed) store();
    aim = null;
    crack = hitT = hurtT = swing = digT = putT = 0;
    mine = place = sure = false;
    sel = 0;
    keys.clear();
    if (h.auto || h.phase !== "play") {
      mode = "make";
      menu = "";
      enter({ ...fresh("make"), seed: 4, time: 0.1 });
      const c = C.cottage(w);
      demo = { ...c, i: 0, t: 0 };
      for (let i = 0; i < C.NC * C.NC; i++) w.dirty.add(i);
      w.light();
      remesh(99);
      w.dirty.clear();
      mobs.forEach(gone);
      mobs = [];
      for (const [x, z] of [[-7.5, 6], [7, 8], [8.5, 5]]) spawn("sheep", c.x + x, c.z + z);
      if (h.phase === "play" && !h.auto) menu = "start";
      return;
    }
    demo = null;
    saved = { live: read<Partial<Save> | null>(KEY.live, null), make: read<Partial<Save> | null>(KEY.make, null) };
    menu = "start";
    walk.menu = true;
    if (!w) {
      s = fresh("live");
      enter({ ...s, seed: 4 });
    }
  }
  function choose(id: string) {
    if (id === "live" || id === "make") {
      mode = id;
      enter(load(mode));
      menu = "";
      walk.menu = false;
      h.sound.winner();
      h.toast(mode === "make" ? "Build anything you like" : s.day > 1 ? `Day ${s.day}` : "Make a home before dark", true);
    }
  }

  /* ---------- mouse ---------- */
  const pd = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || h.phase !== "play" || menu || h.auto) return;
    if (e.button === 2) place = true;
    else if (e.button === 0) {
      mine = true;
      // The click that grabs the mouse should not also break something.
      late = walk.locked ? 0 : 0.2;
    }
  }, pu = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (e.button === 2) place = false;
    else if (e.button === 0) mine = false;
  }, cm = (e: Event) => e.preventDefault(), wh = (e: WheelEvent) => {
    if (h.phase !== "play" || menu) return;
    e.preventDefault();
    sel = (sel + (e.deltaY > 0 ? 1 : 8)) % 9;
  };
  // Further buttons pressed while one is held only arrive as mouse events.
  const md = (e: MouseEvent) => e.button === 2 && pd(new PointerEvent("pointerdown", { pointerType: "mouse", button: 2 })), mu = (e: MouseEvent) => pu(new PointerEvent("pointerup", { pointerType: "mouse", button: e.button }));
  h.el.addEventListener("pointerdown", pd);
  h.el.addEventListener("mousedown", md);
  window.addEventListener("pointerup", pu);
  window.addEventListener("mouseup", mu);
  h.el.addEventListener("contextmenu", cm);
  h.el.addEventListener("wheel", wh, { passive: false });
  const openBag = (on: boolean) => {
    menu = on ? "bag" : "";
    walk.menu = on;
    sure = false;
    mine = place = false;
    if (on) walk.free();
    h.sound.pop(on ? 5 : 3);
  };

  /* ---------- a moment ---------- */
  function update(dt: number) {
    clock.value += dt;
    const I = h.input;
    if (demo) return show(dt);
    if (menu === "start") {
      if (I.pressed) choose(keys.at(I.x, I.y));
      else if (I.hit("Digit1", "Enter")) choose("live");
      else if (I.hit("Digit2")) choose("make");
      return;
    }
    /* time */
    const was = s.time, lock = mode === "make" && s.seen.still;
    if (!lock) s.time += dt / (s.time > 0.5 ? 210 : 380);
    if (s.time >= 1) {
      s.time -= 1;
      s.day++;
      if (mode === "live") {
        note("night");
        h.toast(`Good morning. Day ${s.day}`, true);
        h.coin(8);
      }
    }
    if (was < 0.47 && s.time >= 0.47 && mode === "live") h.toast("Night is coming. Light keeps slimes away");
    for (let i = 0; i < 9; i++) if (I.hit("Digit" + (i + 1))) sel = i;
    if (I.hit("KeyE", "Tab", "KeyB")) openBag(menu !== "bag");
    if (menu === "bag") {
      if (I.pressed) tapBag(keys.at(I.x, I.y));
      return;
    }
    if (I.pressed) {
      const k = keys.at(I.x, I.y);
      if (k === "bag") return openBag(true);
      if (k.startsWith("slot")) sel = +k.slice(4);
    }
    walk.btns = [
      { id: "mine", text: "Dig", color: "#ff7a3c", on: true, keys: ["KeyF"], hold: true },
      { id: "put", text: "Place", color: "#35b46a", on: true, keys: ["KeyR"], hold: true },
      { id: "jump", text: "Jump", color: "#4a7dff", on: true, keys: ["Space"], hold: true },
    ];
    walk.read(dt);
    /* walking */
    const [dx, dz] = walk.dir, v = me.wet ? 2.7 : walk.run ? 6.1 : 4.3, k = ease(me.ground ? 14 : me.wet ? 6 : 4, dt);
    me.vx = lerp(me.vx, dx * v, k);
    me.vz = lerp(me.vz, dz * v, k);
    const jump = walk.held("jump"), going = Math.hypot(dx, dz) > 0.3;
    if (me.wet) {
      me.vy = lerp(me.vy, jump ? 3.4 : -1.1, ease(5, dt));
      if (me.bump && (jump || (I.touch && going))) me.vy = 6.4;
    } else {
      me.vy -= 25 * dt;
      // On a phone you hop up single steps by walking into them.
      const hop = I.touch && going && me.bump && clear(me.x + dx * 0.4, me.y + 1.05, me.z + dz * 0.4, me.r, me.h);
      if (me.ground && (jump || hop)) {
        me.vy = 8.3;
        h.sound.noise(0.05, { f: 500, vol: 0.12 });
      }
    }
    const fell = move(me, dt), floor = w.get(cellOf(me.x), Math.floor(me.y - 0.2), cellOf(me.z));
    me.x = clamp(me.x, 0.8 - HALF, HALF - 0.8);
    me.z = clamp(me.z, 0.8 - HALF, HALF - 0.8);
    if (me.ground && fell < -7) {
      knock(floor, 0.8);
      if (fell < -15) harm(Math.floor((-fell - 12) / 2.4));
    }
    const sp = Math.hypot(me.vx, me.vz);
    if (me.ground && sp > 1) {
      bob += dt * sp * 1.9;
      if ((step += sp * dt) > 2.1) {
        step = 0;
        knock(floor, 0.16);
      }
    }
    /* hands */
    const d = look();
    aim = cast(me.x, eye(), me.z, ...d, 5);
    late -= dt;
    hitT -= dt;
    putT -= dt;
    swing = Math.max(0, swing - dt * 4.5);
    const digging = (mine && late < 0) || walk.held("mine"), key = aim ? `${aim.x},${aim.y},${aim.z}` : "";
    if (key !== digKey) crack = 0;
    digKey = key;
    if (digging && !strike()) {
      if (swing <= 0) swing = 1;
      if (aim) {
        const b = w.get(aim.x, aim.y, aim.z), q = KINDS[b];
        digT -= dt;
        if (b === C.BED) crack = 0;
        else if (mode === "make") {
          if (digT < 0) {
            digT = 0.2;
            dig(aim);
          }
        } else {
          const rocky = [C.STONE, C.BRICK, C.COALORE, C.GOLDORE, C.GEMORE, C.ROOF, C.GOLD, C.GEM].includes(b);
          crack += dt / (q.hard / (rocky ? [1, 2.6, 6][s.pick] : [1, 1.3, 2][s.pick]));
          if (digT < 0) {
            digT = 0.24;
            knock(b, 0.35);
            chips(aim.x, aim.y, aim.z, b, 2);
          }
          if (crack >= 1) {
            crack = 0;
            dig(aim);
          }
        }
      }
    } else if (!digging) {
      crack = 0;
      digT = 0;
    }
    const putting = place || walk.held("put");
    if (putting && aim && putT < 0) {
      putT = 0.24;
      lay(aim);
    } else if (!putting) putT = Math.min(putT, 0);
    if (w.dirty.size) remesh(2);
    herd(dt);
    hurtT -= dt;
    if (mode === "live" && s.hp < 10 && (heal += dt) > 4.5) {
      heal = 2;
      s.hp++;
    }
    tipT -= dt;
    if ((saveT += dt) > 6) {
      saveT = 0;
      s.pos = [me.x, me.y + 0.05, me.z];
      store();
    }
    h.score(mode === "live" ? s.goal : 0);
    h.stat(mode === "live" ? `Day ${s.day}` : "Build");
  }
  /** The demo: a cottage goes up by itself, then the sun goes down on it. */
  function show(dt: number) {
    const d = demo!;
    d.t += dt;
    const rate = d.list.length / 9;
    let n = 0;
    while (d.i < d.list.length && d.i < d.t * rate) {
      const [x, y, z, b] = d.list[d.i++];
      w.set(x, y, z, b, true);
      if (n++ % 3 === 0) chips(x, y, z, b, 2);
      if (h.phase === "play" && n === 1) knock(b, 0.4);
    }
    if (n) w.light();
    if (w.dirty.size) remesh(n ? 9 : 2);
    s.time = d.t < 9 ? 0.1 + d.t * 0.02 : Math.min(0.53, 0.28 + (d.t - 9) * 0.06);
    herd(dt);
    if (d.t > 19) {
      reset();
    }
  }

  /* ---------- bag ---------- */
  const can = (r: Recipe) => r.need.every(([b, n]) => have(b) >= n) && !(r.tool && s[r.tool] >= r.tier!);
  function tapBag(id: string) {
    if (!id || id === "close") return openBag(false);
    if (id.startsWith("b")) {
      const b = +id.slice(1), i = s.slots.indexOf(b);
      // Already in a pocket: just hold it.
      if (i >= 0) sel = i;
      else s.slots[sel] = b;
      h.sound.pop(6);
    } else if (id.startsWith("slot")) sel = +id.slice(4);
    else if (id.startsWith("r")) {
      const r = RECIPES[+id.slice(1)];
      if (!can(r)) return h.sound.tone(160, 0.12, { type: "square", vol: 0.06 });
      r.need.forEach(([b, n]) => (s.bag[b] -= n));
      if (r.tool) {
        s[r.tool] = r.tier!;
        note(r.tool + r.tier);
      } else {
        gain(r.out, r.qty);
        note("made" + r.out, r.qty);
      }
      h.toast(`${r.n}${r.qty > 1 ? ` ×${r.qty}` : ""} made`);
      h.sound.winner();
      changed = true;
    } else if (id === "sky") {
      // Morning, dusk, night, then let time run again.
      const o = s.seen.still ? (s.time < 0.3 ? 0.47 : s.time < 0.5 ? 0.72 : -1) : 0.15;
      s.seen.still = o < 0 ? 0 : 1;
      if (o >= 0) s.time = o;
      else s.time = 0.07;
    } else if (id === "new") {
      if (!sure) return void (sure = true);
      enter(fresh(mode));
      changed = true;
      store();
      openBag(false);
      h.toast("A new island", true);
    }
  }
  const icons = new Map<number, HTMLCanvasElement>();
  function icon(b: number) {
    let c = icons.get(b);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 96;
    const g = c.getContext("2d")!, K = KINDS[b], im = C.sheet(), f = (t: number, m: [number, number, number, number, number, number], dark: number) => {
      const [x, y] = C.tileAt(t);
      g.setTransform(...m);
      g.imageSmoothingEnabled = false;
      g.drawImage(im, x, y, C.PX, C.PX, 0, 0, 16, 16);
      if (dark) {
        g.globalCompositeOperation = "source-atop";
        g.fillStyle = `rgba(10,8,30,${dark})`;
        g.fillRect(0, 0, 16, 16);
        g.globalCompositeOperation = "source-over";
      }
    };
    if (K.plant || b === C.COAL) f(K.t[1], [5, 0, 0, 5, 8, 8], 0);
    else {
      const a = 2.45, e = 1.3;
      f(K.t[1], [a, e, 0, 2.75, 48 - a * 16, 27], K.glow ? 0 : 0.2);
      f(K.t[1], [a, -e, 0, 2.75, 48, 27 + e * 16], K.glow ? 0.05 : 0.38);
      f(K.t[0], [a, e, -a, e, 48, 27 - e * 16], 0);
    }
    icons.set(b, c);
    return c;
  }
  function slotRow(x: number, y: number, z: number) {
    const g = ui.g;
    rr(g, x - 5, y - 5, z * 9 + 10, z + 10, 13);
    g.fillStyle = INK;
    g.fill();
    for (let i = 0; i < 9; i++) {
      const b = s.slots[i], a = x + i * z;
      keys.list.push({ id: "slot" + i, x: a + 2, y, w: z - 4, h: z });
      rr(g, a + 2, y + 2, z - 4, z - 4, 9);
      g.fillStyle = i === sel ? "rgba(255,255,255,.34)" : "rgba(255,255,255,.1)";
      g.fill();
      if (i === sel) {
        g.lineWidth = 3;
        g.strokeStyle = "#ffffff";
        g.stroke();
      }
      if (!b || have(b) < 1) continue;
      g.drawImage(icon(b), a + z * 0.11, y + z * 0.08, z * 0.78, z * 0.78);
      if (mode === "live") label(g, String(have(b)), a + z - 7, y + z - 11, z * 0.3, "#ffffff", undefined, "right");
    }
  }
  function bagPanel() {
    const g = ui.g, w0 = h.w, H = h.h, live = mode === "live", tall = w0 < 620, low = !tall && H < 480, pw = Math.min(w0 - 16, 720), ph = low ? H - 58 : Math.min(H - 16, tall ? 640 : 430), x = (w0 - pw) / 2, y = low ? 52 : (H - ph) / 2, pad = 14;
    g.fillStyle = "rgba(8,8,24,.55)";
    g.fillRect(0, 0, w0, H);
    keys.list.push({ id: "none", x, y, w: pw, h: ph });
    rr(g, x, y, pw, ph, 20);
    g.fillStyle = "#241d3d";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "rgba(255,255,255,.2)";
    g.stroke();
    label(g, live ? "Your bag" : "Blocks", x + pad + 4, y + 27, 24, "#ffffff", "", "left");
    const top: [string, string, number, string][] = [["close", "Close", 78, "#ff5a5a"], ["new", sure ? "Really?" : "New island", 104, sure ? "#e0392f" : ""]];
    if (!live) top.push(["sky", s.seen.still ? (s.time < 0.3 ? "Always day" : s.time < 0.5 ? "Always dusk" : "Always night") : "Time moves", 118, ""]);
    let bx = x + pw - pad;
    top.forEach(([id, t, bw, c]) => keys.add(ui, id, t, (bx -= bw + 7) + 7, y + 10, bw, 34, c));
    const list = live ? Object.keys(s.bag).map(Number).filter((b) => s.bag[b] > 0) : BUILDS, top0 = y + (low ? 50 : 58), cw = tall || !live ? pw - pad * 2 : pw * (low ? 0.3 : 0.4), cz = live ? Math.min(54, (cw + 4) / 5 - 2) : Math.min(62, (cw + 4) / (tall ? 5 : 8) - 2), n = Math.max(1, Math.floor((cw + 4) / (cz + 4)));
    list.forEach((b, i) => {
      const a = x + pad + (i % n) * (cz + 4), c = top0 + Math.floor(i / n) * (cz + 4), on = s.slots.includes(b);
      if (c + cz > y + ph - 62) return;
      if (KINDS[b].place) keys.list.push({ id: "b" + b, x: a, y: c, w: cz, h: cz });
      rr(g, a, c, cz, cz, 10);
      g.fillStyle = on ? "rgba(120,200,255,.28)" : "rgba(255,255,255,.1)";
      g.fill();
      g.drawImage(icon(b), a + cz * 0.12, c + cz * 0.06, cz * 0.76, cz * 0.76);
      if (live) label(g, String(s.bag[b]), a + cz - 5, c + cz - 10, cz * 0.28, "#ffffff", undefined, "right");
    });
    if (live && !list.length) label(g, "Empty. Dig something up!", x + pad + 4, top0 + 22, 16, "#b9b0dc", "", "left");
    if (live) {
      const rx0 = tall ? x + pad : x + pad * 2 + cw, cols = low ? 2 : 1, rw = (x + pw - pad - rx0 + 6) / cols - 6, ry0 = tall ? top0 + Math.max(2, Math.ceil(list.length / n)) * (cz + 4) + 8 : top0, rows = Math.ceil(RECIPES.length / cols), rh = Math.min(44, (y + ph - 62 - ry0) / rows - 4);
      RECIPES.forEach((r, i) => {
        const rx = rx0 + Math.floor(i / rows) * (rw + 6), a = ry0 + (i % rows) * (rh + 4), ok = can(r), done = !!r.tool && s[r.tool] >= r.tier!;
        keys.list.push({ id: "r" + i, x: rx, y: a, w: rw, h: rh });
        rr(g, rx, a, rw, rh, 9);
        g.fillStyle = ok ? "#2f9e5b" : "rgba(255,255,255,.08)";
        g.fill();
        g.globalAlpha = ok || done ? 1 : 0.62;
        if (r.out > 0) g.drawImage(icon(r.out), rx + 6, a + 2, rh - 4, rh - 4);
        else label(g, r.tool === "pick" ? "⛏" : "⚔", rx + 6 + rh / 2, a + rh / 2 + 1, rh * 0.55, r.tier === 2 ? (r.tool === "pick" ? "#ffd23f" : "#5ff0ff") : "#d5d9e2", "");
        label(g, r.n + (r.qty > 1 ? ` ×${r.qty}` : ""), rx + rh + 10, a + rh / 2 + 1, Math.min(16, rh * 0.45), "#ffffff", "", "left");
        let nx = rx + rw - 8;
        if (done) label(g, "Made", nx, a + rh / 2 + 1, 14, "#8dffa8", "", "right");
        else [...r.need].reverse().forEach(([b, q]) => {
          const e = have(b) >= q;
          g.drawImage(icon(b), (nx -= rh * 0.72), a + rh * 0.14, rh * 0.72, rh * 0.72);
          label(g, String(q), (nx -= 3), a + rh / 2 + 1, Math.min(15, rh * 0.42), e ? "#ffffff" : "#ff9a8a", "", "right");
          nx -= 17;
        });
        g.globalAlpha = 1;
      });
    }
    const z = Math.min(46, (pw - pad * 2 - 10) / 9);
    slotRow(w0 / 2 - z * 4.5, y + ph - z - 12, z);
  }
  function startPanel() {
    const g = ui.g, w0 = h.w, H = h.h, tall = w0 < H, cw = tall ? Math.min(w0 - 40, 330) : Math.min(290, w0 * 0.4), ch = tall ? 148 : Math.min(190, H * 0.5), y = tall ? H / 2 - ch - 4 : H / 2 - ch / 2 + 14;
    g.fillStyle = "rgba(10,14,40,.34)";
    g.fillRect(0, 0, w0, H);
    label(g, "How do you want to play?", w0 / 2, y - 34, Math.min(32, w0 / 13), "#ffffff");
    const L: [Mode, string, string, string, number[]][] = [["live", "Survive", saved.live?.edits ? `Carry on: day ${saved.live.day ?? 1}` : "Dig, craft and last the night", "#e8623a", [C.LOG, C.COALORE, C.GEM]], ["make", "Build", saved.make?.edits ? "Carry on with your island" : "Every block, no danger", "#2f9be0", [C.ROOF, C.BRICK, C.LAMP]]];
    L.forEach(([id, a, b, c, ic], i) => {
      const x = tall ? w0 / 2 - cw / 2 : w0 / 2 + (i ? 9 : -cw - 9), yy = tall ? y + i * (ch + 14) : y;
      keys.list.push({ id, x, y: yy, w: cw, h: ch });
      rr(g, x, yy + 6, cw, ch, 22);
      g.fillStyle = "rgba(10,8,30,.5)";
      g.fill();
      rr(g, x, yy, cw, ch, 22);
      g.fillStyle = c;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(255,255,255,.5)";
      g.stroke();
      const z = ch * 0.42;
      ic.forEach((q, k) => g.drawImage(icon(q), x + cw / 2 - z * 1.35 + k * z * 0.85, yy + 8 + (k === 1 ? -2 : 8), z, z));
      label(g, a, x + cw / 2, yy + ch * 0.64, 30, "#ffffff");
      label(g, b, x + cw / 2, yy + ch * 0.84, Math.min(16, (cw - 20) / b.length / 0.5), "#ffffff", "");
    });
  }

  /* ---------- drawing ---------- */
  const DAY: [number, string, string][] = [[0, "#4f7fd0", "#ffc08a"], [0.06, "#3f9bff", "#d3efff"], [0.42, "#3f96f5", "#d8eeff"], [0.5, "#4a58b0", "#ff9a6a"], [0.56, "#141a48", "#4a3a70"], [0.63, "#070c26", "#15234c"], [0.9, "#070c26", "#15234c"], [0.96, "#23326e", "#8a5f86"], [1, "#4f7fd0", "#ffc08a"]], cA = new THREE.Color(), cB = new THREE.Color(), sunD = new THREE.Vector3();
  function weather() {
    const t = s.time % 1;
    let i = 0;
    while (DAY[i + 1][0] < t) i++;
    const f = (t - DAY[i][0]) / (DAY[i + 1][0] - DAY[i][0]), n = night();
    SKY.top.value.set(DAY[i][1]).lerp(cA.set(DAY[i + 1][1]), f);
    SKY.hor.value.set(DAY[i][2]).lerp(cB.set(DAY[i + 1][2]), f);
    SKY.night.value = n;
    const under = w && w.get(cellOf(st.cam.position.x), Math.floor(st.cam.position.y + 0.1), cellOf(st.cam.position.z)) === C.WATER, fog = S.fog as THREE.Fog;
    fog.color.copy(SKY.hor.value);
    fog.near = under ? 1 : 38;
    fog.far = under ? 15 : 96;
    if (under) fog.color.set("#14719c").multiplyScalar(1 - n * 0.7);
    const a = t * TAU;
    sunD.set(Math.cos(a), Math.sin(a), 0.42).normalize();
    SKY.sun.value.copy(sunD);
    const moon = sunD.y < 0;
    if (moon) sunD.negate();
    sunD.y = Math.max(sunD.y, 0.16);
    const up = clamp(Math.abs(Math.sin(a)) * 5, 0, 1);
    st.sun.color.set(moon ? "#b4c8ff" : "#fff0cf").lerp(cA.set("#ff9a58"), moon ? 0 : (1 - clamp(Math.sin(a) * 2.6, 0, 1)) * 0.8);
    st.sun.intensity = (moon ? 1.25 : 3.1) * up;
    st.hemi.intensity = lerp(1.55, 0.95, n);
    st.hemi.color.set("#dcecff").lerp(cB.set("#a9b9ea"), n);
    cloudM.color.set("#ffffff").lerp(cA.copy(SKY.hor.value), 0.18).multiplyScalar(lerp(1, 0.2, n));
    lampOn.value = lerp(0.75, 1.15, n);
    waterM.color.set("#1f9fd6").multiplyScalar(lerp(1, 0.45, n));
  }
  function draw(dt: number) {
    if (!w) return;
    weather();
    clouds.position.x = ((clock.value * 0.7 + 150) % 300) - 150;
    const cam = st.cam;
    let fx = me.x, fy = me.y, fz = me.z;
    hand.visible = !demo && menu !== "start" && h.phase !== "over";
    if (demo || menu === "start") {
      const d = demo ?? { x: w.home[0] - HALF, z: w.home[1] - HALF, y: 14, t: clock.value }, a = demo ? d.t * 0.075 - 0.75 : d.t * 0.06 + 0.75, r = (cam.aspect < 1 ? 20 : 14.5) * (demo ? 1 : 2.3);
      cam.position.set(d.x + Math.sin(a) * r, d.y + 7.6 + (demo ? 0 : 13), d.z + Math.cos(a) * r);
      cam.lookAt(d.x, d.y + 3.1, d.z - 0.5);
      [fx, fy, fz] = [d.x, d.y, d.z];
    } else {
      const go = Math.min(1, Math.hypot(me.vx, me.vz) / 4.3) * (me.ground ? 1 : 0.2), bx = Math.sin(bob) * 0.045 * go, by = Math.abs(Math.cos(bob)) * 0.06 * go;
      cam.rotation.set(walk.pitch, walk.yaw, hurtT > 0.5 ? (hurtT - 0.5) * 0.25 : 0, "YXZ");
      slow = lerp(slow, me.ground ? 0 : clamp(me.vy * 0.006, -0.06, 0.06), ease(8, dt));
      cam.position.set(me.x + Math.cos(walk.yaw) * bx, eye() + by, me.z - Math.sin(walk.yaw) * bx);
      dressHand();
      hand.position.copy(cam.position);
      hand.quaternion.copy(cam.quaternion);
      const q = Math.sin(swing * Math.PI), nar = cam.aspect < 1 ? 0.62 : 1, px = 0.5 * nar, py = -0.37 - bx * 0.5 - q * 0.1 + slow, pz = -0.74 - q * 0.2;
      sleeve.position.set(px + 0.04, py - 0.06, pz + 0.16);
      sleeve.rotation.set(0.42 - q * 0.75, 0.3 + q * 0.3, 0);
      held.position.set(px - 0.03, py + 0.09, pz);
      held.rotation.set(0.1 - q * 0.9, heldId && (KINDS[heldId].plant || !KINDS[heldId].place) ? -0.2 : 0.72, 0);
      tools.position.set(px - 0.02, py + 0.04, pz + 0.02);
      tools.rotation.set(-0.5 - q * 1.15, 0.5, 0.12);
      handLight.intensity = heldId === C.LAMP ? 9 : 0;
      handLight.position.set(cam.position.x, cam.position.y, cam.position.z);
    }
    dome.position.copy(cam.position);
    // Shadow map follows in whole steps so edges do not crawl.
    st.follow(Math.round(fx / 2) * 2, Math.round(fy), Math.round(fz / 2) * 2);
    st.sun.position.copy(st.sun.target.position).addScaledVector(sunD, 58);
    const on = !!aim && !demo && !menu;
    frame.visible = on;
    crackM.visible = on && crack > 0.02;
    if (aim && on) {
      frame.position.set(aim.x + 0.5 - HALF, aim.y + 0.5, aim.z + 0.5 - HALF);
      crackM.position.copy(frame.position);
      const m = crackM.material as THREE.MeshBasicMaterial;
      m.map = cracks[Math.min(3, Math.floor(crack * 4))];
      if (!m.userData.ok) {
        m.userData.ok = true;
        m.needsUpdate = true;
      }
    }
    glow.render(dt);
    ui.clear(dt);
    hud();
  }
  function hud() {
    keys.clear();
    if (h.phase !== "play" || h.clean || demo) return;
    if (menu === "start") return startPanel();
    const g = ui.g, w0 = h.w, H = h.h, tall = w0 < H, touch = h.input.touch, z = Math.min(tall ? 40 : 46, (w0 - (tall ? 22 : touch ? 440 : 40)) / (tall ? 9 : 10.4)), x = w0 / 2 - z * 4.5, y = tall ? 96 : H - z - 14;
    if (w.get(cellOf(me.x), Math.floor(eye()), cellOf(me.z)) === C.WATER) {
      g.fillStyle = "rgba(10,80,140,.25)";
      g.fillRect(0, 0, w0, H);
    }
    if (hurtT > 0.5) {
      g.fillStyle = `rgba(255,30,30,${(hurtT - 0.5) * 0.7})`;
      g.fillRect(0, 0, w0, H);
    }
    if (menu === "bag") return bagPanel();
    g.globalAlpha = 0.9;
    g.fillStyle = "#ffffff";
    g.strokeStyle = "rgba(0,0,0,.45)";
    g.lineWidth = 1;
    for (const [a, b] of [[9, 1.25], [1.25, 9]]) {
      g.fillRect(w0 / 2 - a, H / 2 - b, a * 2, b * 2);
      g.strokeRect(w0 / 2 - a, H / 2 - b, a * 2, b * 2);
    }
    g.globalAlpha = 1;
    slotRow(x, y, z);
    if (tall) keys.add(ui, "bag", "Bag", w0 - 72, y + z + 14, 60, 42, "#7a4fe0");
    else keys.add(ui, "bag", touch ? "Bag" : "Bag  E", x + z * 9 + 12, y - 2, touch ? 52 : 66, z + 4, "#7a4fe0");
    if (mode === "live") {
      const n = 5, hz = tall ? 15 : 17, hx = tall ? x + 9 : w0 / 2 - z * 4.5 + 9, hy = tall ? y + z + 22 : y - 20;
      for (let i = 0; i < n; i++) {
        const f = clamp((s.hp - i * 2) / 2, 0, 1), a = hx + i * (hz + 4), beat = s.hp < 4 ? Math.sin(clock.value * 9 + i) * 1.5 : 0;
        const heart = (c: string, k: number) => {
          g.save();
          g.beginPath();
          g.rect(a - hz / 2 - 2, 0, (hz + 4) * k, H);
          g.clip();
          g.fillStyle = c;
          g.beginPath();
          g.moveTo(a, hy + hz * 0.48 + beat);
          g.bezierCurveTo(a - hz * 0.95, hy - hz * 0.1 + beat, a - hz * 0.42, hy - hz * 0.72 + beat, a, hy - hz * 0.2 + beat);
          g.bezierCurveTo(a + hz * 0.42, hy - hz * 0.72 + beat, a + hz * 0.95, hy - hz * 0.1 + beat, a, hy + hz * 0.48 + beat);
          g.fill();
          g.restore();
        };
        heart("rgba(20,10,30,.6)", 1);
        if (f) heart("#ff4f64", f);
      }
      const q = GOALS[s.goal];
      if (q) {
        const have0 = Math.min(q.n, s.seen[q.k] ?? 0), t = `${q.s}${q.n > 1 ? `  ${have0}/${q.n}` : ""}`, zz = Math.min(16, (w0 - 60) / t.length / 0.5), tw = t.length * zz * 0.5 + 28, gy = tall ? 54 : 50;
        rr(g, w0 / 2 - tw / 2, gy, tw, 30, 15);
        g.fillStyle = INK;
        g.fill();
        label(g, t, w0 / 2, gy + 16, zz, "#ffe9a0", "");
      }
    }
    if (tipT > 0) {
      g.globalAlpha = Math.min(1, tipT * 3);
      label(g, tip, w0 / 2, H / 2 + 44 - (1 - tipT) * 12, 18, "#ffffff");
      g.globalAlpha = 1;
    } else if (clock.value < 14 && !touch && !s.edits && !changed) label(g, "Left click digs, right click places, E opens your bag", w0 / 2, H / 2 + 60, 17, "#ffffff");
    walk.draw();
  }
  const game: Game = {
    reset,
    update,
    draw,
    resize(a, b, dpr) {
      st.resize(a, b, dpr);
      glow.resize(a, b, dpr);
      ui.resize(a, b, dpr);
    },
    revive() {
      s.hp = 10;
      hurtT = 2;
      mobs.filter((m) => m.kind === "slime").forEach(gone);
      mobs = mobs.filter((m) => m.kind === "sheep");
    },
    poster() {
      if (!demo) reset();
      const d = demo!;
      d.list.forEach(([x, y, z, b]) => w.set(x, y, z, b, true));
      w.light();
      remesh(99);
      s.time = 0.455;
      for (const [x, z] of [[3.6, 9.4]]) spawn("sheep", d.x + x, d.z + z);
      spawn("slime", d.x - 1.6, d.z + 10.4);
      mobs.forEach((m, i) => {
        m.y = surface(cellOf(m.x), cellOf(m.z));
        m.g.position.set(m.x, m.y, m.z);
        m.g.rotation.y = m.kind === "slime" ? 0.1 : i * 1.3 + 0.4;
      });
      d.t = 0;
      draw(0);
      st.cam.position.set(d.x - 4.6, d.y + 3.9, d.z + 14.6);
      st.cam.lookAt(d.x + 0.2, d.y + 3.9, d.z);
      dome.position.copy(st.cam.position);
      glow.render(0);
      ui.clear(0);
    },
    destroy() {
      if (w && !demo && menu !== "start") {
        s.pos = [me.x, me.y + 0.05, me.z];
        store();
      }
      h.el.removeEventListener("pointerdown", pd);
      h.el.removeEventListener("mousedown", md);
      window.removeEventListener("pointerup", pu);
      window.removeEventListener("mouseup", mu);
      h.el.removeEventListener("contextmenu", cm);
      h.el.removeEventListener("wheel", wh);
      walk.destroy();
      glow.destroy();
      ui.destroy();
      st.destroy();
    },
  };
  return Object.assign(game, {
    debug: () => ({ me: [me.x, me.y, me.z], yaw: walk.yaw, pitch: walk.pitch, aim, ground: me.ground, s, menu, mobs: mobs.map((m) => [m.kind, +(m.x - me.x).toFixed(1), +(m.z - me.z).toFixed(1)]), slot: s.slots[sel] }),
    world: () => w,
    put: (q: Partial<Save>) => Object.assign(s, q),
    turn: (yaw: number, pitch: number) => ((walk.yaw = yaw), (walk.pitch = pitch)),
    choose, goto: (x: number, y: number, z: number) => Object.assign(me, { x, y, z, vx: 0, vy: 0, vz: 0 }),
  });
}
