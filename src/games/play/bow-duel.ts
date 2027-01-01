import { Bits, Canvas2, disc, label, rr, shade, type Ctx } from "../kit/two";
import { clamp, ease, rand, type Game, type Host } from "../kit/types";
import { COL, NAME, other, plates, type Who } from "../kit/duo";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 100, root: 33, mood: "minor", chords: [0, 5, 3, 4], lead: [0, -1, -1, 2, -1, 1, 0, -1, 3, -1, 2, -1, 1, -1, -1, -1], beat: "break" };

const LOOK: Record<string, [string, string]> = { ranger: ["#2f8bff", "#ffd23f"], rose: ["#ff4f7b", "#ffffff"], forest: ["#2fae5a", "#ffb01f"], shade: ["#3b3560", "#7ff0ff"] };
const FOES = ["#e8413c", "#ff8a1f", "#a04be0", "#d13f86", "#6b4a35"];
const G = 900;
// Joint order
const HEAD = 0, NECK = 1, HIP = 2, EL = 3, HL = 4, ER = 5, HR = 6, KL = 7, FL = 8, KR = 9, FR = 10;
const POSE: [number, number][] = [[2, -112], [0, -86], [0, -46], [14, -78], [36, -84], [-15, -76], [4, -84], [10, -24], [13, 0], [-12, -23], [-17, 0]];
const BONES: [number, number, number][] = [[HEAD, NECK, 26], [NECK, HIP, 40], [NECK, EL, 21], [EL, HL, 22], [NECK, ER, 21], [ER, HR, 22], [HIP, KL, 24], [KL, FL, 24], [HIP, KR, 24], [KR, FR, 24], [HEAD, HIP, 66]];
interface J {
  x: number;
  y: number;
  px: number;
  py: number;
}
interface Doll {
  j: J[];
  x: number;
  y: number;
  dir: number;
  hp: number;
  max: number;
  s: number;
  alive: boolean;
  aim: number;
  pull: number;
  c: string;
  c2: string;
  cool: number;
  hurt: number;
  err: number;
  deadT: number;
  hat: number;
  stiff: number;
}
interface Arrow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  me: boolean;
  in: { d: Doll; j: number; ox: number; oy: number; da: number } | null;
  ground: boolean;
  life: number;
}

