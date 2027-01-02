import { Kid, Stage, THREE, bake, ball, bendable, box, cyl, lite, mat, mesh, pineGeo, rock, rod, soft, tex } from "../kit/three";
import { Glow } from "../kit/look";
import { Overlay } from "../kit/hud";
import { disc, label, rr } from "../kit/two";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 58, root: 33, mood: "minor", chords: [0, 0, 3, 5], lead: [0, -1, -1, -1, -1, -1, -1, -1, 2, -1, -1, -1, -1, -1, -1, -1], beat: "none" };
export const LEVELS = 9;

const COATS: Record<string, [string, string]> = { rust: ["#e0562f", "#ffd98a"], moss: ["#4f9a4a", "#ffe9b0"], plum: ["#a04fc0", "#ffc9f0"], gold: ["#ffc21a", "#23212e"] };
const PALS = [
  { skin: "#e8b48f", hair: "#5a3524", top: "#4a9ad0", trim: "#ffffff", legs: "#3a4a6b", shoes: "#c94b4b" },
  { skin: "#8a5a3c", hair: "#23181a", top: "#ffd23f", trim: "#e0562f", legs: "#4a3b6b", shoes: "#ffffff" },
  { skin: "#f2c9a8", hair: "#d98a3a", top: "#ff7ab0", trim: "#ffffff", legs: "#5a4a8a", shoes: "#ffd23f" },
  { skin: "#c98a5f", hair: "#2a1c1a", top: "#4fc08a", trim: "#fff1d6", legs: "#6b4a3a", shoes: "#3a4a6b" },
  { skin: "#f0c9a0", hair: "#b8432f", top: "#8a6bff", trim: "#ffd23f", legs: "#33405a", shoes: "#ff7a5a" },
];
const EDGE = 37, REACH = 10, HALF = 0.47;

