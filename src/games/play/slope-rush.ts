import { Pool, Stage, THREE, bake, bendable, box, light, mat, mesh, paint, tex, gemMat } from "../kit/three";
import { Glow } from "../kit/look";
import { clamp, ease, pick, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 140, root: 31, mood: "minor", chords: [0, 0, 5, 6], lead: [0, 2, 1, 2, 0, 2, 3, 2, 0, 2, 1, 2, 4, 3, 2, 1] };

const LEN = 26;
const K = 0.36; // downhill gradient
const ANG = Math.atan(K);
const BALLS: Record<string, [string, string]> = { lime: ["#d4ff3a", "#35c46b"], magma: ["#ffb01f", "#ff3b1f"], ice: ["#e9fbff", "#3ab6ff"], royal: ["#ffd23f", "#8a3ffc"] };
interface Seg {
  s: number;
  x: number;
  w: number;
  y: number;
  roll: number;
  m: THREE.Mesh;
  pool: Pool;
}
interface Block {
  s: number;
  x: number;
  w: number;
  seg: Seg;
  mv: number;
  ph: number;
  m: THREE.Mesh;
}
interface Gem {
  s: number;
  x: number;
  seg: Seg;
  m: THREE.Mesh;
}

export function create(h: Host): Game {
  const st = new Stage(h, { sky: ["#03141d", "#0f5b57"], fog: [60, 190], fov: 68, sun: { color: "#eafff2", power: 2.2, dir: [8, 26, 4], area: 30 }, ambient: { sky: "#aef5dc", ground: "#0c3b3a", power: 1.5 } });
  const glow = new Glow(st, 0.6, 0.55, 0.8);
  const grid = tex(256, 256, (g) => {
    g.fillStyle = "#07322f";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#1c8f6d";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
    g.strokeStyle = "#0e5a4c";
    g.strokeRect(64, 64, 128, 128);
  });
  const topMat = bendable(new THREE.MeshStandardMaterial({ map: grid, roughness: 0.35, metalness: 0.2, emissive: "#0b5a45", emissiveMap: grid, emissiveIntensity: 0.9 }));
  const plat = (w: number) => {
    const g = new THREE.PlaneGeometry(w, LEN);
    g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(w / 2), uv.getY(i) * (LEN / 2));
    const m = mesh(g, topMat, false, true);
    m.add(mesh(box(w, 1.3, LEN, "#052422", [0, -0.68, 0]), mat.solid, true));
    m.add(mesh(bake([box(0.16, 0.22, LEN, "#b6ff3a", [-w / 2, 0.04, 0]), box(0.16, 0.22, LEN, "#b6ff3a", [w / 2, 0.04, 0]), box(w, 0.1, 0.16, "#3cffb0", [0, 0.03, -LEN / 2]), box(w, 0.1, 0.16, "#3cffb0", [0, 0.03, LEN / 2])]), mat.glow, false));
    return m;
  };
  const W = [7, 10, 14];
  const plats = W.map((w) => new Pool(st.scene, () => plat(w)));
  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const redTex = tex(128, 128, (g) => {
    g.fillStyle = "#ff2440";
    g.fillRect(0, 0, 128, 128);
    g.lineWidth = 10;
    g.strokeStyle = "#ffb3a8";
    g.strokeRect(0, 0, 128, 128);
    g.fillStyle = "#c30f33";
    g.fillRect(30, 30, 68, 68);
  });
  const red = bendable(new THREE.MeshStandardMaterial({ map: redTex, emissive: "#ff1c3c", emissiveMap: redTex, emissiveIntensity: 0.55, roughness: 0.4 }));
  const blocksP = new Pool(st.scene, () => mesh(blockGeo, red));
  const gemG = bake([paint(new THREE.OctahedronGeometry(0.5, 0), "#ffd23f", [0, 0, 0], [0, 0, 0], [0.85, 1.2, 0.85])]);
  const gemsP = new Pool(st.scene, () => mesh(gemG, gemMat));
  const towers = [18, 34, 52].map((H, v) => {
    const p = [box(7, H, 7, "#06302f")];
    for (let i = 0; i < H / 3; i++) p.push(box(7.1, 0.1, 7.1, i % 4 === v ? "#b6ff3a" : "#0d6b57", [0, -H / 2 + i * 3, 0]));
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.push(box(0.2, H, 0.2, "#1fae86", [a * 3.5, 0, b * 3.5]));
    return bake(p);
  });
  const towersP = new Pool(st.scene, () => mesh(pick(towers), mat.glow, false));

  // A ringed moon and stars keep the horizon interesting.
  const far = new THREE.Group();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(46, 40, 28), new THREE.MeshStandardMaterial({ color: "#ffcf5a", emissive: "#ff7a3c", emissiveIntensity: 0.55, roughness: 1, fog: false }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(60, 84, 80), new THREE.MeshBasicMaterial({ color: "#d4ff3a", transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false }));
  ring.rotation.set(1.25, 0.35, 0);
  moon.add(ring);
  moon.position.set(120, 40, -470);
  const starPos = new Float32Array(900);
  for (let i = 0; i < 900; i += 3) starPos.set([rand(-600, 600), rand(-90, 320), rand(-520, -480)], i);
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: "#d9fff0", size: 2.2, fog: false }));
  far.add(moon, stars);
  st.scene.add(far);

  const ballTex = (a: string, b: string) =>
    tex(256, 128, (g) => {
      g.fillStyle = a;
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = b;
      for (let i = 0; i < 8; i += 2) g.fillRect(i * 32, 0, 32, 128);
      g.fillStyle = "#ffffff";
      g.fillRect(0, 58, 256, 12);
    });
  const R = 0.75;
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.1, emissiveIntensity: 0.35 }));
  ballM.castShadow = true;
  const halo = mesh(paint(new THREE.TorusGeometry(R * 1.5, 0.05, 8, 40), "#ffffff", [0, 0, 0], [Math.PI / 2, 0, 0]), light("#d4ff3a", { transparent: true, opacity: 0.7 }), false);
  st.scene.add(ballM, halo);
  let shown = "-";

  let segs: Seg[] = [], blocks: Block[] = [], gems: Gem[] = [];
  let s = 0, x = 0, y = 0, vy = 0, vx = 0, sp = 0, dead = false, t = 0, end = 0, nextY = 0, nextX = 0, safe = 0, camY = 0, camX = 0, roll = 0, gemN = 0, air = 0, towerS = 0;
  const q = new THREE.Quaternion();
  const ax = new THREE.Vector3();
  let bends = 0;

  const surf = (g: Seg, at: number, px: number) => g.y - K * (at - g.s) + Math.tan(g.roll) * (px - g.x);
  function add() {
    const n = segs.length ? (segs[segs.length - 1].s + LEN) / LEN : 0;
    const hard = clamp(end / 2200, 0, 1);
    const wi = end < 60 ? 2 : Math.random() < 0.25 + hard * 0.35 ? 0 : Math.random() < 0.6 ? 1 : 2;
    const w = W[wi];
    const gap = end < 60 ? 0 : Math.random() < 0.55 ? rand(1.5, 4 + hard * 2.5) : 0;
    const fall = gap ? rand(0.4, 2.2) : 0;
    if (end > 60) nextX += rand(-1, 1) * (3.2 + hard * 2.4);
    const g: Seg = { s: end + gap, x: nextX, w, y: nextY - fall - K * gap, roll: end > 200 && wi === 2 && Math.random() < 0.4 ? pick([-1, 1]) * rand(0.08, 0.2) : 0, m: null as unknown as THREE.Mesh, pool: plats[wi] };
    g.m = plats[wi].add(g.x, g.y - (K * LEN) / 2, -(g.s + LEN / 2));
    g.m.rotation.set(-ANG, 0, g.roll);
    g.m.scale.set(1, 1, 1 / Math.cos(ANG));
    segs.push(g);
    if (end > 60) {
      const rows = wi === 2 ? 2 : 1;
      const lane = rand(-1, 1) * (w / 2 - 1.8);
      let last = -1;
      for (let r = 0; r < rows; r++) {
        if (Math.random() < 0.25 - hard * 0.15) continue;
        const at = g.s + LEN * (rows === 1 ? 0.6 : 0.34 + r * 0.42);
        const slots = Math.floor(w / 2.3);
        // Two rows on one platform keep their gaps close enough to steer between.
        const open = last < 0 ? Math.floor(rand(0, slots)) : clamp(last + pick([-1, 0, 1]), 0, slots - 1);
        last = open;
        const mv = hard > 0.12 && Math.random() < 0.3;
        if (mv) {
          block(g, at, g.x, 2.4, w / 2 - 1.6);
        } else
          for (let i = 0; i < slots; i++) {
            if (Math.abs(i - open) < (hard > 0.6 ? 1 : 1.5) || Math.random() < 0.35) continue;
            block(g, at, g.x + ((i + 0.5) / slots - 0.5) * w, (w / slots) * 0.86, 0);
          }
      }
      if (Math.random() < 0.6)
        for (let i = 0; i < 3; i++) {
          const m = gemsP.add(0, 0, 0);
          gems.push({ s: g.s + 5 + i * 2.6, x: g.x + lane, seg: g, m });
        }
    }
    end = g.s + LEN;
    nextY = g.y - K * LEN;
    return n;
  }
  function block(g: Seg, at: number, bx: number, w: number, mv: number) {
    const m = blocksP.add(bx, 0, -at);
    const hh = rand(1.5, 2.8);
    m.scale.set(w, hh, 1.7);
    m.position.y = surf(g, at, bx) + hh / 2 - 0.3;
    blocks.push({ s: at, x: bx, w, seg: g, mv, ph: rand(0, 6), m });
  }
  function reset() {
    plats.forEach((p) => p.clear());
    blocksP.clear();
    gemsP.clear();
    towersP.clear();
    segs = [];
    blocks = [];
    gems = [];
    s = 4;
    x = vx = vy = end = nextX = nextY = safe = air = t = gemN = roll = camX = bends = 0;
    towerS = -20;
    sp = 19;
    dead = false;
    while (end < 200) add();
    y = surf(segs[0], s, 0) + R;
    camY = y;
    if (shown !== h.skin) {
      const [a, b] = BALLS[h.skin] ?? BALLS.lime;
      const m = ballM.material as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.map = m.emissiveMap = ballTex(a, b);
      m.emissive.set("#ffffff");
      m.needsUpdate = true;
      (halo.material as THREE.MeshBasicMaterial).color.set(a);
      shown = h.skin;
    }
  }
  function die(title: string) {
    if (dead) return;
    dead = true;
    st.shake = 0.7;
    h.sound.boom();
    const [a, b] = BALLS[h.skin] ?? BALLS.lime;
    st.bits.burst(x, y, -s, [a, b, "#ffffff"], 46, 13, 0.42, 1.1);
    h.over(title);
  }
  function bot(): number {
    let tx = 0;
    const look = s + 8 + sp * 0.28;
    const g = segs.find((q2) => look >= q2.s - 5 && look < q2.s + LEN) ?? segs[0];
    tx = clamp(x, g.x - g.w / 2 + 1.5, g.x + g.w / 2 - 1.5);
    const near = blocks.filter((b) => b.s > s - 1 && b.s < s + sp * 0.95);
    if (near.length) {
      const row = Math.min(...near.map((b) => b.s));
      const rowB = near.filter((b) => b.s < row + 0.5);
      const seg = rowB[0].seg;
      const dt2 = (row - s) / sp;
      let best = 1e9;
      for (let c = seg.x - seg.w / 2 + 1.1; c <= seg.x + seg.w / 2 - 1.1; c += 0.4) {
        const clear = rowB.every((b) => Math.abs(c - (b.mv ? seg.x + Math.sin((t + dt2) * 1.7 + b.ph) * b.mv : b.x)) > b.w / 2 + R + 0.35);
        const cost = Math.abs(c - x) + (clear ? 0 : 100) + Math.abs(c - g.x) * 0.15;
        if (cost < best) {
          best = cost;
          tx = c;
        }
      }
    }
    return clamp((tx - x) * 0.7 - vx * 0.14, -1, 1);
  }

  return {
    reset,
    update(dt) {
      t += dt;
      if (dead) return;
      const i = h.input;
      const steer = h.auto ? bot() : clamp(i.axis + (i.down ? clamp((i.x - h.w / 2) / (h.w * 0.22), -1, 1) : 0), -1, 1);
      sp = Math.min(54, sp + dt * 0.42);
      safe -= dt;
      s += sp * dt;
      const g = segs.find((q2) => s >= q2.s && s < q2.s + LEN && Math.abs(x - q2.x) < q2.w / 2 + 0.35);
      vx += steer * 58 * dt - vx * 3.1 * dt;
      if (g) vx -= Math.sin(g.roll) * 26 * dt;
      x += vx * dt;
      vy -= 34 * dt;
      y += vy * dt;
      let on = false;
      if (g) {
        const f = surf(g, s, x) + R;
        if (y <= f && y > f - 2.4) {
          if (air > 0.25) {
            h.sound.thud(0.7);
            st.bits.burst(x, f - R, -s, ["#b6ff3a", "#3cffb0"], 10, 5, 0.18, 0.4);
          }
          y = f;
          vy = -K * sp;
          on = true;
        }
      }
      air = on ? 0 : air + dt;
      const below = segs.find((q2) => s < q2.s + LEN)!;
      if (y < surf(below, s, below.x) - 9) die("Lost in the drop");
      for (const b of blocks) {
        if (b.mv) {
          b.x = b.seg.x + Math.sin(t * 1.7 + b.ph) * b.mv;
          b.m.position.x = b.x;
        }
        if (Math.abs(b.s - s) < 0.85 + R * 0.75 && Math.abs(b.x - x) < b.w / 2 + R * 0.72 && y < b.m.position.y + b.m.scale.y / 2 + R * 0.5) {
          if (safe > 0) continue;
          die("Smashed!");
          break;
        }
      }
      for (const c of [...gems]) {
        const cy = surf(c.seg, c.s, c.x) + 1;
        c.m.position.set(c.x, cy + Math.sin(t * 4 + c.s) * 0.12, -c.s);
        c.m.rotation.y = t * 3;
        if (Math.abs(c.s - s) < 1.3 && Math.abs(c.x - x) < 1.45 && Math.abs(cy - y) < 1.8) {
          h.coin();
          h.sound.coin(gemN++ % 6);
          st.bits.burst(c.x, cy, -c.s, ["#ffd23f", "#fff6c2"], 8, 5, 0.2, 0.4);
          gemsP.remove(c.m);
          gems.splice(gems.indexOf(c), 1);
        }
      }
      if (on && Math.random() < 0.5) st.bits.one(x + rand(-0.3, 0.3), y - R + 0.1, -s + 0.4, rand(-1, 1), rand(0.5, 2) - sp * K, rand(-2, 0) - sp * 0.7, "#b6ff3a", 0.12, 0.4, 0);
      while (end < s + 220) add();
      while (towerS < s + 240) {
        towerS += rand(9, 16);
        for (const sd of [-1, 1]) towersP.add(nextX * 0.6 + sd * rand(24, 72), -K * towerS + rand(-16, 14), -towerS, 0, 1).userData.s = towerS;
      }
      const gone = s - 14;
      segs = segs.filter((q2) => q2.s + LEN > gone || (q2.pool.remove(q2.m), false));
      blocks = blocks.filter((b) => b.s > gone || (blocksP.remove(b.m), false));
      gems = gems.filter((b) => b.s > gone || (gemsP.remove(b.m), false));
      towersP.prune((m) => m.userData.s < gone);
      ax.set(-sp * dt, 0, -vx * dt);
      const a = ax.length() / R;
      ballM.quaternion.premultiply(q.setFromAxisAngle(ax.normalize(), a));
      h.score((s - 4) * 1);
      h.stat(`${Math.round(sp * 3.6)} km/h`);
      bends += (vx * 0.012 - bends) * ease(4, dt);
      roll = bends;
    },
    draw(dt) {
      ballM.visible = !dead && (safe <= 0 || Math.floor(t * 12) % 2 === 0);
      halo.visible = ballM.visible;
      ballM.position.set(x, y, -s);
      halo.position.copy(ballM.position);
      halo.rotation.set(-ANG, 0, 0);
      const k = ease(dead ? 0.001 : 10, dt || 0.016);
      camX += (x * 0.8 + (segs[1]?.x ?? 0) * 0.2 - camX) * k;
      camY += (Math.max(y, y) - camY) * ease(14, dt || 0.016);
      st.cam.up.set(roll, 1, 0).normalize();
      st.cam.position.set(camX, camY + 4.7, -s + 8.4);
      st.cam.lookAt(camX * 0.6 + x * 0.4, camY - 5.4, -s - 10);
      st.cam.fov += (st.baseFov * (st.cam.aspect < 1 ? 1.25 : 1) + (sp - 19) * 0.35 - st.cam.fov) * 0.1;
      st.cam.updateProjectionMatrix();
      far.position.copy(st.cam.position);
      st.follow(x, y - 4, -s - 10);
      glow.render(dt);
    },
    revive() {
      dead = false;
      const g = segs.find((q2) => q2.s + LEN * 0.3 > s) ?? segs[0];
      s = g.s + 1;
      x = g.x;
      vx = 0;
      vy = 0;
      safe = 2.5;
      sp = Math.max(19, sp * 0.8);
      y = surf(g, s, x) + R + 1.5;
      camY = y;
      camX = x;
    },
    poster() {
      this.draw(0.016);
      st.cam.position.set(x - 1.4, y + 1.7, -s + 3.6);
      st.cam.lookAt(x + 0.8, y - 1.6, -s - 9);
      st.r.render(st.scene, st.cam);
    },
    resize(w, hh, d) {
      st.resize(w, hh, d);
      glow.resize(w, hh, d);
    },
    destroy() {
      glow.destroy();
      st.destroy();
    },
  };
}
