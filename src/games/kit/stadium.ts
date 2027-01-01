import { Kid, THREE, bake, ball, box, cyl, soft, tex, mesh, mat, type Outfit } from "./three";
import { TAU, clamp, seeded } from "./types";

const SHIRTS = ["#ff4f7b", "#ffd23f", "#2f8bff", "#2fd36b", "#ffffff", "#a04be0", "#ff8f2a", "#ff3b46"];
export const SKINS = ["#f3b98c", "#c98a5e", "#8a5a3c", "#e0a578", "#a9714a", "#f6c6a2"];
export const HAIRS = ["#23212e", "#1a1320", "#5b3420", "#3a2418"];

export function grass(a: string, b: string, stripes = 8, size = 512) {
  return tex(size, size, (g) => {
    const s = size / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? a : b;
      g.fillRect(0, i * s, size, s);
    }
    const r = seeded(9);
    for (let i = 0; i < size * 5; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,50,0,.06)";
      g.fillRect(r() * size, r() * size, 2, 5);
    }
  });
}

export function boards() {
  return tex(1024, 64, (g) => {
    ["#5b3df5", "#ff4f7b", "#12b886", "#ff9f1c"].forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(i * 256, 0, 256, 64);
      g.fillStyle = "#ffffff";
      g.font = "900 38px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(["BOPZI", "PLAY ON!", "BOPZI", "LET'S GO!"][i], i * 256 + 128, 35);
    });
  });
}

/** Thousands of fans that jump in the vertex shader, so a full house costs almost nothing. */
export class Crowd {
  cheer = 0;
  private u = { uT: { value: 0 }, uJ: { value: 0.07 }, uS: { value: 3 } };
  private m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private fan = bake([box(0.56, 0.74, 0.36, "#ffffff", [0, 0.37, 0]), ball(0.24, "#ffffff", [0, 0.99, 0], undefined, 7)]);
  /** Simpler people for seats that are always far away. */
  private far = bake([box(0.56, 0.74, 0.36, "#ffffff", [0, 0.37, 0]), box(0.36, 0.4, 0.36, "#ffffff", [0, 0.99, 0])]);
  private t = 0;
  constructor() {
    this.m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader =
        "uniform float uT; uniform float uJ; uniform float uS;\n" +
        s.vertexShader
          .replace("#include <color_vertex>", "#include <color_vertex>\n float fr = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98,78.23))) * 43758.5);\n if (position.y > .76) vColor.rgb = mix(vec3(.23,.1,.045), vec3(.92,.52,.3), fr);")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\n float fp = fract(sin(dot(instanceMatrix[3].xz, vec2(3.17,51.7))) * 9341.5);\n transformed.y += abs(sin(uT * uS + fp * 6.28)) * uJ;");
    };
  }
  /** Seat rows of width w, stepping up and away along -z from the group's origin. */
  stand(parent: THREE.Object3D, w: number, rows: number, seed: number, step = 0.95, gap = 0.12, far = false) {
    const r = seeded(seed), per = Math.floor(w / step), n = per * rows;
    const im = new THREE.InstancedMesh(far ? this.far : this.fan, this.m, n), m4 = new THREE.Matrix4(), c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < rows; i++) for (let j = 0; j < per; j++) {
      if (r() < gap) continue;
      im.setMatrixAt(k, m4.makeTranslation((j + 0.5 + (r() - 0.5) * 0.3) * step - w / 2, 1.45 + i * 0.72, -i * 1.25));
      im.setColorAt(k++, c.set(SHIRTS[Math.floor(r() * SHIRTS.length)]));
    }
    im.count = k;
    im.computeBoundingSphere();
    parent.add(im);
    return im;
  }
  draw(dt: number) {
    this.cheer = Math.max(0, this.cheer - dt);
    this.t += dt * (this.cheer > 0 ? 1 : 0.32);
    this.u.uT.value = this.t;
    this.u.uS.value = 10;
    this.u.uJ.value += ((this.cheer > 0 ? 0.42 : 0.07) - this.u.uJ.value) * Math.min(1, dt * 8);
  }
}

