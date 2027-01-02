import { THREE, bake, ball, box, coinGeo, cyl, gemMat, mat, mesh, paint, plain, soft, tex, treeGeo } from "../kit/three";
import { Many, View } from "../kit/view";
import { Bits, label, rr } from "../kit/two";
import { INK } from "../kit/hud";
import { TAU, clamp, ease, rand, seeded, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 128, root: 43, mood: "major", chords: [0, 4, 5, 3], lead: [0, 2, 4, -1, 4, 2, 5, -1, 4, -1, 2, 0, 1, -1, 2, -1] };

// You run towards -z. The road is 2*HW wide.
const HW = 3.4, SP = 8.4, SHOW = 190;
type Op = ["+" | "-" | "x" | "/", number];
interface Gate { z: number; a: Op; b: Op; done: number; pick: number; grow: boolean }
interface Gang { z: number; n: number; x: number; fight: boolean; start: number }
interface Trap { k: "saw" | "spikes" | "mill" | "hole"; x: number; z: number; w: number; sp: number; p: number }
interface Man { x: number; z: number; y: number; vy: number; p: number; out: boolean }
const TEAM: Record<string, [string, string]> = { blue: ["#2f8bff", "#1c5fc4"], lime: ["#5fc83a", "#3a9a22"], pink: ["#ff5fa8", "#d03a84"], gold: ["#ffb81c", "#d8901a"] }, RED = "#ff4a4e";
const use = (n: number, [o, k]: Op) => Math.max(0, o === "+" ? n + k : o === "-" ? n - k : o === "x" ? n * k : Math.ceil(n / k));
const say = ([o, k]: Op) => `${o === "/" ? "÷" : o === "x" ? "x" : o === "-" ? "−" : "+"}${k}`;
const good = ([o]: Op) => o === "+" || o === "x";

