import { Box, Chain, Circle, Polygon, RevoluteJoint, Vec2, WheelJoint, World, type Body } from "planck";
import { Bits, Canvas2, disc, label, shade, type Ctx } from "../kit/two";
import { TAU, clamp, ease, type Game, type Host } from "../kit/types";
import type { Track } from "../kit/sound";

export const music: Track = { bpm: 118, root: 36, mood: "major", chords: [0, 0, 3, 4], lead: [0, -1, 1, 2, -1, 2, 1, -1, 0, -1, 1, 3, -1, 2, 1, -1], beat: "break" };
export const LEVELS = 15;

const TRUCKS: Record<string, [string, string]> = { rusty: ["#ff5a36", "#ffd23f"], bull: ["#2f6df6", "#ffffff"], cactus: ["#2fae5a", "#ffd23f"], bubble: ["#ff6fae", "#ffffff"] };
const THEMES = [
  { sky: ["#59b8f5", "#d9f3ff"], far: "#a7d8e8", mid: "#7cc48f", top: "#6fce3f", lip: "#4aa82a", dirt: "#a9693a", dark: "#8a5029", sun: "#fff3b0" },
  { sky: ["#ff9a5a", "#ffe6ad"], far: "#f0a56b", mid: "#d97b4a", top: "#ffd27a", lip: "#e9a94a", dirt: "#c9753d", dark: "#a4572a", sun: "#fffbe0" },
  { sky: ["#7fb6f0", "#eef7ff"], far: "#c3d8f0", mid: "#9dbbe0", top: "#ffffff", lip: "#d3e4f7", dirt: "#7689ad", dark: "#5c6d90", sun: "#ffffff" },
  { sky: ["#20265c", "#7a5fb0"], far: "#4a4590", mid: "#37326f", top: "#4fc3a1", lip: "#2f9a7d", dirt: "#4b3a63", dark: "#382a4d", sun: "#fff3c2" },
];
/** f flat · h hill(width,height) · u/d slope(width,height) · g gap · b plank bridge · c crates · s seesaw · w bumps · r kicker ramp */
const MAPS = [
  "f14 h14,1.6 f6 h12,2.2 f6 w3 f14",
  "f12 u8,2 f5 d8,2 w4 f5 c2 f6 h14,3 f12",
  "f12 r4,1.1 g3.2 f9 h12,2 b8 f7 h10,1.8 f12",
  "f12 u9,3.4 f3 s f3 d7,3 w5 f5 c3 f12",
  "f12 r4,1.5 g4.5 f12 h9,2.2 h9,2.6 b10 f12",
  "f12 c3 f5 u10,4.5 b8 f3 d10,4.5 r4,1.2 g3.5 f14",
  "f12 w6 f4 s f4 h12,3.4 r5,1.8 g5.5 f12 c4 f12",
  "f12 u7,3.2 f3 u7,3.2 f5 r3,0.8 g2.6 f6 d14,6.4 f3 r5,1.5 g5 f14",
  "f12 b12 f4 b9 f4 h8,2.6 w5 f3 s f12",
  "f12 r5,2 g6 f11 r5,1.9 g6 f12 c4 f12",
  "f12 u12,6 f4 d5,2.2 u5,2.2 d5,2.2 u5,2.2 f3 b8 d12,6 f12",
  "f12 s f5 s f5 r4,1.5 g4.5 f8 w7 f12",
  "f12 h9,2.2 h9,2.5 h10,2.9 f4 c2 f12 b11 f3 r5,2 g6 f14",
  "f12 r4,1.3 g3.5 f7 r4,1.3 g3.5 f7 r4,1.4 g4 f9 u12,3.6 f5 s f5 d12,3.6 f12",
  "f12 u13,4.4 f3 b10 f5 d10,3.4 w6 r5,1.9 g6 f11 s f8 h14,3.6 r5,2 g6 f16",
];
/** Later levels run a new section straight into an earlier one. */
const route = (n: number) => [...MAPS[(n - 1) % MAPS.length].split(" "), ...(n > 1 ? MAPS[n - 2].split(" ").slice(1) : [])];
interface Prop {
  b: Body;
  w: number;
  h: number;
  k: "plank" | "crate" | "seesaw";
}

