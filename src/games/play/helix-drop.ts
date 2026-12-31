import { Pool, Stage, THREE, bake, bendable, box, cyl, mat, mesh, paint, tex } from "../kit/three";
import { Overlay, meter } from "../kit/hud";
import { label } from "../kit/two";
import { TAU, clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 124, root: 35, mood: "major", chords: [0, 5, 3, 4], lead: [0, 2, 4, -1, 2, 4, 6, -1, 4, 2, 0, -1, 2, 1, 0, -1] };
export const LEVELS = 30;

const SEG = 14; // slices per floor
const A = TAU / SEG;
const GAP = 3.1; // drop between floors
const R0 = 0.72, R1 = 2.75, BR = 1.95, RAD = 0.34;
const THEMES = [
  { sky: ["#ff9ec7", "#ffe3c9"], ok: "#ffffff", ok2: "#ffc9e2", bad: "#3a1d5c", pole: "#fff6fa" },
  { sky: ["#3fb8ff", "#d5f5ff"], ok: "#ffd23f", ok2: "#ffb000", bad: "#d4143a", pole: "#ffffff" },
  { sky: ["#7a4bff", "#ffb3e6"], ok: "#6ff0d0", ok2: "#34cfa8", bad: "#2a0f4f", pole: "#ffffff" },
  { sky: ["#ff8a3d", "#ffe9a8"], ok: "#2f7dff", ok2: "#5aa0ff", bad: "#5c0f1f", pole: "#fff4d6" },
  { sky: ["#0f2a5c", "#2f7fb8"], ok: "#ff7a9e", ok2: "#ff9ebb", bad: "#d4ff3a", pole: "#7fd8ff" },
  { sky: ["#2fbf86", "#e8ffd0"], ok: "#8a5bff", ok2: "#a987ff", bad: "#ff3b3b", pole: "#fff6c2" },
];
const BALLS: Record<string, [string, string]> = { cherry: ["#ff2e4d", "#ff8a5c"], minty: ["#12c99a", "#c8ffe9"], disco: ["#8a3ffc", "#ffd23f"], gold: ["#ffc21a", "#fff0b0"] };

