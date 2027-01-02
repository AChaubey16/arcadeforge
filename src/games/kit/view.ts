import { Buttons, Overlay } from "./hud";
import { Glow } from "./look";
import { Stage, THREE, type StageOpts, type V3 } from "./three";
import type { Host } from "./types";

/** A 3D stage with soft glow, a 2D layer on top, and a camera that fits whatever must stay on screen. */
export class View {
  st: Stage;
  ov: Overlay;
  btn = new Buttons();
  glow: Glow;
  private ray = new THREE.Raycaster();
  private p2 = new THREE.Vector2();
  private v = new THREE.Vector3();
  constructor(private h: Host, o: StageOpts & { bloom?: number; threshold?: number }) {
    this.st = new Stage(h, o);
    this.glow = new Glow(this.st, o.bloom ?? 0.14, 0.45, o.threshold ?? 1.25);
    this.ov = new Overlay(h);
  }
  private grad: THREE.Mesh | null = null;
  /** A plain top-to-bottom wash behind everything, for cameras that look down and never see the sky. */
  wash(top: string, bottom: string) {
    if (!this.grad) {
      this.grad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
        vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,1.,1.); }",
        fragmentShader: "uniform vec3 a,b; varying vec2 u; void main(){ float d=length((u-vec2(.5,.62))*vec2(1.1,.9)); gl_FragColor=vec4(mix(b,a,smoothstep(0.,1.,u.y))*(1.12-d*.42),1.);\n#include <colorspace_fragment>\n }",
      }));
      this.grad.frustumCulled = false;
      this.grad.renderOrder = -9;
      this.st.scene.add(this.grad);
    }
    const u = (this.grad.material as THREE.ShaderMaterial).uniforms;
    u.a.value.set(top);
    u.b.value.set(bottom);
  }
  get cam() {
    return this.st.cam;
  }
  /** Look along `dir` (from the target towards the camera), far enough back for every point to be inside the free part of the screen. */
  fit(pts: V3[], dir: V3, pad: { top: number; bottom: number; side: number }, near = 2) {
    const c = this.cam, W = this.h.w, H = this.h.h, n = new THREE.Vector3(...dir).normalize(), mid = new THREE.Vector3();
    c.fov = this.st.baseFov;
    c.clearViewOffset();
    c.updateProjectionMatrix();
    pts.forEach((p) => mid.add(this.v.set(...p)));
    mid.divideScalar(pts.length);
    const put = (d: number) => {
      c.position.copy(mid).addScaledVector(n, d);
      c.lookAt(mid);
      c.updateMatrixWorld();
    };
    const box = () => {
      let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9, ok = true;
      for (const p of pts) {
        this.v.set(...p).applyMatrix4(c.matrixWorldInverse);
        if (this.v.z > -0.5) ok = false;
        this.v.applyMatrix4(c.projectionMatrix);
        const x = (this.v.x * 0.5 + 0.5) * W, y = (0.5 - this.v.y * 0.5) * H;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      return { x0, x1, y0, y1, ok };
    };
    let lo = near, hi = 400;
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2;
      put(m);
      const b = box();
      if (b.ok && b.x1 - b.x0 < W - pad.side * 2 && b.y1 - b.y0 < H - pad.top - pad.bottom) hi = m;
      else lo = m;
    }
    put(hi);
    const b = box();
    c.setViewOffset(W, H, (b.x0 + b.x1) / 2 - W / 2, (b.y0 + b.y1) / 2 - (pad.top + H - pad.bottom) / 2, W, H);
    c.updateMatrixWorld();
    // Haze starts behind what we are looking at, however far back the camera had to go.
    const fog = this.st.scene.fog as THREE.Fog;
    fog.near = hi * 1.5;
    fog.far = hi * 4;
    return hi;
  }
  /** Where a screen point meets the floor at height y. */
  pick(sx: number, sy: number, y = 0) {
    this.ray.setFromCamera(this.p2.set((sx / this.h.w) * 2 - 1, 1 - (sy / this.h.h) * 2), this.cam);
    const r = this.ray.ray, k = (y - r.origin.y) / r.direction.y;
    return { x: r.origin.x + r.direction.x * k, z: r.origin.z + r.direction.z * k };
  }
  /** What the pointer is over. */
  hit(sx: number, sy: number, list: THREE.Object3D[]) {
    this.ray.setFromCamera(this.p2.set((sx / this.h.w) * 2 - 1, 1 - (sy / this.h.h) * 2), this.cam);
    return this.ray.intersectObjects(list, true)[0];
  }
  /** Screen position of a point in the world. */
  at(x: number, y: number, z: number) {
    const p = this.v.set(x, y, z).project(this.cam);
    return { x: (p.x * 0.5 + 0.5) * this.h.w, y: (0.5 - p.y * 0.5) * this.h.h, ok: p.z < 1 };
  }
  resize(w: number, h: number, dpr: number) {
    this.st.resize(w, h, dpr);
    this.glow.resize(w, h, dpr);
    this.ov.resize(w, h, dpr);
  }
  draw(dt: number, hud?: () => void) {
    this.glow.render(dt);
    this.ov.clear(dt);
    this.btn.clear();
    hud?.();
  }
  destroy() {
    this.glow.destroy();
    this.ov.destroy();
    this.st.destroy();
  }
}

/** Many copies of one shape, refilled every frame: start(), put() each one, done(). */
export class Many {
  mesh: THREE.InstancedMesh;
  n = 0;
  private o = new THREE.Object3D();
  private c = new THREE.Color();
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, private max: number, cast = true, receive = false) {
    this.mesh = new THREE.InstancedMesh(geo, m, max);
    this.mesh.castShadow = cast;
    this.mesh.receiveShadow = receive;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, this.c.set("#ffffff"));
    this.mesh.count = 0;
    parent.add(this.mesh);
  }
  start() {
    this.n = 0;
  }
  put(x: number, y: number, z: number, ry = 0, sx = 1, sy = sx, sz = sx, color?: string, rx = 0, rz = 0) {
    if (this.n >= this.max) return;
    const o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz, "YXZ");
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    this.mesh.setMatrixAt(this.n, o.matrix);
    if (color) this.mesh.setColorAt(this.n, this.c.set(color));
    this.n++;
  }
  done() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
