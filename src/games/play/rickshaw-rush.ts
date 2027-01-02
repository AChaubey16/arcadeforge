import { THREE, bake, ball, box, carGeo, cyl, light, mat, mesh, paint, plain, rock, soft, tex, treeGeo, type CarKind } from "../kit/three";
import { Many, View } from "../kit/view";
import { Bits, disc, label, rr } from "../kit/two";
import { INK, Pad, meter } from "../kit/hud";
import { TAU, clamp, ease, pick, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 132, root: 43, mood: "major", chords: [0, 0, 3, 4], lead: [0, 2, 4, 2, 5, 4, -1, 2, 4, 2, 0, -1, 1, 2, 0, -1] };

// A town of N x N blocks. Roads run on every multiple of B.
const N = 7, B = 24, RW = 4.6, EDGE = (N * B) / 2;
const SKIN: Record<string, [string, string, string]> = { classic: ["#ffc81f", "#1f9a4a", "#2b2b33"], delhi: ["#1fa05a", "#ffd23f", "#2b2b33"], pink: ["#ff5fa0", "#ffe3ee", "#5a1f5a"], royal: ["#3a4bd8", "#ffc42e", "#1c1f4a"] };
const WALLS = ["#ffb38a", "#ffd98a", "#9fd8c8", "#f59ab0", "#a8c8f0", "#f5efe0", "#d8b0e8", "#ffcf70"], TRIMS = ["#e0653a", "#2a8a8a", "#c03a5a", "#3a5ac0", "#8a4a9a", "#e09a1f"];
const SHOPS = ["CHAI", "SAREES", "MITHAI", "BOOKS", "TAILOR", "DOSA", "SWEETS", "FLOWERS", "JUICE", "KITES", "BANGLES", "RADIO"];
const FOLK = ["Asha", "Ravi", "Meena", "Uncle Ji", "Kabir", "Auntie", "Priya", "Arjun", "Nani", "Dev", "Lata", "Sunil"];
interface Auto { x: number; z: number; a: number; v: number; k: number; dir: number; honk: number }
interface Rider { x: number; z: number; side: number; name: string; to: [number, number]; col: string; dist: number; wave: number }
interface Cow { x: number; z: number; a: number; t: number }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#6fc0f5", "#ffe9c8"], fog: [60, 150], fov: 44, sun: { dir: [-10, 20, 8], area: 30, power: 2.3, color: "#ffeccc" }, ambient: { sky: "#fff4e4", ground: "#b89878", power: 1.1 }, bloom: 0.12, threshold: 1.35, clouds: 0 });
  const st = v.st, pad = new Pad(), pops = new Bits(), town = new THREE.Group(), drop: { dispose(): void }[] = [], r = seeded(77);
  st.scene.add(town);
  const road = (i: number) => i * B - EDGE;
  // Ground: one painted tile per block, with the road along two of its sides.
  const tile = tex(512, 512, (g) => {
    const u = 512 / B, w = RW * 2 * u;
    g.fillStyle = "#d9c3a0";
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = i % 2 ? "rgba(255,240,210,.22)" : "rgba(120,80,40,.1)";
      g.fillRect((i * 97) % 512, (i * 61) % 512, 6, 6);
    }
    g.fillStyle = "#c9ced8";
    g.fillRect(0, 0, 512, w / 2 + 1.5 * u);
    g.fillRect(0, 512 - w / 2 - 1.5 * u, 512, 999);
    g.fillRect(0, 0, w / 2 + 1.5 * u, 512);
    g.fillRect(512 - w / 2 - 1.5 * u, 0, 999, 512);
    g.fillStyle = "#f4f6fa";
    g.fillRect(0, w / 2, 512, 4);
    g.fillRect(0, 508 - w / 2, 512, 4);
    g.fillRect(w / 2, 0, 4, 512);
    g.fillRect(508 - w / 2, 0, 4, 512);
    g.fillStyle = "#565b6b";
    g.fillRect(0, 0, 512, w / 2);
    g.fillRect(0, 512 - w / 2, 512, w / 2);
    g.fillRect(0, 0, w / 2, 512);
    g.fillRect(512 - w / 2, 0, w / 2, 512);
    g.fillStyle = "#ffd75e";
    for (let i = 0; i < 9; i++) {
      const a = w / 2 + 34 + i * ((512 - w - 68) / 8.4);
      for (const q of [0, 508]) {
        g.fillRect(a, q, 20, 4);
        g.fillRect(q, a, 4, 20);
      }
    }
    g.fillStyle = "#f4f6fa";
    for (let i = 0; i < 6; i++) for (const q of [w / 2 + 8, 512 - w / 2 - 30]) for (const e of [0, 512 - w / 2]) {
      g.fillRect(q, e + 5 + i * (w / 12), 22, w / 24);
      g.fillRect(e + 5 + i * (w / 12), q, w / 24, 22);
    }
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.repeat.set(N, N);
  const gm = plain("#ffffff", { roughness: 0.95 });
  gm.map = tile;
  drop.push(tile, gm);
  const base = mesh(new THREE.PlaneGeometry(N * B, N * B), gm, false, true), out = mesh(new THREE.PlaneGeometry(700, 700), plain("#a8c86a"), false, true);
  base.rotation.x = out.rotation.x = -Math.PI / 2;
  out.position.y = -0.06;
  town.add(base, out);
  const solid: { x0: number; x1: number; z0: number; z1: number }[] = [];
  /** One house with a shop below: windows, awning, roof tank, washing line. */
  function house(x: number, z: number, w: number, d: number, fl: number, face: number, k: number) {
    const H = 2.6 + fl * 2.1, c = WALLS[k % WALLS.length], tr = TRIMS[k % TRIMS.length], p: THREE.BufferGeometry[] = [box(w, H, d, c, [0, H / 2, 0]), box(w + 0.35, 0.28, d + 0.35, tr, [0, H, 0]), box(w + 0.2, 0.18, d + 0.2, "#ffffff", [0, 2.6, 0]), box(w - 0.8, 1.9, 0.1, "#4a3a48", [0, 1.05, d / 2 + 0.02])];
    for (let f = 0; f < fl; f++) for (const q of [-0.27, 0.27]) {
      p.push(box(w * 0.26, 1.15, 0.1, "#ffffff", [q * w, 3.8 + f * 2.1, d / 2 + 0.03]), box(w * 0.2, 0.95, 0.13, f % 2 ? "#5a88b0" : "#3f6a90", [q * w, 3.8 + f * 2.1, d / 2 + 0.04]), box(0.1, 1.05, d * 0.22, "#3f6a90", [w / 2, 3.8 + f * 2.1, q * d]), box(0.1, 1.05, d * 0.22, "#3f6a90", [-w / 2, 3.8 + f * 2.1, q * d]));
      if ((k + f) % 3 === 0) p.push(box(w * 0.34, 0.1, 0.7, tr, [q * w, 3.1 + f * 2.1, d / 2 + 0.35]), box(w * 0.34, 0.45, 0.07, "#ffffff", [q * w, 3.4 + f * 2.1, d / 2 + 0.68]));
    }
    for (let s = 0; s < 6; s++) p.push(box((w - 0.4) / 6, 0.09, 1.5, s % 2 ? "#ffffff" : tr, [-(w - 0.4) / 2 + ((s + 0.5) * (w - 0.4)) / 6, 2.15, d / 2 + 0.65], [0.38, 0, 0]));
    p.push(...["#ff6a4e", "#ffc42e", "#5fc84a", "#ff8ac0"].map((q, i) => soft(0.5, 0.4, 0.5, 0.1, q, [(i - 1.5) * 0.75, 0.3, d / 2 + 0.75])));
    if (k % 3 === 0) p.push(cyl(0.6, 0.6, 1.1, 12, "#26262e", [w * 0.22, H + 0.9, -d * 0.2]), box(1, 0.2, 1, "#8a8f9f", [w * 0.22, H + 0.3, -d * 0.2]));
    else if (k % 3 === 1) p.push(...[0, 1, 2, 3].map((i) => box(0.5, 0.7, 0.04, ["#ff5a7a", "#4fb0ff", "#ffe27a", "#ffffff"][i], [(i - 1.5) * 0.7, H + 0.85, 0])), box(3.2, 0.03, 0.03, "#ffffff", [0, H + 1.2, 0]));
    else p.push(paint(new THREE.SphereGeometry(w * 0.24, 16, 8, 0, TAU, 0, Math.PI / 2), "#ffffff", [0, H + 0.1, 0]), cyl(0.05, 0.05, 1, 6, "#ffc42e", [0, H + w * 0.24 + 0.4, 0]));
    const g = bake(p);
    g.rotateY(face).translate(x, 0, z);
    return g;
  }
  const signs: [number, number, number, number][] = [];
  {
    const parts: THREE.BufferGeometry[] = [];
    for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
      const cx = road(bx) + B / 2, cz = road(bz) + B / 2, lot = B / 2 - RW - 1.7, kind = (bx * 3 + bz * 5) % 9;
      if (kind === 4) {
        // A garden with a white temple
        parts.push(box(lot * 2, 0.16, lot * 2, "#7cc552", [cx, 0.04, cz]), soft(6.4, 0.6, 6.4, 0.1, "#e8dcc4", [cx, 0.3, cz]), box(4.4, 3.4, 4.4, "#fff6e6", [cx, 2.2, cz]), box(1.3, 2.2, 0.2, "#8a4a2a", [cx, 1.6, cz + 2.2]));
        for (let k = 0; k < 6; k++) parts.push(cyl(2.1 - k * 0.32, 2.4 - k * 0.32, 0.9, 12, k % 2 ? "#ffb04a" : "#ff8a3a", [cx, 4.3 + k * 0.85, cz]));
        parts.push(ball(0.5, "#ffd23f", [cx, 9.5, cz]), cyl(0.05, 0.05, 1.6, 5, "#8a5a34", [cx, 10.4, cz]), box(0.9, 0.5, 0.05, "#ff7a2e", [cx + 0.45, 10.9, cz]));
        for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(treeGeo(a > 0 ? "#4fbf5b" : "#7ac84a", "#3da34c").scale(1.9, 1.9, 1.9).translate(cx + a * 5, 0, cz + b * 5));
        solid.push({ x0: cx - 3.2, x1: cx + 3.2, z0: cz - 3.2, z1: cz + 3.2 });
        continue;
      }
      let k = bx * 7 + bz * 3;
      for (const s of [-1, 1]) for (const q of [-1, 1]) {
        const w = lot - 0.15, x = cx + (s * lot) / 2, z = cz + (q * lot) / 2, fl = 1 + Math.floor(r() * 1.7), face = [0, Math.PI, Math.PI / 2, -Math.PI / 2][q > 0 ? (s > 0 && k % 2 ? 2 : 0) : s < 0 && k % 2 ? 3 : 1];
        parts.push(house(x, z, w, w, fl, face, k));
        signs.push([x + Math.sin(face) * (w / 2 + 0.14), z + Math.cos(face) * (w / 2 + 0.14), face, k % SHOPS.length]);
        k += 5;
      }
      solid.push({ x0: cx - lot, x1: cx + lot, z0: cz - lot, z1: cz + lot });
      for (let q = 0; q < 2; q++) {
        const a = Math.floor(r() * 4), o = (r() - 0.5) * lot, e = lot + 0.9, px = cx + (a < 2 ? (a ? e : -e) : o), pz = cz + (a < 2 ? o : a === 2 ? e : -e);
        parts.push(cyl(0.12, 0.17, 1.6, 7, "#7a5230", [px, 0.8, pz]), ball(0.95, q ? "#4fb04a" : "#6cc24e", [px, 2.3, pz], [1, 0.95, 1], 12), ball(0.6, "#7fd05a", [px + 0.4, 2.9, pz], [1, 1, 1], 10));
      }
      parts.push(cyl(0.07, 0.09, 4.4, 7, "#4a5068", [cx - lot - 1.1, 2.2, cz - lot - 1.1]), box(0.9, 0.1, 0.14, "#4a5068", [cx - lot - 1.5, 4.35, cz - lot - 1.1]), ball(0.2, "#fff3b0", [cx - lot - 1.9, 4.2, cz - lot - 1.1]));
    }
    // Strings of paper flags across the streets
    for (let i = 0; i < 26; i++) {
      const ax = i % 2, a = road(1 + Math.floor(r() * (N - 1))), b = -EDGE + 8 + r() * (N * B - 16);
      for (let k = 0; k < 11; k++) {
        const o = (k - 5) * 1.05, y = 5.6 - (1 - (o / 5.5) ** 2) * 0.9, q = paint(new THREE.ConeGeometry(0.3, 0.62, 3), ["#ff5a4e", "#ffc42e", "#3cb878", "#4f8fff", "#ff7ac0"][k % 5], [0, 0, 0], [Math.PI, 0, 0], [1, 1, 0.15]);
        if (ax) q.rotateY(Math.PI / 2);
        q.translate(ax ? b : a + o, y, ax ? a + o : b);
        parts.push(q);
      }
    }
    for (let i = 0; i < 60; i++) {
      const s = i % 4, o = -EDGE - 20 + r() * (N * B + 40), e = EDGE + RW + 5 + r() * 14, x = s < 2 ? o : s === 2 ? e : -e, z = s < 2 ? (s ? e : -e) : o;
      parts.push(i % 4 ? treeGeo("#4fbf5b", "#3da34c").scale(2.4, 2.4, 2.4).translate(x, 0, z) : rock(1.4, "#b0a898", [x, 0.4, z], [i, 0, 0]));
    }
    for (const s of [-1, 1]) parts.push(box(N * B + RW * 2, 0.06, RW, "#565b6b", [0, -0.01, s * (EDGE + RW / 2)]), box(RW, 0.06, N * B + RW * 2, "#565b6b", [s * (EDGE + RW / 2), -0.01, 0]), box(N * B + RW * 2 + 1, 0.8, 0.5, "#f0e0c0", [0, 0.4, s * (EDGE + RW + 0.3)]), box(0.5, 0.8, N * B + RW * 2 + 1, "#f0e0c0", [s * (EDGE + RW + 0.3), 0.4, 0]));
    town.add(mesh(bake(parts.map((g) => (g.index ? g.toNonIndexed() : g))), mat.solid, true, true));
  }
  const signT = tex(512, 768, (g) => SHOPS.forEach((s, i) => {
    g.fillStyle = TRIMS[i % TRIMS.length];
    g.fillRect(0, i * 64, 512, 64);
    g.strokeStyle = "#ffe9b0";
    g.lineWidth = 6;
    g.strokeRect(4, i * 64 + 4, 504, 56);
    label(g, s, 256, i * 64 + 34, 44, "#fff6dc", "rgba(0,0,0,.25)");
  })), signM = new THREE.MeshBasicMaterial({ map: signT });
  drop.push(signT, signM);
  {
    const pos: number[] = [], uv: number[] = [];
    for (const [x, z, f, k] of signs) {
      const w = 2.5, c = Math.cos(f), s = Math.sin(f), y0 = 2.68, y1 = 3.18, a = 1 - (k + 1) / 12, b = 1 - k / 12;
      for (const [o, y, p, q] of [[-w, y0, 0, a], [w, y0, 1, a], [w, y1, 1, b], [-w, y0, 0, a], [w, y1, 1, b], [-w, y1, 0, b]]) {
        pos.push(x + c * o, y, z - s * o);
        uv.push(p, q);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    town.add(new THREE.Mesh(g, signM));
  }
  const ride = new THREE.Group(), seat = mesh(bake([soft(0.5, 0.56, 0.36, 0.14, "#ff5fa0", [0, 1.1, 0.5]), ball(0.25, "#c98a5a", [0, 1.56, 0.48], [1, 1, 1], 14), paint(new THREE.SphereGeometry(0.28, 14, 9, 0, TAU, 0, 1.6), "#2a1c20", [0, 1.59, 0.5])]), mat.solid);
  st.scene.add(ride);
  let body: THREE.Mesh | null = null, skin = "";
  function dress() {
    if (body) {
      ride.remove(body);
      body.geometry.dispose();
    }
    const [a, b, d] = SKIN[h.skin] ?? SKIN.classic, wheel = (x: number, z: number) => [cyl(0.34, 0.34, 0.2, 18, "#26242e", [x, 0.34, z], [0, 0, Math.PI / 2]), cyl(0.17, 0.17, 0.22, 12, "#e0e4ee", [x, 0.34, z], [0, 0, Math.PI / 2])];
    body = mesh(bake([
      soft(1.5, 0.62, 1.9, 0.2, b, [0, 0.72, 0.42]), soft(1.05, 0.62, 1.2, 0.26, b, [0, 0.72, -0.85]), box(1.54, 0.12, 1.92, a, [0, 0.95, 0.42]), soft(1.62, 0.2, 2.5, 0.1, a, [0, 2.06, 0.2]), soft(1.5, 0.5, 2.1, 0.22, a, [0, 2.06, 0.3]), box(1.48, 0.9, 0.08, a, [0, 1.5, 1.34]), box(0.7, 0.36, 0.1, "#9fd0e8", [0, 1.62, 1.36]),
      ...[-1, 1].flatMap((s) => [box(0.07, 1.1, 0.07, d, [s * 0.72, 1.5, 1.28]), box(0.07, 1.16, 0.07, d, [s * 0.66, 1.48, -0.86], [-0.14, 0, 0]), box(0.05, 0.05, 1.4, d, [s * 0.74, 1.2, 0.5]), ...wheel(s * 0.74, 0.92), ball(0.1, "#fff3b0", [s * 0.3, 0.92, -1.42]), box(0.2, 0.12, 0.05, "#ff3b3b", [s * 0.56, 0.72, 1.37]), box(0.26, 0.16, 0.04, "#4a5068", [s * 0.86, 1.42, -0.86])]),
      box(1.28, 0.76, 0.05, "#bfe4f5", [0, 1.56, -0.94], [-0.14, 0, 0]), ...wheel(0, -1.05), soft(0.46, 0.34, 0.62, 0.15, a, [0, 0.66, -1.16]), ball(0.15, "#fff6c8", [0, 0.98, -1.46]),
      // Driver in khaki, and tassels for luck
      soft(0.5, 0.56, 0.34, 0.14, "#d8b878", [0, 1.08, -0.28]), ball(0.25, "#a8683c", [0, 1.52, -0.3], [1, 1, 1], 14), paint(new THREE.SphereGeometry(0.28, 14, 9, 0, TAU, 0, 1.5), "#1f1a22", [0, 1.55, -0.28]), box(0.3, 0.05, 0.05, "#1f1a22", [0, 1.44, -0.54]), soft(1.3, 0.34, 0.5, 0.1, "#7a2f3a", [0, 0.98, 0.62]),
      ...[-2, -1, 0, 1, 2].map((i) => ball(0.07, i % 2 ? "#ffc42e" : "#ff5a7a", [i * 0.28, 1.86, -1.02])),
    ]), mat.gloss);
    ride.add(body, seat);
  }
  const KINDS: [CarKind, string][] = [["sedan", "#f5f5f7"], ["taxi", "#ffc42e"], ["van", "#4fa0e8"], ["suv", "#d8483e"], ["truck", "#ff8a3a"]], packs = KINDS.map(([k, c]) => new Many(st.scene, carGeo(k, c, "#ffffff"), mat.gloss, 14)), cowM = new Many(st.scene, bake([soft(0.8, 0.75, 1.6, 0.28, "#fff8ec", [0, 1, 0]), ball(0.32, "#c98a5a", [0.28, 1.1, 0.2], [0.5, 0.8, 1]), ball(0.28, "#c98a5a", [-0.3, 1.15, -0.3], [0.5, 0.8, 1]), soft(0.42, 0.44, 0.6, 0.16, "#fff8ec", [0, 1.45, -1.02]), soft(0.34, 0.24, 0.2, 0.08, "#ffb8b0", [0, 1.34, -1.34]), ...[-1, 1].flatMap((s) => [box(0.18, 0.72, 0.2, "#f0e4d0", [s * 0.26, 0.36, 0.55]), box(0.18, 0.72, 0.2, "#f0e4d0", [s * 0.26, 0.36, -0.5]), paint(new THREE.ConeGeometry(0.06, 0.34, 6), "#8a6a4a", [s * 0.18, 1.78, -0.96], [0, 0, -s * 0.4]), ball(0.05, "#1a1420", [s * 0.18, 1.52, -1.3])]), paint(new THREE.TorusGeometry(0.3, 0.07, 7, 16), "#ff8a2e", [0, 1.28, -0.74], [0.5, 0, 0])]), mat.solid, 12), person = new Many(st.scene, bake([soft(0.56, 0.9, 0.38, 0.18, "#ffffff", [0, 0.86, 0]), soft(0.6, 0.5, 0.42, 0.14, "#f0e8f5", [0, 0.3, 0]), ball(0.26, "#c98a5a", [0, 1.56, 0], [1, 1, 1], 14), paint(new THREE.SphereGeometry(0.29, 14, 9, 0, TAU, 0, 1.55), "#241820", [0, 1.59, 0.03]), cyl(0.07, 0.07, 0.6, 7, "#c98a5a", [0.36, 1.4, 0], [0, 0, -0.5])]), mat.solid, 8), beam = new Many(st.scene, new THREE.CylinderGeometry(1, 1, 1, 30, 1, true), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), 8, false), ringM = new Many(st.scene, new THREE.RingGeometry(0.84, 1, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, depthWrite: false }), 8, false), skid = new Many(st.scene, new THREE.PlaneGeometry(0.16, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#2b2b36", transparent: true, opacity: 0.35, depthWrite: false }), 160, false), arrow = mesh(bake([paint(new THREE.ConeGeometry(0.42, 0.9, 4), "#fff", [0, 0, -0.7], [-Math.PI / 2, 0, 0], [1, 1, 0.5]), box(0.28, 0.2, 0.9, "#fff")]), light("#ffe27a"), false);
  st.scene.add(arrow);
  let x = 0, z = 0, a = 0, vx = 0, vz = 0, t = 0, clock = 60, cars: Auto[] = [], cows: Cow[] = [], riders: Rider[] = [], on: Rider | null = null, fare = 0, trips = 0, streak = 0, marks: { x: number; z: number; a: number }[] = [], markT = 0, bump = 0, near = 0, camX = 0, camZ = 0, smile = 1, off = { x: 0, y: 0, z: 0 }, tilt = 0, msgT = 0, path: [number, number][] = [], pathT = 0, stuck = 0, nearT = 0;
  const wrap = (q: number) => ((((q + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  function kerb(farFrom?: [number, number], min = 30, max = 999): [number, number, number] {
    for (let n = 0; n < 200; n++) {
      const i = Math.floor(rand(0, N + 1)), o = (Math.floor(rand(0, N)) + 0.5) * B - EDGE + rand(-4, 4), s = Math.random() < 0.5 ? -1 : 1, along = Math.random() < 0.5, e = road(i) + s * (RW - 1.5);
      if (Math.abs(road(i) + s * RW) > EDGE) continue;
      const p: [number, number] = along ? [e, o] : [o, e];
      if (farFrom) {
        const d = Math.abs(p[0] - farFrom[0]) + Math.abs(p[1] - farFrom[1]);
        if (d < min || d > max) continue;
      }
      return [...p, along ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : s > 0 ? Math.PI : 0];
    }
    return [road(3) + RW - 1.5, B / 2, -Math.PI / 2];
  }
  function hail() {
    const [px, pz, s] = kerb([x, z], 14, 70), q = Math.min(150, 40 + trips * 7), [tx, tz] = kerb([px, pz], q * 0.6, q);
    riders.push({ x: px, z: pz, side: s, name: pick(FOLK), to: [tx, tz], col: pick(["#ff5fa0", "#ffc42e", "#4f8fff", "#3cb878", "#a05bff", "#ff8a3a"]), dist: Math.abs(tx - px) + Math.abs(tz - pz), wave: rand(0, 6) });
  }
  /** Cars keep left and turn at random where roads meet. */
  function traffic(c: Auto, dt: number) {
    const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0], fx = DX[c.dir], fz = DZ[c.dir], lane = RW * 0.48;

    let go = 7.5;
    for (const o of cars) if (o !== c) {
      const q = (o.x - c.x) * fx + (o.z - c.z) * fz, s = Math.abs((o.x - c.x) * fz - (o.z - c.z) * fx);
      if (q > 0 && q < 6 && s < 1.5) go = Math.min(go, (q - 4.2) * 2);
    }
    const q = (x - c.x) * fx + (z - c.z) * fz, s = Math.abs((x - c.x) * fz - (z - c.z) * fx);
    if (q > 0 && q < 7 && s < 1.9) {
      go = 0;
      if (c.honk <= 0 && Math.hypot(vx, vz) < 3) {
        c.honk = 2.5;
        h.sound.tone(390, 0.16, { type: "square", vol: 0.05 });
      }
    }
    for (const w of cows) if ((w.x - c.x) * fx + (w.z - c.z) * fz > 0 && Math.hypot(w.x - c.x, w.z - c.z) < 5.5) go = 0;
    c.honk -= dt;
    c.v += (Math.max(0, go) - c.v) * ease(4, dt);
    const was = fx ? c.x : c.z;
    c.x += fx * c.v * dt;
    c.z += fz * c.v * dt;
    const now = fx ? c.x : c.z, sgn = fx || fz;
    // Turn points sit where the new lane begins.
    for (let i = 0; i <= N; i++) {
      const line = road(i);

      if ((was - line) * sgn < 0 && (now - line) * sgn >= 0) {
        const opts = [c.dir, (c.dir + 1) % 4, (c.dir + 3) % 4].filter((d) => {
          const nx = c.x + DX[d] * B * 0.6, nz = c.z + DZ[d] * B * 0.6;
          return Math.abs(nx) < EDGE + 2 && Math.abs(nz) < EDGE + 2;
        });
        const d = opts.length ? pick(opts) : (c.dir + 2) % 4, jx = fx ? line : Math.round((c.x + EDGE) / B) * B - EDGE, jz = fz ? line : Math.round((c.z + EDGE) / B) * B - EDGE;
        if (d !== c.dir) {
          c.dir = d;
          c.x = jx + DZ[d] * lane;
          c.z = jz - DX[d] * lane;
        }
        break;
      }
    }
    // Ease onto the left lane of the new road
    const nx = DX[c.dir], nz = DZ[c.dir], rx = Math.round((c.x + EDGE) / B) * B - EDGE, rz = Math.round((c.z + EDGE) / B) * B - EDGE;
    if (nx) c.z += (rz - nx * lane - c.z) * ease(6, dt);
    else c.x += (rx + nz * lane - c.x) * ease(6, dt);
    c.a += wrap(Math.atan2(-nx, -nz) - c.a) * ease(7, dt);
  }
  /** Shortest way along the streets, for the arrow's distance and the demo driver. */
  function route(tx: number, tz: number) {
    const gi = (q: number) => clamp(Math.round((q + EDGE) / B), 0, N), out: [number, number][] = [], sx = gi(x), sz = gi(z);
    let ex = gi(tx), ez = gi(tz);
    const vert = Math.abs(tx - road(gi(tx))) < RW;
    if (vert) ez = clamp(tz > z ? Math.floor((tz + EDGE) / B) : Math.ceil((tz + EDGE) / B), 0, N);
    else ex = clamp(tx > x ? Math.floor((tx + EDGE) / B) : Math.ceil((tx + EDGE) / B), 0, N);
    const meV = Math.abs(x - road(sx)) < RW * 1.1;
    let cx = sx, cz = sz;
    if (meV) cz = clamp(ez > (z + EDGE) / B ? Math.ceil((z + EDGE) / B - 0.15) : Math.floor((z + EDGE) / B + 0.15), 0, N);
    else cx = clamp(ex > (x + EDGE) / B ? Math.ceil((x + EDGE) / B - 0.15) : Math.floor((x + EDGE) / B + 0.15), 0, N);
    const sameV = meV && vert && sx === gi(tx), sameH = !meV && !vert && sz === gi(tz);
    if (sameV || sameH) return [[tx, tz]] as [number, number][];
    out.push([road(cx), road(cz)]);
    if (meV) {
      if (cz !== ez) out.push([road(cx), road(ez)]);
      if (cx !== ex) out.push([road(ex), road(ez)]);
    } else {
      if (cx !== ex) out.push([road(ex), road(cz)]);
      if (cz !== ez) out.push([road(ex), road(ez)]);
    }
    out.push([tx, tz]);
    return out;
  }
  return {
    reset() {
      if (skin !== h.skin || !body) dress();
      skin = h.skin;
      x = road(3) - RW * 0.48;
      z = 4;
      a = 0;
      vx = vz = t = fare = trips = streak = bump = near = tilt = msgT = pathT = stuck = nearT = 0;
      clock = 45;
      smile = 1;
      on = null;
      marks = [];
      riders = [];
      path = [];
      pops.list = [];
      pad.reset();
      cars = Array.from({ length: 30 }, (_, i) => {
        const dir = i % 4, DX = [0, 1, 0, -1][dir], DZ = [-1, 0, 1, 0][dir], l = road(Math.floor(rand(0, N + 1))), o = rand(-EDGE + 6, EDGE - 6);
        return { x: DX ? o : l + DZ * RW * 0.48, z: DZ ? o : l - DX * RW * 0.48, a: Math.atan2(-DX, -DZ), v: 6, k: i % KINDS.length, dir, honk: rand(0, 3) };
      }).filter((c) => Math.hypot(c.x - x, c.z - z) > 12);
      cows = Array.from({ length: 7 }, () => {
        const [cx, cz, s] = kerb([x, z], 24);
        return { x: cx, z: cz, a: s + 1.5, t: rand(0, 9) };
      });
      for (let i = 0; i < 4; i++) hail();
      camX = x;
      camZ = z;
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      pops.update(dt);
      bump = Math.max(0, bump - dt);
      near = Math.max(0, near - dt);
      nearT -= dt;
      msgT -= dt;
      const i = h.input, sp = Math.hypot(vx, vz);
      let mx = 0, mz = 0;
      if (h.auto || h.phase === "ready") {
        const goal = on ? on.to : riders.length ? ([...riders].sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]) : null, g: [number, number] | null = goal ? (Array.isArray(goal) ? goal : [goal.x, goal.z]) : null;
        if (g && ((pathT -= dt) <= 0 || !path.length)) {
          path = route(...g);
          pathT = 1.5;
        }
        while (path.length > 1 && Math.hypot(path[0][0] - x, path[0][1] - z) < 4.6) path.shift();
        if (path.length && g) {
          const [px, pz] = path[0], d = Math.hypot(px - x, pz - z), ex = (px - x) / (d || 1), ez = (pz - z) / (d || 1), last = path.length === 1, lx = last ? 0 : ez * RW * 0.45, lz = last ? 0 : -ex * RW * 0.45;
          const qx = px + lx - x, qz = pz + lz - z, l = Math.hypot(qx, qz) || 1;
          let slow = last ? clamp(d / 9, 0.18, 1) : clamp(d / 11, 0.5, 1);
          for (const c of cars) if (Math.hypot(c.x - x - ex * 3.5, c.z - z - ez * 3.5) < 2.6) slow = Math.min(slow, 0.25);
          stuck = sp < 1.2 ? stuck + dt : 0;
          if (last && d < 2.2) slow = 0;
          mx = (qx / l) * slow;
          mz = (qz / l) * slow;
          if (stuck > 1.6) {
            mx = ez * 0.9 - ex * 0.5;
            mz = -ex * 0.9 - ez * 0.5;
            if (stuck > 2.3) stuck = 0;
          }
        }
      } else {
        pad.read(i, h.w);
        mx = pad.x;
        mz = pad.y;
        if (!i.touch && !mx && !mz && i.down) {
          const p = v.at(x, 0.5, z), dx = i.x - p.x, dy = (i.y - p.y) * 1.3, d = Math.hypot(dx, dy);
          if (d > 14) {
            mx = (dx / d) * Math.min(1, d / 90);
            mz = (dy / d) * Math.min(1, d / 90);
          }
        }
      }
      const l = Math.hypot(mx, mz);
      let turn = 0;
      if (l > 0.12) {
        const e = wrap(Math.atan2(-mx, -mz) - a);
        turn = clamp(e * 7, -4.4, 4.4) * clamp(sp / 4 + 0.35, 0, 1);
        a += turn * dt;
        const push = 19 * Math.min(1, l) * (Math.abs(e) > 2.3 && sp > 4 ? -0.5 : Math.max(0.25, Math.cos(e)));
        vx -= Math.sin(a) * push * dt;
        vz -= Math.cos(a) * push * dt;
      } else {
        vx *= Math.exp(-2.6 * dt);
        vz *= Math.exp(-2.6 * dt);
      }
      // Three wheels and little grip: it slides a bit when you throw it into a corner.
      const sx = Math.cos(a), sz = -Math.sin(a), side = vx * sx + vz * sz, grip = 1 - Math.exp(-5.2 * dt);
      vx = (vx - sx * side * grip) * Math.exp(-1.15 * dt);
      vz = (vz - sz * side * grip) * Math.exp(-1.15 * dt);
      if (Math.abs(side) > 3.2 && (markT -= dt) < 0) {
        markT = 0.035;
        for (const q of [-1, 1]) marks.push({ x: x + sx * q * 0.74 + Math.sin(a) * 0.9, z: z + sz * q * 0.74 + Math.cos(a) * 0.9, a });
        if (marks.length > 150) marks.splice(0, 2);
        st.bits.one(x + Math.sin(a), 0.3, z + Math.cos(a), rand(-1, 1), 1, rand(-1, 1), "#e8dcc8", 0.5, 0.5, 0, 1.5);
      }
      x += vx * dt;
      z += vz * dt;
      tilt += (clamp(-turn * sp * 0.006, -0.3, 0.3) - tilt) * ease(8, dt);
      const knock = (nx: number, nz: number, k: number) => {
        const q = vx * nx + vz * nz;
        if (q >= 0) return;
        vx -= nx * q * (1 + k);
        vz -= nz * q * (1 + k);
        if (q < -5 && bump <= 0) {
          bump = 0.6;
          st.shake = Math.min(0.35, -q * 0.02);
          h.sound.thud(Math.min(1, -q / 12));
          st.bits.burst(x - nx, 0.7, z - nz, ["#ffffff", "#ffc42e", "#ff8a3a"], 12, 5, 0.22, 0.6);
          if (on) {
            smile = Math.max(0, smile - 0.22);
            pops.text(h.w / 2, h.h * 0.4, pick(["Arey!", "Slowly!", "Careful!", "My chai!"]), "#ffb0a0", 24);
          }
        }
      };
      const R = 0.95;
      for (const b of solid) {
        const nx = clamp(x, b.x0, b.x1), nz = clamp(z, b.z0, b.z1), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
        if (d < R && d > 0) {
          x = nx + (dx / d) * R;
          z = nz + (dz / d) * R;
          knock(dx / d, dz / d, 0.3);
        }
      }
      const lim = EDGE + RW - 1;
      if (Math.abs(x) > lim) {
        x = Math.sign(x) * lim;
        knock(-Math.sign(x), 0, 0.3);
      }
      if (Math.abs(z) > lim) {
        z = Math.sign(z) * lim;
        knock(0, -Math.sign(z), 0.3);
      }
      for (const c of cars) {
        traffic(c, dt);
        const fx = Math.sin(c.a), fz = Math.cos(c.a), q = clamp((x - c.x) * fx + (z - c.z) * fz, -1.1, 1.1), dx = x - c.x - fx * q, dz = z - c.z - fz * q, d = Math.hypot(dx, dz), big = c.k > 1 ? 1.15 : 0.95;
        if (d < R + big && d > 0) {
          x += (dx / d) * (R + big - d);
          z += (dz / d) * (R + big - d);
          knock(dx / d, dz / d, 0.55);
          c.v *= 0.2;
        } else if (d < R + big + 0.8 && sp > 9.5 && nearT < 0 && !bump) {
          nearT = 1.2;
          near = 0.8;
          fare += 5;
          h.score(fare);
          pops.text(h.w / 2, h.h * 0.34, "Close one! +5", "#7fe0ff", 20);
          h.sound.whoosh();
        }
      }
      for (const c of cows) {
        c.t += dt;
        const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz);
        if (d < 1.9 && d > 0) {
          x = c.x + (dx / d) * 1.9;
          z = c.z + (dz / d) * 1.9;
          if (bump <= 0 && sp > 4) h.sound.tone(150, 0.5, { type: "sawtooth", vol: 0.12, to: 105 });
          knock(dx / d, dz / d, 0.4);
        }
      }
      if (h.phase === "play") clock -= dt;
      const still = sp < 5.5;
      if (!on) {
        for (const q of riders) if (Math.hypot(q.x - x, q.z - z) < 4 && still) {
          on = q;
          smile = 1;
          riders = riders.filter((o) => o !== q);
          path = [];
          clock = Math.min(75, clock + 3);
          h.toast(`${q.name} hops in`);
          h.sound.coin(4);
          break;
        }
      } else if (Math.hypot(on.to[0] - x, on.to[1] - z) < 4.2 && still) {
        trips++;
        streak = smile > 0.75 ? streak + 1 : 0;
        const pay = Math.round((20 + on.dist * 0.55) * (0.6 + smile * 0.6) * (1 + Math.min(1, streak * 0.1))), more = clamp(8 + on.dist * 0.13 - trips * 0.25, 6, 22);
        fare += pay;
        clock = Math.min(75, clock + more);
        h.score(fare);
        h.coin(2);
        pops.text(h.w / 2, h.h * 0.36, `₹${pay}   +${more.toFixed(0)} s`, "#ffe27a", 32);
        h.toast(smile > 0.95 ? "Best ride ever!" : smile > 0.6 ? "Thank you!" : "Never again...");
        st.bits.burst(x, 2, z, ["#ffc42e", "#ffe27a", "#ffffff"], 30, 6, 0.24, 0.9);
        h.sound.winner();
        on = null;
        path = [];
      }
      riders = riders.filter((q) => Math.hypot(q.x - x, q.z - z) < 110);
      while (riders.length < 4) hail();
      if (clock <= 0 && h.phase === "play") {
        clock = 0;
        h.over(`₹${fare} from ${trips} ${trips === 1 ? "ride" : "rides"}`);
      }
    },
    draw(dt) {
      ride.position.set(x, Math.abs(Math.sin(t * 22)) * 0.025 * Math.min(1, Math.hypot(vx, vz) / 5), z);
      ride.rotation.set(0, a, tilt + Math.sin(bump * 22) * bump * 0.12, "YXZ");
      seat.visible = !!on;
      packs.forEach((p) => p.start());
      for (const c of cars) packs[c.k].put(c.x, 0, c.z, c.a, 1.02);
      packs.forEach((p) => p.done());
      cowM.start();
      for (const c of cows) cowM.put(c.x, 0, c.z, c.a + Math.sin(c.t * 0.4) * 0.2, 1, 1 + Math.sin(c.t * 2) * 0.015, 1);
      cowM.done();
      person.start();
      beam.start();
      ringM.start();
      const spot = (px: number, pz: number, c: string, s = 2.6) => {
        beam.put(px, 2.4, pz, 0, s * 0.94, 4.8, s * 0.94, c);
        ringM.put(px, 0.06, pz, 0, s * (1 + Math.sin(t * 4) * 0.05), 1, s * (1 + Math.sin(t * 4) * 0.05), c);
      };
      if (on) spot(on.to[0], on.to[1], "#3cff9a", 3.2);
      else for (const q of riders) {
        person.put(q.x, Math.abs(Math.sin(t * 6 + q.wave)) * 0.22, q.z, q.side + Math.PI + Math.sin(t * 3 + q.wave) * 0.3, 1, 1, 1, q.col, 0, Math.sin(t * 9 + q.wave) * 0.1);
        spot(q.x, q.z, "#ffc42e", 2);
      }
      person.done();
      beam.done();
      ringM.done();
      skid.start();
      for (const m of marks) skid.put(m.x, 0.02, m.z, m.a);
      skid.done();
      const near1 = on ? { x: on.to[0], z: on.to[1] } : [...riders].sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
      arrow.visible = !!near1 && !h.clean && h.phase === "play";
      if (near1) {
        arrow.position.set(x, 3.6 + Math.sin(t * 5) * 0.1, z);
        arrow.rotation.y = Math.atan2(-(near1.x - x), -(near1.z - z));
        (arrow.material as THREE.MeshBasicMaterial).color.set(on ? "#3cff9a" : "#ffd23f");
      }
      const e = dt ? ease(4.5, dt) : 1;
      camX += (x + vx * 0.42 - camX) * e;
      camZ += (z + vz * 0.42 - camZ) * e;
      if (off.y) {
        v.cam.position.set(camX + off.x, off.y, camZ + off.z);
        v.cam.lookAt(camX, 0, camZ);
        v.cam.updateMatrixWorld();
      }
      st.sun.position.set(camX - 14, 30, camZ + 11);
      st.sun.target.position.set(camX, 0, camZ);
      st.sun.target.updateMatrixWorld();
      v.draw(dt, () => {
        const g = v.ov.g;
        pops.draw(g);
        if (h.clean || h.phase === "ready") return;
        if (near1) {
          const p = v.at(near1.x, 5.6, near1.z), d = Math.round(Math.hypot(near1.x - x, near1.z - z)), s = on ? `Drop ${on.name}` : "Pick up", w = 26 + s.length * 8.4, inside = p.ok && p.x > 40 && p.x < h.w - 40 && p.y > 130 && p.y < h.h - 60;
          const px = inside ? p.x : h.w / 2, py = inside ? p.y : 122;
          rr(g, px - w / 2, py - 15, w, 30, 15);
          g.fillStyle = on ? "#1fa860" : "#e09a10";
          g.fill();
          label(g, inside ? s : `${s}  ${d} m`, px, py + 1, inside ? 15 : Math.min(15, (w - 14) / ((s.length + 6) * 0.5)), "#ffffff", "");
        }
        const w = Math.min(260, h.w * 0.56);
        meter(v.ov, h.w / 2 - w / 2, 62, w, 18, clamp(clock / 75, 0, 1), clock < 10 ? (Math.sin(t * 12) > 0 ? "#ff5a4e" : "#ffb0a0") : "#3cb8ff");
        label(g, `${Math.ceil(clock)} s`, h.w / 2, 72, 14, "#ffffff", "rgba(20,16,40,.6)");
        if (on) {
          const px = h.w / 2 - 66, py = 88;
          disc(g, px + 8, py + 9, 10, "#ffd23f");
          g.strokeStyle = "#4a2a10";
          g.lineWidth = 2;
          g.beginPath();
          if (smile > 0.5) g.arc(px + 8, py + 9, 5, 0.3, 2.84);
          else g.arc(px + 8, py + 17, 5, 3.5, 5.9);
          g.stroke();
          disc(g, px + 4.5, py + 6, 1.5, "#4a2a10");
          disc(g, px + 11.5, py + 6, 1.5, "#4a2a10");
          meter(v.ov, px + 24, py + 3, 106, 12, smile, smile > 0.5 ? "#3cff9a" : "#ff8a4e");
        }
        if (h.input.touch && h.phase === "play") pad.draw(v.ov, h.input);
        else if (t < 5 && h.phase === "play" && !h.auto) label(g, "WASD, or hold the mouse where you want to go", h.w / 2, h.h - 26, Math.min(17, h.w / 28), "#ffffff");
      });
    },
    poster() {
      x = road(3) - 1.2;
      z = road(3) + 1.5;
      a = 0.5;
      vx = vz = 0;
      tilt = -0.14;
      on = { x: 0, z: 0, side: 0, name: "Asha", to: [99, 99], col: "#ff5fa0", dist: 40, wave: 0 };
      cars = cars.slice(0, 3);
      Object.assign(cars[0], { x: road(3) + 2.2, z: z - 7, a: Math.PI, k: 2 });
      Object.assign(cars[1], { x: road(3) - 2.3, z: z - 11, a: 0, k: 1 });
      Object.assign(cars[2], { x: road(3) + 7.5, z: road(3) - 2, a: Math.PI / 2, k: 3 });
      cows = [{ x: x - 3.3, z: z - 3.2, a: -0.9, t: 1 }];
      const own = { ...off };
      off = { x: 0, y: 0, z: 0 };
      const c = v.cam;
      c.clearViewOffset();
      c.fov = 42;
      c.updateProjectionMatrix();
      c.position.set(x - 2.6, 3.1, z - 7.2);
      c.lookAt(x + 0.6, 1.5, z + 1);
      for (let i = 0; i < 12; i++) marks.push({ x: x + 0.3 * i, z: z + 1 + i * 0.3, a: 0.8 });
      this.draw(0);
      off = own;
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const q = hh > w ? [8.5, 13] : [15, 9.5];
      v.fit([[-q[0], 0, -q[1]], [q[0], 0, -q[1]], [-q[0], 0, q[1]], [q[0], 0, q[1]]], [0, 2.5, 1], { top: 0, bottom: 0, side: 0 });
      v.cam.clearViewOffset();
      off = { x: 0, y: v.cam.position.y, z: v.cam.position.z };
    },
    destroy() {
      drop.forEach((q) => q.dispose());
      v.destroy();
    },
  };
}
