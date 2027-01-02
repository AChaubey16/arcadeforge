import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { PLACES, Scenery, vignette } from "../kit/scenery";
import { TAU, clamp, ease, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 124, root: 38, mood: "minor", chords: [0, 0, 5, 6], lead: [0, -1, 0, 3, -1, 2, 0, -1, 4, -1, 3, -1, 2, -1, 0, -1] };

const KNIFE: Record<string, { grip: string; band: string; blade: [string, string] }> = { steel: { grip: "#c0392f", band: "#ffc42e", blade: ["#ffffff", "#9fb0c6"] }, jade: { grip: "#1f6b4a", band: "#ffe08a", blade: ["#d8fff0", "#4fc79a"] }, ember: { grip: "#2b2038", band: "#ff8a2e", blade: ["#ffe9a8", "#ff6a2e"] }, violet: { grip: "#3a2470", band: "#ff8fd0", blade: ["#f3e4ff", "#a56bff"] } };
const BOSS = [{ n: "The Big Melon", a: "#3aa655", b: "#ff5b6e" }, { n: "The Cheese Wheel", a: "#f0a81c", b: "#ffd75e" }, { n: "The Donut", a: "#c9824a", b: "#ff7fb6" }, { n: "The Full Moon", a: "#b9c0d8", b: "#e9edfa" }];
interface Stuck { a: number; kind: 0 | 1 }
interface Loose { x: number; y: number; vx: number; vy: number; r: number; vr: number; kind: "knife" | "apple" | "shard"; i: number }

