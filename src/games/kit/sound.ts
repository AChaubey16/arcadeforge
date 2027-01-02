import { K, read, write } from "@/lib/store";

export interface Track {
  bpm: number;
  /** MIDI root of the bass. */
  root: number;
  mood: "major" | "minor";
  /** Chord roots as scale degrees, one per bar. */
  chords: number[];
  /** Lead pattern over 16 steps: chord-tone index, or -1 for a rest. */
  lead: number[];
  beat?: "four" | "break" | "soft" | "none";
}

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Every sound is synthesised, so there are no audio files to download. */
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private music!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timer = 0;
  private next = 0;
  private step = 0;
  private track: Track | null = null;
  private eng: { a: OscillatorNode; b: OscillatorNode; f: BiquadFilterNode; g: GainNode } | null = null;
  private hall: { f: BiquadFilterNode; g: GainNode } | null = null;
  private subs = new Set<(m: boolean) => void>();

  init() {
    this.muted = read(K.muted, false);
  }
  subscribe(fn: (m: boolean) => void) {
    this.subs.add(fn);
    return () => void this.subs.delete(fn);
  }
  setMuted(m: boolean) {
    this.muted = m;
    write(K.muted, m);
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
    this.subs.forEach((f) => f(m));
  }
  /** Silence while an ad plays. Leaves the player's own sound setting alone. */
  hush(on: boolean) {
    if (this.ctx) this.out.gain.setTargetAtTime(on || this.muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }
  /** Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      const c = this.ctx;
      const comp = c.createDynamicsCompressor();
      comp.connect(c.destination);
      this.out = c.createGain();
      this.out.gain.value = this.muted ? 0 : 0.8;
      this.out.connect(comp);
      this.music = c.createGain();
      this.music.gain.value = 0.32;
      this.music.connect(this.out);
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
  }

  tone(f: number, dur: number, o: { type?: OscillatorType; vol?: number; to?: number; at?: number; bus?: "music" } = {}) {
    const c = this.ctx;
    // Too far away to hear. A ramp to zero would also throw.
    if (!c || c.state !== "running" || (o.vol ?? 1) < 0.0005) return;
    const t = o.at ?? c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type ?? "triangle";
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(o.bus ? this.music : this.out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  noise(dur: number, o: { f?: number; to?: number; q?: number; vol?: number; at?: number; type?: BiquadFilterType; bus?: "music" } = {}) {
    const c = this.ctx;
    // Too far away to hear. A ramp to zero would also throw.
    if (!c || c.state !== "running" || (o.vol ?? 1) < 0.0005) return;
    const t = o.at ?? c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const fl = c.createBiquadFilter();
    fl.type = o.type ?? "lowpass";
    fl.frequency.setValueAtTime(o.f ?? 1200, t);
    if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    fl.Q.value = o.q ?? 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g).connect(o.bus ? this.music : this.out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  click = () => this.tone(620, 0.07, { type: "square", vol: 0.06, to: 880 });
  coin = (n = 0) => {
    const f = 988 * 2 ** (Math.min(n, 12) / 24);
    this.tone(f, 0.08, { type: "square", vol: 0.05 });
    const c = this.ctx;
    if (c) this.tone(f * 1.335, 0.2, { type: "square", vol: 0.05, at: c.currentTime + 0.06 });
  };
  jump = () => this.tone(280, 0.18, { type: "square", vol: 0.07, to: 640 });
  land = () => this.noise(0.09, { f: 500, vol: 0.2 });
  whoosh = () => this.noise(0.28, { f: 500, to: 2600, type: "bandpass", q: 1.6, vol: 0.22 });
  pop = (n = 0) => this.tone(330 * 2 ** (n / 12), 0.12, { type: "sine", vol: 0.3, to: 660 * 2 ** (n / 12) });
  thud = (v = 1) => {
    this.tone(130, 0.16, { type: "sine", vol: 0.35 * v, to: 50 });
    this.noise(0.1, { f: 700, vol: 0.16 * v });
  };
  boom = () => {
    this.noise(0.7, { f: 2200, to: 90, vol: 0.6 });
    this.tone(110, 0.5, { type: "sine", vol: 0.5, to: 30 });
  };
  lose = () => [392, 349, 294, 220].forEach((f, i) => this.tone(f, 0.24, { type: "triangle", vol: 0.2, at: this.now(i * 0.12) }));
  winner = () => [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.3, { type: "square", vol: 0.08, at: this.now(i * 0.09) }));
  private now(d: number) {
    return (this.ctx?.currentTime ?? 0) + d;
  }

  /** Continuous engine note; rev 0..1. Pass vol 0 to silence. */
  engine(rev: number, vol = 0.05) {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    if (!this.eng) {
      if (!vol) return;
      const a = c.createOscillator();
      const b = c.createOscillator();
      a.type = "sawtooth";
      b.type = "square";
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      const g = c.createGain();
      g.gain.value = 0;
      a.connect(f);
      b.connect(f);
      f.connect(g).connect(this.out);
      a.start();
      b.start();
      this.eng = { a, b, f, g };
    }
    const t = c.currentTime;
    const base = 48 + rev * 120;
    this.eng.a.frequency.setTargetAtTime(base, t, 0.05);
    this.eng.b.frequency.setTargetAtTime(base * 0.502, t, 0.05);
    this.eng.f.frequency.setTargetAtTime(260 + rev * 1500, t, 0.05);
    this.eng.g.gain.setTargetAtTime(vol, t, 0.06);
  }

  /** The murmur of a full stadium; heat 0..1 turns it into a roar. Pass vol 0 to silence. */
  crowd(heat: number, vol = 0.05) {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    if (!this.hall) {
      if (!vol) return;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf;
      s.loop = true;
      f.type = "bandpass";
      f.Q.value = 0.6;
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.out);
      s.start();
      this.hall = { f, g };
    }
    this.hall.f.frequency.setTargetAtTime(480 + heat * 620, c.currentTime, 0.25);
    this.hall.g.gain.setTargetAtTime(vol * (1 + heat * 3.2), c.currentTime, vol ? 0.22 : 0.05);
  }

  play(track: Track) {
    this.stopMusic();
    this.track = track;
    if (!this.ctx) return;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.06;
    this.timer = window.setInterval(this.pump, 40);
  }
  stopMusic() {
    window.clearInterval(this.timer);
    this.timer = 0;
  }
  quiet() {
    this.stopMusic();
    this.engine(0, 0);
    this.crowd(0, 0);
  }
  private pump = () => {
    const c = this.ctx;
    const tr = this.track;
    if (!c || !tr || c.state !== "running") return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime;
    const len = 15 / tr.bpm;
    const scale = SCALES[tr.mood];
    const deg = (d: number) => scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    while (this.next < c.currentTime + 0.14) {
      const s = this.step % 16;
      const chord = tr.chords[Math.floor(this.step / 16) % tr.chords.length];
      const at = this.next;
      const beat = tr.beat ?? "four";
      // "none" is a bare drone with the odd high note, for games that want quiet.
      if (beat === "none") {
        if (s === 0) {
          this.tone(hz(tr.root + deg(chord)), len * 17, { type: "sawtooth", vol: 0.07, at, bus: "music" });
          this.tone(hz(tr.root + deg(chord)) * 1.012, len * 17, { type: "triangle", vol: 0.2, at, bus: "music" });
        }
      } else if (beat === "four" ? s % 4 === 0 : beat === "break" ? s === 0 || s === 6 || s === 10 : s === 0 || s === 8)
        this.tone(140, 0.16, { type: "sine", vol: 0.7, to: 42, at, bus: "music" });
      if (beat !== "none" && beat !== "soft" && (s === 4 || s === 12)) this.noise(0.13, { f: 1900, type: "bandpass", vol: 0.4, at, bus: "music" });
      if (beat !== "none" && (s % 4 === 2 || (beat === "break" && s % 2 === 1))) this.noise(0.035, { f: 7500, type: "highpass", vol: 0.16, at, bus: "music" });
      if (beat !== "none" && (s % 4 !== 0 ? s % 2 === 0 : beat === "soft")) this.tone(hz(tr.root + deg(chord)), len * 1.7, { type: "sawtooth", vol: 0.16, at, bus: "music" });
      const l = tr.lead[(this.step + (Math.floor(this.step / 32) % 2) * 2) % tr.lead.length];
      if (l >= 0) this.tone(hz(tr.root + 24 + deg(chord + l * 2)), len * 2.4, { type: "triangle", vol: 0.24, at, bus: "music" });
      this.next += len;
      this.step++;
    }
  };
}

export const sound = new Sound();