interface Tree { x: number; z: number; r: number }
interface Pal { kid: Kid; x: number; z: number; hx: number; hz: number; yaw: number; st: "lost" | "follow" | "home"; seat: number; run: number; lamp: THREE.Group }
interface Log { x: number; z: number; m: THREE.Mesh; t: number }
interface Lure { x: number; z: number; g: THREE.Group; on: boolean; gone: number }
type Mood = "tree" | "hunt" | "flee" | "grab";
class Long {
  root = new THREE.Group();
  body = new THREE.Group();
  head = new THREE.Group();
  legs: THREE.Group[] = [];
  shins: THREE.Group[] = [];
  arms: THREE.Group[] = [];
  fore: THREE.Group[] = [];
  eyes = new THREE.MeshBasicMaterial({ color: "#ffb03a" });
  x = 0;
  z = 0;
  yaw = 0;
  mood: Mood = "tree";
  wait = 8;
  lit = 0;
  seen = 0;
  step = 0;
  v = 0;
  creak = 0;
  constructor() {
    const B = "#6a5450", D = "#46383c", twig = (a: [number, number, number], b: [number, number, number], r: number) => rod(a, b, r, B, 6);
    this.body.position.y = 2.7;
    this.body.add(mesh(bake([cyl(0.2, 0.13, 1.35, 9, B, [0, 0.6, 0]), ball(0.24, B, [0, 1.25, 0], [1.25, 0.7, 0.9], 10), ball(0.17, D, [0, 0, 0], undefined, 10), ...[0, 1, 2, 3].map((i) => rod([-0.2, 0.4 + i * 0.2, 0.1], [0.2, 0.46 + i * 0.2, 0.14], 0.025, D, 5)), twig([0.1, 1.2, -0.1], [0.42, 1.75, -0.3], 0.035), twig([-0.12, 1.2, -0.1], [-0.36, 1.85, -0.32], 0.03), twig([0, 1.35, 0], [0, 1.72, 0.12], 0.07)])));
    const face = [ball(0.27, "#d8c7a4", [0, 0, 0.02], [0.82, 1.25, 0.62], 16), ball(0.26, D, [0, 0.03, -0.09], [0.9, 1.25, 0.7], 12), ...[-1, 1].flatMap((s) => [ball(0.082, "#1c1216", [s * 0.095, 0.06, 0.15], [1, 1.45, 0.5], 12), rod([s * 0.12, 0.27, 0], [s * 0.42, 0.72, -0.06], 0.036, B, 6), rod([s * 0.3, 0.54, -0.03], [s * 0.62, 0.66, 0.02], 0.024, B, 5), rod([s * 0.42, 0.72, -0.06], [s * 0.36, 1.06, -0.1], 0.024, B, 5), rod([s * 0.42, 0.72, -0.06], [s * 0.66, 0.98, -0.14], 0.02, B, 5), rod([s * 0.2, 0.4, 0], [s * 0.12, 0.78, 0.06], 0.02, B, 5)]), soft(0.2, 0.05, 0.05, 0.02, "#1c1216", [0, -0.17, 0.145]), ...[-2, -1, 0, 1, 2].map((i) => box(0.012, 0.05, 0.02, "#d8c7a4", [i * 0.034, -0.17, 0.172])), rod([0.02, 0.2, 0.17], [-0.03, 0.31, 0.12], 0.008, "#8a7558", 4)];
    this.head.add(mesh(bake(face)));
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), this.eyes);
      e.position.set(s * 0.095, 0.06, 0.185);
      this.head.add(e);
    }
    this.head.position.set(0, 1.98, 0.18);
    this.head.scale.setScalar(1.45);
    this.body.add(this.head);
    const grp = (p: THREE.Object3D, x: number, y: number, g: THREE.BufferGeometry[]) => {
      const q = new THREE.Group();
      q.position.set(x, y, 0);
      q.add(mesh(bake(g)));
      p.add(q);
      return q;
    };
    for (const s of [-1, 1]) {
      const a = grp(this.body, s * 0.27, 1.22, [cyl(0.075, 0.05, 1.15, 7, B, [0, -0.57, 0]), rod([0, -0.4, 0], [s * 0.22, -0.72, -0.06], 0.02, B, 5)]), f = grp(a, 0, -1.13, [cyl(0.055, 0.035, 1.1, 7, B, [0, -0.55, 0]), ...[-1, 0, 1, 2].map((k) => rod([0, -1.06, 0], [(k - 0.5) * 0.11, -1.5, 0.08], 0.017, D, 5)), rod([0, -0.5, 0], [-s * 0.2, -0.78, 0.05], 0.018, B, 5)]);
      this.arms.push(a);
      this.fore.push(f);
      const l = grp(this.root, s * 0.15, 2.7, [cyl(0.11, 0.075, 1.4, 8, B, [0, -0.68, 0]), ball(0.09, D, [0, -1.37, 0], undefined, 8)]), k = grp(l, 0, -1.37, [cyl(0.075, 0.09, 1.3, 8, B, [0, -0.65, 0]), ...[0, 1, 2, 3].map((i) => rod([0, -1.2, 0], [Math.cos(i * 1.57 + 0.6) * 0.3, -1.33, Math.sin(i * 1.57 + 0.6) * 0.3], 0.04, D, 5))]);
      this.legs.push(l);
      this.shins.push(k);
    }
    this.root.add(this.body);
  }
  pose(t: number, dt: number) {
    const e = ease(7, dt), tree = this.mood === "tree", grab = this.mood === "grab", w = clamp(this.v / 3, 0, 1);
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.rotation.z += ((tree ? s * 2.35 : grab ? s * 0.55 : s * (0.28 + 0.1 * Math.sin(t + i))) - a.rotation.z) * e;
      a.rotation.x += ((tree ? 0.1 : grab ? -1.7 : -0.55 * w - 0.1 + Math.sin(this.step + i * Math.PI) * 0.5 * w) - a.rotation.x) * e;
      this.fore[i].rotation.x += ((tree ? 0 : grab ? -0.5 : -0.75) - this.fore[i].rotation.x) * e;
      this.fore[i].rotation.z += ((tree ? -s * 0.55 : 0) - this.fore[i].rotation.z) * e;
      const p = this.step + (i ? 0 : Math.PI), q = Math.sin(p) * w;
      this.legs[i].rotation.x += (-q * 0.62 - this.legs[i].rotation.x) * ease(16, dt);
      this.shins[i].rotation.x += (Math.max(0, Math.cos(p)) * w * 1.05 - this.shins[i].rotation.x) * ease(16, dt);
    });
    this.body.rotation.x += ((tree ? 0 : grab ? 0.75 : 0.12 + 0.3 * w) - this.body.rotation.x) * e;
    this.body.rotation.z = tree ? Math.sin(t * 0.7) * 0.015 : Math.sin(this.step) * 0.07 * w;
    this.body.position.y = 2.7 + Math.abs(Math.sin(this.step)) * 0.08 * w;
    this.head.rotation.x += ((tree ? 0.15 : grab ? -0.35 : -0.05) - this.head.rotation.x) * e;
    this.head.rotation.z = tree ? 0 : Math.sin(t * 1.7 + this.x) * 0.16;
  }
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#060a18", "#0b1226"], fog: [13, 36], fov: 48, sun: { dir: [-7, 15, -6], area: 17, power: 1.15, color: "#8fb0ff" }, ambient: { sky: "#6f8be0", ground: "#1d2438", power: 1.05 } });
  const bloom = new Glow(st, 0.55, 0.6, 0.8);
  const ui = new Overlay(h), S = st.scene, cam = st.cam, live = () => h.phase === "play";
  /* trees between you and the camera thin out around you */
  const hole = { value: new THREE.Vector4(0, 0, 1, 0) };
  const see = (o: THREE.MeshStandardMaterialParameters) => bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, ...o }), (s) => {
    s.uniforms.uHole = hole;
    s.fragmentShader = "uniform vec4 uHole;\n" + s.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (vViewPosition.z < uHole.w) {
        float q = distance(gl_FragCoord.xy, uHole.xy) / uHole.z;
        if (q < 1. && fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00583)))) > q * q * q) discard;
      }`);
  });
  const barkM = see({}), pineM = see({});
  // Without its own key the renderer would hand these the plain shader.
  for (const m of [barkM, pineM]) m.customProgramCacheKey = () => "see-through";
  const fireL = new THREE.PointLight("#ff9a3f", 60, 22, 1.5), torch = new THREE.SpotLight("#fff0c8", 60, REACH + 6, HALF, 0.45, 1);
  fireL.position.set(0, 1.5, 0);
  torch.castShadow = true;
  torch.shadow.mapSize.set(1024, 1024);
  torch.shadow.camera.near = 0.4;
  torch.shadow.bias = -0.001;
  torch.shadow.normalBias = 0.04;
  const halfL = new THREE.PointLight("#ffdca8", 5, 5.5, 1.3);
  const wedge = new THREE.Mesh(new THREE.CircleGeometry(REACH, 26, Math.PI / 2 - HALF, HALF * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } },
    vertexShader: "varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float k; varying vec2 p; void main(){ float d = length(p) / ${REACH.toFixed(1)}, a = abs(atan(p.x, -p.y)) / ${HALF.toFixed(3)}; gl_FragColor = vec4(1., .87, .6, k * .2 * (1. - d * d) * smoothstep(1., .72, a) * smoothstep(.04, .14, d)); }`,
  }));
  wedge.position.y = 0.06;
  S.add(fireL, torch, torch.target, halfL, wedge);
  const halo = tex(64, 64, (g) => {
    const q = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    q.addColorStop(0, "rgba(255,255,255,.95)");
    q.addColorStop(0.25, "rgba(255,255,255,.3)");
    q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
  });
  const glow = (c: string, s: number, o = 0.6) => {
    const q = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }));
    q.scale.setScalar(s);
    return q;
  };

  /* ground */
  {
    const R = seeded(11), t = tex(1024, 1024, (g) => {
      g.fillStyle = "#3f5a45";
      g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 900; i++) {
        const x = R() * 1024, y = R() * 1024, r = 8 + R() * 38;
        g.fillStyle = ["rgba(28,48,40,.22)", "rgba(90,120,74,.16)", "rgba(70,60,44,.17)", "rgba(40,66,54,.2)"][i % 4];
        g.beginPath();
        g.ellipse(x, y, r, r * (0.4 + R() * 0.5), R() * 3, 0, TAU);
        g.fill();
      }
      g.lineCap = "round";
      for (let k = 0; k < 5; k++) {
        const a = k * 1.257 + 0.4;
        g.beginPath();
        g.moveTo(512, 512);
        g.bezierCurveTo(512 + Math.cos(a + 0.3) * 150, 512 + Math.sin(a + 0.3) * 150, 512 + Math.cos(a - 0.3) * 300, 512 + Math.sin(a - 0.3) * 300, 512 + Math.cos(a) * 430, 512 + Math.sin(a) * 430);
        g.strokeStyle = "rgba(122,98,72,.35)";
        g.lineWidth = 27;
        g.stroke();
        g.strokeStyle = "rgba(146,120,88,.4)";
        g.lineWidth = 14;
        g.stroke();
      }
      const q = g.createRadialGradient(512, 512, 10, 512, 512, 92);
      q.addColorStop(0, "#a07a55");
      q.addColorStop(0.6, "rgba(142,112,80,.85)");
      q.addColorStop(1, "rgba(142,112,80,0)");
      g.fillStyle = q;
      g.fillRect(400, 400, 224, 224);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = i % 3 ? "rgba(190,220,150,.12)" : "rgba(10,20,20,.2)";
        g.fillRect(R() * 1024, R() * 1024, 2, 3 + R() * 4);
      }
    }), m = new THREE.Mesh(new THREE.PlaneGeometry(92, 92).rotateX(-Math.PI / 2), bendable(new THREE.MeshStandardMaterial({ map: t, roughness: 1 })));
    m.receiveShadow = true;
    S.add(m);
  }
  /* camp */
  const camp = new THREE.Group(), flames: THREE.Mesh[] = [], fireGlow = glow("#ff8a2a", 5, 0.5), ringM = new THREE.MeshBasicMaterial({ color: "#ffb45e", transparent: true, opacity: 0.22, depthWrite: false }), ring = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 72).rotateX(-Math.PI / 2), ringM);
  {
    const p: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 11; i++) p.push(rock(0.24, i % 2 ? "#7d8496" : "#666d80", [Math.cos((i * TAU) / 11) * 0.88, 0.1, Math.sin((i * TAU) / 11) * 0.88], [i, i * 2, 0]));
    for (let i = 0; i < 5; i++) p.push(rod([Math.cos(i * 1.257) * 0.62, 0.08, Math.sin(i * 1.257) * 0.62], [Math.cos(i * 1.257) * -0.06, 0.62, Math.sin(i * 1.257) * -0.06], 0.085, "#6b4530", 8));
    for (let i = 0; i < 6; i++) {
      const a = i * (TAU / 6) + 0.52;
      p.push(cyl(0.21, 0.21, 1.15, 12, "#7a5238", [Math.cos(a) * 2.35, 0.21, Math.sin(a) * 2.35], [Math.PI / 2, 0, a + Math.PI]));
    }
    camp.add(mesh(bake(p), mat.solid, true, true));
    for (const [x, z, ry, c, c2] of [[-4.4, -3.3, 0.75, "#d9683f", "#ffd98a"], [4.5, -3.1, -0.8, "#3f86a8", "#fff1d6"]] as [number, number, number, string, string][]) {
      const g = new THREE.Group(), tri = new THREE.Shape([new THREE.Vector2(-1.25, 0), new THREE.Vector2(1.25, 0), new THREE.Vector2(0, 1.75)]), body = new THREE.ExtrudeGeometry(tri, { depth: 2.4, bevelEnabled: false }).translate(0, 0, -1.2), col = (q: THREE.BufferGeometry, k: string) => {
        const n = q.index ? q.toNonIndexed() : q, a = new Float32Array(n.attributes.position.count * 3), v = new THREE.Color(k);
        for (let i = 0; i < a.length; i += 3) a.set([v.r, v.g, v.b], i);
        n.setAttribute("color", new THREE.BufferAttribute(a, 3));
        n.deleteAttribute("uv");
        return n;
      }, door = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.62, 0), new THREE.Vector2(0.62, 0), new THREE.Vector2(0, 1.42)])).translate(0, 0, 1.215);
      g.add(mesh(bake([col(body, c), col(door, "#2a1c2c"), rod([0, 1.75, -1.3], [0, 1.75, 1.35], 0.045, "#7a5238"), ...[-1, 1].flatMap((s) => [box(0.09, 2.08, 2.44, c2, [s * 0.64, 0.86, 0], [0, 0, s * 0.62]), rod([s * 1.25, 0.02, 1.2], [s * 1.75, 0.02, 1.7], 0.012, "#ffffff", 4)])]), mat.solid, true, true));
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      camp.add(g);
    }
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.36 - i * 0.06, 1.25 - i * 0.18, 7).translate(0, 0.6 - i * 0.09, 0), new THREE.MeshBasicMaterial({ color: ["#ff6a1f", "#ff9a2e", "#ffc84a", "#fff0b0"][i], transparent: true, opacity: 0.88 }));
      f.position.y = 0.16;
      flames.push(f);
      camp.add(f);
    }
    fireGlow.position.y = 1;
    ring.position.y = 0.04;
    camp.add(fireGlow, ring);
    S.add(camp);
  }
  /* forest */
  const N = 330, trees: Tree[] = [], m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3();
  const bare = (k: number) => {
    const R = seeded(k * 9 + 3), p = [cyl(0.13, 0.27, 3.2, 8, "#5a4a4a", [0, 1.6, 0]), cyl(0.05, 0.13, 2.1, 7, "#5a4a4a", [0.1, 4.15, 0], [0, 0, -0.1])];
    for (let i = 0; i < 8; i++) {
      const y = 1.9 + i * 0.4, a = i * 2.4 + R(), l = 1.5 - i * 0.12, e: [number, number, number] = [Math.cos(a) * l, y + 0.55 + R() * 0.4, Math.sin(a) * l];
      p.push(rod([0, y, 0], e, 0.055 - i * 0.003, "#5a4a4a", 5), rod(e, [e[0] * 1.35 + R() * 0.3, e[1] + 0.6, e[2] * 1.35], 0.026, "#6a5858", 4), rod([e[0] * 0.6, y + 0.33, e[2] * 0.6], [e[0] * 0.8 + 0.3, y + 0.95, e[2] * 0.7 - 0.3], 0.024, "#6a5858", 4));
    }
    for (let i = 0; i < 4; i++) p.push(rod([0, 0.24, 0], [Math.cos(i * 1.57 + k) * 0.55, 0.02, Math.sin(i * 1.57 + k) * 0.55], 0.08, "#4d3f40", 5));
    return bake(p);
  };
  const kinds = [bare(1), bare(2), bake([pineGeo(false, 1.12)]), bake([pineGeo(false, 1.4)])].map((g, i) => {
    const m = new THREE.InstancedMesh(g, i < 2 ? barkM : pineM, N);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    S.add(m);
    return m;
  });
  (pineM as THREE.MeshStandardMaterial).color.set("#7fa8a0");
  const tuft = new THREE.InstancedMesh(lite(() => bake([0, 1, 2, 3, 4].map((i) => cyl(0.002, 0.045, 0.5, 3, i % 2 ? "#4f7a52" : "#68935c", [Math.cos(i * 1.3) * 0.12, 0.2, Math.sin(i * 1.3) * 0.12], [Math.sin(i * 1.3) * 0.4, 0, -Math.cos(i * 1.3) * 0.4])))), mat.flat, 620), shroom = new THREE.InstancedMesh(bake([0, 1, 2].flatMap((i) => [cyl(0.03, 0.04, 0.2 + i * 0.06, 6, "#d6fff0", [i * 0.17 - 0.17, 0.1, (i % 2) * 0.12]), ball(0.1, ["#5ff0d0", "#7fd8ff", "#5ff0d0"][i], [i * 0.17 - 0.17, 0.22 + i * 0.06, (i % 2) * 0.12], [1, 0.6, 1], 8)])), mat.glow, 46), stone = new THREE.InstancedMesh(bake([rock(0.5, "#6d7488", [0, 0.2, 0], [1, 2, 0]), rock(0.32, "#5b6275", [0.5, 0.12, 0.2], [2, 1, 0])]), mat.flat, 60);
  for (const q of [tuft, shroom, stone]) {
    q.frustumCulled = false;
    q.receiveShadow = true;
    S.add(q);
  }
  stone.castShadow = true;

  /* you */
  let me = new Kid({ skin: "#f0c0a0", hair: "#5a3524", top: "#e0562f", trim: "#ffd98a", legs: "#3a4a6b", shoes: "#8a5a3c", pack: "#7a5238" }), worn = "";
  const lampMesh = mesh(bake([cyl(0.045, 0.055, 0.34, 10, "#ffd23f", [0, 0, 0], [Math.PI / 2, 0, 0]), cyl(0.1, 0.055, 0.12, 12, "#ffd23f", [0, 0, -0.22], [-Math.PI / 2, 0, 0]), cyl(0.09, 0.09, 0.02, 12, "#ffffff", [0, 0, -0.29], [Math.PI / 2, 0, 0])]), mat.glow, false), stack: THREE.Mesh[] = [];
  const logGeo = bake([cyl(0.13, 0.13, 0.85, 10, "#8a5a3a", [0, 0, 0], [0, 0, Math.PI / 2]), ...[-1, 1].map((s) => cyl(0.105, 0.105, 0.02, 10, "#e8c08a", [s * 0.425, 0, 0], [0, 0, Math.PI / 2]))]);
  function dress() {
    if (worn === h.skin && me.root.parent) return;
    worn = h.skin;
    S.remove(me.root);
    const [a, b] = COATS[h.skin] ?? COATS.rust;
    me = new Kid({ skin: "#f0c0a0", hair: "#5a3524", top: a, trim: b, legs: "#3a4a6b", shoes: "#8a5a3c", pack: "#7a5238" });
    me.root.scale.setScalar(0.86);
    lampMesh.position.set(0, -0.34, -0.12);
    lampMesh.rotation.x = -Math.PI / 2 + 0.2;
    me.fore[1].add(lampMesh);
    stack.length = 0;
    for (let i = 0; i < 6; i++) {
      const l = mesh(logGeo, mat.solid);
      l.position.set(0, 0.5 + Math.floor(i / 2) * 0.24, 0.56 + (i % 2) * 0.24);
      me.body.add(l);
      stack.push(l);
    }
    S.add(me.root);
  }

  let pals: Pal[] = [], logs: Log[] = [], lures: Lure[] = [], beasts: Long[] = [], built = "";
  let x = 0, z = 0, vx = 0, vz = 0, aim = 0, step = 0, t = 0, fire = 1, bat = 1, wood = 0, home = 0, low = 1, out = 0, big = "", bigC = "#fff", bigT = 0, over = false, won = 0, grab: Long | null = null, grabT = 0, puff = 0, cx = 0, cz = 0, ping = 0, close = 0, hits = 0, spark = 0, tip = 0, stickL: { id: number; x: number; y: number } | null = null, stickR: { id: number; x: number; y: number } | null = null, ix = 0, iz = 0, fed = 0, burnt = 0;
  const need = () => Math.min(5, 3 + Math.floor(h.level / 4)), safe = () => (fire <= 0 ? 0 : 3 + fire * 4.6);
  function free(R: () => number, r0: number, r1: number, gap: number, avoid: { x: number; z: number }[] = [], ag = 0): [number, number] {
    for (let k = 0; k < 300; k++) {
      const a = R() * TAU, r = Math.sqrt(R()) * (r1 - r0) + r0, px = Math.cos(a) * r, pz = Math.sin(a) * r;
      if (trees.every((q) => Math.hypot(q.x - px, q.z - pz) > gap + q.r) && avoid.every((q) => Math.hypot(q.x - px, q.z - pz) > ag)) return [px, pz];
    }
    return [r0, 0];
  }
  function clear() {
    pals.forEach((p) => S.remove(p.kid.root, p.lamp));
    logs.forEach((l) => S.remove(l.m));
    lures.forEach((l) => S.remove(l.g));
    beasts.forEach((b) => S.remove(b.root));
    pals = [];
    logs = [];
    lures = [];
    beasts = [];
  }
  const lantern = (c: string) => {
    const g = new THREE.Group();
    g.add(mesh(bake([cyl(0.1, 0.12, 0.05, 10, "#5a4a3a", [0, 0.03, 0]), cyl(0.09, 0.09, 0.2, 10, c, [0, 0.15, 0]), cyl(0.05, 0.12, 0.08, 10, "#5a4a3a", [0, 0.29, 0])]), mat.glow, false), glow(c, 2.6, 0.55));
    g.children[1].position.y = 0.3;
    return g;
  };
  function plant() {
    trees.length = 0;
    const R = seeded(h.level * 31 + 7), n = [0, 0, 0, 0];
    kinds.forEach((k) => (k.count = 0));
    for (let i = 0; i < N * 3 && trees.length < N; i++) {
      const rim = trees.length < 95, a = rim ? (trees.length / 95) * TAU + R() * 0.05 : R() * TAU, r = rim ? EDGE + 1 + R() * 3.5 : 9 + Math.sqrt(R()) * (EDGE - 10), px = Math.cos(a) * r, pz = Math.sin(a) * r;
      if (!rim && (trees.some((q) => Math.hypot(q.x - px, q.z - pz) < 2.35) || (posed && pz > 0 && Math.abs(px - 1.6) < 8))) continue;
      const k = R() < 0.7 ? (R() < 0.5 ? 0 : 1) : R() < 0.5 ? 2 : 3, s = 0.85 + R() * 0.4;
      trees.push({ x: px, z: pz, r: k < 2 ? 0.34 : 0.4 });
      qt.setFromAxisAngle(up, R() * TAU);
      kinds[k].setMatrixAt(n[k]++, m4.compose(v3.set(px, 0, pz), qt, new THREE.Vector3(s, s * (0.92 + R() * 0.25), s)));
    }
    kinds.forEach((k, i) => {
      k.count = n[i];
      k.instanceMatrix.needsUpdate = true;
    });
    for (const [q, r0, s0] of [[tuft, 4, 0.8], [shroom, 9, 0.8], [stone, 8, 0.5]] as [THREE.InstancedMesh, number, number][]) {
      for (let i = 0; i < q.count; i++) {
        const [px, pz] = free(R, r0, EDGE, 0.15), s = s0 + R() * 0.7;
        q.setMatrixAt(i, m4.compose(v3.set(px, 0, pz), qt.setFromAxisAngle(up, R() * TAU), new THREE.Vector3(s, s, s)));
      }
      q.instanceMatrix.needsUpdate = true;
    }
    built = `${h.level}`;
  }
  function people() {
    clear();
    const R = seeded(h.level * 53 + 1), L = h.level, n = need(), spots: { x: number; z: number }[] = [];
    for (let i = 0; i < n; i++) {
      const [px, pz] = free(R, 15 + Math.min(8, L), EDGE - 3, 0.9, spots, 13), kid = new Kid(PALS[i % PALS.length]), lamp = lantern("#ffc45e");
      kid.root.scale.setScalar(0.68);
      lamp.position.set(px + 0.65, 0, pz + 0.3);
      spots.push({ x: px, z: pz });
      S.add(kid.root, lamp);
      pals.push({ kid, x: px, z: pz, hx: px, hz: pz, yaw: 0, st: "lost", seat: i * (TAU / 6) + 0.52, run: 0, lamp });
    }
    for (let i = 0; i < (L < 3 ? 0 : L < 6 ? 1 : 2); i++) {
      const [px, pz] = free(R, 14, EDGE - 3, 0.9, spots, 8), g = lantern("#6ff0c0");
      g.position.set(px, 0, pz);
      spots.push({ x: px, z: pz });
      S.add(g);
      lures.push({ x: px, z: pz, g, on: true, gone: 0 });
    }
    for (let i = 0; i < 20; i++) {
      const [px, pz] = free(R, i < 5 ? 7 : 10, i < 5 ? 12 : EDGE - 3, 0.5), m = mesh(logGeo, mat.solid);
      m.position.set(px, 0.13, pz);
      m.rotation.y = R() * 3;
      S.add(m);
      logs.push({ x: px, z: pz, m, t: 0 });
    }
    for (let i = 0; i < (L < 4 ? 1 : L < 9 ? 2 : 3); i++) {
      const b = new Long(), [px, pz] = free(R, 20, EDGE - 4, 0.8, beasts, 14);
      b.x = px;
      b.z = pz;
      // The third one turns up late, once you have found your feet.
      b.wait = (L === 1 ? 14 : 8) + (i < 2 ? i * 9 : 50);
      b.yaw = R() * 6;
      S.add(b.root);
      beasts.push(b);
    }
  }
  const shout = (s: string, c = "#ffffff", d = 1.5) => {
    big = s;
    bigC = c;
    bigT = d;
  };
  function bump(px: number, pz: number, r: number, big = false): [number, number] {
    for (const q of trees) {
      const dx = px - q.x, dz = pz - q.z, R = r + q.r * (big ? 0.6 : 1), d = Math.hypot(dx, dz);
      if (d < R && d > 1e-4) {
        px = q.x + (dx / d) * R;
        pz = q.z + (dz / d) * R;
      }
    }
    for (const [qx, qz, R] of [[0, 0, 1.15], [-4.4, -3.3, 1.5], [4.5, -3.1, 1.5]]) {
      const dx = px - qx, dz = pz - qz, d = Math.hypot(dx, dz);
      if (d < R + r && d > 1e-4) {
        px = qx + (dx / d) * (R + r);
        pz = qz + (dz / d) * (R + r);
      }
    }
    const d = Math.hypot(px, pz);
    return d > EDGE - 0.6 ? [(px / d) * (EDGE - 0.6), (pz / d) * (EDGE - 0.6)] : [px, pz];
  }
  const inBeam = (px: number, pz: number) => {
    if (bat <= 0) return false;
    const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
    // aim 0 looks away from the camera
    return d < REACH && (d < 0.8 || (-Math.sin(aim) * dx - Math.cos(aim) * dz) / d > Math.cos(HALF * 0.98));
  };
  function seize(b: Long) {
    if (grab || over || won) return;
    grab = b;
    grabT = 0.001;
    b.mood = "grab";
    vx = vz = 0;
    if (live()) {
      h.sound.noise(0.9, { f: 500, to: 3000, type: "bandpass", q: 0.8, vol: 0.36 });
      h.sound.tone(110, 0.9, { type: "sawtooth", vol: 0.16, to: 420 });
      h.sound.boom();
    }
  }
  let bx = 0, bz = 0, bt = 0, posed = false;
  function robot(dt: number) {
    const lost = pals.filter((p) => p.st === "lost"), tail = pals.filter((p) => p.st === "follow"), dHome = Math.hypot(x, z), near = beasts.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b)), nd = Math.hypot(near.x - x, near.z - z), hunted = near.mood === "hunt" && nd < 11;
    let gx = 0, gz = 0;
    const back = dHome / 3.6 + 6, burn = burnTime();
    const l = logs.filter((q) => q.t <= 0).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (tail.length || (wood > 0 && fire * burn < back + 14) || bat < 0.15 || (wood >= 5 && fire < 0.6)) [gx, gz] = [0, 0];
    else if ((fire < 0.62 && wood < 4) || (wood < 5 && l && Math.hypot(l.x - x, l.z - z) < 4)) [gx, gz] = l ? [l.x, l.z] : [0, 0];
    else if (lost.length) {
      const p = lost.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
      [gx, gz] = [p.x, p.z];
    }
    let dx = gx - x, dz = gz - z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d;
    dz /= d;
    // Lean around trunks.
    for (const q of trees) {
      const ax = q.x - x, az = q.z - z, f = ax * dx + az * dz, s = ax * dz - az * dx;
      if (f > 0 && f < 1.7 && Math.abs(s) < 0.8) {
        const k = (s > 0 ? -1 : 1) * 0.95;
        dx += dz * k * 1;
        dz -= dx * k * 1;
        break;
      }
    }
    if (hunted && nd < 3.4 && bat <= 0.1) {
      dx = (x - near.x) / nd;
      dz = (z - near.z) / nd;
    }
    bt -= dt;
    if (bt <= 0) {
      bt = 0.8;
      if (Math.hypot(x - bx, z - bz) < 0.35 && d > 2.5) puff = 0.6;
      bx = x;
      bz = z;
    }
    if (puff > 0) {
      puff -= dt;
      [dx, dz] = [-dz, dx];
    }
    const L = Math.hypot(dx, dz) || 1;
    ix = d < 0.5 || (gx === 0 && gz === 0 && d < 1.9) ? 0 : dx / L;
    iz = d < 0.5 || (gx === 0 && gz === 0 && d < 1.9) ? 0 : dz / L;
    const want = hunted ? Math.atan2(-(near.x - x), -(near.z - z)) : Math.atan2(-ix, -iz);
    if (ix || iz || hunted) aim += Math.atan2(Math.sin(want - aim), Math.cos(want - aim)) * ease(8, dt);
  }
  const burnTime = () => 84 - Math.min(h.level, 7) * 3.6 - Math.max(0, h.level - 7) * 1.5;
  function read(dt: number) {
    const i = h.input;
    ix = i.axis;
    iz = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0);
    let want: number | null = null;
    if (i.touch) {
      const F = i.fingers;
      if (stickL && !F.has(stickL.id)) stickL = null;
      if (stickR && !F.has(stickR.id)) stickR = null;
      F.forEach((f, id) => {
        if (stickL?.id === id || stickR?.id === id) return;
        if (f.x < ui.w * 0.55 && !stickL) stickL = { id, x: f.x, y: f.y };
        else if (!stickR) stickR = { id, x: f.x, y: f.y };
      });
      if (stickL) {
        const f = F.get(stickL.id)!, dx = f.x - stickL.x, dy = f.y - stickL.y, d = Math.hypot(dx, dy);
        if (d > 7) {
          ix = (dx / d) * Math.min(1, d / 42);
          iz = (dy / d) * Math.min(1, d / 42);
        }
        if (d > 62) {
          stickL.x += (dx / d) * (d - 62);
          stickL.y += (dy / d) * (d - 62);
        }
      }
      if (stickR) {
        const f = F.get(stickR.id)!, dx = f.x - stickR.x, dy = f.y - stickR.y;
        if (Math.hypot(dx, dy) > 12) want = Math.atan2(-dx, -dy);
      }
    } else if (i.x || i.y) {
      // The torch follows the mouse.
      v3.set(x, 0.6, z).project(cam);
      const mx = i.x - ((v3.x + 1) / 2) * h.w, my = i.y - ((1 - v3.y) / 2) * h.h;
      if (Math.hypot(mx, my) > 14) want = Math.atan2(-mx, -my * 1.25);
    }
    const l = Math.hypot(ix, iz);
    if (l > 1) {
      ix /= l;
      iz /= l;
    }
    if (want === null && l > 0.2) want = Math.atan2(-ix, -iz);
    if (want !== null) aim += Math.atan2(Math.sin(want - aim), Math.cos(want - aim)) * ease(i.touch ? 11 : 16, dt);
  }

  return {
    reset() {
      if (built !== `${h.level}`) plant();
      people();
      dress();
      x = 0.6;
      z = 2.6;
      vx = vz = step = t = wood = home = out = bigT = grabT = won = puff = ping = close = hits = tip = ix = iz = fed = burnt = 0;
      aim = 0;
      fire = low = 0.8;
      bat = 1;
      over = false;
      grab = null;
      stickL = stickR = null;
      cx = x;
      cz = z;
      if (live()) shout(h.level === 1 ? "Bring them back to the fire" : `Night ${h.level}`, "#ffd98a", 2.4);
    },
    revive() {
      over = false;
      grab = null;
      grabT = 0;
      x = 0.6;
      z = 2.6;
      cx = x;
      cz = z;
      fire = Math.max(fire, 0.6);
      bat = 1;
      out = 0;
      beasts.forEach((b) => {
        const a = Math.random() * TAU;
        b.x = Math.cos(a) * 28;
        b.z = Math.sin(a) * 28;
        b.mood = "tree";
        b.wait = rand(6, 12);
      });
      pals.forEach((p) => {
        if (p.st === "follow") [p.x, p.z] = [rand(-1, 1), 3.4];
      });
      shout("The fire saved you", "#8dffb0", 1.5);
    },
    update(dt) {
      t += dt;
      bigT = Math.max(0, bigT - dt);
      if (won) {
        won += dt;
        return;
      }
      if (grab) {
        grabT += dt;
        if (grabT > 1.35 && !over) {
          over = true;
          h.over("The dark got you");
        }
        return;
      }
      if (over) return;
      const L = h.level;
      if (h.auto) robot(dt);
      else read(dt);
      /* walk */
      const tail = pals.filter((p) => p.st === "follow"), sp = 4.35 * (1 - wood * 0.022) * (tail.length ? 0.95 : 1);
      vx += (ix * sp - vx) * ease(12, dt);
      vz += (iz * sp - vz) * ease(12, dt);
      const ox = x, oz = z;
      [x, z] = bump(x + vx * dt, z + vz * dt, 0.36);
      const went = Math.hypot(x - ox, z - oz);
      const s0 = step;
      step += went * 2.5;
      if (Math.floor(step / Math.PI) !== Math.floor(s0 / Math.PI) && live()) h.sound.noise(0.06, { f: 900 + rand(0, 500), type: "bandpass", q: 1.2, vol: 0.05 });
      const R = Math.hypot(x, z), warm = fire > 0 && R < safe();
      /* fire */
      fire = Math.max(0, fire - dt / burnTime());
      low = Math.min(low, fire);
      if (R < 2.9 && wood > 0) {
        fed -= dt;
        if (fed <= 0) {
          fed = 0.16;
          wood--;
          burnt++;
          fire = Math.min(1, fire + 0.17);
          st.bits.burst(0, 1, 0, ["#ffc84a", "#ff7a2e", "#fff0b0"], 9, 3.4, 0.09, 0.8, -3);
          if (live()) h.sound.noise(0.3, { f: 700, to: 2200, type: "bandpass", q: 0.8, vol: 0.18 });
          if (out > 0) shout("Just in time", "#8dffb0", 1.2);
          out = 0;
        }
      }
      if (fire <= 0) {
        if (!out) shout("The fire is out! Get a log!", "#ff6b6b", 2.4);
        out += dt;
        if (out > 9) {
          const b = beasts.reduce((a, c) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(c.x - x, c.z - z) ? a : c));
          return seize(b);
        }
      } else if (fire < 0.25 && tip <= 0 && L < 5) {
        tip = 14;
        shout("The fire is dying", "#ffb0a0", 1.6);
      }
      tip = Math.max(0, tip - dt);
      spark -= dt;
      if (spark <= 0 && fire > 0) {
        spark = rand(0.12, 0.35);
        st.bits.burst(rand(-0.2, 0.2), 1, rand(-0.2, 0.2), ["#ffb84a", "#ff7a2e"], 1, 1.4, 0.05, 1.5, -2.2);
        if (live() && R < 12 && Math.random() < 0.3) h.sound.noise(0.03, { f: 3400, type: "highpass", vol: 0.06 });
      }
      bat = clamp(bat + (warm ? dt * 0.3 : -dt * 0.005), 0, 1);
      /* logs */
      for (const l of logs) {
        if (l.t > 0) {
          l.t -= dt;
          if (l.t <= 0) {
            [l.x, l.z] = free(Math.random, 9, EDGE - 3, 0.5, [{ x, z }], 9);
            l.m.position.set(l.x, 0.13, l.z);
            l.m.visible = true;
          }
        } else if (wood < 6 && Math.hypot(l.x - x, l.z - z) < 0.95) {
          wood++;
          l.t = 26;
          l.m.visible = false;
          h.coin(1);
          if (live()) h.sound.pop(wood);
        }
      }
      /* lost friends */
      let px = x, pz = z;
      for (const p of pals) {
        if (p.st === "lost") {
          if (Math.hypot(p.x - x, p.z - z) < 1.35) {
            p.st = "follow";
            p.lamp.visible = false;
            shout("Found you! Back to the fire", "#8dffb0", 1.6);
            if (live()) for (let k = 0; k < 3; k++) window.setTimeout(() => h.sound.pop(4 + k * 2), k * 90);
          }
        } else if (p.st === "follow") {
          const dx = px - p.x, dz = pz - p.z, d = Math.hypot(dx, dz) || 1;
          if (d > 1.05) {
            const v = Math.min(5.4, (d - 0.9) * 4);
            const a = p.x, b = p.z;
            [p.x, p.z] = bump(p.x + (dx / d) * v * dt, p.z + (dz / d) * v * dt, 0.28);
            p.run += Math.hypot(p.x - a, p.z - b) * 3;
          }
          p.yaw += Math.atan2(Math.sin(Math.atan2(-dx, -dz) - p.yaw), Math.cos(Math.atan2(-dx, -dz) - p.yaw)) * ease(9, dt);
          px = p.x;
          pz = p.z;
          if (Math.hypot(p.x, p.z) < 3.4 && fire > 0) {
            p.st = "home";
            home++;
            h.coin(5);
            shout(home === pals.length ? "Everyone is safe!" : `${pals.length - home} still out there`, home === pals.length ? "#8dffb0" : "#ffd98a", 1.7);
            st.bits.burst(p.x, 1, p.z, ["#ffd23f", "#8dffb0", "#ffffff"], 16, 3.5, 0.1, 0.9);
            if (live()) h.sound.coin(6);
          }
        } else {
          const gx = Math.cos(p.seat) * 2.35, gz = Math.sin(p.seat) * 2.35;
          p.x += (gx - p.x) * ease(4, dt);
          p.z += (gz - p.z) * ease(4, dt);
          p.yaw = Math.atan2(gx, gz);
        }
      }
      /* lights that are not friends */
      for (const l of lures) {
        if (l.on && Math.hypot(l.x - x, l.z - z) < 2.2) {
          l.on = false;
          l.gone = 0.001;
          shout("That was not a friend", "#ff8a8a", 1.8);
          st.bits.burst(l.x, 0.4, l.z, ["#6ff0c0", "#b8ffe4"], 14, 3, 0.09, 0.9, 1);
          const b = beasts.reduce((a, c) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(c.x - x, c.z - z) ? a : c)), a = Math.random() * TAU;
          if (Math.hypot(b.x - x, b.z - z) > 11) [b.x, b.z] = [x + Math.cos(a) * 10.5, z + Math.sin(a) * 10.5];
          b.mood = "hunt";
          b.wait = 16;
          if (live()) h.sound.tone(520, 0.8, { type: "sine", vol: 0.12, to: 130 });
        }
        if (l.gone) l.g.scale.setScalar(Math.max(0.001, 1 - (l.gone += dt) * 3));
      }
      /* the Long Ones */
      close = Math.max(0, close - dt * 1.5);
      for (const b of beasts) {
        const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, lit = b.mood !== "tree" && inBeam(b.x, b.z);
        b.lit = clamp(b.lit + (lit ? dt * 9 : -dt * 4), 0, 1);
        let v = 0, gx = x, gz = z;
        b.wait -= dt;
        if (b.mood === "tree") {
          if (b.wait <= 0) {
            b.mood = "hunt";
            b.wait = 24;
            // Come out of the trees somewhere sensible, never on top of you.
            if (d > 19 || d < 8) {
              const a = Math.atan2(dz, dx) + rand(-0.8, 0.8);
              [b.x, b.z] = bump(x - Math.cos(a) * 14, z - Math.sin(a) * 14, 0.4);
              if (Math.hypot(b.x - x, b.z - z) < 8) b.wait = 24;
            }
            if (live()) {
              h.sound.tone(74, 1.4, { type: "sawtooth", vol: 0.09, to: 52 });
              h.sound.noise(0.9, { f: 240, to: 90, q: 4, type: "bandpass", vol: 0.25 });
            }
            if (L === 1 && !hits) {
              hits = 1;
              shout("Keep your light on it!", "#ff8a8a", 2.2);
            }
          }
        } else if (b.mood === "hunt") {
          if (b.lit > 0.4) {
            b.seen += dt;
            bat = Math.max(0, bat - dt / 8.5);
            if (b.seen > 2.3) {
              b.mood = "flee";
              b.wait = rand(3, 4.5);
              b.seen = 0;
              if (live()) h.sound.tone(420, 0.7, { type: "sawtooth", vol: 0.08, to: 120 });
            }
          } else {
            b.seen = Math.max(0, b.seen - dt * 0.25);
            v = (3.15 + Math.min(L, 7) * 0.13) * (out ? 1.5 : 1);
          }
          if (warm && d > 4) {
            // Pace around the edge of the light.
            const a = Math.atan2(b.z, b.x) + 0.35, r = safe() + 2.4;
            gx = Math.cos(a) * r;
            gz = Math.sin(a) * r;
            v *= 0.55;
            b.wait -= dt * 2;
          }
          if (b.wait <= 0) {
            b.mood = "flee";
            b.wait = 3;
          }
          if (d < 1.15 && !warm) return seize(b);
          close = Math.max(close, clamp(1 - (d - 2) / 11, 0, 1));
        } else {
          v = 5.2;
          gx = b.x - dx;
          gz = b.z - dz;
          if (b.wait <= 0) {
            b.mood = "tree";
            b.wait = rand(7, 12) - Math.min(L, 7) * 0.45;
          }
        }
        b.v += (v - b.v) * ease(v > b.v ? 5 : 14, dt);
        const ax = gx - b.x, az = gz - b.z, al = Math.hypot(ax, az) || 1;
        if (b.v > 0.05) {
          [b.x, b.z] = bump(b.x + (ax / al) * b.v * dt, b.z + (az / al) * b.v * dt, 0.3, true);
          const r = Math.hypot(b.x, b.z), lim = safe() + 0.9;
          if (fire > 0 && r < lim) {
            b.x *= lim / r;
            b.z *= lim / r;
          }
          b.step += b.v * dt * 1.5;
        }
        if (b.mood !== "tree") {
          const a = b.mood === "flee" ? Math.atan2(ax, az) : Math.atan2(dx, dz);
          b.yaw += Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)) * ease(6, dt);
          b.creak -= dt * (0.4 + b.v * 0.4);
          if (b.creak <= 0 && live()) {
            b.creak = rand(0.55, 0.9);
            const k = clamp(1 - d / 17, 0, 1);
            h.sound.noise(0.12, { f: 130, type: "bandpass", q: 1.6, vol: 0.5 * k });
            if (Math.random() < 0.5) h.sound.tone(rand(120, 200), 0.3, { type: "sawtooth", vol: 0.03 * k, to: rand(70, 110) });
          }
        }
      }
      if (close > 0.25 && live() && Math.floor(t * (1.2 + close)) !== Math.floor((t - dt) * (1.2 + close))) {
        h.sound.tone(62, 0.13, { type: "sine", vol: 0.26 * close, to: 42 });
        h.sound.tone(56, 0.13, { type: "sine", vol: 0.2 * close, to: 38, at: 0.16 });
      }
      /* they call out now and then */
      ping += dt;
      if (ping > 4.6) {
        ping = 0;
        const p = pals.filter((q) => q.st === "lost").sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
        if (p && live()) {
          const v = 0.05 * clamp(1.15 - Math.hypot(p.x - x, p.z - z) / 40, 0.12, 1);
          h.sound.tone(784, 0.18, { type: "triangle", vol: v, to: 880 });
          h.sound.tone(660, 0.3, { type: "triangle", vol: v, to: 587 });
        }
      }
      cx += (x + vx * 0.22 - cx) * ease(4, dt);
      cz += (z + vz * 0.22 - cz) * ease(4, dt);
      h.score(home * 150 + burnt * 5);
      h.stat(`${home}/${pals.length} home`);
      if (home === pals.length) {
        won = 0.001;
        h.score(home * 150 + burnt * 5 + Math.max(0, Math.round(260 - t)) + Math.round(low * 200));
        h.coin(8);
        h.win(low > 0.28 ? 3 : low > 0.04 ? 2 : 1, "Everyone made it to morning");
      }
    },
    draw(dt) {
      const T = t, moving = Math.hypot(vx, vz);
      me.root.position.set(x, 0, z);
      me.root.rotation.y = aim;
      // Legs go the way you walk even while the light points elsewhere.
      const f = -Math.sin(aim) * vx - Math.cos(aim) * vz;
      if (moving > 0.4) me.run(f < -0.5 ? -step : step, clamp(moving / 4, 0.4, 0.8));
      else {
        me.run(0.0001, 0.02);
        me.body.position.y = 0.72 + Math.sin(T * 2.2) * 0.012;
        me.body.rotation.x = -0.05;
      }
      me.arms[1].rotation.set(1.05, 0, 0.1);
      me.fore[1].rotation.x = 0.5;
      stack.forEach((l, i) => (l.visible = i < wood));
      pals.forEach((p, i) => {
        p.kid.root.position.set(p.x, p.st === "home" ? -0.08 : 0, p.z);
        p.kid.root.rotation.y = p.yaw;
        if (p.st === "follow") p.kid.run(p.run, 0.8);
        else {
          p.kid.sit();
          p.kid.root.position.y = p.st === "home" ? -0.08 : -0.36;
          p.kid.head.rotation.set(0, Math.sin(T * 1.3 + i) * 0.35, 0);
          if (p.st === "lost") {
            p.yaw = 0.2 + Math.PI + Math.sin(i) * 0.5;
            p.kid.arms[1].rotation.set(2.75, 0, -0.35 + Math.sin(T * 6 + i) * 0.3);
          } else p.kid.body.position.y = 0.72 + Math.sin(T * 2 + i) * 0.015;
        }
        p.lamp.children[1].scale.setScalar(2.6 + Math.sin(T * 5 + i) * 0.25);
      });
      lures.forEach((l, i) => l.g.children[1].scale.setScalar(2.4 * (Math.sin(T * 13 + i) * Math.sin(T * 3.1) > 0.55 ? 0.4 : 1)));
      for (const b of beasts) {
        if (b !== grab) b.root.position.set(b.x, 0, b.z);
        b.root.rotation.y = b.yaw;
        b.pose(T, dt || 0.016);
        b.root.position.x += b.lit > 0.4 && b.mood === "hunt" ? Math.sin(T * 47) * 0.02 : 0;
        b.eyes.color.set(b.mood === "tree" ? "#3a2a1a" : b.lit > 0.4 ? "#fff6d0" : "#ff5a2a");
      }
      /* light */
      const dawn = won ? Math.min(1, won * 0.9) : 0, fl = 1 + Math.sin(T * 11) * 0.06 + Math.sin(T * 17.3) * 0.05;
      fireL.intensity = (fire > 0 ? 16 + fire * 62 : 0) * fl;
      fireL.distance = 10 + fire * 15;
      fireL.position.set(Math.sin(T * 9) * 0.08, 1.7, Math.cos(T * 7) * 0.08);
      const fs = fire > 0 ? 0.42 + fire * 0.95 : 0.001;
      flames.forEach((q, i) => {
        q.scale.set(fs * (1 + Math.sin(T * 9 + i) * 0.09), fs * (1 + Math.sin(T * 12 + i * 2) * 0.17), fs);
        q.rotation.y = T * (1 + i * 0.6);
        q.position.x = Math.sin(T * 8 + i * 1.7) * 0.05;
      });
      fireGlow.scale.setScalar((3 + fire * 5) * fl);
      fireGlow.visible = fire > 0;
      ring.visible = fire > 0 && !h.clean && !won;
      ring.scale.setScalar(Math.max(0.01, safe()));
      ringM.opacity = fire < 0.25 ? 0.3 + Math.sin(T * 7) * 0.18 : 0.24;
      ringM.color.set(fire < 0.25 ? "#ff6b4a" : "#ffb45e");
      const weak = bat < 0.18 && !won ? (Math.sin(T * 27) * Math.sin(T * 6) > 0.2 ? 0.35 : 0.9) : 1;
      torch.intensity = (bat > 0 ? (posed ? 85 : 58) * weak : 1.5) * (1 - dawn);
      torch.position.set(x - Math.sin(aim) * 0.55 + Math.cos(aim) * 0.3, 1.35, z - Math.cos(aim) * 0.55 - Math.sin(aim) * 0.3);
      torch.target.position.set(x - Math.sin(aim) * 6, posed ? 3.2 : 0.15, z - Math.cos(aim) * 6);
      wedge.position.set(x, 0.06, z);
      wedge.rotation.y = aim;
      wedge.visible = bat > 0 && !grab && dawn < 0.5;
      (wedge.material as THREE.ShaderMaterial).uniforms.k.value = weak * (1 - dawn);
      halfL.position.set(x, 2.1, z + 0.5);
      st.hemi.intensity = 1.05 + dawn * 1.7;
      st.hemi.color.set("#6f8be0").lerp(new THREE.Color("#ffd9b0"), dawn);
      st.sun.intensity = 1.15 + dawn * 1.9;
      st.sun.color.set("#8fb0ff").lerp(new THREE.Color("#ffc890"), dawn);
      if (dawn) st.setSky("#ff9a6a", `#${new THREE.Color("#0b1226").lerp(new THREE.Color("#e8a98a"), dawn).getHexString()}`);
      else st.setSky("#060a18", "#0b1226");
      /* camera */
      const tall = clamp(1.15 - h.w / h.h, 0, 0.6), k = 1 + tall * 0.32;
      if (grab) {
        const b = grab, q = Math.min(1, grabT * 5), a = Math.atan2(x - b.x, z - b.z);
        b.yaw = a;
        b.root.position.set(x - Math.sin(a) * 1.5, 0, z - Math.cos(a) * 1.5);
        b.root.rotation.y = a;
        b.head.getWorldPosition(v3);
        const fx = v3.x, fy = v3.y, fz = v3.z, D = lerp(3.6, 1.65, Math.min(1, grabT * 2.6));
        cam.position.set(lerp(cx, fx + Math.sin(a) * D, q), lerp(9, fy - 0.12, q), lerp(cz + 8, fz + Math.cos(a) * D, q));
        cam.lookAt(fx, fy + 0.08, fz);
        torch.position.set(fx + Math.sin(a) * 2.6, fy - 0.9, fz + Math.cos(a) * 2.6);
        torch.target.position.set(fx, fy, fz);
        torch.intensity = 9;
        me.root.visible = false;
        cam.rotation.z += Math.sin(grabT * 45) * 0.03 * Math.max(0, 1 - grabT);
      } else {
        me.root.visible = true;
        cam.position.set(cx, (posed ? 3.5 : 11.4) * k, cz + (posed ? 7.4 : 8.9) * k);
        cam.lookAt(cx, posed ? 2.1 : 0.6, cz - 0.7);
      }
      st.follow(cx, 0, cz);
      cam.updateMatrixWorld();
      const pr = st.r.getPixelRatio();
      v3.set(x, 0.9, z).project(cam);
      hole.value.set(((v3.x + 1) / 2) * h.w * pr, ((v3.y + 1) / 2) * h.h * pr, Math.min(h.w, h.h) * 0.19 * pr, grab ? 0 : cam.position.distanceTo(me.root.position) - 1.1);
      bloom.render(dt);

      ui.clear(dt);
      const g = ui.g, W = ui.w, H = ui.h;
      const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.hypot(W, H) * 0.56);
      v.addColorStop(0, "rgba(3,5,16,0)");
      v.addColorStop(1, grab || close > 0.6 ? `rgba(70,0,10,${0.6 + Math.sin(T * 9) * 0.1})` : `rgba(3,5,16,${0.8 * (1 - dawn)})`);
      g.fillStyle = v;
      g.fillRect(0, 0, W, H);
      if (h.phase === "ready" || h.clean || grab) return;
      const small = W < 600;
      /* bars */
      const pw = small ? 208 : 236, bx0 = W / 2 - pw / 2, by = 62;
      rr(g, bx0, by, pw, 58, 13);
      g.fillStyle = "rgba(12,14,30,.82)";
      g.fill();
      const bar = (y: number, name: string, k: number, c: string) => {
        label(g, name, bx0 + 14, y, 14, "#ffffff", "", "left");
        rr(g, bx0 + 64, y - 5, pw - 78, 9, 4.5);
        g.fillStyle = "rgba(255,255,255,.16)";
        g.fill();
        if (k > 0.03) {
          rr(g, bx0 + 64, y - 5, (pw - 78) * k, 9, 4.5);
          g.fillStyle = c;
          g.fill();
        }
      };
      bar(by + 18, "Fire", fire, fire < 0.25 ? (Math.sin(T * 9) > 0 ? "#ff4a3a" : "#ff9a7a") : "#ff9a3a");
      bar(by + 40, "Torch", bat, bat < 0.2 ? "#ff6b6b" : "#ffe27a");
      /* who is where */
      const chips = pals.length * 30 + 82, cy0 = by + 68;
      rr(g, W / 2 - chips / 2, cy0, chips, 34, 12);
      g.fillStyle = "rgba(12,14,30,.72)";
      g.fill();
      pals.forEach((p, i) => {
        const px = W / 2 - chips / 2 + 22 + i * 30, c = PALS[i % PALS.length];
        g.globalAlpha = p.st === "lost" ? 0.32 : 1;
        disc(g, px, cy0 + 17, 11, p.st === "home" ? "#8dffb0" : p.st === "follow" ? "#ffd23f" : "#8a90a8");
        disc(g, px, cy0 + 18, 8.4, c.skin);
        g.fillStyle = c.hair;
        g.beginPath();
        g.arc(px, cy0 + 16.6, 8.6, Math.PI, 0);
        g.fill();
        g.globalAlpha = 1;
      });
      g.save();
      g.translate(W / 2 + chips / 2 - 50, cy0 + 17);
      g.rotate(-0.35);
      rr(g, -11, -5, 22, 10, 4);
      g.fillStyle = "#a06a42";
      g.fill();
      disc(g, 10, 0, 5, "#e8c08a");
      g.restore();
      label(g, `${wood}`, W / 2 + chips / 2 - 24, cy0 + 18, 18, wood >= 6 ? "#ffd23f" : "#ffffff", "");
      /* pointers at the edge of the picture */
      const point = (px: number, pz: number, c: string, kind: "fire" | "pal" | "eye", a = 1) => {
        v3.set(px, 0.8, pz).project(cam);
        const back = v3.z > 1, sx = (back ? -v3.x : v3.x) * 0.5 + 0.5, sy = 0.5 - (back ? -v3.y : v3.y) * 0.5, X = sx * W, Y = sy * H;
        if (!back && X > 30 && X < W - 30 && Y > 170 && Y < H - 30) return;
        const dx = X - W / 2, dy = Y - H / 2, m = Math.min((W / 2 - 34) / Math.abs(dx || 1), (dy < 0 ? H / 2 - 190 : H / 2 - 40) / Math.abs(dy || 1)), qx = W / 2 + dx * m, qy = H / 2 + dy * m;
        g.globalAlpha = a;
        g.save();
        g.translate(qx, qy);
        g.save();
        g.rotate(Math.atan2(dy, dx));
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(28, 0);
        g.lineTo(16, -8);
        g.lineTo(16, 8);
        g.fill();
        g.restore();
        disc(g, 0, 0, 17, "rgba(12,14,30,.88)");
        if (kind === "fire") {
          g.fillStyle = c;
          g.beginPath();
          g.moveTo(0, -11);
          g.quadraticCurveTo(11, 0, 6, 8);
          g.quadraticCurveTo(0, 13, -6, 8);
          g.quadraticCurveTo(-11, 0, 0, -11);
          g.fill();
          disc(g, 0, 5, 4, "#ffe27a");
        } else if (kind === "eye") {
          disc(g, -5, 0, 3.6, c);
          disc(g, 5, 0, 3.6, c);
        } else {
          disc(g, 0, 0, 9, c);
          disc(g, -3, -1, 1.6, "#23212e");
          disc(g, 3, -1, 1.6, "#23212e");
        }
        g.restore();
        g.globalAlpha = 1;
      };
      if (!won) {
        point(0, 0, "#ff9a3a", "fire");
        pals.filter((p) => p.st === "lost").forEach((p) => {
          const d = Math.hypot(p.x - x, p.z - z), a = ping < 2.2 || d < 13 ? 1 : 0.35;
          point(p.x, p.z, "#ffd98a", "pal", a);
        });
        beasts.forEach((b) => b.mood === "hunt" && point(b.x, b.z, Math.sin(T * 9) > 0 ? "#ff3b3b" : "#ff8a6a", "eye"));
      }
      if (live() && h.input.touch && !h.auto) {
        const F = h.input.fingers, one = (s: typeof stickL, dx: number, name: string) => {
          const X = s ? s.x : dx, Y = s ? s.y : H - 88, q = s && F.get(s.id), d = q ? Math.hypot(q.x - X, q.y - Y) : 0, m = d > 36 ? 36 / d : 1;
          g.globalAlpha = s ? 0.75 : 0.45;
          disc(g, X, Y, 48, "rgba(255,255,255,.2)");
          disc(g, q ? X + (q.x - X) * m : X, q ? Y + (q.y - Y) * m : Y, 24, "#ffffff");
          g.globalAlpha = 1;
          if (!s) label(g, name, X, Y + 1, 14, "#23212e", "");
        };
        one(stickL, 80, "Walk");
        one(stickR, W - 80, "Light");
      }
      if (out > 0 && !won) label(g, `${Math.max(0, Math.ceil(9 - out))}`, W / 2, H * 0.42, 74, "#ff6b6b");
      if (bigT > 0) {
        g.globalAlpha = Math.min(1, bigT * 3);
        label(g, big, W / 2, Math.max(H * 0.32, 204), Math.min(big.length > 14 ? 36 : 52, (W / big.length) * 1.6), bigC);
        g.globalAlpha = 1;
      } else if (live() && !h.auto && h.level === 1 && t < 14) label(g, h.input.touch ? "Left thumb walks, right thumb aims your light" : t < 8 ? "WASD to walk, mouse to aim your light" : "Pick up logs. The fire must not go out.", W / 2, H * 0.8, Math.min(21, W * 0.041), "#ffffff");
    },
    poster() {
      const keep = h.level;
      h.level = 1;
      posed = true;
      plant();
      people();
      dress();
      h.level = keep;
      built = "";
      [x, z] = [0.2, 8.6];
      fire = 0.9;
      bat = 1;
      wood = 4;
      t = 1.1;
      vx = 1.6;
      vz = -2.6;
      step = 1.2;
      won = 0;
      grab = null;
      close = 0;
      const b = beasts[0], p = pals[0];
      b.x = 3.5;
      b.z = 3.9;
      // Clear the shot.
      b.mood = "hunt";
      b.v = 3;
      b.step = 0.9;
      b.yaw = Math.atan2(x - b.x, z - b.z);
      b.lit = 1;
      p.st = "follow";
      p.x = x - 1.3;
      p.z = z + 0.9;
      p.yaw = -0.3;
      p.run = 1;
      p.lamp.visible = false;
      aim = Math.atan2(-(b.x - x), -(b.z - z));
      for (let i = 0; i < 40; i++) b.pose(t, 0.05);
      cx = 1.6;
      cz = 6.2;
      this.draw(0);
      posed = false;
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      bloom.resize(w, hh, d);
      ui.resize(w, hh, d);
    },
    destroy() {
      clear();
      bloom.destroy();
      st.destroy();
      ui.destroy();
    },
  };
}
