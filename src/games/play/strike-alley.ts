import { THREE, bake, bendable, box, light, mat, mesh, soft, tex } from "../kit/three";
import { View } from "../kit/view";
import { disc, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { COL, NAME } from "../kit/duo";
import { clamp, ease, lerp, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 118, root: 40, mood: "major", chords: [0, 5, 3, 4], lead: [0, -1, 4, 2, -1, 5, 4, -1, 2, -1, 0, 2, -1, 1, 0, -1] };

const HALF = 2.15, BR = 0.46, PR = 0.24, PH = 1.55, HEAD = -25, PIT = -31.5, FRAMES = 6;
const BALLS: Record<string, [string, string]> = { ocean: ["#2f6bff", "#7fd0ff"], flame: ["#ff4a2e", "#ffc42e"], galaxy: ["#5a2fc0", "#ff7ad8"], jade: ["#12a878", "#c9ffd8"] };
const FOES = [["Penny", 0.2], ["Gus", 0.32], ["Marge", 0.42], ["Dex", 0.52], ["Lola", 0.62], ["Otto", 0.72], ["Vera", 0.82], ["The Duke", 0.93]] as [string, number][];
interface Pin { x: number; z: number; y: number; vx: number; vz: number; vy: number; tilt: number; dir: number; w: number; down: boolean; gone: boolean; m: THREE.Mesh; i: number }

/** Running totals by frame for a short game: strikes and spares count ahead, and the last frame gets its extra balls. */
export function tally(rolls: number[], frames = FRAMES): { boxes: string[][]; totals: number[]; over: boolean; frame: number; ball: number } {
  const boxes: string[][] = [], totals: number[] = [];
  let i = 0, sum = 0, ok = true, over = false, frame = 0, ball = 0;
  for (let f = 0; f < frames; f++) {
    const last = f === frames - 1, a = rolls[i], b = rolls[i + 1], c = rolls[i + 2], s = (n: number | undefined) => (n === undefined ? "" : n === 0 ? "-" : n === 10 ? "X" : String(n));
    if (a === undefined) {
      boxes.push([]);
      continue;
    }
    const strike = a === 10, spare = !strike && b !== undefined && a + b === 10;
    if (last) {
      boxes.push([s(a), strike ? s(b) : spare ? "/" : s(b), strike && b !== 10 && b !== undefined && c !== undefined && b + c === 10 ? "/" : s(c)]);
      const need = strike || spare ? 3 : 2, have = rolls.length - i;
      over = have >= need;
      frame = f;
      ball = have;
      if (over && ok) {
        sum += a + b + (need === 3 ? c : 0);
        totals.push(sum);
      }
      break;
    }
    boxes.push(strike ? ["", "X"] : [s(a), spare ? "/" : s(b)]);
    const n = strike ? [b, c] : spare ? [c] : [];
    if (strike || b !== undefined) {
      if (ok && !n.includes(undefined as unknown as number)) {
        sum += a + (strike ? 0 : b) + n.reduce((p, q) => p + q, 0);
        totals.push(sum);
      } else ok = false;
      i += strike ? 1 : 2;
      frame = f + 1;
      ball = 0;
    } else {
      frame = f;
      ball = 1;
      i++;
      ok = false;
      for (let k = f + 1; k < frames; k++) boxes.push([]);
      break;
    }
  }
  return { boxes, totals, over, frame, ball };
}

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#1a1140", "#3a1f6a"], fog: [60, 120], fov: 42, sun: { dir: [-4, 16, 8], area: 17, power: 1.5, color: "#ffe9d0" }, ambient: { sky: "#cfc0ff", ground: "#4a2f5a", power: 1 }, bloom: 0.4, threshold: 1.1, clouds: 0 });
  const st = v.st, drop: { dispose(): void }[] = [];
  const wood = tex(256, 1024, (g) => {
    for (let x = 0; x < 16; x++) {
      const q = 200 + ((x * 37) % 30);
      g.fillStyle = `rgb(${q + 18},${q - 30},${q - 92})`;
      g.fillRect(x * 16, 0, 16, 1024);
      g.fillStyle = "rgba(110,60,20,.35)";
      g.fillRect(x * 16, 0, 1, 1024);
      for (let k = 0; k < 20; k++) {
        g.fillStyle = `rgba(120,66,24,${0.04 + ((k * 7) % 5) * 0.02})`;
        g.fillRect(x * 16 + ((k * 5) % 14), (k * 97 + x * 131) % 1024, 2, 60 + ((k * 31) % 90));
      }
    }
    // Arrows and dots to aim by.
    g.fillStyle = "#7a2f1a";
    for (let k = -3; k <= 3; k++) {
      const x = 128 + k * 33, y = 690 + Math.abs(k) * 22;
      g.beginPath();
      g.moveTo(x, y - 24);
      g.lineTo(x + 7, y + 8);
      g.lineTo(x - 7, y + 8);
      g.fill();
      g.beginPath();
      g.arc(x, 950, 3.5, 0, 7);
      g.fill();
    }
  });
  const laneM = bendable(new THREE.MeshStandardMaterial({ map: wood, roughness: 0.16, metalness: 0.05 })), L = -PIT + 4;
  drop.push(wood, laneM);
  for (const x of [-7.4, 0, 7.4]) {
    const f = mesh(new THREE.PlaneGeometry(HALF * 2, L), laneM, false, true);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x, 0, 4 - L / 2);
    st.scene.add(f);
  }
  const hall: THREE.BufferGeometry[] = [box(40, 0.1, 50, "#2b1d4a", [0, -0.42, -12])];
  for (const x of [-7.4, 0, 7.4]) {
    for (const s of [-1, 1]) {
      hall.push(box(0.7, 0.1, L, "#3b3552", [x + s * (HALF + 0.4), -0.28, 4 - L / 2]), soft(0.5, 0.5, L, 0.12, "#4a2f8a", [x + s * (HALF + 1.03), 0, 4 - L / 2]));
    }
    hall.push(box(HALF * 2 + 1.6, 3.4, 0.2, "#0d0920", [x, 1.6, PIT - 1.6]), box(HALF * 2 + 1.6, 0.1, 5, "#150e2c", [x, -0.35, PIT]));
  }
  for (const s of [-1, 1]) hall.push(box(0.5, 12, 50, "#2a1c52", [s * 14.6, 5, -12]));
  hall.push(box(30, 0.3, 50, "#1c133a", [0, 11, -12]));
  st.scene.add(mesh(bake(hall), mat.solid, false, true));
  const glowM = (c: string, k = 2.2) => {
    const m = light(c);
    m.color.multiplyScalar(k);
    return m;
  };
  const neon = (g: THREE.BufferGeometry, c: string, k?: number) => st.scene.add(mesh(g, glowM(c, k), false));
  for (const x of [-3.7, 3.7]) neon(box(0.09, 0.09, L, "#fff", [x, 0.28, 4 - L / 2]), "#ff3fa8", 1.9);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) neon(box(0.06, 4.6, 0.16, "#fff", [s * 14.3, 4.2, 4 - i * 7]), i % 2 ? "#3ee0ff" : "#a05bff", 1.7);
  for (let i = 0; i < 5; i++) neon(box(20, 0.08, 0.16, "#fff", [0, 10.7, 2 - i * 7.5]), i % 2 ? "#ffb02e" : "#3ee0ff", 1.3);
  const sign = tex(1024, 256, (g) => {
    const b = g.createLinearGradient(0, 0, 1024, 0);
    b.addColorStop(0, "#3a1470");
    b.addColorStop(0.5, "#8a1f7a");
    b.addColorStop(1, "#1f2f8a");
    g.fillStyle = b;
    g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = ["#ffffff", "#ffd23f", "#3ee0ff", "#ff6fc0"][i % 4];
      g.globalAlpha = 0.5;
      g.beginPath();
      g.arc((i * 173) % 1024, (i * 97) % 256, 2 + (i % 4) * 1.5, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    label(g, "STRIKE ALLEY", 512, 132, 118, "#fff6d8", "#ff3f8a");
  });
  drop.push(sign);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 3.4), new THREE.MeshBasicMaterial({ map: sign }));
  board.position.set(0, 5.3, PIT + 1.2);
  st.scene.add(board);
  const prof = [[0, 0], [0.13, 0], [0.19, 0.12], [0.25, 0.38], [0.26, 0.5], [0.22, 0.72], [0.135, 0.98], [0.115, 1.1], [0.14, 1.26], [0.165, 1.38], [0.13, 1.5], [0.05, 1.55], [0, 1.555]].map(([a, b]) => new THREE.Vector2(a, b));
  const pinT = tex(64, 256, (g) => {
    g.fillStyle = "#fffdf6";
    g.fillRect(0, 0, 64, 256);
    g.fillStyle = "#e8263c";
    g.fillRect(0, 74, 64, 10);
    g.fillRect(0, 92, 64, 10);
  });
  const pinG = new THREE.LatheGeometry(prof, 20), pinM = bendable(new THREE.MeshStandardMaterial({ map: pinT, roughness: 0.22 }));
  {
    const p = pinG.attributes.position, u = pinG.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setY(i, p.getY(i) / PH);
  }
  drop.push(pinT, pinM);
  for (const x of [-7.4, 7.4]) for (let i = 0; i < 10; i++) {
    const [a, b] = spot(i), m = mesh(pinG, pinM);
    m.position.set(x + a, 0, b);
    st.scene.add(m);
  }
  function spot(i: number): [number, number] {
    const r = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3, k = i - (r * (r + 1)) / 2;
    return [(k - r / 2) * 1.08, HEAD - r * 0.94];
  }
  const ballT = (a: string, b: string) => tex(256, 128, (g) => {
    g.fillStyle = a;
    g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = b;
      g.globalAlpha = 0.25 + (i % 4) * 0.16;
      g.lineWidth = 2 + (i % 5) * 2;
      g.beginPath();
      for (let k = 0; k < 8; k++) g.lineTo(((i * 53 + k * 22) % 300) - 20, ((i * 29) % 128) + Math.sin(k * 1.1 + i) * 15);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = "#14101f";
    for (const [x, y] of [[120, 40], [136, 40], [128, 56]]) {
      g.beginPath();
      g.arc(x, y, 5, 0, 7);
      g.fill();
    }
  });
  const ballM = bendable(new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.15 })), ball = mesh(new THREE.SphereGeometry(BR, 32, 22), ballM);
  st.scene.add(ball);
  const bar = mesh(bake([soft(HALF * 2 + 0.2, 0.7, 0.3, 0.1, "#3c2f78", [0, 0.4, 0]), box(HALF * 2, 0.12, 0.34, "#ffd23f", [0, 0.5, 0])]));
  st.scene.add(bar);
  const arrow = new THREE.Group(), arM = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.8, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const q = new THREE.Mesh(new THREE.ConeGeometry(0.16 - i * 0.008, 0.42, 3), arM);
    q.rotation.set(-Math.PI / 2, 0, 0);
    q.scale.z = 0.1;
    q.position.set(0, 0.03, -1 - i * 1.05);
    arrow.add(q);
  }
  st.scene.add(arrow);
  const pins: Pin[] = Array.from({ length: 10 }, (_, i) => {
    const m = mesh(pinG, pinM);
    st.scene.add(m);
    return { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, tilt: 0, dir: 0, w: 0, down: false, gone: false, m, i };
  });
  let phase: "aim" | "roll" | "count" | "sweep" | "done" = "aim", who: 0 | 1 = 0, rolls: [number[], number[]] = [[], []], bx = 0, bz = 1.6, by = 0, vx = 0, vz = 0, spin = 0, gut = false, t = 0, timer = 0, up = 10, aim = 0, power = 0.8, drag = false, hook = 0, path: [number, number][] = [], skin = "", camZ = 8, words = "", wordT = 0, think = 0, plan = { x: 0, a: 0, s: 0 }, fresh = true, endT = 0, hitN = 0;
  const vs = () => (h.duo ? NAME : ["You", FOES[Math.min(FOES.length, h.level) - 1][0]]) as [string, string];
  const human = () => !h.auto && (h.duo || who === 0);
  function rack(all: boolean) {
    fresh = all;
    pins.forEach((p, i) => {
      if (all || !p.down) {
        const [x, z] = spot(i);
        Object.assign(p, { x, z, y: all ? 2.6 : 0, vx: 0, vz: 0, vy: 0, tilt: 0, w: 0, down: false, gone: false });
      } else p.gone = true;
    });
    up = pins.filter((p) => !p.down).length;
  }
  function ready() {
    phase = "aim";
    bx = rand(-0.1, 0.1);
    by = BR;
    bz = 1.6;
    vx = vz = spin = aim = hook = 0;
    gut = false;
    drag = false;
    path = [];
    hitN = 0;
    think = 0.9;
    const stand = pins.filter((p) => !p.down), sk = h.auto ? 0.9 : h.duo ? 0.5 : FOES[Math.min(FOES.length, h.level) - 1][1], e = (1 - sk) * 0.06 + 0.006;
    if (stand.length) {
      // First ball: the pocket. Second: the middle of what is left.
      const first = stand.length === 10, tx = first ? 0.32 : stand.reduce((s, p) => s + p.x, 0) / stand.length + (stand.length > 1 && stand.some((p) => Math.abs(p.x - stand[0].x) > 2) ? stand[0].x * 0.5 : 0), sx = clamp(-tx * 0.6 + 0.5, -1.4, 1.4);
      plan = { x: sx, a: Math.atan2(tx - sx, -HEAD + 1.6) + rand(-e, e), s: first ? rand(-0.15, 0.15) : 0 };
    }
  }
  function roll(a: number, p: number, s: number) {
    const sp = lerp(15, 23, p);
    vx = Math.sin(a) * sp;
    vz = -Math.cos(a) * sp;
    spin = s;
    phase = "roll";
    timer = 0;
    h.sound.noise(1.3, { f: 240, vol: 0.28 });
  }
  function topple(p: Pin, ix: number, iz: number) {
    p.vx += ix;
    p.vz += iz;
    const s = Math.hypot(ix, iz);
    if (s < 0.5) return;
    if (!p.down) {
      p.down = true;
      hitN++;
      p.dir = Math.atan2(ix, iz);
      h.sound.tone(700 + Math.random() * 500, 0.05, { type: "triangle", vol: 0.2, to: 300 });
      h.sound.noise(0.05, { f: 1700 + Math.random() * 900, vol: 0.25 });
    }
    p.w = Math.max(p.w, Math.min(9, 2 + s * 0.9));
    p.vy = Math.max(p.vy, Math.min(4.5, s * 0.28) * Math.random());
  }
  function step(dt: number) {
    if (phase === "roll" && bz > PIT - 1) {
      if (!gut) {
        vx += spin * 5.4 * dt * clamp((-bz - 7) / 12, 0, 1);
        if (Math.abs(bx) > HALF - 0.05) {
          gut = true;
          bx = Math.sign(bx) * (HALF + 0.4);
          vx = 0;
          h.sound.thud(0.8);
        }
      } else by += (0.1 - by) * ease(14, dt);
      bx += vx * dt;
      bz += vz * dt;
      vz *= Math.exp(-0.05 * dt);
    }
    for (const p of pins) {
      if (p.gone) continue;
      if (!gut && bz > PIT - 0.6) {
        const dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz);
        if (d < BR + PR && p.y < 0.7 && d > 0) {
          const nx = dx / d, nz = dz / d, rel = (vx - p.vx) * nx + (vz - p.vz) * nz;
          if (rel > 0) {
            const M = 4.6, j = (1.62 * rel) / (1 / M + 1);
            topple(p, nx * j + rand(-0.4, 0.4), nz * j);
            vx -= (nx * j) / M;
            vz -= (nz * j) / M;
          }
          p.x = bx + nx * (BR + PR);
          p.z = bz + nz * (BR + PR);
        }
      }
      if (!p.down) continue;
      // A toppling pin reaches out with its head as it falls.
      p.tilt = Math.min(Math.PI / 2, p.tilt + p.w * dt);
      const r = Math.sin(p.tilt) * PH * 0.8, hx = p.x + Math.sin(p.dir) * r, hz = p.z + Math.cos(p.dir) * r;
      for (const q of pins) {
        if (q === p || q.gone) continue;
        for (const [ax, az, k] of [[p.x, p.z, 1], [hx, hz, 0.75], [(p.x + hx) / 2, (p.z + hz) / 2, 0.8]]) {
          const dx = q.x - ax, dz = q.z - az, d = Math.hypot(dx, dz);
          if (d > PR * 2 * (k === 1 ? 1 : 0.86) || d < 1e-4) continue;
          const nx = dx / d, nz = dz / d, sw = (k < 1 ? p.w * 0.5 * Math.cos(p.tilt) : 0), rel = (p.vx + Math.sin(p.dir) * sw - q.vx) * nx + (p.vz + Math.cos(p.dir) * sw - q.vz) * nz, push = (PR * 2 - d) * 0.5;
          if (rel > 0) {
            const j = rel * 0.82;
            topple(q, nx * j, nz * j);
            p.vx -= nx * j * 0.8;
            p.vz -= nz * j * 0.8;
          }
          if (q.down) {
            q.x += nx * push;
            q.z += nz * push;
          } else if (push > 0.12) topple(q, nx * 0.7, nz * 0.7);
        }
      }
      p.vy -= 20 * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      const f = Math.exp(-(p.y > 0.02 ? 0.3 : 1.9) * dt);
      p.vx *= f;
      p.vz *= f;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.dir += p.vx * 0.12 * dt;
      if (Math.abs(p.x) > HALF + 0.85) {
        p.x = Math.sign(p.x) * (HALF + 0.85);
        p.vx *= -0.45;
      }
      if (p.z < PIT - 1) {
        p.z = PIT - 1;
        p.vz *= -0.1;
      }
    }
  }
  function count() {
    const down = pins.filter((p) => p.down && !p.gone).length, mine = rolls[who];
    mine.push(down);
    const q = tally(mine), left = pins.filter((p) => !p.down).length;
    words = down === 0 ? (gut ? "Gutter ball" : "Missed") : left ? `${down}` : fresh ? "STRIKE!" : "Spare!";
    wordT = 1.6;
    if (!left) {
      h.sound.winner();
      if (human() && !h.duo) h.coin(fresh ? 4 : 2);
      st.shake = 0.12;
      st.bits.burst(0, 1, HEAD, ["#ffd23f", "#ff3fa8", "#3ee0ff", "#ffffff"], 46, 9, 0.34, 1.3);
      
    }
    if (!h.duo && who === 0) h.score(q.totals[q.totals.length - 1] ?? 0);
    phase = "sweep";
    timer = 0;
  }
  function after() {
    const q = tally(rolls[who]), left = pins.filter((p) => !p.down).length, turnOver = q.over || q.ball === 0;
    if (turnOver) {
      const o = (1 - who) as 0 | 1, both = tally(rolls[o]).over;
      if (q.over && both) {
        phase = "done";
        endT = 0;
        return;
      }
      if (!both) who = o;
      rack(true);
    } else rack(left === 0);
    ready();
  }
  function finish() {
    const [a, b] = [0, 1].map((k) => tally(rolls[k]).totals.at(-1) ?? 0);
    if (h.duo) return h.duel(a === b ? -1 : a > b ? 0 : 1, `${a} to ${b}`);
    h.score(a);
    if (a > b) h.win(a - b > 30 ? 3 : a - b > 10 ? 2 : 1, `${a} to ${b}`);
    else h.over(a === b ? `A tie at ${a}. So close!` : `${vs()[1]} wins ${b} to ${a}`);
  }
  return {
    reset() {
      if (skin !== h.skin) {
        ballM.map?.dispose();
        ballM.map = ballT(...(BALLS[h.skin] ?? BALLS.ocean));
        ballM.needsUpdate = true;
        skin = h.skin;
      }
      rolls = [[], []];
      who = 0;
      t = wordT = endT = 0;
      camZ = 8;
      rack(true);
      pins.forEach((p) => (p.y = 0));
      ready();
      st.follow(0, 0, -13);
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      wordT -= dt;
      const i = h.input;
      for (const p of pins) if (!p.down && p.y > 0) p.y = Math.max(0, p.y - dt * 5);
      if (phase === "aim") {
        if (human()) {
          const ax = i.axis, tilt = (i.held("ArrowUp", "KeyW") ? 1 : 0) - (i.held("ArrowDown", "KeyS") ? 1 : 0);
          if (ax) bx = clamp(bx + ax * 2.6 * dt, -HALF + BR, HALF - BR);
          aim = clamp(aim + tilt * 0.06 * dt, -0.1, 0.1);
          if (!i.touch && !i.down && !ax && i.x > 0 && i.y > h.h * 0.45) bx += (clamp(v.pick(i.x, v.at(0, BR, bz).y, BR).x, -HALF + BR, HALF - BR) - bx) * ease(14, dt);
          if (i.pressed && i.y > h.h * 0.3) {
            drag = true;
            path = [];
            if (i.touch) bx = clamp(v.pick(i.x, v.at(0, BR, bz).y, BR).x, -HALF + BR, HALF - BR);
          }
          if (drag) {
            path.push([i.x, i.y]);
            const dx = i.x - i.sx, dy = i.sy - i.y, l = Math.hypot(dx, dy);
            if (dy > 12) {
              // The line of the flick aims; bending it puts hook on the ball.
              const m = path[path.length >> 1], side = ((m[0] - i.sx) * dy - (i.sy - m[1]) * dx) / (l * l);
              aim = clamp((dx / dy) * 0.16, -0.15, 0.15);
              hook = clamp(-side * 7, -1.4, 1.4);
              if (Math.abs(hook) < 0.22) hook = 0;
              power = clamp(dy / (h.h * 0.3), 0.15, 1);
            }
            if (i.released) {
              drag = false;
              if (dy > 26) roll(aim, power, hook);
            }
          }
          if (i.hit("Space", "Enter")) roll(aim, 0.85, 0);
        } else {
          think -= dt;
          bx += (plan.x - bx) * ease(4, dt);
          aim += (plan.a - aim) * ease(5, dt);
          if (think <= 0) {
            bx = plan.x;
            roll(plan.a, 0.8, plan.s);
          }
        }
      } else if (phase === "roll") {
        for (let n = 0; n < 4; n++) step(dt / 4);
        timer += dt;
        const calm = pins.every((p) => !p.down || p.gone || (Math.hypot(p.vx, p.vz) < 0.5 && p.tilt > 1.5) || p.z < PIT);
        if ((bz < PIT - 0.9 && calm && timer > 1.7) || timer > 6.5) {
          phase = "count";
          timer = 0;
        }
      } else if (phase === "count") {
        if ((timer += dt) > 0.3) count();
      } else if (phase === "sweep") {
        timer += dt * (who === 1 && !h.duo ? 1.5 : 1);
        const k = clamp((timer - 0.8) / 0.8, 0, 1);
        for (const p of pins) {
          const z = lerp(HEAD + 1.6, PIT - 1, k);
          if (p.down && p.z > z) p.z = z;
          else if (!p.down) p.y = clamp(Math.min(timer - 0.5, 2.1 - timer) * 6, 0, 2.6);
        }
        if (timer > 1.95) after();
      } else if (phase === "done" && (endT += dt) > 0.9) {
        endT = -99;
        finish();
      }
      const chase = phase === "roll" ? clamp(bz + 7.5, -15, 8) : phase === "count" || (phase === "sweep" && timer < 1.3) ? -15 : 8;
      camZ += (chase - camZ) * ease(phase === "aim" ? 3 : 4.5, dt);
    },
    draw(dt) {
      const tall = h.h > h.w, c = st.cam;
      c.clearViewOffset();
      c.fov = tall ? 60 : 42;
      c.updateProjectionMatrix();
      c.position.set(h.phase === "ready" ? Math.sin(t * 0.4) * 1.2 : 0, tall ? 4.6 : 3.5, camZ);
      c.lookAt(0, tall ? 0.6 : 0.9, camZ - 15);
      ball.position.set(bx, by, bz);
      if (phase === "roll") {
        ball.rotation.x += (vz * dt) / BR;
        ball.rotation.z -= spin * dt * 7;
      }
      ball.visible = bz > PIT - 0.9;
      arrow.visible = phase === "aim" && !h.clean;
      arrow.position.set(bx, 0, bz);
      arrow.rotation.y = -aim * 1.6;
      arrow.children.forEach((q, k) => {
        q.position.x = hook * 0.011 * k * k;
        q.visible = k < 3 + (drag ? power : 0.5) * 6;
      });
      for (const p of pins) {
        p.m.visible = !p.gone && !(p.down && p.z < PIT - 0.5);
        p.m.position.set(p.x, p.y + Math.sin(p.tilt) * 0.22, p.z);
        p.m.rotation.set(0, 0, 0);
        if (p.tilt) p.m.setRotationFromAxisAngle(new THREE.Vector3(Math.cos(p.dir), 0, -Math.sin(p.dir)), p.tilt);
      }
      const k = phase === "sweep" ? clamp((timer - 0.45) / 0.35, 0, 1) * clamp((1.9 - timer) / 0.25, 0, 1) : 0;
      bar.position.set(0, lerp(3.5, 0, k), lerp(HEAD + 1.9, PIT - 0.5, clamp((timer - 0.8) / 0.8, 0, 1) * (k > 0 ? 1 : 0)));
      bar.visible = k > 0;
      v.draw(dt, () => {
        const g = v.ov.g;
        if (wordT > 0) {
          const z = 1 + Math.max(0, wordT - 1.35) * 2;
          g.globalAlpha = Math.min(1, wordT * 2);
          label(g, words, h.w / 2, h.h * 0.4, (words.length < 3 ? 90 : 62) * z * Math.min(1, h.w / 480), words === "STRIKE!" ? "#ffd23f" : "#ffffff");
          g.globalAlpha = 1;
        }
        if (h.clean || h.phase === "ready") return;
        // Score sheets
        const names = vs(), cw = Math.min(46, (h.w - 150) / (FRAMES + 1)), W = 84 + cw * (FRAMES + 0.5), wide = h.w > W * 2 + 30, hh = 44;
        ([0, 1] as const).forEach((n) => {
          const q = tally(rolls[n]), x = wide ? (n ? h.w / 2 + 6 : h.w / 2 - W - 6) : (h.w - W) / 2, y = 56 + (wide ? 0 : n * (hh + 5)), on = who === n && phase !== "done";
          rr(g, x, y, W, hh, 11);
          g.fillStyle = INK;
          g.fill();
          g.lineWidth = on ? 3 : 1.5;
          g.strokeStyle = on ? COL[n] : "rgba(255,255,255,.2)";
          g.stroke();
          disc(g, x + 12, y + 14, 5, COL[n]);
          label(g, names[n], x + 22, y + 15, 14, "#fff", "", "left");
          label(g, String(q.totals.at(-1) ?? 0), x + 12, y + 33, 19, "#ffd23f", "", "left");
          q.boxes.forEach((b, f) => {
            const px = x + 80 + f * cw, w = f === FRAMES - 1 ? cw * 1.5 : cw;
            g.fillStyle = on && q.frame === f ? "rgba(255,255,255,.2)" : "rgba(255,255,255,.07)";
            rr(g, px + 1.5, y + 4, w - 3, hh - 8, 6);
            g.fill();
            b.forEach((s, j) => label(g, s, px + w * ((j + 0.5) / b.length), y + 15, 14, s === "X" || s === "/" ? "#ffd23f" : "#fff", ""));
            if (q.totals[f] !== undefined) label(g, String(q.totals[f]), px + w / 2, y + 32, 13, "#cfc6f0", "");
          });
        });
        if (phase === "aim" && human() && h.phase === "play") label(g, drag ? "Let go to bowl" : h.input.touch ? "Flick the ball up the lane" : "Press and flick up to bowl", h.w / 2, h.h - 22, Math.min(20, h.w / 19), "#ffffff");
      });
    },
    poster() {
      rack(true);
      pins.forEach((p) => {
        p.y = 0;
        if (p.i < 1 || p.i === 1 || p.i === 4) Object.assign(p, { down: true, tilt: [1, 0.55, 0.3][p.i > 1 ? 2 : p.i], dir: [2.6, 3.9, 3.5][p.i > 1 ? 2 : p.i], y: p.i ? 0.1 : 0.7, x: p.x + [0.9, -0.3, 0][p.i > 1 ? 2 : p.i] });
      });
      phase = "roll";
      bx = 0.15;
      by = BR;
      bz = HEAD + 1.5;
      st.bits.burst(0.3, 0.6, HEAD + 0.4, ["#ffd23f", "#ffffff", "#ff3fa8"], 22, 6, 0.24, 2);
      st.bits.update(0.12);
      ball.scale.setScalar(1.15);
      camZ = HEAD + 8.5;
      const c = st.cam;
      wordT = 0;
      const own = v.draw.bind(v);
      v.draw = (dt) => {
        c.fov = 40;
        c.updateProjectionMatrix();
        c.position.set(-2.1, 2.5, HEAD + 6.6);
        c.lookAt(0.05, 1, HEAD - 0.6);
        own(dt);
      };
      this.draw(0);
      v.draw = own;
      ball.scale.setScalar(1);
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
    },
    destroy() {
      drop.forEach((d) => d.dispose());
      ballM.map?.dispose();
      v.destroy();
    },
  };
}
