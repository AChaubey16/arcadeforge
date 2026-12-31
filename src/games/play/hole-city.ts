import { Stage, THREE, bake, ball, bendable, box, carGeo, cyl, light, lite, mat, mesh, rock, slab, soft, tex, towerGeo, treeGeo } from "../kit/three";
import { clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 112, root: 36, mood: "major", chords: [0, 3, 4, 0], lead: [0, 2, -1, 1, -1, 2, 3, -1, 2, -1, 1, 0, -1, 1, -1, 2], beat: "break" };

const RINGS: Record<string, string> = { aqua: "#19c8ff", lava: "#ff5a1f", toxic: "#a6f000", royal: "#ffc21a" };
const NAMES = ["Biscuit", "Zorp", "MegaMoth", "Pickle", "Noodle", "Gulpy", "Waffles", "Kraken", "Dot", "Bonk"];
const COLORS = ["#ff4f7b", "#8a5bff", "#2fcf74", "#ff9f1c", "#f5f0e6"];
const TIME = 100;
const B = 34, ROAD = 10, NB = 5, SIZE = NB * B + ROAD;
const HALFM = SIZE / 2;

interface Def {
  g: THREE.BufferGeometry;
  r: number;
  pts: number;
  h: number;
}
interface Item {
  d: number;
  x: number;
  z: number;
  y: number;
  ry: number;
  tx: number;
  tz: number;
  vy: number;
  by: Hole | null;
  gone: boolean;
  s: number;
}
interface Hole {
  name: string;
  color: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  r: number;
  show: number;
  pts: number;
  dead: number;
  me: boolean;
  g: THREE.Group;
  tag: THREE.Sprite | null;
  tx: number;
  tz: number;
  think: number;
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#8fd8ff", "#dff3ea"], fog: [120, 330], fov: 40, sun: { dir: [-13, 25, 9], area: 34, power: 2.8 }, ambient: { ground: "#b3b79b", power: 2.0 } });
  const uH = { value: Array.from({ length: 7 }, () => new THREE.Vector3(9999, 9999, 0)) };
  const groundT = tex(1024, 1024, (g) => {
    const u = 1024 / SIZE;
    g.fillStyle = "#565d6d";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
      const x = (ROAD + i * B) * u, z = (ROAD + j * B) * u, w = (B - ROAD) * u;
      g.fillStyle = "#ece4d4";
      g.beginPath();
      g.roundRect(x, z, w, w, 14);
      g.fill();
      g.fillStyle = (i * 3 + j * 5) % 4 === 0 ? "#8fd06c" : (i + j) % 3 === 0 ? "#f3c98f" : "#9ad777";
      g.beginPath();
      g.roundRect(x + 14, z + 14, w - 28, w - 28, 8);
      g.fill();
    }
    g.fillStyle = "#ffffff";
    for (let i = 0; i <= NB; i++) for (let k = 0; k < SIZE; k += 5) {
      const c = (ROAD / 2 + i * B) * u;
      if ((k % B) > ROAD) {
        g.fillRect(c - 1.5, k * u, 3, 2.4 * u);
        g.fillRect(k * u, c - 1.5, 2.4 * u, 3);
      }
    }
  });
  const holeCut = (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => {
    s.uniforms.uH = uH;
    s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vW = (modelMatrix * vec4(transformed,1.)).xyz;");
    s.fragmentShader = "varying vec3 vW; uniform vec3 uH[7];\n" + s.fragmentShader.replace("void main() {", "void main() {\n for (int i=0;i<7;i++) if (distance(vW.xz,uH[i].xy) < uH[i].z) discard;");
  };
  // Open a round window in any building that would hide the player's hole.
  const uMe = { value: new THREE.Vector3() };
  const seeThrough = bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }), (s) => {
    s.uniforms.uMe = uMe;
    s.vertexShader = "varying vec3 vW;\n" + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vW = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;");
    s.fragmentShader = "varying vec3 vW; uniform vec3 uMe;\n" + s.fragmentShader.replace("void main() {", `void main() {
      if (vW.y > 0.6 && distance(vW.xz, uMe.xy) > uMe.z * 1.3) {
        vec2 q = vW.xz + (vW.xz - cameraPosition.xz) * vW.y / max(0.1, cameraPosition.y - vW.y);
        if (distance(q, uMe.xy) < uMe.z * 1.5 + 1.2 && vW.z > uMe.y) discard;
      }`);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), bendable(new THREE.MeshStandardMaterial({ map: groundT, roughness: 0.95 }), holeCut));
  ground.receiveShadow = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), bendable(new THREE.MeshStandardMaterial({ color: "#4fc3e8", roughness: 0.4 }), holeCut));
  sea.position.y = -1.6;
  const rim = mesh(bake([-1, 1].flatMap((s) => [soft(SIZE + 5, 2.4, 2.6, 0.3, "#f1ead9", [0, -0.75, s * (HALFM + 1.2)]), soft(2.6, 2.4, SIZE + 5, 0.3, "#f1ead9", [s * (HALFM + 1.2), -0.75, 0])])), mat.solid, true, true);
  st.scene.add(ground, sea, rim);

  const person = (c: string, l: string) => bake([soft(0.42, 0.55, 0.3, 0.12, c, [0, 0.85, 0]), ball(0.22, "#f3c19b", [0, 1.35, 0]), ball(0.23, l, [0, 1.42, 0.03], [1, 0.8, 1]), soft(0.16, 0.6, 0.2, 0.07, l, [-0.11, 0.3, 0]), soft(0.16, 0.6, 0.2, 0.07, l, [0.11, 0.3, 0])]);
  const house = (w: string, r: string) => bake([soft(7, 4.2, 6, 0.12, w, [0, 2.1, 0]), slab([[-3.9, 4], [3.9, 4], [0, 7]], 7.8, 0.12, r).rotateY(Math.PI / 2), box(1.2, 2.2, 0.1, "#7a4a2b", [0, 1.1, 3.03]), box(1.4, 1.3, 0.1, "#bfe6ff", [-2.1, 2.3, 3.03]), box(1.4, 1.3, 0.1, "#bfe6ff", [2.1, 2.3, 3.03]), box(1, 2, 1, "#b5654a", [2, 6.2, -1])]);
  const defs: Def[] = lite(() => [
    { g: bake([cyl(0.05, 0.26, 0.7, 10, "#ff7a1a", [0, 0.38, 0]), cyl(0.14, 0.19, 0.16, 10, "#ffffff", [0, 0.42, 0]), box(0.6, 0.08, 0.6, "#ff7a1a", [0, 0.04, 0])]), r: 0.3, pts: 1, h: 0.8 },
    { g: person("#ff5a36", "#3a2a5c"), r: 0.32, pts: 2, h: 1.6 },
    { g: person("#2f8bff", "#5c3a1c"), r: 0.32, pts: 2, h: 1.6 },
    { g: person("#ffc21a", "#1f2433"), r: 0.32, pts: 2, h: 1.6 },
    { g: bake([cyl(0.2, 0.24, 0.8, 10, "#ff3b3b", [0, 0.4, 0]), ball(0.22, "#ff3b3b", [0, 0.82, 0]), cyl(0.1, 0.1, 0.66, 8, "#ffd23f", [0, 0.55, 0], [0, 0, Math.PI / 2])]), r: 0.35, pts: 2, h: 1 },
    { g: bake([soft(2.1, 0.14, 0.6, 0.05, "#c07a43", [0, 0.55, 0]), soft(2.1, 0.5, 0.12, 0.05, "#c07a43", [0, 0.95, 0.3], [0.2, 0, 0]), box(0.12, 0.5, 0.5, "#3c4454", [-0.8, 0.27, 0]), box(0.12, 0.5, 0.5, "#3c4454", [0.8, 0.27, 0])]), r: 0.85, pts: 4, h: 1.2 },
    { g: bake([rock(0.8, "#4fbf5b", [0, 0.6, 0]), rock(0.6, "#3da34c", [0.55, 0.45, 0.2]), ball(0.1, "#ff6fae", [0.2, 1.2, 0.3]), ball(0.1, "#ff6fae", [-0.4, 0.9, 0.5]), ball(0.1, "#ff6fae", [0.6, 0.9, 0.5])]), r: 0.9, pts: 4, h: 1.2 },
    { g: bake([cyl(0.08, 0.13, 5, 8, "#3c4454", [0, 2.5, 0]), soft(1.5, 0.14, 0.24, 0.05, "#3c4454", [0.6, 5, 0]), soft(0.7, 0.14, 0.3, 0.05, "#fff6c2", [1.1, 4.92, 0])]), r: 0.7, pts: 5, h: 5 },
    { g: treeGeo(), r: 1.3, pts: 8, h: 4 },
    { g: treeGeo("#ff9fc0", "#f57fa8"), r: 1.3, pts: 8, h: 4 },
    { g: carGeo("sedan", "#4d9dff"), r: 1.95, pts: 14, h: 1.6 },
    { g: carGeo("taxi", "#ffd23f"), r: 1.95, pts: 14, h: 1.6 },
    { g: carGeo("suv", "#e8413c"), r: 2.05, pts: 16, h: 2 },
    { g: carGeo("van", "#ffffff", "#12b886"), r: 2.4, pts: 20, h: 2.4 },
    { g: carGeo("truck", "#ff7a1a", "#f4f1e8"), r: 3.4, pts: 34, h: 3.4 },
    { g: house("#ffe3b8", "#d9553b"), r: 4.4, pts: 70, h: 7 },
    { g: house("#d4ecff", "#3f6fd8"), r: 4.4, pts: 70, h: 7 },
    { g: towerGeo(8, 14, 8, "#ff9d7a", "#fff0b8", "#ffffff", 1), r: 5.4, pts: 130, h: 15 },
    { g: towerGeo(8, 19, 8, "#7fc8d8", "#fff0b8", "#ffffff", 3), r: 5.4, pts: 160, h: 20 },
    { g: towerGeo(12, 25, 12, "#c9b6f2", "#fff0b8", "#ffffff", 4), r: 8, pts: 300, h: 26 },
  ]);
  const CAP = defs.map((d) => (d.r < 1.5 ? 170 : d.r < 3 ? 60 : 24));
  const inst = defs.map((d, i) => {
    const m = new THREE.InstancedMesh(d.g, d.h > 4 ? seeThrough : mat.solid, CAP[i]);
    m.castShadow = true;
    m.frustumCulled = false;
    st.scene.add(m);
    return m;
  });
  let items: Item[] = [];
  const cells = new Map<number, Item[]>();
  const cell = (x: number, z: number) => Math.floor((x + 200) / 9) * 1000 + Math.floor((z + 200) / 9);
  const m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const view = new THREE.Frustum(), orb = new THREE.Sphere();
  /** Hand the GPU only what the camera can see, plus a margin for shadows falling into view. */
  function cull() {
    st.cam.updateMatrixWorld();
    view.setFromProjectionMatrix(m4.multiplyMatrices(st.cam.projectionMatrix, st.cam.matrixWorldInverse));
    const n = inst.map(() => 0);
    for (const o of items) {
      if (o.gone) continue;
      const d = defs[o.d];
      orb.center.set(o.x, o.y + d.h / 2, o.z);
      orb.radius = d.r * 1.3 + d.h * 0.9;
      if (!view.intersectsSphere(orb)) continue;
      inst[o.d].setMatrixAt(n[o.d]++, m4.compose(pv.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.tx, o.ry, o.tz)), sv.setScalar(o.s)));
    }
    inst.forEach((m, i) => {
      m.count = n[i];
      m.instanceMatrix.needsUpdate = true;
    });
  }

  const wallMat = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: "varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform vec3 c; varying float y; void main(){ gl_FragColor=vec4(mix(vec3(.012,.012,.03), c, smoothstep(-.55,.5,y)*.75),1.); \n#include <colorspace_fragment>\n}", uniforms: { c: { value: new THREE.Color() } } });
  const cylG = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), ringG = new THREE.RingGeometry(0.97, 1.12, 64).rotateX(-Math.PI / 2), botG = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  function tag(name: string, color: string) {
    const t = tex(256, 64, (g) => {
      g.font = `400 38px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif"}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineWidth = 9;
      g.lineJoin = "round";
      g.strokeStyle = "#1a1626";
      g.strokeText(name, 128, 34);
      g.fillStyle = color;
      g.fillText(name, 128, 34);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false }));
    s.renderOrder = 10;
    return s;
  }
  function makeHole(name: string, color: string, me: boolean): Hole {
    const g = new THREE.Group();
    const w = wallMat.clone();
    w.uniforms.c.value.set(color);
    const wall = new THREE.Mesh(cylG, w);
    wall.position.y = -5;
    wall.scale.y = 10;
    const bot = new THREE.Mesh(botG, new THREE.MeshBasicMaterial({ color: "#05050c" }));
    bot.position.y = -9.9;
    const ring = new THREE.Mesh(ringG, light(color));
    ring.position.y = 0.06;
    g.add(wall, bot, ring);
    st.scene.add(g);
    const t = me ? null : tag(name, color);
    if (t) st.scene.add(t);
    return { name, color, x: 0, z: 0, vx: 0, vz: 0, r: 1, show: 1, pts: 0, dead: 0, me, g, tag: t, tx: 0, tz: 0, think: 0 };
  }
  let holes: Hole[] = [];
  let t = 0, ended = false, cx = 0, cz = 0, zoom = 1, popN = 0, popT = 0, rank = 1, lastTick = 0;
  const radius = (p: number) => 1.15 + Math.sqrt(p) * 0.225;
  const spot = () => ({ x: ROAD / 2 + Math.floor(rand(0, NB + 1)) * B - HALFM, z: ROAD / 2 + Math.floor(rand(0, NB + 1)) * B - HALFM });

  function build() {
    const r = seeded(Math.floor(rand(1, 1e6)));
    const R = (a: number, b: number) => a + r() * (b - a);
    items = [];
    cells.clear();
    const n = defs.map(() => 0);
    const add = (d: number, x: number, z: number, ry = 0, s = 1) => {
      if (n[d] >= CAP[d] || Math.abs(x) > HALFM - 1 || Math.abs(z) > HALFM - 1) return;
      n[d]++;
      const o: Item = { d, x, z, y: 0, ry, tx: 0, tz: 0, vy: 0, by: null, gone: false, s };
      items.push(o);
      const k = cell(x, z);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k)!.push(o);
    };
    for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
      const x = -HALFM + ROAD + i * B + (B - ROAD) / 2, z = -HALFM + ROAD + j * B + (B - ROAD) / 2;
      const kind = Math.floor(r() * 6);
      if (kind === 0) add(19, x, z);
      else if (kind < 3) for (const a of [-1, 1]) for (const b of [-1, 1]) add(r() < 0.55 ? 17 + (r() < 0.5 ? 1 : 0) : 15 + (r() < 0.5 ? 1 : 0), x + a * 5.6, z + b * 5.6);
      else if (kind < 5) for (const a of [-1, 1]) {
        add(15 + (r() < 0.5 ? 1 : 0), x + a * 5.4, z - 5);
        for (let k = 0; k < 5; k++) add(8 + (r() < 0.4 ? 1 : 0), x + R(-9, 9), z + R(2, 9), R(0, 6), R(0.8, 1.15));
      } else for (let k = 0; k < 13; k++) add(k % 3 ? 8 + (r() < 0.5 ? 1 : 0) : 5, x + R(-9.5, 9.5), z + R(-9.5, 9.5), R(0, 6), R(0.8, 1.15));
      for (let k = 0; k < 13; k++) {
        // People and street furniture on the pavement ring.
        const sd = Math.floor(r() * 4), al = R(-11, 11), off = 11.2;
        const px = x + (sd < 2 ? (sd ? off : -off) : al), pz = z + (sd < 2 ? al : sd === 2 ? off : -off);
        add([1, 2, 3, 0, 4, 6, 5, 1, 2, 3, 7, 0, 6][k], px, pz, R(0, 6));
      }
    }
    for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) for (const flip of [0, 1]) for (let k = 0; k < 2; k++) {
      if (r() < 0.25) continue;
      const a = -HALFM + ROAD / 2 + i * B + (k ? 2.2 : -2.2), b = -HALFM + ROAD + j * B + R(3, B - ROAD - 3);
      const d = r() < 0.55 ? 10 + Math.floor(r() * 5) : 0;
      if (d) add(d, flip ? b : a, flip ? a : b, flip ? (k ? Math.PI / 2 : -Math.PI / 2) : k ? 0 : Math.PI);
      else for (let c = 0; c < 4; c++) add(0, flip ? b + c * 0.95 : a, flip ? a : b + c * 0.95);
    }
  }
  function reset() {
    holes.forEach((o) => {
      st.scene.remove(o.g);
      if (o.tag) st.scene.remove(o.tag);
    });
    build();
    const names = [...NAMES].sort(() => Math.random() - 0.5);
    holes = [makeHole("You", RINGS[h.skin] ?? RINGS.aqua, true), ...COLORS.map((c, i) => makeHole(names[i], c, false))];
    const taken: { x: number; z: number }[] = [];
    holes.forEach((o) => {
      let p = spot();
      for (let k = 0; k < 40 && taken.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < 40); k++) p = spot();
      taken.push(p);
      o.x = o.tx = p.x;
      o.z = o.tz = p.z;
      o.r = o.show = radius(0);
    });
    t = popN = lastTick = 0;
    ended = false;
    cx = holes[0].x;
    cz = holes[0].z;
    zoom = 1;
  }
  function think(o: Hole) {
    o.think = rand(0.35, 0.8);
    for (const p of holes) {
      if (p === o || p.dead > 0) continue;
      const d = Math.hypot(p.x - o.x, p.z - o.z);
      if (p.r > o.r * 1.12 && d < p.r + 10) {
        o.tx = o.x + (o.x - p.x) * 3;
        o.tz = o.z + (o.z - p.z) * 3;
        return;
      }
      if (o.r > p.r * 1.15 && d < o.r + 9 && Math.random() < 0.8) {
        o.tx = p.x;
        o.tz = p.z;
        return;
      }
    }
    let best = 0;
    o.tx = rand(-HALFM, HALFM) * 0.8;
    o.tz = rand(-HALFM, HALFM) * 0.8;
    for (let k = 0; k < 70; k++) {
      const it = pick(items);
      if (it.gone || it.by || defs[it.d].r > o.r * 0.92) continue;
      const v = (defs[it.d].pts + 2) / (5 + Math.hypot(it.x - o.x, it.z - o.z)) ** 1.25;
      if (v > best) {
        best = v;
        o.tx = it.x;
        o.tz = it.z;
      }
    }
  }
  return {
    reset,
    update(dt) {
      if (ended) return;
      t += dt;
      popT -= dt;
      if (popT < 0) popN = 0;
      const me = holes[0];
      const live = h.phase === "play";
      for (const o of holes) {
        if (o.dead > 0) {
          if ((o.dead -= dt) <= 0) {
            const p = spot();
            o.x = p.x;
            o.z = p.z;
            o.show = 0.1;
            o.pts = Math.floor(o.pts * 0.55);
            o.r = radius(o.pts);
            o.dead = 0;
          }
          continue;
        }
        let dx = 0, dz = 0;
        if (o.me && !h.auto) {
          const i = h.input;
          dx = i.axis;
          dz = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0);
          if (!dx && !dz && (i.down || (!i.touch && (i.x || i.y)))) {
            // Touch steers like a joystick from where the thumb landed; a mouse steers towards the cursor.
            const ox = i.touch ? i.sx : h.w / 2, oy = i.touch ? i.sy : h.h * 0.52;
            const ax = i.x - ox, ay = i.y - oy, l = Math.hypot(ax, ay);
            if (l > 14) {
              const k = Math.min(1, l / 70) / l;
              dx = ax * k;
              dz = ay * k;
            }
          }
        } else {
          if ((o.think -= dt) < 0 || Math.hypot(o.tx - o.x, o.tz - o.z) < 0.5) think(o);
          dx = o.tx - o.x;
          dz = o.tz - o.z;
        }
        const l = Math.hypot(dx, dz);
        if (l > 1) {
          dx /= l;
          dz /= l;
        }
        const v = 8.4 + o.r * 0.75;
        o.vx += (dx * v * (o.me ? 1 : 0.86) - o.vx) * ease(9, dt);
        o.vz += (dz * v * (o.me ? 1 : 0.86) - o.vz) * ease(9, dt);
        o.x = clamp(o.x + o.vx * dt, -HALFM + 1, HALFM - 1);
        o.z = clamp(o.z + o.vz * dt, -HALFM + 1, HALFM - 1);
        o.show += (o.r - o.show) * ease(7, dt);
        const reach = o.r + 1;
        const c0 = Math.floor((o.x - reach + 200) / 9), c1 = Math.floor((o.x + reach + 200) / 9), d0 = Math.floor((o.z - reach + 200) / 9), d1 = Math.floor((o.z + reach + 200) / 9);
        for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) for (const it of cells.get(a * 1000 + b) ?? []) {
          if (it.gone || it.by) continue;
          const def = defs[it.d];
          const d = Math.hypot(it.x - o.x, it.z - o.z);
          if (def.r * it.s < o.r * 0.95 && d < o.r - def.r * 0.35) {
            it.by = o;
            it.vy = 0;
          }
        }
      }
      for (const it of items) {
        if (!it.by || it.gone) continue;
        const o = it.by;
        it.vy -= 30 * dt;
        it.y += it.vy * dt;
        const d = Math.hypot(o.x - it.x, o.z - it.z) || 1;
        it.x += (o.x - it.x) * ease(4, dt) + o.vx * dt * 0.5;
        it.z += (o.z - it.z) * ease(4, dt) + o.vz * dt * 0.5;
        it.tx += ((it.z - o.z) / d) * -1.6 * dt;
        it.tz += ((it.x - o.x) / d) * 1.6 * dt;
        if (it.y < -defs[it.d].h - 1.5) {
          it.gone = true;
          const p = defs[it.d].pts;
          const was = Math.floor(o.r);
          o.pts += p;
          o.r = Math.min(13, radius(o.pts));
          if (o.me && live) {
            popN++;
            popT = 0.7;
            h.sound.pop(Math.min(popN, 16));
            if (p >= 60) {
              st.shake = 0.35;
              h.sound.thud();
              h.toast(`Gulp! +${p}`);
              h.coin(3);
            } else if (popN % 4 === 0) h.coin();
            if (Math.floor(o.r) > was) {
              h.toast("Size up!", true);
              h.sound.whoosh();
              st.bits.burst(o.x, 0.5, o.z, [o.color, "#ffffff"], 26, 6 + o.r, 0.3, 0.7);
            }
          }
        }
      }
      for (const a of holes) for (const b of holes) {
        if (a === b || a.dead || b.dead || a.r < b.r * 1.1) continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) < a.r * 0.85) {
          a.pts += 40 + Math.floor(b.pts * 0.35);
          a.r = Math.min(13, radius(a.pts));
          b.dead = 3;
          if (a.me && live) {
            h.toast(`You swallowed ${b.name}!`, true);
            h.sound.winner();
            h.coin(10);
          }
          if (b.me && live) {
            h.toast(`${a.name} swallowed you!`, true);
            h.sound.boom();
          }
        }
      }
      rank = 1 + holes.filter((o) => o.pts > me.pts).length;
      const left = Math.max(0, TIME - t);
      h.score(me.pts);
      h.stat(`#${rank} of ${holes.length} · ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`);
      if (left < 6 && Math.floor(left) !== lastTick) {
        lastTick = Math.floor(left);
        h.sound.tone(700, 0.1, { type: "square", vol: 0.07 });
      }
      if (left <= 0) {
        ended = live;
        const place2 = ["1st", "2nd", "3rd", "4th", "5th", "6th"][rank - 1];
        if (rank === 1) h.win(3, "You own the city!");
        else h.over(`You came ${place2}`);
      }
    },
    draw(dt) {
      const me = holes[0];
      holes.forEach((o, i) => {
        const r = o.dead > 0 ? 0 : o.show;
        uH.value[i].set(o.x, o.z, r);
        if (o.me) uMe.value.copy(uH.value[i]);
        o.g.visible = r > 0;
        o.g.position.set(o.x, 0, o.z);
        o.g.scale.set(r, 1, r);
        if (o.tag) {
          o.tag.visible = r > 0;
          o.tag.position.set(o.x, 1.5, o.z - r - 1);
          o.tag.scale.set(5.4 * zoom, 1.35 * zoom, 1);
        }
      });
      const k = dt || 0.016;
      zoom += (0.62 + me.r * 0.3 - zoom) * ease(2, k);
      cx += (me.x - cx) * ease(7, k);
      cz += (me.z - cz) * ease(7, k);
      const z2 = zoom * (st.cam.aspect < 1 ? 1.1 : 1);
      st.cam.position.set(cx, 25 * z2, cz + 19 * z2);
      st.cam.lookAt(cx, 0, cz - 0.6 * z2);
      const sc = st.sun.shadow.camera;
      const a = 20 * zoom + 14;
      if (Math.abs(sc.right - a) > 3) {
        sc.left = sc.bottom = -a;
        sc.right = sc.top = a;
        sc.updateProjectionMatrix();
      }
      st.follow(cx, 0, cz - 4);
      cull();
      st.render(dt);
    },
    poster() {
      const me = holes[0];
      const o = items.filter((i) => i.d === 17 || i.d === 18).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
      me.x = o.x - 5.5;
      me.z = o.z + 11;
      me.r = me.show = 5;
      for (const it of items) {
        if (it.gone) continue;
        const d = Math.hypot(it.x - me.x, it.z - me.z);
        if (d < 6.3) it.gone = true;
      }
      const add = (d: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
        const m = mesh(defs[d].g);
        m.position.set(me.x + x, y, me.z + z);
        m.rotation.set(rx, ry, rz);
        st.scene.add(m);
      };
      add(11, -2, 0.2, -1.5, 0.7, 0.5, 0.5);
      add(10, 2.4, 0.6, 0.6, -0.5, 2.2, -0.55);
      add(8, 0.2, -0.4, 2.6, 0.5, 0, 0.5);
      add(1, -3, 0.9, 2.2, 0.8, 0, 0.9);
      add(3, 3.5, 1.3, -2.6, -0.8, 0, -0.7);
      add(0, 0.8, 1.9, 3.4, 1, 0, 0.6);
      add(16, 0.4, -1.2, -4.2, 0.55, 0.3, 0.12);
      holes.slice(1).forEach((p) => (p.dead = 9));
      cx = me.x;
      cz = me.z;
      zoom = 1.0;
      this.draw(0);
      st.cam.position.set(me.x + 1.5, 13.5, me.z + 14.5);
      st.cam.lookAt(me.x, 0.4, me.z - 1.6);
      cull();
      st.r.render(st.scene, st.cam);
    },
    resize: (w, hh, d) => st.resize(w, hh, d),
    destroy: () => st.destroy(),
  };
}
