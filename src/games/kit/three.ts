import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rand, type Host } from "./types";

export { THREE };
export type V3 = [number, number, number];

/** Shared world-bend amount; gives the curved-horizon look. */
const bend = { value: new THREE.Vector2(0, 0) };
/** Light catching the edges of things, tinted by the horizon. */
const rim = { value: new THREE.Color(0, 0, 0) };

function bendable<T extends THREE.Material>(m: T, patch?: (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => void): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = bend;
    s.vertexShader = "uniform vec2 uBend;\n" + s.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      float bz = mvPosition.z * mvPosition.z;
      mvPosition.xy -= uBend * bz;
      gl_Position = projectionMatrix * mvPosition;`
    );
    if ((m as unknown as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      s.uniforms.uRim = rim;
      s.fragmentShader = "uniform vec3 uRim;\n" + s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float rf = 1. - saturate(dot(normal, normalize(vViewPosition)));
        float ru = dot(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz);
        outgoingLight += uRim * (rf * rf * rf) * (1. - ru * ru) * (.55 + .45 * ru);
        #include <opaque_fragment>`
      );
    }
    patch?.(s);
  };
  return m;
}

export interface StageOpts {
  sky: [top: string, horizon: string];
  fog: [near: number, far: number];
  fov?: number;
  bend?: [number, number];
  sun?: { color?: string; power?: number; dir?: V3; area?: number };
  ambient?: { sky?: string; ground?: string; power?: number };
  /** The game does its own colour grading and reflections. */
  raw?: boolean;
  /** 0 to 1. Left out, bright skies get some and dark ones none. */
  clouds?: number;
}

