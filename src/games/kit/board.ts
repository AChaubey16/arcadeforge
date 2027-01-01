import { Stage, THREE, bake, ball, mat, mesh, paint, plain, soft, tex } from "./three";
import { Buttons, INK, Overlay } from "./hud";
import { disc, label, rr, shade } from "./two";
import { COL } from "./duo";
import { TAU, clamp, ease, lerp, rand, type Host } from "./types";
import { read, write } from "@/lib/store";

/** Shared table for the board games: dice, pawns, seats, and a camera that always fits the board. */
export type Seat = "person" | "computer" | "empty";
/** Clockwise from the bottom left, so the two-player colours sit opposite each other. */
export const SEAT = [COL[0], "#16ab5c", COL[1], "#ffb81c"];
const BOT = ["Ruby", "Pip", "Momo", "Zuzu"];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Yield a number to wait, or a function to run every frame until it returns true. */
export type Beat = number | ((dt: number) => boolean);
export type Script = Generator<Beat, void, void>;
export class Flow {
  private now: Beat = 0;
  private live = true;
  constructor(private s: Script) {}
  tick(dt: number) {
    for (let guard = 0; this.live && guard < 30; guard++) {
      if (typeof this.now === "number") {
        if ((this.now -= dt) > 0) return;
      } else if (!this.now(dt)) return;
      const n = this.s.next();
      if (n.done) this.live = false;
      else this.now = n.value;
      // Only the first beat in a frame gets the frame's time.
      dt = 0;
    }
  }
}

/* ---------- pawns ---------- */
const PAWN = [[0, 0], [0.37, 0], [0.4, 0.05], [0.39, 0.13], [0.33, 0.19], [0.27, 0.25], [0.2, 0.4], [0.165, 0.56], [0.17, 0.62], [0.25, 0.66], [0.25, 0.71], [0.17, 0.74], [0, 0.76]];
function pawnGeo(c: string) {
  const g = new THREE.LatheGeometry(PAWN.map(([x, y]) => new THREE.Vector2(x, y)), 26);
  const p = g.toNonIndexed(), n = p.attributes.position.count, col = new Float32Array(n * 3), k = new THREE.Color(c);
  for (let i = 0; i < n; i++) k.toArray(col, i * 3);
  p.setAttribute("color", new THREE.BufferAttribute(col, 3));
  p.deleteAttribute("uv");
  const face = [-1, 1].flatMap((s) => [ball(0.062, "#ffffff", [s * 0.11, 0.98, 0.25], [1.15, 1.45, 0.6], 10), ball(0.042, "#17131f", [s * 0.103, 0.975, 0.285], [1, 1.3, 0.6], 8)]);
  const smile = [paint(new THREE.TorusGeometry(0.075, 0.016, 6, 14, Math.PI * 0.8), "#17131f", [0, 0.905, 0.283], [0.12, 0, Math.PI * 1.1])];
  // Faces look up at the players, who sit above the board.
  const up = new THREE.Matrix4().makeTranslation(0, 0.95, 0).multiply(new THREE.Matrix4().makeRotationX(-0.72)).multiply(new THREE.Matrix4().makeTranslation(0, -0.95, 0));
  [...face, ...smile].forEach((q) => q.applyMatrix4(up));
  return bake([p, ball(0.3, c, [0, 0.95, 0], [1, 1, 1], 22), ...face, ...smile]);
}
export class Pawn {
  root = new THREE.Group();
  body: THREE.Mesh;
  /** Where it rests, before the idle bounce. */
  at = V();
  size = 1;
  /** Asking to be picked. */
  eager = false;
  private sq = 0;
  private t = rand(0, 6);
  private s = 1;
  /** Drawn a little larger than life, so it reads on a phone. */
  grow = 1.2;
  private spot: THREE.Mesh;
  constructor(public seat: number, parent: THREE.Object3D) {
    this.body = mesh(pawnGeo(SEAT[seat]), mat.gloss);
    this.spot = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false }));
    this.spot.rotation.x = -Math.PI / 2;
    this.root.add(this.body, this.spot);
    parent.add(this.root);
  }
  land() {
    this.sq = 1;
  }
  update(dt: number) {
    this.t += dt;
    this.sq = Math.max(0, this.sq - dt * 5);
    this.s = lerp(this.s, this.size, ease(12, dt));
    const up = this.eager ? Math.abs(Math.sin(this.t * 6)) * 0.34 : 0, q = Math.sin(this.sq * Math.PI) * 0.24;
    this.root.position.copy(this.at);
    this.root.scale.setScalar(this.s * this.grow);
    this.body.position.y = up;
    this.body.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    this.spot.visible = this.eager;
    this.spot.position.y = 0.03;
    this.spot.scale.setScalar(1.05 + Math.sin(this.t * 6) * 0.12);
  }
}