/** One block of seating with roof, columns and an advert board. Faces +z from the origin. */
export function stand(crowd: Crowd, w: number, rows: number, seed: number, o: { roof?: string; ad?: THREE.Texture; trim?: string; tier?: number } = {}) {
  const G = new THREE.Group(), parts: THREE.BufferGeometry[] = [], top = rows * 0.72;
  for (let i = 0; i < rows; i++) parts.push(box(w, 1 + i * 0.72, 1.25, i % 2 ? "#46507a" : "#3d4670", [0, (1 + i * 0.72) / 2 + 0.5, -i * 1.25]));
  const T = o.tier ?? 0, z2 = 3.4 - rows * 1.25, y2 = top + 2.7;
  if (T) {
    // A second deck that hangs over the back of the first.
    for (let i = 0; i < T; i++) parts.push(box(w, 0.9, 1.25, i % 2 ? "#4f5a88" : "#454f7c", [0, y2 + i * 0.72 + 0.1, z2 - i * 1.25]));
    parts.push(box(w, 1.5, 0.35, o.trim ?? "#5b3df5", [0, y2 - 0.05, z2 + 0.8]), box(w, 0.16, 0.4, "#ffffff", [0, y2 + 0.78, z2 + 0.8]), box(w, 2.4, 0.4, "#2b3152", [0, top + 1.4, -rows * 1.25 - 0.4]));
    const ry = y2 + T * 0.72 + 4.2;
    parts.push(box(w, 0.4, T * 1.25 + 4, o.roof ?? "#f4f6fc", [0, ry, z2 - T * 0.5], [0.16, 0, 0]), box(w, y2 + T, 0.5, "#3a4268", [0, (y2 + T) / 2, z2 - T * 1.25 - 0.6]));
    for (const k of [-0.5, 0, 0.5]) parts.push(box(0.3, ry - y2, 0.3, "#dfe5ef", [k * (w - 0.5), (ry + y2) / 2, z2 - T * 1.25]));
  } else parts.push(box(w, 0.35, rows * 1.25 + 1.6, o.roof ?? "#f4f6fc", [0, top + 5.6, -rows * 0.62], [0.13, 0, 0]), box(w, 0.7, 0.3, o.trim ?? "#5b3df5", [0, top + 4.8, 0.2]));
  const cols = Math.max(1, Math.round(w / 12));
  if (!T) for (let i = 0; i <= cols; i++) parts.push(box(0.35, top + 5.6, 0.35, "#dfe5ef", [(i / cols - 0.5) * (w - 0.4), (top + 5.6) / 2, -rows * 1.25]));
  G.add(mesh(bake(parts), mat.solid, false, true));
  if (o.ad) {
    const t = o.ad.clone();
    t.repeat.set(Math.max(0.5, Math.round(w / 8) / 2), 1);
    t.offset.x = (seed % 4) / 4;
    t.needsUpdate = true;
    const ad = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), new THREE.MeshStandardMaterial({ map: t, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6 }));
    ad.position.set(0, 0.55, 0.9);
    G.add(ad);
  }
  crowd.stand(G, w, rows, seed);
  if (T) {
    const up = new THREE.Group();
    up.position.set(0, y2 - 0.95, z2);
    crowd.stand(up, w, T, seed + 50, 0.95, 0.1, true);
    G.add(up);
  }
  return G;
}

export function floodlight(h = 21) {
  const bulbs: THREE.BufferGeometry[] = [];
  for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) bulbs.push(cyl(0.58, 0.58, 0.2, 12, "#fffbe0", [(a - 1.5) * 1.4, h - 0.2 + b * 1.4, 0.3], [Math.PI / 2, 0, 0]));
  const g = new THREE.Group();
  g.add(mesh(bake([cyl(0.35, 0.5, h, 10, "#dfe5ef", [0, h / 2, 0]), soft(6, 3.4, 0.5, 0.2, "#dfe5ef", [0, h + 0.5, 0])]), mat.solid, false), mesh(bake(bulbs), mat.glow, false));
  return g;
}

