import { Buttons, INK, Overlay } from "./hud";
import { Glow, reflections } from "./look";
import { Stage, THREE, mesh, tex } from "./three";
import { disc, label, rr, type Canvas2 } from "./two";
import { clamp, ease, seeded, type Host } from "./types";

export interface TopOpts {
  /** Size of the thing that must fit on screen: width, depth, height. */
  size: [number, number, number];
  /** Camera angle above the table, in degrees. */
  tilt: number;
  fov?: number;
  table: [light: string, dark: string];
  /** Dark planks, or cloth. */
  cloth?: boolean;
  room?: string;
  /** Soft lights in the dark behind the table, for low cameras. */
  bokeh?: string[];
  /** Screen edges to keep clear, in pixels. */
  pad?: { top: number; bottom: number; side: number };
}

/** A warm-lit table seen from a chair: camera fitting, picking and name plates for board games. */
export class Tabletop {
  st: Stage;
  ov: Overlay;
  btn = new Buttons();
  /** Which side we look from: 0 is the near side, 1 the far side. */
  spin = 0;
  private yaw = 0;
  private glow: Glow;
  private off: () => void;
  private ray = new THREE.Raycaster();
  private v = new THREE.Vector3();
  private dist = 20;
  private look = new THREE.Vector3();
  private t = 0;
  constructor(private h: Host, private o: TopOpts) {
    const [w, d] = o.size, far = Math.max(w, d), st = (this.st = new Stage(h, { raw: true, sky: [o.room ?? "#2a1a22", o.room ?? "#1a1018"], fog: [far * 4.2, far * 7], fov: o.fov ?? 30, sun: { dir: [-far * 0.45, far * 0.95, -far * 0.3], area: far * 0.86, power: 2.7, color: "#ffe9c8" }, ambient: { sky: "#fff0dc", ground: "#6a4a4a", power: 0.9 } }));
    this.glow = new Glow(st, 0.18, 0.5, 1, 1.02);
    this.off = reflections(st, "#8a7488", "#3a2424", [["#fff2d8", 7], ["#ffd9a8", 4], ["#ffffff", 5], ["#a8c4ff", 2.5], ["#ffe0b0", 4]], 0.6);
    const R = seeded(4), T = tex(1024, 1024, (g) => {
      g.fillStyle = o.table[0];
      g.fillRect(0, 0, 1024, 1024);
      if (o.cloth) {
        for (let i = 0; i < 26000; i++) {
          g.fillStyle = R() > 0.5 ? "rgba(255,255,255,.03)" : "rgba(0,0,0,.05)";
          g.fillRect(R() * 1024, R() * 1024, 2 + R() * 3, 1);
        }
        return;
      }
      for (let i = 0; i < 6; i++) {
        const y = i * 171;
        g.fillStyle = o.table[1];
        g.globalAlpha = 0.12 + R() * 0.3;
        g.fillRect(0, y, 1024, 171);
        g.globalAlpha = 1;
        for (let k = 0; k < 34; k++) {
          const yy = y + R() * 171, a = R() * 6;
          g.strokeStyle = R() > 0.6 ? "rgba(255,225,180,.06)" : "rgba(40,14,6,.13)";
          g.lineWidth = 0.6 + R() * 2;
          g.beginPath();
          for (let x = 0; x <= 1024; x += 32) g.lineTo(x, yy + Math.sin((x / 1024) * 6.283 + a) * 4 * R());
          g.stroke();
        }
        g.fillStyle = "rgba(20,6,2,.6)";
        g.fillRect(0, y, 1024, 3);
        g.fillStyle = "rgba(255,230,190,.12)";
        g.fillRect(0, y + 3, 1024, 2);
      }
    }, 3, 3);
    const top = mesh(new THREE.PlaneGeometry(far * 9, far * 9), new THREE.MeshStandardMaterial({ map: T, roughness: o.cloth ? 0.95 : 0.5, metalness: 0 }), false, true);
    top.rotation.x = -Math.PI / 2;
    st.scene.add(top);
    if (o.bokeh) {
      const c = o.bokeh, room = o.room ?? "#1a1018";
      st.backdrop((g, w, hh) => {
        const s = g.createLinearGradient(0, 0, 0, hh);
        s.addColorStop(0, room);
        s.addColorStop(1, c[0]);
        g.fillStyle = s;
        g.fillRect(0, 0, w, hh);
        for (let i = 0; i < 46; i++) {
          const x = R() * w, y = R() * hh * 0.8, r = 8 + R() * 30;
          g.globalAlpha = 0.1 + R() * 0.22;
          g.fillStyle = c[1 + (i % (c.length - 1))];
          g.beginPath();
          g.ellipse(x, y, r * 0.62, r, 0, 0, 6.283);
          g.fill();
          g.globalAlpha *= 0.8;
          g.lineWidth = 2;
          g.strokeStyle = "#ffffff";
          g.stroke();
        }
        g.globalAlpha = 1;
      }, c[0]);
    }
    st.follow(0, 0, 0);
    this.ov = new Overlay(h);
  }
  private place(d: number, yaw = this.yaw) {
    const a = (Math.min(80, this.o.tilt + (this.h.h > this.h.w * 1.2 && this.o.tilt > 30 ? 14 : 0)) * Math.PI) / 180, c = this.st.cam;
    c.position.set(Math.sin(yaw) * Math.cos(a) * d, Math.sin(a) * d, Math.cos(yaw) * Math.cos(a) * d).add(this.look);
    c.lookAt(this.look);
    c.updateMatrixWorld();
  }
  /** Back off until the whole board is inside the free part of the screen. */
  private fit() {
    const [w, d, hh] = this.o.size, { top, bottom, side } = this.o.pad ?? { top: 112, bottom: 16, side: 10 }, H = this.h.h, W = this.h.w;
    const box = () => {
      let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9;
      for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) for (const y of [0, hh]) {
        const p = this.v.set(x, y, z).project(this.st.cam), sx = (p.x * 0.5 + 0.5) * W, sy = (0.5 - p.y * 0.5) * H;
        x0 = Math.min(x0, sx);
        x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy);
        y1 = Math.max(y1, sy);
      }
      return [x0, x1, y0, y1];
    };
    this.st.cam.clearViewOffset();
    this.look.set(0, 0, 0);
    let lo = 1, hi = 600;
    for (let i = 0; i < 26; i++) {
      const m = (lo + hi) / 2;
      this.place(m, 0);
      const [x0, x1, y0, y1] = box();
      if (x1 - x0 < W - side * 2 && y1 - y0 < H - top - bottom && x1 - x0 > 0 && m > Math.max(w, d) * 0.9) hi = m;
      else lo = m;
    }
    this.dist = hi;
    this.place(hi, 0);
    const [, , y0, y1] = box();
    this.st.cam.setViewOffset(W, H, 0, (y0 + y1) / 2 - (top + H - bottom) / 2, W, H);
    this.place(hi);
  }
  /** A closer, lower look at one part of the board, for the cover. */
  close(zoom: number, tilt: number, yaw = 0, x = 0, z = 0, y = 0) {
    this.o.tilt = tilt;
    this.st.cam.clearViewOffset();
    this.look.set(x, y, z);
    this.dist *= zoom;
    this.yaw = this.spin * Math.PI + yaw;
    this.spin += yaw / Math.PI;
  }
  resize(w: number, h: number, dpr: number) {
    this.st.resize(w, h, dpr);
    // The fit already handles tall screens.
    this.st.cam.fov = this.st.baseFov;
    this.st.cam.updateProjectionMatrix();
    this.glow.resize(w, h, dpr);
    this.ov.resize(w, h, dpr);
    this.fit();
  }
  /** Where a screen point meets the plane at height y. */
  pick(sx: number, sy: number, y = 0): { x: number; z: number } {
    this.ray.setFromCamera(new THREE.Vector2((sx / this.h.w) * 2 - 1, 1 - (sy / this.h.h) * 2), this.st.cam);
    const r = this.ray.ray, k = (y - r.origin.y) / r.direction.y;
    return { x: r.origin.x + r.direction.x * k, z: r.origin.z + r.direction.z * k };
  }
  at(x: number, y: number, z: number) {
    const p = this.v.set(x, y, z).project(this.st.cam);
    return { x: (p.x * 0.5 + 0.5) * this.h.w, y: (0.5 - p.y * 0.5) * this.h.h };
  }
  draw(dt: number, hud: () => void) {
    this.t += dt;
    this.yaw += (this.spin * Math.PI - this.yaw) * ease(4.5, dt || 0.016);
    this.place(this.dist * (this.h.phase === "ready" ? 0.97 + Math.sin(this.t * 0.3) * 0.02 : 1), this.yaw + (this.h.phase === "ready" ? Math.sin(this.t * 0.22) * 0.16 : 0));
    this.glow.render(dt);
    this.ov.clear(dt);
    this.btn.clear();
    hud();
  }
  destroy() {
    this.glow.destroy();
    this.off();
    this.ov.destroy();
    this.st.destroy();
  }
}

