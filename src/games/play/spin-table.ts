import { THREE, bake, bendable, box, cyl, light, mat, mesh, paint, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { COL, NAME, Seat } from "../kit/duo";
import { clamp, ease, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 126, root: 45, mood: "major", chords: [0, 3, 5, 4], lead: [0, 2, -1, 4, -1, 2, 0, -1, 3, -1, 2, 0, -1, 1, 2, -1] };

// Half width, half length, net height, ball radius, gravity (slower than life, so you can read it)
const W = 2.3, L = 4.3, NET = 0.46, BR = 0.13, GR = 11.5, HOME = 5.1, WIN = 7;
const TOPS: Record<string, [string, string]> = { blue: ["#1f5fd0", "#123a8a"], green: ["#16905c", "#0c5a3a"], plum: ["#8a2f8f", "#551a5e"], night: ["#22264a", "#12142c"] };
const FOES = ["Pip", "Bruno", "Mei", "Sunny", "Kofi", "Anya", "Felix", "Ravi", "Noor", "Master Lin"], SHIRT = ["#ffb02e", "#22a36a", "#ff5f9a", "#8a5bff", "#e8413f", "#16b0c4", "#ff8a2e", "#3a6aff", "#c03a8a", "#2b2038"];
interface Bat { x: number; y: number; vx: number; swing: number; m: THREE.Group }

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#8fd0ff", "#e8f4ff"], fog: [60, 130], fov: 38, sun: { dir: [-5, 14, 6], area: 11, power: 2, color: "#fff4e0" }, ambient: { sky: "#ffffff", ground: "#8a90b8", power: 1.15 }, bloom: 0.1, threshold: 1.4, clouds: 0 });
  const st = v.st, seats: [Seat, Seat] = [new Seat(0), new Seat(1)], top = new THREE.Group();
  st.scene.add(top);
  let drop: { dispose(): void }[] = [], skin = "";
  // Sports hall
  const floorT = tex(512, 512, (g) => {
    g.fillStyle = "#e9915a";
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 5; x++) {
      g.fillStyle = `rgba(${(x * 7 + y * 3) % 2 ? "255,220,170" : "120,50,20"},${0.06 + ((x * 5 + y * 11) % 5) * 0.02})`;
      g.fillRect(((x * 110 + (y % 2) * 55) % 560) - 40, y * 32, 108, 31);
    }
  });
  floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping;
  floorT.repeat.set(7, 7);
  const floorM = bendable(new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.35 })), floor = mesh(new THREE.PlaneGeometry(70, 70), floorM, false, true);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.1;
  const hall: THREE.BufferGeometry[] = [box(40, 11, 0.5, "#3f7ec9", [0, 3.4, -15]), box(40, 1.2, 0.6, "#ffffff", [0, 3.2, -14.9])];
  for (const s of [-1, 1]) {
    hall.push(box(0.5, 11, 60, "#3670b8", [s * 14, 3.4, 0]), box(0.6, 1.2, 60, "#ffffff", [s * 13.9, 3.2, 0]));
    for (let i = 0; i < 6; i++) hall.push(soft(3.6, 1.15, 0.2, 0.07, ["#ff5a4e", "#2f6bff", "#ffc42e"][(i + (s > 0 ? 1 : 0)) % 3], [s * 6.2, -1.52, 6 - i * 3.9], [0, Math.PI / 2, 0]));
  }
  for (let i = -3; i <= 3; i++) hall.push(soft(3.3, 1.15, 0.2, 0.07, ["#ff5a4e", "#2f6bff", "#ffc42e"][(i + 3) % 3], [i * 3.5, -1.52, -9.6]));
  // Spectators on two steps
  const C = ["#ff5a4e", "#ffc42e", "#2fb07a", "#8a5bff", "#ffffff", "#ff8ab8"], S = ["#f0c19a", "#c98a5a", "#8a5a38", "#ffd9b8"];
  for (let r = 0; r < 3; r++) {
    hall.push(box(26, 1 + r * 1.1, 1.3, r % 2 ? "#d8e2f5" : "#c2cfe8", [0, -2.1 + (1 + r * 1.1) / 2, -11.2 - r * 1.3]));
    for (let i = 0; i < 17; i++) {
      const x = -12 + i * 1.5 + (r % 2) * 0.7, y = -1.1 + r * 1.1, z = -11.2 - r * 1.3, k = (i * 7 + r * 3) % 6;
      hall.push(soft(0.72, 0.8, 0.5, 0.2, C[k], [x, y + 0.4, z]), paint(new THREE.SphereGeometry(0.29, 12, 9), S[(i * 5 + r) % 4], [x, y + 1.06, z]), paint(new THREE.SphereGeometry(0.31, 12, 7, 0, 7, 0, 1.5), ["#3a2418", "#1f1a22", "#a8632e", "#e0b050"][(i + r * 2) % 4], [x, y + 1.1, z - 0.03]));
    }
  }
  st.scene.add(floor, mesh(bake(hall), mat.solid, false, true));
  const lamp = light("#fff6e0");
  lamp.color.multiplyScalar(1.5);
  for (const x of [-6, 0, 6]) st.scene.add(mesh(box(3, 0.15, 0.7, "#fff", [x, 8.4, -14.6]), lamp, false));
  const bat = (c: string): Bat => {
    const m = new THREE.Group(), g = mesh(bake([cyl(0.47, 0.47, 0.05, 36, c, [0, 0, 0.035], [Math.PI / 2, 0, 0]), cyl(0.47, 0.47, 0.05, 36, "#1c1a26", [0, 0, -0.035], [Math.PI / 2, 0, 0]), cyl(0.485, 0.485, 0.035, 36, "#d9a566", [0, 0, 0], [Math.PI / 2, 0, 0]), soft(0.17, 0.46, 0.12, 0.05, "#d9a566", [0, -0.64, 0]), soft(0.2, 0.3, 0.14, 0.06, "#8a4a24", [0, -0.72, 0])]), mat.gloss);
    m.add(g);
    st.scene.add(m);
    return { x: 0, y: 0.5, vx: 0, swing: 0, m };
  };
  const bats: [Bat, Bat] = [bat(COL[0]), bat(COL[1])], rival = new THREE.Group();
  st.scene.add(rival);
  const ballM = bendable(new THREE.MeshStandardMaterial({ color: "#fff3d6", roughness: 0.35, emissive: "#ffb04a", emissiveIntensity: 0.25 })), ball = mesh(new THREE.SphereGeometry(BR, 20, 16), ballM), shade = new THREE.Mesh(new THREE.CircleGeometry(BR * 1.3, 22), new THREE.MeshBasicMaterial({ color: "#050a20", transparent: true, opacity: 0.45, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.28, 30), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7, depthWrite: false }));
  mark.rotation.x = -Math.PI / 2;
  const tail = Array.from({ length: 12 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(BR * (1 - i * 0.065), 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd98a", transparent: true, opacity: 0.35 * (1 - i / 12), depthWrite: false }));
    st.scene.add(m);
    return m;
  });
  st.scene.add(ball, shade, mark);
  let bx = 0, by = 1, bz = 0, vx = 0, vy = 0, vz = 0, curve = 0, t = 0, pts: [number, number] = [0, 0], server: 0 | 1 = 0, to: 0 | 1 = 1, live = false, wait = 1, bounced = false, rally = 0, heat = 0, land = [0, 0], trail: [number, number, number][] = [], words = "", wordT = 0, done = false, botX = 0, err = 0, foeC = "", toss = 0, smash = 0, combo = 0;
  const prev = [0, 0];
  const turned = () => h.duo && h.w >= h.h, side = (k: 0 | 1) => (k ? -1 : 1);
  function table() {
    drop.forEach((d) => d.dispose());
    drop = [];
    top.clear();
    const [a, b] = TOPS[h.skin] ?? TOPS.blue, T = tex(512, 960, (g) => {
      const q = g.createLinearGradient(0, 0, 512, 960);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.fillRect(0, 0, 512, 960);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 16;
      g.strokeRect(8, 8, 496, 944);
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(256, 0);
      g.lineTo(256, 960);
      g.stroke();
    }), m = bendable(new THREE.MeshStandardMaterial({ map: T, roughness: 0.24 })), f = mesh(new THREE.PlaneGeometry(W * 2, L * 2), m, false, true);
    f.rotation.x = -Math.PI / 2;
    const parts = [box(W * 2 + 0.08, 0.16, L * 2 + 0.08, b, [0, -0.09, 0]), box(0.07, NET + 0.1, 0.07, "#1c2238", [-W - 0.16, NET / 2, 0]), box(0.07, NET + 0.1, 0.07, "#1c2238", [W + 0.16, NET / 2, 0]), box(W * 2 + 0.4, 0.06, 0.05, "#ffffff", [0, NET, 0])];
    for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(box(0.14, 2, 0.14, "#232a48", [x * (W - 0.5), -1.1, z * (L - 1)]), box(W * 2 - 1, 0.1, 0.1, "#232a48", [0, -1.5, z * (L - 1)]));
    const nt = tex(256, 32, (g) => {
      g.clearRect(0, 0, 256, 32);
      g.strokeStyle = "#f2f6ff";
      g.lineWidth = 1;
      for (let i = 0; i < 256; i += 5) g.strokeRect(i, 0, 5, 40);
      for (let i = 0; i < 32; i += 5) g.strokeRect(0, i, 256, 5);
    }), nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, opacity: 0.85 }), net = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + 0.3, NET), nm);
    net.position.y = NET / 2;
    top.add(f, mesh(bake(parts), mat.gloss, true, true), net);
    drop.push(T, m, nt, nm);
  }
  function person(c: string, i: number) {
    rival.clear();
    const s = S[i % 4];
    rival.add(mesh(bake([soft(1.25, 1.5, 0.7, 0.34, c, [0, 0.1, 0]), soft(1.27, 0.24, 0.72, 0.1, "#ffffff", [0, 0.3, 0]), paint(new THREE.SphereGeometry(0.52, 22, 16), s, [0, 1.3, 0]), paint(new THREE.SphereGeometry(0.56, 22, 12, 0, 7, 0, 1.45), ["#2b1a14", "#e0a040", "#15131c", "#8a3a1e", "#c9c9d6"][i % 5], [0, 1.36, -0.05]), paint(new THREE.TorusGeometry(0.535, 0.055, 8, 30), "#ffffff", [0, 1.45, 0], [Math.PI / 2, 0, 0]), ...[-1, 1].flatMap((d) => [paint(new THREE.SphereGeometry(0.075, 10, 8), "#1a1420", [d * 0.19, 1.3, 0.47]), paint(new THREE.SphereGeometry(0.06, 8, 6), "#ff9a8a", [d * 0.32, 1.12, 0.38]), soft(0.5, 1.1, 0.5, 0.2, "#27305a", [d * 0.34, -1.1, 0])]), paint(new THREE.TorusGeometry(0.13, 0.03, 6, 14, Math.PI), "#8a2f2a", [0, 1.14, 0.47], [0, 0, Math.PI])]), mat.solid));
  }
  /** Sends the ball so that it lands at (x,z) after `time` seconds. */
  function send(x: number, z: number, time: number, spin: number) {
    land = [x, z];
    curve = spin;
    vx = (x - bx) / time - (spin * time) / 2;
    vz = (z - bz) / time;
    vy = (BR - by + 0.5 * GR * time * time) / time;
    // Always clear the net: raise the arc until it does.
    const tn = -bz / vz;
    if (tn > 0 && tn < time && by + vy * tn - 0.5 * GR * tn * tn < NET + BR + 0.12 && time < 1.3) send(x, z, time + 0.06, spin);
  }
  function strike(k: 0 | 1, aimX: number, power: number, spin: number) {
    const s = side(k), q = bats[k];
    to = (1 - k) as 0 | 1;
    bounced = false;
    rally++;
    heat = Math.min(1, rally / 16);
    q.swing = 1;
    send(clamp(aimX, -W * 1.06, W * 1.06), -s * lerp(L * 0.5, L * 0.86, power), lerp(0.84, 0.52, clamp(power * 0.6 + heat * 0.5, 0, 1)), spin);
    err = rand(-1, 1);
    h.sound.tone(520 + power * 260, 0.05, { type: "triangle", vol: 0.4, to: 300 });
    h.sound.noise(0.03, { f: 2600, vol: 0.25 });
    st.bits.burst(bx, by, bz, ["#ffffff", "#ffe9a0"], 5 + power * 10, 3, 0.1, 0.35);
    if (power > 0.85) {
      smash = 1;
      st.shake = 0.07;
      h.sound.whoosh();
    }
    if (!h.duo && k === 0) {
      combo++;
      h.score(pts[0] * 100 + combo);
      if (combo % 10 === 0) h.toast(`${combo} returns!`);
    }
  }
  function serve() {
    live = false;
    wait = 0.9;
    rally = 0;
    heat = 0;
    toss = 0;
    trail = [];
    bounced = false;
    bx = bats[server].x;
  }
  function point(k: 0 | 1, why: string) {
    live = false;
    pts[k]++;
    words = why;
    wordT = 1.2;
    wait = 1.35;
    const n = pts[0] + pts[1];
    server = (Math.floor(n / 2) % 2) as 0 | 1;
    if (!h.duo) {
      h.score(pts[0] * 100 + combo);
      if (k === 0) h.coin(1);
    }
    if (k === 0 || h.duo) h.sound.winner();
    else h.sound.thud(0.5);
    if (pts[k] >= WIN && Math.abs(pts[0] - pts[1]) >= 2) done = true;
  }
  function robot(k: 0 | 1, dt: number, lv: number) {
    const s = side(k), q = bats[k], sp = 2.1 + lv * 0.5, mine = live && to === k;
    let goal = 0;
    if (mine) {
      const left = Math.max(0, (s * HOME - bz) / (vz || 1));
      goal = bx + vx * left + 0.5 * curve * left * left + err * (0.66 - lv * 0.052);
    }
    botX += (goal - botX) * ease(4 + lv, dt);
    q.x += clamp(botX - q.x, -sp * dt, sp * dt);
  }
  return {
    reset() {
      if (skin !== h.skin) table();
      skin = h.skin;
      const c = SHIRT[(h.level - 1) % SHIRT.length];
      if (foeC !== c) person(c, h.level - 1);
      foeC = c;
      pts = [0, 0];
      done = false;
      t = wordT = smash = combo = botX = 0;
      server = 0;
      seats.forEach((s) => s.reset());
      bats.forEach((b) => Object.assign(b, { x: 0, y: 0.5, vx: 0, swing: 0 }));
      serve();
      st.follow(0, 0, 0);
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      wordT -= dt;
      smash = Math.max(0, smash - dt * 2);
      const i = h.input, edge = W + 0.7;
      bats.forEach((b) => (b.swing = Math.max(0, b.swing - dt * 4)));
      bats.forEach((b, n) => (prev[n] = b.x));
      if (h.duo && !h.auto) {
        seats.forEach((s, n) => {
          const q = bats[n];
          if (i.touch) {
            for (const f of i.fingers.values()) {
              const p = v.pick(f.x, f.y, 0.3);
              if (n ? p.z < 0 : p.z > 0) q.x += (clamp(p.x, -edge, edge) - q.x) * ease(24, dt);
            }
            return;
          }
          s.read(i, h.w, h.h);
          q.x = clamp(q.x + (turned() ? s.y : s.x) * 6.4 * dt, -edge, edge);
        });
      } else {
        const q = bats[0];
        if (h.auto) robot(0, dt, 9);
        else if (i.axis) q.x = clamp(q.x + i.axis * 7 * dt, -edge, edge);
        else if (i.touch ? i.down : i.x > 0) q.x += (clamp(((i.x - h.w / 2) / Math.min(h.w / 2, h.h * 0.55)) * (W + 0.5), -edge, edge) - q.x) * ease(26, dt);
        robot(1, dt, h.auto ? 7 : h.level);
      }
      bats.forEach((b, n) => (b.vx += ((b.x - prev[n]) / Math.max(dt, 1e-4) - b.vx) * ease(14, dt)));
      if (!live) {
        wait -= dt;
        if (wordT > 0.15 || done) {
          // Let the last ball run on past the table.
          bx += vx * dt;
          bz += vz * dt;
          vy -= GR * dt;
          by += vy * dt;
          if (by < -2.1 + BR) {
            by = -2.1 + BR;
            vy = Math.abs(vy) * 0.6;
          }
          if (done && wait <= 0) {
            wait = 99;
            const k = pts[0] > pts[1] ? 0 : 1, line = `${pts[0]} to ${pts[1]}`;
            if (h.duo) h.duel(k, line);
            else if (k === 0) h.win(pts[1] < 3 ? 3 : pts[1] < 6 ? 2 : 1, line);
            else h.over(`${pts[1]} to ${pts[0]}`);
          }
          return;
        }
        if (wait > 0.5) {
          serve();
          wait = 0.5;
        }
        const s = side(server), q = bats[server];
        toss += dt;
        bx = q.x;
        bz = s * (HOME - 0.35);
        by = 0.62 + Math.max(0, Math.sin((toss / 0.9) * Math.PI)) * 0.9;
        vx = vz = vy = 0;
        if (toss > 0.9) {
          live = true;
          by = 0.62;
          const foe = server === 1 && !h.duo;
          strike(server, clamp((foe || h.auto ? rand(-1.5, 1.5) : q.x * -0.5 + q.vx * 0.3), -1.8, 1.8), 0.2, 0);
          rally = 0;
        }
        return;
      }
      const n = 3;
      for (let j = 0; j < n && live; j++) {
        const q = dt / n;
        vx += curve * q;
        vy -= GR * q;
        bx += vx * q;
        by += vy * q;
        bz += vz * q;
        if (by < BR && vy < 0 && Math.abs(bx) < W + 0.05 && Math.abs(bz) < L + 0.05) {
          by = BR;
          vy = Math.max(2.7, -vy * 0.86);
          h.sound.tone(1150, 0.03, { type: "triangle", vol: 0.3, to: 700 });
          st.bits.burst(bx, 0.03, bz, ["#ffffff"], 5, 1.4, 0.07, 0.3);
          if (bounced) {
            point((1 - to) as 0 | 1, "Double bounce");
            break;
          }
          bounced = true;
        }
        const s = side(to), b = bats[to];
        if (bounced && bz * s > HOME - 0.12 && vz * s > 0) {
          const off = bx - b.x;
          if (Math.abs(off) < 0.66) {
            const move = clamp(b.vx / 7, -1, 1), pow = clamp(0.25 + Math.abs(b.vx) * 0.07 + (1 - Math.abs(off) / 0.66) * 0.3, 0, 1), bot = h.auto || (to === 1 && !h.duo), lv = h.auto ? 7 : h.level;
            bz = s * (HOME - 0.12);
            if (bot) {
              const foe = bats[1 - to].x, wide = (foe > 0 ? -1 : 1) * rand(0.2, 0.55 + lv * 0.05) * W;
              const slip = Math.random() < Math.max(0, 0.13 - lv * 0.013) * (1 + heat);
              strike(to, slip ? Math.sign(wide) * W * 1.06 : wide, clamp(rand(0, 0.25) + lv * 0.06, 0, 1), rand(-1, 1) * lv * 0.16);
            } else strike(to, bx * 0.25 + off * 2.3 + move * 1.7, pow, -move * 2.6);
            if (Math.abs(land[0]) > W) land[0] = Math.sign(land[0]) * (W + 0.1);
          } else if (bz * s > HOME + 0.9) {
            point((1 - to) as 0 | 1, h.duo ? `${NAME[1 - to]}'s point` : to === 1 ? (rally > 7 ? "What a rally!" : "Your point!") : "Missed");
          }
        }
        if (live && (Math.abs(bz) > HOME + 2 || by < -2)) {
          // Sailed past the table without touching it: the hitter loses it.
          point(bounced ? ((1 - to) as 0 | 1) : to, bounced ? "Missed" : "Out!");
        }
      }
      trail.unshift([bx, by, bz]);
      trail.length = Math.min(trail.length, 13);
    },
    draw(dt) {
      bats.forEach((b, k) => {
        const s = side(k as 0 | 1), near = live && to === k ? clamp(1 - Math.abs(bz - s * HOME) / 3, 0, 1) : 0;
        b.y += (lerp(0.5, clamp(by, 0.25, 1.5), near) - b.y) * ease(14, dt);
        const q = Math.sin(b.swing * Math.PI);
        b.m.position.set(b.x, b.y, s * (HOME + 0.1 - q * 0.6));
        b.m.rotation.set(-0.15 * s - q * 0.7 * s, k ? Math.PI : 0, clamp(-b.vx * 0.06, -0.6, 0.6) + (k ? 0.5 : -0.5));
      });
      rival.visible = !h.duo;
      rival.position.set(bats[1].x * 0.86 - 0.55, -0.5 + Math.abs(Math.sin(t * 7)) * Math.min(0.09, Math.abs(bats[1].vx) * 0.03), -HOME - 1.15);
      rival.rotation.set(0, clamp(bats[1].vx * 0.05, -0.3, 0.3), clamp(-bats[1].vx * 0.04, -0.2, 0.2));
      ball.position.set(bx, by, bz);
      const over = Math.abs(bx) < W && Math.abs(bz) < L;
      shade.position.set(bx, over ? 0.012 : -2.08, bz);
      shade.scale.setScalar(1 + Math.max(0, by) * 0.35);
      mark.visible = live && !bounced && Math.abs(land[0]) < W + 0.15 && !h.clean;
      mark.position.set(land[0], 0.016, land[1]);
      mark.scale.setScalar(1 + Math.sin(t * 14) * 0.12);
      tail.forEach((m, i) => {
        const p = trail[i + 1];
        m.visible = !!p && live;
        if (p) m.position.set(...p);
      });
      const c = st.cam, k = h.duo ? 0 : 1;
      c.position.x += bats[0].x * 0.16 * k;
      v.draw(dt, () => {
        const g = v.ov.g;
        if (wordT > 0) {
          g.globalAlpha = Math.min(1, wordT * 2.5);
          label(g, words, h.w / 2, h.h * 0.42, Math.min(54, h.w / (words.length * 0.6)) * (1 + Math.max(0, wordT - 1) * 1.4), "#ffffff");
          g.globalAlpha = 1;
        }
        if (h.clean || h.phase === "ready") return;
        const names = h.duo ? NAME : ["You", FOES[Math.min(FOES.length, h.level) - 1]], w = Math.min(340, h.w - 24), x = h.w / 2 - w / 2;
        rr(g, x, 56, w, 38, 19);
        g.fillStyle = INK;
        g.fill();
        names.forEach((n, k) => {
          label(g, n, k ? x + w - 18 : x + 18, 76, 16, COL[k], "", k ? "right" : "left");
          label(g, String(pts[k]), h.w / 2 + (k ? 28 : -28), 76, 28, "#ffffff", "");
        });
        label(g, server ? "▸" : "◂", h.w / 2, 75, 18, "#ffc42e", "");
        if (pts[0] + pts[1] === 0 && rally < 3 && h.phase === "play" && !h.auto) label(g, h.duo ? "Move your bat to meet the ball" : "Move across to meet the ball. Swipe to aim.", h.w / 2, h.h - 24, Math.min(19, h.w / 24), "#ffffff");
      });
      c.position.x -= bats[0].x * 0.16 * k;
    },
    poster() {
      Object.assign(bats[0], { x: 0.9, y: 0.75, swing: 0.5, vx: 1 });
      Object.assign(bats[1], { x: -0.9, y: 0.7 });
      live = true;
      to = 1;
      bounced = false;
      bx = 0.35;
      by = 1.15;
      bz = 1.5;
      land = [-1, -2.6];
      trail = Array.from({ length: 13 }, (_, i) => [0.35 + i * 0.04, 1.15 - i * i * 0.004, 1.5 + i * 0.25]);
      v.fit([[-2.2, 1, 4.6], [2.2, 1, 4.6], [-2.2, 2.4, -5], [2.2, 2.4, -5]], [0.34, 0.42, 1], { top: 0, bottom: 0, side: 0 });
      this.draw(0);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const X = W + 0.3, tall = hh > w;
      // From the side, the light comes over the players' shoulder so the table does not glare.
      v.st.sun.position.set(turned() ? 9 : -10, 28, turned() ? 5 : 12);
      if (h.duo) v.fit([[-X, 0, -5.7], [X, 0, -5.7], [-X, 0, 5.7], [X, 0, 5.7]], turned() ? [1, 1.9, 0] : [0, 4, 1], { top: 100, bottom: 12, side: 8 });
      else v.fit([[-X, 0, -L], [X, 0, -L], [-X, 0, 5.3], [X, 0, 5.3], [0, 1.9, -6]], tall ? [0, 0.95, 1] : [0, 0.62, 1], { top: 100, bottom: 30, side: 10 });
    },
    destroy() {
      drop.forEach((d) => d.dispose());
      floorT.dispose();
      floorM.dispose();
      ballM.dispose();
      v.destroy();
    },
  };
}