/* ---------- the die ---------- */
const FACES: [THREE.Vector3, number][] = [[V(0, 1, 0), 1], [V(0, -1, 0), 6], [V(0, 0, 1), 2], [V(0, 0, -1), 5], [V(1, 0, 0), 3], [V(-1, 0, 0), 4]];
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
function dieGeo() {
  const parts = [soft(1, 1, 1, 0.17, "#ffffff")];
  for (const [n, v] of FACES) {
    const u = Math.abs(n.y) > 0.5 ? V(1, 0, 0) : V(0, 1, 0), w = V().crossVectors(n, u);
    for (const [a, b] of PIPS[v]) {
      const p = n.clone().multiplyScalar(0.492).addScaledVector(u, a * 0.25).addScaledVector(w, b * 0.25);
      const flat = (q: number) => (Math.abs(q) > 0.5 ? 0.22 : 1);
      parts.push(ball(v === 1 ? 0.15 : 0.1, v === 1 ? "#e8283c" : "#1b1728", [p.x, p.y, p.z], [flat(n.x), flat(n.y), flat(n.z)], 14));
    }
  }
  return bake(parts);
}
export class Die {
  m = mesh(dieGeo(), mat.gloss);
  n = 1;
  size = 1.7;
  constructor(parent: THREE.Object3D) {
    parent.add(this.m);
  }
  private pose(n: number, yaw: number) {
    const up = FACES.find((f) => f[1] === n)![0];
    return new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromUnitVectors(up, V(0, 1, 0)));
  }
  busy = false;
  put(p: THREE.Vector3, n = this.n) {
    if (this.busy) return;
    this.n = n;
    this.m.scale.setScalar(this.size);
    this.m.position.set(p.x, p.y + this.size / 2, p.z);
    this.m.quaternion.copy(this.pose(n, 0.35));
  }
  /** Throw it: three bounces, settling on n. */
  *roll(h: Host, from: THREE.Vector3, to: THREE.Vector3, n: number): Generator<Beat, void, void> {
    const end = this.pose(n, rand(-0.5, 0.5)), ax = V(rand(-1, 1), rand(-0.4, 0.4), rand(-1, 1)).normalize(), turn = new THREE.Quaternion();
    let t = 0, hit = 0;
    this.busy = true;
    h.sound.noise(0.1, { f: 2600, type: "bandpass", vol: 0.12 });
    yield (dt) => {
      t = Math.min(1, t + dt / 0.72);
      const k = 1 - (1 - t) ** 2, leg = t < 0.45 ? 0 : t < 0.75 ? 1 : t < 0.93 ? 2 : 3;
      const arc = [[0, 0.45, 2.6], [0.45, 0.3, 1.1], [0.75, 0.18, 0.35], [0.93, 0.07, 0.06]][leg], u = (t - arc[0]) / arc[1];
      if (leg > hit) {
        hit = leg;
        h.sound.noise(0.05, { f: 3200 - leg * 500, type: "bandpass", q: 2, vol: 0.34 / leg });
        h.sound.tone(210, 0.05, { type: "sine", vol: 0.2 / leg, to: 90 });
      }
      this.m.position.set(lerp(from.x, to.x, k), to.y + this.size / 2 + Math.sin(u * Math.PI) * arc[2], lerp(from.z, to.z, k));
      this.m.quaternion.copy(turn.setFromAxisAngle(ax, (1 - t) ** 2 * 17)).multiply(end);
      return t >= 1;
    };
    this.n = n;
    this.busy = false;
  }
}