export class Stage {
  r: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  cam: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  bits: Bits3;
  shake = 0;
  baseFov: number;
  private dome: THREE.Mesh;
  private dir: THREE.Vector3;
  private skyU = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, cl: { value: 0 }, t: { value: 0 } };
  private env: THREE.WebGLRenderTarget | null = null;

  constructor(h: Host, private o: StageOpts) {
    this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: window.location.hash === "#capture" });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.domElement.className = "absolute inset-0 h-full w-full touch-none";
    h.el.appendChild(this.r.domElement);
    this.baseFov = o.fov ?? 60;
    this.cam = new THREE.PerspectiveCamera(this.baseFov, 1, 0.1, 900);
    this.scene.fog = new THREE.Fog(o.sky[1], o.fog[0], o.fog[1]);
    this.hemi = new THREE.HemisphereLight(o.ambient?.sky ?? "#dff1ff", o.ambient?.ground ?? "#8a7f92", o.ambient?.power ?? 1.9);
    this.sun = new THREE.DirectionalLight(o.sun?.color ?? "#fff3d6", o.sun?.power ?? 2.6);
    this.dir = new THREE.Vector3(...(o.sun?.dir ?? [-14, 26, 12]));
    const a = o.sun?.area ?? 26;
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -a;
    sc.right = sc.top = a;
    sc.far = 120;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(700, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: this.skyU,
        vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: `uniform vec3 a; uniform vec3 b; uniform vec3 sun; uniform vec3 sc; uniform float cl; uniform float t; varying vec3 d;
          float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
          float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
          void main(){
            vec3 v=normalize(d); vec3 c=mix(b,a,smoothstep(0.,.5,v.y));
            float s=max(0.,dot(v,sun));
            c+=sc*(pow(s,14.)*.22+pow(s,420.)*.9);
            if(cl>0.&&v.y>.015){
              vec2 p=v.xz/(v.y+.22)*1.7+t*.006;
              float n=n2(p)*.55+n2(p*2.3+7.)*.28+n2(p*5.1+3.)*.17;
              float k=smoothstep(.5,.74,n)*smoothstep(.015,.16,v.y)*cl;
              c=mix(c,mix(mix(b,a,.25)*.96,vec3(1.)*max(.35,b.g),smoothstep(.5,.8,n)),k*.85);
            }
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`,
      })
    );
    this.dome.renderOrder = -10;
    this.setSky(...o.sky);
    this.bits = new Bits3();
    this.scene.add(this.hemi, this.sun, this.sun.target, this.dome, this.bits.mesh);
    if (!o.raw) this.finish();
    else rim.value.setRGB(0, 0, 0);
    bend.value.set(...(o.bend ?? [0, 0]));
  }
  /** The house look: highlights that roll off instead of burning out, sky-coloured reflections and deeper shade. */
  private finish() {
    this.r.toneMapping = THREE.NeutralToneMapping;
    this.r.toneMappingExposure = 1.04;
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.r), ground = new THREE.Color(this.o.ambient?.ground ?? "#8a7f92");
    const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { a: this.skyU.a, b: this.skyU.b, g: { value: ground } },
      vertexShader: "varying float y; void main(){ y=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform vec3 a,b,g; varying float y; void main(){ gl_FragColor=vec4(y>0.?mix(b,a,smoothstep(0.,.6,y)):mix(b*.8,g*.5,smoothstep(0.,.25,-y)),1.); }",
    }));
    // A bright window where the sun is, so glossy things get a real highlight.
    const d = this.dir.clone().normalize().multiplyScalar(30);
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.MeshBasicMaterial({ color: new THREE.Color(this.o.sun?.color ?? "#fff3d6").multiplyScalar((this.o.sun?.power ?? 2.6) * 2.2), side: THREE.DoubleSide }));
    lamp.position.copy(d);
    lamp.lookAt(0, 0, 0);
    s.add(sky, lamp);
    this.env = pm.fromScene(s, 0.03);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.5;
    this.hemi.intensity *= 0.72;
    this.sun.intensity *= 1.1;
    pm.dispose();
    for (const m of [sky, lamp]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
  get raw() {
    return !!this.o.raw;
  }
  setSky(top: string, horizon: string) {
    this.skyU.a.value.set(top);
    this.skyU.b.value.set(horizon);
    const u = this.skyU, c = u.b.value, lum = c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
    u.cl.value = this.o.raw ? 0 : this.o.clouds ?? (lum > 0.35 ? 0.8 : 0);
    u.sun.value.copy(this.dir).normalize();
    u.sc.value.set(this.o.sun?.color ?? "#fff3d6").multiplyScalar(this.o.raw ? 0 : Math.min(1, lum * 1.6));
    if (!this.o.raw) rim.value.copy(c).multiplyScalar(0.42);
    (this.scene.fog as THREE.Fog).color.set(horizon);
  }
  /** Swap the sky for a painted screen-filling picture, for cameras that look down. */
  backdrop(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, fog: string) {
    this.dome.visible = false;
    (this.scene.background as THREE.Texture | null)?.dispose?.();
    this.scene.background = tex(512, 512, (g) => draw(g, 512, 512));
    (this.scene.fog as THREE.Fog).color.set(fog);
  }
  bend(x: number, y: number) {
    bend.value.set(x, y);
  }
  /** Keep shadows sharp around a moving point. */
  follow(x: number, y: number, z: number) {
    this.sun.target.position.set(x, y, z);
    this.sun.position.set(x, y, z).addScaledVector(this.dir, 2);
  }
  resize(w: number, h: number, dpr: number) {
    this.r.setPixelRatio(dpr);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    // Portrait phones need a wider view to see the same road.
    this.cam.fov = this.baseFov * (this.cam.aspect < 1 ? 1 + (1 - this.cam.aspect) * 0.62 : 1);
    this.cam.updateProjectionMatrix();
  }
  render(dt: number, how: () => void = () => this.r.render(this.scene, this.cam)) {
    this.bits.update(dt);
    this.skyU.t.value += dt;
    this.dome.position.copy(this.cam.position);
    const { x, y } = this.cam.position;
    if (this.shake > 0.01) {
      this.cam.position.x += rand(-1, 1) * this.shake;
      this.cam.position.y += rand(-1, 1) * this.shake;
      this.shake *= Math.exp(-7 * dt);
    }
    how();
    this.cam.position.x = x;
    this.cam.position.y = y;
  }
  /** Split screen: two cameras side by side, or stacked when the screen is tall. */
  split(w: number, h: number, dt: number, aim: (i: 0 | 1) => void) {
    this.bits.update(dt);
    const c = this.cam, tall = h > w, vw = tall ? w : w / 2, vh = tall ? h / 2 : h, full = c.aspect;
    this.r.setScissorTest(true);
    for (const i of [0, 1] as const) {
      // WebGL counts rows from the bottom.
      const x = tall ? 0 : i * vw, y = tall ? (1 - i) * vh : 0;
      // A viewport carries its own pixels, so the picture is never stretched.
      this.r.setViewport(x, y, vw, vh);
      this.r.setScissor(x, y, vw, vh);
      c.aspect = vw / vh;
      aim(i);
      c.updateProjectionMatrix();
      this.dome.position.copy(c.position);
      this.r.render(this.scene, c);
    }
    this.r.setScissorTest(false);
    this.r.setViewport(0, 0, w, h);
    c.aspect = full;
  }
  destroy() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    (this.scene.background as THREE.Texture | null)?.dispose?.();
    this.env?.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
    this.r.domElement.remove();
  }
}