export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const bits = new Bits();
  let me: Doll, foes: Doll[] = [], arrows: Arrow[] = [], wave = 0, kills = 0, t = 0, slow = 1, s = 1, cx = 0, cy = 0, aiming = false, ax = 0, ay = 0, next = 0, best = 0, botT = 0, botA = 0, over = false, reach = 700, streak = 0, posing = false;
  /** Two players: shots in turn, shifting wind, first to three rounds. */
  const FIRST = 3;
  let cur: Who = 0, starts = 0, round = 0, wins: [number, number] = [0, 0], flying: Arrow | null = null, pause = 0, wind = 0, shots = 0, banner = "", bannerT = 0, bannerC = "#fff";
  const say = (q: string, c = "#fff", d = 1.3) => {
    banner = q;
    bannerC = c;
    bannerT = d;
  };
  const archer = () => (cur ? foes[0] : me);
  function bout() {
    round++;
    reach = clamp((cv.w / cv.h) * 520, 400, 900);
    const d = reach * rand(0.82, 1.1);
    me = doll(0, rand(-110, 90), 1, COL[0], "#ffd23f", 100);
    foes = [doll(d, rand(-110, 90), -1, COL[1], "#ffffff", 100)];
    foes[0].hat = 1;
    foes[0].aim = Math.PI - 0.35;
    (foes[0] as Doll & { ty: number }).ty = foes[0].y;
    arrows = [];
    flying = null;
    shots = 0;
    wind = 0;
    pause = 0;
    cur = ((starts + round) % 2) as Who;
    aiming = false;
    say(`Round ${round}`, "#ffd23f", 1.5);
  }
  /** Slide a pillar, and everyone on it, up or down. */
  function lift(d: Doll, to: number, dt: number) {
    const ny = d.y + (to - d.y) * ease(4, dt);
    d.j.forEach((q) => {
      q.y += ny - d.y;
      q.py += ny - d.y;
    });
    d.y = ny;
  }
  function duoTurn(dt: number) {
    const i = h.input, d = archer(), foe = cur ? me : foes[0];
    if (pause > 0) {
      pause -= dt;
      if (pause <= 0) {
        if (!me.alive || !foes[0].alive) {
          const w: Who = me.alive ? 0 : 1;
          if (wins[w] >= FIRST) {
            over = true;
            return h.duel(w, `${wins[w]} rounds to ${wins[other(w)]}`);
          }
          return bout();
        }
        cur = other(cur);
        // The same wind for one shot each, then it turns.
        if (++shots % 2 === 0) wind = rand(-1, 1) * Math.min(260, 120 + shots * 20);
        say(`${NAME[cur]}’s shot`, "#fff", 1);
        botT = 1;
        botA = 0;
      }
      return;
    }
    if (flying) {
      if (flying.in || flying.ground || flying.life <= 0) {
        pause = me.alive && foes[0].alive ? 0.8 : 2;
        if (!me.alive || !foes[0].alive) {
          const w: Who = me.alive ? 0 : 1;
          wins[w]++;
          say(`${NAME[w]} takes the round!`, COL[w], 2);
        }
        flying = null;
      }
      return;
    }
    const loose = (p: number) => {
      fire(d, d.aim, p, !cur);
      flying = arrows[arrows.length - 1];
    };
    if (h.auto) {
      botT -= dt;
      if (!botA) botA = (solve(d, foe.j[NECK].x - wind * 0.35, foe.j[NECK].y, 0.8) ?? (cur ? Math.PI + 0.5 : -0.5)) + rand(-0.07, 0.07);
      d.aim += (botA - d.aim) * ease(8, dt);
      d.pull = clamp(1 - botT / 0.75, 0, 1);
      if (botT < 0) loose(0.8);
      return;
    }
    if (i.pressed) {
      aiming = true;
      ax = i.x;
      ay = i.y;
    }
    if (!aiming) return;
    // Player 2 faces left, so mirror the pull.
    const dx = (ax - i.x) * d.dir, dy = ay - i.y, l = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    d.pull = clamp(l / (Math.min(cv.w, cv.h) * 0.34), 0, 1);
    if (l > 8) {
      const q = Math.abs(a) > 1.6 ? (dy < 0 ? -1.45 : 0.9) : clamp(a, -1.45, 0.9);
      d.aim = d.dir > 0 ? q : Math.PI - q;
    }
    if (i.released || !i.down) {
      aiming = false;
      if (d.pull > 0.12) loose(d.pull);
      else d.pull = 0;
    }
  }

  function doll(x: number, y: number, dir: number, c: string, c2: string, hp: number, sz = 1): Doll {
    return { j: POSE.map(([a, b]) => ({ x: x + a * dir * sz, y: y + b * sz, px: x + a * dir * sz, py: y + b * sz })), x, y, dir, hp, max: hp, s: sz, alive: true, aim: 0.35, pull: 0, c, c2, cool: 1.8, hurt: 0, err: 0, deadT: 0, hat: 0, stiff: 1 };
  }
  function spawn() {
    wave++;
    reach = clamp((cv.w / cv.h) * 520, 400, 900);
    const boss = wave % 5 === 0;
    const n = !boss && wave > 6 && Math.random() < 0.4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const d = doll(reach * (n === 2 ? 0.72 + i * 0.36 : rand(0.78, 1.08)), 0, -1, boss ? "#2b2338" : FOES[wave % FOES.length], boss ? "#ff3b5c" : "#fff3d6", boss ? 320 + wave * 12 : 80 + wave * 5, boss ? 1.42 : 1);
      const y = rand(-150, 120) - i * 40;
      d.hat = boss ? 3 : wave % 3;
      d.err = Math.max(0.045, 0.2 - wave * 0.011);
      d.cool = 1.5 + i * 0.9 + (wave === 1 ? 1.6 : 0);
      d.y = y;
      // Rise into view on the pillar.
      d.j.forEach((q) => {
        q.y += y + 420;
        q.py = q.y;
      });
      d.y = y + 420;
      (d as Doll & { ty: number }).ty = y;
      foes.push(d);
    }
    if (boss) h.toast("Boss archer!", true);
  }
  const V = (p: number) => 520 + p * 760;
  function fire(d: Doll, a: number, p: number, mine: boolean) {
    const b = d.j[HL];
    arrows.push({ x: b.x + Math.cos(a) * 20, y: b.y + Math.sin(a) * 20, vx: Math.cos(a) * V(p), vy: Math.sin(a) * V(p), a, me: mine, in: null, ground: false, life: 9 });
    d.pull = 0;
    h.sound.noise(0.13, { f: 2600, to: 700, type: "bandpass", vol: 0.28 });
    h.sound.tone(210, 0.1, { type: "triangle", vol: 0.14, to: 120 });
  }
  /** Launch angle that lands on a target at full-ish power. */
  function solve(d: Doll, tx: number, ty: number, p: number) {
    const dx = Math.abs(tx - d.j[HL].x), dy = d.j[HL].y - ty, v2 = V(p) ** 2;
    const q = v2 * v2 - G * (G * dx * dx + 2 * dy * v2);
    if (q < 0) return null;
    const e = Math.atan((v2 - Math.sqrt(q)) / (G * dx));
    return d.dir > 0 ? -e : Math.PI + e;
  }
  function hurt(d: Doll, a: Arrow, j: number) {
    const mine = a.me, head = j === HEAD;
    const dmg = h.duo ? (head ? 62 : j === NECK || j === HIP ? 36 : 22) : mine ? (head ? 110 : j === NECK || j === HIP ? 48 : 30) : head ? 28 : j === NECK || j === HIP ? 17 : 10;
    d.hp -= dmg;
    d.hurt = 1;
    d.stiff = 0.12;
    const p = d.j[j];
    p.px -= a.vx * 0.016;
    p.py -= a.vy * 0.016;
    d.j[NECK].px -= a.vx * 0.006;
    a.in = { d, j, ox: (a.x - p.x) * 0.5, oy: (a.y - p.y) * 0.5, da: a.a };
    bits.burst(a.x, a.y, [d.c, "#fff", d.c], head ? 18 : 10, 300, 5);
    if (head) bits.ring(p.x, p.y, "#fff", 70);
    h.sound.thud(head ? 1.3 : 0.8);
    cv.shake = head ? 9 : 5;
    // A hit archer never stays at the same height, so no shot works twice.
    if (h.duo) (d as Doll & { ty: number }).ty = clamp(d.y + rand(50, 130) * (d.y > -10 ? -1 : 1), -150, 110);
    if (mine || h.duo) {
      bits.text(p.x, p.y - 50, head ? "HEADSHOT!" : `-${dmg}`, head ? "#ffd23f" : "#fff", head ? 34 : 25);
      if (head) h.coin(2);
    }
    if (d.hp <= 0 && d.alive) {
      d.alive = false;
      d.stiff = 0;
      slow = 0.22;
      d.j.forEach((q) => {
        q.px -= a.vx * 0.004;
        q.py += rand(1, 4);
      });
      if (h.duo) h.sound.pop(8);
      else if (mine) {
        kills++;
        streak = head ? streak + 1 : 0;
        h.coin(d.s > 1.2 ? 15 : 3);
        h.score(kills);
        if (streak > 1) h.toast(`${streak} headshots in a row!`);
        me.hp = Math.min(me.max, me.hp + (d.s > 1.2 ? 40 : 9));
        h.sound.pop(8);
        if (!foes.some((f) => f.alive)) next = 1.0;
      } else {
        over = true;
        h.over("You were outdrawn!");
      }
    }
  }
  function sim(d: Doll, dt: number) {
    d.hurt = Math.max(0, d.hurt - dt * 4);
    if (d.alive) d.stiff = Math.min(1, d.stiff + dt * 1.6);
    else d.deadT += dt;
    const f = Math.min(1.6, dt * 60);
    for (const q of d.j) {
      const vx = (q.x - q.px) * 0.985, vy = (q.y - q.py) * 0.985;
      q.px = q.x;
      q.py = q.y;
      q.x += vx * f;
      q.y += vy * f + (d.alive ? 0.02 : 1350) * dt * dt;
    }
    if (d.alive) {
      const k = ease(22 * d.stiff * d.stiff + 1.5, dt);
      const a = d.aim, c = Math.cos(a), sn = Math.sin(a);
      const breathe = Math.sin(t * 2.6 + d.x) * 1.5;
      d.j.forEach((q, i) => {
        let tx = d.x + POSE[i][0] * d.dir * d.s, ty = d.y + POSE[i][1] * d.s + (i < 7 ? breathe : 0);
        const nx = d.x, ny = d.y - 86 * d.s;
        const w = 12 + d.pull * 26;
        // Bow arm points along the aim, string hand draws back.
        if (i === EL) (tx = nx + c * 21 * d.s), (ty = ny + sn * 21 * d.s + 3);
        if (i === HL) (tx = nx + c * 43 * d.s), (ty = ny + sn * 43 * d.s);
        if (i === HR) (tx = nx + c * (43 - w) * d.s), (ty = ny + sn * (43 - w) * d.s);
        if (i === ER) (tx = nx - c * (6 + d.pull * 14) * d.s - sn * 9), (ty = ny - sn * 14 * d.s + 10 - d.pull * 8);
        q.x += (tx - q.x) * k;
        q.y += (ty - q.y) * k;
      });
    }
    for (let n = 0; n < (d.alive ? 2 : 6); n++)
      for (const [a, b, l] of BONES) {
        if (d.alive && d.stiff > 0.8) continue;
        const p = d.j[a], q = d.j[b], dx = q.x - p.x, dy = q.y - p.y, dd = Math.hypot(dx, dy) || 1;
        const e = ((dd - l * d.s) / dd) * 0.5;
        p.x += dx * e;
        p.y += dy * e;
        q.x -= dx * e;
        q.y -= dy * e;
      }
    if (!d.alive) for (const q of d.j) if (q.y > d.y - 2 && Math.abs(q.x - d.x) < 62 * d.s && q.y < d.y + 30) {
      q.y = d.y - 2;
      q.px = q.x - (q.x - q.px) * 0.6;
    }
  }
  function drawBow(g: Ctx, d: Doll) {
    const H = d.j[HL], S = d.j[HR], a = d.aim, z = d.s;
    if (!d.alive) return;
    g.save();
    g.translate(H.x, H.y);
    g.rotate(a);
    g.strokeStyle = "#5b3216";
    g.lineWidth = 7 * z;
    g.lineCap = "round";
    const b = d.pull * 7 * z;
    g.beginPath();
    g.moveTo(-9 * z - b, -39 * z + b * 0.4);
    g.quadraticCurveTo(17 * z, -20 * z, 6 * z, 0);
    g.quadraticCurveTo(17 * z, 20 * z, -9 * z - b, 39 * z - b * 0.4);
    g.stroke();
    g.strokeStyle = "#c98a4b";
    g.lineWidth = 2.5 * z;
    g.stroke();
    g.restore();
    const e = (sg: number): [number, number] => {
      const lx = -9 * z - b, ly = sg * (39 * z - b * 0.4);
      return [H.x + Math.cos(a) * lx - Math.sin(a) * ly, H.y + Math.sin(a) * lx + Math.cos(a) * ly];
    };
    g.strokeStyle = "#fff";
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(...e(-1));
    if (d.pull > 0.02) g.lineTo(S.x, S.y);
    g.lineTo(...e(1));
    g.stroke();
    if (d.pull > 0.02) drawArrow(g, S.x + Math.cos(a) * 58, S.y + Math.sin(a) * 58, a, 1, d === me);
  }
  function drawArrow(g: Ctx, x: number, y: number, a: number, al = 1, mine = true) {
    g.save();
    g.globalAlpha = al;
    g.translate(x, y);
    g.rotate(a);
    g.lineCap = "butt";
    g.strokeStyle = "#5b3216";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-56, 0);
    g.lineTo(-6, 0);
    g.stroke();
    g.fillStyle = "#dfe6ef";
    g.strokeStyle = "#2b2338";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(4, 0);
    g.lineTo(-10, -6);
    g.lineTo(-7, 0);
    g.lineTo(-10, 6);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = mine ? "#ffd23f" : "#ff3b5c";
    for (const m of [-1, 1]) {
      g.beginPath();
      g.moveTo(-43, 0);
      g.lineTo(-56, m * 7);
      g.lineTo(-62, m * 7);
      g.lineTo(-53, 0);
      g.fill();
    }
    g.restore();
  }
  function drawDoll(g: Ctx, d: Doll) {
    const j = d.j, z = d.s;
    g.lineCap = "round";
    g.lineJoin = "round";
    const line = (ix: number[], w: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = w * z;
      g.beginPath();
      ix.forEach((i) => g.lineTo(j[i].x, j[i].y));
      g.stroke();
    };
    const body = d.hurt > 0.6 ? "#ffffff" : d.c;
    const ink = "#241d33";
    for (const [ix, w] of [[[HIP, KR, FR], 11], [[NECK, ER, HR], 9], [[HIP, KL, FL], 11], [[NECK, HIP], 19]] as [number[], number][]) line(ix, w + 6, ink);
    line([HIP, KR, FR], 11, shade(d.c, -0.35));
    line([NECK, ER, HR], 9, shade(d.c, -0.22));
    line([HIP, KL, FL], 11, shade(d.c, -0.2));
    line([NECK, HIP], 19, body);
    // Belt and quiver strap
    line([NECK, HIP], 3.5, d.c2);
    drawBow(g, d);
    line([NECK, EL, HL], 15, ink);
    line([NECK, EL, HL], 9, body);
    disc(g, j[HL].x, j[HL].y, 6 * z, "#ffd9b3");
    disc(g, j[HR].x, j[HR].y, 6 * z, "#ffd9b3");
    const H = j[HEAD], up = Math.atan2(H.y - j[NECK].y, H.x - j[NECK].x) + Math.PI / 2;
    g.save();
    g.translate(H.x, H.y);
    g.rotate(up);
    g.scale(d.dir * z, z);
    disc(g, 0, 0, 20, ink);
    disc(g, 0, 0, 17, d.hurt > 0.6 ? "#fff" : "#ffd9b3");
    if (d.hat === 3) {
      g.fillStyle = "#ffc21a";
      g.strokeStyle = ink;
      g.lineWidth = 3;
      g.beginPath();
      for (const [a, b] of [[-17, -8], [-19, -30], [-9, -19], [0, -34], [9, -19], [19, -30], [17, -8]]) g.lineTo(a, b);
      g.closePath();
      g.stroke();
      g.fill();
    } else {
      g.fillStyle = d.c;
      g.beginPath();
      g.arc(0, -2, 18, Math.PI * 1.02, -0.02);
      g.fill();
      if (d === me || d.hat === 1) {
        g.beginPath();
        g.moveTo(-17, -4);
        g.quadraticCurveTo(-22, -30, -36, -21);
        g.quadraticCurveTo(-26, -8, -14, 4);
        g.fill();
      }
      g.fillStyle = d.c2;
      g.fillRect(-18, -5, 36, 4.5);
    }
    if (d.alive) {
      disc(g, 5, 4, 2.6, ink);
      disc(g, 13, 4, 2.6, ink);
      g.strokeStyle = ink;
      g.lineWidth = 2;
      if (d !== me && !h.duo) {
        g.beginPath();
        g.moveTo(1, -1);
        g.lineTo(8, 1.4);
        g.moveTo(17, -1);
        g.lineTo(11, 1.4);
        g.stroke();
      }
    } else {
      g.strokeStyle = ink;
      g.lineWidth = 2.4;
      for (const q of [4, 12]) {
        g.beginPath();
        g.moveTo(q - 3, 1);
        g.lineTo(q + 3, 7);
        g.moveTo(q + 3, 1);
        g.lineTo(q - 3, 7);
        g.stroke();
      }
    }
    g.restore();
  }
  function pillar(g: Ctx, d: Doll) {
    const w = 62 * d.s;
    const gr = g.createLinearGradient(d.x - w, 0, d.x + w, 0);
    gr.addColorStop(0, "#d9764a");
    gr.addColorStop(0.45, "#c25f3b");
    gr.addColorStop(1, "#8c3d2c");
    g.fillStyle = gr;
    rr(g, d.x - w, d.y, w * 2, 1200, 10);
    g.fill();
    g.fillStyle = "rgba(255,220,170,.22)";
    for (let i = 0; i < 9; i++) g.fillRect(d.x - w, d.y + 50 + i * 62, w * 2, 9);
    rr(g, d.x - w - 10, d.y - 1, w * 2 + 20, 22, 9);
    g.fillStyle = "#ffcf7a";
    g.fill();
    rr(g, d.x - w - 10, d.y + 13, w * 2 + 20, 9, 5);
    g.fillStyle = "#e59a4c";
    g.fill();
  }
  function bar(g: Ctx, d: Doll) {
    if (!d.alive || posing) return;
    const w = 78 * d.s, x = d.x - w / 2, y = d.y - 164 * d.s;
    rr(g, x - 3, y - 3, w + 6, 15, 8);
    g.fillStyle = "#241d33";
    g.fill();
    const f = clamp(d.hp / d.max, 0, 1);
    rr(g, x, y, Math.max(9, w * f), 9, 5);
    g.fillStyle = f > 0.5 ? "#4fe06b" : f > 0.25 ? "#ffc21a" : "#ff3b5c";
    g.fill();
  }
  return {
    reset() {
      const [a, b] = LOOK[h.skin] ?? LOOK.ranger;
      me = doll(0, 40, 1, a, b, 100);
      foes = [];
      arrows = [];
      bits.list = [];
      wind = bannerT = 0;
      wave = kills = t = streak = 0;
      slow = 1;
      next = 0.01;
      botT = 1;
      aiming = over = posing = false;
      best = h.best;
      cx = 350;
      cy = -60;
      if (h.duo) {
        starts++;
        round = next = 0;
        wins = [0, 0];
        bout();
      }
    },
    update(rdt) {
      slow += (1 - slow) * ease(1.6, rdt);
      const dt = rdt * slow;
      t += dt;
      bits.update(dt);
      bannerT = Math.max(0, bannerT - dt);
      if (h.duo && !over) {
        for (const d of [me, foes[0]]) {
          const ty = (d as Doll & { ty?: number }).ty;
          if (d.alive && ty !== undefined && !(aiming && d === archer())) lift(d, ty, dt);
        }
        duoTurn(dt);
      }
      if (next > 0 && !over && (next -= dt) <= 0) spawn();
      if (!over && !h.duo) {
        const i = h.input;
        const f = foes.find((q) => q.alive && Math.abs(q.y - (q as Doll & { ty: number }).ty) < 3);
        me.cool -= dt;
        if (h.auto) {
          if (f && (botT -= dt) < 0.75) {
            const target = Math.random() < 0.5 ? HEAD : NECK;
            if (!botA) botA = (solve(me, f.j[target].x, f.j[target].y, 0.8) ?? -0.5) + rand(-0.045, 0.045);
            me.aim += (botA - me.aim) * ease(8, dt);
            me.pull = clamp(1 - botT / 0.75, 0, 1);
            if (botT < 0) {
              fire(me, botA, 0.8, true);
              botA = 0;
              botT = 1.7;
            }
          }
        } else {
          if (i.pressed) {
            aiming = true;
            ax = i.x;
            ay = i.y;
          }
          if (aiming) {
            const dx = ax - i.x, dy = ay - i.y, l = Math.hypot(dx, dy);
            const full = Math.min(cv.w, cv.h) * 0.34;
            me.pull = clamp(l / full, 0, 1);
            if (l > 8) me.aim = clamp(Math.atan2(dy, dx), -1.45, 0.9);
            if (Math.abs(Math.atan2(dy, dx)) > 1.6 && l > 8) me.aim = clamp(dy < 0 ? -1.45 : 0.9, -1.45, 0.9);
            if (i.released || !i.down) {
              aiming = false;
              if (me.pull > 0.12) fire(me, me.aim, me.pull, true);
              else me.pull = 0;
            }
          }
        }
        for (const d of foes) {
          const ty = (d as Doll & { ty: number }).ty;
          if (d.alive && d.y !== ty) {
            const ny = Math.abs(d.y - ty) < 1 ? ty : d.y + (ty - d.y) * ease(5, dt);
            d.j.forEach((q) => {
              q.y += ny - d.y;
              q.py += ny - d.y;
            });
            d.y = ny;
          }
          if (!d.alive || h.phase === "over") continue;
          d.cool -= dt;
          const p = 0.75;
          const a = solve(d, me.j[NECK].x, me.j[NECK].y + 10, p) ?? Math.PI + 0.6;
          d.aim += (a - d.aim) * ease(3, dt);
          d.pull = d.cool < 0.9 ? clamp(1 - d.cool / 0.9, 0, 1) : 0;
          if (d.cool < 0) {
            fire(d, a + rand(-1, 1) * d.err, p, false);
            d.cool = Math.max(1.25, 2.9 - wave * 0.09) + rand(0, 0.8);
          }
        }
      }
      sim(me, dt);
      foes.forEach((d) => sim(d, dt));
      foes = foes.filter((d) => d.alive || d.deadT < 3.4);
      for (const a of arrows) {
        if (a.in || a.ground) {
          a.life -= dt * (a.ground ? 2 : 1);
          continue;
        }
        const n = 4;
        for (let q = 0; q < n && !a.in && !a.ground; q++) {
          a.vy += (G * dt) / n;
          a.vx += (wind * dt) / n;
          a.x += (a.vx * dt) / n;
          a.y += (a.vy * dt) / n;
          a.a = Math.atan2(a.vy, a.vx);
          for (const d of a.me ? foes : [me]) {
            if (!d.alive) continue;
            const hd = d.j[HEAD];
            if (Math.hypot(a.x - hd.x, a.y - hd.y) < 20 * d.s) {
              hurt(d, a, HEAD);
              break;
            }
            const seg = ([[NECK, HIP, 14], [HIP, KL, 9], [KL, FL, 9], [HIP, KR, 9], [KR, FR, 9]] as [number, number, number][]).find(([p1, p2, r]) => {
              const A = d.j[p1], B = d.j[p2], ex = B.x - A.x, ey = B.y - A.y;
              const u = clamp(((a.x - A.x) * ex + (a.y - A.y) * ey) / (ex * ex + ey * ey || 1), 0, 1);
              return Math.hypot(a.x - A.x - ex * u, a.y - A.y - ey * u) < r * d.s;
            });
            if (seg) {
              hurt(d, a, seg[0]);
              break;
            }
          }
          if (!a.in)
            for (const d of [me, ...foes])
              if (Math.abs(a.x - d.x) < 62 * d.s && a.y > d.y && a.y < d.y + 700 && !(a.me && d === me && a.x < d.x + 40) && !(!a.me && d !== me && a.x > d.x - 40)) {
                a.ground = true;
                h.sound.thud(0.3);
                bits.burst(a.x, a.y, ["#ffcf7a", "#c25f3b"], 6, 160, 4);
              }
        }
        if (a.y > 900) a.life = 0;
        if (Math.random() < 0.5 && !a.in) bits.list.push({ x: a.x - Math.cos(a.a) * 50, y: a.y - Math.sin(a.a) * 50, vx: 0, vy: 0, r: 2.4, life: 0.25, max: 0.25, c: a.me ? "#ffe9a8" : "#ffb3bf", grav: 0, rot: 0, kind: "dot" });
      }
      arrows = arrows.filter((a) => a.life > 0 && (!a.in || foes.includes(a.in.d) || a.in.d === me));
      h.stat(h.duo ? `Round ${round}` : `Wave ${Math.max(1, wave)} · ♥ ${Math.max(0, Math.ceil(me.hp))}`);
    },
    draw(dt) {
      const g = cv.g;
      cv.begin(dt);
      cv.sky([[0, "#ff8a5c"], [0.45, "#ffc27a"], [0.8, "#ffe9b8"]]);
      disc(g, cv.w * 0.6, cv.h * 0.5, cv.h * 0.25, "rgba(255,250,220,.28)");
      disc(g, cv.w * 0.6, cv.h * 0.5, cv.h * 0.17, "#fff8dc");
      const live = foes.filter((d) => d.alive);
      const far = Math.max(reach * 0.86, ...live.map((d) => d.x));
      s += (Math.min(cv.w / (far + 270), cv.h / 620) - s) * ease(3, dt || 0.016);
      cx += (far / 2 + 6 - cx) * ease(3, dt || 0.016);
      const mesa = (par: number, c: string, base: number, amp: number, w: number) => {
        const off = cx * s * par + t * 2 * par;
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(-20, cv.h + 20);
        for (let i = Math.floor(off / w) - 1; i < (off + cv.w) / w + 2; i++) {
          const q = (((i * 61) % 53) + 53) % 53, y = cv.h * base - (q / 53) * amp * cv.h, x = i * w - off;
          g.lineTo(x, y + 26);
          g.lineTo(x + w * 0.12, y);
          g.lineTo(x + w * 0.62, y);
          g.lineTo(x + w * 0.76, y + 34);
        }
        g.lineTo(cv.w + 20, cv.h + 20);
        g.fill();
      };
      mesa(0.12, "#f3a56c", 0.72, 0.2, 210);
      mesa(0.25, "#e08255", 0.84, 0.18, 260);
      mesa(0.42, "#c76246", 0.97, 0.14, 330);
      g.save();
      g.translate(cv.w / 2, cv.h * 0.56);
      g.scale(s, s);
      g.translate(-cx, -cy);
      [me, ...foes].forEach((d) => pillar(g, d));
      const who = h.duo ? archer() : me;
      if (aiming && who.pull > 0.1) {
        const vx = Math.cos(who.aim) * V(who.pull);
        let x = who.j[HL].x, y = who.j[HL].y, vy = Math.sin(who.aim) * V(who.pull);
        for (let i = 0; i < 11; i++) {
          for (let k = 0; k < 3; k++) {
            vy += G * 0.014;
            x += vx * 0.014;
            y += vy * 0.014;
          }
          g.globalAlpha = 0.95 - i * 0.075;
          disc(g, x, y, 6 - i * 0.3, "#fff");
        }
        g.globalAlpha = 1;
      }
      foes.forEach((d) => drawDoll(g, d));
      drawDoll(g, me);
      for (const a of arrows) {
        if (a.in) {
          const p = a.in.d.j[a.in.j];
          drawArrow(g, p.x + a.in.ox + Math.cos(a.in.da) * 8, p.y + a.in.oy + Math.sin(a.in.da) * 8, a.in.da, Math.min(1, a.life), a.me);
        } else drawArrow(g, a.x, a.y, a.a, Math.min(1, a.life), a.me);
      }
      bar(g, me);
      foes.forEach((d) => bar(g, d));
      bits.draw(g);
      g.restore();
      if (aiming) {
        const i = h.input;
        g.strokeStyle = "rgba(255,255,255,.55)";
        g.lineWidth = 3;
        g.setLineDash([7, 7]);
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(i.x, i.y);
        g.stroke();
        g.setLineDash([]);
        disc(g, ax, ay, 7, "rgba(255,255,255,.7)");
        disc(g, i.x, i.y, 13, "#fff");
      }
      if (h.duo && h.phase !== "ready") {
        plates(cv, over || pause > 0 ? -1 : cur, [0, 1].map((k) => `${Math.max(0, Math.ceil((k ? foes[0] : me).hp))} health`) as [string, string], wins.map(String) as [string, string]);
        if (!over && Math.abs(wind) > 8) {
          // Longer arrow, stronger wind.
          const x = cv.w / 2, y = 132, l = (Math.abs(wind) / 260) * 46 + 12, q = Math.sign(wind);
          rr(g, x - 76, y - 17, 152, 34, 17);
          g.fillStyle = "rgba(22,16,40,.7)";
          g.fill();
          label(g, "Wind", x - 62, y + 1, 15, "#ffffff", "", "left");
          g.strokeStyle = g.fillStyle = "#7ce7ff";
          g.lineWidth = 5;
          g.lineCap = "round";
          const m = x + 28;
          g.beginPath();
          g.moveTo(m - (q * l) / 2, y);
          g.lineTo(m + q * (l / 2 - 5), y);
          g.stroke();
          g.beginPath();
          g.moveTo(m + q * (l / 2 + 4), y);
          g.lineTo(m + q * (l / 2 - 8), y - 8);
          g.lineTo(m + q * (l / 2 - 8), y + 8);
          g.fill();
        }
        if (bannerT > 0 && !over) {
          g.globalAlpha = Math.min(1, bannerT * 3);
          label(g, banner, cv.w / 2, Math.max(190, cv.h * 0.36), Math.min(50, cv.w * 0.085), bannerC);
          g.globalAlpha = 1;
        }
        if (round === 1 && shots < 2 && !aiming && !flying && pause <= 0 && !h.auto) label(g, "Drag back to aim, release to shoot", cv.w / 2, cv.h * 0.9, Math.min(25, cv.w * 0.05));
      } else if (h.phase === "play" && !posing && wave <= 1 && kills === 0 && !aiming && !over) label(g, "Drag back to aim, release to shoot", cv.w / 2, cv.h * 0.86, 25);
      if (h.phase === "play" && !h.duo && best > 0 && kills > best) label(g, "NEW BEST!", cv.w / 2, 60, 18, "#ffd23f");
    },
    poster() {
      foes = [];
      arrows = [];
      bits.list = [];
      posing = true;
      const d = doll(330, -44, -1, FOES[0], "#fff3d6", 80);
      (d as Doll & { ty: number }).ty = -44;
      foes.push(d);
      d.aim = Math.PI + 0.1;
      d.pull = 1;
      me.aim = -0.22;
      me.pull = 1;
      for (let i = 0; i < 60; i++) {
        sim(me, 1 / 60);
        sim(d, 1 / 60);
      }
      arrows = [{ x: 190, y: -122, vx: 1, vy: 0, a: -0.12, me: true, in: null, ground: false, life: 9 }];
      const sq = cv.w < cv.h * 1.3;
      if (sq) {
        d.j.forEach((q) => ((q.x -= 85), (q.px -= 85)));
        d.x -= 85;
        arrows[0].x = 168;
      }
      cx = d.x / 2;
      cy = -52;
      s = cv.w / (d.x + 165);
      reach = (d.x) / 0.86;
      const S = s, C = cx;
      this.draw(1e-9);
      s = S;
      cx = C;
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