/* ---------- who is playing ---------- */
export interface Look { table: [string, string]; frame: string; tile: string; line: string }
interface Pop { s: string; p: THREE.Vector3; t: number; c: string; z: number }

export class Table {
  st: Stage;
  ui: Overlay;
  die: Die;
  board = new THREE.Group();
  btn = new Buttons();
  seats: Seat[] = ["person", "computer", "computer", "computer"];
  mode = 0;
  phase: "setup" | "on" | "done" = "on";
  turn = 0;
  /** Only the Roll button rolls, because something else is open. */
  strict = false;
  /** Waiting for a person to roll. */
  ask = false;
  /** Small lines under each name, and 0..1 progress. */
  sub = ["", "", "", ""];
  prog = [0, 0, 0, 0];
  pops: Pop[] = [];
  /** The camera leans towards this. */
  focus: THREE.Vector3 | null = null;
  lean = 0.1;
  hero: [THREE.Vector3, THREE.Vector3, number] | null = null;
  tall = false;
  private look = V();
  private zoom = 1;
  private dist = 30;
  private shift = [0, 0];
  private table: THREE.Mesh;
  private t = 0;

  constructor(private h: Host, private key: string, private modes: [string, string][], private half: number, seats?: Seat[]) {
    this.st = new Stage(h, { sky: ["#3a2b52", "#3a2b52"], fog: [300, 600], fov: 30, sun: { dir: [-9, 22, 7], area: half * 1.9, power: 2.7 }, ambient: { sky: "#fff4e6", ground: "#8d7a8f", power: 1.55 } });
    this.st.follow(0, 0, 0);
    this.ui = new Overlay(h);
    this.table = mesh(new THREE.PlaneGeometry(150, 150), plain("#ffffff", { roughness: 0.75 }), false, true);
    this.table.rotation.x = -Math.PI / 2;
    this.st.scene.add(this.table, this.board);
    this.die = new Die(this.st.scene);
    if (seats) this.seats = seats;
    const was = read<{ s: Seat[]; m: number } | null>(key, null);
    if (was && was.s?.length === 4) {
      this.seats = was.s;
      this.mode = was.m ? 1 : 0;
    }
  }
  get people() {
    return this.seats.filter((s) => s === "person").length;
  }
  name(i: number) {
    if (this.seats[i] !== "person") return BOT[i];
    if (this.people === 1) return "You";
    return `Player ${this.seats.slice(0, i + 1).filter((s) => s === "person").length}`;
  }
  /** Seats in play for this match, in turn order. */
  get order() {
    return [0, 1, 2, 3].filter((i) => this.seats[i] !== "empty");
  }
  isBot(i: number) {
    return this.seats[i] === "computer";
  }
  open() {
    const h = this.h;
    this.pops = [];
    this.focus = this.hero = null;
    this.ask = false;
    this.look.set(0, 0, 0);
    this.zoom = 1;
    this.die.busy = false;
    if (h.auto) this.seats = ["computer", "computer", "computer", "computer"];
    else if (h.duo) this.seats = ["person", "empty", "person", "empty"];
    else {
      const was = read<{ s: Seat[] } | null>(this.key, null);
      this.seats = was?.s?.length === 4 ? [...was.s] : ["person", "computer", "computer", "computer"];
    }
    this.phase = h.auto ? "on" : "setup";
  }
  paintTable(l: Look) {
    const m = this.table.material as THREE.MeshStandardMaterial;
    m.map?.dispose();
    m.map = tex(1024, 1024, (g) => {
      const [a, b] = l.table;
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? a : shade(a, -0.05 - (i % 3) * 0.02);
        g.fillRect(0, i * 128, 1024, 128);
        g.strokeStyle = b;
        for (let k = 0; k < 15; k++) {
          const y = i * 128 + 5 + k * 8.5, q = ((i * 37 + k * 53) % 17) / 17;
          g.globalAlpha = 0.07 + q * 0.12;
          g.lineWidth = 1 + q * 2.5;
          g.beginPath();
          // Whole waves, so the planks join up where the picture repeats.
          for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin((x / 1024) * TAU * (1 + (k % 2)) + i * 2 + q * 5) * 4);
          g.stroke();
        }
        g.globalAlpha = 0.6;
        g.fillStyle = b;
        g.fillRect(0, i * 128, 1024, 3);
        g.fillRect((i * 390) % 1024, i * 128, 3, 128);
        g.globalAlpha = 1;
      }
    }, 5, 5);
    m.needsUpdate = true;
  }

  /* ----- layout ----- */
  private plate(i: number) {
    const { w, h } = this.ui, pw = this.tall ? (w - 24) / 2 : clamp(w * 0.21, 128, 224), ph = this.tall ? 50 : clamp(h * 0.13, 50, 64);
    const left = i < 2, top = i === 1 || i === 2;
    return { x: left ? 8 : w - pw - 8, y: top ? 54 : h - ph - 8, w: pw, h: ph, left, top };
  }
  /** Where the die lands on the screen, for whoever is rolling. */
  private tray(i: number) {
    const { w, h } = this.ui, p = this.plate(i);
    return this.tall ? { x: w * 0.25, y: h - 122 } : { x: p.x + p.w / 2, y: h * 0.47 };
  }
  rollBox(i: number) {
    const { w } = this.ui, t = this.tray(i), p = this.plate(i);
    return this.tall ? { x: w * 0.43, y: t.y - 30, w: w * 0.5, h: 56 } : { x: t.x - Math.min(p.w, 158) / 2, y: t.y + Math.min(50, this.ui.h * 0.1), w: Math.min(p.w, 158), h: this.ui.h < 430 ? 42 : 50 };
  }
  /** A row for cards, next to a player's plate. */
  cardBox(i: number) {
    const p = this.plate(i), b = this.rollBox(i);
    if (this.tall) return { x: 8, y: b.y - 56, w: this.ui.w - 16 };
    return { x: p.x, y: p.top ? p.y + p.h + 6 : p.y - 50, w: p.w };
  }
  /** Table point under a screen point. */
  private ground(x: number, y: number) {
    const r = new THREE.Raycaster(), out = V();
    r.setFromCamera(new THREE.Vector2((x / this.ui.w) * 2 - 1, 1 - (y / this.ui.h) * 2), this.st.cam);
    r.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), out);
    return out;
  }
  private near = V();
  private trays: THREE.Vector3[] = [];
  tableSpot(i: number) {
    // Small previews stay close to the action, so the die joins it there.
    if (this.h.clean) return V(clamp(this.near.x + 1.9, -6, 6), 0.4, clamp(this.near.z + 1.6, -6, 6));
    return (this.trays[i] ?? V(0, 0, this.half + 2)).clone();
  }
  screen(p: THREE.Vector3) {
    const q = p.clone().project(this.st.cam);
    return { x: ((q.x + 1) / 2) * this.ui.w, y: ((1 - q.y) / 2) * this.ui.h };
  }
  resize(w: number, h: number, dpr: number) {
    this.st.resize(w, h, dpr);
    this.ui.resize(w, h, dpr);
    this.tall = h > w * 1.1;
    this.fit();
  }
  private aim(d: number, at = V()) {
    const a = this.tall ? 1.2 : 1.06;
    this.st.cam.position.set(at.x, at.y + Math.sin(a) * d, at.z + Math.cos(a) * d);
    this.st.cam.lookAt(at);
    this.st.cam.updateMatrixWorld();
  }
  /** Pull back until the whole board sits inside the free part of the screen. */
  fit() {
    const { w, h } = this.ui, c = this.st.cam, p = this.plate(0), clean = this.h.clean;
    c.clearViewOffset();
    const box = clean ? { x: 4, y: 4, w: w - 8, h: h - 8 } : this.tall ? { x: 6, y: 110, w: w - 12, h: h - 110 - 160 } : { x: p.w + 14, y: 50, w: w - p.w * 2 - 28, h: h - 56 };
    const s = this.half, span = () => {
      let a = 1e9, b = -1e9, t = 1e9, u = -1e9;
      for (const x of [-s, s]) for (const z of [-s, s]) for (const y of [0, z < 0 ? 1.1 : 0.4]) {
        const q = this.screen(V(x, y, z));
        a = Math.min(a, q.x), b = Math.max(b, q.x), t = Math.min(t, q.y), u = Math.max(u, q.y);
      }
      return { a, b, t, u };
    };
    let lo = 8, hi = 260;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      this.aim(m);
      const q = span();
      if (q.b - q.a > box.w || q.u - q.t > box.h) lo = m;
      else hi = m;
    }
    this.dist = hi;
    this.aim(hi);
    const q = span();
    this.shift = [(q.a + q.b) / 2 - (box.x + box.w / 2), (q.t + q.u) / 2 - (box.y + box.h / 2)];
    c.setViewOffset(w, h, this.shift[0], this.shift[1], w, h);
    this.trays = [0, 1, 2, 3].map((i) => {
      const t = this.tray(i);
      return this.ground(t.x, t.y);
    });
    this.die.put(this.tableSpot(this.turn));
  }

  /* ----- turns ----- */
  *throwDie(i: number, n: number): Generator<Beat, void, void> {
    const to = this.tableSpot(i), from = to.clone().add(V(Math.sign(to.x || 1) * 5, 0, 5));
    this.ask = false;
    yield* this.die.roll(this.h, from, to, n);
  }
  /** Wait for a tap, unless a bot is playing. */
  *ready(i: number, extra?: () => boolean): Generator<Beat, void, void> {
    this.turn = i;
    if (this.isBot(i)) {
      yield 0.28;
      return;
    }
    // The die waits beside whoever is up.
    this.die.put(this.tableSpot(i));
    this.ask = true;
    const inp = this.h.input;
    yield () => {
      if (extra?.()) return true;
      const id = inp.pressed ? this.btn.at(inp.x, inp.y) : "";
      return inp.hit("Space", "Enter") || (inp.pressed && (id === "roll" || (id === "" && !this.strict)));
    };
    this.ask = false;
  }
  *hop(p: Pawn, to: THREE.Vector3, high = 0.7, dur = 0.16): Generator<Beat, void, void> {
    const a = p.at.clone();
    let t = 0;
    yield (dt) => {
      t = Math.min(1, t + dt / dur);
      p.at.lerpVectors(a, to, t);
      p.at.y += Math.sin(t * Math.PI) * high;
      return t >= 1;
    };
    p.at.copy(to);
    p.land();
  }
  pop(s: string, p: THREE.Vector3, c = "#ffffff", z = 30) {
    this.pops.push({ s, p: p.clone(), t: 0, c, z });
  }
  /** A line of advice: under the board, or above it on a tall screen. */
  hint(s: string, a = 1) {
    const { g, w, h } = this.ui;
    g.globalAlpha = a;
    label(g, s, w / 2, this.tall ? 126 : h - 22, 19);
    g.globalAlpha = 1;
  }
  cheer(p: THREE.Vector3, n = 26, c = ["#ffd23f", "#ff5a36", "#2f8bff", "#3ddc84", "#ffffff"]) {
    this.st.bits.burst(p.x, p.y + 0.8, p.z, c, n, 7, 0.26, 1, 13);
  }

  /** Returns true on the frame the match is started from the card. */
  update(dt: number) {
    this.t += dt;
    this.pops.forEach((p) => (p.t += dt));
    this.pops = this.pops.filter((p) => p.t < 1.3);
    if (this.phase !== "setup") return false;
    const i = this.h.input, id = i.pressed ? this.btn.at(i.x, i.y) : "";
    const seat = ["Digit1", "Digit2", "Digit3", "Digit4"].findIndex((k) => i.hit(k));
    const n = id.startsWith("seat") ? +id[4] : seat;
    if (n > 0 && !this.h.duo) {
      const go: Seat[] = ["person", "computer", "empty"];
      this.seats[n] = go[(go.indexOf(this.seats[n]) + 1) % 3];
      // A match needs somebody to beat.
      if (this.order.length < 2) this.seats[n] = "person";
      this.h.sound.click();
    }
    if (id.startsWith("mode") || i.hit("KeyQ", "ArrowLeft", "ArrowRight")) {
      this.mode = id ? +id[4] : 1 - this.mode;
      this.h.sound.click();
    }
    if (id !== "go" && !i.hit("Space", "Enter")) return false;
    write(this.key, { s: this.h.duo ? (read<{ s: Seat[] } | null>(this.key, null)?.s ?? ["person", "computer", "computer", "computer"]) : this.seats, m: this.mode });
    this.h.sound.jump();
    this.phase = "on";
    return true;
  }

  /* ----- drawing ----- */
  draw(dt: number, extra?: (o: Overlay) => void) {
    const { h, st, ui } = this;
    if (this.hero) {
      const [p, l, f] = this.hero;
      st.cam.clearViewOffset();
      st.cam.fov = f;
      st.cam.position.copy(p);
      st.cam.lookAt(l);
      st.cam.updateProjectionMatrix();
    } else {
      const k = ease(3, dt);
      if (h.clean) {
        if (this.focus) this.near.lerp(this.focus, k);
        this.aim(this.dist * 0.56, V(this.near.x * 0.8, 0, this.near.z * 0.8));
      } else {
      this.look.lerp(this.focus ? V(this.focus.x, 0, this.focus.z).multiplyScalar(this.lean) : V(), k);
      this.zoom = lerp(this.zoom, this.focus ? 1 - this.lean * 0.42 : 1, k);
      this.aim(this.dist * this.zoom, this.look);
      }
    }
    st.render(dt);
    ui.clear(dt);
    this.btn.clear();
    if (h.clean || h.phase === "ready") return;
    if (this.phase === "setup") return this.card();
    for (const i of this.order) this.drawPlate(i);
    if (this.ask) {
      const b = this.rollBox(this.turn), k = 1 + Math.sin(this.t * 6) * 0.025;
      this.btn.add(ui, "roll", "Roll", b.x - (b.w * (k - 1)) / 2, b.y - (b.h * (k - 1)) / 2, b.w * k, b.h * k, SEAT[this.turn], h.input.touch ? "Tap anywhere" : "Space or click");
    }
    extra?.(ui);
    for (const p of this.pops) {
      const q = this.screen(p.p), k = p.t < 0.15 ? 0.5 + p.t * 4 : 1;
      ui.g.globalAlpha = clamp((1.3 - p.t) * 3, 0, 1);
      label(ui.g, p.s, clamp(q.x, 70, ui.w - 70), Math.max(126, q.y - 46 - p.t * 30), p.z * k, p.c);
      ui.g.globalAlpha = 1;
    }
  }
  private drawPlate(i: number) {
    const g = this.ui.g, p = this.plate(i), on = this.turn === i && this.phase === "on", c = SEAT[i];
    if (on) {
      g.globalAlpha = 0.35 + Math.sin(this.t * 5) * 0.15;
      rr(g, p.x - 4, p.y - 4, p.w + 8, p.h + 8, 19);
      g.fillStyle = c;
      g.fill();
      g.globalAlpha = 1;
    }
    rr(g, p.x, p.y, p.w, p.h, 15);
    g.fillStyle = on ? c : INK;
    g.fill();
    if (on) {
      g.lineWidth = 2.5;
      g.strokeStyle = "#ffffff";
      g.stroke();
    }
    const r = p.h * 0.33, ax = p.left ? p.x + r + 9 : p.x + p.w - r - 9, ay = p.y + p.h / 2, al = p.left ? "left" : "right", tx = p.left ? ax + r + 8 : ax - r - 8;
    this.face(ax, ay, r, c, on);
    const dark = on && i === 3, z = Math.min(18, p.h * 0.33);
    label(g, this.name(i), tx, p.y + p.h * 0.28, z, dark ? "#2b1c00" : "#ffffff", "", al);
    label(g, this.sub[i], tx, p.y + p.h * 0.58, z * 0.74, dark ? "#4b3300" : on ? "#ffffff" : "#cfc8e6", "", al);
    const bw = p.w - r * 2 - 28, bx = p.left ? tx : tx - bw, by = p.y + p.h * 0.8;
    rr(g, bx, by, bw, 5, 3);
    g.fillStyle = "rgba(0,0,0,.3)";
    g.fill();
    rr(g, bx, by, Math.max(5, bw * clamp(this.prog[i], 0, 1)), 5, 3);
    g.fillStyle = on ? "#ffffff" : c;
    g.fill();
  }
  private face(x: number, y: number, r: number, c: string, ring = false) {
    const g = this.ui.g;
    disc(g, x, y, r, ring ? "#ffffff" : shade(c, -0.3));
    disc(g, x, y, r * 0.88, c);
    disc(g, x - r * 0.3, y - r * 0.36, r * 0.2, "rgba(255,255,255,.4)");
    for (const s of [-1, 1]) {
      disc(g, x + s * r * 0.3, y - r * 0.04, r * 0.2, "#ffffff");
      disc(g, x + s * r * 0.28, y, r * 0.11, "#17131f");
    }
    g.lineWidth = Math.max(1.5, r * 0.1);
    g.strokeStyle = "#17131f";
    g.lineCap = "round";
    g.beginPath();
    g.arc(x, y + r * 0.2, r * 0.28, 0.35, Math.PI - 0.35);
    g.stroke();
  }
  private card() {
    const { ui, h } = this, g = ui.g, w = Math.min(500, ui.w - 20), duo = h.duo, H = duo ? 214 : 322, x = (ui.w - w) / 2, y = Math.max(50, (ui.h - H) / 2 + 16), low = ui.h < 385, k = low ? Math.min(1, (ui.h - 58) / H) : 1;
    rr(g, x, y, w, H * k, 22);
    g.fillStyle = "rgba(18,14,38,.93)";
    g.fill();
    const Y = (v: number) => y + v * k, pad = 14, gap = 8;
    label(g, duo ? "Player 1 against Player 2" : "Who is playing?", ui.w / 2, Y(28), 23 * k, "#ffffff", "");
    let top = 52;
    if (!duo) {
      const cw = (w - pad * 2 - gap * 3) / 4;
      for (let i = 0; i < 4; i++) {
        const cx = x + pad + i * (cw + gap), s = this.seats[i], off = s === "empty";
        this.btn.list.push({ id: `seat${i}`, x: cx, y: Y(top), w: cw, h: 100 * k });
        rr(g, cx, Y(top), cw, 100 * k, 14);
        g.fillStyle = off ? "rgba(255,255,255,.07)" : shade(SEAT[i], -0.25);
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = off ? "rgba(255,255,255,.2)" : SEAT[i];
        g.stroke();
        g.globalAlpha = off ? 0.3 : 1;
        this.face(cx + cw / 2, Y(top + 36), 22 * k, SEAT[i]);
        g.globalAlpha = 1;
        label(g, off ? "Empty" : s === "person" ? this.name(i) : "Computer", cx + cw / 2, Y(top + 80), Math.min(16, cw / 5.4) * k, off ? "#a59dc9" : "#ffffff", "");
      }
      label(g, "Tap a seat to add a friend, a computer, or leave it empty", ui.w / 2, Y(169), Math.min(14, w / 29) * k, "#c9c1ea", "");
      top = 184;
    }
    const mw = (w - pad * 2 - gap) / 2;
    this.modes.forEach(([a, b], i) => this.btn.add(ui, `mode${i}`, a, x + pad + i * (mw + gap), Y(top), mw, 58 * k, this.mode === i ? "#6a3dff" : "", b));
    this.btn.add(ui, "go", "Start", x + pad, Y(top + 72), w - pad * 2, 54 * k, "#ff5a36");
  }
  destroy() {
    this.st.destroy();
    this.ui.destroy();
  }
}
/** Raised square rim around a board. */
export const rim = (half: number, c: string) => [soft(half * 2, 0.5, half * 2, 0.22, c, [0, 0.02, 0]), soft(half * 2 - 0.5, 0.52, half * 2 - 0.5, 0.1, shadeHex(c, -0.28), [0, 0.04, 0])];
export function shadeHex(c: string, k: number) {
  return `#${new THREE.Color(shade(c, k)).getHexString()}`;
}
export { V };
