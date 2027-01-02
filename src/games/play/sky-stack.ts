import { THREE, ball, bake, mesh, plain, rock } from "../kit/three";
import { View } from "../kit/view";
import { clamp, ease, lerp, rand, seeded, type Game, type Host } from "../kit/types";
import { label } from "../kit/two";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 96, root: 45, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 2, -1, 4, -1, 2, -1, 5, -1, 4, -1, 2, -1, 1, -1], beat: "soft" };

const H = 1, BASE = 5;
/** Hue start, hue step, saturation, lightness, then the sky low down and high up. */
const LOOK: Record<string, { h: number; d: number; s: number; l: number; low: [string, string]; high: [string, string] }> = {
  sunset: { h: 8, d: 5, s: 0.86, l: 0.6, low: ["#7a5cff", "#ffb58a"], high: ["#1a1450", "#c65a9e"] },
  ocean: { h: 165, d: 3.4, s: 0.75, l: 0.5, low: ["#3aa8ff", "#d2f4ff"], high: ["#0c2a6b", "#4bb4e8"] },
  candy: { h: 300, d: 9, s: 0.82, l: 0.7, low: ["#ff8fd0", "#ffe3c9"], high: ["#6a3fd0", "#ffa5dd"] },
  gold: { h: 38, d: 1.2, s: 0.95, l: 0.52, low: ["#26306b", "#e6a35a"], high: ["#080a26", "#5a3f8a"] },
};
interface Slab { m: THREE.Mesh; x: number; z: number; w: number; d: number; y: number }
interface Chip { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number }