export function create(h: Host): Game {
  const v = new View(h, { sky: ["#4fb4ff", "#d4f0ff"], fog: [45, 120], fov: 46, sun: { dir: [-7, 15, 7], area: 17, power: 2.1, color: "#fff2dc" }, ambient: { sky: "#f0f8ff", ground: "#8a9ac0", power: 1.15 }, bloom: 0.12, threshold: 1.35, clouds: 8 });
  const st = v.st, pops = new Bits(), fixed = new THREE.Group(), drop: { dispose(): void }[] = [];
  st.scene.add(fixed);
  const figure = bake([soft(0.36, 0.42, 0.24, 0.1, "#ffffff", [0, 0.52, 0]), ball(0.2, "#ffffff", [0, 0.9, 0], [1, 1, 1], 14), soft(0.11, 0.34, 0.12, 0.05, "#e6e6ee", [-0.24, 0.52, 0], [0.5, 0, -0.25]), soft(0.11, 0.34, 0.12, 0.05, "#e6e6ee", [0.24, 0.52, 0], [-0.5, 0, 0.25])]), leg = bake([soft(0.13, 0.36, 0.14, 0.05, "#d8d8e4", [0, -0.16, 0]), soft(0.14, 0.09, 0.22, 0.04, "#ffffff", [0, -0.33, -0.04])]);
  const folk = new Many(st.scene, figure, mat.solid, 420), legs = new Many(st.scene, leg, mat.solid, 840), coin = new Many(st.scene, coinGeo(), gemMat, 60), hats = new Many(st.scene, bake([cyl(0.17, 0.2, 0.1, 10, "#ffc42e", [0, 1.06, 0]), ...[0, 1, 2, 3, 4].map((i) => paint(new THREE.ConeGeometry(0.05, 0.13, 5), "#ffc42e", [Math.cos(i * 1.257) * 0.15, 1.16, Math.sin(i * 1.257) * 0.15]))]), gemMat, 4);
  const roadT = tex(256, 256, (g) => {
    g.fillStyle = "#e9eef9";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#dde5f4";
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 64, y * 64, 64, 64);
    g.strokeStyle = "rgba(120,140,190,.25)";
    for (let i = 0; i <= 4; i++) {
      g.strokeRect(i * 64, -2, 0.1, 260);
      g.strokeRect(-2, i * 64, 260, 0.1);
    }
  });
  roadT.wrapS = roadT.wrapT = THREE.RepeatWrapping;
  drop.push(roadT);
  let gates: Gate[] = [], gangs: Gang[] = [], traps: Trap[] = [], coins: { x: number; z: number; got: boolean }[] = [], men: Man[] = [], n = 1, x = 0, z = 0, t = 0, end = -100, mode: "run" | "fight" | "siege" | "done" = "run", gateM: { m: THREE.Group; g: Gate; tex: THREE.CanvasTexture[] }[] = [], trapM: { m: THREE.Object3D; q: Trap }[] = [], shown = 1, foe: Gang | null = null, tick = 0, boss = 0, bossMax = 0, tower = 0, got = 0, grab = { x: 0, at: 0 }, done = 0, bump = 0, best = 0, dist = 0, camK = 0, pinch = 1, wallM: THREE.Group | null = null;
  const sign = (o: Op) => {
    const c = tex(256, 192, (g) => {
      const ok = good(o), b = g.createLinearGradient(0, 0, 0, 192);
      b.addColorStop(0, ok ? "rgba(60,170,255,.86)" : "rgba(255,80,90,.86)");
      b.addColorStop(1, ok ? "rgba(40,110,240,.66)" : "rgba(220,40,60,.66)");
      g.fillStyle = b;
      g.fillRect(0, 0, 256, 192);
      g.strokeStyle = "rgba(255,255,255,.9)";
      g.lineWidth = 10;
      g.strokeRect(5, 5, 246, 182);
      label(g, say(o), 128, 102, 104, "#ffffff", "rgba(10,20,70,.45)");
    });
    return c;
  };
  function clean() {
    fixed.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    gateM.forEach((q) => q.tex.forEach((c) => c.dispose()));
    fixed.clear();
    gateM = [];
    trapM = [];
  }
  function build() {
    clean();
    const r = seeded(h.level * 53 + 11), L = h.level, steps = 7 + Math.min(7, Math.floor(L / 2));
    gates = [];
    gangs = [];
    traps = [];
    coins = [];
    let d = -16, most = 1;
    for (let i = 0; i < steps; i++) {
      const hard = i >= 2, kind = i % 2;
      if (kind === 0 || i < 2) {
        const plus = (): Op => ["+", 5 + Math.floor(r() * 5 + most * (0.35 + r() * 0.5))], times = (): Op => ["x", most > 90 ? 2 : r() < 0.3 ? 3 : 2], minus = (): Op => (r() < 0.5 ? ["-", 4 + Math.floor(r() * most * 0.4)] : ["/", 2]);
        let a = r() < 0.5 ? plus() : times(), b = hard && r() < 0.5 ? minus() : r() < 0.5 ? plus() : times();
        if (use(most, a) === use(most, b)) b = ["+", 3];
        if (r() < 0.5) [a, b] = [b, a];
        gates.push({ z: d, a, b, done: 0, pick: -1, grow: false });
        most = Math.min(420, Math.max(use(most, a), use(most, b)));
        d -= 13;
      } else {
        // Something to dodge, then sometimes a red crowd that a good run can beat.
        const k = (["saw", "spikes", "mill", "hole"] as const)[Math.floor(r() * (L > 1 ? 4 : 2))];
        for (let j = 0; j < (L > 4 && r() < 0.5 ? 2 : 1); j++) {
          traps.push({ k, x: k === "saw" ? 0 : (r() < 0.5 ? -1 : 1) * (HW * 0.46), z: d - j * 5, w: k === "saw" ? 0.8 : HW * 0.46, sp: 1.3 + r() + L * 0.03, p: r() * 6 });
        }
        d -= 12;
        if (i > 1 && (i % 4 === 3 || L > 6)) {
          const e = Math.max(3, Math.floor(most * (0.14 + Math.min(0.2, L * 0.008) + r() * 0.1)));
          gangs.push({ z: d, n: e, x: 0, fight: false, start: e });
          most = Math.max(4, most - e);
          d -= 13;
        }
        most = Math.max(4, Math.floor(most * 0.66));
      }
    }
    for (let i = 0; i < 9; i++) {
      const cz = -9 - r() * (-d - 20), cx = (r() - 0.5) * HW * 1.4;
      for (let k = 0; k < 4; k++) if (!gates.some((g) => Math.abs(g.z - cz + k) < 2)) coins.push({ x: cx, z: cz - k * 1.1, got: false });
    }
    end = d - 8;
    bossMax = boss = Math.max(5, Math.floor(most * (0.34 + Math.min(0.22, L * 0.009))));
    const len = -end + 60, m = plain("#ffffff");
    m.map = roadT.clone();
    m.map.repeat.set(1, len / (HW * 2));
    m.map.needsUpdate = true;
    drop.push(m, m.map);
    const f = mesh(new THREE.PlaneGeometry(HW * 2, len), m, false, true);
    f.rotation.x = -Math.PI / 2;
    f.position.set(0, 0, 14 - len / 2);
    fixed.add(f);
    const side: THREE.BufferGeometry[] = [], pal = [["#ff8ac0", "#ffd0e6"], ["#5ad0b0", "#c9fff0"], ["#ff9f4a", "#ffe0bd"], ["#8f7bff", "#dcd4ff"]][Math.floor((L - 1) / 3) % 4];
    for (const s of [-1, 1]) side.push(soft(0.34, 0.5, len, 0.12, pal[0], [s * (HW + 0.15), 0.04, 14 - len / 2]), box(0.3, 1.6, len, pal[1], [s * (HW - 0.05), -0.86, 14 - len / 2]));
    for (let q = 6; q > end - 20; q -= 8) side.push(soft(HW * 1.3, 9, 1.4, 0.3, pal[1], [0, -5.6, q]));
    fixed.add(mesh(bake(side), mat.solid, true, true));
    // Floating islands drift by either side.
    const isl: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, px = s * (9 + r() * 15), pz = 6 - (i / 26) * (len + 10), py = -6 + r() * 4, w = 2.4 + r() * 3;
      isl.push(cyl(w, w * 0.9, 0.6, 9, "#7fd060", [px, py, pz]), paint(new THREE.ConeGeometry(w * 0.92, w * 1.5, 9), "#b98a5a", [px, py - 0.3 - w * 0.75, pz], [Math.PI, 0, 0]));
      if (i % 3) isl.push(treeGeo(i % 4 ? "#4fbf5b" : pal[0], i % 4 ? "#3da34c" : pal[1]).translate(px, py + 0.3, pz));
      else isl.push(soft(1.4, 1.5, 1.4, 0.1, "#ffffff", [px, py + 1, pz]), paint(new THREE.ConeGeometry(1.35, 1.1, 4), pal[0], [px, py + 2.3, pz], [0, Math.PI / 4, 0]));
    }
    fixed.add(mesh(bake(isl.map((q) => (q.index ? q.toNonIndexed() : q))), mat.solid, false, true));
    for (const g of gates) {
      const grp = new THREE.Group(), T = [sign(g.a), sign(g.b)];
      T.forEach((c, k) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(HW - 0.15, 2.3), new THREE.MeshBasicMaterial({ map: c, transparent: true, side: THREE.DoubleSide }));
        p.position.set((k ? 1 : -1) * (HW / 2), 1.3, 0);
        grp.add(p);
      });
      grp.add(mesh(bake([-1, 0, 1].map((s) => cyl(0.1, 0.1, 2.7, 10, "#ffffff", [s * (HW - 0.02), 1.35, 0]))), mat.gloss));
      grp.position.z = g.z;
      fixed.add(grp);
      gateM.push({ m: grp, g, tex: T });
    }
    for (const q of traps) {
      let o: THREE.Object3D;
      if (q.k === "saw") {
        o = mesh(bake([cyl(0.8, 0.8, 0.1, 26, "#c9d2e4", [0, 0, 0], [Math.PI / 2, 0, 0]), ...Array.from({ length: 14 }, (_, i) => paint(new THREE.ConeGeometry(0.14, 0.34, 4), "#e8eef8", [Math.cos((i / 14) * TAU) * 0.88, Math.sin((i / 14) * TAU) * 0.88, 0], [0, 0, (i / 14) * TAU - Math.PI / 2])), cyl(0.22, 0.22, 0.2, 14, "#ff4a4e", [0, 0, 0], [Math.PI / 2, 0, 0])].map((e) => (e.index ? e.toNonIndexed() : e))), mat.gloss);
        const rail = mesh(box(HW * 2 - 0.5, 0.03, 0.2, "#5a6480", [0, 0.02, q.z]), mat.solid, false);
        fixed.add(rail);
      } else if (q.k === "spikes") o = mesh(bake([box(q.w * 2, 0.06, 1.7, "#5a6480", [0, 0.03, 0]), ...Array.from({ length: 15 }, (_, i) => paint(new THREE.ConeGeometry(0.15, 0.62, 7), "#ff5a5e", [((i % 5) - 2) * (q.w * 0.38), 0.32, (Math.floor(i / 5) - 1) * 0.52]))]), mat.solid);
      else if (q.k === "mill") {
        const g = new THREE.Group(), arm = mesh(bake([soft(q.w * 2.3, 0.34, 0.34, 0.14, "#ff4a4e", [0, 0.55, 0]), ...[-1, 1].map((s) => ball(0.34, "#ffd23f", [s * q.w * 1.15, 0.55, 0]))]), mat.gloss);
        g.add(arm, mesh(cyl(0.24, 0.3, 0.9, 14, "#5a6480", [0, 0.45, 0]), mat.solid));
        o = g;
      } else o = mesh(bake([box(q.w * 2, 0.02, 2.2, "#1b2448", [0, 0.012, 0]), box(q.w * 2, 0.03, 0.12, "#ffc42e", [0, 0.02, 1.1]), box(q.w * 2, 0.03, 0.12, "#ffc42e", [0, 0.02, -1.1])]), mat.solid, false);
      o.position.set(q.x, q.k === "saw" ? 0.3 : 0, q.z);
      fixed.add(o);
      trapM.push({ m: o, q });
    }
    // The red fort at the end of the road
    wallM = new THREE.Group();
    wallM.add(mesh(bake([soft(HW * 2 + 1, 2.4, 1.2, 0.1, "#d8607a", [0, 1.2, 0]), ...Array.from({ length: 7 }, (_, i) => box(0.6, 0.5, 1.3, "#f08aa0", [(i - 3) * 1.1, 2.6, 0])), ...[-1, 1].flatMap((s) => [cyl(0.9, 1, 4, 16, "#c84a66", [s * (HW + 0.5), 2, 0]), paint(new THREE.ConeGeometry(1.25, 1.7, 16), "#8a2f8f", [s * (HW + 0.5), 4.8, 0])]), cyl(1.3, 1.5, 5, 18, "#d8607a", [0, 2.5, -2.4]), paint(new THREE.ConeGeometry(1.8, 2.3, 18), "#8a2f8f", [0, 6.1, -2.4]), cyl(0.03, 0.03, 1.2, 5, "#ffffff", [0, 7.7, -2.4]), box(0.9, 0.5, 0.04, "#ffc42e", [0.45, 8, -2.4]), soft(1.7, 1.9, 0.2, 0.3, "#5a2040", [0, 0.9, 0.56])]), mat.solid, true, true));
    wallM.position.z = end - 6;
    fixed.add(wallM);
  }
  const spot = (i: number) => {
    const r = 0.33 * Math.sqrt(i), a = i * 2.39996;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const wide = () => Math.min(HW - 0.5, 0.33 * Math.sqrt(Math.min(n, SHOW)) + 0.2);
  function size(k: number, from?: [number, number]) {
    const live = Math.min(SHOW, k);
    while (men.filter((m) => !m.out).length > live) {
      const m = men.filter((o) => !o.out).pop()!;
      m.out = true;
      m.vy = 4 + Math.random() * 3;
    }
    for (let i = men.filter((m) => !m.out).length; i < live; i++) men.unshift({ x: from ? from[0] + rand(-0.8, 0.8) : x, z: from ? from[1] + rand(-0.5, 0.5) : z, y: 0, vy: 0, p: rand(0, 6), out: false });
  }
  function change(k: number) {
    const d = k - n;
    n = k;
    best = Math.max(best, n);
    size(n);
    bump = 1;
    if (d) {
      const p = v.at(x, 2.4, z);
      pops.text(p.x, p.y - 20, `${d > 0 ? "+" : "−"}${Math.abs(d)}`, d > 0 ? "#7fd0ff" : "#ff8a8e", 34);
    }
    if (!h.duo) h.score(best * 10 + got * 5);
  }
  function lose(k: number, c = true) {
    n = Math.max(0, n - k);
    size(n);
    if (c) h.sound.pop(2);
  }
  function steerBot() {
    const g = gates.find((q) => !q.done && q.z < z + 0.5), tr = traps.filter((q) => q.z < z + 1 && q.z > z - 9)[0];
    if (tr && (!g || tr.z > g.z)) return tr.k === "saw" ? (Math.sin((t + (z - tr.z) / SP) * tr.sp + tr.p) > 0 ? -1 : 1) * HW * 0.7 : -Math.sign(tr.x) * HW * 0.56;
    return g ? (use(n, g.a) >= use(n, g.b) ? -1 : 1) * HW * 0.5 : 0;
  }
  return {
    reset() {
      build();
      n = 1;
      x = z = t = tick = got = done = bump = dist = camK = 0;
      shown = best = 1;
      men = [];
      size(1);
      mode = "run";
      foe = null;
      tower = bossMax;
      pops.list = [];
      grab = { x: 0, at: 0 };
      h.score(0);
      h.stat("");
      this.resize(h.w, h.h, st.r.getPixelRatio());
      st.follow(0, 0, 0);
    },
    update(dt) {
      t += dt;
      pops.update(dt);
      bump = Math.max(0, bump - dt * 4);
      shown += (n - shown) * ease(12, dt);
      const i = h.input, lim = HW - 0.25 - wide() * 0.75 * pinch;
      if (mode === "run") {
        let to = x;
        if (h.auto) to = steerBot();
        else if (i.axis) to = x + i.axis * 1.1;
        else if (i.touch) {
          if (i.pressed) grab = { x, at: i.x };
          if (i.down) to = grab.x + ((i.x - grab.at) / Math.min(h.w, 520)) * HW * 2.5;
        } else if (i.x > 0) to = ((i.x - h.w / 2) / Math.min(h.w / 2, h.h * 0.5)) * HW * 1.1;
        x += clamp((clamp(to, -lim, lim) - x) * 14, -13, 13) * dt;
        x = clamp(x, -Math.max(0.1, lim), Math.max(0.1, lim));
        z -= SP * dt;
        for (const g of gates) if (!g.done && z < g.z) {
          g.done = 1;
          g.pick = x < 0 ? 0 : 1;
          const o = g.pick ? g.b : g.a, k = Math.min(999, use(n, o));
          if (good(o)) {
            h.sound.coin(Math.min(12, 3 + gates.indexOf(g)));
            st.bits.burst(x, 1, z, ["#7fd0ff", "#ffffff", TEAM[h.skin]?.[0] ?? "#2f8bff"], 24, 5, 0.22, 0.7);
          } else h.sound.thud(1);
          change(k);
        }
        for (const q of traps) {
          const tx = q.k === "saw" ? Math.sin(t * q.sp + q.p) * (HW - 0.9) : q.x;
          if (Math.abs(q.z - z) > 4) continue;
          let hit = 0;
          for (const m of men) {
            if (m.out || m.y > 0.1) continue;
            const dx = m.x - tx, dz = m.z - q.z;
            let in2 = false;
            if (q.k === "saw") in2 = Math.hypot(dx, dz * 1.5) < 0.95;
            else if (q.k === "mill") {
              const a = t * q.sp * 1.6 + q.p, al = dx * Math.cos(a) - dz * Math.sin(a), ac = dx * Math.sin(a) + dz * Math.cos(a);
              in2 = Math.abs(al) < q.w * 1.25 && Math.abs(ac) < 0.3;
            } else in2 = Math.abs(dx) < q.w - 0.05 && Math.abs(dz) < (q.k === "hole" ? 1 : 0.8);
            if (!in2) continue;
            m.out = true;
            m.vy = q.k === "hole" ? 0 : 5;
            hit++;
            if (Math.random() < 0.4) st.bits.burst(m.x, 0.7, m.z, [TEAM[h.skin]?.[0] ?? "#2f8bff"], 3, 3, 0.18, 0.5);
          }
          if (hit) {
            n = Math.max(0, n - Math.ceil(hit * Math.max(1, n / SHOW)));
            size(n);
            h.sound.pop(1);
          }
        }
        for (const c of coins) if (!c.got && Math.abs(c.z - z) < 0.7 + wide() * 0.5 && Math.abs(c.x - x) < wide() + 0.5) {
          c.got = true;
          got++;
          h.coin(1);
          h.sound.coin(got % 8);
        }
        const e = gangs.find((g) => g.n > 0 && g.z > z - 3.4 - wide() * 0.5 - 0.33 * Math.sqrt(g.n) * 0.5);
        if (e) {
          mode = "fight";
          foe = e;
          e.fight = true;
          tick = 0;
        }
        if (z < end) {
          mode = "siege";
          tick = -0.25;
          h.toast("Storm the fort!", true);
        }
      } else if (mode === "fight" && foe) {
        // One for one, faster the bigger the two crowds are.
        x += (foe.x - x) * ease(3, dt);
        z += (foe.z + 0.9 - z) * ease(1.6, dt);
        tick += dt * Math.max(12, Math.min(n, foe.n) * 1.9);
        while (tick > 1 && n > 0 && foe.n > 0) {
          tick--;
          foe.n--;
          lose(1, Math.random() < 0.25);
          if (Math.random() < 0.5) st.bits.burst(rand(-1, 1) + x, 0.7, (z + foe.z) / 2, [RED, TEAM[h.skin]?.[0] ?? "#2f8bff", "#ffffff"], 4, 4, 0.2, 0.5);
        }
        if (foe.n <= 0 && n > 0) {
          mode = "run";
          foe = null;
          grab = { x, at: i.x };
          h.sound.winner();
        }
      } else if (mode === "siege") {
        x += (0 - x) * ease(4, dt);
        z += (end - 3.6 - z) * ease(1.5, dt);
        tick += dt * Math.max(9, n * 0.9);
        while (tick > 1 && n > 0 && boss > 0) {
          tick--;
          boss--;
          lose(1, Math.random() < 0.2);
          if (Math.random() < 0.45) st.bits.burst(rand(-2, 2), rand(0.6, 2.2), end - 5.2, ["#f08aa0", "#ffffff", "#d8607a"], 4, 4, 0.26, 0.7);
          if (Math.random() < 0.2) {
            h.sound.thud(0.5);
            st.shake = 0.06;
          }
        }
        if (boss <= 0 && n > 0) {
          mode = "done";
          done = 1.8;
          st.shake = 0.5;
          st.bits.burst(0, 2, end - 6, ["#f08aa0", "#ffffff", "#ffd23f", "#8a2f8f"], 90, 9, 0.5, 1.6);
          h.sound.boom();
          h.sound.winner();
          h.score(best * 10 + got * 5 + n * 20);
        }
      } else if (mode === "done" && done > 0 && (done -= dt) <= 0) h.win(n > bossMax * 1.3 ? 3 : n > bossMax * 0.5 ? 2 : 1, `${n} of your crowd made it`);
      if (n <= 0 && mode !== "done") {
        mode = "done";
        done = -1;
        h.sound.lose();
        h.over(boss < bossMax ? "So close to the fort!" : "Nobody left in the crowd");
      }
      // The crowd packs itself around its leader.
      let k = 0;
      // Near a trap the crowd bunches up, so there is always a way past.
      const near = mode === "run" && traps.some((q) => q.z < z + 2 && q.z > z - 6);
      pinch += ((near ? 0.62 : 1) - pinch) * ease(6, dt);
      const rush = mode === "fight" || mode === "siege";
      for (const m of men) {
        m.p += dt * 13;
        if (m.out) {
          m.vy -= 20 * dt;
          m.y += m.vy * dt;
          m.z += dt * 2;
          continue;
        }
        const [a, b] = spot(k++), sq = rush ? 0.8 : pinch;
        m.x += (clamp(x + a * sq, -HW + 0.25, HW - 0.25) - m.x) * ease(9, dt);
        m.z += (z + b * (rush ? 1.15 : 1) - m.z) * ease(13, dt);
      }
      men = men.filter((m) => !m.out || m.y > -7);
    },
    draw(dt) {
      const c = TEAM[h.skin] ?? TEAM.blue, tall = h.h > h.w, back = 7.2 + Math.min(4, Math.sqrt(n) * 0.24);
      camK += ((mode === "siege" || (mode === "done" && done >= 0) ? 1 : 0) - camK) * ease(2.5, dt);
      const cam = v.cam;
      cam.clearViewOffset();
      cam.fov = tall ? 62 : 46;
      cam.updateProjectionMatrix();
      cam.position.set(x * 0.35, (tall ? 8 : 6.4) + Math.sqrt(n) * 0.14 + camK * 2, z + back + (tall ? 1 : 1.2) + camK * 3);
      cam.lookAt(x * 0.25, 0.6 + camK, z - 4.5 - camK * 2);
      st.sun.position.set(-9, 20, z + 7);
      st.sun.target.position.set(0, 0, z - 5);
      st.sun.target.updateMatrixWorld();
      folk.start();
      legs.start();
      hats.start();
      const draw = (px: number, py: number, pz: number, p: number, col: string, dark: string, ry: number, run: boolean, tip = 0) => {
        const s = Math.sin(p), y = py + (run ? Math.abs(Math.cos(p)) * 0.1 : 0);
        folk.put(px, y + 0.02, pz, ry + s * 0.12, 1, 1, 1, col, -0.12 + tip);
        for (const q of [-1, 1]) legs.put(px + Math.cos(ry) * 0.1 * q, y + 0.36, pz - Math.sin(ry) * 0.1 * q, ry, 1, 1, 1, dark, run ? s * q * 0.9 : 0);
      };
      const moving = mode !== "done" && h.phase !== "ready";
      let first = true;
      for (const m of men) {
        if (Math.abs(m.z - z) > 30) continue;
        draw(m.x, m.y + (mode === "done" && !m.out ? Math.abs(Math.sin(m.p * 0.5)) * 0.6 : 0), m.z, m.p, c[0], c[1], 0, moving, m.out ? m.y * 0.6 : 0);
        if (first && !m.out) {
          const s = men.reduce((a, b) => (!b.out && Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a), m);
          hats.put(s.x, s.y + (moving ? Math.abs(Math.cos(s.p)) * 0.1 : 0), s.z);
          first = false;
        }
      }
      for (const g of gangs) if (g.n > 0 && g.z > z - 60 && g.z < z + 8) for (let i = 0; i < Math.min(110, g.n); i++) {
        const [a, b] = spot(i), push = g.fight ? 0.9 : 0;
        draw(g.x + a, 0, g.z + b + push * Math.min(1, i / 8 + 0.3), t * 12 + i, RED, "#c42f38", Math.PI, g.fight || Math.sin(i) > 0.6);
      }
      if (mode !== "done" && z > end - 20 && z < end + 60) for (let i = 0; i < Math.min(46, boss); i++) draw(((i % 12) - 5.5) * 0.52, 2.42, end - 6 - Math.floor(i / 12) * 0.35, t * 8 + i, RED, "#c42f38", Math.PI, true);
      folk.done();
      legs.done();
      hats.done();
      coin.start();
      for (const q of coins) if (!q.got && q.z < z + 6 && q.z > z - 60) coin.put(q.x, 0.6, q.z, t * 3 + q.z, 0.8);
      coin.done();
      for (const { m, g } of gateM) {
        if (g.done) g.done += dt * 3;
        m.visible = g.done < 2;
        if (g.done) m.children.forEach((p, k) => {
          if (k > 1) return;
          const q = (p as THREE.Mesh).material as THREE.MeshBasicMaterial;
          q.opacity = k === g.pick ? Math.max(0, 2 - g.done) : 0.5 * Math.max(0, 2 - g.done);
          if (k === g.pick) p.scale.setScalar(1 + (g.done - 1) * 0.35);
        });
      }
      for (const { m, q } of trapM) {
        if (q.k === "saw") {
          m.position.x = Math.sin(t * q.sp + q.p) * (HW - 0.9);
          m.rotation.z = -t * 9;
        }
        if (q.k === "mill") m.children[0].rotation.y = t * q.sp * 1.6 + q.p;
      }
      if (wallM) {
        wallM.position.y = mode === "done" && done >= 0 ? Math.max(-9, wallM.position.y - dt * 7) : 0;
        wallM.rotation.z = mode === "done" && done >= 0 ? Math.sin(t * 40) * 0.02 : 0;
      }
      v.draw(dt, () => {
        const g = v.ov.g;
        if (h.clean || h.phase === "ready") return;
        const tag = (px: number, py: number, pz: number, s: string, col: string, b = 0) => {
          const p = v.at(px, py, pz), w = 30 + s.length * 13 + b * 8;
          if (!p.ok || p.y < 40) return;
          rr(g, p.x - w / 2, p.y - 17 - b * 2, w, 34 + b * 4, 17);
          g.fillStyle = col;
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = "#ffffff";
          g.stroke();
          label(g, s, p.x, p.y + 1, 22 + b * 5, "#ffffff", "");
        };
        for (const q of gangs) if (q.n > 0 && q.z > z - 34) tag(q.x, 2, q.z, String(q.n), RED);
        if ((mode === "siege" || z < end + 34) && boss > 0) tag(0, 4.3, end - 5.4, String(boss), "#b03a8a");
        if (n > 0) tag(x, 1.9 + Math.sqrt(Math.min(n, SHOW)) * 0.05, z, String(Math.round(shown)), c[1], bump);
        pops.draw(g);
        const w = Math.min(240, h.w * 0.5), k = clamp(z / end, 0, 1);
        rr(g, h.w / 2 - w / 2, 60, w, 12, 6);
        g.fillStyle = INK;
        g.fill();
        rr(g, h.w / 2 - w / 2 + 2, 62, Math.max(8, (w - 4) * k), 8, 4);
        g.fillStyle = "#ffc42e";
        g.fill();
      });
    },
    poster() {
      z = gates[0].z + 4.4;
      x = -0.4;
      n = 34;
      gates[0].a = ["x", 3];
      gates[0].b = ["+", 20];
      const q = gateM[0];
      q.m.children.slice(0, 2).forEach((m, k) => {
        const o = (m as THREE.Mesh).material as THREE.MeshBasicMaterial;
        o.map = sign(k ? gates[0].b : gates[0].a);
        q.tex.push(o.map as THREE.CanvasTexture);
      });
      size(34);
      let k = 0;
      for (const m of men) {
        const [a, b] = spot(k++);
        Object.assign(m, { x: x + a, z: z + b });
      }
      gangs = [{ z: z - 11, n: 46, x: 0, fight: false, start: 46 }];
      traps = [];
      trapM.forEach((m) => (m.m.visible = false));
      const put = v.cam.position, own = put.set.bind(put);
      put.set = (a: number, b: number, c: number) => own(a + 2.1, b - 2.3, c - 1.7);
      this.draw(0);
      put.set = own as typeof put.set;
    },
    resize(w, hh, d) {
      v.resize(w, hh, d);
      const f = st.scene.fog as THREE.Fog;
      f.near = 45;
      f.far = 120;
    },
    destroy() {
      clean();
      drop.forEach((d) => d.dispose());
      v.destroy();
    },
  };
}
