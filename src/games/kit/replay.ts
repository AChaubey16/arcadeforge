import type { THREE } from "./three";

/** Remembers how everything in a group moved for the last few seconds, and can play it back. */
export class Replay {
  private nodes: THREE.Object3D[] = [];
  private frames: { t: number; d: Float32Array; x: number }[] = [];
  private clock = 0;
  /** Kept as angles: turning a quaternion back into angles can pick a different, upside-down spelling. */
  private held: { o: THREE.Object3D; p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3 }[] | null = null;
  /** Playback position, or -1 when not playing. */
  at = -1;
  private end = 0;
  private rate = 0.4;
  constructor(private keep = 5) {}
  watch(...roots: THREE.Object3D[]) {
    this.nodes = [];
    roots.forEach((r) => r.traverse((o) => void this.nodes.push(o)));
    this.clear();
  }
  clear() {
    this.frames = [];
    this.clock = 0;
    this.at = -1;
    this.held = null;
  }
  get now() {
    return this.clock;
  }
  private grab(d: Float32Array) {
    let i = 0;
    for (const { position: p, quaternion: q, scale: s } of this.nodes) {
      d[i++] = p.x;
      d[i++] = p.y;
      d[i++] = p.z;
      d[i++] = q.x;
      d[i++] = q.y;
      d[i++] = q.z;
      d[i++] = q.w;
      d[i++] = s.x;
    }
    return d;
  }
  private put(d: Float32Array) {
    let i = 0;
    for (const o of this.nodes) {
      o.position.set(d[i], d[i + 1], d[i + 2]);
      o.quaternion.set(d[i + 3], d[i + 4], d[i + 5], d[i + 6]);
      // Uniform scales only change on the ball; leave everything else alone.
      if (o.scale.x === o.scale.y && o.scale.y === o.scale.z) o.scale.setScalar(d[i + 7]);
      i += 8;
    }
  }
  /** x is any extra number worth keeping, such as how far a bat has swung. */
  record(dt: number, x = 0) {
    if (dt <= 0) return;
    this.clock += dt;
    // Old frames are reused, so a long match never makes garbage.
    const old = this.frames.length && this.frames[0].t < this.clock - this.keep ? this.frames.shift()!.d : new Float32Array(this.nodes.length * 8);
    this.frames.push({ t: this.clock, d: this.grab(old), x });
  }
  play(from: number, to: number, rate = 0.4) {
    if (!this.frames.length) return false;
    this.held = this.nodes.map((o) => ({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }));
    this.at = Math.max(from, this.frames[0].t);
    this.end = Math.min(to, this.clock);
    this.rate = rate;
    return true;
  }
  /** Show the next moment. Returns false when finished, with everyone back where they were. */
  step(dt: number) {
    if (this.at < 0) return false;
    this.at += dt * this.rate;
    if (this.at >= this.end) {
      this.stop();
      return false;
    }
    const f = this.frames.find((q) => q.t >= this.at);
    if (f) this.put(f.d);
    return true;
  }
  stop() {
    this.held?.forEach(({ o, p, r, s }) => {
      o.position.copy(p);
      o.rotation.copy(r);
      o.scale.copy(s);
    });
    this.held = null;
    this.at = -1;
  }
}
