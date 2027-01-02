import { THREE, bake, ball, box, carGeo, coinGeo, cyl, gemMat, light, mat, mesh, soft, treeGeo, pineGeo, palmGeo, type CarKind } from "../kit/three";
import { Many, View } from "../kit/view";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { clamp, ease, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 124, root: 38, mood: "minor", chords: [0, 5, 3, 4], lead: [0, -1, 4, -1, 2, -1, 0, 4, 5, -1, 4, -1, 2, 0, -1, -1] };

const CARS: Record<string, [CarKind, string, string]> = { ruby: ["sport", "#ff3b4e", "#ffffff"], mint: ["sedan", "#2fd6a4", "#ffffff"], sunny: ["sport", "#ffc42e", "#23212e"], night: ["suv", "#3a2f6a", "#7affd4"] };
/** Road, edge, side, sky top, sky low, sea of cloud, props. */
const LANDS: [string, string, string, string, string, string, 0 | 1 | 2][] = [["#4b5068", "#ffffff", "#ff8a5c", "#4fb4ff", "#ffe3c2", "#ffffff", 0], ["#3f5a6a", "#eafff8", "#34c6a0", "#3ac0d8", "#e2fff0", "#c9f7e6", 2], ["#56497a", "#ffe6ff", "#c86af0", "#5a3fc8", "#ffb8e0", "#e0b0f4", 0], ["#5f7488", "#ffffff", "#8fc8ff", "#6aa8e8", "#ffffff", "#e6f2ff", 1], ["#2c2f4a", "#ffd23f", "#ff4f7a", "#15163a", "#7a3f8a", "#4a2f6a", 2]];
interface Seg { x: number; z: number; len: number; dir: 0 | 1; w: number; i: number; passed: boolean; drop: number; pop: number; land: number; coins: { x: number; z: number; got: boolean }[]; star: { x: number; z: number; got: boolean } | null; props: [number, number, number, number, number][] }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#4fb4ff", "#ffe3c2"], fog: [60, 130], fov: 34, sun: { dir: [9, 20, 4], area: 26, power: 2.6, color: "#fff1d8" }, ambient: { sky: "#eaf2ff", ground: "#d8b8a8", power: 2 }, bloom: 0.05, threshold: 1.6, clouds: 0 }), st = v.st, S = st.scene;
  const unit = new THREE.BoxGeometry(1, 1, 1), whiteM = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const top = new Many(S, unit, whiteM, 40, false, true), edge = new Many(S, unit, whiteM, 120, true, true), base = new Many(S, unit, whiteM, 80, true, true), dash = new Many(S, unit, whiteM, 220, false, true), coins = new Many(S, coinGeo(), gemMat, 120), stars = new Many(S, bake([soft(0.9, 0.9, 0.9, 0.2, "#ff4fa0"), soft(0.95, 0.22, 0.95, 0.08, "#ffe14a"), soft(0.22, 0.95, 0.95, 0.08, "#ffe14a")]), mat.glow, 12);
  const props = [new Many(S, treeGeo("#ff9a8a", "#f27a70"), mat.solid, 60), new Many(S, pineGeo(true), mat.solid, 60), new Many(S, palmGeo(), mat.solid, 60)], isle = new Many(S, bake([cyl(1, 0.8, 0.5, 9, "#ffffff", [0, -0.25, 0]), cyl(0.8, 0.15, 1.2, 9, "#d9b8a0", [0, -1.1, 0])]), mat.solid, 90, true, true);
  const puffs = new Many(S, bake([ball(1, "#ffffff", [0, 0, 0], [1.5, 0.6, 1]), ball(0.8, "#ffffff", [1.2, 0.05, 0.2], [1, 0.6, 1]), ball(0.7, "#ffffff", [-1.2, 0, -0.1], [1, 0.6, 1])]), new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.85 }), 60, false);
  const marksM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1a1626", transparent: true, opacity: 0.35, depthWrite: false }), 260), mo = new THREE.Object3D();
  marksM.frustumCulled = false;
  S.add(marksM);
  const car = new THREE.Group(), glow = mesh(new THREE.PlaneGeometry(3, 5).rotateX(-Math.PI / 2), light("#7affd4", { transparent: true, opacity: 0, depthWrite: false }), false);
  let body: THREE.Mesh | null = null, shown = "";
  S.add(car);
  car.add(glow);
  glow.position.y = 0.05;
  let segs: Seg[] = [], count = 0, px = 0, pz = 0, py = 0, vy = 0, face = 0, going = 0, spin = 0, sp = 12, t = 0, passed = 0, score = 0, combo = 0, falling = false, twice = 0, mk = 0, land = 0, dirOf: 0 | 1 = 0, cx = 0, cz = 0, note = "", noteT = 0, safe = 0, started = false, screech = 0, tone = 0, roll = 0;
  const skyA = new THREE.Color(), skyB = new THREE.Color();
  const wide = (i: number) => lerp(5.6, 3.7, clamp(i / 130, 0, 1));
  /** dir 0 runs north (-z), dir 1 runs east (+x). Each piece starts in the corner of the one before. */
  function add() {
    const p = segs[segs.length - 1], i = count++, w = wide(i), dir: 0 | 1 = p ? ((1 - p.dir) as 0 | 1) : 0, easy = i < 4;
    const len = i === 0 ? 26 : easy ? rand(15, 18) : Math.random() < 0.22 ? rand(w * 1.5, w * 1.9) : rand(9, 20);
    let x = 0, z = 0;
    if (p) {
      // Middle of the square where the two meet.
      x = p.dir ? p.x + p.len - p.w / 2 : p.x;
      z = p.dir ? p.z : p.z - p.len + p.w / 2;
      if (dir) x -= p.w / 2;
      else z += p.w / 2;
      if (p.dir === 0 && dir === 1) z = p.z - p.len + w / 2;
      if (p.dir === 1 && dir === 0) x = p.x + p.len - w / 2;
    }
    const s: Seg = { x, z, len: len + (p ? p.w : 0), dir, w, i, passed: false, drop: 0, pop: i < 9 ? 1 : 0, land: Math.floor(i / 24) % LANDS.length, coins: [], star: null, props: [] };
    const on = (d: number, o: number): [number, number] => (dir ? [s.x + d, s.z + o] : [s.x + o, s.z - d]);
    if (i > 0) {
      const n = Math.floor((s.len - w * 1.6) / 2.2), side = Math.random() < 0.5 ? -1 : 1;
      if (Math.random() < 0.7) for (let k = 0; k < n; k++) {
        const [a, b] = on(w * 1.1 + k * 2.2, side * w * 0.2);
        s.coins.push({ x: a, z: b, got: false });
      }
      if (i > 6 && i % 11 === 5) {
        const [a, b] = on(s.len * 0.55, 0);
        s.star = { x: a, z: b, got: false };
        s.coins = [];
      }
      // Little floating islands on the outside.
      for (const o of [-1, 1]) if (Math.random() < 0.6) {
        const [a, b] = on(s.len * rand(0.3, 0.7), o * (w / 2 + rand(4, 8)));
        s.props.push([a, rand(-2.4, -0.8), b, rand(0, 6), rand(1.5, 2.6)]);
      }
    }
    segs.push(s);
  }
  const inside = (s: Seg, x: number, z: number, m: number) => (s.dir ? x > s.x - m && x < s.x + s.len + m && Math.abs(z - s.z) < s.w / 2 + m : z < s.z + m && z > s.z - s.len - m && Math.abs(x - s.x) < s.w / 2 + m);
  const here = () => segs.find((s) => !s.passed) ?? segs[0];
  function bot() {
    // Pick the leg to follow, then steer the nose towards its middle line.
    const s = here(), n = segs[segs.indexOf(s) + 1], lead = sp * 0.27 + 0.2, near = !!n && (s.dir ? n.x - px : pz - n.z) < lead, q = near ? n : s;
    const off = q.dir ? pz - q.z : px - q.x, want = (q.dir ? Math.PI / 2 : 0) + clamp(off * -0.2, -0.5, 0.5);
    return face + spin * 0.1 < want;
  }
  return {
    reset() {
      if (shown !== h.skin) {
        shown = h.skin;
        if (body) car.remove(body);
        const c = CARS[h.skin] ?? CARS.ruby;
        body = mesh(carGeo(...c), mat.gloss);
        body.scale.setScalar(0.74);
        car.add(body);
      }
      segs = [];
      count = passed = score = combo = twice = vy = py = spin = noteT = mk = land = safe = screech = roll = 0;
      falling = started = false;
      px = 0;
      pz = -5;
      face = going = 0;
      sp = 11;
      marksM.count = 0;
      for (let i = 0; i < 9; i++) add();
      cx = px;
      cz = pz - 4;
      h.score(0);
      v.wash(LANDS[0][4], LANDS[0][3]);
      skyA.set(LANDS[0][3]);
      skyB.set(LANDS[0][4]);
    },
    revive() {
      const s = here();
      px = s.dir ? s.x + s.w * 0.9 : s.x;
      pz = s.dir ? s.z : s.z - s.w * 0.9;
      face = going = s.dir ? Math.PI / 2 : 0;
      py = vy = spin = roll = 0;
      falling = false;
      safe = 1.2;
      sp = Math.max(11, sp * 0.8);
    },
    update(dt) {
      const i = h.input;
      t += dt;
      noteT -= dt;
      safe = Math.max(0, safe - dt);
      twice = Math.max(0, twice - dt);
      const right = h.auto ? bot() : i.down || i.held("Space", "ArrowRight", "KeyD", "ArrowUp", "KeyW");
      if (right) started = true;
      if (!falling) {
        sp = Math.min(21, 11 + passed * 0.055 + Math.min(2, t * 0.1));
        if (safe > 0) {
          // Keep the nose along the road for a moment after coming back.
          face += (((here().dir ? Math.PI / 2 : 0) as number) - face) * ease(5, dt);
        } else if (started || t > 1.6 || h.auto) {
          const want = right ? Math.PI / 2 + 0.12 : -0.12;
          spin += ((want - face) * 7.5 - spin) * ease(13, dt);
          const lim = 2.9 + sp * 0.075;
          spin = clamp(spin, -lim, lim);
          face += spin * dt;
        }
        // The car travels where it was pointing a moment ago: that is the drift.
        going += (face - going) * ease(7.2, dt);
        const slip = face - going;
        px += Math.sin(going) * sp * dt;
        pz -= Math.cos(going) * sp * dt;
        roll += (clamp(-slip * 0.35, -0.2, 0.2) - roll) * ease(10, dt);
        if (Math.abs(slip) > 0.16) {
          screech += dt;
          for (const o of [-0.6, 0.6]) {
            const a = px + Math.cos(face) * o - Math.sin(face) * 1, b = pz + Math.sin(face) * o + Math.cos(face) * 1;
            mo.position.set(a, 0.03, b);
            mo.rotation.set(0, -going, 0);
            mo.scale.set(1, 1, 1);
            mo.updateMatrix();
            marksM.setMatrixAt(mk++ % 260, mo.matrix);
            marksM.count = Math.min(260, mk);
            marksM.instanceMatrix.needsUpdate = true;
            if (Math.random() < 0.45) st.bits.one(a, 0.2, b, rand(-0.7, 0.7), rand(0.5, 1.4), rand(-0.7, 0.7), "#ffffff", 0.24, 0.55, -1);
          }
          tone -= dt;
          if (tone < 0 && !h.auto) {
            tone = 0.09;
            h.sound.noise(0.11, { f: 1900 + rand(-200, 200), type: "bandpass", q: 6, vol: 0.06 });
          }
        } else screech = 0;
        const s = here(), at = segs.indexOf(s), nx = segs[at + 1];
        // Moving on to the next piece counts one.
        if (nx && inside(nx, px, pz, 0) && (nx.dir ? px > s.x + s.w / 2 : pz < s.z - s.w / 2)) {
          s.passed = true;
          passed++;
          // How close the car came to the inside corner.
          const ix = nx.dir ? s.x + s.w / 2 : nx.x - nx.w / 2, iz = nx.dir ? nx.z + nx.w / 2 : s.z - s.w / 2, d = Math.hypot(px - ix, pz - iz), tight = d < 1.75;
          combo = tight ? combo + 1 : 0;
          const add1 = (1 + Math.min(4, combo)) * (twice > 0 ? 2 : 1);
          score += add1;
          if (combo > 0) {
            note = combo > 2 ? `Tight corner x${combo}` : "Tight corner!";
            noteT = 0.9;
            h.sound.coin(Math.min(12, combo));
            st.bits.burst(ix, 0.6, iz, ["#ffe14a", "#ffffff"], 8, 4, 0.16, 0.5);
          } else h.sound.pop(passed % 6);
          h.score(score);
          dirOf = nx.dir;
          land = nx.land;
        }
        for (const g of segs) {
          for (const c of g.coins) if (!c.got && (c.x - px) ** 2 + (c.z - pz) ** 2 < 2.1) {
            c.got = true;
            h.coin(twice > 0 ? 2 : 1);
            st.bits.burst(c.x, 0.9, c.z, ["#ffe14a", "#fff3b0"], 5, 3, 0.12, 0.4);
          }
          if (g.star && !g.star.got && (g.star.x - px) ** 2 + (g.star.z - pz) ** 2 < 3.4) {
            g.star.got = true;
            twice = 9;
            note = "Double points!";
            noteT = 1.2;
            h.sound.winner();
            st.bits.burst(g.star.x, 1, g.star.z, ["#ff4fa0", "#ffe14a", "#ffffff"], 20, 6, 0.2, 0.7);
          }
        }
        if (safe <= 0 && !segs.some((g) => inside(g, px, pz, 0.35))) {
          falling = true;
          vy = 1.5;
          h.sound.tone(520, 0.7, { type: "sine", vol: 0.25, to: 90 });
        }
      } else {
        vy -= 30 * dt;
        py += vy * dt;
        px += Math.sin(going) * sp * 0.7 * dt;
        pz -= Math.cos(going) * sp * 0.7 * dt;
        face += spin * 0.5 * dt;
        roll += dt * 2.4;
        if (py < -13) {
          h.over(`${passed} corners`);
          return;
        }
      }
      // Pieces rise in ahead and drop away behind.
      while (segs.length < 12 || segs.filter((s) => !s.passed).length < 10) add();
      segs.forEach((s) => {
        s.pop = Math.min(1, s.pop + dt * 1.7);
        if (s.passed) s.drop += dt;
      });
      while (segs[0].drop > 1.5) segs.shift();
      car.position.set(px, py, pz);
      car.rotation.set(falling ? roll * 0.7 : 0, -face, roll, "YXZ");
      (glow.material as THREE.MeshBasicMaterial).opacity = twice > 0 ? 0.35 + Math.sin(t * 12) * 0.15 : 0;
      const L = LANDS[land];
      skyA.lerp(new THREE.Color(L[3]), ease(1.5, dt));
      skyB.lerp(new THREE.Color(L[4]), ease(1.5, dt));
      v.wash(`#${skyB.getHexString()}`, `#${skyA.getHexString()}`);
      const e = ease(falling ? 1 : 4.2, dt);
      cx += (px + (dirOf ? 3.6 : 1.5) - cx) * e;
      cz += (pz - (dirOf ? 1.5 : 3.6) - cz) * e;
    },
    draw(dt) {
      const tall = h.h > h.w, k = tall ? 1.3 : 1;
      [top, edge, base, dash, coins, stars, isle, puffs, ...props].forEach((m) => m.start());
      for (const s of segs) {
        const L = LANDS[s.land], up = s.passed ? -(s.drop ** 2) * 9 : -((1 - s.pop) ** 3) * 12, mx = s.dir ? s.x + s.len / 2 : s.x, mz = s.dir ? s.z : s.z - s.len / 2, a = s.dir ? s.len : s.w, b = s.dir ? s.w : s.len, y = up - s.i * 0.0006;
        top.put(mx, y - 0.1, mz, 0, a, 0.2, b, L[0]);
        base.put(mx, y - 0.75, mz, 0, a - 0.1, 1.1, b - 0.1, L[2]);
        base.put(mx, y - 1.7, mz, 0, a * 0.82, 0.9, b * 0.82, L[2]);
        // Kerbs along the long sides, open where the next piece joins.
        for (const o of [-1, 1]) {
          const join = s.dir ? o < 0 : o > 0, cut = join ? s.w : 0, from = s.i && o === (s.dir ? 1 : -1) ? s.w : 0, l = s.len - cut - from;
          const q = from + l / 2, [ex, ez] = s.dir ? [s.x + q, s.z + o * (s.w / 2 - 0.11)] : [s.x + o * (s.w / 2 - 0.11), s.z - q];
          edge.put(ex, y + 0.035, ez, 0, s.dir ? l : 0.22, 0.08, s.dir ? 0.22 : l, L[1]);
        }
        edge.put(s.dir ? s.x + s.len - 0.11 : s.x, y + 0.035, s.dir ? s.z : s.z - s.len + 0.11, 0, s.dir ? 0.22 : s.w, 0.08, s.dir ? s.w : 0.22, L[1]);
        for (let q = s.w * 1.25; q < s.len - s.w * 1.1; q += 2.2) dash.put(s.dir ? s.x + q : s.x, y + 0.012, s.dir ? s.z : s.z - q, 0, s.dir ? 1 : 0.14, 0.01, s.dir ? 0.14 : 1, L[1]);
        for (const c of s.coins) if (!c.got) coins.put(c.x, up + 0.75 + Math.sin(t * 3 + c.x + c.z) * 0.1, c.z, t * 2.6, 0.95);
        if (s.star && !s.star.got) stars.put(s.star.x, up + 1 + Math.sin(t * 4) * 0.15, s.star.z, t * 2, 1.15);
        for (const [x, yy, z, ry, sc] of s.props) {
          isle.put(x, yy + up, z, ry, sc, sc, sc, ["#9be08a", "#ffe0a0", "#d9a8ff", "#ffffff", "#6a5aa8"][s.land]);
          props[L[6]].put(x, yy + up, z, ry, 0.7 + sc * 0.12);
        }
      }
      const c0 = Math.round(cx / 14), c1 = Math.round(cz / 14);
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
        const q = Math.abs(Math.sin((c0 + a) * 12.9 + (c1 + b) * 78.2) * 43758.5) % 1;
        if (q < 0.7) puffs.put((c0 + a) * 14 + q * 9, -13 - q * 5, (c1 + b) * 14 - q * 7, q * 6, 3.2 + q * 3, 3, 3.2 + q * 3, LANDS[land][5]);
      }
      [top, edge, base, dash, coins, stars, isle, puffs, ...props].forEach((m) => m.done());
      const c = st.cam;
      c.position.set(cx - 12.5 * k, 21 * k, cz + 12.5 * k);
      c.lookAt(cx, 0, cz);
      st.follow(cx, 0, cz);
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const o = v.ov, g = o.g;
        if (twice > 0) {
          rr(g, o.w / 2 - 70, 58, 140, 30, 15);
          g.fillStyle = INK;
          g.fill();
          rr(g, o.w / 2 - 67, 61, Math.max(24, (134 * twice) / 9), 24, 12);
          g.fillStyle = "#ff4fa0";
          g.fill();
          label(g, "Double points", o.w / 2, 74, 15, "#ffffff", "");
        }
        if (noteT > 0) {
          const p = v.at(px, 3, pz);
          g.globalAlpha = clamp(noteT * 3, 0, 1);
          label(g, note, clamp(p.x, 90, o.w - 90), p.y - (1 - noteT) * 20, 24, "#ffe14a");
          g.globalAlpha = 1;
        }
        if (!started && !h.auto) label(g, h.input.touch ? "Hold to turn right, let go to turn left" : "Hold the button or Space to turn right", o.w / 2, o.h - 34, Math.min(20, o.w / 22), "#ffffff");
      });
    },
    poster() {
      const s = segs[2];
      px = s.dir ? s.x + s.w * 0.5 : s.x;
      pz = s.dir ? s.z : s.z - s.w * 0.5;
      face = s.dir ? 1.15 : 0.35;
      cx = px + 1.6;
      cz = pz - 1.6;
      car.position.set(px, 0, pz);
      car.rotation.set(0, -face, -0.1, "YXZ");
      for (let i = 0; i < 26; i++) st.bits.one(px - Math.sin(face) * rand(1, 2.6) + rand(-0.8, 0.8), rand(0.2, 0.7), pz + Math.cos(face) * rand(1, 2.6) + rand(-0.8, 0.8), 0, 1, 0, "#ffffff", rand(0.25, 0.5), 0.8, 0);
      st.bits.update(0.05);
      this.draw(0);
      const c = st.cam;
      c.fov = 36;
      c.position.set(px + Math.sin(face + 0.62) * 5.2, 2.5, pz - Math.cos(face + 0.62) * 5.2);
      c.lookAt(px, 0.5, pz);
      c.updateProjectionMatrix();
      v.draw(0);
    },
    resize: (w, hh, d) => v.resize(w, hh, d),
    destroy: () => v.destroy(),
  };
}
