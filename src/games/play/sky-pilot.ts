import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, palmGeo, plain, rock, soft, slab, treeGeo } from "../kit/three";
import { Many, View } from "../kit/view";
import { Bits, label, rr } from "../kit/two";
import { INK, Pad, meter } from "../kit/hud";
import { TAU, clamp, ease, lerp, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 120, root: 45, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 4, 5, -1, 4, 2, -1, 4, -1, 2, 0, -1, 2, 1, -1] };

const PLANE: Record<string, [string, string, string]> = { red: ["#f0443a", "#ffffff", "#ffc42e"], sky: ["#2f8bff", "#ffe27a", "#ffffff"], mint: ["#1fc89a", "#ffffff", "#ff7ab8"], gold: ["#ffb81c", "#2b2440", "#ffffff"] };
interface Ring { x: number; y: number; z: number; yaw: number; pitch: number; r: number; boost: boolean; pop: number }
interface Isle { x: number; z: number; r: number; h: number }
interface Bal { x: number; y: number; z: number; c: string; p: number; gone: boolean }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#3f9ff5", "#d8f2ff"], fog: [90, 260], fov: 58, sun: { dir: [-12, 22, 8], area: 26, power: 2.3, color: "#fff2d8" }, ambient: { sky: "#eef8ff", ground: "#5a9ab8", power: 1.2 }, bloom: 0.16, threshold: 1.3, clouds: 26 });
  const st = v.st, pad = new Pad(true), pops = new Bits(), world = new THREE.Group(), SKIES = [["#3f9ff5", "#d8f2ff", "#2aa6d8"], ["#ff8a5a", "#ffe0a8", "#3a86b8"], ["#5a6ae0", "#ffc0e0", "#4a8ad0"]];
  st.scene.add(world);
  const seaM = plain("#2aa6d8", { roughness: 0.25, metalness: 0.1 }), sea = mesh(new THREE.PlaneGeometry(900, 900, 1, 1), seaM, false, true);
  sea.rotation.x = -Math.PI / 2;
  st.scene.add(sea);
  const wave = new Many(st.scene, new THREE.PlaneGeometry(1.8, 0.16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }), 170, false), cloud = new Many(st.scene, bake([ball(1.6, "#ffffff", [0, 0, 0], [1.2, 0.75, 1]), ball(1.2, "#ffffff", [1.6, -0.1, 0.2], [1.1, 0.7, 1]), ball(1.1, "#ffffff", [-1.6, -0.15, 0.1], [1.1, 0.7, 1]), ball(0.9, "#ffffff", [0.5, 0.7, -0.2])]), mat.solid, 60, false);
  const hoop = new Many(st.scene, paint(new THREE.TorusGeometry(1, 0.085, 12, 44), "#ffffff"), (() => {
    const m = light("#ffffff");
    m.color.multiplyScalar(1.25);
    return m;
  })(), 60), glowDisc = new Many(st.scene, new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), 4, false), balls = new Many(st.scene, bake([ball(0.9, "#ffffff", [0, 0, 0], [1, 1.2, 1], 20), paint(new THREE.ConeGeometry(0.15, 0.2, 7), "#ffffff", [0, -1.14, 0]), cyl(0.02, 0.02, 1.6, 4, "#f5f5f5", [0, -2, 0])]), mat.gloss, 60), trail = new Many(st.scene, new THREE.SphereGeometry(0.16, 7, 5), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }), 90, false);
  const plane = new THREE.Group(), prop = mesh(bake([box(1.9, 0.14, 0.05, "#3a3040"), box(0.14, 1.9, 0.05, "#3a3040"), paint(new THREE.ConeGeometry(0.17, 0.34, 12), "#ffc42e", [0, 0, -0.16], [-Math.PI / 2, 0, 0])]), mat.gloss, false), blur = new THREE.Mesh(new THREE.CircleGeometry(0.98, 30), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  prop.position.z = blur.position.z = -1.56;
  plane.add(prop, blur);
  st.scene.add(plane);
  const arrow = mesh(bake([paint(new THREE.ConeGeometry(0.28, 0.6, 4), "#ffffff", [0, 0, -0.5], [-Math.PI / 2, 0, 0]), box(0.16, 0.16, 0.6, "#ffffff")]), light("#ffe27a"), false);
  st.scene.add(arrow);
  let body: THREE.Mesh | null = null, skin = "", rings: Ring[] = [], isles: Isle[] = [], bals: Bal[] = [], puffs: [number, number, number, number][] = [], p = { x: 0, y: 9, z: 0 }, yaw = 0, pitch = 0, roll = 0, sp = 17, boost = 0, t = 0, clock = 30, at = 0, tail: [number, number, number][] = [], tailT = 0, ended = 0, won = false, combo = 0, bump = 0, score = 0, cx = 0, cy = 11, cz = 9, missed = 0, spare = 0;
  function dress() {
    if (body) {
      plane.remove(body);
      body.geometry.dispose();
    }
    const [a, b, c] = PLANE[h.skin] ?? PLANE.red, wing = (w: number, d: number, y: number, z: number) => soft(w, 0.12, d, 0.06, b, [0, y, z]);
    body = mesh(bake([
      paint(new THREE.CapsuleGeometry(0.42, 1.5, 8, 18), a, [0, 0, 0.05], [Math.PI / 2, 0, 0], [1, 1, 1.05]), cyl(0.46, 0.4, 0.34, 20, "#4a4058", [0, 0, -1.25], [Math.PI / 2, 0, 0]), paint(new THREE.ConeGeometry(0.4, 1.3, 16), a, [0, 0.02, 1.5], [Math.PI / 2, 0, 0]),
      wing(4.5, 0.95, -0.28, -0.32), wing(4.1, 0.85, 0.8, -0.42), ...[-1, 1].flatMap((s) => [box(0.06, 1.05, 0.06, "#7a5a3a", [s * 1.5, 0.26, -0.15]), box(0.06, 1.05, 0.06, "#7a5a3a", [s * 1.5, 0.26, -0.6]), box(0.05, 0.6, 0.05, "#7a5a3a", [s * 0.3, 0.55, -0.5]), box(0.62, 0.13, 0.97, a, [s * 1.96, -0.28, -0.32]), box(0.62, 0.13, 0.87, a, [s * 1.76, 0.8, -0.42]), cyl(0.2, 0.2, 0.13, 16, "#2b2438", [s * 0.44, -0.82, -0.55], [0, 0, Math.PI / 2]), box(0.06, 0.5, 0.08, "#4a4058", [s * 0.36, -0.55, -0.5], [0, 0, s * 0.3])]),
      soft(1.7, 0.09, 0.5, 0.04, b, [0, 0.1, 1.85]), slab([[1.55, 0.05], [2.15, 0.05], [2.15, 0.85], [1.85, 0.85]].map(([x, y]) => [x, y] as [number, number]), 0.1, 0.02, b).rotateY(-Math.PI / 2), box(0.12, 0.3, 0.3, a, [0, 0.55, 1.98]),
      // The pilot, goggles and scarf
      ball(0.27, "#f0c19a", [0, 0.62, 0.22], [1, 1, 1], 16), paint(new THREE.SphereGeometry(0.3, 16, 10, 0, 7, 0, 1.7), "#8a5a34", [0, 0.65, 0.24]), soft(0.42, 0.13, 0.1, 0.05, "#3a3040", [0, 0.69, -0.02]), paint(new THREE.TorusGeometry(0.2, 0.075, 7, 16), c, [0, 0.42, 0.24], [Math.PI / 2, 0, 0]), box(0.13, 0.05, 0.7, c, [0.1, 0.5, 0.75], [0.25, 0.25, 0]),
    ]), mat.gloss);
    plane.add(body);
  }
  const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  function build() {
    world.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    world.clear();
    const r = seeded(h.level * 71 + 3), L = h.level, n = 12 + Math.min(14, L), S = SKIES[Math.floor((L - 1) / 3) % 3];
    st.setSky(S[0], S[1]);
    seaM.color.set(S[2]);
    rings = [];
    isles = [];
    bals = [];
    let x = 0, y = 9, z = -34, a = 0;
    for (let i = 0; i < n; i++) {
      const turn = (r() - 0.5) * (0.5 + Math.min(0.95, L * 0.07)), up = clamp((r() - 0.5) * (4 + Math.min(10, L)), 5.5 - y, 24 - y);
      rings.push({ x, y, z, yaw: a, pitch: 0, r: Math.max(2.5, 3.9 - L * 0.09), boost: i % 5 === 3, pop: 0 });
      if (r() < 0.6) {
        const c = ["#ff5a6a", "#ffc42e", "#8a5bff", "#3cc98a", "#ff8ac8"][Math.floor(r() * 5)], k = 2 + Math.floor(r() * 2);
        for (let j = 0; j < k; j++) bals.push({ x: x - Math.sin(a) * 11 + (j - (k - 1) / 2) * 2.6, y: y + up * 0.4 + r() * 2, z: z - Math.cos(a) * 11, c, p: r() * 6, gone: false });
      }
      a += turn;
      const d = 23 + r() * 6;
      x -= Math.sin(a) * d;
      z -= Math.cos(a) * d;
      y += up;
    }
    // Every ring faces the middle of the line from the one before to the one after.
    rings.forEach((q, i) => {
      const b = rings[Math.max(0, i - 1)], c = rings[Math.min(n - 1, i + 1)];
      q.yaw = Math.atan2(b.x - c.x, b.z - c.z);
    });
    const parts: THREE.BufferGeometry[] = [], far = (px: number, pz: number) => Math.min(...rings.map((q) => Math.hypot(q.x - px, q.z - pz)));
    for (let i = 0, tries = 0; i < 26 && tries < 400; tries++) {
      const q = rings[Math.floor(r() * n)], side = (r() < 0.5 ? -1 : 1) * (10 + r() * 40), px = q.x + Math.cos(q.yaw) * side, pz = q.z - Math.sin(q.yaw) * side, rad = 4 + r() * 6;
      if (far(px, pz) < rad + 6 || isles.some((o) => Math.hypot(o.x - px, o.z - pz) < o.r + rad + 3)) continue;
      const kind = i % 4, hh = kind === 1 ? 9 + r() * 10 : 1.4;
      isles.push({ x: px, z: pz, r: rad, h: hh });
      parts.push(cyl(rad, rad + 1, 1.2, 22, "#f5e0a0", [px, 0, pz]), cyl(rad * 0.8, rad * 0.9, 0.9, 20, "#6cc64e", [px, 0.7, pz]));
      if (kind === 1) for (let k = 0; k < 3; k++) {
        const ph = hh * (1 - k * 0.27), ox = (k - 1) * rad * 0.34, oz = (k % 2) * rad * 0.3;
        parts.push(paint(new THREE.ConeGeometry(rad * (0.5 - k * 0.08), ph, 7), ["#8f86a8", "#a096b8", "#857c9f"][k], [px + ox, ph / 2 + 0.8, pz + oz], [0, k, 0]), paint(new THREE.ConeGeometry(rad * (0.5 - k * 0.08) * 0.36, ph * 0.36, 7), "#ffffff", [px + ox, ph * 0.83 + 0.8, pz + oz], [0, k, 0]));
      } else if (kind === 2) parts.push(cyl(0.9, 1.3, 7, 16, "#ffffff", [px, 4.4, pz]), cyl(1.06, 1.14, 1.3, 16, "#f0443a", [px, 4.2, pz]), cyl(0.93, 0.98, 1.2, 16, "#f0443a", [px, 6.9, pz]), cyl(1.2, 1.2, 0.25, 16, "#4a4058", [px, 8, pz]), cyl(0.7, 0.7, 0.9, 14, "#ffe27a", [px, 8.5, pz]), paint(new THREE.ConeGeometry(1.05, 0.9, 16), "#f0443a", [px, 9.4, pz]), soft(2, 1.3, 1.6, 0.1, "#fff3e0", [px + 2.3, 1.7, pz + 0.6]), paint(new THREE.ConeGeometry(1.65, 1, 4), "#e0703a", [px + 2.3, 2.85, pz + 0.6], [0, Math.PI / 4, 0]));
      for (let k = 0; k < 7; k++) {
        const b = r() * TAU, q2 = rad * (kind === 1 ? 0.78 : 0.3 + r() * 0.45), g = kind === 0 || k % 3 === 0 ? palmGeo() : treeGeo();
        parts.push(g.scale(1.25, 1.25, 1.25).rotateY(b).translate(px + Math.cos(b) * q2, 1, pz + Math.sin(b) * q2));
      }
      parts.push(rock(0.8, "#9a93ad", [px + rad * 0.9, 0.3, pz + 1], [i, 1, 0]));
      i++;
    }
    const last = rings[n - 1];
    // Checked arch at the finish
    for (const s of [-1, 1]) parts.push(cyl(0.4, 0.55, last.y + 7, 10, "#ffffff", [last.x + Math.cos(last.yaw) * s * 6, (last.y + 7) / 2, last.z - Math.sin(last.yaw) * s * 6]));
    for (let i = 0; i < 16; i++) for (let k = 0; k < 2; k++) parts.push(box(0.78, 0.78, 0.2, (i + k) % 2 ? "#1f1a2c" : "#ffffff", [0, 0, 0]).rotateY(last.yaw).translate(last.x + Math.cos(last.yaw) * (i - 7.5) * 0.78, last.y + 6 + k * 0.78, last.z - Math.sin(last.yaw) * (i - 7.5) * 0.78));
    world.add(mesh(bake(parts.map(flat)), mat.solid, true, true));
    puffs = Array.from({ length: 90 }, () => {
      const q = rings[Math.floor(r() * n)], a2 = r() * TAU, d = 16 + r() * 60;
      return [q.x + Math.cos(a2) * d, 10 + r() * 26, q.z + Math.sin(a2) * d, 1 + r() * 2.2] as [number, number, number, number];
    }).filter(([x, , z, s]) => far(x, z) > 9 + s * 4);
  }
  return {
    reset() {
      if (skin !== h.skin || !body) dress();
      skin = h.skin;
      build();
      p = { x: 0, y: 9, z: 0 };
      yaw = pitch = roll = boost = t = at = tailT = ended = combo = bump = score = missed = spare = 0;
      won = false;
      sp = 17;
      clock = 14;
      tail = [];
      pops.list = [];
      pad.reset();
      cx = 0;
      cy = 11;
      cz = 9;
      h.score(0);
      h.stat("");
      this.resize(h.w, h.h, st.r.getPixelRatio());
    },
    update(dt) {
      t += dt;
      pops.update(dt);
      bump = Math.max(0, bump - dt);
      const i = h.input, next = rings[at];
      let mx = 0, my = 0;
      if (ended > 0) {
        if ((ended -= dt) <= 0) {
          ended = -1;
          if (won) {
            const k = spare / rings.length;
            h.win(k > 1.1 && !missed ? 3 : k > 0.6 ? 2 : 1, missed ? `${rings.length - missed} of ${rings.length} rings` : "Every single ring!");
          } else h.over("Out of fuel");
        }
      }
      if (h.phase === "play" && !ended && !won) {
        if ((clock -= dt) <= 0) {
          clock = 0;
          ended = 1.4;
          h.sound.lose();
        }
      }
      if (h.auto || h.phase === "ready") {
        const q = next ?? { x: p.x - Math.sin(yaw) * 20, y: p.y, z: p.z - Math.cos(yaw) * 20 }, d = Math.hypot(q.x - p.x, q.z - p.z);
        let e = Math.atan2(-(q.x - p.x), -(q.z - p.z)) - yaw;
        e = ((((e + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        mx = clamp(-e * 3, -1, 1);
        my = clamp((Math.atan2(q.y - p.y, d) - pitch) * 4, -1, 1);
      } else {
        pad.read(i, h.w);
        mx = pad.x;
        my = -pad.y;
        if (!i.touch && !mx && !my && i.x > 0) {
          const q = Math.min(h.w, h.h) * 0.42;
          mx = clamp((i.x - h.w / 2) / q, -1, 1);
          my = clamp((h.h * 0.46 - i.y) / q, -1, 1);
          mx *= Math.abs(mx);
          my *= Math.abs(my);
        }
      }
      if (ended > 0 && !won) my = -0.7;
      yaw -= mx * 1.35 * dt;
      const want = clamp(my * 0.72, -0.75, 0.7);
      pitch += (want - pitch) * ease(3.4, dt);
      roll += (-mx * 0.95 - roll) * ease(5, dt);
      boost = Math.max(0, boost - dt);
      sp += ((boost > 0 ? 30 : 18 + Math.min(4, h.level * 0.25)) * (bump > 0 ? 0.5 : 1) - sp) * ease(boost > 0 ? 5 : 2, dt);
      const ox = p.x, oy = p.y, oz = p.z, c = Math.cos(pitch);
      p.x -= Math.sin(yaw) * c * sp * dt;
      p.z -= Math.cos(yaw) * c * sp * dt;
      p.y += Math.sin(pitch) * sp * dt;
      if (p.y < 1.3) {
        p.y = 1.3;
        pitch = Math.max(pitch, 0.25);
        st.bits.burst(p.x, 0.2, p.z, ["#ffffff", "#c9f0ff"], 5, 5, 0.3, 0.6);
        if (bump <= 0 && !ended) {
          bump = 0.5;
          h.sound.noise(0.25, { f: 900, vol: 0.25 });
        }
      }
      if (p.y > 40) pitch = Math.min(pitch, -0.05);
      for (const q of isles) {
        const d = Math.hypot(p.x - q.x, p.z - q.z), R = q.h > 3 ? q.r * (0.62 - (p.y / q.h) * 0.45) + 0.8 : q.r * 0.8;
        if (d < R && p.y < q.h + 1.4) {
          // Bounce off: never the end, but it costs time.
          const nx = (p.x - q.x) / (d || 1), nz = (p.z - q.z) / (d || 1);
          p.x = q.x + nx * (R + 0.4);
          p.z = q.z + nz * (R + 0.4);
          p.y += 0.8;
          yaw = Math.atan2(-nx, -nz) * 0.5 + yaw * 0.5;
          if (bump <= 0) {
            bump = 1;
            combo = 0;
            clock = Math.max(0.1, clock - 2);
            st.shake = 0.5;
            h.sound.thud(1);
            st.bits.burst(p.x, p.y, p.z, ["#ffffff", "#9a93ad", "#6cc64e"], 22, 7, 0.4, 0.8);
            h.toast("Ouch!  −2 s");
          }
        }
      }
      if (next && !ended) {
        // Did this step cross the ring's plane?
        const nx = -Math.sin(next.yaw), nz = -Math.cos(next.yaw), a = (ox - next.x) * nx + (oz - next.z) * nz, b = (p.x - next.x) * nx + (p.z - next.z) * nz;
        if (a <= 0 && b > 0) {
          const k = -a / (b - a || 1), hx = lerp(ox, p.x, k) - next.x, hy = lerp(oy, p.y, k) - next.y, hz = lerp(oz, p.z, k) - next.z, d = Math.hypot(hx, hy, hz);
          at++;
          if (d < next.r + 0.5) {
            next.pop = 1;
            combo++;
            const mid = d < next.r * 0.35, n = (mid ? 20 : 10) * Math.min(5, combo);
            score += n;
            h.score(score);
            clock = Math.min(30, clock + (mid ? 2.6 : 2.1));
            pops.text(h.w / 2, h.h * 0.36, mid ? `Perfect +${n}` : `+${n}`, mid ? "#ffe27a" : "#ffffff", mid ? 32 : 24);
            h.sound.coin(Math.min(14, 2 + combo));
            st.bits.burst(next.x, next.y, next.z, ["#ffe27a", "#ffffff", "#7fe0ff"], 26, 9, 0.3, 0.8, 4);
            if (next.boost) {
              boost = 1.4;
              h.sound.whoosh();
            }
            if (combo % 5 === 0) h.coin(2);
          } else {
            combo = 0;
            missed++;
            h.toast("Missed it");
            h.sound.tone(200, 0.15, { type: "square", vol: 0.06, to: 130 });
          }
          if (at >= rings.length) {
            won = true;
            ended = 1.8;
            spare = clock;
            score += Math.round(clock * 10);
            h.score(score);
            h.sound.winner();
            st.bits.burst(p.x, p.y, p.z - 6, ["#ff5a6a", "#ffc42e", "#3cc98a", "#8a5bff", "#ffffff"], 90, 12, 0.5, 1.8, 5);
          }
        }
      }
      for (const b of bals) if (!b.gone && Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) < 2.5) {
        b.gone = true;
        score += 15;
        h.score(score);
        h.coin(1);
        h.sound.pop(9);
        st.bits.burst(b.x, b.y, b.z, [b.c, "#ffffff"], 18, 7, 0.34, 0.6);
      }
      if ((tailT -= dt) <= 0) {
        tailT = 0.035;
        for (const s of [-1, 1]) tail.unshift([p.x + Math.cos(yaw) * s * 2.2 * Math.cos(roll), p.y + Math.sin(roll) * s * 2.2, p.z - Math.sin(yaw) * s * 2.2]);
        tail.length = Math.min(tail.length, 84);
      }
    },
    draw(dt) {
      const k = dt ? 1 : 0;
      plane.position.set(p.x, p.y + Math.sin(t * 2.2) * 0.07, p.z);
      plane.rotation.set(pitch, yaw, roll, "YXZ");
      prop.rotation.z = t * 42;
      const tall = h.h > h.w, back = (tall ? 11.5 : 8.6) + (sp - 18) * 0.13, c = v.cam, e = k ? ease(6.5, dt) : 1, tx = p.x + Math.sin(yaw) * back, tz = p.z + Math.cos(yaw) * back, ty = p.y + 2.7 - pitch * 3.4;
      {
        cx += (tx - cx) * e;
        cy += (Math.max(1.6, ty) - cy) * e;
        cz += (tz - cz) * e;
      }
      c.clearViewOffset();
      c.fov = (tall ? 70 : 56) + (boost > 0 ? 9 : 0) * Math.min(1, boost * 2);
      c.updateProjectionMatrix();
      c.position.set(cx, cy, cz);
      c.lookAt(p.x - Math.sin(yaw) * 7, p.y + 0.7 + pitch * 4.5, p.z - Math.cos(yaw) * 7);
      c.rotateZ(roll * 0.13);
      sea.position.set(p.x, 0, p.z);
      st.sun.position.set(p.x - 14, p.y + 26, p.z + 8);
      st.sun.target.position.set(p.x, p.y - 4, p.z - 6);
      st.sun.target.updateMatrixWorld();
      wave.start();
      for (let i = 0; i < 170; i++) {
        // Fixed to the world, but always the ones near the plane.
        const S = 150, q = (n: number, o: number) => o + ((((n - o) % S) + S * 1.5) % S) - S / 2;
        wave.put(q(i * 37.7, p.x), 0.05, q(i * 61.3 + t * 0.7, p.z), 0, 0.5 + ((i * 7) % 10) * 0.12 + Math.sin(t * 1.5 + i) * 0.3, 1, 1);
      }
      wave.done();
      cloud.start();
      for (const [x, y, z, s] of puffs) if (Math.hypot(x - p.x, z - p.z) < 170) cloud.put(x, y, z, x, s);
      cloud.done();
      hoop.start();
      glowDisc.start();
      rings.forEach((q, i) => {
        if (i < at && q.pop <= 0) return;
        if (q.pop > 0) q.pop = Math.max(0, q.pop - dt * 2.2);
        const on = i === at, s = q.r * (q.pop > 0 ? 1 + (1 - q.pop) * 0.9 : on ? 1 + Math.sin(t * 6) * 0.03 : 1), c2 = i < at ? "#ffffff" : on ? "#ffc42e" : q.boost ? "#3cf0c0" : "#ff6a8a";
        hoop.put(q.x, q.y, q.z, q.yaw, s, s, s * (q.pop > 0 ? q.pop : 1), c2);
        if (on) glowDisc.put(q.x, q.y, q.z, q.yaw, s, s, s, "#ffe27a");
      });
      hoop.done();
      glowDisc.done();
      balls.start();
      for (const b of bals) if (!b.gone) balls.put(b.x, b.y + Math.sin(t * 1.4 + b.p) * 0.4, b.z, 0, 1.25, 1.25, 1.25, b.c, 0, Math.sin(t + b.p) * 0.08);
      balls.done();
      trail.start();
      tail.forEach(([x, y, z], i) => i > 3 && (Math.abs(roll) > 0.25 || boost > 0) && trail.put(x, y, z, 0, 1.1 * (1 - i / 84)));
      trail.done();
      const q = rings[at];
      arrow.visible = !!q && !h.clean && h.phase === "play";
      if (q) {
        arrow.position.set(p.x, p.y + 2.3, p.z);
        arrow.lookAt(2 * p.x - q.x, 2 * (p.y + 2.3) - q.y, 2 * p.z - q.z);
      }
      v.draw(dt, () => {
        const g = v.ov.g;
        pops.draw(g);
        if (h.clean || h.phase === "ready") return;
        const w = Math.min(280, h.w * 0.55), x = h.w / 2 - w / 2;
        meter(v.ov, x, 62, w, 18, clamp(clock / 30, 0, 1), clock < 6 ? "#ff5a4e" : "#ffc42e");
        label(g, `Fuel ${clock.toFixed(1)}`, h.w / 2, 72, 13, "#ffffff", "rgba(20,16,40,.6)");
        rr(g, h.w / 2 - 50, 88, 100, 26, 13);
        g.fillStyle = INK;
        g.fill();
        label(g, `${at} of ${rings.length}`, h.w / 2, 102, 15, "#ffffff", "");
        if (combo > 1) label(g, `x${Math.min(5, combo)}`, h.w / 2 + 74, 102, 22, "#ffe27a");
        if (h.phase === "play") pad.draw(v.ov, h.input);
      });
    },
    poster() {
      h.level = 2;
      build();
      const q = rings[1], a = q.yaw;
      pops.list = [];
      puffs = puffs.filter(([x, , z]) => Math.hypot(x - q.x, z - q.z) > 34);
      at = 1;
      p = { x: q.x + Math.sin(a) * 9, y: q.y - 0.3, z: q.z + Math.cos(a) * 9 };
      yaw = a + 0.35;
      pitch = 0.16;
      roll = -0.55;
      t = 1;
      bals = [-1, 0, 1].map((k) => ({ x: q.x + Math.cos(a) * (k * 3 + 9) - Math.sin(a) * 4, y: q.y + 2 + Math.abs(k), z: q.z - Math.sin(a) * (k * 3 + 9) - Math.cos(a) * 4, c: ["#ff5a6a", "#ffc42e", "#8a5bff"][k + 1], p: k, gone: false }));
      const c = v.cam, own = c.position.set.bind(c.position), look = c.lookAt.bind(c);
      c.position.set = () => own(p.x + Math.sin(a) * 6.6 - Math.cos(a) * 3.4, p.y + 1.2, p.z + Math.cos(a) * 6.6 + Math.sin(a) * 3.4);
      c.lookAt = (() => look(p.x - Math.sin(a) * 4 + Math.cos(a) * 1.4, p.y + 0.6, p.z - Math.cos(a) * 4 - Math.sin(a) * 1.4)) as typeof c.lookAt;
      this.draw(0);
      c.position.set = own as typeof c.position.set;
      c.lookAt = look as typeof c.lookAt;
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const f = st.scene.fog as THREE.Fog;
      f.near = 90;
      f.far = 260;
    },
    destroy() {
      world.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      v.destroy();
    },
  };
}
