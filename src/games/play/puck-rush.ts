import { THREE, bake, bendable, box, cyl, light, mat, mesh, paint, plain, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { COL, NAME, Seat } from "../kit/duo";
import { clamp, ease, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 134, root: 36, mood: "minor", chords: [0, 5, 6, 4], lead: [0, -1, 3, 0, 4, -1, 3, -1, 2, -1, 0, 2, 3, -1, 4, -1] };

const W = 3.2, L = 5.3, GOAL = 1.25, MR = 0.5, KR = 0.36, WIN = 7;
const TABLE: Record<string, { ice: string; line: string; rim: string; me: string }> = { neon: { ice: "#10143c", line: "#3ee0ff", rim: "#2a1f6a", me: "#ff5a36" }, ice: { ice: "#eaf6ff", line: "#ff4f6e", rim: "#3f8fe0", me: "#ff5a36" }, lava: { ice: "#2a0f1c", line: "#ff9a2e", rim: "#7a1f2a", me: "#ffc42e" }, jungle: { ice: "#0f3a2c", line: "#8affa0", rim: "#1f6b3f", me: "#ff8a2e" } };
const FOES = ["Blip", "Maya", "Rocco", "Zed", "Ivy", "Nitro", "Kira", "Bolt", "Onyx", "The Wall"];
interface Hand { x: number; z: number; vx: number; vz: number; m: THREE.Mesh }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#0a0a2a", "#241a5a"], fog: [60, 120], fov: 30, sun: { dir: [-5, 16, 5], area: 9, power: 1.7, color: "#fff0ff" }, ambient: { sky: "#d9d4ff", ground: "#3a2f6a", power: 1.1 }, bloom: 0.5, threshold: 1.05, clouds: 0 });
  const st = v.st, group = new THREE.Group(), seats: [Seat, Seat] = [new Seat(0), new Seat(1)];
  st.scene.add(group);
  const bright = (c: string, k = 2) => {
    const m = light(c);
    m.color.multiplyScalar(k);
    return m;
  };
  let drop: { dispose(): void }[] = [], skin = "", flash: THREE.Mesh[] = [];
  const mallet = (c: string) => mesh(bake([cyl(MR, MR * 1.02, 0.2, 36, c, [0, 0.1, 0]), cyl(MR * 0.86, MR * 0.98, 0.07, 36, "#ffffff", [0, 0.23, 0]), cyl(MR * 0.72, MR * 0.78, 0.06, 30, c, [0, 0.25, 0]), cyl(MR * 0.28, MR * 0.38, 0.34, 24, c, [0, 0.42, 0]), paint(new THREE.SphereGeometry(MR * 0.33, 22, 14), c, [0, 0.63, 0])]), mat.gloss);
  const puck = mesh(bake([cyl(KR, KR, 0.13, 36, "#ffffff", [0, 0.085, 0]), cyl(KR * 0.66, KR * 0.66, 0.15, 30, "#ffd23f", [0, 0.085, 0])]), mat.gloss);
  const halo = mesh(paint(new THREE.TorusGeometry(KR * 1.02, 0.035, 8, 40), "#fff", [0, 0.1, 0], [Math.PI / 2, 0, 0]), bright("#ffe27a", 2.2), false);
  puck.add(halo);
  st.scene.add(puck);
  const trail = Array.from({ length: 14 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(KR * (1 - i * 0.05), 24), new THREE.MeshBasicMaterial({ color: "#ffe27a", transparent: true, opacity: 0.28 * (1 - i / 14), depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    st.scene.add(m);
    return m;
  });
  const hands: [Hand, Hand] = [{ x: 0, z: 3.6, vx: 0, vz: 0, m: mallet(COL[0]) }, { x: 0, z: -3.6, vx: 0, vz: 0, m: mallet(COL[1]) }];
  hands.forEach((q) => st.scene.add(q.m));
  let px = 0, pz = 0, vx = 0, vz = 0, t = 0, wait = 1, goals: [number, number] = [0, 0], tail: [number, number][] = [], spin = 0, last = 0, stuckT = 0, done = false, words = "", wordT = 0, hop = 0;
  const turned = () => h.duo && h.w >= h.h;
  function build() {
    drop.forEach((d) => d.dispose());
    drop = [];
    group.clear();
    flash = [];
    const C = TABLE[h.skin] ?? TABLE.neon, T = tex(640, 1060, (g) => {
      g.fillStyle = C.ice;
      g.fillRect(0, 0, 640, 1060);
      const b = g.createRadialGradient(320, 530, 20, 320, 530, 620);
      b.addColorStop(0, "rgba(255,255,255,.14)");
      b.addColorStop(1, "rgba(0,0,0,.2)");
      g.fillStyle = b;
      g.fillRect(0, 0, 640, 1060);
      g.fillStyle = h.skin === "ice" ? "rgba(30,80,140,.14)" : "rgba(255,255,255,.1)";
      for (let y = 20; y < 1060; y += 34) for (let x = 20; x < 640; x += 34) g.fillRect(x, y, 3, 3);
      g.strokeStyle = C.line;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(0, 530);
      g.lineTo(640, 530);
      g.stroke();
      g.beginPath();
      g.arc(320, 530, 110, 0, 7);
      g.stroke();
      for (const y of [0, 1060]) {
        g.beginPath();
        g.arc(320, y, 170, 0, 7);
        g.stroke();
      }
      g.fillStyle = C.line;
      g.beginPath();
      g.arc(320, 530, 14, 0, 7);
      g.fill();
    });
    const em = h.skin === "ice" ? 0 : 0.75, m = bendable(new THREE.MeshStandardMaterial({ map: T, roughness: 0.16, metalness: 0.1, emissive: "#ffffff", emissiveMap: T, emissiveIntensity: em })), f = mesh(new THREE.PlaneGeometry(W * 2, L * 2), m, false, true);
    f.rotation.x = -Math.PI / 2;
    const rim: THREE.BufferGeometry[] = [], X = W + 0.22, side = (L * 2 + 0.9);
    for (const s of [-1, 1]) {
      rim.push(soft(0.44, 0.55, side, 0.16, C.rim, [s * X, 0.06, 0]));
      for (const d of [-1, 1]) rim.push(soft(W - GOAL + 0.44, 0.55, 0.44, 0.16, C.rim, [d * (GOAL + (W - GOAL) / 2 + 0.22), 0.06, s * (L + 0.22)]));
      rim.push(box(GOAL * 2, 0.05, 0.9, "#05040f", [0, -0.22, s * (L + 0.4)]));
    }
    rim.push(soft(W * 2 + 1.1, 1.2, side + 0.4, 0.3, "#1a1340", [0, -0.86, 0]));
    for (const a of [-1, 1]) for (const b of [-1, 1]) rim.push(soft(0.7, 3, 0.7, 0.15, "#120d30", [a * (W - 0.4), -2.6, b * (L - 0.6)]));
    group.add(f, mesh(bake(rim), mat.gloss, true, true));
    for (const s of [-1, 1]) {
      const a = mesh(box(0.06, 0.06, L * 2 - 0.2, "#fff", [s * (W + 0.05), 0.33, 0]), bright(C.line, 1.5), false), g = mesh(box(GOAL * 2, 0.07, 0.08, "#fff", [0, 0.02, s * (L + 0.02)]), bright(COL[s > 0 ? 0 : 1], 2.4), false);
      flash[s > 0 ? 0 : 1] = g;
      group.add(a, g);
    }
    // An arcade around it: glowing machines in the dark.
    const floor = mesh(new THREE.PlaneGeometry(90, 90), plain("#1a1344", { roughness: 0.4 }), false, true);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4;
    group.add(floor);
    const cab: THREE.BufferGeometry[] = [], scr: THREE.BufferGeometry[][] = [[], [], []];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.283 + 0.17, r = 12.5, x = Math.sin(a) * r, z = Math.cos(a) * r * 1.15, at = (q: THREE.BufferGeometry) => q.rotateY(a + Math.PI).translate(x, -4, z);
      cab.push(at(soft(2, 4.2, 1.7, 0.2, ["#3a2a8a", "#8a2a6a", "#1f5a8a"][i % 3], [0, 2.1, 0])));
      scr[i % 3].push(at(box(1.5, 1.2, 0.06, "#fff", [0, 2.9, 0.88])), at(box(1.7, 0.36, 0.06, "#fff", [0, 3.86, 0.88])));
    }
    group.add(mesh(bake(cab), mat.gloss, false));
    scr.forEach((q, i) => group.add(mesh(bake(q), bright(["#3ee0ff", "#ff5fc0", "#ffc42e"][i], 1.2), false)));
    drop.push(T, m);
  }
  const serve = (to: 0 | 1) => {
    px = 0;
    pz = to ? -1.1 : 1.1;
    vx = vz = 0;
    wait = 0.7;
    tail = [];
    hop = 1;
    stuckT = 0;
    hands.forEach((q, k) => Object.assign(q, { vx: 0, vz: 0, tz: k ? -3.6 : 3.6 }));
  };
  function steer(k: 0 | 1, x: number, z: number, sp: number, dt: number) {
    const q = hands[k], s = k ? -1 : 1, tx = clamp(x, -W + MR, W - MR), tz = s * clamp(z * s, MR * 0.9, L - MR), dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz), m = Math.min(d, sp * dt), ox = q.x, oz = q.z;
    if (d > 1e-5) {
      q.x += (dx / d) * m;
      q.z += (dz / d) * m;
    }
    const e = ease(30, dt);
    q.vx += ((q.x - ox) / Math.max(dt, 1e-4) - q.vx) * e;
    q.vz += ((q.z - oz) / Math.max(dt, 1e-4) - q.vz) * e;
  }
  function robot(k: 0 | 1, dt: number, lv: number) {
    const s = k ? -1 : 1, q = hands[k], sp = 5 + lv * 0.95, near = pz * s > -0.3, err = Math.sin(t * 1.9 + k * 2) * (1.05 - lv * 0.1);
    const corner = Math.abs(px) > W - 1 && pz * s > L - 1.5;
    if (near && vz * s < 2.5 && pz * s > 0.1 && !(corner && Math.sin(t * 5) > -0.2)) {
      // Get behind the puck, then hit through it towards the far goal.
      const gx = Math.sin(t * 0.9) * GOAL * 0.8, ax = px - gx, az = pz + s * L, l = Math.hypot(ax, az) || 1, behind = q.z * s > pz * s + 0.25, pull = behind && Math.abs(q.x - px - (ax / l) * 0.6) < 0.45;
      steer(k, px + (ax / l) * (pull ? -0.2 : 0.75) + err * 0.16, pz + (az / l) * (pull ? -0.35 : 0.85), sp * (pull ? 1.5 : 1), dt);
    } else {
      const time = vz * s > 0.2 ? (L - 1 - pz * s) / (vz * s) : 0;
      let x = px + vx * Math.min(0.8, Math.max(0, time));
      const lim = W - KR;
      for (let n = 0; n < 3 && Math.abs(x) > lim; n++) x = Math.sign(x) * 2 * lim - x;
      steer(k, clamp(x * 0.75 + err * 0.5, -GOAL * 1.25, GOAL * 1.25), s * (L - 1.05), sp, dt);
    }
  }
  function score(k: 0 | 1) {
    goals[k]++;
    last = (1 - k) as 0 | 1;
    words = h.duo ? `${NAME[k]} scores!` : k === 0 ? "Goal!" : "They score";
    wordT = 1.1;
    st.shake = 0.14;
    st.bits.burst(px, 0.4, k ? L : -L, [COL[k], "#ffffff", "#ffd23f"], 40, 8, 0.24, 1);
    h.sound.boom();
    if (k === 0 || h.duo) h.sound.winner();
    if (!h.duo) {
      h.score(goals[0] * 100);
      if (k === 0) h.coin(1);
    }
    flash[1 - k].userData.t = 1;
    if (goals[k] >= WIN) {
      done = true;
      wait = 1.1;
    } else serve(last as 0 | 1);
    if (done) pz = 99;
  }
  return {
    reset() {
      if (skin !== h.skin) build();
      skin = h.skin;
      goals = [0, 0];
      done = false;
      t = wordT = spin = 0;
      hands[0].x = hands[1].x = 0;
      hands[0].z = 3.6;
      hands[1].z = -3.6;
      seats.forEach((s) => s.reset());
      serve(0);
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      wordT -= dt;
      hop = Math.max(0, hop - dt * 2.5);
      flash.forEach((f) => (f.userData.t = Math.max(0, (f.userData.t ?? 0) - dt * 1.4)));
      if (done) {
        if (wait > 0 && (wait -= dt) <= 0) {
          const k = goals[0] > goals[1] ? 0 : 1;
          if (h.duo) h.duel(k, `${goals[0]} to ${goals[1]}`);
          else if (k === 0) h.win(goals[1] < 2 ? 3 : goals[1] < 5 ? 2 : 1, `${goals[0]} to ${goals[1]}`);
          else h.over(`${goals[1]} to ${goals[0]}`);
        }
        return;
      }
      wait -= dt;
      const i = h.input;
      if (h.duo && !h.auto) {
        seats.forEach((s, n) => {
          const k = n as 0 | 1, q = hands[k];
          if (i.touch) {
            // Each thumb drives the mallet in its own half.
            for (const f of i.fingers.values()) {
              const p = v.pick(f.x, f.y, 0.2);
              if (k ? p.z < 0 : p.z > 0) steer(k, p.x, p.z - (k ? -1 : 1) * 0.5, 26, dt);
            }
            if (![...i.fingers.values()].some((f) => (k ? v.pick(f.x, f.y, 0.2).z < 0 : v.pick(f.x, f.y, 0.2).z > 0))) steer(k, q.x, q.z, 1, dt);
            return;
          }
          s.read(i, h.w, h.h);
          const [mx, mz] = turned() ? [s.y, -s.x] : [s.x, s.y];
          steer(k, q.x + mx, q.z + mz, 8.5, dt);
        });
      } else {
        if (h.auto) robot(0, dt, 7);
        else {
          const ax = i.axis, ay = (i.held("ArrowDown", "KeyS") ? 1 : 0) - (i.held("ArrowUp", "KeyW") ? 1 : 0), q = hands[0];
          if (ax || ay) steer(0, q.x + ax, q.z + ay, 9, dt);
          else if (i.touch ? i.down : i.x > 0) {
            const p = v.pick(i.x, i.y, 0.2);
            steer(0, p.x, p.z - (i.touch ? 0.55 : 0), 26, dt);
          } else steer(0, q.x, q.z, 1, dt);
        }
        robot(1, dt, h.auto ? 6 : h.level);
      }
      for (let n = 0; n < 4; n++) {
        const q = dt / 4;
        px += vx * q;
        pz += vz * q;
        const f = Math.exp(-0.22 * q);
        vx *= f;
        vz *= f;
        if (Math.abs(px) > W - KR) {
          px = Math.sign(px) * (W - KR);
          vx *= -0.92;
          h.sound.tone(900, 0.03, { type: "square", vol: 0.05 });
          st.bits.burst(px + Math.sign(px) * KR, 0.15, pz, ["#ffffff"], 3, 2.4, 0.09, 0.3);
        }
        if (Math.abs(pz) > L - KR) {
          if (Math.abs(px) < GOAL - KR * 0.55) {
            if (Math.abs(pz) > L + KR) {
              score(pz > 0 ? 1 : 0);
              break;
            }
          } else if (Math.abs(pz) < L + 0.1) {
            pz = Math.sign(pz) * (L - KR);
            vz *= -0.92;
            h.sound.tone(900, 0.03, { type: "square", vol: 0.05 });
          }
        }
        for (const m of hands) {
          const dx = px - m.x, dz = pz - m.z, d = Math.hypot(dx, dz), R = MR + KR;
          if (d >= R || d < 1e-4) continue;
          const nx = dx / d, nz = dz / d, rel = (vx - m.vx) * nx + (vz - m.vz) * nz;
          px = m.x + nx * R;
          pz = m.z + nz * R;
          px = clamp(px, -W + KR, W - KR);
          if (Math.abs(px) > GOAL - KR * 0.55) pz = clamp(pz, -L + KR, L - KR);
          // A puck squeezed against the rail pushes the mallet back instead.
          const ex = m.x - px, ez = m.z - pz, e = Math.hypot(ex, ez) || 1;
          if (e < R) {
            m.x = px + (ex / e) * R;
            m.z = pz + (ez / e) * R;
          }
          if (rel < 0) {
            vx -= nx * rel * 1.82;
            vz -= nz * rel * 1.82;
            const s = Math.hypot(vx, vz), cap = 17;
            if (s > cap) {
              vx *= cap / s;
              vz *= cap / s;
            }
            if (rel < -1) {
              h.sound.tone(420 + Math.min(500, -rel * 30), 0.06, { type: "triangle", vol: Math.min(0.4, -rel * 0.05), to: 200 });
              h.sound.noise(0.04, { f: 2400, vol: Math.min(0.3, -rel * 0.03) });
              st.bits.burst(px - nx * KR, 0.2, pz - nz * KR, ["#ffffff", "#ffe27a"], Math.min(12, Math.floor(-rel)), 4, 0.12, 0.4);
              if (-rel > 12) st.shake = 0.07;
            }
          }
        }
      }
      // A puck that dies on the centre line or is trapped in a corner gets blown free.
      const idle = Math.hypot(vx, vz) < 1.2, mid = Math.abs(pz) < MR * 0.95, trap = Math.abs(px) > W - 0.95 && Math.abs(pz) > L - 1.6;
      stuckT = (idle && mid) || trap ? stuckT + dt : Math.max(0, stuckT - dt * 3);
      if (stuckT > 1.4) {
        stuckT = 0;
        vz = mid ? (goals[0] < goals[1] ? 1 : -1) * 2.4 : -Math.sign(pz) * 3.4;
        vx = mid ? rand(-1, 1) : -Math.sign(px) * 3.6;
      }
      tail.unshift([px, pz]);
      tail.length = Math.min(tail.length, 28);
      spin += vx * dt * 2;
    },
    draw(dt) {
      puck.visible = Math.abs(pz) < 50;
      puck.position.set(px, Math.abs(pz) > L ? -0.05 : hop * hop * 1.2, pz);
      puck.rotation.y = spin;
      trail.forEach((m, i) => {
        const p = tail[i * 2 + 1];
        m.visible = !!p && Math.hypot(vx, vz) > 3 && puck.visible;
        if (p) m.position.set(p[0], 0.015 + i * 0.0006, p[1]);
      });
      hands.forEach((q) => {
        q.m.position.set(q.x, 0.01, q.z);
        q.m.rotation.set(clamp(q.vz * 0.012, -0.12, 0.12), 0, clamp(-q.vx * 0.012, -0.12, 0.12));
      });
      flash.forEach((f) => f.scale.set(1, 1 + (f.userData.t ?? 0) * 14, 1 + (f.userData.t ?? 0) * 2));
      v.draw(dt, () => {
        const g = v.ov.g;
        if (wordT > 0) {
          g.globalAlpha = Math.min(1, wordT * 2.5);
          label(g, words, h.w / 2, h.h * 0.46, Math.min(56, h.w / (words.length * 0.62)) * (1 + Math.max(0, wordT - 0.9) * 1.5), "#ffffff");
          g.globalAlpha = 1;
        }
        if (h.clean || h.phase === "ready") return;
        const names = h.duo ? NAME : ["You", FOES[Math.min(FOES.length, h.level) - 1]], w = Math.min(330, h.w - 24), x = h.w / 2 - w / 2;
        rr(g, x, 56, w, 38, 19);
        g.fillStyle = INK;
        g.fill();
        names.forEach((n, k) => {
          label(g, n, k ? x + w - 18 : x + 18, 76, 16, COL[k], "", k ? "right" : "left");
          label(g, String(goals[k]), h.w / 2 + (k ? 24 : -24), 76, 28, "#ffffff", "");
        });
        label(g, ":", h.w / 2, 74, 24, "#8f86b8", "");
      });
    },
    poster() {
      Object.assign(hands[0], { x: 0.5, z: 1.5 });
      Object.assign(hands[1], { x: -0.9, z: -2.5 });
      px = -0.2;
      pz = -0.2;
      vx = -6;
      vz = -9;
      hop = wordT = 0;
      tail = Array.from({ length: 28 }, (_, i) => [-0.2 + i * 0.035, -0.2 + i * 0.055]);
      v.st.bits.burst(0.15, 0.3, 0.45, ["#ffe27a", "#ffffff", "#ff7a4e"], 26, 4, 0.16, 2);
      v.st.bits.update(0.1);
      v.fit([[-1.7, 0, 2], [1.7, 0, 2], [-1.7, 0, -2.9], [1.7, 0, -2.9]], [0.5, 0.95, 1], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const X = W + 0.5, Z = L + 0.5, tall = hh > w;
      // From the side, the light comes over the players' shoulder so the ice does not glare.
      v.st.sun.position.set(turned() ? 10 : -10, 32, turned() ? 4 : 10);
      v.fit([[-X, 0, -Z], [X, 0, -Z], [-X, 0, Z], [X, 0, Z]], turned() ? [1, 2.6, 0] : h.duo ? [0, 6, 1] : tall ? [0, 1.9, 1] : [0, 1.15, 1], { top: 100, bottom: 12, side: 8 });
    },
    destroy() {
      drop.forEach((d) => d.dispose());
      v.destroy();
    },
  };
}