/** White net squares about `cell` metres wide. */
export function net(w: number, h: number, cell = 0.2, seg = 1) {
  const t = tex(64, 64, (g) => {
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 7;
    g.strokeRect(0, 0, 64, 64);
  });
  t.repeat.set(w / cell, h / cell);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h, seg, seg), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.85 }));
}

/** White ball with the classic dark patches. */
export function footballGeo(r: number) {
  const phi = (1 + Math.sqrt(5)) / 2, L = Math.hypot(1, phi), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color("#23212e");
  const out = [ball(r, "#ffffff", [0, 0, 0], undefined, 20)];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) for (const p of [[0, a, b], [a, b, 0], [b, 0, a]]) {
    const g = new THREE.CylinderGeometry(r * 0.35, r * 0.4, r * 0.09, 5), n = new THREE.Vector3(p[0] / L, p[1] / L, p[2] / L);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, n));
    g.translate(n.x * r * 0.985, n.y * r * 0.985, n.z * r * 0.985);
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) col.toArray(c, i);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.deleteAttribute("uv");
    out.push(g.toNonIndexed());
  }
  return bake(out);
}

/* ---------- poses ---------- */
const DOWN = new THREE.Vector3(0, -1, 0), dir = new THREE.Vector3(), qx = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
/** Bend an arm so its hand is at a point given in the body's own space. */
export function reach(k: Kid, i: number, x: number, y: number, z: number) {
  const arm = k.arms[i], U = 0.28, F = 0.31;
  dir.set(x, y, z).sub(arm.position);
  const d = clamp(dir.length(), 0.12, U + F - 0.005);
  dir.normalize();
  const a = Math.acos(clamp((U * U + d * d - F * F) / (2 * U * d), -1, 1)), b = Math.acos(clamp((F * F + d * d - U * U) / (2 * F * d), -1, 1));
  arm.quaternion.setFromUnitVectors(DOWN, dir).multiply(qx.setFromAxisAngle(X, -a));
  k.fore[i].rotation.x = a + b;
}
export function idle(k: Kid, t: number) {
  k.run(0, 0);
  k.shins.forEach((s) => (s.rotation.x = -0.1));
  k.arms.forEach((a, i) => a.rotation.set(0.1, 0, (i ? 1 : -1) * (0.26 + Math.sin(t * 2) * 0.04)));
  k.fore.forEach((f) => (f.rotation.x = 0.35));
  k.body.position.y = 0.72 + Math.sin(t * 2.4) * 0.012;
  k.body.rotation.set(-0.05, 0, 0);
}
/** Hands on knees, ready to spring. */
export function crouch(k: Kid, t: number, deep = 1) {
  k.body.rotation.set(-0.42 * deep, 0, 0);
  k.body.position.y = 0.72 - 0.16 * deep + Math.sin(t * 3) * 0.01;
  k.legs.forEach((l, i) => {
    l.rotation.set(0.75 * deep, 0, (i ? 1 : -1) * 0.2);
    l.position.y = 0.74 - 0.14 * deep;
  });
  k.shins.forEach((s) => (s.rotation.x = -1.25 * deep));
  k.arms.forEach((a, i) => a.rotation.set(0.95 * deep, 0, (i ? 1 : -1) * 0.1));
  k.fore.forEach((f) => (f.rotation.x = 0.35));
  k.head.rotation.set(0.35 * deep, 0, 0);
}
export function party(k: Kid, t: number) {
  k.run(t * 11, 0.4);
  k.arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * (2.7 + Math.sin(t * 12) * 0.2)));
  k.fore.forEach((f) => (f.rotation.x = 0.1));
  k.root.position.y = Math.abs(Math.sin(t * 8)) * 0.18;
}
/** Turn towards a direction, the short way round. */
export function turnTo(k: Kid, dx: number, dz: number, amt: number) {
  const want = Math.atan2(-dx, -dz);
  const d = ((((want - k.root.rotation.y) % TAU) + TAU * 1.5) % TAU) - Math.PI;
  k.root.rotation.y += d * amt;
}
export const outfit = (top: string, trim: string, legs: string, n = 0): Outfit => ({ skin: SKINS[n % SKINS.length], hair: HAIRS[n % HAIRS.length], top, trim, legs, shoes: "#f4f6fc" });
