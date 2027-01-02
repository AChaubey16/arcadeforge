import { THREE, bake, ball, box, cyl, light, mat, mesh, paint, plain, soft } from "../kit/three";
import { Many, View } from "../kit/view";
import { label, rr, shade } from "../kit/two";
import { INK, Pad } from "../kit/hud";
import { COL, NAME, Seat } from "../kit/duo";
import { TAU, clamp, ease, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 116, root: 40, mood: "major", chords: [0, 4, 5, 3], lead: [0, -1, 4, -1, 2, 5, -1, 4, -1, 2, 0, -1, 1, -1, 2, -1] };

// Land is a round island of square cells; each cell belongs to nobody (0), a player (n) or the sea (-1)
const N = 76, C = N / 2, R = 36.5, SP = 7.4;
interface Man { id: number; name: string; c: string; x: number; z: number; a: number; want: number; cx: number; cz: number; trail: number[]; path: [number, number][]; dead: boolean; back: number; cells: number; kills: number; bot: boolean; think: number; plan: number; turn: number; g: THREE.Group; tag: number; hop: number; brave: number; away: number }
const SKIN: Record<string, [string, number]> = { coral: ["#ff5a4e", 0], mint: ["#1fc89a", 1], grape: ["#9a5bff", 2], sun: ["#ffb81c", 3] };
const BOTS = ["Mango", "Zippy", "Noodle", "Pixel", "Waffle", "Bubbles", "Turbo", "Pickle", "Sushi", "Comet", "Lulu", "Biscuit"], HUES = ["#2f8bff", "#3cb64a", "#ff8ab8", "#ff9a2e", "#16b8c8", "#c04ad0", "#8a6a4a", "#5a6ae8"];

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#6fd0f0", "#c9f2f5"], fog: [60, 120], fov: 40, sun: { dir: [-5, 14, 6], area: 17, power: 2, color: "#fff4e0" }, ambient: { sky: "#ffffff", ground: "#9ab0c8", power: 1.2 }, bloom: 0.1, threshold: 1.4, clouds: 0 });
  const st = v.st, pad = new Pad(true), seats: [Seat, Seat] = [new Seat(0), new Seat(1)];
  const sea = mesh(new THREE.PlaneGeometry(300, 300), plain("#3fb8e0", { roughness: 0.3 }), false, true);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -1.6;
  const isle = mesh(bake([cyl(R + 0.9, R + 1.6, 1.5, 70, "#e8eef8", [0, -0.8, 0]), cyl(R + 1.5, R + 2.2, 0.5, 70, "#b8c8dc", [0, -1.4, 0])]), mat.solid, false, true), foam = new THREE.Mesh(new THREE.RingGeometry(R + 2, R + 3.2, 80).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45 }));
  foam.position.y = -1.56;
  st.scene.add(sea, isle, foam);
  const grid = new Many(st.scene, box(0.94, 0.04, 0.94, "#ffffff", [0, -0.05, 0]), mat.solid, N * N, false, true), turf = new Many(st.scene, bake([box(1, 0.42, 1, "#ffffff", [0, 0.16, 0])]), mat.solid, 3200, true, true), line = new Many(st.scene, soft(1, 0.16, 1, 0.05, "#ffffff", [0, 0.05, 0]), light("#ffffff"), 900, false);
  let room: [number, number] = [17, 9.5];
  let own = new Int8Array(N * N), lay = new Int8Array(N * N), men: Man[] = [], t = 0, clock = 0, flash = new Map<number, number>(), seen: [number, number] = [0, 0], camX = 0, camZ = 0, top: Man[] = [], topT = 0, ended = 0, far = 1, off = { x: 0, y: 0, z: 0 }, land = 0;
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= N || z >= N ? -1 : own[z * N + x]), cell = (q: number) => Math.floor(q + C);
  for (let i = 0; i < N * N; i++) if (Math.hypot((i % N) - C + 0.5, Math.floor(i / N) - C + 0.5) <= R) land++;
  /** A round little driver with a scarf; the hat tells people apart. */
  function body(c: string, hat: number) {
    const g = new THREE.Group(), d = shade(c, -0.18), parts = [ball(0.62, c, [0, 0.62, 0], [1, 0.95, 1], 26), ball(0.5, shade(c, 0.16), [0, 0.5, 0.2], [0.8, 0.7, 0.7], 18), ...[-1, 1].flatMap((s) => [ball(0.15, "#ffffff", [s * 0.21, 0.78, 0.5], [0.85, 1.1, 0.6]), ball(0.08, "#1a1626", [s * 0.2, 0.79, 0.6]), ball(0.028, "#ffffff", [s * 0.17, 0.83, 0.67]), ball(0.16, d, [s * 0.34, 0.1, 0.05], [1, 0.7, 1.4])]), paint(new THREE.TorusGeometry(0.1, 0.025, 6, 14, Math.PI), "#7a2030", [0, 0.6, 0.62], [0, 0, Math.PI])];
    if (hat === 0) parts.push(paint(new THREE.ConeGeometry(0.34, 0.62, 18), "#ffffff", [0, 1.4, -0.05], [-0.15, 0, 0]), ball(0.13, "#ffd23f", [0, 1.72, -0.1]), paint(new THREE.TorusGeometry(0.33, 0.06, 8, 22), "#ffd23f", [0, 1.13, 0], [Math.PI / 2, 0, 0]));
    else if (hat === 1) parts.push(...[-1, 1].map((s) => ball(0.2, c, [s * 0.34, 1.16, 0])), ...[-1, 1].map((s) => ball(0.12, "#ffd9e8", [s * 0.34, 1.16, 0.12])));
    else if (hat === 2) parts.push(cyl(0.34, 0.34, 0.42, 20, "#2b2440", [0, 1.36, -0.04]), cyl(0.56, 0.56, 0.06, 24, "#2b2440", [0, 1.16, -0.04]), cyl(0.35, 0.35, 0.1, 20, "#ff5a8a", [0, 1.24, -0.04]));
    else parts.push(cyl(0.36, 0.34, 0.2, 18, "#ffd23f", [0, 1.22, 0]), ...Array.from({ length: 6 }, (_, i) => paint(new THREE.ConeGeometry(0.1, 0.24, 6), "#ffd23f", [Math.cos((i / 6) * TAU) * 0.3, 1.42, Math.sin((i / 6) * TAU) * 0.3])), ball(0.07, "#ff4a6e", [0, 1.22, 0.36]));
    g.add(mesh(bake(parts), mat.solid));
    st.scene.add(g);
    return g;
  }
  function spawn(m: Man) {
    let best: [number, number] = [0, 0], d = -1;
    for (let i = 0; i < 30; i++) {
      const a = rand(0, TAU), r = Math.sqrt(Math.random()) * (R - 6), x = Math.cos(a) * r, z = Math.sin(a) * r, q = Math.min(...men.filter((o) => o !== m && !o.dead).map((o) => Math.hypot(o.x - x, o.z - z)), 40) - (own[cell(z) * N + cell(x)] ? 14 : 0);
      if (q > d) {
        d = q;
        best = [x, z];
      }
    }
    m.cx = cell(best[0]);
    m.cz = cell(best[1]);
    m.x = m.cx - C + 0.5;
    m.z = m.cz - C + 0.5;
    m.a = m.want = Math.floor(rand(0, 4)) * (Math.PI / 2);
    m.trail = [];
    m.path = [];
    m.dead = false;
    m.hop = 1;
    m.think = m.away = 0;
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (at(m.cx + x, m.cz + z) >= 0 && Math.hypot(x, z) < 2.7) own[(m.cz + z) * N + m.cx + x] = m.id;
  }
  const make = (id: number, name: string, c: string, hat: number, bot: boolean): Man => ({ id, name, c, x: 0, z: 0, a: 0, want: 0, cx: 0, cz: 0, trail: [], path: [], dead: false, back: 0, cells: 0, kills: 0, bot, think: 0, plan: 6, turn: 1, g: body(c, hat), tag: 0, hop: 0, brave: bot ? rand(5, 12) : 7, away: 0 });
  /** Coming home turns the trail and everything it walls in into your land. */
  function claim(m: Man) {
    if (!m.trail.length) return;
    for (const i of m.trail) {
      lay[i] = 0;
      own[i] = m.id;
      flash.set(i, 1);
    }
    let x0 = N, x1 = 0, z0 = N, z1 = 0;
    for (let i = 0; i < own.length; i++) if (own[i] === m.id) {
      const x = i % N, z = (i / N) | 0;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    x0--;
    z0--;
    x1++;
    z1++;
    const w = x1 - x0 + 1, hh = z1 - z0 + 1, out = new Uint8Array(w * hh), s = [0];
    out[0] = 1;
    while (s.length) {
      const i = s.pop()!, x = i % w, z = (i / w) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const p = x + a, q = z + b;
        if (p < 0 || q < 0 || p >= w || q >= hh || out[q * w + p] || at(p + x0, q + z0) === m.id) continue;
        out[q * w + p] = 1;
        s.push(q * w + p);
      }
    }
    let n = m.trail.length;
    for (let z = 0; z < hh; z++) for (let x = 0; x < w; x++) if (!out[z * w + x] && at(x + x0, z + z0) >= 0 && at(x + x0, z + z0) !== m.id) {
      const i = (z + z0) * N + x + x0;
      own[i] = m.id;
      flash.set(i, 1);
      n++;
    }
    m.trail = [];
    m.path = [];
    if (!m.bot) {
      h.sound.coin(Math.min(12, 2 + Math.floor(n / 12)));
      if (n > 90) h.toast("Huge grab!", true);
      st.bits.burst(m.x, 0.6, m.z, [m.c, "#ffffff"], Math.min(50, 10 + n / 4), 7, 0.34, 0.9);
      if (!h.duo && n > 40) h.coin(1);
    }
    // Anyone left without a single cell is out.
    for (const o of men) if (o !== m && !o.dead && !own.includes(o.id)) fall(o, m);
  }
  function fall(m: Man, by: Man | null) {
    if (m.dead) return;
    m.dead = true;
    m.back = 3;
    for (const i of m.trail) lay[i] = 0;
    m.trail = [];
    m.path = [];
    for (let i = 0; i < own.length; i++) if (own[i] === m.id) own[i] = 0;
    st.bits.burst(m.x, 0.8, m.z, [m.c, "#ffffff", shade(m.c, 0.2)], 46, 9, 0.5, 1.1);
    if (by && by !== m) {
      by.kills++;
      if (!by.bot) {
        h.toast(`${m.name} is out!`, true);
        h.sound.winner();
        if (!h.duo) h.coin(3);
        st.shake = 0.2;
      }
    }
    if (!m.bot) {
      st.shake = 0.5;
      h.sound.boom();
      // With two players the clock decides: you lose your land, then start again.
      if (!h.duo) ended = 1.2;
    } else if (Math.hypot(m.x - camX, m.z - camZ) < 16) h.sound.pop(1);
  }
  function steer(m: Man, dt: number) {
    m.think -= dt;
    if (m.think > 0) return;
    m.think = rand(0.05, 0.1);
    const home = at(m.cx, m.cz) === m.id, edge = (a: number, d: number) => {
      const x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d, i = cell(z) * N + cell(x);
      return Math.hypot(x, z) > R - 1.2 || (lay[i] === m.id && !fresh.has(i));
    }, fresh = new Set(m.trail.slice(-3)), bad = (a: number) => edge(a, 1.2) || edge(a, 1.9) || edge(a, 2.6) || edge(a, 3.4);
    const near = men.filter((o) => o !== m && !o.dead).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0], danger = near ? Math.hypot(near.x - m.x, near.z - m.z) : 99;
    // Cut a line that is close enough to reach first.
    let prey = -1, pd = 7;
    for (const o of men) if (o !== m && !o.dead) for (let k = 0; k < o.trail.length; k += 2) {
      const i = o.trail[k], d = Math.hypot((i % N) - m.cx, ((i / N) | 0) - m.cz);
      if (d < pd) {
        pd = d;
        prey = i;
      }
    }
    if (home) {
      m.away = 0;
      m.plan = rand(0.6, 1) * m.brave;
      m.turn = Math.random() < 0.5 ? 1 : -1;
      if (Math.random() < 0.13) m.want = m.a + rand(-1.3, 1.3);
    } else if (m.trail.length) {
      m.away = m.trail.length;
      const late = m.away > m.plan * 1.9 || (danger < (m.bot ? 7 : 11) && m.trail.length > 3);
      if (late || m.away > m.plan) {
        let b = -1, d = 1e9;
        for (let i = 0; i < own.length; i += 1) if (own[i] === m.id) {
          const q = Math.hypot((i % N) - m.cx, ((i / N) | 0) - m.cz);
          if (q < d) {
            d = q;
            b = i;
          }
        }
        const dir = Math.atan2((b % N) - m.cx, ((b / N) | 0) - m.cz);
        // Swing round to make a loop, then head straight back.
        m.want = late ? dir : m.a + m.turn * 0.3;
      }
    }
    if (prey >= 0 && m.trail.length < 12 && m.brave > 7) m.want = Math.atan2((prey % N) - m.cx, ((prey / N) | 0) - m.cz);
    for (let k = 0; k < 22 && bad(m.want); k++) m.want += (k % 2 ? -1 : 1) * (k + 1) * 0.27;
  }
  function go(m: Man, dt: number) {
    let d = m.want - m.a;
    d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    m.a += clamp(d, -7.5 * dt, 7.5 * dt);
    m.x += Math.sin(m.a) * SP * dt;
    m.z += Math.cos(m.a) * SP * dt;
    const r = Math.hypot(m.x, m.z);
    if (r > R - 0.7) {
      m.x *= (R - 0.7) / r;
      m.z *= (R - 0.7) / r;
    }
    const x = cell(m.x), z = cell(m.z);
    if (x === m.cx && z === m.cz) return;
    // Walk cell by cell so a diagonal step never leaves a gap in the line.
    const steps: [number, number][] = x !== m.cx && z !== m.cz ? [[x, m.cz], [x, z]] : [[x, z]];
    for (const [a, b] of steps) {
      if (at(a, b) < 0 || m.dead) continue;
      const i = b * N + a, who = lay[i];
      if (who && who !== m.id) fall(men[who - 1], m);
      if (own[i] === m.id) claim(m);
      else if (who === m.id) {
        // Your own line: only fatal once it is a little way behind you.
        if (m.trail.length - m.trail.indexOf(i) > 4) return fall(m, null);
      } else {
        lay[i] = m.id;
        m.trail.push(i);
        if (!m.bot && m.trail.length % 3 === 0) h.sound.tone(300 + m.trail.length * 5, 0.03, { type: "sine", vol: 0.05 });
      }
    }
    m.cx = x;
    m.cz = z;
  }
  const count = () => {
    men.forEach((m) => (m.cells = 0));
    for (let i = 0; i < own.length; i++) if (own[i] > 0) men[own[i] - 1].cells++;
    top = men.filter((m) => !m.dead).sort((a, b) => b.cells - a.cells);
  };
  const pc = (m: Man) => (m.cells / land) * 100;
  return {
    reset() {
      men.forEach((m) => {
        st.scene.remove(m.g);
        (m.g.children[0] as THREE.Mesh).geometry.dispose();
      });
      own = new Int8Array(N * N);
      lay = new Int8Array(N * N);
      for (let i = 0; i < own.length; i++) if (Math.hypot((i % N) - C + 0.5, Math.floor(i / N) - C + 0.5) > R) own[i] = -1;
      flash = new Map();
      men = [];
      const me = SKIN[h.skin] ?? SKIN.coral, names = [...BOTS].sort(() => Math.random() - 0.5), n = h.duo ? 4 : 7;
      men.push(make(1, h.duo ? NAME[0] : "You", h.duo ? COL[0] : me[0], me[1], false));
      if (h.duo) men.push(make(2, NAME[1], COL[1], 2, false));
      HUES.filter((c) => !h.duo || c !== "#2f8bff").slice(0, n).forEach((c, i) => men.push(make(men.length + 1, names[i], c, (i + 1) % 4, true)));
      men.forEach((m) => (m.dead = true));
      men.forEach(spawn);
      t = topT = ended = 0;
      seen = [0, 0];
      clock = h.duo ? 120 : 0;
      pad.reset();
      seats.forEach((s) => s.reset());
      count();
      camX = men[0].x;
      camZ = men[0].z;
      far = 1;
      this.resize(h.w, h.h, st.r.getPixelRatio());
      h.score(0);
      h.stat("");
    },
    update(dt) {
      t += dt;
      const i = h.input;
      for (const [k, q] of flash) if (q - dt * 2 <= 0) flash.delete(k);
      else flash.set(k, q - dt * 2);
      if (ended > 0) {
        if ((ended -= dt) <= 0) {
          ended = -1;
          if (h.duo) {
            const [a, b] = men, w = a.cells > b.cells ? 0 : a.cells < b.cells ? 1 : -1;
            return h.duel(w as 0 | 1 | -1, `${pc(a).toFixed(1)}% to ${pc(b).toFixed(1)}%`);
          }
          return h.over(`You held ${(seen[0] / 100).toFixed(1)}% of the island`);
        }
      }
      if (ended < 0) return;
      if (h.duo && !ended && (clock -= dt) <= 0) {
        count();
        clock = 0;
        ended = 0.6;
      }
      for (const m of men) {
        m.hop = Math.max(0, m.hop - dt * 2.5);
        if (m.dead) {
          if ((m.bot || h.duo) && (m.back -= dt) <= 0) spawn(m);
          continue;
        }
        if (m.bot || h.auto) steer(m, dt);
        else if (h.duo) {
          const s = seats[m.id - 1];
          s.read(i, h.w, h.h);
          if (Math.hypot(s.x, s.y) > 0.3) m.want = Math.atan2(s.x, s.y);
        } else {
          pad.read(i, h.w);
          if (Math.hypot(pad.x, pad.y) > 0.25) m.want = Math.atan2(pad.x, pad.y);
          else if (!i.touch && i.x > 0) {
            const p = v.at(m.x, 0.5, m.z), dx = i.x - p.x, dy = i.y - p.y;
            if (Math.hypot(dx, dy) > 16) m.want = Math.atan2(dx, dy * 1.25);
          }
        }
        go(m, dt);
      }
      for (let a = 0; a < men.length; a++) for (let b = a + 1; b < men.length; b++) {
        const p = men[a], q = men[b];
        if (p.dead || q.dead || Math.hypot(p.x - q.x, p.z - q.z) > 0.95) continue;
        // Head to head: whoever is at home wins, else the shorter line does.
        const ph = at(p.cx, p.cz) === p.id, qh = at(q.cx, q.cz) === q.id;
        if (ph && qh) continue;
        if (ph || (!qh && p.trail.length <= q.trail.length)) fall(q, p);
        else fall(p, q);
      }
      if ((topT -= dt) <= 0) {
        topT = 0.25;
        count();
        if (!h.duo && !men[0].dead) {
          seen = [Math.max(seen[0], Math.round(pc(men[0]) * 100)), 0];
          h.score(Math.round(pc(men[0]) * 100) + men[0].kills * 100);
          if (pc(men[0]) > 55) {
            ended = -1;
            h.win(3, "More than half the island is yours!");
          }
        }
      }
    },
    draw(dt) {
      const [me] = men, duo = h.duo;
      if (!duo) {
        camX += (me.x - camX) * (dt ? ease(7, dt) : 1);
        camZ += (me.z - camZ) * (dt ? ease(7, dt) : 1);
        const want = 1 + Math.min(0.45, pc(me) * 0.018);
        far += (want - far) * ease(1.5, dt);
        v.cam.position.set(camX + off.x * far, off.y * far, camZ + off.z * far);
        st.sun.position.set(camX - 9, 26, camZ + 11);
        st.sun.target.position.set(camX, 0, camZ);
        st.sun.target.updateMatrixWorld();
        v.cam.updateMatrixWorld();
      } else {
        // Keep both players in the picture, as close as they allow.
        const o = men[1], [bx, bz] = room, e = (k: number) => (dt ? ease(k, dt) : 1), want = clamp(Math.max((Math.abs(me.x - o.x) / 2 + 5) / bx, (Math.abs(me.z - o.z) / 2 + 5) / bz), 1, (R + 2) / Math.min(bx, bz));
        camX += ((me.x + o.x) / 2 - camX) * e(4);
        camZ += ((me.z + o.z) / 2 - camZ) * e(4);
        far += (want - far) * e(want > far ? 5 : 1.5);
        v.cam.position.set(camX + off.x * far, off.y * far, camZ + off.z * far);
        v.cam.updateMatrixWorld();
      }
      const lim = duo ? 99 : 25 * far;
      grid.start();
      turf.start();
      line.start();
      for (let i = 0; i < own.length; i++) {
        const o = own[i];
        if (o < 0) continue;
        const x = (i % N) - C + 0.5, z = ((i / N) | 0) - C + 0.5;
        if (Math.abs(x - camX) > lim || Math.abs(z - camZ) > lim) continue;
        const f = flash.get(i) ?? 0, chk = ((i % N) + ((i / N) | 0)) % 2;
        if (o > 0) turf.put(x, f ? Math.sin(f * Math.PI) * 0.7 : 0, z, 0, 1, 1, 1, f > 0.55 ? "#ffffff" : shade(men[o - 1].c, chk ? 0.05 : 0.1));
        else grid.put(x, 0, z, 0, 1, 1, 1, chk ? "#f4f7fd" : "#e4eaf5");
        if (lay[i]) line.put(x, o > 0 ? 0.36 : 0, z, 0, 0.98, 1, 0.98, shade(men[lay[i] - 1].c, 0.22 + Math.sin(t * 8 - i) * 0.05));
      }
      grid.done();
      turf.done();
      line.done();
      for (const m of men) {
        m.g.visible = !m.dead;
        const up = at(m.cx, m.cz) > 0 ? 0.36 : 0.06;
        m.tag += (up - m.tag) * ease(16, dt || 1);
        m.g.position.set(m.x, m.tag + Math.abs(Math.sin(t * 9 + m.id)) * 0.13 + Math.sin(m.hop * Math.PI) * 1.4, m.z);
        m.g.rotation.set(0, m.a, Math.sin(t * 9 + m.id) * 0.08);
      }
      v.draw(dt, () => {
        if (h.clean || h.phase === "ready") return;
        const g = v.ov.g;
        for (const m of men) if (!m.dead && m !== me) {
          const p = v.at(m.x, 2.3, m.z);
          if (p.ok && p.x > 0 && p.x < h.w && p.y > 0) label(g, m.name, p.x, p.y, 14, "#ffffff", shade(m.c, -0.3));
        }
        if (duo) {
          const w = Math.min(330, h.w - 20), x = h.w / 2 - w / 2;
          rr(g, x, 56, w, 38, 19);
          g.fillStyle = INK;
          g.fill();
          [0, 1].forEach((k) => {
            label(g, NAME[k], k ? x + w - 14 : x + 14, 76, 13, COL[k], "", k ? "right" : "left");
            label(g, `${pc(men[k]).toFixed(1)}%`, h.w / 2 + (k ? 56 : -56), 76, 18, "#ffffff", "");
          });
          label(g, `${Math.floor(clock / 60)}:${String(Math.ceil(clock) % 60).padStart(2, "0")}`, h.w / 2, 76, 17, "#ffe27a", "");
          if (h.phase === "play") seats.forEach((s) => s.draw(v.ov, h.input, "", ""));
          return;
        }
        // Leaders
        const rows = top.slice(0, 5), w = 148, x = h.w - w - 10;
        if (!rows.includes(me) && !me.dead) rows[4] = me;
        rows.forEach((m, k) => {
          const y = 58 + k * 25, ww = w * (0.62 + 0.38 * Math.min(1, pc(m) / Math.max(5, pc(top[0]))));
          rr(g, x + w - ww, y, ww, 22, 8);
          g.fillStyle = m.c;
          g.fill();
          label(g, `${top.indexOf(m) + 1} ${m.name}`, x + w - ww + 8, y + 12, 13, "#ffffff", "rgba(0,0,0,.35)", "left");
          label(g, `${pc(m).toFixed(1)}%`, x + w - 7, y + 12, 12, "#ffffff", "rgba(0,0,0,.35)", "right");
        });
        // Map
        const r = h.w < 500 ? 38 : 48, mx = 14 + r, my = h.h - 14 - r, s = r / R;
        if (!h.input.touch) {
          g.fillStyle = "rgba(255,255,255,.55)";
          g.beginPath();
          g.arc(mx, my, r + 3, 0, TAU);
          g.fill();
          for (let i = 0; i < own.length; i += 1) if (own[i] > 0 && (i % 2 === 0) === (((i / N) | 0) % 2 === 0)) {
            g.fillStyle = men[own[i] - 1].c;
            g.fillRect(mx + ((i % N) - C) * s, my + (((i / N) | 0) - C) * s, s * 2.1, s * 2.1);
          }
          g.fillStyle = "#1a1626";
          g.beginPath();
          g.arc(mx + me.x * s, my + me.z * s, 3.5, 0, TAU);
          g.fill();
        } else if (h.phase === "play") pad.draw(v.ov, h.input);
      });
    },
    poster() {
      own.forEach((o, i) => o > 0 && (own[i] = 0));
      const blob = (id: number, x: number, z: number, r: number, k: number) => {
        for (let i = 0; i < own.length; i++) {
          const a = (i % N) - C + 0.5 - x, b = ((i / N) | 0) - C + 0.5 - z, q = Math.atan2(b, a);
          if (own[i] >= 0 && Math.hypot(a, b) < r + Math.sin(q * 3 + k) * r * 0.22) own[i] = id;
        }
      };
      blob(2, 7.5, -6, 5, 1);
      blob(3, -8, -7, 5.5, 2);
      blob(4, 9.5, 6.5, 5, 0);
      blob(1, -3, 2, 5, 1);
      lay.fill(0);
      const run = (id: number, pts: [number, number][]) => pts.slice(1).forEach(([x2, z2], n) => {
        const [x1, z1] = pts[n], L = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1));
        for (let k = 0; k <= L; k++) lay[(C + z1 + Math.sign(z2 - z1) * k) * N + C + x1 + Math.sign(x2 - x1) * k] = id;
      });
      run(1, [[1, 3], [5, 3], [5, -1], [3, -1]]);
      run(3, [[-3, -6], [1, -6], [1, -4]]);
      men.forEach((m) => (m.dead = m.id > 4));
      Object.assign(men[0], { x: 2.6, z: -0.4, a: -1.2, cx: C + 2, cz: C - 1, hop: 0 });
      Object.assign(men[2], { x: 1.5, z: -3.1, a: 0.5, cx: C + 1, cz: C - 4, hop: 0 });
      Object.assign(men[1], { x: 7.5, z: -5, a: -0.3, cx: C + 7, cz: C - 5, hop: 0 });
      Object.assign(men[3], { x: 9, z: 5, a: -0.8, cx: C + 9, cz: C + 5, hop: 0 });
      men[0].g.scale.setScalar(1.7);
      men.slice(1).forEach((m) => m.g.scale.setScalar(1.4));
      t = 2;
      far = 0.62;
      camX = 2.6;
      const d = men[0];
      const keep = d.x;
      d.x = 1.6;
      camX = 1.6;
      camZ = -0.4;
      this.draw(0);
      d.x = keep;
      men.forEach((m) => m.g.scale.setScalar(1));
      far = 1;
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      if (h.duo) {
        room = hh > w ? [10, 14] : [17, 9.5];
        v.fit([[-room[0], 0, -room[1]], [room[0], 0, -room[1]], [-room[0], 0, room[1]], [room[0], 0, room[1]]], [0, 2.2, 1], { top: 60, bottom: 4, side: 2 });
        off = { x: v.cam.position.x, y: v.cam.position.y, z: v.cam.position.z };
        st.sun.position.set(-20, 50, 24);
        const s = st.sun.shadow.camera;
        s.left = s.bottom = -40;
        s.right = s.top = 40;
        s.far = 120;
        s.updateProjectionMatrix();
        return;
      }
      const q = hh > w ? [7.5, 11] : [13, 8.5];
      v.fit([[-q[0], 0, -q[1]], [q[0], 0, -q[1]], [-q[0], 0, q[1]], [q[0], 0, q[1]]], [0, 1.75, 1], { top: 0, bottom: 0, side: 0 });
      off = { x: v.cam.position.x, y: v.cam.position.y, z: v.cam.position.z };
    },
    destroy() {
      v.destroy();
    },
  };
}