export function create(h: Host): Game {
  const v = new View(h, { sky: LOOK.sunset.low, fog: [60, 190], fov: 32, sun: { dir: [-12, 26, 14], area: 16, power: 2.1 }, ambient: { sky: "#fff4ff", ground: "#9a86b8", power: 1.5 }, clouds: 1 });
  const st = v.st, unit = new THREE.BoxGeometry(1, 1, 1);
  const mats = new Map<number, THREE.MeshStandardMaterial>();
  const cols = new THREE.Color();
  const mk = (i: number) => {
    let m = mats.get(i);
    if (!m) {
      const L = LOOK[h.skin] ?? LOOK.sunset;
      m = plain("#ffffff", { roughness: 0.42, metalness: 0.02 });
      m.color.copy(cols.setHSL((((L.h + i * L.d) % 360) + 360) % 360 / 360, L.s, L.l + Math.sin(i * 0.35) * 0.05));
      mats.set(i, m);
    }
    return m;
  };
  const world = new THREE.Group();
  st.scene.add(world);
  // Islands drifting past, so climbing feels high.
  const isles: THREE.Mesh[] = [], R = seeded(5);
  for (let i = 0; i < 22; i++) {
    const p = [rock(2.4, "#8a6a5a", [0, -1.4, 0], [R(), R(), 0], [1, 0.9, 1]), ball(2.3, i % 3 ? "#7fd06a" : "#ffd0e8", [0, 0, 0], [1, 0.34, 1])];
    for (let k = 0; k < 3; k++) p.push(rock(0.7 + R() * 0.5, ["#4fb868", "#ff9ecf", "#63c97c"][k], [(R() - 0.5) * 2.4, 1, (R() - 0.5) * 2.4]));
    const m = mesh(bake(p), undefined, false), a = R() * 6.28, r = 17 + R() * 26;
    m.position.set(Math.cos(a) * r - 9, i * 7.5 - 4, Math.sin(a) * r - 15);
    if (m.position.x > -5 && m.position.z > -8) m.position.z -= 26;
    m.scale.setScalar(0.7 + R() * 1.1);
    isles.push(m);
    st.scene.add(m);
  }
  const puff = bake([ball(1.5, "#ffffff", [0, 0, 0], [1.3, 0.7, 1]), ball(1.1, "#ffffff", [1.5, -0.1, 0.2], [1.2, 0.7, 1]), ball(1, "#ffffff", [-1.5, -0.15, 0], [1.2, 0.7, 1]), ball(0.9, "#ffffff", [0.5, 0.6, 0.1])]);
  for (let i = 0; i < 26; i++) {
    const m = mesh(puff, plain("#ffffff", { transparent: true, opacity: 0.9, roughness: 1 }), false), a = R() * 6.28, r = 13 + R() * 26;
    m.position.set(Math.cos(a) * r - 8, i * 6.4 - 12, Math.sin(a) * r - 12);
    if (m.position.x > -5 && m.position.z > -8) m.position.z -= 26;
    m.rotation.y = 0.8;
    m.scale.setScalar(0.8 + R() * 1.3);
    isles.push(m);
    st.scene.add(m);
  }
  const rings: { m: THREE.Mesh; t: number }[] = [];
  const ringG = new THREE.PlaneGeometry(1, 1);
  const frameT = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.strokeStyle = "#fff";
    g.lineWidth = 9;
    g.strokeRect(7, 7, 114, 114);
    return new THREE.CanvasTexture(c);
  })();
  let slabs: Slab[] = [], chips: Chip[] = [], cur: Slab | null = null, axis = 0, pos = 0, way = 1, score = 0, streak = 0, t = 0, camY = 0, dead = false, out = 0, slip = 0, words: { s: string; t: number; y: number }[] = [], dist = 30, skin = "", keep = 0;

  const block = (x: number, y: number, z: number, w: number, d: number, i: number): Slab => {
    const m = mesh(unit, mk(i), true, true);
    m.position.set(x, y, z);
    m.scale.set(w, H, d);
    world.add(m);
    return { m, x, z, w, d, y };
  };
  const place = () => {
    const a = dead && score > 6 ? 1 : 0;
    out += (a - out) * ease(1.6, 0.016);
    const mid = lerp(camY, camY * 0.5, out), d = dist * lerp(1, clamp((score + 14) / 16, 1, 3.4), out), yaw = Math.PI / 4 + 0.12 + (h.phase === "ready" ? Math.sin(t * 0.25) * 0.2 : 0);
    st.cam.position.set(Math.sin(yaw) * d * 0.82, mid + d * 0.58, Math.cos(yaw) * d * 0.82);
    st.cam.lookAt(0, mid - 1.4, 0);
  };
  function spawn() {
    const top = slabs[slabs.length - 1];
    axis = 1 - axis;
    way = Math.random() < 0.5 ? 1 : -1;
    pos = -way * 8.5;
    cur = block(axis ? top.x : pos, top.y + H, axis ? pos : top.z, top.w, top.d, score + 1);
  }
  function fall(x: number, y: number, z: number, w: number, d: number, i: number, push: number) {
    const s = block(x, y, z, w, d, i);
    chips.push({ m: s.m, v: new THREE.Vector3(axis ? 0 : push, 0, axis ? push : 0), w: new THREE.Vector3(axis ? push * 0.7 : rand(-0.3, 0.3), 0, axis ? rand(-0.3, 0.3) : -push * 0.7), t: 0 });
  }
  function drop() {
    if (!cur) return;
    const top = slabs[slabs.length - 1], size = axis ? top.d : top.w, off = pos - (axis ? top.z : top.x), over = size - Math.abs(off);
    if (over <= 0) {
      world.remove(cur.m);
      fall(cur.x, cur.y, cur.z, cur.w, cur.d, score + 1, Math.sign(off) * 1.4);
      cur = null;
      dead = true;
      h.sound.lose();
      h.over("The tower is done");
      return;
    }
    score++;
    const perfect = Math.abs(off) < Math.max(0.13, size * 0.035);
    if (perfect) {
      streak++;
      cur.x = top.x;
      cur.z = top.z;
      if (streak >= 5) {
        // A hot streak grows the tower back.
        if (axis) cur.d = Math.min(BASE, cur.d + 0.35);
        else cur.w = Math.min(BASE, cur.w + 0.35);
      }
      const m = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ map: frameT, transparent: true, depthWrite: false, color: new THREE.Color("#ffffff").multiplyScalar(1.5) }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(cur.x, cur.y - H / 2 + 0.03, cur.z);
      m.userData = { w: cur.w, d: cur.d };
      world.add(m);
      rings.push({ m, t: 0 });
      h.sound.pop(Math.min(14, streak + 2));
      words = [{ s: streak > 1 ? `Perfect x${streak}` : "Perfect", t: 1, y: cur.y }];
      if (streak % 5 === 0) {
        h.coin(2);
        st.bits.burst(cur.x, cur.y + 1, cur.z, ["#ffd23f", "#ffffff", "#ff8fc8"], 24, 7, 0.24);
      }
    } else {
      streak = 0;
      const s = Math.sign(off), cut = Math.abs(off);
      if (axis) {
        cur.d = over;
        cur.z = top.z + off / 2;
        fall(cur.x, cur.y, cur.z + s * (over / 2 + cut / 2), cur.w, cut, score, s);
      } else {
        cur.w = over;
        cur.x = top.x + off / 2;
        fall(cur.x + s * (over / 2 + cut / 2), cur.y, cur.z, cut, cur.d, score, s);
      }
      h.sound.thud(0.7);
      h.sound.tone(220, 0.08, { type: "triangle", vol: 0.2, to: 160 });
    }
    cur.m.position.set(cur.x, cur.y, cur.z);
    cur.m.scale.set(cur.w, H, cur.d);
    slip = 1;
    slabs.push(cur);
    if (slabs.length > 46) world.remove(slabs[slabs.length - 46].m);
    h.score(score);
    spawn();
  }
  function sky() {
    const L = LOOK[h.skin] ?? LOOK.sunset, k = clamp(camY / 70, 0, 1), c = (a: string, b: string) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(), hz = c(L.low[1], L.high[1]);
    st.setSky(c(L.low[0], L.high[0]), hz);
    v.wash(c(L.low[0], L.high[0]), hz);
    (st.scene.fog as THREE.Fog).color.set(hz);
  }
  return {
    reset() {
      if (skin !== h.skin) {
        mats.forEach((m) => m.dispose());
        mats.clear();
        skin = h.skin;
      }
      world.clear();
      slabs = [];
      chips = [];
      rings.length = 0;
      words = [];
      score = streak = t = out = slip = keep = 0;
      dead = false;
      axis = 0;
      for (let i = -9; i <= 0; i++) slabs.push(block(0, i * H, 0, BASE, BASE, i));
      camY = 1;
      spawn();
      sky();
      place();
      h.score(0);
    },
    revive() {
      dead = false;
      out = 0;
      const top = slabs[slabs.length - 1];
      top.w = Math.max(top.w, 3);
      top.d = Math.max(top.d, 3);
      top.m.scale.set(top.w, H, top.d);
      spawn();
    },
    update(dt) {
      t += dt;
      const sp = Math.min(13, 6 + score * 0.085);
      if (cur && !dead) {
        pos += way * sp * dt;
        if (Math.abs(pos) > 8.5) {
          pos = Math.sign(pos) * 8.5;
          way = -way;
        }
        if (axis) cur.z = pos;
        else cur.x = pos;
        cur.m.position.set(cur.x, cur.y, cur.z);
        if (h.auto) {
          const top = slabs[slabs.length - 1], off = pos - (axis ? top.z : top.x);
          keep += dt;
          if (keep > 0.35 && Math.abs(off) < sp * dt * 0.75 + (score % 7 === 3 ? 0.35 : 0)) {
            keep = 0;
            drop();
          }
        } else if (h.input.pressed || h.input.hit("Space", "ArrowDown", "Enter")) drop();
      }
      for (const c of chips) {
        c.t += dt;
        c.v.y -= 22 * dt;
        c.m.position.addScaledVector(c.v, dt);
        c.m.rotation.x += c.w.x * dt * 2;
        c.m.rotation.z += c.w.z * dt * 2;
        if (c.t > 2.6) world.remove(c.m);
      }
      chips = chips.filter((c) => c.t <= 2.6);
      for (const r of rings) {
        r.t += dt * 1.8;
        const { w, d } = r.m.userData as { w: number; d: number }, k = 1 + r.t * 0.45;
        r.m.scale.set(w * k + 0.3, d * k + 0.3, 1);
        (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - r.t);
        if (r.t > 1) world.remove(r.m);
      }
      while (rings.length && rings[0].t > 1) rings.shift();
      words.forEach((w) => (w.t -= dt * 1.1));
      words = words.filter((w) => w.t > 0);
      slip = Math.max(0, slip - dt * 5);
      camY += (score * H + 1 - camY) * ease(4, dt);
      st.follow(0, camY, 0);
      if (score % 2 === 0) sky();
      isles.forEach((m, i) => {
        if (i < 22) m.rotation.y += dt * 0.05;
        m.position.x += Math.sin(t * 0.3 + i) * dt * 0.3;
        if (m.position.y < camY - 50) m.position.y += 165;
      });
    },
    draw(dt) {
      const top = slabs[slabs.length - 1];
      // A small squash as a slab lands.
      if (top) top.m.scale.y = H * (1 - Math.sin(slip * Math.PI) * 0.16);
      place();
      v.draw(dt, () => {
        for (const w of words) {
          const p = v.at(0, w.y + 1.4, 0);
          v.ov.g.globalAlpha = Math.min(1, w.t * 2);
          label(v.ov.g, w.s, p.x, p.y - (1 - w.t) * 46 - 30, 32 + Math.max(0, w.t - 0.8) * 50, "#ffffff", "rgba(60,20,90,.7)");
          v.ov.g.globalAlpha = 1;
        }
      });
    },
    poster() {
      words = [];
      for (let i = 0; i < 13; i++) {
        const q = slabs[slabs.length - 1];
        score++;
        slabs.push(block(q.x + Math.sin(i * 2) * 0.16, q.y + H, q.z + Math.cos(i * 3) * 0.16, q.w * 0.97, q.d * 0.97, score));
      }
      if (cur) world.remove(cur.m);
      axis = 1;
      const q = slabs[slabs.length - 1];
      cur = block(q.x, q.y + H, q.z + 2.4, q.w, q.d, score + 1);
      camY = score - 1.5;
      out = 0;
      dist = 27;
      sky();
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      dist = w < hh ? 33 : 28;
      place();
    },
    destroy() {
      mats.forEach((m) => m.dispose());
      v.destroy();
    },
  };
}

