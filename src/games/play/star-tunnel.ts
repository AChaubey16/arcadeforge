import { Kid, THREE, bake, ball, box, cyl, gemMat, light, mat, mesh, paint, soft } from "../kit/three";
import { Many, View } from "../kit/view";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 130, root: 40, mood: "minor", chords: [0, 3, 5, 4], lead: [0, 4, -1, 2, 5, -1, 4, -1, 0, -1, 2, 4, 7, -1, 5, 4] };

const SUITS: Record<string, [string, string]> = { nova: ["#ffffff", "#ff7a2f"], comet: ["#3f8bff", "#ffe14a"], moss: ["#3fcf8a", "#ffffff"], royal: ["#8a4fff", "#ffc933"] };
/** Two tile colours, edge glow, sky top, sky low. */
const LOOKS: [string, string, string, string, string][] = [["#86a4ff", "#5a7cf5", "#9fd4ff", "#0b1030", "#3a2a78"], ["#5ee0c0", "#2fbf9e", "#b8ffe8", "#061a24", "#1a5a6a"], ["#ffa27e", "#f27a58", "#ffe0a8", "#1a0a2a", "#8a2f5a"], ["#c492ff", "#9d62f0", "#ffc4ff", "#120a30", "#5a2a9a"], ["#ffd470", "#eeb03a", "#fff3b0", "#101a3a", "#7a4a3a"]];
const TL = 2.2, TW = 1.5, LEVELS = 40;
interface Map { rows: number; sides: number; per: number; on: boolean[][]; path: number[]; jump: boolean[]; gems: { r: number; c: number; got: boolean }[]; speed: number }
/** Jump length in rows is known, so every gap on the safe path can be cleared. */
export function build(lv: number): Map {
  const R = seeded(lv * 7919 + 13), sides = lv < 9 ? 4 : lv < 25 ? 6 : 8, per = sides === 4 ? 4 : sides === 6 ? 3 : 2, N = sides * per, rows = Math.round(92 + lv * 3), speed = 9.5 + lv * 0.14, fill = clamp(0.78 - lv * 0.013, 0.26, 0.78);
  const on: boolean[][] = Array.from({ length: rows + 8 }, (_, r) => Array.from({ length: N }, () => r < 7 || r > rows - 5));
  const path: number[] = [], jump: boolean[] = [];
  let c = Math.floor(per / 2), aim = c, hold = 3, gap = 0, rest = 3;
  for (let r = 0; r < rows + 8; r++) {
    jump[r] = false;
    path[r] = c;
    if (r < 7 || r > rows - 5) continue;
    // The hole may be wide, yet leaves something to see at the sides.
    const hole = () => (on[r] = on[r].map((_, k) => Math.min((k - c + N) % N, (c - k + N) % N) > 2 && R() < fill));
    if (gap > 0) {
      gap--;
      hole();
      continue;
    }
    if (rest <= 0 && r < rows - 8 && R() < 0.24 + lv * 0.004) {
      gap = lv < 4 ? 0 : Math.floor(R() * (lv < 22 ? 2 : lv < 31 ? 2.4 : 2.7));
      rest = 3 + Math.floor(R() * 3);
      jump[r - 1] = true;
      hole();
      continue;
    }
    rest--;
    if (--hold <= 0) {
      const d = (R() < 0.5 ? -1 : 1) * (1 + Math.floor(R() * (1.4 + lv * 0.05)));
      aim = (aim + d + N * 2) % N;
      hold = 4 + Math.floor(R() * 5);
    }
    on[r] = on[r].map(() => R() < fill);
    const old = c;
    if (c !== aim && !jump[r - 1] && on[r - 1][c] && r % 2 === 0) c = (c + ((aim - c + N) % N <= N / 2 ? 1 : -1) + N) % N;
    path[r] = c;
    on[r][c] = on[r][old] = true;
    if (lv < 12) on[r][(c + 1) % N] = true;
  }
  const gems = [0.25, 0.52, 0.8].map((k) => {
    let r = Math.round(rows * k);
    while (!on[r][path[r]] || !on[r - 1][path[r - 1]]) r++;
    // Later on the crystals sit one tile off the easy line.
    const off = lv > 5 ? (R() < 0.5 ? 1 : -1) : 0, q = (path[r] + off + N) % N;
    for (let j = -1; j < 2; j++) if (on[r + j][path[r + j]]) on[r + j][q] = true;
    return { r, c: q, got: false };
  });
  return { rows, sides, per, on, path, jump, gems, speed };
}

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#0b1030", "#3a2a78"], fog: [34, 92], fov: 62, sun: { dir: [0, 6, 6], area: 9, power: 1.3, color: "#ffffff" }, ambient: { sky: "#dfe8ff", ground: "#aab0e8", power: 2.5 }, bloom: 0.4, threshold: 1, clouds: 0 }), st = v.st, S = st.scene;
  const world = new THREE.Group(), tileM = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1 }), tileG = bake([soft(1, 1, 1, 0.1, "#ffffff")]);
  S.add(world);
  const tiles = new Many(world, tileG, tileM, 900, false, true), lines = new Many(world, box(1, 1, 1, "#ffffff"), light("#ffffff"), 500, false), gems = new Many(world, bake([paint(new THREE.OctahedronGeometry(0.42, 0), "#ffe14a", [0, 0, 0], [0, 0, 0], [0.8, 1.15, 0.8])]), gemMat, 6), stars = new Many(S, ball(0.16, "#ffffff", undefined, undefined, 6), light("#ffffff"), 320, false);
  const sky: [number, number, number, number][] = [], R0 = seeded(5);
  for (let i = 0; i < 300; i++) {
    const a = R0() * TAU, r = 24 + R0() * 46;
    sky.push([Math.cos(a) * r, Math.sin(a) * r, -R0() * 110, 0.5 + R0() * 1.6]);
  }
  const planet = new THREE.Group();
  planet.add(mesh(bake([ball(9, "#ff9a6a", undefined, undefined, 32), ...[-4, -1, 3, 5.5].map((y) => cyl(Math.sqrt(81 - y * y) + 0.05, Math.sqrt(81 - (y + 1) ** 2) + 0.05, 1, 40, y % 2 ? "#ffb88a" : "#e87a5a", [0, y + 0.5, 0]))]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, fog: false }), false), mesh(paint(new THREE.TorusGeometry(14, 1.1, 6, 60), "#ffe0b0", [0, 0, 0], [Math.PI / 2 - 0.3, 0.2, 0], [1, 1, 0.1]), new THREE.MeshStandardMaterial({ vertexColors: true, fog: false }), false));
  S.add(planet);
  const portal = new THREE.Group(), pm = new THREE.Mesh(new THREE.CircleGeometry(1, 40), light("#ffffff", { transparent: true, opacity: 0.9 })), pr = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 12, 48), light("#9fd4ff"));
  (pr.material as THREE.MeshBasicMaterial).color.multiplyScalar(2);
  portal.add(pm, pr);
  world.add(portal);
  let kid: Kid | null = null, shown = "", m = build(1), ap = 3, u = 2, z = 0, y = 0, vy = 0, air = false, coyote = 0, want = 0, phase = 0, roll = 0, run = 0, du = 0, t = 0, got = 0, dead = false, done = false, hold = 0, px = 0, safe = 0, tilt = 0, shine = 0;
  const N = () => m.sides * m.per, sideOf = (q: number) => Math.floor((((q % N()) + N()) % N()) / m.per);
  /** Where a spot on the wall is: u along the wall in tiles, h above it. */
  function place(q: number, up: number): [number, number, number] {
    const s = sideOf(q), a = (s / m.sides) * TAU, o = ((((q % N()) + N()) % N()) - s * m.per - m.per / 2) * TW, r = ap - up;
    return [Math.sin(a) * r + Math.cos(a) * o, -Math.cos(a) * r + Math.sin(a) * o, a];
  }
  const solid = (r: number, c: number) => r < 0 || !!m.on[r]?.[((c % N()) + N()) % N()];
  function under(zz: number, q: number) {
    const r = Math.floor(zz / TL), k = 0.2;
    return solid(r, Math.floor(q)) || solid(r, Math.floor(q + k)) || solid(r, Math.floor(q - k));
  }
  const G = 30, JUMP = 9.6;
  return {
    reset() {
      const lv = clamp(h.level || 1, 1, LEVELS);
      m = build(lv);
      ap = (m.per * TW) / 2 / Math.tan(Math.PI / m.sides);
      if (shown !== h.skin) {
        shown = h.skin;
        if (kid) S.remove(kid.root);
        const [a, b] = SUITS[h.skin] ?? SUITS.nova;
        kid = new Kid({ skin: "#f2c29a", hair: "#3a2418", top: a, trim: b, legs: a, shoes: b, pack: b, bare: true });
        kid.head.add(mesh(bake([ball(0.47, "#dff4ff", [0, 0.3, 0], undefined, 24)]), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.13, roughness: 0.05 }), false), mesh(bake([cyl(0.32, 0.36, 0.12, 24, b, [0, -0.06, 0]), cyl(0.015, 0.015, 0.3, 6, b, [0.3, 0.75, 0.1]), ball(0.05, "#ff4d5e", [0.3, 0.92, 0.1])])));
        kid.root.scale.setScalar(0.72);
        S.add(kid.root);
      }
      u = m.per / 2;
      z = TL;
      y = vy = du = got = phase = hold = safe = shine = 0;
      air = dead = done = false;
      roll = (sideOf(u) / m.sides) * TAU;
      const L = LOOKS[Math.floor((lv - 1) / 8) % LOOKS.length];
      st.setSky(L[3], L[4]);
      h.score(0);
    },
    revive() {
      let r = Math.max(1, Math.floor(z / TL) - 2);
      while (r > 1 && !(m.on[r][m.path[r]] && m.on[r + 1][m.path[r + 1]] && !m.jump[r] && !m.jump[r + 1])) r--;
      z = r * TL;
      u = m.path[r] + 0.5;
      y = vy = du = 0;
      air = dead = false;
      safe = 1.4;
    },
    update(dt) {
      const i = h.input;
      t += dt;
      shine = Math.max(0, shine - dt * 2);
      if (done) {
        phase += dt;
        if (phase > 0.9) h.win(Math.max(1, got), "Portal reached!");
      }
      let ax = i.axis, jump = i.hit("Space", "ArrowUp", "KeyW"), long = i.held("Space", "ArrowUp", "KeyW");
      if (i.touch || i.down) {
        // One thumb: drag to run along the wall, tap or flick up to jump.
        if (i.pressed) {
          hold = 0;
          px = i.x;
        }
        if (i.down) {
          hold += dt;
          const d = i.x - px;
          if (Math.abs(d) > 9) ax = clamp(d / 46, -1, 1);
          if (Math.abs(d) > 64) px = i.x - Math.sign(d) * 64;
          if (i.swipe === "up") jump = true;
          long = true;
        }
        if (i.released && hold < 0.2 && Math.abs(i.x - i.sx) < 16) jump = true;
      }
      const row = Math.floor(z / TL), n = N();
      if (h.auto) {
        // Steer for the safe tile a little ahead, jump before each gap.
        const f = Math.min(m.rows, Math.floor((z + TL * 0.9) / TL)), goal = (m.path[f] ?? m.path[m.path.length - 1]) + 0.5, d = ((goal - u + n * 1.5) % n) - n / 2;
        ax = clamp(d * 3.2, -1, 1);
        jump = !air && !!m.jump[row] && z / TL - row > 0.45;
        long = true;
      }
      if (!dead) {
        du += (ax * 5.2 - du) * ease(13, dt);
        u = (u + du * dt + n) % n;
        z += m.speed * dt;
        coyote = air ? coyote - dt : 0.09;
        want = jump ? 0.13 : want - dt;
        safe = Math.max(0, safe - dt);
        if (want > 0 && coyote > 0 && vy <= 0.01) {
          vy = JUMP;
          air = true;
          coyote = want = 0;
          h.sound.jump();
        }
        if (air) {
          vy -= G * (vy > 0 && !long ? 1.7 : 1) * dt;
          y += vy * dt;
          if (y <= 0 && y > -0.45 && vy < 0 && (under(z, u) || safe > 0)) {
            y = vy = 0;
            air = false;
            h.sound.land();
            st.bits.burst(0, -ap + 0.1, 0, ["#ffffff", LOOKS[Math.floor((clamp(h.level, 1, LEVELS) - 1) / 8) % LOOKS.length][2]], 6, 2, 0.09, 0.35, 4);
          }
        } else if (!under(z, u) && safe <= 0) {
          air = true;
          vy = Math.min(0, vy);
        }
        if (y < -0.5) {
          dead = true;
          phase = 0;
          h.sound.tone(480, 0.6, { type: "sine", vol: 0.25, to: 80 });
        }
        for (const g of m.gems) {
          const d = Math.abs(((g.c + 0.5 - u + n * 1.5) % n) - n / 2);
          if (!g.got && Math.abs(z - (g.r + 0.5) * TL) < 0.9 && d < 0.75 && y < 1.5) {
            g.got = true;
            got++;
            shine = 1;
            h.coin(3);
            h.sound.coin(got * 3);
            st.bits.burst(0, -ap + 0.8, -0.4, ["#ffe14a", "#ffffff"], 16, 4, 0.13, 0.5, 2);
          }
        }
        if (!done && z > m.rows * TL) {
          done = true;
          phase = 0;
          h.coin(4);
          h.sound.winner();
        }
        h.score(Math.round(z));
        h.stat(`${Math.min(100, Math.floor((z / (m.rows * TL)) * 100))}%`);
      } else {
        phase += dt;
        vy -= G * dt;
        y += vy * dt;
        z += m.speed * 0.5 * dt;
        if (phase > 0.75) h.over(`${Math.min(99, Math.floor((z / (m.rows * TL)) * 100))}% of the way`);
      }
      // Turn the whole tunnel so that the wall under your feet is always the floor.
      const goal = (sideOf(u) / m.sides) * TAU;
      let d = goal - roll;
      d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      roll += d * ease(9, dt);
      tilt += (-du * 0.04 - tilt) * ease(8, dt);
      run += dt * m.speed * 1.25;
      const k = kid!;
      if (air) k.air(0.4);
      else k.run(run, 1);
    },
    draw(dt) {
      const lv = clamp(h.level || 1, 1, LEVELS), L = LOOKS[Math.floor((lv - 1) / 8) % LOOKS.length], n = N(), r0 = Math.floor(z / TL) - 4;
      [tiles, lines, gems, stars].forEach((q) => q.start());
      const th = 0.34;
      for (let r = Math.max(-6, r0); r < Math.min(m.rows + 4, r0 + 42); r++) for (let c = 0; c < n; c++) {
        if (!solid(r, c)) continue;
        const [x, yy, a] = place(c + 0.5, -th / 2), zz = z - (r + 0.5) * TL, far = clamp((r - r0 - 34) / 8, 0, 1), s = 1 - far;
        tiles.put(x, yy, zz, 0, TW * 0.965 * s, th, TL * 0.97 * s, (r + c) % 2 ? L[0] : L[1], 0, a);
        // A bright edge wherever the floor ends.
        if (!solid(r + 1, c) && far === 0) {
          const [ex, ey] = place(c + 0.5, 0.012);
          lines.put(ex, ey, zz - TL * 0.44, 0, TW * 0.86, 0.03, 0.09, L[2], 0, a);
        }
      }
      for (const g of m.gems) if (!g.got && Math.abs(g.r * TL - z) < 80) {
        const [x, yy, a] = place(g.c + 0.5, 0.75 + Math.sin(t * 3 + g.r) * 0.1);
        gems.put(x, yy, z - (g.r + 0.5) * TL, 0, 1, 1, 1, undefined, 0, a + Math.sin(t * 2) * 0.3);
      }
      for (const [x, yy, zz, s] of sky) stars.put(x, yy, -(((-zz - z * 0.25) % 110) + 110) % 110 + 6, 0, s);
      [tiles, lines, gems, stars].forEach((q) => q.done());
      portal.position.set(0, 0, z - (m.rows + 3) * TL);
      portal.scale.setScalar(ap * 0.98);
      portal.visible = m.rows * TL - z < 80;
      pr.rotation.z = t;
      (pm.material as THREE.MeshBasicMaterial).color.set(L[2]).multiplyScalar(1.1 + Math.sin(t * 5) * 0.2);
      world.rotation.z = -roll;
      planet.position.set(-30, 22, -85);
      planet.rotation.set(0.3, t * 0.05, 0.2);
      // The runner stays in the middle of the screen, the wall slides underneath.
      const s = sideOf(u), o = (u - s * m.per - m.per / 2) * TW, a = (s / m.sides) * TAU - roll, rr0 = ap - y, k = kid!;
      const kx = Math.sin(a) * rr0 + Math.cos(a) * o, ky = -Math.cos(a) * rr0 + Math.sin(a) * o;
      k.root.position.set(kx, ky, 0);
      k.root.rotation.set(0, clamp(-du * 0.11, -0.6, 0.6), a);
      k.root.visible = safe <= 0 || Math.sin(t * 30) > -0.3;
      const tall = h.h > h.w, c = st.cam, back = tall ? 6.4 : 4.9;
      c.position.set(kx * 0.45, -ap + clamp(ap * 0.95, 2.2, 3.1) + Math.max(0, y) * 0.25, back);
      c.up.set(Math.sin(tilt), Math.cos(tilt), 0);
      c.lookAt(kx * 0.32, -ap + 1.05, -7);
      st.follow(0, -ap, 0);
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const q = v.ov, g = q.g, W = Math.min(260, q.w - 150), x = q.w / 2 - W / 2;
        rr(g, x, 60, W, 12, 6);
        g.fillStyle = INK;
        g.fill();
        rr(g, x + 2, 62, Math.max(8, (W - 4) * clamp(z / (m.rows * TL), 0, 1)), 8, 4);
        g.fillStyle = L[2];
        g.fill();
        for (const e of m.gems) {
          const ex = x + (W * e.r) / m.rows, sz = e.got ? 8 + shine * 2 : 7;
          g.fillStyle = e.got ? "#ffe14a" : "#6a6690";
          g.beginPath();
          g.moveTo(ex, 66 - sz);
          g.lineTo(ex + sz * 0.75, 66);
          g.lineTo(ex, 66 + sz);
          g.lineTo(ex - sz * 0.75, 66);
          g.fill();
        }
        if (lv < 3 && z < 30 && !h.auto) label(g, h.input.touch ? "Drag to run along the walls, tap to jump" : "← → run up the walls, Space to jump", q.w / 2, q.h - 32, Math.min(19, q.w / 22), "#ffffff");
      });
    },
    poster() {
      let r = 9;
      while (!m.jump[r] && r < m.rows - 8) r++;
      z = (r + 1.3) * TL;
      u = m.path[r] + 0.5;
      y = 1.15;
      du = 1;
      air = true;
      roll = (sideOf(u) / m.sides) * TAU;
      kid!.air(0.7);
      kid!.root.scale.setScalar(1);
      this.draw(0);
      st.cam.up.set(0.12, 1, 0);
      st.cam.position.set(1.5, -ap + 1.5, -2.6);
      st.cam.lookAt(0, -ap + 2.05, 0.1);
      kid!.root.rotation.y = 0.15;
      st.cam.fov = 58;
      st.cam.updateProjectionMatrix();
      v.draw(0);
    },
    resize: (w, hh, d) => v.resize(w, hh, d),
    destroy: () => v.destroy(),
  };
}
