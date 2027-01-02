import { THREE, bake, ball, bendable, box, mesh, plain, soft, tex, mat } from "../kit/three";
import { View } from "../kit/view";
import { clamp, ease, rand, seeded, type Game, type Host } from "../kit/types";
import { label } from "../kit/two";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 104, root: 43, mood: "major", chords: [0, 5, 3, 4], lead: [0, 2, -1, 4, -1, 2, 0, -1, 1, 2, -1, 4, -1, 5, 4, -1], beat: "soft" };

const S = 1.5, WX = 3.45, BACK = -7.6, LINE = 3.6, START = 5.2;
const PAL = ["#ff5b6e", "#ff9a2e", "#ffcf2e", "#5fd35a", "#22c7b8", "#2f9bff", "#5f6bff", "#a259ff", "#ff5fc0", "#e0353f", "#ff7a1c", "#12a86b", "#1f5fd8", "#7a2fd0", "#1c1838", "#d8a520", "#c8246a", "#0f8f93"];
const LOOK: Record<string, { sky: [string, string]; floor: [string, string]; rail: string }> = {
  candy: { sky: ["#7fc8ff", "#ffb3d4"], floor: ["#fff3e2", "#ffe3cc"], rail: "#ff7fb0" },
  mint: { sky: ["#4fc4c8", "#8fe3c8"], floor: ["#eefcf4", "#d5f3e3"], rail: "#22b58a" },
  night: { sky: ["#0d1238", "#4a3a8a"], floor: ["#39407a", "#31376c"], rail: "#8a6bff" },
  desk: { sky: ["#c98a5a", "#d9a878"], floor: ["#c98f5c", "#bb814f"], rail: "#7a4a2a" },
};
interface Cube { m: THREE.Mesh; e: number; x: number; z: number; y: number; vx: number; vz: number; vy: number; ry: number; rx: number; vr: number; late: number; age: number; wild: boolean }