export interface Plate {
  name: string;
  sub: string;
  color: string;
  on: boolean;
  /** Small marks along the bottom edge, such as captured pieces. */
  extra?: string;
}
/** Two players' cards under the top bar. */
export function duel(o: Canvas2, a: Plate, b: Plate, y = 58) {
  const g = o.g, w = Math.min(270, (o.w - 26) / 2);
  [a, b].forEach((p, k) => {
    const x = k ? o.w / 2 + 5 : o.w / 2 - w - 5, dir = k ? "right" : "left", e = k ? x + w - 46 : x + 46, f = k ? x + w - 24 : x + 24;
    rr(g, x, y, w, 46, 14);
    g.fillStyle = p.on ? p.color : INK;
    g.fill();
    g.lineWidth = p.on ? 2.5 : 1.5;
    g.strokeStyle = p.on ? "#ffffff" : "rgba(255,255,255,.2)";
    g.stroke();
    disc(g, f, y + 23, 15, p.on ? "#ffffff" : p.color);
    const ink = p.on ? p.color : "#ffffff";
    disc(g, f - 5, y + 20, 2.3, ink);
    disc(g, f + 5, y + 20, 2.3, ink);
    g.strokeStyle = ink;
    g.lineWidth = 2.2;
    g.lineCap = "round";
    g.beginPath();
    g.arc(f, y + 23, 6.5, 0.35, Math.PI - 0.35);
    g.stroke();
    label(g, p.name, e, y + 16, clamp((w - 60) / p.name.length / 0.52, 9, 16.5), "#ffffff", "", dir);
    label(g, p.sub, e, y + 33, clamp((w - 60) / Math.max(1, p.sub.length) / 0.5, 7, 12.5), p.on ? "#ffffff" : "#cfc8e6", "", dir);
  });
}