/* ---------- models: many coloured parts baked into one geometry ---------- */

export function paint(geo: THREE.BufferGeometry, color: string, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
export const bake = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

export const box = (w: number, h: number, d: number, color: string, pos?: V3, rot?: V3) => paint(new THREE.BoxGeometry(w, h, d), color, pos, rot);
let round = 3;
/** Build models with fewer triangles, for things that are small on screen or drawn by the hundred. */
export function lite<T>(make: () => T): T {
  round = 1;
  try {
    return make();
  } finally {
    round = 3;
  }
}
export const soft = (w: number, h: number, d: number, r: number, color: string, pos?: V3, rot?: V3) => paint(new RoundedBoxGeometry(w, h, d, round, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), color, pos, rot);
export const cyl = (rt: number, rb: number, h: number, seg: number, color: string, pos?: V3, rot?: V3) => paint(new THREE.CylinderGeometry(rt, rb, h, seg), color, pos, rot);
export const ball = (r: number, color: string, pos?: V3, scale?: V3, seg = 14) => paint(new THREE.SphereGeometry(r, round < 3 ? Math.ceil(seg * 0.65) : seg, Math.ceil(seg * (round < 3 ? 0.45 : 0.7))), color, pos, undefined, scale);
export const rock = (r: number, color: string, pos?: V3, rot?: V3, scale?: V3) => paint(new THREE.IcosahedronGeometry(r, 0), color, pos, rot, scale);
/** A thin straight bar between two points. */
export function rod(a: V3, b: V3, r: number, color: string, seg = 6) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return paint(g, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
}
/** Extrude a side-view outline (x forward, y up) across the width, with bevelled edges. */
export function slab(pts: [number, number][], width: number, bevel: number, color: string, pos: V3 = [0, 0, 0]) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(Math.PI / 2);
  return paint(g, color, pos);
}

/** Everything painted shares these materials, so draw calls stay low. */
export const mat = {
  solid: bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 })),
  gloss: bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.12 })),
  flat: bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })),
  glow: bendable(new THREE.MeshBasicMaterial({ vertexColors: true })),
};
export const plain = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => bendable(new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o }));
export const light = (color: string, o: THREE.MeshBasicMaterialParameters = {}) => bendable(new THREE.MeshBasicMaterial({ color, ...o }));
export { bendable };

export function mesh(g: THREE.BufferGeometry, m: THREE.Material = mat.solid, cast = true, receive = false) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = cast;
  x.receiveShadow = receive;
  return x;
}

/** Tiling canvas texture. */
export function tex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rx = 1, ry = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

/** Recycles meshes that scroll out of view. */
export class Pool {
  live: THREE.Mesh[] = [];
  private idle: THREE.Mesh[] = [];
  constructor(private parent: THREE.Object3D, private make: () => THREE.Mesh) {}
  add(x: number, y: number, z: number, ry = 0, s = 1) {
    const m = this.idle.pop() ?? this.make();
    m.position.set(x, y, z);
    m.rotation.set(0, ry, 0);
    m.scale.setScalar(s);
    m.visible = true;
    if (!m.parent) this.parent.add(m);
    this.live.push(m);
    return m;
  }
  prune(gone: (m: THREE.Mesh) => boolean) {
    this.live = this.live.filter((m) => {
      if (!gone(m)) return true;
      this.free(m);
      return false;
    });
  }
  remove(m: THREE.Mesh) {
    const i = this.live.indexOf(m);
    if (i >= 0) this.live.splice(i, 1);
    this.free(m);
  }
  clear() {
    this.live.forEach((m) => this.free(m));
    this.live = [];
  }
  private free(m: THREE.Mesh) {
    m.visible = false;
    this.idle.push(m);
  }
}