export function create(h: Host): Game {
  const cv = new Canvas2(h);
  const bits = new Bits();
  let world: World, pts: [number, number][][] = [], props: Prop[] = [], coins: { x: number; y: number; got: boolean }[] = [], pins: [number, number][] = [];
  let car: Body, wheels: Body[] = [], joints: WheelJoint[] = [], end = 0, t = 0, acc = 0, dead = false, done = false, got = 0, camX = 0, camY = 0, zoom = 1, ground = 0, airSpin = 0, lastA = 0, flips = 0, start = 0, headHit = false, idle = 0, cap = 9;

  function build(n: number) {
    world = new World({ gravity: new Vec2(0, -13.5) });
    pts = [];
    props = [];
    coins = [];
    pins = [];
    const base = world.createBody();
    let line: [number, number][] = [[-16, 9], [-14, 0]];
    let x = -14, y = 0;
    const to = (a: number, b: number) => {
      x = a;
      y = b;
      line.push([x, y]);
    };
    const coin = (cx: number, cy: number) => coins.push({ x: cx, y: cy, got: false });
    const close = () => {
      pts.push(line);
      base.createFixture({ shape: new Chain(line.map(([a, b]) => new Vec2(a, b))), friction: 0.95 });
    };
    const surf: [number, number, number, number][] = [];
    for (const tok of route(n)) {
      const [a, b] = tok.slice(1).split(",").map(Number);
      const sx = x, sy = y;
      if (tok[0] === "f") {
        to(x + a, y);
        if (a >= 6 && sx > 4) for (let i = 0; i < 3; i++) coin(sx + a / 2 - 1.2 + i * 1.2, y + 1);
      } else if (tok[0] === "h") {
        for (let i = 1; i <= 20; i++) to(sx + (a * i) / 20, sy + (b * (1 - Math.cos((i / 20) * TAU))) / 2);
        coin(sx + a / 2 - 1, sy + b + 1.3), coin(sx + a / 2, sy + b + 1.6), coin(sx + a / 2 + 1, sy + b + 1.3);
      } else if (tok[0] === "u" || tok[0] === "d") {
        const s = tok[0] === "u" ? 1 : -1;
        for (let i = 1; i <= 14; i++) to(sx + (a * i) / 14, sy + (s * b * (1 - Math.cos((i / 14) * Math.PI))) / 2);
      } else if (tok[0] === "w") {
        for (let j = 0; j < a; j++) for (let i = 1; i <= 8; i++) to(sx + j * 2.2 + (2.2 * i) / 8, sy + 0.24 * (1 - Math.cos((i / 8) * TAU)));
      } else if (tok[0] === "r") {
        for (let i = 1; i <= 10; i++) to(sx + (a * i) / 10, sy + b * (i / 10) ** 1.8);
      } else if (tok[0] === "g") {
        const rampTop = y;
        line.push([x, y - 26]);
        close();
        for (let i = 0; i < 4; i++) {
          const f = (i + 0.7) / 4.2;
          coin(x + a * f, rampTop + 1.6 + Math.sin(f * Math.PI) * 1.5);
        }
        x += a;
        y = surfBase(line) - 0.45;
        line = [[x, y - 26], [x, y]];
      } else if (tok[0] === "b") {
        line.push([x, y - 26]);
        close();
        const pn = Math.round(a / 1.05), pw = a / pn;
        let prev: Body = base;
        for (let i = 0; i < pn; i++) {
          const p = world.createBody({ type: "dynamic", position: new Vec2(x + pw * (i + 0.5), y - 0.14), angularDamping: 0.6 });
          p.createFixture({ shape: new Box(pw / 2 + 0.04, 0.13), density: 1.6, friction: 0.9 });
          world.createJoint(new RevoluteJoint({}, prev, p, new Vec2(x + pw * i, y - 0.14)));
          props.push({ b: p, w: pw + 0.08, h: 0.26, k: "plank" });
          prev = p;
        }
        world.createJoint(new RevoluteJoint({}, prev, base, new Vec2(x + a, y - 0.14)));
        for (let i = 0; i < 3; i++) coin(x + a / 2 - 1.2 + i * 1.2, y + 0.7);
        x += a;
        line = [[x, y - 26], [x, y]];
      } else if (tok[0] === "c") {
        to(x + 5, y);
        for (let i = 0; i < a; i++) {
          const c = world.createBody({ type: "dynamic", position: new Vec2(sx + 2.2 + (i % 2) * 0.95 + (i > 1 ? 0.2 : 0), sy + 0.45 + Math.floor(i / 2) * 0.92) });
          c.createFixture({ shape: new Box(0.45, 0.45), density: 0.16, friction: 0.5 });
          props.push({ b: c, w: 0.9, h: 0.9, k: "crate" });
        }
      } else if (tok[0] === "s") {
        to(x + 8, y);
        const s = world.createBody({ type: "dynamic", position: new Vec2(sx + 4, sy + 0.75), angle: 0.17 });
        s.createFixture({ shape: new Box(3.5, 0.12), density: 1.1, friction: 0.95 });
        world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -0.36, upperAngle: 0.05 }, base, s, new Vec2(sx + 4, sy + 0.75)));
        props.push({ b: s, w: 7, h: 0.24, k: "seesaw" });
        pins.push([sx + 4, sy]);
        coin(sx + 4, sy + 2.2);
      }
      surf.push([sx, sy, x, y]);
    }
    end = x - 8;
    line.push([x + 40, y]);
    close();
    function surfBase(l: [number, number][]) {
      // Land at the height the ramp started from.
      let i = l.length - 2;
      while (i > 1 && l[i - 1][1] < l[i][1]) i--;
      return Math.min(l[i][1], l[l.length - 2][1]);
    }
    // Truck
    car = world.createBody({ type: "dynamic", position: new Vec2(-2, 1.25), angularDamping: 0.5 });
    car.createFixture({ shape: new Polygon([new Vec2(-1.45, -0.28), new Vec2(1.5, -0.28), new Vec2(1.55, 0.15), new Vec2(-1.5, 0.22)]), density: 1.5, friction: 0.3, filterGroupIndex: -1 });
    car.createFixture({ shape: new Polygon([new Vec2(-0.5, 0.2), new Vec2(0.75, 0.2), new Vec2(0.4, 0.85), new Vec2(-0.45, 0.85)]), density: 0.25, friction: 0.3, filterGroupIndex: -1, userData: "head" });
    wheels = [-1.02, 1.05].map((q) => {
      const w = world.createBody({ type: "dynamic", position: new Vec2(-2 + q, 0.72) });
      w.createFixture({ shape: new Circle(0.6), density: 0.85, friction: 1.6, restitution: 0.05, filterGroupIndex: -1 });
      return w;
    });
    joints = wheels.map((w) => world.createJoint(new WheelJoint({ enableMotor: true, motorSpeed: 0, maxMotorTorque: 1, frequencyHz: 3.6, dampingRatio: 0.62 }, car, w, w.getPosition(), new Vec2(0, 1)))!);
    ground = 0;
    headHit = false;
    const touch = (d: number) => (c: { getFixtureA(): { getBody(): Body; getUserData(): unknown }; getFixtureB(): { getBody(): Body; getUserData(): unknown } }) => {
      const A = c.getFixtureA(), B = c.getFixtureB();
      if (wheels.includes(A.getBody()) || wheels.includes(B.getBody())) ground += d;
      if (d > 0 && ((A.getUserData() === "head" && B.getBody() === base) || (B.getUserData() === "head" && A.getBody() === base))) headHit = true;
    };
    world.on("begin-contact", touch(1));
    world.on("end-contact", touch(-1));
  }
  function die(why: string) {
    if (dead || done) return;
    dead = true;
    cv.shake = 12;
    const p = car.getPosition();
    bits.burst(p.x, p.y, ["#ffb01f", "#ff5a36", "#4a5160", "#fff"], 34, 9, 0.16, { grav: -14, kind: "chip" });
    h.sound.boom();
    h.sound.engine(0, 0);
    h.over(why);
  }
  const heightAt = (x: number) => {
    for (const l of pts) for (let i = 1; i < l.length; i++) if (x >= l[i - 1][0] && x < l[i][0]) return l[i - 1][1] + ((x - l[i - 1][0]) / (l[i][0] - l[i - 1][0])) * (l[i][1] - l[i - 1][1]);
    return null;
  };
  function drawTruck(g: Ctx) {
    const [c, c2] = TRUCKS[h.skin] ?? TRUCKS.rusty;
    const p = car.getPosition();
    // Axle arms first, body, then wheels on top.
    g.lineCap = "round";
    for (const w of wheels) {
      const q = w.getPosition(), a = car.getWorldPoint(new Vec2(0, -0.1));
      g.strokeStyle = "#2a2d38";
      g.lineWidth = 0.17;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(q.x, q.y);
      g.stroke();
      g.strokeStyle = c2;
      g.lineWidth = 0.09;
      g.setLineDash([0.07, 0.07]);
      const m = car.getWorldPoint(car.getLocalPoint(q).mul(1).add(new Vec2(0, 0.75)));
      g.beginPath();
      g.moveTo(m.x, m.y);
      g.lineTo(q.x, q.y);
      g.stroke();
      g.setLineDash([]);
    }
    g.save();
    g.translate(p.x, p.y);
    g.rotate(car.getAngle());
    const poly = (v: number[][], f: string) => {
      g.beginPath();
      v.forEach(([a, b]) => g.lineTo(a, b));
      g.closePath();
      g.fillStyle = f;
      g.lineJoin = "round";
      g.lineWidth = 0.13;
      g.strokeStyle = "#1e1b2a";
      g.stroke();
      g.fill();
    };
    // driver
    disc(g, -0.02, 0.62, 0.3, "#1e1b2a");
    disc(g, -0.02, 0.62, 0.25, c2);
    g.fillStyle = "#26364a";
    g.beginPath();
    g.roundRect(0.0, 0.52, 0.25, 0.17, 0.06);
    g.fill();
    poly([[-0.62, 0.2], [0.85, 0.2], [0.42, 0.95], [-0.56, 0.95]], "rgba(150,220,255,.42)");
    poly([[-0.72, 0.9], [0.5, 0.9], [0.42, 1.06], [-0.66, 1.06]], c);
    poly([[-1.62, -0.24], [1.62, -0.3], [1.74, 0.02], [1.56, 0.3], [0.86, 0.36], [-0.6, 0.32], [-0.66, 0.5], [-1.66, 0.5]], c);
    g.fillStyle = shade(c, 0.28);
    g.fillRect(-1.5, 0.3, 0.76, 0.09);
    g.fillRect(0.5, 0.2, 0.9, 0.07);
    g.fillStyle = shade(c, -0.25);
    g.fillRect(-1.55, -0.22, 3.15, 0.13);
    g.fillStyle = c2;
    g.beginPath();
    for (const [a, b] of [[-0.6, 0.12], [0.5, 0.12], [0.16, -0.02], [0.72, -0.02], [-0.3, -0.12], [-0.02, 0.02]]) g.lineTo(a, b);
    g.fill();
    disc(g, 1.55, 0.08, 0.12, "#fff6c2");
    g.fillStyle = "#ff2e3e";
    g.fillRect(-1.68, 0.12, 0.12, 0.2);
    g.fillStyle = "#9aa3b2";
    g.fillRect(-0.88, 0.5, 0.12, 0.62);
    g.restore();
    for (const w of wheels) {
      const q = w.getPosition();
      g.save();
      g.translate(q.x, q.y);
      g.rotate(w.getAngle());
      g.fillStyle = "#15141d";
      for (let i = 0; i < 16; i++) {
        g.save();
        g.rotate((i / 16) * TAU);
        g.fillRect(0.5, -0.07, 0.16, 0.14);
        g.restore();
      }
      disc(g, 0, 0, 0.6, "#23222e");
      disc(g, 0, 0, 0.46, "#363543");
      disc(g, 0, 0, 0.33, c2);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        disc(g, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.065, "#23222e");
      }
      disc(g, 0, 0, 0.09, c);
      g.restore();
    }
  }
  return {
    reset() {
      build(h.level);
      // The demo driver tries a different pace each run.
      cap = cap === 14 ? 9 : cap === 9 ? 11.5 : 14;
      t = acc = got = airSpin = flips = idle = 0;
      dead = done = false;
      start = -2;
      lastA = 0;
      camX = -2;
      camY = 1;
      zoom = 1;
      bits.list = [];
    },
    update(dt) {
      t += dt;
      bits.update(dt);
      const p = car.getPosition(), v = car.getLinearVelocity(), a = car.getAngle();
      const i = h.input;
      let gas = 0;
      const air = ground <= 0;
      if (dead || done) gas = 0;
      else if (h.auto) {
        const ahead = heightAt(p.x + 2), here = heightAt(p.x);
        const slope = ahead !== null && here !== null ? Math.atan2(ahead - here, 2) : 0;
        const w = car.getAngularVelocity();
        const e = a + w * 0.25 - slope * 0.7;
        gas = air ? (e > 0.12 ? -1 : e < -0.12 ? 1 : 0) : e > 0.55 || v.x > cap ? 0 : 1;
      } else gas = (i.held("ArrowRight", "KeyD", "ArrowUp", "KeyW") || i.side > 0 ? 1 : 0) - (i.held("ArrowLeft", "KeyA", "ArrowDown", "KeyS") || i.side < 0 ? 1 : 0);
      joints.forEach((j, k) => {
        j.setMotorSpeed(gas > 0 ? -27 : gas < 0 ? 15 : 0);
        j.setMaxMotorTorque(gas ? (k ? 17 : 24) : 0.8);
      });
      if (air && gas) car.applyTorque(gas * 13, true);
      if (gas > 0 && !air && Math.random() < 0.5) {
        const q = wheels[0].getPosition();
        const th = THEMES[Math.floor((h.level - 1) / 4) % 4];
        bits.burst(q.x - 0.3, q.y - 0.5, [th.dirt, th.top], 1, 4, 0.12, { grav: -12, up: -2.5, life: 0.5 });
      }
      acc += dt;
      while (acc > 0) {
        world.step(1 / 120, 8, 4);
        acc -= 1 / 120;
      }
      if (dead || done) {
        return;
      }
      if (air) {
        airSpin += a - lastA;
        if (Math.abs(airSpin) > 5.4) {
          flips++;
          h.coin(5);
          h.toast(airSpin > 0 ? "Backflip! +5" : "Frontflip! +5", true);
          h.sound.winner();
          airSpin = 0;
        }
      } else airSpin *= Math.exp(-6 * dt);
      lastA = a;
      for (const c of coins)
        if (!c.got && (Math.hypot(c.x - p.x, c.y - p.y) < 1.45 || wheels.some((w) => Math.hypot(c.x - w.getPosition().x, c.y - w.getPosition().y) < 0.95))) {
          c.got = true;
          got++;
          h.coin();
          h.sound.coin(got % 8);
          bits.burst(c.x, c.y, ["#ffd23f", "#fff6c2"], 7, 4, 0.09, { grav: -8, life: 0.4 });
        }
      idle = Math.abs(v.x) < 0.25 && Math.cos(a) < 0.5 ? idle + dt : 0;
      if (headHit || idle > 1.6) die("Wrecked!");
      else if (p.y < -13 || (heightAt(p.x) === null && p.y < -6)) die("Into the pit!");
      const pc = clamp((p.x - start) / (end - start), 0, 1);
      h.score(got * 10 + flips * 50 + Math.floor(pc * 100));
      h.stat(`Level ${h.level} · ${Math.floor(pc * 100)}%`);
      if (!h.auto) h.sound.engine(clamp(Math.abs(wheels[0].getAngularVelocity()) / 30, 0, 1), 0.05);
      if (p.x > end) {
        done = true;
        h.sound.engine(0, 0);
        for (let k = 0; k < 4; k++) bits.burst(end + 1, p.y + 1 + k, ["#ffd23f", "#ff4f7b", "#2fa8ff", "#2fcf74"], 16, 9, 0.16, { kind: "chip", grav: -9, life: 1.4 });
        const f = got / coins.length;
        h.win(f > 0.85 ? 3 : f > 0.5 ? 2 : 1);
      }
    },
    draw(dt) {
      const th = THEMES[Math.floor((h.level - 1) / 4) % 4];
      const g = cv.g;
      cv.begin(dt);
      const p = car.getPosition(), v = car.getLinearVelocity();
      const k = dt || 0.016;
      camX += (p.x + clamp(v.x * 0.32, -1, 3.4) - camX) * ease(5, k);
      camY += (p.y + 0.6 - camY) * ease(4, k);
      zoom += (clamp(1.06 - Math.abs(v.x) * 0.018, 0.74, 1.06) - zoom) * ease(1.5, k);
      const s = Math.min(cv.h / 9.6, cv.w / 8.4) * zoom;
      cv.sky([[0, th.sky[0]], [0.85, th.sky[1]]]);
      const sunX = cv.w * 0.78, sunY = cv.h * 0.24;
      g.globalAlpha = 0.3;
      disc(g, sunX, sunY, 74, th.sun);
      g.globalAlpha = 1;
      disc(g, sunX, sunY, 48, th.sun);
      for (let i = 0; i < 7; i++) {
        const cx = (((i * 330 - camX * s * 0.09 + t * 5) % 2310) + 2310) % 2310 - 160, cy = 46 + ((i * 71) % 150), z = 0.7 + (i % 3) * 0.3;
        g.globalAlpha = 0.85;
        for (const [a, b, r] of [[-34, 6, 20], [-8, -8, 28], [24, -2, 24], [46, 8, 15]]) disc(g, cx + a * z, cy + b * z, r * z, "#ffffff");
        g.globalAlpha = 1;
      }
      const ridge = (par: number, base: number, amp: number, col: string, seed: number, trees: boolean) => {
        const off = camX * s * par;
        const f = (q: number) => cv.h * base + camY * s * par * 0.5 - Math.sin(q * 0.0046 + seed) * amp - Math.sin(q * 0.011 + seed * 3) * amp * 0.45;
        if (trees) {
          g.fillStyle = shade(col, -0.13);
          for (let i = Math.floor(off / 74) - 1; i < (off + cv.w) / 74 + 1; i++) {
            const q = i * 74 + ((i * 37) % 31), z = 26 + (((i * 53) % 23) + 23) % 23, yy = f(q);
            g.beginPath();
            g.moveTo(q - off - z * 0.5, yy + 6);
            g.lineTo(q - off, yy - z * 1.7);
            g.lineTo(q - off + z * 0.5, yy + 6);
            g.fill();
          }
        }
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(-20, cv.h + 20);
        for (let q = -20; q <= cv.w + 20; q += 14) g.lineTo(q, f(q + off));
        g.lineTo(cv.w + 20, cv.h + 20);
        g.fill();
      };
      ridge(0.12, 0.6, 58, th.far, 1, false);
      ridge(0.28, 0.76, 42, th.mid, 4, true);
      g.save();
      g.translate(cv.w * (cv.w < 600 ? 0.42 : 0.4), cv.h * 0.6);
      g.scale(s, -s);
      g.translate(-camX, -camY);
      const x0 = camX - cv.w / s, x1 = camX + cv.w / s;
      for (const [px, py] of pins) {
        g.fillStyle = "#5b6070";
        g.beginPath();
        g.moveTo(px - 0.7, py);
        g.lineTo(px, py + 0.75);
        g.lineTo(px + 0.7, py);
        g.fill();
      }
      for (const l of pts) {
        if (l[l.length - 1][0] < x0 || l[0][0] > x1) continue;
        const path = () => {
          g.beginPath();
          l.forEach(([a, b]) => g.lineTo(a, b));
        };
        path();
        g.lineTo(l[l.length - 1][0], camY - 30);
        g.lineTo(l[0][0], camY - 30);
        g.closePath();
        const gr = g.createLinearGradient(0, camY, 0, camY - 9);
        gr.addColorStop(0, th.dirt);
        gr.addColorStop(1, th.dark);
        g.fillStyle = gr;
        g.fill();
        g.save();
        g.clip();
        for (let q = Math.floor(Math.max(l[0][0], x0)); q < Math.min(l[l.length - 1][0], x1); q++) {
          const n = Math.abs(Math.sin(q * 91.7)) * 7;
          g.fillStyle = q % 2 ? th.dark : shade(th.dirt, 0.12);
          g.beginPath();
          g.ellipse(q + (n % 1), (heightAt(q) ?? 0) - 1.1 - n * 0.7, 0.16 + (n % 0.24), 0.11 + (n % 0.13), n, 0, TAU);
          g.fill();
        }
        g.restore();
        g.lineJoin = "round";
        path();
        g.save();
        g.clip("nonzero");
        g.restore();
        for (const [c, w, dy] of [[th.lip, 0.5, -0.24], [th.top, 0.34, -0.13]] as [string, number, number][]) {
          g.save();
          g.translate(0, dy);
          path();
          g.strokeStyle = c;
          g.lineWidth = w;
          g.stroke();
          g.restore();
        }
      }
      // Tufts, signs and the finish.
      for (let q = Math.floor(x0); q < x1; q++) {
        const yy = heightAt(q);
        if (yy === null || q > end - 2) continue;
        const n = Math.abs((q * 7919) % 13);
        if (n < 4) {
          g.strokeStyle = th.top;
          g.lineWidth = 0.07;
          g.lineCap = "round";
          g.beginPath();
          for (const o of [-0.13, 0, 0.13]) {
            g.moveTo(q + o * 0.5, yy);
            g.lineTo(q + o * 1.6, yy + 0.27);
          }
          g.stroke();
        } else if (n === 7) {
          disc(g, q, yy + 0.26, 0.1, ["#ff6fae", "#ffffff", "#ffd23f"][Math.abs(q) % 3]);
          disc(g, q, yy + 0.26, 0.045, "#ffb01f");
        }
      }
      const fy = heightAt(end) ?? 0;
      g.fillStyle = "#e9edf5";
      g.fillRect(end - 0.08, fy, 0.16, 4.2);
      for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) {
        g.fillStyle = (a + b) % 2 ? "#1e1b2a" : "#ffffff";
        g.fillRect(end + 0.08 + a * 0.33, fy + 2.8 + b * 0.33 + Math.sin(t * 5 + a * 0.7) * 0.07 * (a / 2), 0.34, 0.34);
      }
      for (const o of props) {
        const q = o.b.getPosition();
        g.save();
        g.translate(q.x, q.y);
        g.rotate(o.b.getAngle());
        g.fillStyle = "#5c3518";
        g.beginPath();
        g.roundRect(-o.w / 2, -o.h / 2, o.w, o.h, 0.06);
        g.fill();
        g.fillStyle = o.k === "seesaw" ? "#ff5a36" : "#cf8a48";
        g.beginPath();
        g.roundRect(-o.w / 2 + 0.05, -o.h / 2 + 0.05, o.w - 0.1, o.h - 0.1, 0.05);
        g.fill();
        if (o.k === "crate") {
          g.strokeStyle = "#8a5426";
          g.lineWidth = 0.1;
          g.strokeRect(-0.33, -0.33, 0.66, 0.66);
          g.beginPath();
          g.moveTo(-0.3, -0.3);
          g.lineTo(0.3, 0.3);
          g.stroke();
        } else if (o.k === "seesaw") {
          g.fillStyle = "#fff";
          for (let a = -3; a < 3.4; a += 1) g.fillRect(a - 0.2, -0.07, 0.4, 0.14);
        }
        g.restore();
      }
      for (const c of coins) {
        if (c.got || c.x < x0 || c.x > x1) continue;
        const w = Math.abs(Math.cos(t * 3 + c.x));
        g.save();
        g.translate(c.x, c.y + Math.sin(t * 3 + c.x) * 0.07);
        g.scale(0.25 + w * 0.75, 1);
        disc(g, 0, 0, 0.34, "#c97a00");
        disc(g, 0, 0.02, 0.29, "#ffc21a");
        disc(g, 0, 0.02, 0.19, "#ffe37a");
        g.restore();
      }
      drawTruck(g);
      bits.draw(g);
      g.restore();
      if (h.phase === "play" && h.level === 1 && t < 5 && !h.auto) label(g, h.input.touch ? "Hold RIGHT side to drive" : "Hold → to drive, ← to brake and tilt", cv.w / 2, cv.h * 0.26, 24);
    },
    poster() {
      let k = 0;
      while (k++ < 900 && !(car.getPosition().x > coins[4].x + 1.6)) this.update(1 / 60);
      const p = car.getPosition();
      const ang = 0.42, base = new Vec2(p.x + 1, p.y + 1.7);
      car.setTransform(base, ang);
      wheels.forEach((w, i) => w.setTransform(new Vec2(base.x + Math.cos(ang) * (i ? 1.05 : -1.02) + Math.sin(ang) * 0.75, base.y + Math.sin(ang) * (i ? 1.05 : -1.02) - Math.cos(ang) * 0.75), i));
      coins.slice(0, 6).forEach((c, i) => {
        c.got = false;
        c.x = base.x - 0.6 + i * 1.05;
        c.y = base.y + 1.7 + Math.sin(i * 0.55) * 0.5;
      });
      bits.list = [];
      bits.burst(base.x - 1.6, base.y - 1.5, ["#a9693a", "#6fce3f", "#ffffff"], 40, 6, 0.2, { grav: 0 });
      bits.update(0.2);
      const s = Math.min(cv.h / 9.6, cv.w / 8.4);
      zoom = Math.min(cv.w, cv.h) / 5.9 / s;
      camX = base.x - (cv.w * 0.09) / (s * zoom);
      camY = base.y - (cv.h * 0.03) / (s * zoom);
      const e = zoom;
      this.draw(1e-6);
      zoom = e;
    },
    resize: (w, hh, d) => cv.resize(w, hh, d),
    destroy: () => cv.destroy(),
  };
}
