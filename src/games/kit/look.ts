import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { THREE, type Stage } from "./three";

/** Film-like colour, and a soft glow around anything brighter than white. */
export class Glow {
  private comp: EffectComposer;
  private bloom: UnrealBloomPass;
  private top = 0;
  /** Turned off by itself on devices that had to drop resolution. */
  on = true;
  constructor(private st: Stage, strength = 0.55, radius = 0.5, threshold = 0.95, exposure = 1) {
    // Games with the house look keep its softer curve.
    if (st.raw) {
      st.r.toneMapping = THREE.ACESFilmicToneMapping;
      st.r.toneMappingExposure = exposure;
    }
    this.comp = new EffectComposer(st.r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), strength, radius, threshold);
    this.comp.addPass(new RenderPass(st.scene, st.cam));
    this.comp.addPass(this.bloom);
    this.comp.addPass(new OutputPass());
  }
  resize(w: number, h: number, dpr: number) {
    this.top = Math.max(this.top, dpr);
    this.on = dpr > this.top * 0.7;
    if (!this.on) return;
    this.comp.setPixelRatio(dpr);
    this.comp.setSize(w, h);
    // The glow is blurry anyway, so it works at half size.
    this.bloom.setSize((w * dpr) / 2, (h * dpr) / 2);
  }
  render(dt: number) {
    if (!this.on) return this.st.render(dt);
    this.st.render(dt, () => this.comp.render(dt));
  }
  destroy() {
    this.bloom.dispose();
    this.comp.dispose();
  }
}

/** Something for shiny things to reflect: a dark or bright room with strips of light in it. */
export function reflections(st: Stage, sky: string, ground: string, strips: [color: string, power: number][], power = 1) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(st.r);
  const add = (g: THREE.BufferGeometry, c: string, k: number, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  add(new THREE.SphereGeometry(50, 16, 8, 0, 7, 0, Math.PI / 2), sky, 1);
  add(new THREE.SphereGeometry(49, 16, 8, 0, 7, Math.PI / 2, Math.PI / 2), ground, 1);
  strips.forEach(([c, k], i) => {
    const a = (i / strips.length) * Math.PI * 2;
    add(new THREE.PlaneGeometry(13, 4), c, k, Math.sin(a) * 24, 9 + (i % 3) * 7, Math.cos(a) * 24);
  });
  const rt = pm.fromScene(s, 0.02);
  st.scene.environment = rt.texture;
  st.scene.environmentIntensity = power;
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  pm.dispose();
  return () => rt.dispose();
}

/** Soft round puffs for smoke, steam, dust and glowing motes. */
export class Puffs {
  pts: THREE.Points;
  private at: Float32Array;
  private look: Float32Array;
  private col: Float32Array;
  private v: Float32Array;
  private i = 0;
  private c = new THREE.Color();
  private u = { px: { value: 400 } };
  constructor(parent: THREE.Object3D, private n = 260, add = false) {
    this.at = new Float32Array(n * 3);
    this.look = new Float32Array(n * 2);
    this.col = new Float32Array(n * 3);
    // vx vy vz, life, max, size, grow, alpha
    this.v = new Float32Array(n * 8);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.at, 3));
    g.setAttribute("look", new THREE.BufferAttribute(this.look, 2));
    g.setAttribute("tint", new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u,
      vertexShader: "attribute vec2 look; attribute vec3 tint; uniform float px; varying float a; varying vec3 c; void main(){ a=look.y; c=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=a>0.?min(700.,look.x*px/max(.3,-p.z)):0.; }",
      fragmentShader: "varying float a; varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,0.,d); gl_FragColor=vec4(c,a*k*k); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }",
    }));
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 5;
    parent.add(this.pts);
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: string, size: number, life: number, alpha = 0.3, grow = 2, bright = 1) {
    const i = (this.i = (this.i + 1) % this.n), v = this.v, k = i * 8;
    this.at.set([x, y, z], i * 3);
    this.c.set(color).multiplyScalar(bright).toArray(this.col, i * 3);
    v[k] = vx;
    v[k + 1] = vy;
    v[k + 2] = vz;
    v[k + 3] = v[k + 4] = life;
    v[k + 5] = size;
    v[k + 6] = grow;
    v[k + 7] = alpha;
  }
  /** Screen height in real pixels and the camera's view angle set how big a metre looks. */
  fit(cam: THREE.PerspectiveCamera, pixels: number) {
    this.u.px.value = pixels / 2 / Math.tan((cam.fov * Math.PI) / 360);
  }
  clear() {
    for (let i = 0; i < this.n; i++) this.v[i * 8 + 3] = this.look[i * 2 + 1] = 0;
    this.pts.geometry.attributes.look.needsUpdate = true;
  }
  update(dt: number) {
    const v = this.v;
    for (let i = 0; i < this.n; i++) {
      const k = i * 8;
      if (v[k + 3] <= 0) continue;
      v[k + 3] -= dt;
      const t = Math.max(0, v[k + 3] / v[k + 4]), d = Math.exp(-1.6 * dt);
      for (let a = 0; a < 3; a++) {
        this.at[i * 3 + a] += v[k + a] * dt;
        v[k + a] *= d;
      }
      this.look[i * 2] = v[k + 5] * (1 + (1 - t) * v[k + 6]);
      this.look[i * 2 + 1] = v[k + 7] * t * Math.min(1, (1 - t) * 9 + 0.15);
    }
    const a = this.pts.geometry.attributes;
    a.position.needsUpdate = a.look.needsUpdate = a.tint.needsUpdate = true;
  }
}
