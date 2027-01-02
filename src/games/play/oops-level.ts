import { Bits, Canvas2, disc, label, rr, shade } from "../kit/two";
import { TAU, clamp, ease, rand, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";
import { GH, GW, LEVELS as MAPS, PH, PW, clone, init, step, where, type State } from "./oops-sim";
import { HOLD, RUNS } from "./oops-runs";

export const music: Track = { bpm: 108, root: 33, mood: "minor", chords: [0, 0, 5, 4], lead: [0, -1, 2, -1, 3, 2, -1, 0, -1, 1, -1, 2, -1, -1, 0, -1], beat: "soft" };
export const LEVELS = MAPS.length;

const LOOKS = [
  { bg: "#ffb443", wall: "#7a3216", lip: "#a3471f", bad: "#e8213f", door: "#fff3d6" },
  { bg: "#7fd6c2", wall: "#17504f", lip: "#22706c", bad: "#ff5a36", door: "#fff8e0" },
  { bg: "#f58fa0", wall: "#5c1f4a", lip: "#7f2f66", bad: "#1d1330", door: "#fff0d0" },
  { bg: "#9cc4ff", wall: "#24336f", lip: "#35489a", bad: "#ff3b5c", door: "#fff8e0" },
];
const HEROES: Record<string, [string, string]> = { imp: ["#e8213f", "#ffd23f"], ghost: ["#ffffff", "#9cc4ff"], slime: ["#5ed13c", "#d4ff3a"], void: ["#23203a", "#ff5ac8"] };
const DEATHS = ["Oops!", "Didn't see that?", "So close!", "Trust issues yet?", "Classic.", "That was mean.", "Again!"];

export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const bits = new Bits();
  let L = MAPS[0], s: State = init(L), prev: State = s, acc = 0, t = 0, face = 1, sq = 0, legs = 0, tries = 1, last = 0, ended = false, frame = 0, trans = 0, endT = 0, camX = 0, doorIn = 0, wasGround = true, ang = 0;
  return {
    reset() {
      if (last !== h.level) tries = 1;
      last = h.level;
      L = MAPS[(h.level - 1) % MAPS.length];
      s = init(L);
      prev = clone(s);
      acc = t = sq = legs = frame = endT = doorIn = ang = 0;
      face = 1;
      trans = 1;
      ended = false;
      wasGround = true;
      bits.list = [];
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      trans = Math.max(0, trans - dt * 2.6);
      sq *= Math.exp(-9 * dt);
      if (ended) {
        endT += dt;
        return;
      }
      if (h.phase === "play" && !h.auto && h.input.hit("KeyR")) {
        this.reset();
        return;
      }
      acc += dt;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        prev = clone(s);
        let dir = 0, jump = false;
        if (h.auto) {
          const c = RUNS[(h.level - 1) % MAPS.length][Math.floor(frame / HOLD)];
          if (c !== undefined) [dir, jump] = ([[1, false], [1, true], [0, false], [-1, false], [-1, true], [0, true]] as [number, boolean][])[+c];
        } else {
          const i = h.input;
          dir = i.axis;
          jump = i.held("Space", "ArrowUp", "KeyW");
          if (i.touch) for (const p of i.fingers.values()) {
            if (p.x < h.w * 0.22) dir = -1;
            else if (p.x < h.w * 0.46) dir = 1;
            else jump = true;
          }
        }
        frame++;
        step(L, s, dir, jump);
        if (s.vy < -13 && prev.vy >= -1) {
          sq = -0.3;
          if (!h.auto) h.sound.jump();
        }
        if (s.ground && !wasGround) {
          sq = 0.32;
          bits.burst(s.x + PW / 2, s.y + PH, ["rgba(255,255,255,.7)"], 5, 2, 0.09, { grav: -1, life: 0.35 });
          if (!h.auto) h.sound.land();
        }
        wasGround = s.ground;
        // Announce traps as they wake up.
        s.c.forEach((c, k) => {
          if (c >= 0 && prev.c[k] < 0 && !h.auto) {
            if (L.ents[k].k === "spike") h.sound.tone(900, 0.12, { type: "sawtooth", vol: 0.06, to: 300 });
            else if (L.ents[k].k === "door") h.sound.tone(500, 0.3, { type: "square", vol: 0.05, to: 1400 });
            else h.sound.noise(0.3, { f: 300, vol: 0.3 });
          }
          if (L.ents[k].k === "solid" && s.i[k] > prev.i[k] && L.ents[k].r[1] < 0) {
            cv.shake = 9;
            if (!h.auto) h.sound.thud(1.3);
          }
        });
        if (s.flipped !== prev.flipped) {
          h.toast(s.flipped ? "Controls flipped!" : "Back to normal", true);
          h.sound.whoosh();
        }
        if (Math.abs(s.vx) > 0.5) face = Math.sign(s.vx);
        legs += Math.abs(s.vx) * 0.045;
        if (s.dead || s.won) break;
      }
      h.stat(`Level ${h.level} · Try ${tries}`);
      if (s.dead) {
        ended = true;
        tries++;
        cv.shake = 13;
        const [a, b] = HEROES[h.skin] ?? HEROES.imp;
        bits.burst(s.x + PW / 2, Math.min(s.y + PH / 2, GH - 0.5), [a, a, b, "#fff"], 26, 11, 0.17, { grav: 26, up: 4, life: 1, kind: "chip" });
        h.sound.boom();
        h.over(DEATHS[Math.floor(rand(0, DEATHS.length))]);
      } else if (s.won) {
        ended = true;
        h.coin(tries === 1 ? 10 : 5);
        h.score(h.level);
        h.win(tries === 1 ? 3 : tries <= 5 ? 2 : 1, L.name);
      }
    },
    draw(dt) {
      const g = cv.g;
      const k = LOOKS[Math.floor((h.level - 1) / 3) % LOOKS.length];
      cv.begin(dt);
      g.fillStyle = k.wall;
      g.fillRect(-40, -40, cv.w + 80, cv.h + 80);
      // On a tall phone the whole room would be tiny, so follow the hero instead.
      const u = Math.min(cv.w / Math.min(GW, 15.5), cv.h / GH);
      const wide = u * GW > cv.w + 1;
      const want = wide ? clamp(cv.w * 0.42 - (s.x + PW / 2) * u, cv.w - u * GW, 0) : (cv.w - u * GW) / 2;
      camX = wide && trans < 0.9 ? camX + (want - camX) * ease(7, dt || 0.016) : want;
      const ox = camX, oy = (cv.h - u * GH) / 2;
      g.save();
      g.translate(ox, oy);
      g.scale(u, u);
      g.beginPath();
      g.rect(0, -oy / u, GW, GH + (oy * 2) / u);
      g.save();
      g.clip();
      g.fillStyle = k.bg;
      g.fillRect(-1, -oy / u - 1, GW + 2, GH + (oy * 2) / u + 2);
      const top = -oy / u - 1, air = g.createRadialGradient(GW * 0.5, 4, 1, GW * 0.5, 6, GW * 0.7);
      air.addColorStop(0, shade(k.bg, 0.42));
      air.addColorStop(0.55, k.bg);
      air.addColorStop(1, shade(k.bg, -0.2));
      g.fillStyle = air;
      g.fillRect(-1, top, GW + 2, GH + (oy * 2) / u + 2);
      // Far-off caves: two rows of hanging and standing rock, with light shafts between them.
      g.fillStyle = "rgba(255,255,255,.1)";
      for (let i = 0; i < 5; i++) {
        const q = i * 6.1 + 1 + Math.sin(t * 0.2 + i) * 0.4;
        g.beginPath();
        g.moveTo(q + 2, top);
        g.lineTo(q + 3.4, top);
        g.lineTo(q + 0.8, GH);
        g.lineTo(q - 2.2, GH);
        g.fill();
      }
      for (const [al, st, hh, o] of [[0.14, 3.1, 4.6, 0], [0.22, 2.3, 2.8, 5]]) {
        g.globalAlpha = al;
        g.fillStyle = k.wall;
        g.beginPath();
        for (let i = -1; i < GW / st + 1; i++) {
          const z = hh * (0.55 + (((i * 7 + o) % 5) + 5) % 5 / 9), q = i * st;
          g.moveTo(q - st * 0.7, 11.6);
          g.quadraticCurveTo(q - 0.2, 11.4, q + st * 0.3, 11.4 - z);
          g.quadraticCurveTo(q + st * 0.7, 11.4, q + st * 1.3, 11.6);
          g.moveTo(q, top);
          g.quadraticCurveTo(q + st * 0.4, top + z * 0.3, q + st * 0.5, top + z * 0.9);
          g.quadraticCurveTo(q + st * 0.6, top + z * 0.3, q + st, top);
        }
        g.fill();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 14; i++) disc(g, (i * 2.13 + t * 0.12 * (1 + (i % 3))) % GW, 2 + ((i * 37) % 80) / 10 + Math.sin(t * 0.7 + i) * 0.3, 0.05 + (i % 3) * 0.02, "rgba(255,255,255,.5)");
      const f = acc * 60;
      const at = L.ents.map((_, n) => {
        const a = where(L, prev, n), b = where(L, s, n);
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[2], b[3]] as const;
      });
      const [col, eye] = HEROES[h.skin] ?? HEROES.imp;
      L.ents.forEach((e, n) => {
        const [x, y, w, hh] = at[n];
        if (e.k !== "door" && e.k !== "fake") return;
        g.fillStyle = "rgba(0,0,0,.16)";
        rr(g, x - 0.1, y - 0.12, w + 0.2, hh + 0.12, 0.5);
        g.fill();
        rr(g, x, y, w, hh, 0.44);
        g.fillStyle = k.door;
        g.fill();
        const near = e.k === "fake" && Math.hypot(x - s.x, y - s.y) < 2.6;
        rr(g, x + 0.16, y + 0.18, w - 0.32, hh - 0.18, 0.34);
        g.fillStyle = near || (e.k === "fake" && s.by === n) ? k.bad : "#ffc94d";
        g.fill();
        if (near || s.by === n) {
          disc(g, x + 0.42, y + 0.75, 0.11, "#fff");
          disc(g, x + 0.78, y + 0.75, 0.11, "#fff");
          g.fillStyle = "#fff";
          for (let i = 0; i < 4; i++) {
            g.beginPath();
            g.moveTo(x + 0.24 + i * 0.18, y + 1.1);
            g.lineTo(x + 0.33 + i * 0.18, y + 1.36);
            g.lineTo(x + 0.42 + i * 0.18, y + 1.1);
            g.fill();
          }
        } else disc(g, x + w - 0.38, y + hh * 0.58, 0.08, "#8a4a12");
      });
      L.ents.forEach((e, n) => {
        const [x, y, w, hh] = at[n];
        if (e.k !== "spike") return;
        g.fillStyle = k.bad;
        g.beginPath();
        if (e.dir === "right") {
          g.rect(x - 4, y - 6, w + 3.4, hh + 12);
          for (let i = -4; i < 24; i++) {
            g.moveTo(x + w - 0.62, y + i * 0.8);
            g.lineTo(x + w + 0.12, y + i * 0.8 + 0.4);
            g.lineTo(x + w - 0.62, y + i * 0.8 + 0.8);
          }
        } else if (e.dir === "down") {
          g.moveTo(x, y);
          g.lineTo(x + w / 2, y + hh);
          g.lineTo(x + w, y);
        } else {
          const c = Math.max(2, Math.round(w / 0.42));
          for (let i = 0; i < c; i++) {
            g.moveTo(x + (w * i) / c, y + hh);
            g.lineTo(x + (w * (i + 0.5)) / c, y);
            g.lineTo(x + (w * (i + 1)) / c, y + hh);
          }
        }
        g.fill();
      });
      L.ents.forEach((e, n) => {
        const [x, y, w, hh] = at[n];
        if (e.k === "flip" && s.i[n] === 0) {
          g.save();
          g.globalAlpha = 0.55;
          g.strokeStyle = "#fff";
          g.lineWidth = 0.09;
          g.setLineDash([0.3, 0.22]);
          g.lineDashOffset = -t * 1.4;
          g.beginPath();
          g.moveTo(x + w / 2, 0);
          g.lineTo(x + w / 2, 11);
          g.stroke();
          g.restore();
        }
        if (e.k !== "solid") return;
        const deep = hh + (y + hh >= GH - 0.01 ? 4 : 0), rock = g.createLinearGradient(0, y, 0, y + Math.max(2, Math.min(deep, 5)));
        rock.addColorStop(0, k.lip);
        rock.addColorStop(0.3, k.wall);
        rock.addColorStop(1, shade(k.wall, -0.25));
        g.fillStyle = rock;
        g.fillRect(x - 0.01, y, w + 0.02, deep);
        // Same brick pattern on every block, real or not, so it never gives a trap away.
        g.fillStyle = "rgba(255,255,255,.05)";
        for (let b = 0; b * 0.7 < deep - 0.7; b++) for (let a = b % 2 ? -0.7 : 0; a < w; a += 1.4) {
          const l = Math.max(a + 0.06, 0), r = Math.min(a + 1.34, w);
          if (r > l) g.fillRect(x + l, y + 0.42 + b * 0.7, r - l, 0.58);
        }
        g.fillStyle = k.lip;
        g.fillRect(x - 0.01, y, w + 0.02, Math.min(0.24, hh * 0.4));
        g.fillStyle = "rgba(255,255,255,.28)";
        g.fillRect(x - 0.01, y, w + 0.02, Math.min(0.07, hh * 0.15));
        if (e.r[1] < 0) {
          g.fillStyle = k.lip;
          for (let i = 0; i < 5; i++) g.fillRect(x + 0.3, y + 1 + i * 1.5, w - 0.6, 0.35);
          g.fillStyle = k.bad;
          g.fillRect(x, y + hh - 0.26, w, 0.26);
        }
      });
      if (!s.dead) {
        const x = prev.x + (s.x - prev.x) * f, y = prev.y + (s.y - prev.y) * f;
        if (s.won) doorIn = Math.min(1, endT * 3);
        g.save();
        g.translate(x + PW / 2, y + PH);
        ang += (clamp(s.vx * 0.022, -0.2, 0.2) - ang) * ease(14, dt || 0.016);
        g.rotate(ang);
        const z = 1 - doorIn;
        g.scale((1 + sq * 0.7) * z, (1 - sq) * z);
        g.globalAlpha = z;
        const run = Math.abs(s.vx) > 0.6 && s.ground;
        g.strokeStyle = "#1b1426";
        g.lineCap = "round";
        g.lineWidth = 0.17;
        for (const o of [0, Math.PI]) {
          const q = run ? Math.sin(legs * 7 + o) * 0.22 : o ? 0.13 : -0.13;
          g.beginPath();
          g.moveTo(o ? 0.13 : -0.13, -0.28);
          g.lineTo((s.ground ? q : q * 1.2) + (o ? 0.04 : -0.04), s.ground ? -0.05 - (run ? Math.max(0, Math.cos(legs * 7 + o)) * 0.12 : 0) : -0.02);
          g.stroke();
        }
        g.fillStyle = col;
        rr(g, -0.36, -0.98, 0.72, 0.76, 0.3);
        g.fill();
        for (const m of [-1, 1]) {
          g.beginPath();
          g.moveTo(m * 0.34, -0.78);
          g.quadraticCurveTo(m * 0.44, -1.02, m * 0.3, -1.2);
          g.quadraticCurveTo(m * 0.2, -1.0, m * 0.1, -0.94);
          g.fill();
        }
        const lx = face * 0.09;
        const bl = (t + 0.4) % 3 < 0.1 ? 0.15 : 1;
        for (const m of [-0.13, 0.13]) {
          g.save();
          g.translate(m + lx, -0.66);
          g.scale(1, bl);
          disc(g, 0, 0, 0.115, eye === "#ff5ac8" ? eye : "#fff");
          disc(g, face * 0.035, s.vy < -2 ? -0.03 : s.vy > 4 ? 0.04 : 0, 0.055, "#1b1426");
          g.restore();
        }
        g.strokeStyle = "#1b1426";
        g.lineWidth = 0.055;
        g.beginPath();
        if (s.ground) g.arc(lx, -0.5, 0.1, 0.2, Math.PI - 0.2);
        else g.ellipse(lx, -0.43, 0.06, 0.07, 0, 0, TAU);
        g.stroke();
        g.restore();
      }
      bits.draw(g);
      if (oy > 1) {
        g.fillStyle = k.wall;
        g.fillRect(-1, GH, GW + 2, oy / u + 2);
      }
      g.restore();
      g.restore();
      if (h.phase === "play" && !s.dead) label(g, `${h.level}. ${L.name}`, cv.w / 2, oy + u * 13, Math.max(15, u * 0.62), "#ffffff", "");
      if (h.input.touch && h.phase === "play" && !ended) {
        const y = cv.h - 58;
        for (const [x, d] of [[h.w * 0.11, "◀"], [h.w * 0.34, "▶"], [h.w * 0.86, "▲"]] as [number, string][]) {
          g.globalAlpha = 0.3;
          disc(g, x, y, 38, "#fff");
          g.globalAlpha = 0.9;
          label(g, d, x, y, 28, "#1b1426", "");
        }
        g.globalAlpha = 1;
      }
      if (trans > 0 && h.phase !== "ready") {
        // Iris in from the player.
        const r = (1 - trans) ** 1.5 * Math.hypot(cv.w, cv.h);
        g.fillStyle = "#1b1426";
        g.beginPath();
        g.rect(-40, -40, cv.w + 80, cv.h + 80);
        g.arc(ox + (s.x + PW / 2) * u, oy + (s.y + PH / 2) * u, r, 0, TAU, true);
        g.fill();
      }
    },
    poster() {
      this.reset();
      trans = 0;
      const g = cv.g, S = Math.min(cv.w, cv.h), k = LOOKS[0];
      cv.begin(0);
      cv.sky([[0, "#ffc454"], [1, "#ff9d33"]]);
      const cx = cv.w / 2, fy = cv.h * 0.8, u = S / 5.4;
      g.fillStyle = k.bad;
      for (const [x, z] of [[-2.6, 0.9], [-2.0, 1.15], [1.0, 1.1], [1.55, 1.35], [2.1, 1.05]]) {
        g.beginPath();
        g.moveTo(cx + (x - 0.3) * u, fy);
        g.lineTo(cx + x * u, fy - z * u);
        g.lineTo(cx + (x + 0.3) * u, fy);
        g.fill();
      }
      g.fillStyle = k.wall;
      g.fillRect(0, 0, cv.w, cv.h * 0.12);
      for (let i = -4; i < 5; i++) {
        g.beginPath();
        g.moveTo(cx + (i - 0.36) * u, cv.h * 0.115);
        g.lineTo(cx + i * u, cv.h * 0.115 + u * (0.55 + (Math.abs(i) % 2) * 0.25));
        g.lineTo(cx + (i + 0.36) * u, cv.h * 0.115);
        g.fill();
      }
      g.fillRect(0, fy, cv.w, cv.h);
      g.fillStyle = k.lip;
      g.fillRect(0, fy, cv.w, u * 0.17);
      g.save();
      g.translate(cx - u * 0.45, cv.h * 0.72);
      g.scale(u * 2.35, u * 2.35);
      g.rotate(-0.1);
      g.fillStyle = "#1b1426";
      g.strokeStyle = "#1b1426";
      g.lineCap = "round";
      g.lineWidth = 0.17;
      for (const [a, b, c, d] of [[-0.13, -0.3, -0.36, -0.12], [0.13, -0.3, 0.34, -0.18]]) {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, d);
        g.stroke();
      }
      const [col] = HEROES.imp;
      g.fillStyle = col;
      rr(g, -0.36, -0.98, 0.72, 0.76, 0.3);
      g.fill();
      for (const m of [-1, 1]) {
        g.beginPath();
        g.moveTo(m * 0.34, -0.78);
        g.quadraticCurveTo(m * 0.46, -1.02, m * 0.3, -1.22);
        g.quadraticCurveTo(m * 0.2, -1.0, m * 0.08, -0.94);
        g.fill();
        g.strokeStyle = col;
        g.lineWidth = 0.11;
        g.beginPath();
        g.moveTo(m * 0.33, -0.55);
        g.lineTo(m * 0.52, -0.82);
        g.stroke();
      }
      for (const m of [-0.13, 0.15]) {
        disc(g, m, -0.68, 0.14, "#fff");
        disc(g, m + 0.04, -0.64, 0.055, "#1b1426");
      }
      g.fillStyle = "#1b1426";
      g.beginPath();
      g.ellipse(0.02, -0.42, 0.1, 0.12, 0, 0, TAU);
      g.fill();
      g.fillStyle = "#ff8f9f";
      g.beginPath();
      g.ellipse(0.02, -0.36, 0.06, 0.05, 0, 0, TAU);
      g.fill();
      g.restore();
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
