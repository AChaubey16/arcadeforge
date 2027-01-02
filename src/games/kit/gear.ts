import { Kid, THREE, bake, ball, box, cyl, mat, mesh, rod, soft, type V3 } from "./three";
import { TAU } from "./types";

/** Hard hat for contact sports: shell, stripe and face bars. Hides the cap underneath. */
export function gridHelmet(k: Kid, shell: string, stripe: string, cage = "#e8ecf6") {
  const r = 0.43, c: V3[] = [[-0.3, 0.2, -0.36], [-0.14, 0.17, -0.49], [0.14, 0.17, -0.49], [0.3, 0.2, -0.36]], low: V3[] = c.map(([x, y, z]) => [x * 0.92, y - 0.13, z]);
  const bars = [c, low].flatMap((q) => [0, 1, 2].map((i) => rod(q[i], q[i + 1], 0.022, cage)));
  const geo = new THREE.SphereGeometry(r, 26, 18, 0, TAU, 0, 1.9).rotateX(0.62).translate(0, 0.34, 0.03);
  // Stripe from the brow, over the top, to the neck.
  const band = new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.11, 30, 1, true, -1.15, 3.5).rotateZ(Math.PI / 2).rotateX(0).translate(0, 0.34, 0.03);
  const shellM = mesh(bake([paintGeo(geo, shell), paintGeo(band, stripe), ...bars, rod(c[1], low[1], 0.02, cage), rod(c[2], low[2], 0.02, cage), rod(c[1], [-0.1, 0.44, -0.4], 0.02, cage), rod(c[2], [0.1, 0.44, -0.4], 0.02, cage), ball(0.07, cage, [-0.42, 0.24, 0.02], [0.5, 1, 1]), ball(0.07, cage, [0.42, 0.24, 0.02], [0.5, 1, 1])]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, side: THREE.DoubleSide }));
  k.head.add(shellM);
  return shellM;
}
function paintGeo(g: THREE.BufferGeometry, color: string) {
  const q = g.toNonIndexed(), c = new THREE.Color(color), a = new Float32Array(q.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  q.setAttribute("color", new THREE.BufferAttribute(a, 3));
  q.deleteAttribute("uv");
  return q;
}
/** Wide shoulders under the shirt, and a number on the back. */
export function pads(k: Kid, top: string, trim: string) {
  const m = mesh(bake([soft(0.96, 0.26, 0.5, 0.12, top, [0, 0.56, 0]), soft(0.98, 0.07, 0.3, 0.03, trim, [0, 0.47, 0])]));
  k.body.add(m);
}
/** Brown ball with laces, long along z. */
export function gridBall(s = 1) {
  const p = [ball(0.2 * s, "#8a4320", [0, 0, 0], [0.78, 0.78, 1.45], 18), cyl(0.145 * s, 0.145 * s, 0.03 * s, 18, "#ffffff", [0, 0, 0.14 * s], [Math.PI / 2, 0, 0]), cyl(0.145 * s, 0.145 * s, 0.03 * s, 18, "#ffffff", [0, 0, -0.14 * s], [Math.PI / 2, 0, 0]), box(0.015 * s, 0.02 * s, 0.2 * s, "#ffffff", [0, 0.155 * s, 0])];
  for (let i = -2; i <= 2; i++) p.push(box(0.07 * s, 0.02 * s, 0.014 * s, "#ffffff", [0, 0.157 * s, i * 0.04 * s]));
  return bake(p);
}
export function batGeo(wood: string, grip: string) {
  return bake([cyl(0.045, 0.03, 0.34, 12, grip, [0, 0.15, 0]), cyl(0.062, 0.04, 0.34, 14, wood, [0, 0.48, 0]), cyl(0.085, 0.062, 0.46, 16, wood, [0, 0.87, 0]), ball(0.085, wood, [0, 1.1, 0], [1, 0.4, 1]), cyl(0.05, 0.05, 0.04, 12, grip, [0, -0.03, 0])]);
}
export function racketGeo(frame: string, grip: string) {
  const p = [cyl(0.035, 0.035, 0.3, 10, grip, [0, 0.1, 0]), rod([0, 0.24, 0], [-0.1, 0.44, 0], 0.02, frame), rod([0, 0.24, 0], [0.1, 0.44, 0], 0.02, frame), paintGeo(new THREE.TorusGeometry(0.2, 0.026, 8, 24).scale(0.86, 1.1, 1).translate(0, 0.62, 0), frame)];
  for (let i = -3; i <= 3; i++) {
    const w = Math.sqrt(1 - (i / 4) ** 2);
    p.push(box(0.34 * w, 0.006, 0.006, "#f4f8ff", [0, 0.62 + i * 0.05, 0]), box(0.006, 0.42 * w, 0.006, "#f4f8ff", [i * 0.04, 0.62, 0]));
  }
  return bake(p);
}
export function stickGeo(wood: string, blade: string, big = false) {
  return bake([rod([0, 0.15, 0], [0, -1.05, -0.5], big ? 0.035 : 0.025, wood, 8), box(big ? 0.07 : 0.05, big ? 0.26 : 0.13, big ? 0.4 : 0.36, blade, [0, -1.08, -0.68], [0.1, 0, 0])]);
}