/* ---------- particles ---------- */
interface P {
  p: THREE.Vector3;
  v: THREE.Vector3;
  s: number;
  life: number;
  max: number;
  g: number;
  grow: number;
}
const N = 340;
export class Bits3 {
  mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private i = 0;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private sv = new THREE.Vector3();
  private col = new THREE.Color();
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), bendable(new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true })), N);
    this.mesh.frustumCulled = false;
    this.m4.makeScale(0, 0, 0);
    for (let i = 0; i < N; i++) {
      this.mesh.setMatrixAt(i, this.m4);
      this.mesh.setColorAt(i, this.col.set("#fff"));
      this.ps.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, life: 0, max: 1, g: 0, grow: 0 });
    }
  }
  one(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: string, s: number, life: number, g = 12, grow = 0) {
    const i = (this.i = (this.i + 1) % N);
    const p = this.ps[i];
    p.p.set(x, y, z);
    p.v.set(vx, vy, vz);
    p.s = s;
    p.life = p.max = life;
    p.g = g;
    p.grow = grow;
    this.mesh.setColorAt(i, this.col.set(color));
    this.mesh.instanceColor!.needsUpdate = true;
  }
  burst(x: number, y: number, z: number, colors: string[], n = 14, speed = 6, s = 0.3, life = 0.8, g = 14) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28);
      const v = rand(0.3, 1) * speed;
      this.one(x, y, z, Math.cos(a) * v, rand(0.2, 1) * speed, Math.sin(a) * v, colors[i % colors.length], s * rand(0.5, 1.2), life * rand(0.6, 1.1), g);
    }
  }
  update(dt: number) {
    for (let i = 0; i < N; i++) {
      const p = this.ps[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.v.y -= p.g * dt;
      p.p.addScaledVector(p.v, dt);
      const t = Math.max(0, p.life / p.max);
      const s = p.life <= 0 ? 0 : p.grow ? p.s * (1 + (1 - t) * p.grow) * Math.min(1, t * 2.4) : p.s * (0.3 + t * 0.7);
      this.e.set(i + p.life * 6, i * 2, p.life * 4);
      this.m4.compose(p.p, this.q.setFromEuler(this.e), this.sv.setScalar(s));
      this.mesh.setMatrixAt(i, this.m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- shared models ---------- */
export type CarKind = "sport" | "sedan" | "suv" | "van" | "truck" | "police" | "taxi" | "swat";
const TYRE = "#1b1c22";
const GLASS = "#16222e";

/** Nose points to -z. Length along z, sits on y=0. */
export function carGeo(kind: CarKind, color: string, accent = "#ffffff"): THREE.BufferGeometry {
  const p: THREE.BufferGeometry[] = [];
  const wheel = (x: number, z: number, r: number, w = 0.34) => {
    p.push(cyl(r, r, w, 18, TYRE, [x, r, z], [0, 0, Math.PI / 2]));
    p.push(cyl(r * 0.6, r * 0.6, w + 0.03, 10, "#cfd6de", [x, r, z], [0, 0, Math.PI / 2]));
    p.push(cyl(r * 0.22, r * 0.22, w + 0.06, 6, "#5b6470", [x, r, z], [0, 0, Math.PI / 2]));
  };
  const lamps = (w: number, y: number, front: number, back: number) => {
    for (const s of [-1, 1]) {
      p.push(soft(0.42, 0.17, 0.12, 0.05, "#fffbe0", [s * w, y, front]));
      p.push(soft(0.46, 0.16, 0.12, 0.05, "#ff2e3e", [s * w, y + 0.06, back]));
    }
  };
  // slab() x axis maps to -z after the quarter turn, so +x in outlines is the nose.
  if (kind === "sport") {
    p.push(slab([[-2.05, 0.38], [2.1, 0.32], [2.16, 0.55], [1.2, 0.78], [-1.5, 0.95], [-2.12, 0.86]], 1.86, 0.1, color));
    p.push(slab([[-1.35, 0.9], [0.75, 0.82], [0.05, 1.25], [-0.75, 1.28]], 1.46, 0.09, GLASS));
    p.push(slab([[-0.82, 1.24], [0.02, 1.22], [-0.05, 1.3], [-0.75, 1.33]], 1.3, 0.04, color));
    p.push(box(0.34, 0.02, 1.35, accent, [0, 0.83, -1.35], [0.24, 0, 0]));
    p.push(soft(1.8, 0.07, 0.42, 0.03, color, [0, 1.22, 1.95]), box(0.08, 0.3, 0.2, GLASS, [-0.62, 1.05, 1.95]), box(0.08, 0.3, 0.2, GLASS, [0.62, 1.05, 1.95]));
    p.push(soft(1.7, 0.16, 0.2, 0.05, "#101218", [0, 0.36, -2.16]), soft(1.5, 0.2, 0.14, 0.05, "#101218", [0, 0.44, 2.16]));
    for (const x of [-0.45, 0.45]) p.push(cyl(0.09, 0.09, 0.16, 10, "#aeb6bf", [x, 0.4, 2.22], [Math.PI / 2, 0, 0]));
    lamps(0.62, 0.6, -2.08, 2.18);
    for (const s of [-0.86, 0.86]) wheel(s, -1.32, 0.38), wheel(s, 1.28, 0.4);
  } else if (kind === "sedan" || kind === "taxi" || kind === "police") {
    const base = kind === "police" ? "#f4f6fa" : color;
    p.push(slab([[-2.05, 0.36], [2.05, 0.36], [2.12, 0.72], [1.95, 0.88], [-2.05, 0.98], [-2.12, 0.7]], 1.8, 0.11, base));
    if (kind === "police") p.push(soft(1.94, 0.44, 1.5, 0.08, "#1d2a4d", [0, 0.68, 0.05]));
    p.push(slab([[-1.5, 0.95], [1.1, 0.9], [0.45, 1.42], [-0.95, 1.46]], 1.5, 0.08, GLASS));
    p.push(slab([[-1.0, 1.42], [0.45, 1.38], [0.35, 1.52], [-0.92, 1.54]], 1.42, 0.05, base));
    if (kind === "taxi") p.push(soft(0.7, 0.2, 0.3, 0.05, "#fff3b0", [0, 1.66, 0.2]), box(1.84, 0.14, 2.2, "#20222a", [0, 0.66, 0]));
    if (kind === "police") p.push(soft(0.5, 0.18, 0.3, 0.06, "#ff2b3d", [-0.34, 1.66, 0.2]), soft(0.5, 0.18, 0.3, 0.06, "#2b7bff", [0.34, 1.66, 0.2]), soft(1.7, 0.3, 0.12, 0.05, "#20222a", [0, 0.5, -2.2]));
    p.push(box(1.1, 0.16, 0.06, "#101218", [0, 0.6, -2.14]));
    lamps(0.64, 0.7, -2.1, 2.12);
    for (const s of [-0.84, 0.84]) wheel(s, -1.3, 0.36, 0.3), wheel(s, 1.3, 0.36, 0.3);
  } else if (kind === "suv") {
    p.push(slab([[-2.1, 0.45], [2.1, 0.45], [2.16, 0.95], [1.9, 1.08], [-2.1, 1.14]], 1.92, 0.1, color));
    p.push(slab([[-2.0, 1.1], [1.2, 1.05], [0.65, 1.72], [-1.9, 1.76]], 1.64, 0.08, GLASS));
    p.push(slab([[-1.95, 1.72], [0.68, 1.68], [0.55, 1.84], [-1.9, 1.88]], 1.58, 0.05, color));
    p.push(soft(1.8, 0.28, 0.16, 0.06, "#23262e", [0, 0.6, -2.18]), box(1.0, 0.24, 0.06, "#101218", [0, 0.86, -2.16]));
    for (const x of [-0.7, 0.7]) p.push(box(0.07, 0.07, 2.2, "#23262e", [x, 1.96, 0.6]));
    lamps(0.7, 0.9, -2.14, 2.14);
    for (const s of [-0.9, 0.9]) wheel(s, -1.35, 0.45), wheel(s, 1.35, 0.45);
  } else if (kind === "van" || kind === "swat") {
    const c = kind === "swat" ? "#27304a" : color;
    p.push(slab([[-2.5, 0.45], [2.5, 0.45], [2.56, 1.1], [1.75, 2.1], [-2.5, 2.2]], 1.96, 0.12, c));
    p.push(slab([[1.35, 1.25], [2.36, 1.2], [1.78, 1.96], [1.35, 1.98]], 1.99, 0.04, GLASS));
    p.push(box(2.0, 0.18, 3.4, kind === "swat" ? "#f4f6fa" : accent, [0, 1.15, 0.6]));
    if (kind === "swat") p.push(soft(0.55, 0.2, 0.34, 0.06, "#ff2b3d", [-0.4, 2.3, -1.2]), soft(0.55, 0.2, 0.34, 0.06, "#2b7bff", [0.4, 2.3, -1.2]), soft(2.1, 0.5, 0.2, 0.08, "#14161d", [0, 0.6, -2.62]));
    lamps(0.7, 0.85, -2.54, 2.5);
    for (const s of [-0.92, 0.92]) wheel(s, -1.6, 0.42), wheel(s, 1.6, 0.42);
  } else {
    p.push(slab([[1.9, 0.55], [3.9, 0.55], [3.95, 1.4], [3.6, 2.5], [1.9, 2.55]], 2.1, 0.12, color));
    p.push(slab([[3.0, 1.55], [3.92, 1.5], [3.66, 2.3], [3.0, 2.32]], 2.13, 0.03, GLASS));
    p.push(soft(2.3, 2.5, 5.7, 0.08, accent, [0, 2.0, 1.15]));
    p.push(box(2.34, 0.5, 5.4, color, [0, 1.6, 1.15]), box(1.6, 0.3, 7.4, "#23262e", [0, 0.62, 0]));
    p.push(box(1.5, 0.4, 0.06, "#101218", [0, 0.95, -3.98]));
    lamps(0.8, 0.8, -3.98, 4.02);
    for (const s of [-0.95, 0.95]) wheel(s, -2.9, 0.5), wheel(s, 2.0, 0.5), wheel(s, 3.1, 0.5);
  }
  return bake(p);
}

export interface Outfit {
  /** No cap: for people who wear a helmet. */
  bare?: boolean;
  skin: string;
  hair: string;
  top: string;
  trim: string;
  legs: string;
  shoes: string;
  pack?: string;
}
/** Chunky cartoon kid, about 1.8 tall, facing -z, with posable limbs. */
export class Kid {
  root = new THREE.Group();
  body = new THREE.Group();
  head: THREE.Mesh;
  arms: THREE.Group[] = [];
  fore: THREE.Mesh[] = [];
  legs: THREE.Group[] = [];
  shins: THREE.Mesh[] = [];
  constructor(o: Outfit) {
    const torso = [soft(0.62, 0.62, 0.38, 0.15, o.top, [0, 0.34, 0]), soft(0.64, 0.12, 0.4, 0.05, o.trim, [0, 0.08, 0]), soft(0.44, 0.16, 0.42, 0.07, o.trim, [0, 0.64, 0.03])];
    if (o.pack) torso.push(soft(0.5, 0.5, 0.24, 0.1, o.pack, [0, 0.36, 0.28]), soft(0.32, 0.2, 0.08, 0.04, o.trim, [0, 0.28, 0.42]));
    const t = mesh(bake(torso));
    this.head = mesh(
      bake([
        ball(0.33, o.skin, [0, 0.3, 0], [1, 1.02, 0.96], 18),
        ball(0.36, o.hair, [0, 0.37, 0.05], [1, 0.92, 1], 18),
        ...(o.bare ? [] : [soft(0.56, 0.07, 0.36, 0.03, o.trim, [0, 0.42, -0.32]), cyl(0.35, 0.36, 0.1, 18, o.trim, [0, 0.42, 0.01])]),
        ball(0.05, "#1a1626", [-0.12, 0.27, -0.3]),
        ball(0.05, "#1a1626", [0.12, 0.27, -0.3]),
        ball(0.045, o.skin, [0, 0.19, -0.33]),
        ball(0.08, o.skin, [-0.33, 0.26, 0]),
        ball(0.08, o.skin, [0.33, 0.26, 0]),
      ])
    );
    this.head.position.y = 0.7;
    this.body.add(t, this.head);
    this.body.position.y = 0.72;
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.4, 0.58, 0);
      arm.add(mesh(soft(0.2, 0.36, 0.2, 0.09, o.top, [0, -0.14, 0])));
      const fore = mesh(bake([soft(0.18, 0.3, 0.18, 0.08, o.top, [0, -0.12, 0]), ball(0.11, o.skin, [0, -0.3, 0])]));
      fore.position.y = -0.28;
      arm.add(fore);
      this.arms.push(arm);
      this.fore.push(fore);
      this.body.add(arm);
      const leg = new THREE.Group();
      leg.position.set(s * 0.17, 0.74, 0);
      leg.add(mesh(soft(0.25, 0.4, 0.26, 0.1, o.legs, [0, -0.16, 0])));
      const shin = mesh(bake([soft(0.22, 0.36, 0.23, 0.09, o.legs, [0, -0.13, 0]), soft(0.25, 0.17, 0.42, 0.07, o.shoes, [0, -0.36, -0.07]), box(0.26, 0.05, 0.43, "#ffffff", [0, -0.43, -0.07])]));
      shin.position.y = -0.32;
      leg.add(shin);
      this.legs.push(leg);
      this.shins.push(shin);
      this.root.add(leg);
    }
    this.root.add(this.body);
  }
  run(t: number, amp = 1) {
    this.root.rotation.x = 0;
    this.body.rotation.x = -0.18;
    this.body.position.y = 0.72 + Math.abs(Math.sin(t)) * 0.09;
    for (let i = 0; i < 2; i++) {
      const s = Math.sin(t + i * Math.PI) * amp;
      this.legs[i].rotation.set(s * 1.05, 0, 0);
      this.legs[i].position.y = 0.74 + Math.abs(Math.sin(t)) * 0.06;
      this.shins[i].rotation.x = -Math.max(0, -Math.cos(t + i * Math.PI)) * 1.5 - 0.1;
      this.arms[i].rotation.set(-s * 1.0, 0, (i ? 1 : -1) * 0.18);
      this.fore[i].rotation.x = 1.25;
    }
    this.head.rotation.set(0.1, Math.sin(t) * 0.06, 0);
  }
  air(k: number) {
    this.body.rotation.x = -0.1;
    this.legs[0].rotation.x = 1.0;
    this.shins[0].rotation.x = -1.3;
    this.legs[1].rotation.x = -0.5;
    this.shins[1].rotation.x = -0.7;
    this.arms[0].rotation.set(0.4, 0, -1.9 - k * 0.3);
    this.arms[1].rotation.set(0.4, 0, 1.9 + k * 0.3);
    this.fore.forEach((f) => (f.rotation.x = 0.4));
  }
  slide() {
    this.root.rotation.x = 1.15;
    this.body.rotation.x = -0.5;
    this.legs.forEach((l, i) => (l.rotation.x = 0.3 + i * 0.5));
    this.shins.forEach((l, i) => (l.rotation.x = -0.2 - i * 0.9));
    this.arms.forEach((a, i) => a.rotation.set(-0.9, 0, (i ? 1 : -1) * 0.8));
  }
  sit() {
    this.body.rotation.x = 0.12;
    this.legs.forEach((l, i) => l.rotation.set(1.45, (i ? -1 : 1) * 0.12, 0));
    this.shins.forEach((l) => (l.rotation.x = -0.35));
    this.arms.forEach((a, i) => a.rotation.set(0.95, 0, (i ? 1 : -1) * 0.12));
    this.fore.forEach((f) => (f.rotation.x = 0.4));
  }
}

export const coinGeo = () => bake([cyl(0.42, 0.42, 0.1, 22, "#ffc21a", [0, 0, 0], [Math.PI / 2, 0, 0]), cyl(0.31, 0.31, 0.13, 22, "#ffe37a", [0, 0, 0], [Math.PI / 2, 0, 0]), box(0.1, 0.32, 0.15, "#ffb000")]);
export const gemMat = bendable(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.35, emissive: "#6b4300", emissiveIntensity: 0.55 }));