export function create(h: Host): Game {
  const v = new View(h, { sky: LOOK.candy.sky, fog: [50, 130], fov: 34, sun: { dir: [-9, 24, 8], area: 15, power: 1.75 }, ambient: { sky: "#ffffff", ground: "#b898b0", power: 1.05 }, bloom: 0.05, threshold: 1.6 });
  const st = v.st, geo = soft(S, S, S, 0.2, "#ffffff"), mats = new Map<number, THREE.MeshStandardMaterial>();
  // Every side of a rounded box carries the same picture.
  const face = (e: number) => {
    let m = mats.get(e);
    if (m) return m;
    const n = e < 0 ? "★" : 2 ** e >= 1024 * 1024 ? `${2 ** (e - 20)}M` : 2 ** e >= 16384 ? `${2 ** (e - 10)}K` : String(2 ** e), c = e < 0 ? "#ffffff" : PAL[(e - 1) % PAL.length];
    const t = tex(256, 256, (g) => {
      if (e < 0) {
        const r = g.createLinearGradient(0, 0, 256, 256);
        PAL.slice(0, 8).forEach((q, i) => r.addColorStop(i / 7, q));
        g.fillStyle = r;
      } else g.fillStyle = c;
      g.fillRect(0, 0, 256, 256);
      const r = g.createLinearGradient(0, 0, 0, 256);
      r.addColorStop(0, "rgba(255,255,255,.2)");
      r.addColorStop(1, "rgba(0,0,0,.12)");
      g.fillStyle = r;
      g.fillRect(0, 0, 256, 256);
      if (e < 0) {
        g.fillStyle = "#ffffff";
        g.beginPath();
        for (let i = 0; i < 10; i++) g.lineTo(128 + Math.cos(i * 0.628 - 1.57) * (i % 2 ? 36 : 84), 134 + Math.sin(i * 0.628 - 1.57) * (i % 2 ? 36 : 84));
        g.fill();
      } else label(g, n, 128, 136, [0, 170, 140, 104, 82, 70][Math.min(5, n.length)], "#ffffff", "");
    });
    m = bendable(new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, metalness: 0.03 }));
    mats.set(e, m);
    return m;
  };
  const po = geo.attributes.position as THREE.BufferAttribute, uv = new THREE.BufferAttribute(new Float32Array(po.count * 2), 2), no = geo.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(no.getX(i)), ay = Math.abs(no.getY(i)), az = Math.abs(no.getZ(i)), x = po.getX(i) / S, y = po.getY(i) / S, z = po.getZ(i) / S;
    if (ay > ax && ay > az) uv.setXY(i, x + 0.5, 0.5 - z);
    else if (ax > az) uv.setXY(i, 0.5 - z * Math.sign(no.getX(i)), y + 0.5);
    else uv.setXY(i, 0.5 + x * Math.sign(no.getZ(i)), y + 0.5);
  }
  geo.setAttribute("uv", uv);
  const tray = new THREE.Group();
  st.scene.add(tray);
  let trayOff: () => void = () => {};
  function buildTray() {
    trayOff();
    tray.clear();
    const L = LOOK[h.skin] ?? LOOK.candy, len = 6.6 - BACK, cz = (6.6 + BACK) / 2;
    const T = tex(256, 512, (g) => {
      g.fillStyle = L.floor[0];
      g.fillRect(0, 0, 256, 512);
      g.fillStyle = L.floor[1];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 64, y * 64, 64, 64);
    });
    const fm = bendable(new THREE.MeshStandardMaterial({ map: T, roughness: 0.55 }));
    const floor = mesh(new THREE.PlaneGeometry(WX * 2, len), fm, false, true);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = cz;
    const rail = mesh(bake([soft(0.6, 1.5, len + 1, 0.25, L.rail, [-WX - 0.3, 0.2, cz]), soft(0.6, 1.5, len + 1, 0.25, L.rail, [WX + 0.3, 0.2, cz]), soft(WX * 2 + 1.2, 1.5, 0.6, 0.25, L.rail, [0, 0.2, BACK - 0.3]), soft(WX * 2 + 1.8, 1.4, len + 1.6, 0.4, "#ffffff", [0, -0.75, cz])]), mat.gloss, true, true);
    const dash = Array.from({ length: 9 }, (_, i) => box(0.48, 0.02, 0.13, "#ff3b5c", [(i - 4) * 0.77, 0.02, LINE]));
    tray.add(floor, rail, mesh(bake(dash), mat.glow, false));
    // Big soft toys around the tray.
    const R = seeded(8), toys = Array.from({ length: 26 }, (_, i) => {
      const a = (i / 26) * 6.28, r = 9 + R() * 9, c = PAL[i % 9], x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r - 1, q = 1.2 + R() * 1.6;
      return i % 3 ? soft(q, q, q, q * 0.16, c, [x, -2.2 + q * 0.3, z], [0, R() * 3, R() * 0.3]) : ball(q * 0.6, c, [x, -2 + q * 0.3, z], undefined, 24);
    });
    const ground = mesh(new THREE.PlaneGeometry(120, 120), plain(L.sky[1], { roughness: 0.8 }), false, true);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.4;
    tray.add(mesh(bake(toys), mat.gloss, true, true), ground);
    st.setSky(...L.sky);
    (st.scene.fog as THREE.Fog).color.set(L.sky[1]);
    trayOff = () => {
      T.dispose();
      fm.dispose();
    };
  }
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, depthWrite: false }));
  beam.rotation.x = -Math.PI / 2;
  st.scene.add(beam);
  let cubes: Cube[] = [], cur: Cube | null = null, aim = 0, score = 0, shots = 0, t = 0, wait = 0, top = 1, chain = 0, chainT = 0, dead = false, pops: { x: number; y: number; z: number; s: string; t: number }[] = [], skin = "", held = false, think = 0;

  const make = (e: number, x: number, z: number): Cube => {
    const m = mesh(geo, face(e), true, true);
    m.position.set(x, S / 2, z);
    st.scene.add(m);
    return { m, e, x, z, y: S / 2, vx: 0, vz: 0, vy: 0, ry: 0, rx: 0, vr: 0, late: 0, age: 0, wild: e < 0 };
  };
  const kill = (c: Cube) => {
    st.scene.remove(c.m);
    cubes = cubes.filter((q) => q !== c);
  };
  function load() {
    shots++;
    const cap = clamp(top - 3, 2, 6), e = shots % 24 === 0 ? -1 : Math.ceil(Math.random() ** 1.5 * cap);
    cur = make(Math.max(e === -1 ? -1 : 1, e), aim, START);
    cur.m.scale.setScalar(0.01);
  }
  function merge(a: Cube, b: Cube) {
    const e = a.wild ? b.e + 1 : b.wild ? a.e + 1 : a.e + 1, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    kill(a);
    kill(b);
    const c = make(e, x, z), mate = cubes.filter((q) => q.e === e).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
    c.y = a.y * 0.5 + b.y * 0.5;
    c.vy = 7.5;
    // Hop towards a twin, so chains happen.
    const air = 0.62;
    if (mate) {
      c.vx = clamp((mate.x - x) / air, -7, 7);
      c.vz = clamp((mate.z - z) / air, -9, 9);
    } else {
      c.vx = rand(-1, 1);
      c.vz = rand(-1.5, 0);
    }
    c.vr = rand(-7, 7);
    cubes.push(c);
    chain = chainT > 0 ? chain + 1 : 1;
    chainT = 0.9;
    score += 2 ** e;
    h.score(score);
    const col = PAL[(e - 1) % PAL.length];
    st.bits.burst(x, c.y + 0.5, z, [col, "#ffffff", "#ffd23f"], 12 + e, 6, 0.28);
    h.sound.pop(Math.min(14, e + chain));
    if (chain > 1) pops.push({ x, y: 2.4, z, s: `Chain x${chain}`, t: 1 });
    if (e > top) {
      top = e;
      if (e >= 7) {
        h.toast(`${2 ** e}!`, true);
        h.coin(e - 5);
        h.sound.winner();
        st.shake = 0.15;
      }
    }
  }
  const lane = (e: number, wild = false) => {
    let best = 0, rate = -1e9;
    for (let x = -WX + S / 2; x <= WX - S / 2 + 0.01; x += 0.3) {
      const hit = cubes.filter((c) => Math.abs(c.x - x) < S * 0.92).sort((a, b) => b.z - a.z)[0], r = !hit ? -2 : hit.e === e || wild ? 20 + hit.z * 0.1 - Math.abs(hit.x - x) * 3 + (wild ? hit.e : 0) : -hit.z - 6 - Math.abs(hit.e - e);
      if (r + Math.random() * 0.2 > rate) {
        rate = r;
        best = x;
      }
    }
    return best;
  };
  function shoot() {
    if (!cur) return;
    cur.vz = -25;
    cur.age = 0;
    cubes.push(cur);
    cur = null;
    wait = 0.42;
    h.sound.whoosh();
  }
  return {
    reset() {
      if (skin !== h.skin) buildTray();
      skin = h.skin;
      cubes.forEach((c) => st.scene.remove(c.m));
      if (cur) st.scene.remove(cur.m);
      cubes = [];
      pops = [];
      cur = null;
      aim = score = shots = t = wait = chain = chainT = think = 0;
      top = 3;
      dead = held = false;
      [[2, -2.5, -6], [1, -0.9, -6.7], [3, 0.8, -6.8], [2, 2.5, -5.9], [1, 0.2, -4.4]].forEach(([e, x, z]) => cubes.push(make(e, x, z)));
      load();
      st.follow(0, 0, -2);
      h.score(0);
    },
    revive() {
      dead = false;
      cubes.filter((c) => c.z > LINE - 6).forEach(kill);
      if (!cur) load();
    },
    update(dt) {
      t += dt;
      chainT -= dt;
      pops.forEach((p) => (p.t -= dt));
      pops = pops.filter((p) => p.t > 0);
      const i = h.input, lim = WX - S / 2;
      if (cur && !dead) {
        cur.age += dt;
        if (h.auto) {
          if (!think) think = lane(cur.e, cur.wild) + 0.0001;
          aim += clamp(think - aim, -dt * 9, dt * 9);
          if (cur.age > 0.5 && Math.abs(aim - think) < 0.05) {
            think = 0;
            shoot();
          }
        } else {
          const ax = i.axis;
          if (ax) aim = clamp(aim + ax * 9 * dt, -lim, lim);
          else if (i.down || !i.touch) {
            const p = v.pick(i.x, v.at(0, 0, START).y, 0);
            if (i.x > 0) aim = clamp(p.x, -lim, lim);
          }
          if (i.pressed && i.y > 50) held = true;
          if ((i.released && held) || i.hit("Space", "ArrowUp", "Enter")) {
            held = false;
            if (cur.age > 0.12) shoot();
          }
        }
        if (cur) {
          cur.x += (aim - cur.x) * ease(26, dt);
          cur.m.position.set(cur.x, S / 2 + Math.sin(t * 5) * 0.03, START);
          cur.m.scale.setScalar(Math.min(1, cur.age * 7));
          cur.m.rotation.set(0, 0, (cur.x - aim) * 0.12);
        }
      } else if (!dead && (wait -= dt) <= 0) load();
      for (let n = 0; n < 2; n++) {
        const q = dt / 2;
        for (const c of cubes) {
          c.age += q;
          c.vy -= 24 * q;
          c.y += c.vy * q;
          const ground = c.y <= S / 2;
          if (ground) {
            c.y = S / 2;
            if (c.vy < -3) h.sound.thud(0.2);
            c.vy = c.vy < -3 ? -c.vy * 0.25 : 0;
            const f = Math.exp(-(c.vz < -14 ? 0.5 : 2.6) * q);
            c.vx *= f;
            c.vz *= f;
            c.vr *= Math.exp(-5 * q);
            c.ry += (Math.round(c.ry / (Math.PI / 2)) * (Math.PI / 2) - c.ry) * ease(7, q);
            c.rx += (0 - c.rx) * ease(12, q);
          } else c.rx += c.vr * 0.4 * q;
          c.ry += c.vr * q;
          c.x += c.vx * q;
          c.z += c.vz * q;
          if (Math.abs(c.x) > lim) {
            c.x = Math.sign(c.x) * lim;
            c.vx *= -0.35;
          }
          if (c.z < BACK + S / 2) {
            if (c.vz < -6) {
              st.shake = 0.06;
              h.sound.thud(0.5);
            }
            c.z = BACK + S / 2;
            c.vz *= -0.2;
          }
          if (c.z > 5.9) {
            c.z = 5.9;
            c.vz *= -0.3;
          }
        }
        loop: for (let a = 0; a < cubes.length; a++) for (let b = a + 1; b < cubes.length; b++) {
          const A = cubes[a], B = cubes[b], dx = B.x - A.x, dz = B.z - A.z, ox = S - Math.abs(dx), oz = S - Math.abs(dz);
          if (ox <= -0.03 || oz <= -0.03 || Math.abs(A.y - B.y) > S * 0.9) continue;
          if ((A.e === B.e || A.wild !== B.wild) && Math.min(A.age, B.age) > 0.06) {
            merge(A, B);
            break loop;
          }
          if (ox <= 0 || oz <= 0) continue;
          const side = ox < oz, s = side ? Math.sign(dx) || 1 : Math.sign(dz) || 1, push = (side ? ox : oz) / 2;
          if (side) {
            A.x = clamp(A.x - s * push, -lim, lim);
            B.x = clamp(B.x + s * push, -lim, lim);
          } else {
            A.z -= s * push;
            B.z += s * push;
          }
          const rel = side ? B.vx - A.vx : B.vz - A.vz;
          if (rel * s < 0) {
            const j = rel * 0.58;
            if (side) {
              A.vx += j;
              B.vx -= j;
            } else {
              A.vz += j;
              B.vz -= j;
              // A glancing hit turns the cubes a little.
              A.vr -= dx * j * 0.1;
              B.vr -= dx * j * 0.1;
            }
            if (Math.abs(rel) > 5) h.sound.thud(0.35);
          }
        }
      }
      let worst = 0;
      for (const c of cubes) {
        const slow = Math.abs(c.vz) + Math.abs(c.vx) < 1.2;
        c.late = c.z + S / 2 > LINE && slow && c.age > 0.7 ? c.late + dt : 0;
        worst = Math.max(worst, c.late);
        c.m.position.set(c.x, c.y, c.z);
        c.m.rotation.set(c.rx, c.ry, 0);
        c.m.scale.setScalar(1 + Math.max(0, 0.25 - c.age) * 1.3);
      }
      if (worst > 1.6 && !dead) {
        if (h.auto) cubes.filter((c) => c.z > -3).forEach(kill);
        else {
          dead = true;
          h.sound.lose();
          h.over("Over the line");
        }
      }
      if (h.auto && cubes.length > 26) this.revive!();
      h.stat(`Biggest ${2 ** top}`);
    },
    draw(dt) {
      beam.visible = !!cur && !dead && !h.clean;
      if (cur) {
        const hit = cubes.filter((c) => Math.abs(c.x - cur!.x) < S * 0.95 && c.z < START).reduce((m, c) => Math.max(m, c.z + S / 2), BACK), len = START - S / 2 - hit;
        beam.scale.y = len;
        beam.position.set(cur.x, 0.03, hit + len / 2);
      }
      v.draw(dt, () => {
        for (const p of pops) {
          const q = v.at(p.x, p.y + (1 - p.t) * 1.6, p.z);
          v.ov.g.globalAlpha = Math.min(1, p.t * 2);
          label(v.ov.g, p.s, q.x, q.y, 30, "#ffd23f");
          v.ov.g.globalAlpha = 1;
        }
      });
    },
    poster() {
      cubes.forEach((c) => st.scene.remove(c.m));
      cubes = [];
      if (cur) st.scene.remove(cur.m);
      cur = null;
      [[11, -0.2, -2.5], [7, -1.9, -3.6], [5, 1.7, -3.1], [8, -2.9, -5.6], [3, -1.1, -5.3], [6, 0.7, -5], [9, 2.8, -5], [2, 1.9, -7], [4, -0.2, -7.4], [1, -2.2, -7.6]].forEach(([e, x, z], k) => {
        const c = make(e, x, z);
        if (!k) c.y = 2.3;
        c.m.position.y = c.y;
        c.m.rotation.set(k ? 0 : 0.3, Math.sin(k * 3) * 0.2, k ? 0 : 0.16);
        cubes.push(c);
      });
      v.fit([[-3.6, 0, -1.6], [3.6, 0, -1.6], [-3.4, 1.5, -6.6], [3.4, 1.5, -6.6], [0, 3, -2.5]], [0, 0.8, 1], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const tall = hh > w;
      v.fit([[-WX - 0.6, 0, 6.2], [WX + 0.6, 0, 6.2], [-WX - 0.6, 1, BACK], [WX + 0.6, 1, BACK]], tall ? [0, 1.3, 1] : [0, 1.15, 1], { top: 66, bottom: tall ? 60 : 8, side: 6 });
    },
    destroy() {
      trayOff();
      mats.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      v.destroy();
    },
  };
}