type Cell = 0 | 1 | 2; // gap, safe, deadly
interface Floor {
  y: number;
  cells: Cell[];
  g: THREE.Group;
  rot: number;
  spin: number;
  gone: boolean;
}
/** One bevelled slice, starting at angle 0 and measured the way atan2(x, z) runs. */
function slice(color: string, lift = 0) {
  const s = new THREE.Shape();
  const e = 0.012, b = 0.05;
  s.absarc(0, 0, R1 - b, e + b / R1, A - e - b / R1, false);
  s.absarc(0, 0, R0, A - e - b / R0, e + b / R0, true);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.34 + lift, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 });
  // Shape plane (x,y) becomes (z,x) so angle 0 faces the camera at +z.
  const m = new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, -0.39 - 0.0, 1, 0, 0, 0, 0, 0, 0, 1);
  g.applyMatrix4(m);
  return paint(g, color);
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#ff9ec7", "#ffe3c9"], fog: [15, 30], fov: 41, sun: { dir: [-5, 12, 9], area: 9, power: 2.5 }, ambient: { ground: "#c9b6d8", power: 2.1 } });
  const ui = new Overlay(h);
  const tower = new THREE.Group();
  st.scene.add(tower);
  const poleMat = bendable(new THREE.MeshStandardMaterial({ roughness: 0.5 }));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(R0 + 0.02, R0 + 0.02, 1, 40), poleMat);
  pole.receiveShadow = true;
  tower.add(pole);
  const baseM = new THREE.Mesh(undefined, mat.solid);
  baseM.receiveShadow = true;
  tower.add(baseM);
  const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.25, emissiveIntensity: 0.12 });
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(RAD, 28, 20), ballMat);
  ballM.castShadow = true;
  st.scene.add(ballM);
  const flameMat = new THREE.MeshBasicMaterial({ color: "#ffb01f", transparent: true, opacity: 0.55, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(RAD * 1.5, 18, 12), flameMat);
  st.scene.add(flame);
  const trailM = Array.from({ length: 9 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(RAD * (0.92 - i * 0.085), 14, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4 - i * 0.038, depthWrite: false }));
    st.scene.add(m);
    return m;
  });
  const splatT = tex(128, 128, (g) => {
    g.fillStyle = "#fff";
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU, d = i % 2 ? 34 : 44;
      g.beginPath();
      g.arc(64 + Math.cos(a) * d * 0.72, 64 + Math.sin(a) * d * 0.72, 9 + (i % 3) * 4, 0, TAU);
      g.fill();
    }
    g.beginPath();
    g.arc(64, 64, 33, 0, TAU);
    g.fill();
  });
  const splats: THREE.Mesh[] = [];
  const splatG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shardP: Pool[] = [];
  const shards: { m: THREE.Mesh; p: Pool; v: THREE.Vector3; w: THREE.Vector3; life: number }[] = [];
  // Soft bubbles drifting behind the tower.
  const bubbles = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, fog: false, depthWrite: false }));
    m.userData = { x: rand(-11, 11), y: rand(0, 30), z: rand(-13, -6), r: rand(0.2, 1.1), v: rand(0.2, 0.7) };
    m.scale.setScalar(m.userData.r);
    st.scene.add(m);
    return m;
  });

  let floors: Floor[] = [], at = 0, y = 0, vy = 0, rot = 0, vr = 0, combo = 0, bestCombo = 0, bounces = 0, t = 0, dead = false, won = false, sq = 1, vsq = 0, camY = 0, lastX = 0, theme = THEMES[0], popT = 0, popS = "", safe = 0, slices: THREE.BufferGeometry[] = [], builtFor = -1;
  const mod = (a: number) => ((a % TAU) + TAU) % TAU;
  const hot = () => combo >= 3;
  const cellAt = (f: Floor, r = rot, tm = t) => mod(-(r + f.rot + swing(f, tm)));
  const swing = (f: Floor, tm = t) => (f.spin ? Math.sin(tm * Math.abs(f.spin)) * 0.9 * Math.sign(f.spin) : 0);
  /** Slice under the ball, forgiving at the edge of a deadly one. */
  function under(f: Floor, a: number): Cell {
    const i = Math.floor(a / A) % SEG;
    const c = f.cells[i];
    if (c !== 2) return c;
    const k = a / A - Math.floor(a / A), e = 0.13;
    const n = k < e ? f.cells[(i + SEG - 1) % SEG] : k > 1 - e ? f.cells[(i + 1) % SEG] : 2;
    return n === 0 ? 1 : n;
  }

  function build() {
    const n = h.level, d = (n - 1) / (LEVELS - 1), r = seeded(n * 131 + 7);
    const R = (a: number, b: number) => a + r() * (b - a);
    theme = THEMES[(n - 1) % THEMES.length];
    floors.forEach((f) => tower.remove(f.g));
    if (builtFor !== (n - 1) % THEMES.length) {
      builtFor = (n - 1) % THEMES.length;
      st.backdrop((g, w, hh) => {
        const gr = g.createLinearGradient(0, 0, 0, hh);
        gr.addColorStop(0, theme.sky[1]);
        gr.addColorStop(1, theme.sky[0]);
        g.fillStyle = gr;
        g.fillRect(0, 0, w, hh);
        // Sunburst behind the tower.
        g.translate(w / 2, hh * 0.42);
        g.fillStyle = "rgba(255,255,255,.13)";
        for (let i = 0; i < 14; i++) {
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, w, (i / 14) * TAU, ((i + 0.5) / 14) * TAU);
          g.fill();
        }
        const glow = g.createRadialGradient(0, 0, 10, 0, 0, w * 0.45);
        glow.addColorStop(0, "rgba(255,255,255,.75)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = glow;
        g.fillRect(-w, -hh, w * 2, hh * 2);
      }, theme.sky[0]);
      slices.forEach((g) => g.dispose());
      slices = [slice(theme.ok), slice(theme.ok2), slice(theme.bad, 0.05)];
      shardP.forEach((p) => p.clear());
      shardP.length = 0;
      slices.forEach((g) => shardP.push(new Pool(st.scene, () => mesh(g, mat.solid))));
    }
    floors = [];
    const count = Math.round(lerp(16, 44, d));
    let open = 0;
    for (let i = 0; i < count; i++) {
      const cells: Cell[] = Array(SEG).fill(1);
      const wide = i === 0 ? 4 : r() < 0.35 - d * 0.2 ? 4 : r() < 0.75 - d * 0.35 ? 3 : 2;
      // Sometimes line gaps up so a clean run of drops is there for the taking.
      open = i === 0 ? 5 : r() < 0.36 ? open : Math.floor(R(0, SEG));
      for (let k = 0; k < wide; k++) cells[(open + k) % SEG] = 0;
      if (i > 1 && r() < 0.2 && wide < 4) cells[(open + 7) % SEG] = 0;
      if (i > 0) {
        const bad = Math.floor(R(0.6, lerp(2.4, 6.2, d)));
        for (let k = 0; k < bad; k++) {
          const c = Math.floor(R(0, SEG));
          if (cells[c] === 1) cells[c] = 2;
        }
        // Always leave room to land beside a gap.
        const s1 = (open + wide) % SEG, s2 = (open + SEG - 1) % SEG;
        if (cells[s1] === 2 && cells[s2] === 2) cells[r() < 0.5 ? s1 : s2] = 1;
        while (cells.filter((c) => c === 1).length < 5) {
          const c = cells.indexOf(2);
          if (c < 0) break;
          cells[c] = 1;
        }
      } else cells.forEach((_, k) => k < 3 && (cells[k] = 1));
      const g = new THREE.Group();
      const parts = cells.map((c, k) => (c ? slices[c === 2 ? 2 : k % 2].clone().rotateY(k * A) : null)).filter((q): q is THREE.BufferGeometry => !!q);
      g.add(mesh(bake(parts), mat.solid, true, true));
      g.position.y = -i * GAP;
      const f: Floor = { y: -i * GAP, cells, g, rot: 0, spin: i > 4 && r() < lerp(-0.1, 0.32, d) ? (r() < 0.5 ? 1 : -1) * R(0.7, 1.2 + d * 0.5) : 0, gone: false };
      tower.add(g);
      floors.push(f);
    }
    const H = count * GAP;
    pole.scale.y = H + 16;
    pole.position.y = -H / 2 + 6;
    poleMat.color.set(theme.pole);
    const checks: THREE.BufferGeometry[] = [cyl(R1 + 0.3, R1 + 0.3, 0.5, 56, theme.ok, [0, -0.25, 0])];
    for (let i = 0; i < 24; i++) checks.push(box(0.55, 0.03, 0.5, i % 2 ? "#1a1626" : "#ffffff", [Math.sin((i / 24) * TAU) * 2.55, 0.01, Math.cos((i / 24) * TAU) * 2.55], [0, (i / 24) * TAU, 0]));
    baseM.geometry.dispose();
    baseM.geometry = bake(checks);
    baseM.position.y = -H;
  }
  function reset() {
    build();
    splats.forEach((s) => s.parent?.remove(s));
    splats.length = 0;
    shards.forEach((s) => s.p.remove(s.m));
    shards.length = 0;
    at = combo = bestCombo = bounces = rot = vr = vsq = t = popT = safe = 0;
    y = 2.2;
    vy = 0;
    sq = 1;
    camY = y;
    dead = won = false;
    ballM.visible = true;
    const [a, b] = BALLS[h.skin] ?? BALLS.cherry;
    ballMat.color.set(a);
    ballMat.emissive.set(b);
    trailM.forEach((m) => {
      (m.material as THREE.MeshBasicMaterial).color.set(a);
      m.position.set(0, y, BR);
    });
  }
  function shatter(f: Floor, up: number) {
    f.gone = true;
    f.g.visible = false;
    const off = rot + f.rot + swing(f);
    f.cells.forEach((c, k) => {
      if (!c) return;
      const p = shardP[c === 2 ? 2 : k % 2];
      const m = p.add(0, f.y, 0, k * A + off);
      const mid = k * A + off + A / 2;
      shards.push({ m, p, v: new THREE.Vector3(Math.sin(mid) * rand(4, 8), up + rand(0, 3), Math.cos(mid) * rand(3, 6)), w: new THREE.Vector3(rand(-5, 5), rand(-2, 2), rand(-5, 5)), life: 0.85 });
    });
  }
  function splat(f: Floor, a: number) {
    const [c] = BALLS[h.skin] ?? BALLS.cherry;
    const m = new THREE.Mesh(splatG, new THREE.MeshBasicMaterial({ map: splatT, color: c, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(Math.sin(a) * BR, 0.012, Math.cos(a) * BR);
    m.rotation.y = rand(0, 6);
    m.scale.setScalar(rand(0.75, 1.15));
    f.g.add(m);
    splats.push(m);
    if (splats.length > 26) {
      const o = splats.shift()!;
      o.parent?.remove(o);
    }
  }
  function die() {
    dead = true;
    st.shake = 0.35;
    const [a, b] = BALLS[h.skin] ?? BALLS.cherry;
    st.bits.burst(0, y, BR, [a, b, "#ffffff"], 40, 6, 0.2, 1, 12);
    ballM.visible = false;
    h.sound.boom();
    h.over(`${Math.floor((at / floors.length) * 100)}% down`);
  }
  /** Turn towards the next gap, but never into something deadly on the way. */
  function bot(dt: number) {
    const f = floors[at];
    if (!f) return 0;
    const fall = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * 27 * Math.max(0, y - RAD - f.y)))) / 27;
    const max = 5.4;
    let bestS = 1e9, want = 0;
    for (let q = -44; q <= 44; q++) {
      const dr = (q / 44) * Math.PI;
      const tm = t + fall;
      const c0 = under(f, cellAt(f, rot + dr, tm)), c1 = under(f, cellAt(f, rot + dr + 0.1, tm)), c2 = under(f, cellAt(f, rot + dr - 0.1, tm));
      const cs = [c0, c1, c2];
      const late = Math.abs(dr) / max > fall;
      let s = Math.abs(dr) * 0.6;
      if (cs.includes(2)) s += 60;
      if (c0 !== 0) s += 12;
      else if (cs.some((c) => c !== 0)) s += 4;
      if (late) s += c0 === 0 ? 14 : 70;
      if (s < bestS) {
        bestS = s;
        want = dr;
      }
    }
    // On the way to a far gap, stop over something safe for this bounce.
    if (Math.abs(want) / max > fall) {
      let b2 = 1e9, w2 = 0;
      for (let q = -30; q <= 30; q++) {
        const dr = (q / 30) * max * Math.max(0.02, fall) * 0.92;
        const cs = [-0.12, 0, 0.12].map((e) => under(f, cellAt(f, rot + dr + e, t + fall)));
        const s = Math.abs(want - dr) + (cs.includes(2) ? 60 : 0);
        if (s < b2) {
          b2 = s;
          w2 = dr;
        }
      }
      want = w2;
    }
    return clamp(want / Math.max(dt, 0.001), -max, max);
  }

  return {
    reset,
    update(dt) {
      t += dt;
      safe -= dt;
      popT -= dt;
      for (const s of shards) {
        s.life -= dt;
        s.v.y -= 20 * dt;
        s.m.position.addScaledVector(s.v, dt);
        s.m.rotation.x += s.w.x * dt;
        s.m.rotation.z += s.w.z * dt;
        s.m.scale.setScalar(clamp(s.life * 2.4, 0.01, 1));
        if (s.life <= 0) s.p.remove(s.m);
      }
      for (let i = shards.length - 1; i >= 0; i--) if (shards[i].life <= 0) shards.splice(i, 1);
      for (const f of floors) if (!f.gone && f.spin) f.g.rotation.y = f.rot + swing(f);
      if (dead) return;
      if (won) {
        vr = 1.6;
        rot += vr * dt;
      } else if (h.auto) {
        vr = bot(dt);
        rot += vr * dt;
      } else {
        const i = h.input;
        if (i.pressed) lastX = i.x;
        if (i.down) {
          const dx = i.x - lastX;
          lastX = i.x;
          rot += clamp(dx * (Math.PI / Math.min(520, Math.max(250, h.w * 0.62))) * 1.15, -0.8, 0.8);
        }
        vr += (i.axis * 4.6 - vr) * ease(20, dt);
        rot += vr * dt;
      }
      const sub = 3;
      for (let k = 0; k < sub; k++) {
        const s = dt / sub;
        const py = y;
        vy = Math.max(-15.5 - Math.min(combo, 6) * 0.6, vy - 27 * s);
        y += vy * s;
        const f = floors[at];
        if (!f) {
          const by = -floors.length * GAP;
          if (y - RAD <= by && vy < 0) {
            y = by + RAD;
            vy = 7.5;
            sq = 0.6;
            if (!won) {
              won = true;
              splat({ g: baseM as unknown as THREE.Group } as Floor, mod(-rot));
              for (let q = 0; q < 5; q++) st.bits.burst(rand(-2, 2), by + 1, rand(0, 2.4), ["#ffd23f", "#ff4f7b", "#7ff0ff", "#b6ff3a", "#ffffff"], 18, 8, 0.2, 1.4, 12);
              h.sound.thud();
              h.coin(5 + Math.min(10, bestCombo));
              const rate = bounces / floors.length;
              h.win(rate < 0.85 ? 3 : rate < 1.7 ? 2 : 1);
            }
          }
          continue;
        }
        if (vy < 0 && py - RAD >= f.y - 0.001 && y - RAD <= f.y) {
          const a = cellAt(f);
          const c = under(f, a);
          if (c === 0) {
            at++;
            combo++;
            bestCombo = Math.max(bestCombo, combo);
            shatter(f, 1.5);
            if (h.phase === "play" || h.auto) {
              h.sound.pop(Math.min(combo * 2, 18));
              if (combo > 1) {
                popT = 0.8;
                popS = combo >= 8 ? "UNREAL!" : combo >= 5 ? "ON FIRE!" : combo >= 3 ? "GREAT!" : "+2";
                if (combo >= 3) h.coin();
              }
            }
          } else if (c === 2 && !hot() && safe <= 0) return die();
          else {
            if (hot()) {
              at++;
              shatter(f, 5);
              st.shake = 0.22;
              st.bits.burst(0, f.y + 0.2, BR, ["#ffd23f", "#ff7a1a", theme.ok], 22, 6, 0.18, 0.7);
              h.sound.thud(1.2);
              h.sound.whoosh();
            } else {
              splat(f, a - f.rot * 0);
              st.bits.burst(0, f.y + 0.1, BR, [(BALLS[h.skin] ?? BALLS.cherry)[0]], 6, 2.4, 0.11, 0.4);
              if (h.phase === "play") h.sound.tone(210, 0.09, { type: "sine", vol: 0.2, to: 330 });
            }
            bounces++;
            combo = 0;
            y = f.y + RAD;
            vy = 9.2;
            sq = 0.62;
            vsq = 0;
          }
        }
      }
      h.score((at / floors.length) * 100);
      h.stat(`Level ${h.level}`);
    },
    draw(dt) {
      const d = Math.min(dt || 0.016, 1 / 30);
      tower.rotation.y = rot;
      vsq += ((1 - sq) * 380 - vsq * 15) * d;
      sq += vsq * d;
      const st2 = vy < -6 ? 1 + clamp((-vy - 6) / 40, 0, 0.25) : sq;
      ballM.position.set(0, y, BR);
      ballM.scale.set(1 / Math.sqrt(st2), st2, 1 / Math.sqrt(st2));
      flame.visible = hot() && !dead;
      flame.position.set(0, y + 0.12, BR);
      flame.scale.set(1 + Math.sin(t * 40) * 0.07, 1.25 + Math.sin(t * 33) * 0.1, 1);
      if (flame.visible && dt) st.bits.one(rand(-0.2, 0.2), y + 0.2, BR + rand(-0.2, 0.2), rand(-1, 1), rand(1, 4), rand(-1, 1), Math.random() < 0.5 ? "#ffb01f" : "#ff5a1f", 0.24, 0.4, -4);
      let py = y;
      trailM.forEach((m, i) => {
        m.visible = !dead && vy < -4;
        m.position.y += (py + 0.16 - m.position.y) * ease(44 - i * 3, d);
        m.position.z = BR;
        py = m.position.y;
      });
      const floorY = floors[at]?.y ?? -floors.length * GAP;
      const aim = Math.min(y + 0.6, floorY + 2.6);
      if (!dead) camY += (aim - camY) * ease(aim < camY ? 9 : 3, d);
      const tall = st.cam.aspect < 1;
      st.cam.position.set(0, camY + 3.5, tall ? 10.6 : 9.6);
      st.cam.lookAt(0, camY - 1.35, 0);
      for (const b of bubbles) {
        const u = b.userData;
        u.y += u.v * d;
        b.position.set(u.x, camY - 15 + mod((u.y - camY * 0.55) / 30 * TAU) / TAU * 30, u.z);
      }
      st.follow(0, camY - 1, 0);
      st.render(dt);
      ui.clear(dt);
      if (h.clean) return;
      if (h.phase !== "ready" && !won) {
        const w = Math.min(320, ui.w * 0.5);
        meter(ui, (ui.w - w) / 2, 58, w, 14, at / floors.length, "#ffffff", "rgba(20,16,40,.3)");
      }
      if (popT > 0 && h.phase === "play") {
        ui.g.globalAlpha = Math.min(1, popT * 3);
        label(ui.g, popS, ui.w / 2 + Math.min(150, ui.w * 0.27), ui.h * 0.4 - (0.8 - popT) * 60, (popS.length > 3 ? 34 : 28) * (popT > 0.7 ? 1 + (popT - 0.7) * 4 : 1), combo >= 3 ? "#ffd23f" : "#ffffff");
        ui.g.globalAlpha = 1;
      }
      if (h.phase === "play" && at === 0 && bounces < 5 && !h.auto) label(ui.g, h.input.touch ? "Drag to turn the tower" : "Drag, or use ← →", ui.w / 2, ui.h * 0.84, Math.min(28, ui.w * 0.06));
    },
    revive() {
      dead = false;
      safe = 2;
      combo = 0;
      y = (floors[at]?.y ?? 0) + 2.4;
      vy = 0;
      ballM.visible = true;
    },
    poster() {
      while (floors[at] && at < 5) at++;
      for (let i = 0; i < at; i++) floors[i].g.visible = false;
      const f = floors[at];
      for (let k = 0; k < 60 && under(f, cellAt(f)) !== 0; k++) rot += 0.1;
      f.g.visible = true;
      f.gone = false;
      shards.forEach((s) => s.p.remove(s.m));
      shards.length = 0;
      y = f.y + 1.25;
      vy = -12;
      combo = 4;
      dead = won = false;
      ballM.visible = true;
      popT = 0;
      camY = y;
      trailM.forEach((m, i) => (m.position.y = y + 0.3 + i * 0.19));
      this.draw(0);
      trailM.forEach((m, i) => (m.position.y = y + 0.24 + i * 0.2));
      st.cam.position.set(0, y + 3.1, 7.6);
      st.cam.lookAt(0, y - 0.95, 0);
      st.r.render(st.scene, st.cam);
      ui.clear(0);
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      ui.resize(w, hh, d);
    },
    destroy() {
      st.destroy();
      ui.destroy();
    },
  };
}