export function pineGeo(snow = false, h = 1) {
  const g = ["#1f7a52", "#26905f", "#2fa56d"];
  const p = [cyl(0.2, 0.28, 0.9 * h, 7, "#6d4a32", [0, 0.45 * h, 0])];
  for (let i = 0; i < 3; i++) {
    p.push(cyl(0.02, 1.35 - i * 0.32, 1.5 * h, 8, g[i], [0, (1.4 + i * 0.95) * h, 0], [0, i * 0.4, 0]));
    if (snow) p.push(cyl(0.02, 0.85 - i * 0.2, 0.9 * h, 8, "#f6fbff", [0, (1.72 + i * 0.95) * h, 0], [0, i * 0.4, 0]));
  }
  return bake(p);
}
export function treeGeo(leaf = "#4fbf5b", dark = "#3da34c") {
  return bake([cyl(0.18, 0.26, 1.5, 7, "#7a5238", [0, 0.75, 0]), rock(1.05, leaf, [0, 2.2, 0]), rock(0.8, dark, [0.65, 1.8, 0.2], [1, 0, 0]), rock(0.75, dark, [-0.6, 1.9, -0.3], [0, 1, 0]), rock(0.7, leaf, [0.1, 2.95, 0.1], [0, 0, 1])]);
}
export function palmGeo() {
  const p: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) p.push(cyl(0.2 - i * 0.015, 0.24 - i * 0.015, 0.95, 7, i % 2 ? "#a97b4f" : "#94683f", [Math.sin(i * 0.22) * i * 0.12, 0.45 + i * 0.86, 0], [0, 0, -i * 0.05]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    for (let k = 0; k < 3; k++) p.push(paint(new THREE.BoxGeometry(1.0, 0.07, 0.55 - k * 0.12), i % 2 ? "#37b24d" : "#2b9a43", [0.55 + Math.cos(a) * (0.5 + k * 0.85), 5.3 - k * k * 0.26, Math.sin(a) * (0.5 + k * 0.85)], [0, -a, -0.15 - k * 0.32]));
  }
  return bake(p);
}
/** City block with lit windows, base at y=0. */
export function towerGeo(w: number, h: number, d: number, wall: string, win: string, trim: string, seed = 1) {
  const p = [box(w, h, d, wall, [0, h / 2, 0]), box(w + 0.3, 0.4, d + 0.3, trim, [0, h, 0]), box(w + 0.2, 1.1, d + 0.2, trim, [0, 0.55, 0])];
  const cols = Math.max(2, Math.floor(w / 1.7));
  const cd = Math.max(2, Math.floor(d / 1.7));
  let k = seed * 7;
  for (let y = 2.3; y < h - 1; y += 1.9) {
    for (let i = 0; i < cols; i++) for (const s of [-1, 1]) if ((k = (k * 31 + 7) % 101) > 14) p.push(box(0.85, 1.05, 0.06, k > 55 ? win : "#27405e", [((i + 0.5) / cols - 0.5) * w * 0.94, y, s * (d / 2 + 0.02)]));
    for (let i = 0; i < cd; i++) for (const s of [-1, 1]) if ((k = (k * 31 + 7) % 101) > 14) p.push(box(0.06, 1.05, 0.85, k > 55 ? win : "#27405e", [s * (w / 2 + 0.02), y, ((i + 0.5) / cd - 0.5) * d * 0.94]));
  }
  if (seed % 3 === 0) p.push(cyl(0.7, 0.7, 1.4, 10, "#b5652f", [w * 0.2, h + 1.1, 0]), cyl(0.02, 0.85, 0.6, 10, "#7d4522", [w * 0.2, h + 2, 0]));
  else p.push(box(1.2, 0.8, 1.2, "#aab4bf", [-w * 0.2, h + 0.5, d * 0.15]));
  return bake(p);
}