export function create(h: Host): Game {
  const cv = new Canvas2(h), bits = new Bits(), land = new Scenery(PLACES.dusk, 61);
  let t = 0, stage = 1, left = 7, total = 7, ang = 0, sp = 0, plan: { v: number; d: number }[] = [], pi = 0, pt = 0, stuck: Stuck[] = [], apples: { a: number; on: boolean }[] = [], fly = -1, score = 0, loose: Loose[] = [], R = 90, cx = 0, cy = 0, kL = 90, kick = 0, dead = false, next = 0, combo = 0, flash = 0, intro = 0, auto = 0;
  const boss = () => stage % 5 === 0;
  const layout = () => {
    R = Math.min(cv.w * 0.25, cv.h * 0.19, 135);
    kL = R * 0.98;
    cx = cv.w / 2;
    cy = Math.max(64 + R * 1.25, cv.h * 0.34);
  };
  function setup() {
    const hard = clamp((stage - 1) / 20, 0, 1);
    total = left = boss() ? 9 + Math.min(3, Math.floor(stage / 10)) : 6 + (stage % 3) + Math.floor(hard * 3);
    stuck = [];
    const n = stage === 1 ? 0 : Math.min(5, 1 + Math.floor(Math.random() * (1.5 + hard * 3)));
    for (let i = 0; i < n; i++) stuck.push({ a: (i / n) * TAU + rand(-0.25, 0.25), kind: 1 });
    apples = [];
    for (let i = 0; i < (boss() ? 3 : 1 + Math.floor(Math.random() * 2)); i++) {
      const a = rand(0, TAU);
      if (stuck.every((s) => Math.abs(gap(s.a, a)) > 0.34) && apples.every((s) => Math.abs(gap(s.a, a)) > 0.4)) apples.push({ a, on: true });
    }
    const base = 1.9 + hard * 1.5 + Math.random() * 0.5, d = Math.random() < 0.5 ? 1 : -1;
    plan = stage < 3 ? [{ v: base * d, d: 9 }] : stage % 4 === 1 ? [{ v: base * 1.5 * d, d: 1.5 }, { v: 0.3 * d, d: 0.6 }] : stage % 4 === 2 ? [{ v: base * d, d: 2 }, { v: -base * d, d: 1.6 }] : boss() ? [{ v: base * 1.5 * d, d: 1.3 }, { v: -base * 0.8 * d, d: 1 }, { v: base * 2 * d, d: 0.8 }, { v: 0.2, d: 0.4 }] : [{ v: base * 1.1 * d, d: 2.2 }, { v: base * 1.9 * d, d: 0.9 }];
    pi = pt = 0;
    sp = 0;
    fly = -1;
    intro = 1;
    next = 0;
    if (boss()) {
      h.toast(BOSS[(stage / 5 - 1) % BOSS.length].n, true);
      h.sound.boom();
    }
  }
  const gap = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function knife(g: Ctx, L: number, dark = false) {
    const k = KNIFE[h.skin] ?? KNIFE.steel, w = L * 0.13;
    // Tip at 0,0 and the handle pointing down.
    const gr = g.createLinearGradient(-w, 0, w, 0);
    gr.addColorStop(0, dark ? "#8b93a5" : k.blade[0]);
    gr.addColorStop(0.5, dark ? "#6c7386" : k.blade[0]);
    gr.addColorStop(0.5, dark ? "#565c6e" : k.blade[1]);
    gr.addColorStop(1, dark ? "#565c6e" : k.blade[1]);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(w, L * 0.14, w, L * 0.3);
    g.lineTo(w, L * 0.56);
    g.lineTo(-w, L * 0.56);
    g.lineTo(-w, L * 0.3);
    g.quadraticCurveTo(-w, L * 0.14, 0, 0);
    g.fill();
    g.fillStyle = dark ? "#3d4252" : k.band;
    rr(g, -w * 1.45, L * 0.55, w * 2.9, L * 0.06, 3);
    g.fill();
    g.fillStyle = dark ? "#2c303e" : k.grip;
    rr(g, -w * 0.82, L * 0.6, w * 1.64, L * 0.36, w * 0.6);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.28)";
    for (const y of [0.67, 0.76, 0.85]) g.fillRect(-w * 0.82, L * y, w * 1.64, L * 0.02);
    disc(g, 0, L * 0.97, w * 0.72, dark ? "#3d4252" : k.band);
  }
  function apple(g: Ctx, x: number, y: number, r: number) {
    disc(g, x - r * 0.28, y, r * 0.78, "#e8303f");
    disc(g, x + r * 0.28, y, r * 0.78, "#d9263a");
    disc(g, x - r * 0.4, y - r * 0.28, r * 0.2, "rgba(255,255,255,.65)");
    g.strokeStyle = "#6d4528";
    g.lineWidth = r * 0.18;
    g.beginPath();
    g.moveTo(x, y - r * 0.55);
    g.lineTo(x + r * 0.14, y - r * 1.1);
    g.stroke();
    g.fillStyle = "#58b83f";
    g.beginPath();
    g.ellipse(x + r * 0.46, y - r * 0.95, r * 0.36, r * 0.17, -0.5, 0, TAU);
    g.fill();
  }
  function wheel(g: Ctx) {
    const b = boss() ? BOSS[(stage / 5 - 1) % BOSS.length] : null, i = b ? (stage / 5 - 1) % BOSS.length : -1;
    disc(g, 0, 0, R, b ? shade(b.a, -0.3) : "#5c3820");
    disc(g, 0, 0, R * 0.95, b ? b.a : "#8a5a34");
    if (!b || i === 3) {
      disc(g, 0, 0, R * 0.86, b ? b.b : "#e8c48e");
      if (!b) {
        g.strokeStyle = "#c99a5f";
        for (const k of [0.74, 0.6, 0.45, 0.3, 0.15]) {
          g.lineWidth = R * 0.03;
          g.beginPath();
          for (let q = 0; q <= 40; q++) g.lineTo(Math.cos((q / 40) * TAU) * R * k * (1 + Math.sin(q * 0.9 + k * 20) * 0.025), Math.sin((q / 40) * TAU) * R * k * (1 + Math.cos(q * 0.7 + k * 9) * 0.03));
          g.stroke();
        }
        g.strokeStyle = "#b58348";
        g.lineWidth = R * 0.02;
        for (const a of [0.4, 2.1, 3.9, 5.2]) {
          g.beginPath();
          g.moveTo(Math.cos(a) * R * 0.3, Math.sin(a) * R * 0.3);
          g.lineTo(Math.cos(a + 0.06) * R * 0.86, Math.sin(a + 0.06) * R * 0.86);
          g.stroke();
        }
        g.fillStyle = "#6f4526";
        for (let q = 0; q < 26; q++) {
          const a = (q / 26) * TAU;
          g.beginPath();
          g.arc(Math.cos(a) * R * 0.955, Math.sin(a) * R * 0.955, R * (0.02 + (q % 3) * 0.008), 0, TAU);
          g.fill();
        }
      } else for (const [x, y, r] of [[-0.3, -0.25, 0.2], [0.35, 0.1, 0.26], [-0.15, 0.45, 0.14], [0.2, -0.5, 0.11], [-0.55, 0.2, 0.1]]) {
        disc(g, x * R, y * R, r * R, "#c3c9dc");
        disc(g, x * R + R * 0.02, y * R + R * 0.02, r * R * 0.8, "#d3d9ea");
      }
    } else if (i === 0) {
      disc(g, 0, 0, R * 0.85, "#eaffd8");
      disc(g, 0, 0, R * 0.79, b.b);
      for (let q = 0; q < 18; q++) {
        g.fillStyle = "#3a1420";
        g.beginPath();
        g.ellipse(Math.cos(q * 2.4) * R * (0.25 + (q / 18) * 0.44), Math.sin(q * 2.4) * R * (0.25 + (q / 18) * 0.44), R * 0.03, R * 0.055, q * 2.4 + 1.57, 0, TAU);
        g.fill();
      }
    } else if (i === 1) {
      disc(g, 0, 0, R * 0.87, b.b);
      for (const [x, y, r] of [[-0.35, -0.2, 0.17], [0.3, -0.35, 0.12], [0.25, 0.32, 0.2], [-0.25, 0.4, 0.11], [0.58, 0, 0.09], [0, 0.02, 0.08]]) {
        disc(g, x * R, y * R, r * R, "#e3a326");
        disc(g, x * R + R * 0.015, y * R + R * 0.03, r * R * 0.84, "#f1b93a");
      }
    } else {
      g.fillStyle = b.b;
      g.beginPath();
      for (let q = 0; q <= 60; q++) g.lineTo(Math.cos((q / 60) * TAU) * R * (0.84 + Math.sin((q / 60) * TAU * 9) * 0.04), Math.sin((q / 60) * TAU) * R * (0.84 + Math.sin((q / 60) * TAU * 9) * 0.04));
      g.fill();
      for (let q = 0; q < 30; q++) {
        g.save();
        g.rotate(q * 2.4);
        g.translate(R * (0.42 + (q % 5) * 0.08), 0);
        g.rotate(q);
        g.fillStyle = ["#ffffff", "#ffd23f", "#4fd1ff", "#7ee0a0"][q % 4];
        rr(g, -R * 0.05, -R * 0.014, R * 0.1, R * 0.028, 3);
        g.fill();
        g.restore();
      }
      disc(g, 0, 0, R * 0.3, shade(b.a, -0.3));
      disc(g, 0, 0, R * 0.25, "#3a2450");
    }
  }
  function toss() {
    if (fly >= 0 || left <= 0 || next > 0 || dead) return;
    fly = 0;
    left--;
    h.sound.whoosh();
  }
  const danger = (when: number) => {
    // Where the wheel will be when a knife thrown now arrives.
    const a = Math.PI / 2 - (ang + sp * when);
    return stuck.some((s) => Math.abs(gap(s.a, a)) < 0.25);
  };
  return {
    reset() {
      stage = 1;
      score = t = combo = flash = kick = auto = 0;
      dead = false;
      loose = [];
      bits.list = [];
      ang = 0;
      layout();
      setup();
      h.score(0);
    },
    revive() {
      dead = false;
      fly = -1;
      left = Math.max(1, left);
      // Pull out a few blades to make room.
      stuck = stuck.filter((_, i) => i % 2);
      total = left + stuck.filter((s) => !s.kind).length;
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      kick = Math.max(0, kick - dt * 6);
      flash = Math.max(0, flash - dt * 4);
      intro = Math.max(0, intro - dt * 2.6);
      for (const l of loose) {
        l.vy += 1500 * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
        l.r += l.vr * dt;
      }
      loose = loose.filter((l) => l.y < cv.h + 200);
      if (next > 0) {
        if ((next -= dt) <= 0) {
          stage++;
          setup();
        }
        return;
      }
      if (dead) return;
      pt += dt;
      if (pt > plan[pi].d) {
        pt = 0;
        pi = (pi + 1) % plan.length;
      }
      sp += (plan[pi].v - sp) * ease(stage < 3 ? 6 : 3.6, dt);
      ang += sp * dt;
      const T = 0.085;
      if (h.auto) {
        auto += dt;
        if (auto > 0.36 && intro <= 0 && fly < 0 && !danger(T)) {
          auto = 0;
          toss();
        }
      } else if (h.input.pressed || h.input.hit("Space", "ArrowUp", "Enter")) toss();
      if (fly >= 0) {
        fly += dt / T;
        if (fly >= 1) {
          fly = -1;
          const a = Math.PI / 2 - ang, tip = cy + R * 0.8;
          if (stuck.some((s) => Math.abs(gap(s.a, a)) < 0.19)) {
            dead = true;
            cv.shake = 16;
            flash = 1;
            loose.push({ x: cx, y: tip + kL * 0.5, vx: rand(-260, 260), vy: -420, r: 0, vr: rand(-14, 14), kind: "knife", i: 0 });
            bits.burst(cx, cy + R + kL * 0.5, ["#ffffff", "#ffe08a"], 22, 420, 4);
            h.sound.tone(1900, 0.25, { type: "square", vol: 0.09, to: 700 });
            h.sound.lose();
            h.over("Clang!");
            return;
          }
          stuck.push({ a, kind: 0 });
          kick = 1;
          score++;
          combo++;
          h.score(score);
          h.stat(`Stage ${stage}`);
          h.sound.thud(0.9);
          h.sound.tone(150, 0.08, { type: "triangle", vol: 0.3, to: 90 });
          bits.burst(cx, cy + R, boss() ? [BOSS[(stage / 5 - 1) % 4].b, "#ffffff"] : ["#e8c48e", "#8a5a34"], 9, 260, 4, { up: -60 });
          for (const p of apples) if (p.on && Math.abs(gap(p.a, a)) < 0.24) {
            p.on = false;
            h.coin(2);
            score += 2;
            h.score(score);
            bits.text(cx, cy + R + 20, "+2", "#ffd23f", 28);
            bits.burst(cx, cy + R + 8, ["#e8303f", "#fff3d6"], 14, 300, 5);
            for (const i of [0, 1]) loose.push({ x: cx, y: cy + R + 8, vx: i ? 180 : -180, vy: -260, r: 0, vr: i ? 9 : -9, kind: "apple", i });
          }
          if (left === 0) {
            // The wheel bursts and every blade goes flying.
            next = 1.05;
            cv.shake = boss() ? 20 : 11;
            flash = 0.7;
            h.sound.boom();
            h.sound.winner();
            for (let i = 0; i < 7; i++) loose.push({ x: cx, y: cy, vx: Math.cos((i / 7) * TAU) * rand(240, 460), vy: Math.sin((i / 7) * TAU) * 300 - 380, r: rand(0, 6), vr: rand(-9, 9), kind: "shard", i });
            for (const s of stuck) {
              const q = s.a + ang;
              loose.push({ x: cx + Math.cos(q) * R, y: cy + Math.sin(q) * R, vx: Math.cos(q) * 420, vy: Math.sin(q) * 420 - 260, r: q - Math.PI / 2, vr: rand(-12, 12), kind: "knife", i: s.kind });
            }
            if (boss()) {
              score += 10;
              h.coin(5);
              h.score(score);
              h.toast("Boss down! +10", true);
            }
          }
        }
      }
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      land.set(boss() ? PLACES.space : PLACES.dusk, 61);
      land.draw(cv, t * 7, t);
      vignette(cv, 0.45);
      const gl = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.7);
      gl.addColorStop(0, boss() ? "rgba(255,110,180,.5)" : "rgba(255,214,130,.45)");
      gl.addColorStop(1, "rgba(255,200,120,0)");
      g.fillStyle = gl;
      g.fillRect(0, 0, cv.w, cv.h);
      const k = (next > 0 ? 0 : 1) * (1 - Math.pow(intro, 3));
      if (k > 0) {
        g.save();
        g.translate(cx, cy - kick * R * 0.07);
        g.fillStyle = "rgba(20,8,40,.3)";
        g.beginPath();
        g.arc(R * 0.05, R * 0.1, R * 1.02, 0, TAU);
        g.fill();
        g.scale(k, k);
        g.rotate(ang);
        for (const s of stuck) {
          g.save();
          g.rotate(s.a - Math.PI / 2);
          g.translate(0, R * 0.78);
          knife(g, kL, s.kind === 1);
          g.restore();
        }
        for (const p of apples) if (p.on) {
          g.save();
          g.rotate(p.a + Math.PI / 2);
          apple(g, 0, -R * 1.13, R * 0.17);
          g.restore();
        }
        wheel(g);
        g.restore();
        if (kick > 0) {
          g.save();
          g.globalAlpha = kick * 0.4;
          disc(g, cx, cy, R * 0.95, "#ffffff");
          g.restore();
        }
      }
      for (const l of loose) {
        g.save();
        g.translate(l.x, l.y);
        g.rotate(l.r);
        if (l.kind === "knife") {
          g.translate(0, -kL / 2);
          knife(g, kL, l.i === 1);
        } else if (l.kind === "apple") {
          g.fillStyle = "#e8303f";
          g.beginPath();
          g.arc(0, 0, R * 0.17, 0, Math.PI);
          g.fill();
          g.fillStyle = "#fff3d6";
          g.fillRect(-R * 0.15, -3, R * 0.3, 5);
        } else {
          const c = boss() ? BOSS[(stage / 5 - 1) % 4] : null;
          g.fillStyle = c ? c.a : "#8a5a34";
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, R * 0.95, -0.45, 0.45);
          g.fill();
          g.fillStyle = c ? c.b : "#e8c48e";
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, R * 0.82, -0.43, 0.43);
          g.fill();
        }
        g.restore();
      }
      const ready = Math.min(cv.h - kL - 26, cy + R * 0.8 + kL * 2.1);
      if (fly >= 0) {
        const y = ready + (cy + R * 0.78 - ready) * fly;
        g.globalAlpha = 0.3;
        g.fillStyle = "#ffffff";
        g.fillRect(cx - 3, y + kL, 6, 60);
        g.globalAlpha = 1;
        g.save();
        g.translate(cx, y);
        knife(g, kL);
        g.restore();
      } else if (left > 0 && !dead && next <= 0) {
        g.save();
        g.translate(cx, ready + Math.sin(t * 4) * 3);
        knife(g, kL);
        g.restore();
      }
      bits.draw(g);
      if (flash > 0) {
        g.fillStyle = `rgba(255,255,255,${flash * 0.5})`;
        g.fillRect(-30, -30, cv.w + 60, cv.h + 60);
      }
      if (h.clean) return;
      // Blades still to throw
      for (let i = 0; i < total; i++) {
        g.save();
        g.translate(24, cv.h - 30 - i * 21);
        g.rotate(Math.PI / 2 - 0.25);
        g.globalAlpha = i < left ? 1 : 0.28;
        g.translate(0, -18);
        knife(g, 36, i >= left);
        g.restore();
      }
      g.globalAlpha = 1;
      if (h.phase === "play") for (let i = 0; i < 5; i++) {
        const on = (stage - 1) % 5 >= i, x = cv.w - 24, y = cv.h - 24 - i * 24;
        disc(g, x, y, i === 4 ? 9 : 6, "rgba(20,12,44,.5)");
        disc(g, x, y, i === 4 ? 7 : 4.5, on ? (i === 4 ? "#ff4f6e" : "#ffd23f") : "rgba(255,255,255,.35)");
      }
      if (intro > 0 && h.phase === "play") {
        g.globalAlpha = Math.min(1, intro * 2);
        label(g, boss() ? "BOSS" : `Stage ${stage}`, cx, cy, R * 0.5, "#ffffff");
        g.globalAlpha = 1;
      }
    },
    poster() {
      stage = 2;
      stuck = [0.3, 1.1, 1.7, 2.7, 3.6, 5.2].map((a) => ({ a, kind: 0 as const }));
      apples = [{ a: 4.4, on: true }, { a: 5.9, on: true }];
      R = Math.min(cv.w, cv.h) * 0.27;
      kL = R;
      cx = cv.w / 2;
      cy = cv.h * 0.44;
      ang = 0.2;
      intro = next = 0;
      fly = 0.35;
      bits.list = [];
      loose = [];
      const c = h.clean;
      h.clean = true;
      this.draw(0);
      h.clean = c;
    },
    resize(w, hh, d) {
      cv.resize(w, hh, d);
      layout();
    },
    destroy: () => cv.destroy(),
  };
}
